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
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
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
            "serialNumber", "brand", "modelYear", "usefulLife"
    );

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
                        rs.getString("updated_at")
                ))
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
                        rs.getString("updated_at")
                ))
                .optional();
    }

    @Transactional
    public CustomReportView createSavedView(String viewName, String description, String selectedColumns, String filterCriteria, String createdBy) {
        if (viewName == null || viewName.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Görünüm adı boş bırakılamaz.");
        }
        if (selectedColumns == null || selectedColumns.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Seçilen sütunlar boş bırakılamaz.");
        }

        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcClient.sql("""
                    INSERT INTO custom_report_views (view_name, description, selected_columns, filter_criteria, created_by, is_public)
                    VALUES (:name, :desc, :cols, :filters, :user, 1)
                """)
                .param("name", viewName.trim())
                .param("desc", description != null ? description.trim() : null)
                .param("cols", selectedColumns.trim())
                .param("filters", filterCriteria != null ? filterCriteria.trim() : "{}")
                .param("user", createdBy)
                .update(keyHolder, "id");

        Number key = keyHolder.getKey();
        Long newId = key != null ? key.longValue() : jdbcClient.sql("SELECT MAX(id) FROM custom_report_views").query(Long.class).single();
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

        StringBuilder sql = new StringBuilder("""
            SELECT a.id,
                   a.code,
                   a.barcode,
                   a.name,
                   NVL(c.name, 'Genel Demirbaş') AS category_name,
                   NVL(d.name, 'Belediye Geneli') AS department_name,
                   NVL(b.name, '-') AS building_name,
                   NVL(r.name, '-') AS room_name,
                   NVL(a.location_info, '-') AS location_text,
                   NVL(a.assignee_name, 'Depoda / Zimmetsiz') AS assignee_name,
                   NVL(a.estimated_value, 0) AS cost,
                   TO_CHAR(a.acquisition_date, 'YYYY-MM-DD') AS purchase_date,
                   TO_CHAR(a.warranty_end_date, 'YYYY-MM-DD') AS warranty_end,
                   a.status,
                   a.serial_number,
                   NVL(a.brand_model, '-') AS brand_model,
                   NULL AS model_year,
                   EXTRACT(YEAR FROM a.acquisition_date) AS purchase_year
            FROM assets a
            LEFT JOIN asset_categories c ON a.category_id = c.id
            LEFT JOIN departments d ON a.department_id = d.id
            LEFT JOIN buildings b ON a.building_id = b.id
            LEFT JOIN rooms r ON a.room_id = r.id
            WHERE a.is_deleted = 0
        """);

        List<Object> params = new ArrayList<>();

        // Tenant scope
        sql.append(" AND ").append(tenantQueryScope.getAssetFilterClause("a"));
        if (req.departmentId() != null && tenantQueryScope.isFullScope()) {
            sql.append(" AND a.department_id = ?");
            params.add(req.departmentId());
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
        int currentYear = java.time.Year.now().getValue();
        for (var row : results) {
            Object cObj = row.get("COST");
            BigDecimal c = cObj instanceof BigDecimal bd ? bd : (cObj != null ? BigDecimal.valueOf(((Number) cObj).doubleValue()) : BigDecimal.ZERO);

            String catName = String.valueOf(row.get("CATEGORY_NAME"));
            int usefulLife = 5;
            if (catName.contains("Mobilya")) usefulLife = 10;
            else if (catName.contains("Araç") || catName.contains("Makine") || catName.contains("Taşıt")) usefulLife = 8;
            else if (catName.contains("İklimlendirme") || catName.contains("Teknik")) usefulLife = 10;
            else if (catName.contains("Bilişim") || catName.contains("Elektronik")) usefulLife = 4;
            else if (catName.contains("Temizlik")) usefulLife = 5;

            Object pyObj = row.get("PURCHASE_YEAR");
            int purchaseYear = pyObj != null ? ((Number) pyObj).intValue() : currentYear;
            int yearsPassed = Math.max(0, currentYear - purchaseYear);

            BigDecimal annualDepr = usefulLife > 0 ? c.divide(BigDecimal.valueOf(usefulLife), 2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
            BigDecimal accumDepr = annualDepr.multiply(BigDecimal.valueOf(Math.min(usefulLife, yearsPassed)));
            BigDecimal nbv = c.subtract(accumDepr).max(BigDecimal.valueOf(1.00));

            totalCost = totalCost.add(c);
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
                    case "location" -> map.put("location", row.get("LOCATION_TEXT"));
                    case "assignee" -> map.put("assignee", row.get("ASSIGNEE_NAME"));
                    case "cost" -> map.put("cost", c.setScale(2, RoundingMode.HALF_UP));
                    case "netBookValue" -> map.put("netBookValue", nbv.setScale(2, RoundingMode.HALF_UP));
                    case "purchaseDate" -> map.put("purchaseDate", row.get("PURCHASE_DATE"));
                    case "warrantyEnd" -> map.put("warrantyEnd", row.get("WARRANTY_END"));
                    case "status" -> map.put("status", row.get("STATUS"));
                    case "serialNumber" -> map.put("serialNumber", row.get("SERIAL_NUMBER"));
                    case "brand" -> map.put("brand", row.get("BRAND_MODEL"));
                    case "modelYear" -> map.put("modelYear", row.get("MODEL_YEAR"));
                    case "usefulLife" -> map.put("usefulLife", usefulLife);
                }
            }
            rows.add(map);
        }

        return new CustomReportResponse(
                rows.size(),
                totalCost.setScale(2, RoundingMode.HALF_UP),
                totalNetBookValue.setScale(2, RoundingMode.HALF_UP),
                finalCols,
                rows
        );
    }
}
