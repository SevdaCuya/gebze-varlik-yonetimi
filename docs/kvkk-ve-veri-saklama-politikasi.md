# T.C. Gebze Belediyesi Kurumsal Varlık ve Kaynak Yönetim Sistemi (GEBZE-EKYS)
# KVKK Uyum ve Veri Saklama / İmha Politikası

## 1. Amaç ve Kapsam
Bu politika, 6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK"), 5018 sayılı Kamu Malî Yönetimi ve Kontrol Kanunu ve ilgili Taşınır Mal Yönetmeliği hükümleri uyarınca, GEBZE-EKYS sistemi üzerinde işlenen belediye personeli ve işlem taraflarına ait kişisel verilerin hukuka uygun olarak işlenmesi, korunması, saklanması ve imha edilmesine ilişkin usul ve esasları belirler.

---

## 2. İşlenen Kişisel Veri Kategorileri ve Amaçları

| Veri Kategorisi | Veri Kalemleri | İşleme Amacı ve Hukuki Dayanak |
| :--- | :--- | :--- |
| **Kimlik Bilgisi** | Ad Soyad, T.C. Kimlik No (TCKN), Sicil No | Kamu demirbaşlarının personele zimmetlenmesi (TMY), Taşınır Kayıt ve Kontrol Yetkilisi sorumluluğu. |
| **İletişim Bilgisi** | Kurumsal E-posta, Dahili/Cep Telefonu | Zimmet teslim bildirimi, periyodik sayım çağrısı, bakım/onarım randevuları. |
| **Özlük / Kurumsal** | Müdürlük, Şeflik, Unvan, Görev Tanımı | Hiyerarşik yetkilendirme, dört göz onay akışı, çapraz müdürlük (IDOR) izolasyonu. |
| **İşlem Güvenliği** | IP Adresi, Oturum ID, İşlem Zamanı, SHA-256 Dijital İmza Hash | 5651 sayılı Kanun log saklama yükümlülüğü, denetim izi (`system_audit_logs`), zimmet dijital kabul bütünlüğü. |

---

## 3. Veri Maskeleme ve Gizlilik Standartları (KvkkMasker)

Sistemde kişisel verilerin yetkisiz kişilerin veya üçüncü tarafların ekran görüntüsü / rapor üzerinden görmesini engellemek amacıyla `KvkkMasker` altyapısı uygulanmıştır:

1. **TCKN Maskeleme**:
   - TCKN alanları ekranlarda ve genel raporlarda `123******01` formatında (ilk 3 ve son 2 hane açık, ortası yıldızlı) sunulur.
   - Sadece İnsan Kaynakları ve Taşınır Kayıt Yetkilisi resmi TİF ve Zimmet Fişi basımı anında tam TCKN doğrulamasını görebilir.
2. **İletişim Maskeleme**:
   - Telefon numaraları `0532 *** ** 67` formatında sunulur.
   - E-posta adresleri `a***z@gebze.bel.tr` şeklinde maskelenir.
3. **Denetim İzi (Audit Log) Ayrımı**:
   - `system_audit_logs` tablosunda tutulan `old_value_json` ve `new_value_json` alanlarında parola veya özel nitelikli kişisel veri tutulmaz; yalnızca operasyonel varlık alanları (marka, model, seri no, konum) loglanır.

---

## 4. Veri Saklama Süreleri ve Saklama Gerekçeleri

| Veri Türü | Saklama Süresi | Yasal Gerekçe / Standart | Süre Bitiminde İmha Yöntemi |
| :--- | :--- | :--- | :--- |
| **Zimmet Fişleri ve Tutanaklar** | 10 Yıl | 5018 sayılı Kanun ve Sayıştay Denetim Zamanaşımı | Arşivleme / Anonimleştirme |
| **Taşınır İşlem Fişleri (TİF)** | 10 Yıl | Muhasebe ve Sayıştay Dış Denetimi | Yetkili Kurul Kararıyla İmha / Arşivleme |
| **Sistem Güvenlik ve Audit Logları** | 2 Yıl | 5651 sayılı Kanun ve Siber Güvenlik Standartları | Güvenli Silme (Crypto-shredding / Periyodik Temizlik) |
| **Pasife Alınmış Personel Kayıtları** | 10 Yıl | Hizmet Takibi ve Geçmiş Zimmet Sorumluluğu | Soft-Delete (`is_deleted=1`, kişisel alanlar maskeli) |

---

## 5. İlgili Kişi Hakları ve Başvuru Usulü
KVKK’nın 11. maddesi uyarınca belediye personeli ve paydaşlar:
- Sistem üzerinde kişisel verilerinin işlenip işlenmediğini öğrenme,
- Bilgi talep etme ve eksik/yanlış verilerin düzeltilmesini isteme,
- Mevzuata uygun olarak verilerin anonimleştirilmesini talep etme hakkına sahiptir.

Başvurular Gebze Belediyesi Bilgi İşlem Müdürlüğü ve İnsan Kaynakları Müdürlüğü bünyesindeki KVKK İrtibat Kişisine KEP veya yazılı dilekçe ile yapılır.
