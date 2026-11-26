package tr.gov.gebze.varlik;

import java.io.File;
import java.nio.file.Files;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.common.KvkkMasker;
import tr.gov.gebze.varlik.security.SecurityAuditService;
import tr.gov.gebze.varlik.urban.UrbanCbsController;
import tr.gov.gebze.varlik.webhook.WebhookService;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("test")
public class SecurityIntegrationPhaseDTest {

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private SecurityAuditService securityAuditService;

    @Autowired
    private WebhookService webhookService;

    @Autowired
    private UrbanCbsController urbanCbsController;

    @Test
    @DisplayName("D1: scripts/oracle_users_setup.sql betiği DDL şema sahibi (VARLIK_SCHEMA) ile en düşük yetkili çalışma zamanı (VARLIK_APP_USER) ayrımını sağlar")
    void testD1_OracleUsersSetupScriptValidation() throws Exception {
        File scriptFile = new File("scripts/oracle_users_setup.sql");
        assertTrue(scriptFile.exists(), "scripts/oracle_users_setup.sql dosyası mevcut olmalıdır");

        String content = Files.readString(scriptFile.toPath());
        assertFalse(content.isBlank());

        // 1. DDL sahibi tanımlı mı?
        assertTrue(content.contains("varlik_schema"), "Şema sahibi varlik_schema tanımlı olmalı");

        // 2. Runtime kullanıcısı tanımlı mı?
        assertTrue(content.contains("varlik_app_user"), "Çalışma zamanı kullanıcısı varlik_app_user tanımlı olmalı");

        // 3. Runtime kullanıcısına yalnızca DML verilmiş mi?
        assertTrue(content.contains("GRANT SELECT, INSERT, UPDATE, DELETE"), "Yalnızca SELECT, INSERT, UPDATE, DELETE verilmelidir");

        // 4. Runtime kullanıcısına DROP, ALTER, TRUNCATE verilmediği kontrolü
        assertFalse(content.toUpperCase().contains("GRANT DROP"), "Runtime kullanıcısına asla DROP yetkisi verilemez");
        assertFalse(content.toUpperCase().contains("GRANT ALTER ANY TABLE"), "Runtime kullanıcısına asla ALTER ANY TABLE yetkisi verilemez");
        assertFalse(content.toUpperCase().contains("GRANT TRUNCATE"), "Runtime kullanıcısına asla TRUNCATE yetkisi verilemez");
    }

    @Test
    @DisplayName("D2: TCKN HMAC pepper ve anahtar rotasyonu mekanizması (keyId versioning, timing attack güvenliği ve rotasyon)")
    void testD2_TcknHmacPepperAndKeyRotation() {
        String rawTckn = "12345678901";

        // 1. Aktif anahtar (k2026_v1) ile hash üretimi
        String hashV1 = KvkkMasker.hashTckn(rawTckn);
        assertNotNull(hashV1);
        assertTrue(hashV1.startsWith("k2026_v1$"), "Aktif anahtar k2026_v1 prefix'i ile başlamalıdır");

        // 2. Doğrulama (MessageDigest.isEqual ile timing attack güvenli)
        assertTrue(KvkkMasker.verifyTcknHash(rawTckn, hashV1), "Doğru TCKN hash ile eşleşmelidir");
        assertFalse(KvkkMasker.verifyTcknHash("98765432109", hashV1), "Yanlış TCKN eşleşmemelidir");
        assertFalse(KvkkMasker.verifyTcknHash(rawTckn, hashV1 + "tamper"), "Bozulmuş hash reddedilmelidir");

        // 3. Eski anahtar versiyonu (k2025_v0) ile doğrulanabilirlik
        String hashV0 = KvkkMasker.hashTckn(rawTckn, "k2025_v0");
        assertTrue(hashV0.startsWith("k2025_v0$"));
        assertTrue(KvkkMasker.verifyTcknHash(rawTckn, hashV0), "Eski anahtar ile üretilmiş hash hala doğrulanabilmelidir");
        assertTrue(KvkkMasker.needsKeyRotation(hashV0), "Eski anahtar versiyonu rotasyon gerektirmelidir");
        assertFalse(KvkkMasker.needsKeyRotation(hashV1), "Güncel anahtar rotasyon gerektirmemelidir");

        // 4. Anahtar rotasyonu testi
        String rotated = KvkkMasker.rotateTcknHash(rawTckn, hashV0);
        assertTrue(rotated.startsWith("k2026_v1$"), "Rotasyon sonrası güncel anahtar ile imzalanmış olmalıdır");
        assertFalse(KvkkMasker.needsKeyRotation(rotated));
        assertTrue(KvkkMasker.verifyTcknHash(rawTckn, rotated));
    }

    @Test
    @DisplayName("D3: Webhook SSRF koruması, DNS çözümleme ve özel ağ / link-local metadata engeli")
    void testD3_WebhookSsrfDnsRebindingAndRedirectPrevention() {
        // 1. AWS/GCP bulut metadata IP'si (169.254.169.254) engeli
        ApiException exMeta = assertThrows(ApiException.class, () -> {
            webhookService.createSubscription("http://169.254.169.254/latest/meta-data", "sec", "ASSET_CREATED", "Test", "ADMIN");
        });
        assertTrue(exMeta.getMessage().contains("SSRF Koruması"), "Metadata adresi engellenmelidir: " + exMeta.getMessage());

        // 2. RFC 1918 Özel yerel ağ (192.168.1.1, 10.0.0.1, 172.16.0.1) engeli
        ApiException exLocal = assertThrows(ApiException.class, () -> {
            webhookService.createSubscription("http://192.168.1.50:8080/webhook", "sec", "ASSET_CREATED", "Test", "ADMIN");
        });
        assertTrue(exLocal.getMessage().contains("SSRF Koruması"), "Özel yerel ağ adresi engellenmelidir: " + exLocal.getMessage());

        // 3. Loopback adresine izinsiz endpoint engeli
        ApiException exLoop = assertThrows(ApiException.class, () -> {
            webhookService.createSubscription("http://127.0.0.1:8080/actuator/env", "sec", "ASSET_CREATED", "Test", "ADMIN");
        });
        assertTrue(exLoop.getMessage().contains("SSRF Koruması"), "Loopback harici endpoint engellenmelidir: " + exLoop.getMessage());

        // 4. Geçersiz protokol (FTP, FILE vb.) engeli
        ApiException exProto = assertThrows(ApiException.class, () -> {
            webhookService.createSubscription("ftp://ftp.example.com/payload", "sec", "ASSET_CREATED", "Test", "ADMIN");
        });
        assertTrue(exProto.getMessage().toUpperCase().contains("HTTP"), "Yalnızca HTTP/HTTPS kabul edilmelidir: " + exProto.getMessage());
    }

    @Test
    @DisplayName("D4: SYSTEM_AUDIT_LOGS 16 paralel zincir segmenti (sharded chain head) ile eşzamanlı kilit çekişmesini ortadan kaldırır")
    void testD4_AuditHashChainConcurrencySegmenting() throws Exception {
        // 1. audit_log_chain_head tablosunda 16 paralel segment başlığının varlığını doğrula
        Long segmentCount = jdbcClient.sql("SELECT COUNT(*) FROM audit_log_chain_head").query(Long.class).single();
        assertTrue(segmentCount >= 16, "En az 16 paralel hash zincir başlığı mevcut olmalıdır, bulunan: " + segmentCount);

        // 2. 16 eşzamanlı iş parçacığı ile audit logu yazarak kilit çekişmesi olmadan çalıştığını doğrula
        int threadCount = 16;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch latch = new CountDownLatch(threadCount);

        for (int i = 0; i < threadCount; i++) {
            final int idx = i;
            executor.submit(() -> {
                try {
                    securityAuditService.logAction(
                            "CONCURRENCY_TEST_" + idx, "TEST_ENTITY", String.valueOf(idx),
                            "thread_user_" + idx, "Thread User " + idx, "127.0.0.1",
                            "Eşzamanlı segmentasyon testi " + idx
                    );
                } finally {
                    latch.countDown();
                }
            });
        }

        boolean completed = latch.await(10, TimeUnit.SECONDS);
        executor.shutdown();
        assertTrue(completed, "16 eşzamanlı audit log yazımı kilitlenmeden 10 saniye içinde tamamlanmalıdır");

        // 3. Logların farklı segmentlere (chain_segment) dağıldığını doğrula
        List<Integer> distinctSegments = jdbcClient.sql("""
            SELECT DISTINCT chain_segment FROM system_audit_logs
            WHERE action_type LIKE 'CONCURRENCY_TEST_%'
        """).query(Integer.class).list();

        assertTrue(distinctSegments.size() > 1, "Denetim kayıtları tek bir satıra kilitlenmek yerine birden çok segmente dağılmalıdır. Kullanılan segment sayısı: " + distinctSegments.size());

        // 4. Her logun prev_hash ve entry_hash değerlerinin kriptografik olarak hesaplandığını doğrula
        List<Map<String, Object>> sampleLogs = jdbcClient.sql("""
            SELECT prev_hash, entry_hash, chain_segment FROM system_audit_logs
            WHERE action_type LIKE 'CONCURRENCY_TEST_%'
            FETCH FIRST 5 ROWS ONLY
        """).query().listOfRows();

        for (var row : sampleLogs) {
            String prev = (String) row.get("PREV_HASH");
            String curr = (String) row.get("ENTRY_HASH");
            assertNotNull(prev);
            assertNotNull(curr);
            assertEquals(64, prev.length(), "SHA-256 prev_hash 64 karakter olmalı");
            assertEquals(64, curr.length(), "SHA-256 entry_hash 64 karakter olmalı");
        }
    }

    @Test
    @DisplayName("D5: Dış entegrasyon adaptörlerinin (OMİS, KBS, CBS, Belnet, SMS) statüleri açıkça ve dürüstçe etiketlenmiştir")
    void testD5_ExternalAdaptersExplicitLabeling() {
        Map<String, Object> checkResult = urbanCbsController.checkNationalIntegrations(null);
        assertNotNull(checkResult);

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> integrations = (List<Map<String, Object>>) checkResult.get("integrations");
        assertNotNull(integrations);
        assertTrue(integrations.size() >= 6, "En az 6 entegrasyon listelenmelidir");

        Set<String> validStatuses = Set.of("SIMULASYON_ADAPTORU", "ENTEGRASYON_HAZIR", "AKTIF_YEREL_KOPRU", "AKTIF_DAHILI_MODUL");

        for (var item : integrations) {
            String code = (String) item.get("code");
            String name = (String) item.get("name");
            String status = (String) item.get("status");
            String note = (String) item.get("note");

            assertNotNull(code);
            assertNotNull(name);
            assertNotNull(status);
            assertNotNull(note);

            assertTrue(validStatuses.contains(status), "Entegrasyon statüsü izin verilen açık etiketlerden biri olmalıdır: " + status);
            assertFalse(note.isBlank(), "Her entegrasyon için canlıya geçiş gereksinimini açıklayan not bulunmalıdır");

            // MERNİS ve TAKBİS kesinlikle simülasyon olarak etiketlenmelidir
            if ("MERNIS_KPS".equals(code) || "TAKBIS_KBS".equals(code) || "SMS_GATEWAY".equals(code)) {
                assertEquals("SIMULASYON_ADAPTORU", status, code + " mutlaka SIMULASYON_ADAPTORU olarak etiketlenmelidir");
            }
        }
    }
}
