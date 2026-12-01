import React, { useState } from 'react';
import { Palette, ShieldCheck, Trash2 } from 'lucide-react';
import { MLBenchLogo } from '../../components/common/MLBenchLogo';
import {
  Button,
  ConfirmModal,
  NoticeBanner,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import { APP_DESCRIPTOR, APP_NAME, APP_VERSION, BRAND_ATTRIBUTION } from '../../config/constants';
import { THEMES } from '../../config/themes';
import { useLab } from '../../store/LabContext';
import { ThemeId } from '../../types';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    setTheme,
    updateSettings,
    savedExperiments,
    savedCharts,
    savedArenas,
    wipeAllLocalStorage,
  } = useLab();

  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedMsg, setClearedMsg] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings & Appearance"
        subtitle="Choose from the four laboratory themes, configure reproducibility defaults, and manage local IndexedDB storage."
      />

      {clearedMsg && <NoticeBanner tone="success">{clearedMsg}</NoticeBanner>}

      {/* Four Exact Global Themes */}
      <Panel className="space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          <h2 className="text-base font-semibold">Global Application Theme</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.keys(THEMES) as ThemeId[]).map((id) => {
            const t = THEMES[id];
            const active = settings.theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                aria-pressed={active}
                style={{
                  backgroundColor: t.colors.bgCard,
                  color: t.colors.textPrimary,
                  borderColor: active ? t.colors.accentPrimary : t.colors.border,
                  boxShadow: active ? `0 0 0 2px ${t.colors.accentPrimary}` : 'none',
                }}
                className="rounded-lg border p-4 text-left cursor-pointer transition-all space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{t.name}</span>
                  {active && (
                    <span className="text-[11px] font-semibold" style={{ color: t.colors.accentPrimary }}>
                      Active
                    </span>
                  )}
                </div>

                {/* Color Palette Swatch Bar */}
                <div className="flex items-center gap-1.5">
                  <span className="w-6 h-4 rounded-sm border" style={{ backgroundColor: t.colors.bgPrimary, borderColor: t.colors.border }} />
                  <span className="w-6 h-4 rounded-sm border" style={{ backgroundColor: t.colors.bgSecondary, borderColor: t.colors.border }} />
                  <span className="w-6 h-4 rounded-sm" style={{ backgroundColor: t.colors.accentPrimary }} />
                  <span className="w-6 h-4 rounded-sm" style={{ backgroundColor: t.colors.accentCyan }} />
                </div>

                <p className="text-xs leading-snug" style={{ color: t.colors.textSecondary }}>
                  {t.description}
                </p>
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Modeling & Chart Defaults */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="space-y-4 text-xs">
          <h2 className="text-base font-semibold">Reproducibility & Chart Defaults</h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Default Train Ratio
              </label>
              <input
                type="number"
                min={0.5}
                max={0.9}
                step={0.05}
                value={settings.defaultTrainRatio}
                onChange={(e) => updateSettings({ defaultTrainRatio: Number(e.target.value) })}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-3 py-2 rounded border font-mono-tabular"
              />
            </div>

            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Default Random Seed
              </label>
              <input
                type="number"
                value={settings.defaultRandomSeed}
                onChange={(e) => updateSettings({ defaultRandomSeed: Number(e.target.value) })}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-3 py-2 rounded border font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Max Chart Sample Rows (Performance Guard)
            </label>
            <input
              type="number"
              min={100}
              max={10000}
              step={100}
              value={settings.maxChartSampleRows}
              onChange={(e) => updateSettings({ maxChartSampleRows: Number(e.target.value) })}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-full px-3 py-2 rounded border font-mono-tabular"
            />
          </div>
        </Panel>

        {/* Local Storage & Privacy */}
        <Panel className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--status-success)' }} />
              <h2 className="text-base font-semibold">Application & IndexedDB Storage</h2>
            </div>
            <span className="font-medium" style={{ color: 'var(--accent-highlight)' }}>{BRAND_ATTRIBUTION}</span>
          </div>

          <MLBenchLogo variant="lockup" showDescriptor />

          <p style={{ color: 'var(--text-secondary)' }}>
            {APP_NAME} ({APP_DESCRIPTOR}) v{APP_VERSION} executes 100% locally inside your browser. Datasets, models, and experiments are never transmitted to any external server or third-party AI API.
          </p>

          <div className="grid grid-cols-3 gap-2 font-mono-tabular p-3 rounded border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
            <div>
              <div style={{ color: 'var(--text-muted)' }}>Experiments</div>
              <div className="font-semibold text-sm">{savedExperiments.length}</div>
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)' }}>Saved Charts</div>
              <div className="font-semibold text-sm">{savedCharts.length}</div>
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)' }}>Arena Runs</div>
              <div className="font-semibold text-sm">{savedArenas.length}</div>
            </div>
          </div>

          <p style={{ color: 'var(--text-muted)' }}>
            Large datasets (&gt;15,000 rows) are kept in active memory only; re-upload them after closing your browser tab to reproduce experiments.
          </p>

          <Button variant="danger" size="sm" onClick={() => setConfirmClear(true)}>
            <Trash2 className="w-3.5 h-3.5" /> Clear Local IndexedDB Data
          </Button>
        </Panel>
      </div>

      <ConfirmModal
        open={confirmClear}
        title="Clear All Local Persisted Data"
        message="This will permanently erase all saved experiments, charts, and Arena comparisons stored in your browser's IndexedDB."
        confirmLabel="Clear Storage"
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          void wipeAllLocalStorage();
          setConfirmClear(false);
          setClearedMsg('Cleared all saved experiments, charts, and comparisons from IndexedDB.');
        }}
      />
    </div>
  );
};
