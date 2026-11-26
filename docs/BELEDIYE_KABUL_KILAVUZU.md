# T.C. GEBZE BELEDİYESİ
# KURUMSAL VARLIK, TAŞINIR VE KAYNAK YÖNETİM SİSTEMİ (GEBZE-EKYS)
## BELEDİYE BİLGİ İŞLEM VE TAŞINIR KONSOLİDE YÖNETİMİ RESMİ KABUL KILAVUZU

---

## 1. GİRİŞ VE SİSTEM GENEL BAKIŞI

Bu kılavuz, **T.C. Gebze Belediyesi Bilgi İşlem Müdürlüğü**, **Destek Hizmetleri Müdürlüğü (Taşınır Kayıt ve Kontrol Yetkilileri)**, **Mali Hizmetler Müdürlüğü** ve **İç Denetim Birimi** personeli tarafından GEBZE-EKYS platformunun test edilmesi, doğrulanması ve kabulü amacıyla hazırlanmıştır.

Sistem; 5018 sayılı Kamu Malî Yönetimi ve Kontrol Kanunu, Taşınır Mal Yönetmeliği (TMY), 213 sayılı Vergi Usul Kanunu (VUK 320 Kıst Amortisman), ISO 55001 Varlık Yönetim Standardı ve KVKK mevzuatına %100 tam uyumlu olarak Oracle Database 23ai üzerinde sertleştirilmiştir.

---

## 2. KURULUM VE ÇALIŞTIRMA ADIMLARI

### 2.1. Sistem Gereksinimleri
- **İşletim Sistemi:** Windows Server 2022+ veya RHEL 9+ / Ubuntu 22.04 LTS
- **Veritabanı:** Oracle Database 23ai Free / Enterprise (PDB: `FREEPDB1` veya kurum PDB'si)
- **Java Runtimi:** Java 25 (OpenJDK / GraalVM / Oracle JDK)
- **Frontend / Araçlar:** Node.js 22 LTS, npm 10+
- **Konteyner Altyapısı (Opsiyonel):** Docker Desktop veya Podman

### 2.2. Veritabanı ve Şema Yapılandırması
1. Oracle 23ai üzerinde şema kullanıcısı oluşturulur:
   ```sql
   -- scripts/oracle_users_setup.sql dosyası SYSDBA ile çalıştırılır
   @scripts/oracle_users_setup.sql
   ```
2. Flyway göçleri otomatik olarak Spring Boot başlangıcında V1'den V33'e kadar sıralı uygulanır.

### 2.3. Uygulamanın Başlatılması
1. **Backend Servisi:**
   ```bash
   .\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=dev
   ```
   *Servis portu:* `http://localhost:8080` (API kökü: `/api`)
2. **Frontend Arayüzü:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   *Arayüz portu:* `http://localhost:5173`

---

## 3. BELEDİYE VERİSİNİN HAZIRLANMASI VE İÇE AKTARMA (IMPORT) REHBERİ

Belediye mevcut Excel, OMİS veya ERP taşınır listesini sisteme aktarmadan önce CSV formatında hazırlamalıdır.

### 3.1. CSV Sütun Yapısı ve Örnek Format
Dosya UTF-8 kodlamasında ve virgül (`,`) veya noktalı virgül (`;`) ayraçlı olmalıdır.

```csv
name,tif_code,barcode,category,unit,location,cost
"Çöp Toplama Kamyonu 16m3","254.01.01.01","BAR-GBZ-00101","Taşıt","Temizlik İşleri","Kademe Garajı",3500000.00
"Masaüstü İş İstasyonu PC","255.02.01.01","BAR-GBZ-00102","Demirbaş","Bilgi İşlem","Sunucu Odası",45000.00
"Park Dinlenme Bankı Döküm","253.03.01.01","BAR-GBZ-00103","Tesis","Park Bahçeler","Millet Bahçesi",8500.00
```

### 3.2. Zorunlu Alanlar ve Doğrulama Kuralları

| Sütun Adı | Türkçe Karşılık | Zorunlu mu? | Kural ve Biçim | Örnek |
|---|---|---|---|---|
| `name` / `ad` | Varlık Adı | **EVET** | Boş olamaz, en az 3 karakter | Beko Loder Kazıcı |
| `tif_code` / `tif_kodu` | Taşınır Kodu | **EVET** | `tasinir_codes` tablosunda **`is_leaf = 1`** olmalıdır. Ana grup (örn: 255.02) kabul edilmez. | `254.01.01.01` |
| `barcode` / `barkod` | Barkod No | Hayır (Otomatik) | Boş bırakılırsa `BAR-GBZ-XXXXX` otomatik üretilir. Dolu ise tekil olmalıdır. | `BAR-00812` |
| `cost` / `maliyet` | Edinim / Maliyet Bedeli | **EVET** | Pozitif sayı (₺). Sayıştay 253-255 hesabına esas teşkil eder. | `125000.00` |
| `unit` / `birim` | Sorumlu Müdürlük | Hayır | Tanımlı belediye müdürlük adı | `Fen İşleri Müdürlüğü` |
| `location` / `konum` | Bulunduğu Konum | Hayır | Bina, oda veya açık saha | `Ana Hizmet Binası Kat 2` |

### 3.3. İçe Aktarma Sihirbazı Kullanımı (Önizleme & Canlı Aktarım)
1. **Dry-Run (Önizleme) Modu:**
   - Endpoint: `POST /api/import/preview`
   - Veritabanına hiçbir şey yazmaz.
   - Hatalı satırları satır numarası ve hata detayıyla raporlar (`preview.errors`).
2. **Canlı Aktarım (Live Execution):**
   - Endpoint: `POST /api/import/execute?rollbackOnError=true`
   - Dosyada 1 adet bile hata varsa tüm işlemi rollback eder, veri tabanını kirletmez.

---

## 4. VERİ HAZIRLIK KARNESİ (READINESS SCORECARD)

Aktarılan verinin kalitesi `/api/import/readiness-scorecard` üzerinden canlı olarak hesaplanır:

- **Zorunlu Alan Tamlığı (%40):** Varlık kodu, adı, TİF kodu, edinim tarihi ve maliyet bedelinin eksiksizliği.
- **Resmi Yaprak TİF Uyumu (%30):** 3.274 adet resmi kod arasından yalnızca en alt yaprak düzey kodların kullanılması.
- **Lokasyon ve Birim Ataması (%20):** Varlığın zimmet veya konum bilgilerinin tanımlı olma oranı.
- **Barkod Tekilliği (%10):** Mükerrer etiketleme riskinin sıfır olması.

**Kabul Eşiği:** Genel skor **85 ve üzeri (Grade A veya B)** olmalıdır.

---

## 5. ADIM ADIM 10 KABUL TEST SENARYOSU

Belediye kabul komisyonu aşağıdaki 10 senaryoyu sırayla çalıştırarak sistemin mevzuat ve teknik uygunluğunu onaylayabilir:

### Senaryo 1: Yaprak Düzey TİF Kodu Doğrulaması (V30)
- **Amaç:** Ana hesap düzeyinde (örn: 255.02) varlık girişinin veritabanında engellendiğini kanıtlamak.
- **Adım:** Varlık ekleme ekranından TİF Kodu olarak ara grup `255.02` seçilerek kaydedilmeye çalışılır.
- **Beklenen Sonuç:** Sistem `ORA-20001: TIF_CODE yalnizca yaprak duzeydeki (is_leaf = 1) tasinir kodlarindan secilebilir` hatası vererek işlemi reddeder. En alt yaprak kod (`255.02.01.01`) seçildiğinde kayıt başarılı olur.
- **Test Kanıtı:** `IntegrityHardeningPhaseBTest.testB1_TifCodeLeafEnforcement`

### Senaryo 2: Zimmet ve Görevler Ayrılığı (TMY Segregation of Duties) (V30)
- **Amaç:** Taşınır Kayıt Yetkilisinin kendi kendine zimmet vermesini engellemek.
- **Adım:** Kullanıcı ID 10 hem teslim eden hem teslim alan seçilerek zimmet kaydı açılmaya çalışılır.
- **Beklenen Sonuç:** Veritabanı CHECK kısıtı (`chk_assign_diff_parties`) ve servis seviyesinde işlem engellenir; teslim eden ile teslim alan aynı personel olamaz.
- **Test Kanıtı:** `IntegrityHardeningPhaseBTest.testB4_TmySegregationOfDuties`

### Senaryo 3: VUK 320 Kıst Amortisman Hesabı (V31)
- **Amaç:** Yıl içinde (örn: Temmuz) alınan binek araçlar için kıst amortisman uygulandığını, diğer varlıklar için tam yıl amortisman hesaplandığını doğrulamak.
- **Adım:** 15 Temmuz 2026'da 1.200.000 TL maliyetle alınan araç (Faydalı Ömür: 5 yıl) için amortisman planı üretilir.
- **Beklenen Sonuç:** İlk yıl için 6 aylık kıst payı (120.000 TL), kalan 120.000 TL ise 5. yılın sonuna eklenir. Cetvel toplamı maliyet bedeline kuruşu kuruşuna eşit olur.
- **Test Kanıtı:** `FiscalAccountingPhaseCTest.testC1_KistAmortismanAndDepreciationSchedules`

### Senaryo 4: Hurda Düşümü ve Çift Taraflı Muhasebe Fişi (V31)
- **Amaç:** Hurdaya ayrılan varlığın kayıttan düşülmesinde otomatik çift taraflı (Borç 257/689 - Alacak 253/255) yevmiye fişinin oluştuğunu doğrulamak.
- **Adım:** Net defter değeri 20.000 TL, birikmiş amortismanı 80.000 TL olan 100.000 TL maliyetli varlık için hurda komisyon onayı tamamlanır.
- **Beklenen Sonuç:** `ACCOUNTING_VOUCHERS` tablosunda Borç `257` (80.000 TL), Borç `689` (20.000 TL) ve Alacak `255` (100.000 TL) tutarlı çift taraflı muhasebe fişi üretilir.
- **Test Kanıtı:** `FiscalAccountingPhaseCTest.testC2_DisposalGeneratesDualEntryAccountingVoucher`

### Senaryo 5: Kapalı Mali Yıl Geriye Dönük Kayıt Engeli (V31)
- **Amaç:** Sayıştay denetimine tabi kapalı mali yıllara (is_closed = 1) sonradan kayıt veya amortisman eklenmesini engellemek.
- **Adım:** 2025 yılı kapalı olarak işaretlendikten sonra 2025 tarihli varlık veya amortisman girişi denenir.
- **Beklenen Sonuç:** `trg_check_asset_closed_period` tetikleyicisi `ORA-20003: Kapali mali yila geriye donuk varlik kaydi yapilamaz` fırlatır.
- **Test Kanıtı:** `FiscalAccountingPhaseCTest.testC3_ClosedFiscalPeriodTriggersPreventRetroactiveChanges`

### Senaryo 6: Sayıştay Taşınır - MYS Mizan Mutabakatı (V31)
- **Amaç:** Belediyenin muhasebe mizanı CSV'si yüklendiğinde taşınır detay defteri ile muhasebe bakiyeleri arasındaki farkların tespit edilmesi.
- **Adım:** MYS mizan CSV'si yüklenir (`/api/omis/reconciliation/compare-mys`).
- **Beklenen Sonuç:** Hesap bazında sistem kayıt tutarı, MYS mizan tutarı, fark ve mutabakat durumu (`TAM_UYUMLU` / `MUTABAKATSIZLIK`) listelenir.
- **Test Kanıtı:** `FiscalAccountingPhaseCTest.testC4_MysMizanReconciliationDiscrepancyDetection`

### Senaryo 7: Kriptografik Denetim İzi ve 16 Paralel Segment (V32)
- **Amaç:** Yoğun kullanımda tek satır kilitlenmesi olmadan SHA-256 zincirli denetim günlüğünün çalışması.
- **Adım:** 16 eşzamanlı thread ile audit log kaydı açılır.
- **Beklenen Sonuç:** Kilitlenme yaşanmadan loglar 16 ayrı zincir segmentine dağılır; her kaydın `prev_hash` ve `entry_hash` değerleri kriptografik olarak bağlanır.
- **Test Kanıtı:** `SecurityIntegrationPhaseDTest.testD4_AuditHashChainConcurrencySegmenting`

### Senaryo 8: Webhook SSRF ve Güvenli Dış Bildirim (V32)
- **Amaç:** Webhook entegrasyonunda bulut metadata (169.254.169.254) ve dahili ağ taramalarının engellenmesi.
- **Adım:** Webhook adresi olarak `http://169.254.169.254/latest/meta-data` veya yerel IP girilir.
- **Beklenen Sonuç:** Sistem HTTP 400 ile "SSRF Koruması: Dahili/metadata adreslerine webhook yönlendirilemez" hatası verir.
- **Test Kanıtı:** `SecurityIntegrationPhaseDTest.testD3_WebhookSsrfDnsRebindingAndRedirectPrevention`

### Senaryo 9: PM Bakım Planı ve Otomatik İş Emri Üretimi (V33)
- **Amaç:** Vadesi gelen bakım planının (tarih, kilometre veya çalışma saati) otomatik iş emrine dönüşmesi.
- **Adım:** Vadesi geçmiş bir periyodik bakım planı oluşturulur ve zamanlayıcı tetiklenir.
- **Beklenen Sonuç:** `ASSET_MAINTENANCES` tablosunda `status = 'PLANLANDI'` durumunda iş emri açılır, plan vadesi ileri bir tarihe ötelenir, açık iş emri varken mükerrer kayıt üretilmez.
- **Test Kanıtı:** `CmmsIso55001PhaseETest.testE1_AssetMaintenancePlansAutomaticWorkOrderGeneration`

### Senaryo 10: Bakım Tamamlanması ve Ambar FIFO Sarf Düşümü (V33)
- **Amaç:** İş emri kapatıldığında kullanılan yedek parçanın ambardaki parti katmanlarından (FIFO) düşülmesi ve arıza kodunun kaydedilmesi.
- **Adım:** Bakım kaydı parça ID, adet (4 adet) ve arıza kodu (`HID-01`) girilerek tamamlanır.
- **Beklenen Sonuç:** Bakım durumu `TAMAMLANDI` olur, `stock_items` ve `stock_lots` kalan miktarı 4 birim düşer, `stock_transactions` tablosuna `CIKIS` hareketi işlenir.
- **Test Kanıtı:** `CmmsIso55001PhaseETest.testE2_MaintenanceCompletionSparePartsFifoStockDeductionAndFaultCodes`

---

## 6. SORUN GİDERME (SIK KARŞILAŞILAN HATALAR VE ÇÖZÜMLERİ)

### Hata 1: `ORA-20001: TIF_CODE yalnizca yaprak duzeydeki (is_leaf = 1) tasinir kodlarindan secilebilir`
- **Sebep:** Seçilen taşınır kodu hiyerarşide alt kırılımları olan bir ara hesap kodudur (örneğin `255.02`).
- **Çözüm:** Bu kodun altındaki yaprak kodu seçin (örneğin `255.02.01.01`).

### Hata 2: `ORA-20002: Varlık hareket günlüğü (asset_movements) kayıtları değiştirilemez veya silinemez`
- **Sebep:** Sayıştay denetim izi gereği hareket görmüş bir varlığın geçmişi fiziksel olarak silinemez.
- **Çözüm:** Varlığı silmek yerine `is_deleted = 1` ve `is_active = 0` yaparak pasife alın veya hurda/düşüm komisyonu akışını işletin.

### Hata 3: `Koordinatlar Gebze ilçe sınırları dışındadır`
- **Sebep:** Girilen CBS enlem/boylam değerleri `SYSTEM_SETTINGS` tablosundaki `CBS_BBOX_*` sınırlarının dışındadır.
- **Çözüm:** Gebze sınırları dahilinde koordinat girin (Enlem: 40.70 - 40.95, Boylam: 29.25 - 29.65) veya belediye sınır genişlemesi durumunda sistem ayarlarını güncelleyin.

### Hata 4: `Yetersiz stok miktarı: Mevcut stok X, talep edilen çıkış Y`
- **Sebep:** Bakım tamamlanırken ambarda mevcut olan miktardan daha fazla yedek parça sarfiyatı girilmiştir.
- **Çözüm:** Önce Taşınır Ambar Yönetimi üzerinden ilgili parça için TİF Mal Girişi yapın veya kullanılan miktarı düzeltin.

---
*Belge Sürümü:* 2.0 (Flyway V33 Sertleştirilmiş)  
*Hazırlayan:* GEBZE-EKYS Teknik Denetim ve Sertleştirme Çalışma Grubu  
*Tarih:* 2026-11-26
