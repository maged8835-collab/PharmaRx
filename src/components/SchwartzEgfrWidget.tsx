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
            className={`px-2.5 py-1 rounded-full text-xs font-extrabold border ${
              result.needsRenalAdjustment
                ? 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {result.stageCode} • {result.egfr} mL/min/1.73m²
          </span>
        )}
      </div>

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

        <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
          <div className="text-[11px] font-bold text-slate-700 leading-tight">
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
