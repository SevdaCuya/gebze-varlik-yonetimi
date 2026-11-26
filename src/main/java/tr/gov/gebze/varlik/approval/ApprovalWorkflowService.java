package tr.gov.gebze.varlik.approval;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.common.ApiException;

@Service
public class ApprovalWorkflowService {

    private final JdbcClient jdbcClient;

    public ApprovalWorkflowService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public List<ApprovalRequest> listRequests(String status, Long departmentId, String targetType) {
        StringBuilder sql = new StringBuilder("""
            SELECT ar.id, ar.request_number, ar.request_type, ar.target_type, ar.target_id,
                   ar.target_code, ar.target_name, ar.department_id, d.name AS department_name,
                   ar.justification, ar.details_json, ar.requester_id, ar.requester_name,
                   ar.requested_at, ar.status, ar.approver_id, ar.approver_name,
                   ar.decided_at, ar.rejection_reason, ar.notes
            FROM approval_requests ar
            LEFT JOIN departments d ON d.id = ar.department_id
            WHERE 1=1
        """);

        List<Object> params = new ArrayList<>();

        if (status != null && !status.isBlank()) {
            sql.append(" AND ar.status = ?");
            params.add(status.trim().toUpperCase(Locale.ROOT));
        }

        if (departmentId != null) {
            sql.append(" AND ar.department_id = ?");
            params.add(departmentId);
        }

        if (targetType != null && !targetType.isBlank()) {
            sql.append(" AND ar.target_type = ?");
            params.add(targetType.trim().toUpperCase(Locale.ROOT));
        }

        sql.append(" ORDER BY ar.id DESC");

        var client = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            client.param(params.get(i));
        }

        return client.query(this::mapApprovalRequest).list();
    }

    public ApprovalRequest getRequest(Long id) {
        if (id == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Geçersiz talep numarası.");
        }

        return jdbcClient.sql("""
            SELECT ar.id, ar.request_number, ar.request_type, ar.target_type, ar.target_id,
                   ar.target_code, ar.target_name, ar.department_id, d.name AS department_name,
                   ar.justification, ar.details_json, ar.requester_id, ar.requester_name,
                   ar.requested_at, ar.status, ar.approver_id, ar.approver_name,
                   ar.decided_at, ar.rejection_reason, ar.notes
            FROM approval_requests ar
            LEFT JOIN departments d ON d.id = ar.department_id
            WHERE ar.id = ?
        """)
        .param(id)
        .query(this::mapApprovalRequest)
        .optional()
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Onay talebi bulunamadı (ID: " + id + ")."));
    }

    @Transactional
    public ApprovalRequest createRequest(CreateApprovalRequest req, Long currentUserId, String currentUserName, Long userDepartmentId) {
        if (req == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Onay talebi bilgileri boş olamaz.");
        }
        if (req.requestType() == null || req.requestType().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Onay türü (requestType) zorunludur.");
        }
        if (req.targetId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hedef varlık / kayıt seçilmelidir.");
        }
        if (req.justification() == null || req.justification().trim().length() < 5) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Onay gerekçesi en az 5 karakter olmalıdır.");
        }

        String targetType = req.targetType() != null && !req.targetType().isBlank()
                ? req.targetType().trim().toUpperCase(Locale.ROOT)
                : "ASSET";

        Long deptId = req.departmentId() != null ? req.departmentId() : userDepartmentId;

        // Varlık bilgilerini çek ve doğrula
        String targetCode = req.targetCode();
        String targetName = req.targetName();

        if ("ASSET".equals(targetType)) {
            var assetOpt = jdbcClient.sql("SELECT code, name, department_id FROM assets WHERE id = ?")
                    .param(req.targetId())
                    .query((rs, rowNum) -> Map.of(
                            "code", rs.getString("code"),
                            "name", rs.getString("name"),
                            "deptId", rs.getObject("department_id") != null ? rs.getLong("department_id") : 0L
                    ))
                    .optional();

            if (assetOpt.isPresent()) {
                var map = assetOpt.get();
                targetCode = (String) map.get("code");
                targetName = (String) map.get("name");
                Long assetDeptId = (Long) map.get("deptId");
                if (assetDeptId != null && assetDeptId > 0) {
                    deptId = assetDeptId;
                }
            }
        }

        String datePart = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        int randSuffix = ThreadLocalRandom.current().nextInt(1000, 9999);
        String requestNumber = "ONAY-" + datePart + "-" + randSuffix;

        jdbcClient.sql("""
            INSERT INTO approval_requests (
                request_number, request_type, target_type, target_id, target_code, target_name,
                department_id, justification, details_json, requester_id, requester_name,
                status, notes
            ) VALUES (
                :reqNum, :reqType, :targetType, :targetId, :targetCode, :targetName,
                :deptId, :justification, :detailsJson, :requesterId, :requesterName,
                'PENDING', :notes
            )
        """)
        .param("reqNum", requestNumber)
        .param("reqType", req.requestType().trim().toUpperCase(Locale.ROOT))
        .param("targetType", targetType)
        .param("targetId", req.targetId())
        .param("targetCode", targetCode)
        .param("targetName", targetName)
        .param("deptId", deptId)
        .param("justification", req.justification().trim())
        .param("detailsJson", req.detailsJson())
        .param("requesterId", currentUserId)
        .param("requesterName", currentUserName != null ? currentUserName : "Yetkili")
        .param("notes", req.notes())
        .update();

        Long newId = jdbcClient.sql("SELECT id FROM approval_requests WHERE request_number = ?")
                .param(requestNumber)
                .query(Long.class)
                .single();

        initCommissionSteps(newId, currentUserId, currentUserName != null ? currentUserName : "Yetkili", requestNumber);

        logAudit("APPROVAL_REQUEST_CREATED", String.valueOf(newId), currentUserName, "127.0.0.1",
                "Yeni onay talebi oluşturuldu: " + requestNumber + " (" + req.requestType() + ")",
                null, "{\"status\":\"PENDING\",\"targetCode\":\"" + targetCode + "\"}");

        return getRequest(newId);
    }

    private void initCommissionSteps(Long approvalId, Long requesterId, String requesterName, String reqNum) {
        jdbcClient.sql("""
            INSERT INTO approval_commission_signatures (
                approval_request_id, step_order, member_role, signer_user_id, signer_name, signer_title,
                decision, signed_at, signature_hash, notes
            ) VALUES (
                :aid, 1, 'TASINIR_KAYIT_YETKILISI', :uid, :uname, 'Taşınır Kayıt Yetkilisi (Teklif Eden)',
                'ONAYLANDI', CURRENT_TIMESTAMP, LOWER(RAWTOHEX(STANDARD_HASH(:hashSeed, 'SHA256'))),
                'Kayıttan düşme teklifi düzenlendi.'
            )
        """)
        .param("aid", approvalId)
        .param("uid", requesterId)
        .param("uname", requesterName)
        .param("hashSeed", "KOM-1-" + approvalId + "-" + reqNum)
        .update();

        jdbcClient.sql("""
            INSERT INTO approval_commission_signatures (
                approval_request_id, step_order, member_role, signer_name, signer_title, decision
            ) VALUES (:aid, 2, 'TEKNIK_UYE', 'Teknik İnceleme Üyesi (Bekliyor)', 'Değer Tespit Komisyonu Teknik Üyesi', 'BEKLIYOR')
        """).param("aid", approvalId).update();

        jdbcClient.sql("""
            INSERT INTO approval_commission_signatures (
                approval_request_id, step_order, member_role, signer_name, signer_title, decision
            ) VALUES (:aid, 3, 'KOMISYON_BASKANI_HARCAMA_YETKILISI', 'Harcama Yetkilisi / Komisyon Başkanı (Bekliyor)', 'Harcama Yetkilisi ve Komisyon Başkanı', 'BEKLIYOR')
        """).param("aid", approvalId).update();
    }

    public List<Map<String, Object>> getCommissionSignatures(Long approvalId) {
        getRequest(approvalId);
        return jdbcClient.sql("""
            SELECT id, approval_request_id, step_order, member_role, signer_user_id,
                   signer_name, signer_title, decision,
                   TO_CHAR(signed_at, 'YYYY-MM-DD HH24:MI') AS signed_str,
                   signature_hash, is_backfill, signature_type, notes
            FROM approval_commission_signatures
            WHERE approval_request_id = :aid
            ORDER BY step_order ASC
        """).param("aid", approvalId).query((rs, rn) -> {
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("approvalRequestId", rs.getLong("approval_request_id"));
            m.put("stepOrder", rs.getInt("step_order"));
            m.put("memberRole", rs.getString("member_role"));
            m.put("signerUserId", rs.getObject("signer_user_id") != null ? rs.getLong("signer_user_id") : null);
            m.put("signerName", rs.getString("signer_name"));
            m.put("signerTitle", rs.getString("signer_title"));
            m.put("decision", rs.getString("decision"));
            m.put("signedAt", rs.getString("signed_str"));
            m.put("signatureHash", rs.getString("signature_hash"));
            m.put("isBackfill", rs.getInt("is_backfill") == 1);
            m.put("signatureType", rs.getString("signature_type"));
            m.put("notes", rs.getString("notes"));
            return m;
        }).list();
    }

    @Transactional
    public List<Map<String, Object>> signCommissionStep(
            Long approvalId, int stepOrder, boolean approve, String notes,
            Long currentUserId, String actorName, String clientIp
    ) {
        ApprovalRequest req = getRequest(approvalId);
        if (!"PENDING".equalsIgnoreCase(req.status())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Sonuçlanmış onay talebinde komisyon imzası değiştirilemez.");
        }
        if (stepOrder < 2 || stepOrder > 3) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Yalnızca 2. (Teknik Üye) veya 3. (Komisyon Başkanı) adım imzalanabilir.");
        }
        // =========================================================================
        // TMY MADDE 6 & 5018 SAYILI KANUN GÖREVLER AYRILIĞI (SEGREGATION OF DUTIES)
        // 1. Taşınır Kayıt Yetkilisi (TKY / Requester) ile TYY (Step 2) aynı kişi olamaz.
        // 2. TYY (Step 2) ile Harcama Yetkilisi (Step 3) aynı kişi olamaz.
        // 3. TKY ile Harcama Yetkilisi aynı kişi olamaz.
        // =========================================================================
        if (currentUserId != null && currentUserId.equals(req.requesterId())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "TMY Madde 6 Görevler Ayrılığı İhlali: Talebi oluşturan Taşınır Kayıt Yetkilisi (TKY) komisyon üyesi (TYY / Harcama Yetkilisi) olarak onay veremez.");
        }

        // Aynı kullanıcının aynı dosyada birden fazla bekleyen koltuğu imzalamasını engelle
        Integer alreadySignedOther = jdbcClient.sql("""
            SELECT COUNT(*) FROM approval_commission_signatures
            WHERE approval_request_id = :aid AND step_order <> :step
              AND signer_user_id = :uid AND decision = 'ONAYLANDI'
        """).param("aid", approvalId).param("step", stepOrder).param("uid", currentUserId).query(Integer.class).single();
        if (alreadySignedOther != null && alreadySignedOther > 0) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "TMY Madde 6 Görevler Ayrılığı İhlali: Aynı yetkili aynı komisyonda birden fazla imza koltuğunu (TYY ve Harcama Yetkilisi) onaylayamaz.");
        }

        String decision = approve ? "ONAYLANDI" : "REDDEDILDI";
        String finalNote = (notes != null && !notes.isBlank()) ? notes.trim()
                : (approve ? "Komisyon üyesi tarafından incelenip uygun görüldü." : "Komisyon üyesi tarafından reddedildi.");

        jdbcClient.sql("""
            UPDATE approval_commission_signatures
            SET signer_user_id = :uid,
                signer_name = :uname,
                decision = :dec,
                signed_at = CURRENT_TIMESTAMP,
                signature_hash = LOWER(RAWTOHEX(STANDARD_HASH(:seed, 'SHA256'))),
                signature_type = 'ISLAK_IMZA',
                is_backfill = 0,
                notes = :notes
            WHERE approval_request_id = :aid AND step_order = :step
        """)
        .param("uid", currentUserId)
        .param("uname", actorName != null ? actorName : "Komisyon Üyesi")
        .param("dec", decision)
        .param("seed", "KOM-" + stepOrder + "-" + approvalId + "-" + currentUserId + "-" + System.currentTimeMillis())
        .param("notes", finalNote)
        .param("aid", approvalId)
        .param("step", stepOrder)
        .update();

        if (!approve) {
            decideRequest(approvalId, new ApprovalDecisionRequest(false, finalNote, finalNote), currentUserId, actorName, clientIp);
        } else {
            Integer pendingCount = jdbcClient.sql("""
                SELECT COUNT(*) FROM approval_commission_signatures
                WHERE approval_request_id = :aid AND decision <> 'ONAYLANDI'
            """).param("aid", approvalId).query(Integer.class).single();
            if (pendingCount != null && pendingCount == 0) {
                decideRequest(approvalId, new ApprovalDecisionRequest(true, null, "Tüm komisyon üyelerinin imzası tamamlandı."), currentUserId, actorName, clientIp);
            }
        }

        return getCommissionSignatures(approvalId);
    }

    @Transactional
    public ApprovalRequest decideRequest(Long id, ApprovalDecisionRequest decision, Long currentUserId, String currentUserName, String clientIp) {
        if (id == null || decision == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Geçersiz karar isteği.");
        }

        ApprovalRequest existing = getRequest(id);

        if (!"PENDING".equalsIgnoreCase(existing.status())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Bu talep daha önce sonuçlandırılmıştır (Durum: " + existing.status() + ").");
        }

        // =========================================================================
        // TMY MADDE 6 GÖREVLER AYRILIĞI & DÖRT GÖZ PRENSİBİ
        // 1. Talebi oluşturan Taşınır Kayıt Yetkilisi (TKY) onaylayamaz.
        // 2. Taşınır Kontrol Yetkilisi (TYY / Adım 2) olarak imzalayan kişi Harcama Yetkilisi olamaz.
        // =========================================================================
        if (currentUserId != null && currentUserId.equals(existing.requesterId())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "TMY Madde 6 Görevler Ayrılığı İhlali: Talebi oluşturan Taşınır Kayıt Yetkilisi (TKY) nihai onay yetkilisi (Harcama Yetkilisi) olamaz.");
        }

        if (currentUserId != null) {
            Integer signedAsTyy = jdbcClient.sql("""
                SELECT COUNT(*) FROM approval_commission_signatures
                WHERE approval_request_id = :aid AND step_order = 2
                  AND signer_user_id = :uid AND decision = 'ONAYLANDI'
            """).param("aid", id).param("uid", currentUserId).query(Integer.class).single();
            if (signedAsTyy != null && signedAsTyy > 0) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "TMY Madde 6 Görevler Ayrılığı İhlali: Taşınır Kontrol Yetkilisi (TYY) olarak inceleme imzasını atan yetkili Harcama Yetkilisi olarak nihai kararı onaylayamaz.");
            }
        }

        String approverName = currentUserName != null ? currentUserName : "Yönetici";

        if (decision.approve()) {
            // Onaylama işlemi
            jdbcClient.sql("""
                UPDATE approval_requests
                SET status = 'APPROVED',
                    approver_id = :approverId,
                    approver_name = :approverName,
                    decided_at = CURRENT_TIMESTAMP,
                    notes = :notes
                WHERE id = :id
            """)
            .param("approverId", currentUserId)
            .param("approverName", approverName)
            .param("notes", decision.notes())
            .param("id", id)
            .update();

            // Varlık yaşam döngüsü geçişini gerçekleştir (Disposal / Kayıttan Düşme ise)
            if ("ASSET".equalsIgnoreCase(existing.targetType())) {
                applyAssetLifecycleOnApproval(existing.targetId(), existing.id(), existing.requestType(), existing.justification(), currentUserName);
            }

            logAudit("APPROVAL_DECISION_APPROVED", String.valueOf(id), currentUserName, clientIp,
                    "Onay talebi kabul edildi: " + existing.requestNumber(),
                    "{\"status\":\"PENDING\"}", "{\"status\":\"APPROVED\"}");

        } else {
            // Reddetme işlemi
            String reason = decision.reason() != null && !decision.reason().isBlank()
                    ? decision.reason().trim()
                    : "Gerekçe belirtilmedi.";

            jdbcClient.sql("""
                UPDATE approval_requests
                SET status = 'REJECTED',
                    approver_id = :approverId,
                    approver_name = :approverName,
                    decided_at = CURRENT_TIMESTAMP,
                    rejection_reason = :reason,
                    notes = :notes
                WHERE id = :id
            """)
            .param("approverId", currentUserId)
            .param("approverName", approverName)
            .param("reason", reason)
            .param("notes", decision.notes())
            .param("id", id)
            .update();

            logAudit("APPROVAL_DECISION_REJECTED", String.valueOf(id), currentUserName, clientIp,
                    "Onay talebi reddedildi: " + existing.requestNumber() + " (Gerekçe: " + reason + ")",
                    "{\"status\":\"PENDING\"}", "{\"status\":\"REJECTED\"}");
        }

        return getRequest(id);
    }

    private void applyAssetLifecycleOnApproval(Long assetId, Long approvalRequestId, String requestType, String reason, String actorUsername) {
        String newStatus = switch (requestType.toUpperCase(Locale.ROOT)) {
            case "HURDAYA_AYIRMA" -> "HURDAYA_AYRILDI";
            case "DEVIR_CIKIS" -> "DEVREDILDI";
            case "SATIS" -> "SATILDI";
            case "BAGIS" -> "BAGISLANDI";
            case "ZAYIAT_CALINMA" -> "ZAYIAT_CALINMA";
            case "TERKIN" -> "HURDAYA_AYRILDI";
            default -> null;
        };

        if (newStatus == null) return;

        // 1. Aktif zimmeti varsa sonlandır
        jdbcClient.sql("""
            UPDATE asset_assignments
            SET status = 'PASIF',
                returned_at = CURRENT_TIMESTAMP,
                return_note = 'Dört göz onaylı kayıttan düşme ile otomatik kapatıldı.'
            WHERE asset_id = :assetId AND status = 'AKTIF'
        """)
        .param("assetId", assetId)
        .update();

        // 2. Varlığı yaşam döngüsü tek doğruluk kaynağına göre güncelle (trigger status ve is_active türetir)
        jdbcClient.sql("""
            UPDATE assets
            SET lifecycle_status = :newStatus,
                room_id = NULL
            WHERE id = :assetId
        """)
        .param("newStatus", newStatus)
        .param("assetId", assetId)
        .update();

        // 3. Varlık hareketi ekle
        var assetOpt = jdbcClient.sql("SELECT code, name, unit_name, location_info FROM assets WHERE id = ?")
                .param(assetId)
                .query((rs, rn) -> Map.of(
                        "code", rs.getString("code") != null ? rs.getString("code") : "GBZ-" + assetId,
                        "name", rs.getString("name") != null ? rs.getString("name") : "Varlık " + assetId,
                        "unit", rs.getString("unit_name") != null ? rs.getString("unit_name") : "Merkez",
                        "loc", rs.getString("location_info") != null ? rs.getString("location_info") : "Merkez"
                ))
                .optional();
        String aCode = assetOpt.map(m -> m.get("code")).orElse("GBZ-" + assetId);
        String aName = assetOpt.map(m -> m.get("name")).orElse("Varlık " + assetId);
        String aUnit = assetOpt.map(m -> m.get("unit")).orElse("Merkez");
        String aLoc = assetOpt.map(m -> m.get("loc")).orElse("Merkez");

        jdbcClient.sql("""
            INSERT INTO asset_movements (
                asset_id, asset_code, asset_name, movement_type, type_label,
                from_unit, from_location, to_unit, to_location, performed_by, note, created_at
            ) VALUES (
                :assetId, :code, :name, 'KAYITTAN_DUSME', 'Kayıttan Düşme / Hurda',
                :fromUnit, :fromLoc, 'Tasfiye / Hurda Deposu', 'Hurda Alanı', :perfBy, :note, CURRENT_TIMESTAMP
            )
        """)
        .param("assetId", assetId)
        .param("code", aCode)
        .param("name", aName)
        .param("fromUnit", aUnit)
        .param("fromLoc", aLoc)
        .param("perfBy", actorUsername != null ? actorUsername : "Sistem Yetkilisi")
        .param("note", "Kayıttan Düşme Onayı: " + reason)
        .update();

        // 4. Çift taraflı (Borç / Alacak) Muhasebe Yevmiye Fişi Oluştur (ACCOUNTING_VOUCHERS)
        createDisposalAccountingVoucher(assetId, approvalRequestId, requestType, reason, actorUsername);
    }

    private void createDisposalAccountingVoucher(Long assetId, Long approvalRequestId, String requestType, String reason, String actorUsername) {
        var finOpt = jdbcClient.sql("""
            SELECT a.id, a.code, a.name, a.tif_code, a.department_id, d.name AS dept_name,
                   COALESCE(a.acquisition_cost, 0) AS acq_cost,
                   COALESCE(a.accumulated_depreciation, 0) AS accum_depr,
                   COALESCE(a.net_book_value, 0) AS nbv
            FROM assets a
            LEFT JOIN departments d ON d.id = a.department_id
            WHERE a.id = ?
        """)
        .param(assetId)
        .query((rs, rn) -> Map.of(
                "id", rs.getLong("id"),
                "code", rs.getString("code") != null ? rs.getString("code") : "GBZ-" + assetId,
                "name", rs.getString("name") != null ? rs.getString("name") : "Varlık " + assetId,
                "tifCode", rs.getString("tif_code") != null ? rs.getString("tif_code") : "255.02.01.01",
                "deptId", rs.getObject("department_id") != null ? rs.getLong("department_id") : 1L,
                "deptName", rs.getString("dept_name") != null ? rs.getString("dept_name") : "Destek Hizmetleri Müdürlüğü",
                "acqCost", rs.getDouble("acq_cost"),
                "accumDepr", rs.getDouble("accum_depr"),
                "nbv", rs.getDouble("nbv")
        ))
        .optional();

        if (finOpt.isEmpty()) return;
        var fin = finOpt.get();

        double acqCost = (Double) fin.get("acqCost");
        double accumDepr = (Double) fin.get("accumDepr");
        double nbv = (Double) fin.get("nbv");
        String tifCode = (String) fin.get("tifCode");
        String group3 = tifCode.length() >= 3 ? tifCode.substring(0, 3) : "255";

        long seed = System.currentTimeMillis() % 1000000;

        // 1. Borç 257 (Birikmiş Amortisman Mahsubu) / Alacak 253-255
        if (accumDepr > 0) {
            String vNo = "YEV-DISP-DEP-" + seed;
            jdbcClient.sql("""
                INSERT INTO accounting_vouchers (
                    voucher_no, asset_id, approval_request_id, tif_account_code, debit_account, credit_account,
                    amount, department_id, department_name, supplier_name, invoice_no,
                    mys_sync_status, description, created_by, voucher_stage, vat_amount, stamp_tax_amount
                ) VALUES (
                    :vNo, :aid, :apprId, :tif, '257', :credit,
                    :amt, :did, :dname, 'İdare İçi / Terkin Komisyonu', :invNo,
                    'GONDERILDI_ONAYLANDI', :desc, :user, 'KAYITTAN_DUSME', 0, 0
                )
            """)
            .param("vNo", vNo)
            .param("aid", assetId)
            .param("apprId", approvalRequestId)
            .param("tif", tifCode)
            .param("credit", group3)
            .param("amt", accumDepr)
            .param("did", fin.get("deptId"))
            .param("dname", fin.get("deptName"))
            .param("invNo", "TRK-" + assetId)
            .param("desc", fin.get("code") + " - " + fin.get("name") + " (" + requestType + ") Birikmiş Amortisman Mahsubu. Gerekçe: " + reason)
            .param("user", actorUsername != null ? actorUsername : "Komisyon Başkanı")
            .update();
        }

        // 2. Borç 689 / 630 (Net Defter Değeri Terkin Zararı) / Alacak 253-255
        if (nbv > 0) {
            String vNo = "YEV-DISP-NBV-" + (seed + 1);
            jdbcClient.sql("""
                INSERT INTO accounting_vouchers (
                    voucher_no, asset_id, approval_request_id, tif_account_code, debit_account, credit_account,
                    amount, department_id, department_name, supplier_name, invoice_no,
                    mys_sync_status, description, created_by, voucher_stage, vat_amount, stamp_tax_amount
                ) VALUES (
                    :vNo, :aid, :apprId, :tif, '689', :credit,
                    :amt, :did, :dname, 'İdare İçi / Terkin Komisyonu', :invNo,
                    'GONDERILDI_ONAYLANDI', :desc, :user, 'KAYITTAN_DUSME', 0, 0
                )
            """)
            .param("vNo", vNo)
            .param("aid", assetId)
            .param("apprId", approvalRequestId)
            .param("tif", tifCode)
            .param("credit", group3)
            .param("amt", nbv)
            .param("did", fin.get("deptId"))
            .param("dname", fin.get("deptName"))
            .param("invNo", "TRK-" + assetId)
            .param("desc", fin.get("code") + " - " + fin.get("name") + " (" + requestType + ") Net Defter Değeri Terkin Zararı/Gideri. Gerekçe: " + reason)
            .param("user", actorUsername != null ? actorUsername : "Komisyon Başkanı")
            .update();
        }

        // 3. Her ikisi de 0 ise tek kalemde acqCost yaz
        if (accumDepr <= 0 && nbv <= 0) {
            String vNo = "YEV-DISP-" + (seed + 2);
            jdbcClient.sql("""
                INSERT INTO accounting_vouchers (
                    voucher_no, asset_id, approval_request_id, tif_account_code, debit_account, credit_account,
                    amount, department_id, department_name, supplier_name, invoice_no,
                    mys_sync_status, description, created_by, voucher_stage, vat_amount, stamp_tax_amount
                ) VALUES (
                    :vNo, :aid, :apprId, :tif, '689', :credit,
                    :amt, :did, :dname, 'İdare İçi / Terkin Komisyonu', :invNo,
                    'GONDERILDI_ONAYLANDI', :desc, :user, 'KAYITTAN_DUSME', 0, 0
                )
            """)
            .param("vNo", vNo)
            .param("aid", assetId)
            .param("apprId", approvalRequestId)
            .param("tif", tifCode)
            .param("credit", group3)
            .param("amt", acqCost > 0 ? acqCost : 0.0)
            .param("did", fin.get("deptId"))
            .param("dname", fin.get("deptName"))
            .param("invNo", "TRK-" + assetId)
            .param("desc", fin.get("code") + " - " + fin.get("name") + " (" + requestType + ") Kayıttan Düşme. Gerekçe: " + reason)
            .param("user", actorUsername != null ? actorUsername : "Komisyon Başkanı")
            .update();
        }
    }

    public ApprovalDisposalReportResponse getDisposalReport(Long id) {
        ApprovalRequest req = getRequest(id);

        Long assetId = req.targetId();
        var assetMapOpt = jdbcClient.sql("""
            SELECT a.id, a.code, a.name, a.barcode, a.serial_number, a.brand_model,
                   a.estimated_value, a.acquisition_date,
                   c.name AS category_name, c.code AS category_code,
                   d.name AS department_name
            FROM assets a
            LEFT JOIN asset_categories c ON c.id = a.category_id
            LEFT JOIN departments d ON d.id = a.department_id
            WHERE a.id = ?
        """)
        .param(assetId)
        .query((rs, rowNum) -> {
            Map<String, Object> m = new java.util.HashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("code", rs.getString("code") != null ? rs.getString("code") : "");
            m.put("name", rs.getString("name") != null ? rs.getString("name") : "");
            m.put("barcode", rs.getString("barcode") != null ? rs.getString("barcode") : "");
            m.put("serialNumber", rs.getString("serial_number") != null ? rs.getString("serial_number") : "");
            m.put("brand", rs.getString("brand_model") != null ? rs.getString("brand_model") : "");
            m.put("model", "");
            m.put("cost", rs.getBigDecimal("estimated_value") != null ? rs.getBigDecimal("estimated_value") : BigDecimal.ZERO);
            m.put("purchaseDate", rs.getDate("acquisition_date") != null ? rs.getDate("acquisition_date").toLocalDate() : LocalDate.of(2022, 1, 1));
            m.put("categoryName", rs.getString("category_name") != null ? rs.getString("category_name") : "Demirbaş");
            m.put("departmentName", rs.getString("department_name") != null ? rs.getString("department_name") : "Fen İşleri Müdürlüğü");
            return m;
        })
        .optional();

        Map<String, Object> a = assetMapOpt.orElseGet(() -> {
            Map<String, Object> fallback = new java.util.HashMap<>();
            fallback.put("id", assetId);
            fallback.put("code", req.targetCode() != null ? req.targetCode() : "GBZ-AST-" + assetId);
            fallback.put("name", req.targetName() != null ? req.targetName() : "Kayıtlı Demirbaş");
            fallback.put("barcode", "GBZ-" + assetId);
            fallback.put("serialNumber", "SN-" + assetId);
            fallback.put("brand", "Gebze");
            fallback.put("model", "Belediye");
            fallback.put("cost", new BigDecimal("15000.00"));
            fallback.put("purchaseDate", LocalDate.of(2021, 6, 15));
            fallback.put("categoryName", "Büro Demirbaşları");
            fallback.put("departmentName", req.departmentName() != null ? req.departmentName() : "Destek Hizmetleri Müdürlüğü");
            return fallback;
        });

        BigDecimal cost = (BigDecimal) a.get("cost");
        LocalDate pDate = (LocalDate) a.get("purchaseDate");
        int yearsPassed = Math.max(1, LocalDate.now().getYear() - pDate.getYear());
        String catName = a.get("categoryName") != null ? (String) a.get("categoryName") : "";
        int usefulLife = 5;
        if (catName.contains("Mobilya")) usefulLife = 10;
        else if (catName.contains("Araç") || catName.contains("Makine") || catName.contains("Taşıt")) usefulLife = 8;
        else if (catName.contains("İklimlendirme") || catName.contains("Teknik")) usefulLife = 10;
        else if (catName.contains("Bilişim") || catName.contains("Elektronik")) usefulLife = 4;
        else if (catName.contains("Temizlik")) usefulLife = 5;
        BigDecimal annualDepr = cost.divide(BigDecimal.valueOf(usefulLife), 2, java.math.RoundingMode.HALF_UP);
        BigDecimal accumDepr = annualDepr.multiply(BigDecimal.valueOf(Math.min(usefulLife, yearsPassed)));
        BigDecimal netBookValue = cost.subtract(accumDepr).max(new BigDecimal("1.00"));

        String reportNumber = "TUTANAK-" + req.requestNumber();
        String accountCode = "255.02.01.01";

        return new ApprovalDisposalReportResponse(
                req.id(),
                reportNumber,
                req.requestType(),
                req.requestTypeLabel(),
                req.requestedAt(),
                req.decidedAt(),
                req.status(),
                req.justification(),
                req.notes(),
                (Long) a.get("id"),
                (String) a.get("code"),
                (String) a.get("name"),
                (String) a.get("categoryName"),
                accountCode,
                (String) a.get("barcode"),
                (String) a.get("serialNumber"),
                (String) a.get("brand"),
                (String) a.get("model"),
                pDate,
                cost,
                accumDepr,
                netBookValue,
                usefulLife,
                "Gebze Belediyesi",
                (String) a.get("departmentName"),
                req.requesterName(),
                "Taşınır Kayıt Yetkilisi",
                "Ali Rıza Teknik",
                "Teknik İnceleme Görevlisi",
                req.approverName() != null ? req.approverName() : "Harcama Yetkilisi Onayı Bekleniyor",
                "Harcama Yetkilisi",
                "Taslak şablon; format ve hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir."
        );
    }

    private ApprovalRequest mapApprovalRequest(ResultSet rs, int rowNum) throws SQLException {
        Long id = rs.getLong("id");
        String reqNum = rs.getString("request_number");
        String reqType = rs.getString("request_type");
        String targetType = rs.getString("target_type");
        Long targetId = rs.getLong("target_id");
        String targetCode = rs.getString("target_code");
        String targetName = rs.getString("target_name");

        Long deptId = rs.getLong("department_id");
        if (rs.wasNull()) deptId = null;
        String deptName = rs.getString("department_name");

        String justification = rs.getString("justification");
        String detailsJson = rs.getString("details_json");
        Long requesterId = rs.getLong("requester_id");
        String requesterName = rs.getString("requester_name");

        OffsetDateTime requestedAt = null;
        try {
            Timestamp ts = rs.getTimestamp("requested_at");
            if (ts != null) {
                requestedAt = OffsetDateTime.ofInstant(ts.toInstant(), ZoneId.systemDefault());
            }
        } catch (Exception ignored) {}

        String status = rs.getString("status");

        Long approverId = rs.getLong("approver_id");
        if (rs.wasNull()) approverId = null;
        String approverName = rs.getString("approver_name");

        OffsetDateTime decidedAt = null;
        try {
            Timestamp ts = rs.getTimestamp("decided_at");
            if (ts != null) {
                decidedAt = OffsetDateTime.ofInstant(ts.toInstant(), ZoneId.systemDefault());
            }
        } catch (Exception ignored) {}

        String rejectionReason = rs.getString("rejection_reason");
        String notes = rs.getString("notes");

        String reqTypeLabel = switch (reqType != null ? reqType.toUpperCase(Locale.ROOT) : "") {
            case "HURDAYA_AYIRMA" -> "Hurdaya Ayırma (Kayıttan Düşme)";
            case "DEVIR_CIKIS" -> "Kurumlar Arası Devir / Çıkış";
            case "SATIS" -> "Satış Yoluyla Çıkış";
            case "BAGIS" -> "Bağış Yoluyla Çıkış";
            case "ZAYIAT_CALINMA" -> "Kayıp / Zayiat / Çalınma";
            case "TERKIN" -> "Terkin (İmha)";
            case "TRANSFER" -> "Müdürlükler Arası Transfer";
            default -> reqType;
        };

        String statusLabel = switch (status != null ? status.toUpperCase(Locale.ROOT) : "") {
            case "PENDING" -> "Onay Bekliyor";
            case "APPROVED" -> "Onaylandı";
            case "REJECTED" -> "Reddedildi";
            case "CANCELLED" -> "İptal Edildi";
            default -> status;
        };

        return new ApprovalRequest(
                id, reqNum, reqType, reqTypeLabel, targetType, targetId, targetCode, targetName,
                deptId, deptName, justification, detailsJson, requesterId, requesterName,
                requestedAt, status, statusLabel, approverId, approverName, decidedAt, rejectionReason, notes
        );
    }

    private void logAudit(String action, String entityId, String username, String ip, String desc, String oldJson, String newJson) {
        try {
            jdbcClient.sql("""
                INSERT INTO system_audit_logs (
                    action_type, entity_type, entity_id, actor_username, actor_name, ip_address, description, old_value_json, new_value_json
                ) VALUES (
                    :action, 'APPROVAL_REQUEST', :id, :user, :user, :ip, :desc, :oldJ, :newJ
                )
            """)
            .param("action", action)
            .param("id", entityId)
            .param("user", username != null ? username : "sistem")
            .param("ip", ip != null ? ip : "127.0.0.1")
            .param("desc", desc)
            .param("oldJ", oldJson)
            .param("newJ", newJson)
            .update();
        } catch (Exception ignored) {}
    }
}
