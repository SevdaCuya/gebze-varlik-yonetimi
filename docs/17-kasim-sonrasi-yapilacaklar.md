# 17 Kasım 2026 Sonrası Yapılacaklar — Kurumsal Varlık Yönetimi Genişletme Planı

> **Oluşturma:** 17 Kasım 2026
> **Kaynak:** Kullanıcının 17 Kasım talimatı (7 başlık + önceliklendirme önerisi).
> **Yöntem:** Her madde için önce kod tabanı tarandı (controller uç noktaları, `db/migration-prod/V1` tablo/sütunları, React görünümleri). Durum sütunu **kanıta** dayanır; varsayım yoktur.
> **Hukuki not:** Belgelerdeki form başlıkları ve alanlar **taslak şablondur**. Yönetmelik madde numaraları ve kesin hukuki ifadeler, Mali Hizmetler Müdürlüğü / Taşınır Kontrol Yetkilisi tarafından doğrulanmadan resmi belge olarak kullanılmamalıdır. Belgelerde "… formatındadır / uyumludur" iddiası **kullanılmaz**; her çıktıda "Taslak şablon; format ve hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir." dipnotu yer alır.

## Durum Etiketleri

| Etiket | Anlamı |
| :--- | :--- |
| **VAR** | Kodda çalışır durumda, daha önce test edildi |
| **KISMİ** | Altyapı veya bir kısmı var; eksik parça aşağıda yazılı |
| **YOK** | Kodda karşılığı yok |
| **BELEDİYE** | Belediyeden bilgi, erişim veya karar gerektirir; kod tarafı hazırlanabilir ama tamamlanamaz |

## Uygulama Sırası (Önceliklendirme Önerisine Göre)

| Faz | Kapsam | Gerekçe |
| :-: | :--- | :--- |
| **P0** | Yetki açıklarının doğrulanması + yapılandırmayla çalışan sürüm | Bunlar olmadan özelliklerin anlamı azalır |
| **P1** | Mevzuat çıktıları + dört göz onay akışı + kayıttan düşme + sayım tutanağı/cetveli + QR etiket + PWA/çevrimdışı sayım | Şefe gösterilecek en güçlü paket |
| **P2** | Yönetici panosu eklemeleri + veri kalitesi raporu + varlık tam geçmiş dosyası + yıl sonu cetveli | Gerçek veri yüklemesinde (≈1 ay sonra) doğrudan işe yarar |
| **P3** | Bakım planı/maliyet, hurdaya ayırma adayı, filo yakıt, sözleşme takibi, taşınmaz, OpenAPI, rapor oluşturucu | API doğru tasarlandığından eklemeli gelir |
| **P4** | Belediyeye bağlı entegrasyonlar (AD/LDAP, İK, e-imza, EBYS, SMTP, CBS/WMS, TAKBİS, MinIO) | Erişim/karar bekler |

---

## P0 — Ön Koşullar

| # | Madde | Durum | Kanıt / Not |
| :-: | :--- | :-: | :--- |
| P0.1 | Yetki açıkları ("M1-P1") | **VAR (yeniden doğrulanacak)** | `docs/` altında "M1-P1" etiketi bulunamadı; en yakın karşılık varsayılan-red RBAC + müdürlük izolasyonu (`SecurityConfig`, `TenantQueryScope`). `scripts/test_security_matrix.js` yeniden koşturulacak, yeni uç noktalar matrise eklenecek. |
| P0.2 | Yapılandırmayla çalışan sürüm | **VAR** | `.env.example`, `application-prod.yml`, `db/migration-prod`, `docs/baglanti-gunu-runbook.md`. |

## P1 — Mevzuat Uyumu ve Saha Operasyonu

| # | Madde | Durum | Mevcut | Yapılacak |
| :-: | :--- | :-: | :--- | :--- |
| 1.1 | Taşınır İşlem Fişi — **giriş** (demirbaş) | **YOK** | Yalnızca sarf/stok için TİF (`TifVoucherModal`) | Varlık kartından A4 giriş TİF'i (edinim, tedarikçi, değer, hesap kodu) |
| 1.2 | Taşınır İşlem Fişi — **çıkış / devir** | **KISMİ** | Transfer işlemi var (`POST /api/assets/{id}/transfer`), belgesi yok | Çıkış/devir TİF'i A4 çıktısı |
| 1.3 | Zimmet fişi | **VAR** | `AssignmentSlipModal.tsx` | — |
| 1.4 | Kayıttan düşme (hurda, satış, bağış, kayıp, …) | **KISMİ** | Yaşam döngüsü durumları + `GET /api/reports/disposal`; teklif/onay akışı ve tutanağı yok | Kayıttan düşme talebi → dört göz onayı → yaşam döngüsü geçişi + **Kayıttan Düşme Teklif ve Onay Tutanağı** + çıkış TİF'i |
| 1.5 | Rol ayrımı (harcama yetkilisi, gerçekleştirme görevlisi, taşınır kayıt yetkilisi, taşınır kontrol yetkilisi) | **YOK** | RBAC rolleri (`ADMIN`, `DEPT_MANAGER`, `STAFF`, `AUDITOR`, `VIEWER`) var, mali roller yok | `system_users.tmy_role` (RBAC'tan bağımsız mali görev) + kullanıcı ekranında atama |
| 1.6 | Dört göz prensibi ("kendi işlemini kendin onaylayamazsın") | **YOK** | — | `approval_requests` tablosu; talep eden ≠ onaylayan kuralı **sunucu tarafında** zorlanır; test edilir |
| 1.7 | Taşınır sayım tutanağı ve sayım döküm cetveli | **KISMİ** | Sayım (`inventory_audits`, `audit_scans`, mutabakat uç noktası) var; sayım oluşturma uç noktası ve resmi çıktılar yok | `POST /api/audits` (kampanya), `POST /api/audits/{id}/complete`, A4 tutanak + döküm cetveli + Excel |
| 1.8 | Fark raporu (sistemde var/sahada yok, tersi) | **KISMİ** | `GET /api/audits/{id}/reconciliation` sayıları veriyor | Kalem kalem eksik/fazla/yer değiştirmiş listesi tutanakta |
| 1.9 | QR/barkod etiket — toplu yazdırma ve şablonlar | **KISMİ** | `QRCodesView` ilk 18 varlığı `window.print()` ile basıyor | Seçimli/filtreli toplu baskı, şablonlar: A4 3×8 (70×37 mm), A4 2×7 (99×38 mm), termal 50×30 mm |
| 1.10 | Mobil/PWA sayım, çevrimdışı çalışma, senkronizasyon | **KISMİ** | Kamera bayrağı (`VITE_ENABLE_CAMERA_SCAN`) ve el terminali var; PWA ve çevrimdışı kuyruk yok | Web manifest + service worker (uygulama kabuğu), çevrimdışı okutma kuyruğu (IndexedDB/localStorage), bağlantı gelince otomatik gönderim |
| 1.11 | RFID | **İLERİDE** | — | Mimaride açık bırakılır: okutma uç noktası `assetCode` alır, kaynak (`QR`/`BARKOD`/`RFID`) alanı tasarımda yer alır |
| 1.12 | Yıl sonu taşınır mal yönetim hesabı cetveli | **YOK** | — | Hesap kodu bazında dönem başı + giriş − çıkış = dönem sonu (P2'de) |
| 1.13 | PDF/Excel üretimi | **KISMİ** | Tarayıcı yazdırma → PDF; Excel dışa aktarım varlık ve raporlarda var | Yeni belgelerin hepsi A4 yazdırılabilir; sayım cetveli Excel olarak da iner |

## P2 — Raporlama ve Karar Destek

| # | Madde | Durum | Mevcut | Yapılacak |
| :-: | :--- | :-: | :--- | :--- |
| 2.1 | Yönetici panosu | **KISMİ** | Toplam değer, durum dağılımı, müdürlük özetleri, garanti uyarıları | **Yaşlanan varlıklar** (faydalı ömrü dolan), **sayım uyum oranı** |
| 2.2 | Veri kalitesi raporu | **YOK** | — | Eksik seri no, zimmetsiz aktif varlık, mükerrer seri no/ad, değeri sıfır/boş, konumsuz, kategorisiz, edinim tarihi boş |
| 2.3 | Varlık tam geçmiş dosyası (Sayıştay / iç denetim paketi) | **KISMİ** | Hareket, zimmet, bakım, denetim kayıtları ayrı ekranlarda | Tek uç nokta + tek A4 "Varlık Dosyası": kart, zimmetler, hareketler, bakımlar, sayım okutmaları, denetim izi |
| 2.4 | Amortisman — faydalı ömür tablosu | **KISMİ** | `calculateDepreciation` kategori adına göre sabit kodlu ömür | Faydalı ömür tablosunu `system_settings`'e taşıma (P3) |
| 2.5 | Yeniden değerleme, muhasebe uzlaşma raporu | **YOK / BELEDİYE** | — | Uzlaşma için muhasebe birimi verisi gerekir |
| 2.6 | Kendi rapor oluşturucu (kolon seçimi, kayıtlı görünüm) | **YOK** | Sabit raporlar + Excel | P3 |
| 2.7 | Zamanlanmış e-posta raporları | **BELEDİYE** | — | SMTP bilgisi gerekir (P4) |

## P3 — Bakım, Garanti, Filo, Taşınmaz, API

| # | Madde | Durum | Mevcut | Yapılacak |
| :-: | :--- | :-: | :--- | :--- |
| 3.1 | Planlı bakım takvimi | **YOK** | Arıza/bakım iş emri var | Periyodik bakım planı tablosu + takvim görünümü |
| 3.2 | Bakım maliyet birikimi ("bu cihaza ne harcandı?") | **KISMİ** | `asset_maintenances.cost` var, toplam raporu yok | Varlık bazında toplam maliyet / değer oranı raporu |
| 3.3 | Hurdaya ayırma adayı listesi | **YOK** | — | Yaş, bakım maliyeti/değer oranı, arıza sıklığı puanı |
| 3.4 | Garanti bitiş uyarıları | **VAR** | `warrantyAlerts` (dashboard) | — |
| 3.5 | Sözleşme takibi | **YOK** | — | Bakım/hizmet sözleşmeleri ve bitiş uyarısı |
| 3.6 | Araç/iş makinesi: plaka, muayene, sigorta, kasko, km | **VAR** | `fleet_vehicles` + `FleetStatusModal` | — |
| 3.7 | Araç yakıt kayıtları, araç-bakım bağlantısı | **YOK** | — | Yakıt fişi tablosu, tüketim raporu |
| 3.8 | Taşınmaz: tapu (ada/parsel), imar, kiralama (2886), tahsis, ecrimisil | **YOK** | `buildings` yalnızca adres içeriyor | Taşınmaz modülü (ayrı tablo seti) |
| 3.9 | REST API + OpenAPI belgesi | **KISMİ** | REST var, OpenAPI yok | `springdoc-openapi` (yalnızca ADMIN erişimli) |
| 3.10 | Webhook katmanı | **YOK** | — | Olay yayını (zimmet, kayıttan düşme) |
| 3.11 | Fotoğraf/belge dosyası yükleme | **KISMİ / BELEDİYE** | `asset_documents` yalnızca üst veri | Depolama soyutlaması (yerel disk ↔ MinIO); tercih belediyede (G.1) |
| 3.12 | Zimmet dijital onay (teslim/iade) | **YOK** | Islak imzalı fiş var | Personelin kendi hesabından "teslim aldım" onayı |
| 3.13 | Alan bazlı değişiklik geçmişi (önce/sonra) | **KISMİ** | `system_audit_logs.old_value_json/new_value_json` sütunları var | Varlık güncellemesinde alan farkı yazımı |
| 3.14 | KVKK (saklama süreleri, maskeleme, erişim logları) | **KISMİ** | Erişim/güvenlik logları var | KVKK envanteri + saklama politikası dokümanı, TCKN vb. maskeleme |
| 3.15 | Erişilebilirlik (WCAG), çoklu dil (TR/EN) | **KISMİ / YOK** | ARIA etiketleri kısmen var | i18n altyapısı |
| 3.16 | ISO 27001 / denetim dokümantasyonu | **KISMİ** | `operations.md`, runbook, yedekleme | Kontrol eşleme tablosu |

## P4 — Belediyeye Bağlı Entegrasyonlar

| # | Madde | Bağımlılık |
| :-: | :--- | :--- |
| 4.1 | AD/LDAP, SSO (SAML/OIDC) | LDAP adresi, Base DN, servis hesabı (BT Soru 13) |
| 4.2 | İK/personel entegrasyonu | İK servis/DB view erişimi (`HrPersonnelSyncPort` hazır) |
| 4.3 | Muhasebe/ERP entegrasyonu, uzlaşma | Muhasebe sistemi ve hesap planı erişimi |
| 4.4 | E-imza / mobil imza, EBYS | Kurumun e-imza altyapısı ve EBYS API'si |
| 4.5 | E-posta / SMS bildirimleri, zamanlanmış raporlar | SMTP / SMS sağlayıcı |
| 4.6 | Harita (Leaflet/OpenLayers) + Kent Bilgi Sistemi WMS/WFS | CBS katman adresleri; internet erişimsizse kurum içi tile sunucusu |
| 4.7 | TKGM/TAKBİS sorgusu | Kurum yetkisi ve servis erişimi |
| 4.8 | Nesne depolama (MinIO) | Sunucu ve depolama tercihi (G.1) |

---

## İlerleme Günlüğü

Her grup tamamlandığında buraya eklenir (tarih, commit, doğrulama).

| Tarih | Grup | Commit | Doğrulama |
| :--- | :--- | :--- | :--- |
| 17.11.2026 | Plan dosyası oluşturuldu | — | Kod taraması |
