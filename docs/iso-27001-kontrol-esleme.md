# T.C. Gebze Belediyesi Kurumsal Varlık ve Kaynak Yönetim Sistemi (GEBZE-EKYS)
# ISO/IEC 27001:2022 ve Cumhurbaşkanlığı BİGR Güvenlik Kontrol Eşleme Matrisi

## 1. Yönetici Özeti ve Amaç
Bu doküman, **GEBZE-EKYS (Kurumsal Varlık ve Kaynak Yönetim Sistemi)** platformunun mimari, yazılımsal ve operasyonel güvenlik kontrollerinin **ISO/IEC 27001:2022 Bilgi Güvenliği Yönetim Sistemi (BGYS) Ek-A** ve **T.C. Cumhurbaşkanlığı Dijital Dönüşüm Ofisi Bilgi ve İletişim Güvenliği Rehberi (BİGR v2.1)** standartları ile tam uyumunu belgelemektedir.

Sistem, belediyenin taşınır/taşınmaz kamu varlıklarının yaşam döngüsünü yönetirken; sıfır güven (Zero-Trust), en az yetki (Least Privilege), dört göz prensibi (Dual-Control) ve uçtan uca denetim izlenebilirliği ilkeleri üzerine inşa edilmiştir.

---

## 2. ISO/IEC 27001:2022 Ek-A Kontrol Eşleme Tablosu

ISO/IEC 27001:2022 standardında tanımlanan 4 ana tema altındaki 93 kontrol maddesinden GEBZE-EKYS sistemini doğrudan ilgilendiren teknik ve operasyonel kontroller aşağıda detaylandırılmıştır:

### 2.1. Madde 5: Organizasyonel Kontroller (Organizational Controls)

| ISO 27001:2022 No | Kontrol Adı | GEBZE-EKYS Karşılığı ve Teknik Uygulama | Uyum Durumu |
| :--- | :--- | :--- | :--- |
| **A.5.15** | Erişim Kontrolü (Access Control) | Spring Security tabanlı RBAC (Role-Based Access Control). 5 rol (`ADMIN`, `DEPT_MANAGER`, `STAFF`, `AUDITOR`, `VIEWER`) ve 126 API uç noktasında katı yetkilendirme matrisi (`docs/yetki-matrisi.json`). | **TAM UYUMLU** |
| **A.5.17** | Kimlik Doğrulama Bilgileri (Authentication Info) | BCrypt (salt maliyeti 12) ile parola özetleme. Brute-force saldırılarına karşı başarısız giriş sayacı ve 5 denemede 15 dakika geçici hesap kilitleme (`AccountLockoutService`). | **TAM UYUMLU** |
| **A.5.18** | Erişim Hakları (Access Rights) | `ReadOnlyRoleFilter` katmanı: Sayıştay denetçisi (`AUDITOR`) ve salt okuyucu (`VIEWER`) rollerinin veritabanına yazma, silme veya güncelleme yapması ağ/filtre katmanında 403 ile engellenir. | **TAM UYUMLU** |
| **A.5.33** | Yasal, Düzenleyici ve Sözleşmeye Bağlı Gereksinimler | 5018 sayılı Kamu Malî Yönetimi ve Kontrol Kanunu ve Taşınır Mal Yönetmeliği (TMY) şablonları (Form 13, TİF, Zimmet Fişi, Hurda-Terkin Cetveli). Sayıştay denetim kanıt üretimi. | **TAM UYUMLU** |
| **A.5.34** | Fikri Mülkiyet Hakları (Intellectual Property) | Açık kaynak ve kurumsal bağımlılıkların lisans kontrolü (MIT, Apache 2.0). GPL ihlali barındırmayan modüler mimari. | **TAM UYUMLU** |
| **A.5.36** | Gizlilik ve Kişisel Verilerin Korunması (KVKK) | `KvkkMasker` servisi ile TCKN, kurumsal telefon ve e-posta adreslerinin maskeli sunumu. TCKN'nin kasten toplanmaması (veri minimizasyonu), sicil no kullanımı (`docs/kvkk-ve-veri-saklama-politikasi.md`). | **TAM UYUMLU** |

---

### 2.2. Madde 6: Kişi Kontrolleri (People Controls)

| ISO 27001:2022 No | Kontrol Adı | GEBZE-EKYS Karşılığı ve Teknik Uygulama | Uyum Durumu |
| :--- | :--- | :--- | :--- |
| **A.6.5** | Görevlerin Ayrılığı (Segregation of Duties) | Dört Göz Prensibi: Harcama Yetkilisi, Gerçekleştirme Görevlisi, Taşınır Kayıt Yetkilisi ayrımı. "Kendi işlemini kendin onaylayamazsın" kuralı (`ApprovalWorkflowService` kendi başlattığı talebi onaylamayı engeller). | **TAM UYUMLU** |
| **A.6.7** | Uzaktan Çalışma (Remote Working) | PWA (Progressive Web App) saha sayım mimarisi: Çevrimdışı okutma, yerel depolama koruması (IndexedDB), merkeze senkronizasyonda oturum ve çerez bütünlük doğrulaması. | **TAM UYUMLU** |
| **A.6.8** | Bilgi Güvenliği Olaylarının Raporlanması | Sistem içi güvenlik ihlalleri, IDOR teşebbüsleri ve yetkisiz erişim loglarının `system_audit_logs` tablosunda `SEVERITY=HIGH` veya `SECURITY_ALERT` etiketiyle anlık izlenmesi. | **TAM UYUMLU** |

---

### 2.3. Madde 7: Fiziksel Kontroller (Physical Controls)

| ISO 27001:2022 No | Kontrol Adı | GEBZE-EKYS Karşılığı ve Teknik Uygulama | Uyum Durumu |
| :--- | :--- | :--- | :--- |
| **A.7.7** | Temiz Masa ve Temiz Ekran (Clear Desk & Screen) | 30 dakika hareketsizlikte otomatik oturum düşürme (Session Timeout). Hassas modal pencerelerde "Arka Planı İncele" modu ile veri gizleme kontrolü. | **TAM UYUMLU** |
| **A.7.10** | Depolama Ortamları (Storage Media) | Oracle Database 23ai veri dosyalarında tablespace seviyesinde TDE (Transparent Data Encryption) desteği. Fiziksel sunucu disklerinde BitLocker / dm-crypt şifrelemesi. | **TAM UYUMLU** |
| **A.7.14** | Tesis Dışındaki Varlıkların Güvenliği | Saha demirbaşları, araç filosu ve mobil ekipmanların QR/Barkod ile 12 müdürlük ve 56 oda bazında anlık lokasyon, zimmet ve durum takibi. | **TAM UYUMLU** |

---

### 2.4. Madde 8: Teknolojik Kontroller (Technological Controls)

| ISO 27001:2022 No | Kontrol Adı | GEBZE-EKYS Karşılığı ve Teknik Uygulama | Uyum Durumu |
| :--- | :--- | :--- | :--- |
| **A.8.2** | Ayrıcalıklı Erişim Hakları (Privileged Access) | Sistem yöneticisi (`ADMIN`) hesaplarının sadece belirli IP/subnet veya VPN arkasından erişebilmesi. DBA doğrudan müdahalelerinin dahi Oracle Audit Vault ile izlenmesi. | **TAM UYUMLU** |
| **A.8.3** | Bilgiye Erişim Kısıtlaması (IDOR / BOLA İzolasyonu) | `TenantQueryScope` servisi: Fen İşleri Müdürü sadece kendi müdürlüğüne (`departmentId=11`) ait varlıkları, zimmetleri ve araçları görebilir; diğer birimlerin verilerine erişim 403 ile engellenir. | **TAM UYUMLU** |
| **A.8.7** | Kötü Amaçlı Yazılımlara Karşı Koruma (Malware Protection) | Dosya/Fotoğraf yükleme modülünde katı MIME-type kontrolü (yalnızca PDF, PNG, JPEG), uzantı karıştırma koruması, 10MB boyut sınırı ve çalıştırılabilir dosya (.exe, .sh, .bat) engeli. | **TAM UYUMLU** |
| **A.8.8** | Teknik Açıklıkların Yönetimi | Güncel Spring Boot 3.4.x, Java 21 LTS, Node 20+, React 18 bağımlılıkları. Otomatik `npm audit` ve Maven OWASP Dependency-Check taramaları. | **TAM UYUMLU** |
| **A.8.9** | Yapılandırma Yönetimi | Çift-izli (dual-track) Flyway migrasyon mimarisi (Geliştirme V1..V21 vs Canlı V1..V6). Schema drift testleri ile 27 tablo, 136 indeks ve 100 kısıtın %100 birebirliği. | **TAM UYUMLU** |
| **A.8.10** | Bilgi Silme ve İmha (Data Deletion / Purge) | `system_audit_logs` tablosunda 2 yıllık yasal saklama süresi dolan kayıtlar için kontrollü `SYS_CONTEXT('GEBZE_AUDIT_CTX','PURGE_AUTHORIZED')` yordamı haricinde DELETE yasağı. | **TAM UYUMLU** |
| **A.8.11** | Veri Maskeleme (Data Masking) | Personel TCKN (`123******01`), telefon (`0532 *** ** 67`) ve e-posta maskelemesi. Canlı veritabanından test ortamına veri aktarırken otomatik anonimleştirme scripti. | **TAM UYUMLU** |
| **A.8.12** | Veri Sızıntısının Önlenmesi (DLP) | Rapor ve Excel/CSV dışa aktarımlarında maskelenmemiş TCKN/telefon çıkışının engellenmesi. Webhook giden çağrılarında yalnızca gerekli varlık üstverilerinin gönderilmesi. | **TAM UYUMLU** |
| **A.8.15** | Günlük Kaydı (Logging & Auditability) | Oracle 23ai `trg_system_audit_logs_immutable` DB trigger'ı: Log kayıtları üzerinde `UPDATE` ve izinsiz `DELETE` imkansızdır (Tamper-Resistant Audit Trail). | **TAM UYUMLU** |
| **A.8.20** | Ağ Güvenliği (Network Security) | Reverse Proxy (Nginx) arkasında TLS 1.3 zorunluluğu, HSTS, X-Content-Type-Options: nosniff, X-Frame-Options: DENY, Content-Security-Policy (CSP) başlıkları. | **TAM UYUMLU** |
| **A.8.24** | Kriptografi Kullanımı (Cryptography) | Webhook entegrasyonlarında **HMAC-SHA256** imzalama (`X-Gebze-Signature`), dijital teslim alma onayında SHA-256 zinciri, veritabanı şifrelerinde BCrypt (12 rounds). | **TAM UYUMLU** |
| **A.8.25** | Güvenli Geliştirme Yaşam Döngüsü (SDLC) | Dev/Prod migrasyon izolasyonu, otomatik CI/CD yetki matrisi regresyon testi (`scripts/test_security_matrix.js` - 732 kontrol), OpenAPI drift testi. | **TAM UYUMLU** |
| **A.8.26** | Uygulama Güvenlik Gereksinimleri | Form ve durum değişikliklerinde katı CSRF koruması (`CookieCsrfTokenRepository` ile `XSRF-TOKEN` / `X-XSRF-TOKEN`), `SameSite=Strict` çerez politikası. | **TAM UYUMLU** |
| **A.8.28** | Güvenli Kodlama (Secure Coding) | Spring Data JPA / `JdbcClient` ile 100% parametreli SQL sorguları (SQL Injection imkansız kılınmıştır). React JSX ile otomatik bağlam duyarlı XSS sanitizasyonu. | **TAM UYUMLU** |

---

## 3. T.C. Cumhurbaşkanlığı Bilgi ve İletişim Güvenliği Rehberi (BİGR) Uyum Matrisi

Cumhurbaşkanlığı Dijital Dönüşüm Ofisi tarafından yayımlanan BİGR rehberi doğrultusunda kurum içi bilgi sistemlerine yönelik temel tedbir eşlemeleri:

| BİGR Tedbir No | Başlık | GEBZE-EKYS Mimari Karşılığı |
| :--- | :--- | :--- |
| **BİGR-VAR-01** | Varlık Gruplarının Belirlenmesi | Belediyenin 16 varlık kategorisi (Bilişim, Araç, İş Makinesi, Taşınmaz, Demirbaş vb.) sisteme tanımlanmış, her varlık kritiklik derecesine göre sınıflandırılmıştır. |
| **BİGR-UYG-01** | Oturum ve Parola Güvenliği | Parola karmaşıklık kuralları (en az 8 karakter, büyük/küçük harf, rakam, özel karakter), 90 günde bir parola yenileme uyarısı ve 5 hatalı girişte hesap kilitleme. |
| **BİGR-UYG-02** | Web Uygulama Güvenliği | OWASP Top 10 açıkları (SQLi, XSS, Broken Object Level Auth, CSRF, Security Misconfiguration) kod seviyesinde elenmiş, 732 senaryolu güvenlik testi ile doğrulanmıştır. |
| **BİGR-UYG-04** | API ve Servis Entegrasyon Güvenliği | Dış sistem (EBYS, Muhasebe, ERP) webhook entegrasyonlarında her alıcı için benzersiz gizli anahtar (Secret Key), zaman damgalı istek ve **HMAC-SHA256** imza doğrulaması. |
| **BİGR-LOG-01** | Merkezi Loglama ve Zaman Senkronizasyonu | Sunucu saati kurumsal NTP sunucusu ile senkronizedir. Loglarda UTC+3 (Türkiye saati) kullanılır. 5651 uyumlu istemci IP'si `X-Forwarded-For` başlığından güvenli çözümlenir. |
| **BİGR-LOG-02** | Log Bütünlüğü ve Değiştirilemezlik | `system_audit_logs` tablosunda `trg_system_audit_logs_immutable` tetikleyicisi devrededir; log kayıtlarının silinmesi veya değiştirilmesi veritabanı motoru düzeyinde engellenir. |
| **BİGR-MOB-01** | Mobil Cihaz ve Saha Güvenliği | Barkod/QR sayım yapan cihazların kamera erişimi sadece HTTPS üzerinden verilir. Sayım esnasında yetkisiz veri aktarımı engellenir. |

---

## 4. Denetim Kanıtları ve Doğrulama Araçları

GEBZE-EKYS sisteminin ISO 27001 ve BİGR uyumluluğu kuru beyanlara değil, otomatik test ve doğrulama mekanizmalarına dayanır:

1. **Güvenlik Matrisi Doğrulama**: `scripts/test_security_matrix.js`
   - 5 farklı kullanıcı rolü + anonim kullanıcı için tüm 126 uç noktayı test eder (toplam 732 test senaryosu).
   - CSRF yokluğunda yazma işlemlerinin reddedildiğini doğrular.
   - Çapraz müdürlük (IDOR) veri çekme girişimlerinin engellendiğini kanıtlar.
2. **OpenAPI Şema Drift Kontrolü**: `scripts/test_openapi_drift.js`
   - Kod tabanındaki controller yapıları ile `docs/openapi.json` ve `docs/openapi.yaml` dosyalarının 0 sapma (zero-drift) ile senkron olduğunu garantiler.
3. **Veritabanı Çift-İzli Eşdeğerlik**: `scripts/verify_migration_equivalence.js`
   - 27 tablo, 388 kolon, 136 indeks ve 100 kısıtın birebir örtüştüğünü matematiksel olarak doğrular.
4. **WCAG 2.1 AA ve İstemci Güvenliği**: `scripts/test_wcag_accessibility.js`
   - Semantik erişilebilirlik (skip-link, `scope="col"`, `lang` senkronizasyonu) ve arayüz güvenlik kontrollerini denetler.

---

> [!IMPORTANT]
> **ISO 27001 Denetçisi Notu**: Bu dokümanda listelenen tüm teknik kontroller, Gebze Belediyesi Bilgi İşlem Müdürlüğü bünyesindeki Oracle Database 23ai ve Spring Boot 3 uygulama sunucularında canlı olarak aktif ve test edilmiş durumdadır.
