package tr.gov.gebze.varlik.report;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.security.TenantQueryScope;

@Service
public class CustomReportService {

    private static final Set<String> ALLOWED_COLUMNS = Set.of(
            "code", "barcode", "name", "category", "department",
            "building", "room", "location", "assignee", "cost",
            "netBookValue", "purchaseDate", "warrantyEnd", "status",
            "serialNumber", "brand", "modelYear", "usefulLife");

    private final JdbcClient jdbcClient;
    private final TenantQueryScope tenantQueryScope;

    public CustomReportService(JdbcClient jdbcClient, TenantQueryScope tenantQueryScope) {
        this.jdbcClient = jdbcClient;
        this.tenantQueryScope = tenantQueryScope;
    }

    public List<CustomReportView> findAllSavedViews() {
        return jdbcClient.sql("""
                    SELECT id, view_name, description,
                           DBMS_LOB.SUBSTR(selected_columns, 4000, 1) AS selected_columns,
                           DBMS_LOB.SUBSTR(filter_criteria, 4000, 1) AS filter_criteria,
                           created_by, is_public,
                           TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
                           TO_CHAR(updated_at, 'YYYY-MM-DD HH24:MI') AS updated_at
                    FROM custom_report_views
                    ORDER BY id ASC
                """)
                .query((rs, rowNum) -> new CustomReportView(
                        rs.getLong("id"),
                        rs.getString("view_name"),
                        rs.getString("description"),
                        rs.getString("selected_columns"),
                        rs.getString("filter_criteria"),
                        rs.getString("created_by"),
                        rs.getInt("is_public") == 1,
                        rs.getString("created_at"),
                        rs.getString("updated_at")))
                .list();
    }

    public Optional<CustomReportView> findSavedViewById(Long id) {
        return jdbcClient.sql("""
                    SELECT id, view_name, description,
                           DBMS_LOB.SUBSTR(selected_columns, 4000, 1) AS selected_columns,
                           DBMS_LOB.SUBSTR(filter_criteria, 4000, 1) AS filter_criteria,
                           created_by, is_public,
                           TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
                           TO_CHAR(updated_at, 'YYYY-MM-DD HH24:MI') AS updated_at
                    FROM custom_report_views
                    WHERE id = ?
                """)
                .param(1, id)
                .query((rs, rowNum) -> new CustomReportView(
                        rs.getLong("id"),
                        rs.getString("view_name"),
                        rs.getString("description"),
                        rs.getString("selected_columns"),
                        rs.getString("filter_criteria"),
                        rs.getString("created_by"),
                        rs.getInt("is_public") == 1,
                        rs.getString("created_at"),
                        rs.getString("updated_at")))
                .optional();
    }

    @Transactional
    public CustomReportView createSavedView(String viewName, String description, String selectedColumns,
            String filterCriteria, String createdBy) {
        if (viewName == null || viewName.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Görünüm adı boş bırakılamaz.");
        }
        if (selectedColumns == null || selectedColumns.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Seçilen sütunlar boş bırakılamaz.");
        }

        Long newId = jdbcClient
                .sql("""
                            INSERT INTO custom_report_views (view_name, description, selected_columns, filter_criteria, created_by, is_public)
                            VALUES (:name, :desc, :cols, :filters, :user, 1)
                        """)
                .param("name", viewName.trim())
                .param("desc", description != null ? description.trim() : null)
                .param("cols", selectedColumns.trim())
                .param("filters", filterCriteria != null ? filterCriteria.trim() : "{}")
                .param("user", createdBy)
                .filterKeyColumn("id")
                .update((rs, num) -> rs.getLong(1));

        return findSavedViewById(newId).orElseThrow();
    }

    @Transactional
    public void deleteSavedView(Long id) {
        jdbcClient.sql("DELETE FROM custom_report_views WHERE id = ?").param(1, id).update();
    }

    public CustomReportResponse generateReport(CustomReportRequest req) {
        List<String> targetColumns = req.columns() != null && !req.columns().isEmpty()
                ? req.columns().stream().filter(ALLOWED_COLUMNS::contains).toList()
                : List.of("code", "barcode", "name", "category", "department", "location", "cost", "status");

        if (targetColumns.isEmpty()) {
            targetColumns = List.of("code", "name", "category", "department", "cost", "status");
        }

        StringBuilder sql = new StringBuilder(
                """
                            SELECT a.id,
                                   a.code,
                                   a.barcode,
                                   a.name,
                                   NVL(c.name, 'Genel Demirbaş') AS category_name,
                                   NVL(d.name, 'Belediye Geneli') AS department_name,
                                   NVL(b.name, '-') AS building_name,
                                   NVL(r.name, '-') AS room_name,
                                   a.location,
                                   NVL(p.first_name || ' ' || p.last_name, 'Depoda / Zimmetsiz') AS assignee_name,
                                   NVL(a.acquisition_value, 0) AS cost,
                                   TO_CHAR(a.acquisition_date, 'YYYY-MM-DD') AS purchase_date,
                                   TO_CHAR(a.warranty_end_date, 'YYYY-MM-DD') AS warranty_end,
                                   a.status,
                                   a.serial_number,
                                   a.brand,
                                   a.model_year,
                                   NVL(c.useful_life, 5) AS useful_life,
                                   GREATEST(1.00, NVL(a.acquisition_value, 0) - (NVL(a.acquisition_value, 0) / NVL(c.useful_life, 5)) * LEAST(NVL(c.useful_life, 5), GREATEST(1, EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM NVL(a.acquisition_date, CURRENT_DATE))))) AS net_book_value
                            FROM assets a
                            LEFT JOIN categories c ON a.category_id = c.id
                            LEFT JOIN departments d ON a.department_id = d.id
                            LEFT JOIN buildings b ON a.building_id = b.id
                            LEFT JOIN rooms r ON a.room_id = r.id
                            LEFT JOIN personnel p ON a.personnel_id = p.id
                            WHERE a.is_deleted = 0
                        """);

        List<Object> params = new ArrayList<>();

        // Tenant scope
        Long scopedDept = tenantQueryScope.resolveDepartmentScope(req.departmentId());
        if (scopedDept != null) {
            sql.append(" AND a.department_id = ?");
            params.add(scopedDept);
        }

        if (req.categoryId() != null) {
            sql.append(" AND a.category_id = ?");
            params.add(req.categoryId());
        }

        if (req.status() != null && !req.status().isBlank()) {
            sql.append(" AND UPPER(a.status) = ?");
            params.add(req.status().trim().toUpperCase());
        }

        if (req.q() != null && !req.q().isBlank()) {
            String q = "%" + req.q().trim().toLowerCase() + "%";
            sql.append(" AND (LOWER(a.code) LIKE ? OR LOWER(a.name) LIKE ? OR LOWER(a.barcode) LIKE ?)");
            params.add(q);
            params.add(q);
            params.add(q);
        }

        if (req.minCost() != null) {
            sql.append(" AND a.acquisition_value >= ?");
            params.add(req.minCost());
        }

        if (req.maxCost() != null) {
            sql.append(" AND a.acquisition_value <= ?");
            params.add(req.maxCost());
        }

        if (req.dateFrom() != null && !req.dateFrom().isBlank()) {
            sql.append(" AND a.acquisition_date >= TO_DATE(?, 'YYYY-MM-DD')");
            params.add(req.dateFrom());
        }

        if (req.dateTo() != null && !req.dateTo().isBlank()) {
            sql.append(" AND a.acquisition_date <= TO_DATE(?, 'YYYY-MM-DD')");
            params.add(req.dateTo());
        }

        sql.append(" ORDER BY a.id DESC FETCH FIRST 500 ROWS ONLY");

        var client = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            client.param(i + 1, params.get(i));
        }

        List<String> finalCols = targetColumns;
        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal totalCost = BigDecimal.ZERO;
        BigDecimal totalNetBookValue = BigDecimal.ZERO;

        var results = client.query().listOfRows();
        for (var row : results) {
            BigDecimal c = (BigDecimal) row.get("COST");
            BigDecimal nbv = (BigDecimal) row.get("NET_BOOK_VALUE");
            if (c != null)
                totalCost = totalCost.add(c);
            if (nbv != null)
                totalNetBookValue = totalNetBookValue.add(nbv);

            Map<String, Object> map = new LinkedHashMap<>();
            for (String col : finalCols) {
                switch (col) {
                    case "code" -> map.put("code", row.get("CODE"));
                    case "barcode" -> map.put("barcode", row.get("BARCODE"));
                    case "name" -> map.put("name", row.get("NAME"));
                    case "category" -> map.put("category", row.get("CATEGORY_NAME"));
                    case "department" -> map.put("department", row.get("DEPARTMENT_NAME"));
                    case "building" -> map.put("building", row.get("BUILDING_NAME"));
                    case "room" -> map.put("room", row.get("ROOM_NAME"));
                    case "location" -> map.put("location", row.get("LOCATION"));
                    case "assignee" -> map.put("assignee", row.get("ASSIGNEE_NAME"));
                    case "cost" -> map.put("cost", c != null ? c.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO);
                    case "netBookValue" ->
                        map.put("netBookValue", nbv != null ? nbv.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO);
                    case "purchaseDate" -> map.put("purchaseDate", row.get("PURCHASE_DATE"));
                    case "warrantyEnd" -> map.put("warrantyEnd", row.get("WARRANTY_END"));
                    case "status" -> map.put("status", row.get("STATUS"));
                    case "serialNumber" -> map.put("serialNumber", row.get("SERIAL_NUMBER"));
                    case "brand" -> map.put("brand", row.get("BRAND"));
                    case "modelYear" -> map.put("modelYear", row.get("MODEL_YEAR"));
                    case "usefulLife" -> map.put("usefulLife", row.get("USEFUL_LIFE"));
                }
            }
            rows.add(map);
        }

        return new CustomReportResponse(
                rows.size(),
                totalCost.setScale(2, RoundingMode.HALF_UP),
                totalNetBookValue.setScale(2, RoundingMode.HALF_UP),
                finalCols,
                rows);
    }
}
