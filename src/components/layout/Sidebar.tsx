import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  TrendingUp,
  GitBranch,
  ShieldAlert,
  FolderSearch,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  X,
  LogOut,
} from 'lucide-react';
import { BrandLogoMark, EASE_PREMIUM } from '../motion/MotionPrimitives';
import type { Theme } from '../../hooks/useTheme';
import type { AuthSession } from '../LandingLoginPage';

export type NavSection = 'overview' | 'financials' | 'timeline' | 'quality' | 'explorer';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  unresolvedCount: number;
  onOpenDatasetModal: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  companyName: string;
  session: AuthSession | null;
  onSignOut: () => void;
}

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: NavSection; label: string; Icon: React.FC<{ className?: string }> }>;
}> = [
  {
    title: 'Intelligence',
    items: [
      { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
      { id: 'financials', label: 'Financials', Icon: TrendingUp },
      { id: 'timeline', label: 'Company Story', Icon: GitBranch },
    ],
  },
  {
    title: 'Audit & Data',
    items: [
      { id: 'quality', label: 'Data Quality', Icon: ShieldAlert },
      { id: 'explorer', label: 'Filing Explorer', Icon: FolderSearch },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  unresolvedCount,
  onOpenDatasetModal,
  theme,
  onToggleTheme,
  companyName,
  session,
  onSignOut,
}) => {
  const renderSidebarContent = (isMobile: boolean) => {
    const isNarrow = !isMobile && collapsed;

    return (
      <div className="flex flex-col h-full">
        {/* Brand Header */}
        <div
          className={`h-16 flex items-center border-b border-slate-200/70 dark:border-slate-700/40 shrink-0 ${
            isNarrow ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onSelectSection('overview');
              if (isMobile) onCloseMobile();
            }}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer group text-left"
          >
            <BrandLogoMark size={30} />
            <AnimatePresence initial={false}>
              {!isNarrow && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.18, ease: EASE_PREMIUM }}
                  className="overflow-hidden whitespace-nowrap"
                >
                  <div className="font-display text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                    Filing<span className="text-teal-600 dark:text-teal-400">Lens</span>
                  </div>
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
                    Every Filing Tells a Story
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              {!isNarrow ? (
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
                  {group.title}
                </div>
              ) : (
                <div className="h-px mx-2 mb-2 bg-slate-200/70 dark:bg-slate-700/40" />
              )}

              {group.items.map(({ id, label, Icon }) => {
                const isActive = activeSection === id;
                const showBadge = id === 'quality' && unresolvedCount > 0;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onSelectSection(id);
                      if (isMobile) onCloseMobile();
                    }}
                    title={isNarrow ? label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative w-full flex items-center rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      isNarrow ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2.5'
                    } ${
                      isActive
                        ? 'text-teal-800 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={isMobile ? 'sidebar-pill-mobile' : 'sidebar-pill-desktop'}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-cyan-500/14 dark:bg-cyan-400/15 border border-cyan-500/35 dark:border-cyan-400/45 shadow-[0_0_20px_-8px_rgba(34,211,238,0.55)]"
                      />
                    )}
                    <Icon className="relative z-10 w-[18px] h-[18px] shrink-0" />
                    {!isNarrow && (
                      <span className="relative z-10 flex-1 text-left truncate">{label}</span>
                    )}
                    {showBadge && !isNarrow && (
                      <span className="relative z-10 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25">
                        {unresolvedCount}
                      </span>
                    )}
                    {showBadge && isNarrow && (
                      <span className="absolute top-1.5 right-1.5 z-10 w-2 h-2 rounded-full bg-rose-500" />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Tools */}
        <div className="p-2.5 border-t border-slate-200/70 dark:border-cyan-400/12 space-y-1.5 shrink-0">
          {!isNarrow && (
            <div className="px-2.5 py-2 mb-1 rounded-xl bg-slate-100/80 dark:bg-cyan-950/35 border border-slate-200/70 dark:border-cyan-400/15">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-cyan-300/70 font-semibold">
                Active Entity
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate mt-0.5">
                {companyName}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-cyan-200/50 mt-1">
                Corporate Intelligence from Filings
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenDatasetModal();
              if (isMobile) onCloseMobile();
            }}
            title={isNarrow ? 'Load / Test JSON' : undefined}
            className={`w-full flex items-center rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/55 dark:hover:bg-slate-800/60 transition-colors cursor-pointer ${
              isNarrow ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
            }`}
          >
            <Database className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            {!isNarrow && <span className="truncate">Load / Test JSON</span>}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={isNarrow ? (theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode') : undefined}
            className={`w-full flex items-center rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/55 dark:hover:bg-slate-800/60 transition-colors cursor-pointer ${
              isNarrow ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
            }`}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600 shrink-0" />
            )}
            {!isNarrow && (
              <span className="truncate">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            )}
          </button>

          {!isMobile && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`w-full flex items-center rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-200/55 dark:hover:bg-slate-800/60 transition-colors cursor-pointer ${
                isNarrow ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4 shrink-0" />
              ) : (
                <PanelLeftClose className="w-4 h-4 shrink-0" />
              )}
              {!isNarrow && <span className="truncate">Collapse Sidebar</span>}
            </button>
          )}

          {session && (
            <button
              type="button"
              onClick={() => {
                onSignOut();
                if (isMobile) onCloseMobile();
              }}
              title={isNarrow ? `Sign out (${session.name})` : undefined}
              className={`w-full flex items-center rounded-xl text-xs font-medium text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer ${
                isNarrow ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!isNarrow && (
                <span className="truncate flex-1 text-left">
                  Sign out ({session.mode === 'guest' ? 'Guest' : session.name})
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 76 : 248 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        className="hidden lg:flex flex-col surface-sidebar sticky top-0 h-screen z-30 shrink-0 overflow-hidden"
      >
        {renderSidebarContent(false)}
      </motion.aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] lg:hidden"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-[268px] surface-sidebar lg:hidden shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
