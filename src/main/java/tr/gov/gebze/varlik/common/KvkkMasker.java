package tr.gov.gebze.varlik.common;

/**
 * 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) uyarınca
 * hassas kişisel verileri (TCKN, telefon, e-posta) maskeleme yardımcı sınıfı.
 */
public final class KvkkMasker {

    private KvkkMasker() {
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
