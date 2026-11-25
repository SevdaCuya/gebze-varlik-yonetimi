package tr.gov.gebze.varlik.asset;

public record AssetComponentHistory(
        Long id,
        Long assetId,
        Long componentId,
        String actionType,
        String componentType,
        String slotOrPosition,
        String oldValue,
        String newValue,
        String oldPartDisposition,
        Double costDelta,
        Boolean reflectedToAssetValue,
        Long maintenanceId,
        String assigneeAtTime,
        String performedBy,
        String performedAt,
        String reasonOrNotes
) {}
