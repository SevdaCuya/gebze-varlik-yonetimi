import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { ChangePasswordModal } from '../../views/auth/ChangePasswordModal';
import { PATHS } from '../../router/paths';
import { activeModalPaths, subscribeModalPaths } from '../common/Modal';

export const AppLayout: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();
  const currentOutlet = useOutlet();
  const [, setModalRevision] = useState(0);

  // Desktop Keep-Alive Sayfa Önbelleği:
  // Sadece aktif sayfayı ve üzerinde açık/küçültülmüş modal bulunan sayfaları DOM'da korur.
  // Kullanıcı modalı kapattığında veya başka sayfaya geçtiğinde modalı olmayan sayfalar temizlenir.
  const pageCacheRef = useRef<Record<string, React.ReactNode>>({});

  useEffect(() => {
    return subscribeModalPaths(() => {
      let changed = false;
      Object.keys(pageCacheRef.current).forEach((path) => {
        if (path !== location.pathname && !activeModalPaths.has(path)) {
          delete pageCacheRef.current[path];
          changed = true;
        }
      });
      if (changed) {
        setModalRevision((r) => r + 1);
      }
    });
  }, [location.pathname]);

  if (currentOutlet) {
    pageCacheRef.current[location.pathname] = currentOutlet;
  }

  // Modalı olmayan eski sayfaları temizle
  Object.keys(pageCacheRef.current).forEach((path) => {
    if (path !== location.pathname && !activeModalPaths.has(path)) {
      delete pageCacheRef.current[path];
    }
  });

  const titleMap = useMemo<Record<string, string>>(() => ({
    [PATHS.DASHBOARD]: 'Ana Ekran & Dashboard',
    [PATHS.TREE]: 'Kurumsal & Fiziksel Ağaç',
    [PATHS.LOCATIONS]: 'Binalar, Katlar ve Odalar',
    [PATHS.DEPARTMENTS]: 'Kurumsal Müdürlükler',
    [PATHS.PERSONNEL]: 'Personel Yönetimi',
    [PATHS.ASSETS]: 'Demirbaş ve Varlık Envanteri',
    [PATHS.CATEGORIES]: 'Varlık Kategorileri',
    [PATHS.ASSIGNMENTS]: 'Zimmet İşlemleri ve Fişler',
    [PATHS.MAINTENANCES]: 'Bakım & Onarım İş Emirleri',
    [PATHS.MOVEMENTS]: 'Hareketler ve Konum Transferi',
    [PATHS.STOCK]: 'Depo ve Stok Yönetimi',
    [PATHS.FLEET]: 'Araç & Filo (İş Makineleri Dahil)',
    [PATHS.PROCUREMENT]: 'Satın Alma & Tedarik Süreçleri',
    [PATHS.COUNTING]: 'Fiziksel Sayım & Kontrol',
    [PATHS.QRCODES]: 'QR Kod & Etiket Yönetimi',
    [PATHS.DOCUMENTS]: 'Belge & Evrak Arşivi',
    [PATHS.REPORTS]: 'Raporlama & Amortisman Analizi',
    [PATHS.AUDIT]: 'Sistem Denetim ve Onay Günlüğü',
    [PATHS.USERS]: 'Kullanıcı Yönetimi & Hesap Güvenliği',
    [PATHS.SETTINGS]: 'Sistem Ayarları & Yetki Matrisi',
  }), []);

  const currentTitle = titleMap[location.pathname] || 'Gebze EKYS';

  return (
    <div className="min-h-screen flex bg-[#f1f5f9] text-[#0f172a]">
      {/* WCAG 2.1 AA: Klavye kullanıcıları için doğrudan ana içeriğe atlama bağlantısı */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[10001] focus:px-4 focus:py-2 focus:bg-teal-700 focus:text-white focus:rounded-xl focus:shadow-2xl focus:font-bold focus:outline-none focus:ring-2 focus:ring-white transition-all"
      >
        Ana İçeriğe Atla (Skip to main content)
      </a>

      {/* Sol Menü */}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Sağ Çalışma Alanı */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <TopBar
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          title={currentTitle}
        />

        <main id="main-content" tabIndex={-1} className="flex-1 p-3 sm:p-5 lg:p-6 max-w-[1680px] w-full mx-auto focus:outline-none">
          {/* Kurumsal Bilgilendirme Banner'ı */}
          <div className="mb-6 p-3.5 sm:p-4 bg-white border border-slate-200/90 border-l-4 border-l-teal-600 rounded-xl shadow-sm text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="leading-relaxed">
              <strong className="text-slate-900 font-bold">Gebze Belediyesi Kurumsal Envanter Altyapısı:</strong> Kurumsal müdürlükler, hizmet binaları, şantiyeler, katlar, odalar ve varlık kategorileri Oracle 23ai veritabanında hiyerarşik olarak yönetilmektedir.
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-teal-50 border border-teal-200 text-teal-800 font-semibold rounded-lg text-[11px] whitespace-nowrap self-start sm:self-center">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-pulse" />
              T.C. Gebze Belediyesi &bull; Resmi Envanter Platformu
            </span>
          </div>

          <div className="relative">
            {Object.entries(pageCacheRef.current).map(([path, component]) => {
              const isCurrent = path === location.pathname;
              return (
                <div
                  key={path}
                  style={{ display: isCurrent ? 'block' : 'none' }}
                  className={isCurrent ? 'animate-page-enter' : ''}
                  aria-hidden={!isCurrent}
                >
                  {component}
                </div>
              );
            })}
          </div>
        </main>
      </div>

      {/* Zorunlu Şifre Değiştirme Modalı */}
      <ChangePasswordModal />
    </div>
  );
};

