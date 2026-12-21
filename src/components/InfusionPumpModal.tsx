import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, AlertTriangle, Clock, Droplets, Gauge, Lock, Printer, Unlock, X } from 'lucide-react';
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

const PEDIATRIC_PUMP_RANGES: Record<
  string,
  { min: number; max: number; unit: PumpRateUnit; label: string }
> = {
  norepi: { min: 0.05, max: 2, unit: 'mcg/kg/min', label: 'Norepinephrine' },
  epi: { min: 0.02, max: 1, unit: 'mcg/kg/min', label: 'Epinephrine' },
  dopamine: { min: 2, max: 20, unit: 'mcg/kg/min', label: 'Dopamine' },
  dobutamine: { min: 2, max: 20, unit: 'mcg/kg/min', label: 'Dobutamine' },
  milrinone: { min: 0.25, max: 0.75, unit: 'mcg/kg/min', label: 'Milrinone' },
  fentanyl: { min: 0.5, max: 5, unit: 'mcg/kg/hr', label: 'Fentanyl' },
  midazolam: { min: 30, max: 360, unit: 'mcg/kg/hr', label: 'Midazolam' },
  precedex: { min: 0.2, max: 1.5, unit: 'mcg/kg/hr', label: 'Dexmedetomidine' },
  insulin: { min: 0.05, max: 0.2, unit: 'Units/kg/hr', label: 'Regular Insulin' },
};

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
  const [isRateLocked, setIsRateLocked] = useState<boolean>(false);
  const [manualRateMlHr, setManualRateMlHr] = useState<number>(() =>
    calculateSyringePumpRate({
      weightKg: patient.weightKg,
      drugAmountInSyringe: 1,
      drugAmountUnit: 'mg',
      syringeTotalMl: 50,
      desiredDoseRate: 0.1,
      rateUnit: 'mcg/kg/min',
    }).rateMlPerHr
  );

  const rotate180 = useMemo(() => {
    try {
      const saved = localStorage.getItem('pediasurgrx_label_rotate180');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  }, [isOpen]);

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
      const calc = calculateSyringePumpRate({
        weightKg: patient.weightKg,
        drugAmountInSyringe: matched.amount,
        drugAmountUnit: matched.amountUnit,
        syringeTotalMl: matched.totalMl,
        desiredDoseRate: matched.defaultRate,
        rateUnit: matched.rateUnit,
      });
      setManualRateMlHr(calc.rateMlPerHr);
    } else {
      setSelectedPresetId('custom');
      setDrugName(initialDrugName);
    }
  }, [isOpen, initialDrugName, patient.weightKg]);

  const activePreset = ICU_PUMP_PRESETS.find((p) => p.id === selectedPresetId);

  const applyPreset = (preset: PumpPreset) => {
    setSelectedPresetId(preset.id);
    setDrugName(preset.name);
    setDrugAmount(preset.amount);
    setAmountUnit(preset.amountUnit);
    setSyringeTotalMl(preset.totalMl);
    setDesiredRate(preset.defaultRate);
    setRateUnit(preset.rateUnit);
    const calc = calculateSyringePumpRate({
      weightKg: patient.weightKg,
      drugAmountInSyringe: preset.amount,
      drugAmountUnit: preset.amountUnit,
      syringeTotalMl: preset.totalMl,
      desiredDoseRate: preset.defaultRate,
      rateUnit: preset.rateUnit,
    });
    setManualRateMlHr(calc.rateMlPerHr);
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

  // When rate is locked (default), mL/hr stays FIXED regardless of volume/amount changes
  const displayRateMlHr = isRateLocked ? Math.max(0, manualRateMlHr) : result.rateMlPerHr;

  const effectiveDoseRate = useMemo(() => {
    if (!isRateLocked) return desiredRate;
    const w = Math.max(0.3, Number(patient.weightKg) || 10);
    const vol = Math.max(1, Number(syringeTotalMl) || 50);
    const rate = Math.max(0, Number(manualRateMlHr) || 0);
    if (rateUnit === 'Units/kg/hr') {
      const unitsPerMl = amountUnit === 'Units' ? drugAmount / vol : 0;
      return Number(((rate * unitsPerMl) / w).toFixed(3));
    }
    const mcgTotal = amountUnit === 'mg' ? drugAmount * 1000 : amountUnit === 'mcg' ? drugAmount : 0;
    const mcgPerMl = mcgTotal / vol;
    if (rateUnit === 'mcg/kg/min') return Number(((rate * mcgPerMl) / (w * 60)).toFixed(3));
    if (rateUnit === 'mcg/kg/hr') return Number(((rate * mcgPerMl) / w).toFixed(2));
    return Number(((rate * (mcgPerMl / 1000)) / w).toFixed(3));
  }, [isRateLocked, desiredRate, patient.weightKg, syringeTotalMl, manualRateMlHr, rateUnit, amountUnit, drugAmount]);

  const effectiveDurationHrs = useMemo(
    () => (displayRateMlHr > 0 ? Number((syringeTotalMl / displayRateMlHr).toFixed(1)) : 0),
    [displayRateMlHr, syringeTotalMl]
  );
  const effectiveDailyVolMl = useMemo(
    () => Number((displayRateMlHr * 24).toFixed(1)),
    [displayRateMlHr]
  );

  const safetyAlerts = useMemo(() => {
    const alerts: { severity: 'critical' | 'warn'; text: string }[] = [];
    if (displayRateMlHr > 0 && displayRateMlHr < 0.5) {
      alerts.push({
        severity: 'warn',
        text: `معدل المضخة منخفض جداً (${displayRateMlHr} mL/hr < 0.5) — دقة المضخة ضعيفة للأطفال/حديثي الولادة، يُفضّل تخفيف التركيز.`,
      });
    }
    if (displayRateMlHr > 20) {
      alerts.push({
        severity: 'warn',
        text: `معدل المضخة مرتفع (${displayRateMlHr} mL/hr > 20) — راجع حجم السوائل أو تركيز المحلول للطفل.`,
      });
    }
    const range = PEDIATRIC_PUMP_RANGES[selectedPresetId];
    if (range && range.unit === rateUnit && effectiveDoseRate > 0) {
      if (effectiveDoseRate < range.min) {
        alerts.push({
          severity: 'warn',
          text: `الجرعة الفعلية (${effectiveDoseRate} ${rateUnit}) أقل من المدى العلاجي الموصى به للأطفال لـ ${range.label} (${range.min}–${range.max} ${range.unit}).`,
        });
      } else if (effectiveDoseRate > range.max) {
        alerts.push({
          severity: 'critical',
          text: `تحذير علمي: الجرعة الفعلية (${effectiveDoseRate} ${rateUnit}) أعلى من الحد الأقصى الموصى به للأطفال لـ ${range.label} (${range.min}–${range.max} ${range.unit})!`,
        });
      }
    }
    return alerts;
  }, [displayRateMlHr, effectiveDoseRate, selectedPresetId, rateUnit]);

  const labelDateStr = useMemo(() => {
    const iso = (patient.baseDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const [, m, d] = iso.split('-');
    return d && m ? `${d}/${m}` : iso;
  }, [patient.baseDate]);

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
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                Total Syringe Vol (mL)
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={syringeTotalMl}
                onChange={(e) => {
                  const newVol = Math.max(1, Number(e.target.value) || 1);
                  const currentConcPerMl =
                    syringeTotalMl > 0 ? drugAmount / syringeTotalMl : 0;
                  setSyringeTotalMl(newVol);
                  // Keep concentration fixed when volume changes so Rate (mL/hr) is NOT affected by volume
                  if (currentConcPerMl > 0) {
                    setDrugAmount(Number((currentConcPerMl * newVol).toFixed(3)));
                  }
                }}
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

          {/* Hero Output + Fixed/Manual Rate Lock */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-gradient-to-br from-sky-600 to-sky-700 text-white rounded-2xl p-3.5 text-center shadow-md space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-100">
                <span className="flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5" />
                  <span>Pump Rate</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!isRateLocked) {
                      setManualRateMlHr(result.rateMlPerHr);
                    }
                    setIsRateLocked((prev) => !prev);
                  }}
                  title={isRateLocked ? 'الـ Rate ثابت لا يتغير مع الـ Volume — اضغط للتحويل للحساب التلقائي' : 'اضغط لتثبيت الـ Rate يدوياً'}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/20 hover:bg-white/30 text-[10px] font-bold cursor-pointer"
                >
                  {isRateLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{isRateLocked ? 'ثابت' : 'تلقائي'}</span>
                </button>
              </div>
              {isRateLocked ? (
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={manualRateMlHr}
                  onChange={(e) => setManualRateMlHr(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full text-center text-2xl font-black font-mono tabular-nums bg-white/15 border border-white/40 rounded-xl py-1 text-white outline-none focus:bg-white/25"
                />
              ) : (
                <div className="text-3xl font-black font-mono tabular-nums">
                  {result.rateMlPerHr}
                </div>
              )}
              <div className="text-[11px] font-extrabold text-sky-100">
                mL / hr {isRateLocked ? `→ ${effectiveDoseRate} ${rateUnit}` : ''}
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 text-center">
              <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center justify-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-indigo-600" />
                <span>Syringe Conc.</span>
              </div>
              <div className="text-xl font-black font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                {result.syringeConcPerMl}
              </div>
              <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                {result.concUnitLabel}
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 text-center">
              <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center justify-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Syringe Duration</span>
              </div>
              <div className="text-xl font-black font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                {effectiveDurationHrs} hrs
              </div>
              <div className="text-xs font-semibold text-slate-500 font-mono">
                {effectiveDailyVolMl} mL / 24h
              </div>
            </div>
          </div>

          {safetyAlerts.length > 0 && (
            <div className="space-y-2" dir="rtl">
              {safetyAlerts.map((alert, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold flex items-start gap-2 ${
                    alert.severity === 'critical'
                      ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{alert.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Dedicated Printable Label Preview — Matches Standard Thermal Label Format (No "INFUSION" badge) */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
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
            <div className="flex flex-col items-start">
              <div
                style={{ width: '50mm', height: '25mm' }}
                className="thermal-sticker-card border-2 border-black bg-white text-black font-sans px-2 py-1.5 flex flex-col justify-between overflow-hidden"
              >
                <div className="flex items-center justify-between text-[9px] font-bold leading-none">
                  <span className="truncate max-w-[55%]">{patient.ward || 'ICU'}</span>
                  <span className="font-mono font-extrabold text-[10.5px] pr-1.5">
                    {patient.mrn || '—'}
                  </span>
                </div>
                <div dir="rtl" className="text-center font-bold text-[10px] leading-tight truncate">
                  {patient.fullName || 'Patient Name'}
                </div>
                <div className="text-center font-extrabold text-[11px] leading-tight truncate">
                  {drugName} {syringeTotalMl}ml
                </div>
                <div className="text-center font-bold underline underline-offset-2 text-[9.5px] leading-tight truncate">
                  {displayRateMlHr} mL/hr ({result.syringeConcPerMl} {result.concUnitLabel})
                </div>
                <div className="flex items-center justify-between text-[8.5px] font-bold font-mono leading-none">
                  <span>{patient.defaultStartTime || '12:00'}</span>
                  <span>
                    {effectiveDoseRate} {rateUnit}
                  </span>
                  <span>{labelDateStr}</span>
                </div>
              </div>
            </div>

            <PrintPortal>
              <div
                className={`medication-label-card font-sans bg-white text-black ${
                  rotate180 ? 'thermal-rotate-180' : ''
                }`}
              >
                <div
                  className="flex items-center justify-between font-bold leading-none"
                  style={{ fontSize: '8.5pt' }}
                >
                  <span dir="auto" className="truncate max-w-[55%]">
                    {patient.ward || 'ICU'}
                  </span>
                  <span
                    className="font-mono font-extrabold"
                    style={{ fontSize: '9.8pt', paddingRight: '1.5mm' }}
                  >
                    {patient.mrn || '—'}
                  </span>
                </div>
                <div
                  dir="rtl"
                  className="text-center font-bold leading-tight truncate"
                  style={{ fontSize: '9.5pt' }}
                >
                  {patient.fullName || 'Patient Name'}
                </div>
                <div
                  className="text-center font-extrabold leading-tight truncate"
                  style={{ fontSize: '10.5pt' }}
                >
                  {drugName} {syringeTotalMl}ml
                </div>
                <div
                  className="text-center font-bold underline underline-offset-1 leading-tight truncate"
                  style={{ fontSize: '9pt' }}
                >
                  {displayRateMlHr} mL/hr ({result.syringeConcPerMl} {result.concUnitLabel})
                </div>
                <div
                  className="flex items-center justify-between font-bold font-mono leading-none"
                  style={{ fontSize: '7.8pt' }}
                >
                  <span>{patient.defaultStartTime || '12:00'}</span>
                  <span>
                    {effectiveDoseRate} {rateUnit}
                  </span>
                  <span>{labelDateStr}</span>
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
