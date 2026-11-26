package tr.gov.gebze.varlik.enterprise;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.Period;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import jakarta.annotation.PostConstruct;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.common.PageResponse;
import tr.gov.gebze.varlik.common.SortValidator;
import tr.gov.gebze.varlik.security.TenantQueryScope;

@Repository
public class EnterpriseRepository {

    private final JdbcClient jdbcClient;
    private final TenantQueryScope tenantQueryScope;

    public EnterpriseRepository(JdbcClient jdbcClient, TenantQueryScope tenantQueryScope) {
        this.jdbcClient = jdbcClient;
        this.tenantQueryScope = tenantQueryScope;
    }

    // ==========================================
    // 1. DEPO & STOK
    // ==========================================
    public PageResponse<StockItem> findStockItemsPage(Long departmentId, String warehouse, String status, String q,
            String sort, int page, int size) {
        SortValidator.validatePagination(page, size);

        StringBuilder where = new StringBuilder(" WHERE 1=1");
        where.append(" AND ").append(tenantQueryScope.getStockItemFilterClause(null));
        List<Object> params = new ArrayList<>();

        if (departmentId != null) {
            where.append(" AND department_id = ?");
            params.add(departmentId);
        }
        if (warehouse != null && !warehouse.isBlank()) {
            where.append(" AND LOWER(warehouse_name) LIKE LOWER(?)");
            params.add("%" + warehouse.trim() + "%");
        }
        if (status != null && !status.isBlank() && !"Tümü".equalsIgnoreCase(status)) {
            where.append(" AND status = ?");
            params.add(status.trim());
        }
        if (q != null && !q.isBlank()) {
            where.append(" AND (LOWER(item_code) LIKE LOWER(?) OR LOWER(item_name) LIKE LOWER(?))");
            String term = "%" + q.trim() + "%";
            params.add(term);
            params.add(term);
        }

        String countSql = "SELECT COUNT(*) FROM (SELECT id FROM stock_items " + where + " FETCH FIRST 10001 ROWS ONLY)";
        var countSpec = jdbcClient.sql(countSql);
        for (int i = 0; i < params.size(); i++) {
            countSpec = countSpec.param(i + 1, params.get(i));
        }
        long total = countSpec.query(Long.class).single();

        String orderBy = SortValidator.buildOrderBy(sort, SortValidator.STOCK_SORT_FIELDS,
                "status DESC, current_quantity ASC, item_name ASC", "id ASC");

        String dataSql = """
                    SELECT id, item_code, item_name, category, warehouse_name, building_id, department_id,
                           current_quantity, min_threshold, unit, unit_price, status,
                           TO_CHAR(last_restocked_at, 'YYYY-MM-DD HH24:MI') AS last_restocked_at
                    FROM stock_items
                """ + where + " ORDER BY " + orderBy + " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";

        var dataSpec = jdbcClient.sql(dataSql);
        int idx = 1;
        for (Object p : params) {
            dataSpec = dataSpec.param(idx++, p);
        }
        dataSpec = dataSpec.param(idx++, (long) page * size);
        dataSpec = dataSpec.param(idx, size);

        List<StockItem> items = dataSpec.query(this::mapStockItem).list();
        return PageResponse.of(items, total, page, size);
    }

    public List<StockItem> findAllStockItems(Long departmentId, String warehouse, String status) {
        StringBuilder sql = new StringBuilder("""
                    SELECT id, item_code, item_name, category, warehouse_name, building_id, department_id,
                           current_quantity, min_threshold, unit, unit_price, status,
                           TO_CHAR(last_restocked_at, 'YYYY-MM-DD HH24:MI') AS last_restocked_at
                    FROM stock_items
                    WHERE 1=1
                """);
        sql.append(" AND ").append(tenantQueryScope.getStockItemFilterClause(null));
        List<Object> params = new ArrayList<>();
        if (departmentId != null) {
            sql.append(" AND department_id = ?");
            params.add(departmentId);
        }
        if (warehouse != null && !warehouse.isBlank()) {
            sql.append(" AND LOWER(warehouse_name) LIKE LOWER(?)");
            params.add("%" + warehouse.trim() + "%");
        }
        if (status != null && !status.isBlank()) {
            sql.append(" AND status = ?");
            params.add(status.trim());
        }
        sql.append(" ORDER BY status DESC, current_quantity ASC, item_name ASC");

        var spec = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            spec = spec.param(i + 1, params.get(i));
        }
        return spec.query(this::mapStockItem).list();
    }

    private StockItem mapStockItem(ResultSet rs, int rowNum) throws SQLException {
        return new StockItem(
                rs.getLong("id"),
                rs.getString("item_code"),
                rs.getString("item_name"),
                rs.getString("category"),
                rs.getString("warehouse_name"),
                rs.getObject("building_id") != null ? rs.getLong("building_id") : null,
                rs.getObject("department_id") != null ? rs.getLong("department_id") : null,
                rs.getDouble("current_quantity"),
                rs.getDouble("min_threshold"),
                rs.getString("unit"),
                rs.getDouble("unit_price"),
                rs.getString("status"),
                rs.getString("last_restocked_at"));
    }

    public List<StockTransaction> findStockTransactionsKeyset(Long cursor, int fetchCount, Long stockItemId,
            String txType) {
        StringBuilder sql = new StringBuilder("""
                    SELECT t.id, t.transaction_code, t.stock_item_id, s.item_name, t.tx_type, t.quantity, s.unit,
                           t.department_id, t.department_name, t.recipient_name, t.performed_by, t.notes,
                           TO_CHAR(t.tx_date, 'YYYY-MM-DD HH24:MI') AS tx_date
                    FROM stock_transactions t
                    JOIN stock_items s ON t.stock_item_id = s.id
                    WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        if (cursor != null) {
            sql.append(" AND t.id < ?");
            params.add(cursor);
        }
        if (stockItemId != null) {
            sql.append(" AND t.stock_item_id = ?");
            params.add(stockItemId);
        }
        if (txType != null && !txType.isBlank() && !"Tümü".equalsIgnoreCase(txType)) {
            sql.append(" AND t.tx_type = ?");
            params.add(txType.trim());
        }
        sql.append(" AND ").append(tenantQueryScope.getStockItemFilterClause("s"));
        sql.append(" ORDER BY t.id DESC FETCH FIRST ? ROWS ONLY");
        params.add(fetchCount);

        var spec = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            spec = spec.param(i + 1, params.get(i));
        }
        return spec.query(this::mapStockTransaction).list();
    }

    public List<StockTransaction> findStockTransactions(Long stockItemId) {
        StringBuilder sql = new StringBuilder("""
                    SELECT t.id, t.transaction_code, t.stock_item_id, s.item_name, t.tx_type, t.quantity, s.unit,
                           t.department_id, t.department_name, t.recipient_name, t.performed_by, t.notes,
                           TO_CHAR(t.tx_date, 'YYYY-MM-DD HH24:MI') AS tx_date
                    FROM stock_transactions t
                    JOIN stock_items s ON t.stock_item_id = s.id
                    WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        if (stockItemId != null) {
            sql.append(" AND t.stock_item_id = ?");
            params.add(stockItemId);
        }
        sql.append(" ORDER BY t.tx_date DESC, t.id DESC");

        var spec = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            spec = spec.param(i + 1, params.get(i));
        }
        return spec.query(this::mapStockTransaction).list();
    }

    private StockTransaction mapStockTransaction(ResultSet rs, int rowNum) throws SQLException {
        return new StockTransaction(
                rs.getLong("id"),
                rs.getString("transaction_code"),
                rs.getLong("stock_item_id"),
                rs.getString("item_name"),
                rs.getString("tx_type"),
                rs.getDouble("quantity"),
                rs.getString("unit"),
                rs.getObject("department_id") != null ? rs.getLong("department_id") : null,
                rs.getString("department_name"),
                rs.getString("recipient_name"),
                rs.getString("performed_by"),
                rs.getString("notes"),
                rs.getString("tx_date"));
    }

    public void addStockTransaction(Long stockItemId, String txType, Double quantity, Long deptId, String deptName,
            String recipient, String actor, String notes) {
        if (quantity == null || quantity <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hareket miktarı sıfırdan büyük olmalıdır.");
        }
        var itemMeta = jdbcClient
                .sql("SELECT current_quantity, COALESCE(weighted_avg_cost, unit_price, 0) AS avg_cost, unit_price FROM stock_items WHERE id = ? AND is_deleted = 0 FOR UPDATE")
                .param(1, stockItemId)
                .query((rs, rn) -> new double[]{rs.getDouble("current_quantity"), rs.getDouble("avg_cost"), rs.getDouble("unit_price")})
                .optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Stok kalemi bulunamadı: ID=" + stockItemId));

        double currentQty = itemMeta[0];
        double currentAvgCost = itemMeta[1] > 0 ? itemMeta[1] : itemMeta[2];

        if ("CIKIS".equalsIgnoreCase(txType)) {
            if (currentQty < quantity) {
                throw new ApiException(HttpStatus.CONFLICT,
                        String.format("Yetersiz stok miktarı: Mevcut stok %.2f, talep edilen çıkış %.2f.", currentQty, quantity));
            }
        }

        String txCode = "TX-STK-" + System.currentTimeMillis() % 1000000;
        jdbcClient
                .sql("""
                            INSERT INTO stock_transactions (transaction_code, stock_item_id, tx_type, quantity, unit_cost, department_id, department_name, recipient_name, performed_by, notes)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """)
                .param(1, txCode)
                .param(2, stockItemId)
                .param(3, txType)
                .param(4, quantity)
                .param(5, currentAvgCost)
                .param(6, deptId)
                .param(7, deptName)
                .param(8, recipient)
                .param(9, actor)
                .param(10, notes)
                .update();

        // TMY stok parti katmanı (stock_lots) & ağırlıklı ortalama güncellemesi
        if ("GIRIS".equalsIgnoreCase(txType)) {
            jdbcClient.sql("""
                INSERT INTO stock_lots (stock_item_id, lot_no, tif_no, received_qty, remaining_qty, unit_cost)
                VALUES (:sid, :lotNo, :tifNo, :qty, :qty, :cost)
            """)
            .param("sid", stockItemId)
            .param("lotNo", txCode)
            .param("tifNo", "TIF-150-" + txCode)
            .param("qty", quantity)
            .param("cost", currentAvgCost)
            .update();
        } else if ("CIKIS".equalsIgnoreCase(txType)) {
            // FIFO parti tüketimi (remaining_qty > 0 olan en eski partilerden düş)
            double remainingToConsume = quantity;
            var lots = jdbcClient.sql("SELECT id, remaining_qty FROM stock_lots WHERE stock_item_id = :sid AND remaining_qty > 0 ORDER BY received_at ASC, id ASC")
                    .param("sid", stockItemId)
                    .query((rs, rn) -> new double[]{rs.getLong("id"), rs.getDouble("remaining_qty")})
                    .list();
            for (double[] lot : lots) {
                if (remainingToConsume <= 0) break;
                long lotId = (long) lot[0];
                double avail = lot[1];
                double take = Math.min(avail, remainingToConsume);
                jdbcClient.sql("UPDATE stock_lots SET remaining_qty = remaining_qty - :take WHERE id = :id")
                        .param("take", take).param("id", lotId).update();
                remainingToConsume -= take;
            }
        }

        // Stok miktarını, ağırlıklı ortalama maliyeti ve durumunu güncelle
        double change = "CIKIS".equalsIgnoreCase(txType) ? -quantity : quantity;
        jdbcClient.sql("""
                    UPDATE stock_items
                    SET current_quantity = current_quantity + ?,
                        weighted_avg_cost = COALESCE(weighted_avg_cost, unit_price, 0),
                        status = CASE WHEN current_quantity + ? <= 0 THEN 'TUKENDI'
                                      WHEN current_quantity + ? <= min_threshold THEN 'KRITIK'
                                      ELSE 'NORMAL' END,
                        last_restocked_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                """)
                .param(1, change)
                .param(2, change)
                .param(3, change)
                .param(4, stockItemId)
                .update();
    }

    public Long createStockItem(
            String itemCode,
            String itemName,
            String category,
            String warehouseName,
            Long buildingId,
            Long departmentId,
            Double currentQuantity,
            Double minThreshold,
            String unit,
            Double unitPrice) {
        if (tenantQueryScope.isDeptManager() && tenantQueryScope.getDepartmentId() != null) {
            if (departmentId != null && !departmentId.equals(tenantQueryScope.getDepartmentId())) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "Müdürlük yöneticisi yalnızca kendi birimi adına stok kartı açabilir.");
            }
        }

        double qty = currentQuantity != null ? currentQuantity : 0.0;
        double min = minThreshold != null ? minThreshold : 10.0;
        String status = "NORMAL";
        if (qty <= 0) {
            status = "TUKENDI";
        } else if (qty <= min) {
            status = "KRITIK";
        }

        jdbcClient.sql("""
                    INSERT INTO stock_items (
                        item_code, item_name, category, warehouse_name,
                        building_id, department_id, current_quantity, min_threshold,
                        unit, unit_price, status, last_restocked_at, is_deleted
                    ) VALUES (
                        :itemCode, :itemName, :category, :warehouseName,
                        :buildingId, :departmentId, :currentQuantity, :minThreshold,
                        :unit, :unitPrice, :status, CURRENT_TIMESTAMP, 0
                    )
                """)
                .param("itemCode", itemCode)
                .param("itemName", itemName)
                .param("category", category != null && !category.isBlank() ? category : "Genel Sarf")
                .param("warehouseName", warehouseName != null && !warehouseName.isBlank() ? warehouseName : "Ana Ambar")
                .param("buildingId", buildingId)
                .param("departmentId", departmentId)
                .param("currentQuantity", qty)
                .param("minThreshold", min)
                .param("unit", unit != null && !unit.isBlank() ? unit : "Adet")
                .param("unitPrice", unitPrice != null ? unitPrice : 0.0)
                .param("status", status)
                .update();

        return jdbcClient.sql(
                "SELECT id FROM stock_items WHERE item_code = :itemCode AND is_deleted = 0 ORDER BY id DESC FETCH FIRST 1 ROWS ONLY")
                .param("itemCode", itemCode)
                .query(Long.class).single();
    }

    // ==========================================
    // 2. ARAÇ & FİLO VE İŞ MAKİNELERİ
    // ==========================================
    public PageResponse<FleetVehicle> findVehiclesPage(Long departmentId, String vehicleType, String status, String q,
            String sort, int page, int size) {
        SortValidator.validatePagination(page, size);

        StringBuilder where = new StringBuilder(" WHERE 1=1");
        where.append(" AND ").append(tenantQueryScope.getFleetFilterClause(null));
        List<Object> params = new ArrayList<>();

        if (departmentId != null) {
            where.append(" AND department_id = ?");
            params.add(departmentId);
        }
        if (vehicleType != null && !vehicleType.isBlank() && !"Tümü".equalsIgnoreCase(vehicleType)) {
            where.append(" AND vehicle_type = ?");
            params.add(vehicleType.trim());
        }
        if (status != null && !status.isBlank() && !"Tümü".equalsIgnoreCase(status)) {
            where.append(" AND status = ?");
            params.add(status.trim());
        }
        if (q != null && !q.isBlank()) {
            where.append(
                    " AND (LOWER(plate_number) LIKE LOWER(?) OR LOWER(vehicle_code) LIKE LOWER(?) OR LOWER(brand_model) LIKE LOWER(?) OR LOWER(assigned_driver) LIKE LOWER(?))");
            String term = "%" + q.trim() + "%";
            params.add(term);
            params.add(term);
            params.add(term);
            params.add(term);
        }

        String countSql = "SELECT COUNT(*) FROM (SELECT id FROM fleet_vehicles " + where
                + " FETCH FIRST 10001 ROWS ONLY)";
        var countSpec = jdbcClient.sql(countSql);
        for (int i = 0; i < params.size(); i++) {
            countSpec = countSpec.param(i + 1, params.get(i));
        }
        long total = countSpec.query(Long.class).single();

        String orderBy = SortValidator.buildOrderBy(sort, SortValidator.FLEET_SORT_FIELDS, "id ASC", "id ASC");

        String dataSql = """
                    SELECT id, plate_number, vehicle_code, vehicle_type, brand_model, model_year,
                           department_id, department_name, assigned_driver, current_km, fuel_type,
                           TO_CHAR(inspection_date, 'YYYY-MM-DD') AS inspection_date,
                           TO_CHAR(insurance_date, 'YYYY-MM-DD') AS insurance_date,
                           TO_CHAR(kasko_date, 'YYYY-MM-DD') AS kasko_date,
                           status, notes,
                           TO_CHAR(updated_at, 'YYYY-MM-DD HH24:MI') AS updated_at
                    FROM fleet_vehicles
                """ + where + " ORDER BY " + orderBy + " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";

        var dataSpec = jdbcClient.sql(dataSql);
        int idx = 1;
        for (Object p : params) {
            dataSpec = dataSpec.param(idx++, p);
        }
        dataSpec = dataSpec.param(idx++, (long) page * size);
        dataSpec = dataSpec.param(idx, size);

        List<FleetVehicle> items = dataSpec.query(this::mapFleetVehicle).list();
        return PageResponse.of(items, total, page, size);
    }

    public List<FleetVehicle> findAllVehicles(Long departmentId, String vehicleType, String status) {
        StringBuilder sql = new StringBuilder("""
                    SELECT id, plate_number, vehicle_code, vehicle_type, brand_model, model_year,
                           department_id, department_name, assigned_driver, current_km, fuel_type,
                           TO_CHAR(inspection_date, 'YYYY-MM-DD') AS inspection_date,
                           TO_CHAR(insurance_date, 'YYYY-MM-DD') AS insurance_date,
                           TO_CHAR(kasko_date, 'YYYY-MM-DD') AS kasko_date,
                           status, notes,
                           TO_CHAR(updated_at, 'YYYY-MM-DD HH24:MI') AS updated_at
                    FROM fleet_vehicles
                    WHERE 1=1
                """);
        sql.append(" AND ").append(tenantQueryScope.getFleetFilterClause(null));
        List<Object> params = new ArrayList<>();
        if (departmentId != null) {
            sql.append(" AND department_id = ?");
            params.add(departmentId);
        }
        if (vehicleType != null && !vehicleType.isBlank()) {
            sql.append(" AND vehicle_type = ?");
            params.add(vehicleType.trim());
        }
        if (status != null && !status.isBlank()) {
            sql.append(" AND status = ?");
            params.add(status.trim());
        }
        sql.append(" ORDER BY id ASC");

        var spec = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            spec = spec.param(i + 1, params.get(i));
        }
        return spec.query(this::mapFleetVehicle).list();
    }

    private FleetVehicle mapFleetVehicle(ResultSet rs, int rowNum) throws SQLException {
        return new FleetVehicle(
                rs.getLong("id"),
                rs.getString("plate_number"),
                rs.getString("vehicle_code"),
                rs.getString("vehicle_type"),
                rs.getString("brand_model"),
                rs.getInt("model_year"),
                rs.getObject("department_id") != null ? rs.getLong("department_id") : null,
                rs.getString("department_name"),
                rs.getString("assigned_driver"),
                rs.getInt("current_km"),
                rs.getString("fuel_type"),
                rs.getString("inspection_date"),
                rs.getString("insurance_date"),
                rs.getString("kasko_date"),
                rs.getString("status"),
                rs.getString("notes"),
                rs.getString("updated_at"));
    }

    public void updateVehicleStatus(Long id, String status, Integer km, String driver) {
        jdbcClient
                .sql("""
                            UPDATE fleet_vehicles
                            SET status = ?, current_km = COALESCE(?, current_km), assigned_driver = COALESCE(?, assigned_driver), updated_at = CURRENT_TIMESTAMP
                            WHERE id = ?
                        """)
                .param(1, status)
                .param(2, km)
                .param(3, driver)
                .param(4, id)
                .update();
    }

    public Optional<Long> getVehicleDepartmentId(Long vehicleId) {
        return jdbcClient.sql("SELECT department_id FROM fleet_vehicles WHERE id = ?")
                .param(1, vehicleId)
                .query(Long.class)
                .optional();
    }

    // ==========================================
    // 3. SATIN ALMA VE TEDARİK
    // ==========================================
    public PageResponse<ProcurementOrder> findProcurementOrdersPage(Long departmentId, String status, String q,
            String sort, int page, int size) {
        SortValidator.validatePagination(page, size);

        StringBuilder where = new StringBuilder(" WHERE 1=1");
        where.append(" AND ").append(tenantQueryScope.getProcurementFilterClause(null));
        List<Object> params = new ArrayList<>();

        if (departmentId != null) {
            where.append(" AND department_id = ?");
            params.add(departmentId);
        }
        if (status != null && !status.isBlank() && !"Tümü".equalsIgnoreCase(status)) {
            where.append(" AND status = ?");
            params.add(status.trim());
        }
        if (q != null && !q.isBlank()) {
            where.append(
                    " AND (LOWER(order_no) LIKE LOWER(?) OR LOWER(title) LIKE LOWER(?) OR LOWER(supplier_name) LIKE LOWER(?))");
            String term = "%" + q.trim() + "%";
            params.add(term);
            params.add(term);
            params.add(term);
        }

        String countSql = "SELECT COUNT(*) FROM (SELECT id FROM procurement_orders " + where
                + " FETCH FIRST 10001 ROWS ONLY)";
        var countSpec = jdbcClient.sql(countSql);
        for (int i = 0; i < params.size(); i++) {
            countSpec = countSpec.param(i + 1, params.get(i));
        }
        long total = countSpec.query(Long.class).single();

        String orderBy = SortValidator.buildOrderBy(sort, SortValidator.PROCUREMENT_SORT_FIELDS,
                "order_date DESC, id DESC", "id DESC");

        String dataSql = """
                    SELECT id, order_no, title, department_id, department_name, procurement_type,
                           supplier_name, estimated_budget, final_amount, status, requested_by,
                           TO_CHAR(order_date, 'YYYY-MM-DD') AS order_date,
                           TO_CHAR(delivery_date, 'YYYY-MM-DD') AS delivery_date,
                           description
                    FROM procurement_orders
                """ + where + " ORDER BY " + orderBy + " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";

        var dataSpec = jdbcClient.sql(dataSql);
        int idx = 1;
        for (Object p : params) {
            dataSpec = dataSpec.param(idx++, p);
        }
        dataSpec = dataSpec.param(idx++, (long) page * size);
        dataSpec = dataSpec.param(idx, size);

        List<ProcurementOrder> items = dataSpec.query(this::mapProcurementOrder).list();
        return PageResponse.of(items, total, page, size);
    }

    public List<ProcurementOrder> findAllProcurementOrders(Long departmentId, String status) {
        StringBuilder sql = new StringBuilder("""
                    SELECT id, order_no, title, department_id, department_name, procurement_type,
                           supplier_name, estimated_budget, final_amount, status, requested_by,
                           TO_CHAR(order_date, 'YYYY-MM-DD') AS order_date,
                           TO_CHAR(delivery_date, 'YYYY-MM-DD') AS delivery_date,
                           description
                    FROM procurement_orders
                    WHERE 1=1
                """);
        sql.append(" AND ").append(tenantQueryScope.getProcurementFilterClause(null));
        List<Object> params = new ArrayList<>();
        if (departmentId != null) {
            sql.append(" AND department_id = ?");
            params.add(departmentId);
        }
        if (status != null && !status.isBlank()) {
            sql.append(" AND status = ?");
            params.add(status.trim());
        }
        sql.append(" ORDER BY order_date DESC, id DESC");

        var spec = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            spec = spec.param(i + 1, params.get(i));
        }
        return spec.query(this::mapProcurementOrder).list();
    }

    private ProcurementOrder mapProcurementOrder(ResultSet rs, int rowNum) throws SQLException {
        return new ProcurementOrder(
                rs.getLong("id"),
                rs.getString("order_no"),
                rs.getString("title"),
                rs.getObject("department_id") != null ? rs.getLong("department_id") : null,
                rs.getString("department_name"),
                rs.getString("procurement_type"),
                rs.getString("supplier_name"),
                rs.getDouble("estimated_budget"),
                rs.getObject("final_amount") != null ? rs.getDouble("final_amount") : null,
                rs.getString("status"),
                rs.getString("requested_by"),
                rs.getString("order_date"),
                rs.getString("delivery_date"),
                rs.getString("description"));
    }

    // ==========================================
    // 4. SAYIM VE ENVANTER KONTROLÜ
    // ==========================================
    public List<InventoryAudit> findAllAudits() {
        String filter = tenantQueryScope.getAuditFilterClause(null);
        return jdbcClient.sql("""
                SELECT id, audit_code, title, building_id, department_id, scope_description,
                       total_expected, total_scanned, total_missing, total_excess, status,
                       TO_CHAR(started_at, 'YYYY-MM-DD HH24:MI') AS started_at,
                       TO_CHAR(completed_at, 'YYYY-MM-DD HH24:MI') AS completed_at,
                       lead_auditor, notes
                FROM inventory_audits
                WHERE """ + filter + """
                    ORDER BY started_at DESC, id DESC
                """).query((rs, rowNum) -> new InventoryAudit(
                rs.getLong("id"),
                rs.getString("audit_code"),
                rs.getString("title"),
                rs.getObject("building_id") != null ? rs.getLong("building_id") : null,
                rs.getObject("department_id") != null ? rs.getLong("department_id") : null,
                rs.getString("scope_description"),
                rs.getInt("total_expected"),
                rs.getInt("total_scanned"),
                rs.getInt("total_missing"),
                rs.getInt("total_excess"),
                rs.getString("status"),
                rs.getString("started_at"),
                rs.getString("completed_at"),
                rs.getString("lead_auditor"),
                rs.getString("notes"))).list();
    }

    public List<AuditScan> findAuditScans(Long auditId) {
        return jdbcClient.sql("""
                    SELECT id, audit_id, asset_id, asset_code, asset_name, expected_location,
                           scanned_location, match_status,
                           TO_CHAR(scanned_at, 'YYYY-MM-DD HH24:MI') AS scanned_at,
                           scanned_by, notes, scan_source
                    FROM audit_scans
                    WHERE audit_id = ?
                    ORDER BY scanned_at DESC, id DESC
                """)
                .param(1, auditId)
                .query((rs, rowNum) -> new AuditScan(
                        rs.getLong("id"),
                        rs.getLong("audit_id"),
                        rs.getObject("asset_id") != null ? rs.getLong("asset_id") : null,
                        rs.getString("asset_code"),
                        rs.getString("asset_name"),
                        rs.getString("expected_location"),
                        rs.getString("scanned_location"),
                        rs.getString("match_status"),
                        rs.getString("scanned_at"),
                        rs.getString("scanned_by"),
                        rs.getString("notes"),
                        rs.getString("scan_source") != null ? rs.getString("scan_source") : "BARCODE"))
                .list();
    }

    public AuditScanResult recordAuditScan(Long auditId, String assetCode, String scannedLoc, String scannedBy) {
        return recordAuditScan(auditId, assetCode, scannedLoc, scannedBy, "BARCODE");
    }

    public AuditScanResult recordAuditScan(Long auditId, String assetCode, String scannedLoc, String scannedBy,
            String scanSource) {
        String source = (scanSource != null && !scanSource.isBlank()) ? scanSource.trim().toUpperCase(Locale.ROOT)
                : "BARCODE";
        if (!List.of("BARCODE", "QR_CODE", "CAMERA", "RFID", "MANUAL").contains(source)) {
            source = "BARCODE";
        }
        // Varlık bilgilerini çek
        var assetOpt = jdbcClient.sql("""
                    SELECT id, code, name, location_info
                    FROM assets
                    WHERE code = ? OR barcode = ?
                """)
                .param(1, assetCode)
                .param(2, assetCode)
                .query((rs, rowNum) -> Map.of(
                        "id", rs.getLong("id"),
                        "code", rs.getString("code"),
                        "name", rs.getString("name"),
                        "loc",
                        rs.getString("location_info") != null ? rs.getString("location_info") : "Tanımsız Konum"))
                .optional();

        if (assetOpt.isPresent()) {
            var a = assetOpt.get();
            String expLoc = (String) a.get("loc");
            boolean match = (scannedLoc == null || scannedLoc.isBlank()
                    || expLoc.toLowerCase().contains(scannedLoc.toLowerCase())
                    || scannedLoc.toLowerCase().contains(expLoc.toLowerCase()));
            String status = match ? "DOGRU_KONUM" : "FARKLI_KONUMDA";
            String finalScannedLoc = (scannedLoc != null && !scannedLoc.isBlank()) ? scannedLoc : expLoc;

            jdbcClient
                    .sql("""
                                INSERT INTO audit_scans (audit_id, asset_id, asset_code, asset_name, expected_location, scanned_location, match_status, scanned_by, notes, scan_source)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """)
                    .param(1, auditId)
                    .param(2, a.get("id"))
                    .param(3, a.get("code"))
                    .param(4, a.get("name"))
                    .param(5, expLoc)
                    .param(6, finalScannedLoc)
                    .param(7, status)
                    .param(8, scannedBy)
                    .param(9, match ? "Konum doğrulandı." : "Farklı oda/katta tespit edildi.")
                    .param(10, source)
                    .update();

            jdbcClient.sql("UPDATE inventory_audits SET total_scanned = total_scanned + 1 WHERE id = ?")
                    .param(1, auditId)
                    .update();

            String msg = match ? "'" + a.get("code") + "' doğru konumunda sayıma işlendi."
                    : "'" + a.get("code") + "' farklı bir konumda (" + finalScannedLoc + ") tespit edildi.";

            return new AuditScanResult("SUCCESS", status, null, (String) a.get("code"), (String) a.get("name"), expLoc,
                    finalScannedLoc, msg);
        } else {
            String finalScannedLoc = (scannedLoc != null && !scannedLoc.isBlank()) ? scannedLoc : "Bilinmiyor";
            jdbcClient
                    .sql("""
                                INSERT INTO audit_scans (audit_id, asset_code, asset_name, expected_location, scanned_location, match_status, scanned_by, notes, scan_source)
                                VALUES (?, ?, ?, 'Bilinmiyor', ?, 'FAZLA_KAYITSIZ', ?, 'Sistemde kayıtlı olmayan demirbaş tespit edildi.', ?)
                            """)
                    .param(1, auditId)
                    .param(2, assetCode)
                    .param(3, "Kayıtsız / Fazla Varlık")
                    .param(4, finalScannedLoc)
                    .param(5, scannedBy)
                    .param(6, source)
                    .update();

            jdbcClient.sql("UPDATE inventory_audits SET total_excess = total_excess + 1 WHERE id = ?")
                    .param(1, auditId)
                    .update();

            return new AuditScanResult("SUCCESS", "FAZLA_KAYITSIZ", null, assetCode, "Kayıtsız / Fazla Varlık",
                    "Bilinmiyor", finalScannedLoc,
                    "'" + assetCode + "' barkodu sistemde bulunamadı (Kayıtsız Varlık).");
        }
    }

    public InventoryAudit findAuditById(Long id) {
        return jdbcClient.sql("""
                    SELECT id, audit_code, title, building_id, department_id, room_id, scope_description,
                           total_expected, total_scanned, total_missing, total_excess, status,
                           TO_CHAR(started_at, 'YYYY-MM-DD HH24:MI') AS started_at,
                           TO_CHAR(completed_at, 'YYYY-MM-DD HH24:MI') AS completed_at,
                           lead_auditor, notes
                    FROM inventory_audits
                    WHERE id = ?
                """)
                .param(1, id)
                .query((rs, rowNum) -> new InventoryAudit(
                        rs.getLong("id"),
                        rs.getString("audit_code"),
                        rs.getString("title"),
                        rs.getObject("building_id") != null ? rs.getLong("building_id") : null,
                        rs.getObject("department_id") != null ? rs.getLong("department_id") : null,
                        rs.getObject("room_id") != null ? rs.getLong("room_id") : null,
                        rs.getString("scope_description"),
                        rs.getInt("total_expected"),
                        rs.getInt("total_scanned"),
                        rs.getInt("total_missing"),
                        rs.getInt("total_excess"),
                        rs.getString("status"),
                        rs.getString("started_at"),
                        rs.getString("completed_at"),
                        rs.getString("lead_auditor"),
                        rs.getString("notes")))
                .optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Sayım kaydı bulunamadı (ID: " + id + ")."));
    }

    public InventoryAudit createAudit(CreateAuditRequest req, String leadAuditor) {
        String title = req.title() != null && !req.title().isBlank() ? req.title().trim() : "Genel Sayım";
        String scopeDesc = req.scopeDescription() != null && !req.scopeDescription().isBlank()
                ? req.scopeDescription().trim()
                : "Müdürlük ve Alan Sayımı";
        String auditor = leadAuditor != null && !leadAuditor.isBlank() ? leadAuditor : "Sayım Kurulu";

        StringBuilder countSql = new StringBuilder("""
                    SELECT COUNT(*) FROM assets
                    WHERE is_deleted = 0 AND lifecycle_status IN ('KULLANIMDA', 'DEPO')
                """);
        List<Object> countParams = new ArrayList<>();
        if (req.roomId() != null) {
            countSql.append(" AND room_id = ?");
            countParams.add(req.roomId());
        } else if (req.buildingId() != null) {
            countSql.append(" AND building_id = ?");
            countParams.add(req.buildingId());
        }
        if (req.departmentId() != null) {
            countSql.append(" AND department_id = ?");
            countParams.add(req.departmentId());
        }

        var countClient = jdbcClient.sql(countSql.toString());
        for (int i = 0; i < countParams.size(); i++) {
            countClient.param(i + 1, countParams.get(i));
        }
        Integer expectedCount = countClient.query(Integer.class).single();
        int totalExpected = expectedCount != null ? expectedCount : 0;

        String datePart = java.time.LocalDate.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyyMMdd"));
        int randSuffix = java.util.concurrent.ThreadLocalRandom.current().nextInt(1000, 9999);
        String auditCode = "SYM-" + datePart + "-" + randSuffix;

        jdbcClient.sql("""
                    INSERT INTO inventory_audits (
                        audit_code, title, building_id, department_id, room_id, scope_description,
                        total_expected, total_scanned, total_missing, total_excess, status,
                        started_at, lead_auditor, notes
                    ) VALUES (
                        ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, 'DEVAM_EDIYOR', CURRENT_TIMESTAMP, ?, ?
                    )
                """)
                .param(1, auditCode)
                .param(2, title)
                .param(3, req.buildingId())
                .param(4, req.departmentId())
                .param(5, req.roomId())
                .param(6, scopeDesc)
                .param(7, totalExpected)
                .param(8, totalExpected)
                .param(9, auditor)
                .param(10, req.notes())
                .update();

        Long id = jdbcClient.sql("SELECT id FROM inventory_audits WHERE audit_code = ?")
                .param(1, auditCode)
                .query(Long.class)
                .single();

        return findAuditById(id);
    }

    public InventoryAudit completeAudit(Long auditId) {
        jdbcClient.sql("""
                    UPDATE inventory_audits
                    SET status = 'TAMAMLANDI',
                        completed_at = CURRENT_TIMESTAMP,
                        total_missing = GREATEST(0, total_expected - total_scanned)
                    WHERE id = ?
                """)
                .param(1, auditId)
                .update();

        return findAuditById(auditId);
    }

    public AuditFullReport getAuditReport(Long auditId) {
        InventoryAudit audit = findAuditById(auditId);
        List<AuditScan> scans = findAuditScans(auditId);

        String deptName = audit.departmentId() != null
                ? jdbcClient.sql("SELECT name FROM departments WHERE id = ?").param(1, audit.departmentId())
                        .query(String.class).optional().orElse("Müdürlük Belirtilmedi")
                : "Tüm Müdürlükler";

        String bldName = audit.buildingId() != null
                ? jdbcClient.sql("SELECT name FROM buildings WHERE id = ?").param(1, audit.buildingId())
                        .query(String.class).optional().orElse("Bina Belirtilmedi")
                : "Tüm Hizmet Binaları";

        String roomName = audit.roomId() != null
                ? jdbcClient.sql("SELECT name FROM rooms WHERE id = ?").param(1, audit.roomId()).query(String.class)
                        .optional().orElse("Oda Belirtilmedi")
                : "Tüm Odalar / Alanlar";

        int matched = 0;
        int relocated = 0;
        int excess = 0;
        for (AuditScan s : scans) {
            if ("DOGRU_KONUM".equalsIgnoreCase(s.matchStatus()))
                matched++;
            else if ("FARKLI_KONUMDA".equalsIgnoreCase(s.matchStatus()))
                relocated++;
            else if ("FAZLA_KAYITSIZ".equalsIgnoreCase(s.matchStatus()))
                excess++;
        }

        StringBuilder missingSql = new StringBuilder("""
                    SELECT a.id, a.code, a.name, c.name AS category_name, a.location_info, a.serial_number
                    FROM assets a
                    LEFT JOIN asset_categories c ON c.id = a.category_id
                    WHERE a.is_deleted = 0 AND a.lifecycle_status IN ('KULLANIMDA', 'DEPO')
                """);
        List<Object> missingParams = new ArrayList<>();
        if (audit.roomId() != null) {
            missingSql.append(" AND a.room_id = ?");
            missingParams.add(audit.roomId());
        } else if (audit.buildingId() != null) {
            missingSql.append(" AND a.building_id = ?");
            missingParams.add(audit.buildingId());
        }
        if (audit.departmentId() != null) {
            missingSql.append(" AND a.department_id = ?");
            missingParams.add(audit.departmentId());
        }
        missingSql.append(
                " AND a.id NOT IN (SELECT scan.asset_id FROM audit_scans scan WHERE scan.audit_id = ? AND scan.asset_id IS NOT NULL)");
        missingParams.add(auditId);

        var mClient = jdbcClient.sql(missingSql.toString());
        for (int i = 0; i < missingParams.size(); i++) {
            mClient.param(i + 1, missingParams.get(i));
        }

        List<AuditFullReport.MissingAssetItem> missingItems = mClient
                .query((rs, rowNum) -> new AuditFullReport.MissingAssetItem(
                        rs.getLong("id"),
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getString("category_name") != null ? rs.getString("category_name") : "Demirbaş",
                        rs.getString("location_info") != null ? rs.getString("location_info") : "Bilinmiyor",
                        rs.getString("serial_number") != null ? rs.getString("serial_number") : "-"))
                .list();

        int totalMissing = missingItems.size();
        int totalExpected = audit.totalExpected();
        double matchRate = totalExpected > 0 ? ((double) matched / totalExpected) * 100.0 : 100.0;
        matchRate = Math.round(matchRate * 10.0) / 10.0;

        return new AuditFullReport(
                audit.id(),
                audit.auditCode(),
                audit.title(),
                audit.scopeDescription(),
                audit.status(),
                audit.startedAt(),
                audit.completedAt(),
                audit.leadAuditor(),
                deptName,
                bldName,
                roomName,
                totalExpected,
                audit.totalScanned(),
                matched,
                relocated,
                totalMissing,
                excess,
                matchRate,
                scans,
                missingItems,
                audit.leadAuditor() != null ? audit.leadAuditor() : "Sayım Kurulu Başkanı",
                "Mehmet Demir (Sayım Üyesi)",
                "Ayşe Kaya (Sayım Üyesi)",
                "Taşınır Kayıt Yetkilisi",
                "Taslak şablon; format ve hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir.");
    }

    public AuditReconciliationSummary getAuditReconciliation(Long auditId) {
        var auditMap = jdbcClient.sql(
                "SELECT id, audit_code, title, total_expected, total_scanned, total_excess FROM inventory_audits WHERE id = ?")
                .param(1, auditId)
                .query((rs, rowNum) -> Map.of(
                        "id", rs.getLong("id"),
                        "code", rs.getString("audit_code"),
                        "title", rs.getString("title"),
                        "expected", rs.getInt("total_expected"),
                        "scanned", rs.getInt("total_scanned"),
                        "excess", rs.getInt("total_excess")))
                .optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Sayım kaydı bulunamadı: " + auditId));

        int matched = jdbcClient
                .sql("SELECT COUNT(*) FROM audit_scans WHERE audit_id = ? AND match_status = 'DOGRU_KONUM'")
                .param(1, auditId).query(Integer.class).single();

        int different = jdbcClient
                .sql("SELECT COUNT(*) FROM audit_scans WHERE audit_id = ? AND match_status = 'FARKLI_KONUMDA'")
                .param(1, auditId).query(Integer.class).single();

        int totalExpected = (int) auditMap.get("expected");
        int totalScanned = (int) auditMap.get("scanned");
        int totalExcess = (int) auditMap.get("excess");
        int totalMissing = Math.max(0, totalExpected - matched - different);
        double rate = totalExpected > 0
                ? Math.min(100.0, Math.round(((double) (matched + different) / totalExpected) * 1000.0) / 10.0)
                : 0.0;

        // Henüz sayılmamış varlıklar (Sayıma dahil olup audit_scans'te olmayanlar)
        String assetFilter = tenantQueryScope.getAssetFilterClause("a");
        List<Map<String, Object>> missingAssets = jdbcClient.sql("""
                SELECT a.id, a.code, a.name, a.barcode, a.location_info, d.name AS dept_name
                FROM assets a
                LEFT JOIN departments d ON d.id = a.department_id
                WHERE a.is_deleted = 0 AND a.is_active = 1
                  AND """ + assetFilter + """
                      AND a.id NOT IN (
                          SELECT s.asset_id FROM audit_scans s WHERE s.audit_id = ? AND s.asset_id IS NOT NULL
                      )
                    FETCH FIRST 50 ROWS ONLY
                """)
                .param(1, auditId)
                .query((rs, rowNum) -> Map.of(
                        "id", (Object) rs.getLong("id"),
                        "code", rs.getString("code") != null ? rs.getString("code") : "",
                        "name", rs.getString("name") != null ? rs.getString("name") : "",
                        "barcode", rs.getString("barcode") != null ? rs.getString("barcode") : "",
                        "location", rs.getString("location_info") != null ? rs.getString("location_info") : "-",
                        "department", rs.getString("dept_name") != null ? rs.getString("dept_name") : "-"))
                .list();

        return new AuditReconciliationSummary(
                (Long) auditMap.get("id"),
                (String) auditMap.get("code"),
                (String) auditMap.get("title"),
                totalExpected,
                totalScanned,
                matched,
                different,
                totalExcess,
                totalMissing,
                rate,
                missingAssets);
    }

    public Optional<Long> getAuditDepartmentId(Long auditId) {
        return jdbcClient.sql("SELECT department_id FROM inventory_audits WHERE id = ?")
                .param(1, auditId)
                .query(Long.class)
                .optional();
    }

    // ==========================================
    // 5. BELGE VE EVRAK YÖNETİMİ
    // ==========================================
    public PageResponse<AssetDocument> findDocumentsPage(Long assetId, String docType, String q, String sort, int page,
            int size) {
        SortValidator.validatePagination(page, size);

        StringBuilder where = new StringBuilder(" WHERE 1=1");
        if (tenantQueryScope.isStaff()) {
            where.append(" AND d.asset_id IS NOT NULL AND a.is_active = 1 AND a.is_deleted = 0 AND ")
                    .append(tenantQueryScope.getAssetFilterClause("a"));
        } else {
            where.append(" AND (d.asset_id IS NULL OR (a.is_active = 1 AND a.is_deleted = 0 AND ")
                    .append(tenantQueryScope.getAssetFilterClause("a")).append("))");
        }
        List<Object> params = new ArrayList<>();

        if (assetId != null) {
            where.append(" AND d.asset_id = ?");
            params.add(assetId);
        }
        if (docType != null && !docType.isBlank() && !"Tümü".equalsIgnoreCase(docType)) {
            where.append(" AND d.document_type = ?");
            params.add(docType.trim());
        }
        if (q != null && !q.isBlank()) {
            where.append(
                    " AND (LOWER(d.doc_code) LIKE LOWER(?) OR LOWER(d.title) LIKE LOWER(?) OR LOWER(d.document_no) LIKE LOWER(?) OR LOWER(d.asset_name) LIKE LOWER(?))");
            String term = "%" + q.trim() + "%";
            params.add(term);
            params.add(term);
            params.add(term);
            params.add(term);
        }

        String countSql = "SELECT COUNT(*) FROM (SELECT d.id FROM asset_documents d LEFT JOIN assets a ON d.asset_id = a.id "
                + where + " FETCH FIRST 10001 ROWS ONLY)";
        var countSpec = jdbcClient.sql(countSql);
        for (int i = 0; i < params.size(); i++) {
            countSpec = countSpec.param(i + 1, params.get(i));
        }
        long total = countSpec.query(Long.class).single();

        String orderBy = SortValidator.buildOrderBy(sort, SortValidator.DOCUMENT_SORT_FIELDS,
                "d.created_at DESC, d.id DESC", "d.id DESC");

        String dataSql = """
                    SELECT d.id, d.doc_code, d.asset_id, d.asset_name, d.document_type, d.title, d.document_no,
                           d.file_name, d.file_size_kb, d.issued_by,
                           TO_CHAR(d.valid_until, 'YYYY-MM-DD') AS valid_until,
                           d.notes,
                           TO_CHAR(d.created_at, 'YYYY-MM-DD HH24:MI') AS created_at
                    FROM asset_documents d
                    LEFT JOIN assets a ON d.asset_id = a.id
                """ + where + " ORDER BY " + orderBy + " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";

        var dataSpec = jdbcClient.sql(dataSql);
        int idx = 1;
        for (Object p : params) {
            dataSpec = dataSpec.param(idx++, p);
        }
        dataSpec = dataSpec.param(idx++, (long) page * size);
        dataSpec = dataSpec.param(idx, size);

        List<AssetDocument> items = dataSpec.query(this::mapAssetDocument).list();
        return PageResponse.of(items, total, page, size);
    }

    public List<AssetDocument> findAllDocuments(Long assetId, String docType) {
        StringBuilder sql = new StringBuilder("""
                    SELECT d.id, d.doc_code, d.asset_id, d.asset_name, d.document_type, d.title, d.document_no,
                           d.file_name, d.file_size_kb, d.issued_by,
                           TO_CHAR(d.valid_until, 'YYYY-MM-DD') AS valid_until,
                           d.notes,
                           TO_CHAR(d.created_at, 'YYYY-MM-DD HH24:MI') AS created_at
                    FROM asset_documents d
                    LEFT JOIN assets a ON d.asset_id = a.id
                    WHERE 1=1
                """);
        if (tenantQueryScope.isStaff()) {
            sql.append(" AND d.asset_id IS NOT NULL AND a.is_active = 1 AND a.is_deleted = 0 AND ")
                    .append(tenantQueryScope.getAssetFilterClause("a"));
        } else {
            sql.append(" AND (d.asset_id IS NULL OR (a.is_active = 1 AND a.is_deleted = 0 AND ")
                    .append(tenantQueryScope.getAssetFilterClause("a")).append("))");
        }
        List<Object> params = new ArrayList<>();
        if (assetId != null) {
            sql.append(" AND d.asset_id = ?");
            params.add(assetId);
        }
        if (docType != null && !docType.isBlank()) {
            sql.append(" AND d.document_type = ?");
            params.add(docType.trim());
        }
        sql.append(" ORDER BY d.created_at DESC, d.id DESC");

        var spec = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            spec = spec.param(i + 1, params.get(i));
        }
        return spec.query(this::mapAssetDocument).list();
    }

    public Optional<AssetDocument> findDocumentById(Long id) {
        return jdbcClient.sql("""
                    SELECT d.id, d.doc_code, d.asset_id, d.asset_name, d.document_type, d.title, d.document_no,
                           d.file_name, d.file_size_kb, d.issued_by,
                           TO_CHAR(d.valid_until, 'YYYY-MM-DD') AS valid_until,
                           d.notes,
                           TO_CHAR(d.created_at, 'YYYY-MM-DD HH24:MI') AS created_at
                    FROM asset_documents d
                    WHERE d.id = ?
                """)
                .param(1, id)
                .query(this::mapAssetDocument)
                .optional();
    }

    public AssetDocument saveDocument(
            Long assetId,
            String assetName,
            String documentType,
            String title,
            String documentNo,
            String fileName,
            int fileSizeKb,
            String issuedBy,
            String validUntil,
            String notes
    ) {
        String docCode = "DOC-" + LocalDate.now().getYear() + "-" + (100000 + (int) (Math.random() * 900000));
        LocalDate validUntilDate = null;
        if (validUntil != null && !validUntil.isBlank()) {
            try {
                validUntilDate = LocalDate.parse(validUntil.trim());
            } catch (Exception ignored) {
            }
        }

        jdbcClient.sql("""
                    INSERT INTO asset_documents (
                        doc_code, asset_id, asset_name, document_type, title,
                        document_no, file_name, file_size_kb, issued_by, valid_until, notes
                    ) VALUES (
                        :docCode, :assetId, :assetName, :docType, :title,
                        :docNo, :fileName, :fileSize, :issuedBy, :validUntil, :notes
                    )
                """)
                .param("docCode", docCode)
                .param("assetId", assetId)
                .param("assetName", assetName)
                .param("docType", documentType)
                .param("title", title)
                .param("docNo", documentNo)
                .param("fileName", fileName)
                .param("fileSize", fileSizeKb)
                .param("issuedBy", issuedBy)
                .param("validUntil", validUntilDate)
                .param("notes", notes)
                .update();

        return jdbcClient.sql("""
                    SELECT d.id, d.doc_code, d.asset_id, d.asset_name, d.document_type, d.title, d.document_no,
                           d.file_name, d.file_size_kb, d.issued_by,
                           TO_CHAR(d.valid_until, 'YYYY-MM-DD') AS valid_until,
                           d.notes,
                           TO_CHAR(d.created_at, 'YYYY-MM-DD HH24:MI') AS created_at
                    FROM asset_documents d
                    WHERE d.doc_code = ?
                """)
                .param(1, docCode)
                .query(this::mapAssetDocument)
                .single();
    }

    public Optional<String> findAssetNameById(Long assetId) {
        return jdbcClient.sql("SELECT name FROM assets WHERE id = ?").param(1, assetId).query(String.class).optional();
    }

    public void deleteDocument(Long id) {
        jdbcClient.sql("DELETE FROM asset_documents WHERE id = ?").param(1, id).update();
    }

    private AssetDocument mapAssetDocument(ResultSet rs, int rowNum) throws SQLException {
        return new AssetDocument(
                rs.getLong("id"),
                rs.getString("doc_code"),
                rs.getObject("asset_id") != null ? rs.getLong("asset_id") : null,
                rs.getString("asset_name"),
                rs.getString("document_type"),
                rs.getString("title"),
                rs.getString("document_no"),
                rs.getString("file_name"),
                rs.getInt("file_size_kb"),
                rs.getString("issued_by"),
                rs.getString("valid_until"),
                rs.getString("notes"),
                rs.getString("created_at"));
    }

    // ==========================================
    // 6. DENETİM LOGLARI
    // ==========================================
    public List<SystemAuditLog> findAuditLogsKeyset(Long cursor, int fetchCount, String actionType, String actor,
            String dateFrom, String dateTo) {
        StringBuilder sql = new StringBuilder("""
                    SELECT id, action_type, entity_type, entity_id, actor_username, actor_name,
                           ip_address, description,
                           TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at,
                           old_value_json, new_value_json
                    FROM system_audit_logs
                    WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        if (cursor != null) {
            sql.append(" AND id < ?");
            params.add(cursor);
        }
        if (actionType != null && !actionType.isBlank() && !"Tümü".equalsIgnoreCase(actionType)) {
            sql.append(" AND action_type = ?");
            params.add(actionType.trim());
        }
        if (actor != null && !actor.isBlank()) {
            sql.append(" AND (LOWER(actor_username) LIKE LOWER(?) OR LOWER(actor_name) LIKE LOWER(?))");
            String term = "%" + actor.trim() + "%";
            params.add(term);
            params.add(term);
        }
        if (dateFrom != null && !dateFrom.isBlank()) {
            sql.append(" AND created_at >= TO_TIMESTAMP(?, 'YYYY-MM-DD')");
            params.add(dateFrom.trim());
        }
        if (dateTo != null && !dateTo.isBlank()) {
            sql.append(" AND created_at <= TO_TIMESTAMP(?, 'YYYY-MM-DD') + INTERVAL '1' DAY");
            params.add(dateTo.trim());
        }
        sql.append(" ORDER BY id DESC FETCH FIRST ? ROWS ONLY");
        params.add(fetchCount);

        var spec = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            spec = spec.param(i + 1, params.get(i));
        }
        return spec.query(this::mapAuditLog).list();
    }

    public List<SystemAuditLog> findRecentAuditLogs(int limit) {
        return jdbcClient.sql("""
                    SELECT id, action_type, entity_type, entity_id, actor_username, actor_name,
                           ip_address, description,
                           TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at,
                           old_value_json, new_value_json
                    FROM system_audit_logs
                    ORDER BY created_at DESC, id DESC
                    FETCH FIRST ? ROWS ONLY
                """)
                .param(1, limit)
                .query(this::mapAuditLog).list();
    }

    private SystemAuditLog mapAuditLog(ResultSet rs, int rowNum) throws SQLException {
        return new SystemAuditLog(
                rs.getLong("id"),
                rs.getString("action_type"),
                rs.getString("entity_type"),
                rs.getString("entity_id"),
                rs.getString("actor_username"),
                rs.getString("actor_name"),
                rs.getString("ip_address"),
                rs.getString("description"),
                rs.getString("created_at"),
                rs.getString("old_value_json"),
                rs.getString("new_value_json"));
    }

    public void logAction(String actionType, String entityType, String entityId, String username, String fullName,
            String ip, String desc) {
        jdbcClient
                .sql("""
                            INSERT INTO system_audit_logs (action_type, entity_type, entity_id, actor_username, actor_name, ip_address, description)
                            VALUES (?, ?, ?, ?, ?, ?, ?)
                        """)
                .param(1, actionType)
                .param(2, entityType)
                .param(3, entityId)
                .param(4, username)
                .param(5, fullName)
                .param(6, ip != null ? ip : "127.0.0.1")
                .param(7, desc)
                .update();
    }

    // ==========================================
    // 7. SİSTEM AYARLARI
    // ==========================================
    public List<SystemSetting> findAllSettings() {
        return jdbcClient.sql("""
                    SELECT param_key, param_value, param_group, description,
                           TO_CHAR(updated_at, 'YYYY-MM-DD HH24:MI') AS updated_at
                    FROM system_settings
                    ORDER BY param_group ASC, param_key ASC
                """).query((rs, rowNum) -> new SystemSetting(
                rs.getString("param_key"),
                rs.getString("param_value"),
                rs.getString("param_group"),
                rs.getString("description"),
                rs.getString("updated_at"))).list();
    }

    public void updateSetting(String key, String val) {
        jdbcClient.sql("""
                    UPDATE system_settings
                    SET param_value = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE param_key = ?
                """)
                .param(1, val)
                .param(2, key)
                .update();
    }

    @PostConstruct
    public void initDefaultSettings() {
        try {
            jdbcClient.sql("""
                MERGE INTO system_settings tgt
                USING (
                    SELECT 'USEFUL_LIFE_FURNITURE' AS k, '10' AS v, 'AMORTISMAN' AS g, 'Mobilya ve Büro Malzemeleri Faydalı Ömür Yılı' AS d FROM DUAL UNION ALL
                    SELECT 'USEFUL_LIFE_VEHICLE' AS k, '8' AS v, 'AMORTISMAN' AS g, 'Taşıt ve Ağır İş Makineleri Faydalı Ömür Yılı' AS d FROM DUAL UNION ALL
                    SELECT 'USEFUL_LIFE_HVAC' AS k, '10' AS v, 'AMORTISMAN' AS g, 'İklimlendirme ve Teknik Tesisat Faydalı Ömür Yılı' AS d FROM DUAL UNION ALL
                    SELECT 'USEFUL_LIFE_IT' AS k, '4' AS v, 'AMORTISMAN' AS g, 'Bilişim ve Elektronik Cihazlar Faydalı Ömür Yılı' AS d FROM DUAL UNION ALL
                    SELECT 'USEFUL_LIFE_CLEANING' AS k, '5' AS v, 'AMORTISMAN' AS g, 'Temizlik ve Saha Ekipmanları Faydalı Ömür Yılı' AS d FROM DUAL
                ) src ON (tgt.param_key = src.k)
                WHEN NOT MATCHED THEN
                    INSERT (param_key, param_value, param_group, description)
                    VALUES (src.k, src.v, src.g, src.d)
            """).update();
        } catch (Exception ignored) {
        }
    }

    public Map<String, Integer> loadUsefulLifeSettings() {
        Map<String, Integer> map = new HashMap<>();
        try {
            List<SystemSetting> settings = findAllSettings();
            for (SystemSetting s : settings) {
                if ("AMORTISMAN".equalsIgnoreCase(s.paramGroup())) {
                    try {
                        map.put(s.paramKey().toUpperCase(), Integer.parseInt(s.paramValue().trim()));
                    } catch (Exception ignored) {
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return map;
    }

    // ==========================================
    // 8. AMORTİSMAN & RAPORLAMA HESABI
    // ==========================================
    public List<DepreciationReportItem> calculateDepreciation() {
        String assetFilter = tenantQueryScope.getAssetFilterClause("a");
        Map<String, Integer> usefulLifeMap = loadUsefulLifeSettings();

        return jdbcClient.sql("""
                SELECT a.id, a.code, a.name, a.category, COALESCE(d.name, a.unit_name) AS dept_name,
                       TO_CHAR(a.acquisition_date, 'YYYY-MM-DD') AS acq_date,
                       COALESCE(a.estimated_value, 0) AS est_value,
                       a.status
                FROM assets a
                LEFT JOIN departments d ON a.department_id = d.id
                WHERE a.status != 'Kullanım Dışı' AND a.is_active = 1 AND a.is_deleted = 0
                  AND """ + assetFilter + """
                    ORDER BY a.estimated_value DESC
                    FETCH FIRST 1500 ROWS ONLY
                """).query((rs, rowNum) -> {
            long assetId = rs.getLong("id");
            String code = rs.getString("code");
            String name = rs.getString("name");
            String cat = rs.getString("category") != null ? rs.getString("category") : "";
            String dept = rs.getString("dept_name");
            String acqDateStr = rs.getString("acq_date");
            double originalVal = rs.getDouble("est_value");
            String status = rs.getString("status");

            // Kategori bazlı faydalı ömür yılı (Ayarlardan dinamik okunur)
            int defaultYears = usefulLifeMap.getOrDefault("DEFAULT_USEFUL_LIFE_YEARS", 5);
            int usefulLife = defaultYears;
            if (cat.contains("Mobilya")) {
                usefulLife = usefulLifeMap.getOrDefault("USEFUL_LIFE_FURNITURE", 10);
            } else if (cat.contains("Araç") || cat.contains("Makine") || cat.contains("Taşıt")) {
                usefulLife = usefulLifeMap.getOrDefault("USEFUL_LIFE_VEHICLE", 8);
            } else if (cat.contains("İklimlendirme") || cat.contains("Teknik")) {
                usefulLife = usefulLifeMap.getOrDefault("USEFUL_LIFE_HVAC", 10);
            } else if (cat.contains("Bilişim") || cat.contains("Elektronik")) {
                usefulLife = usefulLifeMap.getOrDefault("USEFUL_LIFE_IT", 4);
            } else if (cat.contains("Temizlik")) {
                usefulLife = usefulLifeMap.getOrDefault("USEFUL_LIFE_CLEANING", 5);
            }

            double annualRate = Math.round((100.0 / usefulLife) * 10.0) / 10.0;

            // Yıl farkı hesaplama
            int yearsElapsed = 1;
            if (acqDateStr != null && acqDateStr.length() >= 4) {
                try {
                    int acqYear = Integer.parseInt(acqDateStr.substring(0, 4));
                    int currentYear = LocalDate.now().getYear();
                    yearsElapsed = Math.max(1, currentYear - acqYear);
                } catch (Exception ignored) {
                }
            }

            double annualDepreciation = originalVal / usefulLife;
            double accumulated = Math.min(originalVal, Math.round(annualDepreciation * yearsElapsed));
            double currentBookValue = Math.max(0, originalVal - accumulated);

            return new DepreciationReportItem(
                    assetId,
                    code,
                    name,
                    cat,
                    dept,
                    acqDateStr != null ? acqDateStr : "2024-01-01",
                    originalVal,
                    usefulLife,
                    annualRate,
                    accumulated,
                    currentBookValue,
                    status);
        }).list();
    }

    public List<Form13ReportItem> generateForm13Report(Long filterDeptId) {
        return generateForm13Report(filterDeptId, null);
    }

    public List<Form13ReportItem> generateForm13Report(Long filterDeptId, Integer maxRows) {
        String assetFilter = tenantQueryScope.getAssetFilterClause("a");
        String deptClause = (filterDeptId != null) ? " AND a.department_id = " + filterDeptId : "";
        String limitClause = (maxRows != null && maxRows > 0) ? " FETCH FIRST " + maxRows + " ROWS ONLY" : "";

        return jdbcClient.sql("""
                SELECT a.code, a.tif_code, a.name, a.category, COALESCE(d.name, a.unit_name) AS dept_name,
                       a.location_info, COALESCE(a.estimated_value, 0) AS est_val,
                       a.status, a.condition_status
                FROM assets a
                LEFT JOIN departments d ON a.department_id = d.id
                WHERE a.is_deleted = 0 AND a.is_active = 1
                  AND (""" + assetFilter + deptClause + """
                    )
                    ORDER BY a.category ASC, a.code ASC
                """ + limitClause).query((rs, rowNum) -> {
            String cat = rs.getString("category");
            String tifCode = rs.getString("tif_code");
            String accountCode = "255.99.99";
            if (tifCode != null && !tifCode.isBlank()) {
                accountCode = tifCode.trim();
            } else if (cat != null) {
                String c = cat.toLowerCase();
                if (c.contains("bilgisayar") || c.contains("bilişim") || c.contains("elektronik")) {
                    accountCode = "255.02.01";
                } else if (c.contains("mobilya") || c.contains("büro") || c.contains("mefruşat")) {
                    accountCode = "255.03.01";
                } else if (c.contains("makine") || c.contains("cihaz") || c.contains("alet")) {
                    accountCode = "253.02.05";
                } else if (c.contains("taşıt") || c.contains("araç") || c.contains("kamyon")) {
                    accountCode = "254.01.01";
                } else if (c.contains("bina") || c.contains("tesis")) {
                    accountCode = "252.01.01";
                }
            }
            double val = rs.getDouble("est_val");

            return new Form13ReportItem(
                    accountCode,
                    rs.getString("code"),
                    rs.getString("name"),
                    cat != null ? cat : "Genel",
                    rs.getString("dept_name") != null ? rs.getString("dept_name") : "Merkez",
                    rs.getString("location_info") != null ? rs.getString("location_info") : "-",
                    1,
                    "Adet",
                    val,
                    val,
                    rs.getString("status"),
                    rs.getString("condition_status") != null ? rs.getString("condition_status") : "İyi");
        }).list();
    }

    public List<DisposalReportItem> generateDisposalReport() {
        String assetFilter = tenantQueryScope.getAssetFilterClause("a");

        return jdbcClient
                .sql("""
                        SELECT a.code, a.name, a.category, COALESCE(d.name, a.unit_name) AS dept_name,
                               a.lifecycle_status, COALESCE(a.estimated_value, 0) AS est_val,
                               TO_CHAR(a.acquisition_date, 'YYYY-MM-DD') AS acq_date,
                               TO_CHAR(COALESCE(a.deleted_at, a.updated_at), 'YYYY-MM-DD HH24:MI') AS disp_date,
                               COALESCE(a.notes, 'Kullanım ömrü tükenmesi ve teknik heyet terkin kararı') AS reason
                        FROM assets a
                        LEFT JOIN departments d ON a.department_id = d.id
                        WHERE a.is_deleted = 0
                          AND a.lifecycle_status IN ('HURDAYA_AYRILDI', 'ZAYIAT_CALINMA', 'SATILDI', 'DEVREDILDI', 'BAGISLANDI', 'PASIF_ASKIDA')
                          AND ("""
                        + assetFilter + """
                                    )
                                    ORDER BY a.updated_at DESC
                                """)
                .query((rs, rowNum) -> new DisposalReportItem(
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getString("category") != null ? rs.getString("category") : "Diğer",
                        rs.getString("dept_name") != null ? rs.getString("dept_name") : "Merkez",
                        rs.getString("lifecycle_status"),
                        rs.getDouble("est_val"),
                        rs.getString("acq_date") != null ? rs.getString("acq_date") : "-",
                        rs.getString("disp_date") != null ? rs.getString("disp_date") : "-",
                        rs.getString("reason")))
                .list();
    }

    // ==========================================
    // 9. OTOMATİK UYARILAR VE BİLDİRİMLER
    // ==========================================
    public List<SystemAlert> calculateSystemAlerts() {
        List<SystemAlert> alerts = new ArrayList<>();

        // 1. Kritik stok seviyesinin altına düşen malzemeler
        String stockFilter = tenantQueryScope.getStockItemFilterClause(null);
        jdbcClient.sql("""
                SELECT item_code, item_name, warehouse_name, current_quantity, min_threshold, unit
                FROM stock_items
                WHERE current_quantity <= min_threshold AND """ + stockFilter + """
                """).query((rs, rowNum) -> {
            alerts.add(new SystemAlert(
                    "STOCK_CRITICAL",
                    "CRITICAL",
                    "Kritik Stok Seviyesi: " + rs.getString("item_name"),
                    rs.getString("warehouse_name") + " bünyesinde kalan stok: " + rs.getDouble("current_quantity") + " "
                            + rs.getString("unit") + " (Kritik Eşik: " + rs.getDouble("min_threshold") + ")",
                    rs.getString("item_code"),
                    "stock",
                    "Acil İkmal Gerekli"));
            return null;
        }).list();

        // 2. Muayenesi yaklaşan veya geçmiş araçlar
        String fleetFilter = tenantQueryScope.getFleetFilterClause(null);
        jdbcClient.sql("""
                SELECT plate_number, vehicle_type, brand_model, department_name,
                       TO_CHAR(inspection_date, 'YYYY-MM-DD') AS insp_date,
                       ROUND(inspection_date - SYSDATE) AS days_left
                FROM fleet_vehicles
                WHERE inspection_date IS NOT NULL AND inspection_date <= SYSDATE + 45 AND """ + fleetFilter + """
                """).query((rs, rowNum) -> {
            int days = rs.getInt("days_left");
            String sev = days <= 0 ? "CRITICAL" : "WARNING";
            String title = (days <= 0 ? "Gecikmiş TÜVTÜRK Muayenesi: " : "Yaklaşan Muayene: ")
                    + rs.getString("plate_number");
            alerts.add(new SystemAlert(
                    "FLEET_INSPECTION",
                    sev,
                    title,
                    rs.getString("brand_model") + " (" + rs.getString("department_name") + ") muayene tarihi: "
                            + rs.getString("insp_date") + " ("
                            + (days <= 0 ? Math.abs(days) + " gün gecikti!" : days + " gün kaldı") + ")",
                    rs.getString("plate_number"),
                    "fleet",
                    rs.getString("insp_date")));
            return null;
        }).list();

        // 3. Devam eden bakım iş emirleri
        String assetScope = tenantQueryScope.getAssetFilterClause("a");
        jdbcClient.sql("""
                SELECT m.order_no, a.name AS asset_name, m.priority, m.vendor_or_technician,
                       TO_CHAR(m.started_at, 'YYYY-MM-DD') AS start_date
                FROM asset_maintenances m
                JOIN assets a ON m.asset_id = a.id
                WHERE m.status = 'DEVAM_EDIYOR' AND a.is_deleted = 0 AND """ + assetScope + """
                """).query((rs, rowNum) -> {
            alerts.add(new SystemAlert(
                    "MAINTENANCE_DUE",
                    "WARNING",
                    "Devam Eden Bakım & Onarım: " + rs.getString("order_no"),
                    rs.getString("asset_name") + " — " + rs.getString("vendor_or_technician") + " servisinde işlemde.",
                    rs.getString("order_no"),
                    "maintenances",
                    rs.getString("start_date")));
            return null;
        }).list();

        // 4. Garantisi 60 gün içinde bitecek yüksek değerli varlıklar
        String assetScopeNoAlias = tenantQueryScope.getAssetFilterClause(null);
        jdbcClient
                .sql("""
                        SELECT code, name, category, TO_CHAR(warranty_end_date, 'YYYY-MM-DD') AS war_date,
                               ROUND(warranty_end_date - SYSDATE) AS days_left
                        FROM assets
                        WHERE is_deleted = 0 AND warranty_end_date IS NOT NULL AND warranty_end_date BETWEEN SYSDATE AND SYSDATE + 60
                          AND """
                        + assetScopeNoAlias + """
                                """)
                .query((rs, rowNum) -> {
                    alerts.add(new SystemAlert(
                            "WARRANTY_EXPIRING",
                            "INFO",
                            "Garanti Süresi Bitiyor: " + rs.getString("code"),
                            rs.getString("name") + " (" + rs.getString("category") + ") garantisi "
                                    + rs.getInt("days_left") + " gün sonra sona erecek.",
                            rs.getString("code"),
                            "assets",
                            rs.getString("war_date")));
                    return null;
                }).list();

        return alerts;
    }

    public DataQualityReport getDataQualityReport(Long departmentId) {
        String baseFilter = " WHERE is_deleted = 0 ";
        if (departmentId != null) {
            baseFilter += " AND department_id = " + departmentId + " ";
        }

        int totalAssets = jdbcClient.sql("SELECT COUNT(*) FROM assets" + baseFilter)
                .query(Integer.class).single();

        int missingSerialCount = jdbcClient
                .sql("SELECT COUNT(*) FROM assets" + baseFilter
                        + " AND (serial_number IS NULL OR TRIM(serial_number) = '' OR TRIM(serial_number) = '-')")
                .query(Integer.class).single();

        int unassignedActiveCount = jdbcClient.sql("SELECT COUNT(*) FROM assets a "
                + baseFilter.replace("WHERE", "WHERE a.")
                + " AND a.lifecycle_status = 'KULLANIMDA' AND a.id NOT IN (SELECT aa.asset_id FROM asset_assignments aa WHERE aa.status = 'AKTIF')")
                .query(Integer.class).single();

        int zeroCostCount = jdbcClient
                .sql("SELECT COUNT(*) FROM assets" + baseFilter
                        + " AND (estimated_value IS NULL OR estimated_value = 0)")
                .query(Integer.class).single();

        int missingLocationCount = jdbcClient
                .sql("SELECT COUNT(*) FROM assets" + baseFilter + " AND room_id IS NULL AND building_id IS NULL")
                .query(Integer.class).single();

        int missingCategoryCount = jdbcClient
                .sql("SELECT COUNT(*) FROM assets" + baseFilter + " AND category_id IS NULL")
                .query(Integer.class).single();

        int duplicateSerialCount = jdbcClient.sql("""
                SELECT COUNT(*) FROM (
                    SELECT serial_number FROM assets
                    """ + baseFilter + """
                          AND serial_number IS NOT NULL AND TRIM(serial_number) != '' AND TRIM(serial_number) != '-'
                        GROUP BY serial_number
                        HAVING COUNT(*) > 1
                    )
                """).query(Integer.class).single();

        int totalIssues = missingSerialCount + unassignedActiveCount + zeroCostCount + missingLocationCount
                + missingCategoryCount + duplicateSerialCount;
        int qualityScore = totalAssets > 0 ? Math.max(0, 100 - (totalIssues * 100 / (totalAssets * 2))) : 100;

        List<DataQualityReport.DataQualityIssueItem> issues = new ArrayList<>();

        jdbcClient.sql("""
                SELECT a.id, a.code, a.name, d.name AS department_name
                FROM assets a
                LEFT JOIN departments d ON d.id = a.department_id
                """ + baseFilter + """
                      AND (a.serial_number IS NULL OR TRIM(a.serial_number) = '' OR TRIM(a.serial_number) = '-')
                    FETCH FIRST 15 ROWS ONLY
                """).query((rs, rowNum) -> new DataQualityReport.DataQualityIssueItem(
                rs.getLong("id"),
                rs.getString("code"),
                rs.getString("name"),
                "EKSIK_SERI_NO",
                "MEDIUM",
                "Fabrika seri numarası eksik veya '-' olarak kayıtlı.",
                rs.getString("department_name") != null ? rs.getString("department_name") : "Belirtilmedi")).list()
                .forEach(issues::add);

        jdbcClient
                .sql("""
                        SELECT a.id, a.code, a.name, d.name AS department_name
                        FROM assets a
                        LEFT JOIN departments d ON d.id = a.department_id
                        """ + baseFilter
                        + """
                                      AND a.lifecycle_status = 'KULLANIMDA' AND a.id NOT IN (SELECT aa.asset_id FROM asset_assignments aa WHERE aa.status = 'AKTIF')
                                    FETCH FIRST 15 ROWS ONLY
                                """)
                .query((rs, rowNum) -> new DataQualityReport.DataQualityIssueItem(
                        rs.getLong("id"),
                        rs.getString("code"),
                        rs.getString("name"),
                        "ZIMMETSIZ_AKTIF",
                        "HIGH",
                        "Demirbaş 'KULLANIMDA' durumunda ancak üzerinde aktif zimmet kaydı yok.",
                        rs.getString("department_name") != null ? rs.getString("department_name") : "Belirtilmedi"))
                .list().forEach(issues::add);

        jdbcClient.sql("""
                SELECT a.id, a.code, a.name, d.name AS department_name
                FROM assets a
                LEFT JOIN departments d ON d.id = a.department_id
                """ + baseFilter + """
                      AND (a.estimated_value IS NULL OR a.estimated_value = 0)
                    FETCH FIRST 15 ROWS ONLY
                """).query((rs, rowNum) -> new DataQualityReport.DataQualityIssueItem(
                rs.getLong("id"),
                rs.getString("code"),
                rs.getString("name"),
                "SIFIR_DEGER",
                "HIGH",
                "Kayıtlı defter değeri sıfır veya boş; muhasebe cetveline yansıtılamaz.",
                rs.getString("department_name") != null ? rs.getString("department_name") : "Belirtilmedi")).list()
                .forEach(issues::add);

        return new DataQualityReport(
                totalAssets, qualityScore, totalIssues,
                missingSerialCount, unassignedActiveCount, duplicateSerialCount,
                zeroCostCount, missingLocationCount, missingCategoryCount, issues);
    }

    public Map<String, Object> getIso55001CapexReport(Long departmentId) {
        String scopeFilter = tenantQueryScope.getAssetFilterClause("a");
        String deptCond = departmentId != null ? " AND a.department_id = " + departmentId : "";

        List<Map<String, Object>> capexByYear = jdbcClient.sql("""
            SELECT COALESCE(a.planned_replacement_year, 2029) AS rep_year,
                   COUNT(*) AS asset_count,
                   ROUND(COALESCE(SUM(COALESCE(a.acquisition_cost, 0) * 1.15), 0), 2) AS estimated_capex,
                   SUM(CASE WHEN a.risk_level IN ('KRITIK', 'YUKSEK') THEN 1 ELSE 0 END) AS high_risk_count
            FROM assets a
            WHERE a.is_deleted = 0 AND a.is_active = 1
              AND COALESCE(a.planned_replacement_year, 2029) BETWEEN 2026 AND 2032
              AND (""" + scopeFilter + ") " + deptCond + """
            GROUP BY COALESCE(a.planned_replacement_year, 2029)
            ORDER BY rep_year ASC
        """).query((rs, rn) -> Map.<String, Object>of(
                "year", rs.getInt("rep_year"),
                "assetCount", rs.getLong("asset_count"),
                "estimatedCapex", rs.getDouble("estimated_capex"),
                "highRiskCount", rs.getLong("high_risk_count")
        )).list();

        List<Map<String, Object>> topRiskTco = jdbcClient.sql("""
            SELECT a.id, a.code, a.name, a.tif_code, d.name AS dept_name,
                   COALESCE(a.criticality_score, 50) AS crit,
                   COALESCE(a.risk_level, 'ORTA') AS risk_level,
                   a.planned_replacement_year,
                   COALESCE(a.acquisition_cost, 0) AS acq_cost,
                   COALESCE(a.value_increase_cost, 0) AS inc_cost,
                   COALESCE(a.net_book_value, 0) AS nbv,
                   COALESCE((SELECT SUM(m.cost) FROM asset_maintenances m WHERE m.asset_id = a.id), 0) AS maint_cost
            FROM assets a
            LEFT JOIN departments d ON d.id = a.department_id
            WHERE a.is_deleted = 0 AND a.is_active = 1
              AND (""" + scopeFilter + ") " + deptCond + """
            ORDER BY crit DESC, (COALESCE(a.acquisition_cost, 0) + COALESCE((SELECT SUM(m.cost) FROM asset_maintenances m WHERE m.asset_id = a.id), 0)) DESC
            FETCH FIRST 25 ROWS ONLY
        """).query((rs, rn) -> {
            double acq = rs.getDouble("acq_cost");
            double inc = rs.getDouble("inc_cost");
            double maint = rs.getDouble("maint_cost");
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("code", rs.getString("code"));
            m.put("name", rs.getString("name"));
            m.put("tifCode", rs.getString("tif_code"));
            m.put("departmentName", rs.getString("dept_name") != null ? rs.getString("dept_name") : "-");
            m.put("criticalityScore", rs.getInt("crit"));
            m.put("riskLevel", rs.getString("risk_level"));
            m.put("plannedReplacementYear", rs.getObject("planned_replacement_year") != null ? rs.getInt("planned_replacement_year") : 2029);
            m.put("acquisitionCost", acq);
            m.put("valueIncreaseCost", inc);
            m.put("maintenanceCost", maint);
            m.put("tco", Math.round((acq + inc + maint) * 100.0) / 100.0);
            m.put("netBookValue", rs.getDouble("nbv"));
            return m;
        }).list();

        return Map.of("capexForecastByYear", capexByYear, "topCriticalAssetsTco", topRiskTco);
    }

    public Map<String, Object> verifyAuditHashChain() {
        Long totalLogs = jdbcClient.sql("SELECT COUNT(*) FROM system_audit_logs").query(Long.class).single();
        Long chainedLogs = jdbcClient.sql("SELECT COUNT(*) FROM system_audit_logs WHERE entry_hash IS NOT NULL").query(Long.class).single();
        String headHash = jdbcClient.sql("SELECT last_hash FROM audit_log_chain_head WHERE id = 1").query(String.class).optional().orElse("-");

        var rows = jdbcClient.sql("""
            SELECT id, prev_hash, entry_hash
            FROM system_audit_logs
            WHERE entry_hash IS NOT NULL
            ORDER BY id ASC
        """).query((rs, rn) -> new String[]{String.valueOf(rs.getLong("id")), rs.getString("prev_hash"), rs.getString("entry_hash")}).list();

        long brokenLinks = 0;
        for (int i = 1; i < rows.size(); i++) {
            String prevEntryHash = rows.get(i - 1)[2];
            String currPrevHash = rows.get(i)[1];
            if (prevEntryHash != null && !prevEntryHash.equals(currPrevHash)) {
                brokenLinks++;
            }
        }
        boolean headMatches = rows.isEmpty() || rows.get(rows.size() - 1)[2].equals(headHash);

        return Map.of(
                "totalAuditLogs", totalLogs,
                "hashChainedLogs", chainedLogs,
                "legacyPreV28Logs", totalLogs - chainedLogs,
                "chainHeadHash", headHash,
                "brokenLinks", brokenLinks,
                "chainValid", brokenLinks == 0 && headMatches
        );
    }
}
