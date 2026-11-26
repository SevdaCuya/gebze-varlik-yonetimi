-- ============================================================================
-- V30__integrity_hardening.sql
-- FAZ B: Veri Modeli Sertleştirme, Mali Alanlar ve Komisyon İmza Bütünlüğü
-- ============================================================================

-- ----------------------------------------------------------------------------
-- B1: ASSETS.TIF_CODE Varsayılan Değerinin Kaldırılması ve Yaprak Kod Kısıtı
-- ----------------------------------------------------------------------------
-- 255.02.01.01 varsayılanı kaldırılıyor; eksik kod girişi sessizce geçerli sayılamaz.
ALTER TABLE assets MODIFY (tif_code DEFAULT NULL);

-- TIF_CODE alanına yalnızca yaprak düzeydeki (is_leaf = 1) kodların girilmesini sağlayan tetikleyici
CREATE OR REPLACE TRIGGER trg_assets_tif_leaf_check
BEFORE INSERT OR UPDATE OF tif_code ON assets
FOR EACH ROW
DECLARE
    v_is_leaf NUMBER(1);
BEGIN
    IF :NEW.tif_code IS NOT NULL THEN
        BEGIN
            SELECT is_leaf INTO v_is_leaf
            FROM tasinir_codes
            WHERE full_code = :NEW.tif_code;

            IF v_is_leaf != 1 THEN
                RAISE_APPLICATION_ERROR(-20001, 'TIF_CODE yalnizca yaprak duzeydeki (is_leaf = 1) tasinir kodlarindan secilebilir: ' || :NEW.tif_code);
            END IF;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(-20002, 'Gecersiz TIF_CODE: Tasinir kod listesinde bulunamadi: ' || :NEW.tif_code);
        END;
    END IF;
END;
/

-- ----------------------------------------------------------------------------
-- B2: Net Defter Değeri Matematiksel Bütünlüğü ve Rayiç/Maliyet Alan Ayrımı
-- ----------------------------------------------------------------------------
-- Tarihsel yuvarlama ve veri artış tutarlarını net defter değeriyle senkronize et
UPDATE assets
SET net_book_value = ROUND(NVL(acquisition_cost, 0) + NVL(value_increase_cost, 0) + NVL(revaluation_amount, 0) - NVL(accumulated_depreciation, 0), 2);

-- Negatif net defter değeri oluşmasını engelleyen kısıt
ALTER TABLE assets ADD CONSTRAINT chk_assets_nbv_non_negative
    CHECK (net_book_value >= 0);

-- Finansal formül bütünlüğü kısıtı
ALTER TABLE assets ADD CONSTRAINT chk_assets_nbv_formula
    CHECK (net_book_value = ROUND(NVL(acquisition_cost, 0) + NVL(value_increase_cost, 0) + NVL(revaluation_amount, 0) - NVL(accumulated_depreciation, 0), 2));

-- Finansal alanlar güncellendiğinde net_book_value değerini otomatik hesaplayan tetikleyici
CREATE OR REPLACE TRIGGER trg_assets_calc_nbv
BEFORE INSERT OR UPDATE OF acquisition_cost, value_increase_cost, revaluation_amount, accumulated_depreciation ON assets
FOR EACH ROW
BEGIN
    :NEW.net_book_value := ROUND(NVL(:NEW.acquisition_cost, 0) + NVL(:NEW.value_increase_cost, 0) + NVL(:NEW.revaluation_amount, 0) - NVL(:NEW.accumulated_depreciation, 0), 2);
    IF :NEW.net_book_value < 0 THEN
        RAISE_APPLICATION_ERROR(-20004, 'Net Defter Degeri negatif olamaz: ' || :NEW.net_book_value);
    END IF;
END;
/

COMMENT ON COLUMN assets.estimated_value IS 'Varlığın güncel piyasa/rayiç değerleme bedeli (Ekspertiz/Komisyon). Maliyet bedeli veya muhasebe net defter değeri yerine KULLANILAMAZ.';
COMMENT ON COLUMN assets.acquisition_cost IS 'Maliyet bedeli (Edinim tutarı). Taşınır Mal Yönetmeliği ve Muhasebe mevzuatına esas tutardır.';
COMMENT ON COLUMN assets.net_book_value IS 'Net Defter Değeri: acquisition_cost + value_increase_cost + revaluation_amount - accumulated_depreciation formülüyle hesaplanan yasal net değer.';

-- ----------------------------------------------------------------------------
-- B3: STATUS vs LIFECYCLE_STATUS Tek Doğruluk Kaynağı (SSOT) Senkronizasyonu
-- ----------------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_assets_sync_lifecycle
BEFORE INSERT OR UPDATE ON assets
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
        -- Eğer STATUS tek başına güncelleniyorsa, lifecycle_status türetilir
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

    -- SSOT: LIFECYCLE_STATUS değeri esas alınır
    :NEW.lifecycle_status := v_lc;
    :NEW.status := CASE v_lc
        WHEN 'SATIN_ALINDI' THEN 'Depoda'
        WHEN 'KAYDEDILDI' THEN 'Depoda'
        WHEN 'ZIMMETLENDI' THEN 'Zimmetli'
        WHEN 'KULLANIMDA' THEN 'Aktif'
        WHEN 'BAKIMDA' THEN 'Bakımda'
        WHEN 'HURDAYA_AYRILDI' THEN 'Hurda'
        WHEN 'SATILDI' THEN 'Satıldı'
        WHEN 'DEVREDILDI' THEN 'Devredildi'
        WHEN 'BAGISLANDI' THEN 'Bağışlandı'
        WHEN 'ZAYIAT_CALINMA' THEN 'Zayi'
        ELSE 'Pasif'
    END;
    :NEW.is_active := CASE WHEN v_lc IN ('SATIN_ALINDI','KAYDEDILDI','ZIMMETLENDI','KULLANIMDA','BAKIMDA') THEN 1 ELSE 0 END;
END;
/

COMMENT ON COLUMN assets.lifecycle_status IS 'Varlık Yaşam Döngüsü Tek Doğruluk Kaynağı (SSOT). Örn: KAYDEDILDI, ZIMMETLENDI, KULLANIMDA, BAKIMDA, HURDAYA_AYRILDI vb.';
COMMENT ON COLUMN assets.status IS 'Kullanıcı arayüzü ve geriye dönük uyumluluk için lifecycle_status alanından otomatik türetilen etiket.';

-- ----------------------------------------------------------------------------
-- B5: APPROVAL_COMMISSION_SIGNATURES Simülasyon Ayrımı ve İmza Tarih Kontrolü
-- ----------------------------------------------------------------------------
ALTER TABLE approval_commission_signatures ADD (
    is_backfill NUMBER(1) DEFAULT 0 NOT NULL,
    signature_type VARCHAR2(32 CHAR) DEFAULT 'SIMULATION' NOT NULL
);

-- Önceden oluşturulmuş 150 adet komisyon imza taslağını simülasyon olarak etiketle
UPDATE approval_commission_signatures
SET is_backfill = 1,
    signature_type = 'SIMULATION';

-- İmza tarihinin talep tarihinden önce olmasını engelleyen tetikleyici
CREATE OR REPLACE TRIGGER trg_commission_sig_date_check
BEFORE INSERT OR UPDATE OF signed_at ON approval_commission_signatures
FOR EACH ROW
DECLARE
    v_requested_at TIMESTAMP WITH TIME ZONE;
BEGIN
    IF :NEW.signed_at IS NOT NULL THEN
        SELECT requested_at INTO v_requested_at
        FROM approval_requests
        WHERE id = :NEW.approval_request_id;

        IF :NEW.signed_at < v_requested_at THEN
            RAISE_APPLICATION_ERROR(-20003, 'Komisyon imza tarihi (' || TO_CHAR(:NEW.signed_at, 'YYYY-MM-DD HH24:MI:SS') || ') onay talep tarihinden (' || TO_CHAR(v_requested_at, 'YYYY-MM-DD HH24:MI:SS') || ') once olamaz.');
        END IF;
    END IF;
END;
/

COMMENT ON COLUMN approval_commission_signatures.is_backfill IS '1: Önceden doldurulmuş simülasyon/taslak imza satırı, 0: Canlı sistemde yetkili tarafından atılmış imza';
COMMENT ON COLUMN approval_commission_signatures.signature_type IS 'İmza türü: SIMULATION, E_IMZA, MOBIL_IMZA, ISLAK_IMZA';
