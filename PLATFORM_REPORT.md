# التقرير التقني والسريري الشامل — منصة PediaSurgRx

> **الإصدار الحالي:** `2.0.0` (محدّث بتاريخ `2026-12-04`)  
> **الاسم التجاري للمنصة:** **PediaSurgRx** — Pediatric Clinical Pharmacy & IV Formulary  
> **المستودع (GitHub):** `https://github.com/maged8835-collab/PharmaRx` (فرع `main`)  
> **الاستضافة السحابية:** Vercel + Supabase (PostgreSQL, Auth, Row Level Security)

---

## 1. نظرة عامة على المنصة
**PediaSurgRx** هي منصة ويب متخصصة في **الصيدلة الإكلينيكية للأطفال والتحضير الوريدي (IV Admixture)**، مصممة لإدارة ورديات الصيادلة الإكلينيكيين وتجهيز الجرعات والملصقات بدقة:
- **المادة الفعالة فقط (Active Ingredient Only):** عرض والبحث وإضافة الأدوية بالمادة الفعالة فقط دون أسماء تجارية أو عربية، مع تكامل مباشر مع **RxNorm API** (`src/utils/rxnorm.ts`) لتقليل أخطاء تشابه الأسماء (LASA).
- **حساب الجرعات والأحجام النهائية (`mL`) لحظياً:** بناءً على وزن الطفل (`kg`) مع حماية الحد الأقصى للجرعة الواحدة (`maxSingleMg`) ودعم 7 وحدات قياس (`mg`, `mcg`, `mEq`, `Units`, `MIU`, `g`, `mL`).
- **إدارة المرضى والورديات بالتقويم والأرشيف:**
  - تقويم وردية ثابت (`ShiftCalendarBar`) لتنظيم العمل حسب اليوم، وفلترة واضحة (`كل النشطين` / `مجدول YYYY-MM-DD`).
  - أقفال تزامن ذرية (`acquire_patient_lock` / `release_patient_lock`) لمنع تعارض تعديل ملف مريض بين صيدليين، مع حفظ تلقائي (Auto-Save) كل ثانيتين.
  - فصل **المرضى النشطين (Active Inpatients)** عن **سجل الخروج / الأرشيف (Discharged)** مع إمكانية إعادة التنويم (`Restore`).
  - **سجل تعديلات علاجات المريض (`Regimen Change History`)**: توثيق اسم الصيدلي ووقت التعديل وملخص التغيير على كل دواء داخل الشيت.
  - استيراد جماعي للمرضى من ملفات مستشفى/صيدلية (`.csv`)، وقائمة أقسام معتمدة (`NICU`, `PICU`, `PICU 1`, `PICU 2`, `Isolation`, `Intermediate`, `Ward`)، وتقسيم العمر إلى سنوات وشهور وأيام.
- **عمليات الوردية والسلامة السريرية المتقدمة (Phase 2 & 3):**
  - **احتياجات الـ 24 ساعة (`24h Batch Needs`):** تجميع الجرعات ومقاسات السرنجات (`5mL`, `10mL`, `20mL`, `50mL`) والمحاليل (`0.9% NS`, `D5W`, `SWFI`, `Undiluted`) حسب القسم مع تصدير CSV.
  - **متتبع أوامر الطوارئ (`STAT Orders`):** فصل الجرعات الفورية مع عداد انتظار حي، ومزامنة سحابية لحالة الأمر (`Open` → `Prepared` → `Delivered`) عبر **Supabase**، وطباعة ملصق STAT مباشر.
  - **مصفوفة التوافق الوريدي التفاعلية (`Interactive Y-Site Matrix`):** فحص زوجي ومصفوفة `N×N` تفاعلية في شيت المريض وصفحة المراجع.
  - **حاسبة وظائف الكلى للأطفال (`Bedside Schwartz eGFR`):** حساب `eGFR` وتصنيف مراحل القصور الكلوي (`G1`–`G5`) وربطه بتنبيه `Renal Impairment`.
  - حاسبة السحب من الفيال (`Draw Helper`) وحاسبة مضخة المحقنة (`Syringe Pump mL/hr`) مع ملصق مضخة قابل للطباعة (`60×40mm`).
- **استوديو طباعة الملصقات (`Label Print Studio` — Zebra ZD220):**
  - بوابة طباعة معزولة على `document.body` (`PrintPortal.tsx`) مع قواعد `@page` دقيقة (`50×25mm` افتراضي، و`50×30mm`، و`60×40mm`، و`70×40mm`) لمنع الصفحات الفارغة وقص الحواف.
- **الواجهة واللغة:**
  - واجهة متجاوبة بالكامل للديسكتوب والموبايل (قائمة منسدلة للموبايل في `HeaderNav.tsx`)، ودعم ثنائي اللغة كامل (`EN / AR`) مع تثبيت المحاذاة والوضع الليلي (`Night Mode`).

---

## 2. البنية التقنية (Tech Stack)

| التقنية | الاستخدام في المنصة |
| :--- | :--- |
| **React 19** + **TypeScript** | بناء واجهات المستخدم مع فحص صارم للأنواع (`strict: true`) |
| **Vite 6** | أداة التطوير السريع وبناء نسخة الإنتاج وتقسيم الحزم (`manualChunks`) |
| **Tailwind CSS v4** | تنسيق الواجهة، الوضع الليلي (`dark:`)، وتنسيق الطباعة الحرارية `@media print` |
| **Supabase (`@supabase/supabase-js`)** | المصادقة (`Auth`)، قاعدة بيانات `PostgreSQL`، الأقفال الذرية (`RPC`)، ومزامنة STAT |
| **RxNorm REST API** | البحث التلقائي عن المواد الفعالة القياسية عند إضافة أدوية جديدة |
| **Lucide React** | مكتبة الأيقونات التفاعلية |
| **Vitest** | اختبارات الوحدات للمحرك الحسابي والسلامة السريرية وتجميع Batch Needs |

---

## 3. هيكل الملفات والمجلدات الحالي

```text
d:\pharma\
├── index.html                          # نقطة الدخول + خطوط Plus Jakarta Sans و Cairo و JetBrains Mono
├── package.json                        # التبعيات وسكربتات dev / build / test
├── tsconfig.json                       # إعدادات TypeScript الصارمة
├── vite.config.ts                      # إعدادات Vite وتقسيم الحزم (react, supabase, icons)
├── PLATFORM_REPORT.md                  # هذا التقرير المرجعي
├── PEDIASURGRX_ROADMAP.md              # خارطة طريق التطوير ومتابعة المراحل
├── supabase/
│   ├── schema.sql                      # الجداول، الدوال، الـ Triggers، أقفال التزامن RPC، وسياسات RLS
│   └── seed_medications.sql            # بذرة الـ 112 دواء لجدول public.medications
└── src/
    ├── main.tsx                        # تشغيل تطبيق React
    ├── index.css                       # Tailwind CSS + الوضع الليلي + قواعد @media print لـ Zebra ZD220
    ├── vite-env.d.ts                   # تعريفات Vite TypeScript
    ├── App.tsx                         # المنسق الرئيسي للتطبيق وإدارة الحالة والحفظ السحابي التلقائي
    ├── lib/
    │   └── supabase.ts                 # تهيئة عميل Supabase من متغيرات البيئة VITE_*
    ├── types/
    │   └── pharmacy.ts                 # أنواع TypeScript + APPROVED_WARDS + StatOrderStatus
    ├── utils/
    │   ├── calculations.ts             # محرك الجرعات، الجدولة 24h، الملصقات، وتصدير/استيراد CSV
    │   ├── calculations.test.ts        # اختبارات محرك الحسابات (7 اختبارات)
    │   ├── batchNeeds.ts               # محرك تجميع احتياجات الـ 24 ساعة والسرنجات والمحاليل
    │   ├── batchNeeds.test.ts          # اختبارات تجميع Batch Needs وتصنيف المذيبات (3 اختبارات)
    │   ├── clinicalSafety.ts           # التوافق الوريدي + Y-Site الزوجي + Schwartz eGFR + المضخة + السحب
    │   ├── clinicalSafety.test.ts      # اختبارات السلامة السريرية والمضخة وeGFR (8 اختبارات)
    │   ├── patientLifecycle.ts         # ترميز/فك العمر (Y:M:D) وحالة الخروج (|DC) وتنقل التواريخ
    │   ├── patientLifecycle.test.ts    # اختبارات دورة حياة المريض والتواريخ (3 اختبارات)
    │   ├── rxnorm.ts                   # البحث في RxNorm API عن المواد الفعالة
    │   ├── rxnorm.test.ts              # اختبارات RxNorm API (اختباران)
    │   ├── cloudSync.ts                # عمليات Supabase (Auth, Meds, Patients, Discharge, STAT Sync, Locks, Logs)
    │   └── storage.ts                  # تطبيع بيانات الأدوية والحالة المحلية
    └── components/
        ├── LoginPage.tsx               # شاشة تسجيل الدخول وإنشاء الحسابات السحابية
        ├── HeaderNav.tsx               # الشريط العلوي المتجاوب + قائمة الموبايل + Skeleton التحميل + AR/EN و Dark Mode
        ├── ShiftCalendarBar.tsx        # شريط تقويم الوردية الثابت وعدادات النشطين/اليوم/الخروج
        ├── PatientsBoard.tsx           # لوحة المرضى (النشطون / احتياجات 24h / STAT / الأرشيف)
        ├── BatchNeedsView.tsx          # لوحة تجميع احتياجات 24 ساعة (سرنجات + محاليل + CSV)
        ├── StatOrdersView.tsx          # متتبع أوامر الطوارئ STAT بمزامنة Supabase وطباعة فورية
        ├── PatientIntakeBar.tsx        # شريط بيانات المريض المضغوط مع تعديل الوزن المباشر وتوسيع التفاصيل
        ├── PatientRegimenSheet.tsx     # شيت المريض (بحث سريع، سجل التعديلات، Y-Site، Schwartz eGFR، السحب، Pump)
        ├── SchwartzEgfrWidget.tsx      # حاسبة Bedside Schwartz eGFR وتصنيف مراحل الكلى
        ├── YSiteMatrixModal.tsx        # مصفوفة التوافق الوريدي التفاعلية N×N
        ├── AutoFillTable.tsx           # الجدول الشامل للأدوية مع تعديل الجرعة والتركيز والتكرار والـ Route مباشرة
        ├── ThermalLabelsView.tsx       # استوديو طباعة الملصقات الحرارية (Zebra ZD220 50x25mm+)
        ├── PrintPortal.tsx             # بوابة الطباعة المعزولة على document.body (#print-area-root)
        ├── PrepStandardsView.tsx       # إدارة وتعديل وحذف الأدوية القياسية واستيراد/تصدير CSV و JSON + RxNorm
        ├── ReferencesView.tsx          # دليل المراجع الإكلينيكية + فاحص Y-Site التفاعلي
        ├── QuickAddModal.tsx           # نافذة الإضافة السريعة بالمادة الفعالة + بحث RxNorm
        ├── InfusionPumpModal.tsx       # حاسبة المضخة الوريدية المستمرة (mL/hr) + معاينة وطباعة ملصق المضخة
        ├── ConfirmDialog.tsx           # نافذة تأكيد موحدة للعمليات الحساسة (الحذف / الخروج)
        └── AdminDashboard.tsx          # لوحة تحكم المدير ثنائية اللغة (KPIs، Logs، الصيادلة، مرضى المستشفى)
```

---

## 4. قاعدة البيانات والمصادقة والأمان (Supabase)

- **`public.profiles`:** إدارة الصيادلة والصلاحيات (`admin` / `pharmacist`) مع حماية عدم ترقية الصلاحية ذاتياً عبر `RLS` ودالة `public.is_admin()`.
- **`public.medications`:** قاعدة الأدوية المركزية (112+ دواء) مع دعم التعديل، الاستيراد، والحذف المباشر من `PrepStandardsView`.
- **`public.patient_regimens`:**
  - ملفات المرضى المشتركة بين الصيادلة، مع أعمدة القفل (`locked_by_user_id`, `locked_by_name`, `locked_at`) ودوال `RPC` ذرية (`acquire_patient_lock`, `release_patient_lock`, `force_release_patient_lock`).
  - حفظ `statStatus` وسجل التعديلات (`lastModifiedBy`, `lastModifiedAt`, `lastChangeNote`) داخل حقل `regimen` JSONB ومزامنتها سحابياً.
  - حفظ العمر المقسّم وحالة الخروج في `age_value` بصيغة متوافقة خلفياً (`Y:M:D` أو `Y:M:D|DC:YYYY-MM-DD`).
- **`public.activity_logs`:** تدقيق شامل للأحداث (`LOGIN`, `SIGNUP`, `LOGOUT`, `OPEN_PATIENT`, `CREATE_PATIENT`, `SAVE_PATIENT`, `DISCHARGE_PATIENT`, `RESTORE_PATIENT`, `UPDATE_STAT_STATUS`, `DELETE_PATIENT`, `ADD_MEDICATION`, `UPDATE_MEDICATION`, `DELETE_MEDICATION`, `BULK_IMPORT`, `EXPORT_CSV`, `EXPORT_SHIFT_CSV`, `ADMIN_UPDATE_USER`, `FORCE_UNLOCK`).

---

## 5. الأداء والاختبارات وحالة البناء

- **التحميل الكسول وتقسيم الحزم (`vite.config.ts` & `App.tsx`):**
  - جميع التبويبات والنوافذ الثقيلة محملة عبر `React.lazy` + `Suspense`.
- **الاختبارات الآلية (`npm.cmd test`):**
  - **5 ملفات اختبار — 23 اختباراً ناجحاً بالكامل:**
    - `calculations.test.ts` (7 اختبارات)
    - `clinicalSafety.test.ts` (8 اختبارات)
    - `batchNeeds.test.ts` (3 اختبارات)
    - `patientLifecycle.test.ts` (3 اختبارات)
    - `rxnorm.test.ts` (اختباران)
