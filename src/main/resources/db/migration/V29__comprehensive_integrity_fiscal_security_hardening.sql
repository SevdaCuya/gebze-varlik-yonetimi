-- ============================================================================
-- GEBZE BELEDİYESİ KURUMSAL VARLIK VE KAYNAK YÖNETİM SİSTEMİ (GEBZE-EKYS)
-- Flyway Migration V29: Comprehensive Integrity, Fiscal Period, Security & CMMS Hardening
-- Veri Bütünlüğü, Kapalı Mali Dönem, Negatif Stok/Maliyet Önleme,
-- WGS84 Koordinat Kısıtları, Webhook DLQ & İdempotency ve Personel İlişik Kesme
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. MALİ DÖNEM YÖNETİMİ & DÖNEM KAPATMA (FISCAL_PERIODS)
-- Kapalı döneme muhasebe fişi (ACCOUNTING_VOUCHERS) veya amortisman kaydı girilemez
-- ----------------------------------------------------------------------------
DECLARE
    v_cnt NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_cnt FROM user_tables WHERE table_name = 'FISCAL_PERIODS';
    IF v_cnt = 0 THEN
        EXECUTE IMMEDIATE '
            CREATE TABLE fiscal_periods (
                fiscal_year     NUMBER(4) NOT NULL,
                period_code     VARCHAR2(20) NOT NULL,
                period_title    VARCHAR2(100) NOT NULL,
                start_date      DATE NOT NULL,
                end_date        DATE NOT NULL,
                is_closed       NUMBER(1) DEFAULT 0 NOT NULL,
                closed_at       TIMESTAMP WITH TIME ZONE,
                closed_by       VARCHAR2(100),
                close_notes     VARCHAR2(500),
                created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
                CONSTRAINT pk_fiscal_periods PRIMARY KEY (fiscal_year, period_code),
                CONSTRAINT chk_fp_closed_bool CHECK (is_closed IN (0, 1))
            )
        ';
    END IF;
END;
/

-- İlk Dönem Kayıtları (2025 Yılı Kapanmış, 2026 Dönemleri Açık)
MERGE INTO fiscal_periods t
USING (
    SELECT 2025 AS fiscal_year, '2025-YILSONU' AS period_code, '2025 Mali Yılı Kesin Hesap ve Kapanış' AS period_title,
           TO_DATE('2025-01-01', 'YYYY-MM-DD') AS start_date, TO_DATE('2025-12-31', 'YYYY-MM-DD') AS end_date,
           1 AS is_closed, TO_TIMESTAMP_TZ('2026-01-15 17:00:00 +03:00', 'YYYY-MM-DD HH24:MI:SS TZH:TZM') AS closed_at,
           'Mali Hizmetler Müdürü' AS closed_by,
           '2025 yılı Sayıştay ve İdare Taşınır Kesin Hesabı onaylanarak dönem kapatılmıştır.' AS close_notes
    FROM dual
) s ON (t.fiscal_year = s.fiscal_year AND t.period_code = s.period_code)
WHEN NOT MATCHED THEN
    INSERT (fiscal_year, period_code, period_title, start_date, end_date, is_closed, closed_at, closed_by, close_notes)
    VALUES (s.fiscal_year, s.period_code, s.period_title, s.start_date, s.end_date, s.is_closed, s.closed_at, s.closed_by, s.close_notes);

MERGE INTO fiscal_periods t
USING (
    SELECT 2026 AS fiscal_year, '2026-Q1' AS period_code, '2026 1. Çeyrek Mali Dönem' AS period_title,
           TO_DATE('2026-01-01', 'YYYY-MM-DD') AS start_date, TO_DATE('2026-03-31', 'YYYY-MM-DD') AS end_date,
           0 AS is_closed FROM dual
) s ON (t.fiscal_year = s.fiscal_year AND t.period_code = s.period_code)
WHEN NOT MATCHED THEN
    INSERT (fiscal_year, period_code, period_title, start_date, end_date, is_closed)
    VALUES (s.fiscal_year, s.period_code, s.period_title, s.start_date, s.end_date, s.is_closed);

MERGE INTO fiscal_periods t
USING (
    SELECT 2026 AS fiscal_year, '2026-Q2' AS period_code, '2026 2. Çeyrek Mali Dönem' AS period_title,
           TO_DATE('2026-04-01', 'YYYY-MM-DD') AS start_date, TO_DATE('2026-06-30', 'YYYY-MM-DD') AS end_date,
           0 AS is_closed FROM dual
) s ON (t.fiscal_year = s.fiscal_year AND t.period_code = s.period_code)
WHEN NOT MATCHED THEN
    INSERT (fiscal_year, period_code, period_title, start_date, end_date, is_closed)
    VALUES (s.fiscal_year, s.period_code, s.period_title, s.start_date, s.end_date, s.is_closed);

MERGE INTO fiscal_periods t
USING (
    SELECT 2026 AS fiscal_year, '2026-Q3' AS period_code, '2026 3. Çeyrek Mali Dönem' AS period_title,
           TO_DATE('2026-07-01', 'YYYY-MM-DD') AS start_date, TO_DATE('2026-09-30', 'YYYY-MM-DD') AS end_date,
           0 AS is_closed FROM dual
) s ON (t.fiscal_year = s.fiscal_year AND t.period_code = s.period_code)
WHEN NOT MATCHED THEN
    INSERT (fiscal_year, period_code, period_title, start_date, end_date, is_closed)
    VALUES (s.fiscal_year, s.period_code, s.period_title, s.start_date, s.end_date, s.is_closed);

MERGE INTO fiscal_periods t
USING (
    SELECT 2026 AS fiscal_year, '2026-Q4' AS period_code, '2026 4. Çeyrek Cari Mali Dönem' AS period_title,
           TO_DATE('2026-10-01', 'YYYY-MM-DD') AS start_date, TO_DATE('2026-12-31', 'YYYY-MM-DD') AS end_date,
           0 AS is_closed FROM dual
) s ON (t.fiscal_year = s.fiscal_year AND t.period_code = s.period_code)
WHEN NOT MATCHED THEN
    INSERT (fiscal_year, period_code, period_title, start_date, end_date, is_closed)
    VALUES (s.fiscal_year, s.period_code, s.period_title, s.start_date, s.end_date, s.is_closed);

-- ----------------------------------------------------------------------------
-- 2. VERİ BÜTÜNLÜĞÜ VE KISITLAR (CONSTRAINTS) - İDEMPOTENT
-- ----------------------------------------------------------------------------
DECLARE
    PROCEDURE add_constraint_safe(p_sql VARCHAR2) IS
    BEGIN
        EXECUTE IMMEDIATE p_sql;
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLCODE NOT IN (-2260, -2261, -2264, -2275) THEN
                RAISE;
            END IF;
    END;
BEGIN
    -- 2.1 Ambar & Stok: Negatif stok engelleme
    add_constraint_safe('ALTER TABLE stock_items ADD CONSTRAINT chk_stock_items_qty_nonneg CHECK (current_quantity >= 0)');
    add_constraint_safe('ALTER TABLE stock_lots ADD CONSTRAINT chk_stock_lots_remain_nonneg CHECK (remaining_qty >= 0)');

    -- 2.2 Muhasebe Fişleri: Parasal tutarların negatif olmaması
    add_constraint_safe('ALTER TABLE accounting_vouchers ADD CONSTRAINT chk_voucher_nonneg CHECK (amount >= 0 AND vat_amount >= 0 AND stamp_tax_amount >= 0)');

    -- 2.3 Kira Tahakkukları: Negatif bedel olmaması
    add_constraint_safe('ALTER TABLE real_estate_rent_schedules ADD CONSTRAINT chk_rent_sched_nonneg CHECK (accrued_amount >= 0 AND collected_amount >= 0 AND late_fee_amount >= 0)');

    -- 2.4 Varlıklar: Negatif maliyet, amortisman ve defter değeri engelleme
    add_constraint_safe('ALTER TABLE assets ADD CONSTRAINT chk_assets_nonneg_costs CHECK (acquisition_cost >= 0 AND accumulated_depreciation >= 0 AND net_book_value >= 0)');

    -- 2.5 Kent Altyapı Varlıkları: WGS84 Coğrafi Koordinat Aralık Kısıtı
    add_constraint_safe('ALTER TABLE urban_infrastructure_assets ADD CONSTRAINT chk_urban_wgs84 CHECK (latitude BETWEEN -90.0 AND 90.0 AND longitude BETWEEN -180.0 AND 180.0)');
END;
/

-- ----------------------------------------------------------------------------
-- 3. WEBHOOK GÜVENLİĞİ: İDEMPOTENCY, DEAD LETTER QUEUE (DLQ) VE SSRF KORUMASI
-- ----------------------------------------------------------------------------
DECLARE
    PROCEDURE add_column_safe(p_table VARCHAR2, p_col VARCHAR2, p_type VARCHAR2) IS
        v_cnt NUMBER;
    BEGIN
        SELECT COUNT(*) INTO v_cnt FROM user_tab_columns WHERE table_name = UPPER(p_table) AND column_name = UPPER(p_col);
        IF v_cnt = 0 THEN
            EXECUTE IMMEDIATE 'ALTER TABLE ' || p_table || ' ADD (' || p_col || ' ' || p_type || ')';
        END IF;
    END;
BEGIN
    add_column_safe('webhook_delivery_logs', 'idempotency_key', 'VARCHAR2(100)');
    add_column_safe('webhook_delivery_logs', 'is_dead_letter', 'NUMBER(1) DEFAULT 0 NOT NULL');
    add_column_safe('webhook_delivery_logs', 'error_category', 'VARCHAR2(50)');

    add_column_safe('webhook_subscriptions', 'is_ssrf_safe', 'NUMBER(1) DEFAULT 1 NOT NULL');
    add_column_safe('webhook_subscriptions', 'ip_allowlist', 'VARCHAR2(500)');

    -- 4. PERSONEL İLİŞİK KESME VE OFFBOARDING (TERMINATION) ALANLARI
    add_column_safe('personnel', 'employment_status', 'VARCHAR2(30) DEFAULT ''AKTIF'' NOT NULL');
    add_column_safe('personnel', 'termination_clearance_no', 'VARCHAR2(50)');
    add_column_safe('personnel', 'terminated_at', 'TIMESTAMP WITH TIME ZONE');
END;
/

DECLARE
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE personnel ADD CONSTRAINT chk_personnel_emp_status CHECK (employment_status IN (''AKTIF'', ''GECICI_GOREVDE'', ''AYRILDI_ILISIK_KESILDI'', ''EMEKLI'', ''VEFAT''))';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-2260, -2261, -2264, -2275) THEN
            RAISE;
        END IF;
END;
/

-- ----------------------------------------------------------------------------
-- 5. TETİKLEYİCİ: KAPALI MALİ DÖNEME FİŞ GİRİŞİNİ VE DEĞİŞİKLİĞİ ENGELLEME
-- ----------------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_check_fiscal_period_closed
BEFORE INSERT OR UPDATE OR DELETE ON accounting_vouchers
FOR EACH ROW
DECLARE
    v_year NUMBER(4);
    v_closed NUMBER(1) := 0;
BEGIN
    IF INSERTING OR UPDATING THEN
        v_year := EXTRACT(YEAR FROM :NEW.created_at);
        BEGIN
            SELECT is_closed INTO v_closed
            FROM fiscal_periods
            WHERE fiscal_year = v_year
              AND is_closed = 1
              AND ROWNUM = 1;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                v_closed := 0;
        END;

        IF v_closed = 1 THEN
            RAISE_APPLICATION_ERROR(-20005, 'Mali Hata (5018): ' || v_year || ' mali yılı muhasebe yetkilisi tarafından kapatılmıştır. Kapalı döneme yevmiye fişi eklenemez veya değiştirilemez.');
        END IF;
    ELSIF DELETING THEN
        v_year := EXTRACT(YEAR FROM :OLD.created_at);
        BEGIN
            SELECT is_closed INTO v_closed
            FROM fiscal_periods
            WHERE fiscal_year = v_year
              AND is_closed = 1
              AND ROWNUM = 1;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                v_closed := 0;
        END;

        IF v_closed = 1 THEN
            RAISE_APPLICATION_ERROR(-20005, 'Mali Hata (5018): ' || v_year || ' mali yılı kapatılmıştır. Fiş silinemez.');
        END IF;
    END IF;
END;
/
