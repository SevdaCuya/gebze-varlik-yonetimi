package tr.gov.gebze.varlik.common;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class KvkkMaskerTest {

    @Test
    @DisplayName("TCKN maskeleme geçerli 11 haneli kimlik numarasını ilk 3 ve son 2 hane açık bırakacak şekilde maskelemelidir")
    void testMaskTcknValid() {
        assertEquals("123******01", KvkkMasker.maskTckn("12345678901"));
        assertEquals("987******54", KvkkMasker.maskTckn(" 98765432154 "));
    }

    @Test
    @DisplayName("TCKN geçersiz veya boş olduğunda güvenli fallback üretmelidir")
    void testMaskTcknInvalidAndNull() {
        assertEquals("-", KvkkMasker.maskTckn(null));
        assertEquals("-", KvkkMasker.maskTckn(""));
        assertEquals("-", KvkkMasker.maskTckn("   "));
        assertEquals("***********", KvkkMasker.maskTckn("12345"));
        assertEquals("***********", KvkkMasker.maskTckn("1234567890123"));
    }

    @Test
    @DisplayName("Telefon maskeleme en az 10 haneli numarayı ilk 4 ve son 2 hane açık bırakacak şekilde maskelemelidir")
    void testMaskPhoneValid() {
        assertEquals("0532 *** ** 67", KvkkMasker.maskPhone("05321234567"));
        assertEquals("9054 *** ** 89", KvkkMasker.maskPhone("+90 (544) 123-4589"));
    }

    @Test
    @DisplayName("Telefon boş veya kısa olduğunda güvenli fallback üretmelidir")
    void testMaskPhoneInvalidAndNull() {
        assertEquals("-", KvkkMasker.maskPhone(null));
        assertEquals("-", KvkkMasker.maskPhone(""));
        assertEquals("-", KvkkMasker.maskPhone("   "));
        assertEquals("***-***", KvkkMasker.maskPhone("12345"));
    }

    @Test
    @DisplayName("E-posta maskeleme ilk ve son harfi açık tutup domaini korumalıdır")
    void testMaskEmailValid() {
        assertEquals("a***z@gebze.bel.tr", KvkkMasker.maskEmail("ahmet.yilmaz@gebze.bel.tr"));
        assertEquals("m***t@gebze.bel.tr", KvkkMasker.maskEmail("murat@gebze.bel.tr"));
        assertEquals("a*@gebze.bel.tr", KvkkMasker.maskEmail("al@gebze.bel.tr"));
    }

    @Test
    @DisplayName("E-posta geçersiz veya boş olduğunda güvenli fallback üretmelidir")
    void testMaskEmailInvalidAndNull() {
        assertEquals("-", KvkkMasker.maskEmail(null));
        assertEquals("-", KvkkMasker.maskEmail(""));
        assertEquals("-", KvkkMasker.maskEmail("invalid-email-format"));
    }

    @Test
    @DisplayName("Ad ve soyad maskeleme baş harfleri koruyup geri kalanı yıldızlamalıdır")
    void testMaskFullName() {
        assertEquals("M*** Y***", KvkkMasker.maskFullName("Mehmet Yılmaz"));
        assertEquals("V*** B***", KvkkMasker.maskFullName(null));
        assertEquals("V*** B***", KvkkMasker.maskFullName(""));
    }
}
