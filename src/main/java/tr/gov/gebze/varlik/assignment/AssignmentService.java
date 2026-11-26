package tr.gov.gebze.varlik.assignment;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.asset.Asset;
import tr.gov.gebze.varlik.asset.AssetService;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.common.PageResponse;
import tr.gov.gebze.varlik.common.UserSession;
import tr.gov.gebze.varlik.lifecycle.AssetLifecycleService;
import tr.gov.gebze.varlik.lifecycle.AssetLifecycleStatus;
import tr.gov.gebze.varlik.movement.MovementService;
import tr.gov.gebze.varlik.personnel.Personnel;
import tr.gov.gebze.varlik.personnel.PersonnelRepository;
import tr.gov.gebze.varlik.security.SecurityAuditService;
import tr.gov.gebze.varlik.security.TenantQueryScope;

@Service
public class AssignmentService {

    private final AssignmentRepository assignmentRepository;
    private final AssetService assetService;
    private final MovementService movementService;
    private final AssetLifecycleService assetLifecycleService;
    private final PersonnelRepository personnelRepository;
    private final TenantQueryScope tenantQueryScope;
    private final SecurityAuditService securityAuditService;
    private final JdbcClient jdbcClient;

    @Value("${app.security.assignment-hmac-secret:GebzeEKYS-Zimmet-HMAC-2026-Key}")
    private String assignmentHmacSecret = "GebzeEKYS-Zimmet-HMAC-2026-Key";

    public AssignmentService(
            AssignmentRepository assignmentRepository,
            @Lazy AssetService assetService,
            MovementService movementService,
            AssetLifecycleService assetLifecycleService,
            PersonnelRepository personnelRepository,
            TenantQueryScope tenantQueryScope,
            SecurityAuditService securityAuditService,
            JdbcClient jdbcClient
    ) {
        this.assignmentRepository = assignmentRepository;
        this.assetService = assetService;
        this.movementService = movementService;
        this.assetLifecycleService = assetLifecycleService;
        this.personnelRepository = personnelRepository;
        this.tenantQueryScope = tenantQueryScope;
        this.securityAuditService = securityAuditService;
        this.jdbcClient = jdbcClient;
    }

    public PageResponse<AssetAssignment> findPage(Long assetId, Long personnelId, String status, String q, String sort, int page, int size) {
        return assignmentRepository.findPage(assetId, personnelId, status, q, sort, page, size);
    }

    public PageResponse<AssetAssignment> findPage(Long assetId, String status, String q, String sort, int page, int size) {
        return assignmentRepository.findPage(assetId, null, status, q, sort, page, size);
    }

    public List<AssetAssignment> findAll(Long assetId, String status) {
        return assignmentRepository.findAll(assetId, status);
    }

    public AssetAssignment findById(Long id) {
        return assignmentRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Zimmet kaydı bulunamadı (ID: " + id + ")."));
    }

    @Transactional
    public AssetAssignment assignAsset(AssignmentRequest req, String actorName) {
        if (req == null || req.assetId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Zimmetlenecek varlık seçilmelidir.");
        }

        Long resolvedPersonnelId = req.personnelId();
        String resolvedAssigneeName = req.assigneeName();
        String resolvedAssigneeTitle = req.assigneeTitle();
        String resolvedUnit = req.unit();
        String resolvedLocation = req.location();

        if (resolvedPersonnelId != null) {
            var personOpt = personnelRepository.findById(resolvedPersonnelId);
            if (personOpt.isEmpty()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Seçilen personel sistemde bulunamadı (ID: " + resolvedPersonnelId + ").");
            }
            Personnel person = personOpt.get();
            if (person.isActive() != null && person.isActive() == 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Pasif durumdaki personele zimmet atanamaz.");
            }
            if (person.employmentStatus() != null && "AYRILDI_ILISIK_KESILDI".equalsIgnoreCase(person.employmentStatus())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "İlişiği kesilmiş veya kurumdan ayrılmış personele zimmet atanamaz.");
            }
            if (tenantQueryScope.isDeptManager() && person.departmentId() != null) {
                if (!person.departmentId().equals(tenantQueryScope.getDepartmentId())) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Kendi müdürlüğünüz dışındaki bir personele zimmet atayamazsınız.");
                }
            }
            resolvedAssigneeName = person.fullName();
            if (resolvedAssigneeTitle == null || resolvedAssigneeTitle.isBlank()) {
                resolvedAssigneeTitle = person.title();
            }
            if (resolvedUnit == null || resolvedUnit.isBlank()) {
                resolvedUnit = person.departmentName();
            }
            if ((resolvedLocation == null || resolvedLocation.isBlank()) && person.roomName() != null) {
                resolvedLocation = person.roomName();
            }
        } else if (resolvedAssigneeName != null && !resolvedAssigneeName.isBlank()) {
            final Locale trLocale = Locale.forLanguageTag("tr-TR");
            final String nameToMatch = resolvedAssigneeName.trim();
            final String nameLower = nameToMatch.toLowerCase(trLocale);
            var matched = personnelRepository.findAll(null, null, nameToMatch);
            var exact = matched.stream()
                    .filter(p -> p.fullName() != null && p.fullName().trim().toLowerCase(trLocale).equals(nameLower))
                    .findFirst();
            if (exact.isPresent()) {
                Personnel person = exact.get();
                if (tenantQueryScope.isDeptManager() && person.departmentId() != null) {
                    if (!person.departmentId().equals(tenantQueryScope.getDepartmentId())) {
                        throw new ApiException(HttpStatus.FORBIDDEN, "Kendi müdürlüğünüz dışındaki bir personele zimmet atayamazsınız.");
                    }
                }
                resolvedPersonnelId = person.id();
                if (resolvedUnit == null || resolvedUnit.isBlank()) {
                    resolvedUnit = person.departmentName();
                }
            }
        }

        if (resolvedAssigneeName == null || resolvedAssigneeName.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Zimmetlenecek sorumlu kişi adı zorunludur.");
        }
        if (resolvedUnit == null || resolvedUnit.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Zimmet birimi zorunludur.");
        }
        if (resolvedLocation == null || resolvedLocation.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Zimmet konumu zorunludur.");
        }

        // Eşzamanlı zimmet yarış koşullarını engellemek için satır kilidi (Row-level Lock)
        jdbcClient.sql("SELECT id FROM assets WHERE id = ? FOR UPDATE")
                .param(1, req.assetId())
                .query(Long.class)
                .optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Zimmetlenecek varlık bulunamadı (ID: " + req.assetId() + ")."));

        Asset asset = assetService.findById(req.assetId());
        String prevUnit = asset.unit();
        String prevLocation = asset.location();

        // Müdürlükler arası zimmet kontrolü (Bulgu #3.2):
        // Varlığın bağlı olduğu müdürlük ile personelin müdürlüğü farklıysa geçici görev/ADMIN onayı şarttır.
        if (resolvedPersonnelId != null && asset.departmentId() != null) {
            var pOpt = personnelRepository.findById(resolvedPersonnelId);
            if (pOpt.isPresent() && pOpt.get().departmentId() != null
                    && !asset.departmentId().equals(pOpt.get().departmentId())) {
                boolean isAdminRole = tenantQueryScope.getCurrentUser() != null
                        && "ADMIN".equalsIgnoreCase(tenantQueryScope.getCurrentUser().getRole());
                boolean crossApproved = Boolean.TRUE.equals(req.allowCrossDepartment()) && isAdminRole;
                if (!crossApproved) {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "Müdürlükler arası zimmet kısıtı: Varlığın müdürlüğü ile seçilen personelin müdürlüğü farklıdır. Lütfen önce birim devri (Örnek-7) yapınız veya Yönetici (ADMIN) geçici görev onayı kullanınız.");
                }
            }
        }

        // Bu varlık üzerinde aktif bir zimmet varsa iade/devir olarak kapat
        List<AssetAssignment> actives = assignmentRepository.findAll(asset.id(), "AKTIF");
        for (AssetAssignment active : actives) {
            assignmentRepository.returnAssignment(active.id(), "Yeni zimmet ataması (" + resolvedAssigneeName.trim() + ") nedeniyle devredildi.");
        }

        String docNo = String.format("GBZ-ZMT-%d-%04d", LocalDate.now().getYear(), System.currentTimeMillis() % 100000);

        // Yaşam döngüsü durum geçişi: ZIMMETLENDI
        assetLifecycleService.transitionState(asset.id(), AssetLifecycleStatus.ZIMMETLENDI, docNo + " fişi ile " + resolvedAssigneeName.trim() + " adına zimmetlendi.", actorName);

        AssetAssignment created = new AssetAssignment(
                null,
                docNo,
                asset.id(),
                asset.code(),
                asset.name(),
                resolvedPersonnelId,
                resolvedAssigneeName.trim(),
                (resolvedAssigneeTitle == null || resolvedAssigneeTitle.isBlank()) ? "Birim Görevlisi" : resolvedAssigneeTitle.trim(),
                resolvedUnit.trim(),
                resolvedLocation.trim(),
                "AKTIF",
                actorName,
                AssetService.nowFormatted(),
                null,
                null,
                req.note() == null ? "" : req.note().trim()
        );
        assignmentRepository.save(created);

        Asset updatedAsset = assetService.updateOperationalState(
                asset.id(),
                resolvedUnit.trim(),
                resolvedLocation.trim(),
                resolvedAssigneeName.trim()
        );

        movementService.recordSystemMovement(
                updatedAsset,
                "ZIMMET_ATAMA",
                "Zimmet Atama",
                prevUnit,
                prevLocation,
                updatedAsset.unit(),
                updatedAsset.location(),
                actorName,
                docNo + " numaralı zimmet fişi ile " + resolvedAssigneeName.trim() + " adına teslim edildi."
        );

        return assignmentRepository.findAll(asset.id(), "AKTIF").stream().findFirst().orElse(created);
    }

    @Transactional
    public AssetAssignment returnAssignment(Long assignmentId, AssignmentReturnRequest req, String actorName) {
        AssetAssignment assignment = findById(assignmentId);
        if (!"AKTIF".equalsIgnoreCase(assignment.status())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Yalnızca aktif zimmetler iade alınabilir.");
        }

        Asset asset = assetService.findById(assignment.assetId());
        String prevUnit = asset.unit();
        String prevLocation = asset.location();

        String returnNote = (req == null || req.returnNote() == null || req.returnNote().isBlank())
                ? "Personel tarafından sağlam olarak birim ambarına iade edildi."
                : req.returnNote().trim();

        assignmentRepository.returnAssignment(assignment.id(), returnNote);

        // Yaşam döngüsü durum geçişi: KAYDEDILDI (Ambara iade)
        assetLifecycleService.transitionState(asset.id(), AssetLifecycleStatus.KAYDEDILDI, assignment.documentNo() + " fişi ile ambara iade alındı: " + returnNote, actorName);

        String targetLocation = (req != null && req.returnLocation() != null && !req.returnLocation().isBlank())
                ? req.returnLocation().trim()
                : "Merkez Taşınır Ana Ambari";

        String targetUnit = "Destek Hizmetleri Müdürlüğü (Taşınır Kayıt ve Kontrol)";
        String targetCondition = asset.condition();

        Asset updated = assetService.updateOperationalStateAndCondition(
                asset.id(),
                targetUnit,
                targetLocation,
                "Atanmamış (Depo Sorumlusu)",
                targetCondition
        );

        movementService.recordSystemMovement(
                updated,
                "ZIMMET_IADE",
                "Zimmet İade",
                prevUnit,
                prevLocation,
                targetUnit,
                targetLocation,
                actorName,
                assignment.documentNo() + " nolu zimmet iade alındı. Durum: " + targetCondition + ". Not: " + returnNote
        );

        return findById(assignmentId);
    }

    @Transactional
    public AssetAssignment acceptAssignment(Long assignmentId, AssignmentAcceptRequest req, String actorName, String clientIp) {
        return acceptAssignment(assignmentId, req, actorName, clientIp, null);
    }

    @Transactional
    public AssetAssignment acceptAssignment(Long assignmentId, AssignmentAcceptRequest req, String actorName, String clientIp, UserSession session) {
        AssetAssignment assignment = findById(assignmentId);
        if (!"AKTIF".equalsIgnoreCase(assignment.status())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Yalnızca aktif zimmetler teslim alınabilir.");
        }
        if ("TESLIM_ALINDI".equalsIgnoreCase(assignment.acceptanceStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Bu zimmet kaydı zaten teslim alınmış.");
        }

        // Doğrudan mı vekaleten mi onaylanıyor?
        // Eşleşme kontrolü: Kullanıcının personelId'si zimmetin personnelId'sine eşit mi,
        // veya kullanıcının fullName'i / username'i zimmetin assigneeName'ine eşit mi?
        boolean isDirect = false;
        if (session != null) {
            if (session.personnelId() != null && session.personnelId().equals(assignment.personnelId())) {
                isDirect = true;
            } else if (session.fullName() != null && assignment.assigneeName() != null
                    && session.fullName().trim().equalsIgnoreCase(assignment.assigneeName().trim())) {
                isDirect = true;
            } else if (session.username() != null && assignment.assigneeName() != null
                    && session.username().trim().equalsIgnoreCase(assignment.assigneeName().trim())) {
                isDirect = true;
            }
        } else if (actorName != null && assignment.assigneeName() != null
                && actorName.trim().equalsIgnoreCase(assignment.assigneeName().trim())) {
            isDirect = true;
        }

        String acceptanceType;
        String approvedOnBehalfBy = null;
        int isOnBehalf = 0;
        String onBehalfReason = null;

        if (isDirect) {
            acceptanceType = "DIRECT";
            isOnBehalf = 0;
        } else {
            // Negatif Senaryo 1: Saha personeli (STAFF) başka personelin zimmetini vekaleten onaylayamaz
            if (session != null && "STAFF".equalsIgnoreCase(session.role())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Saha personeli yalnızca kendi adına kayıtlı zimmetleri teslim alabilir; vekaleten onay yetkisi yoktur.");
            }

            // Negatif Senaryo 2: Başka müdürlüğün yöneticisi (DEPT_MANAGER) vekaleten onaylayamaz (IDOR İzolasyonu)
            if (session != null && "DEPT_MANAGER".equalsIgnoreCase(session.role())) {
                Long targetDeptId = null;
                if (assignment.personnelId() != null) {
                    var personOpt = personnelRepository.findById(assignment.personnelId());
                    if (personOpt.isPresent()) {
                        targetDeptId = personOpt.get().departmentId();
                    }
                }
                if (targetDeptId == null && assignment.assetId() != null) {
                    try {
                        Asset a = assetService.findById(assignment.assetId());
                        targetDeptId = a.departmentId();
                    } catch (Exception ignored) {
                    }
                }
                Long managerDeptId = session.departmentId() != null ? session.departmentId() : tenantQueryScope.getDepartmentId();
                if (managerDeptId != null && targetDeptId != null && !managerDeptId.equals(targetDeptId)) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Müdürlük yöneticisi yalnızca kendi müdürlüğüne bağlı personelin zimmetini vekaleten onaylayabilir.");
                }
            }

            // Negatif Senaryo 3: Gerekçesiz vekaleten onay isteği kesinlikle reddedilir
            if (req == null || req.onBehalfReason() == null || req.onBehalfReason().trim().isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Vekaleten onay için geçerli bir gerekçe belirtilmesi zorunludur.");
            }

            acceptanceType = "ON_BEHALF";
            isOnBehalf = 1;
            approvedOnBehalfBy = actorName;
            onBehalfReason = req.onBehalfReason().trim();
        }

        String notes = (req != null && req.notes() != null && !req.notes().isBlank())
                ? req.notes().trim()
                : (isDirect
                        ? "Zimmetli taşınır/demirbaş personel tarafından fiziken sağlam olarak teslim alındı."
                        : "Zimmetli taşınır/demirbaş birim yöneticisi vekaleten teslim onayı ile teslim alındı.");

        String payload = assignmentId + ":" + assignment.documentNo() + ":" + actorName + ":"
                + acceptanceType + ":" + System.currentTimeMillis() + ":" + clientIp;
        String hash = computeHmacSha256(payload);

        assignmentRepository.updateAcceptance(
                assignmentId,
                "TESLIM_ALINDI",
                clientIp,
                notes,
                hash,
                acceptanceType,
                approvedOnBehalfBy,
                isOnBehalf,
                onBehalfReason
        );

        String auditDesc = isDirect
                ? "Personel (" + actorName + ") dijital zimmet teslim tutanağını doğrudan onayladı. Belge: " + assignment.documentNo() + ", Hash: " + hash
                : "Yönetici (" + actorName + "), personel (" + assignment.assigneeName() + ") adına vekaleten teslim tutanağını onayladı. Belge: " + assignment.documentNo() + ", Gerekçe: " + onBehalfReason + ", Hash: " + hash;

        securityAuditService.logAction(
                "ZIMMET_DIJITAL_ONAY",
                "AssetAssignment",
                assignmentId,
                actorName,
                clientIp,
                auditDesc
        );

        return findById(assignmentId);
    }

    public AssetAssignment rejectAssignment(Long assignmentId, AssignmentRejectRequest req, String actorName, String clientIp) {
        return rejectAssignment(assignmentId, req, actorName, clientIp, null);
    }

    @Transactional
    public AssetAssignment rejectAssignment(Long assignmentId, AssignmentRejectRequest req, String actorName, String clientIp, UserSession session) {
        AssetAssignment assignment = findById(assignmentId);
        if (!"AKTIF".equalsIgnoreCase(assignment.status())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Yalnızca aktif durumdaki zimmet kaydı reddedilebilir.");
        }

        boolean isDirect = false;
        if (session != null) {
            if (session.personnelId() != null && session.personnelId().equals(assignment.personnelId())) {
                isDirect = true;
            } else if (session.fullName() != null && assignment.assigneeName() != null
                    && session.fullName().trim().equalsIgnoreCase(assignment.assigneeName().trim())) {
                isDirect = true;
            } else if (session.username() != null && assignment.assigneeName() != null
                    && session.username().trim().equalsIgnoreCase(assignment.assigneeName().trim())) {
                isDirect = true;
            }
        } else if (actorName != null && assignment.assigneeName() != null
                && actorName.trim().equalsIgnoreCase(assignment.assigneeName().trim())) {
            isDirect = true;
        }

        if (!isDirect) {
            if (session != null && "STAFF".equalsIgnoreCase(session.role())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Saha personeli yalnızca kendi adına kayıtlı zimmetleri reddedebilir.");
            }
            if (session != null && "DEPT_MANAGER".equalsIgnoreCase(session.role())) {
                Long targetDeptId = null;
                if (assignment.personnelId() != null) {
                    var personOpt = personnelRepository.findById(assignment.personnelId());
                    if (personOpt.isPresent()) {
                        targetDeptId = personOpt.get().departmentId();
                    }
                }
                if (targetDeptId == null && assignment.assetId() != null) {
                    try {
                        Asset a = assetService.findById(assignment.assetId());
                        targetDeptId = a.departmentId();
                    } catch (Exception ignored) {
                    }
                }
                Long managerDeptId = session.departmentId() != null ? session.departmentId() : tenantQueryScope.getDepartmentId();
                if (managerDeptId != null && targetDeptId != null && !managerDeptId.equals(targetDeptId)) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Müdürlük yöneticisi yalnızca kendi müdürlüğüne bağlı personelin zimmetini reddedebilir.");
                }
            }
        }

        String reason = (req != null && req.reason() != null && !req.reason().isBlank())
                ? req.reason().trim()
                : "Personel tarafından gerekçe belirtilmeden reddedildi.";

        assignmentRepository.updateAcceptance(assignmentId, "REDDEDILDI", clientIp, reason, null);

        securityAuditService.logAction(
                "ZIMMET_DIJITAL_RED",
                "AssetAssignment",
                assignmentId,
                actorName,
                clientIp,
                "Personel (" + actorName + ") zimmet teslimini reddetti. Belge: " + assignment.documentNo() + ", Sebep: " + reason
        );

        return findById(assignmentId);
    }

    private String computeHmacSha256(String input) {
        try {
            String key = (assignmentHmacSecret != null && !assignmentHmacSecret.isBlank())
                    ? assignmentHmacSecret
                    : "GebzeEKYS-Zimmet-HMAC-2026-Key";
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] encoded = mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(encoded);
        } catch (Exception e) {
            return computeSha256(input);
        }
    }

    private String computeSha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] encoded = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(encoded);
        } catch (NoSuchAlgorithmException e) {
            return Integer.toHexString(input.hashCode());
        }
    }
}
