package tr.gov.gebze.varlik.common;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) uyarınca
 * hassas kişisel verileri (TCKN, telefon, e-posta) maskeleme ve
 * pepper destekli HMAC-SHA256 anahtar rotasyonu yardımcı sınıfı.
 */
public final class KvkkMasker {

    public static final String DEFAULT_ACTIVE_KEY_ID = "k2026_v1";
    private static volatile String activeKeyId = DEFAULT_ACTIVE_KEY_ID;
    private static final Map<String, String> PEPPERS = new ConcurrentHashMap<>();

    static {
        // Sistem başlangıç varsayılan pepper anahtarları (ortam değişkeni veya konfig ile ezilebilir)
        String envPepper = System.getenv("KVKK_HMAC_PEPPER");
        PEPPERS.put("k2025_v0", "Gebze_EKYS_Legacy_Pepper_2025_Secret_Key!");
        PEPPERS.put(DEFAULT_ACTIVE_KEY_ID, (envPepper != null && !envPepper.isBlank())
                ? envPepper
                : "Gebze_EKYS_KVKK_TCKN_Pepper_2026_Enterprise_Secure#");
    }

    private KvkkMasker() {
    }

    public static String getActiveKeyId() {
        return activeKeyId;
    }

    public static synchronized void registerPepper(String keyId, String pepperSecret, boolean setActive) {
        if (keyId != null && pepperSecret != null) {
            PEPPERS.put(keyId.trim(), pepperSecret.trim());
            if (setActive) {
                activeKeyId = keyId.trim();
            }
        }
    }

    /**
     * TCKN için aktif pepper ve HMAC-SHA256 ile aranabilir/doğrulanabilir anonim hash üretir.
     * Çıktı formatı: {keyId}${hexHash} (Örn: k2026_v1$3f8e...)
     */
    public static String hashTckn(String tckn) {
        return hashTckn(tckn, activeKeyId);
    }

    public static String hashTckn(String tckn, String keyId) {
        if (tckn == null || tckn.isBlank()) {
            return null;
        }
        String clean = tckn.trim().replaceAll("\\s+", "");
        String targetKey = (keyId != null && PEPPERS.containsKey(keyId)) ? keyId : activeKeyId;
        String pepper = PEPPERS.getOrDefault(targetKey, "Gebze_Fallback_Pepper_Default_2026!");

        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(pepper.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hmacBytes = mac.doFinal(clean.getBytes(StandardCharsets.UTF_8));
            return targetKey + "$" + HexFormat.of().formatHex(hmacBytes);
        } catch (Exception e) {
            throw new RuntimeException("TCKN HMAC hash hesaplanamadı: " + e.getMessage(), e);
        }
    }

    /**
     * Saklanan hash ile verilen açık TCKN'yi zamanlama saldırısına (timing attack)
     * karşı MessageDigest.isEqual ile güvenli karşılaştırır.
     */
    public static boolean verifyTcknHash(String rawTckn, String storedHash) {
        if (rawTckn == null || storedHash == null || !storedHash.contains("$")) {
            return false;
        }
        String[] parts = storedHash.split("\\$", 2);
        String keyId = parts[0];
        String expectedHex = parts[1];

        String computed = hashTckn(rawTckn, keyId);
        if (computed == null || !computed.contains("$")) {
            return false;
        }
        String computedHex = computed.split("\\$", 2)[1];

        return MessageDigest.isEqual(
                expectedHex.getBytes(StandardCharsets.UTF_8),
                computedHex.getBytes(StandardCharsets.UTF_8)
        );
    }

    /**
     * Saklanan hash'in anahtarının güncel olup olmadığını bildirir (Rotasyon kontrolü).
     */
    public static boolean needsKeyRotation(String storedHash) {
        if (storedHash == null || !storedHash.contains("$")) {
            return true;
        }
        String keyId = storedHash.split("\\$", 2)[0];
        return !activeKeyId.equals(keyId);
    }

    /**
     * Eski anahtarla imzalanmış hash'i doğrular ve geçerliyse yeni aktif anahtarla günceller.
     */
    public static String rotateTcknHash(String rawTckn, String storedHash) {
        if (!verifyTcknHash(rawTckn, storedHash)) {
            throw new IllegalArgumentException("Doğrulanamayan TCKN hash anahtar rotasyonuna tabi tutulamaz.");
        }
        return hashTckn(rawTckn, activeKeyId);
    }

    /**
     * T.C. Kimlik Numarasını ilk 3 ve son 2 hane açık, ortası yıldızlı olacak şekilde maskeler.
     * Örn: "12345678901" -> "123******01"
     */
    public static String maskTckn(String tckn) {
        if (tckn == null || tckn.isBlank()) {
            return "-";
        }
        String clean = tckn.trim().replaceAll("\\s+", "");
        if (clean.length() != 11) {
            return "***********";
        }
        return clean.substring(0, 3) + "******" + clean.substring(9);
    }

    /**
     * Telefon numarasını maskeler.
     * Örn: "05321234567" -> "0532 *** ** 67"
     */
    public static String maskPhone(String phone) {
        if (phone == null || phone.isBlank()) {
            return "-";
        }
        String clean = phone.trim().replaceAll("[^0-9]", "");
        if (clean.length() >= 10) {
            String prefix = clean.substring(0, Math.min(4, clean.length()));
            String suffix = clean.substring(clean.length() - 2);
            return prefix + " *** ** " + suffix;
        }
        return "***-***";
    }

    /**
     * E-posta adresini maskeler.
     * Örn: "ahmet.yilmaz@gebze.bel.tr" -> "a***z@gebze.bel.tr"
     */
    public static String maskEmail(String email) {
        if (email == null || email.isBlank() || !email.contains("@")) {
            return "-";
        }
        String[] parts = email.trim().split("@", 2);
        String name = parts[0];
        String domain = parts[1];
        if (name.length() <= 2) {
            return name.charAt(0) + "*@" + domain;
        }
        return name.charAt(0) + "***" + name.charAt(name.length() - 1) + "@" + domain;
    }

    /**
     * Ad ve soyad bilgisini KVKK uyumlu olarak baş harfleri açık kalacak biçimde maskeler.
     * Örn: "Mehmet Yılmaz" -> "M*** Y***"
     */
    public static String maskFullName(String fullName) {
        if (fullName == null || fullName.isBlank()) {
            return "V*** B***";
        }
        String[] parts = fullName.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (p.isEmpty()) continue;
            if (!sb.isEmpty()) sb.append(" ");
            sb.append(p.charAt(0)).append("***");
        }
        return sb.toString();
    }
}
