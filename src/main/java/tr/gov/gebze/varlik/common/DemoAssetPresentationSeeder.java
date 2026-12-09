package tr.gov.gebze.varlik.common;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tr.gov.gebze.varlik.lifecycle.AssetLifecycleStatus;

/**
 * Yalnızca 'dev' profilinde çalışan, sunum ve arayüz doğrulaması için 11 yaşam döngüsü
 * durumunu kapsayan idempotent demo varlık verisi oluşturucu.
 */
@Component
@Profile("dev")
@ConditionalOnProperty(name = "app.demo-presentation-seed.enabled", havingValue = "true", matchIfMissing = false)
public class DemoAssetPresentationSeeder implements ApplicationRunner {

    private static final Logger logger = LoggerFactory.getLogger(DemoAssetPresentationSeeder.class);

    private record DemoAssetSpec(
            String code,
            String barcode,
            String tifCode,
            String name,
            String brandModel,
            String serialNumber,
            String assigneeName,
            String conditionStatus,
            String acquisitionDate,
            String warrantyEndDate,
            double estimatedValue,
            String supplier,
            String notes,
            AssetLifecycleStatus lifecycleStatus
    ) {}

    private static final List<DemoAssetSpec> DEMO_SPECS = List.of(
            new DemoAssetSpec(
                    "DEMO-VRK-001", "GBZ-DEMO-869001", "255.02.01",
                    "HP EliteBook 840 G10 Kurumsal Dizüstü", "HP EliteBook 840 G10", "5CD4120K9L",
                    "Ahmet Yılmaz", "Çok İyi", "2025-03-14", "2028-03-14", 48500.0,
                    "DMO / Teknoloji A.Ş.", "Bilgi İşlem yazılım geliştirme birimi demo cihazı",
                    AssetLifecycleStatus.ZIMMETLENDI
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-002", "GBZ-DEMO-869002", "255.02.02",
                    "Dell PowerEdge R750 Sistem Odası Sunucusu", "Dell PowerEdge R750", "SRV-998812",
                    null, "Çok İyi", "2024-11-05", "2029-11-05", 325000.0,
                    "DMO Bilişim", "Ana sistem odası sanallaştırma sunucusu",
                    AssetLifecycleStatus.KULLANIMDA
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-003", "GBZ-DEMO-869003", "255.03.04",
                    "Kyocera TaskAlfa 4054ci A3 Çok Fonksiyonlu Yazıcı", "Kyocera 4054ci", "KYC-552301",
                    null, "İyi", "2023-06-20", "2026-06-20", 94200.0,
                    "Kocaeli Büro Sistemleri", "Fuser ünitesi periyodik bakımında",
                    AssetLifecycleStatus.BAKIMDA
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-004", "GBZ-DEMO-869004", "255.02.05",
                    "Lenovo ThinkVision P27h-30 QHD Monitör", "Lenovo P27h-30", "LNV-772145",
                    null, "Çok İyi", "2025-09-01", "2028-09-01", 16800.0,
                    "DMO", "Merkez ambar stokta teslim bekliyor",
                    AssetLifecycleStatus.KAYDEDILDI
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-005", "GBZ-DEMO-869005", "255.02.06",
                    "Cisco Catalyst 9300-48P Omurga Anahtarı", "Cisco C9300-48P", "FOC2810X4B",
                    null, "Çok İyi", "2026-01-18", "2031-01-18", 142000.0,
                    "Netaş Telekomünikasyon", "Yeni satın alınan PoE ağ anahtarı",
                    AssetLifecycleStatus.SATIN_ALINDI
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-006", "GBZ-DEMO-869006", "255.04.01",
                    "Canon EOS R6 Kurumsal Fotoğraf Makinesi", "Canon EOS R6", "CN-441209",
                    null, "İyi", "2022-04-10", "2025-04-10", 68900.0,
                    "Basın Yayın Tedarik", "Etkinlik dönemi dışında askıda tutuluyor",
                    AssetLifecycleStatus.PASIF_ASKIDA
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-007", "GBZ-DEMO-869007", "255.02.09",
                    "Eski Nesil Masaüstü İş İstasyonu (HEK)", "HP ProDesk 400 G4", "CZC8190021",
                    null, "Arızalı", "2018-02-12", "2021-02-12", 7400.0,
                    "DMO", "Anakart arızası nedeniyle HEK kararı alındı",
                    AssetLifecycleStatus.HURDAYA_AYRILDI
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-008", "GBZ-DEMO-869008", "255.03.02",
                    "Kurumsal Konferans Projeksiyon Cihazı", "Epson EB-2250U", "EP-719204",
                    null, "İyi", "2021-09-22", "2024-09-22", 31500.0,
                    "Görsel Sistemler A.Ş.", "Kültür Merkezi müdürlüğüne devredildi",
                    AssetLifecycleStatus.DEVREDILDI
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-009", "GBZ-DEMO-869009", "255.01.08",
                    "Eğitim Salonu Akıllı Etkileşimli Tahta", "Vestel V-65", "VST-659812",
                    null, "Çok İyi", "2022-10-03", "2025-10-03", 44000.0,
                    "DMO", "İlçe halk eğitim birimine bağışlandı",
                    AssetLifecycleStatus.BAGISLANDI
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-010", "GBZ-DEMO-869010", "254.01.02",
                    "İhale ile Satılan Hizmet Aracı Donanımı", "Ford Transit Saha Kiti", "FRD-2019-88",
                    null, "Orta", "2019-05-14", "2022-05-14", 89000.0,
                    "Gebze Oto A.Ş.", "Ekonomik ömrü dolup ihale ile satıldı",
                    AssetLifecycleStatus.SATILDI
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-011", "GBZ-DEMO-869011", "255.02.12",
                    "Saha El Terminali Barkod Okuyucu", "Zebra TC52", "ZBR-529100",
                    null, "Arızalı", "2023-01-25", "2026-01-25", 24300.0,
                    "Mobil Çözümler Ltd.", "Zayiat komisyon tutanağı düzenlendi",
                    AssetLifecycleStatus.ZAYIAT_CALINMA
            ),
            new DemoAssetSpec(
                    "DEMO-VRK-012", "GBZ-DEMO-869012", "255.02.01",
                    "Apple MacBook Pro 14 M3 Kurumsal Grafik İstasyonu", "Apple MacBook Pro 14", "C02MK391P9",
                    "Elif Kaya", "Çok İyi", "2025-11-12", "2028-11-12", 84900.0,
                    "Yetkili Kurumsal Bayi", "Coğrafi Bilgi Sistemleri tasarım istasyonu",
                    AssetLifecycleStatus.ZIMMETLENDI
            )
    );

    private final JdbcClient jdbcClient;

    public DemoAssetPresentationSeeder(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            Long deptId = jdbcClient.sql("SELECT id FROM departments ORDER BY id FETCH FIRST 1 ROWS ONLY")
                    .query(Long.class)
                    .optional()
                    .orElse(null);
            String deptName = jdbcClient.sql("SELECT name FROM departments ORDER BY id FETCH FIRST 1 ROWS ONLY")
                    .query(String.class)
                    .optional()
                    .orElse("Bilgi İşlem Müdürlüğü");
            Long catId = jdbcClient.sql("SELECT id FROM asset_categories ORDER BY id FETCH FIRST 1 ROWS ONLY")
                    .query(Long.class)
                    .optional()
                    .orElse(null);

            int inserted = 0;
            for (DemoAssetSpec spec : DEMO_SPECS) {
                Integer exists = jdbcClient.sql("SELECT COUNT(*) FROM assets WHERE code = :code")
                        .param("code", spec.code())
                        .query(Integer.class)
                        .single();
                if (exists != null && exists > 0) {
                    continue;
                }

                String sql = """
                    INSERT INTO assets (
                        code, tif_code, barcode, name, category, brand_model, serial_number,
                        unit_name, location_info, assignee_name, status, condition_status,
                        acquisition_date, warranty_end_date, estimated_value, acquisition_cost, net_book_value,
                        supplier, notes, department_id, category_id, is_active, lifecycle_status
                    ) VALUES (
                        :code, :tifCode, :barcode, :name, :category, :brandModel, :serialNumber,
                        :unitName, :locationInfo, :assigneeName, :status, :conditionStatus,
                        TO_DATE(:acqDate, 'YYYY-MM-DD'), TO_DATE(:warDate, 'YYYY-MM-DD'),
                        :estValue, :estValue, :estValue,
                        :supplier, :notes, :deptId, :catId, :isActive, :lifecycleStatus
                    )
                """;
                jdbcClient.sql(sql)
                        .param("code", spec.code())
                        .param("tifCode", spec.tifCode())
                        .param("barcode", spec.barcode())
                        .param("name", spec.name())
                        .param("category", "Bilgisayar & Sunucu")
                        .param("brandModel", spec.brandModel())
                        .param("serialNumber", spec.serialNumber())
                        .param("unitName", deptName)
                        .param("locationInfo", "Ana Hizmet Binası")
                        .param("assigneeName", spec.assigneeName())
                        .param("status", spec.lifecycleStatus().getLegacyStatus())
                        .param("conditionStatus", spec.conditionStatus())
                        .param("acqDate", spec.acquisitionDate())
                        .param("warDate", spec.warrantyEndDate())
                        .param("estValue", spec.estimatedValue())
                        .param("supplier", spec.supplier())
                        .param("notes", spec.notes())
                        .param("deptId", deptId)
                        .param("catId", catId)
                        .param("isActive", spec.lifecycleStatus().isActive() ? 1 : 0)
                        .param("lifecycleStatus", spec.lifecycleStatus().name())
                        .update();
                inserted++;
            }

            if (inserted > 0) {
                logger.info("[DEMO PRESENTATION SEEDER] {} adet sunum demo varlığı eklendi (DEMO-VRK-001..012).", inserted);
            }
        } catch (Exception ex) {
            logger.warn("[DEMO PRESENTATION SEEDER] Demo varlıkları yüklenirken uyarı: {}", ex.getMessage());
        }
    }
}
