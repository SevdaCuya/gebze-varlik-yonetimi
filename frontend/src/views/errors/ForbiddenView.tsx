import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, ArrowLeft } from 'lucide-react';
import { PATHS } from '../../router/paths';
import { Button } from '../../components/common/Button';
import { StateIllustration } from '../../components/common/StateIllustration';

/**
 * 403 Yetkisiz Erişim ekranı (açık ve koyu tema uyumlu).
 */
export const ForbiddenView: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6">
      <div className="w-16 h-16 bg-amber-50 dark:bg-amber-950/50 rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-400 mb-5 border border-amber-200 dark:border-amber-800">
        <StateIllustration variant="forbidden" className="w-8 h-8" />
      </div>

      <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-semibold bg-subtle text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 mb-3">
        403 &bull; ERİŞİM YETKİSİ YOK
      </div>

      <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 tracking-[-0.02em] mb-2">
        Bu Sayfaya Erişim Yetkiniz Bulunmuyor
      </h1>

      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
        Bu modül veya işlem kurumsal rol ve müdürlük yetki matrisiniz kapsamında kısıtlanmıştır.
        Gerekli görüyorsanız Bilgi İşlem Müdürlüğü ile iletişime geçebilirsiniz.
      </p>

      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Geri Dön
        </Button>

        <Button type="button" variant="primary" onClick={() => navigate(PATHS.DASHBOARD)}>
          <Home className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Ana Panoya Git
        </Button>
      </div>
    </div>
  );
};
