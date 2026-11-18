export type Language = 'tr' | 'en';

export const translations: Record<Language, Record<string, string>> = {
  tr: {
    // Navigasyon
    'nav.dashboard': 'Ana Ekran & Dashboard',
    'nav.assets': 'Demirbaş Envanteri',
    'nav.assignments': 'Zimmet İşlemleri',
    'nav.maintenances': 'Bakım ve Onarım',
    'nav.movements': 'Varlık Hareketleri',
    'nav.locations': 'Yerleşke & Odalar',
    'nav.personnel': 'Personel Rehberi',
    'nav.approvals': 'Onay Mekanizması',
    'nav.reports': 'Raporlar & Analiz',
    'nav.settings': 'Sistem Ayarları',

    // Genel Butonlar & Aksiyonlar
    'btn.save': 'Kaydet',
    'btn.cancel': 'İptal',
    'btn.filter': 'Filtrele',
    'btn.clear': 'Temizle',
    'btn.search': 'Ara...',
    'btn.addNew': 'Yeni Ekle',
    'btn.exportCsv': 'CSV Olarak İndir',
    'btn.print': 'Yazdır / PDF',
    'btn.delete': 'Sil',
    'btn.edit': 'Düzenle',
    'btn.close': 'Kapat',
    'btn.refresh': 'Yenile',
    'btn.run': 'Raporu Çalıştır',
    'btn.test': 'Test Gönder',
    'btn.inspect': 'Arka Planı İncele',
    'btn.minimize': 'Küçült',

    // Durumlar
    'status.active': 'Aktif',
    'status.assigned': 'Zimmetli',
    'status.inStorage': 'Depoda',
    'status.inMaintenance': 'Bakımda',
    'status.disposed': 'Hurda',
    'status.approved': 'Onaylandı',
    'status.rejected': 'Reddedildi',
    'status.pending': 'Onay Bekliyor',

    // Raporlama
    'reports.title': 'Raporlama ve Amortisman Analizi',
    'reports.subtitle': 'Resmi Taşınır Mal Yönetmeliği Form 13 Sayım Cetveli, Amortisman Defteri ve Terkin Raporları',
    'reports.tabDepreciation': 'Amortisman & Net Defter Değeri',
    'reports.tabForm13': 'Sayım ve Döküm Cetveli (Form 13)',
    'reports.tabDisposal': 'Hurda, Terkin ve Zayiat Cetveli',
    'reports.tabQuality': 'Veri Kalitesi Raporu',
    'reports.tabCustom': 'Özel Rapor Oluşturucu (Dinamik Kolon & Görünümler)',

    // Webhook
    'webhook.title': 'Webhook & API Entegrasyonları',
    'webhook.subtitle': 'Dış sistemler (EBYS, ERP, İK) için gerçek zamanlı HMAC-SHA256 imzalı olay bildirimleri',
    'webhook.add': 'Yeni Webhook Ekle',
    'webhook.targetUrl': 'Hedef URL',
    'webhook.events': 'Abone Olunan Olaylar',
    'webhook.status': 'Durum',
    'webhook.lastDelivery': 'Son Teslimat',
    'webhook.failures': 'Hata Sayısı',
    'webhook.logs': 'Teslimat Günlüğü',

    // Erişilebilirlik
    'a11y.skipToContent': 'Ana İçeriğe Atla',
    'a11y.switchLanguage': 'Dili İngilizceye Değiştir',
    'a11y.themeToggle': 'Koyu / Açık Tema Değiştirici',
    'a11y.userProfile': 'Kullanıcı Profili',
    'a11y.closeModal': 'Pencereyi Kapat',
  },
  en: {
    // Navigation
    'nav.dashboard': 'Dashboard & Overview',
    'nav.assets': 'Asset Inventory',
    'nav.assignments': 'Assignments & Custody',
    'nav.maintenances': 'Maintenance & Repair',
    'nav.movements': 'Asset Movements',
    'nav.locations': 'Campuses & Rooms',
    'nav.personnel': 'Staff Directory',
    'nav.approvals': 'Approvals Workflow',
    'nav.reports': 'Reports & Analytics',
    'nav.settings': 'System Settings',

    // Common Buttons & Actions
    'btn.save': 'Save',
    'btn.cancel': 'Cancel',
    'btn.filter': 'Filter',
    'btn.clear': 'Clear',
    'btn.search': 'Search...',
    'btn.addNew': 'Add New',
    'btn.exportCsv': 'Export to CSV',
    'btn.print': 'Print / PDF',
    'btn.delete': 'Delete',
    'btn.edit': 'Edit',
    'btn.close': 'Close',
    'btn.refresh': 'Refresh',
    'btn.run': 'Run Report',
    'btn.test': 'Send Test',
    'btn.inspect': 'Inspect Background',
    'btn.minimize': 'Minimize',

    // Statuses
    'status.active': 'Active',
    'status.assigned': 'Assigned',
    'status.inStorage': 'In Storage',
    'status.inMaintenance': 'In Maintenance',
    'status.disposed': 'Scrapped',
    'status.approved': 'Approved',
    'status.rejected': 'Rejected',
    'status.pending': 'Pending Approval',

    // Reporting
    'reports.title': 'Reporting & Depreciation Analysis',
    'reports.subtitle': 'Official Movable Property Regulation Form 13 Count Ledger, Depreciation Book, and Disposal Reports',
    'reports.tabDepreciation': 'Depreciation & Net Book Value',
    'reports.tabForm13': 'Asset Inventory Count Ledger (Form 13)',
    'reports.tabDisposal': 'Scrap, Disposal & Loss Ledger',
    'reports.tabQuality': 'Data Quality Report',
    'reports.tabCustom': 'Custom Report Builder (Dynamic Columns & Views)',

    // Webhook
    'webhook.title': 'Webhook & API Integrations',
    'webhook.subtitle': 'Real-time HMAC-SHA256 signed event notifications for external systems (EDMS, ERP, HR)',
    'webhook.add': 'Add New Webhook',
    'webhook.targetUrl': 'Target URL',
    'webhook.events': 'Subscribed Events',
    'webhook.status': 'Status',
    'webhook.lastDelivery': 'Last Delivery',
    'webhook.failures': 'Failure Count',
    'webhook.logs': 'Delivery Logs',

    // Accessibility
    'a11y.skipToContent': 'Skip to main content',
    'a11y.switchLanguage': 'Switch language to Turkish',
    'a11y.themeToggle': 'Toggle Dark / Light Theme',
    'a11y.userProfile': 'User Profile',
    'a11y.closeModal': 'Close Dialog',
  },
};
