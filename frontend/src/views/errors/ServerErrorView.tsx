import React from 'react';
import { ServerCrash, Home, RefreshCw } from 'lucide-react';
import { Button } from '../../components/common/Button';

export interface ServerErrorViewProps {
  errorDetail?: string;
  onReset?: () => void;
}

/**
 * 500 Sunucu / Beklenmeyen Uygulama Hatası ekranı (açık ve koyu tema uyumlu).
 */
export const ServerErrorView: React.FC<ServerErrorViewProps> = ({
  errorDetail,
  onReset,
}) => {
  const handleGoHome = () => {
    if (onReset) {
      onReset();
    } else {
      window.location.assign('/dashboard');
    }
  };

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6 bg-slate-50 dark:bg-slate-950">
      <div className="w-20 h-20 bg-rose-50 dark:bg-rose-950/50 rounded-2xl flex items-center justify-center text-rose-600 dark:text-rose-400 mb-6 border border-rose-200 dark:border-rose-800 shadow-xs">
        <ServerCrash className="w-10 h-10" aria-hidden="true" />
      </div>

      <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 mb-3">
        500 - SİSTEM HATASI
      </div>

      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight mb-2">
        Beklenmeyen Bir Hata Oluştu
      </h1>

      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-4 leading-relaxed">
        İşlem sırasında beklenmeyen bir teknik kesinti yaşandı. Sayfayı yenileyerek yeniden deneyebilirsiniz.
      </p>

      {errorDetail && (
        <div className="mb-6 max-w-lg w-full px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-mono text-rose-700 dark:text-rose-300 break-words">
          {errorDetail}
        </div>
      )}

      <div className="flex items-center gap-3">
        <Button type="button" variant="secondary" onClick={() => window.location.reload()}>
          <RefreshCw className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Sayfayı Yenile
        </Button>

        <Button type="button" variant="primary" onClick={handleGoHome}>
          <Home className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Ana Panoya Git
        </Button>
      </div>
    </div>
  );
};
