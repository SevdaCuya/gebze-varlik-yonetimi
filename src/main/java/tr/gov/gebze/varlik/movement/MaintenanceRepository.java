package tr.gov.gebze.varlik.movement;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tr.gov.gebze.varlik.common.PageResponse;
import tr.gov.gebze.varlik.common.SortValidator;
import tr.gov.gebze.varlik.security.TenantQueryScope;

@Repository
public class MaintenanceRepository {

    private final JdbcClient jdbcClient;
    private final TenantQueryScope tenantQueryScope;

    public MaintenanceRepository(JdbcClient jdbcClient, TenantQueryScope tenantQueryScope) {
        this.jdbcClient = jdbcClient;
        this.tenantQueryScope = tenantQueryScope;
    }

    public PageResponse<MaintenanceRecord> findPage(Long assetId, String status, String maintenanceType, String q, String sort, int page, int size) {
        SortValidator.validatePagination(page, size);

        StringBuilder where = new StringBuilder(" WHERE a.is_deleted = 0");
        where.append(" AND ").append(tenantQueryScope.getAssetFilterClause("a"));

        List<Object> params = new ArrayList<>();

        if (assetId != null) {
            where.append(" AND m.asset_id = ?");
            params.add(assetId);
        }

        if (status != null && !status.isBlank() && !"Tümü".equalsIgnoreCase(status)) {
            where.append(" AND m.status = ?");
            params.add(status.trim());
        }

        if (maintenanceType != null && !maintenanceType.isBlank() && !"Tümü".equalsIgnoreCase(maintenanceType)) {
            where.append(" AND m.maintenance_type = ?");
            params.add(maintenanceType.trim());
        }

        if (q != null && !q.isBlank()) {
            where.append(" AND (LOWER(a.code) LIKE LOWER(?) OR LOWER(a.name) LIKE LOWER(?) OR LOWER(m.order_no) LIKE LOWER(?) OR LOWER(m.vendor_or_technician) LIKE LOWER(?))");
            String term = "%" + q.trim() + "%";
            params.add(term);
            params.add(term);
            params.add(term);
            params.add(term);
        }

        String countSql = "SELECT COUNT(*) FROM (SELECT m.id FROM asset_maintenances m JOIN assets a ON m.asset_id = a.id " + where + " FETCH FIRST 10001 ROWS ONLY)";
        var countSpec = jdbcClient.sql(countSql);
        for (int i = 0; i < params.size(); i++) {
            countSpec = countSpec.param(i + 1, params.get(i));
        }
        long total = countSpec.query(Long.class).single();

        String orderBy = SortValidator.buildOrderBy(sort, SortValidator.MAINTENANCE_SORT_FIELDS, "m.id DESC", "m.id DESC");

        String dataSql = """
            SELECT m.id, m.order_no, m.asset_id, a.code AS asset_code, a.name AS asset_name,
                   m.maintenance_type, m.priority, m.vendor_or_technician, m.issue_description,
                   m.resolution_note, m.cost, m.status,
                   TO_CHAR(m.started_at, 'YYYY-MM-DD HH24:MI') AS started_at_str,
                   TO_CHAR(m.completed_at, 'YYYY-MM-DD HH24:MI') AS completed_at_str,
                   m.created_by,
                   m.previous_lifecycle_status
            FROM asset_maintenances m
            JOIN assets a ON m.asset_id = a.id
        """ + where + " ORDER BY " + orderBy + " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";

        var dataSpec = jdbcClient.sql(dataSql);
        int idx = 1;
        for (Object p : params) {
            dataSpec = dataSpec.param(idx++, p);
        }
        dataSpec = dataSpec.param(idx++, (long) page * size);
        dataSpec = dataSpec.param(idx, size);

        List<MaintenanceRecord> items = dataSpec.query(this::mapRecord).list();
        return PageResponse.of(items, total, page, size);
    }

    public List<MaintenanceRecord> findAll(Long assetId, String status) {
        StringBuilder sql = new StringBuilder("""
            SELECT m.id, m.order_no, m.asset_id, a.code AS asset_code, a.name AS asset_name,
                   m.maintenance_type, m.priority, m.vendor_or_technician, m.issue_description,
                   m.resolution_note, m.cost, m.status,
                   TO_CHAR(m.started_at, 'YYYY-MM-DD HH24:MI') AS started_at_str,
                   TO_CHAR(m.completed_at, 'YYYY-MM-DD HH24:MI') AS completed_at_str,
                   m.created_by,
                   m.previous_lifecycle_status
            FROM asset_maintenances m
            JOIN assets a ON m.asset_id = a.id
            WHERE a.is_deleted = 0
        """);

        sql.append(" AND ").append(tenantQueryScope.getAssetFilterClause("a"));

        List<Object> params = new ArrayList<>();

        if (assetId != null) {
            sql.append(" AND m.asset_id = ?");
            params.add(assetId);
        }

        if (status != null && !status.isBlank() && !"Tümü".equalsIgnoreCase(status)) {
            sql.append(" AND m.status = ?");
            params.add(status.trim());
        }

        sql.append(" ORDER BY m.id DESC");

        var spec = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            spec = spec.param(params.get(i));
        }

        return spec.query(this::mapRecord).list();
    }

    public Optional<MaintenanceRecord> findById(Long id) {
        String sql = """
            SELECT m.id, m.order_no, m.asset_id, a.code AS asset_code, a.name AS asset_name,
                   m.maintenance_type, m.priority, m.vendor_or_technician, m.issue_description,
                   m.resolution_note, m.cost, m.status,
                   TO_CHAR(m.started_at, 'YYYY-MM-DD HH24:MI') AS started_at_str,
                   TO_CHAR(m.completed_at, 'YYYY-MM-DD HH24:MI') AS completed_at_str,
                   m.created_by,
                   m.previous_lifecycle_status
            FROM asset_maintenances m
            JOIN assets a ON m.asset_id = a.id
            WHERE m.id = :id
        """;
        return jdbcClient.sql(sql).param("id", id).query(this::mapRecord).optional();
    }

    public void save(MaintenanceRecord m) {
        String sql = """
            INSERT INTO asset_maintenances (
                order_no, asset_id, maintenance_type, priority, vendor_or_technician,
                issue_description, cost, status, started_at, created_by, previous_lifecycle_status
            ) VALUES (
                :orderNo, :assetId, :type, :priority, :vendor,
                :issue, :cost, :status, CURRENT_TIMESTAMP, :createdBy, :prevLifecycle
            )
        """;
        jdbcClient.sql(sql)
                .param("orderNo", m.orderNo())
                .param("assetId", m.assetId())
                .param("type", m.maintenanceType())
                .param("priority", m.priority())
                .param("vendor", m.vendorOrTechnician())
                .param("issue", m.issueDescription())
                .param("cost", m.cost() == null ? 0.0 : m.cost())
                .param("status", m.status() == null ? "DEVAM_EDIYOR" : m.status())
                .param("createdBy", m.createdBy())
                .param("prevLifecycle", m.previousLifecycleStatus())
                .update();
    }

    public void complete(Long id, String resolutionNote, Double cost) {
        completeWithPartsAndFault(id, resolutionNote, cost, null, null, null, null);
    }

    public void completeWithPartsAndFault(Long id, String resolutionNote, Double cost, Long sparePartStockId, Double sparePartQty, String failureCode, String rootCause) {
        String sql = """
            UPDATE asset_maintenances SET
                status = 'TAMAMLANDI',
                resolution_note = :resNote,
                cost = COALESCE(:cost, cost),
                spare_part_stock_id = COALESCE(:stockId, spare_part_stock_id),
                spare_part_qty = COALESCE(:qty, spare_part_qty),
                failure_code = COALESCE(:fcode, failure_code),
                root_cause = COALESCE(:rcause, root_cause),
                completed_at = CURRENT_TIMESTAMP
            WHERE id = :id
        """;
        jdbcClient.sql(sql)
                .param("resNote", resolutionNote)
                .param("cost", cost)
                .param("stockId", sparePartStockId)
                .param("qty", sparePartQty != null ? sparePartQty : 0.0)
                .param("fcode", failureCode)
                .param("rcause", rootCause)
                .param("id", id)
                .update();
    }

    public List<MaintenanceCostSummary> findCostSummaries(Long departmentId) {
        StringBuilder sql = new StringBuilder("""
            SELECT a.id, a.code, a.name, a.brand_model, a.estimated_value, a.lifecycle_status,
                   c.name AS category_name, d.name AS department_name,
                   COUNT(m.id) AS maintenance_count,
                   NVL(SUM(m.cost), 0) AS total_maintenance_cost,
                   TO_CHAR(MAX(m.started_at), 'YYYY-MM-DD HH24:MI') AS last_maintenance_date
            FROM assets a
            LEFT JOIN asset_categories c ON a.category_id = c.id
            LEFT JOIN departments d ON a.department_id = d.id
            JOIN asset_maintenances m ON a.id = m.asset_id
            WHERE a.is_deleted = 0
        """);

        sql.append(" AND ").append(tenantQueryScope.getAssetFilterClause("a"));

        List<Object> params = new ArrayList<>();
        if (departmentId != null) {
            sql.append(" AND a.department_id = ?");
            params.add(departmentId);
        }

        sql.append(" GROUP BY a.id, a.code, a.name, a.brand_model, a.estimated_value, a.lifecycle_status, c.name, d.name");
        sql.append(" ORDER BY total_maintenance_cost DESC");

        var spec = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            spec = spec.param(i + 1, params.get(i));
        }

        return spec.query((rs, rowNum) -> {
            double estVal = rs.getObject("estimated_value") != null ? rs.getDouble("estimated_value") : 0.0;
            double totCost = rs.getDouble("total_maintenance_cost");
            double ratio = estVal > 0 ? (totCost / estVal) * 100.0 : 0.0;
            String st = rs.getString("lifecycle_status");
            boolean isScrap = ratio >= 50.0 || "ARIZALI_SERVIS_DISI".equalsIgnoreCase(st) || "KULLANIM_DISI".equalsIgnoreCase(st);

            return new MaintenanceCostSummary(
                    rs.getLong("id"),
                    rs.getString("code"),
                    rs.getString("name"),
                    rs.getString("brand_model"),
                    rs.getString("category_name"),
                    rs.getString("department_name"),
                    estVal,
                    totCost,
                    rs.getLong("maintenance_count"),
                    Math.round(ratio * 10.0) / 10.0,
                    isScrap,
                    st != null ? st : "AKTIF",
                    rs.getString("last_maintenance_date")
            );
        }).list();
    }

    private MaintenanceRecord mapRecord(ResultSet rs, int rowNum) throws SQLException {
        return new MaintenanceRecord(
                rs.getLong("id"),
                rs.getString("order_no"),
                rs.getLong("asset_id"),
                rs.getString("asset_code"),
                rs.getString("asset_name"),
                rs.getString("maintenance_type"),
                rs.getString("priority"),
                rs.getString("vendor_or_technician"),
                rs.getString("issue_description"),
                rs.getString("resolution_note"),
                rs.getObject("cost") == null ? 0.0 : rs.getDouble("cost"),
                rs.getString("status"),
                rs.getString("started_at_str"),
                rs.getString("completed_at_str"),
                rs.getString("created_by"),
                rs.getString("previous_lifecycle_status")
        );
    }
}

