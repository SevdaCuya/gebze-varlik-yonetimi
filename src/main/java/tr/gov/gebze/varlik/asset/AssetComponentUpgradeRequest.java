package tr.gov.gebze.varlik.asset;

public record AssetComponentUpgradeRequest(
        String actionType, // YUKSELTME_UPGRADE | PARCA_DEGISIMI | ONARIM_REVIZYON
        String newComponentName,
        String newBrandModel,
        String newSerialNumber,
        String newCapacityOrSpec,
        String slotOrPosition,
        String newCondition,
        String oldPartDisposition, // Depoya İade | Hurdaya Ayrıldı | Başka Cihaza Aktarıldı vb.
        Double costDelta,
        Boolean reflectToAssetValue,
        Boolean createMaintenanceRecord,
        Long maintenanceId,
        String reasonOrNotes
) {}
