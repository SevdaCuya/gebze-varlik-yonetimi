package tr.gov.gebze.varlik.asset;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record AssetDossier(
        Long assetId,
        String code,
        String name,
        String categoryName,
        String departmentName,
        String buildingName,
        String roomName,
        String barcode,
        String serialNumber,
        String brand,
        String model,
        BigDecimal cost,
        LocalDate purchaseDate,
        String supplier,
        String lifecycleStatus,
        String status,
        String assignedPersonnelName,
        String assignedPersonnelTitle,
        String assignedDate,

        // Geçmiş Listeleri
        List<DossierAssignmentItem> assignments,
        List<DossierMovementItem> movements,
        List<DossierMaintenanceItem> maintenances,
        List<DossierAuditScanItem> auditScans,
        List<DossierAuditLogItem> auditLogs,

        // Alt Bileşenler ve Yükseltme Geçmişi
        List<AssetComponent> components,
        List<AssetComponentHistory> componentHistory,

        // Hukuki Dipnot
        String legalDisclaimer
) {
    public record DossierAssignmentItem(
            Long id,
            String personnelName,
            String departmentName,
            String assignedAt,
            String returnedAt,
            String status,
            String notes
    ) {}

    public record DossierMovementItem(
            Long id,
            String movementType,
            String fromLocation,
            String toLocation,
            String movedAt,
            String notes
    ) {}

    public record DossierMaintenanceItem(
            Long id,
            String maintenanceType,
            String issueDescription,
            String solutionDescription,
            BigDecimal cost,
            String status,
            String completedAt
    ) {}

    public record DossierAuditScanItem(
            Long id,
            String auditCode,
            String auditTitle,
            String matchStatus,
            String scannedLocation,
            String scannedBy,
            String scannedAt,
            String scanSource
    ) {}

    public record DossierAuditLogItem(
            Long id,
            String actionType,
            String actorUsername,
            String createdAt,
            String description
    ) {}
}
