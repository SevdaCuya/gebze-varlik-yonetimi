import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Lock, User, AlertCircle, LogIn, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { PATHS } from '../../router/paths';

export const LoginView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || PATHS.DASHBOARD;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionExpiredMessage();

    if (!username.trim()) {
      setError('Lütfen kullanıcı adınızı giriniz.');
      return;
    }
    if (!password.trim()) {
      setError('Lütfen şifrenizi giriniz.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Kullanıcı adı veya şifre hatalı.';
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 relative overflow-hidden">
      {/* Dekoratif Kurumsal Arka Plan Deseni */}
      <div className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#14b8a6_1px,transparent_1px)] [background-size:24px_24px]" />

      <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-page-enter">
        {/* Üst Kart Alanı + Yerleşik SVG Kurumsal Amblem */}
        <div className="bg-gradient-to-b from-navy-950 to-navy-900 p-8 text-center text-white border-b border-navy-800">
          <div
            className="w-16 h-16 mx-auto mb-3.5 rounded-2xl bg-gradient-to-br from-teal-500/20 to-brand-700/30 border border-teal-400/40 flex items-center justify-center shadow-lg"
            aria-hidden="true"
          >
            <svg viewBox="0 0 48 48" className="w-10 h-10 text-teal-300" fill="none">
              <path
                d="M24 4L40 10V23C40 33.4 33.2 41.8 24 44C14.8 41.8 8 33.4 8 23V10L24 4Z"
                stroke="currentColor"
                strokeWidth="2.4"
                fill="currentColor"
                fillOpacity="0.12"
              />
              <path
                d="M16 28V19L24 14L32 19V28M14 31H34"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="24" cy="22" r="2.2" fill="#5eead4" />
            </svg>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-teal-500/15 border border-teal-400/30 rounded-full text-[11px] font-semibold text-teal-300 mb-2.5">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>T.C. GEBZE BELEDİYE BAŞKANLIĞI</span>
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Varlık Yönetim Sistemi</h1>
          <p className="text-xs text-slate-300 mt-2 max-w-xs mx-auto leading-relaxed">
            Kurumsal Müdürlükler, Hizmet Binaları, Katlar, Odalar ve Fiziksel Demirbaş Platformu
          </p>
        </div>

        {/* Giriş Formu */}
        <form onSubmit={handleSubmit} className="p-8 space-y-5" noValidate>
          {/* Oturum Süresi Doldu Uyarısı */}
          {sessionExpiredMessage && (
            <div
              role="alert"
              className="p-3.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" aria-hidden="true" />
              <span className="font-medium leading-relaxed">{sessionExpiredMessage}</span>
            </div>
          )}

          {/* Hata Bildirimi */}
          {error && (
            <div
              role="alert"
              className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl flex items-start gap-3 text-xs text-rose-700 dark:text-rose-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" aria-hidden="true" />
              <span className="font-medium leading-relaxed">{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block" htmlFor="login-username">
              Kullanıcı Adı
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-all text-slate-900 dark:text-slate-100"
                placeholder="Kurumsal kullanıcı adınız"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block" htmlFor="login-password">
              Parola
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" aria-hidden="true" />
              </div>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-all text-slate-900 dark:text-slate-100"
                placeholder="Sistem parolanız"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                aria-label={showPassword ? 'Parolayı gizle' : 'Parolayı göster'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-teal-700 to-teal-600 hover:from-teal-800 hover:to-teal-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl transition-all shadow-md hover:shadow-lg mt-2"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Giriş Yapılıyor...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Sisteme Güvenli Giriş Yap</span>
              </>
            )}
          </button>
        </form>

        {/* Alt Bilgi */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] text-slate-500 dark:text-slate-400 font-medium">
          T.C. Gebze Belediyesi Bilgi İşlem Müdürlüğü &bull; Kurumsal Varlık Yönetimi 2026
        </div>
      </div>
    </div>
  );
};
