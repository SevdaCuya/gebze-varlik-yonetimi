import React from 'react';
import { GlowCard, type GlowCardProps } from '../ui/spotlight-card';

export interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  glow?: boolean;
  glowColor?: GlowCardProps['glowColor'];
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  title,
  subtitle,
  action,
  glow = false,
  glowColor = 'blue',
}) => {
  const innerContent = (
    <>
      {(title || action) && (
        <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 relative z-10">
          <div>
            {title && <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight">{title}</h3>}
            {subtitle && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">{action}</div>}
        </div>
      )}
      <div className="p-4 relative z-10">{children}</div>
    </>
  );

  if (glow) {
    return (
      <GlowCard
        glowColor={glowColor}
        customSize
        className={`bg-white dark:bg-[#111c33] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs transition-colors ${className}`}
      >
        {innerContent}
      </GlowCard>
    );
  }

  return (
    <div className={`bg-white dark:bg-[#111c33] rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden ${className}`}>
      {innerContent}
    </div>
  );
};

export default Card;
