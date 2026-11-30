# التقرير التقني والسريري الشامل — منصة PediaSurgRx

> **الإصدار الحالي:** `2.0.0` (محدّث بتاريخ `2026-11-30`)  
> **الاسم التجاري للمنصة:** **PediaSurgRx** — Pediatric Clinical Pharmacy & IV Formulary  
> **المستودع (GitHub):** `https://github.com/maged8835-collab/PharmaRx` (فرع `main`)  
> **الاستضافة السحابية:** Vercel + Supabase (PostgreSQL, Auth, Row Level Security)

---

## 1. نظرة عامة على المنصة
**PediaSurgRx** هي منصة ويب متخصصة في **الصيدلة الإكلينيكية للأطفال والتحضير الوريدي (IV Admixture)**، مصممة لإدارة ورديات الصيادلة الإكلينيكيين وتجهيز الجرعات والملصقات بدقة:
- **المادة الفعالة فقط (Active Ingredient Only):** عرض والبحث وإضافة الأدوية بالمادة الفعالة فقط دون أسماء تجارية أو عربية، مع تكامل مباشر مع **RxNorm API** (`src/utils/rxnorm.ts`) لتقليل أخطاء تشابه الأسماء (LASA).
- **حساب الجرعات والأحجام النهائية (`mL`) لحظياً:** بناءً على وزن الطفل (`kg`) مع حماية الحد الأقصى للجرعة الواحدة (`maxSingleMg`) ودعم 7 وحدات قياس (`mg`, `mcg`, `mEq`, `Units`, `MIU`, `g`, `mL`).
- **إدارة المرضى والورديات بالتقويم والأرشيف:**
  - تقويم وردية ثابت (`ShiftCalendarBar`) لتنظيم العمل حسب اليوم.
  - أقفال تزامن ذرية (`acquire_patient_lock` / `release_patient_lock`) لمنع تعارض تعديل ملف مريض بين صيدليين، مع حفظ تلقائي (Auto-Save) كل ثانيتين.
  - فصل **المرضى النشطين (Active Inpatients)** عن **سجل الخروج / الأرشيف (Discharged)** مع إمكانية إعادة التنويم (`Restore`).
  - استيراد جماعي للمرضى من ملفات مستشفى/صيدلية (`.csv`)، وقائمة أقسام معتمدة (`NICU`, `PICU`, `PICU 1`, `PICU 2`, `Isolation`, `Intermediate`, `Ward`)، وتقسيم العمر إلى سنوات وشهور وأيام.
- **السلامة السريرية والمضخة:**
  - فحص التوافق الوريدي (`IV Y-Site Compatibility`)، وتنبيهات حديثي الولادة (`NICU ≤ 28d`) والقصور الكلوي (`Renal Impairment`).
  - حاسبة السحب من الفيال/الأمبول (`Draw Helper`)، وحاسبة مضخة المحقنة (`Syringe Pump mL/hr`) مع **ملصق مضخة قابل للطباعة (`60×40mm`)** وزر اختصار `Pump` مباشر على أدوية التسريب.
- **استوديو طباعة الملصقات (`Label Print Studio`):**
  - طباعة عمودية مهيأة لرول الطابعة الحرارية (ملصق فوق ملصق، أبيض وأسود نقي) بـ 3 نطاقات: **مريض محدد**، **قسم كامل**، أو **كل مرضى الوردية**، بالإضافة لزر طباعة ملصق واحد منفرد.
- **الواجهة واللغة:**
  - تبديل لغوي (`AR / EN`) مع **تثبيت محاذاة الواجهة** وعدم قلب التخطيط عند تغيير اللغة، مع دعم **الوضع الليلي (Night Mode)**.

---

## 2. البنية التقنية (Tech Stack)

| التقنية | الاستخدام في المنصة |
| :--- | :--- |
| **React 19** + **TypeScript** | بناء واجهات المستخدم مع فحص صارم للأنواع (`strict: true`) |
| **Vite 6** | أداة التطوير السريع وبناء نسخة الإنتاج وتقسيم الحزم (`manualChunks`) |
| **Tailwind CSS v4** | تنسيق الواجهة، الوضع الليلي (`dark:`)، وتنسيق الرول الحراري `@media print` |
| **Supabase (`@supabase/supabase-js`)** | المصادقة (`Auth`)، قاعدة بيانات `PostgreSQL`، الأقفال الذرية (`RPC`)، و`RLS` |
| **RxNorm REST API** | البحث التلقائي عن المواد الفعالة القياسية عند إضافة أدوية جديدة |
| **Lucide React** | مكتبة الأيقونات التفاعلية |
| **Vitest** | اختبارات الوحدات للمحرك الحسابي والسلامة السريرية ودورة حياة المريض وRxNorm |

---

## 3. هيكل الملفات والمجلدات الحالي

```text
d:\pharma\
├── index.html                          # نقطة الدخول + خطوط Plus Jakarta Sans و Cairo و JetBrains Mono
├── package.json                        # التبعيات وسكربتات dev / build / test
├── tsconfig.json                       # إعدادات TypeScript الصارمة
├── vite.config.ts                      # إعدادات Vite وتقسيم الحزم (react, supabase, icons)
├── PLATFORM_REPORT.md                  # هذا التقرير المرجعي
├── supabase/
│   ├── schema.sql                      # الجداول، الدوال، الـ Triggers، أقفال التزامن RPC، وسياسات RLS
│   └── seed_medications.sql            # بذرة الـ 112 دواء لجدول public.medications
└── src/
    ├── main.tsx                        # تشغيل تطبيق React
    ├── index.css                       # Tailwind CSS + الوضع الليلي + ستايل الطباعة الحرارية العمودي
    ├── vite-env.d.ts                   # تعريفات Vite TypeScript
    ├── App.tsx                         # المنسق الرئيسي للتطبيق وإدارة الحالة والحفظ السحابي التلقائي
    ├── lib/
    │   └── supabase.ts                 # تهيئة عميل Supabase من متغيرات البيئة VITE_*
    ├── types/
    │   └── pharmacy.ts                 # أنواع TypeScript + قائمة الأقسام المعتمدة APPROVED_WARDS
    ├── utils/
    │   ├── calculations.ts             # محرك الجرعات، الجدولة 24h، الملصقات، وتصدير/استيراد CSV
    │   ├── calculations.test.ts        # اختبارات محرك الحسابات (7 اختبارات)
    │   ├── clinicalSafety.ts           # التوافق الوريدي، NICU/Renal، المضخة mL/hr، السحب من الفيال
    │   ├── clinicalSafety.test.ts      # اختبارات السلامة السريرية والمضخة (6 اختبارات)
    │   ├── patientLifecycle.ts         # ترميز/فك العمر (Y:M:D) وحالة الخروج (|DC) وتنقل التواريخ
    │   ├── patientLifecycle.test.ts    # اختبارات دورة حياة المريض والتواريخ (3 اختبارات)
    │   ├── rxnorm.ts                   # البحث في RxNorm API عن المواد الفعالة
    │   ├── rxnorm.test.ts              # اختبارات RxNorm API (اختباران)
    │   ├── cloudSync.ts                # عمليات Supabase (Auth, Medications, Delete, Patients, Discharge, Locks, Admin, Logs)
    │   └── storage.ts                  # تطبيع بيانات الأدوية والحالة المحلية
    └── components/
        ├── LoginPage.tsx               # شاشة تسجيل الدخول وإنشاء الحسابات السحابية
        ├── HeaderNav.tsx               # الشريط العلوي (فصل مسار الوردية عن أدوات النظام، تبديل AR/EN و Night Mode)
        ├── ShiftCalendarBar.tsx        # شريط تقويم الوردية الثابت وعدادات النشطين/اليوم/الخروج
        ├── PatientsBoard.tsx           # لوحة المرضى (بطاقات/جدول مدمج، استيراد CSV، خروج/استرجاع، أرشيف)
        ├── PatientIntakeBar.tsx        # شريط بيانات المريض المضغوط مع تعديل الوزن المباشر وتوسيع التفاصيل
        ├── PatientRegimenSheet.tsx     # شيت المريض (بحث وإضافة سريعة، Route، الجدول 24/12/8h، السحب، زر Pump)
        ├── AutoFillTable.tsx           # الجدول الشامل للأدوية مع تعديل الجرعة والتركيز والتكرار والـ Route مباشرة
        ├── ThermalLabelsView.tsx       # استوديو طباعة الملصقات (مريض محدد / قسم كامل / وردية اليوم + طباعة منفردة)
        ├── PrepStandardsView.tsx       # إدارة وتعديل وحذف الأدوية القياسية واستيراد/تصدير CSV و JSON + RxNorm
        ├── ReferencesView.tsx          # دليل المراجع الإكلينيكية وبروتوكولات التخفيف والثبات
        ├── QuickAddModal.tsx           # نافذة الإضافة السريعة بالمادة الفعالة + بحث RxNorm
        ├── InfusionPumpModal.tsx       # حاسبة المضخة الوريدية المستمرة (mL/hr) + معاينة وطباعة ملصق المضخة
        ├── ConfirmDialog.tsx           # نافذة تأكيد موحدة للعمليات الحساسة (الحذف / الخروج)
        └── AdminDashboard.tsx          # لوحة تحكم المدير (KPIs، Logs، إدارة الصيادلة، فك أقفال المرضى)
```

---

## 4. قاعدة البيانات والمصادقة والأمان (Supabase)

- **`public.profiles`:** إدارة الصيادلة والصلاحيات (`admin` / `pharmacist`) مع حماية عدم ترقية الصلاحية ذاتياً عبر `RLS` ودالة `public.is_admin()`.
- **`public.medications`:** قاعدة الأدوية المركزية (112+ دواء) مع دعم التعديل، الاستيراد، والحذف المباشر من `PrepStandardsView`.
- **`public.patient_regimens`:**
  - ملفات المرضى المشتركة بين الصيادلة، مع أعمدة القفل (`locked_by_user_id`, `locked_by_name`, `locked_at`) ودوال `RPC` ذرية (`acquire_patient_lock`, `release_patient_lock`, `force_release_patient_lock`).
  - يتم حفظ العمر المقسّم وحالة الخروج في `age_value` بصيغة متوافقة خلفياً (`Y:M:D` أو `Y:M:D|DC:YYYY-MM-DD`) دون الحاجة لتعديل هيكل الجدول الحالي.
- **`public.activity_logs`:** تدقيق شامل للأحداث (`LOGIN`, `SIGNUP`, `LOGOUT`, `OPEN_PATIENT`, `CREATE_PATIENT`, `SAVE_PATIENT`, `DISCHARGE_PATIENT`, `RESTORE_PATIENT`, `DELETE_PATIENT`, `ADD_MEDICATION`, `UPDATE_MEDICATION`, `DELETE_MEDICATION`, `BULK_IMPORT`, `EXPORT_CSV`, `EXPORT_SHIFT_CSV`, `ADMIN_UPDATE_USER`, `FORCE_UNLOCK`).

---

## 5. الأداء والاختبارات وحالة البناء

- **التحميل الكسول وتقسيم الحزم (`vite.config.ts` & `App.tsx`):**
  - جميع التبويبات والنوافذ الثقيلة محملة عبر `React.lazy` + `Suspense`.
  - حجم الحزمة الرئيسية بعد آخر بناء (`npm.cmd run build`): `index.js` = `90.69 kB` (`24.97 kB` gzip) في `9.11s`.
- **الاختبارات الآلية (`npm.cmd test`):**
  - **4 ملفات اختبار — 18 اختباراً ناجحاً بالكامل:**
    - `calculations.test.ts` (7 اختبارات)
    - `clinicalSafety.test.ts` (6 اختبارات)
    - `patientLifecycle.test.ts` (3 اختبارات)
    - `rxnorm.test.ts` (اختباران)

---

## 6. أفكار جاهزة لجلسة التطوير القادمة
- [ ] **ربط تنبيهات الجرعات بالوزن/العمر بشكل أعمق (Renal CrCl / Cockcroft-Gault / Schwartz)** لحساب الجرعات المعدلة كلوياً تلقائياً.
- [ ] **دعم الباركود / QR Code على ملصق المحقنة والملصق الوريدي** لتسريع التحقق عند إعطاء الدواء في العناية.
- [ ] **تقرير استهلاك الأدوية اليومي (Daily Vial / Drug Consumption Summary)** لحساب إجمالي الفيلات المطلوب صرفها من الصيدلية الرئيسية للوردية.
- [ ] **سجل تعديلات شيت المريض (Medication Audit Trail)** لمعرفة من غيّر الجرعة أو التكرار داخل الشيت.
