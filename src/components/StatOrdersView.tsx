import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Cloud, Loader2, Printer, Truck, Zap } from 'lucide-react';
import type {
  ComputedRegimenItem,
  FormularyDrug,
  PatientInfo,
  SavedPatientRecord,
  StatOrderStatus,
  ThermalSticker,
  UILang,
} from '../types/pharmacy';
import { buildThermalStickers, computePatientRegimen } from '../utils/calculations';
import { isPatientDischarged } from '../utils/patientLifecycle';
import { PrintPortal } from './PrintPortal';

interface StatOrderRow {
  key: string;
  patientRecord: SavedPatientRecord;
  item: ComputedRegimenItem;
  sticker: ThermalSticker | null;
  orderedAtMs: number;
}

interface StatOrdersViewProps {
  patients: SavedPatientRecord[];
  formulary: FormularyDrug[];
  lang: UILang;
  onOpenPatient: (record: SavedPatientRecord) => void;
  onUpdateStatStatus: (
    patientRecord: SavedPatientRecord,
    regimenId: string,
    nextStatus: StatOrderStatus
  ) => Promise<void>;
}

function parseOrderTimestampMs(rec: SavedPatientRecord, startTime?: string): number {
  if (rec.base_date && startTime) {
    const iso = `${rec.base_date}T${startTime}:00`;
    const parsed = Date.parse(iso);
    if (Number.isFinite(parsed)) return parsed;
  }
  const fallback = Date.parse(rec.updated_at);
  return Number.isFinite(fallback) ? fallback : Date.now();
}

function formatWaitDuration(orderedAtMs: number, nowMs: number, isAr: boolean): string {
  const diffMins = Math.max(0, Math.floor((nowMs - orderedAtMs) / 60000));
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  if (isAr) {
    return hrs > 0 ? `منذ ${hrs}س ${mins}د` : `منذ ${mins}د`;
  }
  return hrs > 0 ? `waiting ${hrs}h ${mins}m` : `waiting ${mins}m`;
}

export function StatOrdersView({
  patients,
  formulary,
  lang,
  onOpenPatient,
  onUpdateStatStatus,
}: StatOrdersViewProps) {
  const isAr = lang === 'ar';
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [statusFilter, setStatusFilter] = useState<'All' | StatOrderStatus>('All');
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [printSticker, setPrintSticker] = useState<ThermalSticker | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const statOrders = useMemo<StatOrderRow[]>(() => {
    const rows: StatOrderRow[] = [];
    for (const rec of patients) {
      if (isPatientDischarged(rec)) continue;
      const statItems = (rec.regimen || []).filter((r) => r.frequency === 'Stat');
      if (statItems.length === 0) continue;

      const pInfo: PatientInfo = {
        fullName: rec.patient_name,
        mrn: rec.mrn,
        ward: rec.ward,
        weightKg: rec.weight_kg,
        baseDate: rec.base_date,
        defaultStartTime: rec.default_start_time,
      };
      const computed = computePatientRegimen(statItems, formulary, pInfo);
      for (const item of computed) {
        const stickers = buildThermalStickers([item], pInfo, 'generic');
        rows.push({
          key: `${rec.id}_${item.regimenId}`,
          patientRecord: rec,
          item,
          sticker: stickers[0] ?? null,
          orderedAtMs: parseOrderTimestampMs(
            rec,
            item.startTime || rec.default_start_time
          ),
        });
      }
    }
    return rows.sort((a, b) => a.orderedAtMs - b.orderedAtMs);
  }, [patients, formulary]);

  const setOrderStatus = async (row: StatOrderRow, next: StatOrderStatus) => {
    setUpdatingKey(row.key);
    await onUpdateStatStatus(row.patientRecord, row.item.regimenId, next);
    setUpdatingKey(null);
  };

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'All') return statOrders;
    return statOrders.filter(
      (row) => (row.item.statStatus || 'Open') === statusFilter
    );
  }, [statOrders, statusFilter]);

  const handlePrintStatLabel = (sticker: ThermalSticker | null) => {
    if (!sticker) return;
    setPrintSticker(sticker);
    setTimeout(() => {
      window.print();
      setTimeout(() => setPrintSticker(null), 400);
    }, 50);
  };

  return (
    <div className="space-y-4">
      <style>{`
        @media print {
          :root {
            --thermal-page-width: 50mm;
            --thermal-page-height: 25mm;
          }
          @page {
            size: 50mm 25mm;
            margin: 0 !important;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {isAr
                ? `متابعة أوامر الطوارئ (STAT Orders: ${statOrders.length})`
                : `STAT Orders Queue (${statOrders.length})`}
            </h3>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>
                {isAr
                  ? 'مزامنة سحابية لحظية — يتابعها جميع صيادلة الوردية'
                  : 'Live cloud-synced across all shift pharmacists with live wait tracker'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
          {(['All', 'Open', 'Prepared', 'Delivered'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center text-sm font-semibold text-slate-500">
          {isAr
            ? 'لا توجد أوامر STAT مطابقة حالياً في هذا القسم.'
            : 'No matching STAT orders in the active queue.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((row) => {
            const status: StatOrderStatus = row.item.statStatus || 'Open';
            const isUpdating = updatingKey === row.key;
            const waitLabel = formatWaitDuration(row.orderedAtMs, nowMs, isAr);

            return (
              <div
                key={row.key}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white uppercase">
                      STAT
                    </span>
                    <span className="text-sm font-black text-slate-900">
                      {row.item.genericName}
                    </span>
                    <span className="font-mono text-xs font-extrabold text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 px-2 py-0.5 rounded-lg">
                      {row.item.finalDoseMg} {row.item.doseUnit} ({row.item.finalVolumeMl} mL)
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 px-2 py-0.5 rounded-full font-mono">
                      <Clock className="w-3 h-3" />
                      {waitLabel}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-800" dir="auto">
                      {row.patientRecord.patient_name}
                    </span>
                    <span>•</span>
                    <span className="font-mono">{row.patientRecord.ward || 'PICU'}</span>
                    <span>•</span>
                    <span className="font-mono">MRN: {row.patientRecord.mrn || '—'}</span>
                    <span>•</span>
                    <span>{row.item.route}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-[11px] font-bold">
                    {isUpdating && (
                      <Loader2 className="w-3.5 h-3.5 text-sky-600 animate-spin mx-1.5" />
                    )}
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => setOrderStatus(row, 'Open')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer disabled:opacity-50 ${
                        status === 'Open' ? 'bg-rose-600 text-white' : 'text-slate-600'
                      }`}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => setOrderStatus(row, 'Prepared')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 ${
                        status === 'Prepared' ? 'bg-amber-500 text-white' : 'text-slate-600'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Prepared
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => setOrderStatus(row, 'Delivered')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 ${
                        status === 'Delivered' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                      }`}
                    >
                      <Truck className="w-3 h-3" />
                      Delivered
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePrintStatLabel(row.sticker)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-sky-400" />
                    <span>{isAr ? 'طباعة STAT' : 'Print STAT'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenPatient(row.patientRecord)}
                    className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800/70 text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'فتح الشيت' : 'Open Sheet'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {printSticker && (
        <PrintPortal>
          <div className="medication-label-card font-sans bg-white text-black">
            <div
              className="flex items-center justify-between font-bold leading-none"
              style={{ fontSize: '6.2pt' }}
            >
              <span dir="auto" className="truncate max-w-[58%]">
                {printSticker.ward}
              </span>
              <span className="font-mono font-extrabold">{printSticker.mrn}</span>
            </div>
            <div
              dir="auto"
              className="text-center font-bold leading-tight truncate"
              style={{ fontSize: '7pt' }}
            >
              {printSticker.patientName}
            </div>
            <div
              className="text-center font-extrabold leading-tight truncate"
              style={{ fontSize: '7.8pt' }}
            >
              <span
                className="inline-block border border-black px-0.5 mr-1 align-middle"
                style={{ fontSize: '5.5pt' }}
              >
                STAT
              </span>
              {printSticker.drugDisplayName} {printSticker.finalVolumeMl} ml
            </div>
            <div
              className="text-center font-semibold leading-none truncate"
              style={{ fontSize: '6.2pt' }}
            >
              {printSticker.route} ({printSticker.finalConcMgMl} {printSticker.doseUnit}/ml)
            </div>
            <div
              className="flex items-center justify-between font-bold font-mono leading-none"
              style={{ fontSize: '6.2pt' }}
            >
              <span>{printSticker.timeStr}</span>
              <span>
                {printSticker.doseMgPerKg} {printSticker.doseUnit}/kg
              </span>
              <span>{printSticker.dateStr}</span>
            </div>
          </div>
        </PrintPortal>
      )}
    </div>
  );
}
