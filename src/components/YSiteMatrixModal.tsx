import { useEffect, useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Grid3x3, Plus, Search, X } from 'lucide-react';
import type { FormularyDrug, UILang } from '../types/pharmacy';
import { checkPairwiseYSite, type PairwiseYSiteResult } from '../utils/clinicalSafety';

export interface MatrixDrugItem {
  id: string;
  genericName: string;
}

interface YSiteMatrixModalProps {
  isOpen: boolean;
  initialDrugs: MatrixDrugItem[];
  formulary: FormularyDrug[];
  lang: UILang;
  onClose: () => void;
}

export function YSiteMatrixModal({
  isOpen,
  initialDrugs,
  formulary,
  lang,
  onClose,
}: YSiteMatrixModalProps) {
  const isAr = lang === 'ar';
  const [selectedDrugs, setSelectedDrugs] = useState<MatrixDrugItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<{
    drugA: string;
    drugB: string;
    res: PairwiseYSiteResult;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const dedup = new Map<string, MatrixDrugItem>();
    for (const d of initialDrugs) {
      if (!dedup.has(d.genericName.toLowerCase())) {
        dedup.set(d.genericName.toLowerCase(), d);
      }
    }
    setSelectedDrugs(Array.from(dedup.values()));
    setSelectedDetail(null);
    setSearchQuery('');
  }, [isOpen, initialDrugs]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const selectedNames = new Set(selectedDrugs.map((d) => d.genericName.toLowerCase()));
    return formulary
      .filter(
        (d) =>
          d.genericName.toLowerCase().includes(q) &&
          !selectedNames.has(d.genericName.toLowerCase())
      )
      .slice(0, 6);
  }, [searchQuery, formulary, selectedDrugs]);

  if (!isOpen) return null;

  const handleAddDrug = (drug: FormularyDrug) => {
    setSelectedDrugs((prev) => [
      ...prev,
      { id: drug.id, genericName: drug.genericName },
    ]);
    setSearchQuery('');
  };

  const handleRemoveDrug = (genericName: string) => {
    setSelectedDrugs((prev) =>
      prev.filter((d) => d.genericName.toLowerCase() !== genericName.toLowerCase())
    );
    setSelectedDetail(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 animate-scale-in">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Grid3x3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {isAr
                  ? 'مصفوفة التوافق الوريدي التفاعلية (Y-Site Compatibility Matrix)'
                  : 'Interactive IV Y-Site Compatibility Matrix'}
              </h3>
              <p className="text-xs text-slate-500">
                {isAr
                  ? 'أضف الأدوية المتزامنة لفحص التعارض الوريدي واضغط على أي خلية لعرض التوصية السريرية'
                  : 'Add concurrent IV medications and click any cell for clinical guidance'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Add Drug Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isAr
                ? 'أضف مادة فعالة للمقارنة (مثال: Ceftriaxone, Calcium, Furosemide)...'
                : 'Add Active Ingredient to compare (e.g. Ceftriaxone, Calcium, Furosemide)...'
            }
            className="w-full pl-10 pr-4 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:border-sky-500 outline-none"
          />
          {searchMatches.length > 0 && (
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {searchMatches.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleAddDrug(d)}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-slate-900 cursor-pointer"
                >
                  <span className="truncate">{d.genericName}</span>
                  <Plus className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Active Drugs Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {selectedDrugs.map((d) => (
            <span
              key={d.genericName}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200"
            >
              <span>{d.genericName}</span>
              <button
                type="button"
                onClick={() => handleRemoveDrug(d.genericName)}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>C = {isAr ? 'متوافق / بدون تعارض مسجل' : 'No Known Conflict'}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>W = {isAr ? 'حذر / غسل اللاين بـ NS' : 'Caution / Flush Line'}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>I = {isAr ? 'غير متوافق (لاين منفصل)' : 'Incompatible (Separate Line)'}</span>
          </span>
        </div>

        {/* N x N Compatibility Matrix */}
        {selectedDrugs.length < 2 ? (
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-8 text-center text-xs font-semibold text-slate-500">
            {isAr
              ? 'أضف دواءين على الأقل لعرض مصفوفة التوافق.'
              : 'Add at least 2 medications to display the compatibility matrix.'}
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="p-2.5 text-left font-extrabold text-slate-600 sticky left-0 bg-slate-50">
                    Medication
                  </th>
                  {selectedDrugs.map((col) => (
                    <th
                      key={col.genericName}
                      className="p-2 text-center font-extrabold text-slate-800 min-w-[90px]"
                    >
                      {col.genericName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedDrugs.map((row, rowIdx) => (
                  <tr key={row.genericName}>
                    <td className="p-2.5 font-extrabold text-slate-900 bg-slate-50/70 sticky left-0 whitespace-nowrap">
                      {row.genericName}
                    </td>
                    {selectedDrugs.map((col, colIdx) => {
                      if (rowIdx === colIdx) {
                        return (
                          <td
                            key={col.genericName}
                            className="p-2 text-center bg-slate-100/70 text-slate-400 font-mono"
                          >
                            —
                          </td>
                        );
                      }
                      const res = checkPairwiseYSite(row, col);
                      const badge =
                        res.status === 'incompatible'
                          ? {
                              code: 'I',
                              cls: 'bg-rose-100 hover:bg-rose-200 text-rose-900 border-rose-300',
                            }
                          : res.status === 'caution'
                            ? {
                                code: 'W',
                                cls: 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300',
                              }
                            : {
                                code: 'C',
                                cls: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200',
                              };

                      return (
                        <td key={col.genericName} className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedDetail({
                                drugA: row.genericName,
                                drugB: col.genericName,
                                res,
                              })
                            }
                            className={`w-full py-1.5 px-2 rounded-lg border font-mono font-black text-xs cursor-pointer transition-colors ${badge.cls}`}
                          >
                            {badge.code}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Selected Cell Rationale */}
        {selectedDetail && (
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            className={`rounded-2xl border p-4 text-xs space-y-1 animate-fade-in-up ${
              selectedDetail.res.status === 'incompatible'
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : selectedDetail.res.status === 'caution'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-950'
            }`}
          >
            <div className="font-extrabold">
              {selectedDetail.drugA} + {selectedDetail.drugB}
            </div>
            <p className="font-semibold">
              {isAr ? selectedDetail.res.messageAr : selectedDetail.res.messageEn}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
