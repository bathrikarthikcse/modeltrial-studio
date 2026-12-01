import React, { useId } from 'react';
import { APP_DESCRIPTOR, APP_NAME, PARENT_BRAND_NAME } from '../../config/constants';

interface MLBenchMarkProps {
  size?: number;
  className?: string;
}

/**
 * Clean vector reconstruction of the official ModelTrial Studio flask-and-connected-nodes emblem.
 * Preserves the exact purple -> violet -> cyan gradient identity without promotional backdrop clutter.
 */
export const MLBenchMark: React.FC<MLBenchMarkProps> = ({ size = 28, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const strokeId = `mlb-stroke-${uid}`;
  const liquidId = `mlb-liquid-${uid}`;
  const nodePurpleId = `mlb-nodep-${uid}`;
  const nodeCyanId = `mlb-nodec-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={strokeId} x1="8" y1="12" x2="56" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D946EF" />
          <stop offset="48%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
        <linearGradient id={liquidId} x1="14" y1="36" x2="44" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="55%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={nodePurpleId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E879F9" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id={nodeCyanId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>

      {/* Connected neural/experimentation node edges */}
      <line x1="33" y1="24" x2="40" y2="18" stroke={`url(#${strokeId})`} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="40" y1="18" x2="47" y2="11" stroke={`url(#${strokeId})`} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="47" y1="11" x2="55" y2="21" stroke={`url(#${strokeId})`} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="40" y1="18" x2="47" y2="29" stroke={`url(#${strokeId})`} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="55" y1="21" x2="47" y2="29" stroke={`url(#${strokeId})`} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="47" y1="29" x2="54" y2="43" stroke={`url(#${strokeId})`} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="35" y1="35" x2="47" y2="29" stroke={`url(#${strokeId})`} strokeWidth="2.4" strokeLinecap="round" />

      {/* Liquid wave inside flask */}
      <path
        d="M19 39.5 C23 36.2, 28.8 37.4, 33 40.5 C36.5 43, 39.8 42.5, 42.5 40.5 L45.6 46.8 C46.8 49.1, 45.1 51.6, 42.5 51.6 L15.5 51.6 C12.9 51.6, 11.2 49.1, 12.4 46.8 Z"
        fill={`url(#${liquidId})`}
      />
      <path
        d="M17 46.8 C19.2 42, 22.8 40, 26.8 40.6"
        stroke="#F5F3FF"
        strokeOpacity="0.45"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Flask bubbles */}
      <circle cx="28.5" cy="30.5" r="2.3" fill="#C084FC" />
      <circle cx="33" cy="34.8" r="1.45" fill="#22D3EE" />
      <circle cx="35.5" cy="46.5" r="1.35" fill="#67E8F9" />

      {/* Erlenmeyer flask frame */}
      <path
        d="M22 12.5 H36 C37.2 12.5 38.2 13.5 38.2 14.7 C38.2 15.9 37.2 16.9 36 16.9 H34.6 V25.8 L47.6 46.6 C49.6 49.8 47.3 54 43.5 54 H14.5 C10.7 54 8.4 49.8 10.4 46.6 L23.4 25.8 V16.9 H22 C20.8 16.9 19.8 15.9 19.8 14.7 C19.8 13.5 20.8 12.5 22 12.5 Z"
        stroke={`url(#${strokeId})`}
        strokeWidth="3.3"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Connected node spheres */}
      <circle cx="40" cy="18" r="3.9" fill={`url(#${nodePurpleId})`} />
      <circle cx="47" cy="11" r="3.5" fill={`url(#${nodePurpleId})`} />
      <circle cx="55" cy="21" r="3.8" fill={`url(#${nodeCyanId})`} />
      <circle cx="47" cy="29" r="4.4" fill={`url(#${nodePurpleId})`} />
      <circle cx="54" cy="43" r="3.4" fill={`url(#${nodeCyanId})`} />
    </svg>
  );
};

interface MLBenchLogoProps {
  variant?: 'icon' | 'compact' | 'lockup' | 'hero';
  showDescriptor?: boolean;
  className?: string;
}

export const MLBenchLogo: React.FC<MLBenchLogoProps> = ({
  variant = 'compact',
  showDescriptor = false,
  className = '',
}) => {
  if (variant === 'icon') {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`} role="img" aria-label={`${APP_NAME} logo`}>
        <MLBenchMark size={28} />
      </span>
    );
  }

  if (variant === 'hero') {
    return (
      <div className={`inline-flex flex-col items-start gap-3 ${className}`}>
        <div className="flex items-center gap-4">
          <MLBenchMark size={56} />
          <div className="leading-tight">
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight whitespace-nowrap">
              <span style={{ color: 'var(--text-primary)' }}>Model</span>
              <span className="mlbench-gradient-text">Trial</span>
              <span className="ml-1 font-semibold text-2xl sm:text-3xl" style={{ color: 'var(--text-secondary)' }}>Studio</span>
            </div>
            <div className="mt-1 text-xs sm:text-sm font-medium italic tracking-wide" style={{ color: 'var(--text-muted)' }}>
              A Campus Fern Product
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'lockup') {
    return (
      <div className={`inline-flex items-center gap-3 shrink-0 ${className}`}>
        <MLBenchMark size={36} />
        <div className="min-w-0 leading-tight">
          <div className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap">
            <span style={{ color: 'var(--text-primary)' }}>Model</span>
            <span className="mlbench-gradient-text">Trial</span>
            <span className="ml-1 font-semibold text-sm" style={{ color: 'var(--text-secondary)' }}>Studio</span>
          </div>
          <div className="text-[11px] font-medium italic truncate" style={{ color: 'var(--text-muted)' }}>
            A Campus Fern Product
          </div>
        </div>
      </div>
    );
  }

  // compact (sidebar header)
  return (
    <div className={`inline-flex items-center gap-2.5 min-w-0 shrink-0 ${className}`}>
      <MLBenchMark size={28} />
      <div className="min-w-0 leading-tight">
        <div className="text-sm font-bold tracking-tight whitespace-nowrap">
          <span style={{ color: 'var(--text-primary)' }}>Model</span>
          <span className="mlbench-gradient-text">Trial</span>
          <span className="ml-0.5 font-semibold text-xs" style={{ color: 'var(--text-secondary)' }}>Studio</span>
        </div>
        <div className="text-[10px] font-medium italic truncate" style={{ color: 'var(--text-muted)' }}>
          A Campus Fern Product
        </div>
      </div>
    </div>
  );
};
