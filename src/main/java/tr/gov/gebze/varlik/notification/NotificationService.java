package tr.gov.gebze.varlik.notification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
public class NotificationService {

    private final JdbcClient jdbcClient;

    public NotificationService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public NotificationResponse getNotifications() {
        List<NotificationItem> items = new ArrayList<>();

        // 1. Dört Göz Bekleyen Onaylar
        int pendingApprovals = 0;
        try {
            pendingApprovals = jdbcClient.sql("SELECT COUNT(*) FROM approval_workflows WHERE status = 'PENDING'")
                    .query(Integer.class)
                    .single();

            if (pendingApprovals > 0) {
                jdbcClient.sql("""
                            SELECT id, workflow_code, request_type, requester_name,
                                   TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS cr_date
                            FROM approval_workflows
                            WHERE status = 'PENDING'
                            ORDER BY created_at DESC
                            FETCH FIRST 4 ROWS ONLY
                        """)
                        .query((rs, rowNum) -> new NotificationItem(
                                "APP-" + rs.getLong("id"),
                                "APPROVAL",
                                "Onay Bekleyen İşlem: " + rs.getString("workflow_code"),
                                rs.getString("requester_name") + " tarafından " + rs.getString("request_type") + " talebi oluşturuldu.",
                                "CRITICAL",
                                "/approvals",
                                rs.getString("cr_date")
                        ))
                        .list()
                        .forEach(items::add);
            }
        } catch (Exception ignored) {}

        // 2. Garantisi Yaklaşan / Biten Varlıklar (Sonraki 60 gün)
        int expiringWarranties = 0;
        try {
            expiringWarranties = jdbcClient.sql("""
                        SELECT COUNT(*)
                        FROM assets
                        WHERE warranty_end_date IS NOT NULL
                          AND warranty_end_date <= CURRENT_DATE + INTERVAL '60' DAY
                          AND warranty_end_date >= CURRENT_DATE - INTERVAL '30' DAY
                          AND is_deleted = 0
                    """)
                    .query(Integer.class)
                    .single();

            if (expiringWarranties > 0) {
                jdbcClient.sql("""
                            SELECT id, code, name, TO_CHAR(warranty_end_date, 'YYYY-MM-DD') AS w_date
                            FROM assets
                            WHERE warranty_end_date IS NOT NULL
                              AND warranty_end_date <= CURRENT_DATE + INTERVAL '60' DAY
                              AND warranty_end_date >= CURRENT_DATE - INTERVAL '30' DAY
                              AND is_deleted = 0
                            ORDER BY warranty_end_date ASC
                            FETCH FIRST 3 ROWS ONLY
                        """)
                        .query((rs, rowNum) -> new NotificationItem(
                                "WAR-" + rs.getLong("id"),
                                "WARRANTY",
                                "Garanti Bitişi Yaklaşıyor: " + rs.getString("code"),
                                rs.getString("name") + " cihazının garanti süresi " + rs.getString("w_date") + " tarihinde doluyor.",
                                "WARNING",
                                "/assets",
                                LocalDate.now().toString()
                        ))
                        .list()
                        .forEach(items::add);
            }
        } catch (Exception ignored) {}

        // 3. Muayene & Sigorta Yaklaşan Araçlar (Sonraki 30 gün)
        int vehicleInspections = 0;
        try {
            vehicleInspections = jdbcClient.sql("""
                        SELECT COUNT(*)
                        FROM fleet_vehicles
                        WHERE inspection_due_date IS NOT NULL
                          AND inspection_due_date <= CURRENT_DATE + INTERVAL '30' DAY
                    """)
                    .query(Integer.class)
                    .single();

            if (vehicleInspections > 0) {
                jdbcClient.sql("""
                            SELECT id, plate_number, vehicle_type, TO_CHAR(inspection_due_date, 'YYYY-MM-DD') AS insp_date
                            FROM fleet_vehicles
                            WHERE inspection_due_date IS NOT NULL
                              AND inspection_due_date <= CURRENT_DATE + INTERVAL '30' DAY
                            ORDER BY inspection_due_date ASC
                            FETCH FIRST 3 ROWS ONLY
                        """)
                        .query((rs, rowNum) -> new NotificationItem(
                                "FLEET-" + rs.getLong("id"),
                                "INSPECTION",
                                "Araç Muayene Uyarısı: " + rs.getString("plate_number"),
                                rs.getString("vehicle_type") + " periyodik TÜVTÜRK muayenesi " + rs.getString("insp_date") + " tarihinde doluyor.",
                                "WARNING",
                                "/fleet",
                                LocalDate.now().toString()
                        ))
                        .list()
                        .forEach(items::add);
            }
        } catch (Exception ignored) {}

        // 4. 2886 Kapsamında Kira Süresi Dolan Taşınmazlar (Sonraki 60 gün)
        int leaseRenewals = 0;
        try {
            leaseRenewals = jdbcClient.sql("""
                        SELECT COUNT(*)
                        FROM real_estates
                        WHERE cadastre_status = 'KIRADA'
                          AND lease_end_date IS NOT NULL
                          AND lease_end_date <= CURRENT_DATE + INTERVAL '60' DAY
                    """)
                    .query(Integer.class)
                    .single();

            if (leaseRenewals > 0) {
                jdbcClient.sql("""
                            SELECT id, title, TO_CHAR(lease_end_date, 'YYYY-MM-DD') AS l_date
                            FROM real_estates
                            WHERE cadastre_status = 'KIRADA'
                              AND lease_end_date IS NOT NULL
                              AND lease_end_date <= CURRENT_DATE + INTERVAL '60' DAY
                            ORDER BY lease_end_date ASC
                            FETCH FIRST 3 ROWS ONLY
                        """)
                        .query((rs, rowNum) -> new NotificationItem(
                                "REAL-" + rs.getLong("id"),
                                "LEASE",
                                "2886 Kira Sözleşmesi Bitişi: " + rs.getString("title"),
                                "Taşınmazın sözleşme süresi " + rs.getString("l_date") + " tarihinde sona ermektedir.",
                                "INFO",
                                "/real-estates",
                                LocalDate.now().toString()
                        ))
                        .list()
                        .forEach(items::add);
            }
        } catch (Exception ignored) {}

        int totalCount = pendingApprovals + expiringWarranties + vehicleInspections + leaseRenewals;

        return new NotificationResponse(
                totalCount,
                pendingApprovals,
                expiringWarranties,
                vehicleInspections,
                leaseRenewals,
                items
        );
    }
}
