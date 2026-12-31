import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, Search, Sun, Moon, Database, FileText, ArrowRight, Building2 } from 'lucide-react';
import type { CompanyProfile, DisplayUnit, NormalizedFiling } from '../../types/filing';
import type { Theme } from '../../hooks/useTheme';
import type { NavSection } from './Sidebar';

interface TopBarProps {
  activeSection: NavSection;
  company: CompanyProfile;
  displayUnit: DisplayUnit;
  onChangeUnit: (u: DisplayUnit) => void;
  theme: Theme;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onOpenDatasetModal: () => void;
  filings: NormalizedFiling[];
  onInspectFiling: (filing: NormalizedFiling) => void;
  hasFatalError: boolean;
}

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  financials: 'Financials',
  timeline: 'Company Story',
  quality: 'Data Quality',
  explorer: 'Filing Explorer',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  company,
  displayUnit,
  onChangeUnit,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onOpenDatasetModal,
  filings,
  onInspectFiling,
  hasFatalError,
}) => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [focused, setFocused] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const matches = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return filings
      .filter(
        (f) =>
          f.id.toLowerCase().includes(q) ||
          f.form.toLowerCase().includes(q) ||
          (f.financialYear?.toLowerCase().includes(q) ?? false) ||
          (f.lender?.toLowerCase().includes(q) ?? false) ||
          (f.personName?.toLowerCase().includes(q) ?? false) ||
          (f.note?.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 6);
  }, [filings, searchQuery]);

  return (
    <header className="sticky top-0 z-20 surface-topbar min-h-16 px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
      {/* Left: Mobile trigger + Verified Company Identity */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden md:flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/12 border border-cyan-500/30 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold text-slate-900 dark:text-white truncate">
              {hasFatalError ? 'FilingLens Command Center' : company.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-cyan-200/60 flex items-center gap-2 truncate font-mono">
              <span>{SECTION_TITLES[activeSection]}</span>
              {!hasFatalError && company.earliestFy && company.latestFy && (
                <>
                  <span>·</span>
                  <span>FY {company.earliestFy} – {company.latestFy}</span>
                </>
              )}
              {!hasFatalError && company.incorporatedDate && (
                <>
                  <span className="hidden xl:inline">·</span>
                  <span className="hidden xl:inline">Inc. {company.incorporatedDate.slice(0, 4)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="md:hidden font-display text-sm font-bold text-slate-900 dark:text-white truncate">
          {SECTION_TITLES[activeSection]}
        </div>
      </div>

      {/* Center: Compact Quick Search */}
      {!hasFatalError && (
        <div className="relative flex-1 max-w-xs hidden sm:block">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-cyan-300/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="search"
            value={searchQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 160)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ID, FY, director..."
            aria-label="Quick search filings"
            className="w-full h-9 pl-8 pr-12 rounded-xl bg-slate-100/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-cyan-400/20 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/35 focus:border-cyan-400/50 transition-all"
          />
          <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded border border-slate-300/70 dark:border-cyan-400/20 bg-white/80 dark:bg-slate-800/80 text-[10px] font-mono text-slate-500 dark:text-cyan-200/60 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
            ⌘K
          </kbd>

          <AnimatePresence>
            {focused && searchQuery.trim() && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.16 }}
                className="absolute left-0 right-0 top-11 rounded-2xl surface-card shadow-2xl overflow-hidden z-40 p-1.5"
              >
                {matches.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    No filings match &ldquo;{searchQuery}&rdquo;
                  </div>
                ) : (
                  matches.map((f) => (
                    <button
                      key={f.uid}
                      type="button"
                      onMouseDown={() => {
                        onInspectFiling(f);
                        setSearchQuery('');
                        setFocused(false);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-cyan-500/12 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                              {f.id}
                            </span>
                            <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                              {f.form}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {f.financialYear ? `FY ${f.financialYear}` : f.filedIso ?? f.rawFiled}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Right Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {!hasFatalError && (
          <div
            className="hidden sm:inline-flex items-center p-0.5 rounded-xl bg-slate-200/75 dark:bg-slate-900/90 border border-slate-300/50 dark:border-cyan-400/20"
            role="group"
            aria-label="Currency display unit"
          >
            {(
              [
                { key: 'lakhs', label: '₹ L' },
                { key: 'crores', label: '₹ Cr' },
                { key: 'rupees', label: '₹' },
              ] as Array<{ key: DisplayUnit; label: string }>
            ).map((u) => (
              <button
                key={u.key}
                type="button"
                onClick={() => onChangeUnit(u.key)}
                className={`relative px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  displayUnit === u.key
                    ? 'text-slate-900 dark:text-cyan-200'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {displayUnit === u.key && (
                  <motion.span
                    layoutId="unit-active-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white dark:bg-cyan-500/20 border border-transparent dark:border-cyan-400/40 shadow-xs"
                  />
                )}
                <span className="relative z-10 font-mono">{u.label}</span>
              </button>
            ))}
          </div>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={onOpenDatasetModal}
          className="hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-slate-100/90 dark:bg-slate-900/75 border border-slate-200 dark:border-cyan-400/20 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-cyan-400/50 transition-colors cursor-pointer"
        >
          <Database className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
          Data
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-9 h-9 rounded-xl bg-slate-100/90 dark:bg-slate-900/75 border border-slate-200 dark:border-cyan-400/20 flex items-center justify-center text-slate-700 dark:text-amber-300 hover:border-cyan-400/50 transition-colors cursor-pointer overflow-hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={theme}
              initial={{ rotate: -90, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: 90, opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.18 }}
              className="flex"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>
    </header>
  );
};
