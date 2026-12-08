import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PATHS } from '../../router/paths';
import { FileQuestion, Home, ArrowLeft } from 'lucide-react';
import { Button } from '../../components/common/Button';

export const NotFoundView: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6">
      <div className="w-20 h-20 bg-rose-50 dark:bg-rose-950/50 rounded-2xl flex items-center justify-center text-rose-600 dark:text-rose-400 mb-6 border border-rose-100 dark:border-rose-800 shadow-xs">
        <FileQuestion className="w-10 h-10" aria-hidden="true" />
      </div>

      <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 mb-3">
        404 - SAYFA BULUNAMADI
      </div>

      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight mb-2">
        Aradığınız Sayfa Mevcut Değil
      </h1>

      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-8 leading-relaxed">
        Ulaşmaya çalıştığınız adres sistemde bulunamadı veya taşınmış olabilir.
        Lütfen bağlantı adresini kontrol ediniz veya panoya dönünüz.
      </p>

      <div className="flex items-center gap-3">
        <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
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
