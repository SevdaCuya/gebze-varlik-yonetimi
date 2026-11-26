package tr.gov.gebze.varlik.webhook;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.common.ApiException;

@Service
public class WebhookService {

    private static final Logger logger = LoggerFactory.getLogger(WebhookService.class);
    private final JdbcClient jdbcClient;
    private final HttpClient httpClient;

    public WebhookService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
    }

    public List<WebhookSubscription> findAllSubscriptions() {
        return jdbcClient.sql("""
                    SELECT id, target_url, secret_key, subscribed_events, description,
                           is_active, failure_count,
                           TO_CHAR(last_delivery_at, 'YYYY-MM-DD HH24:MI:SS') AS last_delivery_at,
                           last_status_code, created_by,
                           TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_at
                    FROM webhook_subscriptions
                    ORDER BY id ASC
                """)
                .query((rs, rowNum) -> new WebhookSubscription(
                        rs.getLong("id"),
                        rs.getString("target_url"),
                        rs.getString("secret_key"),
                        rs.getString("subscribed_events"),
                        rs.getString("description"),
                        rs.getInt("is_active") == 1,
                        rs.getInt("failure_count"),
                        rs.getString("last_delivery_at"),
                        rs.getObject("last_status_code") != null ? rs.getInt("last_status_code") : null,
                        rs.getString("created_by"),
                        rs.getString("created_at")))
                .list();
    }

    public Optional<WebhookSubscription> findSubscriptionById(Long id) {
        return jdbcClient.sql("""
                    SELECT id, target_url, secret_key, subscribed_events, description,
                           is_active, failure_count,
                           TO_CHAR(last_delivery_at, 'YYYY-MM-DD HH24:MI:SS') AS last_delivery_at,
                           last_status_code, created_by,
                           TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_at
                    FROM webhook_subscriptions
                    WHERE id = ?
                """)
                .param(1, id)
                .query((rs, rowNum) -> new WebhookSubscription(
                        rs.getLong("id"),
                        rs.getString("target_url"),
                        rs.getString("secret_key"),
                        rs.getString("subscribed_events"),
                        rs.getString("description"),
                        rs.getInt("is_active") == 1,
                        rs.getInt("failure_count"),
                        rs.getString("last_delivery_at"),
                        rs.getObject("last_status_code") != null ? rs.getInt("last_status_code") : null,
                        rs.getString("created_by"),
                        rs.getString("created_at")))
                .optional();
    }

    public List<WebhookDeliveryLog> findLogsBySubscriptionId(Long subscriptionId, int limit) {
        return jdbcClient.sql("""
                    SELECT id, subscription_id, event_type,
                           DBMS_LOB.SUBSTR(payload, 4000, 1) AS payload,
                           response_status, response_body, is_success, duration_ms,
                           TO_CHAR(attempt_time, 'YYYY-MM-DD HH24:MI:SS') AS attempt_time
                    FROM webhook_delivery_logs
                    WHERE subscription_id = ?
                    ORDER BY attempt_time DESC
                    FETCH FIRST ? ROWS ONLY
                """)
                .param(1, subscriptionId)
                .param(2, limit)
                .query((rs, rowNum) -> new WebhookDeliveryLog(
                        rs.getLong("id"),
                        rs.getLong("subscription_id"),
                        rs.getString("event_type"),
                        rs.getString("payload"),
                        rs.getObject("response_status") != null ? rs.getInt("response_status") : null,
                        rs.getString("response_body"),
                        rs.getInt("is_success") == 1,
                        rs.getObject("duration_ms") != null ? rs.getLong("duration_ms") : null,
                        rs.getString("attempt_time")))
                .list();
    }

    @Transactional
    public WebhookSubscription createSubscription(String targetUrl, String secretKey, String subscribedEvents,
            String description, String createdBy) {
        if (targetUrl == null || !targetUrl.trim().toLowerCase(Locale.ROOT).startsWith("http")) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Geçerli bir webhook hedef URL'si (HTTP/HTTPS) girilmelidir.");
        }
        validateUrlSafety(targetUrl);
        if (subscribedEvents == null || subscribedEvents.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "En az bir olay tipi seçilmelidir.");
        }

        String finalSecret = (secretKey != null && !secretKey.isBlank())
                ? secretKey.trim()
                : generateRandomSecret();

        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcClient.sql("""
                    INSERT INTO webhook_subscriptions (target_url, secret_key, subscribed_events, description, is_active, created_by)
                    VALUES (:url, :sec, :events, :desc, 1, :user)
                """)
                .param("url", targetUrl.trim())
                .param("sec", finalSecret)
                .param("events", subscribedEvents.trim().toUpperCase())
                .param("desc", description != null ? description.trim() : null)
                .param("user", createdBy)
                .update(keyHolder, new String[]{"ID"});

        Number key = keyHolder.getKey();
        Long newId = key != null ? key.longValue() : jdbcClient.sql("SELECT MAX(id) FROM webhook_subscriptions").query(Long.class).single();
        return findSubscriptionById(newId).orElseThrow();
    }

    @Transactional
    public WebhookSubscription updateSubscription(Long id, String targetUrl, String subscribedEvents,
            String description, Boolean isActive) {
        WebhookSubscription sub = findSubscriptionById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Webhook aboneliği bulunamadı: " + id));

        String finalUrl = targetUrl != null ? targetUrl.trim() : sub.targetUrl();
        if (targetUrl != null) {
            validateUrlSafety(finalUrl);
        }
        String finalEvents = subscribedEvents != null ? subscribedEvents.trim().toUpperCase() : sub.subscribedEvents();
        String finalDesc = description != null ? description.trim() : sub.description();
        int activeInt = isActive != null ? (isActive ? 1 : 0) : (sub.isActive() ? 1 : 0);

        jdbcClient.sql("""
                    UPDATE webhook_subscriptions
                    SET target_url = :url,
                        subscribed_events = :events,
                        description = :desc,
                        is_active = :act
                    WHERE id = :id
                """)
                .param("url", finalUrl)
                .param("events", finalEvents)
                .param("desc", finalDesc)
                .param("act", activeInt)
                .param("id", id)
                .update();

        return findSubscriptionById(id).orElseThrow();
    }

    @Transactional
    public void deleteSubscription(Long id) {
        jdbcClient.sql("DELETE FROM webhook_subscriptions WHERE id = ?").param(1, id).update();
    }

    public CompletableFuture<Void> dispatch(String eventType, Map<String, Object> data) {
        return CompletableFuture.runAsync(() -> {
            try {
                List<WebhookSubscription> activeSubs = jdbcClient.sql("""
                            SELECT id, target_url, secret_key, subscribed_events, description,
                                   is_active, failure_count, NULL AS last_delivery_at,
                                   last_status_code, created_by, NULL AS created_at
                            FROM webhook_subscriptions
                            WHERE is_active = 1
                              AND (subscribed_events LIKE '%' || :evt || '%' OR subscribed_events = '*')
                        """)
                        .param("evt", eventType.toUpperCase())
                        .query((rs, rowNum) -> new WebhookSubscription(
                                rs.getLong("id"),
                                rs.getString("target_url"),
                                rs.getString("secret_key"),
                                rs.getString("subscribed_events"),
                                rs.getString("description"),
                                rs.getInt("is_active") == 1,
                                rs.getInt("failure_count"),
                                null, null,
                                rs.getString("created_by"), null))
                        .list();

                for (WebhookSubscription sub : activeSubs) {
                    sendWebhook(sub, eventType, data);
                }
            } catch (Exception ex) {
                logger.error("Webhook dispatch sırasında beklenmeyen hata: {}", ex.getMessage(), ex);
            }
        });
    }

    public Map<String, Object> testPing(Long subscriptionId) {
        WebhookSubscription sub = findSubscriptionById(subscriptionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                        "Webhook aboneliği bulunamadı: " + idString(subscriptionId)));

        Map<String, Object> testData = Map.of(
                "action", "PING_TEST",
                "message", "Gebze Belediyesi EKYS webhook bağlantı doğrulama testi.",
                "subscriptionId", sub.id(),
                "timestamp", Instant.now().toString());

        return sendWebhook(sub, "EVENT_PING", testData);
    }

    private Map<String, Object> sendWebhook(WebhookSubscription sub, String eventType, Map<String, Object> data) {
        validateUrlSafety(sub.targetUrl());
        long start = System.currentTimeMillis();
        String idempotencyKey = "idemp_" + sub.id() + "_" + eventType + "_" + System.currentTimeMillis();
        String payloadJson = serializeJson(Map.of(
                "eventId", "evt_" + System.currentTimeMillis(),
                "idempotencyKey", idempotencyKey,
                "eventType", eventType,
                "timestamp", Instant.now().toString(),
                "publisher", "GEBZE_EKYS",
                "data", data));

        String signature = calculateHmacSha256(sub.secretKey(), payloadJson);
        int statusCode = 0;
        String responseBody = "";
        boolean isSuccess = false;

        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(sub.targetUrl()))
                    .timeout(Duration.ofSeconds(6))
                    .header("Content-Type", "application/json; charset=utf-8")
                    .header("X-Gebze-Event", eventType)
                    .header("X-Gebze-Signature", "sha256=" + signature)
                    .header("X-Idempotency-Key", idempotencyKey)
                    .header("User-Agent", "Gebze-EKYS-Webhook/1.0")
                    .POST(HttpRequest.BodyPublishers.ofString(payloadJson, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(request,
                    HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            statusCode = response.statusCode();
            responseBody = response.body() != null ? response.body() : "";
            if (responseBody.length() > 900)
                responseBody = responseBody.substring(0, 900) + "...";
            isSuccess = statusCode >= 200 && statusCode < 300;
        } catch (Exception ex) {
            statusCode = 502;
            String errDetail = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
            responseBody = "Hedef dış sunucuya ulaşılamadı (" + sub.targetUrl() + "): " + errDetail;
            if (responseBody.length() > 900)
                responseBody = responseBody.substring(0, 900);
            isSuccess = false;
        }

        long duration = System.currentTimeMillis() - start;

        // Log kaydı
        try {
            String deliveryState = isSuccess ? "DELIVERED" : "RETRY_PENDING";
            String errorCat = isSuccess ? null : (statusCode >= 500 ? "SERVER_UNAVAILABLE" : "CLIENT_REJECTED");
            jdbcClient
                    .sql("""
                                INSERT INTO webhook_delivery_logs (subscription_id, event_type, payload, response_status, response_body, is_success, duration_ms, delivery_state, retry_count, idempotency_key, is_dead_letter, error_category)
                                VALUES (:subId, :evt, :pld, :status, :resp, :succ, :dur, :dstate, 0, :idemp, 0, :errCat)
                            """)
                    .param("subId", sub.id())
                    .param("evt", eventType)
                    .param("pld", payloadJson)
                    .param("status", statusCode)
                    .param("resp", responseBody)
                    .param("succ", isSuccess ? 1 : 0)
                    .param("dur", duration)
                    .param("dstate", deliveryState)
                    .param("idemp", idempotencyKey)
                    .param("errCat", errorCat)
                    .update();

            jdbcClient.sql("""
                        UPDATE webhook_subscriptions
                        SET last_delivery_at = CURRENT_TIMESTAMP,
                            last_status_code = :status,
                            failure_count = CASE WHEN :succ = 1 THEN 0 ELSE failure_count + 1 END
                        WHERE id = :id
                    """)
                    .param("status", statusCode)
                    .param("succ", isSuccess ? 1 : 0)
                    .param("id", sub.id())
                    .update();
        } catch (Exception ex) {
            logger.warn("Webhook logu veritabanına yazılamadı: {}", ex.getMessage());
        }

        return Map.of(
                "success", isSuccess,
                "statusCode", statusCode,
                "durationMs", duration,
                "message", responseBody,
                "response", responseBody,
                "idempotencyKey", idempotencyKey,
                "signatureSent", "sha256=" + signature);
    }

    @Transactional
    public Map<String, Object> retryLog(Long logId) {
        var rowOpt = jdbcClient.sql("""
            SELECT subscription_id, event_type, COALESCE(retry_count, 0) AS retry_count, delivery_state
            FROM webhook_delivery_logs WHERE id = :id
        """).param("id", logId).query((rs, rn) -> Map.<String, Object>of(
                "subId", rs.getLong("subscription_id"),
                "eventType", rs.getString("event_type"),
                "retryCount", rs.getInt("retry_count"),
                "deliveryState", rs.getString("delivery_state")
        )).optional();
        if (rowOpt.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Webhook teslimat logu bulunamadı.");
        }
        if ("DELIVERED".equalsIgnoreCase((String) rowOpt.get().get("deliveryState"))) {
            throw new ApiException(HttpStatus.CONFLICT, "Bu webhook bildirimi zaten başarıyla teslim edilmiştir. Mükerrer gönderim engellendi.");
        }

        Long subId = ((Number) rowOpt.get().get("subId")).longValue();
        int retries = ((Number) rowOpt.get().get("retryCount")).intValue() + 1;
        WebhookSubscription sub = findSubscriptionById(subId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Webhook aboneliği bulunamadı."));

        Map<String, Object> res = sendWebhook(sub, (String) rowOpt.get().get("eventType"), Map.of("retriedLogId", logId, "attempt", retries));
        boolean ok = Boolean.TRUE.equals(res.get("success"));
        String nextState = ok ? "DELIVERED" : (retries >= 3 ? "DEAD_LETTER" : "RETRY_PENDING");
        int deadLetterFlag = (!ok && retries >= 3) ? 1 : 0;
        jdbcClient.sql("""
            UPDATE webhook_delivery_logs
            SET retry_count = :rc, delivery_state = :st, is_dead_letter = :dl
            WHERE id = :id
        """)
        .param("rc", retries).param("st", nextState).param("dl", deadLetterFlag).param("id", logId).update();

        return Map.of("retriedLogId", logId, "attempt", retries, "deliveryState", nextState, "isDeadLetter", deadLetterFlag == 1, "result", res);
    }

    public static void validateUrlSafety(String targetUrl) {
        if (targetUrl == null || targetUrl.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Webhook URL adresi zorunludur.");
        }
        try {
            URI uri = URI.create(targetUrl.trim());
            String scheme = uri.getScheme();
            if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Yalnızca HTTP ve HTTPS protokolleri desteklenir.");
            }
            String host = uri.getHost();
            if (host == null || host.isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Geçersiz hedef URL formatı.");
            }
            String lowerHost = host.toLowerCase(Locale.ROOT);
            if (lowerHost.endsWith(".internal") || lowerHost.endsWith(".local") || lowerHost.endsWith(".arpa")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "SSRF Koruması: Dahili/özel DNS zone adreslerine (" + host + ") webhook yönlendirilemez.");
            }

            // DNS Rebinding ve Özel IP çözümleme denetimi
            java.net.InetAddress[] addresses;
            try {
                addresses = java.net.InetAddress.getAllByName(host);
            } catch (Exception dnsEx) {
                // DNS çözülemiyorsa ama localhost/127.0.0.1 değilse ve format geçersizse
                if (lowerHost.equals("localhost") || lowerHost.equals("127.0.0.1")) {
                    addresses = new java.net.InetAddress[]{java.net.InetAddress.getLoopbackAddress()};
                } else {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "SSRF Koruması: Hedef ana makine adresi çözümlenemedi: " + host);
                }
            }

            for (java.net.InetAddress addr : addresses) {
                boolean isLoopback = addr.isLoopbackAddress() || "127.0.0.1".equals(addr.getHostAddress()) || "::1".equals(addr.getHostAddress());
                if (isLoopback) {
                    if (uri.getPath() == null || !uri.getPath().startsWith("/api/webhooks/mock-receiver")) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "SSRF Koruması: Yerel loopback adreslerine yalnızca /api/webhooks/mock-receiver uç noktası üzerinden izin verilir.");
                    }
                    continue;
                }

                if (addr.isSiteLocalAddress() || addr.isLinkLocalAddress() || addr.isAnyLocalAddress() || addr.isMulticastAddress()) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "SSRF Koruması: Özel yerel ağ veya bulut metadata adreslerine (" + addr.getHostAddress() + ") webhook yönlendirilemez.");
                }

                String ipStr = addr.getHostAddress();
                if (ipStr.startsWith("169.254.") || ipStr.startsWith("10.") || ipStr.startsWith("192.168.")
                        || ipStr.matches("^172\\.(1[6-9]|2[0-9]|3[0-1])\\..*") || ipStr.equals("0.0.0.0")) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "SSRF Koruması: Özel yerel ağ veya bulut metadata adreslerine (" + ipStr + ") webhook yönlendirilemez.");
                }
            }
        } catch (IllegalArgumentException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Geçersiz URL: " + e.getMessage());
        }
    }

    public static String calculateHmacSha256(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hmac = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hmac);
        } catch (Exception e) {
            return "error_calc_signature";
        }
    }

    private String generateRandomSecret() {
        byte[] randomBytes = new byte[32];
        new SecureRandom().nextBytes(randomBytes);
        return HexFormat.of().formatHex(randomBytes);
    }

    private String idString(Long id) {
        return id != null ? String.valueOf(id) : "null";
    }

    private String serializeJson(Map<String, Object> map) {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (var entry : map.entrySet()) {
            if (!first)
                sb.append(",");
            sb.append("\"").append(entry.getKey()).append("\":");
            if (entry.getValue() instanceof String s) {
                sb.append("\"").append(escapeJson(s)).append("\"");
            } else if (entry.getValue() instanceof Number || entry.getValue() instanceof Boolean) {
                sb.append(entry.getValue());
            } else if (entry.getValue() instanceof Map<?, ?> m) {
                sb.append(serializeJson((Map<String, Object>) m));
            } else {
                sb.append("\"").append(entry.getValue() != null ? escapeJson(entry.getValue().toString()) : "")
                        .append("\"");
            }
            first = false;
        }
        sb.append("}");
        return sb.toString();
    }

    private String escapeJson(String s) {
        return s.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t");
    }
}
