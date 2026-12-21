import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, Clock, Droplets, Gauge, Printer, X } from 'lucide-react';
import type { PatientInfo } from '../types/pharmacy';
import { calculateSyringePumpRate, type PumpRateUnit } from '../utils/clinicalSafety';
import { PrintPortal } from './PrintPortal';

interface InfusionPumpModalProps {
  isOpen: boolean;
  patient: PatientInfo;
  initialDrugName?: string | null;
  onClose: () => void;
}

interface PumpPreset {
  id: string;
  name: string;
  amount: number;
  amountUnit: 'mg' | 'mcg' | 'Units';
  totalMl: number;
  defaultRate: number;
  rateUnit: PumpRateUnit;
  diluent: string;
}

const ICU_PUMP_PRESETS: PumpPreset[] = [
  {
    id: 'norepi',
    name: 'Norepinephrine',
    amount: 1,
    amountUnit: 'mg',
    totalMl: 50,
    defaultRate: 0.1,
    rateUnit: 'mcg/kg/min',
    diluent: 'D5W / D5NS',
  },
  {
    id: 'epi',
    name: 'Epinephrine',
    amount: 1,
    amountUnit: 'mg',
    totalMl: 50,
    defaultRate: 0.05,
    rateUnit: 'mcg/kg/min',
    diluent: 'D5W / NS',
  },
  {
    id: 'dopamine',
    name: 'Dopamine',
    amount: 200,
    amountUnit: 'mg',
    totalMl: 50,
    defaultRate: 10,
    rateUnit: 'mcg/kg/min',
    diluent: 'NS / D5W',
  },
  {
    id: 'dobutamine',
    name: 'Dobutamine',
    amount: 250,
    amountUnit: 'mg',
    totalMl: 50,
    defaultRate: 10,
    rateUnit: 'mcg/kg/min',
    diluent: 'NS / D5W',
  },
  {
    id: 'milrinone',
    name: 'Milrinone',
    amount: 10,
    amountUnit: 'mg',
    totalMl: 50,
    defaultRate: 0.5,
    rateUnit: 'mcg/kg/min',
    diluent: 'NS / D5W',
  },
  {
    id: 'fentanyl',
    name: 'Fentanyl',
    amount: 500,
    amountUnit: 'mcg',
    totalMl: 50,
    defaultRate: 1,
    rateUnit: 'mcg/kg/hr',
    diluent: 'NS / D5W',
  },
  {
    id: 'midazolam',
    name: 'Midazolam',
    amount: 5,
    amountUnit: 'mg',
    totalMl: 50,
    defaultRate: 60,
    rateUnit: 'mcg/kg/hr',
    diluent: 'NS / D5W',
  },
  {
    id: 'precedex',
    name: 'Dexmedetomidine',
    amount: 200,
    amountUnit: 'mcg',
    totalMl: 50,
    defaultRate: 0.5,
    rateUnit: 'mcg/kg/hr',
    diluent: '0.9% NS',
  },
  {
    id: 'insulin',
    name: 'Regular Insulin',
    amount: 50,
    amountUnit: 'Units',
    totalMl: 50,
    defaultRate: 0.1,
    rateUnit: 'Units/kg/hr',
    diluent: '0.9% NS',
  },
];

export function InfusionPumpModal({
  isOpen,
  patient,
  initialDrugName,
  onClose,
}: InfusionPumpModalProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('norepi');
  const [drugName, setDrugName] = useState<string>('Norepinephrine');
  const [drugAmount, setDrugAmount] = useState<number>(1);
  const [amountUnit, setAmountUnit] = useState<'mg' | 'mcg' | 'Units'>('mg');
  const [syringeTotalMl, setSyringeTotalMl] = useState<number>(50);
  const [desiredRate, setDesiredRate] = useState<number>(0.1);
  const [rateUnit, setRateUnit] = useState<PumpRateUnit>('mcg/kg/min');

  useEffect(() => {
    if (!isOpen || !initialDrugName) return;
    const q = initialDrugName.toLowerCase();
    const matched = ICU_PUMP_PRESETS.find(
      (p) => p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase().split(' ')[0])
    );
    if (matched) {
      setSelectedPresetId(matched.id);
      setDrugName(matched.name);
      setDrugAmount(matched.amount);
      setAmountUnit(matched.amountUnit);
      setSyringeTotalMl(matched.totalMl);
      setDesiredRate(matched.defaultRate);
      setRateUnit(matched.rateUnit);
    } else {
      setSelectedPresetId('custom');
      setDrugName(initialDrugName);
    }
  }, [isOpen, initialDrugName]);

  const activePreset = ICU_PUMP_PRESETS.find((p) => p.id === selectedPresetId);

  const applyPreset = (preset: PumpPreset) => {
    setSelectedPresetId(preset.id);
    setDrugName(preset.name);
    setDrugAmount(preset.amount);
    setAmountUnit(preset.amountUnit);
    setSyringeTotalMl(preset.totalMl);
    setDesiredRate(preset.defaultRate);
    setRateUnit(preset.rateUnit);
  };

  const result = useMemo(
    () =>
      calculateSyringePumpRate({
        weightKg: patient.weightKg,
        drugAmountInSyringe: drugAmount,
        drugAmountUnit: amountUnit,
        syringeTotalMl,
        desiredDoseRate: desiredRate,
        rateUnit,
      }),
    [patient.weightKg, drugAmount, amountUnit, syringeTotalMl, desiredRate, rateUnit]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePrintPumpLabel = () => {
    window.print();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-2xl w-full overflow-hidden animate-scale-in max-h-[92vh] overflow-y-auto text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-sky-950 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bg-sky-500/20 border border-sky-400/30 p-2 rounded-xl">
              <Gauge className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                Syringe Pump Calculator (mL/hr)
              </h3>
              <p className="text-[11px] text-slate-300" dir="rtl">
                حاسبة معدل المضخة الوريدية المستمرة لوزن المريض الحالي ({patient.weightKg} كجم)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Quick ICU Presets */}
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase mb-2">
              Quick ICU / Cath Presets
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ICU_PUMP_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedPresetId === p.id
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {/* Norepinephrine Pediatric / Adult Dilution Selector */}
          {(selectedPresetId === 'norepi' ||
            drugName.toLowerCase().includes('norepinephrine')) && (
            <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-3 space-y-2">
              <div className="text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                Norepinephrine Dilution Standard
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'Peds: 1 mg / 50 mL (20 mcg/mL)',
                    amount: 1,
                    totalMl: 50,
                  },
                  {
                    label: 'Peds: 2 mg / 50 mL (40 mcg/mL)',
                    amount: 2,
                    totalMl: 50,
                  },
                  {
                    label: `Rule of 6: ${(0.3 * (Number(patient.weightKg) || 10)).toFixed(2)} mg / 50 mL`,
                    amount: Number((0.3 * (Number(patient.weightKg) || 10)).toFixed(2)),
                    totalMl: 50,
                  },
                  {
                    label: 'Adult: 4 mg / 50 mL (80 mcg/mL)',
                    amount: 4,
                    totalMl: 50,
                  },
                ].map((opt) => {
                  const isActive =
                    Math.abs(drugAmount - opt.amount) < 0.01 &&
                    syringeTotalMl === opt.totalMl;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        setDrugAmount(opt.amount);
                        setAmountUnit('mg');
                        setSyringeTotalMl(opt.totalMl);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Midazolam Pediatric / Adult Dilution Selector */}
          {(selectedPresetId === 'midazolam' ||
            drugName.toLowerCase().includes('midazolam')) && (
            <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-3 space-y-2">
              <div className="text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                Midazolam Dilution Standard
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'Peds: 5 mg / 50 mL (100 mcg/mL)',
                    amount: 5,
                    totalMl: 50,
                  },
                  {
                    label: 'Peds: 15 mg / 50 mL (300 mcg/mL)',
                    amount: 15,
                    totalMl: 50,
                  },
                  {
                    label: `Rule of 6: ${(1.5 * (Number(patient.weightKg) || 10)).toFixed(1)} mg / 50 mL`,
                    amount: Number((1.5 * (Number(patient.weightKg) || 10)).toFixed(1)),
                    totalMl: 50,
                  },
                  {
                    label: 'Adult/Conc: 50 mg / 50 mL (1 mg/mL)',
                    amount: 50,
                    totalMl: 50,
                  },
                ].map((opt) => {
                  const isActive =
                    Math.abs(drugAmount - opt.amount) < 0.05 &&
                    syringeTotalMl === opt.totalMl;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        setDrugAmount(opt.amount);
                        setAmountUnit('mg');
                        setSyringeTotalMl(opt.totalMl);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Inputs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Drug in Syringe
              </label>
              <div className="flex gap-1">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={drugAmount}
                  onChange={(e) => setDrugAmount(Number(e.target.value) || 0)}
                  className="w-full p-2 text-sm font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl"
                />
                <select
                  value={amountUnit}
                  onChange={(e) =>
                    setAmountUnit(e.target.value as 'mg' | 'mcg' | 'Units')
                  }
                  className="p-2 text-xs font-bold bg-slate-100 border border-slate-300 rounded-xl"
                >
                  <option value="mg">mg</option>
                  <option value="mcg">mcg</option>
                  <option value="Units">Units</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Total Syringe Vol (mL)
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={syringeTotalMl}
                onChange={(e) => setSyringeTotalMl(Number(e.target.value) || 50)}
                className="w-full p-2 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-xl outline-none focus:border-sky-500"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[11px] font-bold text-sky-800 dark:text-sky-300 mb-1">
                Target Dose Rate
              </label>
              <div className="flex gap-1">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={desiredRate}
                  onChange={(e) => setDesiredRate(Number(e.target.value) || 0)}
                  className="w-full p-2 text-sm font-mono font-black bg-sky-50 dark:bg-slate-900 border-2 border-sky-600 dark:border-sky-500 text-sky-950 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 rounded-xl outline-none"
                />
                <select
                  value={rateUnit}
                  onChange={(e) => setRateUnit(e.target.value as PumpRateUnit)}
                  className="p-2 text-xs font-bold bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-xl outline-none"
                >
                  <option value="mcg/kg/min">mcg/kg/min</option>
                  <option value="mcg/kg/hr">mcg/kg/hr</option>
                  <option value="mg/kg/hr">mg/kg/hr</option>
                  <option value="Units/kg/hr">Units/kg/hr</option>
                </select>
              </div>
            </div>
          </div>

          {/* Hero Output */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-gradient-to-br from-sky-600 to-sky-700 text-white rounded-2xl p-4 text-center shadow-md">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-100 flex items-center justify-center gap-1">
                <Activity className="w-3.5 h-3.5" />
                <span>Pump Rate</span>
              </div>
              <div className="text-3xl font-black font-mono tabular-nums mt-1">
                {result.rateMlPerHr}
              </div>
              <div className="text-xs font-extrabold text-sky-100">mL / hr</div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-center">
              <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center justify-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-indigo-600" />
                <span>Syringe Conc.</span>
              </div>
              <div className="text-xl font-black font-mono text-slate-900 tabular-nums mt-1">
                {result.syringeConcPerMl}
              </div>
              <div className="text-xs font-bold text-indigo-700">
                {result.concUnitLabel}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-center">
              <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center justify-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Syringe Duration</span>
              </div>
              <div className="text-xl font-black font-mono text-slate-900 tabular-nums mt-1">
                {result.syringeDurationHrs} hrs
              </div>
              <div className="text-xs font-semibold text-slate-500 font-mono">
                {result.dailyVolumeMl} mL / 24h
              </div>
            </div>
          </div>

          {/* Dedicated Printable Pump Label Preview */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <style>{`
              @media print {
                :root {
                  --thermal-page-width: 60mm;
                  --thermal-page-height: 40mm;
                }
                @page {
                  size: 60mm 40mm;
                  margin: 0 !important;
                }
              }
            `}</style>
            <div className="flex flex-col items-start">
              <div
                style={{ width: '60mm', height: '40mm' }}
                className="border-2 border-black bg-white text-black font-sans px-3 py-2 flex flex-col justify-between overflow-hidden"
              >
                <div className="flex items-center justify-between text-xs font-bold leading-none">
                  <span>{patient.ward || 'ICU'}</span>
                  <span className="font-mono font-extrabold">{patient.mrn || '—'}</span>
                </div>
                <div dir="rtl" className="text-center font-bold text-sm leading-tight mt-1 truncate">
                  {patient.fullName || 'Patient Name'}
                </div>
                <div className="text-center font-extrabold text-sm leading-tight mt-0.5">
                  <span className="inline-block border border-black px-1 text-[9px] mr-1">
                    INFUSION
                  </span>
                  {drugName} — {result.rateMlPerHr} mL/hr
                </div>
                <div className="text-center font-semibold text-[11px] leading-tight">
                  {drugAmount} {amountUnit} in {syringeTotalMl} mL ({result.syringeConcPerMl}{' '}
                  {result.concUnitLabel})
                </div>
                <div className="flex items-center justify-between text-[10px] font-bold pt-1 font-mono">
                  <span>
                    {desiredRate} {rateUnit}
                  </span>
                  <span>{patient.weightKg} kg</span>
                </div>
              </div>
            </div>

            <PrintPortal>
              <div className="medication-label-card font-sans bg-white text-black">
                <div
                  className="flex items-center justify-between font-bold leading-none"
                  style={{ fontSize: '8pt' }}
                >
                  <span>{patient.ward || 'ICU'}</span>
                  <span className="font-mono font-extrabold">{patient.mrn || '—'}</span>
                </div>
                <div
                  dir="rtl"
                  className="text-center font-bold leading-tight truncate"
                  style={{ fontSize: '9.5pt' }}
                >
                  {patient.fullName || 'Patient Name'}
                </div>
                <div
                  className="text-center font-extrabold leading-tight"
                  style={{ fontSize: '9.5pt' }}
                >
                  <span
                    className="inline-block border border-black px-1 mr-1 align-middle"
                    style={{ fontSize: '6.5pt' }}
                  >
                    INFUSION
                  </span>
                  {drugName} — {result.rateMlPerHr} mL/hr
                </div>
                <div
                  className="text-center font-semibold leading-tight truncate"
                  style={{ fontSize: '7.5pt' }}
                >
                  {drugAmount} {amountUnit} in {syringeTotalMl} mL ({result.syringeConcPerMl}{' '}
                  {result.concUnitLabel})
                </div>
                <div
                  className="flex items-center justify-between font-bold font-mono leading-none"
                  style={{ fontSize: '7.5pt' }}
                >
                  <span>
                    {desiredRate} {rateUnit}
                  </span>
                  <span>{patient.weightKg} kg</span>
                </div>
              </div>
            </PrintPortal>

            <div className="space-y-2 text-right">
              {activePreset && (
                <div className="text-xs text-slate-500">
                  Diluent: <strong className="text-slate-800">{activePreset.diluent}</strong>
                </div>
              )}
              <button
                type="button"
                onClick={handlePrintPumpLabel}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <Printer className="w-4 h-4 text-sky-400" />
                <span>Print Pump Label</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
