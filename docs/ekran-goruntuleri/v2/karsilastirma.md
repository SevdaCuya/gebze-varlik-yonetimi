# GEBZE-EKYS — v1 ve v2 Ekran Görüntüsü Karşılaştırması

Bu belge, `premium-ui-final` (B1–B9) çıktıları ile `premium-ui-v2` (C1–C8) çıktılarının canlı `http://localhost:8080` (Docker Oracle 23ai `FREEPDB1`) üzerinde karşılaştırmalı doğrulamasını özetler.

## 1. Ana Ekran Karşılaştırma Tablosu (1920×1080)

| Modül / Tema | v1 Referansı (`premium-ui-final`) | v2 Çıktısı (`premium-ui-v2`) | Temel İyileştirmeler |
| :--- | :--- | :--- | :--- |
| **Giriş (Açık)** | [01-login-light.png](../01-login-light.png) | [login-light.png](1920x1080/login-light.png) | İki bölmeli (`lg:grid-cols-12`) kurumsal marka alanı, SVG amblem + ızgara deseni, Caps Lock uyarısı, ferah form kartı |
| **Giriş (Koyu)** | [02-login-dark.png](../02-login-dark.png) | [login-dark.png](1920x1080/login-dark.png) | Katmanlı koyu slate zeminler, AA uyumlu form kenarlıkları ve odak halkası |
| **Pano (Açık)** | [03-dashboard-light.png](../03-dashboard-light.png) | [dashboard-light.png](1920x1080/dashboard-light.png) | `tr-TR` tarihli hero karşılama şeridi, ilk ekranda 3 öncelik kartı, bağımlılıksız SVG sparkline KPI kartları, Okabe-Ito renk körlüğü uyumlu çubuklar |
| **Pano (Koyu)** | [04-dashboard-dark.png](../04-dashboard-dark.png) | [dashboard-dark.png](1920x1080/dashboard-dark.png) | Salt siyah yerine katmanlı `#0b0f19` / `#111827` / `#182234` yüzey ayrımı ve net kontrast |
| **Varlık Envanteri (Açık)** | [05-assets-light.png](../05-assets-light.png) | [assets-light.png](1920x1080/assets-light.png) | Ortak `PageHeader`, tek satırlı araç çubuğu, yapışkan başlık gölgesi, tutarlı `StatusBadge` |
| **Varlık Envanteri (Koyu)** | [06-assets-dark.png](../06-assets-dark.png) | [assets-dark.png](1920x1080/assets-dark.png) | `color-scheme: dark` uyumlu onay kutuları, hover vurgulu sakin satır hiyerarşisi |
| **Varlık Detayı (Açık)** | [07-asset-detail-light.png](../07-asset-detail-light.png) | [asset-detail-light.png](1920x1080/asset-detail-light.png) | Üstte sade kimlik kartı + QR, klavye erişimli 6 sekme çubuğu, iki sütunlu künye ve dikey yaşam döngüsü zaman çizelgesi |
| **Varlık Detayı (Koyu)** | [08-asset-detail-dark.png](../08-asset-detail-dark.png) | [asset-detail-dark.png](1920x1080/asset-detail-dark.png) | Alt vurgu çizgili sekme çubuğu ve okunaklı koyu bilgi kartları |
| **Personel (Açık / Koyu)** | [09-personnel-light.png](../09-personnel-light.png) | [personnel-light.png](1920x1080/personnel-light.png) / [personnel-dark.png](1920x1080/personnel-dark.png) | Arama ve müdürlük süzgecinin `DataTable` araç çubuğuna birleştirilmesi + v2 koyu tema görüntüsü |
| **Denetim Günlüğü (Açık / Koyu)** | [10-audit-logs-light.png](../10-audit-logs-light.png) | [audit-logs-light.png](1920x1080/audit-logs-light.png) / [audit-logs-dark.png](1920x1080/audit-logs-dark.png) | Parlak mor vurguların kurumsal nötr slate tasarımına taşınması ve `tabular-nums` hizalaması |

## 2. Çoklu Çözünürlük, Taşma ve Erişilebilirlik Doğrulaması

| Çözünürlük | Üretilen PNG | Yatay Taşma (`scrollWidth <= innerWidth + 1`) | WCAG 2.0 AA (`@axe-core/playwright`) |
| :--- | :---: | :--- | :--- |
| **1366×768** (`docs/ekran-goruntuleri/v2/1366x768/`) | 12 (6 modül × açık/koyu) | 0 taşma (tüm modüller doğrulandı) | 0 ciddi / kritik ihlal |
| **1920×1080** (`docs/ekran-goruntuleri/v2/1920x1080/`) | 12 (6 modül × açık/koyu) | 0 taşma (tüm modüller doğrulandı) | 0 ciddi / kritik ihlal |
| **2560×1440** (`docs/ekran-goruntuleri/v2/2560x1440/`) | 12 (6 modül × açık/koyu) | 0 taşma (`max-w-[1600px] mx-auto` ile dengeli merkezleme) | 0 ciddi / kritik ihlal |

> Toplam **36** adet v2 ekran görüntüsü canlı Spring Boot + React üretim paketi (`localhost:8080`) üzerinden `frontend/e2e/capture-v2-screenshots.spec.ts` ile üretilmiştir.
