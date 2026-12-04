# PediaSurgRx — Development & Enhancement Roadmap

> **Platform:** PediaSurgRx (Pediatric Clinical Pharmacy & IV Formulary)  
> **Live URL:** https://pharmarx-phi.vercel.app/  
> **Workspace:** `d:\pharma`  
> **Purpose:** Master planning and tracking document for upcoming coding sessions in Antigravity.

---

## 1. Current Architecture & Capabilities
- **Frontend:** Client-side SPA (lazy-loaded views) with bilingual (`EN` / `AR`) support and Night Mode.
- **Backend:** Supabase Cloud (Auth, Postgres REST tables: `medications`, `patient_regimens`, `profiles`, `activity_logs`, and RPC `acquire_patient_lock`).
- **External Integrations:** NIH/NLM RxNorm REST API (`drugs.json` / `RxCUI` lookup).
- **Core Modules:**
  - `Patients` (Active / Discharged archive, CSV import/export, Ward filters, Multi-user patient locking)
  - `Patient Sheet` (Real-time weight-based dosing, 24h prep tracker, Syringe Pump `mL/hr` calculator with 9 ICU/Cath presets)
  - `Add Meds` (112 cloud formulary drugs, 7 specialty categories, custom drug modal with RxNorm)
  - `Labels` (Zebra ZD220 thermal print studio, 4 sizes, active-ingredient LASA safety)
  - `Standards` (Master formulary editor, JSON/CSV bulk import/export)
  - `References` (Clinical disclaimers, 7 evidence sources, live formulary distribution)
  - `Admin` (KPIs, Audit Logs, Pharmacist management, Hospital-wide patient view)

---

## 2. Phase 1 — Critical Fixes & UI/UX Polish (Priority: High)

- [x] **Fix Responsive Navigation & Header Overflow**
  - **Issue:** On mobile (`375×812`), the top `<nav>` collapses into an unusable narrow scrollable strip. On desktop (`1440×900`), opening a patient expands the header from 5 to 7 tabs, clipping `References` and `Admin` offscreen.
  - **Solution:** Refactored top navigation into a responsive collapsible Mobile Drawer + compact desktop 7-tab layout (`HeaderNav.tsx`) so all tabs remain accessible regardless of screen width.
- [x] **Complete `EN` / `AR` Bilingual Localization**
  - **Issue:** Switching to `EN` left Arabic strings in the New Patient modal, patient cards, 24h prep instructions, Zebra print instructions, and `Admin` sub-tabs.
  - **Solution:** Localized `PatientsBoard.tsx`, `AdminDashboard.tsx`, `PatientRegimenSheet.tsx`, and `ThermalLabelsView.tsx` into `EN` / `AR`.
- [x] **Fix Shift Date Filter Toggle (`كل الأيام` / Date-Only)**
  - **Issue:** Clicking `كل الأيام` switched to `YYYY-MM-DD Only` and hid active patients with 0 doses scheduled for that exact date.
  - **Solution:** Replaced with clear segmented control (`All Active` vs `Scheduled YYYY-MM-DD`) and empty-state reset button.
- [x] **Fix Minor Form & Hydration Issues**
  - Fixed `Day` (`D`) age input border clipping inside the New Patient modal (`grid-cols-3` full-width age row).
  - Replaced the brief `0 Meds` flash post-login with an animated skeleton pill (`isLoadingFormulary`) until Supabase hydration completes.

---

## 3. Phase 2 — Clinical & Operational Upgrades (Priority: Medium)

- [x] **24-Hour Batch Needs (`احتياجات الـ 24 ساعة`)**
  - Aggregated total doses, syringe sizes (`5 mL`, `10 mL`, `20 mL`, `50 mL`), and diluent bottles (`NS`, `D5W`, `SWFI`, `Neat`) per ward in `batchNeeds.ts` & `BatchNeedsView.tsx` with CSV export.
  - Verified accurate diluent classification (`D5W ONLY` never counted as `0.9% NS`).
- [x] **Dedicated `STAT Orders` Tracker**
  - Separated urgent/STAT orders in `StatOrdersView.tsx` with live wait-time counter (`waiting Xh Ym`), status workflow (`Open` → `Prepared` → `Delivered`), and quick `50×25mm` Zebra label printing.
- [x] **Interactive Y-Site IV Compatibility Checker**
  - Upgraded static compatibility checks with `checkPairwiseYSite` and interactive `YSiteMatrixModal.tsx` accessible from both `PatientRegimenSheet` and `ReferencesView`.
- [x] **Schwartz Bedside eGFR Calculator**
  - Added `calculateBedsideSchwartzEgfr` (`clinicalSafety.ts`) and interactive `SchwartzEgfrWidget.tsx` inside `PatientRegimenSheet` with 1-click Renal Impairment flagging.

---

## 4. Phase 3 — Upcoming Modifications & Custom Requests

- [x] **Cloud-Synced STAT Order Workflow (Supabase)** — Synced `statStatus` (`Open` / `Prepared` / `Delivered`) on `patient_regimens` (`updatePatientRegimenStatStatus`) with activity audit logging (`UPDATE_STAT_STATUS`).
- [x] **Regimen Change History (`سجل التعديلات`)** — Tracked `lastModifiedBy`, `lastModifiedAt`, and `lastChangeNote` per medication item with a collapsible audit panel in `PatientRegimenSheet.tsx`.
- [x] **Documentation Sync** — Updated `PEDIASURGRX_ROADMAP.md` and `PLATFORM_REPORT.md` after Phases 1–3.
- [ ] **Barcode / QR Code on Thermal Labels (BCMA)** — Optional future scanner integration.

---

## 5. Antigravity Coding Guidelines
1. **Before editing:** Locate the relevant component/view and inspect existing i18n keys and Supabase queries.
2. **After each feature/fix:** Verify both `AR` and `EN` modes, Night Mode, and desktop (`1440×900`) + mobile (`375×812`) layouts.
3. **Data Integrity:** Never break existing `acquire_patient_lock` RPC or `activity_logs` audit trail behavior.
