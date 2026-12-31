import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const EASE_PREMIUM = [0.22, 1, 0.36, 1] as const;

export const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const cardVariant = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.36,
      ease: EASE_PREMIUM,
    },
  },
};

export const pageTransition = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_PREMIUM } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.16, ease: EASE_PREMIUM } },
};

interface BentoCardProps {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  onClick?: () => void;
}

export const BentoCard: React.FC<BentoCardProps> = ({
  children,
  className = '',
  interactive = false,
  onClick,
}) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      variants={cardVariant}
      whileHover={interactive && !reduced ? { y: -2, transition: { duration: 0.18, ease: EASE_PREMIUM } } : undefined}
      onClick={onClick}
      className={`surface-card rounded-2xl ${interactive ? 'surface-card-hover' : ''} ${className}`}
    >
      {children}
    </motion.div>
  );
};

interface AnimatedNumberProps {
  value: number | null;
  format: (v: number) => string;
  className?: string;
  durationMs?: number;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  format,
  className = '',
  durationMs = 680,
}) => {
  const prefersReduced = useReducedMotion();
  const [displayVal, setDisplayVal] = React.useState<number>(value ?? 0);
  const prevValRef = React.useRef<number>(0);

  React.useEffect(() => {
    if (value === null || !Number.isFinite(value)) return;
    if (prefersReduced) {
      setDisplayVal(value);
      prevValRef.current = value;
      return;
    }

    const from = prevValRef.current;
    const to = value;
    if (from === to) return;

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplayVal(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayVal(to);
        prevValRef.current = to;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, prefersReduced]);

  if (value === null || !Number.isFinite(value)) {
    return <span className={className}>N/A</span>;
  }

  return <span className={className}>{format(displayVal)}</span>;
};

interface CoverageRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  colorClass?: string;
}

export const CoverageRing: React.FC<CoverageRingProps> = ({
  percent,
  size = 64,
  strokeWidth = 6,
  label,
  sublabel,
  colorClass = 'stroke-teal-500 dark:stroke-teal-400',
}) => {
  const prefersReduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-slate-200 dark:stroke-slate-700/60"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={prefersReduced ? { strokeDashoffset: targetOffset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={prefersReduced ? { duration: 0 } : { duration: 0.85, ease: EASE_PREMIUM }}
          className={colorClass}
        />
      </svg>
      {(label || sublabel) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
          {label && (
            <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {label}
            </span>
          )}
          {sublabel && (
            <span className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5">{sublabel}</span>
          )}
        </div>
      )}
    </div>
  );
};

export const ProcessingSkeleton: React.FC = () => (
  <div className="space-y-5 animate-pulse" aria-label="Processing filings dataset">
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="surface-card rounded-2xl p-5 space-y-3">
          <div className="h-3 w-24 rounded skeleton-shimmer" />
          <div className="h-8 w-36 rounded skeleton-shimmer" />
          <div className="h-12 w-full rounded-lg skeleton-shimmer" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-4 surface-card rounded-2xl h-72 skeleton-shimmer" />
      <div className="lg:col-span-8 surface-card rounded-2xl h-72 skeleton-shimmer" />
    </div>
  </div>
);

export const BrandLogoMark: React.FC<{ size?: number }> = ({ size = 30 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect width="32" height="32" rx="9" fill="#0B1F3A" />
    <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="8.25" stroke="#2DD4BF" strokeOpacity="0.35" strokeWidth="1.5" />
    <path d="M9.5 22V14.5M16 22V9.5M22.5 22V16" stroke="#14B8A6" strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="16" cy="9.5" r="2.2" fill="#99F6E4" />
  </svg>
);
