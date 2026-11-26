package tr.gov.gebze.varlik.webhook;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tr.gov.gebze.varlik.common.AuthService;

@RestController
@RequestMapping("/api/webhooks")
public class WebhookController {

    private final WebhookService webhookService;
    private final AuthService authService;

    public WebhookController(WebhookService webhookService, AuthService authService) {
        this.webhookService = webhookService;
        this.authService = authService;
    }

    @GetMapping
    public List<WebhookSubscription> listSubscriptions() {
        return webhookService.findAllSubscriptions();
    }

    @GetMapping("/{id}")
    public WebhookSubscription getSubscription(@PathVariable Long id) {
        return webhookService.findSubscriptionById(id)
                .orElseThrow(() -> new tr.gov.gebze.varlik.common.ApiException(HttpStatus.NOT_FOUND, "Webhook bulunamadı: " + id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WebhookSubscription createSubscription(@RequestBody Map<String, String> body) {
        String targetUrl = body.get("targetUrl");
        String secretKey = body.get("secretKey");
        String subscribedEvents = body.get("subscribedEvents");
        String description = body.get("description");
        String createdBy = authService.getCurrentUserSession().fullName();

        return webhookService.createSubscription(targetUrl, secretKey, subscribedEvents, description, createdBy);
    }

    @PutMapping("/{id}")
    public WebhookSubscription updateSubscription(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        String targetUrl = (String) body.get("targetUrl");
        String subscribedEvents = (String) body.get("subscribedEvents");
        String description = (String) body.get("description");
        Boolean isActive = body.get("isActive") instanceof Boolean ? (Boolean) body.get("isActive") : null;

        return webhookService.updateSubscription(id, targetUrl, subscribedEvents, description, isActive);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSubscription(@PathVariable Long id) {
        webhookService.deleteSubscription(id);
    }

    @GetMapping("/{id}/logs")
    public List<WebhookDeliveryLog> getDeliveryLogs(
            @PathVariable Long id,
            @RequestParam(defaultValue = "50") int limit
    ) {
        return webhookService.findLogsBySubscriptionId(id, Math.min(100, Math.max(1, limit)));
    }

    @PostMapping("/{id}/test")
    public Map<String, Object> testPing(@PathVariable Long id) {
        return webhookService.testPing(id);
    }

    @PostMapping("/logs/{logId}/retry")
    public Map<String, Object> retryLog(@PathVariable Long logId) {
        return webhookService.retryLog(logId);
    }

    @PostMapping("/mock-receiver")
    public Map<String, Object> mockEbysReceiver(
            @RequestHeader(value = "X-Gebze-Event", defaultValue = "UNKNOWN") String eventType,
            @RequestHeader(value = "X-Gebze-Signature", defaultValue = "") String signature,
            @RequestBody(required = false) String rawPayload
    ) {
        return Map.of(
                "status", "EBYS_ERP_ACK_OK",
                "receivedEvent", eventType,
                "signatureVerified", signature.startsWith("sha256="),
                "payloadBytes", rawPayload != null ? rawPayload.length() : 0,
                "message", "Gebze Belediyesi Yerel EBYS/ERP Simülasyon Alıcısı bildirimi başarıyla teslim aldı."
        );
    }
}
