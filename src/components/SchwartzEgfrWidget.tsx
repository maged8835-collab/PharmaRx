import { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { PatientInfo, UILang } from '../types/pharmacy';
import { calculateBedsideSchwartzEgfr } from '../utils/clinicalSafety';

interface SchwartzEgfrWidgetProps {
  patient: PatientInfo;
  isReadOnly?: boolean;
  lang: UILang;
  onToggleRenalImpairment: (enabled: boolean) => void;
}

export function SchwartzEgfrWidget({
  patient,
  isReadOnly = false,
  lang,
  onToggleRenalImpairment,
}: SchwartzEgfrWidgetProps) {
  const isAr = lang === 'ar';
  const [heightCm, setHeightCm] = useState<string>('90');
  const [serumCr, setSerumCr] = useState<string>('0.5');

  const result = useMemo(
    () => calculateBedsideSchwartzEgfr(Number(heightCm), Number(serumCr)),
    [heightCm, serumCr]
  );

  return (
    <div className="bg-white rounded-3xl border border-indigo-200/80 p-4 sm:p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)] space-y-3 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-extrabold text-slate-900">
              {isAr
                ? 'حاسبة وظائف الكلى للأطفال — Bedside Schwartz eGFR'
                : 'Pediatric Renal Function — Bedside Schwartz eGFR'}
            </h3>
            <p className="text-[11px] text-slate-500 font-mono">
              eGFR = (0.413 × Height cm) / SCr (mg/dL)
            </p>
          </div>
        </div>

        {result && (
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-extrabold border whitespace-nowrap ${
              result.needsRenalAdjustment
                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800/70'
                : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
            }`}
          >
            {result.stageCode} • {result.egfr} mL/min/1.73m²
          </span>
        )}
      </div>

      {((patient.ward || '').toUpperCase().includes('NICU') ||
        (Number(patient.ageYears || 0) === 0 &&
          Number(patient.ageMonths || 0) === 0 &&
          patient.ageDays !== undefined &&
          patient.ageDays !== '' &&
          Number(patient.ageDays) <= 28)) && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70 rounded-xl px-3 py-2 flex items-center gap-2"
        >
          <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            {isAr
              ? 'تنبيه NICU (≤28 يوم): القيمة الافتراضية 90 سم تقديرية للأطفال الأكبر سناً — أدخل الطول الفعلي للوليد (عادة 45–55 سم) قبل اعتماد حساب eGFR.'
              : 'NICU (≤28d) Notice: Default 90 cm is a pediatric placeholder — enter actual neonate length (typically 45–55 cm) before relying on Schwartz eGFR.'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {isAr ? 'طول الطفل (cm)' : 'Height (cm)'}
          </label>
          <input
            type="number"
            min="20"
            max="220"
            step="0.5"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {isAr ? 'الكرياتينين (SCr mg/dL)' : 'Serum Creatinine (mg/dL)'}
          </label>
          <input
            type="number"
            min="0.05"
            max="20"
            step="0.05"
            value={serumCr}
            onChange={(e) => setSerumCr(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5">
          <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 leading-tight whitespace-nowrap">
            {result ? (
              isAr ? (
                result.stageLabelAr
              ) : (
                result.stageLabelEn
              )
            ) : isAr ? (
              'أدخل الطول والكرياتينين'
            ) : (
              'Enter height & SCr'
            )}
          </div>
          {result && (
            <button
              type="button"
              disabled={isReadOnly}
              onClick={() => onToggleRenalImpairment(!patient.renalImpairment)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold shrink-0 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 ${
                patient.renalImpairment
                  ? 'bg-amber-600 text-white'
                  : result.needsRenalAdjustment
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {patient.renalImpairment ? (
                <>
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{isAr ? 'مفعّل' : 'Renal Flag ON'}</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3 h-3" />
                  <span>{isAr ? 'تفعيل تنبيه الكلى' : 'Flag Renal'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
