import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  ChevronDown,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Lock,
  LockOpen,
  LogOut,
  PackageCheck,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import {
  APPROVED_WARDS,
  type FormularyDrug,
  type PatientInfo,
  type SavedPatientRecord,
  type StatOrderStatus,
  type UILang,
} from '../types/pharmacy';
import { BatchNeedsView } from './BatchNeedsView';
import { ConfirmDialog } from './ConfirmDialog';
import { StatOrdersView } from './StatOrdersView';
import {
  getPatientDischargeDate,
  hasActiveMedicationsOnDate,
  isPatientDischarged,
} from '../utils/patientLifecycle';

interface PatientsBoardProps {
  patients: SavedPatientRecord[];
  formulary: FormularyDrug[];
  shiftDate: string;
  selectedWard?: string;
  onSelectedWardChange?: (ward: string) => void;
  currentUserId?: string;
  isAdmin: boolean;
  isLoading: boolean;
  lang: UILang;
  onRefresh: () => void;
  onOpenPatient: (record: SavedPatientRecord) => void;
  onCreatePatient: (patient: PatientInfo) => Promise<void>;
  onImportPatientsCsv: (e: ChangeEvent<HTMLInputElement>) => void;
  onImportLegacyExcelFiles: (files: FileList) => void;
  onToggleDischarge: (record: SavedPatientRecord, dischargedAt: string | null) => void;
  onUpdateStatStatus: (
    patientRecord: SavedPatientRecord,
    regimenId: string,
    nextStatus: StatOrderStatus
  ) => Promise<void>;
  onDeletePatient: (id: string) => void;
  onForceUnlock: (id: string) => void;
  onExportShiftCsv: (filteredPatients: SavedPatientRecord[]) => void;
}

function isActivelyLockedByOther(
  rec: SavedPatientRecord,
  currentUserId?: string
): boolean {
  if (!rec.locked_by_user_id || rec.locked_by_user_id === currentUserId) {
    return false;
  }
  if (!rec.locked_at) return false;
  const ageMs = Date.now() - new Date(rec.locked_at).getTime();
  return ageMs < 2 * 60 * 1000;
}

export function PatientsBoard({
  patients,
  formulary,
  shiftDate,
  selectedWard: controlledWard,
  onSelectedWardChange,
  currentUserId,
  isAdmin,
  isLoading,
  lang,
  onRefresh,
  onOpenPatient,
  onCreatePatient,
  onImportPatientsCsv,
  onImportLegacyExcelFiles,
  onToggleDischarge,
  onUpdateStatStatus,
  onDeletePatient,
  onForceUnlock,
  onExportShiftCsv,
}: PatientsBoardProps) {
  const isAr = lang === 'ar';
  const [searchQuery, setSearchQuery] = useState('');
  const [internalWard, setInternalWard] = useState('All');
  const selectedWard = controlledWard ?? internalWard;
  const setSelectedWard = (ward: string) => {
    setInternalWard(ward);
    onSelectedWardChange?.(ward);
  };
  const [boardSection, setBoardSection] = useState<'active' | 'batch' | 'stat' | 'discharged'>(
    'active'
  );
  const [dayFilterOnly, setDayFilterOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  useEffect(() => {
    if (!isNewModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsNewModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isNewModalOpen]);
  const [isCreating, setIsCreating] = useState(false);
  const [pendingDeletePatient, setPendingDeletePatient] = useState<SavedPatientRecord | null>(
    null
  );
  const [pendingDischargePatient, setPendingDischargePatient] = useState<SavedPatientRecord | null>(
    null
  );

  const [newForm, setNewForm] = useState<PatientInfo>({
    fullName: '',
    mrn: '',
    ward: 'PICU',
    weightKg: 10,
    ageYears: '',
    ageMonths: '',
    ageDays: '',
    renalImpairment: false,
    baseDate: shiftDate,
    defaultStartTime: '12:00',
  });

  const activePatients = useMemo(
    () => patients.filter((p) => !isPatientDischarged(p)),
    [patients]
  );

  const dischargedPatients = useMemo(
    () => patients.filter((p) => isPatientDischarged(p)),
    [patients]
  );

  const statOrdersCount = useMemo(
    () =>
      activePatients.reduce(
        (sum, p) => sum + (p.regimen || []).filter((r) => r.frequency === 'Stat').length,
        0
      ),
    [activePatients]
  );

  const sectionPatients = boardSection === 'discharged' ? dischargedPatients : activePatients;

  const wardCounts = useMemo(() => {
    const counts: Record<string, number> = { All: sectionPatients.length };
    for (const p of sectionPatients) {
      const w = (p.ward || 'General').trim() || 'General';
      counts[w] = (counts[w] || 0) + 1;
    }
    return counts;
  }, [sectionPatients]);

  const wards = useMemo(() => {
    const set = new Set(
      sectionPatients.map((p) => (p.ward || 'General').trim() || 'General')
    );
    return ['All', ...Array.from(set)];
  }, [sectionPatients]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return sectionPatients.filter((p) => {
      if (dayFilterOnly) {
        if (boardSection === 'discharged') {
          if (p.base_date !== shiftDate && getPatientDischargeDate(p) !== shiftDate) {
            return false;
          }
        } else if (!hasActiveMedicationsOnDate(p, shiftDate)) {
          return false;
        }
      }
      const wardLabel = (p.ward || 'General').trim() || 'General';
      if (selectedWard !== 'All' && wardLabel !== selectedWard) return false;
      if (!q) return true;
      return (
        p.patient_name.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        wardLabel.toLowerCase().includes(q)
      );
    });
  }, [sectionPatients, dayFilterOnly, shiftDate, searchQuery, selectedWard]);

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newForm.fullName.trim()) return;
    setIsCreating(true);
    await onCreatePatient(newForm);
    setIsCreating(false);
    setIsNewModalOpen(false);
    setNewForm({
      fullName: '',
      mrn: '',
      ward: 'PICU',
      weightKg: 10,
      ageYears: '',
      ageMonths: '',
      ageDays: '',
      renalImpairment: false,
      baseDate: new Date().toISOString().slice(0, 10),
      defaultStartTime: '12:00',
    });
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_2px_16px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3 overflow-x-clip">
        {/* Row 1: View Switcher + Primary Shift Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200/80">
            <button
              onClick={() => setBoardSection('active')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                boardSection === 'active'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isAr
                ? `النشطون (${activePatients.length})`
                : `Active (${activePatients.length})`}
            </button>
            <button
              onClick={() => setBoardSection('batch')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                boardSection === 'batch'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>{isAr ? 'احتياجات 24س' : '24h Batch'}</span>
            </button>
            <button
              onClick={() => setBoardSection('stat')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                boardSection === 'stat'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>
                {isAr ? `STAT (${statOrdersCount})` : `STAT (${statOrdersCount})`}
              </span>
            </button>
            <button
              onClick={() => setBoardSection('discharged')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                boardSection === 'discharged'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `الأرشيف (${dischargedPatients.length})`
                  : `Archive (${dischargedPatients.length})`}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              title={isAr ? 'تحديث القائمة' : 'Refresh'}
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsActionsMenuOpen((v) => !v)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200/80 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-sky-600" />
                <span>{isAr ? 'استيراد / تصدير' : 'Import / Export'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {isActionsMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setIsActionsMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-slate-200 shadow-xl p-1.5 z-30 space-y-1 animate-fade-in-up">
                    <label className="w-full px-3 py-2 rounded-xl text-xs font-bold text-indigo-800 hover:bg-indigo-50 flex items-center gap-2 cursor-pointer">
                      <FileSpreadsheet className="w-4 h-4 shrink-0" />
                      <span>
                        {isAr ? 'استيراد Excel قديم (.xlsx)' : 'Import Legacy Excel (.xlsx)'}
                      </span>
                      <input
                        type="file"
                        accept=".xlsx,.xls"
                        multiple
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length > 0) {
                            onImportLegacyExcelFiles(e.target.files);
                            e.target.value = '';
                            setIsActionsMenuOpen(false);
                          }
                        }}
                        className="hidden"
                      />
                    </label>

                    <label className="w-full px-3 py-2 rounded-xl text-xs font-bold text-sky-800 hover:bg-sky-50 flex items-center gap-2 cursor-pointer">
                      <Upload className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'استيراد مرضى (.csv)' : 'Import Patients (.csv)'}</span>
                      <input
                        type="file"
                        accept=".csv"
                        onChange={(e) => {
                          onImportPatientsCsv(e);
                          setIsActionsMenuOpen(false);
                        }}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={filteredPatients.length === 0}
                      onClick={() => {
                        onExportShiftCsv(filteredPatients);
                        setIsActionsMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-45 flex items-center gap-2 cursor-pointer text-left"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>
                        {isAr
                          ? `تصدير شيت الوردية (${filteredPatients.length})`
                          : `Export Shift CSV (${filteredPatients.length})`}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setIsNewModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-sky-400" />
              <span>{isAr ? '+ مريض جديد' : '+ New Patient'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Search + Date Scope + Ward Filter + View Mode */}
        {(boardSection === 'active' || boardSection === 'discharged') && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                dir={isAr ? 'rtl' : 'ltr'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isAr
                    ? 'بحث بالاسم، MRN، أو القسم...'
                    : 'Search name, MRN, or ward...'
                }
                className="w-full pl-9 pr-8 py-2 text-xs font-semibold bg-slate-50/80 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap min-w-0 max-w-full">
              <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setDayFilterOnly(false)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                    !dayFilterOnly
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isAr ? 'الكل' : 'All'}
                </button>
                <button
                  type="button"
                  onClick={() => setDayFilterOnly(true)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                    dayFilterOnly
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title={
                    isAr
                      ? `عرض المرضى المجدولين لوردية ${shiftDate} فقط`
                      : `Show only patients scheduled for ${shiftDate} shift`
                  }
                >
                  {isAr ? `وردية ${shiftDate.slice(5)}` : `Shift ${shiftDate.slice(5)}`}
                </button>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto max-w-full min-w-0">
                {wards.map((ward) => (
                  <button
                    key={ward}
                    onClick={() => setSelectedWard(ward)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      selectedWard === ward
                        ? 'bg-sky-600 text-white shadow-2xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span className="max-w-[120px] truncate">{ward}</span>
                    <span
                      className={`px-1 rounded-full text-[10px] font-mono ${
                        selectedWard === ward
                          ? 'bg-white/25 text-white'
                          : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-100'
                      }`}
                    >
                      {wardCounts[ward] ?? 0}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
                <button
                  onClick={() => setViewMode('cards')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'cards'
                      ? 'bg-white text-sky-700 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title={isAr ? 'عرض البطاقات' : 'Cards View'}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-white text-sky-700 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title={isAr ? 'عرض الجدول المدمج' : 'Compact Table View'}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {boardSection === 'batch' ? (
        <BatchNeedsView
          patients={patients}
          formulary={formulary}
          shiftDate={shiftDate}
          lang={lang}
        />
      ) : boardSection === 'stat' ? (
        <StatOrdersView
          patients={patients}
          formulary={formulary}
          lang={lang}
          onOpenPatient={onOpenPatient}
          onUpdateStatStatus={onUpdateStatStatus}
        />
      ) : isLoading ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-12 text-center text-sm font-bold text-slate-500 dark:text-slate-400 animate-pulse">
          {isAr
            ? 'جاري تحميل ملفات المرضى...'
            : 'Loading patient files...'}
        </div>
      ) : filteredPatients.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <p className="text-slate-500 font-semibold text-sm" dir={isAr ? 'rtl' : 'ltr'}>
            {dayFilterOnly
              ? isAr
                ? `لا يوجد مرضى مجدولون بتاريخ ${shiftDate}. يمكنك عرض كل المرضى النشطين أو إضافة مريض لهذا اليوم.`
                : `No patients scheduled specifically for ${shiftDate}. Show all active patients or add a patient for this shift.`
              : isAr
                ? 'لا توجد ملفات مرضى مطابقة حالياً. أضف أول مريض للوردية لبدء تجهيز العلاجات.'
                : 'No matching patient files found. Add a patient to begin preparing regimens.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {dayFilterOnly && (
              <button
                type="button"
                onClick={() => setDayFilterOnly(false)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-2xl text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'عرض كل النشطين' : 'Show All Active'}
              </button>
            )}
            <button
              onClick={() => setIsNewModalOpen(true)}
              className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إضافة مريض جديد' : 'Add New Patient'}</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_2px_16px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase">
                  <th className="py-3 px-4">{isAr ? 'المريض' : 'Patient'}</th>
                  <th className="py-3 px-3">MRN</th>
                  <th className="py-3 px-3">{isAr ? 'القسم' : 'Ward'}</th>
                  <th className="py-3 px-3">{isAr ? 'الوزن' : 'Weight'}</th>
                  <th className="py-3 px-3">{isAr ? 'العلاجات' : 'Meds'}</th>
                  <th className="py-3 px-3">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{isAr ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPatients.map((rec) => {
                  const lockedByOther = isActivelyLockedByOther(rec, currentUserId);
                  const medCount = rec.regimen?.length || 0;
                  return (
                    <tr key={rec.id} className="hover:bg-sky-50/30 transition-colors">
                      <td className="py-3 px-4 font-extrabold text-slate-900" dir="auto">
                        {rec.patient_name}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-600">
                        {rec.mrn || '—'}
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">
                          {rec.ward || 'General'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono font-black text-sky-700">
                        {rec.weight_kg} kg
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-700">
                        {medCount}
                      </td>
                      <td className="py-3 px-3">
                        {lockedByOther ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                            <Lock className="w-3 h-3" />
                            {rec.locked_by_name}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                            {isAr ? 'متاح' : 'Available'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onOpenPatient(rec)}
                            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer"
                          >
                            {lockedByOther ? (isAr ? 'عرض' : 'View') : (isAr ? 'فتح' : 'Open')}
                          </button>
                          {!lockedByOther && boardSection === 'active' && (
                            <button
                              onClick={() => setPendingDischargePatient(rec)}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold cursor-pointer"
                              title={isAr ? 'تسجيل خروج ونقل للأرشيف' : 'Discharge to Archive'}
                            >
                              {isAr ? 'خروج' : 'Discharge'}
                            </button>
                          )}
                          {!lockedByOther && boardSection === 'discharged' && (
                            <button
                              onClick={() => onToggleDischarge(rec, null)}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold cursor-pointer"
                              title={isAr ? 'إعادة للنشطين' : 'Restore to Active'}
                            >
                              {isAr ? 'استرجاع' : 'Restore'}
                            </button>
                          )}
                          {(isAdmin || rec.user_id === currentUserId) && !lockedByOther ? (
                            <button
                              onClick={() => setPendingDeletePatient(rec)}
                              className="p-1.5 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/70 cursor-pointer"
                              title={isAr ? 'حذف' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="p-1.5 rounded-xl bg-slate-50 text-slate-300 border border-slate-200/50 cursor-not-allowed opacity-60"
                              title={
                                lockedByOther
                                  ? isAr
                                    ? 'لا يمكن الحذف — الملف قيد العمل بواسطة صيدلي آخر'
                                    : 'Cannot delete — locked by another pharmacist'
                                  : isAr
                                    ? 'صلاحية الحذف لمنشئ الملف أو الأدمن فقط'
                                    : 'Only the creator or Admin can delete this patient'
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPatients.map((rec) => {
            const lockedByOther = isActivelyLockedByOther(rec, currentUserId);
            const medCount = rec.regimen?.length || 0;
            const isNeonate =
              rec.age_unit === 'days' &&
              Number(rec.age_value) > 0 &&
              Number(rec.age_value) <= 28;

            return (
              <div
                key={rec.id}
                className={`group bg-white rounded-3xl border p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)] transition-all duration-200 flex flex-col justify-between gap-4 ${
                  lockedByOther
                    ? 'border-amber-300/90 bg-amber-50/20'
                    : 'border-slate-200/80 hover:border-sky-400 hover:shadow-[0_8px_28px_rgba(13,148,136,0.08)] hover:-translate-y-0.5'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                      {rec.ward || 'General'}
                    </span>

                    {lockedByOther ? (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300"
                        dir={isAr ? 'rtl' : 'ltr'}
                      >
                        <Lock className="w-3 h-3" />
                        <span>
                          {isAr
                            ? `يعمل عليه: ${rec.locked_by_name || 'صيدلي آخر'}`
                            : `Locked by: ${rec.locked_by_name || 'Pharmacist'}`}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>{isAr ? 'متاح' : 'Available'}</span>
                      </span>
                    )}
                  </div>

                  {/* Name & MRN */}
                  <div>
                    <h3
                      dir="auto"
                      className="text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug truncate"
                    >
                      {rec.patient_name}
                    </h3>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
                      <span>MRN: {rec.mrn || '—'}</span>
                      <span>•</span>
                      <span className="font-extrabold text-sky-700 dark:text-sky-400">
                        {rec.weight_kg} kg
                      </span>
                    </div>
                  </div>

                  {/* Clinical Tags */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800/70">
                      <Pill className="w-3.5 h-3.5" />
                      <span>
                        {isAr ? `${medCount} علاجات` : `${medCount} meds`}
                      </span>
                    </span>

                    {isNeonate && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-extrabold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">
                        <AlertTriangle className="w-3 h-3" />
                        {isAr ? 'حديث ولادة ≤28د' : 'Neonate ≤28d'}
                      </span>
                    )}

                    {rec.renal_impairment && (
                      <span className="px-2 py-1 rounded-xl text-[11px] font-extrabold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                        Renal
                      </span>
                    )}

                    {getPatientDischargeDate(rec) && (
                      <span className="px-2 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">
                        {isAr
                          ? `خروج: ${getPatientDischargeDate(rec)}`
                          : `Discharged: ${getPatientDischargeDate(rec)}`}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onOpenPatient(rec)}
                    className={`flex-1 py-2.5 px-4 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      lockedByOther
                        ? 'bg-amber-100 hover:bg-amber-200 text-amber-950'
                        : 'bg-sky-600 hover:bg-sky-700 text-white shadow-xs'
                    }`}
                  >
                    <span>
                      {lockedByOther
                        ? isAr
                          ? 'عرض فقط (Read-Only)'
                          : 'View Only (Read-Only)'
                        : isAr
                          ? 'فتح ملف المريض'
                          : 'Open Patient Sheet'}
                    </span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>

                  {isAdmin && lockedByOther && (
                    <button
                      onClick={() => onForceUnlock(rec.id)}
                      className="p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 cursor-pointer"
                      title={isAr ? 'فك القفل (Admin)' : 'Force Unlock (Admin)'}
                    >
                      <LockOpen className="w-4 h-4" />
                    </button>
                  )}

                  {!lockedByOther && boardSection === 'active' && (
                    <button
                      onClick={() => setPendingDischargePatient(rec)}
                      className="px-2.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                      title={isAr ? 'تسجيل خروج المريض ونقله للأرشيف' : 'Discharge patient to archive'}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{isAr ? 'خروج' : 'Discharge'}</span>
                    </button>
                  )}

                  {!lockedByOther && boardSection === 'discharged' && (
                    <button
                      onClick={() => onToggleDischarge(rec, null)}
                      className="px-2.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                      title={isAr ? 'إعادة تنويم في القائمة النشطة' : 'Restore to active inpatients'}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isAr ? 'استرجاع' : 'Restore'}</span>
                    </button>
                  )}

                  {(isAdmin || rec.user_id === currentUserId) && !lockedByOther ? (
                    <button
                      onClick={() => setPendingDeletePatient(rec)}
                      className="p-2.5 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/70 cursor-pointer transition-colors"
                      title={isAr ? 'حذف ملف المريض' : 'Delete patient'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="p-2.5 rounded-xl bg-slate-50 text-slate-300 border border-slate-200/50 cursor-not-allowed opacity-60"
                      title={
                        lockedByOther
                          ? isAr
                            ? 'لا يمكن الحذف — الملف قيد العمل بواسطة صيدلي آخر'
                            : 'Cannot delete — locked by another pharmacist'
                          : isAr
                            ? 'صلاحية الحذف لمنشئ الملف أو الأدمن فقط'
                            : 'Only the creator or Admin can delete this patient'
                      }
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Patient Modal */}
      {isNewModalOpen &&
        createPortal(
          <div
            onClick={() => setIsNewModalOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-lg w-full p-6 space-y-4 animate-scale-in max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                    {isAr
                      ? '+ إضافة ملف مريض جديد للوردية'
                      : '+ Add New Shift Patient'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400" dir={isAr ? 'rtl' : 'ltr'}>
                    {isAr
                      ? 'سيتم فتح ملف المريض فوراً لتجهيز علاجاته'
                      : 'Patient sheet will open immediately for regimen entry'}
                  </p>
                </div>
                <button
                  onClick={() => setIsNewModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-3">
                <div>
                  <label
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                    dir={isAr ? 'rtl' : 'ltr'}
                  >
                    {isAr ? 'اسم المريض بالكامل*' : 'Patient Full Name*'}
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    dir="auto"
                    value={newForm.fullName}
                    onChange={(e) => setNewForm({ ...newForm, fullName: e.target.value })}
                    placeholder={isAr ? 'مثال: براء محمد عبدالسلام' : 'e.g. Omar Mohamed'}
                    className="w-full p-2.5 text-sm font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-sky-500"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      MRN / ID
                    </label>
                    <input
                      type="text"
                      value={newForm.mrn}
                      onChange={(e) => setNewForm({ ...newForm, mrn: e.target.value })}
                      placeholder="20234098"
                      className="w-full p-2 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isAr ? 'القسم (Department)' : 'Department'}
                    </label>
                    <select
                      value={newForm.ward || 'PICU'}
                      onChange={(e) => setNewForm({ ...newForm, ward: e.target.value })}
                      className="w-full p-2 text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-sky-500"
                    >
                      {APPROVED_WARDS.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold text-sky-700 dark:text-sky-400 mb-1">
                      Weight (kg)*
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.3"
                      required
                      value={newForm.weightKg}
                      onChange={(e) => setNewForm({ ...newForm, weightKg: e.target.value })}
                      className="w-full p-2 text-sm font-mono font-black bg-sky-50 dark:bg-sky-950/60 text-slate-900 dark:text-sky-200 border-2 border-sky-500 dark:border-sky-400 rounded-xl outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-2.5 rounded-xl text-xs space-y-1.5">
                    <div className="font-bold text-slate-600 dark:text-slate-300">
                      {isAr ? 'العمر (سنوات / شهور / أيام)' : 'Age (Years / Months / Days)'}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 focus-within:border-sky-500">
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={newForm.ageYears ?? ''}
                          onChange={(e) => setNewForm({ ...newForm, ageYears: e.target.value })}
                          className="w-full min-w-0 bg-transparent text-slate-900 dark:text-slate-100 font-mono font-bold text-center outline-none"
                        />
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                          {isAr ? 'سنة' : 'Yr'}
                        </span>
                      </label>
                      <label className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 focus-within:border-sky-500">
                        <input
                          type="number"
                          min="0"
                          max="11"
                          placeholder="0"
                          value={newForm.ageMonths ?? ''}
                          onChange={(e) => setNewForm({ ...newForm, ageMonths: e.target.value })}
                          className="w-full min-w-0 bg-transparent text-slate-900 dark:text-slate-100 font-mono font-bold text-center outline-none"
                        />
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                          {isAr ? 'شهر' : 'Mo'}
                        </span>
                      </label>
                      <label className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 focus-within:border-sky-500">
                        <input
                          type="number"
                          min="0"
                          max="30"
                          placeholder="0"
                          value={newForm.ageDays ?? ''}
                          onChange={(e) => setNewForm({ ...newForm, ageDays: e.target.value })}
                          className="w-full min-w-0 bg-transparent text-slate-900 dark:text-slate-100 font-mono font-bold text-center outline-none"
                        />
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                          {isAr ? 'يوم' : 'Day'}
                        </span>
                      </label>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-2.5 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(newForm.renalImpairment)}
                      onChange={(e) =>
                        setNewForm({ ...newForm, renalImpairment: e.target.checked })
                      }
                      className="rounded border-slate-300 dark:border-slate-600"
                    />
                    <span>{isAr ? 'قصور كلوي (Renal Impairment)' : 'Renal Impairment'}</span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNewModalOpen(false)}
                    className="px-4 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="px-5 py-2 text-xs font-extrabold bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white rounded-xl cursor-pointer"
                  >
                    {isCreating
                      ? isAr
                        ? 'جاري الإنشاء...'
                        : 'Creating...'
                      : isAr
                        ? 'إنشاء وفتح الملف'
                        : 'Create & Open Sheet'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      <ConfirmDialog
        isOpen={Boolean(pendingDischargePatient)}
        title={isAr ? 'تسجيل خروج المريض' : 'Discharge Patient'}
        message={
          isAr
            ? `هل تم خروج المريض "${pendingDischargePatient?.patient_name}"؟ سيتم نقل ملفه إلى قسم سجل الخروج (الأرشيف) بعيداً عن الملفات النشطة.`
            : `Discharge "${pendingDischargePatient?.patient_name}" and move their file to the Discharged archive?`
        }
        confirmLabel={isAr ? 'نعم، تسجيل خروج' : 'Confirm Discharge'}
        cancelLabel={isAr ? 'إلغاء' : 'Cancel'}
        onCancel={() => setPendingDischargePatient(null)}
        onConfirm={() => {
          if (pendingDischargePatient) {
            onToggleDischarge(pendingDischargePatient, shiftDate);
            setPendingDischargePatient(null);
          }
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDeletePatient)}
        title={isAr ? 'تأكيد حذف ملف المريض' : 'Confirm Delete Patient'}
        message={
          isAr
            ? `هل أنت متأكد من حذف ملف المريض "${pendingDeletePatient?.patient_name}" نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`
            : `Delete "${pendingDeletePatient?.patient_name}" permanently?`
        }
        confirmLabel={isAr ? 'نعم، احذف الملف' : 'Delete'}
        cancelLabel={isAr ? 'إلغاء' : 'Cancel'}
        onCancel={() => setPendingDeletePatient(null)}
        onConfirm={() => {
          if (pendingDeletePatient) {
            onDeletePatient(pendingDeletePatient.id);
            setPendingDeletePatient(null);
          }
        }}
      />
    </div>
  );
}
