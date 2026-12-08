export interface AuditDiffRow {
  field: string;
  oldValue: string;
  newValue: string;
  changed: boolean;
}

export interface ParsedAuditDiff {
  isStructured: boolean;
  rows: AuditDiffRow[];
  rawOld?: string;
  rawNew?: string;
}

const FIELD_LABELS_TR: Record<string, string> = {
  name: 'Varlık Adı',
  code: 'Varlık Kodu',
  status: 'Durum',
  lifecycleStatus: 'Yaşam Döngüsü',
  condition: 'Kondisyon',
  assignee: 'Zimmetli',
  departmentId: 'Müdürlük ID',
  departmentName: 'Müdürlük',
  unit: 'Birim',
  location: 'Konum',
  estimatedValue: 'Tahmini Değer',
  serialNumber: 'Seri No',
  barcode: 'Barkod',
  tifCode: 'Taşınır Kodu',
  category: 'Kategori',
  notes: 'Notlar',
  role: 'Rol',
  isActive: 'Aktiflik',
  fullName: 'Ad Soyad',
  email: 'E-posta',
  title: 'Ünvan',
  warrantyEndDate: 'Garanti Bitişi',
};

export function formatDiffValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Evet' : 'Hayır';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function getAuditFieldLabel(field: string): string {
  return FIELD_LABELS_TR[field] || field;
}

function tryParseObject(raw?: string | null): Record<string, unknown> | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * oldValueJson ve newValueJson dizgelerini alan bazlı fark satırlarına dönüştürür.
 * JSON nesnesi değilse ham metin farkı döndürür.
 */
export function parseAuditDiff(
  oldValueJson?: string | null,
  newValueJson?: string | null
): ParsedAuditDiff {
  const oldObj = tryParseObject(oldValueJson);
  const newObj = tryParseObject(newValueJson);

  if (!oldObj && !newObj) {
    return {
      isStructured: false,
      rows: [],
      rawOld: oldValueJson?.trim() || undefined,
      rawNew: newValueJson?.trim() || undefined,
    };
  }

  const keys = Array.from(
    new Set([...(oldObj ? Object.keys(oldObj) : []), ...(newObj ? Object.keys(newObj) : [])])
  );

  const rows: AuditDiffRow[] = keys.map((field) => {
    const oldValue = formatDiffValue(oldObj?.[field]);
    const newValue = formatDiffValue(newObj?.[field]);
    return {
      field,
      oldValue,
      newValue,
      changed: oldValue !== newValue,
    };
  });

  return {
    isStructured: true,
    rows,
  };
}
