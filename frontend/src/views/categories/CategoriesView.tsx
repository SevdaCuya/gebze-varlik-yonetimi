import React, { useState, useEffect } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Tag,
  Search,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Plus,
  Layers,
  Filter,
} from 'lucide-react';
import { hierarchyService } from '../../services/hierarchyService';
import { assetService } from '../../services/assetService';
import { tasinirCodeService } from '../../services/tasinirCodeService';
import { Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/Badge';
import { AssetCategory } from '../../types/hierarchy';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { PATHS } from '../../router/paths';

const CATEGORY_ICON_MAP: Record<string, string> = {
  computer: '💻',
  chair: '🪑',
  devices: '🖥️',
  ac_unit: '❄️',
  precision_manufacturing: '🚜',
  directions_car: '🚐',
  handyman: '🛠️',
  construction: '🏗️',
  cleaning_services: '🧹',
  security: '🛡️',
  medical_services: '🩺',
  fitness_center: '🏋️',
  theater_comedy: '🎭',
  park: '🌳',
  inventory_2: '📦',
  category: '🏷️',
  more_horiz: '📦',
};

function resolveCategoryIcon(icon?: string): string {
  if (!icon) return '📦';
  const key = icon.trim().toLowerCase();
  if (CATEGORY_ICON_MAP[key]) return CATEGORY_ICON_MAP[key];
  if (/^[a-z0-9_]+$/i.test(key)) return '📦';
  return icon;
}

const LEVEL_LABELS: Record<number, string> = {
  0: 'Hesap Kodu',
  1: 'I. Düzey',
  2: 'II. Düzey',
  3: 'III. Düzey',
  4: 'IV. Düzey',
  5: 'V. Düzey',
};

export const CategoriesView: React.FC = () => {
  const navigate = useNavigate();
  const { canWrite } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'official' | 'municipal'>('official');

  // Official Taşınır Codes state
  const [tcSearchInput, setTcSearchInput] = useState('');
  const [tcDebouncedQ, setTcDebouncedQ] = useState('');
  const [tcAccountFilter, setTcAccountFilter] = useState<string>('');
  const [tcLeafOnly, setTcLeafOnly] = useState<boolean>(false);
  const [tcPage, setTcPage] = useState(0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setTcDebouncedQ(tcSearchInput);
      setTcPage(0);
    }, 250);
    return () => clearTimeout(t);
  }, [tcSearchInput]);

  // Municipal categories state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<AssetCategory | null>(null);

  // Official Taşınır Summary Query
  const { data: tcSummary } = useQuery({
    queryKey: ['tasinir-codes-summary'],
    queryFn: tasinirCodeService.getSummary,
  });

  // Official Taşınır Paginated Search Query
  const { data: tcPageData, isLoading: isTcLoading } = useQuery({
    queryKey: ['tasinir-codes', tcDebouncedQ, tcAccountFilter, tcLeafOnly, tcPage],
    queryFn: () =>
      tasinirCodeService.search({
        q: tcDebouncedQ || undefined,
        accountCode: tcAccountFilter || undefined,
        leafOnly: tcLeafOnly || undefined,
        page: tcPage,
        size: 25,
      }),
    placeholderData: keepPreviousData,
    enabled: activeTab === 'official',
  });

  // Municipal Categories Query
  const { data: categories = [], isLoading: isCatLoading } = useQuery<AssetCategory[]>({
    queryKey: ['categories'],
    queryFn: hierarchyService.getCategories,
  });

  const { data: categoryAssetsData } = useQuery({
    queryKey: ['category-assets', selectedCat?.id],
    queryFn: () => assetService.getAll({ categoryId: selectedCat!.id, size: 200 }),
    enabled: selectedCat != null,
  });
  const categoryAssets = categoryAssetsData?.items || [];

  const filteredCategories = categories.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    showToast(`Resmi Taşınır Kodu panoya kopyalandı: ${code}`);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const tcItems = tcPageData?.items || [];
  const tcTotal = tcPageData?.total || 0;
  const tcTotalPages = tcPageData?.totalPages || 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Kategoriler & Resmi Taşınır Kod Rehberi"
        description="Hazine ve Maliye Bakanlığı Güncel TMY Kod Rehberi (150 / 253 / 254 / 255) ve belediye demirbaş sınıflandırmaları"
        icon={<BookOpen className="w-5 h-5" />}
      />

      {/* Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('official')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'official'
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Resmi Taşınır Kod Listesi ({tcSummary?.totalCount?.toLocaleString('tr-TR') || '...'})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('municipal')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'municipal'
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Belediye Ana Kategorileri ({categories.length})
          </button>
        </div>

        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Hazine ve Maliye Bakanlığı Güncel TMY Kod Rehberi (150 / 253 / 254 / 255)
        </span>
      </div>

      {activeTab === 'official' ? (
        <div className="space-y-3">
          {/* Account Code Summary Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <button
              type="button"
              onClick={() => {
                setTcAccountFilter('');
                setTcPage(0);
              }}
              className={`p-2.5 rounded-xl border text-left transition-colors ${
                tcAccountFilter === ''
                  ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 ring-1 ring-teal-500/40'
                  : 'bg-surface border-slate-200/90 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="text-[10px] font-bold uppercase text-slate-500">Tüm Hesaplar</div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono mt-0.5">
                {tcSummary?.totalCount?.toLocaleString('tr-TR') || 0}
              </div>
              <div className="text-[10px] text-teal-700 dark:text-teal-400 font-medium">
                {tcSummary?.leafCount?.toLocaleString('tr-TR') || 0} uç malzeme kodu
              </div>
            </button>

            {(tcSummary?.groups || []).map((g) => (
              <button
                key={g.accountCode}
                type="button"
                onClick={() => {
                  setTcAccountFilter(g.accountCode);
                  setTcPage(0);
                }}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  tcAccountFilter === g.accountCode
                    ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 ring-1 ring-teal-500/40'
                    : 'bg-surface border-slate-200/90 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-teal-700 dark:text-teal-400">
                    {g.accountCode}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {g.leafCount} uç
                  </span>
                </div>
                <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono mt-0.5">
                  {g.totalCount.toLocaleString('tr-TR')}
                </div>
                <div className="text-[10px] text-slate-500 truncate" title={g.accountGroup}>
                  {g.accountGroup.replace(/^\d+\s*-\s*/, '')}
                </div>
              </button>
            ))}
          </div>

          {/* Search & Leaf Filter Bar */}
          <div className="bg-surface p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={tcSearchInput}
                onChange={(e) => setTcSearchInput(e.target.value)}
                placeholder="Resmi taşınır kodu veya malzeme adı ara (Örn: 255.02.05, Dizüstü, Bilgisayar, Kamyon, Jeneratör)..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={tcLeafOnly}
                onChange={(e) => {
                  setTcLeafOnly(e.target.checked);
                  setTcPage(0);
                }}
                className="rounded border-slate-300 text-teal-600"
              />
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span>Sadece Alt (Uç) Kodları Göster</span>
            </label>
          </div>

          {/* Official Taşınır Codes Table */}
          <div className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-3 py-2 w-40">Resmi Taşınır Kodu</th>
                    <th className="px-3 py-2 w-24">Düzey</th>
                    <th className="px-3 py-2">Taşınır Malzeme / Grup Adı & Hiyerarşi Yolu</th>
                    <th className="px-3 py-2 w-28 text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isTcLoading && tcItems.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-400">
                        Resmi Taşınır Kod Listesi yükleniyor...
                      </td>
                    </tr>
                  ) : tcItems.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-400">
                        Arama kriterine uygun resmi taşınır kodu bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    tcItems.map((tc) => (
                      <tr key={tc.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2 whitespace-nowrap font-mono font-bold text-teal-700 dark:text-teal-400">
                          {tc.fullCode}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              tc.isLeaf
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                                : 'bg-slate-100 text-slate-600 border border-slate-200/70'
                            }`}
                          >
                            {LEVEL_LABELS[tc.levelDepth] || `${tc.levelDepth}. Düzey`}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {tc.name}
                          </div>
                          {tc.fullPath && (
                            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-2xl" title={tc.fullPath}>
                              {tc.fullPath}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyCode(tc.fullCode)}
                              className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition-colors"
                              title="Resmi Kodu Kopyala"
                            >
                              {copiedCode === tc.fullCode ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {canWrite && tc.accountCode !== '150' && (
                              <button
                                type="button"
                                onClick={() => navigate(`${PATHS.ASSETS}?new=1`)}
                                className="inline-flex items-center px-2 py-1 text-[11px] font-semibold rounded-md bg-slate-100 hover:bg-teal-600 hover:text-white text-slate-700 transition-colors"
                                title="Bu taşınır koduyla yeni demirbaş ekle"
                              >
                                <Plus className="w-3 h-3 mr-0.5" />
                                Ekle
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar */}
            {tcTotal > 0 && (
              <div className="px-4 py-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-900/40">
                <span>
                  Toplam <strong>{tcTotal.toLocaleString('tr-TR')}</strong> resmi kod &bull; Sayfa{' '}
                  <strong>{tcPage + 1}</strong> / <strong>{Math.max(1, tcTotalPages)}</strong>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={tcPage <= 0}
                    onClick={() => setTcPage((p) => Math.max(0, p - 1))}
                    className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={tcPage + 1 >= tcTotalPages}
                    onClick={() => setTcPage((p) => p + 1)}
                    className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* TAB 2: Belediye Ana Kategorileri */
        <div className="space-y-3">
          <div className="bg-surface p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Belediye Envanteri Hızlı Kategori Grupları ({filteredCategories.length})
            </span>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Kategori veya kod ara..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          {isCatLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-36 bg-white rounded-xl border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
              <Tag className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <h3 className="font-semibold text-slate-700 text-sm">Kategori Bulunamadı</h3>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {filteredCategories.map((cat) => (
                <div
                  key={cat.id}
                  onClick={() => setSelectedCat(cat)}
                  className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 border-t-4 border-t-teal-600 p-4 shadow-2xs hover:shadow-md hover:border-teal-300 transition-all cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-mono text-[11px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200/70">
                        {cat.code}
                      </span>
                      <span className="text-lg" aria-hidden="true">
                        {resolveCategoryIcon(cat.icon)}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-teal-700 transition-colors">
                      {cat.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-1.5 line-clamp-2 min-h-7">
                      {cat.description || 'Taşınır mal envanteri standart kategori kaydı.'}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-mono">
                      {cat.assetCount} Demirbaş
                    </span>
                    <span className="text-teal-700 dark:text-teal-400 font-semibold text-[11px] group-hover:underline">
                      Varlıkları Gör &rarr;
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Kategori Demirbaşları Modalı */}
      <Modal
        isOpen={selectedCat != null}
        onClose={() => setSelectedCat(null)}
        title={selectedCat ? `${selectedCat.name} (${selectedCat.code})` : 'Kategori Varlıkları'}
        subtitle={selectedCat ? `${selectedCat.assetCount} Kayıtlı Demirbaş` : ''}
        maxWidth="2xl"
      >
        {selectedCat && (
          <div className="space-y-4">
            <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-96">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase sticky top-0 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Kod</th>
                    <th className="py-2.5 px-3">Demirbaş Adı</th>
                    <th className="py-2.5 px-3">Müdürlük</th>
                    <th className="py-2.5 px-3">Konum</th>
                    <th className="py-2.5 px-3">Zimmetli</th>
                    <th className="py-2.5 px-3 text-right">Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {categoryAssets.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Bu kategoriye kayıtlı aktif demirbaş bulunmuyor.
                      </td>
                    </tr>
                  ) : (
                    categoryAssets.map((asset) => (
                      <tr key={asset.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-semibold text-teal-700">{asset.code}</td>
                        <td className="py-2 px-3 font-medium text-slate-900">{asset.name}</td>
                        <td className="py-2 px-3 text-slate-600">{asset.departmentName || '-'}</td>
                        <td className="py-2 px-3 text-slate-600">
                          {asset.roomNumber ? `Oda ${asset.roomNumber}` : asset.location || '-'}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{asset.assignee || 'Depoda'}</td>
                        <td className="py-2 px-3 text-right">
                          <StatusBadge status={asset.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
