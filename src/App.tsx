import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ErrorInfo, type FormEvent, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { HeaderNav } from './components/HeaderNav';
import { LoginPage } from './components/LoginPage';
import { PatientIntakeBar } from './components/PatientIntakeBar';
import { PatientsBoard } from './components/PatientsBoard';
import { ShiftCalendarBar } from './components/ShiftCalendarBar';
import type {
  ActiveTab,
  AutoFilledDrug,
  FormularyDrug,
  FrequencyKey,
  NewDrugFormState,
  PatientInfo,
  PharmacistSession,
  RegimenItem,
  SavedPatientRecord,
  StatOrderStatus,
  StickerSize,
  SyncStatus,
  UILang,
} from './types/pharmacy';
import {
  buildPatientRegimenCsv,
  buildShiftRegimenCsv,
  buildThermalStickers,
  computeAutoFilledDrug,
  computePatientRegimen,
  parseFormularyCsv,
  sanitizeWeightKg,
} from './utils/calculations';
import {
  acquirePatientLock,
  bulkUpsertMedicationsToSupabase,
  deleteMedicationFromSupabase,
  deleteSavedPatient,
  fetchMedicationsFromSupabase,
  fetchSharedPatients,
  getActiveSupabaseSession,
  logActivity,
  releasePatientLock,
  savePatientToCloud,
  setPatientDischargeStatus,
  signOutSupabase,
  updatePatientInCloud,
  updatePatientRegimenStatStatus,
  upsertMedicationToSupabase,
} from './utils/cloudSync';
import {
  decodePatientAgeAndStatus,
  getLocalTodayIso,
  hasActiveMedicationsOnDate,
  isPatientDischarged,
} from './utils/patientLifecycle';
import {
  convertParsedLegacyPatientToRegimen,
  parseLegacyExcelArrayBuffer,
  type ParsedLegacyPatient,
} from './utils/legacyExcelImport';
import { createEmptyPatient, normalizeFormularyDrug } from './utils/storage';

const AutoFillTable = lazy(() =>
  import('./components/AutoFillTable').then((m) => ({ default: m.AutoFillTable }))
);
const PatientRegimenSheet = lazy(() =>
  import('./components/PatientRegimenSheet').then((m) => ({
    default: m.PatientRegimenSheet,
  }))
);
const ThermalLabelsView = lazy(() =>
  import('./components/ThermalLabelsView').then((m) => ({
    default: m.ThermalLabelsView,
  }))
);
const PrepStandardsView = lazy(() =>
  import('./components/PrepStandardsView').then((m) => ({
    default: m.PrepStandardsView,
  }))
);
const QuickAddModal = lazy(() =>
  import('./components/QuickAddModal').then((m) => ({ default: m.QuickAddModal }))
);
const InfusionPumpModal = lazy(() =>
  import('./components/InfusionPumpModal').then((m) => ({
    default: m.InfusionPumpModal,
  }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);
const ReferencesView = lazy(() =>
  import('./components/ReferencesView').then((m) => ({
    default: m.ReferencesView,
  }))
);
const LegacyExcelImportModal = lazy(() =>
  import('./components/LegacyExcelImportModal').then((m) => ({
    default: m.LegacyExcelImportModal,
  }))
);

const INITIAL_NEW_DRUG_FORM: NewDrugFormState = {
  tradeName: '',
  genericName: '',
  arabicName: '',
  category: 'Antimicrobials',
  diluent: '0.9% NS',
  prepInstructions: 'Dilute in 0.9% NS to target final concentration',
  finalConcMgMl: 10,
  doseUnit: 'mg',
  highAlert: false,
  route: 'IV Infusion',
  stability: '24h RT',
  reference: 'Lexidrug Pediatric',
  presetLabel: 'Standard Pediatric Dose',
  doseMgPerKg: 10,
  maxSingleMg: 1000,
  frequency: 'q8h',
};

class ViewErrorBoundary extends Component<
  { children: ReactNode; lang: UILang; resetKey: string },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Failed to load view' };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ViewErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isAr = this.props.lang === 'ar';
      return (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-rose-200 dark:border-rose-800/70 p-8 text-center space-y-3 shadow-sm">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
            {isAr ? 'تعذر تحميل هذه الواجهة' : 'Unable to load this view'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono max-w-md mx-auto break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isAr ? 'إعادة تحميل الواجهة' : 'Reload View'}</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pediasurgrx_theme_v1') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('pediasurgrx_theme_v1', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [isDark]);

  const [lang, setLang] = useState<UILang>(() => {
    try {
      return localStorage.getItem('pediasurgrx_lang_v1') === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('pediasurgrx_lang_v1', lang);
    } catch {
      // Ignore storage error
    }
  }, [lang]);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [session, setSession] = useState<PharmacistSession | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  const [formulary, setFormulary] = useState<FormularyDrug[]>([]);
  const [isLoadingFormulary, setIsLoadingFormulary] = useState(false);
  const [formularyError, setFormularyError] = useState('');

  const [sharedPatients, setSharedPatients] = useState<SavedPatientRecord[]>([]);
  const [activePatientId, setActivePatientId] = useState<string | null>(null);
  const [isReadOnlyLock, setIsReadOnlyLock] = useState(false);
  const [lockedByName, setLockedByName] = useState('');
  const [isSavingCloud, setIsSavingCloud] = useState(false);

  const [patient, setPatient] = useState<PatientInfo>(() => createEmptyPatient());
  const [patientRegimen, setPatientRegimen] = useState<RegimenItem[]>([]);
  const [patientsBoardWard, setPatientsBoardWard] = useState<string>('All');
  const [shiftDate, setShiftDate] = useState<string>(() => getLocalTodayIso());
  const [pumpInitialDrugName, setPumpInitialDrugName] = useState<string | null>(null);
  const autoSaveReadyRef = useRef(false);

  useEffect(() => {
    getActiveSupabaseSession().then((sbSession) => {
      setSession(sbSession);
      setIsCheckingSession(false);
    });
  }, []);

  const loadCloudData = useCallback(async () => {
    setIsLoadingFormulary(true);
    setFormularyError('');
    const [{ drugs, error }, patients] = await Promise.all([
      fetchMedicationsFromSupabase(),
      fetchSharedPatients(),
    ]);
    setIsLoadingFormulary(false);
    if (error) {
      setFormularyError(error);
    } else {
      setFormulary(drugs);
    }
    setSharedPatients(patients);
  }, []);

  useEffect(() => {
    if (!session?.userId) {
      setFormulary([]);
      setSharedPatients([]);
      setActivePatientId(null);
      return;
    }
    loadCloudData();
  }, [session?.userId, loadCloudData]);

  // 30-second heartbeat to keep lock alive while active pharmacist is editing
  useEffect(() => {
    if (!activePatientId || isReadOnlyLock || !session?.displayName) return;
    const interval = setInterval(() => {
      acquirePatientLock(activePatientId, session.displayName);
    }, 30000);
    return () => clearInterval(interval);
  }, [activePatientId, isReadOnlyLock, session?.displayName]);

  // Debounced auto-save for the pharmacist holding the lock
  useEffect(() => {
    if (!activePatientId || isReadOnlyLock || !autoSaveReadyRef.current) return;
    setSyncStatus('saving');
    const timer = setTimeout(async () => {
      const { record, error } = await updatePatientInCloud(
        activePatientId,
        patient,
        patientRegimen
      );
      if (record && !error) {
        setSharedPatients((prev) =>
          prev.map((p) => (p.id === record.id ? record : p))
        );
        setSyncStatus('saved');
        setLastSavedAt(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      } else {
        setSyncStatus('error');
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [activePatientId, isReadOnlyLock, patient, patientRegimen]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('patients');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPresetsByDrug, setSelectedPresetsByDrug] = useState<Record<string, string>>({});
  const [inlineDoseOverrideByDrug, setInlineDoseOverrideByDrug] = useState<Record<string, string>>(
    {}
  );
  const [inlineConcOverrideByDrug, setInlineConcOverrideByDrug] = useState<Record<string, string>>(
    {}
  );
  const [selectedFreqOverrideByDrug, setSelectedFreqOverrideByDrug] = useState<
    Record<string, FrequencyKey>
  >({});
  const [selectedRouteOverrideByDrug, setSelectedRouteOverrideByDrug] = useState<
    Record<string, string>
  >({});
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);

  const [stickerSize, setStickerSize] = useState<StickerSize>('50x25');
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null);
  const [isQuickAddModalOpen, setIsQuickAddModalOpen] = useState(false);
  const [isPumpModalOpen, setIsPumpModalOpen] = useState(false);
  const [pendingLegacyImports, setPendingLegacyImports] = useState<ParsedLegacyPatient[]>([]);
  const [isImportingLegacyExcel, setIsImportingLegacyExcel] = useState(false);
  const [configToast, setConfigToast] = useState('');
  const [newDrugForm, setNewDrugForm] = useState<NewDrugFormState>(INITIAL_NEW_DRUG_FORM);

  const showToast = (msg: string, ms = 3500) => {
    setConfigToast(msg);
    setTimeout(() => setConfigToast(''), ms);
  };

  const categories = useMemo(() => {
    const set = new Set(formulary.map((d) => d.category));
    return ['All', ...Array.from(set)];
  }, [formulary]);

  const regimenDrugIds = useMemo(
    () => new Set(patientRegimen.map((r) => r.drugId)),
    [patientRegimen]
  );

  const autoFilledDrugs = useMemo(() => {
    const w = sanitizeWeightKg(patient.weightKg);
    const q = searchQuery.toLowerCase().trim();

    return formulary
      .filter((drug) => {
        if (showSelectedOnly && !regimenDrugIds.has(drug.id)) return false;
        const matchesCategory = selectedCategory === 'All' || drug.category === selectedCategory;
        const matchesQuery =
          !q ||
          drug.genericName.toLowerCase().includes(q) ||
          (drug.arabicName && drug.arabicName.includes(q)) ||
          drug.category.toLowerCase().includes(q);
        return matchesCategory && matchesQuery;
      })
      .map((drug) => {
        const computed = computeAutoFilledDrug(
          drug,
          w,
          selectedPresetsByDrug[drug.id],
          inlineDoseOverrideByDrug[drug.id],
          inlineConcOverrideByDrug[drug.id],
          selectedFreqOverrideByDrug[drug.id]
        );
        return {
          ...computed,
          route: selectedRouteOverrideByDrug[drug.id] || computed.route,
        };
      });
  }, [
    formulary,
    patient.weightKg,
    searchQuery,
    selectedCategory,
    selectedPresetsByDrug,
    inlineDoseOverrideByDrug,
    inlineConcOverrideByDrug,
    selectedFreqOverrideByDrug,
    selectedRouteOverrideByDrug,
    showSelectedOnly,
    regimenDrugIds,
  ]);

  const computedPatientRegimen = useMemo(
    () =>
      computePatientRegimen(patientRegimen, formulary, {
        ...patient,
        baseDate: shiftDate,
      }),
    [patientRegimen, formulary, patient, shiftDate]
  );

  const allThermalStickers = useMemo(() => {
    const activeForShift = computedPatientRegimen.filter((item) => {
      if (item.isStopped) {
        const stoppedDay = (item.stoppedAt || '').trim().slice(0, 10);
        return Boolean(stoppedDay && shiftDate < stoppedDay);
      }
      if (item.frequency === 'Stat') {
        const baseDay = (patient.baseDate || '').trim().slice(0, 10);
        return !baseDay || shiftDate === baseDay;
      }
      // Keep non-stopped recurring orders visible in the open patient sheet aligned with printable stickers
      return true;
    });
    return buildThermalStickers(
      activeForShift,
      { ...patient, baseDate: shiftDate },
      'generic'
    );
  }, [computedPatientRegimen, patient, shiftDate]);

  const handleOpenPatient = async (rec: SavedPatientRecord) => {
    if (!session) return;
    if (activePatientId && activePatientId !== rec.id && !isReadOnlyLock) {
      await releasePatientLock(activePatientId);
    }

    const lockRes = await acquirePatientLock(rec.id, session.displayName);
    autoSaveReadyRef.current = false;

    const decodedAge = decodePatientAgeAndStatus(rec.age_value);
    const y = decodedAge.ageYears || (rec.age_unit === 'years' ? String(rec.age_value || '') : '');
    const m = decodedAge.ageMonths || (rec.age_unit === 'months' ? String(rec.age_value || '') : '');
    const d = decodedAge.ageDays || (rec.age_unit === 'days' ? String(rec.age_value || '') : '');

    setPatient({
      fullName: rec.patient_name,
      mrn: rec.mrn,
      ward: rec.ward || 'PICU',
      weightKg: rec.weight_kg,
      ageYears: y,
      ageMonths: m,
      ageDays: d,
      ageValue: rec.age_value || '',
      ageUnit: rec.age_unit || 'years',
      renalImpairment: Boolean(rec.renal_impairment),
      baseDate: (rec.base_date || shiftDate).slice(0, 10),
      defaultStartTime: rec.default_start_time,
    });
    setPatientRegimen(Array.isArray(rec.regimen) ? rec.regimen : []);
    setActivePatientId(rec.id);

    if (lockRes.acquired) {
      setIsReadOnlyLock(false);
      setLockedByName('');
      setTimeout(() => {
        autoSaveReadyRef.current = true;
      }, 150);
    } else {
      setIsReadOnlyLock(true);
      setLockedByName(lockRes.lockedByName || 'صيدلي آخر');
    }

    setActiveTab('regimen');
    logActivity(
      session,
      'OPEN_PATIENT',
      `فتح ملف ${rec.patient_name} (${lockRes.acquired ? 'تعديل' : 'قراءة فقط'})`
    );
  };

  const handleBackToPatients = async (wardFilter?: string) => {
    if (activePatientId && !isReadOnlyLock) {
      await updatePatientInCloud(activePatientId, patient, patientRegimen);
      await releasePatientLock(activePatientId);
    }
    autoSaveReadyRef.current = false;
    if (wardFilter !== undefined) {
      setPatientsBoardWard(wardFilter);
    }
    setActivePatientId(null);
    setIsReadOnlyLock(false);
    setLockedByName('');
    setActiveTab('patients');
    const latest = await fetchSharedPatients();
    setSharedPatients(latest);
  };

  const handleCreateNewPatient = async (newPat: PatientInfo) => {
    if (!session?.userId) return;
    const normalizedPat: PatientInfo = {
      ...newPat,
      ageValue: `${newPat.ageYears || 0}:${newPat.ageMonths || 0}:${newPat.ageDays || 0}`,
      ageUnit: 'years',
    };
    const { record, error } = await savePatientToCloud(session.userId, normalizedPat, []);
    if (error || !record) {
      showToast(`تعذر إنشاء ملف المريض: ${error}`);
      return;
    }
    setSharedPatients((prev) => [record, ...prev]);
    logActivity(
      session,
      'CREATE_PATIENT',
      `إنشاء ملف مريض جديد: ${record.patient_name} (${record.weight_kg} kg)`
    );
    await handleOpenPatient(record);
  };

  const handleImportPatientsCsv = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !session?.userId) return;
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      if (e.target.files) {
        void handleImportLegacyExcelFiles(e.target.files);
      }
      e.target.value = '';
      return;
    }
    const uid = session.userId;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const text = String(ev.target?.result || '');
      if (text.startsWith('PK') || /\u0000/.test(text.slice(0, 500))) {
        showToast(
          'هذا ملف Excel ثنائي وليس CSV — يرجى استخدام زر "استيراد Excel قديم (.xlsx)".'
        );
        return;
      }
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        showToast('ملف المرضى فارغ.');
        return;
      }
      let importedCount = 0;
      const today = new Date().toISOString().slice(0, 10);
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (cols[0]) {
          const p: PatientInfo = {
            fullName: cols[0],
            mrn: cols[1] || '',
            ward: cols[2] || 'PICU',
            weightKg: parseFloat(cols[3]) || 10,
            ageYears: cols[4] || '',
            ageMonths: cols[5] || '',
            ageDays: cols[6] || '',
            ageValue: `${cols[4] || 0}:${cols[5] || 0}:${cols[6] || 0}`,
            ageUnit: 'years',
            baseDate: today,
            defaultStartTime: '12:00',
          };
          const { record } = await savePatientToCloud(uid, p, []);
          if (record) importedCount++;
        }
      }
      await loadCloudData();
      logActivity(session, 'IMPORT_PATIENTS_CSV', `استيراد ${importedCount} مريض من CSV`);
      showToast(`تم استيراد ${importedCount} ملف مريض بنجاح!`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportLegacyExcelFiles = async (files: FileList) => {
    try {
      const parsedList: ParsedLegacyPatient[] = [];
      for (const file of Array.from(files)) {
        const buffer = await file.arrayBuffer();
        const parsed = await parseLegacyExcelArrayBuffer(buffer, file.name, formulary);
        parsedList.push(parsed);
      }
      if (parsedList.length > 0) {
        setPendingLegacyImports(parsedList);
      }
    } catch (err) {
      showToast(
        `تعذر قراءة ملف Excel القديم: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleConfirmLegacyImport = async (confirmedList: ParsedLegacyPatient[]) => {
    if (!session?.userId || confirmedList.length === 0) return;
    setIsImportingLegacyExcel(true);
    const actor = session.displayName || 'Pharmacist';
    const createdRecords: SavedPatientRecord[] = [];

    for (const item of confirmedList) {
      const { patient: patInfo, regimen } = convertParsedLegacyPatientToRegimen(
        item,
        formulary,
        actor
      );
      const { record } = await savePatientToCloud(session.userId, patInfo, regimen);
      if (record) createdRecords.push(record);
    }

    setIsImportingLegacyExcel(false);
    setPendingLegacyImports([]);

    if (createdRecords.length > 0) {
      setSharedPatients((prev) => [...createdRecords, ...prev]);
      logActivity(
        session,
        'IMPORT_LEGACY_EXCEL',
        `استيراد ${createdRecords.length} ملف مريض من النظام القديم (.xlsx)`
      );
      showToast(`تم استيراد ${createdRecords.length} ملف مريض بنجاح!`);
      if (createdRecords.length === 1) {
        await handleOpenPatient(createdRecords[0]);
      }
    } else {
      showToast('تعذر حفظ الملفات المستوردة في السحابة.');
    }
  };

  const handleForceUnlock = async (patientId: string) => {
    await releasePatientLock(patientId);
    const latest = await fetchSharedPatients();
    setSharedPatients(latest);
    showToast('تم فك القفل بنجاح.');
  };

  const handleAddDrugToPatientSheet = (calculatedDrug: AutoFilledDrug) => {
    if (isReadOnlyLock) return;
    const nowIso = new Date().toISOString();
    const newEntry: RegimenItem = {
      regimenId: `${calculatedDrug.id}_${Date.now()}`,
      drugId: calculatedDrug.id,
      tradeName: calculatedDrug.genericName,
      genericName: calculatedDrug.genericName,
      doseMgPerKg: calculatedDrug.effectiveDosePerKg,
      maxSingleMg: calculatedDrug.activePreset.maxSingleMg,
      finalConcMgMl: calculatedDrug.effectiveFinalConc,
      doseUnit: calculatedDrug.doseUnit,
      highAlert: calculatedDrug.highAlert,
      customConcOverride:
        inlineConcOverrideByDrug[calculatedDrug.id] !== undefined
          ? calculatedDrug.effectiveFinalConc
          : undefined,
      route: calculatedDrug.route,
      diluent: calculatedDrug.diluent,
      prepInstructions: calculatedDrug.prepInstructions,
      frequency: calculatedDrug.activeFrequency,
      startTime: patient.defaultStartTime,
      stability: calculatedDrug.stability,
      reference: calculatedDrug.reference,
      lastModifiedBy: session?.displayName || 'Pharmacist',
      lastModifiedAt: nowIso,
      lastChangeNote: `Added ${calculatedDrug.effectiveDosePerKg} ${calculatedDrug.doseUnit}/kg (${calculatedDrug.activeFrequency})`,
    };

    setPatientRegimen((prev) => [...prev, newEntry]);
    setAddedFeedbackId(calculatedDrug.id);
    setTimeout(() => setAddedFeedbackId(null), 1400);
  };

  const handleUpdateRegimenItem = (
    regimenId: string,
    field: 'frequency' | 'startTime' | 'route',
    value: string
  ) => {
    if (isReadOnlyLock) return;
    const nowIso = new Date().toISOString();
    setPatientRegimen((prev) =>
      prev.map((item) =>
        item.regimenId === regimenId
          ? {
              ...item,
              [field]: value,
              lastModifiedBy: session?.displayName || 'Pharmacist',
              lastModifiedAt: nowIso,
              lastChangeNote: `Updated ${field} → ${value}`,
            }
          : item
      )
    );
  };

  const handleRemoveRegimenItem = (regimenId: string) => {
    if (isReadOnlyLock) return;
    setPatientRegimen((prev) => prev.filter((item) => item.regimenId !== regimenId));
  };

  const handleToggleStopRegimenItem = (regimenId: string) => {
    if (isReadOnlyLock) return;
    const nowIso = new Date().toISOString();
    let targetName = '';
    let nextStopped = false;
    setPatientRegimen((prev) =>
      prev.map((item) => {
        if (item.regimenId !== regimenId) return item;
        targetName = item.genericName;
        nextStopped = !item.isStopped;
        return {
          ...item,
          isStopped: nextStopped,
          stoppedAt: nextStopped ? shiftDate : undefined,
          stoppedBy: nextStopped ? session?.displayName || 'Pharmacist' : undefined,
          lastModifiedBy: session?.displayName || 'Pharmacist',
          lastModifiedAt: nowIso,
          lastChangeNote: nextStopped
            ? `Stopped / Discontinued (${shiftDate})`
            : 'Resumed recurring order',
        };
      })
    );
    if (targetName) {
      showToast(
        nextStopped
          ? `تم إيقاف "${targetName}" ولن يتكرر في الورديات القادمة.`
          : `تم استئناف "${targetName}" في جدول الورديات.`
      );
    }
  };

  const handleToggleSlotPrepared = (regimenId: string, slotIndex: number) => {
    if (isReadOnlyLock) return;
    const nowIso = new Date().toISOString();
    setPatientRegimen((prev) =>
      prev.map((item) => {
        if (item.regimenId !== regimenId) return item;
        const current = new Set(item.preparedSlots || []);
        const willBePrepared = !current.has(slotIndex);
        if (willBePrepared) current.add(slotIndex);
        else current.delete(slotIndex);
        return {
          ...item,
          preparedSlots: Array.from(current).sort((a, b) => a - b),
          lastModifiedBy: session?.displayName || 'Pharmacist',
          lastModifiedAt: nowIso,
          lastChangeNote: `Slot #${slotIndex} ${willBePrepared ? 'prepared' : 'unmarked'}`,
        };
      })
    );
  };

  const handleExportPatientExcel = () => {
    const csvContent = buildPatientRegimenCsv(computedPatientRegimen, patient);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = (patient.mrn || 'Patient').replace(/[^a-zA-Z0-9_-]/g, '_');
    link.setAttribute('download', `Pharmacy_IV_Sheet_${safeName}_${patient.weightKg}kg.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    logActivity(
      session,
      'EXPORT_CSV',
      `تصدير شيت المريض ${patient.fullName || 'Unnamed'} (${computedPatientRegimen.length} أدوية)`
    );
  };

  const handleExportShiftExcel = (patientsToExport: SavedPatientRecord[]) => {
    const csvContent = buildShiftRegimenCsv(patientsToExport, formulary);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const today = new Date().toISOString().slice(0, 10);
    link.setAttribute('download', `Shift_IV_Sheet_${today}_${patientsToExport.length}_Patients.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    logActivity(
      session,
      'EXPORT_SHIFT_CSV',
      `تصدير شيت الوردية (${patientsToExport.length} مرضى)`
    );
  };

  const handleSaveMasterDrugEdit = async (
    drugId: string,
    updates: {
      finalConcMgMl: number;
      diluent: string;
      prepInstructions: string;
      stability: string;
      doseUnit?: FormularyDrug['doseUnit'];
      route?: string;
      highAlert?: boolean;
      doseMgPerKg?: number;
      maxSingleMg?: number;
      frequency?: FormularyDrug['presets'][number]['frequency'];
    }
  ) => {
    const existing = formulary.find((d) => d.id === drugId);
    if (!existing) return;
    const nextPresets = existing.presets?.length
      ? existing.presets.map((p, idx) =>
          idx === 0
            ? {
                ...p,
                ...(updates.doseMgPerKg !== undefined
                  ? { doseMgPerKg: updates.doseMgPerKg }
                  : {}),
                ...(updates.maxSingleMg !== undefined
                  ? { maxSingleMg: updates.maxSingleMg }
                  : {}),
                ...(updates.frequency !== undefined
                  ? { frequency: updates.frequency }
                  : {}),
              }
            : p
        )
      : existing.presets;
    const updatedDrug: FormularyDrug = {
      ...existing,
      finalConcMgMl: updates.finalConcMgMl,
      diluent: updates.diluent,
      prepInstructions: updates.prepInstructions,
      stability: updates.stability,
      ...(updates.doseUnit ? { doseUnit: updates.doseUnit } : {}),
      ...(updates.route ? { route: updates.route } : {}),
      ...(updates.highAlert !== undefined ? { highAlert: updates.highAlert } : {}),
      presets: nextPresets,
    };
    setFormulary((prev) => prev.map((d) => (d.id === drugId ? updatedDrug : d)));
    const { ok, error } = await upsertMedicationToSupabase(updatedDrug);
    if (ok) {
      logActivity(
        session,
        'UPDATE_MEDICATION',
        `تعديل بيانات ${updatedDrug.genericName} (${updatedDrug.finalConcMgMl} ${updatedDrug.doseUnit}/mL, ${updatedDrug.route})`
      );
      showToast('تم حفظ التعديلات القياسية على Supabase وتحديث جميع الحسابات.');
    } else {
      showToast(`تعذر الحفظ على Supabase: ${error}`);
    }
  };

  const handleAddNewFormularyDrug = async (e: FormEvent) => {
    e.preventDefault();
    if (!newDrugForm.genericName.trim()) return;

    const unit = newDrugForm.doseUnit;
    const generic = newDrugForm.genericName.trim();
    const newItem: FormularyDrug = {
      id: `custom_${Date.now()}`,
      tradeName: newDrugForm.tradeName.trim() || generic,
      genericName: generic,
      arabicName: newDrugForm.arabicName.trim() || generic,
      category: newDrugForm.category,
      diluent: newDrugForm.diluent,
      prepInstructions: newDrugForm.prepInstructions,
      finalConcMgMl: Math.max(0.001, Number(newDrugForm.finalConcMgMl) || 1),
      doseUnit: unit,
      highAlert: newDrugForm.highAlert,
      route: newDrugForm.route,
      stability: newDrugForm.stability,
      reference: newDrugForm.reference,
      isCustom: true,
      presets: [
        {
          id: 'std',
          label: `${newDrugForm.presetLabel} (${newDrugForm.doseMgPerKg} ${unit}/kg)`,
          doseMgPerKg: Number(newDrugForm.doseMgPerKg) || 1,
          maxSingleMg: Number(newDrugForm.maxSingleMg) || 1000,
          frequency: newDrugForm.frequency,
        },
      ],
    };

    setFormulary((prev) => [newItem, ...prev]);
    setNewDrugForm({
      ...INITIAL_NEW_DRUG_FORM,
      category: newDrugForm.category,
    });
    setIsQuickAddModalOpen(false);
    const { ok, error } = await upsertMedicationToSupabase(newItem);
    if (ok) {
      logActivity(
        session,
        'ADD_MEDICATION',
        `إضافة دواء جديد: ${newItem.genericName} (${newItem.finalConcMgMl} ${newItem.doseUnit}/mL)`
      );
      showToast(`تم حفظ "${newItem.genericName}" في قاعدة بيانات Supabase.`);
    } else {
      showToast(`تعذر الحفظ على Supabase: ${error}`);
    }
  };

  const handleDeleteFormularyDrug = async (drugId: string) => {
    const target = formulary.find((d) => d.id === drugId);
    const { ok, error } = await deleteMedicationFromSupabase(drugId);
    if (ok) {
      setFormulary((prev) => prev.filter((d) => d.id !== drugId));
      logActivity(
        session,
        'DELETE_MEDICATION',
        `حذف دواء من القاعدة: ${target?.genericName || drugId}`
      );
      showToast(`تم حذف "${target?.genericName || drugId}" من قاعدة البيانات.`);
    } else {
      showToast(`تعذر الحذف من Supabase: ${error}`);
    }
  };

  const handleExportMasterJson = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(formulary, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `PediaSurgRx_Master_Formulary_${formulary.length}_Drugs.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleImportMasterFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const text = String(ev.target?.result || '');
      try {
        let toImport: FormularyDrug[] = [];
        if (file.name.endsWith('.json')) {
          const parsed = JSON.parse(text);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].finalConcMgMl) {
            toImport = parsed.map(normalizeFormularyDrug);
          } else {
            showToast('صيغة ملف JSON غير صحيحة.');
            return;
          }
        } else {
          toImport = parseFormularyCsv(text);
        }

        if (toImport.length === 0) {
          showToast('لم يتم العثور على أدوية صالحة في الملف.');
          return;
        }

        const { ok, error } = await bulkUpsertMedicationsToSupabase(toImport);
        if (ok) {
          await loadCloudData();
          logActivity(session, 'BULK_IMPORT', `استيراد ${toImport.length} دواء إلى Supabase`);
          showToast(`تم استيراد ورفع ${toImport.length} دواء إلى Supabase بنجاح!`);
        } else {
          showToast(`تعذر الرفع إلى Supabase: ${error}`);
        }
      } catch {
        showToast('حدث خطأ أثناء قراءة الملف.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLogout = async () => {
    if (activePatientId && !isReadOnlyLock) {
      await releasePatientLock(activePatientId);
    }
    await logActivity(session, 'LOGOUT', 'تسجيل خروج من المنصة');
    await signOutSupabase();
    setSession(null);
  };

  const handleSaveToCloud = async () => {
    if (!activePatientId || isReadOnlyLock) return;
    setIsSavingCloud(true);
    setSyncStatus('saving');
    const { record, error } = await updatePatientInCloud(
      activePatientId,
      patient,
      patientRegimen
    );
    setIsSavingCloud(false);
    if (error || !record) {
      setSyncStatus('error');
      showToast(`تعذر الحفظ السحابي: ${error}`);
      return;
    }
    setSyncStatus('saved');
    setLastSavedAt(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    );
    setSharedPatients((prev) =>
      prev.map((p) => (p.id === record.id ? record : p))
    );
    logActivity(
      session,
      'SAVE_PATIENT',
      `تحديث ملف المريض: ${record.patient_name} (${record.regimen.length} علاجات)`
    );
    showToast(`تم حفظ التعديلات في ملف "${record.patient_name}" بنجاح!`);
  };

  const handleDeleteSavedPatient = async (id: string) => {
    const ok = await deleteSavedPatient(id);
    if (ok) {
      setSharedPatients((prev) => prev.filter((p) => p.id !== id));
      logActivity(session, 'DELETE_PATIENT', `حذف ملف مريض (${id})`);
      showToast('تم حذف سجل المريض من السحابة.');
    }
  };

  const handleToggleDischarge = async (
    rec: SavedPatientRecord,
    dischargedAt: string | null
  ) => {
    const { record, error } = await setPatientDischargeStatus(
      rec.id,
      rec.age_value,
      dischargedAt
    );
    if (error || !record) {
      showToast(`تعذر تحديث حالة المريض: ${error}`);
      return;
    }
    setSharedPatients((prev) =>
      prev.map((p) => (p.id === record.id ? record : p))
    );
    logActivity(
      session,
      dischargedAt ? 'DISCHARGE_PATIENT' : 'RESTORE_PATIENT',
      dischargedAt
        ? `تسجيل خروج المريض: ${record.patient_name} (${dischargedAt})`
        : `إعادة تنويم المريض: ${record.patient_name}`
    );
    showToast(
      dischargedAt
        ? `تم تسجيل خروج "${record.patient_name}" ونقله إلى الأرشيف.`
        : `تمت إعادة "${record.patient_name}" إلى قائمة المرضى النشطين.`
    );
  };

  const handleUpdateStatStatus = async (
    patientRecord: SavedPatientRecord,
    regimenId: string,
    nextStatus: StatOrderStatus
  ) => {
    const actor = session?.displayName || 'Pharmacist';
    const { record, error } = await updatePatientRegimenStatStatus(
      patientRecord.id,
      regimenId,
      nextStatus,
      patientRecord.regimen || [],
      actor
    );
    if (error || !record) {
      showToast(`تعذر تحديث حالة STAT: ${error}`);
      return;
    }
    setSharedPatients((prev) =>
      prev.map((p) => (p.id === record.id ? record : p))
    );
    if (activePatientId === record.id) {
      setPatientRegimen(Array.isArray(record.regimen) ? record.regimen : []);
    }
    logActivity(
      session,
      'UPDATE_STAT_STATUS',
      `تحديث حالة STAT للمريض ${record.patient_name} إلى ${nextStatus}`
    );
    showToast(`تم تحديث حالة أمر STAT إلى ${nextStatus}`);
  };

  const handleTabChange = async (nextTab: ActiveTab) => {
    if (nextTab === 'patients' && activePatientId) {
      await handleBackToPatients();
      return;
    }
    setActiveTab(nextTab);
  };

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-sky-300 text-sm font-bold">
        جاري التحقق من الجلسة...
      </div>
    );
  }

  if (!session) {
    return <LoginPage onLoginSuccess={setSession} />;
  }

  const showPatientIntake =
    Boolean(activePatientId) &&
    (activeTab === 'regimen' || activeTab === 'autofill' || activeTab === 'labels');

  return (
    <div className="min-h-screen bg-[#F6F9FC] text-slate-900 font-sans pb-12">
      <HeaderNav
        formularyCount={formulary.length}
        isLoadingFormulary={isLoadingFormulary}
        autoFilledCount={autoFilledDrugs.length}
        regimenCount={computedPatientRegimen.length}
        stickersCount={allThermalStickers.length}
        activeTab={activeTab}
        hasActivePatient={Boolean(activePatientId)}
        isDark={isDark}
        lang={lang}
        session={session}
        onTabChange={handleTabChange}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
        onLogout={handleLogout}
      />

      <ShiftCalendarBar
        shiftDate={shiftDate}
        activeCount={sharedPatients.filter((p) => !isPatientDischarged(p)).length}
        dayShiftCount={
          sharedPatients.filter((p) => hasActiveMedicationsOnDate(p, shiftDate)).length
        }
        dischargedCount={sharedPatients.filter((p) => isPatientDischarged(p)).length}
        lang={lang}
        onShiftDateChange={setShiftDate}
      />

      {configToast && (
        <div className="bg-gradient-to-r from-sky-700 to-sky-800 text-white px-4 py-2.5 text-xs font-bold text-center flex items-center justify-center gap-2 shadow-md animate-fade-in-up">
          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          <span>{configToast}</span>
        </div>
      )}

      {showPatientIntake && (
        <PatientIntakeBar
          patient={patient}
          formularyCount={formulary.length}
          isReadOnly={isReadOnlyLock}
          lockedByName={lockedByName}
          isSavingCloud={isSavingCloud}
          syncStatus={syncStatus}
          lastSavedAt={lastSavedAt}
          lang={lang}
          onChange={setPatient}
          onBackToPatients={handleBackToPatients}
          onOpenPumpCalc={() => {
            setPumpInitialDrugName(null);
            setIsPumpModalOpen(true);
          }}
          onSaveToCloud={handleSaveToCloud}
        />
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {(formularyError || (!isLoadingFormulary && formulary.length === 0)) && (
          <div
            dir="rtl"
            className="mb-5 bg-amber-50 border border-amber-300 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 text-amber-950 shadow-2xs"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-extrabold text-sm">
                  قاعدة بيانات الأدوية على Supabase فارغة أو لم يتم تهيئتها بعد
                </div>
                <p>
                  {formularyError ? `خطأ: ${formularyError} — ` : ''}
                  قم بتشغيل ملفَي{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 rounded">
                    supabase/schema.sql
                  </code>{' '}
                  ثم{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 rounded">
                    supabase/seed_medications.sql
                  </code>{' '}
                  في Supabase SQL Editor.
                </p>
              </div>
            </div>
            <button
              onClick={loadCloudData}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة التحميل</span>
            </button>
          </div>
        )}

        <ViewErrorBoundary lang={lang} resetKey={activeTab}>
          <Suspense
            fallback={
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-12 text-center text-sm font-bold text-slate-500 dark:text-slate-400 animate-pulse">
                {lang === 'ar' ? 'جاري تحميل الواجهة...' : 'Loading view...'}
              </div>
            }
          >
          <div key={activeTab} className="animate-fade-in-up">
            {activeTab === 'patients' && (
              <PatientsBoard
                patients={sharedPatients}
                formulary={formulary}
                shiftDate={shiftDate}
                selectedWard={patientsBoardWard}
                onSelectedWardChange={setPatientsBoardWard}
                currentUserId={session.userId}
                isAdmin={session.role === 'Admin'}
                isLoading={isLoadingFormulary}
                lang={lang}
                onRefresh={loadCloudData}
                onOpenPatient={handleOpenPatient}
                onCreatePatient={handleCreateNewPatient}
                onImportPatientsCsv={handleImportPatientsCsv}
                onImportLegacyExcelFiles={handleImportLegacyExcelFiles}
                onToggleDischarge={handleToggleDischarge}
                onUpdateStatStatus={handleUpdateStatStatus}
                onDeletePatient={handleDeleteSavedPatient}
                onForceUnlock={handleForceUnlock}
                onExportShiftCsv={handleExportShiftExcel}
              />
            )}

            {activeTab === 'autofill' && activePatientId && (
              <AutoFillTable
                formulary={formulary}
                autoFilledDrugs={autoFilledDrugs}
                categories={categories}
                selectedCategory={selectedCategory}
                searchQuery={searchQuery}
                showSelectedOnly={showSelectedOnly}
                regimenCount={patientRegimen.length}
                regimenDrugIds={regimenDrugIds}
                weightKg={patient.weightKg}
                addedFeedbackId={addedFeedbackId}
                isReadOnly={isReadOnlyLock}
                lang={lang}
                onSearchChange={setSearchQuery}
                onCategoryChange={setSelectedCategory}
                onToggleSelectedOnly={() => setShowSelectedOnly((prev) => !prev)}
                onOpenQuickAdd={() => setIsQuickAddModalOpen(true)}
                onOpenRegimenTab={() => setActiveTab('regimen')}
                onSelectPreset={(drug, newPresetId) => {
                  setSelectedPresetsByDrug((prev) => ({
                    ...prev,
                    [drug.id]: newPresetId,
                  }));
                  setInlineDoseOverrideByDrug((prev) => {
                    const copy = { ...prev };
                    delete copy[drug.id];
                    return copy;
                  });
                  const found = drug.presets.find((p) => p.id === newPresetId);
                  if (found) {
                    setSelectedFreqOverrideByDrug((prev) => ({
                      ...prev,
                      [drug.id]: found.frequency,
                    }));
                  }
                }}
                onInlineDoseChange={(drugId, val) =>
                  setInlineDoseOverrideByDrug((prev) => ({ ...prev, [drugId]: val }))
                }
                onInlineConcChange={(drugId, val) =>
                  setInlineConcOverrideByDrug((prev) => ({ ...prev, [drugId]: val }))
                }
                onFreqChange={(drugId, freq) =>
                  setSelectedFreqOverrideByDrug((prev) => ({ ...prev, [drugId]: freq }))
                }
                onRouteChange={(drugId, route) =>
                  setSelectedRouteOverrideByDrug((prev) => ({ ...prev, [drugId]: route }))
                }
                onAddDrug={handleAddDrugToPatientSheet}
              />
            )}

            {activeTab === 'regimen' && activePatientId && (
              <PatientRegimenSheet
                patient={patient}
                formulary={formulary}
                computedRegimen={computedPatientRegimen}
                stickersCount={allThermalStickers.length}
                isReadOnly={isReadOnlyLock}
                lang={lang}
                onGoToAutoFill={() => setActiveTab('autofill')}
                onExportCsv={handleExportPatientExcel}
                onGoToLabels={() => setActiveTab('labels')}
                onOpenPumpForDrug={(drugName) => {
                  setPumpInitialDrugName(drugName);
                  setIsPumpModalOpen(true);
                }}
                onToggleRenalImpairment={(enabled) =>
                  setPatient((prev) => ({ ...prev, renalImpairment: enabled }))
                }
                onQuickAddDrug={handleAddDrugToPatientSheet}
                onToggleSlotPrepared={handleToggleSlotPrepared}
                onUpdateItem={handleUpdateRegimenItem}
                onToggleStopItem={handleToggleStopRegimenItem}
                onRemoveItem={handleRemoveRegimenItem}
              />
            )}

            {activeTab === 'labels' && (
              <ThermalLabelsView
                stickers={allThermalStickers}
                sharedPatients={sharedPatients}
                formulary={formulary}
                hasActivePatient={Boolean(activePatientId)}
                activePatientId={activePatientId}
                shiftDate={shiftDate}
                stickerSize={stickerSize}
                lang={lang}
                onStickerSizeChange={setStickerSize}
                onGoToAutoFill={() => setActiveTab(activePatientId ? 'autofill' : 'patients')}
              />
            )}

            {activeTab === 'config' && (
              <PrepStandardsView
                formulary={formulary}
                lang={lang}
                newDrugForm={newDrugForm}
                onNewDrugFormChange={setNewDrugForm}
                onAddNewDrug={handleAddNewFormularyDrug}
                onSaveDrugEdit={handleSaveMasterDrugEdit}
                onDeleteDrug={handleDeleteFormularyDrug}
                onExportJson={handleExportMasterJson}
                onImportFile={handleImportMasterFile}
              />
            )}

            {activeTab === 'references' && (
              <ReferencesView formulary={formulary} lang={lang} />
            )}

            {activeTab === 'admin' && session.role === 'Admin' && (
              <AdminDashboard
                session={session}
                formularyCount={formulary.length}
                lang={lang}
                onLoadPatient={handleOpenPatient}
                onToast={showToast}
              />
            )}
          </div>
        </Suspense>
        </ViewErrorBoundary>
      </main>

      <Suspense fallback={null}>
        <QuickAddModal
          isOpen={isQuickAddModalOpen}
          weightKg={patient.weightKg}
          formulary={formulary}
          lang={lang}
          newDrugForm={newDrugForm}
          onChange={setNewDrugForm}
          onClose={() => {
            setIsQuickAddModalOpen(false);
            setNewDrugForm(INITIAL_NEW_DRUG_FORM);
          }}
          onSubmit={handleAddNewFormularyDrug}
        />

        <InfusionPumpModal
          isOpen={isPumpModalOpen}
          patient={patient}
          initialDrugName={pumpInitialDrugName}
          onClose={() => {
            setIsPumpModalOpen(false);
            setPumpInitialDrugName(null);
          }}
        />

        <LegacyExcelImportModal
          isOpen={pendingLegacyImports.length > 0}
          patients={pendingLegacyImports}
          isImporting={isImportingLegacyExcel}
          lang={lang}
          onClose={() => setPendingLegacyImports([])}
          onConfirmImport={handleConfirmLegacyImport}
        />
      </Suspense>
    </div>
  );
}
