package tr.gov.gebze.varlik.assignment;

public record AssetAssignment(
        Long id,
        String documentNo,
        Long assetId,
        String assetCode,
        String assetName,
        Long personnelId,
        String assigneeName,
        String assigneeTitle,
        String unit,
        String location,
        String status,
        String assignedBy,
        String assignedAt,
        String returnedAt,
        String returnNote,
        String note,
        String acceptanceStatus,
        String acceptedAt,
        String acceptedIp,
        String acceptanceNotes,
        String digitalSignatureHash,
        String acceptanceType,
        String approvedOnBehalfBy,
        Integer isOnBehalf,
        String onBehalfReason
) {
    public AssetAssignment(
            Long id,
            String documentNo,
            Long assetId,
            String assetCode,
            String assetName,
            Long personnelId,
            String assigneeName,
            String assigneeTitle,
            String unit,
            String location,
            String status,
            String assignedBy,
            String assignedAt,
            String returnedAt,
            String returnNote,
            String note,
            String acceptanceStatus,
            String acceptedAt,
            String acceptedIp,
            String acceptanceNotes,
            String digitalSignatureHash
    ) {
        this(
                id, documentNo, assetId, assetCode, assetName, personnelId, assigneeName, assigneeTitle,
                unit, location, status, assignedBy, assignedAt, returnedAt, returnNote, note,
                acceptanceStatus, acceptedAt, acceptedIp, acceptanceNotes, digitalSignatureHash,
                "DIRECT", null, 0, null
        );
    }
    public AssetAssignment(
            Long id,
            String documentNo,
            Long assetId,
            String assetCode,
            String assetName,
            Long personnelId,
            String assigneeName,
            String assigneeTitle,
            String unit,
            String location,
            String status,
            String assignedBy,
            String assignedAt,
            String returnedAt,
            String returnNote,
            String note
    ) {
        this(
                id, documentNo, assetId, assetCode, assetName, personnelId, assigneeName, assigneeTitle,
                unit, location, status, assignedBy, assignedAt, returnedAt, returnNote, note,
                "ONAY_BEKLIYOR", null, null, null, null
        );
    }

    public AssetAssignment(
            Long id,
            String documentNo,
            Long assetId,
            String assetCode,
            String assetName,
            String assigneeName,
            String assigneeTitle,
            String unit,
            String location,
            String status,
            String assignedBy,
            String assignedAt,
            String returnedAt,
            String returnNote,
            String note
    ) {
        this(
                id, documentNo, assetId, assetCode, assetName, null, assigneeName, assigneeTitle,
                unit, location, status, assignedBy, assignedAt, returnedAt, returnNote, note
        );
    }
}
