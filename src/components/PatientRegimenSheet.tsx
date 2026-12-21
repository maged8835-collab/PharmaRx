import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Beaker,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  FileSpreadsheet,
  Gauge,
  Grid3x3,
  History,
  PlayCircle,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  StopCircle,
  Trash2,
} from 'lucide-react';
import {
  IV_ROUTE_OPTIONS,
  type AutoFilledDrug,
  type ComputedRegimenItem,
  type FormularyDrug,
  type FrequencyKey,
  type PatientInfo,
  type UILang,
} from '../types/pharmacy';
import {
  computeAutoFilledDrug,
  FREQUENCY_CONFIG,
  sanitizeWeightKg,
} from '../utils/calculations';
import {
  calculateDrawUpVolume,
  checkRegimenCompatibility,
  getPatientClinicalAlerts,
} from '../utils/clinicalSafety';
import { ConfirmDialog } from './ConfirmDialog';
import { SchwartzEgfrWidget } from './SchwartzEgfrWidget';
import { YSiteMatrixModal } from './YSiteMatrixModal';

interface PatientRegimenSheetProps {
  patient: PatientInfo;
  formulary: FormularyDrug[];
  computedRegimen: ComputedRegimenItem[];
  stickersCount: number;
  isReadOnly?: boolean;
  lang: UILang;
  onGoToAutoFill: () => void;
  onExportCsv: () => void;
  onGoToLabels: () => void;
  onOpenPumpForDrug?: (drugName: string) => void;
  onToggleRenalImpairment?: (enabled: boolean) => void;
  onQuickAddDrug: (drug: AutoFilledDrug) => void;
  onToggleSlotPrepared: (regimenId: string, slotIndex: number) => void;
  onUpdateItem: (
    regimenId: string,
    field: 'frequency' | 'startTime' | 'route',
    value: string
  ) => void;
  onToggleStopItem?: (regimenId: string) => void;
  onRemoveItem: (regimenId: string) => void;
}

export function PatientRegimenSheet({
  patient,
  formulary,
  computedRegimen,
  stickersCount,
  isReadOnly = false,
  lang,
  onGoToAutoFill,
  onExportCsv,
  onGoToLabels,
  onOpenPumpForDrug,
  onToggleRenalImpairment,
  onQuickAddDrug,
  onToggleSlotPrepared,
  onUpdateItem,
  onToggleStopItem,
  onRemoveItem,
}: PatientRegimenSheetProps) {
  const isAr = lang === 'ar';
  const [openDrawHelperId, setOpenDrawHelperId] = useState<string | null>(null);
  const [stockConcByRegimen, setStockConcByRegimen] = useState<Record<string, string>>({});
  const [quickQuery, setQuickQuery] = useState('');
  const [pendingRemoveItem, setPendingRemoveItem] = useState<ComputedRegimenItem | null>(null);
  const [isMatrixOpen, setIsMatrixOpen] = useState(false);
  const [isSchwartzOpen, setIsSchwartzOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isAlertsCollapsed, setIsAlertsCollapsed] = useState(false);

  const regimenHistory = useMemo(
    () =>
      computedRegimen
        .filter((item) => item.lastModifiedBy || item.lastModifiedAt || item.lastChangeNote)
        .sort((a, b) =>
          (b.lastModifiedAt || '').localeCompare(a.lastModifiedAt || '')
        ),
    [computedRegimen]
  );

  const activeRegimenOnly = useMemo(
    () => computedRegimen.filter((item) => !item.isStopped),
    [computedRegimen]
  );

  const compatibilityAlerts = useMemo(
    () => checkRegimenCompatibility(activeRegimenOnly),
    [activeRegimenOnly]
  );

  const clinicalGuardrails = useMemo(
    () => getPatientClinicalAlerts(patient, activeRegimenOnly),
    [patient, activeRegimenOnly]
  );

  const quickSearchResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const w = sanitizeWeightKg(patient.weightKg);
    return formulary
      .filter((d) => d.genericName.toLowerCase().includes(q))
      .slice(0, 6)
      .map((d) => computeAutoFilledDrug(d, w));
  }, [quickQuery, formulary, patient.weightKg]);

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-[0_2px_16px_rgba(15,23,42,0.03)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
              <span>
                {isAr ? 'شيت العلاجات النشطة — ' : 'Patient Active Medication Sheet — '}
                <span dir="auto" className="text-sky-800 dark:text-sky-400">
                  {patient.fullName || 'Unnamed Patient'}
                </span>
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              MRN: <strong className="font-mono">{patient.mrn || '—'}</strong> |{' '}
              {isAr ? 'القسم:' : 'Department:'}{' '}
              <strong>{patient.ward || '—'}</strong> |{' '}
              {isAr ? 'الوزن:' : 'Weight:'}{' '}
              <strong className="font-mono">{patient.weightKg} kg</strong> |{' '}
              {isAr ? 'إجمالي ملصقات 24 ساعة:' : 'Total 24h Stickers:'}{' '}
              <strong className="font-mono">{stickersCount}</strong>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setIsMatrixOpen(true)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 flex items-center gap-1.5 cursor-pointer"
            >
              <Grid3x3 className="w-3.5 h-3.5" />
              <span>{isAr ? 'مصفوفة Y-Site' : 'Y-Site Matrix'}</span>
            </button>

            {onToggleRenalImpairment && (
              <button
                type="button"
                onClick={() => setIsSchwartzOpen((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isSchwartzOpen
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>eGFR (Schwartz)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsHistoryOpen((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                isHistoryOpen
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `السجل (${regimenHistory.length})`
                  : `History (${regimenHistory.length})`}
              </span>
            </button>

            <button
              onClick={onGoToAutoFill}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'جدول كل الأدوية' : 'All Meds Table'}</span>
            </button>

            <button
              onClick={onExportCsv}
              disabled={computedRegimen.length === 0}
              className="px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{isAr ? 'تصدير Excel (.CSV)' : 'Export Excel (.CSV)'}</span>
            </button>

            <button
              onClick={onGoToLabels}
              disabled={computedRegimen.length === 0}
              className="px-4 py-2 rounded-xl text-xs font-extrabold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>
                {isAr ? `طباعة الملصقات (${stickersCount})` : `Print Labels (${stickersCount})`}
              </span>
            </button>
          </div>
        </div>

        {/* Inline Quick-Add Medication Search */}
        {!isReadOnly && (
          <div className="relative pt-3 border-t border-slate-100">
            <div className="relative">
              <Search className="w-4 h-4 text-sky-600 absolute left-3.5 top-3" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={
                  isAr
                    ? 'إضافة سريعة: اكتب اسم المادة الفعالة (مثال: Vancomycin, Meropenem, Furosemide)...'
                    : 'Quick add by Active Ingredient (e.g. Vancomycin, Meropenem)...'
                }
                className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm font-semibold bg-sky-50/50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-sky-200 dark:border-slate-700 rounded-2xl focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none transition-all"
              />
            </div>

            {quickSearchResults.length > 0 && (
              <div className="mt-2 bg-white border border-slate-200 rounded-2xl shadow-lg divide-y divide-slate-100 overflow-hidden animate-fade-in-up">
                {quickSearchResults.map((drug) => (
                  <div
                    key={drug.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-sky-50/50"
                  >
                    <div>
                      <div className="font-extrabold text-xs sm:text-sm text-slate-900 flex items-center gap-2">
                        <span>{drug.genericName}</span>
                        {drug.highAlert && (
                          <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded-full font-extrabold">
                            HIGH-ALERT
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {drug.finalDoseMg} {drug.doseUnit} ({drug.effectiveDosePerKg}{' '}
                        {drug.doseUnit}/kg) → <strong className="text-sky-700">{drug.finalVolumeMl} mL</strong> •{' '}
                        {drug.activeFrequency} {drug.route}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onQuickAddDrug(drug);
                        setQuickQuery('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إضافة للشيت' : 'Add'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {isSchwartzOpen && onToggleRenalImpairment && (
        <SchwartzEgfrWidget
          patient={patient}
          isReadOnly={isReadOnly}
          lang={lang}
          onToggleRenalImpairment={onToggleRenalImpairment}
        />
      )}

      {isHistoryOpen && (
        <div className="bg-white rounded-3xl border border-sky-200/80 p-4 sm:p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)] space-y-3 animate-fade-in-up">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
              <History className="w-4 h-4 text-sky-600" />
              <span>
                {isAr
                  ? 'سجل تعديلات علاجات المريض (Regimen Audit Trail)'
                  : 'Medication Regimen Change History'}
              </span>
            </h3>
            <span className="text-[11px] font-mono font-bold text-slate-500">
              {regimenHistory.length} {isAr ? 'تعديلات' : 'entries'}
            </span>
          </div>

          {regimenHistory.length === 0 ? (
            <p className="text-xs text-slate-500">
              {isAr
                ? 'سيظهر هنا تاريخ الإضافات والتعديلات الأخيرة عند تحديث العلاجات.'
                : 'Recent additions and dose/route updates will appear here.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {regimenHistory.map((h) => (
                <div
                  key={`hist_${h.regimenId}`}
                  className="py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-slate-900">{h.genericName}</span>
                    {h.lastChangeNote && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 font-mono text-[11px]">
                        {h.lastChangeNote}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2">
                    <span className="font-bold text-slate-700">
                      {h.lastModifiedBy || 'Pharmacist'}
                    </span>
                    {h.lastModifiedAt && (
                      <span>
                        {new Date(h.lastModifiedAt).toLocaleString([], {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* IV Y-Site Compatibility & Clinical Guardrails */}
      {(compatibilityAlerts.length > 0 || clinicalGuardrails.length > 0) && (
        <div className="space-y-2 animate-fade-in-up">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 text-xs">
            <div className="flex items-center gap-2 font-extrabold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {isAr
                  ? `تنبيهات التوافق الوريدي والسلامة السريرية (${compatibilityAlerts.length + clinicalGuardrails.length})`
                  : `IV Y-Site & Clinical Safety Alerts (${compatibilityAlerts.length + clinicalGuardrails.length})`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsAlertsCollapsed((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-900 dark:text-amber-200 cursor-pointer"
            >
              <span>
                {isAlertsCollapsed
                  ? isAr
                    ? 'عرض التفاصيل'
                    : 'Show Alerts'
                  : isAr
                    ? 'طي التنبيهات'
                    : 'Collapse'}
              </span>
              {isAlertsCollapsed ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {!isAlertsCollapsed && (
            <div className="space-y-2.5">
              {compatibilityAlerts.map((alert) => (
            <div
              key={alert.id}
              dir={isAr ? 'rtl' : 'ltr'}
              className={`rounded-2xl border p-4 flex items-start gap-3 shadow-2xs ${
                alert.severity === 'critical'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800/70 text-rose-950 dark:text-rose-100'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/70 text-amber-950 dark:text-amber-100'
              }`}
            >
              <AlertOctagon
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  alert.severity === 'critical' ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
                }`}
              />
              <div className="text-xs space-y-1">
                <div className="font-extrabold flex items-center gap-2 flex-wrap">
                  <span>
                    {alert.severity === 'critical'
                      ? isAr
                        ? 'تحذير حرج — عدم توافق وريدي:'
                        : 'Critical IV Incompatibility:'
                      : isAr
                        ? 'تنبيه توافق وريدي (Y-Site):'
                        : 'IV Y-Site Compatibility Alert:'}
                  </span>
                  <span className="bg-white/80 dark:bg-slate-900/80 px-2 py-0.5 rounded border border-current/20 font-mono">
                    {alert.drugA} + {alert.drugB}
                  </span>
                </div>
                <p className="font-semibold leading-relaxed">{alert.message}</p>
              </div>
            </div>
          ))}

          {clinicalGuardrails.map((guard) => (
            <div
              key={guard.id}
              dir={isAr ? 'rtl' : 'ltr'}
              className={`rounded-2xl border p-4 flex items-start gap-3 shadow-2xs ${
                guard.severity === 'critical'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800/70 text-rose-950 dark:text-rose-100'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/70 text-amber-950 dark:text-amber-100'
              }`}
            >
              <ShieldAlert
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  guard.severity === 'critical' ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
                }`}
              />
              <div className="text-xs space-y-1">
                <div className="font-extrabold">
                  {guard.title} — {guard.drugName}
                </div>
                <p className="font-semibold leading-relaxed">{guard.message}</p>
              </div>
            </div>
          ))}
            </div>
          )}
        </div>
      )}

      {computedRegimen.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <p className="text-slate-500 font-semibold text-sm" dir="rtl">
            {isAr
              ? 'لا توجد علاجات مضافة لهذا المريض بعد. استخدم شريط الإضافة السريعة بالأعلى أو افتح جدول كل الأدوية.'
              : "No medications added to this patient's sheet yet."}
          </p>
          <button
            onClick={onGoToAutoFill}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            {isAr ? 'فتح جدول كل الأدوية' : 'Go to All Drugs Auto-Fill Table'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {computedRegimen.map((item) => {
            const isDrawHelperOpen = openDrawHelperId === item.regimenId;
            const stockConc = Number(stockConcByRegimen[item.regimenId] ?? item.finalConcMgMl);
            const drawCalc = calculateDrawUpVolume(
              item.finalDoseMg,
              stockConc,
              item.finalVolumeMl
            );
            const preparedSet = new Set(item.preparedSlots || []);

            return (
              <div
                key={item.regimenId}
                className={`rounded-3xl border shadow-[0_2px_16px_rgba(15,23,42,0.03)] p-5 sm:p-6 transition-all hover:shadow-[0_4px_20px_rgba(15,23,42,0.06)] ${
                  item.isStopped
                    ? 'bg-slate-50/80 border-slate-300 opacity-75'
                    : item.highAlert
                      ? 'bg-white border-rose-300/80'
                      : 'bg-white border-slate-200/80'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3
                        className={`text-lg font-black ${
                          item.isStopped ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {item.genericName}
                      </h3>
                      <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full font-mono">
                        {item.route} ({item.finalConcMgMl} {item.doseUnit}/mL)
                      </span>
                      {item.highAlert && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 rounded-full">
                          <AlertTriangle className="w-3 h-3" />
                          HIGH-ALERT
                        </span>
                      )}
                      {item.isStopped && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-slate-200 text-slate-800 border border-slate-300 px-2.5 py-0.5 rounded-full">
                          <StopCircle className="w-3 h-3 text-rose-600" />
                          {isAr
                            ? `موقوف ${item.stoppedAt || ''} • لا يتكرر`
                            : `Stopped ${item.stoppedAt || ''} • Won't Repeat`}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      <strong>Preparation:</strong> {item.prepInstructions}
                    </p>
                    {item.lastModifiedBy && (
                      <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                        <History className="w-3 h-3 text-sky-600" />
                        <span>
                          {item.lastModifiedBy}
                          {item.lastChangeNote ? ` • ${item.lastChangeNote}` : ''}
                          {item.lastModifiedAt
                            ? ` (${new Date(item.lastModifiedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })})`
                            : ''}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-[11px] font-bold text-slate-500 uppercase">
                        Dose ({item.doseMgPerKg} {item.doseUnit}/kg)
                      </div>
                      <div className="text-lg font-extrabold text-slate-900 font-mono tabular-nums">
                        {item.finalDoseMg} {item.doseUnit}
                      </div>
                      {item.isCapped && (
                        <span className="inline-block text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                          Max Capped
                        </span>
                      )}
                    </div>

                    <div className="bg-sky-50 border-2 border-sky-600 px-3.5 py-1.5 rounded-xl text-center">
                      <div className="text-[10px] font-extrabold text-sky-800 uppercase">
                        Final Vol
                      </div>
                      <div className="text-xl font-black text-sky-900 font-mono tabular-nums">
                        {item.finalVolumeMl} ml
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenDrawHelperId(isDrawHelperOpen ? null : item.regimenId)
                      }
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                        isDrawHelperOpen
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                      }`}
                      title="Stock Vial Draw-Up & Dilution Helper"
                    >
                      <Beaker className="w-3.5 h-3.5" />
                      <span>{isAr ? 'السحب' : 'Draw'}</span>
                    </button>

                    {onOpenPumpForDrug &&
                      item.route.toLowerCase().includes('infusion') && (
                        <button
                          type="button"
                          onClick={() => onOpenPumpForDrug(item.genericName)}
                          className="px-2.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1 cursor-pointer transition-colors"
                          title={isAr ? 'فتح حاسبة مضخة المحقنة لهذا الدواء' : 'Open Syringe Pump Calculator'}
                        >
                          <Gauge className="w-3.5 h-3.5 text-sky-400" />
                          <span>Pump</span>
                        </button>
                      )}

                    {!isReadOnly && onToggleStopItem && (
                      <button
                        type="button"
                        onClick={() => onToggleStopItem(item.regimenId)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                          item.isStopped
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                        }`}
                        title={
                          item.isStopped
                            ? isAr
                              ? 'استئناف التكرار في الورديات القادمة'
                              : 'Resume recurring order'
                            : isAr
                              ? 'إيقاف وعدم التكرار في الورديات القادمة'
                              : 'Stop recurring order (discontinue)'
                        }
                      >
                        {item.isStopped ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>{isAr ? 'استئناف' : 'Resume'}</span>
                          </>
                        ) : (
                          <>
                            <StopCircle className="w-3.5 h-3.5" />
                            <span>{isAr ? 'إيقاف' : 'Stop'}</span>
                          </>
                        )}
                      </button>
                    )}

                    {!isReadOnly && (
                      <button
                        onClick={() => setPendingRemoveItem(item)}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                        title={isAr ? 'حذف الدواء من الشيت' : 'Remove from patient sheet'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {isDrawHelperOpen && (
                  <div className="mt-3 p-3.5 rounded-xl bg-indigo-50/80 border border-indigo-200 flex flex-wrap items-center justify-between gap-3 animate-fade-in-up">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-indigo-950" dir={isAr ? 'rtl' : 'ltr'}>
                        {isAr
                          ? `تركيز الفيال/الأمبول المتاح (${item.doseUnit}/mL):`
                          : `Available vial/ampoule conc (${item.doseUnit}/mL):`}
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        min="0.01"
                        value={stockConcByRegimen[item.regimenId] ?? item.finalConcMgMl}
                        onChange={(e) =>
                          setStockConcByRegimen((prev) => ({
                            ...prev,
                            [item.regimenId]: e.target.value,
                          }))
                        }
                        className="w-20 px-2 py-1 text-xs font-mono font-black bg-white border border-indigo-400 rounded-lg text-indigo-950"
                      />
                    </div>
                    <div
                      className="text-xs font-bold text-indigo-950 flex flex-wrap items-center gap-2"
                      dir={isAr ? 'rtl' : 'ltr'}
                    >
                      <span>
                        {isAr ? 'اسحب من الدواء:' : 'Draw drug:'}{' '}
                        <strong className="font-mono text-sm text-sky-800">
                          {drawCalc.drawDrugMl} mL
                        </strong>
                      </span>
                      <span>+</span>
                      <span>
                        {isAr
                          ? `أضف مذيب (${item.diluent}):`
                          : `Add diluent (${item.diluent}):`}{' '}
                        <strong className="font-mono text-sm text-indigo-800">
                          {drawCalc.diluentToAddMl} mL
                        </strong>
                      </span>
                      <span>=</span>
                      <span>
                        {isAr ? 'الإجمالي:' : 'Total:'}{' '}
                        <strong className="font-mono text-sm">{item.finalVolumeMl} mL</strong>
                      </span>
                      {drawCalc.isStockInsufficient && (
                        <span className="text-[11px] bg-rose-100 text-rose-800 px-2 py-0.5 rounded">
                          {isAr
                            ? 'تركيز الفيال أقل من التركيز النهائي!'
                            : 'Vial concentration is lower than target!'}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="pt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        {isAr ? 'الجدول (24/12/8h)' : 'Schedule (Freq)'}
                      </label>
                      <select
                        disabled={isReadOnly}
                        value={item.frequency}
                        onChange={(e) =>
                          onUpdateItem(item.regimenId, 'frequency', e.target.value as FrequencyKey)
                        }
                        className="w-full p-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg disabled:opacity-60"
                      >
                        {Object.entries(FREQUENCY_CONFIG).map(([key, cfg]) => (
                          <option key={key} value={key}>
                            {cfg.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        {isAr ? 'طريقة الإعطاء' : 'Route'}
                      </label>
                      <input
                        type="text"
                        list={`route-options-${item.regimenId}`}
                        disabled={isReadOnly}
                        value={item.route}
                        placeholder={isAr ? 'اختر أو اكتب...' : 'Pick or type...'}
                        onChange={(e) => onUpdateItem(item.regimenId, 'route', e.target.value)}
                        className="w-full p-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-sky-500 disabled:opacity-60"
                      />
                      <datalist id={`route-options-${item.regimenId}`}>
                        {IV_ROUTE_OPTIONS.map((rt) => (
                          <option key={rt} value={rt} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        {isAr ? 'أول جرعة' : 'Start Time'}
                      </label>
                      <input
                        type="time"
                        disabled={isReadOnly}
                        value={item.startTime}
                        onChange={(e) => onUpdateItem(item.regimenId, 'startTime', e.target.value)}
                        className="w-full p-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5 flex items-center justify-between gap-2 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-sky-600" />
                        <span>
                          {isAr
                            ? `جدول 24 ساعة (${preparedSet.size}/${item.scheduleSlots.length} جاهز)`
                            : `24h Schedule (${preparedSet.size}/${item.scheduleSlots.length} Prepared)`}
                        </span>
                      </span>
                      <span className="text-[10px] text-slate-400 normal-case" dir={isAr ? 'rtl' : 'ltr'}>
                        {isAr
                          ? 'اضغط على الجرعة لتعليمها كـ "تم التحضير ✓"'
                          : 'Click a dose slot to mark "Prepared ✓"'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.scheduleSlots.map((slot) => {
                        const isPrepared = preparedSet.has(slot.index);
                        return (
                          <button
                            key={slot.index}
                            type="button"
                            disabled={isReadOnly}
                            onClick={() => onToggleSlotPrepared(item.regimenId, slot.index)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono flex items-center gap-2 tabular-nums transition-all cursor-pointer disabled:cursor-not-allowed ${
                              isPrepared
                                ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-300/60'
                                : 'bg-slate-900 text-white hover:bg-slate-800'
                            }`}
                          >
                            {isPrepared ? (
                              <Check className="w-3.5 h-3.5 text-emerald-100" />
                            ) : (
                              <span className="text-sky-300">#{slot.index}</span>
                            )}
                            <span>{slot.timeStr}</span>
                            <span className="opacity-50">|</span>
                            <span className={isPrepared ? 'text-emerald-100' : 'text-amber-300'}>
                              {slot.dateStr}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingRemoveItem)}
        title={isAr ? 'تأكيد حذف الدواء' : 'Confirm Remove Medication'}
        message={
          isAr
            ? `هل تريد حذف "${pendingRemoveItem?.genericName}" من شيت المريض الحالي؟`
            : `Remove "${pendingRemoveItem?.genericName}" from this patient's sheet?`
        }
        confirmLabel={isAr ? 'حذف الدواء' : 'Remove'}
        cancelLabel={isAr ? 'إلغاء' : 'Cancel'}
        onCancel={() => setPendingRemoveItem(null)}
        onConfirm={() => {
          if (pendingRemoveItem) {
            onRemoveItem(pendingRemoveItem.regimenId);
            setPendingRemoveItem(null);
          }
        }}
      />

      <YSiteMatrixModal
        isOpen={isMatrixOpen}
        initialDrugs={computedRegimen.map((r) => ({
          id: r.drugId,
          genericName: r.genericName,
        }))}
        formulary={formulary}
        lang={lang}
        onClose={() => setIsMatrixOpen(false)}
      />
    </div>
  );
}
