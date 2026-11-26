-- =============================================================================
-- GEBZE BELEDİYESİ KURUMSAL VARLIK VE KAYNAK YÖNETİM SİSTEMİ (GEBZE-EKYS)
-- Oracle Database 23ai - Üretim Ortamı Kullanıcı ve Yetki Ayrıştırma Betiği
--
-- DDL Sahibi (Schema Owner)  : VARLIK_SCHEMA
-- Uygulama Kullanıcısı (DML) : VARLIK_APP_USER (En Düşük Yetki Prensibi)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ŞEMA SAHİBİ KULLANICISI (DDL OWNER)
--    Yalnızca migration (Flyway/Liquibase) ve DBA işlemleri için kullanılır.
-- -----------------------------------------------------------------------------
CREATE USER varlik_schema IDENTIFIED BY "ChangeMeVarlikSchema2026#"
    DEFAULT TABLESPACE users
    TEMPORARY TABLESPACE temp
    QUOTA UNLIMITED ON users;

GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE SEQUENCE,
      CREATE PROCEDURE, CREATE TRIGGER, CREATE SYNONYM TO varlik_schema;

-- -----------------------------------------------------------------------------
-- 2. ÇALIŞMA ZAMANI UYGULAMA KULLANICISI (RUNTIME APP USER)
--    Spring Boot uygulamasının JDBC pool bağlantısında kullanılır.
--    KESİNLİKLE DROP, ALTER, TRUNCATE VEYA DDL YETKİSİ VERİLMEZ.
-- -----------------------------------------------------------------------------
CREATE USER varlik_app_user IDENTIFIED BY "ChangeMeAppRuntime2026#"
    DEFAULT TABLESPACE users
    TEMPORARY TABLESPACE temp
    QUOTA 0M ON users; -- Doğrudan nesne oluşturamaz

GRANT CREATE SESSION TO varlik_app_user;

-- -----------------------------------------------------------------------------
-- 3. DML ROLÜ VE EN DÜŞÜK YETKİ (LEAST PRIVILEGE) ATAMASI
-- -----------------------------------------------------------------------------
CREATE ROLE varlik_runtime_dml_role;

-- Tablolar üzerinde yalnızca DML yetkileri (DROP/ALTER/TRUNCATE YOKTUR)
BEGIN
    FOR t IN (SELECT table_name FROM all_tables WHERE owner = 'VARLIK_SCHEMA') LOOP
        EXECUTE IMMEDIATE 'GRANT SELECT, INSERT, UPDATE, DELETE ON varlik_schema.' || t.table_name || ' TO varlik_runtime_dml_role';
    END LOOP;

    FOR s IN (SELECT sequence_name FROM all_sequences WHERE sequence_owner = 'VARLIK_SCHEMA') LOOP
        EXECUTE IMMEDIATE 'GRANT SELECT ON varlik_schema.' || s.sequence_name || ' TO varlik_runtime_dml_role';
    END LOOP;
END;
/

GRANT varlik_runtime_dml_role TO varlik_app_user;

-- -----------------------------------------------------------------------------
-- 4. OTOMATİK ŞEMA YÖNLENDİRME (LOGON TRIGGER)
--    varlik_app_user bağlandığında varsayılan arama şemasını varlik_schema yapar.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_set_schema_on_logon
AFTER LOGON ON varlik_app_user.SCHEMA
BEGIN
    EXECUTE IMMEDIATE 'ALTER SESSION SET CURRENT_SCHEMA = varlik_schema';
END;
/

-- -----------------------------------------------------------------------------
-- 5. GÜVENLİK VE DENETİM DOĞRULAMASI
-- -----------------------------------------------------------------------------
-- varlik_app_user kullanıcısının sistem yetkileri kontrolü:
-- Yalnızca CREATE SESSION olmalıdır. Hiçbir ANY TABLE yetkisi bulunamaz.
REVOKE ALL PRIVILEGES FROM varlik_app_user;
GRANT CREATE SESSION TO varlik_app_user;
GRANT varlik_runtime_dml_role TO varlik_app_user;

COMMENT ON USER varlik_app_user IS 'GEBZE-EKYS Spring Boot runtime DB kullanıcısı. DDL yetkisi yoktur (SELECT, INSERT, UPDATE, DELETE ile sınırlı).';
COMMENT ON USER varlik_schema IS 'GEBZE-EKYS DDL ve şema sahibi. Flyway migration ve şema yükseltmeleri bu kullanıcı ile yapılır.';
