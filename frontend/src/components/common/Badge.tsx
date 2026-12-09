import React from 'react';
import {
  ShoppingCart,
  Archive,
  UserCheck,
  CheckCircle2,
  Wrench,
  PauseCircle,
  Trash2,
  ArrowRightLeft,
  Gift,
  BadgeDollarSign,
  AlertOctagon,
  Clock,
  Info,
} from 'lucide-react';
import { BadgeVariant, getStatusMeta, StatusIconKey } from './badgeMeta';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  icon?: React.ReactNode;
  className?: string;
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  default: 'bg-blue-50/80 text-blue-800 border-blue-200/80 dark:bg-blue-950/45 dark:text-blue-300 dark:border-blue-800/70',
  success: 'bg-emerald-50/80 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/45 dark:text-emerald-300 dark:border-emerald-800/70',
  teal: 'bg-teal-50/80 text-teal-800 border-teal-200/80 dark:bg-teal-950/45 dark:text-teal-300 dark:border-teal-800/70',
  warning: 'bg-amber-50/80 text-amber-800 border-amber-200/80 dark:bg-amber-950/45 dark:text-amber-300 dark:border-amber-800/70',
  danger: 'bg-rose-50/80 text-rose-800 border-rose-200/80 dark:bg-rose-950/45 dark:text-rose-300 dark:border-rose-800/70',
  info: 'bg-sky-50/80 text-sky-800 border-sky-200/80 dark:bg-sky-950/45 dark:text-sky-300 dark:border-sky-800/70',
  purple: 'bg-purple-50/80 text-purple-800 border-purple-200/80 dark:bg-purple-950/45 dark:text-purple-300 dark:border-purple-800/70',
  neutral: 'bg-subtle text-slate-700 border-slate-200 dark:text-slate-300 dark:border-slate-700',
};

const DOT_STYLES: Record<BadgeVariant, string> = {
  default: 'bg-blue-500',
  success: 'bg-emerald-500',
  teal: 'bg-teal-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-sky-500',
  purple: 'bg-purple-500',
  neutral: 'bg-slate-400',
};

function renderStatusIcon(iconKey: StatusIconKey): React.ReactNode {
  const cls = 'w-3 h-3 shrink-0';
  switch (iconKey) {
    case 'shopping-cart':
      return <ShoppingCart className={cls} aria-hidden="true" />;
    case 'archive':
      return <Archive className={cls} aria-hidden="true" />;
    case 'user-check':
      return <UserCheck className={cls} aria-hidden="true" />;
    case 'check-circle':
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case 'wrench':
      return <Wrench className={cls} aria-hidden="true" />;
    case 'pause-circle':
      return <PauseCircle className={cls} aria-hidden="true" />;
    case 'trash':
      return <Trash2 className={cls} aria-hidden="true" />;
    case 'arrow-right-left':
      return <ArrowRightLeft className={cls} aria-hidden="true" />;
    case 'gift':
      return <Gift className={cls} aria-hidden="true" />;
    case 'badge-dollar':
      return <BadgeDollarSign className={cls} aria-hidden="true" />;
    case 'alert-octagon':
      return <AlertOctagon className={cls} aria-hidden="true" />;
    case 'clock':
      return <Clock className={cls} aria-hidden="true" />;
    case 'info':
    default:
      return <Info className={cls} aria-hidden="true" />;
  }
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  icon,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${VARIANT_STYLES[variant]} ${className}`}
    >
      {icon ?? <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_STYLES[variant]}`} aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
};

export const StatusBadge: React.FC<{ status: string; className?: string }> = ({
  status,
  className = '',
}) => {
  const meta = getStatusMeta(status);
  return (
    <Badge
      variant={meta.variant}
      icon={renderStatusIcon(meta.icon)}
      className={className}
    >
      {meta.label}
    </Badge>
  );
};
