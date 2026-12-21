import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Globe, Loader2, Search, X } from 'lucide-react';
import {
  IV_ROUTE_OPTIONS,
  type DoseUnit,
  type FormularyDrug,
  type FrequencyKey,
  type NewDrugFormState,
  type UILang,
} from '../types/pharmacy';
import { FREQUENCY_CONFIG, VALID_DOSE_UNITS } from '../utils/calculations';
import { searchRxNormIngredients, type RxNormIngredientMatch } from '../utils/rxnorm';

interface QuickAddModalProps {
  isOpen: boolean;
  weightKg: number | string;
  formulary: FormularyDrug[];
  lang: UILang;
  newDrugForm: NewDrugFormState;
  onChange: (form: NewDrugFormState) => void;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function QuickAddModal({
  isOpen,
  weightKg,
  formulary,
  lang,
  newDrugForm,
  onChange,
  onClose,
  onSubmit,
}: QuickAddModalProps) {
  const isAr = lang === 'ar';
  const [rxQuery, setRxQuery] = useState('');
  const [rxResults, setRxResults] = useState<RxNormIngredientMatch[]>([]);
  const [isSearchingRx, setIsSearchingRx] = useState(false);

  const existingMatches = useMemo(() => {
    const q = rxQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return formulary
      .filter((d) => d.genericName.toLowerCase().includes(q))
      .slice(0, 4);
  }, [rxQuery, formulary]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleRxSearch = async () => {
    if (rxQuery.trim().length < 2) return;
    setIsSearchingRx(true);
    const matches = await searchRxNormIngredients(rxQuery);
    setRxResults(matches);
    setIsSearchingRx(false);
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-lg w-full p-6 space-y-4 animate-scale-in max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              {isAr ? '+ إضافة مادة فعالة جديدة' : '+ Add Active Ingredient to Formulary'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? `ابحث في الأدوية الموجودة أو RxNorm وأضف المادة الفعالة لوزن (${weightKg} كجم)`
                : `Search existing formulary or RxNorm for weight (${weightKg} kg)`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Unified Existing + RxNorm Lookup */}
        <div className="bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/70 rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-sky-900 dark:text-sky-300">
            <span className="flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>
                {isAr
                  ? 'بحث عن المادة الفعالة (دليل المستشفى + RxNorm)'
                  : 'Search Active Ingredient (Formulary + RxNorm API)'}
              </span>
            </span>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              dir="auto"
              value={rxQuery}
              onChange={(e) => setRxQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleRxSearch();
                }
              }}
              placeholder={
                isAr
                  ? 'اكتب اسم المادة الفعالة (مثال: Ertapenem, Tigecycline)...'
                  : 'Type Active Ingredient (e.g. Ertapenem, Tigecycline)...'
              }
              className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-sky-200 dark:border-slate-700 rounded-xl outline-none focus:border-sky-500"
            />
            <button
              type="button"
              onClick={handleRxSearch}
              disabled={isSearchingRx}
              className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              {isSearchingRx ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>RxNorm</span>
            </button>
          </div>

          {existingMatches.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-2 space-y-1">
              <div className="text-[10px] font-extrabold text-amber-800" dir="rtl">
                موجود بالفعل في قاعدة البيانات:
              </div>
              {existingMatches.map((d) => (
                <div
                  key={d.id}
                  className="text-xs font-bold text-amber-950 flex items-center justify-between"
                >
                  <span>{d.genericName}</span>
                  <span className="font-mono text-[10px]">
                    {d.finalConcMgMl} {d.doseUnit}/mL
                  </span>
                </div>
              ))}
            </div>
          )}

          {rxResults.length > 0 && (
            <div className="max-h-32 overflow-y-auto divide-y divide-sky-100 dark:divide-slate-700 bg-white dark:bg-slate-800 rounded-xl border border-sky-200/70 dark:border-slate-700">
              {rxResults.map((m) => (
                <button
                  key={`${m.rxcui}_${m.name}`}
                  type="button"
                  onClick={() => {
                    onChange({
                      ...newDrugForm,
                      genericName: m.name,
                      tradeName: m.name,
                      reference: `RxNorm #${m.rxcui} (NIH NLM)`,
                    });
                    setRxResults([]);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-sky-50 dark:hover:bg-slate-700 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{m.name}</span>
                  <span className="text-[10px] font-mono text-sky-700 dark:text-sky-400 shrink-0">
                    RxCUI: {m.rxcui}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'المادة الفعالة*' : 'Active Ingredient*'}
              </label>
              <input
                type="text"
                dir="auto"
                required
                value={newDrugForm.genericName}
                onChange={(e) =>
                  onChange({
                    ...newDrugForm,
                    genericName: e.target.value,
                    tradeName: e.target.value,
                  })
                }
                placeholder="e.g. Ertapenem"
                className="w-full p-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'التصنيف التخصصي' : 'Specialty Category'}
              </label>
              <select
                value={newDrugForm.category}
                onChange={(e) => onChange({ ...newDrugForm, category: e.target.value })}
                className="w-full p-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:border-sky-500"
              >
                <option value="Antimicrobials">Antimicrobials</option>
                <option value="Analgesia & ICU">Analgesia &amp; ICU</option>
                <option value="Cardiology & Cath">Cardiology &amp; Cath</option>
                <option value="GI & Antiemetics">GI &amp; Antiemetics</option>
                <option value="Steroids & Blood">Steroids &amp; Blood</option>
                <option value="Neurology">Neurology</option>
                <option value="Electrolytes & Endocrine">Electrolytes &amp; Endocrine</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'الوحدة*' : 'Unit*'}
              </label>
              <select
                value={newDrugForm.doseUnit}
                onChange={(e) =>
                  onChange({ ...newDrugForm, doseUnit: e.target.value as DoseUnit })
                }
                className="w-full p-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:border-sky-500"
              >
                {VALID_DOSE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Conc ({newDrugForm.doseUnit}/mL)*
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={newDrugForm.finalConcMgMl}
                onChange={(e) => onChange({ ...newDrugForm, finalConcMgMl: e.target.value })}
                className="w-full p-2 text-xs font-black font-mono bg-sky-50 dark:bg-sky-950/50 text-slate-900 dark:text-sky-200 border border-sky-500 dark:border-sky-400 rounded-lg outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Dose ({newDrugForm.doseUnit}/kg)*
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={newDrugForm.doseMgPerKg}
                onChange={(e) => onChange({ ...newDrugForm, doseMgPerKg: e.target.value })}
                className="w-full p-2 text-xs font-bold font-mono bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Max ({newDrugForm.doseUnit})
              </label>
              <input
                type="number"
                value={newDrugForm.maxSingleMg}
                onChange={(e) => onChange({ ...newDrugForm, maxSingleMg: e.target.value })}
                className="w-full p-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'التكرار' : 'Frequency'}
              </label>
              <select
                value={newDrugForm.frequency}
                onChange={(e) =>
                  onChange({ ...newDrugForm, frequency: e.target.value as FrequencyKey })
                }
                className="w-full p-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:border-sky-500"
              >
                {Object.keys(FREQUENCY_CONFIG).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isAr ? 'طريقة الإعطاء' : 'Route'}
              </label>
              <input
                type="text"
                list="quickadd-route-options"
                value={newDrugForm.route}
                placeholder={isAr ? 'اختر أو اكتب...' : 'Pick or type...'}
                onChange={(e) => onChange({ ...newDrugForm, route: e.target.value })}
                className="w-full p-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:border-sky-500"
              />
              <datalist id="quickadd-route-options">
                {IV_ROUTE_OPTIONS.map((rt) => (
                  <option key={rt} value={rt} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isAr ? 'تعليمات التحضير والتخفيف' : 'Preparation & Dilution Instructions'}
            </label>
            <input
              type="text"
              dir="auto"
              value={newDrugForm.prepInstructions}
              onChange={(e) => onChange({ ...newDrugForm, prepInstructions: e.target.value })}
              className="w-full p-2 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white rounded-xl cursor-pointer"
            >
              {isAr ? 'حفظ في الدليل الدوائي' : 'Save to Formulary'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
