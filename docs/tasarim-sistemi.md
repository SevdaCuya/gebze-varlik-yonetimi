# GEBZE-EKYS Tasarım Sistemi ve Türkçe Terminoloji Sözlüğü

Bu belge, **T.C. Gebze Belediyesi Kurumsal Varlık, Taşınır ve Kaynak Yönetim Sistemi (GEBZE-EKYS)** masaüstü web uygulaması için tek merkezli tasarım kurallarını, tema token'larını ve kurumsal Türkçe terminoloji standardını tanımlar.

---

## 1. B1 Ekran Tutarsızlık Denetimi (Tespitler)

Yapılan 26 ekranlık incelemede aşağıdaki tutarsızlıklar tespit edilip standartlaştırılmıştır:
1. **Başlık Etiketleri:** `AssetsView`, `DashboardView`, `CategoriesView`, `ProcurementView`, `UrbanCbsView`, `OmisTasinirView` ekranlarında `<h1>` eksikti veya `<h2>` kullanılıyordu; tüm ana sayfa araç çubuklarında semantik tek `<h1>` standardı benimsendi.
2. **Köşe Yarıçapları (`border-radius`):** Eski sayfalarda kart ve araç çubuklarında `rounded-2xl`, yenilerde `rounded-xl` kullanılıyordu; kurumsal standart kartlar için `rounded-xl` (12px), buton/input için `rounded-lg` (8px), rozetler için `rounded-full` olarak birleştirildi.
3. **Birincil Eylem Rengi:** Bazı ekranlarda `bg-blue-600`, bazılarında `bg-teal-600` veya `bg-navy-900` birincil buton olarak kullanılıyordu; birincil CTA rengi kurumsal Teal (`#0d9488` / `teal-600`), kurumsal vurgu ve ikincil koyu butonlar Gebze Laciverti (`#0f1e36` / `navy-900`) olarak standardize edildi.
4. **Tema ve Kontrast:** Koyu temada `text-slate-400` / placeholder ve disabled alanların kontrastı artırıldı (`#a3b3c6` ve `#7e91aa`), sistem tercihini (`prefers-color-scheme`) canlı izleyen 3 konumlu (`Açık / Koyu / Sistem`) `ThemeContext` eklendi.
5. **Tipografi:** Dış CDN kullanılmadan `@fontsource/inter` (`latin` + `latin-ext` Türkçe karakterler) uygulama paketine gömüldü; tüm sayısal sütunlarda `tabular-nums` zorunlu hale getirildi.

---

## 2. Renk Token'ları (Açık & Koyu Tema — WCAG AA)

| Token | Açık Tema | Koyu Tema (`html.dark`) | Kullanım |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#f8fafc` | `#0b1120` | Ana uygulama zemini |
| `--bg-surface` | `#ffffff` | `#111c33` | Kartlar, tablolar, modallar |
| `--bg-elevated` | `#ffffff` | `#16223d` | Açılır menüler, başlık şeritleri |
| `--bg-subtle` | `#f1f5f9` | `#1e2d4f` | İkincil yüzeyler, hover, kod rozetleri |
| `--border-default` | `#cbd5e1` | `#334870` | Input ve buton kenarlıkları |
| `--border-subtle` | `#e2e8f0` | `#24355a` | Kart ve tablo ayırıcı çizgiler |
| `--text-primary` | `#0f172a` | `#f8fafc` | Ana başlıklar ve gövde metni |
| `--text-secondary` | `#334155` | `#cbd5e1` | Tablo hücreleri, etiketler |
| `--text-muted` | `#64748b` | `#a3b3c6` | Yardım metinleri, ikincil bilgiler |
| `--brand-primary` | `#0f1e36` | `#14b8a6` | Kurumsal ana marka rengi |
| `--brand-accent` | `#0d9488` | `#2dd4bf` | Birincil eylem ve odak vurgusu |

### Semantik Durum Renkleri (Renk + İkon + Metin)
- **Başarı (`success`):** `#ecfdf5` / `#047857` (Koyu: `#34d399`) — *Aktif, Zimmetlendi, Tamamlandı*
- **Bilgi (`info`):** `#f0f9ff` / `#0369a1` (Koyu: `#38bdf8`) — *Satın Alındı, Kaydedildi, Bağışlandı*
- **Uyarı (`warning`):** `#fffbeb` / `#b45309` (Koyu: `#fbbf24`) — *Bakımda, Beklemede, Pasif/Askıda*
- **Hata/Kritik (`danger`):** `#fff1f2` / `#be123c` (Koyu: `#fda4af`) — *Hurdaya Ayrıldı, Zayiat/Çalınma, Reddedildi*

---

## 3. Tipografi, Boşluk ve Yarıçap Sistemi

- **Yazı Tipi:** `Inter` (self-hosted `@fontsource/inter`, `latin` + `latin-ext`), ağırlıklar: `400`, `500`, `600`, `700`.
- **Sayısal Hizalama:** `font-variant-numeric: tabular-nums` tüm `<table>`, `.tabular-nums` ve KPI kartlarında aktif.
- **Ölçek:**
  - Sayfa Araç Çubuğu `h1`: `14px`–`16px` (`text-sm sm:text-base font-bold`)
  - Kart Başlığı: `14px` (`text-sm font-bold`)
  - Tablo Gövdesi & Form Kontrolü: `12px`–`13px` (`text-xs sm:text-sm`)
  - Etiketler & Yardım Metni: `11px`–`12px`
- **4/8 px Boşluk Ölçeği:** `gap-1.5` (6px), `gap-2` (8px), `gap-3` (12px), `gap-4` (16px), `p-3` (12px), `p-4` (16px).
- **Yarıçaplar:** Buton/Input `rounded-lg` (`8px`), Kart/Modal `rounded-xl` (`12px`), Rozet `rounded-full`.
- **Geçiş Süresi:** Sayfa geçişleri `140ms` (`≤150ms`), `@media (prefers-reduced-motion: reduce)` tüm animasyonları kapatır.

---

## 4. Bileşen Kuralları

- **Butonlar (`Button.tsx`):** `xs (28px)`, `sm (32px)`, `md (36px)` standart yükseklik; `isLoading` spinner ve disabled durumu zorunlu.
- **Veri Tabloları (`DataTable.tsx`):** Sticky başlık, yoğunluk (`Rahat` / `Normal` / `Sıkı`), sütun göster/gizle, yeniden boyutlandırma, kayıtlı filtreler, aktif filtre chip'leri, toplu seçim çubuğu, yükleme iskeleti ve tutarlı boş/hata durumu.
- **Formlar (`FormField.tsx`):** Etiket üstte, zorunlu `*` işareti, yardım metni, satır içi Türkçe hata mesajı (`role="alert"`), `Ctrl+S` ile kaydet, kirli form (`isDirty`) kapatma onayı.

---

## 5. Kurumsal Türkçe Terminoloji Sözlüğü

| Terim | Standart Kullanım | Açıklama |
| :--- | :--- | :--- |
| **Varlık / Demirbaş** | Varlık (genel), Demirbaş (253/254/255 taşınırlar) | Kurum envanterindeki taşınır ve ekipman kayıtları |
| **TİF** | Taşınır İşlem Fişi | Giriş, çıkış, devir ve terkin resmi fiş kaydı |
| **OMİS** | Ortak Mal Yönetim Bilgi Sistemi | Kamu taşınırı resmi defter ve fiş modülü |
| **Zimmet** | Zimmet İşlemi / Zimmet Fişi | Varlığın sorumlu personele teslimi ve iadesi |
| **Müdürlük** | Müdürlük / Birim | Kurumsal teşkilat birimi (`departments`) |
| **HEK / Terkin** | Hurdaya Ayrıldı (HEK) | Ekonomik ömrünü tamamlamış varlık düşümü |
| **Dört Göz Onayı** | Dört Göz Onayı | Talep eden ile onaylayanın ayrı kişi olması kuralı |
| **Rayiç Değer / Net Defter Değeri** | Rayiç Değer, Maliyet Bedeli, Net Defter Değeri | `tr-TR` para formatı (`12.500,00 ₺`) |
