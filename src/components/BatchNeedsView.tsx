import { useMemo, useState } from 'react';
import { Beaker, Download, Droplets, PackageCheck, Syringe } from 'lucide-react';
import {
  APPROVED_WARDS,
  type FormularyDrug,
  type SavedPatientRecord,
  type UILang,
} from '../types/pharmacy';
import { computeBatchNeeds } from '../utils/batchNeeds';
import { escapeCsvCell } from '../utils/calculations';

interface BatchNeedsViewProps {
  patients: SavedPatientRecord[];
  formulary: FormularyDrug[];
  shiftDate: string;
  lang: UILang;
}

export function BatchNeedsView({
  patients,
  formulary,
  shiftDate,
  lang,
}: BatchNeedsViewProps) {
  const isAr = lang === 'ar';
  const [wardFilter, setWardFilter] = useState<string>('All');
  const [dateScopeOnly, setDateScopeOnly] = useState<boolean>(false);

  const summary = useMemo(
    () =>
      computeBatchNeeds(patients, formulary, {
        ward: wardFilter,
        shiftDateOnly: dateScopeOnly ? shiftDate : undefined,
      }),
    [patients, formulary, wardFilter, dateScopeOnly, shiftDate]
  );

  const handleExportCsv = () => {
    const headers = [
      'Active Ingredient',
      'Patients Count',
      'Total 24h Doses',
      'Total Dose Amount',
      'Unit',
      'Total Volume (mL)',
      'Diluent',
    ];
    const rows = summary.medications.map((m) =>
      [
        escapeCsvCell(m.genericName),
        escapeCsvCell(m.patientsCount),
        escapeCsvCell(m.totalDoses),
        escapeCsvCell(m.totalDoseAmount),
        escapeCsvCell(m.doseUnit),
        escapeCsvCell(m.totalVolumeMl),
        escapeCsvCell(m.diluentBucket),
      ].join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `24h_Batch_Needs_${wardFilter}_${shiftDate}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Filter Header */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <PackageCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {isAr ? 'احتياجات التحضير لـ 24 ساعة (Batch Needs)' : '24-Hour Shift Batch Needs'}
            </h3>
            <p className="text-xs text-slate-500">
              {isAr
                ? `تجميع الجرعات والسرنجات والمحاليل لـ ${summary.totalPatients} مريض نشط`
                : `Aggregated doses, syringes & diluents across ${summary.totalPatients} active patients`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl outline-none"
          >
            <option value="All">{isAr ? 'كل الأقسام' : 'All Departments'}</option>
            {APPROVED_WARDS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setDateScopeOnly(false)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                !dateScopeOnly ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              {isAr ? 'كل النشطين' : 'All Active'}
            </button>
            <button
              type="button"
              onClick={() => setDateScopeOnly(true)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                dateScopeOnly ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-600'
              }`}
            >
              {isAr ? `مجدول ${shiftDate}` : `Scheduled ${shiftDate}`}
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={summary.medications.length === 0}
            className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* KPI Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>{isAr ? 'إجمالي جرعات الـ 24 ساعة' : 'Total 24h Doses'}</span>
            <Beaker className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-3xl font-black font-mono text-slate-900 mt-2">
            {summary.totalDoses}
          </div>
          <div className="text-xs font-bold text-sky-700 mt-1 font-mono">
            {summary.totalVolumeMl} mL {isAr ? 'إجمالي الحجوم' : 'total volume'}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-3">
            <span>{isAr ? 'توزيع مقاسات السرنجات' : 'Syringes Breakdown'}</span>
            <Syringe className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            {(['5mL', '10mL', '20mL', '50mL'] as const).map((sz) => (
              <div
                key={sz}
                className="bg-slate-50 border border-slate-200/80 rounded-xl py-2 px-1"
              >
                <div className="text-[10px] font-bold text-slate-500">{sz}</div>
                <div className="text-base font-black font-mono text-slate-900">
                  {summary.syringes[sz]}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-[0_2px_16px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-3">
            <span>{isAr ? 'المحاليل المطلوبة (Diluents)' : 'Diluent Needs (Est. 100mL)'}</span>
            <Droplets className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
              <span className="font-extrabold text-sky-900 dark:text-sky-200">0.9% NS</span>
              <span className="font-mono font-bold text-sky-800 dark:text-sky-300">
                {summary.diluents.NS.volumeMl} mL ({summary.diluents.NS.bottles100Ml} × 100 mL)
              </span>
            </div>
            <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
              <span className="font-extrabold text-amber-900 dark:text-amber-200">D5W</span>
              <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                {summary.diluents.D5W.volumeMl} mL ({summary.diluents.D5W.bottles100Ml} × 100 mL)
              </span>
            </div>
            <div className="bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/70 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
              <span className="font-extrabold text-indigo-900 dark:text-indigo-200">SWFI</span>
              <span className="font-mono font-bold text-indigo-800 dark:text-indigo-300">
                {summary.diluents.SWFI.volumeMl} mL
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1">
              <span className="font-extrabold text-slate-700 dark:text-slate-200">
                {isAr ? 'جاهز' : 'Neat'}
              </span>
              <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                {summary.diluents.Undiluted.doses} {isAr ? 'جرعة' : 'doses'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Medication Aggregation Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_2px_16px_rgba(15,23,42,0.03)] overflow-hidden">
        {summary.medications.length === 0 ? (
          <div className="p-12 text-center text-sm font-semibold text-slate-500">
            {isAr
              ? 'لا توجد علاجات نشطة مطابقة لهذا النطاق لحساب احتياجات الـ 24 ساعة.'
              : 'No active medications found in this scope to aggregate.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase">
                  <th className="py-3 px-4">{isAr ? 'المادة الفعالة' : 'Active Ingredient'}</th>
                  <th className="py-3 px-3">{isAr ? 'المرضى' : 'Patients'}</th>
                  <th className="py-3 px-3">{isAr ? 'عدد الجرعات' : '24h Doses'}</th>
                  <th className="py-3 px-3">{isAr ? 'إجمالي الجرعة' : 'Total Dose'}</th>
                  <th className="py-3 px-3">{isAr ? 'إجمالي الحجم' : 'Total Volume'}</th>
                  <th className="py-3 px-4">{isAr ? 'المذيب القياسي' : 'Diluent'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.medications.map((med) => (
                  <tr key={med.drugId} className="hover:bg-sky-50/30 transition-colors">
                    <td className="py-3 px-4 font-extrabold text-slate-900">
                      {med.genericName}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-600">
                      {med.patientsCount}
                    </td>
                    <td className="py-3 px-3 font-mono font-black text-sky-700">
                      {med.totalDoses}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-800">
                      {med.totalDoseAmount} {med.doseUnit}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-indigo-700">
                      {med.totalVolumeMl} mL
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${
                          med.diluentBucket === 'D5W'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : med.diluentBucket === 'NS'
                              ? 'bg-sky-50 text-sky-800 border-sky-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {med.diluentBucket}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
