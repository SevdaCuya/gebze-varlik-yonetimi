package tr.gov.gebze.varlik.webhook;

public record WebhookDeliveryLog(
        Long id,
        Long subscriptionId,
        String eventType,
        String payload,
        Integer responseStatus,
        String responseBody,
        boolean isSuccess,
        Long durationMs,
        String attemptTime
) {}
