# T.C. Gebze Belediyesi Kurumsal Varlık ve Kaynak Yönetim Sistemi (GEBZE-EKYS)
# ISO/IEC 27001:2022 ve Cumhurbaşkanlığı BİGR Güvenlik Kontrol Eşleme Belgesi

## 1. Yönetici Özeti ve Belgenin Niteliği

Bu doküman, **GEBZE-EKYS (Kurumsal Varlık ve Kaynak Yönetim Sistemi)** platformunun mimari, yazılımsal ve operasyonel güvenlik kontrollerinin **ISO/IEC 27001:2022 Bilgi Güvenliği Yönetim Sistemi (BGYS) Ek-A** ve **T.C. Cumhurbaşkanlığı Dijital Dönüşüm Ofisi Bilgi ve İletişim Güvenliği Rehberi (BİGR)** ilkeleriyle teknik uyum düzeyini ortaya koyan bir **güvenlik kontrol eşleme ve hazır bulunuşluk (readiness) belgesidir**. 

Bu belge bağımsız bir dış denetim sertifikasyonu olmayıp, yazılım geliştirme ekibi tarafından kod, veritabanı ve mimari katmanında hayata geçirilmiş olan teknik tedbirlerin envanterini sunar.

### 1.1. Teknik Parametreler ve Kapsam
- **Uygulama Mimarisi**: Spring Boot 4.1.2 (Java 25 LTS), React 18, Vite, TypeScript
- **Veritabanı Motoru**: Oracle Database 23ai
- **Kurumsal Kapsam**: 30 resmî belediye müdürlüğü, 16 varlık kategorisi
- **Dosya Yükleme Sınırı**: 15 MB (`LocalStorageService.java`, `application.yml`)
- **Güvenlik Mimarisi**: Rol Bazlı Erişim Denetimi (RBAC), Değiştirilemez Denetim İzi (Tamper-Resistant Audit Trail), Çapraz Müdürlük İzolasyonu (IDOR/BOLA Koruması), HMAC-SHA256 İmzalı Webhook Katmanı

### 1.2. Uyum Durumu Sınıflandırması
Tablolarda yer alan her kontrol maddesi aşağıdaki 3 nesnel kategoriden biriyle etiketlenmiştir:
- **Uygulandı**: Kod seviyesinde tamamlanmış, otomatik güvenlik ve iş mantığı testleriyle (732 senaryolu matris testi) doğrulanmış uygulama kontrolleri.
- **Altyapıya Bağlı**: Sistem mimarisi tarafından desteklenen ancak canlı kurum ortamında belediye sunucu, ağ, güvenlik duvarı, reverse proxy ve veritabanı altyapı konfigürasyonu gerektiren kontroller.
- **Planlandı**: Gelecek sürümlerde (v1.1+) hayata geçirilmesi öngörülen yol haritası maddeleri.

---

## 2. ISO/IEC 27001:2022 Ek-A Kontrol Eşleme Tablosu

ISO/IEC 27001:2022 standardında tanımlanan 4 ana tema altındaki kontrollerden GEBZE-EKYS sistemini doğrudan ilgilendiren teknik ve operasyonel kontroller aşağıda eşlenmiştir:

### 2.1. Madde 5: Organizasyonel Kontroller (Organizational Controls)

| ISO 27001:2022 No | Kontrol Adı | GEBZE-EKYS Karşılığı ve Teknik Uygulama | Uyum Durumu |
| :--- | :--- | :--- | :--- |
| **A.5.15** | Erişim Kontrolü (Access Control) | Spring Security tabanlı RBAC (Role-Based Access Control). 5 rol (`ADMIN`, `DEPT_MANAGER`, `STAFF`, `AUDITOR`, `VIEWER`) ve 126 API uç noktasında katı yetkilendirme matrisi (`docs/yetki-matrisi.json`). | **Uygulandı** |
| **A.5.17** | Kimlik Doğrulama Bilgileri (Authentication Info) | BCrypt (salt maliyeti 12) ile parola özetleme. Kaba kuvvet (brute-force) saldırılarına karşı başarısız giriş sayacı ve 5 denemede 15 dakika geçici hesap kilitleme (`AccountLockoutService`). | **Uygulandı** |
| **A.5.18** | Erişim Hakları (Access Rights) | `ReadOnlyRoleFilter` katmanı: Sayıştay denetçisi (`AUDITOR`) ve salt okuyucu (`VIEWER`) rollerinin veritabanına yazma, silme veya güncelleme yapması ağ/filtre katmanında 403 ile engellenir. Denetim günlüğüne (`/api/audit-logs`) yalnızca `ADMIN` ve `AUDITOR` erişebilir; `VIEWER` erişimi 403 ile engellenir. | **Uygulandı** |
| **A.5.33** | Yasal, Düzenleyici ve Sözleşmeye Bağlı Gereksinimler | 5018 sayılı Kamu Malî Yönetimi ve Kontrol Kanunu ve Taşınır Mal Yönetmeliği (TMY) şablonları (Form 13 Zimmet Fişi, TİF, Hurda-Terkin Cetveli). Sayıştay denetim kanıt üretimi. | **Uygulandı** |
| **A.5.34** | Fikri Mülkiyet Hakları (Intellectual Property) | Açık kaynak ve kurumsal bağımlılıkların lisans kontrolü (MIT, Apache 2.0). Lisans ihlali barındırmayan modüler mimari. | **Uygulandı** |
| **A.5.36** | Gizlilik ve Kişisel Verilerin Korunması (KVKK) | `KvkkMasker` servisi ile personel kurumsal telefon ve e-posta adreslerinin maskeli sunumu. TCKN'nin kasten toplanmaması (veri minimizasyonu), kurum sicil numarası kullanımı (`docs/kvkk-ve-veri-saklama-politikasi.md`). | **Uygulandı** |

---

### 2.2. Madde 6: Kişi Kontrolleri (People Controls)

| ISO 27001:2022 No | Kontrol Adı | GEBZE-EKYS Karşılığı ve Teknik Uygulama | Uyum Durumu |
| :--- | :--- | :--- | :--- |
| **A.6.5** | Görevlerin Ayrılığı (Segregation of Duties) | Dört Göz Prensibi: Harcama Yetkilisi, Gerçekleştirme Görevlisi, Taşınır Kayıt Yetkilisi ayrımı. "Kendi işlemini kendin onaylayamazsın" kuralı (`ApprovalWorkflowService` kendi başlattığı talebi onaylamayı engeller). Vekaleten zimmet onayında müdürlük amiri gerekçe belirtmek zorundadır. | **Uygulandı** |
| **A.6.7** | Uzaktan Çalışma (Remote Working) | PWA (Progressive Web App) saha sayım mimarisi: Çevrimdışı okutma, yerel depolama güvenliği (IndexedDB), sunucuya aktarımda oturum ve CSRF doğrulaması. | **Uygulandı** |
| **A.6.8** | Bilgi Güvenliği Olaylarının Raporlanması | Sistem içi güvenlik ihlalleri, IDOR teşebbüsleri ve yetkisiz erişim denemelerinin `system_audit_logs` tablosunda `SEVERITY=HIGH` veya `SECURITY_ALERT` etiketiyle anlık izlenmesi. | **Uygulandı** |

---

### 2.3. Madde 7: Fiziksel Kontroller (Physical Controls)

| ISO 27001:2022 No | Kontrol Adı | GEBZE-EKYS Karşılığı ve Teknik Uygulama | Uyum Durumu |
| :--- | :--- | :--- | :--- |
| **A.7.7** | Temiz Masa ve Temiz Ekran (Clear Desk & Screen) | 30 dakika kullanıcı hareketsizliğinde otomatik oturum düşürme (Session Timeout). Hassas modal pencerelerde veri gizleme için arka plan inceleme modu. | **Uygulandı** |
| **A.7.10** | Depolama Ortamları (Storage Media) | Veritabanı veri dosyalarında tablespace seviyesinde TDE (Transparent Data Encryption) şifrelemesi ve sunucu depolama birimlerinde işletim sistemi düzeyinde BitLocker / dm-crypt şifreleme desteği. | **Altyapıya Bağlı** |
| **A.7.14** | Tesis Dışındaki Varlıkların Güvenliği | Saha demirbaşları, araç filosu ve mobil ekipmanların barkod/QR ile 30 müdürlük bazında anlık lokasyon, zimmet ve durum takibi. | **Uygulandı** |

---

### 2.4. Madde 8: Teknolojik Kontroller (Technological Controls)

| ISO 27001:2022 No | Kontrol Adı | GEBZE-EKYS Karşılığı ve Teknik Uygulama | Uyum Durumu |
| :--- | :--- | :--- | :--- |
| **A.8.2** | Ayrıcalıklı Erişim Hakları (Privileged Access) | Sistem yöneticisi (`ADMIN`) hesaplarının yalnızca kurum iç ağı veya yönetim VPN'i üzerinden erişebilmesi; veritabanı doğrudan müdahalelerinin kurum DBA politikalarıyla sınırlandırılması. | **Altyapıya Bağlı** |
| **A.8.3** | Bilgiye Erişim Kısıtlaması (IDOR / BOLA İzolasyonu) | `TenantQueryScope` servisi: Müdürlük yöneticisi (`DEPT_MANAGER`) yalnızca kendi müdürlüğüne ait varlıkları, zimmetleri ve araçları görebilir; diğer müdürlüklerin verilerine erişim ve müdahale 403 ile engellenir. | **Uygulandı** |
| **A.8.7** | Kötü Amaçlı Yazılımlara Karşı Koruma (Malware Protection) | Dosya/belge yükleme modülünde katı MIME-type kontrolü (yalnızca PDF, PNG, JPEG), uzantı manipülasyonu engeli, 15 MB boyut sınırı ve çalıştırılabilir dosya (.exe, .sh, .bat vb.) yükleme yasağı (`LocalStorageService.java`). | **Uygulandı** *(Antivirüs ICAP taraması: Altyapıya Bağlı)* |
| **A.8.8** | Teknik Açıklıkların Yönetimi | Güncel Spring Boot 4.1.2, Java 25 LTS, React 18 bağımlılıkları. Node tarafında otomatik `npm audit` bağımlılık taraması. | **Uygulandı** |
| **A.8.9** | Yapılandırma Yönetimi | Çift-izli (dual-track) Flyway migrasyon mimarisi (Geliştirme V1..V21 vs Canlı V1..V6). Schema drift testleri ile 27 tablo, 136 indeks ve 100 kısıtın %100 birebirliği. | **Uygulandı** |
| **A.8.10** | Bilgi Silme ve İmha (Data Deletion / Purge) | `system_audit_logs` tablosunda yasal saklama süresi dolan kayıtlar için kontrollü `SYS_CONTEXT('GEBZE_AUDIT_CTX','PURGE_AUTHORIZED')` yordamı haricinde DELETE yasağı. | **Uygulandı** |
| **A.8.11** | Veri Maskeleme (Data Masking) | `KvkkMasker` servisi ile personel telefon (`0532 *** ** 67`) ve e-posta maskelemesi. API yanıtlarında ve raporlama çıktılarında kişisel verilerin maskeli sunumu. | **Uygulandı** |
| **A.8.12** | Veri Sızıntısının Önlenmesi (DLP) | Rapor ve Excel/CSV dışa aktarımlarında maskelenmemiş iletişim bilgilerinin çıkışının engellenmesi. Webhook giden çağrılarında yalnızca gerekli varlık üstverilerinin gönderilmesi. | **Uygulandı** |
| **A.8.15** | Günlük Kaydı (Logging & Auditability) | Oracle 23ai `trg_system_audit_logs_immutable` DB trigger'ı: Log kayıtları üzerinde `UPDATE` ve izinsiz `DELETE` veritabanı motoru düzeyinde engellenir (Tamper-Resistant Audit Trail). | **Uygulandı** |
| **A.8.20** | Ağ Güvenliği ve İletişim Şifreleme | Ağ iletiminde TLS 1.3 şifreleme zorunluluğu (Reverse Proxy / Nginx). Uygulama katmanında HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` ve `Content-Security-Policy` (CSP) güvenlik başlıkları. | **Altyapıya Bağlı** *(Güvenlik başlıkları kodda Uygulandı)* |
| **A.8.24** | Kriptografi Kullanımı (Cryptography) | Webhook entegrasyonlarında **HMAC-SHA256** imzalama (`X-Gebze-Signature`), dijital zimmet teslim tutanağında SHA-256 zinciri, veritabanı kullanıcı şifrelerinde BCrypt (12 rounds). | **Uygulandı** |
| **A.8.25** | Güvenli Geliştirme Yaşam Döngüsü (SDLC) | Dev/Prod migrasyon izolasyonu, otomatik CI/CD güvenlik matrisi regresyon testi (`scripts/test_security_matrix.js` - 732 kontrol), OpenAPI drift testi. | **Uygulandı** |
| **A.8.26** | Uygulama Güvenlik Gereksinimleri | Form ve durum değişikliklerinde katı CSRF koruması (`CookieCsrfTokenRepository` ile `XSRF-TOKEN` / `X-XSRF-TOKEN`), `SameSite=Strict` çerez politikası. | **Uygulandı** |
| **A.8.28** | Güvenli Kodlama (Secure Coding) | Spring Data JPA / `JdbcClient` ile %100 parametreli SQL sorguları (SQL Injection engeli). React JSX ile otomatik bağlam duyarlı XSS sanitizasyonu. | **Uygulandı** |

---

## 3. T.C. Cumhurbaşkanlığı Bilgi ve İletişim Güvenliği Rehberi (BİGR) Uyum Matrisi

T.C. Cumhurbaşkanlığı Dijital Dönüşüm Ofisi tarafından kamu kurumları için yayımlanan **Bilgi ve İletişim Güvenliği Rehberi** doğrultusunda kurum içi bilgi sistemlerine yönelik temel tedbir eşlemeleri:

| Resmî Rehber Bölümü | Tedbir Konusu | GEBZE-EKYS Uygulama Karşılığı | Uyum Durumu |
| :--- | :--- | :--- | :--- |
| **Bölüm 2.2: Uygulama ve Veri Güvenliği** | Varlık Gruplarının Sınıflandırılması ve Envanteri | Belediyenin 16 varlık kategorisi (Bilişim, Araç, İş Makinesi, Taşınmaz, Demirbaş vb.) ve 30 müdürlüğü sisteme tanımlanmış; her varlık kritiklik ve amortisman türüne göre sınıflandırılmıştır. | **Uygulandı** |
| **Bölüm 3.2: Web Uygulamaları Güvenliği** | OWASP Top 10 ve Güvenli Kodlama | SQL Injection (JdbcClient parametreli sorgular), XSS (React DOM sanitizasyonu), Broken Access Control / IDOR (TenantQueryScope) ve CSRF koruması kod seviyesinde uygulanmış, 732 senaryolu otomatik testle doğrulanmıştır. | **Uygulandı** |
| **Bölüm 3.2.4: API ve Entegrasyon Güvenliği** | Webhook ve Harici Servis Entegrasyonları | Dış sistem entegrasyonlarında (EBYS, Muhasebe vb.) alıcı bazlı benzersiz gizli anahtar (Secret Key), zaman damgası ve **HMAC-SHA256** imza başlığı (`X-Gebze-Signature`) ile veri bütünlüğü doğrulanır. | **Uygulandı** |
| **Bölüm 3.4: Log Yönetimi** | Log Bütünlüğü ve Değiştirilemezlik | `system_audit_logs` tablosunda `trg_system_audit_logs_immutable` DB trigger'ı devrededir; log kayıtlarının silinmesi veya değiştirilmesi veritabanı motoru seviyesinde engellenmiştir. | **Uygulandı** |
| **Bölüm 3.4: Log Yönetimi** | İstemci IP ve Zaman Senkronizasyonu | 5651 sayılı kanun ilkelerine uygun olarak istemci gerçek IP adresi `X-Forwarded-For` başlığından çözümlenerek denetim günlüğüne kaydedilir. Zaman senkronizasyonu kurum NTP altyapısına bağlıdır. | **Uygulandı** *(NTP: Altyapıya Bağlı)* |
| **Bölüm 3.5: Kimlik Doğrulama ve Yetkilendirme** | Oturum Güvenliği ve Kaba Kuvvet Koruması | BCrypt (salt maliyeti 12) parola saklama, 5 başarısız giriş denemesinde 15 dakika geçici hesap kilitleme (`AccountLockoutService`), 30 dakika hareketsizlikte oturum düşürme. | **Uygulandı** |
| **Bölüm 3.5: Kimlik Doğrulama ve Yetkilendirme** | Periyodik Parola Yenileme Politikası | Kullanıcıların belirli aralıklarla parola yenilemeye zorlanması ve parola geçmişi kontrolü. | **Planlandı** *(v1.1 fazı)* |
| **Bölüm 2.3: Taşınabilir Cihaz ve Ortam Güvenliği** | Mobil / Saha Sayım Güvenliği | PWA saha sayımında kamera ile barkod/QR okuma yalnızca güvenli HTTPS bağlantısı üzerinden çalışır. Çevrimdışı veriler IndexedDB'de korunur, senkronizasyonda oturum teyit edilir. | **Uygulandı** *(HTTPS: Altyapıya Bağlı)* |
| **Bölüm 3.3: Veri Tabanı Güvenliği** | Veri Tabanı Düzeyinde Şifreleme ve Yedekleme | Veritabanı veri dosyalarının (tablespace) şifrelenmesi (TDE) ve düzenli RMAN yedekleme döngüleri. | **Altyapıya Bağlı** |

---

## 4. Denetim Kanıtları ve Doğrulama Araçları

GEBZE-EKYS sisteminin güvenlik kontrolleri, CI/CD ve geliştirme süreçlerine entegre edilmiş otomatik test paketleriyle düzenli olarak doğrulanmaktadır:

1. **Güvenlik ve Yetki Matrisi Doğrulama**: `scripts/test_security_matrix.js`
   - 5 farklı kullanıcı rolü (`ADMIN`, `DEPT_MANAGER`, `STAFF`, `AUDITOR`, `VIEWER`) + anonim kullanıcı için tüm 126 uç noktayı test eder (toplam 732 test senaryosu).
   - Saha personelinin (`STAFF`) yalnızca kendi zimmetini doğrudan kabul edebildiğini, diğer personelin zimmetine müdahale edemediğini doğrular.
   - Denetim günlüğünün (`GET /api/audit-logs`) `VIEWER` rolüne 403 Forbidden döndürdüğünü teyit eder.
   - CSRF yokluğunda tüm yazma işlemlerinin HTTP 403 ile engellendiğini kanıtlar.
   - Çapraz müdürlük (IDOR / BOLA) veri erişimi ve işlem teşebbüslerinin 403 ile bloke edildiğini doğrular.
2. **Kritik İş Mantığı ve Mevzuat Doğrulama**: `scripts/test_business_logic.js`
   - Vekaleten onay negatif ve pozitif senaryoları, dijital imza SHA-256 zinciri kontrolü.
   - Servis katmanında otomatik alan bazlı diff (`old_value_json` / `new_value_json`) üretim testi.
   - 2886 sayılı kanun kiralama parametreleri ve TAKBİS doğrulama bayrakları kontrolü.
3. **OpenAPI Şema Drift Kontrolü**: `scripts/test_openapi_drift.js`
   - Kod tabanındaki controller yapıları ile `docs/openapi.json` ve `docs/openapi.yaml` dosyalarının 0 sapma (zero-drift) ile senkron olduğunu garantiler.
4. **Veritabanı Çift-İzli Eşdeğerlik**: `scripts/verify_migration_equivalence.js`
   - Geliştirme (V1..V21) ve Canlı (V1..V6) Flyway şemalarının 27 tablo, 388 kolon, 136 indeks ve 100 kısıt düzeyinde matematiksel birebirliğini doğrular.
5. **WCAG 2.1 AA ve İstemci Güvenliği**: `scripts/test_wcag_accessibility.js`
   - Semantik erişilebilirlik (skip-link, `scope="col"`, `lang` senkronizasyonu) ve arayüz kontrollerini denetler.

---

> [!IMPORTANT]
> **Bilgi Güvenliği Eşleme ve Doğrulama Notu**: Bu dokümanda listelenen uygulama katmanındaki teknik kontroller (RBAC yetkilendirme, immutable audit trigger, KVKK maskeleme, HMAC imzalama, veri izolasyonu ve CSRF koruması), Gebze Belediyesi geliştirme ve doğrulama ortamında 732 senaryolu güvenlik testi ve iş mantığı testleriyle doğrulanmıştır. Dokümanda "Altyapıya Bağlı" olarak belirtilen kontroller (kurumsal firewall, ağ segmentasyonu, VPN, reverse proxy TLS terminasyonu, NTP zaman senkronizasyonu ve TDE disk şifreleme) sistemin belediye bilgi işlem veri merkezine fiziksel kurulumu esnasında kurumun ağ ve sistem yöneticileri ile birlikte devreye alınacaktır.
