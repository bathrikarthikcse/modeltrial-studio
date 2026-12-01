import { ThemeId } from '../types';

export interface ThemeTokens {
  id: ThemeId;
  name: string;
  description: string;
  isDark: boolean;
  colors: {
    bgPrimary: string;
    bgSecondary: string;
    bgCard: string;
    bgElevated: string;
    accentPrimary: string;
    accentSecondary: string;
    accentCyan: string;
    accentSoft: string;
    accentHighlight: string;
    accentTextOnPrimary: string;
    brandGradient: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    border: string;
    borderStrong: string;
    success: string;
    warning: string;
    error: string;
    chartPalette: string[];
  };
}

export const THEMES: Record<ThemeId, ThemeTokens> = {
  'black-purple': {
    id: 'black-purple',
    name: 'ModelTrial Obsidian',
    description: 'Official ModelTrial obsidian workspace (#09090F) with deep plum surfaces, violet (#8B5CF6), and cyan (#06B6D4) accents.',
    isDark: true,
    colors: {
      bgPrimary: '#09090F',
      bgSecondary: '#111019',
      bgCard: '#171321',
      bgElevated: '#201A2D',
      accentPrimary: '#8B5CF6',
      accentSecondary: '#A855F7',
      accentCyan: '#06B6D4',
      accentSoft: '#C084FC',
      accentHighlight: '#C084FC',
      accentTextOnPrimary: '#FFFFFF',
      brandGradient: 'linear-gradient(135deg, #8B5CF6 0%, #A855F7 52%, #06B6D4 100%)',
      textPrimary: '#F5F3FF',
      textSecondary: '#B7AFC9',
      textMuted: '#988FB5',
      border: '#352A49',
      borderStrong: '#4A3B66',
      success: '#34D399',
      warning: '#FBBF24',
      error: '#F87171',
      chartPalette: ['#8B5CF6', '#06B6D4', '#C084FC', '#34D399', '#FBBF24', '#F472B6'],
    },
  },
  'professional-dark': {
    id: 'professional-dark',
    name: 'Professional Dark',
    description: 'Deep slate charcoal workspace with navy panels and crisp violet-cyan brand accents.',
    isDark: true,
    colors: {
      bgPrimary: '#0B1120',
      bgSecondary: '#111827',
      bgCard: '#161F30',
      bgElevated: '#1E293B',
      accentPrimary: '#7C3AED',
      accentSecondary: '#8B5CF6',
      accentCyan: '#06B6D4',
      accentSoft: '#A78BFA',
      accentHighlight: '#A78BFA',
      accentTextOnPrimary: '#FFFFFF',
      brandGradient: 'linear-gradient(135deg, #7C3AED 0%, #8B5CF6 50%, #06B6D4 100%)',
      textPrimary: '#F8FAFC',
      textSecondary: '#CBD5E1',
      textMuted: '#94A3B8',
      border: '#243146',
      borderStrong: '#334155',
      success: '#22C55E',
      warning: '#F59E0B',
      error: '#EF4444',
      chartPalette: ['#8B5CF6', '#06B6D4', '#22C55E', '#F59E0B', '#A78BFA', '#F87171'],
    },
  },
  'professional-light': {
    id: 'professional-light',
    name: 'Professional Light',
    description: 'Clean clinical white surfaces, slate hierarchy, and high-contrast violet-cyan accents.',
    isDark: false,
    colors: {
      bgPrimary: '#F8FAFC',
      bgSecondary: '#F1F5F9',
      bgCard: '#FFFFFF',
      bgElevated: '#FFFFFF',
      accentPrimary: '#6D28D9',
      accentSecondary: '#7C3AED',
      accentCyan: '#0891B2',
      accentSoft: '#EDE9FE',
      accentHighlight: '#6D28D9',
      accentTextOnPrimary: '#FFFFFF',
      brandGradient: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 50%, #0891B2 100%)',
      textPrimary: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      border: '#E2E8F0',
      borderStrong: '#CBD5E1',
      success: '#16A34A',
      warning: '#D97706',
      error: '#DC2626',
      chartPalette: ['#6D28D9', '#0891B2', '#16A34A', '#D97706', '#8B5CF6', '#DC2626'],
    },
  },
  'soft-lavender': {
    id: 'soft-lavender',
    name: 'Soft Lavender',
    description: 'Pale lavender laboratory canvas with crisp white surfaces and violet-cyan accents.',
    isDark: false,
    colors: {
      bgPrimary: '#F5F3FF',
      bgSecondary: '#EDE9FE',
      bgCard: '#FFFFFF',
      bgElevated: '#FAF8FF',
      accentPrimary: '#6D28D9',
      accentSecondary: '#8B5CF6',
      accentCyan: '#0891B2',
      accentSoft: '#DDD6FE',
      accentHighlight: '#5B21B6',
      accentTextOnPrimary: '#FFFFFF',
      brandGradient: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #0891B2 100%)',
      textPrimary: '#1E1B4B',
      textSecondary: '#4C1D95',
      textMuted: '#6B668D',
      border: '#DDD6FE',
      borderStrong: '#C4B5FD',
      success: '#15803D',
      warning: '#B45309',
      error: '#B91C1C',
      chartPalette: ['#6D28D9', '#0891B2', '#8B5CF6', '#15803D', '#D97706', '#DB2777'],
    },
  },
};

export function applyThemeToDocument(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const theme = THEMES[themeId] ?? THEMES['black-purple'];
  const root = document.documentElement;
  root.setAttribute('data-theme', theme.id);
  if (theme.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const c = theme.colors;
  root.style.setProperty('--bg-primary', c.bgPrimary);
  root.style.setProperty('--bg-secondary', c.bgSecondary);
  root.style.setProperty('--bg-card', c.bgCard);
  root.style.setProperty('--bg-elevated', c.bgElevated);
  root.style.setProperty('--accent-primary', c.accentPrimary);
  root.style.setProperty('--accent-secondary', c.accentSecondary);
  root.style.setProperty('--accent-cyan', c.accentCyan);
  root.style.setProperty('--accent-soft', c.accentSoft);
  root.style.setProperty('--accent-highlight', c.accentHighlight);
  root.style.setProperty('--accent-text', c.accentTextOnPrimary);
  root.style.setProperty('--brand-gradient', c.brandGradient);
  root.style.setProperty('--text-primary', c.textPrimary);
  root.style.setProperty('--text-secondary', c.textSecondary);
  root.style.setProperty('--text-muted', c.textMuted);
  root.style.setProperty('--border-subtle', c.border);
  root.style.setProperty('--border-strong', c.borderStrong);
  root.style.setProperty('--status-success', c.success);
  root.style.setProperty('--status-warning', c.warning);
  root.style.setProperty('--status-error', c.error);
  c.chartPalette.forEach((hex, idx) => {
    root.style.setProperty(`--chart-${idx + 1}`, hex);
  });
}
