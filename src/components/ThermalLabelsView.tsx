import { useEffect, useMemo, useState } from 'react';
import { Layers, Printer } from 'lucide-react';
import {
  APPROVED_WARDS,
  type FormularyDrug,
  type PatientInfo,
  type SavedPatientRecord,
  type StickerSize,
  type ThermalSticker,
  type UILang,
} from '../types/pharmacy';
import { buildThermalStickers, computePatientRegimen } from '../utils/calculations';
import { isPatientDischarged } from '../utils/patientLifecycle';

interface ThermalLabelsViewProps {
  stickers: ThermalSticker[];
  sharedPatients: SavedPatientRecord[];
  formulary: FormularyDrug[];
  hasActivePatient?: boolean;
  activePatientId?: string | null;
  shiftDate: string;
  stickerSize: StickerSize;
  lang: UILang;
  onStickerSizeChange: (sz: StickerSize) => void;
  onGoToAutoFill: () => void;
}

type PrintScope = 'patient' | 'ward' | 'all';

export function ThermalLabelsView({
  stickers,
  sharedPatients,
  formulary,
  hasActivePatient = true,
  activePatientId = null,
  shiftDate,
  stickerSize,
  lang,
  onStickerSizeChange,
  onGoToAutoFill,
}: ThermalLabelsViewProps) {
  const isAr = lang === 'ar';
  const activePatients = useMemo(
    () => sharedPatients.filter((p) => !isPatientDischarged(p)),
    [sharedPatients]
  );

  const [printScope, setPrintScope] = useState<PrintScope>(
    hasActivePatient ? 'patient' : 'all'
  );
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    activePatientId || activePatients[0]?.id || ''
  );
  const [selectedWard, setSelectedWard] = useState<string>('PICU');
  const [shiftOnlyForAll, setShiftOnlyForAll] = useState<boolean>(true);
  const [singlePrintId, setSinglePrintId] = useState<string | null>(null);

  useEffect(() => {
    if (activePatientId) {
      setSelectedPatientId(activePatientId);
    } else if (!selectedPatientId && activePatients.length > 0) {
      setSelectedPatientId(activePatients[0].id);
    }
  }, [activePatientId, activePatients, selectedPatientId]);

  const stickerDimensionStyle = useMemo(() => {
    if (stickerSize === '50x30') return { width: '50mm', minHeight: '30mm' };
    if (stickerSize === '70x40') return { width: '70mm', minHeight: '40mm' };
    return { width: '60mm', minHeight: '40mm' };
  }, [stickerSize]);

  const scopedStickers = useMemo(() => {
    if (printScope === 'patient') {
      if (hasActivePatient && selectedPatientId === activePatientId) {
        return stickers;
      }
      const target = activePatients.find((p) => p.id === selectedPatientId);
      if (!target) return [];
      const pInfo: PatientInfo = {
        fullName: target.patient_name,
        mrn: target.mrn,
        ward: target.ward,
        weightKg: target.weight_kg,
        baseDate: target.base_date,
        defaultStartTime: target.default_start_time,
      };
      const computed = computePatientRegimen(target.regimen || [], formulary, pInfo);
      return buildThermalStickers(computed, pInfo, 'generic');
    }

    const targets =
      printScope === 'ward'
        ? activePatients.filter(
            (p) => (p.ward || '').toLowerCase() === selectedWard.toLowerCase()
          )
        : shiftOnlyForAll
          ? activePatients.filter((p) => p.base_date === shiftDate)
          : activePatients;

    const all: ThermalSticker[] = [];
    for (const rec of targets) {
      const pInfo: PatientInfo = {
        fullName: rec.patient_name,
        mrn: rec.mrn,
        ward: rec.ward,
        weightKg: rec.weight_kg,
        baseDate: rec.base_date,
        defaultStartTime: rec.default_start_time,
      };
      const computed = computePatientRegimen(rec.regimen || [], formulary, pInfo);
      all.push(...buildThermalStickers(computed, pInfo, 'generic'));
    }
    return all;
  }, [
    printScope,
    hasActivePatient,
    selectedPatientId,
    activePatientId,
    stickers,
    activePatients,
    selectedWard,
    shiftOnlyForAll,
    shiftDate,
    formulary,
  ]);

  const displayedStickers = useMemo(() => {
    if (!singlePrintId) return scopedStickers;
    return scopedStickers.filter((s) => s.stickerId === singlePrintId);
  }, [scopedStickers, singlePrintId]);

  const handlePrintAll = () => {
    setSinglePrintId(null);
    setTimeout(() => window.print(), 40);
  };

  const handlePrintSingle = (stickerId: string) => {
    setSinglePrintId(stickerId);
    setTimeout(() => {
      window.print();
      setTimeout(() => setSinglePrintId(null), 200);
    }, 40);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-[0_2px_16px_rgba(15,23,42,0.03)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Printer className="w-5 h-5 text-sky-700" />
              <span>
                {isAr
                  ? `استوديو طباعة الملصقات (${scopedStickers.length})`
                  : `Label Print Studio (${scopedStickers.length} Labels)`}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? 'ترتيب رأسي جاهز للطابعة الحرارية (ملصق فوق ملصق) — بالمادة الفعالة فقط'
                : 'Vertical roll-printer layout (one label per cut) — Active Ingredient only'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Print Scope Selector */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
              {(
                [
                  { id: 'patient' as PrintScope, label: isAr ? 'مريض محدد' : 'Specific Patient' },
                  { id: 'ward' as PrintScope, label: isAr ? 'قسم كامل' : 'Full Ward' },
                  {
                    id: 'all' as PrintScope,
                    label: isAr ? 'كل مرضى الوردية' : 'All Shift Patients',
                  },
                ] as Array<{ id: PrintScope; label: string }>
              ).map((sc) => (
                <button
                  key={sc.id}
                  onClick={() => {
                    setPrintScope(sc.id);
                    setSinglePrintId(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                    printScope === sc.id
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>

            {printScope === 'patient' && (
              <select
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none max-w-[220px]"
              >
                {activePatients.length === 0 ? (
                  <option value="">
                    {isAr ? 'لا يوجد مرضى نشطون' : 'No active patients'}
                  </option>
                ) : (
                  activePatients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.patient_name} ({p.ward || 'General'})
                    </option>
                  ))
                )}
              </select>
            )}

            {printScope === 'ward' && (
              <select
                value={selectedWard}
                onChange={(e) => setSelectedWard(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none"
              >
                {APPROVED_WARDS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            )}

            {printScope === 'all' && (
              <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shiftOnlyForAll}
                  onChange={(e) => setShiftOnlyForAll(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600"
                />
                <span>
                  {shiftOnlyForAll
                    ? isAr
                      ? `وردية ${shiftDate} فقط`
                      : `Shift ${shiftDate} only`
                    : isAr
                      ? 'كل النشطين'
                      : 'All Active'}
                </span>
              </label>
            )}

            {/* Sticker Roll Size Selector */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
              <Layers className="w-3.5 h-3.5 text-slate-500 ml-1.5" />
              {(['50x30', '60x40', '70x40'] as StickerSize[]).map((sz) => (
                <button
                  key={sz}
                  onClick={() => onStickerSizeChange(sz)}
                  className={`px-2.5 py-1 rounded-lg font-mono font-bold transition-colors cursor-pointer ${
                    stickerSize === sz
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  {sz}mm
                </button>
              ))}
            </div>

            <button
              onClick={handlePrintAll}
              disabled={scopedStickers.length === 0}
              className="px-5 py-2.5 rounded-xl text-sm font-extrabold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white shadow-sm flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-sky-400" />
              <span>
                {isAr
                  ? `طباعة الكل (${scopedStickers.length})`
                  : `Print All (${scopedStickers.length})`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {scopedStickers.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
          <p className="text-slate-500 font-semibold mb-3 text-sm">
            {isAr
              ? 'لا توجد ملصقات لهذا النطاق بعد.'
              : 'No labels generated for this scope yet.'}
          </p>
          <button
            onClick={onGoToAutoFill}
            className="px-4 py-2 bg-sky-600 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            {isAr ? 'إضافة أدوية' : 'Select Medications'}
          </button>
        </div>
      ) : (
        <div
          id="thermal-print-sheet"
          dir="ltr"
          className="flex flex-col items-center gap-4 max-w-xl mx-auto"
        >
          {displayedStickers.map((sticker) => (
            <div key={sticker.stickerId} className="flex items-center gap-3">
              <div
                style={stickerDimensionStyle}
                className="thermal-sticker-card border-2 border-slate-900 bg-white text-black font-sans px-3 py-2 shadow-2xs flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-xs font-bold tracking-tight leading-none">
                  <span dir="auto">{sticker.ward}</span>
                  <span className="font-mono tabular-nums font-extrabold">
                    {sticker.mrn}
                  </span>
                </div>

                <div
                  dir="rtl"
                  className="text-center font-bold text-sm leading-tight mt-1 truncate"
                >
                  {sticker.patientName}
                </div>

                <div className="text-center font-extrabold text-base sm:text-lg tracking-tight leading-tight mt-0.5">
                  {sticker.highAlert && (
                    <span className="inline-block border border-black px-1 text-[10px] mr-1 align-middle">
                      HIGH-ALERT
                    </span>
                  )}
                  {sticker.drugDisplayName} {sticker.finalVolumeMl} ml
                </div>

                <div className="text-center font-semibold text-xs sm:text-sm leading-tight">
                  {sticker.route} ({sticker.finalConcMgMl} {sticker.doseUnit}/ml)
                </div>

                <div className="flex items-center justify-between text-[11px] sm:text-xs font-bold pt-1 mt-0.5 font-mono tabular-nums">
                  <span>{sticker.timeStr}</span>
                  <span>
                    {sticker.doseMgPerKg} {sticker.doseUnit}/kg
                  </span>
                  <span>{sticker.dateStr}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handlePrintSingle(sticker.stickerId)}
                className="no-print-label px-3 py-2 rounded-xl bg-white hover:bg-sky-50 text-slate-700 hover:text-sky-800 border border-slate-200 text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
                title={isAr ? 'طباعة هذا الملصق فقط' : 'Print this single label'}
              >
                <Printer className="w-3.5 h-3.5 text-sky-600" />
                <span>{isAr ? 'طباعة منفردة' : 'Print 1'}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
