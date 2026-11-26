package tr.gov.gebze.varlik;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import tr.gov.gebze.varlik.approval.ApprovalDecisionRequest;
import tr.gov.gebze.varlik.approval.ApprovalRequest;
import tr.gov.gebze.varlik.approval.ApprovalWorkflowService;
import tr.gov.gebze.varlik.approval.CreateApprovalRequest;
import tr.gov.gebze.varlik.depreciation.AssetDepreciationSchedule;
import tr.gov.gebze.varlik.depreciation.DepreciationCalculationService;
import tr.gov.gebze.varlik.depreciation.StockValuationItem;
import tr.gov.gebze.varlik.omis.ExternalReconciliationService;
import tr.gov.gebze.varlik.omis.OmisTasinirController;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("test")
public class FiscalAccountingPhaseCTest {

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private DepreciationCalculationService depreciationService;

    @Autowired
    private ApprovalWorkflowService approvalWorkflowService;

    @Autowired
    private ExternalReconciliationService reconciliationService;

    @Autowired
    private OmisTasinirController omisTasinirController;

    @Test
    @DisplayName("C1: Kıst Amortisman (VUK 320) ve Yıllık Amortisman Cetveli (ASSET_DEPRECIATION_SCHEDULES) ile Stok Değerleme (FIFO / WAC)")
    void testC1_KistAmortismanAndDepreciationSchedules() {
        long seq = System.currentTimeMillis() % 1000000;
        String assetCode = "TST-VEH-" + seq;
        String barcode = "869" + seq;

        // 1. Binek araç varlığı oluştur (254 grubu, Temmuz 2026 edinim, 1.200.000 TL maliyet)
        jdbcClient.sql("""
            INSERT INTO assets (
                code, barcode, name, category, tif_code,
                acquisition_date, acquisition_cost, estimated_value, accumulated_depreciation,
                net_book_value, unit_name, location_info, status, lifecycle_status, is_active, is_deleted, updated_at
            ) VALUES (
                :code, :barcode, 'Test Hizmet Binek Aracı', 'Taşıt', '254.01.01.01',
                DATE '2026-07-15', 1200000.00, 1200000.00, 0.00,
                1200000.00, 'Destek Hizmetleri', 'Garaj', 'Depoda', 'KAYDEDILDI', 1, 0, CURRENT_TIMESTAMP
            )
        """)
        .param("code", assetCode)
        .param("barcode", barcode)
        .update();

        Long assetId = jdbcClient.sql("SELECT id FROM assets WHERE code = ?").param(assetCode).query(Long.class).single();

        try {
            // 2. Yaşam döngüsü amortismanını hesapla (Temmuz edinimi -> 6 ay aktif -> Kıst Amortisman)
            // 254 grubu için resolveUsefulLifeYears = 8 yıl. Normal yıllık = 1.200.000 / 8 = 150.000 TL.
            // İlk yıl (2026) kıst: Temmuz-Aralık = 6 ay -> (150.000 / 12) * 6 = 75.000 TL
            List<AssetDepreciationSchedule> scheduleList = depreciationService.calculateLifetimeSchedule(assetId);
            assertFalse(scheduleList.isEmpty(), "Amortisman cetveli boş olmamalı");

            AssetDepreciationSchedule firstYear = scheduleList.get(0);
            assertEquals(2026, firstYear.fiscalYear());
            assertEquals("KIST", firstYear.depreciationMethod());
            assertTrue(firstYear.isProRata(), "Binek araç için ilk yıl kıst amortisman uygulanmalı");
            assertEquals(6, firstYear.proRataMonths(), "Temmuz-Aralık arası 6 ay olmalı");
            assertEquals(75000.00, firstYear.periodDepreciation(), 0.01, "İlk yıl kıst tutarı 75.000 TL olmalı");
            assertEquals(75000.00, firstYear.accumulatedDepreciation(), 0.01);
            assertEquals(1125000.00, firstYear.netBookValue(), 0.01);

            // Son yıl (9. dönem - 2034) devreden 75.000 TL eklenmeli
            assertEquals(9, scheduleList.size(), "Kıst amortisman son yıla sarkan bakiye nedeniyle 8 + 1 = 9 dönem olmalı");
            AssetDepreciationSchedule finalYear = scheduleList.get(8);
            assertEquals(2034, finalYear.fiscalYear());
            assertEquals(75000.00, finalYear.periodDepreciation(), 0.01, "Kalan 75.000 TL son yıla aktarılmalı");
            assertEquals(1200000.00, finalYear.accumulatedDepreciation(), 0.01, "Toplam birikmiş amortisman maliyete eşit olmalı");
            assertEquals(0.00, finalYear.netBookValue(), 0.01, "Son yılda net defter değeri sıfırlanmalı");

            // 3. Yıllık çalıştırma ve ASSET_DEPRECIATION_SCHEDULES tablosuna kayıt
            Map<String, Object> runResult = depreciationService.runAndPostDepreciationForYear(2026, assetId, "TEST_RUNNER");
            assertNotNull(runResult);
            assertTrue((Integer) runResult.get("processedAssetCount") >= 1, "En az 1 kayıt işlenmeli");

            Long schedCount = jdbcClient.sql("""
                SELECT COUNT(*) FROM asset_depreciation_schedules
                WHERE asset_id = :assetId AND fiscal_year = 2026
            """).param("assetId", assetId).query(Long.class).single();
            assertEquals(1L, schedCount, "Varlık için 2026 yılı amortisman cetveli tablosuna yazılmış olmalı");

            // 4. Stok Değerleme (FIFO ve Ağırlıklı Ortalama Maliyet - WAC) testi
            StockValuationItem val = depreciationService.calculateStockValuation(1L);
            assertNotNull(val);
            assertTrue(val.fifoUnitCost() >= 0);
            assertTrue(val.wacUnitCost() >= 0);

        } finally {
            jdbcClient.sql("DELETE FROM asset_depreciation_schedules WHERE asset_id = :id").param("id", assetId).update();
            jdbcClient.sql("DELETE FROM assets WHERE id = :id").param("id", assetId).update();
        }
    }

    @Test
    @DisplayName("C2: Hurdaya ayırma / çıkış onayında ACCOUNTING_VOUCHERS tablosuna çift taraflı muhasebe fişi (Borç 257 / Alacak 253-255) otomatik yazılır")
    void testC2_DisposalGeneratesDualEntryAccountingVoucher() {
        long seq = System.currentTimeMillis() % 1000000;
        String assetCode = "TST-DISP-" + seq;
        String barcode = "869" + seq;

        String leaf255 = jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 1 AND full_code LIKE '255%' FETCH FIRST 1 ROWS ONLY")
                .query(String.class)
                .single();

        // Varlık oluştur: 100.000 TL maliyet, 80.000 TL birikmiş amortisman, 20.000 TL defter değeri
        jdbcClient.sql("""
            INSERT INTO assets (
                code, barcode, name, category, tif_code,
                acquisition_date, acquisition_cost, estimated_value, accumulated_depreciation,
                net_book_value, unit_name, location_info, status, lifecycle_status, is_active, is_deleted, updated_at
            ) VALUES (
                :code, :barcode, 'Test Hurda Bilgisayar Sunucusu', 'Demirbaş', :tifCode,
                DATE '2020-01-10', 100000.00, 100000.00, 80000.00,
                20000.00, 'Bilgi İşlem', 'Sistem Odası', 'Depoda', 'KULLANIMDA', 1, 0, CURRENT_TIMESTAMP
            )
        """)
        .param("code", assetCode)
        .param("barcode", barcode)
        .param("tifCode", leaf255)
        .update();

        Long assetId = jdbcClient.sql("SELECT id FROM assets WHERE code = ?").param(assetCode).query(Long.class).single();

        List<Map<String, Object>> users = jdbcClient.sql("SELECT id, full_name FROM system_users ORDER BY id ASC FETCH FIRST 3 ROWS ONLY")
                .query((rs, rn) -> Map.<String, Object>of("id", rs.getLong("id"), "name", rs.getString("full_name")))
                .list();

        Long requesterId = (Long) users.get(0).get("id");
        String requesterName = (String) users.get(0).get("name");
        Long tyyId = (Long) users.get(1).get("id");
        String tyyName = (String) users.get(1).get("name");
        Long harcamaId = (Long) users.get(2).get("id");
        String harcamaName = (String) users.get(2).get("name");

        // Onay talebi aç (HURDAYA_AYIRMA)
        CreateApprovalRequest req = new CreateApprovalRequest(
                "HURDAYA_AYIRMA", "ASSET", assetId, assetCode, "Test Hurda Bilgisayar",
                1L, "Ömrünü tamamlamış sunucu donanımı", "{}", "TMY Hurda Çıkış"
        );
        ApprovalRequest created = approvalWorkflowService.createRequest(req, requesterId, requesterName, 1L);
        Long reqId = created.id();

        try {
            // İmza aşamalarını gerçekleştir: Adım 2 (TYY) ve Adım 3 (Harcama Yetkilisi)
            approvalWorkflowService.signCommissionStep(
                    reqId, 2, true, "Teknik inceleme tamamlandı, hurdaya ayrılması uygundur.",
                    tyyId, tyyName, "127.0.0.1"
            );

            approvalWorkflowService.signCommissionStep(
                    reqId, 3, true, "Harcama Yetkilisi onayı verildi.",
                    harcamaId, harcamaName, "127.0.0.1"
            );

            ApprovalRequest decided = approvalWorkflowService.getRequest(reqId);
            assertEquals("APPROVED", decided.status(), "Tüm adımlar onaylanınca statü APPROVED olmalıdır");

            // ACCOUNTING_VOUCHERS tablosuna çift taraflı kayıtların düşüp düşmediğini kontrol et
            List<Map<String, Object>> vouchers = jdbcClient.sql("""
                SELECT voucher_no, debit_account, credit_account, amount, voucher_stage, asset_id, approval_request_id
                FROM accounting_vouchers
                WHERE asset_id = :assetId AND approval_request_id = :reqId
            """)
            .param("assetId", assetId)
            .param("reqId", reqId)
            .query().listOfRows();

            assertFalse(vouchers.isEmpty(), "Hurdaya ayırma onayında çift taraflı yevmiye fişleri otomatik üretilmeli");

            // Borç ve alacak hesaplarını doğrula:
            // 257 (Birikmiş Amortisman) Borçlandırılmalı
            boolean foundDeprDebit = vouchers.stream().anyMatch(v -> "257".equals(v.get("DEBIT_ACCOUNT")));
            assertTrue(foundDeprDebit, "257 Birikmiş Amortisman borç kaydı bulunmalı");

            // 255 (Varlık ana hesabı) Alacaklandırılmalı
            boolean foundAssetCredit = vouchers.stream().anyMatch(v -> "255".equals(v.get("CREDIT_ACCOUNT")));
            assertTrue(foundAssetCredit, "255 Varlık ana hesabı alacak kaydı bulunmalı");

            // Kalan net defter değeri zararı/gideri (689/630) borçlandırılmalı
            boolean foundLossDebit = vouchers.stream().anyMatch(v -> "689".equals(v.get("DEBIT_ACCOUNT")) || "630".equals(v.get("DEBIT_ACCOUNT")));
            assertTrue(foundLossDebit, "Net defter değeri için 689/630 gider borç kaydı bulunmalı");

        } finally {
            jdbcClient.sql("DELETE FROM accounting_vouchers WHERE asset_id = :id").param("id", assetId).update();
            jdbcClient.sql("DELETE FROM approval_commission_signatures WHERE approval_request_id = :id").param("id", reqId).update();
            jdbcClient.sql("DELETE FROM approval_requests WHERE id = :id").param("id", reqId).update();
            jdbcClient.sql("UPDATE assets SET is_deleted = 1, is_active = 0 WHERE id = :id").param("id", assetId).update();
        }
    }

    @Test
    @DisplayName("C3: Kapalı mali dönem kilidi (trg_check_asset_closed_period ve trg_check_depr_closed_period) geriye dönük veri girişini engeller")
    void testC3_ClosedFiscalPeriodTriggersPreventRetroactiveChanges() {
        // 1. 2025 yılı kapalı mali döneminin varlığını doğrula (veya oluştur)
        Long closedCount = jdbcClient.sql("""
            SELECT COUNT(*) FROM fiscal_periods WHERE fiscal_year = 2025 AND is_closed = 1
        """).query(Long.class).single();

        if (closedCount == 0) {
            jdbcClient.sql("""
                INSERT INTO fiscal_periods (fiscal_year, period_code, period_name, is_closed, start_date, end_date)
                VALUES (2025, 'YILLIK', '2025 Yıllık Kapanış', 1, DATE '2025-01-01', DATE '2025-12-31')
            """).update();
        }

        long seq = System.currentTimeMillis() % 1000000;
        String assetCode = "TST-CLOSED-" + seq;
        String barcode = "869" + seq;

        String leaf255 = jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 1 AND full_code LIKE '255%' FETCH FIRST 1 ROWS ONLY")
                .query(String.class)
                .single();

        // 2. Kapalı mali yıla (2025) geriye dönük varlık girişi denemesi (trg_check_asset_closed_period engellemeli)
        DataAccessException exAsset = assertThrows(DataAccessException.class, () -> {
            jdbcClient.sql("""
                INSERT INTO assets (
                    code, barcode, name, category, tif_code,
                    acquisition_date, acquisition_cost, estimated_value, accumulated_depreciation,
                    net_book_value, unit_name, location_info, status, is_active, is_deleted, updated_at
                ) VALUES (
                    :code, :barcode, 'Kapalı Yıl Varlığı', 'Demirbaş', :tifCode,
                    DATE '2025-04-10', 50000.00, 50000.00, 0.00,
                    50000.00, 'Mali Hizmetler', 'Arşiv', 'KAYDEDILDI', 1, 0, CURRENT_TIMESTAMP
                )
            """)
            .param("code", assetCode)
            .param("barcode", barcode)
            .param("tifCode", leaf255)
            .update();
        }, "Kapalı mali yıla geriye dönük varlık girişi veritabanı tetikleyicisi tarafından engellenmelidir");

        assertTrue(exAsset.getMessage().contains("20006") || exAsset.getMessage().contains("kapatılmıştır"),
                "Hata mesajı ORA-20006 kapalı mali dönem kuralını içermelidir: " + exAsset.getMessage());

        // 3. Kapalı mali yıla amortisman cetveli kaydı ekleme denemesi (trg_check_depr_closed_period engellemeli)
        // Geçici açık yıl varlığı al
        Long tempAssetId = jdbcClient.sql("SELECT id FROM assets WHERE is_deleted = 0 AND ROWNUM = 1").query(Long.class).single();

        DataAccessException exDepr = assertThrows(DataAccessException.class, () -> {
            jdbcClient.sql("""
                INSERT INTO asset_depreciation_schedules (
                    asset_id, fiscal_year, period_type, period_no,
                    depreciation_method, is_pro_rata, pro_rata_months,
                    gross_book_value, useful_life_years, depreciation_rate,
                    period_depreciation, accumulated_depreciation, net_book_value,
                    status, calculated_by
                ) VALUES (
                    :assetId, 2025, 'YILLIK', 1,
                    'DOGRUSAL', 0, 12,
                    10000.00, 5, 20.00,
                    2000.00, 2000.00, 8000.00,
                    'HESAPLANDI', 'TEST'
                )
            """)
            .param("assetId", tempAssetId)
            .update();
        }, "Kapalı mali yıla amortisman kaydı eklenmesi veritabanı tetikleyicisi tarafından engellenmelidir");

        assertTrue(exDepr.getMessage().contains("20007") || exDepr.getMessage().contains("kapatılmıştır"),
                "Hata mesajı ORA-20007 kapalı mali dönem amortisman kuralını içermelidir: " + exDepr.getMessage());
    }

    @Test
    @DisplayName("C4: MYS/KBS taşınır-muhasebe mutabakatı (Mizan CSV karşılaştırma, fark raporlama ve durum etiketleme)")
    void testC4_MysMizanReconciliationDiscrepancyDetection() {
        // Örnek MYS Mizan CSV verisi
        String csvData = """
            HESAP_KODU,HESAP_ADI,BORC_BAKIYESI
            150,İlk Madde ve Malzemeler,150000.00
            253,Tesis Makine ve Cihazlar,300000.00
            254,Taşıtlar Hesabı,5000000.00
            255,Demirbaşlar Hesabı,900000.00
        """;

        List<ExternalReconciliationService.ReconciliationComparisonItem> report =
                omisTasinirController.compareMysMizan(csvData, null);

        assertNotNull(report);
        assertEquals(4, report.size(), "4 ana hesap grubu (150, 253, 254, 255) karşılaştırılmalıdır");

        for (var item : report) {
            assertNotNull(item.accountCode());
            assertNotNull(item.accountName());
            assertNotNull(item.ekysInventoryCost());
            assertNotNull(item.mysReportedBalance());
            assertNotNull(item.discrepancyAmount());
            assertNotNull(item.status(), "Mutabakat durumu etiketlenmiş olmalı");
            assertNotNull(item.commentary(), "Açıklayıcı yorum üretilmiş olmalı");

            // Durumlar MUTABIK, EKYS_FAZLA, MYS_FAZLA veya SADECE_* olmalıdır
            assertTrue(List.of("MUTABIK", "EKYS_FAZLA", "MYS_FAZLA", "SADECE_EKYS", "SADECE_MYS").contains(item.status()),
                    "Bilinmeyen mutabakat durumu: " + item.status());
        }
    }
}
