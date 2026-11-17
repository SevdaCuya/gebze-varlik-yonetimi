package tr.gov.gebze.varlik.approval;

import java.time.OffsetDateTime;

public record ApprovalRequest(
        Long id,
        String requestNumber,
        String requestType,
        String requestTypeLabel,
        String targetType,
        Long targetId,
        String targetCode,
        String targetName,
        Long departmentId,
        String departmentName,
        String justification,
        String detailsJson,
        Long requesterId,
        String requesterName,
        OffsetDateTime requestedAt,
        String status,
        String statusLabel,
        Long approverId,
        String approverName,
        OffsetDateTime decidedAt,
        String rejectionReason,
        String notes
) {
}
