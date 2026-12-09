import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { enterpriseService } from '../../services/enterpriseService';
import { AuditDiffViewer } from '../../components/common/AuditDiffViewer';
import { PageHeader } from '../../components/common/PageHeader';
import { EmptyState } from '../../components/common/EmptyState';
import {
  ShieldCheck,
  Search,
  RefreshCw,
  Activity,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export const AuditLogsView: React.FC = () => {
  const [globalFilter, setGlobalFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [limit, setLimit] = useState(50);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [cursorHistory, setCursorHistory] = useState<(string | undefined)[]>([]);

  const {
    data: logsData,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['audit-logs', limit, cursor, actionFilter],
    queryFn: () => enterpriseService.getAuditLogs({
      cursor,
      size: limit,
      actionType: actionFilter || undefined,
    }),
  });

  const logs = logsData?.items || [];
  const hasMore = logsData?.hasMore ?? false;
  const nextCursor = logsData?.nextCursor;

  const handleNextPage = () => {
    if (nextCursor && hasMore) {
      setCursorHistory((prev) => [...prev, cursor]);
      setCursor(nextCursor);
    }
  };

  const handlePrevPage = () => {
    if (cursorHistory.length > 0) {
      const prev = [...cursorHistory];
      const lastCursor = prev.pop();
      setCursorHistory(prev);
      setCursor(lastCursor);
    }
  };

  const handleResetFilters = () => {
    setCursor(undefined);
    setCursorHistory([]);
  };

  // Unique actions
  const uniqueActions = useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.actionType).filter(Boolean)));
  }, [logs]);

  // Filtered dataset
  const filteredData = useMemo(() => {
    return logs.filter((item) => {
      if (actionFilter && item.actionType !== actionFilter) return false;

      if (!globalFilter) return true;
      const q = globalFilter.toLowerCase();
      return (
        item.actionType.toLowerCase().includes(q) ||
        item.actorUsername.toLowerCase().includes(q) ||
        item.actorName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.ipAddress?.toLowerCase().includes(q)
      );
    });
  }, [logs, actionFilter, globalFilter]);

  const getActionBadge = (type: string) => {
    switch (type) {
      case 'FAILED_LOGIN_ATTEMPT':
      case 'ACCESS_DENIED':
      case 'ACCOUNT_LOCKED':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'LOGIN_SUCCESS':
      case 'LOGOUT':
      case 'OTURUM_ACMA':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'PASSWORD_CHANGED':
      case 'USER_PASSWORD_RESET':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'USER_CREATE':
      case 'BOOTSTRAP_ADMIN_CREATED':
      case 'VARLIK_KAYDI':
      case 'BAKIM_ACILISI':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'LIFECYCLE_TRANSITION':
      case 'ARAC_GUNCELLEME':
      case 'USER_DEACTIVATE':
      case 'STOK_HAREKETI':
      case 'BAKIM_TAMAMLAMA':
      default:
        return 'bg-purple-50 text-purple-700 border-purple-200';
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sistem Denetim ve Güvenlik Olay Günlüğü"
        description="Kullanıcı oturumları, başarısız giriş denemeleri, yetkisiz erişim teşebbüsleri ve kurumsal veri değişiklikleri."
        icon={<ShieldCheck className="w-5 h-5" />}
        actions={
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-teal-600 hover:bg-subtle border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
            title="Yenile"
            aria-label="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      {/* Kurumsal Durum Şeridi */}
      <div className="px-4 py-2.5 bg-subtle border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400 flex-shrink-0" />
          <span>
            Veritabanından en son <strong className="text-slate-900 dark:text-white tabular-nums">{logs.length}</strong> güvenlik ve sistem denetim olayı listelenmektedir.
          </span>
        </div>
        <div className="text-slate-500 dark:text-slate-400 text-[11px] tabular-nums">
          Filtrelenen Olay: <strong className="text-slate-800 dark:text-slate-200">{filteredData.length}</strong> / Toplam Yüklenen: <strong className="text-slate-800 dark:text-slate-200">{logs.length}</strong>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-surface p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            id="audit-search"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Kullanıcı, eylem veya IP ara..."
            className="w-full h-9 pl-9 pr-3 text-xs border border-slate-200 dark:border-slate-700 bg-surface rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          />
        </div>

        <div>
          <select
            id="audit-action-filter"
            aria-label="Eylem türü filtresi"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              handleResetFilters();
            }}
            className="w-full h-9 px-3 text-xs border border-slate-200 dark:border-slate-700 bg-surface rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30 font-medium"
          >
            <option value="">Tüm Eylem Türleri</option>
            {uniqueActions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-end gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400 font-medium">Kayıt Sayısı:</span>
          <select
            aria-label="Kayıt sayısı limiti"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="h-9 px-2.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-surface font-semibold"
          >
            <option value={50}>Son 50 Kayıt</option>
            <option value={100}>Son 100 Kayıt</option>
            <option value={200}>Son 200 Kayıt</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-surface rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-teal-600 mb-2" />
            <span>Denetim günlüğü kayıtları yükleniyor...</span>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Denetim Kaydı Bulunamadı"
              description="Filtrelere uygun denetim veya güvenlik günlüğü kaydı bulunamadı."
            />
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[calc(100vh-320px)] overflow-y-auto scrollbar-thin">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-elevated text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10 shadow-sm">
                <tr>
                  <th className="px-4 py-2.5">Zaman</th>
                  <th className="px-4 py-2.5">Eylem Türü</th>
                  <th className="px-4 py-2.5">Kullanıcı (Aktör)</th>
                  <th className="px-4 py-2.5">İstemci IP</th>
                  <th className="px-4 py-2.5">Varlık / Modül</th>
                  <th className="px-4 py-2.5">Açıklama & Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredData.map((l) => (
                  <tr key={l.id} className="hover:bg-subtle/70 transition-colors">
                    <td className="px-4 py-2.5 font-mono text-slate-500 dark:text-slate-400 text-[11px] tabular-nums whitespace-nowrap">
                      {l.createdAt}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${getActionBadge(l.actionType)}`}>
                        {l.actionType}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{l.actorName || l.actorUsername}</div>
                      <div className="font-mono text-slate-400 text-[11px]">@{l.actorUsername}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-500 dark:text-slate-400 text-[11px] tabular-nums">{l.ipAddress || '—'}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-300">
                      {l.entityType ? `${l.entityType} #${l.entityId || ''}` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 dark:text-slate-200 max-w-md">
                      <div>{l.description}</div>
                      <AuditDiffViewer oldValueJson={l.oldValueJson} newValueJson={l.newValueJson} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Keyset Cursor Pagination Footer */}
        <div className="px-4 py-3 bg-elevated border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <div className="tabular-nums">
            Gösterilen: <strong className="text-slate-900 dark:text-white">{logs.length}</strong> kayıt (İmleç: {cursor ? `#${cursor}` : 'Başlangıç'})
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-audit-prev"
              onClick={handlePrevPage}
              disabled={cursorHistory.length === 0 || isLoading}
              className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface hover:bg-subtle disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Önceki
            </button>
            <button
              type="button"
              id="btn-audit-next"
              onClick={handleNextPage}
              disabled={!hasMore || isLoading}
              className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-surface hover:bg-subtle disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
            >
              Sonraki
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
