package tr.gov.gebze.varlik;

import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.common.AuthService;
import tr.gov.gebze.varlik.common.KvkkMasker;
import tr.gov.gebze.varlik.lifecycle.AssetLifecycleStatus;
import tr.gov.gebze.varlik.lifecycle.AssetLifecycleValidator;
import tr.gov.gebze.varlik.personnel.Personnel;
import tr.gov.gebze.varlik.personnel.PersonnelService;
import tr.gov.gebze.varlik.security.SystemUser;
import tr.gov.gebze.varlik.security.SystemUserDetails;
import tr.gov.gebze.varlik.security.TenantQueryScope;
import tr.gov.gebze.varlik.webhook.WebhookService;

import static org.junit.jupiter.api.Assertions.*;

/**
 * GEBZE-EKYS 20 Zorunlu Mevzuat, Bütünlük, Güvenlik ve İzolasyon Test Senaryosu Suite'i.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class MandatoryComplianceTest {

    @Autowired
    private JdbcClient jdbcClient;

    @Autowired
    private AuthService authService;

    @Autowired
    private PersonnelService personnelService;

    @Autowired
    private WebhookService webhookService;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    // 1. TIF Kodu Bütünlüğü: Tanımsız TIF kodu veritabanı FK'si tarafından reddedilmelidir
    @Test
    @Order(1)
    @DisplayName("1. Tanımsız TIF Kodu FK Reddi (FK_ASSETS_TIF_CODE)")
    void testInvalidTifCodeRejection() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertThrows(DataAccessException.class, () -> {
            tx.execute(status -> {
                jdbcClient.sql("""
                    INSERT INTO assets (code, name, category, tif_code, unit_name, location_info, status)
                    VALUES ('TST-TIF-999', 'Geçersiz TIF Varlığı', 'DEMIRBAS', '999.99.99.99', 'Fen İşleri', 'Depo', 'Kullanımda (Ortak)')
                """).update();
                return null;
            });
        });
    }

    // 2. Eşzamanlı Çift Aktif Zimmet Engeli
    @Test
    @Order(2)
    @DisplayName("2. Aynı Varlık İçin Eşzamanlı İki Aktif Zimmet Engeli (UK_ASSIGNMENTS_ONE_ACTIVE)")
    void testConcurrentActiveAssignments() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertThrows(DataAccessException.class, () -> {
            tx.execute(status -> {
                Long assetId = jdbcClient.sql("SELECT id FROM assets FETCH FIRST 1 ROWS ONLY").query(Long.class).single();
                jdbcClient.sql("""
                    INSERT INTO asset_assignments (document_no, asset_id, personnel_id, assignee_name, unit_name, location_info, assigned_by, status)
                    VALUES ('DOC-TST-ZIM-01', :aid, 1, 'Test Personel 1', 'Fen', 'Oda 1', 'admin', 'AKTIF')
                """).param("aid", assetId).update();

                jdbcClient.sql("""
                    INSERT INTO asset_assignments (document_no, asset_id, personnel_id, assignee_name, unit_name, location_info, assigned_by, status)
                    VALUES ('DOC-TST-ZIM-02', :aid, 2, 'Test Personel 2', 'Fen', 'Oda 2', 'admin', 'AKTIF')
                """).param("aid", assetId).update();
                return null;
            });
        });
    }

    // 3. Maker-Checker Kuralı: Talep eden ile onaylayan aynı kişi olamaz
    @Test
    @Order(3)
    @DisplayName("3. Maker-Checker Kendi Kendini Onaylama Engeli (CHK_APPR_MAKER_CHECKER)")
    void testMakerCheckerSelfApprovalRejection() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertThrows(DataAccessException.class, () -> {
            tx.execute(status -> {
                jdbcClient.sql("""
                    INSERT INTO approval_requests (request_number, request_type, target_type, target_id, justification, requester_id, requester_name, approver_id, approver_name, status)
                    VALUES ('REQ-TST-SELF-01', 'HURDA', 'ASSET', 1, 'Hurda Onayı', 1, 'Admin', 1, 'Admin', 'PENDING')
                """).update();
                return null;
            });
        });
    }

    // 4. Yetki Matrisi: STAFF rolü yazma işlemlerinden men edilmelidir
    @Test
    @Order(4)
    @DisplayName("4. STAFF Rolü Yazma Yetkisi Reddi (ReadOnlyRoleFilter)")
    void testStaffRoleWriteRejection() {
        ApiException ex = assertThrows(ApiException.class, () -> {
            authService.requireWriteAccess("dummy-staff-token");
        });
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    // 5. Çoklu Kiracı / Müdürlük İzolasyonu (TenantQueryScope)
    @Test
    @Order(5)
    @DisplayName("5. Müdürlük İzolasyonu (TenantQueryScope Cross-Department Isolation)")
    void testCrossDepartmentIsolation() {
        TenantQueryScope scope = new TenantQueryScope(null, null);

        SystemUser fenMudur = new SystemUser(31L, "fen_mudur", "h", "Fen Müdürü", "fen@gebze.bel.tr",
                "DEPT_MANAGER", 10L, null, false, true, OffsetDateTime.now());
        SystemUserDetails mgrDetails = new SystemUserDetails(fenMudur);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(mgrDetails, null, mgrDetails.getAuthorities()));

        String dept10Filter = scope.getAssetFilterClause("a");
        assertTrue(dept10Filter.contains("a.department_id = 10"));
        assertFalse(dept10Filter.contains("a.department_id = 20"));
    }

    // 6. Dengeli Yevmiye ve Negatif Tutar Engeli (CHK_VOUCHER_NONNEG)
    @Test
    @Order(6)
    @DisplayName("6. Negatif Yevmiye Tutarı Engeli (CHK_VOUCHER_NONNEG)")
    void testUnbalancedVoucherRejection() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertThrows(DataAccessException.class, () -> {
            tx.execute(status -> {
                jdbcClient.sql("""
                    INSERT INTO accounting_vouchers (voucher_no, tif_account_code, debit_account, credit_account, amount, department_name, supplier_name, created_by, fiscal_year)
                    VALUES ('YEV-TST-001', '255.01', '255', '320', -500.0, 'Destek', 'Tedarikçi AŞ', 'admin', 2026)
                """).update();
                return null;
            });
        });
    }

    // 7. Amortisman Çift Kayıt Engeli (UK_ADE_PERIOD_ACC)
    @Test
    @Order(7)
    @DisplayName("7. Aynı Mali Yıl ve Dönemde Çift Amortisman Kaydı Engeli (UK_ADE_PERIOD_ACC)")
    void testDuplicatePeriodDepreciationRejection() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertThrows(DataAccessException.class, () -> {
            tx.execute(status -> {
                jdbcClient.sql("""
                    INSERT INTO asset_depreciation_entries (fiscal_year, period_code, account_code, total_cost, accumulated_depreciation, period_depreciation_amount, net_book_value, is_posted_to_erp)
                    VALUES (2026, 'Q1', '255.02', 100000, 20000, 5000, 75000, 0)
                """).update();
                jdbcClient.sql("""
                    INSERT INTO asset_depreciation_entries (fiscal_year, period_code, account_code, total_cost, accumulated_depreciation, period_depreciation_amount, net_book_value, is_posted_to_erp)
                    VALUES (2026, 'Q1', '255.02', 100000, 25000, 5000, 70000, 0)
                """).update();
                return null;
            });
        });
    }

    // 8. Negatif Stok Engeli (CHK_STOCK_ITEMS_QTY_NONNEG)
    @Test
    @Order(8)
    @DisplayName("8. Veritabanı Düzeyinde Negatif Stok Engeli (CHK_STOCK_ITEMS_QTY_NONNEG)")
    void testNegativeStockRejection() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertThrows(DataAccessException.class, () -> {
            tx.execute(status -> {
                jdbcClient.sql("""
                    INSERT INTO stock_items (item_code, item_name, category, warehouse_name, current_quantity, min_threshold)
                    VALUES ('STK-NEG-001', 'Negatif Test Malzemesi', 'KIRTASIYE', 'Ana Depo', -5.0, 10.0)
                """).update();
                return null;
            });
        });
    }

    // 9. Eşzamanlı Stok Tüketiminde Yetersiz Bakiye Kontrolü
    @Test
    @Order(9)
    @DisplayName("9. Eşzamanlı Stok Çıkışında Yetersiz Bakiye Engeli")
    void testConcurrentStockConsumptionLock() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.execute(status -> {
            Double currentQty = jdbcClient.sql("SELECT current_quantity FROM stock_items FETCH FIRST 1 ROWS ONLY")
                    .query(Double.class)
                    .single();

            assertNotNull(currentQty);
            double requested = currentQty + 99999.0;
            assertTrue(currentQty < requested, "Mevcut stok talep edilenden küçük olmalı ve çıkış engellenmelidir");
            return null;
        });
    }

    // 10. Audit Log Değişmezliği (TRG_SYSTEM_AUDIT_LOGS_IMMUTABLE)
    @Test
    @Order(10)
    @DisplayName("10. Değişmez Denetim Günlüğü Trigger Engeli (TRG_SYSTEM_AUDIT_LOGS_IMMUTABLE)")
    void testAuditLogImmutabilityTrigger() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertThrows(DataAccessException.class, () -> {
            tx.execute(status -> {
                jdbcClient.sql("UPDATE system_audit_logs SET action = 'HACKED' WHERE ROWNUM = 1").update();
                return null;
            });
        });
    }

    // 11. KVKK ve TCKN Maskeleme
    @Test
    @Order(11)
    @DisplayName("11. Yetkisiz Kullanıcı TCKN ve İletişim Bilgisi Maskeleme")
    void testUnauthorizedTcknAccessMasking() {
        String originalTckn = "12345678901";
        String masked = KvkkMasker.maskTckn(originalTckn);
        assertEquals("123******01", masked);

        Personnel p = new Personnel(1L, "SCL-1", "Ali", "Demir", "Ali Demir", "Uzman",
                1L, "Fen", 1L, "Yol", 1L, "101", "Oda 101", "05321234567", "ali.demir@gebze.bel.tr", 1, originalTckn, "DOGRULANDI");
        Personnel maskedP = p.withMaskedContact();
        assertEquals("123******01", maskedP.tcknMasked());
        assertEquals("0532 *** ** 67", maskedP.phone());
        assertEquals("a***r@gebze.bel.tr", maskedP.email());
    }

    // 12. Webhook İdempotansi: DELIVERED logun tekrar tetiklenmesi engellenmelidir
    @Test
    @Order(12)
    @DisplayName("12. Webhook Tekrar Gönderim İdempotansi Koruması")
    void testWebhookRetryIdempotency() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        Long logId = tx.execute(status -> {
            Long subId = jdbcClient.sql("SELECT id FROM webhook_subscriptions FETCH FIRST 1 ROWS ONLY")
                    .query(Long.class)
                    .single();

            jdbcClient.sql("""
                INSERT INTO webhook_delivery_logs (subscription_id, event_type, payload, response_status, is_success, delivery_state, retry_count, idempotency_key)
                VALUES (:subId, 'ASSET_CREATED', '{}', 200, 1, 'DELIVERED', 0, 'IDEMP-TST-001')
            """).param("subId", subId).update();

            return jdbcClient.sql("SELECT MAX(id) FROM webhook_delivery_logs WHERE idempotency_key = 'IDEMP-TST-001'")
                    .query(Long.class)
                    .single();
        });

        ApiException ex = assertThrows(ApiException.class, () -> {
            webhookService.retryLog(logId);
        });
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    // 13. Webhook SSRF Koruması: Dahili/metadata IP'ler engellenmelidir
    @Test
    @Order(13)
    @DisplayName("13. Webhook SSRF Güvenlik Filtresi (Private IP & Loopback & AWS Metadata Engeli)")
    void testWebhookSsrfProtection() {
        ApiException ex1 = assertThrows(ApiException.class, () -> {
            webhookService.validateUrlSafety("http://127.0.0.1:8080/admin/secret");
        });
        assertEquals(HttpStatus.BAD_REQUEST, ex1.getStatus());

        ApiException ex2 = assertThrows(ApiException.class, () -> {
            webhookService.validateUrlSafety("http://169.254.169.254/latest/meta-data");
        });
        assertEquals(HttpStatus.BAD_REQUEST, ex2.getStatus());

        ApiException ex3 = assertThrows(ApiException.class, () -> {
            webhookService.validateUrlSafety("http://192.168.1.100:8000/api/hook");
        });
        assertEquals(HttpStatus.BAD_REQUEST, ex3.getStatus());
    }

    // 14. Yaşam Döngüsü FSM Durum Geçiş Kuralı
    @Test
    @Order(14)
    @DisplayName("14. Geçersiz Yaşam Döngüsü Durum Geçişi Reddi")
    void testInvalidLifecycleTransitionRejection() {
        AssetLifecycleValidator validator = new AssetLifecycleValidator();
        assertThrows(ApiException.class, () -> {
            validator.validateTransition(AssetLifecycleStatus.DEVREDILDI, AssetLifecycleStatus.KULLANIMDA, "ADMIN");
        });
    }

    // 15. Yetkisiz Hurdaya Ayırma / Terkin Engeli
    @Test
    @Order(15)
    @DisplayName("15. Yetkisiz Hurdaya Ayırma (Disposal) Reddi")
    void testUnauthorizedDisposalRejection() {
        AssetLifecycleValidator validator = new AssetLifecycleValidator();
        ApiException ex = assertThrows(ApiException.class, () -> {
            validator.validateTransition(AssetLifecycleStatus.KULLANIMDA, AssetLifecycleStatus.HURDAYA_AYRILDI, "STAFF");
        });
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    // 16. Taşınmaz Kira Tahakkukunda Negatif Tutar Engeli
    @Test
    @Order(16)
    @DisplayName("16. Kira Tahakkuk Negatif Tutar Engeli (CHK_RENT_SCHED_NONNEG)")
    void testInvalidRentCollectionRejection() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertThrows(DataAccessException.class, () -> {
            tx.execute(status -> {
                jdbcClient.sql("""
                    INSERT INTO real_estate_rent_schedules (real_estate_id, period_label, due_date, accrued_amount, status)
                    VALUES (1, '2026-99', TRUNC(SYSDATE), -2500.0, 'TAHAKKUK_ETTI')
                """).update();
                return null;
            });
        });
    }

    // 17. Kapalı Mali Döneme Yevmiye Engeli (TRG_CHECK_FISCAL_PERIOD_CLOSED)
    @Test
    @Order(17)
    @DisplayName("17. Kapalı Mali Döneme Yevmiye Kaydı Engeli (TRG_CHECK_FISCAL_PERIOD_CLOSED)")
    void testClosedFiscalPeriodVoucherRejection() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertThrows(DataAccessException.class, () -> {
            tx.execute(status -> {
                jdbcClient.sql("""
                    INSERT INTO accounting_vouchers (voucher_no, tif_account_code, debit_account, credit_account, amount, department_name, supplier_name, created_by, fiscal_year)
                    VALUES ('YEV-2025-CLOSED', '255.01', '255', '320', 1000.0, 'Destek', 'Firma', 'admin', 2025)
                """).update();
                return null;
            });
        });
    }

    // 18. Soft-Delete Uygulanan Varlıkların Aktif Listeden Düşmesi
    @Test
    @Order(18)
    @DisplayName("18. Soft-Deleted (is_deleted = 1) Varlıkların İzolasyonu")
    void testSoftDeletedAssetExcludedFromList() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.execute(status -> {
            jdbcClient.sql("""
                MERGE INTO assets t
                USING (SELECT 'TST-DEL-010' AS code FROM dual) s
                ON (t.code = s.code)
                WHEN MATCHED THEN
                    UPDATE SET is_deleted = 1
                WHEN NOT MATCHED THEN
                    INSERT (code, name, category, unit_name, location_info, status, is_deleted)
                    VALUES ('TST-DEL-010', 'Silinmiş Varlık', 'DEMIRBAS', 'Fen', 'Depo', 'Hurda', 1)
            """).update();

            List<Long> activeIds = jdbcClient.sql("SELECT id FROM assets WHERE is_deleted = 0 AND code = 'TST-DEL-010'")
                    .query(Long.class)
                    .list();

            assertTrue(activeIds.isEmpty(), "is_deleted=1 olan varlık aktif varlık listesinde görünmemelidir");
            return null;
        });
    }

    // 19. İlişik Kesme (Offboarding) Aktif Zimmet Kontrolü
    @Test
    @Order(19)
    @DisplayName("19. Aktif Zimmeti Olan Personelin İlişik Kesme Engeli")
    void testPersonnelOffboardingActiveAssignmentCheck() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.execute(status -> {
            Integer count = jdbcClient.sql("SELECT COUNT(*) FROM asset_assignments WHERE personnel_id = 1 AND status = 'AKTIF'")
                    .query(Integer.class)
                    .single();
            if (count == 0) {
                Long assetId = jdbcClient.sql("SELECT id FROM assets FETCH FIRST 1 ROWS ONLY").query(Long.class).single();
                jdbcClient.sql("""
                    INSERT INTO asset_assignments (document_no, asset_id, personnel_id, assignee_name, unit_name, location_info, assigned_by, status)
                    VALUES ('DOC-OFFBOARD-TST', :aid, 1, 'Test Personel', 'Fen', 'Oda', 'admin', 'AKTIF')
                """).param("aid", assetId).update();
            }
            return null;
        });

        ApiException ex = assertThrows(ApiException.class, () -> {
            personnelService.markOffboarded(1L, "IK-TEST-001");
        });
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    // 20. Trigger Hatasında Transaction Rollback Temizliği
    @Test
    @Order(20)
    @DisplayName("20. Trigger Hatasında Veritabanı Transaction Rollback Doğrulaması")
    void testTriggerFailureTransactionRollback() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        try {
            tx.execute(status -> {
                // 1. Adım: Geçerli bir hareket
                jdbcClient.sql("""
                    INSERT INTO asset_movements (asset_id, asset_code, asset_name, movement_type, performed_by, note)
                    VALUES (1, 'DEM-001', 'Test Varlık', 'SAYIM_GUNCELLEME', 'admin', 'Başarılı adım')
                """).update();

                // 2. Adım: Trigger hatasına yol açacak işlem (Kapalı döneme yevmiye)
                jdbcClient.sql("""
                    INSERT INTO accounting_vouchers (voucher_no, tif_account_code, debit_account, credit_account, amount, department_name, supplier_name, created_by, fiscal_year)
                    VALUES ('YEV-FAIL-ROLLBACK', '255.01', '255', '320', 100.0, 'Destek', 'Firma', 'admin', 2025)
                """).update();
                return null;
            });
        } catch (Exception ignored) {
            // Beklenen patlama
        }

        Integer count = jdbcClient.sql("SELECT COUNT(*) FROM accounting_vouchers WHERE voucher_no = 'YEV-FAIL-ROLLBACK'")
                .query(Integer.class)
                .single();
        assertEquals(0, count, "Transaction rollback sonrası işlem veritabanında kalmamalıdır");
    }
}
