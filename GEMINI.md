# PediaSurgRx — Project Optimization Rules & Context Map

## 1. Strict Token & Quota Conservation Rules (MANDATORY)
Follow these rules on every prompt in `d:\pharma` without exception:

- **Diff-Only Edits & Output:** Never output entire files when modifying existing code. Use `edit_file` with targeted snippets. Only write full content when creating a brand-new file.
- **Zero Fluff & Concise Replies:** Execute the requested task directly without conversational filler, basic concept explanations, or redundant recaps.
- **Targeted File Reading:** Never scan the entire codebase blindly. Read only the specific file(s) relevant to the request.
- **Ignored Directories & Binary Files:** Never read or index `node_modules/`, `.git/`, `dist/`, `package-lock.json`, `old system example.xlsx`, or binary assets/images.
- **Surgical Search & Partial Reads:** Use `Select-String` in PowerShell to locate symbols, then read only the relevant block (±25 lines) with `StartLine`/`EndLine`.
- **Windows PowerShell Shell Rules:** Always use `npm.cmd` (not `npm`), chain commands with `;` (not `&&`), and use PowerShell cmdlets (`Select-String`, `Get-ChildItem`).

---

## 2. Tech Stack & Clinical Policy Standards

- **Frontend:** React 19 + TypeScript (`strict: true`) + Vite 6 + Tailwind CSS v4 + Lucide React.
- **Database & Auth:** Supabase Cloud (`@supabase/supabase-js`) with PostgreSQL, Auth, Row Level Security (`RLS`), and atomic locking RPCs.
- **Integrations & Parsers:** NIH/NLM RxNorm REST API (`src/utils/rxnorm.ts`) + dynamic-imported SheetJS `xlsx` (`src/utils/legacyExcelImport.ts`).
- **Testing:** Vitest (`npm.cmd test`), TypeScript + Vite production build (`npm.cmd run build`).
- **Clinical & UI Invariants:**
  - **Active Ingredient Only (LASA Safety):** Never display trade names or Arabic drug aliases in medication lists or stickers.
  - **Fixed Layout Alignment:** Switching `AR` ↔ `EN` changes language strings only (`lang: UILang`) without flipping RTL/LTR layout coordinates; always keep full bilingual support and Night Mode (`dark:`).
  - **Legacy Hospital Zebra ZD220 Label Policy:** Keep 50×25mm default thermal roll (`PrintPortal.tsx` + `src/index.css`), NO `HIGH-ALERT` box on printed stickers, Line 3 = `Drug Volume ml`, Line 4 = `Route/Duration (ConcUnit/ml)`, Line 5 = `Time | Dose/kg | Date`.
  - **Modals & Overlays:** Always render full-viewport modals/dialogs outside `#root` via `createPortal(..., document.body)` or without permanent `transform` ancestors.

---

## 3. PediaSurgRx Architecture Map (Quick Reference)

### Entry & Core (`src/`)
- **Orchestrator & State:** `src/App.tsx` (lazy views, Shift Date state, locks, 2s auto-save, `AR`/`EN` & Night Mode)
- **Print Styles & Animations:** `src/index.css` (`@media print`, `@page`, `@keyframes`)
- **Types & Constants:** `src/types/pharmacy.ts` (`APPROVED_WARDS`, `IV_ROUTE_OPTIONS`, `RegimenItem`, `FormularyDrug`, `SavedPatientRecord`, `StatOrderStatus`)
- **Supabase Client:** `src/lib/supabase.ts`

### Utilities (`src/utils/`)
- `calculations.ts`: Weight-based dose/volume math, 24h schedules, thermal sticker builder, patient/shift CSV import/export
- `batchNeeds.ts`: 24h syringe (`5/10/20/50 mL`) & diluent (`NS`/`D5W`/`SWFI`/`Undiluted`) ward aggregation
- `clinicalSafety.ts`: Y-site pairwise checker (`checkPairwiseYSite`), Bedside Schwartz eGFR, NICU/Renal alerts, Syringe Pump `mL/hr`, Vial Draw-Up
- `patientLifecycle.ts`: Split age (`Y:M:D`) + discharge (`|DC:YYYY-MM-DD`), recurring shift med carryover (`isMedicationActiveOnDate`, `hasActiveMedicationsOnDate`)
- `legacyExcelImport.ts`: Legacy hospital `.xlsx` parser & formulary matcher (`parseLegacyExcelArrayBuffer`, `convertParsedLegacyPatientToRegimen`)
- `rxnorm.ts`: NLM RxNorm active-ingredient lookup
- `cloudSync.ts`: Supabase Auth, Formulary CRUD/delete, Patient CRUD, Discharge/Restore, STAT sync (`updatePatientRegimenStatStatus`), atomic locks, Audit logs
- `storage.ts`: Empty patient factory & drug normalization

### Components (`src/components/`)
- **Navigation & Auth:** `HeaderNav.tsx` (responsive desktop + mobile drawer, hydration skeleton), `ShiftCalendarBar.tsx`, `LoginPage.tsx`
- **Patients & Shift Ops:** `PatientsBoard.tsx` (`Active` / `24h Batch` / `STAT` / `Archive`, Cards/Table view, unified `Import/Export` menu), `BatchNeedsView.tsx`, `StatOrdersView.tsx`, `LegacyExcelImportModal.tsx`
- **Patient Workspace:** `PatientIntakeBar.tsx` (compact inline weight + expandable details), `PatientRegimenSheet.tsx` (quick add, `Stop`/`Resume`, `History`, `Draw`, `Pump`, `Y-Site Matrix`, `eGFR`), `AutoFillTable.tsx`
- **Clinical Tools & Modals:** `InfusionPumpModal.tsx`, `YSiteMatrixModal.tsx`, `SchwartzEgfrWidget.tsx`, `QuickAddModal.tsx`, `ConfirmDialog.tsx` (portal)
- **Printing & Standards:** `ThermalLabelsView.tsx` (multi-select + 3 scopes), `PrintPortal.tsx` (`#print-area-root` on `document.body`), `PrepStandardsView.tsx`, `ReferencesView.tsx`, `AdminDashboard.tsx`

### Database Schema (`supabase/schema.sql`)
- `public.profiles`: `id (uuid)`, `email`, `display_name`, `role ('admin'|'pharmacist')`, `is_active`
- `public.medications`: `id`, `generic_name`, `category`, `diluent`, `prep_instructions`, `final_conc_mg_ml`, `dose_unit`, `high_alert`, `route`, `stability`, `reference`, `presets (jsonb)`
- `public.patient_regimens`: `id`, `user_id`, `patient_name`, `mrn`, `ward`, `weight_kg`, `age_value` (`Y:M:D|DC:...`), `renal_impairment`, `base_date`, `default_start_time`, `regimen (jsonb)`, `locked_by_user_id`, `locked_by_name`, `locked_at`, `updated_at`
- `public.activity_logs`: `id`, `user_id`, `user_email`, `user_name`, `action`, `details`, `created_at`
- **Lock RPCs:** `acquire_patient_lock`, `release_patient_lock`, `force_release_patient_lock`

---

## 4. Workflow Protocol
1. **Plan First for Multi-File Tasks:** For changes touching >3 files, align on a concise 3-bullet plan before coding.
2. **One Task Per Session:** Stay focused on the active request; avoid unrelated refactors.
3. **Always Verify Before Push:** Run `npm.cmd test` and `npm.cmd run build` after final edits before committing to `origin/main` (auto-deploys to Vercel).
4. **Data Integrity:** Never break `acquire_patient_lock` RPCs or `activity_logs` audit logging.
