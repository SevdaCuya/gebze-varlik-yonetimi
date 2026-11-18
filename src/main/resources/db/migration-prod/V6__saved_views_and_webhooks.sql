-- ============================================================================
-- V6: Özel Rapor Kayıtlı Görünümleri ve Webhook Entegrasyon Katmanı
-- Oracle Database 19c & 23ai uyumlu DDL ve indeksler (Prod Eşdeğeri)
-- ============================================================================

-- 1. Özel Rapor Kayıtlı Görünümleri (Custom Report Saved Views)
CREATE TABLE custom_report_views (
    id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    view_name VARCHAR2(100) NOT NULL,
    description VARCHAR2(255),
    selected_columns CLOB NOT NULL,
    filter_criteria CLOB,
    created_by VARCHAR2(100) NOT NULL,
    is_public NUMBER(1) DEFAULT 1 NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_crv_is_public CHECK (is_public IN (0, 1))
);

CREATE INDEX idx_crv_name ON custom_report_views(view_name);

-- Varsayılan Kurumsal Rapor Görünümleri
INSERT INTO custom_report_views (view_name, description, selected_columns, filter_criteria, created_by, is_public)
VALUES (
    'Genel Yönetici Envanter Özeti',
    'Temel varlık kimlik, müdürlük, yerleşke ve defter değeri sütunları',
    '["code","barcode","name","category","department","location","cost","netBookValue","status"]',
    '{}',
    'Sistem Yöneticisi',
    1
);

INSERT INTO custom_report_views (view_name, description, selected_columns, filter_criteria, created_by, is_public)
VALUES (
    'Bilişim ve Sunucu Garanti Takip Raporu',
    'Bilgi İşlem Müdürlüğü sunucu, ağ ve bilgisayar donanımlarının garanti süreleri',
    '["code","name","category","department","assignee","purchaseDate","warrantyEnd","status"]',
    '{"category":"Bilişim Donanımları"}',
    'Sistem Yöneticisi',
    1
);

INSERT INTO custom_report_views (view_name, description, selected_columns, filter_criteria, created_by, is_public)
VALUES (
    'Depoda Tahsise Hazır Demirbaşlar',
    'Hiçbir personele zimmetli olmayan, ambarlarda beklemede bulunan varlıklar',
    '["code","barcode","name","category","department","location","cost","status"]',
    '{"status":"KAYDEDILDI"}',
    'Sistem Yöneticisi',
    1
);

-- 2. Webhook Abonelikleri (Webhook Subscriptions)
CREATE TABLE webhook_subscriptions (
    id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    target_url VARCHAR2(500) NOT NULL,
    secret_key VARCHAR2(128) NOT NULL,
    subscribed_events VARCHAR2(500) NOT NULL,
    description VARCHAR2(255),
    is_active NUMBER(1) DEFAULT 1 NOT NULL,
    failure_count NUMBER(5) DEFAULT 0 NOT NULL,
    last_delivery_at TIMESTAMP,
    last_status_code NUMBER(4),
    created_by VARCHAR2(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_ws_is_active CHECK (is_active IN (0, 1))
);

CREATE INDEX idx_ws_active ON webhook_subscriptions(is_active);

-- 3. Webhook Teslimat Günlüğü (Webhook Delivery Logs)
CREATE TABLE webhook_delivery_logs (
    id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subscription_id NUMBER NOT NULL REFERENCES webhook_subscriptions(id) ON DELETE CASCADE,
    event_type VARCHAR2(100) NOT NULL,
    payload CLOB NOT NULL,
    response_status NUMBER(4),
    response_body VARCHAR2(1000),
    is_success NUMBER(1) NOT NULL,
    duration_ms NUMBER(8),
    attempt_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_wdl_is_success CHECK (is_success IN (0, 1))
);

CREATE INDEX idx_wdl_sub_time ON webhook_delivery_logs(subscription_id, attempt_time DESC);

-- Örnek Webhook Aboneliği (EBYS & ERP Entegrasyon Simülasyonu)
INSERT INTO webhook_subscriptions (target_url, secret_key, subscribed_events, description, is_active, created_by)
VALUES (
    'https://ebys.gebze.bel.tr/api/webhooks/asset-events',
    'sec_gebze_ebys_live_webhook_key_2026',
    'ASSET_CREATED,ASSET_TRANSFERRED,DISPOSAL_DECIDED,ASSIGNMENT_CREATED',
    'Gebze Belediyesi EBYS Entegrasyon Uç Noktası',
    1,
    'Sistem Yöneticisi'
);
