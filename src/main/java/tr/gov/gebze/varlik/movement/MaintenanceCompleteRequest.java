package tr.gov.gebze.varlik.movement;

public record MaintenanceCompleteRequest(
        String targetStatus,
        String targetCondition,
        String returnLocation,
        Double finalCost,
        String resolutionNote,
        Long sparePartStockId,
        Double sparePartQuantity,
        String failureCode,
        String rootCause
) {
    public MaintenanceCompleteRequest(
            String targetStatus,
            String targetCondition,
            String returnLocation,
            Double finalCost,
            String resolutionNote
    ) {
        this(targetStatus, targetCondition, returnLocation, finalCost, resolutionNote, null, null, null, null);
    }
}
