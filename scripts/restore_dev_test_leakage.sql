-- =============================================================================
-- GEBZE-EKYS Geliştirme Ortamı Test Kalıntıları Geri Yükleme Betiği
-- scripts/restore_dev_test_leakage.sql
-- bk_test_leak_* yedek tablolarından silinen verileri geri yükler.
-- =============================================================================

SET SERVEROUTPUT ON SIZE UNLIMITED
WHENEVER SQLERROR EXIT FAILURE ROLLBACK;

PROMPT [1/2] Yedek tablolarından geri yükleme yapılıyor...

INSERT INTO departments SELECT * FROM bk_test_leak_departments WHERE code NOT IN (SELECT code FROM departments);
INSERT INTO buildings SELECT * FROM bk_test_leak_buildings WHERE code NOT IN (SELECT code FROM buildings);
INSERT INTO real_estates SELECT * FROM bk_test_leak_real_estates WHERE id NOT IN (SELECT id FROM real_estates);
INSERT INTO assets SELECT * FROM bk_test_leak_assets WHERE id NOT IN (SELECT id FROM assets);
INSERT INTO webhook_delivery_logs SELECT * FROM bk_test_leak_webhook_logs WHERE id NOT IN (SELECT id FROM webhook_delivery_logs);

COMMIT;

PROMPT [2/2] Geri yükleme tamamlandı.
