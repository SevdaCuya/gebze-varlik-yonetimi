import React from 'react';

export type StateIllustrationVariant =
  | 'empty'
  | 'error'
  | 'forbidden'
  | 'notfound'
  | 'server-error'
  | 'confirm-danger'
  | 'confirm-warning'
  | 'confirm-primary';

/**
 * Geri bildirim, boş durum ve hata ekranları için tek tip yerel SVG kurumsal illüstrasyon.
 */
export const StateIllustration: React.FC<{
  variant: StateIllustrationVariant;
  className?: string;
}> = ({ variant, className = 'w-7 h-7' }) => {
  switch (variant) {
    case 'empty':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="7" width="22" height="18" rx="3" stroke="currentColor" strokeWidth="1.75" />
          <path d="M5 18h6.2a2 2 0 0 1 1.79 1.1l.42.84a2 2 0 0 0 1.79 1.06h1.6a2 2 0 0 0 1.79-1.06l.42-.84A2 2 0 0 1 20.8 18H27" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M11 12.5h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" opacity="0.5" />
        </svg>
      );
    case 'error':
    case 'confirm-warning':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M14.3 5.9a2 2 0 0 1 3.4 0l9.2 15.6A2 2 0 0 1 25.2 24.5H6.8a2 2 0 0 1-1.7-3L14.3 5.9Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M16 12v5.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="16" cy="20.6" r="1.15" fill="currentColor" />
        </svg>
      );
    case 'forbidden':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 4.5 26 8.2v7.4c0 6.2-4.2 11.2-10 12.6-5.8-1.4-10-6.4-10-12.6V8.2L16 4.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <rect x="12.2" y="15.2" width="7.6" height="6.2" rx="1.3" stroke="currentColor" strokeWidth="1.65" />
          <path d="M13.6 15.2v-1.7a2.4 2.4 0 0 1 4.8 0v1.7" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case 'notfound':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="14.5" cy="14.5" r="7.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M20.2 20.2 26 26" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M12.3 12.3l4.4 4.4m0-4.4-4.4 4.4" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case 'server-error':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="6" width="22" height="8" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <rect x="5" y="18" width="22" height="8" rx="2" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="9.5" cy="10" r="1.1" fill="currentColor" />
          <circle cx="9.5" cy="22" r="1.1" fill="currentColor" />
          <path d="M17.5 10h5.5m-5.5 12h3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'confirm-danger':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M6.5 9.5h19" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M12.5 9.5V7a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M9 9.5l1.1 15a2 2 0 0 0 2 1.85h7.8a2 2 0 0 0 2-1.85l1.1-15" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M13.5 14v7.5m5-7.5v7.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case 'confirm-primary':
    default:
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M13 12.8a3 3 0 0 1 5.8 1c0 2-2.8 2.4-2.8 4.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="16" cy="21.5" r="1.1" fill="currentColor" />
        </svg>
      );
  }
};
