package tr.gov.gebze.varlik.asset;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.movement.AssetMovement;
import tr.gov.gebze.varlik.movement.MovementRepository;
import tr.gov.gebze.varlik.security.SecurityAuditService;

@Service
public class AssetComponentService {

    private final AssetComponentRepository componentRepository;
    private final AssetRepository assetRepository;
    private final MovementRepository movementRepository;
    private final SecurityAuditService securityAuditService;
    private final JdbcClient jdbcClient;

    public AssetComponentService(
            AssetComponentRepository componentRepository,
            AssetRepository assetRepository,
            MovementRepository movementRepository,
            SecurityAuditService securityAuditService,
            JdbcClient jdbcClient
    ) {
        this.componentRepository = componentRepository;
        this.assetRepository = assetRepository;
        this.movementRepository = movementRepository;
        this.securityAuditService = securityAuditService;
        this.jdbcClient = jdbcClient;
    }

    public List<AssetComponent> getComponents(Long assetId) {
        return componentRepository.findByAssetId(assetId);
    }

    public List<AssetComponentHistory> getHistory(Long assetId) {
        return componentRepository.findHistoryByAssetId(assetId);
    }

    @Transactional
    public void saveInitialComponents(Long assetId, List<AssetComponentRequest> requests, String assignee, String actorFullName) {
        if (requests == null || requests.isEmpty()) {
            return;
        }
        for (AssetComponentRequest req : requests) {
            if (req == null || isBlank(req.componentType()) || isBlank(req.componentName())) {
                continue;
            }
            AssetComponent toSave = new AssetComponent(
                    null,
                    assetId,
                    req.componentType().trim(),
                    req.componentName().trim(),
                    isBlank(req.slotOrPosition()) ? "Dahili" : req.slotOrPosition().trim(),
                    isBlank(req.brandModel()) ? null : req.brandModel().trim(),
                    isBlank(req.serialNumber()) ? null : req.serialNumber().trim(),
                    isBlank(req.capacityOrSpec()) ? null : req.capacityOrSpec().trim(),
                    "AKTIF_TAKILI",
                    isBlank(req.condition()) ? "Çok İyi" : req.condition().trim(),
                    req.additionalCost() != null && req.additionalCost() > 0 ? req.additionalCost() : 0.0,
                    null,
                    isBlank(actorFullName) ? "Sistem Yöneticisi" : actorFullName,
                    null,
                    isBlank(req.notes()) ? "İlk kayıt sırasında tanımlandı." : req.notes().trim()
            );
            Long compId = componentRepository.saveComponent(toSave);

            componentRepository.saveHistory(new AssetComponentHistory(
                    null,
                    assetId,
                    compId,
                    "ILK_TANIM",
                    toSave.componentType(),
                    toSave.slotOrPosition(),
                    "-",
                    formatSpecSummary(toSave.componentName(), toSave.brandModel(), toSave.serialNumber(), toSave.capacityOrSpec()),
                    "-",
                    toSave.additionalCost(),
                    false,
                    null,
                    assignee,
                    isBlank(actorFullName) ? "Sistem Yöneticisi" : actorFullName,
                    null,
                    "İlk envanter kaydı ile birlikte alt bileşen/donanım tanımlandı."
            ));
        }
    }

    @Transactional
    public AssetComponent addComponent(Long assetId, AssetComponentRequest req, String actorUsername, String actorFullName) {
        Asset asset = assetRepository.findById(assetId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Varlık bulunamadı (ID: " + assetId + ")."));

        if (req == null || isBlank(req.componentType()) || isBlank(req.componentName())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Bileşen türü ve bileşen adı/değeri zorunludur.");
        }

        double cost = (req.additionalCost() != null && req.additionalCost() > 0) ? req.additionalCost() : 0.0;
        boolean reflect = Boolean.TRUE.equals(req.reflectToAssetValue()) && cost > 0;

        AssetComponent toSave = new AssetComponent(
                null,
                assetId,
                req.componentType().trim(),
                req.componentName().trim(),
                isBlank(req.slotOrPosition()) ? "Ek Yuva / Modül" : req.slotOrPosition().trim(),
                isBlank(req.brandModel()) ? null : req.brandModel().trim(),
                isBlank(req.serialNumber()) ? null : req.serialNumber().trim(),
                isBlank(req.capacityOrSpec()) ? null : req.capacityOrSpec().trim(),
                "AKTIF_TAKILI",
                isBlank(req.condition()) ? "Çok İyi" : req.condition().trim(),
                cost,
                null,
                actorFullName,
                null,
                isBlank(req.notes()) ? null : req.notes().trim()
        );

        Long compId = componentRepository.saveComponent(toSave);

        if (reflect) {
            componentRepository.addValueToAsset(assetId, cost);
        }

        String summary = formatSpecSummary(toSave.componentName(), toSave.brandModel(), toSave.serialNumber(), toSave.capacityOrSpec());
        Long maintId = null;
        if (Boolean.TRUE.equals(req.createMaintenanceRecord())) {
            maintId = createCompletedUpgradeMaintenance(
                    asset,
                    "Donanım / Parça Ekleme",
                    toSave.componentType() + " eklendi: " + summary,
                    req.notes() != null ? req.notes() : "Yeni alt bileşen montajı tamamlandı.",
                    cost,
                    actorFullName
            );
        }

        componentRepository.saveHistory(new AssetComponentHistory(
                null,
                assetId,
                compId,
                "PARCA_EKLEME",
                toSave.componentType(),
                toSave.slotOrPosition(),
                "Boş / Mevcut Değil",
                summary,
                "Yeni Parça Eklendi",
                cost,
                reflect,
                maintId,
                asset.assignee(),
                actorFullName,
                null,
                isBlank(req.notes()) ? "Cihaza yeni alt bileşen / donanım eklendi." : req.notes().trim()
        ));

        movementRepository.save(new AssetMovement(
                null,
                asset.id(),
                asset.code(),
                asset.name(),
                "DONANIM_YUKSELTME",
                "Donanım / Parça Ekleme",
                asset.unit(),
                asset.location(),
                asset.unit(),
                asset.location(),
                actorFullName,
                String.format("[%s] %s eklendi.%s", toSave.componentType(), summary,
                        reflect ? String.format(" (+%.2f TL rayiç değere yansıtıldı)", cost) : ""),
                AssetService.nowFormatted()
        ));

        securityAuditService.logAction(
                "ASSET_COMPONENT_ADDED",
                "ASSET",
                String.valueOf(assetId),
                actorUsername,
                actorFullName,
                SecurityAuditService.resolveCurrentClientIp(),
                String.format("'%s' kodlu varlığa yeni bileşen eklendi: %s -> %s", asset.code(), toSave.componentType(), summary)
        );

        return componentRepository.findById(compId).orElse(toSave);
    }

    @Transactional
    public AssetComponent upgradeOrReplaceComponent(
            Long assetId,
            Long existingComponentId,
            AssetComponentUpgradeRequest req,
            String actorUsername,
            String actorFullName
    ) {
        Asset asset = assetRepository.findById(assetId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Varlık bulunamadı (ID: " + assetId + ")."));

        AssetComponent oldComp = componentRepository.findById(existingComponentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Güncellenecek alt bileşen bulunamadı (ID: " + existingComponentId + ")."));

        if (!oldComp.assetId().equals(assetId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Bu bileşen ilgili varlığa ait değil.");
        }
        if (req == null || isBlank(req.newComponentName())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Yeni bileşen adı / kapasite bilgisi zorunludur.");
        }

        String actionType = isBlank(req.actionType()) ? "YUKSELTME_UPGRADE" : req.actionType().trim();
        String disposition = isBlank(req.oldPartDisposition())
                ? "Yedek Parça Deposuna Alındı"
                : req.oldPartDisposition().trim();

        String oldStatus = disposition.toLowerCase().contains("hurda") || disposition.toLowerCase().contains("arıza")
                ? "ARIZALI_HURDA"
                : "YUKSELTILDI_ESKI";

        String oldNote = (oldComp.notes() != null ? oldComp.notes() + " | " : "")
                + "Yükseltme/Değişim ile söküldü (" + disposition + "). Yerine: " + req.newComponentName().trim();
        componentRepository.updateComponentStatus(oldComp.id(), oldStatus, oldNote);

        double costDelta = (req.costDelta() != null && req.costDelta() > 0) ? req.costDelta() : 0.0;
        boolean reflect = Boolean.TRUE.equals(req.reflectToAssetValue()) && costDelta > 0;

        AssetComponent newComp = new AssetComponent(
                null,
                assetId,
                oldComp.componentType(),
                req.newComponentName().trim(),
                isBlank(req.slotOrPosition()) ? oldComp.slotOrPosition() : req.slotOrPosition().trim(),
                isBlank(req.newBrandModel()) ? null : req.newBrandModel().trim(),
                isBlank(req.newSerialNumber()) ? null : req.newSerialNumber().trim(),
                isBlank(req.newCapacityOrSpec()) ? null : req.newCapacityOrSpec().trim(),
                "AKTIF_TAKILI",
                isBlank(req.newCondition()) ? "Çok İyi" : req.newCondition().trim(),
                costDelta,
                null,
                actorFullName,
                null,
                isBlank(req.reasonOrNotes())
                        ? oldComp.componentName() + " bileşeninden yükseltildi."
                        : req.reasonOrNotes().trim()
        );

        Long newCompId = componentRepository.saveComponent(newComp);

        if (reflect) {
            componentRepository.addValueToAsset(assetId, costDelta);
        }

        String oldSummary = formatSpecSummary(oldComp.componentName(), oldComp.brandModel(), oldComp.serialNumber(), oldComp.capacityOrSpec());
        String newSummary = formatSpecSummary(newComp.componentName(), newComp.brandModel(), newComp.serialNumber(), newComp.capacityOrSpec());

        Long maintId = req.maintenanceId();
        if (maintId == null && Boolean.TRUE.equals(req.createMaintenanceRecord())) {
            maintId = createCompletedUpgradeMaintenance(
                    asset,
                    "Donanım Yükseltme (Upgrade)",
                    String.format("%s yükseltmesi: %s -> %s", oldComp.componentType(), oldSummary, newSummary),
                    isBlank(req.reasonOrNotes()) ? "Bileşen yükseltme/değişim işlemi tamamlandı. Eski parça: " + disposition : req.reasonOrNotes().trim(),
                    costDelta,
                    actorFullName
            );
        }

        componentRepository.saveHistory(new AssetComponentHistory(
                null,
                assetId,
                newCompId,
                actionType,
                oldComp.componentType(),
                newComp.slotOrPosition(),
                oldSummary,
                newSummary,
                disposition,
                costDelta,
                reflect,
                maintId,
                asset.assignee(),
                actorFullName,
                null,
                isBlank(req.reasonOrNotes())
                        ? String.format("%s bileşeni '%s' değerinden '%s' değerine yükseltildi/değiştirildi.", oldComp.componentType(), oldComp.componentName(), newComp.componentName())
                        : req.reasonOrNotes().trim()
        ));

        movementRepository.save(new AssetMovement(
                null,
                asset.id(),
                asset.code(),
                asset.name(),
                "DONANIM_YUKSELTME",
                "Donanım Yükseltme / Parça Değişimi",
                asset.unit(),
                asset.location(),
                asset.unit(),
                asset.location(),
                actorFullName,
                String.format("[%s] %s ➔ %s olarak yükseltildi/değiştirildi (Eski parça: %s).",
                        oldComp.componentType(), oldComp.componentName(), newComp.componentName(), disposition),
                AssetService.nowFormatted()
        ));

        securityAuditService.logAction(
                "ASSET_COMPONENT_UPGRADED",
                "ASSET",
                String.valueOf(assetId),
                actorUsername,
                actorFullName,
                SecurityAuditService.resolveCurrentClientIp(),
                String.format("'%s' kodlu varlıkta [%s] yükseltildi: '%s' -> '%s' (Zimmetli: %s)",
                        asset.code(), oldComp.componentType(), oldSummary, newSummary, asset.assignee())
        );

        return componentRepository.findById(newCompId).orElse(newComp);
    }

    @Transactional
    public void removeComponent(
            Long assetId,
            Long componentId,
            String disposition,
            String reason,
            String actorUsername,
            String actorFullName
    ) {
        Asset asset = assetRepository.findById(assetId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Varlık bulunamadı (ID: " + assetId + ")."));

        AssetComponent comp = componentRepository.findById(componentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Sökülecek bileşen bulunamadı (ID: " + componentId + ")."));

        if (!comp.assetId().equals(assetId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Bu bileşen ilgili varlığa ait değil.");
        }

        String disp = isBlank(disposition) ? "Yedek Parça Deposuna Alındı" : disposition.trim();
        String newStatus = disp.toLowerCase().contains("hurda") ? "ARIZALI_HURDA" : "SOKULDU_DEPOYA";
        String note = (comp.notes() != null ? comp.notes() + " | " : "") + "Cihazdan söküldü: " + disp;
        componentRepository.updateComponentStatus(componentId, newStatus, note);

        String oldSummary = formatSpecSummary(comp.componentName(), comp.brandModel(), comp.serialNumber(), comp.capacityOrSpec());

        componentRepository.saveHistory(new AssetComponentHistory(
                null,
                assetId,
                componentId,
                "PARCA_SOKME",
                comp.componentType(),
                comp.slotOrPosition(),
                oldSummary,
                "Söküldü (Takılı Değil)",
                disp,
                0.0,
                false,
                null,
                asset.assignee(),
                actorFullName,
                null,
                isBlank(reason) ? "Bileşen cihazdan söküldü (" + disp + ")." : reason.trim()
        ));

        movementRepository.save(new AssetMovement(
                null,
                asset.id(),
                asset.code(),
                asset.name(),
                "DONANIM_SOKME",
                "Donanım / Parça Sökümü",
                asset.unit(),
                asset.location(),
                asset.unit(),
                asset.location(),
                actorFullName,
                String.format("[%s] %s cihazdan söküldü (%s).", comp.componentType(), oldSummary, disp),
                AssetService.nowFormatted()
        ));

        securityAuditService.logAction(
                "ASSET_COMPONENT_REMOVED",
                "ASSET",
                String.valueOf(assetId),
                actorUsername,
                actorFullName,
                SecurityAuditService.resolveCurrentClientIp(),
                String.format("'%s' kodlu varlıktan [%s] söküldü: '%s' (%s)", asset.code(), comp.componentType(), oldSummary, disp)
        );
    }

    private Long createCompletedUpgradeMaintenance(
            Asset asset,
            String maintenanceType,
            String issueDescription,
            String resolutionNote,
            double cost,
            String actorName
    ) {
        String orderNo = String.format("GBZ-UPG-2026-%04d", System.currentTimeMillis() % 100000);
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcClient.sql("""
            INSERT INTO asset_maintenances (
                order_no, asset_id, maintenance_type, priority,
                vendor_or_technician, issue_description, resolution_note,
                cost, status, started_at, completed_at, created_by, previous_lifecycle_status
            ) VALUES (
                :orderNo, :assetId, :maintType, 'Normal',
                :tech, :issue, :resolution,
                :cost, 'TAMAMLANDI', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, :createdBy, :prevStatus
            )
        """)
        .param("orderNo", orderNo)
        .param("assetId", asset.id())
        .param("maintType", maintenanceType)
        .param("tech", actorName)
        .param("issue", issueDescription)
        .param("resolution", resolutionNote)
        .param("cost", cost)
        .param("createdBy", actorName)
        .param("prevStatus", asset.lifecycleStatus() != null ? asset.lifecycleStatus() : "KULLANIMDA")
        .update(keyHolder, new String[]{"ID"});

        Number key = keyHolder.getKey();
        return key != null ? key.longValue() : null;
    }

    private String formatSpecSummary(String name, String brand, String serial, String cap) {
        StringBuilder sb = new StringBuilder(name != null ? name : "");
        if (brand != null && !brand.isBlank() && !sb.toString().toLowerCase().contains(brand.toLowerCase())) {
            sb.append(" (").append(brand).append(")");
        }
        if (serial != null && !serial.isBlank()) {
            sb.append(" [SN: ").append(serial).append("]");
        }
        return sb.toString();
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }
}
