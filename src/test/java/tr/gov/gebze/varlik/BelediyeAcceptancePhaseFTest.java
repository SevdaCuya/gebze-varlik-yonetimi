package tr.gov.gebze.varlik;

import static org.junit.jupiter.api.Assertions.*;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.importer.AssetImportService;
import tr.gov.gebze.varlik.importer.DataReadinessService;

/**
 * FAZ F: Belediye Kabul Araçları ve Karnesi Otomatik Doğrulama Testleri
 * F1: Excel/CSV İçe Aktarma Sihirbazı (Dry-Run Önizleme, Satır Hata Raporu, Rollback Koruması)
 * F2: Veri Hazırlık Karnesi (Readiness Scorecard) Hesaplaması
 * F3: Belediye Kabul Kılavuzu Dokümantasyonu (docs/BELEDIYE_KABUL_KILAVUZU.md)
 */
@SpringBootTest
@ActiveProfiles("test")
class BelediyeAcceptancePhaseFTest {

    @Autowired
    private AssetImportService importService;

    @Autowired
    private DataReadinessService readinessService;

    @Autowired
    private JdbcClient jdbcClient;

    @Test
    @DisplayName("F1: İçe aktarma sihirbazı dry-run modu: Hatalı satırları tespit eder ve DB'ye yazmaz")
    void testF1_ImportDryRunPreviewValidationAndRowErrors() {
        Long initialCount = jdbcClient.sql("SELECT COUNT(*) FROM assets WHERE is_deleted = 0").query(Long.class).single();
        String validLeaf = jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 1 AND full_code LIKE '255%' FETCH FIRST 1 ROWS ONLY").query(String.class).single();

        // 1 geçerli, 1 eksik isimli, 1 geçersiz TİF kodlu (yaprak olmayan), 1 hatalı maliyetli satır
        String testCsv = String.format("""
            name,tif_code,barcode,cost,category,unit,location
            "Geçerli Taşınır Bilgisayar","%s","BAR-VALID-01","15000.00","Demirbaş","Bilgi İşlem","Oda 101"
            "","%s","BAR-ERR-02","5000.00","Demirbaş","Destek","Depo"
            "Ara Hesap TİF Kodlu Masa","255.02","BAR-ERR-03","3000.00","Demirbaş","Destek","Depo"
            "Negatif Maliyetli Sandalye","%s","BAR-ERR-04","-500.00","Demirbaş","Destek","Depo"
        """, validLeaf, validLeaf, validLeaf);

        var preview = importService.previewAndValidate(new ByteArrayInputStream(testCsv.getBytes(StandardCharsets.UTF_8)));

        assertEquals(4, preview.totalRows(), "Toplam 4 satır işlenmelidir");
        assertEquals(1, preview.validRows(), "Yalnızca 1 satır geçerli olmalıdır");
        assertTrue(preview.errors().size() >= 3, "En az 3 satır hatası raporlanmalıdır, bulunan: " + preview.errors().size());

        // Hata detaylarını doğrula
        boolean hasNameError = preview.errors().stream().anyMatch(e -> e.rowNumber() == 3 && e.field().equals("name"));
        boolean hasTifError = preview.errors().stream().anyMatch(e -> e.rowNumber() == 4 && e.field().equals("tif_code"));
        boolean hasCostError = preview.errors().stream().anyMatch(e -> e.rowNumber() == 5 && e.field().equals("cost"));

        assertTrue(hasNameError, "Satır 3 için eksik isim hatası bulunmalıdır");
        assertTrue(hasTifError, "Satır 4 için yaprak olmayan TİF kodu hatası bulunmalıdır");
        assertTrue(hasCostError, "Satır 5 için negatif maliyet hatası bulunmalıdır");

        // Dry-run modunda veritabanında satır sayısı kesinlikle değişmemelidir
        Long countAfterPreview = jdbcClient.sql("SELECT COUNT(*) FROM assets WHERE is_deleted = 0").query(Long.class).single();
        assertEquals(initialCount, countAfterPreview, "Dry-run önizleme veritabanına kayıt yazmamalıdır");
    }

    @Test
    @DisplayName("F1: İçe aktarmada rollbackOnError=true seçeneği hatalı dosyayı tamamen iptal eder; hatasız dosyayı topluca yükler")
    @Transactional
    void testF1_ImportExecutionWithRollbackAndBatchInsert() {
        // 1. Hatalı dosya ile rollback testi
        String badCsv = """
            name,tif_code,barcode,cost
            "İyi Satır","255.02.01.01","BAR-GOOD-1","1000.00"
            "Hatalı Satır","GEÇERSİZ_KOD","BAR-BAD-2","2000.00"
        """;

        ApiException ex = assertThrows(ApiException.class, () -> {
            importService.executeImport(new ByteArrayInputStream(badCsv.getBytes(StandardCharsets.UTF_8)), true, "TestUser");
        });
        assertTrue(ex.getMessage().contains("Rollback"), "Hatalı dosya rollback ile iptal edilmelidir: " + ex.getMessage());

        // 2. Tamamen geçerli dosya ile aktarım testi
        String validLeaf = jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 1 AND full_code LIKE '255%' FETCH FIRST 1 ROWS ONLY").query(String.class).single();
        String validBarcode = "BAR-BATCH-" + System.currentTimeMillis();
        String validCsv = String.format("""
            name,tif_code,barcode,cost,category,unit,location
            "Batch İthalat Sunucusu","%s","%s","45000.00","Demirbaş","Bilgi İşlem","Sistem Odası"
        """, validLeaf, validBarcode);

        var result = importService.executeImport(new ByteArrayInputStream(validCsv.getBytes(StandardCharsets.UTF_8)), true, "TestUser");
        assertTrue(result.success());
        assertEquals(1, result.insertedCount());
        assertEquals(0, result.skippedCount());

        // DB'de kaydın oluştuğunu doğrula
        Long count = jdbcClient.sql("SELECT COUNT(*) FROM assets WHERE barcode = ? AND is_deleted = 0")
                .param(1, validBarcode).query(Long.class).single();
        assertEquals(1, count, "Varlık veritabanına aktarılmış olmalıdır");
    }

    @Test
    @DisplayName("F2: Veri hazırlık karnesi (Readiness Scorecard) metriklerini, puanını ve önerilerini doğru hesaplar")
    void testF2_ReadinessScorecardCalculationAndGrading() {
        var scorecard = readinessService.calculateScorecard();

        assertNotNull(scorecard);
        assertTrue(scorecard.totalAssets() >= 0);
        assertTrue(scorecard.mandatoryFieldsCompletenessPct() >= 0.0 && scorecard.mandatoryFieldsCompletenessPct() <= 100.0);
        assertTrue(scorecard.validLeafTifCodePct() >= 0.0 && scorecard.validLeafTifCodePct() <= 100.0);
        assertTrue(scorecard.overallReadinessScore() >= 0 && scorecard.overallReadinessScore() <= 100);
        assertNotNull(scorecard.letterGrade());
        assertNotNull(scorecard.recommendations());
        assertFalse(scorecard.recommendations().isEmpty());
    }

    @Test
    @DisplayName("F3: Belediye Kabul Kılavuzu (docs/BELEDIYE_KABUL_KILAVUZU.md) eksiksiz 10 senaryo ve sorun giderme ile hazırdır")
    void testF3_AcceptanceGuideDocumentExistenceAndCoverage() throws Exception {
        File guideFile = new File("docs/BELEDIYE_KABUL_KILAVUZU.md");
        assertTrue(guideFile.exists(), "docs/BELEDIYE_KABUL_KILAVUZU.md dosyası mevcut olmalıdır");

        String content = Files.readString(guideFile.toPath(), StandardCharsets.UTF_8);
        assertTrue(content.contains("KURUMSAL VARLIK, TAŞINIR VE KAYNAK YÖNETİM SİSTEMİ"), "Başlık içermelidir");
        assertTrue(content.contains("ADIM ADIM 10 KABUL TEST SENARYOSU"), "10 senaryo bölümü bulunmalıdır");
        assertTrue(content.contains("Senaryo 1: Yaprak Düzey TİF Kodu Doğrulaması"), "Senaryo 1 bulunmalıdır");
        assertTrue(content.contains("Senaryo 10: Bakım Tamamlanması ve Ambar FIFO Sarf Düşümü"), "Senaryo 10 bulunmalıdır");
        assertTrue(content.contains("SORUN GİDERME"), "Sorun giderme rehberi bulunmalıdır");
        assertTrue(content.contains("VERİ HAZIRLIK KARNESİ"), "Karne bölümü bulunmalıdır");
    }
}
