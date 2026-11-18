package tr.gov.gebze.varlik.notification;

public record NotificationItem(
        String id,
        String type,
        String title,
        String message,
        String severity,
        String targetUrl,
        String createdAt
) {}
