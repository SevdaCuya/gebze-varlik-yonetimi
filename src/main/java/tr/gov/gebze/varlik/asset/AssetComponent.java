package tr.gov.gebze.varlik.asset;

public record AssetComponent(
        Long id,
        Long assetId,
        String componentType,
        String componentName,
        String slotOrPosition,
        String brandModel,
        String serialNumber,
        String capacityOrSpec,
        String status,
        String condition,
        Double additionalCost,
        String installedAt,
        String installedBy,
        String removedAt,
        String notes
) {}
