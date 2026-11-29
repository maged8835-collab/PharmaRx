import { AlertTriangle, ArrowRight, CheckCircle2, CloudUpload, Gauge, Loader2, Lock, User } from 'lucide-react';
import { APPROVED_WARDS, type PatientInfo, type SyncStatus, type UILang } from '../types/pharmacy';
import { isNeonatePatient } from '../utils/clinicalSafety';

interface PatientIntakeBarProps {
  patient: PatientInfo;
  formularyCount: number;
  isReadOnly: boolean;
  lockedByName: string;
  isSavingCloud: boolean;
  syncStatus: SyncStatus;
  lastSavedAt: string | null;
  lang: UILang;
  onChange: (updated: PatientInfo) => void;
  onBackToPatients: () => void;
  onOpenPumpCalc: () => void;
  onSaveToCloud: () => void;
}

export function PatientIntakeBar({
  patient,
  formularyCount,
  isReadOnly,
  lockedByName,
  isSavingCloud,
  syncStatus,
  lastSavedAt,
  lang,
  onChange,
  onBackToPatients,
  onOpenPumpCalc,
  onSaveToCloud,
}: PatientIntakeBarProps) {
  const neonate = isNeonatePatient(patient);
  const isAr = lang === 'ar';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-3">
      {isReadOnly && (
        <div
          dir="rtl"
          className="bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs animate-fade-in-up"
        >
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <Lock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              هذا الملف قيد العمل حالياً بواسطة: <strong>{lockedByName || 'صيدلي آخر'}</strong> — وضع{' '}
              <strong>القراءة فقط (Read-Only)</strong> لمنع تضارب الأوامر والعلاجات.
            </span>
          </div>
          <button
            onClick={onBackToPatients}
            className="px-3 py-1.5 rounded-xl bg-amber-200/80 hover:bg-amber-300 text-amber-950 text-xs font-extrabold cursor-pointer"
          >
            العودة لقائمة المرضى
          </button>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_2px_16px_rgba(15,23,42,0.04)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onBackToPatients}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>{isAr ? 'كل المرضى' : 'All Patients'}</span>
            </button>

            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                {isAr ? 'ملف المريض النشط' : 'Active Patient Workspace'}
              </h2>
              <p className="text-[11px] text-slate-400 font-medium">
                {isAr
                  ? `حساب لحظي لـ ${formularyCount} دواء عند تعديل الوزن`
                  : `Real-time calculation for ${formularyCount} medications`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!isReadOnly && syncStatus === 'saving' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-full">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{isAr ? 'جاري الحفظ...' : 'Saving...'}</span>
              </span>
            )}
            {!isReadOnly && syncStatus === 'saved' && lastSavedAt && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3 h-3" />
                <span>{isAr ? `محفوظ ${lastSavedAt}` : `Saved ${lastSavedAt}`}</span>
              </span>
            )}
            {!isReadOnly && syncStatus === 'error' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
                <AlertTriangle className="w-3 h-3" />
                <span>{isAr ? 'تعذر الحفظ' : 'Save failed'}</span>
              </span>
            )}

            <button
              onClick={onOpenPumpCalc}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              <span>Pump mL/hr</span>
            </button>

            {!isReadOnly && (
              <button
                onClick={onSaveToCloud}
                disabled={isSavingCloud}
                className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-sky-600/20 transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{isSavingCloud ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ التعديلات' : 'Save')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              {isAr ? 'اسم المريض' : 'Patient Name'}
            </label>
            <input
              type="text"
              dir="auto"
              disabled={isReadOnly}
              value={patient.fullName}
              onChange={(e) => onChange({ ...patient, fullName: e.target.value })}
              placeholder={isAr ? 'اسم المريض...' : 'Full name...'}
              className="w-full px-3.5 py-2.5 text-sm font-bold bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500 outline-none transition-all disabled:opacity-60"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              {isAr ? 'رقم الملف (MRN)' : 'MRN / ID'}
            </label>
            <input
              type="text"
              disabled={isReadOnly}
              value={patient.mrn}
              onChange={(e) => onChange({ ...patient, mrn: e.target.value })}
              placeholder="20234098"
              className="w-full px-3 py-2.5 text-sm font-bold font-mono tabular-nums bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500 outline-none transition-all disabled:opacity-60"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              {isAr ? 'القسم (Ward)' : 'Ward / Unit'}
            </label>
            <select
              disabled={isReadOnly}
              value={patient.ward || 'PICU'}
              onChange={(e) => onChange({ ...patient, ward: e.target.value })}
              className="w-full px-3 py-2.5 text-sm font-bold bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500 outline-none transition-all disabled:opacity-60"
            >
              {APPROVED_WARDS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
              {patient.ward &&
                !(APPROVED_WARDS as readonly string[]).includes(patient.ward) && (
                  <option value={patient.ward}>{patient.ward}</option>
                )}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-extrabold text-sky-700 dark:text-sky-400 mb-1">
              {isAr ? 'الوزن (kg)*' : 'WEIGHT (kg)*'}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                min="0.3"
                max="250"
                disabled={isReadOnly}
                value={patient.weightKg}
                onChange={(e) => onChange({ ...patient, weightKg: e.target.value })}
                className="w-full px-3.5 py-2 text-lg font-black font-mono tabular-nums bg-gradient-to-r from-sky-50 to-sky-100/70 dark:from-slate-800 dark:to-slate-800 border-2 border-sky-500/80 dark:border-sky-400 text-sky-950 dark:text-sky-300 rounded-xl focus:ring-4 focus:ring-sky-500/15 focus:border-sky-600 outline-none transition-all disabled:opacity-60"
              />
              <span className="absolute right-3 top-2.5 text-xs font-extrabold text-sky-700 dark:text-sky-400">
                kg
              </span>
            </div>
          </div>

          <div className="lg:col-span-3 grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? 'التاريخ' : 'Date'}
              </label>
              <input
                type="date"
                disabled={isReadOnly}
                value={patient.baseDate}
                onChange={(e) => onChange({ ...patient, baseDate: e.target.value })}
                className="w-full px-2 py-2.5 text-xs font-bold bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-500 outline-none disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? 'أول جرعة' : '1st Dose'}
              </label>
              <input
                type="time"
                disabled={isReadOnly}
                value={patient.defaultStartTime}
                onChange={(e) =>
                  onChange({ ...patient, defaultStartTime: e.target.value })
                }
                className="w-full px-2 py-2.5 text-xs font-bold bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-500 outline-none disabled:opacity-60"
              />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/80 px-3 py-1.5 rounded-xl flex-wrap">
            <span className="font-bold text-slate-500">{isAr ? 'العمر:' : 'Age:'}</span>
            <label className="flex items-center gap-1">
              <input
                type="number"
                min="0"
                step="1"
                placeholder="0"
                disabled={isReadOnly}
                value={patient.ageYears ?? ''}
                onChange={(e) => onChange({ ...patient, ageYears: e.target.value })}
                className="w-11 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg px-1.5 py-0.5 font-mono font-bold text-slate-800 outline-none text-center disabled:opacity-60"
              />
              <span className="text-[11px] font-bold text-slate-500">
                {isAr ? 'سنة' : 'Yr'}
              </span>
            </label>
            <label className="flex items-center gap-1">
              <input
                type="number"
                min="0"
                max="11"
                step="1"
                placeholder="0"
                disabled={isReadOnly}
                value={patient.ageMonths ?? ''}
                onChange={(e) => onChange({ ...patient, ageMonths: e.target.value })}
                className="w-11 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg px-1.5 py-0.5 font-mono font-bold text-slate-800 outline-none text-center disabled:opacity-60"
              />
              <span className="text-[11px] font-bold text-slate-500">
                {isAr ? 'شهر' : 'Mo'}
              </span>
            </label>
            <label className="flex items-center gap-1">
              <input
                type="number"
                min="0"
                max="30"
                step="1"
                placeholder="0"
                disabled={isReadOnly}
                value={patient.ageDays ?? ''}
                onChange={(e) => onChange({ ...patient, ageDays: e.target.value })}
                className="w-11 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg px-1.5 py-0.5 font-mono font-bold text-slate-800 outline-none text-center disabled:opacity-60"
              />
              <span className="text-[11px] font-bold text-slate-500">
                {isAr ? 'يوم' : 'Day'}
              </span>
            </label>
          </div>

          {neonate && (
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-full">
              <AlertTriangle className="w-3 h-3" />
              NICU Neonate (≤28d)
            </span>
          )}

          <label
            className={`flex items-center gap-2 font-bold px-3 py-1 rounded-xl border transition-colors ${
              isReadOnly ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
            } ${
              patient.renalImpairment
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <input
              type="checkbox"
              disabled={isReadOnly}
              checked={Boolean(patient.renalImpairment)}
              onChange={(e) =>
                onChange({ ...patient, renalImpairment: e.target.checked })
              }
              className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            <span>{isAr ? 'قصور كلوي (Renal)' : 'Renal Impairment'}</span>
          </label>
        </div>
      </div>
    </section>
  );
}
