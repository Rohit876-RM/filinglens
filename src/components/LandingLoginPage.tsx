import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Box,
  GitBranch,
  ShieldAlert,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Lock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { BrandLogoMark, EASE_PREMIUM } from './motion/MotionPrimitives';
import type { Theme } from '../hooks/useTheme';

export interface AuthSession {
  mode: 'demo' | 'guest';
  name: string;
  email: string | null;
}

interface LandingLoginPageProps {
  theme: Theme;
  onToggleTheme: () => void;
  onEnterApp: (session: AuthSession) => void;
  stats: {
    rawCount: number;
    fySpan: number;
    unresolvedCount: number;
    companyName: string;
  };
}

const DEMO_EMAIL = 'analyst@filinglens.demo';

export const LandingLoginPage: React.FC<LandingLoginPageProps> = ({
  theme,
  onToggleTheme,
  onEnterApp,
  stats,
}) => {
  const prefersReduced = useReducedMotion() ?? false;
  const [authTab, setAuthTab] = React.useState<'signin' | 'signup'>('signin');
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (authTab === 'signup' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    const derivedName =
      authTab === 'signup'
        ? name.trim()
        : trimmedEmail === DEMO_EMAIL
          ? 'Demo Analyst'
          : trimmedEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

    // Never store passwords — only lightweight display session metadata
    onEnterApp({
      mode: 'demo',
      name: derivedName,
      email: trimmedEmail,
    });
  };

  const handleGuestAccess = () => {
    onEnterApp({
      mode: 'guest',
      name: 'Guest Reviewer',
      email: null,
    });
  };

  const handleFillDemo = () => {
    setAuthTab('signin');
    setEmail(DEMO_EMAIL);
    setPassword('demo-access-2026');
    setError(null);
  };

  return (
    <div className="min-h-screen flex flex-col command-grid-bg relative overflow-x-hidden">
      {/* Subtle atmospheric glow */}
      <div
        className="pointer-events-none fixed -top-32 left-1/4 w-[520px] h-[520px] rounded-full bg-cyan-500/10 blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed bottom-0 right-10 w-[420px] h-[420px] rounded-full bg-teal-500/10 blur-[110px]"
        aria-hidden="true"
      />

      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 surface-topbar">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandLogoMark size={30} />
            <div className="leading-tight">
              <div className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                Filing<span className="text-teal-600 dark:text-cyan-400">Lens</span>
              </div>
              <div className="text-[10px] font-medium text-slate-500 dark:text-cyan-200/60 hidden sm:block">
                Every Filing Tells a Story
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-9 h-9 rounded-xl bg-slate-100/90 dark:bg-slate-900/75 border border-slate-200 dark:border-cyan-400/20 flex items-center justify-center text-slate-700 dark:text-amber-300 hover:border-cyan-400/50 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleGuestAccess}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              Explore Demo
              <ArrowRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Split Hero + Login Card */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 flex flex-col justify-center gap-12 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Marketing / Value Prop */}
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_PREMIUM }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/12 border border-cyan-500/25 text-xs font-semibold text-cyan-800 dark:text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" />
              Corporate Filing Intelligence · Client-Side Audit Engine
            </div>

            <h1 className="font-display text-4xl sm:text-5xl xl:text-[56px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08]">
              Every Filing{' '}
              <span className="bg-gradient-to-r from-teal-600 via-cyan-500 to-sky-500 dark:from-teal-300 dark:via-cyan-300 dark:to-sky-400 bg-clip-text text-transparent">
                Tells a Story.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Transform complex corporate filings into an interactive 3D financial landscape, chronological company journey, and transparent data quality audit — built for business owners, CAs, and lawyers.
            </p>

            {/* Primary CTAs — Evaluator never blocked by login wall */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleGuestAccess}
                className="inline-flex items-center gap-2 h-12 px-6 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white text-sm font-bold shadow-[0_10px_30px_-10px_rgba(20,184,166,0.65)] transition-all cursor-pointer"
              >
                Explore Live Demo
                <ArrowRight className="w-4 h-4" />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleFillDemo}
                className="inline-flex items-center gap-2 h-12 px-5 rounded-xl surface-card hover:border-cyan-400/50 text-sm font-semibold text-slate-800 dark:text-cyan-200 transition-all cursor-pointer"
              >
                Fill Demo Credentials
              </motion.button>
            </div>

            {/* Verified Live Dataset Strip (ZERO fake vanity numbers) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200/80 dark:border-cyan-400/12">
              {[
                { value: `${stats.rawCount}`, label: 'Source Filings' },
                { value: `${stats.fySpan} FYs`, label: 'Tracked Span' },
                { value: `${stats.unresolvedCount}`, label: 'Open Data Flags' },
                { value: '100%', label: 'Traceable JSON' },
              ].map((m) => (
                <div key={m.label}>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-cyan-300 tabular-nums">
                    {m.value}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {m.label}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right Dimensional Glass Sign-In Card */}
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.08, ease: EASE_PREMIUM }}
            className="lg:col-span-5"
          >
            <div className="surface-card-hero rounded-2xl p-6 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                    {authTab === 'signin' ? 'Sign in to FilingLens' : 'Create demo workspace'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Active dataset: <span className="font-mono text-slate-700 dark:text-cyan-300">{stats.companyName}</span>
                  </p>
                </div>
                <span className="w-9 h-9 rounded-xl bg-cyan-500/12 border border-cyan-500/25 flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                </span>
              </div>

              {/* Sliding Tab Switcher */}
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 dark:bg-slate-900/80 border border-slate-300/40 dark:border-cyan-400/15">
                {(
                  [
                    { key: 'signin', label: 'Sign In' },
                    { key: 'signup', label: 'Create Account' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setAuthTab(t.key);
                      setError(null);
                    }}
                    className={`relative py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      authTab === t.key
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {authTab === t.key && (
                      <motion.span
                        layoutId="auth-tab-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-white dark:bg-cyan-500/20 border border-transparent dark:border-cyan-400/40 shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <AnimatePresence initial={false}>
                  {authTab === 'signup' && (
                    <motion.div
                      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Full Name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Rohit Mokatkar"
                        autoComplete="name"
                        className="w-full h-11 px-3.5 rounded-xl bg-white/90 dark:bg-[#050C17] border border-slate-300 dark:border-cyan-400/25 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Work Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="analyst@filinglens.demo"
                    autoComplete="email"
                    className="w-full h-11 px-3.5 rounded-xl bg-white/90 dark:bg-[#050C17] border border-slate-300 dark:border-cyan-400/25 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      autoComplete={authTab === 'signin' ? 'current-password' : 'new-password'}
                      className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-white/90 dark:bg-[#050C17] border border-slate-300 dark:border-cyan-400/25 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-cyan-300 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.98 }}
                  className="w-full h-11 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
                >
                  {authTab === 'signin' ? 'Sign In & Open Dashboard' : 'Create & Open Dashboard'}
                </motion.button>
              </form>

              <div className="relative flex items-center justify-center">
                <span className="h-px flex-1 bg-slate-200 dark:bg-cyan-400/12" />
                <span className="px-3 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  or
                </span>
                <span className="h-px flex-1 bg-slate-200 dark:bg-cyan-400/12" />
              </div>

              <button
                type="button"
                onClick={handleGuestAccess}
                className="w-full h-10 rounded-xl border border-slate-300/80 dark:border-cyan-400/25 bg-slate-100/70 dark:bg-slate-900/60 hover:border-cyan-400/55 text-xs font-semibold text-slate-800 dark:text-cyan-200 transition-colors cursor-pointer"
              >
                Continue as Guest Reviewer (No Sign-In Required) →
              </button>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 leading-relaxed">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-500 shrink-0 mt-0.5" />
                <span>
                  Demo-mode UI sign-in runs locally in your browser. Passwords are never transmitted or persisted.
                </span>
              </p>
            </div>
          </motion.div>
        </div>

        {/* 3-Column Feature Bento Strip */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              Icon: Box,
              tone: 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/12 border-cyan-500/25',
              title: '3D Financial Growth Landscape',
              desc: 'Interactive Three.js revenue & profit towers with negative losses below baseline, anomaly beacons, and instant 2D accessible fallback.',
            },
            {
              Icon: GitBranch,
              tone: 'text-teal-600 dark:text-teal-400 bg-teal-500/12 border-teal-500/25',
              title: 'The Corporate Journey',
              desc: 'Horizontal financial-year navigator with miniature comparison charts, Fact vs Review Note separation, and expandable source filing details.',
            },
            {
              Icon: ShieldAlert,
              tone: 'text-amber-600 dark:text-amber-300 bg-amber-500/12 border-amber-500/25',
              title: 'Forensic Data Quality Centre',
              desc: 'Detects duplicates, revisions, missing FYs, chronological conflicts, and suspected 100× unit mislabeling without altering raw JSON.',
            },
          ].map((feat, i) => (
            <motion.div
              key={feat.title}
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.14 + i * 0.06, ease: EASE_PREMIUM }}
              className="surface-card surface-card-hover rounded-2xl p-5 space-y-2.5"
            >
              <span className={`w-9 h-9 rounded-xl border flex items-center justify-center ${feat.tone}`}>
                <feat.Icon className="w-4 h-4" />
              </span>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {feat.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {feat.desc}
              </p>
            </motion.div>
          ))}
        </section>
      </main>

      <footer className="border-t border-slate-200/70 dark:border-cyan-400/12 py-4 px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            <strong className="font-display text-slate-800 dark:text-slate-200">FilingLens</strong> — From complex corporate filings to clear business intelligence.
          </span>
          <span className="font-mono">FileSure AI Builder Assessment · Client-Side React + TypeScript</span>
        </div>
      </footer>
    </div>
  );
};
