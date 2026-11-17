package tr.gov.gebze.varlik.enterprise;

import java.util.List;

public record AuditFullReport(
        Long auditId,
        String auditCode,
        String title,
        String scopeDescription,
        String status,
        String startedAt,
        String completedAt,
        String leadAuditor,
        String departmentName,
        String buildingName,
        String roomName,
        int totalExpected,
        int totalScanned,
        int totalMatched,
        int totalRelocated,
        int totalMissing,
        int totalExcess,
        double matchRate,
        List<AuditScan> scannedItems,
        List<MissingAssetItem> missingItems,
        String committeeHead,
        String committeeMember1,
        String committeeMember2,
        String tmyOfficial,
        String legalDisclaimer
) {
    public record MissingAssetItem(
            Long assetId,
            String assetCode,
            String assetName,
            String categoryName,
            String expectedLocation,
            String serialNumber
    ) {}
}
