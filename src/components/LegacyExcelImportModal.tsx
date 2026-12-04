import { useEffect, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Loader2, X } from 'lucide-react';
import {
  APPROVED_WARDS,
  IV_ROUTE_OPTIONS,
  type FrequencyKey,
  type UILang,
} from '../types/pharmacy';
import { FREQUENCY_CONFIG } from '../utils/calculations';
import type { ParsedLegacyPatient } from '../utils/legacyExcelImport';

interface LegacyExcelImportModalProps {
  isOpen: boolean;
  patients: ParsedLegacyPatient[];
  isImporting: boolean;
  lang: UILang;
  onClose: () => void;
  onConfirmImport: (confirmed: ParsedLegacyPatient[]) => Promise<void>;
}

export function LegacyExcelImportModal({
  isOpen,
  patients,
  isImporting,
  lang,
  onClose,
  onConfirmImport,
}: LegacyExcelImportModalProps) {
  const isAr = lang === 'ar';
  const [drafts, setDrafts] = useState<ParsedLegacyPatient[]>([]);

  useEffect(() => {
    if (isOpen) {
      setDrafts(patients.map((p) => ({ ...p, meds: p.meds.map((m) => ({ ...m })) })));
    }
  }, [isOpen, patients]);

  if (!isOpen || drafts.length === 0) return null;

  const updatePatientField = (
    pIdx: number,
    field: 'fullName' | 'mrn' | 'ward' | 'baseDate',
    value: string
  ) => {
    setDrafts((prev) =>
      prev.map((p, i) => (i === pIdx ? { ...p, [field]: value } : p))
    );
  };

  const updatePatientWeight = (pIdx: number, value: number) => {
    setDrafts((prev) =>
      prev.map((p, i) => (i === pIdx ? { ...p, weightKg: value } : p))
    );
  };

  const toggleMedSelected = (pIdx: number, medId: string) => {
    setDrafts((prev) =>
      prev.map((p, i) =>
        i !== pIdx
          ? p
          : {
              ...p,
              meds: p.meds.map((m) =>
                m.id === medId ? { ...m, selected: !m.selected } : m
              ),
            }
      )
    );
  };

  const updateMedField = (
    pIdx: number,
    medId: string,
    field: 'frequency' | 'route',
    value: string
  ) => {
    setDrafts((prev) =>
      prev.map((p, i) =>
        i !== pIdx
          ? p
          : {
              ...p,
              meds: p.meds.map((m) =>
                m.id === medId ? { ...m, [field]: value } : m
              ),
            }
      )
    );
  };

  const totalSelectedMeds = drafts.reduce(
    (sum, p) => sum + p.meds.filter((m) => m.selected).length,
    0
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 animate-scale-in">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {isAr
                  ? `معاينة واستيراد شيت النظام القديم (${drafts.length} ملف)`
                  : `Review Legacy Excel Import (${drafts.length} File${drafts.length > 1 ? 's' : ''})`}
              </h3>
              <p className="text-xs text-slate-500">
                {isAr
                  ? 'تمت ترجمة بيانات المريض والأدوية الوريدية والتكرار تلقائياً — راجع وحدد الأدوية المطلوبة قبل الحفظ'
                  : 'Patient details, IV regimens & frequencies were auto-translated — review and toggle before saving'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          {drafts.map((pat, pIdx) => (
            <div
              key={`${pat.fileName}_${pIdx}`}
              className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <div className="lg:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    {isAr ? 'اسم المريض' : 'Patient Name'}
                  </label>
                  <input
                    type="text"
                    dir="auto"
                    value={pat.fullName}
                    onChange={(e) => updatePatientField(pIdx, 'fullName', e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    MRN
                  </label>
                  <input
                    type="text"
                    value={pat.mrn}
                    onChange={(e) => updatePatientField(pIdx, 'mrn', e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-white border border-slate-200 rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    {isAr ? 'القسم' : 'Ward'}
                  </label>
                  <select
                    value={pat.ward}
                    onChange={(e) => updatePatientField(pIdx, 'ward', e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl outline-none"
                  >
                    {APPROVED_WARDS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                    {!(APPROVED_WARDS as readonly string[]).includes(pat.ward) && (
                      <option value={pat.ward}>{pat.ward}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-sky-700 uppercase mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.3"
                    value={pat.weightKg}
                    onChange={(e) =>
                      updatePatientWeight(pIdx, parseFloat(e.target.value) || 0)
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono font-black bg-sky-50 border border-sky-400 rounded-xl outline-none text-sky-900"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                {pat.meds.map((med) => (
                  <div
                    key={med.id}
                    className={`flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border text-xs transition-colors ${
                      med.selected
                        ? 'bg-white border-sky-200'
                        : 'bg-slate-100/70 border-slate-200 opacity-65'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer min-w-[210px]">
                      <input
                        type="checkbox"
                        checked={med.selected}
                        onChange={() => toggleMedSelected(pIdx, med.id)}
                        className="rounded border-slate-300 text-sky-600"
                      />
                      <div>
                        <div className="font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span>{med.drugName}</span>
                          {med.matchedDrugId ? (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Formulary
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                              Excel
                            </span>
                          )}
                          {med.skipReason && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              {med.skipReason}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {med.doseMgPerKg} {med.doseUnit}/kg • {med.finalConcMgMl}{' '}
                          {med.doseUnit}/mL • Start {med.startTime}
                        </div>
                      </div>
                    </label>

                    <div className="flex items-center gap-2">
                      <select
                        value={med.frequency}
                        onChange={(e) =>
                          updateMedField(
                            pIdx,
                            med.id,
                            'frequency',
                            e.target.value as FrequencyKey
                          )
                        }
                        className="px-2 py-1 text-[11px] font-bold bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        {Object.keys(FREQUENCY_CONFIG).map((fk) => (
                          <option key={fk} value={fk}>
                            {fk}
                          </option>
                        ))}
                      </select>

                      <select
                        value={med.route}
                        onChange={(e) =>
                          updateMedField(pIdx, med.id, 'route', e.target.value)
                        }
                        className="px-2 py-1 text-[11px] font-bold bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        {IV_ROUTE_OPTIONS.map((rt) => (
                          <option key={rt} value={rt}>
                            {rt}
                          </option>
                        ))}
                        {!(IV_ROUTE_OPTIONS as readonly string[]).includes(med.route) && (
                          <option value={med.route}>{med.route}</option>
                        )}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="text-xs font-bold text-slate-600">
            {isAr
              ? `إجمالي الأدوية المحددة للاستيراد: ${totalSelectedMeds}`
              : `Selected medications to import: ${totalSelectedMeds}`}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isImporting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={isImporting}
              onClick={() => onConfirmImport(drafts)}
              className="px-5 py-2 text-xs font-extrabold bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              {isImporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>
                {isImporting
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Importing...'
                  : isAr
                    ? 'تأكيد واستيراد إلى السحابة'
                    : 'Confirm & Import to Cloud'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
