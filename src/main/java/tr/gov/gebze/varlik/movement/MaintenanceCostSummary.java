package tr.gov.gebze.varlik.movement;

public record MaintenanceCostSummary(
        Long assetId,
        String assetCode,
        String assetName,
        String brandModel,
        String categoryName,
        String departmentName,
        Double estimatedValue,
        Double totalMaintenanceCost,
        Long maintenanceCount,
        Double costToValueRatio,
        Boolean isScrapCandidate,
        String lifecycleStatus,
        String lastMaintenanceDate
) {
}
