package tr.gov.gebze.varlik.approval;

public record CreateApprovalRequest(
        String requestType,
        String targetType,
        Long targetId,
        String targetCode,
        String targetName,
        Long departmentId,
        String justification,
        String detailsJson,
        String notes
) {
}
