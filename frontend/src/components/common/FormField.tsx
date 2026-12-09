import React, { useId } from 'react';
import { AlertCircle } from 'lucide-react';

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  className?: string;
  children:
    | React.ReactNode
    | ((fieldProps: {
        id: string;
        errorId?: string;
        hintId?: string;
        'aria-invalid'?: boolean;
        'aria-describedby'?: string;
      }) => React.ReactNode);
}

/**
 * Standart form alanı sarmalayıcısı:
 * - Üstte net etiket + zorunlu alan (*) göstergesi
 * - Altta açıklayıcı yardımcı metin veya WCAG uyumlu inline hata mesajı (role="alert")
 */
export function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  className = '',
  children,
}: FormFieldProps) {
  const autoId = useId();
  const fieldId = htmlFor || `field-${autoId}`;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  const renderedChildren =
    typeof children === 'function'
      ? children({
          id: fieldId,
          errorId,
          hintId,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': describedBy,
        })
      : children;

  return (
    <div className={`space-y-1.5 ${className}`.trim()}>
      <label
        htmlFor={fieldId}
        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
      >
        {label}
        {required && (
          <span className="ml-0.5 text-rose-600 dark:text-rose-400" aria-hidden="true">
            *
          </span>
        )}
      </label>

      {renderedChildren}

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
