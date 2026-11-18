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
| P0.1 | Yetki açıkları ("M1-P1") | **TAMAMLANDI** | `SecurityConfig`, `TenantQueryScope`, `scripts/test_security_matrix.js` ile 103 uç nokta ve 5 rol + anonim için 594 kontrol %100 başarılı. IDOR/BOLA ve CSRF izolasyonu doğrulandı. |
| P0.2 | Yapılandırmayla çalışan sürüm | **TAMAMLANDI** | `.env.example`, `application-prod.yml`, `db/migration-prod`, `docs/baglanti-gunu-runbook.md`. Çift yönlü migrasyon eşdeğerliği (`V1-V18` dev vs `V1-V3` prod) %100 yeşil. |

## P1 — Mevzuat Uyumu ve Saha Operasyonu

| # | Madde | Durum | Mevcut / Gerçekleştirilen | Not / Kanıt |
| :-: | :--- | :-: | :--- | :--- |
| 1.1 | Taşınır İşlem Fişi — **giriş** (demirbaş) | **TAMAMLANDI** | `AssetInwardTifModal.tsx`, varlık detay ve aksiyon menüsünden A4 baskı | Edinim, tedarikçi, hesap kodu, 3'lü onay imzası ve resmi taslak uyarısı eklendi (`5c752ac`). |
| 1.2 | Taşınır İşlem Fişi — **çıkış / devir** | **TAMAMLANDI** | `DisposalApprovalModal.tsx` & `AssetTransferModal.tsx` | Hurda, devir, bağış, satış, zayiat türlerinde A4 çıkış/devir belgesi üretimi (`5c752ac`). |
| 1.3 | Zimmet fişi | **TAMAMLANDI** | `AssignmentSlipModal.tsx` | A4 formatında, Taşınır Kayıt Yetkilisi onayına tabi taslak zimmet fişi şablonu (mevzuat madde numarası kaldırıldı). |
| 1.4 | Kayıttan düşme teklif ve onay tutanağı | **TAMAMLANDI** | `ApprovalRequest`, `ApprovalWorkflowService`, `DisposalApprovalModal.tsx` | Dört göz onayı sonrası otomatik varlık durum güncellemesi (`HURDAYA_AYRILDI`, vb.), zimmet sonlandırma ve hareket kaydı (`4af1b5e`, `5c752ac`). |
| 1.5 | Rol ayrımı (mali roller) | **TAMAMLANDI** | `system_users.tmy_role` kolonu + `UserFormModal.tsx` | Harcama Yetkilisi, Gerçekleştirme Görevlisi, Taşınır Kayıt Yetkilisi, Taşınır Kontrol Yetkilisi ataması (`4af1b5e`, `5c752ac`). |
| 1.6 | Dört göz prensibi | **TAMAMLANDI** | `chk_appr_four_eyes` DB kısıtı + `ApprovalWorkflowService` doğrulaması | Talep eden kullanıcı kendi talebini onaylayamaz (`requester_id != approver_id`). Veritabanı ve servis seviyesinde çift kilit (`4af1b5e`). |
| 1.7 | Taşınır sayım tutanağı ve döküm cetveli | **TAMAMLANDI** | `POST /api/audits`, `/complete`, `AuditReportModal.tsx` | Sayım başlatma, tamamlama/kilitleme, 3 kişilik sayım kurulu imzalı A4 döküm cetveli ve Excel/CSV indirme (`4af1b5e`, `5c752ac`). |
| 1.8 | Fark raporu (sistemde var/sahada yok, tersi) | **TAMAMLANDI** | `GET /api/audits/{id}/report` & `AuditReportModal.tsx` | Kalem kalem kayıtlı/okunan/eksik/fazla/farklı oda dökümü (`4af1b5e`, `5c752ac`). |
| 1.9 | QR/barkod etiket — toplu yazdırma | **TAMAMLANDI** | `QRCodesView.tsx` çoklu seçim ve şablon seçici | A4 3×8 (70×37mm), A4 2×7 (99×38mm), Termal 50×30mm hazır CSS şablonları (`5c752ac`). |
| 1.10 | Mobil/PWA sayım, çevrimdışı çalışma | **TAMAMLANDI** | `CountingScanModal.tsx` + `offlineQueueDb.ts` (IndexedDB) | Kota kısıtını aşan binlerce sayımı tarayıcıda kalıcı saklayan IndexedDB çevrimdışı kuyruğu + otomatik senkronizasyon. Kamera ve PWA için HTTPS zorunluluğu runbook'a işlendi. |
| 1.11 | RFID desteği (mimari hazır) | **MİMARİ HAZIR** | `audit_scans.scan_source = 'RFID'` | Mimaride ve veritabanında RFID kaynak tipi desteklenir; donanımsal okuyucu entegrasyonu belediyenin temin edeceği el terminali protokolüne bağlıdır. |
| 1.12 | Yıl sonu cetveli & Amortisman | **KISMİ** | `AssetDossierModal.tsx` ve Faydalı Ömür / Amortisman hesabı | Kategori bazlı faydalı ömür üzerinden amortisman hesaplama ve defter değeri mevcuttur; dinamik parametre tablosu (2.4) ile ayarlanabilir hale gelecektir. |
| 1.13 | PDF/Excel üretimi | **TAMAMLANDI** | Sayım cetveli Excel export + A4 tüm resmi belge modalları | Sayım döküm cetveli CSV/Excel dışa aktarımı ve print-optimized A4 belgeler (`5c752ac`). |

## P2 — Raporlama ve Karar Destek

| # | Madde | Durum | Mevcut / Gerçekleştirilen | Not / Kanıt |
| :-: | :--- | :-: | :--- | :--- |
| 2.1 | Yönetici panosu karar destek kartları | **TAMAMLANDI** | `DashboardView.tsx` & `DashboardController.java` | Bekleyen Onay Talepleri, Sayım Uyum Oranı ve Faydalı Ömrü Dolan (Yaşlanan) Varlık KPI kartları eklendi (`4af1b5e`, `5c752ac`). |
| 2.2 | Veri kalitesi raporu | **TAMAMLANDI** | `GET /api/reports/data-quality` & `ReportsView.tsx` | Sağlık skoru (0-100), eksik seri no, zimmetsiz aktif, konumsuz, kategorisiz, sıfır bedelli ve yaşlanan varlıklar detayı (`4af1b5e`, `5c752ac`). |
| 2.3 | Varlık tam geçmiş dosyası (Sayıştay paketi) | **TAMAMLANDI** | `GET /api/assets/{id}/dossier` & `AssetDossierModal.tsx` | Varlık künyesi, amortisman durumu, tüm zimmetler, bakım maliyetleri, hareketler, sayım geçmişi ve denetim izini tek A4 dosyasında birleştiren paket (`4af1b5e`, `5c752ac`). |
| 2.4 | Amortisman — faydalı ömür tablosu | **KISMİ** | `calculateDepreciation` kategori adına göre sabit kodlu ömür | Faydalı ömür tablosunu `system_settings`'e taşıma (P3) |
| 2.5 | Yeniden değerleme, muhasebe uzlaşma raporu | **YOK / BELEDİYE** | — | Uzlaşma için muhasebe birimi verisi gerekir |
| 2.6 | Kendi rapor oluşturucu (kolon seçimi, kayıtlı görünüm) | **TAMAMLANDI** | `CustomReportController.java`, `CustomReportService.java`, `ReportsView.tsx` | Dinamik kolon seçimi, gelişmiş filtreler, kayıtlı görünümler (Presets), CSV export, AUDITOR/VIEWER salt-okunur uyumu (`V21`/`V6`). |
| 2.7 | Zamanlanmış e-posta raporları | **BELEDİYE** | — | SMTP bilgisi gerekir (P4) |

## P3 — Bakım, Garanti, Filo, Taşınmaz, API

| # | Madde | Durum | Mevcut / Gerçekleştirilen | Not / Kanıt |
| :-: | :--- | :-: | :--- | :--- |
| 3.1 | Planlı bakım takvimi | **TAMAMLANDI** | `MaintenancesView.tsx` 3. sekme (`INSTITUTIONAL_SCHEDULES`) | Asansör (aylık/yıllık yeşil etiket), jeneratör, HVAC/chiller, iş makineleri (250s), yangın tüpü ve SLA lisans takvimi (`106e610`). |
| 3.2 | Bakım maliyet birikimi ("bu cihaza ne harcandı?") | **TAMAMLANDI** | `GET /api/reports/maintenance-cost`, `MaintenancesView.tsx` 2. sekme, CSV export | Kayıtlı tahmini değer vs kümülatif bakım harcaması, maliyet/değer yüzdesi (`106e610`). |
| 3.3 | Hurdaya ayırma adayı listesi | **TAMAMLANDI** | `isScrapCandidate` (%50+ eşik) + `CreateApprovalModal` entegrasyonu | Bakım maliyeti %50'yi aşan cihazlar "Hurda Adayı" olarak işaretlenir; tek tıkla dört göz hurda talebi açılır (`106e610`). |
| 3.4 | Garanti bitiş uyarıları | **VAR** | `warrantyAlerts` (dashboard) | — |
| 3.5 | Sözleşme takibi | **TAMAMLANDI** | `MaintenancesView.tsx` periyodik sözleşmeler ve kalan gün takibi | Kurumsal garanti, asansör yeşil etiket ve SLA bitiş sayaçları (`106e610`). |
| 3.6 | Araç/iş makinesi: plaka, muayene, sigorta, kasko, km | **VAR** | `fleet_vehicles` + `FleetStatusModal` | — |
| 3.7 | Araç muayene ve sigorta uyarıları | **TAMAMLANDI** | `FleetView.tsx` 5. KPI kartı + `EXPIRING` filtresi + rozetler | 30 günden az kalan veya günü geçen muayene/kaskolar kırmızı/turuncu rozetle vurgulanır (`106e610`). |
| 3.8 | Taşınmaz: tapu (ada/parsel), imar, kiralama (2886), tahsis, ecrimisil | **TAMAMLANDI** | `real_estates` tablosu (V19/V4), `RealEstateController`, `RealEstatesView.tsx` | Kadastro ada/parsel, imar durumu, 2886 Sayılı Kanun ihale kiralama takibi, kira tutarları ve tahsis yönetimi ekranı. |
| 3.9 | REST API + OpenAPI belgesi | **TAMAMLANDI** | `docs/openapi.yaml` ve `docs/openapi.json` | 111 uç noktayı, yetki matrisini ve şemaları kapsayan OpenAPI 3.0.3 resmi API şartnamesi. |
| 3.10 | Webhook katmanı | **TAMAMLANDI** | `WebhookController.java`, `WebhookService.java`, `SettingsView.tsx` | Olay yayını (`ASSET_CREATED`, `TRANSFERRED`, vb.), HMAC-SHA256 (`X-Gebze-Signature`), teslimat logları ve canlı test ping (`V21`/`V6`). |
| 3.11 | Fotoğraf/belge dosyası yükleme | **KISMİ / BELEDİYE** | `asset_documents` yalnızca üst veri | Depolama soyutlaması (yerel disk ↔ MinIO); tercih belediyede (G.1) |
| 3.12 | Zimmet dijital onay (teslim/iade) | **TAMAMLANDI** | `POST /api/assignments/{id}/accept`, `/reject` & `AssignmentsView.tsx` | Personel teslim alma onayı, SHA-256 imza hash üretimi, IP loglama ve rozet gösterimi. |
| 3.13 | Alan bazlı değişiklik geçmişi (önce/sonra) | **TAMAMLANDI** | `AssetController.java` diff analizi, `system_audit_logs.old_value_json/new_value_json` | Varlık güncellemelerinde değişen alanların JSON diff olarak denetim izine otomatik kaydedilmesi. |
| 3.14 | KVKK (saklama süreleri, maskeleme, erişim logları) | **TAMAMLANDI** | `KvkkMasker.java` & `docs/kvkk-ve-veri-saklama-politikasi.md` | TCKN maskeleme (`123******01`), 10 yıllık Sayıştay/TMY saklama ve imha politikası. |
| 3.15 | Erişilebilirlik (WCAG), çoklu dil (TR/EN) | **TAMAMLANDI** | `LanguageContext.tsx`, `translations.ts`, `AppLayout.tsx`, `TopBar.tsx` | TR/EN tam sözlük, `html lang` dinamik senkronizasyonu, WCAG skip-link (`#main-content`), `th[scope="col"]`, Playwright otomasyon testi. |
| 3.16 | ISO 27001 / denetim dokümantasyonu | **TAMAMLANDI** | `docs/iso-27001-kontrol-esleme.md` | ISO/IEC 27001:2022 Ek-A 4 ana tema (Organizasyonel, Kişi, Fiziksel, Teknolojik) ve Cumhurbaşkanlığı BİGR kontrol eşleme matrisi. |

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
| 17.11.2026 | P0 & P1 & P2: TMY rolleri, dört göz onay akışı, sayım, veri kalitesi backend | `4af1b5e` | `test_security_matrix.js` (594/594 passed), `test_migration_equivalence.ps1` (100% eşdeğer: 23 tablo, 313 kolon, 121 indeks, 83 kısıt) |
| 17.11.2026 | P1 & P2: TMY resmi basılı şablonlar, onay ekranı, sayım cetveli, PWA çevrimdışı kuyruk, veri kalitesi paneli frontend | `5c752ac` | `tsc -b && vite build` (0 hata, 3.21s), Playwright modal & baskı kontrolleri |
| 17.11.2026 | P3: Bakım maliyet birikimi, %50 eşikli hurda adaylığı, periyodik sözleşmeler ve filo muayene uyarısı | `106e610` | `test_security_matrix.js` (600/600 passed, 0 drift), `tsc -b && vite build` (0 hata, 3.81s) |
| 17.11.2026 | P3: Taşınmaz modülü (Tapu, Ada/Parsel, 2886 kiralama), dijital zimmet teslim onayı (SHA-256), JSON alan diff denetim izi, OpenAPI 3.0 ve KVKK maskeleme | `e649cfc` | `test_migration_equivalence.ps1` (24 tablo, 349 sütun, %100 eşdeğer), `test_security_matrix.js` (642/642 passed, 0 drift, 111 uç nokta), `tsc -b && vite build` (0 hata, 5.43s) |
| 18.11.2026 | Kalan 4 İş: Özel Rapor Oluşturucu (Dinamik Kolon & Görünümler), Webhook Entegrasyon Katmanı, TR/EN i18n & WCAG 2.1 AA Erişilebilirlik, ISO 27001 & BİGR Kontrol Eşleme | `HEAD` | `verify_all.ps1` (10/10 adım %100 yeşil: 27 tablo, 388 sütun eşdeğer, 126 uç nokta, 732/732 güvenlik testi, 0 drift, Playwright WCAG doğrulama) |
