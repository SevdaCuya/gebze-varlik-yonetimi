# GEBZE-EKYS — v2 ve v3 Masaüstü Kabuğu Karşılaştırması

Bu belge, `premium-ui-v2` (C1–C8) arayüzü ile `desktop-shell-v3` (D1–D8 — Gerçek Masaüstü Uygulaması Hissi) sürümünün canlı `http://localhost:8080` (Docker Oracle 23ai `FREEPDB1`) üzerindeki karşılaştırmalı doğrulamasını özetler.

## 1. Ana Ekran Karşılaştırma Tablosu (1920×1080)

| Modül / Tema | v2 Referansı (`premium-ui-v2`) | v3 Çıktısı (`desktop-shell-v3`) | Masaüstü Pencere Kabuğu Kazanımları |
| :--- | :--- | :--- | :--- |
| **Giriş (Açık)** | [v2/login-light.png](../v2/1920x1080/login-light.png) | [login-light.png](1920x1080/login-light.png) | `h-[100dvh]` belge gövde kayması kilidi, PWA `manifest.webmanifest` ve yerel PNG ikon desteği |
| **Giriş (Koyu)** | [v2/login-dark.png](../v2/1920x1080/login-dark.png) | [login-dark.png](1920x1080/login-dark.png) | Katmanlı koyu slate zeminler ve gövde kaymasız pencere oturuşu |
| **Pano (Açık)** | [v2/dashboard-light.png](../v2/1920x1080/dashboard-light.png) | [dashboard-light.png](1920x1080/dashboard-light.png) | Tam genişlik `42px` başlık + `Dosya/Düzen/Görünüm/Varlık/Raporlar/Yardım` menü çubuğu, hero yerine tek satır "Bugün" özet şeridi, `26px` durum çubuğu |
| **Pano (Koyu)** | [v2/dashboard-dark.png](../v2/1920x1080/dashboard-dark.png) | [dashboard-dark.png](1920x1080/dashboard-dark.png) | Sıfır belge kayması, üst başlıkta kompakt arama pill'i, alt durum çubuğunda canlı eşitleme & yoğunluk seçici |
| **Varlık Envanteri (Açık)** | [v2/assets-light.png](../v2/1920x1080/assets-light.png) | [assets-light.png](1920x1080/assets-light.png) | `SplitPane` ile sağda yeniden boyutlandırılabilir önizleme paneli, çoklu sekme şeridi, sağ tık bağlam menüsü, `Ctrl/Shift` çoklu seçim |
| **Varlık Envanteri (Koyu)** | [v2/assets-dark.png](../v2/1920x1080/assets-dark.png) | [assets-dark.png](1920x1080/assets-dark.png) | Ana/Detay bölünmüş düzen, 13px varsayılan masaüstü yoğunluğu, durum çubuğunda kayıt özeti (`15 / 10.001 kayıt`) |
| **Varlık Detayı (Açık)** | [v2/asset-detail-light.png](../v2/1920x1080/asset-detail-light.png) | [asset-detail-light.png](1920x1080/asset-detail-light.png) | Gerçek varlık kodu ve adıyla güncellenen çalışma sekmesi başlığı, satır içi kompakt sayfa yolu (`Ana Ekran > Varlık Envanteri > ...`) |
| **Varlık Detayı (Koyu)** | [v2/asset-detail-dark.png](../v2/1920x1080/asset-detail-dark.png) | [asset-detail-dark.png](1920x1080/asset-detail-dark.png) | Kısıtlamasız (`max-w` yok) tam pencere içerik yayılımı ve panel içi kaydırma |
| **Personel (Açık / Koyu)** | [v2/personnel-light.png](../v2/1920x1080/personnel-light.png) / [v2/personnel-dark.png](../v2/1920x1080/personnel-dark.png) | [personnel-light.png](1920x1080/personnel-light.png) / [personnel-dark.png](1920x1080/personnel-dark.png) | Personel için sağ önizleme paneli + sağ tık bağlam menüsü + klavye kısayol akışı |
| **Denetim Günlüğü (Açık / Koyu)** | [v2/audit-logs-light.png](../v2/1920x1080/audit-logs-light.png) / [v2/audit-logs-dark.png](../v2/1920x1080/audit-logs-dark.png) | [audit-logs-light.png](1920x1080/audit-logs-light.png) / [audit-logs-dark.png](1920x1080/audit-logs-dark.png) | `max-w` kaldırılarak ultra geniş monitörlerde tam sütun kullanımı |

## 2. Çoklu Çözünürlük, Yatay Taşma ve Sıfır Belge Kayması Doğrulaması

| Çözünürlük | Üretilen PNG | Yatay Taşma (`scrollWidth <= innerWidth + 1`) | Belge Gövdesi Kayması (`scrollingElement.scrollHeight <= innerHeight + 1`) | WCAG 2.0 AA (`@axe-core/playwright`) |
| :--- | :---: | :--- | :--- | :--- |
| **1366×768** (`docs/ekran-goruntuleri/v3/1366x768/`) | 12 (6 modül × açık/koyu) | 0 taşma (önizleme varsayılan kapalı) | 0 belge kayması (`100dvh` kilitli) | 0 ciddi / kritik ihlal |
| **1920×1080** (`docs/ekran-goruntuleri/v3/1920x1080/`) | 12 (6 modül × açık/koyu) | 0 taşma (`SplitPane` açık doğrulandı) | 0 belge kayması (`100dvh` kilitli) | 0 ciddi / kritik ihlal |
| **2560×1440** (`docs/ekran-goruntuleri/v3/2560x1440/`) | 12 (6 modül × açık/koyu) | 0 taşma (tam pencere doldurma) | 0 belge kayması (`100dvh` kilitli) | 0 ciddi / kritik ihlal |

> Toplam **36** adet v3 ekran görüntüsü canlı Spring Boot + React üretim paketi (`localhost:8080`) üzerinden `frontend/e2e/capture-v3-screenshots.spec.ts` ile üretilmiştir.
