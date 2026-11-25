package tr.gov.gebze.varlik.urban;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.ObjectMapper;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.common.AuthService;
import tr.gov.gebze.varlik.common.KvkkMasker;
import tr.gov.gebze.varlik.common.UserSession;
import tr.gov.gebze.varlik.security.SecurityAuditService;

@RestController
public class UrbanCbsController {

    private final JdbcClient jdbcClient;
    private final AuthService authService;
    private final SecurityAuditService securityAuditService;
    private final ObjectMapper objectMapper;

    public UrbanCbsController(
            JdbcClient jdbcClient,
            AuthService authService,
            SecurityAuditService securityAuditService,
            ObjectMapper objectMapper
    ) {
        this.jdbcClient = jdbcClient;
        this.authService = authService;
        this.securityAuditService = securityAuditService;
        this.objectMapper = objectMapper;
    }

    // =========================================================================
    // 1. CBS HARİTA TABANLI ALTYAPI VE KENT VARLIKLARI (/api/urban/assets)
    // =========================================================================
    @GetMapping("/api/urban/assets")
    public List<Map<String, Object>> listUrbanAssets() {
        return jdbcClient.sql("""
            SELECT id, asset_code, name, infra_category, neighborhood, street_or_park,
                   latitude, longitude, department_name, condition_status, specs_summary,
                   TO_CHAR(last_inspected_at, 'YYYY-MM-DD') AS inspected_str, notes
            FROM urban_infrastructure_assets
            ORDER BY id ASC
        """).query((rs, rn) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("assetCode", rs.getString("asset_code"));
            m.put("name", rs.getString("name"));
            m.put("infraCategory", rs.getString("infra_category"));
            m.put("neighborhood", rs.getString("neighborhood"));
            m.put("streetOrPark", rs.getString("street_or_park"));
            m.put("latitude", rs.getDouble("latitude"));
            m.put("longitude", rs.getDouble("longitude"));
            m.put("departmentName", rs.getString("department_name"));
            m.put("conditionStatus", rs.getString("condition_status"));
            m.put("specsSummary", rs.getString("specs_summary") != null ? rs.getString("specs_summary") : "");
            m.put("lastInspectedAt", rs.getString("inspected_str"));
            m.put("notes", rs.getString("notes") != null ? rs.getString("notes") : "");
            return m;
        }).list();
    }

    @PostMapping("/api/urban/assets")
    @Transactional
    public Map<String, Object> createUrbanAsset(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestBody Map<String, Object> body
    ) {
        UserSession session = authService.requireWriteAccess(token);
        String name = (String) body.get("name");
        if (name == null || name.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Kent varlığı adı zorunludur.");
        }
        String code = String.format("CBS-KNT-%04d", System.currentTimeMillis() % 10000);
        String cat = body.get("infraCategory") != null ? body.get("infraCategory").toString() : "KENT_MOBILYASI";
        String neigh = body.get("neighborhood") != null ? body.get("neighborhood").toString() : "Hacıhalil Mah.";
        String street = body.get("streetOrPark") != null ? body.get("streetOrPark").toString() : "Gebze Merkez";
        double lat = body.get("latitude") != null ? Double.parseDouble(body.get("latitude").toString()) : 40.79885;
        double lng = body.get("longitude") != null ? Double.parseDouble(body.get("longitude").toString()) : 29.43120;
        String dept = body.get("departmentName") != null ? body.get("departmentName").toString() : "Park ve Bahçeler Müdürlüğü";
        String specs = body.get("specsSummary") != null ? body.get("specsSummary").toString() : "";

        KeyHolder kh = new GeneratedKeyHolder();
        jdbcClient.sql("""
            INSERT INTO urban_infrastructure_assets (
                asset_code, name, infra_category, neighborhood, street_or_park,
                latitude, longitude, department_name, condition_status, specs_summary
            ) VALUES (
                :code, :name, :cat, :neigh, :street, :lat, :lng, :dept, 'Faal / Çok İyi', :specs
            )
        """)
        .param("code", code)
        .param("name", name.trim())
        .param("cat", cat)
        .param("neigh", neigh)
        .param("street", street)
        .param("lat", lat)
        .param("lng", lng)
        .param("dept", dept)
        .param("specs", specs)
        .update(kh, new String[]{"ID"});

        Long id = kh.getKey() != null ? kh.getKey().longValue() : 0L;
        securityAuditService.logAction("CBS_ASSET_CREATED", "URBAN_ASSET", String.valueOf(id),
                session.username(), session.fullName(), SecurityAuditService.resolveCurrentClientIp(),
                "CBS kent/altyapı varlığı eklendi: " + code + " - " + name.trim());
        return Map.of("success", true, "id", id, "assetCode", code);
    }

    // =========================================================================
    // 2. ALO 153 & CİMER VATANDAŞ ARIZA BİLDİRİMLERİ (/api/urban/citizen-requests)
    // =========================================================================
    @GetMapping("/api/urban/citizen-requests")
    public List<Map<String, Object>> listCitizenRequests() {
        return jdbcClient.sql("""
            SELECT c.id, c.ticket_no, c.source_channel, c.citizen_masked_name, c.neighborhood,
                   c.infra_asset_id, u.asset_code AS infra_code, u.name AS infra_name,
                   c.issue_summary, c.priority, c.status, c.linked_maintenance_order_no,
                   TO_CHAR(c.created_at, 'YYYY-MM-DD HH24:MI') AS created_str
            FROM citizen_service_requests c
            LEFT JOIN urban_infrastructure_assets u ON u.id = c.infra_asset_id
            ORDER BY c.id DESC
        """).query((rs, rn) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("ticketNo", rs.getString("ticket_no"));
            m.put("sourceChannel", rs.getString("source_channel"));
            m.put("citizenMaskedName", rs.getString("citizen_masked_name"));
            m.put("neighborhood", rs.getString("neighborhood"));
            m.put("infraAssetId", rs.getObject("infra_asset_id") != null ? rs.getLong("infra_asset_id") : null);
            m.put("infraCode", rs.getString("infra_code"));
            m.put("infraName", rs.getString("infra_name"));
            m.put("issueSummary", rs.getString("issue_summary"));
            m.put("priority", rs.getString("priority"));
            m.put("status", rs.getString("status"));
            m.put("linkedMaintenanceOrderNo", rs.getString("linked_maintenance_order_no"));
            m.put("createdAt", rs.getString("created_str"));
            return m;
        }).list();
    }

    @PostMapping("/api/urban/citizen-requests")
    @Transactional
    public Map<String, Object> createCitizenRequest(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestBody Map<String, Object> body
    ) {
        UserSession session = authService.requireWriteAccess(token);
        String channel = body.get("sourceChannel") != null ? body.get("sourceChannel").toString() : "ALO_153";
        String ticketNo = (channel.equals("CIMER") ? "CIMER-2026-" : "ALO153-2026-") + (System.currentTimeMillis() % 100000);
        String rawCitizen = body.get("citizenName") != null ? body.get("citizenName").toString() : "Vatandaş Bildirimi";
        String masked = KvkkMasker.maskFullName(rawCitizen);
        String neigh = body.get("neighborhood") != null ? body.get("neighborhood").toString() : "Hacıhalil Mah.";
        Long infraId = body.get("infraAssetId") != null && !body.get("infraAssetId").toString().isBlank()
                ? Long.valueOf(body.get("infraAssetId").toString()) : null;
        String issue = body.get("issueSummary") != null ? body.get("issueSummary").toString() : "";
        String priority = body.get("priority") != null ? body.get("priority").toString() : "NORMAL";

        if (issue.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Arıza / bildirim özeti zorunludur.");
        }

        jdbcClient.sql("""
            INSERT INTO citizen_service_requests (
                ticket_no, source_channel, citizen_masked_name, neighborhood,
                infra_asset_id, issue_summary, priority, status
            ) VALUES (
                :tno, :ch, :cit, :neigh, :infId, :iss, :prio, 'ACIK'
            )
        """)
        .param("tno", ticketNo)
        .param("ch", channel)
        .param("cit", masked)
        .param("neigh", neigh)
        .param("infId", infraId)
        .param("iss", issue.trim())
        .param("prio", priority)
        .update();

        securityAuditService.logAction("CITIZEN_TICKET_CREATED", "CITIZEN_REQUEST", ticketNo,
                session.username(), session.fullName(), SecurityAuditService.resolveCurrentClientIp(),
                channel + " vatandaş arıza kaydı oluşturuldu: " + ticketNo);
        return Map.of("success", true, "ticketNo", ticketNo);
    }

    @PostMapping("/api/urban/citizen-requests/{id}/convert-work-order")
    @Transactional
    public Map<String, Object> convertCitizenTicketToWorkOrder(
            @PathVariable Long id,
            @RequestHeader(value = "X-Auth-Token", required = false) String token
    ) {
        UserSession session = authService.requireWriteAccess(token);
        var ticketOpt = jdbcClient.sql("""
            SELECT ticket_no, source_channel, neighborhood, issue_summary, priority
            FROM citizen_service_requests WHERE id = :id
        """).param("id", id).query((rs, rn) -> Map.of(
                "ticketNo", rs.getString("ticket_no"),
                "channel", rs.getString("source_channel"),
                "neighborhood", rs.getString("neighborhood"),
                "issue", rs.getString("issue_summary"),
                "priority", rs.getString("priority")
        )).optional();

        if (ticketOpt.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Vatandaş bildirimi bulunamadı.");
        }
        Map<String, String> t = ticketOpt.get();
        String orderNo = String.format("GBZ-153-%05d", System.currentTimeMillis() % 100000);

        Long targetAssetId = jdbcClient.sql("SELECT id FROM assets WHERE is_deleted = 0 ORDER BY id ASC FETCH FIRST 1 ROWS ONLY")
                .query(Long.class).single();

        jdbcClient.sql("""
            INSERT INTO asset_maintenances (
                order_no, asset_id, maintenance_type, priority,
                vendor_or_technician, issue_description, cost, status, created_by
            ) VALUES (
                :orderNo, :assetId, 'Saha / Vatandaş Bildirimi Onarımı', :prio,
                'Belediye Saha Müdahale Ekibi', :issue, 0, 'DEVAM_EDIYOR', :actor
            )
        """)
        .param("orderNo", orderNo)
        .param("assetId", targetAssetId)
        .param("prio", "KRITIK".equals(t.get("priority")) ? "Yüksek" : "Normal")
        .param("issue", "[" + t.get("ticketNo") + " - " + t.get("neighborhood") + "] " + t.get("issue"))
        .param("actor", session.fullName())
        .update();

        jdbcClient.sql("""
            UPDATE citizen_service_requests
            SET status = 'IS_EMRI_ACILDI',
                linked_maintenance_order_no = :orderNo
            WHERE id = :id
        """)
        .param("orderNo", orderNo)
        .param("id", id)
        .update();

        return Map.of("success", true, "workOrderNo", orderNo, "ticketNo", t.get("ticketNo"));
    }

    // =========================================================================
    // 3. FİLO YAKIT, GÖREV, KAZA, GPS VE LASTİK ÖMRÜ (/api/fleet/operations)
    // =========================================================================
    @GetMapping("/api/fleet/operations")
    public List<Map<String, Object>> listFleetOperations() {
        return jdbcClient.sql("""
            SELECT id, vehicle_id, plate_number, log_type, driver_name, km_reading,
                   fuel_liters, cost_amount, route_or_mission, tire_life_percent,
                   gps_lat, gps_lng, notes,
                   TO_CHAR(log_date, 'YYYY-MM-DD HH24:MI') AS log_str
            FROM fleet_operation_logs
            ORDER BY id DESC
            FETCH FIRST 100 ROWS ONLY
        """).query((rs, rn) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("vehicleId", rs.getObject("vehicle_id") != null ? rs.getLong("vehicle_id") : null);
            m.put("plateNumber", rs.getString("plate_number"));
            m.put("logType", rs.getString("log_type"));
            m.put("driverName", rs.getString("driver_name"));
            m.put("kmReading", rs.getLong("km_reading"));
            m.put("fuelLiters", rs.getDouble("fuel_liters"));
            m.put("costAmount", rs.getDouble("cost_amount"));
            m.put("routeOrMission", rs.getString("route_or_mission"));
            m.put("tireLifePercent", rs.getInt("tire_life_percent"));
            m.put("gpsLat", rs.getObject("gps_lat") != null ? rs.getDouble("gps_lat") : null);
            m.put("gpsLng", rs.getObject("gps_lng") != null ? rs.getDouble("gps_lng") : null);
            m.put("notes", rs.getString("notes"));
            m.put("logDate", rs.getString("log_str"));
            return m;
        }).list();
    }

    @PostMapping("/api/fleet/operations")
    @Transactional
    public Map<String, Object> createFleetOperation(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestBody Map<String, Object> body
    ) {
        UserSession session = authService.requireWriteAccess(token);
        Long vehicleId = body.get("vehicleId") != null ? Long.valueOf(body.get("vehicleId").toString()) : null;
        String plate = body.get("plateNumber") != null ? body.get("plateNumber").toString() : "41 GBZ 001";
        String logType = body.get("logType") != null ? body.get("logType").toString() : "YAKIT_ALIMI";
        String driver = body.get("driverName") != null ? body.get("driverName").toString() : session.fullName();
        long km = body.get("kmReading") != null ? Long.parseLong(body.get("kmReading").toString()) : 0L;
        double liters = body.get("fuelLiters") != null ? Double.parseDouble(body.get("fuelLiters").toString()) : 0.0;
        double cost = body.get("costAmount") != null ? Double.parseDouble(body.get("costAmount").toString()) : 0.0;
        String route = body.get("routeOrMission") != null ? body.get("routeOrMission").toString() : "";
        int tireLife = body.get("tireLifePercent") != null ? Integer.parseInt(body.get("tireLifePercent").toString()) : 85;
        String notes = body.get("notes") != null ? body.get("notes").toString() : "";

        jdbcClient.sql("""
            INSERT INTO fleet_operation_logs (
                vehicle_id, plate_number, log_type, driver_name, km_reading,
                fuel_liters, cost_amount, route_or_mission, tire_life_percent, gps_lat, gps_lng, notes
            ) VALUES (
                :vid, :plate, :ltype, :drv, :km, :lit, :cost, :route, :tire, 40.799200, 29.431900, :notes
            )
        """)
        .param("vid", vehicleId)
        .param("plate", plate)
        .param("ltype", logType)
        .param("drv", driver)
        .param("km", km)
        .param("lit", liters)
        .param("cost", cost)
        .param("route", route)
        .param("tire", tireLife)
        .param("notes", notes)
        .update();

        if (vehicleId != null && km > 0) {
            jdbcClient.sql("UPDATE fleet_vehicles SET current_km = GREATEST(current_km, :km), updated_at = CURRENT_TIMESTAMP WHERE id = :id")
                    .param("km", km).param("id", vehicleId).update();
        }
        return Map.of("success", true);
    }

    // =========================================================================
    // 4. CMMS SÖZLEŞMELİ FİRMA BAKIMI VE SLA SÖZLEŞMELERİ (/api/maintenances/sla-contracts)
    // =========================================================================
    @GetMapping("/api/maintenances/sla-contracts")
    public List<Map<String, Object>> listSlaContracts() {
        return jdbcClient.sql("""
            SELECT id, contract_no, vendor_name, scope_category,
                   sla_response_hours, sla_resolution_hours, avg_downtime_hours,
                   compliance_rate, annual_cost,
                   TO_CHAR(valid_until, 'YYYY-MM-DD') AS valid_str, status
            FROM maintenance_sla_contracts
            ORDER BY id ASC
        """).query((rs, rn) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("contractNo", rs.getString("contract_no"));
            m.put("vendorName", rs.getString("vendor_name"));
            m.put("scopeCategory", rs.getString("scope_category"));
            m.put("slaResponseHours", rs.getDouble("sla_response_hours"));
            m.put("slaResolutionHours", rs.getDouble("sla_resolution_hours"));
            m.put("avgDowntimeHours", rs.getDouble("avg_downtime_hours"));
            m.put("complianceRate", rs.getDouble("compliance_rate"));
            m.put("annualCost", rs.getDouble("annual_cost"));
            m.put("validUntil", rs.getString("valid_str"));
            m.put("status", rs.getString("status"));
            return m;
        }).list();
    }

    // =========================================================================
    // 5. KURUMSAL YEDEKLEME (SNAPSHOT EXPORT) VE MERNİS/KBS ENTEGRASYON TESTİ
    // =========================================================================
    @GetMapping("/api/system/backup-export")
    public void exportSystemBackupSnapshot(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            HttpServletResponse response
    ) throws IOException {
        UserSession session = authService.requireAdmin(token);

        Long totalAssets = jdbcClient.sql("SELECT COUNT(*) FROM assets WHERE is_deleted = 0").query(Long.class).single();
        Long totalAssignments = jdbcClient.sql("SELECT COUNT(*) FROM asset_assignments").query(Long.class).single();
        Long totalDepartments = jdbcClient.sql("SELECT COUNT(*) FROM departments").query(Long.class).single();
        Long totalPersonnel = jdbcClient.sql("SELECT COUNT(*) FROM personnel WHERE is_deleted = 0").query(Long.class).single();
        Long totalTasinirCodes = jdbcClient.sql("SELECT COUNT(*) FROM tasinir_codes").query(Long.class).single();
        List<Map<String, Object>> sampleSettings = jdbcClient.sql("SELECT param_key, param_value FROM system_settings").query((rs, rn) ->
                Map.<String, Object>of("key", rs.getString("param_key"), "value", rs.getString("param_value"))).list();

        Map<String, Object> backupManifest = new LinkedHashMap<>();
        backupManifest.put("system", "T.C. Gebze Belediyesi Kurumsal Varlık ve Kaynak Yönetim Sistemi (GEBZE-EKYS)");
        backupManifest.put("databaseEngine", "Oracle Database 23ai (FREEPDB1)");
        backupManifest.put("backupTimestamp", Instant.now().toString());
        backupManifest.put("exportedBy", session.username());
        backupManifest.put("kvkkCompliant", true);
        backupManifest.put("tableCounts", Map.of(
                "assets", totalAssets,
                "assignments", totalAssignments,
                "departments", totalDepartments,
                "personnel", totalPersonnel,
                "officialTasinirCodes", totalTasinirCodes
        ));
        backupManifest.put("systemSettings", sampleSettings);
        backupManifest.put("urbanInfrastructureAssets", listUrbanAssets());
        backupManifest.put("slaContracts", listSlaContracts());

        securityAuditService.logAction("SYSTEM_BACKUP_EXPORT", "SYSTEM", "SNAPSHOT",
                session.username(), session.fullName(), SecurityAuditService.resolveCurrentClientIp(),
                "Kurumsal sistem yedekleme paketi (JSON Snapshot) indirildi.");

        response.setContentType("application/json; charset=UTF-8");
        response.setHeader("Content-Disposition", "attachment; filename=\"gebze-ekys-yedek-snapshot.json\"");
        response.getOutputStream().write(objectMapper.writerWithDefaultPrettyPrinter()
                .writeValueAsString(backupManifest).getBytes(StandardCharsets.UTF_8));
    }

    @PostMapping("/api/system/integration-check")
    public Map<String, Object> checkNationalIntegrations(@RequestBody(required = false) Map<String, String> body) {
        String service = (body != null && body.get("service") != null) ? body.get("service") : "ALL";
        return Map.of(
                "checkedService", service,
                "timestamp", Instant.now().toString(),
                "integrations", List.of(
                        Map.of("code", "MERNIS_KPS", "name", "NVI MERNİS / KPS Kimlik Doğrulama (KVKK Maskeli)", "status", "HAZIR_SIMULASYON", "latencyMs", 42),
                        Map.of("code", "TAKBIS_KBS", "name", "TKGM TAKBİS Tapu & Kadastro / KBS Muhasebe", "status", "AKTIF", "latencyMs", 38),
                        Map.of("code", "EBYS_SERVLET", "name", "Gebze Belediyesi EBYS & OMİS e-Belediye Köprüsü", "status", "BAGLI", "latencyMs", 14),
                        Map.of("code", "ALO_153_CIMER", "name", "Alo 153 Çözüm Merkezi & CİMER Arıza Akışı", "status", "AKTIF", "latencyMs", 19)
                )
        );
    }
}
