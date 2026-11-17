package tr.gov.gebze.varlik.enterprise;

public record CreateAuditRequest(
        String title,
        Long buildingId,
        Long departmentId,
        Long roomId,
        String scopeDescription,
        String leadAuditor,
        String notes
) {
}
