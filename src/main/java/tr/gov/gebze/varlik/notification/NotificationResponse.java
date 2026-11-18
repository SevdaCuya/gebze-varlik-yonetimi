package tr.gov.gebze.varlik.notification;

import java.util.List;

public record NotificationResponse(
        int totalCount,
        int pendingApprovals,
        int expiringWarranties,
        int vehicleInspections,
        int leaseRenewals,
        List<NotificationItem> items
) {}
