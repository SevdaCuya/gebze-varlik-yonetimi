-- ============================================================================
-- V32__security_and_integration_hardening.sql
-- FAZ D: Güvenlik ve Entegrasyon Sertleştirme:
-- Kriptografik Denetim İzi Segmentasyonu (16 Sharded Hash Chain Heads)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- D4: SYSTEM_AUDIT_LOGS Tablosuna chain_segment Alanı ve İndeks
-- ----------------------------------------------------------------------------
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE system_audit_logs ADD (chain_segment NUMBER(3) DEFAULT 1 NOT NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'CREATE INDEX idx_sal_segment_id ON system_audit_logs(chain_segment, id)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 AND SQLCODE != -1408 THEN RAISE; END IF;
END;
/

COMMENT ON COLUMN system_audit_logs.chain_segment IS 'Eşzamanlı yazmada kilitlenmeyi önleyen paralel kriptografik hash zinciri segment numarası (1..16).';

-- ----------------------------------------------------------------------------
-- D4: AUDIT_LOG_CHAIN_HEAD Tablosunda ID Kolonunu Genişletme ve 16 Paralel Segment Başlığı Ekleme
-- ----------------------------------------------------------------------------
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE audit_log_chain_head MODIFY (id NUMBER(4))';
EXCEPTION
    WHEN OTHERS THEN
        NULL;
END;
/

BEGIN
    FOR i IN 1..16 LOOP
        MERGE INTO audit_log_chain_head t
        USING (SELECT i AS id FROM dual) s
        ON (t.id = s.id)
        WHEN NOT MATCHED THEN
            INSERT (id, last_hash, updated_at)
            VALUES (
                i,
                LOWER(RAWTOHEX(STANDARD_HASH('GEBZE_EKYS_SEGMENT_GENESIS_' || TO_CHAR(i), 'SHA256'))),
                CURRENT_TIMESTAMP
            );
    END LOOP;
END;
/

-- ----------------------------------------------------------------------------
-- D4: TRG_SYSTEM_AUDIT_LOGS_HASH_CHAIN Segmentasyon Destekli Tetikleyici
-- ----------------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_system_audit_logs_hash_chain
BEFORE INSERT ON system_audit_logs
FOR EACH ROW
DECLARE
    v_seg NUMBER(3);
    v_prev VARCHAR2(64);
    v_curr VARCHAR2(64);
BEGIN
    -- 16 paralel segment arasından oturum ve eylem tipine göre segment seçimi (tek satır kilitlenmesini engeller)
    SELECT MOD(ORA_HASH(SYS_CONTEXT('USERENV', 'SESSIONID') || ':' || NVL(:NEW.action_type, 'AUDIT')), 16) + 1 INTO v_seg FROM dual;

    BEGIN
        SELECT last_hash INTO v_prev
        FROM audit_log_chain_head
        WHERE id = v_seg
        FOR UPDATE;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            v_prev := '0000000000000000000000000000000000000000000000000000000000000000';
    END;

    SELECT LOWER(RAWTOHEX(STANDARD_HASH(
        NVL(v_prev, 'GENESIS') || ':' ||
        TO_CHAR(v_seg) || ':' ||
        NVL(:NEW.action_type, '-') || ':' ||
        NVL(:NEW.entity_type, '-') || ':' ||
        NVL(:NEW.entity_id, '-') || ':' ||
        NVL(:NEW.actor_username, '-') || ':' ||
        TO_CHAR(SYSTIMESTAMP, 'YYYYMMDDHH24MISSFF6'),
        'SHA256'
    ))) INTO v_curr FROM dual;

    :NEW.chain_segment := v_seg;
    :NEW.prev_hash := v_prev;
    :NEW.entry_hash := v_curr;

    UPDATE audit_log_chain_head
    SET last_hash = v_curr, updated_at = CURRENT_TIMESTAMP
    WHERE id = v_seg;
EXCEPTION
    WHEN OTHERS THEN
        :NEW.chain_segment := 1;
        :NEW.prev_hash := '0000000000000000000000000000000000000000000000000000000000000000';
        SELECT LOWER(RAWTOHEX(STANDARD_HASH(NVL(:NEW.action_type, '-'), 'SHA256'))) INTO :NEW.entry_hash FROM dual;
END;
/
