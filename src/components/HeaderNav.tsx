import { useState } from 'react';
import {
  BookOpen,
  Cloud,
  Database,
  FileSpreadsheet,
  Languages,
  LogOut,
  Menu,
  Moon,
  Printer,
  Shield,
  Sparkles,
  Sun,
  Syringe,
  Users,
  X,
} from 'lucide-react';
import type { ActiveTab, PharmacistSession, UILang } from '../types/pharmacy';

interface HeaderNavProps {
  formularyCount: number;
  isLoadingFormulary?: boolean;
  autoFilledCount: number;
  regimenCount: number;
  stickersCount: number;
  activeTab: ActiveTab;
  hasActivePatient: boolean;
  isDark: boolean;
  lang: UILang;
  session: PharmacistSession;
  onTabChange: (tab: ActiveTab) => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onLogout: () => void;
}

export function HeaderNav({
  formularyCount,
  isLoadingFormulary = false,
  autoFilledCount,
  regimenCount,
  stickersCount,
  activeTab,
  hasActivePatient,
  isDark,
  lang,
  session,
  onTabChange,
  onToggleTheme,
  onToggleLang,
  onLogout,
}: HeaderNavProps) {
  const isAr = lang === 'ar';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const workflowTabs: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof Sparkles;
    count?: number;
  }> = [
    { id: 'patients', label: isAr ? 'المرضى' : 'Patients', icon: Users },
    ...(hasActivePatient
      ? [
          {
            id: 'regimen' as ActiveTab,
            label: isAr ? 'شيت المريض' : 'Patient Sheet',
            icon: FileSpreadsheet,
            count: regimenCount,
          },
          {
            id: 'autofill' as ActiveTab,
            label: isAr ? 'إضافة أدوية' : 'Add Meds',
            icon: Sparkles,
            count: autoFilledCount,
          },
        ]
      : []),
    {
      id: 'labels' as ActiveTab,
      label: isAr ? 'مركز الملصقات' : 'Labels',
      icon: Printer,
      count: hasActivePatient ? stickersCount : undefined,
    },
  ];

  const systemTabs: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof Sparkles;
    count?: number;
  }> = [
    { id: 'config', label: isAr ? 'المعايير' : 'Standards', icon: Database },
    { id: 'references', label: isAr ? 'المراجع' : 'References', icon: BookOpen },
    ...(session.role === 'Admin'
      ? [{ id: 'admin' as ActiveTab, label: 'Admin', icon: Shield }]
      : []),
  ];

  const initials = session.displayName
    .replace(/^د\.\s*/, '')
    .trim()
    .slice(0, 2);

  const handleSelectTab = (tabId: ActiveTab) => {
    onTabChange(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_1px_12px_rgba(15,23,42,0.04)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 xl:gap-3">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 xl:w-10 xl:h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-sky-600 text-white flex items-center justify-center shadow-md shadow-sky-600/20">
            <Syringe className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <h1 className="text-base xl:text-lg font-extrabold tracking-tight text-slate-900">
                PediaSurg<span className="text-sky-600">Rx</span>
              </h1>
              {isLoadingFormulary && formularyCount === 0 ? (
                <span
                  aria-label="Loading formulary"
                  className="hidden sm:inline-block w-14 h-5 rounded-full bg-sky-100 animate-pulse"
                />
              ) : (
                <span className="hidden sm:inline-flex items-center text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200/80 px-2 py-0.5 rounded-full">
                  {formularyCount} Meds
                </span>
              )}
            </div>
            <p className="hidden 2xl:block text-[11px] text-slate-500 font-medium" dir="rtl">
              {isAr ? 'منصة الجرعات والتحضير الوريدي للأطفال' : 'Pediatric IV Clinical Pharmacy'}
            </p>
          </div>
        </div>

        <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-slate-100/90 p-1 rounded-2xl border border-slate-200/70">
          {workflowTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleSelectTab(tab.id)}
                className={`flex items-center gap-1 xl:gap-1.5 px-2 py-1.5 xl:px-2.5 rounded-xl text-[11px] xl:text-xs font-bold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-sky-600' : 'text-slate-400'
                  }`}
                />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                      isActive
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}

          <div className="w-px h-5 bg-slate-300/70 mx-0.5 shrink-0" />

          {systemTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleSelectTab(tab.id)}
                className={`flex items-center gap-1 xl:gap-1.5 px-2 py-1.5 xl:px-2.5 rounded-xl text-[11px] xl:text-xs font-bold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-sky-600' : 'text-slate-400'
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onToggleLang}
            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/70 text-[11px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer"
            title="Switch Language (AR / EN)"
          >
            <Languages className="w-3.5 h-3.5 text-sky-600" />
            <span>{isAr ? 'EN' : 'AR'}</span>
          </button>

          <button
            onClick={onToggleTheme}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200/70 transition-colors cursor-pointer"
            title={isDark ? 'Light Mode' : 'Night Mode'}
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          <div
            className="hidden sm:flex items-center gap-2 bg-slate-50 border border-slate-200/80 p-1 xl:pl-1.5 xl:pr-2.5 rounded-full"
            title={session.displayName}
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-slate-800 to-slate-900 text-white text-[11px] font-extrabold flex items-center justify-center">
              {initials || 'Rx'}
            </div>
            <div className="hidden xl:block leading-tight text-right">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1" dir="rtl">
                <span>{session.displayName}</span>
                {session.authSource === 'supabase' && (
                  <span title={isAr ? 'متصل بالسحابة' : 'Cloud Sync Active'} className="inline-flex">
                    <Cloud className="w-3 h-3 text-sky-600" />
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="p-2 xl:px-3 xl:py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-transparent hover:border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            title={isAr ? 'تسجيل الخروج' : 'Sign Out'}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{isAr ? 'خروج' : 'Logout'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/70 transition-colors cursor-pointer"
            aria-label={isAr ? 'قائمة التنقل' : 'Toggle navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-3 shadow-lg animate-fade-in-up">
          <div className="space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
              {isAr ? 'مسار الوردية' : 'Shift Workflow'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {workflowTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => handleSelectTab(tab.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </span>
                    {tab.count !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          isActive ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-100">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
              {isAr ? 'النظام والمراجع' : 'System & References'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {systemTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => handleSelectTab(tab.id)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
