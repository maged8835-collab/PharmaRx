import { Archive, Calendar, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import type { UILang } from '../types/pharmacy';
import { shiftIsoDate } from '../utils/patientLifecycle';

interface ShiftCalendarBarProps {
  shiftDate: string;
  activeCount: number;
  dayShiftCount: number;
  dischargedCount: number;
  lang: UILang;
  onShiftDateChange: (nextDate: string) => void;
}

export function ShiftCalendarBar({
  shiftDate,
  activeCount,
  dayShiftCount,
  dischargedCount,
  lang,
  onShiftDateChange,
}: ShiftCalendarBarProps) {
  const isAr = lang === 'ar';
  const todayIso = new Date().toISOString().slice(0, 10);
  const isToday = shiftDate === todayIso;

  return (
    <div className="bg-slate-50/95 dark:bg-slate-900/95 border-b border-slate-200/80 dark:border-slate-800 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 font-extrabold text-slate-700 dark:text-slate-200">
            <Calendar className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>{isAr ? 'تقويم الوردية:' : 'Shift Calendar:'}</span>
          </div>

          <div className="flex items-center gap-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => onShiftDateChange(shiftIsoDate(shiftDate, -1))}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              title={isAr ? 'اليوم السابق' : 'Previous day'}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <input
              type="date"
              value={shiftDate}
              onChange={(e) => {
                if (e.target.value) onShiftDateChange(e.target.value);
              }}
              className="px-2 py-0.5 text-xs font-mono font-bold text-slate-800 dark:text-slate-100 bg-transparent outline-none cursor-pointer"
            />

            <button
              type="button"
              onClick={() => onShiftDateChange(shiftIsoDate(shiftDate, 1))}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              title={isAr ? 'اليوم التالي' : 'Next day'}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {!isToday && (
            <button
              type="button"
              onClick={() => onShiftDateChange(todayIso)}
              className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer transition-colors"
            >
              {isAr ? 'اليوم' : 'Today'}
            </button>
          )}
          {isToday && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-extrabold text-[10px]">
              {isAr ? 'وردية اليوم' : "Today's Shift"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200">
            <Users className="w-3 h-3 text-sky-600 dark:text-sky-400" />
            <span>
              {isAr ? `النشطون: ${activeCount}` : `Active: ${activeCount}`}
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 font-bold text-sky-800 dark:text-sky-300">
            <span>
              {isAr
                ? `مجدول لهذا اليوم: ${dayShiftCount}`
                : `For ${shiftDate}: ${dayShiftCount}`}
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 font-bold text-slate-600">
            <Archive className="w-3 h-3 text-slate-500" />
            <span>
              {isAr ? `خروج (أرشيف): ${dischargedCount}` : `Discharged: ${dischargedCount}`}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
