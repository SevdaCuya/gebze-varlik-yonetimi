package tr.gov.gebze.varlik.omis;

import java.util.List;
import java.util.Map;
import jakarta.servlet.http.HttpServletRequest;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.common.AuthService;
import tr.gov.gebze.varlik.common.UserSession;
import tr.gov.gebze.varlik.hierarchy.HierarchyRepository;
import tr.gov.gebze.varlik.security.SecurityAuditService;

@RestController
@RequestMapping("/api/omis")
public class OmisTasinirController {

    private final JdbcClient jdbcClient;
    private final AuthService authService;
    private final HierarchyRepository hierarchyRepository;
    private final SecurityAuditService securityAuditService;
    private final ExternalReconciliationService externalReconciliationService;

    public OmisTasinirController(
            JdbcClient jdbcClient,
            AuthService authService,
            HierarchyRepository hierarchyRepository,
            SecurityAuditService securityAuditService,
            ExternalReconciliationService externalReconciliationService
    ) {
        this.jdbcClient = jdbcClient;
        this.authService = authService;
        this.hierarchyRepository = hierarchyRepository;
        this.securityAuditService = securityAuditService;
        this.externalReconciliationService = externalReconciliationService;
    }

    public record TasinirRequisition(
            Long id,
            String requestNo,
            String requestType,
            String tifCode,
            String itemName,
            Double quantity,
            String unit,
            Long sourceDepartmentId,
            String sourceDepartmentName,
            Long targetDepartmentId,
            String targetDepartmentName,
            String requestedBy,
            String approvedBy,
            String status,
            String justification,
            String decisionNote,
            String createdAt,
            String decidedAt
    ) {}

    public record CreateRequisitionRequest(
            String requestType,
            String tifCode,
            String itemName,
            Double quantity,
            String unit,
            Long sourceDepartmentId,
            String sourceDepartmentName,
            Long targetDepartmentId,
            String justification
    ) {}

    public record DecideRequisitionRequest(
            String status, // ONAYLANDI | KARSILANDI | REDDEDILDI
            String decisionNote
    ) {}

    // 1. ÖRNEK-7: TAŞINIR İSTEK VE AMBARLAR ARASI DEVİR TALEPLERİ
    @GetMapping("/requisitions")
    public List<TasinirRequisition> listRequisitions(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String requestType
    ) {
        StringBuilder sql = new StringBuilder("""
            SELECT id, request_no, request_type, tif_code, item_name, quantity, unit,
                   source_department_id, source_department_name,
                   target_department_id, target_department_name,
                   requested_by, approved_by, status, justification, decision_note,
                   TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_str,
                   TO_CHAR(decided_at, 'YYYY-MM-DD HH24:MI') AS decided_str
            FROM tasinir_requisitions
            WHERE 1=1
        """);
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            sql.append(" AND status = :status");
        }
        if (requestType != null && !requestType.isBlank() && !"ALL".equalsIgnoreCase(requestType)) {
            sql.append(" AND request_type = :reqType");
        }
        sql.append(" ORDER BY id DESC FETCH FIRST 100 ROWS ONLY");

        var spec = jdbcClient.sql(sql.toString());
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            spec = spec.param("status", status.trim());
        }
        if (requestType != null && !requestType.isBlank() && !"ALL".equalsIgnoreCase(requestType)) {
            spec = spec.param("reqType", requestType.trim());
        }

        return spec.query((rs, rn) -> new TasinirRequisition(
                rs.getLong("id"),
                rs.getString("request_no"),
                rs.getString("request_type"),
                rs.getString("tif_code"),
                rs.getString("item_name"),
                rs.getDouble("quantity"),
                rs.getString("unit"),
                rs.getObject("source_department_id") != null ? rs.getLong("source_department_id") : null,
                rs.getString("source_department_name"),
                rs.getObject("target_department_id") != null ? rs.getLong("target_department_id") : null,
                rs.getString("target_department_name"),
                rs.getString("requested_by"),
                rs.getString("approved_by"),
                rs.getString("status"),
                rs.getString("justification"),
                rs.getString("decision_note"),
                rs.getString("created_str"),
                rs.getString("decided_str")
        )).list();
    }

    @PostMapping("/requisitions")
    @Transactional
    public Map<String, Object> createRequisition(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestBody CreateRequisitionRequest req
    ) {
        UserSession session = authService.requireWriteAccess(token);
        if (req == null || req.itemName() == null || req.itemName().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Talep edilen malzeme/demirbaş adı zorunludur.");
        }

        String requestNo = String.format("IST-2026-%05d", System.currentTimeMillis() % 100000);
        String reqType = (req.requestType() == null || req.requestType().isBlank()) ? "BIRIM_ICI_TALEP" : req.requestType().trim();
        double qty = (req.quantity() != null && req.quantity() > 0) ? req.quantity() : 1.0;
        String unit = (req.unit() == null || req.unit().isBlank()) ? "Adet" : req.unit().trim();

        String targetDeptName = "Genel Yönetim";
        if (req.targetDepartmentId() != null) {
            targetDeptName = hierarchyRepository.findDepartmentById(req.targetDepartmentId())
                    .map(d -> d.name()).orElse(targetDeptName);
        }
        String sourceDeptName = (req.sourceDepartmentName() != null && !req.sourceDepartmentName().isBlank())
                ? req.sourceDepartmentName().trim()
                : "Merkez Taşınır Ana Ambarı";
        if (req.sourceDepartmentId() != null) {
            sourceDeptName = hierarchyRepository.findDepartmentById(req.sourceDepartmentId())
                    .map(d -> d.name()).orElse(sourceDeptName);
        }

        KeyHolder kh = new GeneratedKeyHolder();
        jdbcClient.sql("""
            INSERT INTO tasinir_requisitions (
                request_no, request_type, tif_code, item_name, quantity, unit,
                source_department_id, source_department_name,
                target_department_id, target_department_name,
                requested_by, status, justification
            ) VALUES (
                :reqNo, :reqType, :tifCode, :itemName, :qty, :unit,
                :srcId, :srcName, :tgtId, :tgtName, :reqBy, 'BEKLIYOR', :just
            )
        """)
        .param("reqNo", requestNo)
        .param("reqType", reqType)
        .param("tifCode", req.tifCode() != null ? req.tifCode().trim() : "255.02.05.01")
        .param("itemName", req.itemName().trim())
        .param("qty", qty)
        .param("unit", unit)
        .param("srcId", req.sourceDepartmentId())
        .param("srcName", sourceDeptName)
        .param("tgtId", req.targetDepartmentId())
        .param("tgtName", targetDeptName)
        .param("reqBy", session.fullName())
        .param("just", req.justification() != null ? req.justification().trim() : "")
        .update(kh, new String[]{"ID"});

        Long newId = kh.getKey() != null ? kh.getKey().longValue() : 0L;
        securityAuditService.logAction(
                "OMIS_REQUISITION_CREATED",
                "REQUISITION",
                String.valueOf(newId),
                session.username(),
                session.fullName(),
                SecurityAuditService.resolveCurrentClientIp(),
                String.format("%s nolu OMİS Taşınır İstek / Devir Belgesi (Örnek-7) oluşturuldu: %s (%.0f %s)",
                        requestNo, req.itemName().trim(), qty, unit)
        );
        return Map.of("success", true, "id", newId, "requestNo", requestNo);
    }

    @PostMapping("/requisitions/{id}/decide")
    @Transactional
    public Map<String, Object> decideRequisition(
            @PathVariable Long id,
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestBody DecideRequisitionRequest req
    ) {
        UserSession session = authService.requireWriteAccess(token);
        if (req == null || req.status() == null || !List.of("ONAYLANDI", "KARSILANDI", "REDDEDILDI").contains(req.status())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Geçersiz karar durumu.");
        }
        int updated = jdbcClient.sql("""
            UPDATE tasinir_requisitions
            SET status = :status,
                approved_by = :actor,
                decision_note = :note,
                decided_at = CURRENT_TIMESTAMP
            WHERE id = :id
        """)
        .param("status", req.status())
        .param("actor", session.fullName())
        .param("note", req.decisionNote() != null ? req.decisionNote().trim() : "")
        .param("id", id)
        .update();

        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Talep kaydı bulunamadı.");
        }

        securityAuditService.logAction(
                "OMIS_REQUISITION_" + req.status(),
                "REQUISITION",
                String.valueOf(id),
                session.username(),
                session.fullName(),
                SecurityAuditService.resolveCurrentClientIp(),
                String.format("Örnek-7 Taşınır İstek kaydı (ID: %d) '%s' olarak güncellendi.", id, req.status())
        );
        return Map.of("success", true, "id", id, "status", req.status());
    }

    // 2. ÖRNEK-1: TÜKETİM MALZEMELERİ DEFTERİ (150 HESAP GRUBU)
    @GetMapping("/ledgers/ornek1")
    public List<Map<String, Object>> getOrnek1Ledger(@RequestParam(required = false) String q) {
        String search = (q != null && !q.isBlank()) ? "%" + q.trim() + "%" : null;
        return jdbcClient.sql("""
            SELECT a.id, a.code, a.tif_code, a.name, a.unit_name, a.status,
                   TO_CHAR(a.acquisition_date, 'YYYY-MM-DD') AS acq_date,
                   COALESCE(a.estimated_value, 0) AS est_val, a.supplier
            FROM assets a
            WHERE a.is_deleted = 0
              AND a.tif_code LIKE '150%'
              AND (:q IS NULL OR a.code LIKE :q OR a.name LIKE :q OR a.tif_code LIKE :q)
            ORDER BY a.tif_code ASC, a.id DESC
            FETCH FIRST 100 ROWS ONLY
        """)
        .param("q", search)
        .query((rs, rn) -> Map.<String, Object>of(
                "id", rs.getLong("id"),
                "code", rs.getString("code"),
                "tifCode", rs.getString("tif_code"),
                "name", rs.getString("name"),
                "unitName", rs.getString("unit_name") != null ? rs.getString("unit_name") : "-",
                "status", rs.getString("status"),
                "acquisitionDate", rs.getString("acq_date") != null ? rs.getString("acq_date") : "-",
                "estimatedValue", rs.getDouble("est_val"),
                "supplier", rs.getString("supplier") != null ? rs.getString("supplier") : "-"
        )).list();
    }

    // 3. ÖRNEK-2: DAYANIKLI TAŞINIRLAR DEFTERİ (253 / 254 / 255 HESAP GRUBU)
    @GetMapping("/ledgers/ornek2")
    public List<Map<String, Object>> getOrnek2Ledger(
            @RequestParam(required = false) String accountCode,
            @RequestParam(required = false) String q
    ) {
        String prefix = (accountCode != null && !accountCode.isBlank()) ? accountCode.trim() + "%" : null;
        String search = (q != null && !q.isBlank()) ? "%" + q.trim() + "%" : null;
        return jdbcClient.sql("""
            SELECT a.id, a.code, a.tif_code, a.name, a.brand_model, a.serial_number,
                   a.unit_name, a.assignee_name, a.status,
                   TO_CHAR(a.acquisition_date, 'YYYY-MM-DD') AS acq_date,
                   COALESCE(a.estimated_value, 0) AS est_val
            FROM assets a
            WHERE a.is_deleted = 0
              AND (a.tif_code LIKE '253%' OR a.tif_code LIKE '254%' OR a.tif_code LIKE '255%' OR a.tif_code IS NULL)
              AND (:prefix IS NULL OR a.tif_code LIKE :prefix)
              AND (:q IS NULL OR a.code LIKE :q OR a.name LIKE :q OR a.tif_code LIKE :q OR a.assignee_name LIKE :q)
            ORDER BY a.tif_code ASC, a.id DESC
            FETCH FIRST 100 ROWS ONLY
        """)
        .param("prefix", prefix)
        .param("q", search)
        .query((rs, rn) -> {
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("code", rs.getString("code"));
            m.put("tifCode", rs.getString("tif_code") != null ? rs.getString("tif_code") : "255");
            m.put("name", rs.getString("name"));
            m.put("brandModel", rs.getString("brand_model") != null ? rs.getString("brand_model") : "-");
            m.put("serialNumber", rs.getString("serial_number") != null ? rs.getString("serial_number") : "-");
            m.put("unitName", rs.getString("unit_name") != null ? rs.getString("unit_name") : "-");
            m.put("assignee", rs.getString("assignee_name") != null ? rs.getString("assignee_name") : "Depoda");
            m.put("status", rs.getString("status"));
            m.put("acquisitionDate", rs.getString("acq_date") != null ? rs.getString("acq_date") : "-");
            m.put("estimatedValue", rs.getDouble("est_val"));
            return m;
        }).list();
    }

    // 4. ÖRNEK-8: DAYANIKLI TAŞINIRLAR ODA / ORTAK ALAN KAPI LİSTESİ
    @GetMapping("/ledgers/ornek8")
    public Map<String, Object> getOrnek8RoomDoorList(@RequestParam Long roomId) {
        var roomOpt = jdbcClient.sql("""
            SELECT r.id, r.room_number, r.name, r.room_type, r.responsible_person, r.qr_code,
                   b.name AS building_name, f.floor_name, d.name AS dept_name
            FROM rooms r
            JOIN buildings b ON b.id = r.building_id
            JOIN floors f ON f.id = r.floor_id
            LEFT JOIN departments d ON d.id = r.department_id
            WHERE r.id = :roomId
        """).param("roomId", roomId).query((rs, rn) -> Map.<String, Object>of(
                "id", rs.getLong("id"),
                "roomNumber", rs.getString("room_number"),
                "roomName", rs.getString("name"),
                "roomType", rs.getString("room_type"),
                "responsiblePerson", rs.getString("responsible_person") != null ? rs.getString("responsible_person") : "Oda Sorumlusu",
                "qrCode", rs.getString("qr_code"),
                "buildingName", rs.getString("building_name"),
                "floorName", rs.getString("floor_name"),
                "departmentName", rs.getString("dept_name") != null ? rs.getString("dept_name") : "Gebze Belediyesi"
        )).optional();

        if (roomOpt.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Oda kaydı bulunamadı.");
        }

        List<Map<String, Object>> items = jdbcClient.sql("""
            SELECT id, code, tif_code, barcode, name, brand_model, serial_number, assignee_name, status,
                   COALESCE(estimated_value, 0) AS est_val
            FROM assets
            WHERE room_id = :roomId AND is_deleted = 0
            ORDER BY tif_code ASC, code ASC
            FETCH FIRST 200 ROWS ONLY
        """).param("roomId", roomId).query((rs, rn) -> Map.<String, Object>of(
                "id", rs.getLong("id"),
                "code", rs.getString("code"),
                "tifCode", rs.getString("tif_code") != null ? rs.getString("tif_code") : "255",
                "barcode", rs.getString("barcode") != null ? rs.getString("barcode") : "-",
                "name", rs.getString("name"),
                "brandModel", rs.getString("brand_model") != null ? rs.getString("brand_model") : "-",
                "serialNumber", rs.getString("serial_number") != null ? rs.getString("serial_number") : "-",
                "assignee", rs.getString("assignee_name") != null ? rs.getString("assignee_name") : "Ortak Kullanım",
                "status", rs.getString("status"),
                "estimatedValue", rs.getDouble("est_val")
        )).list();

        return Map.of("room", roomOpt.get(), "items", items, "totalCount", items.size());
    }

    // 5. ÖRNEK-14: HARCAMA BİRİMİ TAŞINIR YÖNETİM HESABI CETVELİ (SAYIŞTAY KESİN HESAP)
    @GetMapping("/ledgers/ornek14")
    public Map<String, Object> getOrnek14ManagementAccount(@RequestParam(required = false) Long departmentId) {
        List<Map<String, Object>> rows = jdbcClient.sql("""
            SELECT SUBSTR(COALESCE(tif_code, '255'), 1, 3) AS acc_code,
                   COUNT(*) AS total_qty,
                   SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_qty,
                   SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS disposed_qty,
                   COALESCE(SUM(estimated_value), 0) AS total_amount,
                   COALESCE(SUM(CASE WHEN is_active = 1 THEN estimated_value ELSE 0 END), 0) AS ending_amount,
                   COALESCE(SUM(CASE WHEN is_active = 0 THEN estimated_value ELSE 0 END), 0) AS disposed_amount
            FROM assets
            WHERE is_deleted = 0
              AND (:deptId IS NULL OR department_id = :deptId)
            GROUP BY SUBSTR(COALESCE(tif_code, '255'), 1, 3)
            ORDER BY acc_code ASC
        """)
        .param("deptId", departmentId)
        .query((rs, rn) -> {
            String code = rs.getString("acc_code");
            String name = switch (code) {
                case "150" -> "150 - İlk Madde ve Malzemeler (Tüketim)";
                case "253" -> "253 - Tesis, Makine ve Cihazlar";
                case "254" -> "254 - Taşıtlar";
                case "255" -> "255 - Demirbaşlar";
                default -> code + " - Diğer Taşınırlar";
            };
            return Map.<String, Object>of(
                    "accountCode", code,
                    "accountName", name,
                    "totalQty", rs.getLong("total_qty"),
                    "activeQty", rs.getLong("active_qty"),
                    "disposedQty", rs.getLong("disposed_qty"),
                    "totalAmount", rs.getDouble("total_amount"),
                    "endingAmount", rs.getDouble("ending_amount"),
                    "disposedAmount", rs.getDouble("disposed_amount")
            );
        }).list();

        String deptName = "T.C. Gebze Belediyesi (Tüm Harcama Birimleri Konsolide)";
        if (departmentId != null) {
            deptName = hierarchyRepository.findDepartmentById(departmentId).map(d -> d.name()).orElse(deptName);
        }

        return Map.of("departmentName", deptName, "fiscalYear", 2026, "rows", rows);
    }

    // 6. TAŞINIR - MUHASEBE MUTABAKATI (SAYIŞTAY 150 / 253 / 254 / 255 KONTROLÜ)
    @GetMapping("/reconciliation")
    public Map<String, Object> getTasinirAccountingReconciliation() {
        List<Map<String, Object>> rows = jdbcClient.sql("""
            WITH inv AS (
                SELECT SUBSTR(COALESCE(tif_code, '255'), 1, 3) AS acc_code,
                       COUNT(*) AS asset_count,
                       ROUND(COALESCE(SUM(COALESCE(acquisition_cost, 0)), 0), 2) AS inv_cost,
                       ROUND(COALESCE(SUM(COALESCE(accumulated_depreciation, 0)), 0), 2) AS inv_depr,
                       ROUND(COALESCE(SUM(COALESCE(net_book_value, 0)), 0), 2) AS inv_nbv
                FROM assets
                WHERE is_deleted = 0
                GROUP BY SUBSTR(COALESCE(tif_code, '255'), 1, 3)
            ),
            acc AS (
                SELECT SUBSTR(COALESCE(tif_account_code, '255'), 1, 3) AS acc_code,
                       COUNT(*) AS voucher_count,
                       ROUND(COALESCE(SUM(CASE WHEN COALESCE(voucher_stage, 'TAHAKKUK') IN ('ACILIS_DEVIR', 'TAHAKKUK') THEN amount ELSE 0 END), 0), 2) AS acc_balance
                FROM accounting_vouchers
                GROUP BY SUBSTR(COALESCE(tif_account_code, '255'), 1, 3)
            ),
            dep AS (
                SELECT account_code AS acc_code,
                       ROUND(COALESCE(SUM(accumulated_depreciation), 0), 2) AS posted_depr
                FROM asset_depreciation_entries
                WHERE fiscal_year = 2026
                GROUP BY account_code
            )
            SELECT COALESCE(inv.acc_code, acc.acc_code) AS acc_code,
                   COALESCE(inv.asset_count, 0) AS asset_count,
                   COALESCE(inv.inv_cost, 0) AS inv_cost,
                   COALESCE(inv.inv_depr, 0) AS inv_depr,
                   COALESCE(inv.inv_nbv, 0) AS inv_nbv,
                   COALESCE(acc.voucher_count, 0) AS voucher_count,
                   COALESCE(acc.acc_balance, 0) AS acc_balance,
                   COALESCE(dep.posted_depr, 0) AS posted_depr
            FROM inv
            FULL OUTER JOIN acc ON acc.acc_code = inv.acc_code
            LEFT JOIN dep ON dep.acc_code = COALESCE(inv.acc_code, acc.acc_code)
            ORDER BY acc_code ASC
        """).query((rs, rn) -> {
            String code = rs.getString("acc_code");
            String name = switch (code) {
                case "150" -> "150 - İlk Madde ve Malzemeler";
                case "253" -> "253 - Tesis, Makine ve Cihazlar";
                case "254" -> "254 - Taşıtlar Hesabı";
                case "255" -> "255 - Demirbaşlar Hesabı";
                default -> code + " - Diğer Hesaplar";
            };
            double invCost = rs.getDouble("inv_cost");
            double accBal = rs.getDouble("acc_balance");
            double diff = Math.round((invCost - accBal) * 100.0) / 100.0;
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("accountCode", code);
            m.put("accountName", name);
            m.put("assetCount", rs.getLong("asset_count"));
            m.put("inventoryBalance", invCost);
            m.put("accountingBalance", accBal);
            m.put("difference", diff);
            m.put("reconciled", Math.abs(diff) < 1.0);
            m.put("accumulatedDepreciation", rs.getDouble("inv_depr"));
            m.put("postedDepreciationLedger", rs.getDouble("posted_depr"));
            m.put("netBookValue", rs.getDouble("inv_nbv"));
            m.put("voucherCount", rs.getLong("voucher_count"));
            return m;
        }).list();

        List<Map<String, Object>> deprEntries = jdbcClient.sql("""
            SELECT id, fiscal_year, period_code, account_code, debit_account, credit_account,
                   asset_count, gross_cost_total, period_depreciation, accumulated_depreciation,
                   net_book_value, voucher_no, created_by, TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_str
            FROM asset_depreciation_entries
            ORDER BY fiscal_year DESC, account_code ASC
        """).query((rs, rn) -> Map.<String, Object>ofEntries(
                Map.entry("id", rs.getLong("id")),
                Map.entry("fiscalYear", rs.getInt("fiscal_year")),
                Map.entry("periodCode", rs.getString("period_code")),
                Map.entry("accountCode", rs.getString("account_code")),
                Map.entry("debitAccount", rs.getString("debit_account")),
                Map.entry("creditAccount", rs.getString("credit_account")),
                Map.entry("assetCount", rs.getLong("asset_count")),
                Map.entry("grossCostTotal", rs.getDouble("gross_cost_total")),
                Map.entry("periodDepreciation", rs.getDouble("period_depreciation")),
                Map.entry("accumulatedDepreciation", rs.getDouble("accumulated_depreciation")),
                Map.entry("netBookValue", rs.getDouble("net_book_value")),
                Map.entry("voucherNo", rs.getString("voucher_no")),
                Map.entry("createdBy", rs.getString("created_by")),
                Map.entry("createdAt", rs.getString("created_str"))
        )).list();

        double totalInv = rows.stream().mapToDouble(r -> ((Number) r.get("inventoryBalance")).doubleValue()).sum();
        double totalAcc = rows.stream().mapToDouble(r -> ((Number) r.get("accountingBalance")).doubleValue()).sum();
        return Map.of(
                "fiscalYear", 2026,
                "rows", rows,
                "depreciationEntries", deprEntries,
                "totalInventoryBalance", Math.round(totalInv * 100.0) / 100.0,
                "totalAccountingBalance", Math.round(totalAcc * 100.0) / 100.0,
                "totalDifference", Math.round((totalInv - totalAcc) * 100.0) / 100.0
        );
    }

    // 7. EK TMY RESMİ TUTANAKLARI (ÖRNEK-9 MUAYENE KABUL, ÖRNEK-10 KAYITTAN DÜŞME, ÖRNEK-11 DEVİR-TESLİM)
    @GetMapping("/forms/extra")
    public Map<String, Object> getExtraTmyForms() {
        List<Map<String, Object>> ornek9 = jdbcClient.sql("""
            SELECT id, order_no, title, department_name, procurement_type, supplier_name,
                   COALESCE(final_amount, estimated_budget, 0) AS amount,
                   TO_CHAR(COALESCE(delivery_date, order_date), 'YYYY-MM-DD') AS doc_date,
                   status, requested_by
            FROM procurement_orders
            WHERE status IN ('TESLIM_ALINDI', 'ONAYLANDI')
            ORDER BY id DESC
            FETCH FIRST 25 ROWS ONLY
        """).query((rs, rn) -> Map.<String, Object>of(
                "id", rs.getLong("id"),
                "orderNo", rs.getString("order_no"),
                "title", rs.getString("title"),
                "departmentName", rs.getString("department_name"),
                "procurementType", rs.getString("procurement_type"),
                "supplierName", rs.getString("supplier_name"),
                "amount", rs.getDouble("amount"),
                "deliveryDate", rs.getString("doc_date"),
                "status", rs.getString("status"),
                "requestedBy", rs.getString("requested_by")
        )).list();

        List<Map<String, Object>> ornek10 = jdbcClient.sql("""
            SELECT ar.id, ar.request_number, ar.request_type, ar.target_code, ar.target_name,
                   d.name AS dept_name, ar.justification, ar.requester_name, ar.status,
                   TO_CHAR(ar.requested_at, 'YYYY-MM-DD') AS req_date,
                   (SELECT COUNT(*) FROM approval_commission_signatures acs WHERE acs.approval_request_id = ar.id AND acs.decision = 'ONAYLANDI') AS signed_cnt,
                   (SELECT COUNT(*) FROM approval_commission_signatures acs WHERE acs.approval_request_id = ar.id) AS total_cnt
            FROM approval_requests ar
            LEFT JOIN departments d ON d.id = ar.department_id
            ORDER BY ar.id DESC
            FETCH FIRST 25 ROWS ONLY
        """).query((rs, rn) -> Map.<String, Object>ofEntries(
                Map.entry("id", rs.getLong("id")),
                Map.entry("requestNumber", rs.getString("request_number")),
                Map.entry("requestType", rs.getString("request_type")),
                Map.entry("targetCode", rs.getString("target_code") != null ? rs.getString("target_code") : "-"),
                Map.entry("targetName", rs.getString("target_name") != null ? rs.getString("target_name") : "-"),
                Map.entry("departmentName", rs.getString("dept_name") != null ? rs.getString("dept_name") : "Destek Hizmetleri Müdürlüğü"),
                Map.entry("justification", rs.getString("justification")),
                Map.entry("requesterName", rs.getString("requester_name")),
                Map.entry("status", rs.getString("status")),
                Map.entry("requestedDate", rs.getString("req_date")),
                Map.entry("signedMembers", rs.getInt("signed_cnt")),
                Map.entry("totalMembers", rs.getInt("total_cnt"))
        )).list();

        List<Map<String, Object>> ornek11 = jdbcClient.sql("""
            SELECT id, asset_code, asset_name, movement_type, from_unit, to_unit,
                   performed_by, note, TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS moved_at
            FROM asset_movements
            WHERE movement_type IN ('LOKASYON_TRANSFERI', 'ZIMMET_ATAMA', 'ZIMMET_IADE')
            ORDER BY id DESC
            FETCH FIRST 25 ROWS ONLY
        """).query((rs, rn) -> Map.<String, Object>of(
                "id", rs.getLong("id"),
                "assetCode", rs.getString("asset_code"),
                "assetName", rs.getString("asset_name"),
                "movementType", rs.getString("movement_type"),
                "fromUnit", rs.getString("from_unit") != null ? rs.getString("from_unit") : "-",
                "toUnit", rs.getString("to_unit") != null ? rs.getString("to_unit") : "-",
                "performedBy", rs.getString("performed_by"),
                "note", rs.getString("note") != null ? rs.getString("note") : "-",
                "movedAt", rs.getString("moved_at")
        )).list();

        return Map.of("ornek9MuayeneKabul", ornek9, "ornek10KayittanDusme", ornek10, "ornek11DevirTeslim", ornek11);
    }

    // 15. MALİ DÖNEMLER (FISCAL PERIODS) - YIL SONU KAPANMA & YEVMİYE KİLİDİ
    @GetMapping("/fiscal-periods")
    public List<Map<String, Object>> listFiscalPeriods() {
        return jdbcClient.sql("""
            SELECT id, fiscal_year, period_code, period_name, is_closed,
                   TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date_str,
                   TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date_str,
                   closed_by,
                   TO_CHAR(closed_at, 'YYYY-MM-DD HH24:MI:SS') AS closed_at_str
            FROM fiscal_periods
            ORDER BY fiscal_year DESC, period_code ASC
        """).query((rs, rn) -> Map.<String, Object>ofEntries(
                Map.entry("id", rs.getLong("id")),
                Map.entry("fiscalYear", rs.getInt("fiscal_year")),
                Map.entry("periodCode", rs.getString("period_code")),
                Map.entry("periodName", rs.getString("period_name")),
                Map.entry("isClosed", rs.getInt("is_closed") == 1),
                Map.entry("startDate", rs.getString("start_date_str") != null ? rs.getString("start_date_str") : ""),
                Map.entry("endDate", rs.getString("end_date_str") != null ? rs.getString("end_date_str") : ""),
                Map.entry("closedBy", rs.getString("closed_by") != null ? rs.getString("closed_by") : "-"),
                Map.entry("closedAt", rs.getString("closed_at_str") != null ? rs.getString("closed_at_str") : "-")
        )).list();
    }

    @PostMapping("/fiscal-periods/{year}/{periodCode}/close")
    @Transactional
    public Map<String, Object> closeFiscalPeriod(
            @PathVariable Integer year,
            @PathVariable String periodCode,
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            HttpServletRequest httpServletRequest
    ) {
        UserSession session = authService.requireAdmin(token);
        int rows = jdbcClient.sql("""
            UPDATE fiscal_periods
            SET is_closed = 1,
                closed_at = CURRENT_TIMESTAMP,
                closed_by = :closedBy
            WHERE fiscal_year = :year AND period_code = :periodCode AND is_closed = 0
        """)
        .param("closedBy", session.fullName() + " (" + session.username() + ")")
        .param("year", year)
        .param("periodCode", periodCode)
        .update();

        if (rows == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Dönem bulunamadı veya zaten kapalı: " + year + " / " + periodCode);
        }

        securityAuditService.logAction(
                "FISCAL_PERIOD_CLOSE", "FISCAL_PERIOD", year + "-" + periodCode,
                session.username(), session.fullName(), httpServletRequest.getRemoteAddr(),
                year + " yılı " + periodCode + " mali dönemi kapatıldı. Yeni yevmiye kaydı kilitlendi."
        );

        return Map.of("success", true, "message", year + " yılı " + periodCode + " mali dönemi başarıyla kapatıldı.");
    }

    @PostMapping("/reconciliation/compare-mys")
    public List<ExternalReconciliationService.ReconciliationComparisonItem> compareMysMizan(
            @RequestBody(required = false) String csvBody,
            @RequestParam(value = "csv", required = false) String csvParam
    ) {
        String content = (csvBody != null && !csvBody.isBlank()) ? csvBody : csvParam;
        if (content == null || content.isBlank()) {
            return externalReconciliationService.performReconciliation(List.of());
        }
        var rows = externalReconciliationService.parseMysCsv(
                new java.io.ByteArrayInputStream(content.getBytes(java.nio.charset.StandardCharsets.UTF_8))
        );
        return externalReconciliationService.performReconciliation(rows);
    }
}
