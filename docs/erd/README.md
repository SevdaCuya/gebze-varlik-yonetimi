# Gebze Belediyesi Varlık Yönetim Sistemi - ER Diyagramları

Bu dizin, Gebze Belediyesi Varlık Yönetim Sistemi'nin Oracle 23ai veritabanı (`varlik_app` şeması) metadatasından **otomatik olarak üretilmiş** Varlık-İlişki (ER) diyagramlarını ve dokümantasyonunu içerir.

> **ÖNEMLİ:** Buradaki diyagramlar elle yazılmamıştır. Tamamı doğrudan Oracle veri sözlüğünden (`USER_TABLES`, `USER_TAB_COLUMNS`, `USER_CONSTRAINTS`, `USER_CONS_COLUMNS`) okunarak `scripts/generate_erd.js` betiği tarafından üretilir.

---

## 1. Üretilen Diyagramlar ve Dosyalar

Her diyagram 4 formatta (`.mmd`, `.svg`, `.pdf`, `.png`) üretilir:
- **SVG:** Ana vektörel çıktı, sonsuz yakınlaştırmada net kalır.
- **PDF:** A3 yatay formatta vektörel baskı çıktısı.
- **PNG:** Yüksek çözünürlüklü raster çıktı (en az 6000 px genişlik / 4x ölçek).
- **MMD:** Mermaid erDiagram kaynak kodu.

| Diyagram | SVG | PDF (A3) | PNG (Yüksek Çöz.) | Mermaid (.mmd) | Kapsam / İstatistik |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Tam Veritabanı Şeması** | `erd-full.svg` | `erd-full.pdf` | `erd-full.png` | `erd-full.mmd` | 26 Tablo, 39 FK, 8 Mantıksal |
| **Varlık ve Konum Yönetimi** | `erd-varlik-ve-konum.svg` | `erd-varlik-ve-konum.pdf` | `erd-varlik-ve-konum.png` | `erd-varlik-ve-konum.mmd` | 9 Tablo, 15 FK, 7 Mantıksal |
| **Zimmet ve Personel Yönetimi** | `erd-zimmet-ve-personel.svg` | `erd-zimmet-ve-personel.pdf` | `erd-zimmet-ve-personel.png` | `erd-zimmet-ve-personel.mmd` | 4 Tablo, 13 FK, 6 Dış Tablo |
| **Onay ve Denetim Süreçleri** | `erd-onay-ve-denetim.svg` | `erd-onay-ve-denetim.pdf` | `erd-onay-ve-denetim.png` | `erd-onay-ve-denetim.mmd` | 4 Tablo, 8 FK, 1 Mantıksal, 5 Dış Tablo |
| **Bakım, Filo, Stok ve Taşınmaz** | `erd-bakim-filo-stok-tasinmaz.svg` | `erd-bakim-filo-stok-tasinmaz.pdf` | `erd-bakim-filo-stok-tasinmaz.png` | `erd-bakim-filo-stok-tasinmaz.mmd` | 6 Tablo, 8 FK, 3 Dış Tablo |
| **Sistem ve Entegrasyon** | `erd-sistem-ve-entegrasyon.svg` | `erd-sistem-ve-entegrasyon.pdf` | `erd-sistem-ve-entegrasyon.png` | `erd-sistem-ve-entegrasyon.mmd` | 5 Tablo, 3 FK, 2 Dış Tablo |

---

## 2. Etkileşimli Çevrimdışı Görüntüleyici

Tarayıcınızda açarak fare tekerleğiyle yakınlaştırma ve sürükleyerek gezinebilirsiniz:
```
docs/erd/index.html
```
- **İnternetsiz Çalışır (No CDN):** `vendor/svg-pan-zoom.min.js` kütüphanesi yerel olarak dahil edilmiştir.
- **Çift Tıklamayla Çalışır:** CORS veya `file://` engeline takılmaması için SVG şablonları doğrudan belge içine gömülmüştür.
- **Biçim İndirme:** Üst barda her diyagram için SVG, PDF, PNG ve MMD indirme butonları mevcuttur.

---

## 3. Tek Komutla Yeniden Üretim

Şemaya yeni bir tablo, sütun veya yabancı anahtar eklendiğinde tek bir komutla tüm diyagramları ve belgeleri güncelleyebilirsiniz:

```bash
# Kök dizinden:
node scripts/generate_erd.js

# Veya scripts dizininden:
npm --prefix scripts run erd
```

Doğrulama kontrolünü bağımsız çalıştırmak için:
```bash
node scripts/verify_erd.js
# veya
npm --prefix scripts run erd:verify
```

---

## 4. İlişki Gösterim Kuralları

1. **Gerçek Veritabanı Yabancı Anahtarları (39 Adet):**
   - Düz çizgi (`--`) ve Crow's Foot (`||--o{`) gösterimiyle çizilir.
   - Doğrudan `USER_CONSTRAINTS` tablosundaki `R` kısıtlarından okunur.
2. **Mantıksal İlişkiler (`logical-relations.json`):**
   - Kesikli/noktalı çizgi (`..`) ve Crow's Foot (`|o..o{`) gösterimiyle çizilir.
   - Veritabanında fiziksel FK kısıtı bulunmayan ancak yazılım seviyesinde var olan ilişkilerdir.
   - *Otomatik Geçiş Kuralı:* Bir ilişki sonradan veritabanında gerçek FK kısıtına kavuşursa, betik bunu otomatik algılar, çift çizmez ve doğrudan düz çizgiye dönüştürür.
3. **Modül Dışı Tablolar (Stub / Dış Modül):**
   - Modül diyagramlarında, modül içindeki tablonun FK ile referans verdiği dış tablolar soluk renk ve kesikli çerçeve ile (`TABLO (Dış Modül)`) gösterilir.
   - Bu sayede modülün dış bağımlılıkları açıkça görülür ancak modülün odağı dağılmaz.

### Tanımlı Mantıksal İlişkiler Listesi

| Kaynak Sütun | İlişki Türü | Hedef | Açıklama |
| :--- | :--- | :--- | :--- |
| `ASSET_MOVEMENTS.ASSET_ID` | Mantıksal FK | `ASSETS.ID` | Hareket kaydı varlığa işaret eder (FK yok). |
| `ASSET_MOVEMENTS.FROM_BUILDING_ID` | Mantıksal FK | `BUILDINGS.ID` | Kaynak bina |
| `ASSET_MOVEMENTS.TO_BUILDING_ID` | Mantıksal FK | `BUILDINGS.ID` | Hedef bina |
| `ASSET_MOVEMENTS.FROM_FLOOR_ID` | Mantıksal FK | `FLOORS.ID` | Kaynak kat |
| `ASSET_MOVEMENTS.TO_FLOOR_ID` | Mantıksal FK | `FLOORS.ID` | Hedef kat |
| `ASSET_MOVEMENTS.FROM_ROOM_ID` | Mantıksal FK | `ROOMS.ID` | Kaynak oda |
| `ASSET_MOVEMENTS.TO_ROOM_ID` | Mantıksal FK | `ROOMS.ID` | Hedef oda |
| `APPROVAL_REQUESTS.TARGET_ID` | Çok biçimli (`TARGET_TYPE`) | ASSET -> ASSETS.ID | Çok biçimli (polimorfik): TARGET_TYPE değerine göre hedef tablo değişir. Kodda (ApprovalWorkflowService) şu an yalnızca TARGET_TYPE='ASSET' işleniyor; yeni hedef türleri eklenirse targets listesine eklenmelidir. |
| `SYSTEM_AUDIT_LOGS.ENTITY_ID` | Çok biçimli (`ENTITY_TYPE`) | Hedefler dinamik | Çok biçimli (polimorfik), bilinçli olarak FK yok: denetim izi, silinen kayıtların izini de taşıyabilmeli. ENTITY_TYPE (ASSET, PERSONNEL, SYSTEM_USER, ...) değerine göre farklı tablolara işaret eder. Diyagramda kenar çizilmez; sütun 'polimorfik' olarak işaretlenir. |

---

## 5. Doğrulama Ölçütleri (Tamamlandı)

- [x] Toplam Domain Tablo Sayısı: **26** (`flyway_schema_history` hariç, DB ile birebir).
- [x] Tablo Bazında Sütun Sayıları: Oracle `USER_TAB_COLUMNS` ile **%100 eşleşti** (Toplam 388 sütun).
- [x] Gerçek FK İlişki Sayısı: Oracle `USER_CONSTRAINTS` ile **birebir 39 adet**.
- [x] Tüm 6 diyagram için SVG, PDF (A3), PNG ve MMD dosyaları eksiksiz üretildi.

---

## 6. Tasarım Gerekçeleri (Taslak)

Veritabanı şemasında bazı tablolarda ilişkisel yabancı anahtar (FK) ile birlikte ilişkili tablonun metin alanlarının da saklandığı veya bazı tablolarda FK kısıtı bulunmadığı görülmektedir. Bu alanların tasarım gerekçeleri, operasyonel işlevleri ve iyileştirme alternatifleri aşağıda özetlenmiştir:

### 1) `ASSETS` Tablosundaki Çift Alanlar (`CATEGORY` & `CATEGORY_ID`, `UNIT_NAME`, `LOCATION_INFO`, `ASSIGNEE_NAME`)
- **İlişkisel Bütünlük (`CATEGORY_ID`, `DEPARTMENT_ID`, `ROOM_ID`):** Güncel hiyerarşik sorgular, kategori ağacı filtreleme ve birim bazlı yetkilendirme (`DEPT_MANAGER`) için kullanılır.
- **Güncel Durumun Listeleme Kopyası:** Uygulama kodu (`AssetService`) incelendiğinde; varlık güncellendiğinde (`updateAsset`), konumu değiştirildiğinde (`updateLocation`) veya zimmetlendiğinde `LOCATION_INFO`, `UNIT_NAME` ve `ASSIGNEE_NAME` alanlarının güncellendiği tespit edilmiştir. Dolayısıyla bu sütunlar oluşturulma anının değişmez kopyası değil, **güncel durumun listeleme kopyasıdır**.
- **Sorgulama Kolaylığı:** Varlık liste ve arama ekranlarında çok sayıda ilişkili tabloya (`BUILDINGS`, `FLOORS`, `ROOMS`, `DEPARTMENTS`, `SUB_UNITS`, `PERSONNEL`) ilave `JOIN` atma ihtiyacını azaltarak doğrudan indeksli metin alanları üzerinden listeleme yapılmasını sağlar.
- **Veritabanı Tutarlılık Kontrolü:** `ASSETS.CATEGORY` metni ile `ASSET_CATEGORIES.NAME` arasındaki tutarlılık doğrudan Oracle veritabanı üzerinden sorgulanmıştır:
  - Toplam varlık sayısı: **74**
  - Kategori adı uyumsuzluğu (`ASSETS.CATEGORY != ASSET_CATEGORIES.NAME`): **1 adet** (Varlık ID: `89`, Kod: `GBZ-AST-144`; `ASSETS.CATEGORY` = `"Araç & İş Makinesi"` iken `ASSET_CATEGORIES.NAME` [ID: 6] = `"Araç ve Taşıtlar"`).
  - `CATEGORY_ID` veya `CATEGORY` alanı boş (NULL) olan kayıt: **0 adet**.
  - Yetim (orphan) kategori referansı: **0 adet**.
  - *Değerlendirme:* Kalan 73 varlıkta değerler birebir tutarlıdır; tespit edilen 1 satırlık fark, denormalize metin saklandığında kütük güncellemelerinde veri sapması (drift) oluşabileceğini göstermektedir.

### 2) İşlem Tablolarında Müdürlük Adı Tekrarı (`PROCUREMENT_ORDERS`, `STOCK_TRANSACTIONS`, `REAL_ESTATES`)
- **Bulunduğu Tablolar:** `PROCUREMENT_ORDERS`, `STOCK_TRANSACTIONS`, `REAL_ESTATES`.
- **`DEPARTMENT_ID` (FK):** Aktif filtreleme ve birim bazlı yetki izolasyonu içindir.
- **`DEPARTMENT_NAME` (VARCHAR2):** Belediye teşkilat şemasında müdürlük adları zaman içerisinde değiştiğinde (örneğin "Fen İşleri Müdürlüğü" adının değişmesi durumunda), geçmiş satın alma siparişlerinde, sarf stok çıkış fişlerinde ve taşınmaz kayıtlarında işlem tarihindeki unvanın korunması hedeflenmiştir. Böylece eski işlem kayıtları incelendiğinde tarihsel işlem anındaki birim unvanı sabit kalır.

### 3) `ASSET_ASSIGNMENTS` Tablosundaki Yetkili Onay ve Snapshot Alanları
- **`ASSIGNED_BY` ve `APPROVED_ON_BEHALF_BY`:**
  - Bu alanlar saha personeli için değil, **yetkili kullanıcılar** içindir.
  - `ASSIGNED_BY`: Zimmet kaydını oluşturan yetkili kullanıcının adıdır (Taşınır Kayıt Yetkilisi / Birim Sorumlusu).
  - `APPROVED_ON_BEHALF_BY`: Personel adına vekaleten teslim onayı veren yetkili kullanıcının adıdır (`AssignmentService` kuralı gereği vekaleten onayı yalnızca yetkili kullanıcılar verebilir, normal personel bu yetkiye sahip değildir).
  - Bu alanların metin olarak saklanması, onay anındaki yetkili kullanıcı unvan ve adının işlem anındaki haliyle denetim izine kaydedilmesini sağlar.
- **`DIGITAL_SIGNATURE_HASH` Kapsamı:**
  - Kod incelemesine göre (`AssignmentService.java`), dijital onay özeti aşağıdaki 6 alanın iki nokta (`:`) ile birleştirilmesiyle elde edilen metin üzerinden SHA-256 algoritmasıyla hesaplanır:
    1. `assignmentId` (Zimmet kaydı ID'si)
    2. `documentNo` (Resmî zimmet belge / tutanak numarası)
    3. `actorName` (Onayı gerçekleştiren yetkili veya personelin adı)
    4. `acceptanceType` (Onay türü: `"DIRECT"` [doğrudan personelin kendisi] veya `"ON_BEHALF"` [vekaleten amir onayı])
    5. `System.currentTimeMillis()` (Onayın verildiği milisaniye zaman damgası)
    6. `clientIp` (İşlemin yapıldığı istemci IP adresi)
    - *Örnek Format:* `12:GBZ-ZMT-2026-0001:Ahmet Yılmaz:DIRECT:1731998400000:192.168.1.45`

### 4) `ASSET_MOVEMENTS` Tablosunda FK Durumu ve Seçenekler
- `ASSET_MOVEMENTS` tablosunda `ASSET_ID`'nin FK'siz bırakılması için geçerli bir gerekçe bulunmamaktadır; varlık hareket kaydının ana varlıkla doğrudan FK ilişkisine sahip olması veri bütünlüğü açısından uygundur.
- Bina, kat ve oda referansları (`FROM_BUILDING_ID`, `TO_BUILDING_ID`, `FROM_FLOOR_ID`, `TO_FLOOR_ID`, `FROM_ROOM_ID`, `TO_ROOM_ID`) için mimari seçenekler ve değerlendirmeler:
  - **Seçenek 1: `ASSET_ID`'ye doğrudan FK eklenmesi, konum alanlarına `ON DELETE SET NULL` ile FK eklenmesi**
    - *Artılar:* Veritabanı seviyesinde referans bütünlüğü garanti edilir; bina veya oda kaydı silindiğinde hareket kayıtları silinmez, yalnızca silinen konum alanı NULL yapılır.
    - *Eksiler:* Konum silindiğinde geçmiş hareketin hangi mekânda yapıldığı bilgisi NULL olacağı için tarihsel mekân izi kısmen kaybolur.
  - **Seçenek 2: `ASSET_ID`'ye doğrudan FK eklenmesi, konum tablolarında fiziksel silmenin kapatılması (Soft Delete)**
    - *Artılar:* `BUILDINGS`, `FLOORS`, `ROOMS` tablolarında `IS_ACTIVE = 0` (veya `DELETED_AT`) yaklaşımı benimsenerek fiziksel DELETE engellenir. Böylece standart RESTRICT kuralına sahip FK tanımlanabilir ve geçmiş hareketlerin bina/oda bilgisi asla silinmez.
    - *Eksiler:* Servis katmanında ve sorgularda soft-delete mantığına geçiş ve aktiflik filtrelemesi gerektirir.
  - **Seçenek 3: Mevcut yapının (uygulama seviyesinde kontrol / mantıksal ilişki) sürdürülmesi**
    - *Artılar:* Mevcut şema veya kod üzerinde herhangi bir değişiklik gerektirmez.
    - *Eksiler:* Veritabanı seviyesinde bütünlük kısıtı olmadığından yetim kayıt (orphan) riski devam eder.
  - **Karar:** `[ ] Açık karar (ilgili birimlerin onayına bırakıldı)`

### 5) `APPROVAL_REQUESTS.TARGET_ID` İçin CHECK Kısıtı Önerisi
- `APPROVAL_REQUESTS.TARGET_ID` alanı çok biçimli (polimorfik) bir alan olup `TARGET_TYPE` değerine göre farklı varlıklara (`ASSET`, `MAINTENANCE`, `ASSIGNMENT`, `DISPOSAL` vb.) işaret etmektedir.
- Polimorfik yapısı nedeniyle tek bir tabloya standart FK ile bağlanamamaktadır.
- Hedef tipinin tutarlılığını sağlamak ve serbest metin hatalarını önlemek için `TARGET_TYPE` sütununa veritabanı seviyesinde bir `CHECK` kısıtı eklenmesi önerilmektedir:
  ```sql
  ALTER TABLE APPROVAL_REQUESTS ADD CONSTRAINT CHK_APPROVAL_TARGET_TYPE 
  CHECK (TARGET_TYPE IN ('ASSET', 'MAINTENANCE', 'ASSIGNMENT', 'DISPOSAL'));
  ```
- Bu kısıt, yazılım katmanında tanımlı onay akış türlerinin veritabanı şemasında da güvence altına alınmasını sağlayacaktır.
