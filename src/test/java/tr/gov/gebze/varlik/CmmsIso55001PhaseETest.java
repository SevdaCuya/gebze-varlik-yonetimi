package tr.gov.gebze.varlik;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.movement.MaintenanceCompleteRequest;
import tr.gov.gebze.varlik.movement.MaintenanceRecord;
import tr.gov.gebze.varlik.movement.MaintenanceSchedulerService;
import tr.gov.gebze.varlik.movement.MaintenanceService;
import tr.gov.gebze.varlik.security.SystemUserDetails;
import tr.gov.gebze.varlik.urban.UrbanCbsController;

/**
 * FAZ E: CMMS ve ISO 55001 Derinliği Otomatik Doğrulama Testleri
 * E1: Periyodik bakım planları (PM) otomatik iş emri üretimi (DATE / KM / HOUR)
 * E2: Arıza kodları (FAULT_CODES) ve bakım tamamlandığında ambar FIFO parti (STOCK_LOTS) düşümü
 * E3: CBS WGS84 dinamik bounding box kontrolü (SYSTEM_SETTINGS parametrik BBOX)
 */
@SpringBootTest
@ActiveProfiles("test")
class CmmsIso55001PhaseETest {

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private MaintenanceSchedulerService schedulerService;

    @Autowired
    private MaintenanceService maintenanceService;

    @Autowired
    private UrbanCbsController urbanCbsController;

    @BeforeEach
    void setupAuth() {
        tr.gov.gebze.varlik.security.SystemUser user = new tr.gov.gebze.varlik.security.SystemUser(
                1L, "admin", "pass", "Sistem Yöneticisi", "admin@gebze.bel.tr",
                "ADMIN", 1L, null, false, true, null
        );
        SystemUserDetails adminDetails = new SystemUserDetails(user);
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                adminDetails, null, adminDetails.getAuthorities()
        );
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    @AfterEach
    void tearDownAuth() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("E1: Periyodik bakım (PM) planından vadesi dolduğunda otomatik iş emri üretimi ve tekrar engeli")
    @Transactional
    void testE1_AssetMaintenancePlansAutomaticWorkOrderGeneration() {
        String testAssetCode = "TEST-E1-ASSET-" + System.currentTimeMillis();
        String barcode = "BAR-E1-" + (System.currentTimeMillis() % 100000);
        jdbcClient.sql("""
            INSERT INTO assets (
                code, barcode, name, category, tif_code,
                acquisition_date, acquisition_cost, estimated_value, accumulated_depreciation,
                net_book_value, unit_name, location_info, status, lifecycle_status,
                is_active, is_deleted, updated_at
            ) VALUES (
                :code, :barcode, 'PM Test İş Makinesi', 'Taşıt', '254.01.01.01',
                DATE '2026-01-10', 500000.00, 500000.00, 0.00,
                500000.00, 'Fen İşleri', 'Garaj', 'Kullanımda (Ortak)', 'KULLANIMDA',
                1, 0, CURRENT_TIMESTAMP
            )
        """).param("code", testAssetCode).param("barcode", barcode).update();

        Long assetId = jdbcClient.sql("SELECT id FROM assets WHERE code = ?").param(1, testAssetCode).query(Long.class).single();

        String planCode = "PM-TEST-" + System.currentTimeMillis();
        jdbcClient.sql("""
            INSERT INTO asset_maintenance_plans (
                plan_code, plan_name, asset_id, maintenance_type,
                trigger_type, interval_days, next_due_date, is_active
            ) VALUES (
                :pcode, '6 Aylık Hidrolik ve Motor Bakımı', :aid, 'Periyodik Bakım',
                'DATE', 180, CURRENT_DATE - 1, 1
            )
        """).param("pcode", planCode).param("aid", assetId).update();

        Long planId = jdbcClient.sql("SELECT id FROM asset_maintenance_plans WHERE plan_code = ?").param(1, planCode).query(Long.class).single();

        // 1. PM Scheduler çalıştırıldığında vadesi geçmiş plan için iş emri üretilmeli
        int generated = schedulerService.checkAndGenerateDueWorkOrders();
        assertTrue(generated >= 1, "Vadesi dolan bakım planı için en az 1 iş emri üretilmelidir, üretilen: " + generated);

        // 2. Üretilen iş emrini doğrula
        var orders = jdbcClient.sql("""
            SELECT id, order_no, status, issue_description, plan_id
            FROM asset_maintenances
            WHERE asset_id = :aid AND plan_id = :pid
        """).param("aid", assetId).param("pid", planId).query().listOfRows();

        assertFalse(orders.isEmpty(), "asset_maintenances tablosunda iş emri kaydı oluşmalıdır");
        Object statusVal = orders.get(0).get("STATUS") != null ? orders.get(0).get("STATUS") : orders.get(0).get("status");
        Object descVal = orders.get(0).get("ISSUE_DESCRIPTION") != null ? orders.get(0).get("ISSUE_DESCRIPTION") : orders.get(0).get("issue_description");

        assertEquals("PLANLANDI", statusVal);
        assertTrue(descVal != null && descVal.toString().contains("Otomatik PM İş Emri"));

        // 3. Planın vadesi ileri bir tarihe ötelenmiş olmalıdır
        String nextDueDateStr = jdbcClient.sql("SELECT TO_CHAR(next_due_date, 'YYYY-MM-DD') FROM asset_maintenance_plans WHERE id = ?")
                .param(1, planId).query(String.class).single();
        assertNotNull(nextDueDateStr);
        LocalDate nextDueDate = LocalDate.parse(nextDueDateStr);
        assertTrue(nextDueDate.isAfter(LocalDate.now()), "Yeni bakım vadesi gelecekte bir tarih olmalıdır: " + nextDueDate);

        // 4. Tekrar çalıştırıldığında açık iş emri varken yeni mükerrer iş emri üretilmemeli
        int rerunGenerated = schedulerService.checkAndGenerateDueWorkOrders();
        assertEquals(0, rerunGenerated, "Açık iş emri varken aynı plan için mükerrer iş emri üretilmemelidir");
    }

    @Test
    @DisplayName("E2: Bakım tamamlandığında (TAMAMLANDI) arıza kodu kaydı ve ambardan FIFO parti düşümü")
    @Transactional
    void testE2_MaintenanceCompletionSparePartsFifoStockDeductionAndFaultCodes() {
        // 1. Test stoğu ve partisi oluştur
        String itemCode = "STK-TEST-" + System.currentTimeMillis();
        jdbcClient.sql("""
            INSERT INTO stock_items (
                item_code, item_name, category, warehouse_name,
                building_id, department_id, current_quantity, min_threshold,
                unit, unit_price, status, last_restocked_at, is_deleted,
                valuation_method, weighted_avg_cost
            ) VALUES (
                :code, 'Hidrolik Filtre Kartuşu', 'Yedek Parça', 'Merkez Kademe Ambarı',
                1, 1, 20.00, 5.00,
                'Adet', 150.00, 'NORMAL', CURRENT_TIMESTAMP, 0,
                'FIFO', 150.00
            )
        """).param("code", itemCode).update();

        Long stockId = jdbcClient.sql("SELECT id FROM stock_items WHERE item_code = ?").param(1, itemCode).query(Long.class).single();

        String lotNo = "LOT-TEST-" + System.currentTimeMillis();
        jdbcClient.sql("""
            INSERT INTO stock_lots (
                stock_item_id, lot_no, tif_no, received_qty, remaining_qty, unit_cost
            ) VALUES (
                :sid, :lot, 'TIF-150-TEST', 20.00, 20.00, 150.00
            )
        """).param("sid", stockId).param("lot", lotNo).update();

        // 2. Bakım iş emri oluştur
        String testAssetCode = "TEST-E2-ASSET-" + System.currentTimeMillis();
        String barcode = "BAR-E2-" + (System.currentTimeMillis() % 100000);
        jdbcClient.sql("""
            INSERT INTO assets (
                code, barcode, name, category, tif_code,
                acquisition_date, acquisition_cost, estimated_value, accumulated_depreciation,
                net_book_value, unit_name, location_info, status, lifecycle_status,
                is_active, is_deleted, updated_at
            ) VALUES (
                :code, :barcode, 'Filtre Değişimi Aracı', 'Taşıt', '254.01.01.01',
                DATE '2026-02-15', 250000.00, 250000.00, 0.00,
                250000.00, 'Fen İşleri', 'Atölye', 'Bakımda', 'BAKIMDA',
                1, 0, CURRENT_TIMESTAMP
            )
        """).param("code", testAssetCode).param("barcode", barcode).update();

        Long assetId = jdbcClient.sql("SELECT id FROM assets WHERE code = ?").param(1, testAssetCode).query(Long.class).single();
        String orderNo = "GBZ-TEST-BKM-" + (System.currentTimeMillis() % 100000);

        jdbcClient.sql("""
            INSERT INTO asset_maintenances (
                order_no, asset_id, maintenance_type, priority,
                issue_description, status, started_at, created_by,
                labor_hours, spare_part_qty
            ) VALUES (
                :ord, :aid, 'Arıza Onarım', 'Normal',
                'Hidrolik filtre basınç uyarısı', 'DEVAM_EDIYOR', CURRENT_TIMESTAMP, 'TEST_ADMIN',
                2.0, 0.0
            )
        """).param("ord", orderNo).param("aid", assetId).update();

        Long maintId = jdbcClient.sql("SELECT id FROM asset_maintenances WHERE order_no = ?").param(1, orderNo).query(Long.class).single();

        // 3. Bakımı parça tüketimi ve arıza kodu ile tamamla (4 adet filtre tüketimi)
        MaintenanceCompleteRequest completeReq = new MaintenanceCompleteRequest(
                "Kullanımda (Ortak)", "Çok İyi", "Merkez Kademe", 600.00,
                "Hidrolik filtreler yenisiyle değiştirildi, sistem basıncı normale döndü.",
                stockId, 4.00, "HID-01", "Filtre tıkanması ve partikül birikimi"
        );

        MaintenanceRecord completed = maintenanceService.completeMaintenance(maintId, completeReq, "Usta Teknisyen");
        assertNotNull(completed);
        assertEquals("TAMAMLANDI", completed.status());

        // 4. Stok düşümünü doğrula (20 - 4 = 16)
        Double remainingStockQty = jdbcClient.sql("SELECT current_quantity FROM stock_items WHERE id = ?")
                .param(1, stockId).query(Double.class).single();
        assertEquals(16.00, remainingStockQty, 0.01, "Stok ana kartındaki miktar 16'ya düşmelidir");

        // 5. FIFO parti düşümünü doğrula (20 - 4 = 16)
        Double remainingLotQty = jdbcClient.sql("SELECT remaining_qty FROM stock_lots WHERE stock_item_id = ?")
                .param(1, stockId).query(Double.class).single();
        assertEquals(16.00, remainingLotQty, 0.01, "Stok partisindeki (stock_lots) kalan miktar 16'ya düşmelidir");

        // 6. Arıza kodu ve parça kaydının asset_maintenances üzerine işlendiğini doğrula
        var maintRow = jdbcClient.sql("SELECT spare_part_stock_id, spare_part_qty, failure_code, root_cause FROM asset_maintenances WHERE id = ?")
                .param(1, maintId).query().singleRow();
        Object partStockObj = maintRow.get("SPARE_PART_STOCK_ID") != null ? maintRow.get("SPARE_PART_STOCK_ID") : maintRow.get("spare_part_stock_id");
        Object partQtyObj = maintRow.get("SPARE_PART_QTY") != null ? maintRow.get("SPARE_PART_QTY") : maintRow.get("spare_part_qty");
        Object failCodeObj = maintRow.get("FAILURE_CODE") != null ? maintRow.get("FAILURE_CODE") : maintRow.get("failure_code");

        assertNotNull(partStockObj, "Yedek parça ID kaydedilmiş olmalıdır");
        assertEquals(stockId, ((Number) partStockObj).longValue());
        assertEquals(4.00, ((Number) partQtyObj).doubleValue(), 0.01);
        assertEquals("HID-01", failCodeObj);
    }

    @Test
    @DisplayName("E3: CBS WGS84 dinamik bounding box kontrolü (Gebze dışı koordinat engeli ve dinamik kural)")
    void testE3_DynamicWgs84BoundingBoxValidation() {
        // 1. Gebze dışındaki koordinat (Örn: Ankara Kızılay - Enlem: 39.9200, Boylam: 32.8540) engellenmeli
        ApiException exOutside = assertThrows(ApiException.class, () -> {
            urbanCbsController.validateCoordinatesWithinBbox(39.9200, 32.8540);
        });
        assertTrue(exOutside.getMessage().contains("Gebze ilçe sınırları"), "Gebze dışı koordinat engellenmelidir: " + exOutside.getMessage());

        // 2. Gebze içindeki geçerli koordinat (Örn: Gebze Meydanı - Enlem: 40.8025, Boylam: 29.4310) geçerli sayılmalı
        assertDoesNotThrow(() -> {
            urbanCbsController.validateCoordinatesWithinBbox(40.8025, 29.4310);
        }, "Gebze içi geçerli koordinat onaylanmalıdır");

        // 3. createUrbanAsset API çağrısında koordinat dışı gönderim testi (admin oturumu ile)
        ApiException exApi = assertThrows(ApiException.class, () -> {
            urbanCbsController.createUrbanAsset("dummy-token", Map.of(
                    "name", "Gebze Dışı Geçersiz Park Bankı",
                    "latitude", 38.0000,
                    "longitude", 35.0000
            ));
        });
        assertTrue(exApi.getMessage().contains("Gebze ilçe sınırları"), "API üzerinden Gebze dışı varlık eklenemez: " + exApi.getMessage());
    }
}
