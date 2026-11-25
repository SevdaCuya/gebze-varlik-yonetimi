-- =============================================================================
-- GEBZE-EKYS V27: Açılış, Dashboard ve Hiyerarşi Performans Örtücü İndeksleri
-- 16.445+ varlık üzerinde tablo taraması yapmadan (Index Fast Full Scan) özet üretir
-- =============================================================================

BEGIN
    EXECUTE IMMEDIATE 'CREATE INDEX idx_assets_floor_id ON assets(floor_id)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 AND SQLCODE != -1408 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'CREATE INDEX idx_assets_sub_unit_id ON assets(sub_unit_id)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 AND SQLCODE != -1408 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'CREATE INDEX idx_assets_dash_cov ON assets(is_deleted, is_active, department_id, status, estimated_value)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 AND SQLCODE != -1408 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'CREATE INDEX idx_assets_loc_cov ON assets(is_deleted, is_active, building_id, floor_id, room_id)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 AND SQLCODE != -1408 THEN RAISE; END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'CREATE INDEX idx_movements_asset_id_desc ON asset_movements(id DESC, asset_id)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -955 AND SQLCODE != -1408 THEN RAISE; END IF;
END;
/
