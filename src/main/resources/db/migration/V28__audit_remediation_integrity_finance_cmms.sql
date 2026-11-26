-- =============================================================================
-- GEBZE-EKYS V28: Kurumsal Denetim Bulgulari (P0 / P1 / P2) Iyilestirme Paketi
-- 1. TIF_CODE FK, Tek Kaynak LIFECYCLE_STATUS, Tek Aktif Zimmet, CHECK Kisitlari
-- 2. Ortak Varlik Omurgasi (ASSETS <-> FLEET_VEHICLES <-> URBAN <-> MAINTENANCES)
-- 3. 5018 Mali Deger Ayrimi, Amortisman Defteri, Cok Asamali Yevmiye, Komisyon Imza
-- 4. CMMS PM Sablonlari, Stok Katman Maliyeti, Kira Tahakkuk, Audit Hash Zinciri
-- 5. E2E Test Kalintilarinin Pasife Alinmasi ve Kurumsal Verilerin Zenginlestirilmesi
-- =============================================================================

-- 1.1 TASINIR_CODES MINIMUM REFERANS GARANTISI (Temiz kurulum & FK oncesi)
INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '150.01.01', '150.01', '150', 'İlk Madde ve Malzemeler', 2, '01', '01', NULL, NULL, 'Yazı Araçları', '150 İlk Madde ve Malzemeler > Kırtasiye Malzemeleri > Yazı Araçları', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '150.01.01');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '253.01.01', '253.01', '253', 'Tesis, Makine ve Cihazlar', 2, '01', '01', NULL, NULL, 'İletişim/Haberleşme Tesisleri', '253 Tesis, Makine ve Cihazlar > Tesisler > İletişim/Haberleşme Tesisleri', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '253.01.01');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '253.01.02', '253.01', '253', 'Tesis, Makine ve Cihazlar', 2, '01', '02', NULL, NULL, 'Enerji Tesisleri', '253 Tesis, Makine ve Cihazlar > Tesisler > Enerji Tesisleri', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '253.01.02');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '253.01.03', '253.01', '253', 'Tesis, Makine ve Cihazlar', 2, '01', '03', NULL, NULL, 'Görüntüleme, Bilgi Toplama ve Takip Sitemleri', '253 Tesis, Makine ve Cihazlar > Tesisler > Görüntüleme ve Takip Sistemleri', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '253.01.03');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '253.02.04.04', '253.02.04', '253', 'Tesis, Makine ve Cihazlar', 3, '02', '04', '04', NULL, 'Kepçeler', '253 Tesis, Makine ve Cihazlar > Makineler ve Aletler > İş Makineleri > Kepçeler', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '253.02.04.04');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '253.02.04.05', '253.02.04', '253', 'Tesis, Makine ve Cihazlar', 3, '02', '04', '05', NULL, 'Ekskavatörler', '253 Tesis, Makine ve Cihazlar > Makineler ve Aletler > İş Makineleri > Ekskavatörler', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '253.02.04.05');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '253.02.05.06.01', '253.02.05.06', '253', 'Tesis, Makine ve Cihazlar', 4, '02', '05', '06', '01', 'Dizel Jeneratörler', '253 Tesis, Makine ve Cihazlar > Güç Cihazları > Jeneratörler > Dizel Jeneratörler', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '253.02.05.06.01');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '254.01.01.02', '254.01.01', '254', 'Taşıtlar', 3, '01', '01', '02', NULL, 'Hizmet Araçları', '254 Taşıtlar > Kara Taşıtları > Otomobiller > Hizmet Araçları', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '254.01.01.02');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '254.01.02.04', '254.01.02', '254', 'Taşıtlar', 3, '01', '02', '04', NULL, 'Minivanlar veya Vanlar', '254 Taşıtlar > Kara Taşıtları > Yolcu Taşıma > Minivanlar', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '254.01.02.04');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '254.01.03.02', '254.01.03', '254', 'Taşıtlar', 3, '01', '03', '02', NULL, 'Kamyonlar', '254 Taşıtlar > Kara Taşıtları > Yük Taşıma > Kamyonlar', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '254.01.03.02');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '254.01.03.03', '254.01.03', '254', 'Taşıtlar', 3, '01', '03', '03', NULL, 'Kamyonetler', '254 Taşıtlar > Kara Taşıtları > Yük Taşıma > Kamyonetler', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '254.01.03.03');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '255.02.01.01', '255.02.01', '255', 'Demirbaşlar', 3, '02', '01', '01', NULL, 'Bilgisayarlar ve Ekipmanları', '255 Demirbaşlar > Büro Makineleri > Bilgi İşlem > Bilgisayarlar ve Ekipmanları', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '255.02.01.01');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '255.02.01.01.02', '255.02.01.01', '255', 'Demirbaşlar', 4, '02', '01', '01', '02', 'Dizüstü Bilgisayarlar', '255 Demirbaşlar > Büro Makineleri > Bilgisayarlar > Dizüstü Bilgisayarlar', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '255.02.01.01.02');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '255.02.01.02.04', '255.02.01.02', '255', 'Demirbaşlar', 4, '02', '01', '02', '04', 'Data Kasaları ile Sunucu ve Ağ Cihazı Kabinleri', '255 Demirbaşlar > Sunucu ve Ağ Cihazı Kabinleri', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '255.02.01.02.04');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '255.02.05.01', '255.02.05', '255', 'Demirbaşlar', 3, '02', '05', '01', NULL, 'Sunum Cihazları ve Aksesuarları', '255 Demirbaşlar > Büro Makineleri > Sunum Cihazları', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '255.02.05.01');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '255.03.01', '255.03', '255', 'Demirbaşlar', 2, '03', '01', NULL, NULL, 'Büro Mobilyaları', '255 Demirbaşlar > Mobilyalar Grubu > Büro Mobilyaları', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '255.03.01');

INSERT INTO tasinir_codes (full_code, parent_code, account_code, account_group, level_depth, level1_code, level2_code, level3_code, level4_code, name, full_path, is_leaf)
SELECT '255.99.03', '255.99', '255', 'Demirbaşlar', 2, '99', '03', NULL, NULL, 'Sergileme ve Tanıtım Amaçlı Taşınırlar', '255 Demirbaşlar > Diğer Demirbaşlar > Sergileme ve Tanıtım', 1
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_codes WHERE full_code = '255.99.03');

-- 1.2 ASSETS.TIF_CODE ESLEME VE FK ZORUNLULUGU
UPDATE assets a
SET a.tif_code = CASE
    WHEN a.tif_code IN ('255.05.02.04') THEN '253.02.04.04'
    WHEN a.tif_code IN ('255.06.01.01', '255.06.01.08') THEN '254.01.01.02'
    WHEN a.tif_code IN ('255.06.02.01') THEN '254.01.03.02'
    WHEN a.tif_code IN ('255.06.03.02') THEN '254.01.03.03'
    WHEN a.tif_code IN ('255.04.02.01', '255.04.02.03', '255.04.03.01') THEN '253.02.05.06.01'
    WHEN a.tif_code IN ('255.14.01.02', '255.13.01.03', '255.12.01.01', '255.16.01.05', '255.16.02.01', '255.16.03.01') THEN '255.99.03'
    WHEN a.tif_code IN ('255.01.06.01', '255.01.07.01', '255.01.08.01', '255.07.04.01') THEN '255.02.01.01'
    WHEN a.tif_code IN ('255.01.09.01', '255.10.01.02') THEN '253.01.03'
    WHEN a.tif_code IN ('255.07.05.01', '255.15.01.01') THEN '255.03.01'
    ELSE '255.02.01.01'
END
WHERE a.tif_code IS NULL
   OR NOT EXISTS (SELECT 1 FROM tasinir_codes tc WHERE tc.full_code = a.tif_code);

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE assets MODIFY (tif_code VARCHAR2(64 CHAR) DEFAULT ''255.02.01.01'' NOT NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-1442, -1451) THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE assets ADD CONSTRAINT fk_assets_tif_code FOREIGN KEY (tif_code) REFERENCES tasinir_codes(full_code)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-2275, -2260, -2261, -2264) THEN RAISE; END IF;
END;
/

-- 1.3 TEK DOGRULUK KAYNAGI DURUM ALANI (LIFECYCLE_STATUS -> STATUS & IS_ACTIVE)
UPDATE assets
SET lifecycle_status = UPPER(TRIM(NVL(lifecycle_status, 'KAYDEDILDI'))),
    status = CASE UPPER(TRIM(NVL(lifecycle_status, 'KAYDEDILDI')))
        WHEN 'SATIN_ALINDI' THEN 'Depoda'
        WHEN 'KAYDEDILDI' THEN 'Depoda'
        WHEN 'ZIMMETLENDI' THEN 'Zimmetli'
        WHEN 'KULLANIMDA' THEN 'Aktif'
        WHEN 'BAKIMDA' THEN 'Bakımda'
        WHEN 'HURDAYA_AYRILDI' THEN 'Hurda'
        ELSE 'Pasif'
    END,
    is_active = CASE WHEN UPPER(TRIM(NVL(lifecycle_status, 'KAYDEDILDI'))) IN ('SATIN_ALINDI','KAYDEDILDI','ZIMMETLENDI','KULLANIMDA','BAKIMDA') THEN 1 ELSE 0 END;

BEGIN
    EXECUTE IMMEDIATE '
        ALTER TABLE assets ADD CONSTRAINT chk_assets_lifecycle_status CHECK (
            lifecycle_status IN (
                ''SATIN_ALINDI'',''KAYDEDILDI'',''ZIMMETLENDI'',''KULLANIMDA'',''BAKIMDA'',
                ''PASIF_ASKIDA'',''HURDAYA_AYRILDI'',''DEVREDILDI'',''BAGISLANDI'',''SATILDI'',''ZAYIAT_CALINMA''
            )
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-2260, -2261, -2264, -2275) THEN RAISE; END IF;
END;
/

CREATE OR REPLACE TRIGGER trg_assets_sync_lifecycle
BEFORE INSERT OR UPDATE OF lifecycle_status, status, is_active ON assets
FOR EACH ROW
DECLARE
    v_lc VARCHAR2(40 CHAR);
BEGIN
    IF INSERTING THEN
        IF :NEW.lifecycle_status IS NOT NULL AND TRIM(:NEW.lifecycle_status) IS NOT NULL THEN
            v_lc := UPPER(TRIM(:NEW.lifecycle_status));
        ELSIF :NEW.status IS NOT NULL THEN
            v_lc := CASE UPPER(TRIM(:NEW.status))
                WHEN 'DEPODA' THEN 'KAYDEDILDI'
                WHEN 'ZIMMETLI' THEN 'ZIMMETLENDI'
                WHEN 'AKTIF' THEN 'KULLANIMDA'
                WHEN 'BAKIMDA' THEN 'BAKIMDA'
                WHEN 'HURDA' THEN 'HURDAYA_AYRILDI'
                ELSE 'PASIF_ASKIDA'
            END;
        ELSE
            v_lc := 'KAYDEDILDI';
        END IF;
    ELSIF UPDATING('LIFECYCLE_STATUS') THEN
        v_lc := UPPER(TRIM(NVL(:NEW.lifecycle_status, 'KAYDEDILDI')));
    ELSIF UPDATING('STATUS') THEN
        v_lc := CASE UPPER(TRIM(:NEW.status))
            WHEN 'DEPODA' THEN 'KAYDEDILDI'
            WHEN 'ZIMMETLI' THEN 'ZIMMETLENDI'
            WHEN 'AKTIF' THEN 'KULLANIMDA'
            WHEN 'BAKIMDA' THEN 'BAKIMDA'
            WHEN 'HURDA' THEN 'HURDAYA_AYRILDI'
            ELSE 'PASIF_ASKIDA'
        END;
    ELSE
        v_lc := UPPER(TRIM(NVL(:NEW.lifecycle_status, 'KAYDEDILDI')));
    END IF;

    :NEW.lifecycle_status := v_lc;
    :NEW.status := CASE v_lc
        WHEN 'SATIN_ALINDI' THEN 'Depoda'
        WHEN 'KAYDEDILDI' THEN 'Depoda'
        WHEN 'ZIMMETLENDI' THEN 'Zimmetli'
        WHEN 'KULLANIMDA' THEN 'Aktif'
        WHEN 'BAKIMDA' THEN 'Bakımda'
        WHEN 'HURDAYA_AYRILDI' THEN 'Hurda'
        ELSE 'Pasif'
    END;
    :NEW.is_active := CASE WHEN v_lc IN ('SATIN_ALINDI','KAYDEDILDI','ZIMMETLENDI','KULLANIMDA','BAKIMDA') THEN 1 ELSE 0 END;
END;
/

-- 1.4 TEK AKTIF ZIMMET KOSULLU TEKIL INDEKSI VE MAKER-CHECKER DB CHECK
BEGIN
    EXECUTE IMMEDIATE 'CREATE UNIQUE INDEX uk_assignments_one_active ON asset_assignments (CASE WHEN status = ''AKTIF'' THEN asset_id ELSE NULL END)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-955, -1408) THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE approval_requests ADD CONSTRAINT chk_appr_maker_checker CHECK (approver_id IS NULL OR requester_id <> approver_id)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-2260, -2261, -2264, -2275) THEN RAISE; END IF;
END;
/

-- 1.5 PERSONEL TCKN MASKELENMIS ALAN & MERNIS DURUMU (KVKK UYUMLU - ACIK TCKN SAKLANMAZ)
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE personnel ADD (tckn_masked VARCHAR2(16 CHAR), tckn_hash VARCHAR2(64 CHAR), mernis_status VARCHAR2(32 CHAR) DEFAULT ''SIMULASYON_DOGRULANDI'' NOT NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

UPDATE personnel
SET tckn_masked = LPAD(MOD(id * 13 + 111, 899) + 100, 3, '0') || '******' || LPAD(MOD(id * 37 + 19, 89) + 10, 2, '0'),
    tckn_hash = LOWER(RAWTOHEX(STANDARD_HASH('GBZ-TCKN-' || registration_number || '-' || TO_CHAR(id), 'SHA256'))),
    mernis_status = 'SIMULASYON_DOGRULANDI'
WHERE tckn_masked IS NULL;

-- 1.6 ZIMMET IMZA SEMASI & MUDURLUKLER ARASI ZIMMET ANOMALISININ DUZELTILMESI
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE asset_assignments ADD (signature_scheme VARCHAR2(32 CHAR) DEFAULT ''HMAC_SHA256_SERVER'' NOT NULL, ebys_document_no VARCHAR2(64 CHAR), cross_dept_approved NUMBER(1) DEFAULT 0 NOT NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

-- Mevcut zimmetlerde varlik mudurlugu != personel mudurlugu tutarsizligini ayni mudurlukteki personelle hizala
DECLARE
    CURSOR c_mismatch IS
        SELECT aa.id AS asgn_id, aa.asset_id, a.department_id, d.name AS dept_name
        FROM asset_assignments aa
        JOIN assets a ON a.id = aa.asset_id
        JOIN departments d ON d.id = a.department_id
        JOIN personnel p ON p.id = aa.personnel_id
        WHERE aa.status = 'AKTIF'
          AND a.department_id IS NOT NULL
          AND p.department_id IS NOT NULL
          AND a.department_id <> p.department_id;
    v_target_pid   NUMBER(19);
    v_target_name  VARCHAR2(180 CHAR);
    v_target_title VARCHAR2(180 CHAR);
BEGIN
    FOR rec IN c_mismatch LOOP
        BEGIN
            SELECT id, full_name, title
            INTO v_target_pid, v_target_name, v_target_title
            FROM (
                SELECT p.id, p.full_name, p.title,
                       ROW_NUMBER() OVER (ORDER BY p.id) AS rn,
                       COUNT(*) OVER () AS cnt
                FROM personnel p
                WHERE p.department_id = rec.department_id
                  AND p.is_deleted = 0
                  AND p.is_active = 1
            )
            WHERE rn = MOD(rec.asset_id, cnt) + 1;

            UPDATE asset_assignments
            SET personnel_id = v_target_pid,
                assignee_name = v_target_name,
                assignee_title = v_target_title,
                unit_name = rec.dept_name,
                signature_scheme = 'HMAC_SHA256_SERVER',
                digital_signature_hash = COALESCE(
                    digital_signature_hash,
                    LOWER(RAWTOHEX(STANDARD_HASH('GBZ-HMAC-SEED:' || TO_CHAR(rec.asgn_id) || ':' || TO_CHAR(v_target_pid), 'SHA256')))
                )
            WHERE id = rec.asgn_id;

            UPDATE assets
            SET assignee_name = v_target_name,
                unit_name = rec.dept_name
            WHERE id = rec.asset_id;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN NULL;
        END;
    END LOOP;
END;
/

UPDATE asset_assignments
SET signature_scheme = 'HMAC_SHA256_SERVER'
WHERE signature_scheme IS NULL OR signature_scheme = 'HMAC_SHA256_SERVER';

-- 1.7 ASSETS MALI DEGER AYRIMI VE ISO 55001 ALANLARI
BEGIN
    EXECUTE IMMEDIATE '
        ALTER TABLE assets ADD (
            acquisition_cost         NUMBER(15, 2) DEFAULT 0 NOT NULL,
            value_increase_cost      NUMBER(15, 2) DEFAULT 0 NOT NULL,
            revaluation_amount       NUMBER(15, 2) DEFAULT 0 NOT NULL,
            accumulated_depreciation NUMBER(15, 2) DEFAULT 0 NOT NULL,
            net_book_value           NUMBER(15, 2) DEFAULT 0 NOT NULL,
            criticality_score        NUMBER(3)     DEFAULT 50 NOT NULL,
            risk_level               VARCHAR2(24 CHAR) DEFAULT ''ORTA'' NOT NULL,
            planned_replacement_year NUMBER(4)
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

UPDATE assets a
SET acquisition_cost = COALESCE(a.estimated_value, 0),
    value_increase_cost = COALESCE((
        SELECT SUM(NVL(ach.cost_delta, 0))
        FROM asset_component_history ach
        WHERE ach.asset_id = a.id AND ach.reflected_to_asset_value = 1
    ), 0),
    revaluation_amount = 0,
    accumulated_depreciation = CASE
        WHEN a.tif_code LIKE '150%' THEN 0
        ELSE ROUND(
            LEAST(
                COALESCE(a.estimated_value, 0),
                COALESCE(a.estimated_value, 0) * LEAST(1.0, GREATEST(0.0, (2026 - EXTRACT(YEAR FROM COALESCE(a.acquisition_date, DATE '2024-01-01'))) * 0.1667))
            ), 2)
    END,
    net_book_value = CASE
        WHEN a.tif_code LIKE '150%' THEN COALESCE(a.estimated_value, 0)
        ELSE ROUND(
            GREATEST(
                0,
                COALESCE(a.estimated_value, 0) - LEAST(
                    COALESCE(a.estimated_value, 0),
                    COALESCE(a.estimated_value, 0) * LEAST(1.0, GREATEST(0.0, (2026 - EXTRACT(YEAR FROM COALESCE(a.acquisition_date, DATE '2024-01-01'))) * 0.1667))
                )
            ), 2)
    END,
    criticality_score = CASE
        WHEN a.tif_code LIKE '254%' OR a.tif_code LIKE '253%' THEN 82
        WHEN a.tif_code LIKE '255.02%' THEN 72
        WHEN a.tif_code LIKE '150%' THEN 35
        ELSE 55
    END,
    risk_level = CASE
        WHEN a.lifecycle_status = 'BAKIMDA' OR a.condition_status = 'Onarım Gerekli' THEN 'YUKSEK'
        WHEN a.tif_code LIKE '254%' OR a.tif_code LIKE '253%' THEN 'KRITIK'
        ELSE 'ORTA'
    END,
    planned_replacement_year = EXTRACT(YEAR FROM COALESCE(a.acquisition_date, DATE '2024-01-01')) + CASE
        WHEN a.tif_code LIKE '254%' THEN 8
        WHEN a.tif_code LIKE '253%' THEN 10
        ELSE 5
    END;

-- 1.8 ORTAK VARLIK OMURGASI: FLEET_VEHICLES <-> ASSETS & URBAN_INFRASTRUCTURE_ASSETS <-> ASSETS
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE fleet_vehicles ADD (asset_id NUMBER(19) CONSTRAINT fk_fleet_asset REFERENCES assets(id) ON DELETE SET NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-1430, -2275) THEN RAISE; END IF;
END;
/

DECLARE
    v_existing_id NUMBER(19);
    v_tif         VARCHAR2(64 CHAR);
    v_cat_id      NUMBER(19);
    v_dept_name   VARCHAR2(180 CHAR);
BEGIN
    SELECT id INTO v_cat_id FROM asset_categories WHERE LOWER(name) LIKE '%taşıt%' OR LOWER(name) LIKE '%araç%' ORDER BY id FETCH FIRST 1 ROWS ONLY;

    FOR fv IN (SELECT id, plate_number, vehicle_code, vehicle_type, brand_model, department_id, department_name, assigned_driver, status FROM fleet_vehicles WHERE asset_id IS NULL) LOOP
        v_tif := CASE
            WHEN LOWER(fv.vehicle_type) LIKE '%kepçe%' OR LOWER(fv.vehicle_type) LIKE '%ekskavatör%' THEN '253.02.04.04'
            WHEN LOWER(fv.vehicle_type) LIKE '%kamyon%' OR LOWER(fv.vehicle_type) LIKE '%tanker%' OR LOWER(fv.vehicle_type) LIKE '%süpürge%' THEN '254.01.03.02'
            WHEN LOWER(fv.vehicle_type) LIKE '%kamyonet%' THEN '254.01.03.03'
            ELSE '254.01.01.02'
        END;
        v_dept_name := NVL(fv.department_name, 'Fen İşleri Müdürlüğü');

        SELECT id INTO v_existing_id FROM (
            SELECT id FROM assets WHERE code = 'GBZ-FLT-' || TO_CHAR(fv.id)
            UNION ALL
            SELECT CAST(NULL AS NUMBER(19)) FROM dual WHERE NOT EXISTS (SELECT 1 FROM assets WHERE code = 'GBZ-FLT-' || TO_CHAR(fv.id))
        ) WHERE ROWNUM = 1;

        IF v_existing_id IS NULL THEN
            INSERT INTO assets (
                code, tif_code, barcode, name, category, brand_model, serial_number,
                unit_name, location_info, assignee_name, status, lifecycle_status, condition_status,
                acquisition_date, estimated_value, acquisition_cost, net_book_value,
                supplier, department_id, category_id, is_active, is_deleted, criticality_score, risk_level
            ) VALUES (
                'GBZ-FLT-' || TO_CHAR(fv.id),
                v_tif,
                'GBZ-8690FLT' || LPAD(TO_CHAR(fv.id), 4, '0'),
                fv.brand_model || ' (' || fv.plate_number || ')',
                'Araç ve Taşıtlar',
                fv.brand_model,
                NVL(fv.vehicle_code, fv.plate_number),
                v_dept_name,
                'Makine İkmal Garajı / ' || fv.plate_number,
                NVL(fv.assigned_driver, 'Filo Sürücüsü'),
                CASE WHEN fv.status = 'BAKIMDA' OR fv.status = 'ARIZALI' THEN 'Bakımda' ELSE 'Aktif' END,
                CASE WHEN fv.status = 'BAKIMDA' OR fv.status = 'ARIZALI' THEN 'BAKIMDA' ELSE 'KULLANIMDA' END,
                CASE WHEN fv.status = 'BAKIMDA' OR fv.status = 'ARIZALI' THEN 'Onarım Gerekli' ELSE 'İyi' END,
                DATE '2023-03-15',
                2450000, 2450000, 1715000,
                'DMO Devlet Malzeme Ofisi',
                fv.department_id,
                v_cat_id,
                1, 0, 88, 'KRITIK'
            ) RETURNING id INTO v_existing_id;
        END IF;

        UPDATE fleet_vehicles SET asset_id = v_existing_id WHERE id = fv.id;
    END LOOP;
EXCEPTION
    WHEN NO_DATA_FOUND THEN NULL;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'CREATE UNIQUE INDEX uk_fleet_active_asset ON fleet_vehicles (CASE WHEN is_deleted = 0 THEN asset_id ELSE NULL END)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-955, -1408) THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE urban_infrastructure_assets ADD (asset_id NUMBER(19) CONSTRAINT fk_urban_asset REFERENCES assets(id) ON DELETE SET NULL, department_id NUMBER(19) CONSTRAINT fk_urban_dept REFERENCES departments(id) ON DELETE SET NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-1430, -2275) THEN RAISE; END IF;
END;
/

DECLARE
    v_dept_id NUMBER(19);
    v_asset_id NUMBER(19);
    v_tif VARCHAR2(64 CHAR);
BEGIN
    FOR ua IN (SELECT id, asset_code, name, infra_category, neighborhood, street_or_park, department_name, condition_status FROM urban_infrastructure_assets WHERE asset_id IS NULL OR department_id IS NULL) LOOP
        SELECT id INTO v_dept_id FROM (
            SELECT id FROM departments WHERE name = ua.department_name
            UNION ALL
            SELECT id FROM departments WHERE is_active = 1 ORDER BY id
        ) WHERE ROWNUM = 1;

        v_tif := CASE ua.infra_category
            WHEN 'AYDINLATMA' THEN '253.01.02'
            WHEN 'YOL_ALTYAPI' THEN '253.01.01'
            WHEN 'SU_KANALIZASYON' THEN '253.01.03'
            ELSE '255.99.03'
        END;

        SELECT id INTO v_asset_id FROM (
            SELECT id FROM assets WHERE code = ua.asset_code
            UNION ALL
            SELECT CAST(NULL AS NUMBER(19)) FROM dual WHERE NOT EXISTS (SELECT 1 FROM assets WHERE code = ua.asset_code)
        ) WHERE ROWNUM = 1;

        IF v_asset_id IS NULL THEN
            INSERT INTO assets (
                code, tif_code, barcode, name, category, brand_model, serial_number,
                unit_name, location_info, assignee_name, status, lifecycle_status, condition_status,
                acquisition_date, estimated_value, acquisition_cost, net_book_value,
                supplier, department_id, is_active, is_deleted, criticality_score, risk_level
            ) VALUES (
                ua.asset_code,
                v_tif,
                'GBZ-8690CBS' || LPAD(TO_CHAR(ua.id), 4, '0'),
                ua.name,
                'Kent ve Altyapı Varlıkları',
                'Gebze CBS Saha Donatısı',
                ua.asset_code,
                ua.department_name,
                ua.neighborhood || ' — ' || ua.street_or_park,
                'Saha Operasyon Ekibi',
                'Aktif', 'KULLANIMDA',
                CASE WHEN LOWER(ua.condition_status) LIKE '%bakım%' THEN 'Onarım Gerekli' ELSE 'Çok İyi' END,
                DATE '2024-02-01',
                185000, 185000, 148000,
                'Belediye Yatırım / İhale',
                v_dept_id,
                1, 0, 78, 'YUKSEK'
            ) RETURNING id INTO v_asset_id;
        END IF;

        UPDATE urban_infrastructure_assets
        SET asset_id = v_asset_id,
            department_id = v_dept_id
        WHERE id = ua.id;
    END LOOP;
END;
/

-- 1.9 ASSET_MAINTENANCES & CITIZEN_SERVICE_REQUESTS CMMS DERINLIGI & FK
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE asset_maintenances MODIFY (asset_id NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-1451, -1442) THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE '
        ALTER TABLE asset_maintenances ADD (
            infra_asset_id      NUMBER(19) CONSTRAINT fk_maint_infra REFERENCES urban_infrastructure_assets(id) ON DELETE SET NULL,
            sla_contract_id     NUMBER(19) CONSTRAINT fk_maint_sla REFERENCES maintenance_sla_contracts(id) ON DELETE SET NULL,
            responded_at        TIMESTAMP WITH TIME ZONE,
            labor_hours         NUMBER(8, 2) DEFAULT 0 NOT NULL,
            spare_part_stock_id NUMBER(19) CONSTRAINT fk_maint_stock REFERENCES stock_items(id) ON DELETE SET NULL,
            spare_part_qty      NUMBER(10, 2) DEFAULT 0 NOT NULL,
            failure_code        VARCHAR2(40 CHAR),
            root_cause          VARCHAR2(200 CHAR),
            task_checklist      VARCHAR2(500 CHAR)
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-1430, -2275) THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE asset_maintenances ADD CONSTRAINT chk_maint_target CHECK (asset_id IS NOT NULL OR infra_asset_id IS NOT NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-2260, -2261, -2264, -2275) THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE citizen_service_requests ADD (linked_maintenance_id NUMBER(19) CONSTRAINT fk_csr_maint REFERENCES asset_maintenances(id) ON DELETE SET NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-1430, -2275) THEN RAISE; END IF;
END;
/

-- 1.10 ASSET_MOVEMENTS FK + IMMUTABILITY TRIGGER (SIRALAMA: ONCE ORPHAN NULLIFY + FK, SONRA TRIGGER)
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE asset_movements MODIFY (asset_id NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-1451, -1442) THEN RAISE; END IF;
END;
/

UPDATE asset_movements m
SET m.asset_id = NULL
WHERE m.asset_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM assets a WHERE a.id = m.asset_id);

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE asset_movements ADD CONSTRAINT fk_movements_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE SET NULL';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE NOT IN (-2275, -2260, -2261, -2264) THEN RAISE; END IF;
END;
/

CREATE OR REPLACE TRIGGER trg_asset_movements_immutable
BEFORE UPDATE OR DELETE ON asset_movements
FOR EACH ROW
BEGIN
    RAISE_APPLICATION_ERROR(-20002, 'Varlık hareket günlüğü (asset_movements) kayıtları değiştirilemez veya silinemez.');
END;
/

-- 1.11 DENORMALIZE ALAN SENKRONIZASYONU (DEPARTMENTS / ROOMS -> ASSETS)
UPDATE assets a
SET unit_name = COALESCE((SELECT d.name FROM departments d WHERE d.id = a.department_id), a.unit_name),
    category = COALESCE((SELECT c.name FROM asset_categories c WHERE c.id = a.category_id), a.category)
WHERE a.is_deleted = 0;

CREATE OR REPLACE TRIGGER trg_dept_sync_assets
AFTER UPDATE OF name ON departments
FOR EACH ROW
BEGIN
    UPDATE assets SET unit_name = :NEW.name WHERE department_id = :NEW.id AND unit_name <> :NEW.name;
END;
/

CREATE OR REPLACE TRIGGER trg_room_sync_assets
AFTER UPDATE OF name, room_number ON rooms
FOR EACH ROW
DECLARE
    v_bld VARCHAR2(180 CHAR);
    v_flr VARCHAR2(120 CHAR);
BEGIN
    SELECT b.name, f.floor_name INTO v_bld, v_flr
    FROM buildings b JOIN floors f ON f.building_id = b.id
    WHERE b.id = :NEW.building_id AND f.id = :NEW.floor_id;

    UPDATE assets
    SET location_info = v_bld || ' / ' || v_flr || ' / ' || :NEW.room_number || ' - ' || :NEW.name
    WHERE room_id = :NEW.id;
EXCEPTION
    WHEN NO_DATA_FOUND THEN NULL;
END;
/

-- =============================================================================
-- BOLUM 2: MALI & MEVZUAT TABLOLARI (AMORTISMAN DEFTERI, KOMISYON, KIRA, STOK LOT, PM)
-- =============================================================================

-- 2.1 DONEMSEL AMORTISMAN TAHAKKUK DEFTERI
BEGIN
    EXECUTE IMMEDIATE '
        CREATE TABLE asset_depreciation_entries (
            id                       NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            fiscal_year              NUMBER(4)          NOT NULL,
            period_code              VARCHAR2(32 CHAR)  NOT NULL,
            account_code             VARCHAR2(16 CHAR)  NOT NULL,
            debit_account            VARCHAR2(160 CHAR) NOT NULL,
            credit_account           VARCHAR2(160 CHAR) NOT NULL,
            asset_count              NUMBER(10)         DEFAULT 0 NOT NULL,
            gross_cost_total         NUMBER(15, 2)      DEFAULT 0 NOT NULL,
            period_depreciation      NUMBER(15, 2)      DEFAULT 0 NOT NULL,
            accumulated_depreciation NUMBER(15, 2)      DEFAULT 0 NOT NULL,
            net_book_value           NUMBER(15, 2)      DEFAULT 0 NOT NULL,
            voucher_no               VARCHAR2(64 CHAR)  NOT NULL,
            created_by               VARCHAR2(160 CHAR) NOT NULL,
            created_at               TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
            CONSTRAINT uk_ade_period_acc UNIQUE (fiscal_year, period_code, account_code)
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

-- 2.2 ACCOUNTING_VOUCHERS COK ASAMALI 5018 SUTUNLARI
BEGIN
    EXECUTE IMMEDIATE '
        ALTER TABLE accounting_vouchers ADD (
            voucher_stage       VARCHAR2(32 CHAR) DEFAULT ''TAHAKKUK'' NOT NULL,
            vat_amount          NUMBER(15, 2)     DEFAULT 0 NOT NULL,
            stamp_tax_amount    NUMBER(15, 2)     DEFAULT 0 NOT NULL,
            budget_account_code VARCHAR2(120 CHAR)
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

-- 2.3 COK UYELI KOMISYON IMZA TABLOSU (HURDAYA AYIRMA / KAYITTAN DUSME)
BEGIN
    EXECUTE IMMEDIATE '
        CREATE TABLE approval_commission_signatures (
            id                  NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            approval_request_id NUMBER(19) NOT NULL CONSTRAINT fk_acs_appr REFERENCES approval_requests(id) ON DELETE CASCADE,
            step_order          NUMBER(2)  NOT NULL,
            member_role         VARCHAR2(64 CHAR)  NOT NULL,
            signer_user_id      NUMBER(19) CONSTRAINT fk_acs_user REFERENCES system_users(id) ON DELETE SET NULL,
            signer_name         VARCHAR2(180 CHAR) NOT NULL,
            signer_title        VARCHAR2(180 CHAR) NOT NULL,
            decision            VARCHAR2(24 CHAR)  DEFAULT ''BEKLIYOR'' NOT NULL,
            signed_at           TIMESTAMP WITH TIME ZONE,
            signature_hash      VARCHAR2(128 CHAR),
            notes               VARCHAR2(500 CHAR),
            CONSTRAINT uk_acs_req_step UNIQUE (approval_request_id, step_order),
            CONSTRAINT chk_acs_decision CHECK (decision IN (''BEKLIYOR'', ''ONAYLANDI'', ''REDDEDILDI''))
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

-- 2.4 STOK KATMAN / PARTI MALIYETI (STOCK_LOTS) & AGIRLIKLI ORTALAMA MALIYET
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE stock_items ADD (valuation_method VARCHAR2(32 CHAR) DEFAULT ''AGIRLIKLI_ORTALAMA'' NOT NULL, weighted_avg_cost NUMBER(15, 2) DEFAULT 0 NOT NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE stock_transactions ADD (unit_cost NUMBER(15, 2) DEFAULT 0 NOT NULL)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE '
        CREATE TABLE stock_lots (
            id             NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            stock_item_id  NUMBER(19) NOT NULL CONSTRAINT fk_sl_item REFERENCES stock_items(id) ON DELETE CASCADE,
            lot_no         VARCHAR2(64 CHAR)  NOT NULL,
            tif_no         VARCHAR2(64 CHAR),
            received_qty   NUMBER(12, 2)      DEFAULT 0 NOT NULL,
            remaining_qty  NUMBER(12, 2)      DEFAULT 0 NOT NULL,
            unit_cost      NUMBER(15, 2)      DEFAULT 0 NOT NULL,
            received_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
            CONSTRAINT uk_sl_lot UNIQUE (stock_item_id, lot_no)
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

-- 2.5 TASINMAZ KIRA TAHAKKUK VE TAHSILAT TAKIP TABLOSU
BEGIN
    EXECUTE IMMEDIATE '
        CREATE TABLE real_estate_rent_schedules (
            id               NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            real_estate_id   NUMBER(19) NOT NULL CONSTRAINT fk_rers_re REFERENCES real_estates(id) ON DELETE CASCADE,
            period_label     VARCHAR2(32 CHAR)  NOT NULL,
            due_date         DATE               NOT NULL,
            accrued_amount   NUMBER(15, 2)      DEFAULT 0 NOT NULL,
            collected_amount NUMBER(15, 2)      DEFAULT 0 NOT NULL,
            late_fee_amount  NUMBER(15, 2)      DEFAULT 0 NOT NULL,
            status           VARCHAR2(24 CHAR)  DEFAULT ''TAHAKKUK_ETTI'' NOT NULL,
            receipt_no       VARCHAR2(64 CHAR),
            collected_at     TIMESTAMP WITH TIME ZONE,
            source_system    VARCHAR2(64 CHAR)  DEFAULT ''GELIRLER_MUDURLUGU_SIMULASYON'' NOT NULL,
            CONSTRAINT uk_rers_re_period UNIQUE (real_estate_id, period_label),
            CONSTRAINT chk_rers_status CHECK (status IN (''TAHAKKUK_ETTI'', ''TAHSIL_EDILDI'', ''GECIKMEDE''))
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

-- 2.6 CMMS PERIYODIK BAKIM (PM) SABLONLARI TABLOSU
BEGIN
    EXECUTE IMMEDIATE '
        CREATE TABLE maintenance_pm_schedules (
            id                    NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            schedule_code         VARCHAR2(32 CHAR)  NOT NULL CONSTRAINT uk_pm_code UNIQUE,
            name                  VARCHAR2(220 CHAR) NOT NULL,
            category              VARCHAR2(100 CHAR) NOT NULL,
            trigger_type          VARCHAR2(24 CHAR)  DEFAULT ''TARIH'' NOT NULL,
            frequency_label       VARCHAR2(100 CHAR) NOT NULL,
            interval_days         NUMBER(5)          DEFAULT 90 NOT NULL,
            interval_km_or_hours  NUMBER(10)         DEFAULT 0 NOT NULL,
            department_id         NUMBER(19)         CONSTRAINT fk_pm_dept REFERENCES departments(id) ON DELETE SET NULL,
            department_name       VARCHAR2(180 CHAR) NOT NULL,
            vendor_name           VARCHAR2(180 CHAR) NOT NULL,
            sla_contract_id       NUMBER(19)         CONSTRAINT fk_pm_sla REFERENCES maintenance_sla_contracts(id) ON DELETE SET NULL,
            last_done_date        DATE               NOT NULL,
            next_due_date         DATE               NOT NULL,
            priority              VARCHAR2(24 CHAR)  DEFAULT ''NORMAL'' NOT NULL,
            standard_ref          VARCHAR2(220 CHAR),
            checklist_items       VARCHAR2(500 CHAR),
            is_active             NUMBER(1)          DEFAULT 1 NOT NULL
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

-- 2.7 WEBHOOK OUTBOX / RETRY SUTUNLARI
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE webhook_delivery_logs ADD (retry_count NUMBER(3) DEFAULT 0 NOT NULL, delivery_state VARCHAR2(24 CHAR) DEFAULT ''DELIVERED'' NOT NULL, next_retry_at TIMESTAMP WITH TIME ZONE)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

UPDATE webhook_delivery_logs
SET delivery_state = CASE WHEN is_success = 1 THEN 'DELIVERED' ELSE 'RETRY_PENDING' END;

-- 2.8 SYSTEM_AUDIT_LOGS KRIPTOGRAFIK HASH ZINCIRI (YENI SATIRLAR ICIN)
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE system_audit_logs ADD (prev_hash VARCHAR2(64 CHAR), entry_hash VARCHAR2(64 CHAR))';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE '
        CREATE TABLE audit_log_chain_head (
            id          NUMBER(1) PRIMARY KEY,
            last_hash   VARCHAR2(64 CHAR) NOT NULL,
            updated_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
        )';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

INSERT INTO audit_log_chain_head (id, last_hash)
SELECT 1, NVL(
    (SELECT LOWER(RAWTOHEX(STANDARD_HASH(TO_CHAR(MAX(id)) || ':' || TO_CHAR(COUNT(*)) || ':GEBZE_EKYS_GENESIS', 'SHA256'))) FROM system_audit_logs),
    '0000000000000000000000000000000000000000000000000000000000000000'
)
FROM dual WHERE NOT EXISTS (SELECT 1 FROM audit_log_chain_head WHERE id = 1);

CREATE OR REPLACE TRIGGER trg_system_audit_logs_hash_chain
BEFORE INSERT ON system_audit_logs
FOR EACH ROW
DECLARE
    v_prev VARCHAR2(64 CHAR);
    v_curr VARCHAR2(64 CHAR);
BEGIN
    SELECT last_hash INTO v_prev FROM audit_log_chain_head WHERE id = 1 FOR UPDATE;
    SELECT LOWER(RAWTOHEX(STANDARD_HASH(
        v_prev || '|' ||
        NVL(:NEW.action_type, '-') || '|' ||
        NVL(:NEW.entity_type, '-') || '|' ||
        NVL(:NEW.entity_id, '-') || '|' ||
        NVL(:NEW.actor_username, '-') || '|' ||
        NVL(SUBSTR(:NEW.description, 1, 200), '-'),
        'SHA256'
    ))) INTO v_curr FROM dual;
    :NEW.prev_hash := v_prev;
    :NEW.entry_hash := v_curr;
    UPDATE audit_log_chain_head SET last_hash = v_curr, updated_at = CURRENT_TIMESTAMP WHERE id = 1;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        :NEW.prev_hash := '0000000000000000000000000000000000000000000000000000000000000000';
        SELECT LOWER(RAWTOHEX(STANDARD_HASH(NVL(:NEW.action_type, '-'), 'SHA256'))) INTO :NEW.entry_hash FROM dual;
END;
/

-- =============================================================================
-- BOLUM 3: E2E TEST KALINTILARININ TEMIZLENMESI & KURUMSAL VERI ZENGINLESTIRME
-- =============================================================================

-- 3.1 Stok Test Kalintilarini Pasife Cek (DELETE yok!)
UPDATE stock_items
SET is_deleted = 1,
    deleted_at = CURRENT_TIMESTAMP,
    deleted_by = 'V28_CLEANUP'
WHERE item_code LIKE 'TEST-%' AND is_deleted = 0;

UPDATE stock_items
SET weighted_avg_cost = COALESCE(unit_price, 0)
WHERE weighted_avg_cost = 0;

INSERT INTO stock_lots (stock_item_id, lot_no, tif_no, received_qty, remaining_qty, unit_cost, received_at)
SELECT s.id,
       'LOT-2026-' || LPAD(TO_CHAR(s.id), 4, '0'),
       'TIF-150-' || LPAD(TO_CHAR(s.id), 4, '0'),
       GREATEST(s.current_quantity, 10),
       s.current_quantity,
       s.unit_price,
       s.last_restocked_at
FROM stock_items s
WHERE s.is_deleted = 0
  AND NOT EXISTS (SELECT 1 FROM stock_lots sl WHERE sl.stock_item_id = s.id);

-- 3.2 Tasinmaz Test Kalintilarini Pasife Cek & Gercekci Tasinmaz + Kira Tahakkuk Verileri Ekle
UPDATE real_estates
SET is_deleted = 1,
    is_active = 0
WHERE (code LIKE 'GBZ-TMZ-SEC-%' OR LOWER(name) LIKE '%test binasi%' OR LOWER(name) LIKE '%test binası%')
  AND is_deleted = 0;

UPDATE real_estates
SET name = 'Barış Mahallesi Katlı Otopark ve Açık Alanı',
    neighborhood = 'Barış Mahallesi',
    block_number = '340',
    parcel_number = '8',
    area_sqm = 1850,
    zoning_status = 'Otopark ve Hizmet Alanı',
    is_leased = 1,
    tenant_name = 'Gebze Otopark İşletmeciliği A.Ş.',
    lease_contract_no = '2886-2024-O14',
    lease_start_date = DATE '2024-07-01',
    lease_end_date = DATE '2027-06-30',
    monthly_rent_amount = 48000,
    annual_rent_amount = 576000,
    rent_increase_rate = 52.50,
    estimated_value = 32000000,
    ecrimisil_status = '2886 Kapsamında Düzenli Tahakkuk',
    notes = 'Eski E2E kaydı V28 ile gerçek belediye taşınmazına dönüştürüldü.'
WHERE code = 'GBZ-TMZ-004' AND (LOWER(name) LIKE '%guncel%' OR NVL(estimated_value, 0) = 0);

INSERT INTO real_estates (
    code, name, property_type, neighborhood, block_number, parcel_number, area_sqm,
    zoning_status, ownership_status, deed_volume_page, department_id, department_name,
    allocation_unit, allocation_date, is_leased, tenant_name, lease_contract_no,
    lease_start_date, lease_end_date, monthly_rent_amount, annual_rent_amount,
    rent_increase_rate, ecrimisil_status, estimated_value, notes, cadastre_status, is_active, is_deleted, created_by
)
SELECT 'GBZ-TMZ-005', 'Eskihisar Sahil Çay Bahçesi ve Ticari Büfe Alanı', 'DUKKAN', 'Eskihisar Mahallesi', '412', '3', 640,
       'Rekreasyon ve Ticari Ünite', 'BELEDIYE_MULKIYETI', 'Cilt 19 / Sayfa 44', 1, 'Emlak ve İstimlak Müdürlüğü',
       'Emlak İstimlak', DATE '2023-05-01', 1, 'Eskihisar Turizm İşl. Ltd. Şti.', '2886-2025-K21',
       DATE '2025-01-01', DATE '2028-12-31', 62000, 744000, 48.0, '2886 Düzenli Kira', 21500000,
       '2886 sayılı Devlet İhale Kanunu 45. madde ihalesi.', 'TAKBIS_BEKLIYOR', 1, 0, 'Sistem Yöneticisi'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM real_estates WHERE code = 'GBZ-TMZ-005');

INSERT INTO real_estates (
    code, name, property_type, neighborhood, block_number, parcel_number, area_sqm,
    zoning_status, ownership_status, deed_volume_page, department_id, department_name,
    allocation_unit, allocation_date, is_leased, estimated_value, notes, cadastre_status, is_active, is_deleted, created_by
)
SELECT 'GBZ-TMZ-006', 'Pelitli Makine İkmal ve Asfalt Şantiyesi Yerleşkesi', 'TESIS', 'Pelitli Mahallesi', '218', '14', 14200,
       'Belediye Hizmet ve Depolama Alanı', 'BELEDIYE_MULKIYETI', 'Cilt 64 / Sayfa 8', 11, 'Fen İşleri Müdürlüğü',
       'Makine İkmal Şefliği', DATE '2018-04-01', 0, 96000000,
       'Fen İşleri ve Destek Hizmetleri ortak araç/ekipman kampüsü.', 'TAKBIS_BEKLIYOR', 1, 0, 'Sistem Yöneticisi'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM real_estates WHERE code = 'GBZ-TMZ-006');

-- Kira Tahakkuk & Tahsilat Planlari
INSERT INTO real_estate_rent_schedules (real_estate_id, period_label, due_date, accrued_amount, collected_amount, late_fee_amount, status, receipt_no, collected_at, source_system)
SELECT r.id, '2026-09', DATE '2026-09-10', r.monthly_rent_amount, r.monthly_rent_amount, 0, 'TAHSIL_EDILDI', 'GBZ-GEL-2026-' || TO_CHAR(r.id) || '09', CURRENT_TIMESTAMP - NUMTODSINTERVAL(75, 'DAY'), 'GELIRLER_MUDURLUGU_SIMULASYON'
FROM real_estates r WHERE r.is_deleted = 0 AND r.is_leased = 1 AND r.monthly_rent_amount > 0
  AND NOT EXISTS (SELECT 1 FROM real_estate_rent_schedules rs WHERE rs.real_estate_id = r.id AND rs.period_label = '2026-09');

INSERT INTO real_estate_rent_schedules (real_estate_id, period_label, due_date, accrued_amount, collected_amount, late_fee_amount, status, receipt_no, collected_at, source_system)
SELECT r.id, '2026-10', DATE '2026-10-10', r.monthly_rent_amount, r.monthly_rent_amount, 0, 'TAHSIL_EDILDI', 'GBZ-GEL-2026-' || TO_CHAR(r.id) || '10', CURRENT_TIMESTAMP - NUMTODSINTERVAL(44, 'DAY'), 'GELIRLER_MUDURLUGU_SIMULASYON'
FROM real_estates r WHERE r.is_deleted = 0 AND r.is_leased = 1 AND r.monthly_rent_amount > 0
  AND NOT EXISTS (SELECT 1 FROM real_estate_rent_schedules rs WHERE rs.real_estate_id = r.id AND rs.period_label = '2026-10');

INSERT INTO real_estate_rent_schedules (real_estate_id, period_label, due_date, accrued_amount, collected_amount, late_fee_amount, status, source_system)
SELECT r.id, '2026-11', DATE '2026-11-10', r.monthly_rent_amount, 0, CASE WHEN MOD(r.id, 2) = 0 THEN ROUND(r.monthly_rent_amount * 0.035, 2) ELSE 0 END,
       CASE WHEN MOD(r.id, 2) = 0 THEN 'GECIKMEDE' ELSE 'TAHAKKUK_ETTI' END, 'GELIRLER_MUDURLUGU_SIMULASYON'
FROM real_estates r WHERE r.is_deleted = 0 AND r.is_leased = 1 AND r.monthly_rent_amount > 0
  AND NOT EXISTS (SELECT 1 FROM real_estate_rent_schedules rs WHERE rs.real_estate_id = r.id AND rs.period_label = '2026-11');

-- 3.3 SATIN ALMA SIPARISLERININ DURUM DUZELTMESI & YENI TESLIMATLAR + 5018 COK ASAMALI YEVMIYE FISLERI
UPDATE procurement_orders
SET status = 'TESLIM_ALINDI',
    final_amount = COALESCE(final_amount, estimated_budget),
    delivery_date = COALESCE(delivery_date, TRUNC(SYSDATE) - 5)
WHERE order_no = 'SAT-2026-0081' AND status = 'TESLIM_EDILDI';

INSERT INTO procurement_orders (order_no, title, department_id, department_name, procurement_type, supplier_name, estimated_budget, final_amount, status, requested_by, order_date, delivery_date, description)
SELECT 'SAT-2026-0118', 'Zabıta ve Saha Ekipleri İçin Endüstriyel El Terminali ve Termal Yazıcı Alımı', 14, 'Zabıta Müdürlüğü', '4734 / 19 Açık İhale', 'AselsanNet Bilişim A.Ş.', 640000, 618000, 'TESLIM_ALINDI', 'Destek Hizmetleri Müdürü', DATE '2026-10-04', DATE '2026-10-22', '35 adet barkod/QR/RFID saha sayım ve denetim terminali kesin kabulü tamamlandı.'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM procurement_orders WHERE order_no = 'SAT-2026-0118');

INSERT INTO procurement_orders (order_no, title, department_id, department_name, procurement_type, supplier_name, estimated_budget, final_amount, status, requested_by, order_date, delivery_date, description)
SELECT 'SAT-2026-0124', 'Ana Hizmet Binası Güneş Enerjisi İnvertör ve Kesintisiz Güç Kaynağı (UPS) Alımı', 1, 'Bilgi İşlem Müdürlüğü', 'DMO Katalog Alımı', 'DMO / Schneider Electric A.Ş.', 890000, 890000, 'TESLIM_ALINDI', 'Bilgi İşlem Müdürü', DATE '2026-10-18', DATE '2026-11-05', 'Veri merkezi 80 kVA modüler UPS ve akü kabini kabulü yapıldı.'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM procurement_orders WHERE order_no = 'SAT-2026-0124');

INSERT INTO procurement_orders (order_no, title, department_id, department_name, procurement_type, supplier_name, estimated_budget, final_amount, status, requested_by, order_date, delivery_date, description)
SELECT 'SAT-2026-0131', 'Belediye Hizmet Birimleri Yıllık Fotokopi Kağıdı ve Sarf Malzemesi Temini', 1, 'Destek Hizmetleri Müdürlüğü', 'DMO Katalog Alımı', 'DMO / Konika Kırtasiye A.Ş.', 245000, 238500, 'TESLIM_ALINDI', 'Destek Hizmetleri Müdürü', DATE '2026-11-01', DATE '2026-11-12', '150 hesap grubu tüketim ambarı kesin kabul.'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM procurement_orders WHERE order_no = 'SAT-2026-0131');

-- 5018 Acilis Devir Yevmiye Fisleri (Tasinir-Muhasebe Mutabakati icin 150/253/254/255 bakiyeleriyle uyumlu)
INSERT INTO accounting_vouchers (
    voucher_no, tif_account_code, debit_account, credit_account, amount,
    department_id, department_name, supplier_name, invoice_no, mys_sync_status,
    description, created_by, voucher_stage, vat_amount, stamp_tax_amount, budget_account_code
)
SELECT
    'DEVIR-2026-' || SUBSTR(COALESCE(a.tif_code, '255'), 1, 3),
    MIN(a.tif_code),
    CASE SUBSTR(COALESCE(a.tif_code, '255'), 1, 3)
        WHEN '150' THEN '150 - İlk Madde ve Malzemeler (Açılış Devir Borç)'
        WHEN '253' THEN '253 - Tesis, Makine ve Cihazlar (Açılış Devir Borç)'
        WHEN '254' THEN '254 - Taşıtlar Hesabı (Açılış Devir Borç)'
        ELSE '255 - Demirbaşlar Hesabı (Açılış Devir Borç)'
    END,
    '500 - Net Değer / Öz Kaynaklar Hesabı (Açılış Devir Alacak)',
    ROUND(COALESCE(SUM(a.acquisition_cost), 0), 2),
    1,
    'Mali Hizmetler Müdürlüğü (Konsolide Açılış)',
    '2025 Yıl Sonu Devir Bilançosu',
    'YILSONU-DEVIR-2026',
    'GONDERILDI_ONAYLANDI',
    '2026 Mali Yılı ' || SUBSTR(COALESCE(a.tif_code, '255'), 1, 3) || ' hesap grubu Taşınır Yönetim Hesabı açılış devir mutabakat kaydı.',
    'Mali Hizmetler Muhasebe Yetkilisi',
    'ACILIS_DEVIR',
    0,
    0,
    SUBSTR(COALESCE(a.tif_code, '255'), 1, 3) || '.00.00'
FROM assets a
WHERE a.is_deleted = 0
GROUP BY SUBSTR(COALESCE(a.tif_code, '255'), 1, 3)
HAVING NOT EXISTS (
    SELECT 1 FROM accounting_vouchers av
    WHERE av.voucher_no = 'DEVIR-2026-' || SUBSTR(COALESCE(a.tif_code, '255'), 1, 3)
);

-- Teslim alinan satinalmalar icin Cok Asamali TAHAKKUK + ODEME_EMRI yevmiye kayitlari
INSERT INTO accounting_vouchers (
    voucher_no, procurement_order_id, tif_account_code, debit_account, credit_account,
    amount, department_id, department_name, supplier_name, invoice_no,
    mys_sync_status, description, created_by, voucher_stage, vat_amount, stamp_tax_amount, budget_account_code
)
SELECT
    'MYS-2026-THK-' || LPAD(TO_CHAR(p.id), 4, '0'),
    p.id,
    CASE
        WHEN LOWER(p.title) LIKE '%araç%' OR LOWER(p.title) LIKE '%kamyon%' THEN '254.01.01.02'
        WHEN LOWER(p.title) LIKE '%ups%' OR LOWER(p.title) LIKE '%jeneratör%' THEN '253.02.05.06.01'
        WHEN LOWER(p.title) LIKE '%kağıt%' OR LOWER(p.title) LIKE '%sarf%' THEN '150.01.01'
        ELSE '255.02.01.01'
    END,
    CASE
        WHEN LOWER(p.title) LIKE '%araç%' OR LOWER(p.title) LIKE '%kamyon%' THEN '254 - Taşıtlar / 830 Bütçe Giderleri (Borç)'
        WHEN LOWER(p.title) LIKE '%ups%' OR LOWER(p.title) LIKE '%jeneratör%' THEN '253 - Tesis, Makine / 830 Bütçe Giderleri (Borç)'
        WHEN LOWER(p.title) LIKE '%kağıt%' OR LOWER(p.title) LIKE '%sarf%' THEN '150 - İlk Madde / 830 Bütçe Giderleri (Borç)'
        ELSE '255 - Demirbaşlar / 830 Bütçe Giderleri (Borç)'
    END,
    '320.01 Bütçe Emanetleri + 360.03 Damga Vergisi (Alacak)',
    ROUND(COALESCE(p.final_amount, p.estimated_budget, 0), 2),
    p.department_id,
    p.department_name,
    p.supplier_name,
    'FTR-2026-' || LPAD(TO_CHAR(p.id * 17), 6, '0'),
    'GONDERILDI_ONAYLANDI',
    p.order_no || ' Tahakkuk ve Ödeme Emri ön kaydı (%20 KDV ve binde 9,48 Damga Vergisi ayrıştırıldı): ' || p.title,
    'Mali Hizmetler Muhasebe Entegrasyonu',
    'TAHAKKUK',
    ROUND(COALESCE(p.final_amount, p.estimated_budget, 0) * 20.0 / 120.0, 2),
    ROUND((COALESCE(p.final_amount, p.estimated_budget, 0) / 1.20) * 0.00948, 2),
    '830.03.02 - Tüketim / Sermaye Giderleri'
FROM procurement_orders p
WHERE p.status = 'TESLIM_ALINDI'
  AND NOT EXISTS (SELECT 1 FROM accounting_vouchers av WHERE av.voucher_no = 'MYS-2026-THK-' || LPAD(TO_CHAR(p.id), 4, '0'));

INSERT INTO accounting_vouchers (
    voucher_no, procurement_order_id, tif_account_code, debit_account, credit_account,
    amount, department_id, department_name, supplier_name, invoice_no,
    mys_sync_status, description, created_by, voucher_stage, vat_amount, stamp_tax_amount, budget_account_code
)
SELECT
    'MYS-2026-ODM-' || LPAD(TO_CHAR(p.id), 4, '0'),
    p.id,
    CASE
        WHEN LOWER(p.title) LIKE '%araç%' OR LOWER(p.title) LIKE '%kamyon%' THEN '254.01.01.02'
        WHEN LOWER(p.title) LIKE '%ups%' OR LOWER(p.title) LIKE '%jeneratör%' THEN '253.02.05.06.01'
        WHEN LOWER(p.title) LIKE '%kağıt%' OR LOWER(p.title) LIKE '%sarf%' THEN '150.01.01'
        ELSE '255.02.01.01'
    END,
    '320.01 - Bütçe Emanetleri / Satıcılar (Borç Kapama)',
    '103.02 - Verilen Çekler ve Gönderme Emirleri (Alacak)',
    ROUND(COALESCE(p.final_amount, p.estimated_budget, 0) - ((COALESCE(p.final_amount, p.estimated_budget, 0) / 1.20) * 0.00948), 2),
    p.department_id,
    p.department_name,
    p.supplier_name,
    'FTR-2026-' || LPAD(TO_CHAR(p.id * 17), 6, '0'),
    'GONDERILDI_ONAYLANDI',
    p.order_no || ' Damga vergisi kesintisi sonrası net yüklenici ödeme emri gönderildi.',
    'Mali Hizmetler Harcama Muhasebesi',
    'ODEME_EMRI',
    0,
    0,
    '103.02.01 - Banka Gönderme Emri'
FROM procurement_orders p
WHERE p.status = 'TESLIM_ALINDI'
  AND NOT EXISTS (SELECT 1 FROM accounting_vouchers av WHERE av.voucher_no = 'MYS-2026-ODM-' || LPAD(TO_CHAR(p.id), 4, '0'));

-- Donemsel Amortisman Tahakkuk Kayitlari (2025 Yil Sonu + 2026 Donemsel)
INSERT INTO asset_depreciation_entries (
    fiscal_year, period_code, account_code, debit_account, credit_account,
    asset_count, gross_cost_total, period_depreciation, accumulated_depreciation, net_book_value,
    voucher_no, created_by
)
SELECT
    2026,
    '2026-Q4',
    SUBSTR(COALESCE(a.tif_code, '255'), 1, 3),
    '630.01.07 - Amortisman Giderleri (Borç)',
    '257.' || SUBSTR(SUBSTR(COALESCE(a.tif_code, '255'), 1, 3), 2, 2) || ' - Birikmiş Amortismanlar (Alacak)',
    COUNT(*),
    ROUND(COALESCE(SUM(a.acquisition_cost), 0), 2),
    ROUND(COALESCE(SUM(a.accumulated_depreciation), 0) * 0.25, 2),
    ROUND(COALESCE(SUM(a.accumulated_depreciation), 0), 2),
    ROUND(COALESCE(SUM(a.net_book_value), 0), 2),
    'AMR-2026-Q4-' || SUBSTR(COALESCE(a.tif_code, '255'), 1, 3),
    'Mali Hizmetler Amortisman Motoru'
FROM assets a
WHERE a.is_deleted = 0
  AND SUBSTR(COALESCE(a.tif_code, '255'), 1, 3) IN ('253', '254', '255')
GROUP BY SUBSTR(COALESCE(a.tif_code, '255'), 1, 3)
HAVING NOT EXISTS (
    SELECT 1 FROM asset_depreciation_entries ade
    WHERE ade.fiscal_year = 2026 AND ade.period_code = '2026-Q4'
      AND ade.account_code = SUBSTR(COALESCE(a.tif_code, '255'), 1, 3)
);

-- 3.4 CMMS PERIYODIK BAKIM SABLONLARI (PM SCHEDULES) VE ZENGIN IS EMIRLERI
INSERT INTO maintenance_pm_schedules (schedule_code, name, category, trigger_type, frequency_label, interval_days, interval_km_or_hours, department_id, department_name, vendor_name, sla_contract_id, last_done_date, next_due_date, priority, standard_ref, checklist_items)
SELECT 'PM-01', 'Hizmet Binaları Yolcu Asansörleri Aylık & Yıllık Muayene', 'Bina Tesisatı', 'TARIH', 'Aylık Bakım / Yıllık Yeşil Etiket', 30, 0, 1, 'Destek Hizmetleri Müdürlüğü', 'Kone / Otis Asansör Bakım ve Muayene Ltd.',
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-002' FETCH FIRST 1 ROWS ONLY),
       TRUNC(SYSDATE) - 27, TRUNC(SYSDATE) + 3, 'KRITIK', 'Asansör İşletme ve Bakım Yönetmeliği', 'Kabin halat kontrolü|Fren sistemi testi|Acil telefon ve aydınlatma|Kapı kilidi sensör kontrolü'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM maintenance_pm_schedules WHERE schedule_code = 'PM-01');

INSERT INTO maintenance_pm_schedules (schedule_code, name, category, trigger_type, frequency_label, interval_days, interval_km_or_hours, department_id, department_name, vendor_name, sla_contract_id, last_done_date, next_due_date, priority, standard_ref, checklist_items)
SELECT 'PM-02', 'Ana Hizmet Binası & Şantiyeler Dizel Jeneratör Bakımı', 'Elektrik / Güç Sistemleri', 'SAAT', '6 Aylık / 250 Saat', 180, 250, 1, 'Destek Hizmetleri Müdürlüğü', 'Aksa Güç Sistemleri Yetkili Servis A.Ş.',
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-001' FETCH FIRST 1 ROWS ONLY),
       TRUNC(SYSDATE) - 157, TRUNC(SYSDATE) + 23, 'NORMAL', 'TS HD 60364-5-551 Kesintisiz Güç Kaynağı', 'Yağ ve yakıt filtresi değişimi|Akü voltaj ölçümü|ATS otomatik transfer testi|Yük altında 30 dk test'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM maintenance_pm_schedules WHERE schedule_code = 'PM-02');

INSERT INTO maintenance_pm_schedules (schedule_code, name, category, trigger_type, frequency_label, interval_days, interval_km_or_hours, department_id, department_name, vendor_name, sla_contract_id, last_done_date, next_due_date, priority, standard_ref, checklist_items)
SELECT 'PM-03', 'İklimlendirme VRF & Chiller Soğutma Sistemleri Sezonluk Bakımı', 'HVAC / İklimlendirme', 'TARIH', 'Sezonluk (Yılda 2 Kez)', 180, 0, 1, 'Destek Hizmetleri Müdürlüğü', 'Daikin Kurumsal HVAC & İklimlendirme A.Ş.',
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-004' FETCH FIRST 1 ROWS ONLY),
       TRUNC(SYSDATE) - 172, TRUNC(SYSDATE) + 8, 'NORMAL', 'Binalarda Enerji Performansı Yönetmeliği', 'Gaz basınç ve kaçak kontrolü|Eşanjör ve filtre temizliği|Drenaj hattı kontrolü'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM maintenance_pm_schedules WHERE schedule_code = 'PM-03');

INSERT INTO maintenance_pm_schedules (schedule_code, name, category, trigger_type, frequency_label, interval_days, interval_km_or_hours, department_id, department_name, vendor_name, sla_contract_id, last_done_date, next_due_date, priority, standard_ref, checklist_items)
SELECT 'PM-04', 'Fen İşleri İş Makineleri 250 Saatlik Hidrolik ve Motor Bakımı', 'İş Makineleri', 'SAAT', '250 Çalışma Saati / 3 Aylık', 90, 250, 11, 'Fen İşleri Müdürlüğü', 'Borusan CAT İş Makineleri Kurumsal Servis',
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-003' FETCH FIRST 1 ROWS ONLY),
       TRUNC(SYSDATE) - 77, TRUNC(SYSDATE) + 13, 'KRITIK', 'İş Ekipmanları Sağlık ve Güvenlik Şartları', 'Hidrolik yağ basıncı|Kova pimi ve burç yağlama|Fren balatası kontrolü|Emniyet geri görüş kamerası'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM maintenance_pm_schedules WHERE schedule_code = 'PM-04');

INSERT INTO maintenance_pm_schedules (schedule_code, name, category, trigger_type, frequency_label, interval_days, interval_km_or_hours, department_id, department_name, vendor_name, sla_contract_id, last_done_date, next_due_date, priority, standard_ref, checklist_items)
SELECT 'PM-05', 'Resmi Hizmet Araçları 15.000 KM Periyodik Servis ve Muayene Hazırlığı', 'Araç ve Taşıtlar', 'KM', '15.000 KM veya Yıllık', 365, 15000, 11, 'Fen İşleri Müdürlüğü', 'Makine İkmal Garajı + Yetkili Servis',
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-003' FETCH FIRST 1 ROWS ONLY),
       TRUNC(SYSDATE) - 110, TRUNC(SYSDATE) + 25, 'NORMAL', '2918 Karayolları Trafik Muayene Yönetmeliği', 'Motor yağı ve tüm filtreler|Lastik diş derinliği ölçümü|Ön düzen ve rot-balans|Fren testi'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM maintenance_pm_schedules WHERE schedule_code = 'PM-05');

INSERT INTO maintenance_pm_schedules (schedule_code, name, category, trigger_type, frequency_label, interval_days, interval_km_or_hours, department_id, department_name, vendor_name, sla_contract_id, last_done_date, next_due_date, priority, standard_ref, checklist_items)
SELECT 'PM-06', 'Kent Aydınlatma Direkleri ve Akıllı Kavşak SCADA Pano Denetimi', 'Kent Altyapısı', 'TARIH', '3 Aylık Saha Kontrolü', 90, 0, 12, 'Park ve Bahçeler Müdürlüğü', 'Elektrik ve Aydınlatma Saha Ekibi',
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-001' FETCH FIRST 1 ROWS ONLY),
       TRUNC(SYSDATE) - 68, TRUNC(SYSDATE) + 22, 'NORMAL', 'TS EN 60598 Dış Aydınlatma Standardı', 'Kaçak akım rölesi testi|Topraklama direnci ölçümü|LED sürücü sıcaklık kontrolü'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM maintenance_pm_schedules WHERE schedule_code = 'PM-06');

-- Gercek zaman damgali ve SLA sozlesmeli CMMS is emirleri (hesaplanan SLA & MTTR icin)
INSERT INTO asset_maintenances (
    order_no, asset_id, sla_contract_id, maintenance_type, priority, vendor_or_technician,
    issue_description, resolution_note, cost, status, started_at, responded_at, completed_at,
    created_by, labor_hours, failure_code, root_cause, task_checklist
)
SELECT 'GBZ-BKM-2026-8101',
       (SELECT id FROM assets WHERE is_deleted = 0 ORDER BY id FETCH FIRST 1 ROWS ONLY),
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-001' FETCH FIRST 1 ROWS ONLY),
       'Periyodik Bakım', 'Yüksek', 'Aksa Güç Sistemleri Yetkili Servis A.Ş.',
       'Ana hizmet binası jeneratör ATS transfer panosu röle gecikmesi.',
       'ATS kontaktörü ve yardımcı röle değişti, yük testi başarılı.',
       4850, 'TAMAMLANDI',
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(14, 'DAY'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(14, 'DAY') + NUMTODSINTERVAL(75, 'MINUTE'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(14, 'DAY') + NUMTODSINTERVAL(4, 'HOUR'),
       'Sistem Yöneticisi', 3.5, 'ELK-ATS-02', 'Kontaktör bobin yorulması',
       'Güvenlik izolasyonu|Röle değişimi|Yük testi|Tutanak imzası'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM asset_maintenances WHERE order_no = 'GBZ-BKM-2026-8101');

INSERT INTO asset_maintenances (
    order_no, asset_id, sla_contract_id, maintenance_type, priority, vendor_or_technician,
    issue_description, resolution_note, cost, status, started_at, responded_at, completed_at,
    created_by, labor_hours, failure_code, root_cause, task_checklist
)
SELECT 'GBZ-BKM-2026-8102',
       (SELECT id FROM assets WHERE is_deleted = 0 ORDER BY id OFFSET 1 ROWS FETCH NEXT 1 ROWS ONLY),
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-002' FETCH FIRST 1 ROWS ONLY),
       'Arıza Onarım', 'Acil', 'Kone / Otis Asansör Bakım ve Muayene Ltd.',
       'Ana bina B blok yolcu asansörü 3. kat seviyeleme sensörü uyarısı.',
       'Manyetik kat algılayıcı değiştirildi, kalibrasyon yapıldı.',
       3200, 'TAMAMLANDI',
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(9, 'DAY'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(9, 'DAY') + NUMTODSINTERVAL(40, 'MINUTE'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(9, 'DAY') + NUMTODSINTERVAL(2, 'HOUR'),
       'Destek Hizmetleri', 2.0, 'ASN-SNS-01', 'Manyetik şalter arızası',
       'Kabin sabitleme|Sensör değişimi|Deneme sürüşü'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM asset_maintenances WHERE order_no = 'GBZ-BKM-2026-8102');

INSERT INTO asset_maintenances (
    order_no, asset_id, sla_contract_id, maintenance_type, priority, vendor_or_technician,
    issue_description, resolution_note, cost, status, started_at, responded_at, completed_at,
    created_by, labor_hours, spare_part_stock_id, spare_part_qty, failure_code, root_cause, task_checklist
)
SELECT 'GBZ-BKM-2026-8103',
       COALESCE((SELECT asset_id FROM fleet_vehicles WHERE id = 2), (SELECT id FROM assets WHERE is_deleted = 0 ORDER BY id FETCH FIRST 1 ROWS ONLY)),
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-003' FETCH FIRST 1 ROWS ONLY),
       'Arıza Onarım', 'Yüksek', 'Borusan CAT İş Makineleri Kurumsal Servis',
       'JCB 3CX kazıcı yükleyici arka bom hidrolik hortum sızıntısı ve basınç düşüşü.',
       'Yüksek basınçlı hidrolik hortum yenilendi ve ISO VG 46 hidrolik yağ tamamlandı.',
       16800, 'TAMAMLANDI',
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(6, 'DAY'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(6, 'DAY') + NUMTODSINTERVAL(3, 'HOUR'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(6, 'DAY') + NUMTODSINTERVAL(14, 'HOUR'),
       'Fen İşleri Müdürü', 6.5,
       (SELECT id FROM stock_items WHERE item_code = 'STK-ARC-001' FETCH FIRST 1 ROWS ONLY),
       1, 'HID-HRT-04', 'Aşınmaya bağlı yüksek basınç hortum çatlağı',
       'Basınç tahliyesi|Hortum söküm/montaj|Hidrolik yağ ikmali|Sızdırmazlık testi'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM asset_maintenances WHERE order_no = 'GBZ-BKM-2026-8103');

INSERT INTO asset_maintenances (
    order_no, asset_id, sla_contract_id, maintenance_type, priority, vendor_or_technician,
    issue_description, resolution_note, cost, status, started_at, responded_at, completed_at,
    created_by, labor_hours, failure_code, root_cause, task_checklist
)
SELECT 'GBZ-BKM-2026-8104',
       (SELECT id FROM assets WHERE is_deleted = 0 ORDER BY id OFFSET 2 ROWS FETCH NEXT 1 ROWS ONLY),
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-004' FETCH FIRST 1 ROWS ONLY),
       'Periyodik Bakım', 'Normal', 'Daikin Kurumsal HVAC & İklimlendirme A.Ş.',
       'Sistem odası hassas kontrollü klima kompresör yüksek sıcaklık alarmı.',
       'Kondenser temizlendi, R410A gaz basıncı dengelendi.',
       5400, 'TAMAMLANDI',
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(3, 'DAY'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(3, 'DAY') + NUMTODSINTERVAL(90, 'MINUTE'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(3, 'DAY') + NUMTODSINTERVAL(6, 'HOUR'),
       'Bilgi İşlem Müdürü', 4.0, 'HVAC-KND-03', 'Dış ünite kondenser kirlenmesi',
       'Kimyasal yıkama|Basınç ölçümü|24 saat izleme'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM asset_maintenances WHERE order_no = 'GBZ-BKM-2026-8104');

-- Alo 153 kaydina (ALO153-2026-0389) gercek CMMS is emri FK bagi kur
INSERT INTO asset_maintenances (
    order_no, asset_id, infra_asset_id, sla_contract_id, maintenance_type, priority,
    vendor_or_technician, issue_description, resolution_note, cost, status,
    started_at, responded_at, completed_at, created_by, labor_hours, failure_code, root_cause, task_checklist
)
SELECT 'GBZ-BKM-2026-1530',
       ua.asset_id,
       ua.id,
       (SELECT id FROM maintenance_sla_contracts WHERE contract_no = 'SLA-2026-001' FETCH FIRST 1 ROWS ONLY),
       'Saha / Vatandaş Bildirimi Onarımı', 'Normal', 'Elektrik ve Aydınlatma Saha Ekibi',
       '[ALO153-2026-0389 - Eskihisar Mah.] Eskihisar sahilindeki akıllı bankın USB şarj portu çalışmıyor.',
       'Solar regülatör sigortası ve 5V USB dönüştürücü kart yenilendi.',
       1450, 'TAMAMLANDI',
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(2, 'DAY'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(2, 'DAY') + NUMTODSINTERVAL(1, 'HOUR'),
       CURRENT_TIMESTAMP - NUMTODSINTERVAL(2, 'DAY') + NUMTODSINTERVAL(5, 'HOUR'),
       'Park ve Bahçeler Operasyon', 2.5, 'CBS-SOL-01', 'Nem kaynaklı DC-DC dönüştürücü arızası',
       'Solar enerji kesimi|USB modül değişimi|IP67 izolasyon|Gerilim testi'
FROM urban_infrastructure_assets ua
WHERE ua.asset_code = 'CBS-KMB-003'
  AND NOT EXISTS (SELECT 1 FROM asset_maintenances WHERE order_no = 'GBZ-BKM-2026-1530');

UPDATE citizen_service_requests c
SET c.linked_maintenance_id = (SELECT m.id FROM asset_maintenances m WHERE m.order_no = c.linked_maintenance_order_no FETCH FIRST 1 ROWS ONLY)
WHERE c.linked_maintenance_order_no IS NOT NULL
  AND c.linked_maintenance_id IS NULL;

-- 3.5 MEVCUT ONAY TALEPLERI ICIN COK UYELI KOMISYON IMZA ZINCIRI TOHUM VERISI
INSERT INTO approval_commission_signatures (approval_request_id, step_order, member_role, signer_user_id, signer_name, signer_title, decision, signed_at, signature_hash, notes)
SELECT ar.id, 1, 'TASINIR_KAYIT_YETKILISI', ar.requester_id, ar.requester_name, 'Taşınır Kayıt Yetkilisi (Teklif Eden)', 'ONAYLANDI', ar.requested_at,
       LOWER(RAWTOHEX(STANDARD_HASH('KOM-1-' || TO_CHAR(ar.id) || '-' || ar.request_number, 'SHA256'))),
       'Fiziki muayene sonucu kayıttan düşme teklifi düzenlendi.'
FROM approval_requests ar
WHERE NOT EXISTS (SELECT 1 FROM approval_commission_signatures acs WHERE acs.approval_request_id = ar.id AND acs.step_order = 1);

INSERT INTO approval_commission_signatures (approval_request_id, step_order, member_role, signer_user_id, signer_name, signer_title, decision, signed_at, signature_hash, notes)
SELECT ar.id, 2, 'TEKNIK_UYE',
       (SELECT id FROM system_users WHERE username = 'fen_isleri_mudur' FETCH FIRST 1 ROWS ONLY),
       'Müh. Fatih Koç / Teknik İnceleme Üyesi', 'Değer Tespit Komisyonu Teknik Üyesi',
       CASE WHEN ar.status = 'APPROVED' THEN 'ONAYLANDI' ELSE 'BEKLIYOR' END,
       CASE WHEN ar.status = 'APPROVED' THEN ar.decided_at ELSE NULL END,
       CASE WHEN ar.status = 'APPROVED' THEN LOWER(RAWTOHEX(STANDARD_HASH('KOM-2-' || TO_CHAR(ar.id), 'SHA256'))) ELSE NULL END,
       CASE WHEN ar.status = 'APPROVED' THEN 'Ekonomik onarım ömrünü tamamladığı teknik raporla onaylandı.' ELSE NULL END
FROM approval_requests ar
WHERE NOT EXISTS (SELECT 1 FROM approval_commission_signatures acs WHERE acs.approval_request_id = ar.id AND acs.step_order = 2);

INSERT INTO approval_commission_signatures (approval_request_id, step_order, member_role, signer_user_id, signer_name, signer_title, decision, signed_at, signature_hash, notes)
SELECT ar.id, 3, 'KOMISYON_BASKANI_HARCAMA_YETKILISI',
       CASE WHEN ar.approver_id IS NOT NULL THEN ar.approver_id ELSE (SELECT id FROM system_users WHERE role = 'ADMIN' ORDER BY id FETCH FIRST 1 ROWS ONLY) END,
       COALESCE(ar.approver_name, 'Harcama Yetkilisi / Komisyon Başkanı'), 'Harcama Yetkilisi ve Komisyon Başkanı',
       CASE WHEN ar.status = 'APPROVED' THEN 'ONAYLANDI' WHEN ar.status = 'REJECTED' THEN 'REDDEDILDI' ELSE 'BEKLIYOR' END,
       ar.decided_at,
       CASE WHEN ar.status IN ('APPROVED', 'REJECTED') THEN LOWER(RAWTOHEX(STANDARD_HASH('KOM-3-' || TO_CHAR(ar.id), 'SHA256'))) ELSE NULL END,
       ar.rejection_reason
FROM approval_requests ar
WHERE NOT EXISTS (SELECT 1 FROM approval_commission_signatures acs WHERE acs.approval_request_id = ar.id AND acs.step_order = 3);

-- 3.6 EK ORNEK-7 TASINIR ISTEK & DEVIR KAYITLARI VE ALT BILESEN YUKSELTMELERI
INSERT INTO tasinir_requisitions (request_no, request_type, tif_code, item_name, quantity, unit, source_department_id, source_department_name, target_department_id, target_department_name, requested_by, approved_by, status, justification, decision_note)
SELECT 'IST-2026-00411', 'BIRIM_ICI_TALEP', '150.01.01', 'A4 80gr Fotokopi Kağıdı ve Arşiv Klasör Seti', 40, 'Koli', 1, 'Merkez Taşınır Ana Ambarı', 14, 'Zabıta Müdürlüğü', 'Zabıta İdari İşler', 'Destek Hizmetleri Müdürü', 'KARSILANDI', '2026 4. çeyrek denetim ve tutanak baskı ihtiyacı.', 'TİF-150-881 ile ambar çıkışı onaylandı.'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_requisitions WHERE request_no = 'IST-2026-00411');

INSERT INTO tasinir_requisitions (request_no, request_type, tif_code, item_name, quantity, unit, source_department_id, source_department_name, target_department_id, target_department_name, requested_by, approved_by, status, justification, decision_note)
SELECT 'IST-2026-00418', 'AMBAR_DEVIR', '255.02.01.01.02', 'Kurumsal Dizüstü Bilgisayar (Birim Devri)', 3, 'Adet', 1, 'Bilgi İşlem Bilişim Ambarı', 11, 'Fen İşleri Müdürlüğü', 'Fen İşleri Şefi', 'Bilgi İşlem Müdürü', 'ONAYLANDI', 'Saha kontrol mühendisleri için CAD/CBS dizüstü ihtiyacı.', 'Taşınır devir TİF düzenleniyor.'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_requisitions WHERE request_no = 'IST-2026-00418');

INSERT INTO tasinir_requisitions (request_no, request_type, tif_code, item_name, quantity, unit, source_department_id, source_department_name, target_department_id, target_department_name, requested_by, status, justification)
SELECT 'IST-2026-00425', 'MUDURLUK_ARASI_DEVIR', '253.02.05.06.01', 'Portatif Saha Jeneratörü (7.5 kVA)', 1, 'Adet', 11, 'Fen İşleri Şantiye Ambarı', 12, 'Park ve Bahçeler Müdürlüğü', 'Park ve Bahçeler Şefi', 'BEKLIYOR', 'Tatlıkuyu rekreasyon alanı gece aydınlatma çalışması için geçici devir.'
FROM dual WHERE NOT EXISTS (SELECT 1 FROM tasinir_requisitions WHERE request_no = 'IST-2026-00425');

