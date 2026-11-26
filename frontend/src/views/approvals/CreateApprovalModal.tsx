import React, { useState } from 'react';
import { X, ShieldAlert, Check } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { approvalService } from '../../services/approvalService';
import { useToast } from '../../context/ToastContext';

interface CreateApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetAsset?: { id: number; code: string; name: string } | null;
}

export const CreateApprovalModal: React.FC<CreateApprovalModalProps> = ({
  isOpen,
  onClose,
  targetAsset,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [requestType, setRequestType] = useState('HURDAYA_AYIRMA');
  const [justification, setJustification] = useState('');
  const [notes, setNotes] = useState('');

  const createMutation = useMutation({
    mutationFn: (data: {
      requestType: string;
      targetType: 'ASSET' | 'STOCK';
      targetId: number;
      justification: string;
      notes?: string;
    }) => approvalService.createRequest(data),
    onSuccess: (res) => {
      showToast(`Onay talebi başarıyla oluşturuldu (${res.requestNumber}). Dört göz prensibi uyarınca onay beklemektedir.`, 'success');
      queryClient.invalidateQueries({ queryKey: ['approval-requests'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (err: Error) => {
      showToast(err?.message || 'Onay talebi oluşturulamadı.', 'error');
    },
  });

  if (!isOpen || !targetAsset) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!justification.trim()) {
      showToast('Lütfen gerekçe belirtiniz.', 'error');
      return;
    }
    createMutation.mutate({
      requestType,
      targetType: 'ASSET',
      targetId: targetAsset.id,
      justification: justification.trim(),
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl border border-amber-100">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">Kayıttan Düşme / Onay Talebi Başlat</h2>
              <p className="text-xs text-slate-500">Taşınır Mal Yönetmeliği Dört Göz Onay Süreci</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
            <div className="text-slate-500 mb-0.5">İşlem Yapılacak Demirbaş:</div>
            <div className="font-bold text-slate-900">{targetAsset.code} — {targetAsset.name}</div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              İşlem / Kayıttan Düşme Türü *
            </label>
            <select
              value={requestType}
              onChange={(e) => setRequestType(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              <option value="HURDAYA_AYIRMA">Hurdaya Ayırma (HEK Komisyonu)</option>
              <option value="DEVIR_CIKIS">Devir ve Başka Kuruma Çıkış</option>
              <option value="SATIS">Satış Yoluyla Çıkış (2886 Sayılı Kanun)</option>
              <option value="BAGIS">Bağış / Yardım Çıkışı</option>
              <option value="ZAYIAT_CALINMA">Zayiat / Çalınma / Kayıp Tutanağı</option>
              <option value="TERKIN">Kullanılamaz Hale Gelme (Terkin)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Gerekçe ve Komisyon Değerlendirmesi *
            </label>
            <textarea
              required
              rows={3}
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="Varlığın ekonomik ömrünü tamamlaması, onarım maliyetinin rayiç bedeli aşması vb. gerekçeleri yazınız..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Ek Notlar / Karar Numarası
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Örn: 2026/12 sayılı Encümen / Komisyon Kararı"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-relaxed">
            <strong>Dört Göz Bildirimi:</strong> Bu talebi oluşturduğunuzda durum <em>ONAY BEKLİYOR</em> olacak ve Harcama / Taşınır Yetkilisi onayına sunulacaktır. Yönetmelik gereği talebi açan kişi kendi talebini onaylayamaz.
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-xl"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || !justification.trim()}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Check className="w-4 h-4" />
              {createMutation.isPending ? 'Oluşturuluyor...' : 'Onay Talebi Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
