package tr.gov.gebze.varlik.assignment;

public record AssignmentAcceptRequest(
        String notes,
        String onBehalfReason
) {
    public AssignmentAcceptRequest(String notes) {
        this(notes, null);
    }
}
