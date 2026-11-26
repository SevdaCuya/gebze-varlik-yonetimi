-- =============================================================================
-- GEBZE-EKYS Geliştirme Ortamı Test Kalıntıları Temizleme Betiği
-- scripts/cleanup_dev_test_leakage.sql
-- NOT: Bu betik Flyway migration DEĞİLDİR, üretim şemasına dahil edilmez.
-- Sadece yerel geliştirme veritabanındaki (varlik_app) sızmış test verilerini
-- güvenli, yedekli ve geri alınabilir şekilde temizler.
-- =============================================================================

SET SERVEROUTPUT ON SIZE UNLIMITED
WHENEVER SQLERROR EXIT FAILURE ROLLBACK;

PROMPT [1/6] Yedekleme tabloları oluşturuluyor...

-- 1. ASSETS yedeği
BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE bk_test_leak_assets CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/
CREATE TABLE bk_test_leak_assets AS
SELECT * FROM assets WHERE code = 'TST-DEL-010' OR code LIKE 'TST-%' OR code LIKE 'TEST-%';

-- 2. REAL_ESTATES yedeği
BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE bk_test_leak_real_estates CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/
CREATE TABLE bk_test_leak_real_estates AS
SELECT * FROM real_estates WHERE name = 'Test Binasi' OR code LIKE 'TEST-%';

-- 3. BUILDINGS yedeği
BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE bk_test_leak_buildings CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/
CREATE TABLE bk_test_leak_buildings AS
SELECT * FROM buildings WHERE code LIKE 'TEST-%';

-- 4. DEPARTMENTS yedeği
BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE bk_test_leak_departments CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/
CREATE TABLE bk_test_leak_departments AS
SELECT * FROM departments WHERE code LIKE 'TEST-%';

-- 5. WEBHOOK_DELIVERY_LOGS yedeği
BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE bk_test_leak_webhook_logs CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/
CREATE TABLE bk_test_leak_webhook_logs AS
SELECT * FROM webhook_delivery_logs WHERE idempotency_key LIKE 'IDEMP-TST%';

PROMPT [2/6] Yedeklenen kayıt sayıları:
DECLARE
   v_cnt NUMBER;
BEGIN
   SELECT COUNT(*) INTO v_cnt FROM bk_test_leak_assets;
   DBMS_OUTPUT.PUT_LINE('Yedeklenen ASSETS kayıt sayısı: ' || v_cnt);
   SELECT COUNT(*) INTO v_cnt FROM bk_test_leak_real_estates;
   DBMS_OUTPUT.PUT_LINE('Yedeklenen REAL_ESTATES kayıt sayısı: ' || v_cnt);
   SELECT COUNT(*) INTO v_cnt FROM bk_test_leak_buildings;
   DBMS_OUTPUT.PUT_LINE('Yedeklenen BUILDINGS kayıt sayısı: ' || v_cnt);
   SELECT COUNT(*) INTO v_cnt FROM bk_test_leak_departments;
   DBMS_OUTPUT.PUT_LINE('Yedeklenen DEPARTMENTS kayıt sayısı: ' || v_cnt);
   SELECT COUNT(*) INTO v_cnt FROM bk_test_leak_webhook_logs;
   DBMS_OUTPUT.PUT_LINE('Yedeklenen WEBHOOK_LOGS kayıt sayısı: ' || v_cnt);
END;
/

PROMPT [3/6] Sızmış test kayıtları temizleniyor...

DELETE FROM webhook_delivery_logs WHERE idempotency_key LIKE 'IDEMP-TST%';
DELETE FROM assets WHERE code = 'TST-DEL-010' OR code LIKE 'TST-%' OR code LIKE 'TEST-%';
DELETE FROM real_estates WHERE name = 'Test Binasi' OR code LIKE 'TEST-%';
DELETE FROM buildings WHERE code LIKE 'TEST-%';
DELETE FROM departments WHERE code LIKE 'TEST-%';

COMMIT;

PROMPT [4/6] Temizlik tamamlandı. Kalan test kayıtları kontrol ediliyor:
DECLARE
   v_tot NUMBER := 0;
   v_cnt NUMBER;
BEGIN
   SELECT COUNT(*) INTO v_cnt FROM assets WHERE code = 'TST-DEL-010' OR code LIKE 'TST-%' OR code LIKE 'TEST-%';
   v_tot := v_tot + v_cnt;
   SELECT COUNT(*) INTO v_cnt FROM real_estates WHERE name = 'Test Binasi' OR code LIKE 'TEST-%';
   v_tot := v_tot + v_cnt;
   SELECT COUNT(*) INTO v_cnt FROM buildings WHERE code LIKE 'TEST-%';
   v_tot := v_tot + v_cnt;
   SELECT COUNT(*) INTO v_cnt FROM departments WHERE code LIKE 'TEST-%';
   v_tot := v_tot + v_cnt;
   SELECT COUNT(*) INTO v_cnt FROM webhook_delivery_logs WHERE idempotency_key LIKE 'IDEMP-TST%';
   v_tot := v_tot + v_cnt;
   
   IF v_tot = 0 THEN
      DBMS_OUTPUT.PUT_LINE('BAŞARILI: Tüm sızmış test kayıtları temizlendi (Kalan: 0).');
   ELSE
      DBMS_OUTPUT.PUT_LINE('UYARI: Temizlenemeyen kayıt var: ' || v_tot);
   END IF;
END;
/
