import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Lock,
  User,
  AlertCircle,
  AlertTriangle,
  LogIn,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { PATHS } from '../../router/paths';

export const LoginView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || PATHS.DASHBOARD;

  const handleCapsLockCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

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
    <div className="h-[100dvh] overflow-y-auto overscroll-contain grid grid-cols-1 lg:grid-cols-12 bg-canvas text-slate-900 dark:text-slate-100">
      {/* Sol Kurumsal Marka Bölmesi */}
      <aside className="lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-slate-900 text-white px-6 py-10 sm:px-12 lg:px-14 lg:py-12 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800/80">
        {/* İnce Yerel SVG Geometrik Izgara Deseni */}
        <svg
          aria-hidden="true"
          className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="login-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#94a3b8" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#login-grid)" />
        </svg>

        {/* Üst Amblem & Kurumsal Başlık */}
        <div className="relative z-10 flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-xl bg-teal-500/15 border border-teal-400/35 flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <svg viewBox="0 0 48 48" className="w-7 h-7 text-teal-300" fill="none">
              <path
                d="M24 4L40 10V23C40 33.4 33.2 41.8 24 44C14.8 41.8 8 33.4 8 23V10L24 4Z"
                stroke="currentColor"
                strokeWidth="2.4"
                fill="currentColor"
                fillOpacity="0.14"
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
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-teal-300 uppercase">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>T.C. GEBZE BELEDİYE BAŞKANLIĞI</span>
            </div>
            <div className="text-sm font-semibold text-slate-200 tracking-tight">
              GEBZE-EKYS Kurumsal Platformu
            </div>
          </div>
        </div>

        {/* Orta Değer Önerisi */}
        <div className="relative z-10 my-8 lg:my-0 max-w-xl space-y-6">
          <div className="space-y-3">
            <p className="text-2xl sm:text-3xl xl:text-4xl font-semibold tracking-[-0.02em] leading-tight text-white">
              Kurumsal Varlık, Taşınır ve Kaynak Yönetimi
            </p>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Müdürlükler, hizmet binaları, zimmet fişleri, bakım iş emirleri ve Taşınır Mal Yönetmeliği defterleri tek güvenli merkezde.
            </p>
          </div>

          <ul className="space-y-3 pt-1">
            {[
              {
                title: 'Taşınır Mevzuatı & OMİS / TİF Uyumu',
                desc: 'Örnek-1, Örnek-2, Örnek-7, Örnek-8 ve Örnek-14 resmi defter çıktıları.',
              },
              {
                title: 'Dört Göz Onayı ve Değişmez Denetim İzleri',
                desc: 'Her kritik yaşam döngüsü geçişi müdürlük bazlı yetki ve audit kaydıyla korunur.',
              },
              {
                title: 'QR Etiketleme ve Fiziksel Sayım Mutabakatı',
                desc: 'Oda, personel ve ambar bazında anlık barkod/QR doğrulama.',
              },
            ].map((item) => (
              <li
                key={item.title}
                className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.04] border border-white/[0.08]"
              >
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-xs sm:text-sm font-semibold text-white">{item.title}</div>
                  <div className="text-xs text-slate-300 mt-0.5">{item.desc}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Alt Telif */}
        <div className="relative z-10 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <span>T.C. Gebze Belediyesi Bilgi İşlem Müdürlüğü</span>
          <span className="font-mono text-[11px] text-slate-400">GEBZE-EKYS &bull; 2026</span>
        </div>
      </aside>

      {/* Sağ Giriş Formu Bölmesi */}
      <main className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-6 sm:p-10 bg-canvas">
        <div className="w-full max-w-md bg-surface rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg p-7 sm:p-8 space-y-6 animate-page-enter">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Kurumsal Oturum
            </p>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50 tracking-[-0.02em]">
              Varlık Yönetim Sistemi
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Devam etmek için belediye kullanıcı bilgilerinizle giriş yapın.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Oturum Süresi Doldu Uyarısı */}
            {sessionExpiredMessage && (
              <div
                role="alert"
                className="p-3.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" aria-hidden="true" />
                <span className="font-medium leading-relaxed">{sessionExpiredMessage}</span>
              </div>
            )}

            {/* Hata Bildirimi */}
            {error && (
              <div
                role="alert"
                className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" aria-hidden="true" />
                <span className="font-medium leading-relaxed">{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block" htmlFor="login-username">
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
                  className="w-full h-11 pl-10 pr-3.5 text-sm bg-elevated border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600 transition-colors text-slate-900 dark:text-slate-100"
                  placeholder="Kurumsal kullanıcı adınız"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block" htmlFor="login-password">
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
                  onKeyDown={handleCapsLockCheck}
                  onKeyUp={handleCapsLockCheck}
                  autoComplete="current-password"
                  required
                  className="w-full h-11 pl-10 pr-10 text-sm bg-elevated border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600 transition-colors text-slate-900 dark:text-slate-100"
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
              {capsLockOn && (
                <div
                  role="status"
                  className="flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 pt-0.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Caps Lock tuşu açık görünüyor.</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 flex items-center justify-center gap-2 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-55 text-white font-semibold text-sm rounded-lg transition-colors mt-2"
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

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-center text-[11px] text-slate-500 dark:text-slate-400">
            Yetkili belediye personeli erişimine açıktır &bull; Tüm oturumlar denetlenir
          </div>
        </div>
      </main>
    </div>
  );
};
