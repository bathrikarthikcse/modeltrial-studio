import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  FileText,
  GitCompare,
  LayoutDashboard,
  Lightbulb,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { ALGORITHMS } from '../../config/algorithms';
import {
  APP_NAME,
  APP_TAGLINE,
  BRAND_ATTRIBUTION,
  CAMPUS_FERN_DESCRIPTION,
  CAMPUS_FERN_URL,
  NAVIGATION_ITEMS,
} from '../../config/constants';
import { THEMES } from '../../config/themes';
import { useLab } from '../../store/LabContext';
import { RouteId, ThemeId } from '../../types';
import { MLBenchLogo, MLBenchMark } from '../common/MLBenchLogo';

const ROUTE_ICONS: Record<RouteId, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  explorer: Database,
  preprocessing: SlidersHorizontal,
  visualization: BarChart3,
  'feature-engineering': Sparkles,
  'model-lab': Cpu,
  evaluation: Activity,
  arena: GitCompare,
  explainability: Lightbulb,
  history: Clock,
  reports: FileText,
  settings: Settings,
};

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-8"
          style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
        >
          <div
            className="max-w-md w-full rounded-lg border p-6 space-y-4"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <MLBenchLogo variant="lockup" showDescriptor />
            <div>
              <h1 className="text-lg font-semibold">Workspace Recovery</h1>
              <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
                An unexpected error occurred in the active view: {this.state.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              style={{ background: 'var(--brand-gradient)', color: 'var(--accent-text)' }}
              className="px-4 py-2 text-sm font-medium rounded-md cursor-pointer"
            >
              Return to {APP_NAME}
            </button>
            <div className="pt-2 border-t text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              {BRAND_ATTRIBUTION}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeRoute,
    navigate,
    activeDataset,
    targetColumn,
    activeModel,
    settings,
    setTheme,
  } = useLab();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentNav = NAVIGATION_ITEMS.find((n) => n.id === activeRoute) ?? NAVIGATION_ITEMS[0];

  const handleNav = (id: RouteId) => {
    navigate(id);
    setMobileOpen(false);
  };

  const handleExploreCampusFern = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (CAMPUS_FERN_URL.startsWith('#')) {
      e.preventDefault();
      navigate('overview');
      setTimeout(() => {
        const el = document.getElementById(CAMPUS_FERN_URL.slice(1));
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  return (
    <div
      className="min-h-screen flex"
      style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
    >
      {/* Mobile drawer backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Sidebar */}
      <aside
        aria-label="Primary Sidebar Navigation"
        style={{
          backgroundColor: 'var(--bg-secondary)',
          borderColor: 'var(--border-subtle)',
        }}
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen border-r flex flex-col transition-all duration-150 ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Official MLBench Brand Header */}
        <div
          className="h-14 px-3.5 flex items-center justify-between border-b shrink-0 gap-2"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => handleNav('overview')}
            aria-label={`${APP_NAME} home`}
            className="flex items-center min-w-0 cursor-pointer text-left"
          >
            {collapsed ? <MLBenchMark size={26} /> : <MLBenchLogo variant="compact" />}
          </button>

          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded hover:opacity-80 cursor-pointer shrink-0"
            style={{ color: 'var(--text-muted)' }}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded cursor-pointer shrink-0"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
          {NAVIGATION_ITEMS.map((item) => {
            const Icon = ROUTE_ICONS[item.id];
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                style={{
                  background: isActive
                    ? 'linear-gradient(90deg, rgba(139, 92, 246, 0.16) 0%, rgba(6, 182, 212, 0.08) 100%)'
                    : 'transparent',
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  borderColor: isActive ? 'var(--border-strong)' : 'transparent',
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  isActive ? 'font-semibold' : 'hover:opacity-85'
                }`}
              >
                <span
                  className="shrink-0"
                  style={{ color: isActive ? 'var(--accent-cyan)' : 'inherit' }}
                >
                  <Icon className="w-4 h-4" />
                </span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Active Context Summary Footer */}
        {!collapsed && (
          <div
            className="p-3 border-t text-xs space-y-1 shrink-0"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            <div className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
              {activeDataset ? activeDataset.name : 'No active dataset'}
            </div>
            <div className="font-mono-tabular truncate">
              {activeDataset
                ? `${activeDataset.quality.rowCount} rows · ${activeDataset.quality.colCount} cols`
                : 'Load CSV/XLSX or sample'}
            </div>
            {targetColumn ? (
              <div className="truncate">Target: {targetColumn}</div>
            ) : (
              <div className="truncate text-[11px]">{BRAND_ATTRIBUTION}</div>
            )}
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Bar */}
        <header
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
          }}
          className="h-14 px-4 lg:px-6 border-b flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded border cursor-pointer shrink-0"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Compact icon-only brand mark on mobile navigation */}
            <button
              type="button"
              onClick={() => handleNav('overview')}
              aria-label={`${APP_NAME} Overview`}
              className="lg:hidden inline-flex items-center shrink-0 cursor-pointer"
            >
              <MLBenchMark size={24} />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold whitespace-nowrap truncate" style={{ color: 'var(--text-primary)' }}>
                {currentNav.label}
              </span>
              {activeDataset && (
                <span className="hidden md:inline text-xs truncate font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  · {activeDataset.name} ({activeDataset.quality.rowCount}×{activeDataset.quality.colCount})
                  {targetColumn ? ` · Target: ${targetColumn}` : ''}
                  {activeModel ? ` · Model: ${ALGORITHMS[activeModel.config.algorithm].name}` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label htmlFor="header-theme-select" className="sr-only">
              Select application theme
            </label>
            <select
              id="header-theme-select"
              aria-label="Application theme"
              value={settings.theme}
              onChange={(e) => setTheme(e.target.value as ThemeId)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="px-2.5 py-1.5 text-xs rounded-md border cursor-pointer whitespace-nowrap"
            >
              {Object.values(THEMES).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Official MLBench & Campus Fern Footer */}
        <footer
          className="border-t mt-8"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-8 grid grid-cols-1 md:grid-cols-3 gap-8 text-xs">
            {/* Brand Column */}
            <div className="space-y-2.5">
              <MLBenchLogo variant="lockup" showDescriptor />
              <p className="font-medium" style={{ color: 'var(--text-primary)' }}>
                {APP_TAGLINE}
              </p>
              <p style={{ color: 'var(--text-muted)' }}>
                {BRAND_ATTRIBUTION}
              </p>
            </div>

            {/* Parent Brand: About Campus Fern */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                About Campus Fern
              </h3>
              <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {CAMPUS_FERN_DESCRIPTION}
              </p>
              <a
                href={CAMPUS_FERN_URL}
                onClick={handleExploreCampusFern}
                className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4 hover:opacity-80"
                style={{ color: 'var(--accent-cyan)' }}
              >
                Explore Campus Fern
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>

            {/* Workspace Navigation */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Studio Modules
              </h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                {(
                  [
                    ['overview', 'Overview'],
                    ['explorer', 'Dataset Explorer'],
                    ['preprocessing', 'Preprocessing Studio'],
                    ['model-lab', 'Model Laboratory'],
                    ['arena', 'Experiment Arena'],
                    ['explainability', 'Explainability Studio'],
                    ['history', 'Reproducibility Lab'],
                    ['reports', 'Reports & Exports'],
                  ] as [RouteId, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNav(id)}
                    className="text-left hover:underline cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
