package tr.gov.gebze.varlik.movement;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * FAZ E1: Periyodik ve Önleyici Bakım (PM) Zamanlayıcı Servisi
 * ASSET_MAINTENANCE_PLANS tablosunu tarayarak tarihi, kilometresi veya çalışma saati
 * gelen varlıklar için otomatik iş emri (ASSET_MAINTENANCES) üretir.
 */
@Service
public class MaintenanceSchedulerService {

    private static final Logger log = LoggerFactory.getLogger(MaintenanceSchedulerService.class);

    private final JdbcClient jdbcClient;

    public MaintenanceSchedulerService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /**
     * Günlük gece yarısı çalıştırılan periyodik tetikleyici kontrolü
     */
    @Scheduled(cron = "${app.pm-scheduler.cron:0 0 2 * * *}")
    public void scheduledCheck() {
        int generated = checkAndGenerateDueWorkOrders();
        log.info("[PM-SCHEDULER] Periyodik bakım kontrolü tamamlandı. Üretilen iş emri sayısı: {}", generated);
    }

    /**
     * Vadesi gelen bakım planlarını kontrol eder ve otomatik iş emri oluşturur.
     * @return Üretilen iş emri sayısı
     */
    @Transactional
    public int checkAndGenerateDueWorkOrders() {
        // Aktif bakım planlarını getir
        List<Map<String, Object>> activePlans = jdbcClient.sql("""
            SELECT p.id, p.plan_code, p.plan_name, p.asset_id, p.maintenance_type,
                   p.trigger_type, p.interval_days, p.interval_km, p.interval_hours,
                   TO_CHAR(p.next_due_date, 'YYYY-MM-DD') AS next_due_date,
                   p.next_due_km, p.next_due_hours,
                   a.code AS asset_code, a.name AS asset_name,
                   v.current_km, v.engine_hours
            FROM asset_maintenance_plans p
            JOIN assets a ON a.id = p.asset_id
            LEFT JOIN fleet_vehicles v ON v.asset_id = a.id
            WHERE p.is_active = 1
        """).query().listOfRows();

        int generatedCount = 0;
        LocalDate today = LocalDate.now();

        for (Map<String, Object> plan : activePlans) {
            Long planId = ((Number) getVal(plan, "id")).longValue();
            Long assetId = ((Number) getVal(plan, "asset_id")).longValue();
            String planCode = (String) getVal(plan, "plan_code");
            String planName = (String) getVal(plan, "plan_name");
            String triggerType = (String) getVal(plan, "trigger_type");
            String maintType = getVal(plan, "maintenance_type") != null ? (String) getVal(plan, "maintenance_type") : "Periyodik Bakım";

            boolean isDue = false;
            String dueReason = "";

            if ("DATE".equalsIgnoreCase(triggerType)) {
                String dueDateStr = (String) getVal(plan, "next_due_date");
                if (dueDateStr != null) {
                    LocalDate dueDate = LocalDate.parse(dueDateStr);
                    if (!dueDate.isAfter(today)) {
                        isDue = true;
                        dueReason = "Tarih vadesi doldu (" + dueDateStr + " <= " + today + ")";
                    }
                }
            } else if ("KILOMETER".equalsIgnoreCase(triggerType)) {
                Number nextKmNum = (Number) getVal(plan, "next_due_km");
                Number currentKmNum = (Number) getVal(plan, "current_km");
                if (nextKmNum != null && currentKmNum != null) {
                    double nextKm = nextKmNum.doubleValue();
                    double currentKm = currentKmNum.doubleValue();
                    if (currentKm >= nextKm) {
                        isDue = true;
                        dueReason = String.format("Kilometre doldu (Mevcut: %.0f km >= Hedef: %.0f km)", currentKm, nextKm);
                    }
                }
            } else if ("RUNNING_HOURS".equalsIgnoreCase(triggerType)) {
                Number nextHoursNum = (Number) getVal(plan, "next_due_hours");
                Number currentHoursNum = (Number) getVal(plan, "engine_hours");
                if (nextHoursNum != null && currentHoursNum != null) {
                    double nextHours = nextHoursNum.doubleValue();
                    double currentHours = currentHoursNum.doubleValue();
                    if (currentHours >= nextHours) {
                        isDue = true;
                        dueReason = String.format("Çalışma saati doldu (Mevcut: %.1f saat >= Hedef: %.1f saat)", currentHours, nextHours);
                    }
                }
            }

            if (!isDue) {
                continue;
            }

            // Bu varlık ve plan için henüz kapatılmamış açık bir iş emri var mı kontrol et
            Long openCount = jdbcClient.sql("""
                SELECT COUNT(*) FROM asset_maintenances
                WHERE asset_id = :aid AND plan_id = :pid AND status IN ('PLANLANDI', 'DEVAM_EDIYOR')
            """)
            .param("aid", assetId)
            .param("pid", planId)
            .query(Long.class)
            .single();

            if (openCount > 0) {
                log.debug("[PM-SCHEDULER] Plan {} için açık iş emri zaten mevcut, tekrar üretilmedi.", planCode);
                continue;
            }

            // Yeni iş emri oluştur
            String orderNo = String.format("GBZ-PM-2026-%04d", System.currentTimeMillis() % 100000 + generatedCount);
            String issueDesc = String.format("Otomatik PM İş Emri: %s (%s)", planName, dueReason);

            KeyHolder kh = new GeneratedKeyHolder();
            jdbcClient.sql("""
                INSERT INTO asset_maintenances (
                    order_no, asset_id, maintenance_type, priority,
                    issue_description, status, started_at, created_by,
                    labor_hours, spare_part_qty, plan_id
                ) VALUES (
                    :orderNo, :aid, :mtype, 'Normal',
                    :issue, 'PLANLANDI', CURRENT_TIMESTAMP, 'SISTEM_PM_SCHEDULER',
                    0.0, 0.0, :pid
                )
            """)
            .param("orderNo", orderNo)
            .param("aid", assetId)
            .param("mtype", maintType)
            .param("issue", issueDesc)
            .param("pid", planId)
            .update(kh, new String[]{"ID"});

            // Planın vadesini ilerlet
            advancePlanDue(planId, triggerType, plan);
            generatedCount++;
            log.info("[PM-SCHEDULER] Otomatik iş emri üretildi: {} (Plan: {})", orderNo, planCode);
        }

        return generatedCount;
    }

    private void advancePlanDue(Long planId, String triggerType, Map<String, Object> plan) {
        if ("DATE".equalsIgnoreCase(triggerType)) {
            Number intervalDaysNum = (Number) getVal(plan, "interval_days");
            int days = intervalDaysNum != null ? intervalDaysNum.intValue() : 180;
            LocalDate nextDue = LocalDate.now().plusDays(days);
            jdbcClient.sql("""
                UPDATE asset_maintenance_plans
                SET last_maintenance_date = CURRENT_DATE,
                    next_due_date = :nextDue,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
            """)
            .param("nextDue", java.sql.Date.valueOf(nextDue))
            .param("id", planId)
            .update();
        } else if ("KILOMETER".equalsIgnoreCase(triggerType)) {
            Number intervalKmNum = (Number) getVal(plan, "interval_km");
            Number currentKmNum = (Number) getVal(plan, "current_km");
            double interval = intervalKmNum != null ? intervalKmNum.doubleValue() : 10000.0;
            double current = currentKmNum != null ? currentKmNum.doubleValue() : 0.0;
            double nextKm = current + interval;
            jdbcClient.sql("""
                UPDATE asset_maintenance_plans
                SET last_maintenance_km = :currentKm,
                    next_due_km = :nextKm,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
            """)
            .param("currentKm", current)
            .param("nextKm", nextKm)
            .param("id", planId)
            .update();
        } else if ("RUNNING_HOURS".equalsIgnoreCase(triggerType)) {
            Number intervalHoursNum = (Number) getVal(plan, "interval_hours");
            Number currentHoursNum = (Number) getVal(plan, "engine_hours");
            double interval = intervalHoursNum != null ? intervalHoursNum.doubleValue() : 250.0;
            double current = currentHoursNum != null ? currentHoursNum.doubleValue() : 0.0;
            double nextHours = current + interval;
            jdbcClient.sql("""
                UPDATE asset_maintenance_plans
                SET last_maintenance_hours = :currentHours,
                    next_due_hours = :nextHours,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
            """)
            .param("currentHours", current)
            .param("nextHours", nextHours)
            .param("id", planId)
            .update();
        }
    }

    private Object getVal(Map<String, Object> map, String key) {
        for (Map.Entry<String, Object> entry : map.entrySet()) {
            if (entry.getKey().equalsIgnoreCase(key) || entry.getKey().toUpperCase(java.util.Locale.ROOT).equals(key.toUpperCase(java.util.Locale.ROOT))) {
                return entry.getValue();
            }
        }
        return null;
    }
}
