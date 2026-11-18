-- =============================================================================
-- GEBZE-EKYS V20: Kadastro Dogrulama, Vekaleten Zimmet Onayi ve Audit Imha Uyumu
-- =============================================================================

-- 1. Zimmet Tablosuna Vekaleten Onay Sütunları
ALTER TABLE asset_assignments ADD (
    acceptance_type        VARCHAR2(32 CHAR)  DEFAULT 'DIRECT' NOT NULL CONSTRAINT chk_asgn_acc_type CHECK (acceptance_type IN ('DIRECT', 'ON_BEHALF')),
    approved_on_behalf_by  VARCHAR2(180 CHAR),
    is_on_behalf           NUMBER(1)          DEFAULT 0 NOT NULL CONSTRAINT chk_asgn_on_behalf CHECK (is_on_behalf IN (0, 1)),
    on_behalf_reason       VARCHAR2(255 CHAR)
);

CREATE INDEX idx_assignments_on_behalf ON asset_assignments (is_on_behalf, acceptance_type);

-- 2. Taşınmaz Tablosuna Kadastro Doğrulama, Belge ve TÜFE Alanları
ALTER TABLE real_estates ADD (
    cadastre_status        VARCHAR2(64 CHAR)  DEFAULT 'DOGRULANMADI' NOT NULL CONSTRAINT chk_real_est_cad_stat CHECK (cadastre_status IN ('DOGRULANMADI', 'TAKBIS_BEKLIYOR', 'DOGRULANDI')),
    cadastre_verified_at   TIMESTAMP WITH TIME ZONE,
    document_file_url      VARCHAR2(255 CHAR),
    cpi_increase_rate      NUMBER(5, 2),
    last_ecrimisil_amount  NUMBER(15, 2),
    last_ecrimisil_date    DATE
);

CREATE INDEX idx_real_est_cad_stat ON real_estates (cadastre_status);

-- 3. Audit Immutability Trigger'ını KVKK Yasal Saklama Süresi İmhası ile Uyumlu Hale Getir
-- Yalnızca yetkili bağlam (SYS_CONTEXT) üzerinden kontrollü bakım silmelerine izin verilir,
-- doğrudan DML DELETE ve tüm UPDATE işlemleri kesin olarak engellenmeye devam eder.
CREATE OR REPLACE TRIGGER trg_system_audit_logs_immutable
BEFORE UPDATE OR DELETE ON system_audit_logs
FOR EACH ROW
BEGIN
    IF DELETING THEN
        IF SYS_CONTEXT('GEBZE_AUDIT_CTX', 'PURGE_AUTHORIZED') = 'TRUE' THEN
            RETURN;
        END IF;
    END IF;
    RAISE_APPLICATION_ERROR(-20001, 'Denetim günlüğü kayıtları değiştirilemez veya yetkisiz silinemez (Immutability Violation).');
END;
/
