import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Gauge,
  Loader2,
  Lock,
  User,
} from 'lucide-react';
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
  onBackToPatients: (wardFilter?: string) => void;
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
  const [isExpanded, setIsExpanded] = useState(false);

  const ageSummary = [
    Number(patient.ageYears) > 0 ? `${patient.ageYears}${isAr ? 'س' : 'y'}` : '',
    Number(patient.ageMonths) > 0 ? `${patient.ageMonths}${isAr ? 'ش' : 'm'}` : '',
    Number(patient.ageDays) > 0 ? `${patient.ageDays}${isAr ? 'ي' : 'd'}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 space-y-2.5">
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
            onClick={() => onBackToPatients()}
            className="px-3 py-1.5 rounded-xl bg-amber-200/80 hover:bg-amber-300 text-amber-950 text-xs font-extrabold cursor-pointer"
          >
            العودة لقائمة المرضى
          </button>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_2px_16px_rgba(15,23,42,0.04)] p-3.5 sm:px-5 sm:py-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => onBackToPatients(patient.ward || 'All')}
                title={
                  isAr
                    ? `العودة إلى قسم ${patient.ward || 'كل المرضى'}`
                    : `Back to ${patient.ward || 'All Patients'}`
                }
                className="px-2.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/70 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <ArrowRight className={`w-3.5 h-3.5 ${!isAr ? 'rotate-180' : ''}`} />
                <span>{patient.ward || (isAr ? 'كل المرضى' : 'All Patients')}</span>
              </button>
              {patient.ward && (
                <button
                  onClick={() => onBackToPatients('All')}
                  title={isAr ? 'عرض جميع المرضى' : 'View All Patients'}
                  className="px-2 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                >
                  {isAr ? 'كل المرضى' : 'All'}
                </button>
              )}
            </div>

            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-extrabold text-slate-900 truncate" dir="auto">
                  {patient.fullName || (isAr ? 'مريض بدون اسم' : 'Unnamed Patient')}
                </h2>
                <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                  MRN: {patient.mrn || '—'}
                </span>
                <button
                  type="button"
                  onClick={() => onBackToPatients(patient.ward || 'All')}
                  title={
                    isAr
                      ? `العودة إلى مرضى قسم ${patient.ward || 'PICU'}`
                      : `Jump to ${patient.ward || 'PICU'} patients`
                  }
                  className="text-[11px] font-extrabold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200/80 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                >
                  {patient.ward || 'PICU'}
                </button>
                {ageSummary && (
                  <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                    {ageSummary}
                  </span>
                )}
                {neonate && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 px-2 py-0.5 rounded-full">
                    <AlertTriangle className="w-3 h-3" />
                    {isAr ? 'حديث ولادة ≤28د' : 'Neonate ≤28d'}
                  </span>
                )}
                {patient.renalImpairment && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-full">
                    Renal
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-400 font-medium hidden sm:block">
                {isAr
                  ? `حساب لحظي لـ ${formularyCount} دواء • أول جرعة ${patient.defaultStartTime}`
                  : `Real-time for ${formularyCount} meds • 1st dose ${patient.defaultStartTime}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Inline Weight Quick Input */}
            <div className="relative flex items-center">
              <input
                type="number"
                step="0.1"
                min="0.3"
                max="250"
                disabled={isReadOnly}
                value={patient.weightKg}
                onChange={(e) => onChange({ ...patient, weightKg: e.target.value })}
                aria-label="Weight kg"
                className="w-24 pl-2.5 pr-8 py-1.5 text-sm font-black font-mono tabular-nums bg-gradient-to-r from-sky-50 to-sky-100/70 dark:from-slate-800 dark:to-slate-800 border-2 border-sky-500/80 dark:border-sky-400 text-sky-950 dark:text-sky-300 rounded-xl focus:ring-2 focus:ring-sky-500/20 outline-none disabled:opacity-60"
              />
              <span className="absolute right-2.5 text-[11px] font-extrabold text-sky-700 dark:text-sky-400 pointer-events-none">
                kg
              </span>
            </div>

            {!isReadOnly && syncStatus === 'saving' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-full">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{isAr ? 'حفظ...' : 'Saving...'}</span>
              </span>
            )}
            {!isReadOnly && syncStatus === 'saved' && lastSavedAt && (
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3 h-3" />
                <span>{lastSavedAt}</span>
              </span>
            )}
            {!isReadOnly && syncStatus === 'error' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
                <AlertTriangle className="w-3 h-3" />
                <span>{isAr ? 'تعذر الحفظ' : 'Failed'}</span>
              </span>
            )}

            <button
              onClick={onOpenPumpCalc}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-sky-700 dark:hover:bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <Gauge className="w-3.5 h-3.5 text-sky-300 dark:text-sky-100" />
              <span className="hidden sm:inline">Pump mL/hr</span>
            </button>

            {!isReadOnly && (
              <button
                onClick={onSaveToCloud}
                disabled={isSavingCloud}
                className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-sky-600/20 transition-all cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{isSavingCloud ? (isAr ? 'جاري...' : 'Saving...') : (isAr ? 'حفظ' : 'Save')}</span>
              </button>
            )}

            <button
              onClick={() => setIsExpanded((v) => !v)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
              title={isAr ? 'تعديل باقي بيانات المريض' : 'Edit patient details'}
            >
              <span>{isAr ? 'البيانات' : 'Details'}</span>
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="pt-3 border-t border-slate-100 space-y-3 animate-fade-in-up">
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
              className="w-full px-3.5 py-2.5 text-sm font-bold bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500 outline-none transition-all disabled:opacity-60"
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
              className="w-full px-3 py-2.5 text-sm font-bold font-mono tabular-nums bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500 outline-none transition-all disabled:opacity-60"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              {isAr ? 'القسم (Department)' : 'Department'}
            </label>
            <select
              disabled={isReadOnly}
              value={patient.ward || 'PICU'}
              onChange={(e) => onChange({ ...patient, ward: e.target.value })}
              className="w-full px-3 py-2.5 text-sm font-bold bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-sky-500/25 focus:border-sky-500 outline-none transition-all disabled:opacity-60"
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

          <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? 'التاريخ' : 'Date'}
              </label>
              <input
                type="date"
                disabled={isReadOnly}
                value={patient.baseDate}
                onChange={(e) => onChange({ ...patient, baseDate: e.target.value })}
                className="w-full px-2 py-2.5 text-xs font-bold bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-sky-500 outline-none disabled:opacity-60"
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
                className="w-full px-2 py-2.5 text-xs font-bold bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-sky-500 outline-none disabled:opacity-60"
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
                className="w-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5 font-mono font-bold text-slate-800 dark:text-slate-100 outline-none text-center disabled:opacity-60"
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
                className="w-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5 font-mono font-bold text-slate-800 dark:text-slate-100 outline-none text-center disabled:opacity-60"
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
                className="w-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5 font-mono font-bold text-slate-800 dark:text-slate-100 outline-none text-center disabled:opacity-60"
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
        )}
      </div>
    </section>
  );
}
