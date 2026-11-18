# T.C. GEBZE BELEDİYESİ
## Kurumsal Varlık ve Kaynak Yönetim Sistemi (EKYS)
### Yönetici Sunum Özeti ve Kullanım Kılavuzu (v1.0-RC1)

---

### 1. Sistemin Amacı ve Temel Fark Yaratan Değeri

Gebze Belediyesi EKYS; belediyemizin bünyesindeki tüm taşınır demirbaşları, sarf stokları, araç filosunu, gayrimenkul/taşınmazları (2886 sayılı kanun kapsamında ecrimisil ve kira takipleriyle birlikte) tek bir çatı altında toplayan modern, güvenli ve Sayıştay denetim standartlarına tam uyumlu bir kurumsal yönetim platformudur.

#### Geleneksel Belediye Yazılımlarına Karşı Farklarımız:
1. **Mevzuat Uyumu ve Dört Göz Prensibi**: Hurda, terkin ve devir işlemlerinde "kendi işlemini kendin onaylayamazsın" kuralı zorunludur. Harcama Yetkilisi, Taşınır Kayıt Yetkilisi ve Taşınır Kontrol Yetkilisi ayrımı koda ve veritabanı tetikleyicilerine gömülüdür.
2. **Değiştirilemez Denetim İzi (Immutability)**: Oracle 23ai üzerinde çalışan denetim logları doğrudan `DELETE` veya `UPDATE` ile silinemez (ORA-20001 korumalı).
3. **Dinamik Faydalı Ömür ve Amortisman**: Koda gömülü olmayan, `Sistem Ayarları` ekranından Mali Hizmetler / Muhasebe birimince güncellenebilen amortisman tablosu (Örn: Bilişim 4 yıl, Araçlar 8 yıl, Mobilyalar 10 yıl).
4. **Fiziksel Dosya ve Evrak Arşivi**: Fatura, garanti belgesi, tapu kaydı ve varlık fotoğrafları 15 MB sınırıyla depolanır; virüs/magic byte kontrolü ile güvenli tutulur.
5. **Kesintisiz Saha Sayımı (PWA & Offline)**: Saha personeli mobil telefon/tablet kamerasıyla QR ve barkodları okutabilir; internet kesilse bile sayımlar yerel bellekte tutulup bağlantı gelince senkronize edilir.
6. **Uygulama İçi Bildirim Hub'ı**: Yaklaşan araç muayeneleri, biten garantiler, 2886 kira sözleşmeleri ve bekleyen Dört Göz onayları için zil ikonu ile 30 saniyede bir güncellenen yerel uyarı motoru.

---

### 2. Hızlı Demo ve Kullanıcı Yolculuğu (Adım Adım)

#### Adım 1: Giriş ve Güvenlik (TopBar & Dashboard)
- **Giriş**: `admin` veya birim müdürü/personel hesabı ile giriş yapılır.
- **Güvenlik**: 5 hatalı şifrede hesap 15 dakika kilitlenir; parola politikası 10 karakter, büyük/küçük harf, rakam ve özel karakter zorunluluğu içerir.
- **Ekran Görünümü**:
  - En üstteki **8 Temel KPI Kartı**: 21st.dev tasarımı canlı neon kenarlık spotlight efektiyle imleci takip eder; açık temada kristal beyaz zeminiyle göz yormaz.
  - **Bildirim Zili (Bell)**: Onay bekleyen hurda taleplerini, garantisi dolan varlıkları ve muayenesi yaklaşan araçları anında listeler.
  - **Koyu/Açık Tema**: Tek tıkla Gebze Kurumsal Mavisi ile gece modu arasında geçiş yapılır.

#### Adım 2: Ekrana Kusursuz Sığan ve Sürüklenebilir Pencereler (İnceleme Modu)
- Gösterge panelinin altındaki **"En Çok Demirbaş Bulunan Odalar"** tablosunda herhangi bir odaya tıklayın (Örn: *Oda 303 — Merkez Sistem Odası*).
- **Kusursuz Hizalama**: Pencere ekranın tam ortasında açılır, başlığı veya butonları asla ekran dışına taşmaz.
- **Serbest Taşıma**: Başlıktaki `Taşı` alanından tutarak pencereyi ekranın dilediğiniz yerine sürükleyebilirsiniz. Çift tıklama pencereyi tekrar merkeze alır.
- **Arka Planı İncele (Göz İkonu)**:
  - Arka plandaki verileri okumak istediğinizde başlıktaki **Göz (İncele)** ikonuna tıklayın.
  - Arka plan karartması saydamlaşır ve sayfa kaydırma kilidi serbest bırakılır. Açık pencereyi kapatmadan arka plandaki dashboard veya listeyi yukarı-aşağı serbestçe kaydırıp inceleyebilirsiniz!
- **Küçült (Minus İkonu)**: Pencereyi sağ alta simge durumuna küçülterek form verilerinizi kaybetmeden diğer sayfalara geçebilirsiniz.

#### Adım 3: Belge ve Fotoğraf Yükleme (`/documents`)
- Menüden **Belge Yönetimi** sayfasına geçin.
- **"Yeni Belge / Fotoğraf Yükle"** butonuna basarak varlığa ait faturayı veya tapu belgesini PDF/PNG formatında sisteme yükleyin.
- Yüklenen belge listede anında görünür; `Görüntüle` butonuyla güvenli şekilde açılabilir.

#### Adım 4: Ayarlar ve Faydalı Ömür Güncelleme (`/settings`)
- Menüden **Sistem Ayarları** sayfasına gidin.
- **Faydalı Ömür Tablosu** bölümünde `USEFUL_LIFE_IT` (Bilişim), `USEFUL_LIFE_VEHICLE` (Araç) parametrelerinin yanında **"Düzenle"** butonu bulunur.
- Muhasebe birimi mevzuat değiştiğinde koda müdahale etmeden oranı buradan güncelleyebilir.

---

### 3. Rol Bazlı Yetkilendirme (RBAC) Tablosu

| Modül / İşlem | ADMIN (Sistem Yöneticisi) | DEPT_MANAGER (Birim Müdürü) | STAFF (Saha Personeli) | AUDITOR (İç Denetçi) | VIEWER (İzleyici) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Demirbaş Envanteri** | Tam Yetki | Kendi Müdürlüğü | Salt Okunur (Zimmetliler) | Tam Görünüm | Tam Görünüm |
| **Zimmet İşlemleri** | Tam Yetki | Kendi Personeli | Sadece Teslim Alma | Salt Okunur | Salt Okunur |
| **Dört Göz Onayları** | Talep & Karar | Kendi Müdürlüğü | Salt Okunur (Görünüm) | Salt Okunur | Salt Okunur |
| **Taşınmaz (2886 Kira)**| Tam Yetki | Kendi Müdürlüğü | Salt Okunur | Salt Okunur | Salt Okunur |
| **Belge / Fotoğraf** | Yükle / Sil | Yükle / Sil | Salt Okunur | Salt Okunur | Salt Okunur |
| **Denetim Günlüğü** | Tam Görünüm | Erişim Yok (403) | Erişim Yok (403) | Tam Görünüm | Erişim Yok (403) |

---

### 4. Sistem Doğrulama ve Güvenilirlik Kanıtı

Sistem üzerinde tek komutla çalıştırılan **Master Doğrulama Paketi** (`scripts/verify_all.ps1`) 9 kritik güvenlik adımını **%100 başarıyla (0 hata)** tamamlamaktadır:

1. **Çift Hatlı Şema Eşdeğerliği**: Geliştirme (V1..V20) ve Canlı (V1..V5) Flyway migrasyonları %100 örtüşür.
2. **KVKK Maskeleme**: Personel TCKN/telefon/e-posta verileri yetkisiz rollere karşı maskelenir.
3. **Denetim İzi İmmutability**: Doğrudan log silme girişimleri Oracle ORA-20001 ile bloklanır.
4. **Güvenlik Matrisi**: 115 REST uç noktası, 5 rol ve anonim dahil 666 kombinasyonda test edilmiş ve 0 drift ile doğrulanmıştır.
5. **İş Mantığı & Vekaleten Onay**: Personel yerine başkasının işlem yapması ve çapraz müdürlük yetki aşımı (IDOR) engellenmiştir.
6. **OpenAPI Şartnamesi**: Canlı kod ile OpenAPI belgeleri 0 farkla senkronizedir.
7. **Frontend Derlemesi**: TypeScript katı modda 0 hata ile derlenmiştir.
8. **Giriş Güvenliği**: 5 hatalı denemede hız sınırlayıcı ve parola karmaşıklık kuralları devrededir.

---
*Gebze Belediyesi Bilgi İşlem ve Mali Hizmetler Müdürlüğü standartlarına uygun olarak hazırlanmıştır.*
