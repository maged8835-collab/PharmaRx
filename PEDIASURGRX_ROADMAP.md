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

- [ ] **Fix Responsive Navigation & Header Overflow**
  - **Issue:** On mobile (`375×812`), the top `<nav>` collapses into an unusable narrow scrollable strip. On desktop (`1440×900`), opening a patient expands the header from 5 to 7 tabs, clipping `References` and `Admin` offscreen.
  - **Solution:** Refactor top navigation into a responsive collapsible Sidebar / Mobile Drawer (or clean bottom nav on mobile) so all tabs remain accessible regardless of screen width.
- [ ] **Complete `EN` / `AR` Bilingual Localization**
  - **Issue:** Switching to `EN` leaves Arabic strings in the New Patient modal, patient cards (`متاح`, `3 علاجات`, `فتح ملف المريض`), 24h prep instructions, Zebra print instructions, and all `Admin` sub-tabs (`سجل النشاطات`, `إدارة الصيادلة`, `كل المرضى`, `إيقاف`, `فتح الشيت`).
  - **Solution:** Audit all components and extract remaining hardcoded Arabic strings into the i18n dictionary.
- [ ] **Fix Shift Date Filter Toggle (`كل الأيام` / Date-Only)**
  - **Issue:** Clicking `كل الأيام` switches to `YYYY-MM-DD Only` and hides active patients with 0 doses scheduled for that exact date, which is counterintuitive.
  - **Solution:** Clarify toggle labeling (e.g., segmented control: `All Active` vs `Scheduled Today`) and preserve clear empty-state messaging.
- [ ] **Fix Minor Form & Hydration Issues**
  - Fix `Day` (`D`) age input border clipping inside the New Patient modal.
  - Replace the brief `0 Meds` flash post-login with a proper skeleton/loading state until Supabase hydration completes.

---

## 3. Phase 2 — Clinical & Operational Upgrades (Priority: Medium)

- [ ] **24-Hour Batch Needs (`احتياجات الـ 24 ساعة`)**
  - Aggregate total doses, syringe sizes (`5 mL`, `10 mL`, `20 mL`, `50 mL`), and diluent bottles (`NS`, `D5W`) per ward (`PICU`, `NICU`, etc.) for streamlined shift preparation.
  - Ensure accurate diluent classification (do not count `D5W` preparations as `Saline`).
- [ ] **Dedicated `STAT Orders` Tracker**
  - Separate urgent/STAT orders from routine schedules with a live wait-time counter (`waiting Xh Ym`), status workflow (`Open` → `Prepared` → `Delivered`), and quick label printing.
- [ ] **Interactive Y-Site IV Compatibility Checker**
  - Upgrade static compatibility text notes into an interactive multi-drug Y-site matrix checker for concurrent infusions.
- [ ] **Schwartz Bedside eGFR Calculator**
  - Add an interactive pediatric eGFR calculator (Height + Serum Creatinine) inside the Patient Sheet / Renal Impairment drawer to back up the `References` tab guardrails.

---

## 4. Phase 3 — Upcoming Modifications & Custom Requests (Backlog)
> *This section is reserved for additional requirements and modifications to be added as we iterate.*

- [ ] *(Pending user additions)*
- [ ] *(Pending user additions)*

---

## 5. Antigravity Coding Guidelines
1. **Before editing:** Locate the relevant component/view and inspect existing i18n keys and Supabase queries.
2. **After each feature/fix:** Verify both `AR` and `EN` modes, Night Mode, and desktop (`1440×900`) + mobile (`375×812`) layouts.
3. **Data Integrity:** Never break existing `acquire_patient_lock` RPC or `activity_logs` audit trail behavior.
