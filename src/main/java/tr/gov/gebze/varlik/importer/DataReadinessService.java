package tr.gov.gebze.varlik.importer;

import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/**
 * FAZ F2: Belediye Veri Hazırlık Karnesi (Readiness Scorecard) Servisi
 * Belediyenin sisteme aktardığı veya aktarmak istediği verinin kalitesini,
 * resmi TİF yaprak uyumunu, eksik alanlarını ve yaygın veri hatalarını 0-100 arasında puanlar.
 */
@Service
public class DataReadinessService {

    private final JdbcClient jdbcClient;

    public DataReadinessService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public record ReadinessScorecard(
            long totalAssets,
            double mandatoryFieldsCompletenessPct,
            double validLeafTifCodePct,
            double locationAssignmentPct,
            double barcodeUniquenessPct,
            int overallReadinessScore,
            String letterGrade,
            String statusSummary,
            List<String> recommendations
    ) {}

    public ReadinessScorecard calculateScorecard() {
        Long total = jdbcClient.sql("SELECT COUNT(*) FROM assets WHERE is_deleted = 0").query(Long.class).single();
        if (total == null || total == 0) {
            return new ReadinessScorecard(
                    0, 100.0, 100.0, 100.0, 100.0, 100,
                    "A (Kabul Hazır)", "Sistemde henüz kayıt bulunmuyor veya sıfır veri durumu.",
                    List.of("İçe aktarma sihirbazı ile Excel veya CSV verinizi yükleyebilirsiniz.")
            );
        }

        // 1. Zorunlu alanlar tamlığı (code, name, tif_code, acquisition_date, cost)
        Long completeMandatory = jdbcClient.sql("""
            SELECT COUNT(*) FROM assets
            WHERE is_deleted = 0
              AND name IS NOT NULL AND TRIM(name) != ''
              AND code IS NOT NULL AND TRIM(code) != ''
              AND tif_code IS NOT NULL AND TRIM(tif_code) != ''
              AND acquisition_date IS NOT NULL
              AND estimated_value IS NOT NULL AND estimated_value >= 0
        """).query(Long.class).single();

        double mandatoryPct = (completeMandatory * 100.0) / total;

        // 2. Geçerli Yaprak Düzey TİF Kodu Oranı
        Long validLeafTif = jdbcClient.sql("""
            SELECT COUNT(*) FROM assets a
            JOIN tasinir_codes tc ON tc.full_code = a.tif_code AND tc.is_leaf = 1
            WHERE a.is_deleted = 0
        """).query(Long.class).single();

        double leafTifPct = (validLeafTif * 100.0) / total;

        // 3. Lokasyon ve Birim Atama Oranı
        Long assignedLocation = jdbcClient.sql("""
            SELECT COUNT(*) FROM assets
            WHERE is_deleted = 0
              AND ((location_info IS NOT NULL AND TRIM(location_info) != '')
                   OR (unit_name IS NOT NULL AND TRIM(unit_name) != '')
                   OR department_id IS NOT NULL)
        """).query(Long.class).single();

        double locationPct = (assignedLocation * 100.0) / total;

        // 4. Benzersiz Barkod Oranı
        Long uniqueBarcodes = jdbcClient.sql("""
            SELECT COUNT(DISTINCT barcode) FROM assets
            WHERE is_deleted = 0 AND barcode IS NOT NULL AND TRIM(barcode) != ''
        """).query(Long.class).single();

        Long totalWithBarcode = jdbcClient.sql("""
            SELECT COUNT(*) FROM assets
            WHERE is_deleted = 0 AND barcode IS NOT NULL AND TRIM(barcode) != ''
        """).query(Long.class).single();

        double barcodePct = totalWithBarcode > 0 ? (uniqueBarcodes * 100.0) / totalWithBarcode : 100.0;

        // 5. Ağırlıklı Veri Hazırlık Skoru (0-100)
        // %40 Zorunlu Alanlar + %30 Resmi Yaprak TİF Uyumu + %20 Lokasyon/Birim + %10 Barkod Tekilliği
        double scoreCalc = (mandatoryPct * 0.40) + (leafTifPct * 0.30) + (locationPct * 0.20) + (barcodePct * 0.10);
        int overallScore = (int) Math.round(scoreCalc);

        String grade;
        String summary;
        if (overallScore >= 90) {
            grade = "A (Mükemmel - Kabul Hazır)";
            summary = "Belediye envanter verisi mevzuat ve sistem gereksinimlerine tam uyumludur.";
        } else if (overallScore >= 75) {
            grade = "B (İyi - Ufak Düzeltmeler Gerekli)";
            summary = "Veri genel olarak sağlıklı; ufak lokasyon veya kod eksikleri tamamlanabilir.";
        } else if (overallScore >= 50) {
            grade = "C (Orta - Kritik Alanlar Eksik)";
            summary = "Mevzuat açısından yaprak olmayan TİF kodları veya eksik maliyetler mevcut.";
        } else {
            grade = "D (Yetersiz - Göç Engeli)";
            summary = "Veri kabul standartlarının altındadır, canlıya geçmeden önce toplu temizlik gerekir.";
        }

        List<String> recommendations = new ArrayList<>();
        if (leafTifPct < 95.0) {
            recommendations.add(String.format("Taşınır kodlarının %%%.1f kadarı yaprak (is_leaf=1) düzeyde değil. 3. düzey yerine 4. veya 5. yaprak düzey kodlara eşleştirin.", 100.0 - leafTifPct));
        }
        if (locationPct < 90.0) {
            recommendations.add(String.format("Varlıkların %%%.1f kadarında oda/bina/garaj konumu tanımlı değil.", 100.0 - locationPct));
        }
        if (mandatoryPct < 98.0) {
            recommendations.add(String.format("Varlıkların %%%.1f kadarında edinim tarihi veya maliyet bedeli eksik.", 100.0 - mandatoryPct));
        }
        if (recommendations.isEmpty()) {
            recommendations.add("Tüm veri kalitesi ve mevzuat uyum eşikleri başarıyla karşılandı.");
        }

        return new ReadinessScorecard(
                total,
                Math.round(mandatoryPct * 10.0) / 10.0,
                Math.round(leafTifPct * 10.0) / 10.0,
                Math.round(locationPct * 10.0) / 10.0,
                Math.round(barcodePct * 10.0) / 10.0,
                overallScore,
                grade,
                summary,
                recommendations
        );
    }
}
