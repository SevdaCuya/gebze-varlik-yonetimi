package tr.gov.gebze.varlik.asset;

import java.util.List;

public record AssetRequest(
        String code,
        String tifCode,
        String barcode,
        String name,
        String category,
        String brandModel,
        String serialNumber,
        String unit,
        String location,
        String assignee,
        String status,
        String condition,
        String acquisitionDate,
        String warrantyEndDate,
        Double estimatedValue,
        String supplier,
        String notes,
        // Hiyerarşik ve Fiziksel Lokasyon Kimlikleri
        Long departmentId,
        Long subUnitId,
        Long buildingId,
        Long floorId,
        Long roomId,
        Long categoryId,
        // İlk Kayıt Sırasında Tanımlanan Alt Bileşenler / Donanımlar
        List<AssetComponentRequest> initialComponents
) {
    public AssetRequest(
            String code, String tifCode, String barcode, String name, String category,
            String brandModel, String serialNumber, String unit, String location,
            String assignee, String status, String condition, String acquisitionDate,
            String warrantyEndDate, Double estimatedValue, String supplier, String notes,
            Long departmentId, Long subUnitId, Long buildingId, Long floorId, Long roomId, Long categoryId
    ) {
        this(
                code, tifCode, barcode, name, category, brandModel, serialNumber,
                unit, location, assignee, status, condition, acquisitionDate,
                warrantyEndDate, estimatedValue, supplier, notes,
                departmentId, subUnitId, buildingId, floorId, roomId, categoryId,
                null
        );
    }

    public AssetRequest(
            String code, String tifCode, String barcode, String name, String category,
            String brandModel, String serialNumber, String unit, String location,
            String assignee, String status, String condition, String acquisitionDate,
            String warrantyEndDate, Double estimatedValue, String supplier, String notes
    ) {
        this(
                code, tifCode, barcode, name, category, brandModel, serialNumber,
                unit, location, assignee, status, condition, acquisitionDate,
                warrantyEndDate, estimatedValue, supplier, notes,
                null, null, null, null, null, null, null
        );
    }
}
