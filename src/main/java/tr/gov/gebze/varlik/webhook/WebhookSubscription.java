package tr.gov.gebze.varlik.webhook;

public record WebhookSubscription(
        Long id,
        String targetUrl,
        String secretKey,
        String subscribedEvents,
        String description,
        boolean isActive,
        int failureCount,
        String lastDeliveryAt,
        Integer lastStatusCode,
        String createdBy,
        String createdAt
) {}
