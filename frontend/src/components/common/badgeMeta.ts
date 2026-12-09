import { LIFECYCLE_STATUS_LABELS } from '../../types/asset';

export type BadgeVariant =
  | 'default'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'purple'
  | 'teal'
  | 'neutral';

export type StatusIconKey =
  | 'shopping-cart'
  | 'archive'
  | 'user-check'
  | 'check-circle'
  | 'wrench'
  | 'pause-circle'
  | 'trash'
  | 'arrow-right-left'
  | 'gift'
  | 'badge-dollar'
  | 'alert-octagon'
  | 'clock'
  | 'info';

export interface StatusMeta {
  variant: BadgeVariant;
  icon: StatusIconKey;
  label: string;
}

export const ALL_LIFECYCLE_STATUSES = [
  'SATIN_ALINDI',
  'KAYDEDILDI',
  'ZIMMETLENDI',
  'KULLANIMDA',
  'BAKIMDA',
  'PASIF_ASKIDA',
  'HURDAYA_AYRILDI',
  'DEVREDILDI',
  'BAGISLANDI',
  'SATILDI',
  'ZAYIAT_CALINMA',
] as const;

const LIFECYCLE_META_MAP: Record<string, { variant: BadgeVariant; icon: StatusIconKey }> = {
  SATIN_ALINDI: { variant: 'info', icon: 'shopping-cart' },
  KAYDEDILDI: { variant: 'default', icon: 'archive' },
  ZIMMETLENDI: { variant: 'success', icon: 'user-check' },
  KULLANIMDA: { variant: 'teal', icon: 'check-circle' },
  BAKIMDA: { variant: 'warning', icon: 'wrench' },
  PASIF_ASKIDA: { variant: 'neutral', icon: 'pause-circle' },
  HURDAYA_AYRILDI: { variant: 'danger', icon: 'trash' },
  DEVREDILDI: { variant: 'purple', icon: 'arrow-right-left' },
  BAGISLANDI: { variant: 'info', icon: 'gift' },
  SATILDI: { variant: 'neutral', icon: 'badge-dollar' },
  ZAYIAT_CALINMA: { variant: 'danger', icon: 'alert-octagon' },
};

export function getStatusMeta(status: string | null | undefined): StatusMeta {
  const raw = (status || '').trim();
  const upper = raw.toUpperCase();

  if (LIFECYCLE_META_MAP[upper]) {
    const entry = LIFECYCLE_META_MAP[upper];
    return {
      variant: entry.variant,
      icon: entry.icon,
      label: LIFECYCLE_STATUS_LABELS[upper] || raw,
    };
  }

  const normalized = raw.toLowerCase();
  if (['aktif', 'onaylandı', 'onaylandi', 'tamamlandı', 'tamamlandi', 'teslim alındı', 'teslim_alindi'].includes(normalized)) {
    return { variant: 'success', icon: 'check-circle', label: raw || 'Aktif' };
  }
  if (['zimmetli', 'zimmet'].includes(normalized)) {
    return { variant: 'success', icon: 'user-check', label: raw };
  }
  if (['depoda'].includes(normalized)) {
    return { variant: 'default', icon: 'archive', label: raw };
  }
  if (['beklemede', 'onay bekliyor', 'onay_bekliyor', 'planlandi'].includes(normalized)) {
    return { variant: 'warning', icon: 'clock', label: raw };
  }
  if (['bakımda', 'bakimda', 'onarım gerekli', 'devam ediyor', 'devam_ediyor', 'acik', 'açık'].includes(normalized)) {
    return { variant: 'warning', icon: 'wrench', label: raw };
  }
  if (['pasif', 'askıda', 'orta'].includes(normalized)) {
    return { variant: 'neutral', icon: 'pause-circle', label: raw };
  }
  if (['hurda', 'zayiat', 'çalınma', 'kayıp', 'iptal', 'reddedildi'].includes(normalized)) {
    return { variant: 'danger', icon: 'alert-octagon', label: raw };
  }

  return {
    variant: 'neutral',
    icon: 'info',
    label: LIFECYCLE_STATUS_LABELS[raw] || raw || '-',
  };
}
