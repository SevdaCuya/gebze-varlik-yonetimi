package tr.gov.gebze.varlik.approval;

public record ApprovalDecisionRequest(
        boolean approve,
        String reason,
        String notes
) {
}
