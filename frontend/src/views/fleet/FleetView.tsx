import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { enterpriseService } from '../../services/enterpriseService';
import { urbanCbsService, FleetOperationLog } from '../../services/urbanCbsService';
import { FleetVehicle, normalizeFleetStatus, FLEET_STATUS_LABELS } from '../../types/fleet';
import { FleetStatusModal } from './FleetStatusModal';
import { Modal } from '../../components/common/Modal';
import { formatCurrency } from '../../components/common/formatters';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import {
  Truck,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  Wrench,
  Pencil,
  AlertTriangle,
  Fuel,
  MapPin,
  Plus,
  FileText,
  Gauge,
} from 'lucide-react';

function getDaysDiff(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = target.getTime() - today.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export const FleetView: React.FC = () => {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'vehicles' | 'operations'>('vehicles');
  const [globalFilter, setGlobalFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'GOREVDE' | 'GARAJDA' | 'BAKIMDA' | 'EXPIRING'>('ALL');
  const [opTypeFilter, setOpTypeFilter] = useState<string>('ALL');

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<FleetVehicle | null>(null);

  // New Operation Log Modal
  const [isOpModalOpen, setIsOpModalOpen] = useState(false);
  const [opForm, setOpForm] = useState({
    plateNumber: '41 GBZ 001',
    logType: 'YAKIT',
    driverName: '',
    kmReading: 0,
    fuelLiters: 0,
    costAmount: 0,
    routeOrMission: '',
    tireLifePercent: 85,
    notes: '',
  });

  const {
    data: vehiclesData,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['fleet'],
    queryFn: () => enterpriseService.getFleet({ size: 100 }),
  });
  const vehicles = vehiclesData?.items || [];

  const {
    data: opLogs = [],
    isLoading: isOpLoading,
    refetch: refetchOps,
  } = useQuery<FleetOperationLog[]>({
    queryKey: ['fleet-operations'],
    queryFn: urbanCbsService.getFleetOperations,
  });

  const handleCreateOp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const matchedVehicle = vehicles.find((v) => v.plateNumber === opForm.plateNumber);
      await urbanCbsService.createFleetOperation({
        vehicleId: matchedVehicle?.id ?? null,
        plateNumber: opForm.plateNumber,
        logType: opForm.logType,
        driverName: opForm.driverName,
        kmReading: Number(opForm.kmReading) || 0,
        fuelLiters: Number(opForm.fuelLiters) || 0,
        costAmount: Number(opForm.costAmount) || 0,
        routeOrMission: opForm.routeOrMission,
        tireLifePercent: Number(opForm.tireLifePercent) || 85,
        gpsLat: 40.8025,
        gpsLng: 29.4315,
        notes: opForm.notes,
      });
      showToast('Filo operasyon, yakıt/görev ve KM kaydı işlendi.', 'success');
      setIsOpModalOpen(false);
      refetchOps();
      refetch();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Operasyon kaydı oluşturulamadı.';
      showToast(msg, 'error');
    }
  };

  const filteredOps = useMemo(() => {
    return opLogs.filter((op) => {
      if (opTypeFilter !== 'ALL') {
        const prefix = opTypeFilter.split('_')[0];
        if (!op.logType?.toUpperCase().startsWith(prefix)) return false;
      }
      if (!globalFilter) return true;
      const q = globalFilter.toLowerCase();
      return (
        op.plateNumber?.toLowerCase().includes(q) ||
        op.driverName?.toLowerCase().includes(q) ||
        op.routeOrMission?.toLowerCase().includes(q) ||
        op.notes?.toLowerCase().includes(q)
      );
    });
  }, [opLogs, opTypeFilter, globalFilter]);

  // KPIs
  const kpis = useMemo(() => {
    const total = vehicles.length;
    const active = vehicles.filter((v) => normalizeFleetStatus(v.status) === 'GOREVDE').length;
    const garage = vehicles.filter((v) => normalizeFleetStatus(v.status) === 'GARAJDA').length;
    const inService = vehicles.filter((v) => {
      const st = normalizeFleetStatus(v.status);
      return st === 'BAKIMDA' || st === 'ARIZALI';
    }).length;
    const totalKm = vehicles.reduce((sum, v) => sum + (v.currentKm || 0), 0);
    const expiringSoon = vehicles.filter((v) => {
      const insp = getDaysDiff(v.inspectionDate);
      const kasko = getDaysDiff(v.kaskoDate);
      return (insp != null && insp <= 30) || (kasko != null && kasko <= 30);
    }).length;

    return { total, active, garage, inService, totalKm, expiringSoon };
  }, [vehicles]);

  // Unique vehicle types
  const uniqueTypes = useMemo(() => {
    return Array.from(new Set(vehicles.map((v) => v.vehicleType).filter(Boolean)));
  }, [vehicles]);

  // Filtered dataset
  const filteredData = useMemo(() => {
    return vehicles.filter((item) => {
      if (typeFilter && item.vehicleType !== typeFilter) return false;
      const normalized = normalizeFleetStatus(item.status);
      if (statusFilter === 'EXPIRING') {
        const insp = getDaysDiff(item.inspectionDate);
        const kasko = getDaysDiff(item.kaskoDate);
        const isExp = (insp != null && insp <= 30) || (kasko != null && kasko <= 30);
        if (!isExp) return false;
      } else if (statusFilter !== 'ALL' && normalized !== statusFilter) {
        return false;
      }

      if (!globalFilter) return true;
      const q = globalFilter.toLowerCase();
      return (
        item.plateNumber?.toLowerCase().includes(q) ||
        item.vehicleCode?.toLowerCase().includes(q) ||
        item.brandModel?.toLowerCase().includes(q) ||
        item.assignedDriver?.toLowerCase().includes(q) ||
        item.departmentName?.toLowerCase().includes(q)
      );
    });
  }, [vehicles, typeFilter, statusFilter, globalFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-blue-600" />
            Araç & Filo (İş Makineleri Dahil) Yönetimi
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Belediye hizmet araçları, iş makineleri, şoför zimmetleri, periyodik muayene ve kilometre takibi.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              refetch();
              refetchOps();
            }}
            disabled={isRefetching}
            className="p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 rounded-xl transition-colors"
            title="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => {
                if (vehicles[0]?.plateNumber) {
                  setOpForm((prev) => ({
                    ...prev,
                    plateNumber: vehicles[0].plateNumber,
                    driverName: vehicles[0].assignedDriver || '',
                    kmReading: vehicles[0].currentKm || 0,
                  }));
                }
                setIsOpModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              Yakıt / Görev / Kaza Kaydı Ekle
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('vehicles')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'vehicles'
              ? 'border-blue-600 text-blue-700 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Truck className="w-4 h-4" />
          Filo Araçları, Muayene & Sigorta ({vehicles.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('operations')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'operations'
              ? 'border-blue-600 text-blue-700 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Fuel className="w-4 h-4" />
          Yakıt, Görev Kağıdı, Kaza/Hasar, GPS & Lastik Ömrü ({opLogs.length})
        </button>
      </div>

      {activeTab === 'vehicles' ? (
        <>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-blue-600 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Toplam Filo</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{kpis.total} Araç</div>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-500 shadow-xs">
          <div className="text-xs font-semibold text-emerald-600 uppercase tracking-wider flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Görevde (Sahada)
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{kpis.active}</div>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-sky-500 shadow-xs">
          <div className="text-xs font-semibold text-blue-600 uppercase tracking-wider flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-blue-500" />
            Garajda (Beklemede)
          </div>
          <div className="text-2xl font-bold text-blue-700 mt-1">{kpis.garage}</div>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-xs">
          <div className="text-xs font-semibold text-amber-600 uppercase tracking-wider flex items-center gap-1">
            <Wrench className="w-3.5 h-3.5 text-amber-500" />
            Bakım & Arızada
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1">{kpis.inService}</div>
        </div>
        <div
          onClick={() => setStatusFilter(statusFilter === 'EXPIRING' ? 'ALL' : 'EXPIRING')}
          className={`p-4 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-rose-500 shadow-xs cursor-pointer hover:bg-rose-50/40 transition-colors ${
            statusFilter === 'EXPIRING' ? 'ring-2 ring-rose-500' : ''
          }`}
          title="Filtrelemek için tıklayın"
        >
          <div className="text-xs font-semibold text-rose-600 uppercase tracking-wider flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
            Muayene / Kasko Uyarı
          </div>
          <div className="text-2xl font-bold text-rose-700 mt-1">{kpis.expiringSoon} Araç</div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            id="fleet-search"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Plaka, marka, şoför veya birim ara..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Tüm Araç Türleri</option>
            {uniqueTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`flex-1 py-1 rounded-md font-medium transition-colors ${
              statusFilter === 'ALL' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Tümü
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('GOREVDE')}
            className={`flex-1 py-1 rounded-md font-medium transition-colors ${
              statusFilter === 'GOREVDE' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Görevde
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('GARAJDA')}
            className={`flex-1 py-1 rounded-md font-medium transition-colors ${
              statusFilter === 'GARAJDA' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Garajda
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('BAKIMDA')}
            className={`flex-1 py-1 rounded-md font-medium transition-colors ${
              statusFilter === 'BAKIMDA' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Bakımda
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('EXPIRING')}
            className={`flex-1 py-1 rounded-md font-medium transition-colors ${
              statusFilter === 'EXPIRING' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Uyarılar
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-slate-500">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
            <span>Araç filosu yükleniyor...</span>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            Filtrelere uygun araç veya iş makinesi bulunamadı.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[calc(100vh-270px)] overflow-y-auto scrollbar-thin">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                <tr>
                  <th className="px-4 py-3">Plaka / Kod</th>
                  <th className="px-4 py-3">Araç Türü</th>
                  <th className="px-4 py-3">Marka / Model & Yıl</th>
                  <th className="px-4 py-3">Zimmetli Şoför</th>
                  <th className="px-4 py-3">Güncel KM</th>
                  <th className="px-4 py-3">Bağlı Müdürlük</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3">Muayene / Kasko</th>
                  <th className="px-4 py-3 text-right">Eylemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredData.map((v) => {
                  const normStatus = normalizeFleetStatus(v.status);
                  const isGorevde = normStatus === 'GOREVDE';
                  const isGarajda = normStatus === 'GARAJDA';
                  const isBakimda = normStatus === 'BAKIMDA';

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                          {v.plateNumber}
                        </span>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">{v.vehicleCode}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-semibold border border-blue-200">
                          {v.vehicleType}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{v.brandModel}</div>
                        <div className="text-slate-500 text-[11px]">{v.modelYear} Model • {v.fuelType || 'Dizel'}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {v.assignedDriver || <span className="text-slate-400 italic">Atanmamış</span>}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {v.currentKm ? v.currentKm.toLocaleString('tr-TR') : 0} <span className="font-normal text-slate-500 text-[11px]">KM</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{v.departmentName || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            isGorevde
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : isGarajda
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : isBakimda
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {isGorevde ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          ) : isBakimda ? (
                            <Wrench className="w-3 h-3 text-amber-600" />
                          ) : (
                            <Clock className="w-3 h-3 text-blue-600" />
                          )}
                          {FLEET_STATUS_LABELS[normStatus] || v.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] font-mono space-y-1">
                        <div>
                          <span className="text-slate-400">Muayene: </span>
                          {(() => {
                            const diff = getDaysDiff(v.inspectionDate);
                            if (diff == null) return <span className="text-slate-400">—</span>;
                            if (diff <= 0) {
                              return <span className="inline-flex items-center px-1.5 py-0.5 rounded font-bold bg-rose-100 text-rose-800">Geçti!</span>;
                            }
                            if (diff <= 30) {
                              return <span className="inline-flex items-center px-1.5 py-0.5 rounded font-bold bg-amber-100 text-amber-800">{diff}g kaldı</span>;
                            }
                            return <span className="text-slate-700">{v.inspectionDate}</span>;
                          })()}
                        </div>
                        <div>
                          <span className="text-slate-400">Kasko: </span>
                          {(() => {
                            const diff = getDaysDiff(v.kaskoDate);
                            if (diff == null) return <span className="text-slate-400">—</span>;
                            if (diff <= 0) {
                              return <span className="inline-flex items-center px-1.5 py-0.5 rounded font-bold bg-rose-100 text-rose-800">Bitti!</span>;
                            }
                            if (diff <= 30) {
                              return <span className="inline-flex items-center px-1.5 py-0.5 rounded font-bold bg-amber-100 text-amber-800">{diff}g kaldı</span>;
                            }
                            return <span className="text-slate-700">{v.kaskoDate}</span>;
                          })()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canWrite && (
                          <button
                            type="button"
                            data-update-fleet-id={v.id}
                            onClick={() => {
                              setSelectedVehicle(v);
                              setIsModalOpen(true);
                            }}
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                            title="KM & Durum Güncelle"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      ) : (
        <div className="space-y-5">
          {/* Operations KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="p-4 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-blue-600 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase">Toplam Yakıt Tüketimi</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {opLogs.reduce((s, o) => s + (o.fuelLiters || 0), 0).toLocaleString('tr-TR')} Lt
              </div>
            </div>
            <div className="p-4 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase">Operasyon / Yakıt / Hasar Tutarı</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {formatCurrency(opLogs.reduce((s, o) => s + (o.costAmount || 0), 0))}
              </div>
            </div>
            <div className="p-4 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-500 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase">Ortalama Lastik Ömrü</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">
                %{opLogs.length ? Math.round(opLogs.reduce((s, o) => s + (o.tireLifePercent || 80), 0) / opLogs.length) : 85}
              </div>
            </div>
            <div className="p-4 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-teal-600 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase">GPS Telemetri Kaydı</div>
              <div className="text-2xl font-bold text-teal-700 mt-1">
                {opLogs.filter((o) => o.gpsLat && o.gpsLng).length} Konum
              </div>
            </div>
          </div>

          {/* Operations Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder="Plaka, sürücü, görev güzergahı veya tutanak ara..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: 'ALL', label: 'Tümü' },
                { id: 'YAKIT', label: 'Yakıt Alımı' },
                { id: 'GOREV', label: 'Görev Kağıdı' },
                { id: 'KAZA_HASAR', label: 'Kaza / Hasar' },
                { id: 'LASTIK_BAKIM', label: 'Lastik & Ömür' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setOpTypeFilter(t.id)}
                  className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors ${
                    opTypeFilter === t.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Operations Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {isOpLoading ? (
              <div className="p-10 text-center text-slate-500 text-xs">Filo operasyon kayıtları yükleniyor...</div>
            ) : filteredOps.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-xs">Eşleşen operasyon kaydı bulunamadı.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Tarih</th>
                      <th className="px-4 py-3">Plaka</th>
                      <th className="px-4 py-3">İşlem Türü</th>
                      <th className="px-4 py-3">Sürücü / Operatör</th>
                      <th className="px-4 py-3">KM Sayacı</th>
                      <th className="px-4 py-3">Yakıt / Maliyet</th>
                      <th className="px-4 py-3">Görev Güzergahı & Açıklama</th>
                      <th className="px-4 py-3">Lastik Ömrü</th>
                      <th className="px-4 py-3 text-right">GPS Konum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOps.map((op) => (
                      <tr key={op.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">{op.logDate}</td>
                        <td className="px-4 py-3">
                          <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                            {op.plateNumber}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                              op.logType === 'YAKIT'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : op.logType === 'GOREV'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : op.logType === 'KAZA_HASAR'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            {op.logType}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{op.driverName}</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          {op.kmReading?.toLocaleString('tr-TR')} KM
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {op.fuelLiters > 0 && (
                            <div className="text-amber-700 font-bold">{op.fuelLiters} Lt</div>
                          )}
                          <div className="text-slate-800 font-semibold">{formatCurrency(op.costAmount || 0)}</div>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="font-medium text-slate-800 truncate">{op.routeOrMission || '—'}</div>
                          {op.notes && <div className="text-[11px] text-slate-500 truncate">{op.notes}</div>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                              <div
                                className={`h-full ${
                                  op.tireLifePercent < 40
                                    ? 'bg-rose-500'
                                    : op.tireLifePercent < 65
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, op.tireLifePercent || 0))}%` }}
                              />
                            </div>
                            <span className="font-mono font-bold text-[11px]">%{op.tireLifePercent}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {op.gpsLat && op.gpsLng ? (
                            <a
                              href={`https://www.openstreetmap.org/?mlat=${op.gpsLat}&mlon=${op.gpsLng}#map=15/${op.gpsLat}/${op.gpsLng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 font-semibold text-[11px]"
                            >
                              <MapPin className="w-3 h-3" />
                              GPS İzle
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal */}
      <FleetStatusModal
        vehicle={selectedVehicle}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedVehicle(null);
        }}
        onSuccess={() => refetch()}
      />

      {/* New Fleet Operation Modal */}
      <Modal
        isOpen={isOpModalOpen}
        onClose={() => setIsOpModalOpen(false)}
        title="Filo Yakıt, Görev Kağıdı, Kaza & Lastik Kaydı"
        subtitle="Girilen KM bilgisi aracın güncel kilometre sayacına otomatik işlenir"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateOp} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Araç Plakası</label>
              <select
                value={opForm.plateNumber}
                onChange={(e) => {
                  const v = vehicles.find((x) => x.plateNumber === e.target.value);
                  setOpForm((prev) => ({
                    ...prev,
                    plateNumber: e.target.value,
                    driverName: v?.assignedDriver || prev.driverName,
                    kmReading: v?.currentKm || prev.kmReading,
                  }));
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.plateNumber}>
                    {v.plateNumber} — {v.brandModel}
                  </option>
                ))}
                {vehicles.length === 0 && <option value="41 GBZ 001">41 GBZ 001</option>}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Kayıt Türü</label>
              <select
                value={opForm.logType}
                onChange={(e) => setOpForm((p) => ({ ...p, logType: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold"
              >
                <option value="YAKIT">Yakıt Alımı (Taşıt Tanıma / İstasyon)</option>
                <option value="GOREV">Resmi Görev Kağıdı & Saha Çıkışı</option>
                <option value="KAZA_HASAR">Kaza / Hasar / Tramer Tutanağı</option>
                <option value="LASTIK_BAKIM">Lastik Değişimi & Diş Ömrü Kontrolü</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Sürücü / Operatör Adı</label>
              <input
                type="text"
                required
                value={opForm.driverName}
                onChange={(e) => setOpForm((p) => ({ ...p, driverName: e.target.value }))}
                placeholder="Ad Soyad"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-blue-600" /> Güncel KM Sayacı
              </label>
              <input
                type="number"
                min={0}
                required
                value={opForm.kmReading}
                onChange={(e) => setOpForm((p) => ({ ...p, kmReading: Number(e.target.value) }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Yakıt Miktarı (Litre)</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={opForm.fuelLiters}
                onChange={(e) => setOpForm((p) => ({ ...p, fuelLiters: Number(e.target.value) }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Toplam Tutar / Maliyet (TL)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={opForm.costAmount}
                onChange={(e) => setOpForm((p) => ({ ...p, costAmount: Number(e.target.value) }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-slate-500" /> Görev Güzergahı / İstasyon
              </label>
              <input
                type="text"
                value={opForm.routeOrMission}
                onChange={(e) => setOpForm((p) => ({ ...p, routeOrMission: e.target.value }))}
                placeholder="Örn: Gebze Garaj → Beylikbağı Saha Denetimi"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Lastik Diş Ömrü (%)</label>
              <input
                type="number"
                min={5}
                max={100}
                value={opForm.tireLifePercent}
                onChange={(e) => setOpForm((p) => ({ ...p, tireLifePercent: Number(e.target.value) }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Tutanak / Açıklama Notu</label>
            <textarea
              rows={2}
              value={opForm.notes}
              onChange={(e) => setOpForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Görev kağıdı no, yakıt fiş no veya hasar detayı..."
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsOpModalOpen(false)}
              className="px-4 py-2 font-semibold text-slate-600 bg-slate-100 rounded-xl"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
            >
              Operasyon Kaydını İşle
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
