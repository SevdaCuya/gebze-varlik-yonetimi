package tr.gov.gebze.varlik.assignment;

public record AssignmentRequest(
        Long assetId,
        Long personnelId,
        String assigneeName,
        String assigneeTitle,
        String unit,
        String location,
        String note,
        Boolean allowCrossDepartment
) {
    public AssignmentRequest(
            Long assetId,
            Long personnelId,
            String assigneeName,
            String assigneeTitle,
            String unit,
            String location,
            String note
    ) {
        this(assetId, personnelId, assigneeName, assigneeTitle, unit, location, note, false);
    }

    public AssignmentRequest(Long assetId, String assigneeName, String assigneeTitle, String unit, String location, String note) {
        this(assetId, null, assigneeName, assigneeTitle, unit, location, note, false);
    }
}

