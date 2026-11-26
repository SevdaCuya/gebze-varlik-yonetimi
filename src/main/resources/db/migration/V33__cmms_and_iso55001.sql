-- ============================================================================
-- V33__cmms_and_iso55001.sql
-- FAZ E: CMMS ve ISO 55001 Derinliği
-- E1: ASSET_MAINTENANCE_PLANS Tablosu ve Tetikleyiciler
-- E2: FAULT_CODES Tablosu ve Standart Kodlar
-- E3: SYSTEM_SETTINGS Gebze CBS WGS84 Bounding Box Parametreleri
-- ============================================================================

-- ----------------------------------------------------------------------------
-- E1: ASSET_MAINTENANCE_PLANS Tablosu
-- ----------------------------------------------------------------------------
BEGIN
    EXECUTE IMMEDIATE '
        CREATE TABLE asset_maintenance_plans (
            id                      NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            plan_code               VARCHAR2(64 CHAR) NOT NULL UNIQUE,
            plan_name               VARCHAR2(200 CHAR) NOT NULL,
            asset_id                NUMBER(19) NOT NULL REFERENCES assets(id),
            maintenance_type        VARCHAR2(100 CHAR) DEFAULT ''Periyodik Bakım'' NOT NULL,
            trigger_type            VARCHAR2(30 CHAR) NOT NULL,
            interval_days           NUMBER(5),
            interval_km             NUMBER(9,2),
            interval_hours          NUMBER(9,2),
            last_maintenance_date   DATE,
            last_maintenance_km     NUMBER(9,2),
            last_maintenance_hours  NUMBER(9,2),
            next_due_date           DATE,
            next_due_km             NUMBER(9,2),
            next_due_hours          NUMBER(9,2),
            is_active               NUMBER(1) DEFAULT 1 NOT NULL,
            created_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
            updated_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
            CONSTRAINT chk_amp_trigger_type CHECK (trigger_type IN (''DATE'', ''KILOMETER'', ''RUNNING_HOURS''))
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'CREATE INDEX idx_amp_asset ON asset_maintenance_plans(asset_id)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 AND SQLCODE != -1408 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'CREATE INDEX idx_amp_due_date ON asset_maintenance_plans(next_due_date)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 AND SQLCODE != -1408 THEN RAISE; END IF;
END;
/

-- ASSET_MAINTENANCES tablosuna plan_id bağlantısı
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE asset_maintenances ADD (plan_id NUMBER(19) REFERENCES asset_maintenance_plans(id))';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

-- FLEET_VEHICLES tablosuna iş makinesi çalışma saati (engine_hours) desteği
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE fleet_vehicles ADD (engine_hours NUMBER(10,2) DEFAULT 0.00 NOT NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

-- ----------------------------------------------------------------------------
-- E2: FAULT_CODES Tablosu ve Standart Kod Başlangıç Verileri
-- ----------------------------------------------------------------------------
BEGIN
    EXECUTE IMMEDIATE '
        CREATE TABLE fault_codes (
            code        VARCHAR2(40 CHAR) PRIMARY KEY,
            name        VARCHAR2(150 CHAR) NOT NULL,
            category    VARCHAR2(100 CHAR) NOT NULL,
            severity    VARCHAR2(30 CHAR) DEFAULT ''ORTA'' NOT NULL,
            description VARCHAR2(500 CHAR),
            is_active   NUMBER(1) DEFAULT 1 NOT NULL,
            created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
            CONSTRAINT chk_fc_severity CHECK (severity IN (''DUSUK'', ''ORTA'', ''YUKSEK'', ''KRITIK''))
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

MERGE INTO fault_codes tgt
USING (
    SELECT 'MEK-01' AS c, 'Motor Yağ Kaçağı ve Basınç Kaybı' AS n, 'MEKANIK' AS cat, 'YUKSEK' AS s, 'Motor bloğunda veya karter contasında sızıntı' AS d FROM dual UNION ALL
    SELECT 'ELEK-01' AS c, 'Aydınlatma / Sinyalizasyon Arızası' AS n, 'ELEKTRIK' AS cat, 'ORTA' AS s, 'Park/sokak aydınlatması veya araç elektrik tesisatı kesintisi' AS d FROM dual UNION ALL
    SELECT 'HID-01' AS c, 'Hidrolik Pompa / Hortum Patlağı' AS n, 'HIDROLIK' AS cat, 'KRITIK' AS s, 'İş makinesi kepçe veya damper hidrolik basınç boşalması' AS d FROM dual UNION ALL
    SELECT 'FREN-01' AS c, 'Fren Balata ve Disk Aşınması' AS n, 'FREN_SISTEMI' AS cat, 'KRITIK' AS s, 'Fren mesafesinde uzama veya balata aşınma ikazı' AS d FROM dual UNION ALL
    SELECT 'CBS-01' AS c, 'Kent Mobilyası / Altyapı Fiziksel Hasarı' AS n, 'ALTYAPI' AS cat, 'ORTA' AS s, 'Bank, aydınlatma direği veya çöp kutusu darbe hasarı' AS d FROM dual
) src
ON (tgt.code = src.c)
WHEN NOT MATCHED THEN
    INSERT (code, name, category, severity, description, is_active, created_at)
    VALUES (src.c, src.n, src.cat, src.s, src.d, 1, CURRENT_TIMESTAMP);

-- ----------------------------------------------------------------------------
-- E3: SYSTEM_SETTINGS Gebze CBS WGS84 Bounding Box Tanımları
-- Gebze İlçe Sınırları BBox: Enlem [40.7000 - 40.9500], Boylam [29.2500 - 29.6500]
-- ----------------------------------------------------------------------------
MERGE INTO system_settings tgt
USING (
    SELECT 'CBS_BBOX_MIN_LAT' AS k, '40.7000' AS v, 'CBS' AS g, 'Gebze CBS Bounding Box En Düşük Enlem (WGS84)' AS d FROM DUAL UNION ALL
    SELECT 'CBS_BBOX_MAX_LAT' AS k, '40.9500' AS v, 'CBS' AS g, 'Gebze CBS Bounding Box En Yüksek Enlem (WGS84)' AS d FROM DUAL UNION ALL
    SELECT 'CBS_BBOX_MIN_LNG' AS k, '29.2500' AS v, 'CBS' AS g, 'Gebze CBS Bounding Box En Düşük Boylam (WGS84)' AS d FROM DUAL UNION ALL
    SELECT 'CBS_BBOX_MAX_LNG' AS k, '29.6500' AS v, 'CBS' AS g, 'Gebze CBS Bounding Box En Yüksek Boylam (WGS84)' AS d FROM DUAL
) src
ON (tgt.param_key = src.k)
WHEN NOT MATCHED THEN
    INSERT (param_key, param_value, param_group, description, updated_at)
    VALUES (src.k, src.v, src.g, src.d, CURRENT_TIMESTAMP);
