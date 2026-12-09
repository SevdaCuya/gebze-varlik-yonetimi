import React from 'react';
import { Home, RefreshCw } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { StateIllustration } from '../../components/common/StateIllustration';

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
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6 bg-canvas">
      <div className="w-16 h-16 bg-rose-50 dark:bg-rose-950/50 rounded-xl flex items-center justify-center text-rose-600 dark:text-rose-400 mb-5 border border-rose-200 dark:border-rose-800">
        <StateIllustration variant="server-error" className="w-8 h-8" />
      </div>

      <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-semibold bg-subtle text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 mb-3">
        500 &bull; SİSTEM HATASI
      </div>

      <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 tracking-[-0.02em] mb-2">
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
        <Button type="button" variant="outline" onClick={() => window.location.reload()}>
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
