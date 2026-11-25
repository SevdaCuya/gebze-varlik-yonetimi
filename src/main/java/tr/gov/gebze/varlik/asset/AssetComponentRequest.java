package tr.gov.gebze.varlik.asset;

public record AssetComponentRequest(
        String componentType,
        String componentName,
        String slotOrPosition,
        String brandModel,
        String serialNumber,
        String capacityOrSpec,
        String condition,
        Double additionalCost,
        Boolean reflectToAssetValue,
        Boolean createMaintenanceRecord,
        String notes
) {}
