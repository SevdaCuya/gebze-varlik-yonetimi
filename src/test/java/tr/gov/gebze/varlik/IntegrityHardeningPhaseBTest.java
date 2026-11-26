package tr.gov.gebze.varlik;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.approval.ApprovalDecisionRequest;
import tr.gov.gebze.varlik.approval.ApprovalRequest;
import tr.gov.gebze.varlik.approval.ApprovalWorkflowService;
import tr.gov.gebze.varlik.approval.CreateApprovalRequest;
import tr.gov.gebze.varlik.asset.Asset;
import tr.gov.gebze.varlik.asset.AssetRepository;
import tr.gov.gebze.varlik.asset.AssetRequest;
import tr.gov.gebze.varlik.asset.AssetService;
import tr.gov.gebze.varlik.common.ApiException;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("test")
public class IntegrityHardeningPhaseBTest {

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private AssetService assetService;

    @Autowired
    private AssetRepository assetRepository;

    @Autowired
    private ApprovalWorkflowService approvalWorkflowService;

    @Test
    @DisplayName("B1: ASSETS.TIF_CODE varsayılanı kaldırıldı, boş girilemez ve yalnızca yaprak kodlara (is_leaf=1) izin verilir")
    void testB1_TifCodeDefaultRemovedAndLeafEnforced() {
        // 1. Boş tifCode ile oluşturma denemesi (400 Bad Request)
        AssetRequest emptyTifReq = new AssetRequest(
                "TST-TIF-001", null, "8690001001", "Test Varlık Boş Tif", "Demirbaş",
                "Model-X", "SN-TIF-001", "Fen İşleri", "Merkez Depo", "Ahmet Yılmaz",
                "Depoda", "İyi", "2026-01-01", "2028-01-01", 1500.0,
                "DMO", "Test", 1L, null, null, null, null, null
        );
        ApiException ex1 = assertThrows(ApiException.class, () -> assetService.create(emptyTifReq));
        assertEquals(HttpStatus.BAD_REQUEST, ex1.getStatus());
        assertTrue(ex1.getMessage().contains("tifCode"), "tifCode zorunluluk mesajı içermeli");

        // 2. Yaprak olmayan (is_leaf = 0) ara grup koduyla oluşturma denemesi (örn: '255.02')
        String nonLeafCode = jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 0 FETCH FIRST 1 ROWS ONLY")
                .query(String.class)
                .single();
        assertNotNull(nonLeafCode, "Veritabanında yaprak olmayan kod bulunmalı");

        AssetRequest nonLeafReq = new AssetRequest(
                "TST-TIF-002", nonLeafCode, "8690001002", "Test Varlık Non-Leaf Tif", "Demirbaş",
                "Model-X", "SN-TIF-002", "Fen İşleri", "Merkez Depo", "Ahmet Yılmaz",
                "Depoda", "İyi", "2026-01-01", "2028-01-01", 1500.0,
                "DMO", "Test", 1L, null, null, null, null, null
        );
        ApiException ex2 = assertThrows(ApiException.class, () -> assetService.create(nonLeafReq));
        assertEquals(HttpStatus.BAD_REQUEST, ex2.getStatus());
        assertTrue(ex2.getMessage().contains("is_leaf=1"), "Yaprak kod uyarısı içermeli");

        // 3. Veritabanı seviyesinde trg_assets_tif_leaf_check tetikleyicisi doğrudan SQL ile doğrulanır
        DataAccessException dbEx = assertThrows(DataAccessException.class, () -> {
            jdbcClient.sql("""
                INSERT INTO assets (code, tif_code, barcode, name, category, status, lifecycle_status, department_id)
                VALUES ('TST-TIF-DB-01', :code, 'BC-DB-01', 'DB Non Leaf Test', 'Test', 'Depoda', 'KAYDEDILDI', 1)
            """).param("code", nonLeafCode).update();
        });
        assertTrue(dbEx.getMessage().contains("20001"), "Trigger ORA-20001 hatası fırlatmalı");

        // 4. Geçerli yaprak kod (is_leaf = 1) ile oluşturma başarılı olmalıdır
        String leafCode = jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 1 FETCH FIRST 1 ROWS ONLY")
                .query(String.class)
                .single();
        assertNotNull(leafCode, "Veritabanında yaprak kod bulunmalı");

        String uniqueLeafCode = "TST-TIF-L-" + System.currentTimeMillis();
        String uniqueBarcode = "869" + (System.currentTimeMillis() % 10000000);
        AssetRequest validLeafReq = new AssetRequest(
                uniqueLeafCode, leafCode, uniqueBarcode, "Test Varlık Valid Leaf Tif", "Demirbaş",
                "Model-X", "SN-TIF-LEAF-01", "Fen İşleri", "Merkez Depo", "Ahmet Yılmaz",
                "Depoda", "İyi", "2026-01-01", "2028-01-01", 1500.0,
                "DMO", "Test", 1L, null, null, null, null, null
        );
        Asset created = assetService.create(validLeafReq);
        assertNotNull(created.id());
        assertEquals(leafCode, created.tifCode());

        // Temizlik (hareket günlüğü bütünlüğü nedeniyle soft-delete)
        jdbcClient.sql("UPDATE assets SET is_deleted = 1 WHERE code = :code").param("code", uniqueLeafCode).update();
    }

    @Test
    @DisplayName("B2: ASSETS.NET_BOOK_VALUE matematiksel formülü, pozitiflik kısıtı ve ESTIMATED_VALUE bağımsızlığı")
    void testB2_NetBookValueFormulaAndEstimatedValueIndependence() {
        String leafCode = jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 1 FETCH FIRST 1 ROWS ONLY")
                .query(String.class)
                .single();

        String testCode = "TST-FIN-NBV-01";
        jdbcClient.sql("DELETE FROM assets WHERE code = :code").param("code", testCode).update();

        // 1. Varlık ekle (Maliyet: 10000, Değer Artışı: 2500, Yeniden Değerleme: 1500, Birikmiş Amortisman: 4000)
        // Beklenen Net Defter Değeri = 10000 + 2500 + 1500 - 4000 = 10000.00
        jdbcClient.sql("""
            INSERT INTO assets (
                code, tif_code, barcode, name, category, status, lifecycle_status, department_id, unit_name, location_info,
                acquisition_cost, value_increase_cost, revaluation_amount, accumulated_depreciation, estimated_value
            ) VALUES (
                :code, :tifCode, 'BC-NBV-01', 'NBV Test Asset', 'Demirbaş', 'Depoda', 'KAYDEDILDI', 1, 'Fen İşleri', 'Merkez Bina',
                10000, 2500, 1500, 4000, 50000
            )
        """).param("code", testCode).param("tifCode", leafCode).update();

        Double nbv = jdbcClient.sql("SELECT net_book_value FROM assets WHERE code = :code")
                .param("code", testCode)
                .query(Double.class)
                .single();
        assertEquals(10000.0, nbv, 0.001, "Net defter değeri formüle göre otomatik hesaplanmalı (10000)");

        // 2. estimated_value güncellenir (rayiç bedel piyasada 75000 oldu) -> Net defter değeri ASLA değişmemelidir
        jdbcClient.sql("UPDATE assets SET estimated_value = 75000 WHERE code = :code")
                .param("code", testCode)
                .update();

        Double nbvAfterRayic = jdbcClient.sql("SELECT net_book_value FROM assets WHERE code = :code")
                .param("code", testCode)
                .query(Double.class)
                .single();
        assertEquals(10000.0, nbvAfterRayic, 0.001, "Rayiç/değerleme bedeli net defter değerini etkilememelidir");

        // 3. Negatif net defter değeri yaratmaya çalışma (Amortisman > Maliyet toplamı)
        DataAccessException negEx = assertThrows(DataAccessException.class, () -> {
            jdbcClient.sql("UPDATE assets SET accumulated_depreciation = 50000 WHERE code = :code")
                    .param("code", testCode)
                    .update();
        });
        assertTrue(negEx.getMessage().contains("20004") || negEx.getMessage().contains("CHK_ASSETS_NBV"),
                "Negatif Net Defter Değeri kısıt veya tetikleyici ile engellenmelidir");

        // Temizlik
        jdbcClient.sql("DELETE FROM assets WHERE code = :code").param("code", testCode).update();
    }

    @Test
    @DisplayName("B3: STATUS vs LIFECYCLE_STATUS senkronizasyonu ve SSOT güvencesi")
    void testB3_StatusLifecycleSsotSynchronization() {
        String leafCode = jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 1 FETCH FIRST 1 ROWS ONLY")
                .query(String.class)
                .single();

        String testCode = "TST-SSOT-LC-01";
        jdbcClient.sql("DELETE FROM assets WHERE code = :code").param("code", testCode).update();

        // 1. KAYDEDILDI -> Status 'Depoda' olmalıdır
        jdbcClient.sql("""
            INSERT INTO assets (code, tif_code, barcode, name, category, lifecycle_status, department_id, unit_name, location_info)
            VALUES (:code, :tifCode, 'BC-LC-01', 'SSOT Test Asset', 'Demirbaş', 'KAYDEDILDI', 1, 'Fen İşleri', 'Merkez Bina')
        """).param("code", testCode).param("tifCode", leafCode).update();

        String status1 = jdbcClient.sql("SELECT status FROM assets WHERE code = :code").param("code", testCode).query(String.class).single();
        assertEquals("Depoda", status1);

        // 2. ZIMMETLENDI -> Status 'Zimmetli' olmalıdır
        jdbcClient.sql("UPDATE assets SET lifecycle_status = 'ZIMMETLENDI' WHERE code = :code").param("code", testCode).update();
        String status2 = jdbcClient.sql("SELECT status FROM assets WHERE code = :code").param("code", testCode).query(String.class).single();
        assertEquals("Zimmetli", status2);

        // 3. BAKIMDA -> Status 'Bakımda' olmalıdır
        jdbcClient.sql("UPDATE assets SET lifecycle_status = 'BAKIMDA' WHERE code = :code").param("code", testCode).update();
        String status3 = jdbcClient.sql("SELECT status FROM assets WHERE code = :code").param("code", testCode).query(String.class).single();
        assertEquals("Bakımda", status3);

        // 4. HURDAYA_AYRILDI -> Status 'Hurda' olmalıdır ve is_active = 0 olmalıdır
        jdbcClient.sql("UPDATE assets SET lifecycle_status = 'HURDAYA_AYRILDI' WHERE code = :code").param("code", testCode).update();
        Map<String, Object> map = jdbcClient.sql("SELECT status, is_active FROM assets WHERE code = :code").param("code", testCode)
                .query((rs, rn) -> Map.<String, Object>of("status", rs.getString("status"), "isActive", rs.getInt("is_active")))
                .single();
        assertEquals("Hurda", map.get("status"));
        assertEquals(0, map.get("isActive"));

        // Temizlik
        jdbcClient.sql("DELETE FROM assets WHERE code = :code").param("code", testCode).update();
    }

    @Test
    @DisplayName("B4: Taşınır Mal Yönetmeliği (TMY) Madde 6 Görevler Ayrılığı (TKY <> TYY <> Harcama Yetkilisi)")
    void testB4_TmySegregationOfDuties() {
        // Gerçek ve geçerli 3 sistem kullanıcısı al
        List<Map<String, Object>> users = jdbcClient.sql("SELECT id, full_name FROM system_users ORDER BY id ASC FETCH FIRST 3 ROWS ONLY")
                .query((rs, rn) -> Map.<String, Object>of("id", rs.getLong("id"), "name", rs.getString("full_name")))
                .list();
        assertTrue(users.size() >= 3, "Test için en az 3 yetkili kullanıcı bulunmalı");

        Long requesterId = (Long) users.get(0).get("id");
        String requesterName = (String) users.get(0).get("name");
        Long tyyId = (Long) users.get(1).get("id");
        String tyyName = (String) users.get(1).get("name");
        Long harcamaId = (Long) users.get(2).get("id");
        String harcamaName = (String) users.get(2).get("name");

        CreateApprovalRequest req = new CreateApprovalRequest(
                "HURDAYA_AYIRMA", "ASSET", 1L, "VRK-001", "Masa Test",
                1L, "Kullanılamaz hale gelmiştir, kayıttan düşme teklif edilir.",
                "{}", "TMY Görevler ayrılığı testi"
        );

        ApprovalRequest created = approvalWorkflowService.createRequest(req, requesterId, requesterName, 1L);
        assertNotNull(created.id());

        // 1. TKY, Adım 2'deki TYY (Teknik Üye) imzasını atamaz (403 Forbidden)
        ApiException exTkyCannotBeTyy = assertThrows(ApiException.class, () -> {
            approvalWorkflowService.signCommissionStep(
                    created.id(), 2, true, "Teknik uygunluk",
                    requesterId, requesterName, "127.0.0.1"
            );
        });
        assertEquals(HttpStatus.FORBIDDEN, exTkyCannotBeTyy.getStatus());
        assertTrue(exTkyCannotBeTyy.getMessage().contains("TMY Madde 6 Görevler Ayrılığı İhlali"),
                "TKY ile TYY birleşemez mesajı içermeli");

        // 2. Başka bir yetkili (TYY) Adım 2'yi imzalar (başarılı)
        var sigs = approvalWorkflowService.signCommissionStep(
                created.id(), 2, true, "Teknik inceleme yapıldı, hurdaya ayrılması uygundur.",
                tyyId, tyyName, "127.0.0.1"
        );
        assertNotNull(sigs);

        // 3. TYY, Adım 3'teki Harcama Yetkilisi imzasını ATAMAZ (409 Conflict)
        ApiException exTyyCannotBeHarcama = assertThrows(ApiException.class, () -> {
            approvalWorkflowService.signCommissionStep(
                    created.id(), 3, true, "Harcama yetkilisi onayı",
                    tyyId, tyyName, "127.0.0.1"
            );
        });
        assertEquals(HttpStatus.CONFLICT, exTyyCannotBeHarcama.getStatus());
        assertTrue(exTyyCannotBeHarcama.getMessage().contains("TMY Madde 6 Görevler Ayrılığı İhlali"),
                "TYY ile Harcama Yetkilisi birleşemez mesajı içermeli");

        // 4. TKY, Harcama Yetkilisi olarak nihai kararı (decideRequest) veremez (403 Forbidden)
        ApiException exTkyCannotDecide = assertThrows(ApiException.class, () -> {
            approvalWorkflowService.decideRequest(
                    created.id(), new ApprovalDecisionRequest(true, null, "Harcama onay"),
                    requesterId, requesterName, "127.0.0.1"
            );
        });
        assertEquals(HttpStatus.FORBIDDEN, exTkyCannotDecide.getStatus());
        assertTrue(exTkyCannotDecide.getMessage().contains("TMY Madde 6 Görevler Ayrılığı İhlali"),
                "TKY Harcama Yetkilisi olamaz mesajı içermeli");

        // 5. TYY, Adım 2'de inceleme imzasını attığı için Harcama Yetkilisi olarak nihai kararı veremez (403 Forbidden)
        ApiException exTyyCannotDecide = assertThrows(ApiException.class, () -> {
            approvalWorkflowService.decideRequest(
                    created.id(), new ApprovalDecisionRequest(true, null, "Harcama onay"),
                    tyyId, tyyName, "127.0.0.1"
            );
        });
        assertEquals(HttpStatus.FORBIDDEN, exTyyCannotDecide.getStatus());
        assertTrue(exTyyCannotDecide.getMessage().contains("TMY Madde 6 Görevler Ayrılığı İhlali"),
                "TYY nihai Harcama Yetkilisi olamaz mesajı içermeli");

        // 6. Üçüncü bağımsız kişi Harcama Yetkilisi olarak Adım 3'ü onaylar -> Tamamlanır
        var finalSigs = approvalWorkflowService.signCommissionStep(
                created.id(), 3, true, "Harcama birimi olarak kayıttan düşme onaylanmıştır.",
                harcamaId, harcamaName, "127.0.0.1"
        );
        assertNotNull(finalSigs);
        assertEquals(3, finalSigs.size());

        ApprovalRequest finished = approvalWorkflowService.getRequest(created.id());
        assertEquals("APPROVED", finished.status(), "3 bağımsız yetkiliyle komisyon onay süreci başarıyla tamamlanmalı");

        // Temizlik
        jdbcClient.sql("DELETE FROM approval_commission_signatures WHERE approval_request_id = :id").param("id", created.id()).update();
        jdbcClient.sql("DELETE FROM approval_requests WHERE id = :id").param("id", created.id()).update();
    }

    @Test
    @DisplayName("B5: APPROVAL_COMMISSION_SIGNATURES tablosunda simülasyon ayrımı ve signed_at >= requested_at kontrolü")
    void testB5_CommissionSignaturesBackfillAndDateCheck() {
        // 1. Tabloda IS_BACKFILL ve SIGNATURE_TYPE sütunlarının varlığı
        Integer colCount = jdbcClient.sql("""
            SELECT COUNT(*) FROM user_tab_cols
            WHERE table_name = 'APPROVAL_COMMISSION_SIGNATURES'
              AND column_name IN ('IS_BACKFILL', 'SIGNATURE_TYPE')
        """).query(Integer.class).single();
        assertEquals(2, colCount, "is_backfill ve signature_type sütunları mevcut olmalıdır");

        // 2. Geçmişteki simülasyon satırlarının is_backfill = 1 ve signature_type = 'SIMULATION' olduğunu doğrula
        Integer backfillRows = jdbcClient.sql("""
            SELECT COUNT(*) FROM approval_commission_signatures WHERE is_backfill = 1
        """).query(Integer.class).single();
        assertTrue(backfillRows >= 150, "Önceden var olan 150 taslak satır simülasyon (is_backfill=1) olarak etiketlenmiş olmalı");

        // 3. trg_commission_sig_date_check tetikleyicisi: signed_at < requested_at ise ORA-20003 fırlatır
        Long reqId = jdbcClient.sql("SELECT id FROM approval_requests FETCH FIRST 1 ROWS ONLY").query(Long.class).single();
        Timestamp reqTime = jdbcClient.sql("SELECT requested_at FROM approval_requests WHERE id = :id").param("id", reqId).query(Timestamp.class).single();

        Timestamp pastTime = Timestamp.from(reqTime.toInstant().minusSeconds(86400)); // 1 gün öncesi

        DataAccessException dateEx = assertThrows(DataAccessException.class, () -> {
            jdbcClient.sql("""
                INSERT INTO approval_commission_signatures (
                    approval_request_id, step_order, member_role, signer_name, signer_title, decision, signed_at
                ) VALUES (
                    :aid, 9, 'TEST_ROLE', 'Test Signer', 'Test Title', 'ONAYLANDI', :pastTime
                )
            """).param("aid", reqId).param("pastTime", pastTime).update();
        });
        assertTrue(dateEx.getMessage().contains("20003"), "Trigger ORA-20003 (imza tarihi talep tarihinden önce olamaz) fırlatmalı");
    }
}
