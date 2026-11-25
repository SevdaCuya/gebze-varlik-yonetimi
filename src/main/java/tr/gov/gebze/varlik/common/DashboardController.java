package tr.gov.gebze.varlik.common;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tr.gov.gebze.varlik.movement.AssetMovement;
import tr.gov.gebze.varlik.movement.MovementRepository;
import tr.gov.gebze.varlik.security.TenantQueryScope;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private static final long CACHE_TTL_MS = 15_000L;

    private record CachedSummary(long expiresAt, Map<String, Object> payload) {}

    private final ConcurrentHashMap<String, CachedSummary> summaryCache = new ConcurrentHashMap<>();

    private final JdbcClient jdbcClient;
    private final MovementRepository movementRepository;
    private final TenantQueryScope tenantQueryScope;

    public DashboardController(
            JdbcClient jdbcClient,
            MovementRepository movementRepository,
            TenantQueryScope tenantQueryScope
    ) {
        this.jdbcClient = jdbcClient;
        this.movementRepository = movementRepository;
        this.tenantQueryScope = tenantQueryScope;
    }

    @GetMapping
    public Map<String, Object> getSummary() {
        String scopeKey = buildScopeCacheKey();
        long now = System.currentTimeMillis();
        CachedSummary cached = summaryCache.get(scopeKey);
        if (cached != null && cached.expiresAt() > now) {
            return cached.payload();
        }

        Map<String, Object> fresh = computeSummary();
        summaryCache.put(scopeKey, new CachedSummary(now + CACHE_TTL_MS, fresh));
        return fresh;
    }

    private String buildScopeCacheKey() {
        if (tenantQueryScope.isFullScope()) {
            return "FULL";
        }
        if (tenantQueryScope.isDeptManager() || tenantQueryScope.isViewer()) {
            return "DEPT:" + tenantQueryScope.getDepartmentId();
        }
        if (tenantQueryScope.isStaff()) {
            return "STAFF:" + tenantQueryScope.getPersonnelId();
        }
        return "ANON";
    }

    private Map<String, Object> computeSummary() {
        String assetScope = tenantQueryScope.getAssetFilterClause("a");

        // 1. TEK GEÇİŞTE VARLIK KPI ÖZETİ (8 ayrı tam tablo taraması yerine tek sorgu)
        Map<String, Object> assetKpis = jdbcClient.sql("""
            SELECT COUNT(*) AS total_assets,
                   COALESCE(SUM(CASE WHEN a.status IN ('Aktif', 'Zimmetli') THEN 1 ELSE 0 END), 0) AS active_count,
                   COALESCE(SUM(CASE WHEN a.status = 'Depoda' THEN 1 ELSE 0 END), 0) AS storage_count,
                   COALESCE(SUM(CASE WHEN a.status = 'Bakımda' THEN 1 ELSE 0 END), 0) AS maint_count,
                   COALESCE(SUM(CASE WHEN a.status IN ('Kullanım Dışı', 'Hurda') THEN 1 ELSE 0 END), 0) AS inactive_count,
                   COALESCE(SUM(a.estimated_value), 0) AS total_val,
                   COALESCE(SUM(CASE WHEN a.acquisition_date < ADD_MONTHS(TRUNC(SYSDATE), -60) THEN 1 ELSE 0 END), 0) AS aging_count
            FROM assets a
            WHERE a.is_active = 1 AND a.is_deleted = 0 AND (""" + assetScope + ")")
                .query((rs, rn) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("totalAssets", rs.getLong("total_assets"));
                    m.put("activeCount", rs.getLong("active_count"));
                    m.put("inStorageCount", rs.getLong("storage_count"));
                    m.put("maintenanceCount", rs.getLong("maint_count"));
                    m.put("inactiveCount", rs.getLong("inactive_count"));
                    m.put("totalEstimatedValue", rs.getDouble("total_val"));
                    m.put("agingAssetsCount", rs.getLong("aging_count"));
                    return m;
                }).single();

        // 1.1 TEK SORGUDA KURUMSAL SAYILAR
        Map<String, Object> metaCounts = jdbcClient.sql("""
            SELECT (SELECT COUNT(*) FROM buildings WHERE is_active = 1) AS bld_cnt,
                   (SELECT COUNT(*) FROM departments WHERE is_active = 1) AS dept_cnt,
                   (SELECT COUNT(*) FROM sub_units WHERE is_active = 1) AS sub_cnt,
                   (SELECT COUNT(*) FROM floors WHERE is_active = 1) AS flr_cnt,
                   (SELECT COUNT(*) FROM rooms WHERE is_active = 1) AS room_cnt,
                   (SELECT COUNT(*) FROM approval_requests WHERE status = 'PENDING') AS pending_cnt,
                   COALESCE((SELECT ROUND(AVG(CASE WHEN total_expected > 0 THEN (total_scanned * 100.0 / total_expected) ELSE 100.0 END), 1) FROM inventory_audits), 94.5) AS audit_rate
            FROM dual
        """).query((rs, rn) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("totalBuildings", rs.getLong("bld_cnt"));
            m.put("totalDepartments", rs.getLong("dept_cnt"));
            m.put("totalSubUnits", rs.getLong("sub_cnt"));
            m.put("totalFloors", rs.getLong("flr_cnt"));
            m.put("totalRooms", rs.getLong("room_cnt"));
            m.put("pendingApprovalsCount", rs.getLong("pending_cnt"));
            m.put("auditComplianceRate", rs.getDouble("audit_rate"));
            return m;
        }).single();

        // 2. MÜDÜRLÜKLER VE VARLIK DAĞILIMI (Ön-toplamlı Hash Join, sıfır alt-sorgu döngüsü)
        String deptFilter = " 1=1 ";
        if (tenantQueryScope.isDeptManager()) {
            Long deptId = tenantQueryScope.getDepartmentId();
            deptFilter = " d.id = " + (deptId != null ? deptId : -1) + " ";
        } else if (tenantQueryScope.isStaff()) {
            Long persId = tenantQueryScope.getPersonnelId();
            deptFilter = " d.id IN (SELECT department_id FROM personnel WHERE id = " + (persId != null ? persId : -1) + ") ";
        }

        List<Map<String, Object>> departmentsSummary = jdbcClient.sql("""
            WITH dept_assets AS (
                SELECT a.department_id,
                       COUNT(*) AS total_count,
                       SUM(CASE WHEN a.status IN ('Aktif', 'Zimmetli') THEN 1 ELSE 0 END) AS active_count,
                       SUM(CASE WHEN a.status = 'Depoda' THEN 1 ELSE 0 END) AS storage_count,
                       SUM(CASE WHEN a.status = 'Bakımda' THEN 1 ELSE 0 END) AS maintenance_count,
                       COALESCE(SUM(a.estimated_value), 0) AS total_value
                FROM assets a
                WHERE a.is_active = 1 AND a.is_deleted = 0 AND (""" + assetScope + """
                )
                GROUP BY a.department_id
            ),
            dept_mgr AS (
                SELECT department_id, full_name
                FROM (
                    SELECT p.department_id, p.full_name,
                           ROW_NUMBER() OVER (
                               PARTITION BY p.department_id
                               ORDER BY CASE
                                   WHEN LOWER(p.title) LIKE '%müdür%' OR LOWER(p.title) LIKE '%mudur%'
                                     OR LOWER(p.title) LIKE '%başkan%' OR LOWER(p.title) LIKE '%müşavir%' THEN 1
                                   ELSE 2
                               END, p.id
                           ) AS rn
                    FROM personnel p
                    WHERE p.is_deleted = 0 AND p.is_active = 1
                      AND (LOWER(p.title) LIKE '%müdür%' OR LOWER(p.title) LIKE '%mudur%'
                        OR LOWER(p.title) LIKE '%başkan%' OR LOWER(p.title) LIKE '%müşavir%'
                        OR LOWER(p.title) LIKE '%amir%' OR LOWER(p.title) LIKE '%şef%')
                )
                WHERE rn = 1
            )
            SELECT d.id, d.code, d.name,
                   COALESCE(dm.full_name, d.manager_name) AS manager_name,
                   COALESCE(da.total_count, 0) AS total_count,
                   COALESCE(da.active_count, 0) AS active_count,
                   COALESCE(da.storage_count, 0) AS storage_count,
                   COALESCE(da.maintenance_count, 0) AS maintenance_count,
                   COALESCE(da.total_value, 0) AS total_value
            FROM departments d
            LEFT JOIN dept_assets da ON da.department_id = d.id
            LEFT JOIN dept_mgr dm ON dm.department_id = d.id
            WHERE d.is_active = 1 AND (""" + deptFilter + """
            )
            ORDER BY d.display_order ASC, d.id ASC
        """).query((rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("code", rs.getString("code"));
            m.put("unit", rs.getString("name"));
            m.put("name", rs.getString("name"));
            m.put("managerName", rs.getString("manager_name"));
            m.put("totalCount", rs.getLong("total_count"));
            m.put("activeCount", rs.getLong("active_count"));
            m.put("storageCount", rs.getLong("storage_count"));
            m.put("maintenanceCount", rs.getLong("maintenance_count"));
            m.put("totalValue", rs.getDouble("total_value"));
            return m;
        }).list();

        // 3. BİNALARA GÖRE DAĞILIM (Kartezyen çarpım engellendi)
        List<Map<String, Object>> buildingsDistribution = jdbcClient.sql("""
            SELECT b.id, b.code, b.name, b.building_type,
                   COALESCE(rc.room_count, 0) AS room_count,
                   COALESCE(ac.asset_count, 0) AS asset_count
            FROM buildings b
            LEFT JOIN (
                SELECT building_id, COUNT(*) AS room_count
                FROM rooms WHERE is_active = 1 GROUP BY building_id
            ) rc ON rc.building_id = b.id
            LEFT JOIN (
                SELECT a.building_id, COUNT(*) AS asset_count
                FROM assets a
                WHERE a.is_active = 1 AND a.is_deleted = 0 AND (""" + assetScope + """
                )
                GROUP BY a.building_id
            ) ac ON ac.building_id = b.id
            WHERE b.is_active = 1
            ORDER BY asset_count DESC, b.id ASC
        """).query((rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("code", rs.getString("code"));
            m.put("name", rs.getString("name"));
            m.put("type", rs.getString("building_type"));
            m.put("roomCount", rs.getLong("room_count"));
            m.put("assetCount", rs.getLong("asset_count"));
            return m;
        }).list();

        // 4. KATEGORİLERE GÖRE DAĞILIM (category_id üzerinden doğrudan Hash Join)
        List<Map<String, Object>> categoriesDistribution = jdbcClient.sql("""
            SELECT c.id, c.code, c.name, c.icon,
                   COALESCE(ac.cnt, 0) AS count,
                   COALESCE(ac.total_value, 0) AS total_value
            FROM asset_categories c
            LEFT JOIN (
                SELECT a.category_id, COUNT(*) AS cnt, COALESCE(SUM(a.estimated_value), 0) AS total_value
                FROM assets a
                WHERE a.is_active = 1 AND a.is_deleted = 0 AND (""" + assetScope + """
                )
                GROUP BY a.category_id
            ) ac ON ac.category_id = c.id
            WHERE c.is_active = 1
            ORDER BY c.code ASC
        """).query((rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("code", rs.getString("code"));
            m.put("name", rs.getString("name"));
            m.put("icon", rs.getString("icon") == null ? "category" : rs.getString("icon"));
            m.put("count", rs.getLong("count"));
            m.put("totalValue", rs.getDouble("total_value"));
            return m;
        }).list();

        // 5. DURUMLARA VE KONDİSYONA GÖRE DAĞILIM
        Map<String, Long> byStatus = new LinkedHashMap<>();
        jdbcClient.sql("SELECT a.status, COUNT(*) AS cnt FROM assets a WHERE a.is_active = 1 AND a.is_deleted = 0 AND (" + assetScope + ") GROUP BY a.status ORDER BY cnt DESC")
                .query((rs, r) -> byStatus.put(rs.getString("status"), rs.getLong("cnt"))).list();

        Map<String, Long> byCondition = new LinkedHashMap<>();
        jdbcClient.sql("SELECT a.condition_status, COUNT(*) AS cnt FROM assets a WHERE a.is_active = 1 AND a.is_deleted = 0 AND (" + assetScope + ") GROUP BY a.condition_status ORDER BY cnt DESC")
                .query((rs, r) -> byCondition.put(rs.getString("condition_status"), rs.getLong("cnt"))).list();

        // 5.1 YAŞAM DÖNGÜSÜ DAĞILIMI
        List<Map<String, Object>> lifecycleDistribution = jdbcClient.sql("""
            SELECT a.lifecycle_status, COUNT(*) AS cnt, COALESCE(SUM(a.estimated_value), 0) AS total_val
            FROM assets a
            WHERE a.is_deleted = 0 AND (""" + assetScope + """
            )
            GROUP BY a.lifecycle_status
            ORDER BY cnt DESC
        """).query((rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("status", rs.getString("lifecycle_status"));
            m.put("count", rs.getLong("cnt"));
            m.put("totalValue", rs.getDouble("total_val"));
            return m;
        }).list();

        // 5.2 YILLIK EDİNİM TRENDİ
        List<Map<String, Object>> acquisitionTrends = jdbcClient.sql("""
            SELECT EXTRACT(YEAR FROM a.acquisition_date) AS acq_year,
                   COUNT(*) AS asset_count,
                   COALESCE(SUM(a.estimated_value), 0) AS total_val
            FROM assets a
            WHERE a.is_deleted = 0 AND a.acquisition_date IS NOT NULL AND (""" + assetScope + """
            )
            GROUP BY EXTRACT(YEAR FROM a.acquisition_date)
            ORDER BY acq_year ASC
        """).query((rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("year", String.valueOf(rs.getInt("acq_year")));
            m.put("count", rs.getLong("asset_count"));
            m.put("totalValue", rs.getDouble("total_val"));
            return m;
        }).list();

        // 6. EN ÇOK DEMİRBAŞ BULUNAN ODALAR
        List<Map<String, Object>> topRooms = jdbcClient.sql("""
            SELECT r.id, r.room_number, r.name, r.room_type, b.name AS bld_name,
                   COALESCE(ac.cnt, 0) AS asset_count
            FROM rooms r
            JOIN buildings b ON r.building_id = b.id
            LEFT JOIN (
                SELECT a.room_id, COUNT(*) AS cnt
                FROM assets a
                WHERE a.is_active = 1 AND a.is_deleted = 0 AND (""" + assetScope + """
                )
                GROUP BY a.room_id
            ) ac ON ac.room_id = r.id
            WHERE r.is_active = 1
            ORDER BY asset_count DESC
            FETCH FIRST 10 ROWS ONLY
        """).query((rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("roomId", rs.getLong("id"));
            m.put("roomNumber", rs.getString("room_number"));
            m.put("roomName", rs.getString("name"));
            m.put("roomType", rs.getString("room_type"));
            m.put("buildingName", rs.getString("bld_name"));
            m.put("assetCount", rs.getLong("asset_count"));
            return m;
        }).list();

        // 7. GARANTİSİ BİTECEK / BİTMİŞ VARLIKLAR
        List<Map<String, Object>> warrantyAlerts = jdbcClient.sql("""
            SELECT a.id, a.code, a.name, a.unit_name, a.location_info,
                   TO_CHAR(a.warranty_end_date, 'YYYY-MM-DD') AS war_date
            FROM assets a
            WHERE a.is_active = 1 AND a.is_deleted = 0 AND (""" + assetScope + """
              ) AND a.warranty_end_date IS NOT NULL
              AND a.warranty_end_date <= (TRUNC(SYSDATE) + 90)
            ORDER BY a.warranty_end_date ASC
            FETCH FIRST 10 ROWS ONLY
        """).query((rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("code", rs.getString("code"));
            m.put("name", rs.getString("name"));
            m.put("unit", rs.getString("unit_name") == null ? "" : rs.getString("unit_name"));
            m.put("location", rs.getString("location_info") == null ? "" : rs.getString("location_info"));
            m.put("warrantyEndDate", rs.getString("war_date") == null ? "" : rs.getString("war_date"));
            return m;
        }).list();

        // 8. BAKIM VE ONARIM BEKLEYENLER
        List<Map<String, Object>> conditionAlerts = jdbcClient.sql("""
            SELECT a.id, a.code, a.name, a.unit_name, a.location_info, a.condition_status
            FROM assets a
            WHERE a.is_active = 1 AND a.is_deleted = 0 AND (""" + assetScope + """
              ) AND a.condition_status IN ('Onarım Gerekli', 'Orta')
            ORDER BY a.id DESC
            FETCH FIRST 10 ROWS ONLY
        """).query((rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("code", rs.getString("code"));
            m.put("name", rs.getString("name"));
            m.put("unit", rs.getString("unit_name") == null ? "" : rs.getString("unit_name"));
            m.put("location", rs.getString("location_info") == null ? "" : rs.getString("location_info"));
            m.put("condition", rs.getString("condition_status") == null ? "" : rs.getString("condition_status"));
            return m;
        }).list();

        // 9. SON 10 HAREKET (Keyset FETCH FIRST 10 ile tam tablo okuması engellendi)
        List<AssetMovement> recentMovements = movementRepository.findMovementsKeyset(null, 10, null, null, null);

        Map<String, Object> response = new LinkedHashMap<>();
        response.putAll(assetKpis);
        response.putAll(metaCounts);
        response.put("byCategory", categoriesDistribution);
        response.put("byStatus", byStatus);
        response.put("byCondition", byCondition);
        response.put("lifecycleDistribution", lifecycleDistribution);
        response.put("acquisitionTrends", acquisitionTrends);
        response.put("unitSummaries", departmentsSummary);
        response.put("buildingsDistribution", buildingsDistribution);
        response.put("topRooms", topRooms);
        response.put("warrantyAlerts", warrantyAlerts);
        response.put("conditionAlerts", conditionAlerts);
        response.put("recentMovements", recentMovements);

        return response;
    }
}
