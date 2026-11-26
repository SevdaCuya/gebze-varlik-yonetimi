package tr.gov.gebze.varlik.procurement;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.common.AuthService;
import tr.gov.gebze.varlik.common.UserSession;
import tr.gov.gebze.varlik.hierarchy.HierarchyRepository;
import tr.gov.gebze.varlik.security.SecurityAuditService;
import tr.gov.gebze.varlik.security.TenantQueryScope;

@RestController
@RequestMapping("/api/procurement")
public class ProcurementAccountingController {

    private final JdbcClient jdbcClient;
    private final AuthService authService;
    private final TenantQueryScope tenantQueryScope;
    private final HierarchyRepository hierarchyRepository;
    private final SecurityAuditService securityAuditService;

    public ProcurementAccountingController(
            JdbcClient jdbcClient,
            AuthService authService,
            TenantQueryScope tenantQueryScope,
            HierarchyRepository hierarchyRepository,
            SecurityAuditService securityAuditService
    ) {
        this.jdbcClient = jdbcClient;
        this.authService = authService;
        this.tenantQueryScope = tenantQueryScope;
        this.hierarchyRepository = hierarchyRepository;
        this.securityAuditService = securityAuditService;
    }

    public record CreateProcurementRequest(
            String title,
            Long departmentId,
            String procurementType,
            String supplierName,
            Double estimatedBudget,
            String description
    ) {}

    public record ReceiveProcurementRequest(
            Double finalAmount,
            String tifAccountCode,
            String invoiceNo,
            String notes
    ) {}

    public record AccountingVoucher(
            Long id,
            String voucherNo,
            Long procurementOrderId,
            String tifAccountCode,
            String debitAccount,
            String creditAccount,
            Double amount,
            Long departmentId,
            String departmentName,
            String supplierName,
            String invoiceNo,
            String mysSyncStatus,
            String description,
            String createdBy,
            String createdAt,
            String voucherStage,
            Double vatAmount,
            Double stampTaxAmount,
            String budgetAccountCode
    ) {}

    public record LedgerAccountBalance(
            String accountCode,
            String accountTitle,
            Long assetCount,
            Double totalBookValue,
            Double accountingLedgerBalance,
            Double difference,
            boolean reconciled
    ) {}

    @PostMapping
    @Transactional
    public Map<String, Object> createOrder(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestBody CreateProcurementRequest req
    ) {
        tenantQueryScope.enforceStaffModuleRestriction("procurement");
        UserSession session = authService.requireWriteAccess(token);

        if (req == null || req.title() == null || req.title().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Satın alma talep başlığı zorunludur.");
        }

        Long deptId = tenantQueryScope.isDeptManager() ? tenantQueryScope.getDepartmentId() : req.departmentId();
        String deptName = "Genel Yönetim";
        if (deptId != null) {
            deptName = hierarchyRepository.findDepartmentById(deptId).map(d -> d.name()).orElse(deptName);
        }

        String orderNo = String.format("SAT-2026-%05d", System.currentTimeMillis() % 100000);
        String procType = (req.procurementType() == null || req.procurementType().isBlank())
                ? "Doğrudan Temin (4734 / 22-d)"
                : req.procurementType().trim();
        String supplier = (req.supplierName() == null || req.supplierName().isBlank())
                ? "DMO (Devlet Malzeme Ofisi)"
                : req.supplierName().trim();
        double budget = req.estimatedBudget() != null && req.estimatedBudget() >= 0 ? req.estimatedBudget() : 0.0;

        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcClient.sql("""
            INSERT INTO procurement_orders (
                order_no, title, department_id, department_name, procurement_type,
                supplier_name, estimated_budget, status, requested_by, order_date, description
            ) VALUES (
                :orderNo, :title, :deptId, :deptName, :procType,
                :supplier, :budget, 'TALEP_EDILDI', :reqBy, TRUNC(SYSDATE), :desc
            )
        """)
        .param("orderNo", orderNo)
        .param("title", req.title().trim())
        .param("deptId", deptId)
        .param("deptName", deptName)
        .param("procType", procType)
        .param("supplier", supplier)
        .param("budget", budget)
        .param("reqBy", session.fullName())
        .param("desc", req.description() != null ? req.description().trim() : "")
        .update(keyHolder, new String[]{"ID"});

        Long newId = keyHolder.getKey() != null ? keyHolder.getKey().longValue() : null;

        securityAuditService.logAction(
                "PROCUREMENT_CREATED",
                "PROCUREMENT",
                String.valueOf(newId),
                session.username(),
                session.fullName(),
                SecurityAuditService.resolveCurrentClientIp(),
                String.format("%s nolu satın alma talebi oluşturuldu: %s (%.2f TL)", orderNo, req.title().trim(), budget)
        );

        return Map.of("success", true, "id", newId != null ? newId : 0L, "orderNo", orderNo);
    }

    @PostMapping("/{id}/receive")
    @Transactional
    public Map<String, Object> receiveAndPostToAccounting(
            @PathVariable Long id,
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestBody(required = false) ReceiveProcurementRequest req
    ) {
        tenantQueryScope.enforceStaffModuleRestriction("procurement");
        UserSession session = authService.requireWriteAccess(token);

        var orderOpt = jdbcClient.sql("""
            SELECT id, order_no, title, department_id, department_name, supplier_name,
                   estimated_budget, final_amount, status
            FROM procurement_orders
            WHERE id = :id
        """).param("id", id).query((rs, rn) -> Map.<String, Object>of(
                "id", rs.getLong("id"),
                "orderNo", rs.getString("order_no"),
                "title", rs.getString("title"),
                "departmentId", rs.getObject("department_id") != null ? rs.getLong("department_id") : 0L,
                "departmentName", rs.getString("department_name"),
                "supplierName", rs.getString("supplier_name"),
                "estimatedBudget", rs.getDouble("estimated_budget"),
                "status", rs.getString("status")
        )).optional();

        if (orderOpt.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Satın alma siparişi bulunamadı.");
        }
        Map<String, Object> order = orderOpt.get();

        if ("TESLIM_ALINDI".equalsIgnoreCase((String) order.get("status"))) {
            throw new ApiException(HttpStatus.CONFLICT, "Bu satın alma siparişi daha önce teslim alınmış ve muhasebe fişleri üretilmiştir.");
        }

        // 5018 Kapalı Dönem Kontrolü: İçinde bulunulan mali yıl kapatılmışsa işlem reddedilir
        int currentYear = LocalDate.now().getYear();
        Integer closedCount = jdbcClient.sql("""
            SELECT COUNT(*) FROM fiscal_periods
            WHERE fiscal_year = :year AND is_closed = 1
        """).param("year", currentYear).query(Integer.class).single();
        if (closedCount != null && closedCount > 0) {
            throw new ApiException(HttpStatus.CONFLICT,
                "5018 Mali Hata: " + currentYear + " mali yılı kapatılmıştır. Kapalı döneme yeni mal kabul ve muhasebe yevmiye fişi eklenemez.");
        }

        double amount = (req != null && req.finalAmount() != null && req.finalAmount() > 0)
                ? req.finalAmount()
                : ((Number) order.get("estimatedBudget")).doubleValue();
        String tifCode = (req != null && req.tifAccountCode() != null && !req.tifAccountCode().isBlank())
                ? req.tifAccountCode().trim()
                : "255.02.05.01";
        String invoiceNo = (req != null && req.invoiceNo() != null && !req.invoiceNo().isBlank())
                ? req.invoiceNo().trim()
                : String.format("FTR-2026-%06d", System.currentTimeMillis() % 1000000);

        jdbcClient.sql("""
            UPDATE procurement_orders
            SET status = 'TESLIM_ALINDI',
                final_amount = :finalAmount,
                delivery_date = TRUNC(SYSDATE)
            WHERE id = :id
        """)
        .param("finalAmount", amount)
        .param("id", id)
        .update();

        String accPrefix = tifCode.length() >= 3 ? tifCode.substring(0, 3) : "255";
        String debitAccount = switch (accPrefix) {
            case "150" -> "150 - İlk Madde / 830 Bütçe Giderleri (Borç)";
            case "253" -> "253 - Tesis, Makine / 830 Bütçe Giderleri (Borç)";
            case "254" -> "254 - Taşıtlar / 830 Bütçe Giderleri (Borç)";
            default -> "255 - Demirbaşlar / 830 Bütçe Giderleri (Borç)";
        };
        String suffix = String.valueOf(System.currentTimeMillis() % 100000);
        String voucherNo = "MYS-2026-THK-" + suffix;
        String payVoucherNo = "MYS-2026-ODM-" + suffix;
        Long deptId = ((Number) order.get("departmentId")).longValue();
        double vatAmount = Math.round((amount * 20.0 / 120.0) * 100.0) / 100.0;
        double stampTax = Math.round(((amount / 1.20) * 0.00948) * 100.0) / 100.0;
        double netPayable = Math.round((amount - stampTax) * 100.0) / 100.0;
        String baseDesc = (req != null && req.notes() != null && !req.notes().isBlank())
                ? req.notes().trim()
                : order.get("orderNo") + " teslim alındı (KDV ve binde 9,48 Damga Vergisi ayrıştırıldı): " + order.get("title");

        // Aşama 1: TAHAKKUK Yevmiye Fişi
        jdbcClient.sql("""
            INSERT INTO accounting_vouchers (
                voucher_no, procurement_order_id, tif_account_code, debit_account, credit_account,
                amount, department_id, department_name, supplier_name, invoice_no,
                mys_sync_status, description, created_by, voucher_stage, vat_amount, stamp_tax_amount, budget_account_code
            ) VALUES (
                :voucherNo, :procId, :tifCode, :debitAcc, '320.01 Bütçe Emanetleri + 360.03 Damga Vergisi (Alacak)',
                :amount, :deptId, :deptName, :supplier, :invoiceNo,
                'GONDERILDI_ONAYLANDI', :desc, :createdBy, 'TAHAKKUK', :vat, :stamp, '830.03.02 - Tüketim / Sermaye Giderleri'
            )
        """)
        .param("voucherNo", voucherNo)
        .param("procId", id)
        .param("tifCode", tifCode)
        .param("debitAcc", debitAccount)
        .param("amount", amount)
        .param("deptId", deptId > 0 ? deptId : null)
        .param("deptName", (String) order.get("departmentName"))
        .param("supplier", (String) order.get("supplierName"))
        .param("invoiceNo", invoiceNo)
        .param("desc", baseDesc)
        .param("createdBy", session.fullName())
        .param("vat", vatAmount)
        .param("stamp", stampTax)
        .update();

        // Aşama 2: ÖDEME EMRİ Yevmiye Fişi (320.01 Borç / 103.02 Gönderme Emri Alacak)
        jdbcClient.sql("""
            INSERT INTO accounting_vouchers (
                voucher_no, procurement_order_id, tif_account_code, debit_account, credit_account,
                amount, department_id, department_name, supplier_name, invoice_no,
                mys_sync_status, description, created_by, voucher_stage, vat_amount, stamp_tax_amount, budget_account_code
            ) VALUES (
                :payVoucherNo, :procId, :tifCode, '320.01 - Bütçe Emanetleri / Satıcılar (Borç Kapama)', '103.02 - Verilen Çekler ve Gönderme Emirleri (Alacak)',
                :netAmount, :deptId, :deptName, :supplier, :invoiceNo,
                'GONDERILDI_ONAYLANDI', :payDesc, :createdBy, 'ODEME_EMRI', 0, 0, '103.02.01 - Banka Gönderme Emri'
            )
        """)
        .param("payVoucherNo", payVoucherNo)
        .param("procId", id)
        .param("tifCode", tifCode)
        .param("netAmount", netPayable)
        .param("deptId", deptId > 0 ? deptId : null)
        .param("deptName", (String) order.get("departmentName"))
        .param("supplier", (String) order.get("supplierName"))
        .param("invoiceNo", invoiceNo)
        .param("payDesc", order.get("orderNo") + " damga vergisi kesintisi sonrası net ödeme emri (" + netPayable + " TL).")
        .param("createdBy", session.fullName())
        .update();

        securityAuditService.logAction(
                "PROCUREMENT_ACCOUNTING_POSTED",
                "PROCUREMENT",
                String.valueOf(id),
                session.username(),
                session.fullName(),
                SecurityAuditService.resolveCurrentClientIp(),
                String.format("%s teslim alındı; %s nolu MYS muhasebe yevmiye fişi (%s / %.2f TL) oluşturuldu.",
                        order.get("orderNo"), voucherNo, tifCode, amount)
        );

        return Map.of(
                "success", true,
                "voucherNo", voucherNo,
                "invoiceNo", invoiceNo,
                "tifAccountCode", tifCode,
                "amount", amount
        );
    }

    @GetMapping("/accounting-summary")
    public Map<String, Object> getAccountingSummary() {
        tenantQueryScope.enforceStaffModuleRestriction("procurement");

        List<LedgerAccountBalance> balances = jdbcClient.sql("""
            WITH inv AS (
                SELECT SUBSTR(COALESCE(tif_code, '255'), 1, 3) AS acc_code,
                       COUNT(*) AS asset_cnt,
                       ROUND(COALESCE(SUM(COALESCE(acquisition_cost, 0)), 0), 2) AS total_val
                FROM assets
                WHERE is_deleted = 0
                GROUP BY SUBSTR(COALESCE(tif_code, '255'), 1, 3)
            ),
            acc AS (
                SELECT SUBSTR(COALESCE(tif_account_code, '255'), 1, 3) AS acc_code,
                       ROUND(COALESCE(SUM(amount), 0), 2) AS ledger_val
                FROM accounting_vouchers
                WHERE COALESCE(voucher_stage, 'TAHAKKUK') IN ('ACILIS_DEVIR', 'TAHAKKUK')
                GROUP BY SUBSTR(COALESCE(tif_account_code, '255'), 1, 3)
            )
            SELECT COALESCE(inv.acc_code, acc.acc_code) AS acc_code,
                   COALESCE(inv.asset_cnt, 0) AS asset_cnt,
                   COALESCE(inv.total_val, 0) AS total_val,
                   COALESCE(acc.ledger_val, 0) AS ledger_val
            FROM inv
            FULL OUTER JOIN acc ON acc.acc_code = inv.acc_code
            ORDER BY acc_code ASC
        """).query((rs, rn) -> {
            String code = rs.getString("acc_code");
            String title = switch (code) {
                case "150" -> "150 - İlk Madde ve Malzemeler (Tüketim)";
                case "253" -> "253 - Tesis, Makine ve Cihazlar";
                case "254" -> "254 - Taşıtlar Hesabı";
                case "255" -> "255 - Demirbaşlar Hesabı";
                default -> code + " - Diğer Taşınır Hesapları";
            };
            double invBal = rs.getDouble("total_val");
            double accBal = rs.getDouble("ledger_val");
            double diff = Math.round((invBal - accBal) * 100.0) / 100.0;
            return new LedgerAccountBalance(
                    code, title, rs.getLong("asset_cnt"), invBal, accBal, diff, Math.abs(diff) < 1.0
            );
        }).list();

        List<AccountingVoucher> vouchers = jdbcClient.sql("""
            SELECT id, voucher_no, procurement_order_id, tif_account_code, debit_account, credit_account,
                   amount, department_id, department_name, supplier_name, invoice_no,
                   mys_sync_status, description, created_by,
                   TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_at_str,
                   COALESCE(voucher_stage, 'TAHAKKUK') AS voucher_stage,
                   COALESCE(vat_amount, 0) AS vat_amount,
                   COALESCE(stamp_tax_amount, 0) AS stamp_tax_amount,
                   budget_account_code
            FROM accounting_vouchers
            ORDER BY id DESC
            FETCH FIRST 100 ROWS ONLY
        """).query((rs, rn) -> new AccountingVoucher(
                rs.getLong("id"),
                rs.getString("voucher_no"),
                rs.getObject("procurement_order_id") != null ? rs.getLong("procurement_order_id") : null,
                rs.getString("tif_account_code"),
                rs.getString("debit_account"),
                rs.getString("credit_account"),
                rs.getDouble("amount"),
                rs.getObject("department_id") != null ? rs.getLong("department_id") : null,
                rs.getString("department_name"),
                rs.getString("supplier_name"),
                rs.getString("invoice_no"),
                rs.getString("mys_sync_status"),
                rs.getString("description"),
                rs.getString("created_by"),
                rs.getString("created_at_str"),
                rs.getString("voucher_stage"),
                rs.getDouble("vat_amount"),
                rs.getDouble("stamp_tax_amount"),
                rs.getString("budget_account_code")
        )).list();

        double totalAssetsBookValue = balances.stream().mapToDouble(LedgerAccountBalance::totalBookValue).sum();
        double totalAccountingLedger = balances.stream().mapToDouble(LedgerAccountBalance::accountingLedgerBalance).sum();
        double totalVouchersAmount = vouchers.stream().mapToDouble(AccountingVoucher::amount).sum();

        return Map.of(
                "balances", balances,
                "vouchers", vouchers,
                "totalAssetsBookValue", totalAssetsBookValue,
                "totalAccountingLedger", totalAccountingLedger,
                "reconciliationDiff", Math.round((totalAssetsBookValue - totalAccountingLedger) * 100.0) / 100.0,
                "totalVouchersAmount", totalVouchersAmount
        );
    }

    @GetMapping("/reconciliation")
    public Map<String, Object> getTasinirAccountingReconciliation() {
        Map<String, Object> summary = getAccountingSummary();
        return Map.of(
                "fiscalYear", 2026,
                "balances", summary.get("balances"),
                "totalAssetsBookValue", summary.get("totalAssetsBookValue"),
                "totalAccountingLedger", summary.get("totalAccountingLedger"),
                "difference", summary.get("reconciliationDiff")
        );
    }

    @GetMapping("/accounting-export")
    public void exportAccountingCsv(HttpServletResponse response) throws IOException {
        tenantQueryScope.enforceStaffModuleRestriction("procurement");
        @SuppressWarnings("unchecked")
        List<AccountingVoucher> vouchers = (List<AccountingVoucher>) getAccountingSummary().get("vouchers");

        response.setContentType("text/csv; charset=UTF-8");
        response.setHeader("Content-Disposition", "attachment; filename=\"MYS-Muhasebe-Yevmiye-Aktarim.csv\"");
        OutputStream out = response.getOutputStream();
        out.write(0xEF);
        out.write(0xBB);
        out.write(0xBF);

        PrintWriter writer = new PrintWriter(new OutputStreamWriter(out, StandardCharsets.UTF_8));
        writer.println("Fiş No,Tarih,Resmi Taşınır Kodu,Borç Hesabı,Alacak Hesabı,Tutar (TL),Harcama Birimi,Tedarikçi Firma,Fatura No,MYS Durumu,Açıklama");
        for (AccountingVoucher v : vouchers) {
            writer.printf(Locale.US, "\"%s\",\"%s\",\"%s\",\"%s\",\"%s\",\"%.2f\",\"%s\",\"%s\",\"%s\",\"%s\",\"%s\"%n",
                    safe(v.voucherNo()), safe(v.createdAt()), safe(v.tifAccountCode()),
                    safe(v.debitAccount()), safe(v.creditAccount()), v.amount(),
                    safe(v.departmentName()), safe(v.supplierName()), safe(v.invoiceNo()),
                    safe(v.mysSyncStatus()), safe(v.description()));
        }
        writer.flush();
    }

    private String safe(String s) {
        return s == null ? "" : s.replace("\"", "\"\"");
    }
}
