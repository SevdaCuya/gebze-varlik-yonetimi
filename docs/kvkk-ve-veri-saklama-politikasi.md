# T.C. Gebze Belediyesi Kurumsal Varlık ve Kaynak Yönetim Sistemi (GEBZE-EKYS)
# KVKK Uyum ve Veri Saklama / İmha Politikası

## 1. Amaç ve Kapsam
Bu politika, 6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK"), 5018 sayılı Kamu Malî Yönetimi ve Kontrol Kanunu ve ilgili Taşınır Mal Yönetmeliği hükümleri uyarınca, GEBZE-EKYS sistemi üzerinde işlenen belediye personeli ve işlem taraflarına ait kişisel verilerin hukuka uygun olarak işlenmesi, korunması, saklanması ve imha edilmesine ilişkin usul ve esasları belirler.

---

## 2. İşlenen Kişisel Veri Kategorileri ve Amaçları

| Veri Kategorisi | Veri Kalemleri | İşleme Amacı ve Hukuki Dayanak |
| :--- | :--- | :--- |
| **Kimlik Bilgisi** | Ad Soyad, Sicil No (Kurumsal Tanıtıcı) | Kamu demirbaşlarının personele zimmetlenmesi (TMY), Taşınır Kayıt ve Kontrol Yetkilisi sorumluluğu. |
| **İletişim Bilgisi** | Kurumsal E-posta, Dahili/Cep Telefonu | Zimmet teslim bildirimi, periyodik sayım çağrısı, bakım/onarım randevuları. |
| **Özlük / Kurumsal** | Müdürlük, Şeflik, Unvan, Görev Tanımı | Hiyerarşik yetkilendirme, dört göz onay akışı, çapraz müdürlük (IDOR) izolasyonu. |
| **İşlem Güvenliği** | IP Adresi, Oturum ID, İşlem Zamanı, SHA-256 Dijital İmza Hash | 5651 sayılı Kanun log saklama yükümlülüğü, denetim izi (`system_audit_logs`), zimmet dijital kabul bütünlüğü. |

> [!NOTE]
> **Veri Minimizasyonu İlkesi (TCKN Politikası)**: GEBZE-EKYS veritabanında TCKN (T.C. Kimlik Numarası) alanı kasten toplanmamakta ve saklanmamaktadır. Kurumsal personel ve zimmet tanımlamalarında benzersiz tanıtıcı olarak belediye personel sicil numarası (`registration_number`) kullanılmaktadır. İleride İK merkezi entegrasyonu ile TCKN aktarımı gerekmesi halinde, veriler `KvkkMasker` üzerinden maskeli işlenecek veya Oracle TDE / AES-256 ile şifreli kolonlarda saklanacaktır.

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

### 4.1. Denetim İzi Değiştirilemezlik Tetiği (Trigger) ile Yasal İmha Çelişkisinin Çözümü

V15 sürümünde devreye alınan `trg_system_audit_logs_immutable` tetikleyicisi, denetim izlerinin geriye dönük tahrif edilmesini (UPDATE/DELETE) kesin olarak engellemektedir. Ancak 5651 ve KVKK gereği 2 yıllık yasal saklama süresi dolan kayıtların imhası gerektiğinde çelişki doğmaması için V20 (prod: V5) migrasyonu ile yetkili bağlam denetimi (`SYS_CONTEXT`) mimarisi eklenmiştir:

```sql
CREATE OR REPLACE TRIGGER trg_system_audit_logs_immutable
BEFORE UPDATE OR DELETE ON system_audit_logs
FOR EACH ROW
BEGIN
    IF DELETING THEN
        IF SYS_CONTEXT('GEBZE_AUDIT_CTX', 'PURGE_AUTHORIZED') = 'TRUE' THEN
            RETURN; -- Yalnızca yetkili bakım prosedürü tarafından silmeye izin ver
        END IF;
    END IF;
    RAISE_APPLICATION_ERROR(-20001, 'Denetim günlüğü kayıtları değiştirilemez veya yetkisiz silinemez (Immutability Violation).');
END;
/
```

**Yıllık / Periyodik İmha Prosedürü (DBA / Batch Job)**:
1. Yalnızca DBA veya yetkili saklama job'ı tarafından Oracle oturumunda `DBMS_SESSION.SET_CONTEXT('GEBZE_AUDIT_CTX', 'PURGE_AUTHORIZED', 'TRUE');` bağlamı açılır.
2. 2 yılı (`SYSTIMESTAMP - INTERVAL '2' YEAR`) aşan loglar silinir veya güvenli soğuk depolamaya aktarılır.
3. İşlem tamamlandığında bağlam kapatılır (`DBMS_SESSION.SET_CONTEXT('GEBZE_AUDIT_CTX', 'PURGE_AUTHORIZED', 'FALSE');`).
4. Doğrudan SQL istemcisinden, web servislerinden veya uygulama kullanıcılarından gönderilen hiçbir DELETE veya UPDATE işlemi bu bağlama sahip olamayacağı için denetim izinin değiştirilemezlik (WORM) garantisi bozulmadan yasal imha gerçekleştirilir.

> [!TIP]
> **Oracle 23ai Değiştirilemez Tablo (Immutable Blockchain Table) Desteği**:
> Sistemde kullanılan Oracle Database 23ai ortamı, yerel `CREATE IMMUTABLE BLOCKCHAIN TABLE` (NO DROP, NO DELETE) standartlarını desteklemektedir. Geliştirme ve test süreçlerinde dinamik test ortamı sıfırlama (teardown) ve Flyway migrasyon esnekliğini korumak amacıyla `trg_system_audit_logs_immutable` tetikleyicisi ve yetkili bağlam denetimi (`SYS_CONTEXT`) uygulanmıştır. Sayıştay ve Bakanlık dış denetimleri için nihai canlı (prod) ortamında `system_audit_logs` tablosunun `IMMUTABLE TABLE` olarak yapılandırılması ve logların harici bir WORM (Write-Once-Read-Many) / SIEM sunucusuna eşzamanlı kopyalanması tavsiye edilir.

---

## 5. İlgili Kişi Hakları ve Başvuru Usulü
KVKK’nın 11. maddesi uyarınca belediye personeli ve paydaşlar:
- Sistem üzerinde kişisel verilerinin işlenip işlenmediğini öğrenme,
- Bilgi talep etme ve eksik/yanlış verilerin düzeltilmesini isteme,
- Mevzuata uygun olarak verilerin anonimleştirilmesini talep etme hakkına sahiptir.

Başvurular Gebze Belediyesi Bilgi İşlem Müdürlüğü ve İnsan Kaynakları Müdürlüğü bünyesindeki KVKK İrtibat Kişisine KEP veya yazılı dilekçe ile yapılır.
