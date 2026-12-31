import React from 'react';
import { MotionConfig, AnimatePresence, motion } from 'motion/react';
import { FileWarning, Database, RotateCcw, Info, Zap } from 'lucide-react';
import defaultRawDataset from './data/raw/filings.json';
import { analyzeDataset } from './pipeline';
import type { DisplayUnit, HandlingStatus, NormalizedFiling } from './types/filing';
import { useTheme } from './hooks/useTheme';
import { Sidebar, type NavSection } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { OverviewBento } from './components/dashboard/OverviewBento';
import { ChartsSection } from './components/ChartsSection';
import { StoryTimeline } from './components/StoryTimeline';
import { DataQualityCentre } from './components/DataQualityCentre';
import { FilingExplorer } from './components/FilingExplorer';
import { EvidenceDrawer } from './components/EvidenceDrawer';
import { DatasetModal } from './components/DatasetModal';
import { LandingLoginPage, type AuthSession } from './components/LandingLoginPage';
import { pageTransition, ProcessingSkeleton } from './components/motion/MotionPrimitives';

const SESSION_KEY = 'filinglens-demo-session';

function loadSavedSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if ((parsed.mode === 'demo' || parsed.mode === 'guest') && typeof parsed.name === 'string') {
      return { mode: parsed.mode, name: parsed.name, email: parsed.email ?? null };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export default function App() {
  const { theme, isDark, toggleTheme } = useTheme();
  const [session, setSession] = React.useState<AuthSession | null>(() => loadSavedSession());
  const [rawInput, setRawInput] = React.useState<string | unknown>(defaultRawDataset);
  const [datasetLabel, setDatasetLabel] = React.useState<string>('filings.json (default)');
  const [activeSection, setActiveSection] = React.useState<NavSection>('overview');
  const [qualityFilter, setQualityFilter] = React.useState<'all' | HandlingStatus>('all');
  const [displayUnit, setDisplayUnit] = React.useState<DisplayUnit>('lakhs');
  const [showWhatIf, setShowWhatIf] = React.useState(false);
  const [inspectedFiling, setInspectedFiling] = React.useState<NormalizedFiling | null>(null);
  const [datasetModalOpen, setDatasetModalOpen] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);

  const result = React.useMemo(() => analyzeDataset(rawInput), [rawInput]);

  const filingsByUid = React.useMemo(() => {
    const map = new Map<string, NormalizedFiling>();
    for (const f of result.filings) map.set(f.uid, f);
    return map;
  }, [result.filings]);

  const applyDatasetChange = (nextInput: string | unknown, label: string) => {
    // Only show skeleton briefly when parsing very large raw text payloads (> 30KB)
    const needsSkeleton = typeof nextInput === 'string' && nextInput.length > 30_000;
    if (needsSkeleton) setIsProcessing(true);

    const run = () => {
      setRawInput(nextInput);
      setDatasetLabel(label);
      setShowWhatIf(false);
      setInspectedFiling(null);
      setActiveSection('overview');
      setQualityFilter('all');
      if (needsSkeleton) setIsProcessing(false);
    };

    if (needsSkeleton) {
      requestAnimationFrame(() => setTimeout(run, 60));
    } else {
      run();
    }
  };

  const handleLoadJson = (text: string, label: string) => applyDatasetChange(text, label);
  const handleResetDefault = () => applyDatasetChange(defaultRawDataset, 'filings.json (default)');

  const handleNavigate = (section: NavSection, statusFilter?: 'all' | HandlingStatus) => {
    if (section === 'quality' && statusFilter) setQualityFilter(statusFilter);
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnterApp = (nextSession: AuthSession) => {
    setSession(nextSession);
    try {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      // Ignore storage write errors
    }
  };

  const handleSignOut = () => {
    setSession(null);
    setInspectedFiling(null);
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const hasFatalError =
    result.status === 'empty' ||
    result.status === 'invalid_json' ||
    result.status === 'invalid_structure';

  if (!session) {
    return (
      <MotionConfig reducedMotion="user">
        <LandingLoginPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onEnterApp={handleEnterApp}
          stats={{
            rawCount: result.stats.rawCount,
            fySpan: result.financialYears.length,
            unresolvedCount: result.stats.unresolvedAnomalyCount,
            companyName: result.company.name,
          }}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex">
        <Sidebar
          activeSection={activeSection}
          onSelectSection={(sec) => handleNavigate(sec)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          unresolvedCount={result.stats.unresolvedAnomalyCount}
          onOpenDatasetModal={() => setDatasetModalOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          companyName={result.company.name}
          session={session}
          onSignOut={handleSignOut}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <TopBar
            activeSection={activeSection}
            company={result.company}
            displayUnit={displayUnit}
            onChangeUnit={setDisplayUnit}
            theme={theme}
            onToggleTheme={toggleTheme}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenDatasetModal={() => setDatasetModalOpen(true)}
            filings={result.filings}
            onInspectFiling={setInspectedFiling}
            hasFatalError={hasFatalError}
          />

          <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
            {/* Active custom dataset bar */}
            {datasetLabel !== 'filings.json (default)' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-teal-500/10 border border-teal-500/25 text-xs text-teal-800 dark:text-teal-200">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 shrink-0 text-teal-600 dark:text-teal-400" />
                  <span>
                    Custom source: <strong className="font-mono">{datasetLabel}</strong> · parsed in{' '}
                    <span className="font-mono">{result.stats.processingTimeMs} ms</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore filings.json
                </button>
              </div>
            )}

            {/* Mobile unit pill bar */}
            {!hasFatalError && (
              <div className="flex sm:hidden items-center justify-between gap-2 surface-card rounded-xl px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Units</span>
                <div className="inline-flex items-center gap-1">
                  {(['lakhs', 'crores', 'rupees'] as DisplayUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setDisplayUnit(u)}
                      className={`px-2.5 py-1 rounded-lg font-mono text-xs font-semibold cursor-pointer ${
                        displayUnit === u
                          ? 'bg-teal-600 text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {u === 'lakhs' ? '₹ L' : u === 'crores' ? '₹ Cr' : '₹'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isProcessing ? (
              <ProcessingSkeleton />
            ) : hasFatalError ? (
              <motion.div
                {...pageTransition}
                className="max-w-xl mx-auto my-12 surface-card rounded-2xl p-8 text-center"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-4">
                  <FileWarning className="w-6 h-6" />
                </div>
                <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {result.status === 'empty'
                    ? 'No Filing Records Found'
                    : result.status === 'invalid_json'
                      ? 'Invalid JSON Syntax'
                      : 'Unexpected Dataset Structure'}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  {result.errorMessage}
                </p>
                {result.validationIssues.length > 0 && (
                  <div className="mt-4 text-left bg-slate-100/80 dark:bg-[#050C17] border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-700 dark:text-slate-300 space-y-1 max-h-40 overflow-y-auto">
                    {result.validationIssues.map((iss, idx) => (
                      <div key={idx}>
                        • <strong>{iss.field}</strong>: {iss.message}
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleResetDefault}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Restore filings.json
                  </button>
                  <button
                    type="button"
                    onClick={() => setDatasetModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:border-teal-500/50 cursor-pointer"
                  >
                    <Database className="w-4 h-4" />
                    Try Another File
                  </button>
                </div>
              </motion.div>
            ) : (
              <>
                {result.stats.isLargeDataset && (
                  <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl surface-card text-xs text-slate-700 dark:text-slate-300">
                    <Zap className="w-4 h-4 text-teal-500 shrink-0" />
                    <span>
                      <strong>Large dataset mode:</strong> {result.stats.rawCount} records analyzed in{' '}
                      <span className="font-mono">{result.stats.processingTimeMs} ms</span>. Charts show latest 40 FYs; Explorer paginates 25 rows/page.
                    </span>
                  </div>
                )}

                <AnimatePresence mode="wait">
                  <motion.div key={activeSection} {...pageTransition}>
                    {activeSection === 'overview' && (
                      result.status === 'no_financials' ? (
                        <div className="surface-card rounded-2xl p-8 text-center space-y-2">
                          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                            {result.company.name} — No Financial Statements Found
                          </h1>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {result.errorMessage} Switch to <strong>Company Story</strong> or <strong>Filing Explorer</strong> to inspect non-financial records.
                          </p>
                        </div>
                      ) : (
                        <OverviewBento
                          company={result.company}
                          kpis={result.kpis}
                          financialYears={result.financialYears}
                          filings={result.filings}
                          anomalies={result.anomalies}
                          timeline={result.timeline}
                          summary={result.executiveSummary}
                          stats={result.stats}
                          displayUnit={displayUnit}
                          isDark={isDark}
                          showWhatIf={showWhatIf}
                          onToggleWhatIf={() => setShowWhatIf((v) => !v)}
                          onInspectFiling={setInspectedFiling}
                          onNavigate={handleNavigate}
                          filingsByUid={filingsByUid}
                        />
                      )
                    )}

                    {activeSection === 'financials' && (
                      result.status === 'no_financials' ? (
                        <div className="surface-card rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                          No Accounts records exist in this dataset to chart.
                        </div>
                      ) : (
                        <ChartsSection
                          financialYears={result.financialYears}
                          displayUnit={displayUnit}
                          isDark={isDark}
                          showWhatIf={showWhatIf}
                          onToggleWhatIf={() => setShowWhatIf((v) => !v)}
                          onInspectFiling={setInspectedFiling}
                        />
                      )
                    )}

                    {activeSection === 'timeline' && (
                      <StoryTimeline
                        companyName={result.company.name}
                        events={result.timeline}
                        financialYears={result.financialYears}
                        filingsByUid={filingsByUid}
                        displayUnit={displayUnit}
                        isDark={isDark}
                        showWhatIf={showWhatIf}
                        onInspectFiling={setInspectedFiling}
                      />
                    )}

                    {activeSection === 'quality' && (
                      <DataQualityCentre
                        anomalies={result.anomalies}
                        filingsByUid={filingsByUid}
                        displayUnit={displayUnit}
                        initialFilter={qualityFilter}
                        onInspectFiling={setInspectedFiling}
                      />
                    )}

                    {activeSection === 'explorer' && (
                      <FilingExplorer
                        filings={result.filings}
                        formTypes={result.formTypes}
                        displayUnit={displayUnit}
                        onInspectFiling={setInspectedFiling}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </>
            )}
          </main>

          <footer className="border-t border-slate-200/70 dark:border-slate-800/70 px-4 sm:px-6 lg:px-8 py-4 mt-8">
            <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                <strong className="font-display text-slate-800 dark:text-slate-200">FilingLens</strong> — Every Filing Tells a Story · FileSure AI Builder Internship Assessment
              </span>
              <span className="font-mono">
                Client-side · Immutable raw JSON · {result.stats.processingTimeMs} ms
              </span>
            </div>
          </footer>
        </div>

        <EvidenceDrawer
          filing={inspectedFiling}
          allFilings={result.filings}
          anomalies={result.anomalies}
          displayUnit={displayUnit}
          onClose={() => setInspectedFiling(null)}
          onSelectFiling={setInspectedFiling}
        />

        <DatasetModal
          isOpen={datasetModalOpen}
          onClose={() => setDatasetModalOpen(false)}
          onLoadJson={handleLoadJson}
          onResetDefault={handleResetDefault}
          activeLabel={datasetLabel}
        />
      </div>
    </MotionConfig>
  );
}
