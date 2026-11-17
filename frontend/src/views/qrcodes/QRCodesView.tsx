import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  QrCode,
  Search,
  Printer,
  CheckSquare,
  Square,
} from 'lucide-react';
import { assetService } from '../../services/assetService';
import { Card } from '../../components/common/Card';
import { QRCodeSvg } from '../../components/common/QRCodeSvg';
import { AssetDetailResponse } from '../../types/asset';

type LabelTemplate = 'A4_3x8' | 'A4_2x7' | 'THERMAL_50x30';

export const QRCodesView: React.FC = () => {
  const [lookupCode, setLookupCode] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<LabelTemplate>('A4_3x8');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // 1. Etiket için varlıklar listesi
  const { data: assetsData } = useQuery({
    queryKey: ['assets-qr'],
    queryFn: () => assetService.getAll({ size: 48 }),
  });
  const assets = assetsData?.items || [];

  // 2. Anlık sorgulanan varlık
  const { data: lookupData, isFetching: isSearching } = useQuery({
    queryKey: ['asset-lookup', submittedQuery],
    queryFn: () => assetService.getAll({ query: submittedQuery, size: 10 }),
    enabled: !!submittedQuery,
  });
  const lookupResults = lookupData?.items || [];

  // 3. Bulunan ilk varlığın detayını çek
  const firstFoundAsset = lookupResults.length > 0 ? lookupResults[0] : null;
  const { data: assetDetail } = useQuery<AssetDetailResponse>({
    queryKey: ['asset-detail', firstFoundAsset?.id],
    queryFn: () => assetService.getById(firstFoundAsset!.id),
    enabled: firstFoundAsset != null,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (lookupCode.trim()) {
      setSubmittedQuery(lookupCode.trim());
    }
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === assets.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(assets.map((a) => a.id));
    }
  };

  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const printableAssets = useMemo(() => {
    if (selectedIds.length === 0) return assets;
    return assets.filter((a) => selectedIds.includes(a.id));
  }, [assets, selectedIds]);

  const handlePrint = () => {
    window.print();
  };

  const activeAsset = assetDetail?.asset || firstFoundAsset;

  return (
    <div className="space-y-6">
      {/* Header and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <QrCode className="w-6 h-6 text-blue-600" />
            QR Kod ve Toplu Etiket Baskı Yönetimi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Taşınır demirbaş barkod/QR kod sorgulama, şablon seçimi (A4 3x8, A4 2x7, Termal) ve toplu yazdırma
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Template Selector */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSelectedTemplate('A4_3x8')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                selectedTemplate === 'A4_3x8' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              A4 3x8 (70x37mm)
            </button>
            <button
              type="button"
              onClick={() => setSelectedTemplate('A4_2x7')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                selectedTemplate === 'A4_2x7' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              A4 2x7 (99x38mm)
            </button>
            <button
              type="button"
              onClick={() => setSelectedTemplate('THERMAL_50x30')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                selectedTemplate === 'THERMAL_50x30' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Termal (50x30mm)
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors"
          >
            <Printer className="w-4 h-4" />
            {selectedIds.length > 0 ? `Seçilenleri Yazdır (${selectedIds.length})` : 'Tümünü Yazdır'}
          </button>
        </div>
      </div>

      {/* 1. Hızlı QR / Barkod Sorgulama Alanı */}
      <Card
        title="Barkod / QR Kod Sorgulama ve Doğrulama"
        subtitle="El terminali veya optik okuyucu ile okutulan kodu buraya yapıştırıp arayabilirsiniz"
        className="print:hidden"
      >
        <form onSubmit={handleSearch} className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Örn: GBZ-AST-001 veya barkod numarası okutun..."
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
          >
            {isSearching ? 'Sorgulanıyor...' : 'Sorgula'}
          </button>
        </form>

        {activeAsset && (
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center gap-4">
            <div className="p-2 bg-white rounded-lg border border-slate-200">
              <QRCodeSvg value={activeAsset.code} size={64} />
            </div>
            <div className="flex-1 text-xs space-y-1">
              <div className="font-bold text-slate-900 text-sm">{activeAsset.code} — {activeAsset.name}</div>
              <div className="text-slate-600">
                <strong>Birim:</strong> {activeAsset.departmentName || '-'} | <strong>Konum:</strong> {activeAsset.location || '-'}
              </div>
              <div className="text-slate-500 font-mono text-[11px]">
                Barkod: {activeAsset.barcode || '-'} | Seri No: {activeAsset.serialNumber || '-'}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* 2. Basıma Hazır Kurumsal Etiketler Önizleme Grid'i */}
      <Card
        title="Basıma Hazır Kurumsal Taşınır Etiketleri"
        subtitle="T.C. Gebze Belediyesi Taşınır Kayıt Standart Etiketi (Taslak şablon; format ve hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir)"
      >
        {/* Selection Bar */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 text-xs print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="flex items-center gap-1.5 font-semibold text-slate-700 hover:text-blue-600 transition-colors"
            >
              {selectedIds.length === assets.length && assets.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-blue-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              {selectedIds.length === assets.length ? 'Seçimi Kaldır' : 'Tümünü Seç'}
            </button>
            <span className="text-slate-400">|</span>
            <span className="text-slate-500">
              {selectedIds.length > 0 ? `${selectedIds.length} etiket seçildi` : `Toplam ${assets.length} etiket`}
            </span>
          </div>

          <span className="text-[11px] text-slate-500">
            Seçili Şablon: <strong className="text-slate-800">{selectedTemplate}</strong>
          </span>
        </div>

        {/* Labels Grid */}
        <div
          id="qr-print-grid"
          className={`grid gap-3 ${
            selectedTemplate === 'A4_3x8'
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3'
              : selectedTemplate === 'A4_2x7'
              ? 'grid-cols-1 sm:grid-cols-2 print:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-2'
          }`}
        >
          {printableAssets.map((asset) => {
            const isSelected = selectedIds.includes(asset.id);
            return (
              <div
                key={asset.id}
                onClick={() => handleToggleSelect(asset.id)}
                className={`cursor-pointer bg-white border-2 rounded-xl p-3 shadow-2xs flex items-center gap-3 transition-all relative print:border-black print:break-inside-avoid ${
                  isSelected ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Checkbox indicator */}
                <div className="absolute top-2 right-2 print:hidden">
                  {isSelected ? (
                    <CheckSquare className="w-4 h-4 text-blue-600" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-300" />
                  )}
                </div>

                {/* Left QR */}
                <div className="shrink-0 flex flex-col items-center">
                  <QRCodeSvg value={asset.code} size={selectedTemplate === 'THERMAL_50x30' ? 44 : 54} />
                  <span className="text-[9px] font-mono font-bold text-slate-600 mt-0.5">
                    {asset.code}
                  </span>
                </div>

                {/* Right Info */}
                <div className="min-w-0 flex-1 text-[11px] leading-tight">
                  <div className="text-[9px] font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-0.5 mb-1">
                    T.C. GEBZE BELEDİYESİ
                  </div>
                  <div className="font-bold text-slate-900 truncate text-xs" title={asset.name}>
                    {asset.name}
                  </div>
                  <div className="text-slate-600 mt-1 space-y-0.5 text-[10px]">
                    <div>
                      <strong>Kod:</strong> <span className="font-mono">{asset.code}</span>
                    </div>
                    <div>
                      <strong>TİF:</strong> 255.02.01 &bull; <strong>Konum:</strong> {asset.location || 'Genel'}
                    </div>
                    <div className="truncate">
                      <strong>Birim:</strong> {asset.departmentName || '-'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Disclaimer */}
        <div className="mt-6 p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900 print:hidden">
          <strong>Yasal Uyarı / Şerh:</strong> Taşınır Mal Yönetmeliği uyarınca düzenlenmiş taslak etiket şablonudur. Format ve hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir.
        </div>
      </Card>
    </div>
  );
};
