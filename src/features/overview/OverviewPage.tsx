import React, { useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Clock,
  Cpu,
  Database,
  GitCompare,
  Lightbulb,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import { MLBenchLogo } from '../../components/common/MLBenchLogo';
import {
  Button,
  MetricTile,
  NoticeBanner,
  Panel,
} from '../../components/common/UIPrimitives';
import { ALGORITHMS } from '../../config/algorithms';
import {
  APP_DESCRIPTOR,
  APP_NAME,
  APP_TAGLINE,
  APP_WORKFLOW_TAGLINE,
  BRAND_ATTRIBUTION,
  CAMPUS_FERN_DESCRIPTION,
  PARENT_BRAND_NAME,
} from '../../config/constants';
import { parseDatasetFile } from '../../core/dataset/parser';
import { SAMPLE_DATASETS } from '../../core/dataset/samples';
import { useLab } from '../../store/LabContext';
import { ClassificationMetrics, RegressionMetrics, RouteId } from '../../types';
import { formatDurationMs, formatNumber, formatPercent, formatTimestamp } from '../../utils/format';

interface PlatformCapability {
  id: string;
  route: RouteId;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PLATFORM_CAPABILITIES: PlatformCapability[] = [
  {
    id: 'dataset-explorer',
    route: 'explorer',
    title: 'Dataset Explorer',
    description: 'Inspect datasets, understand columns, discover missing values, duplicates, outliers and patterns.',
    icon: Database,
  },
  {
    id: 'preprocessing-studio',
    route: 'preprocessing',
    title: 'Preprocessing Studio',
    description: 'Transform and prepare datasets before training with leakage-free train-only fit and Impact Analyzer.',
    icon: SlidersHorizontal,
  },
  {
    id: 'visualization-studio',
    route: 'visualization',
    title: 'Visualization Studio',
    description: 'Create meaningful visualisations and export charts for academic and professional reports.',
    icon: BarChart3,
  },
  {
    id: 'feature-engineering',
    route: 'feature-engineering',
    title: 'Feature Engineering Lab',
    description: 'Create and transform useful machine learning features with math, interactions, polynomials and binning.',
    icon: Sparkles,
  },
  {
    id: 'model-laboratory',
    route: 'model-lab',
    title: 'Model Laboratory',
    description: 'Train and configure 12 supervised classification and regression models locally in the browser.',
    icon: Cpu,
  },
  {
    id: 'model-evaluation',
    route: 'evaluation',
    title: 'Model Evaluation',
    description: 'Understand model performance through appropriate metrics, confusion matrices, ROC/PR and residual analysis.',
    icon: Activity,
  },
  {
    id: 'experiment-arena',
    route: 'arena',
    title: 'Experiment Arena',
    description: 'Compare multiple models and experiments fairly on identical seeded train/test splits.',
    icon: GitCompare,
  },
  {
    id: 'explainability-studio',
    route: 'explainability',
    title: 'Explainability Studio',
    description: 'Understand feature importance, local instance predictions, errors and 2D decision boundaries.',
    icon: Lightbulb,
  },
  {
    id: 'health-checker',
    route: 'history',
    title: 'Experiment Health Checker',
    description: 'Detect potential problems like leakage, class imbalance or overfitting and receive actionable recommendations.',
    icon: ShieldCheck,
  },
  {
    id: 'reproducibility-lab',
    route: 'history',
    title: 'Reproducibility Lab',
    description: 'Save complete experiment configurations in IndexedDB and reproduce results deterministically.',
    icon: Clock,
  },
];

const WORKFLOW_STAGES: { step: string; label: string; route: RouteId; detail: string }[] = [
  { step: '01', label: 'Inspect Data', route: 'explorer', detail: 'Schema, quality & target' },
  { step: '02', label: 'Preprocess', route: 'preprocessing', detail: 'Train-only clean & scale' },
  { step: '03', label: 'Engineer', route: 'feature-engineering', detail: 'Transforms & interactions' },
  { step: '04', label: 'Train Model', route: 'model-lab', detail: '12 local ML algorithms' },
  { step: '05', label: 'Arena Compare', route: 'arena', detail: 'Identical-split rankings' },
  { step: '06', label: 'Explain & Report', route: 'explainability', detail: 'Importances & PDF/ZIP' },
];

export const OverviewPage: React.FC = () => {
  const {
    activeDataset,
    targetColumn,
    problemType,
    selectedFeatures,
    savedExperiments,
    recentModels,
    diagnostics,
    preprocessingOps,
    featureEngineeringOps,
    loadNewDataset,
    loadSampleDataset,
    navigate,
  } = useLab();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleQuickUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const wb = await parseDatasetFile(file);
      const ds = wb.extractSheet(wb.sheetNames[0]);
      loadNewDataset(ds);
      navigate('explorer');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      setUploading(false);
    }
  };

  const scrollToFeatures = () => {
    document.getElementById('mlbench-features')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openDiagnostics = diagnostics.filter((d) => !d.resolved && d.severity !== 'info');

  return (
    <div className="space-y-8">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        className="hidden"
        onChange={(e) => {
          void handleQuickUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Official MLBench Hero & Studio Architecture Overview */}
      <section
        aria-label="MLBench Introduction"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
        className="rounded-xl border p-6 lg:p-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <MLBenchLogo variant="hero" showDescriptor />

              <div className="space-y-2 pt-1">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance" style={{ color: 'var(--text-primary)' }}>
                  {APP_WORKFLOW_TAGLINE}
                </h1>
                <p className="text-sm sm:text-base leading-relaxed max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                  An interactive environment to explore datasets, prepare data, experiment with machine learning algorithms, compare model performance and understand every stage of your ML workflow.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span className="font-medium" style={{ color: 'var(--accent-highlight)' }}>
                  {APP_TAGLINE}
                </span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span>An independent digital product by {PARENT_BRAND_NAME}.</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button variant="primary" onClick={() => navigate('explorer')}>
                Start Experimenting
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button variant="secondary" onClick={scrollToFeatures}>
                Explore Features
              </Button>
              <Button
                variant="ghost"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Parsing...' : 'Upload CSV / Excel'}
              </Button>
            </div>
          </div>

          {/* Real Interactive Workflow Visual */}
          <div
            className="lg:col-span-5 rounded-lg border p-5 flex flex-col justify-between gap-4"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                {APP_NAME} Studio Pipeline
              </span>
              <span className="text-[11px] font-mono-tabular" style={{ color: 'var(--accent-cyan)' }}>
                100% Browser Execution
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {WORKFLOW_STAGES.map((stage) => (
                <button
                  key={stage.step}
                  type="button"
                  onClick={() => navigate(stage.route)}
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                  className="p-2.5 rounded-md border text-left hover:opacity-90 cursor-pointer transition-opacity"
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-mono-tabular">
                    <span style={{ color: 'var(--accent-primary)' }}>{stage.step}.</span>
                    <span style={{ color: 'var(--text-muted)' }}>Open</span>
                  </div>
                  <div className="text-xs font-semibold mt-0.5 truncate" style={{ color: 'var(--text-primary)' }}>
                    {stage.label}
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                    {stage.detail}
                  </div>
                </button>
              ))}
            </div>

            <div className="h-1 w-full rounded-full mlbench-gradient-bar" aria-hidden="true" />
          </div>
        </div>
      </section>

      {uploadError && (
        <NoticeBanner tone="error" title="Dataset Upload Error">
          {uploadError}
        </NoticeBanner>
      )}

      {/* Live Session Telemetry Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricTile
          label="Active Dataset"
          value={activeDataset ? activeDataset.name.split(' ')[0] : 'None'}
          detail={activeDataset ? `${activeDataset.sourceType.toUpperCase()} · ${activeDataset.fingerprint}` : 'Load or upload data'}
          tone={activeDataset ? 'accent' : 'neutral'}
        />
        <MetricTile
          label="Dimensions"
          value={activeDataset ? `${activeDataset.quality.rowCount} × ${activeDataset.quality.colCount}` : '0 × 0'}
          detail={`${selectedFeatures.length} active features`}
        />
        <MetricTile
          label="Missing Cells"
          value={activeDataset ? activeDataset.quality.missingCells : 0}
          detail={activeDataset ? formatPercent(activeDataset.quality.missingPct) : '—'}
          tone={activeDataset && activeDataset.quality.missingCells > 0 ? 'warning' : 'success'}
        />
        <MetricTile
          label="Duplicate Rows"
          value={activeDataset ? activeDataset.quality.duplicateRows : 0}
          detail={activeDataset ? `${activeDataset.quality.totalOutliersIQR} IQR outliers` : '—'}
          tone={activeDataset && activeDataset.quality.duplicateRows > 0 ? 'warning' : 'neutral'}
        />
        <MetricTile
          label="Target & Task"
          value={targetColumn || 'Unset'}
          detail={targetColumn ? problemType : 'Select in Explorer'}
        />
        <MetricTile
          label="Saved Experiments"
          value={savedExperiments.length}
          detail={`${recentModels.length} session run(s)`}
        />
      </div>

      {/* Benchmark Starters OR Active Experiment Workspace */}
      {!activeDataset ? (
        <section className="space-y-4" aria-label="Benchmark Datasets">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Start with Your Dataset or a Built-In Benchmark
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                Upload any CSV, XLSX, or XLS file locally in your browser, or load one of the curated benchmark datasets below.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" />
              Upload CSV / Excel
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SAMPLE_DATASETS.map((sample) => (
              <Panel key={sample.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {sample.problemType} · {sample.rows} rows · {sample.cols} cols
                  </div>
                  <h3 className="mt-1 text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {sample.title}
                  </h3>
                  <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {sample.subtitle}
                  </p>
                  <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {sample.highlights}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    loadSampleDataset(sample.id);
                    navigate('explorer');
                  }}
                >
                  Load Benchmark Dataset
                </Button>
              </Panel>
            ))}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Panel className="lg:col-span-2 space-y-5">
            <div>
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Active Experimentation Workflow
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Active configuration: {preprocessingOps.length} preprocessing op(s) · {featureEngineeringOps.length} engineered feature(s) · {selectedFeatures.length} selected predictor(s)
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Button variant="secondary" onClick={() => navigate('explorer')} className="justify-start">
                <Database className="w-4 h-4" /> Explore Dataset
              </Button>
              <Button variant="secondary" onClick={() => navigate('preprocessing')} className="justify-start">
                <SlidersHorizontal className="w-4 h-4" /> Preprocess Data
              </Button>
              <Button variant="secondary" onClick={() => navigate('visualization')} className="justify-start">
                <BarChart3 className="w-4 h-4" /> Create Visualization
              </Button>
              <Button variant="primary" onClick={() => navigate('model-lab')} className="justify-start">
                <Cpu className="w-4 h-4" /> Train Model
              </Button>
              <Button variant="secondary" onClick={() => navigate('arena')} className="justify-start">
                <GitCompare className="w-4 h-4" /> Compare Models
              </Button>
              <Button variant="secondary" onClick={() => navigate('evaluation')} className="justify-start">
                <Activity className="w-4 h-4" /> Evaluate Results
              </Button>
            </div>

            <div className="pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Dataset Quality & Health Summary
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('history')}
                  className="text-xs underline cursor-pointer"
                  style={{ color: 'var(--accent-cyan)' }}
                >
                  Open Health Checker
                </button>
              </div>
              {openDiagnostics.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--status-success)' }}>
                  No unresolved quality or modeling warnings detected on the current configuration.
                </p>
              ) : (
                <div className="space-y-2">
                  {openDiagnostics.slice(0, 4).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-start justify-between gap-3 py-2 border-b last:border-b-0 text-xs"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div>
                        <span
                          className="font-semibold"
                          style={{
                            color:
                              d.severity === 'high'
                                ? 'var(--status-error)'
                                : d.severity === 'medium'
                                  ? 'var(--status-warning)'
                                  : 'var(--text-primary)',
                          }}
                        >
                          [{d.severity.toUpperCase()}] {d.name}
                        </span>
                        <div className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {d.evidence}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Panel>

          <Panel className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Recent Activity
              </h2>
              <button
                type="button"
                onClick={() => navigate('history')}
                className="text-xs underline cursor-pointer"
                style={{ color: 'var(--accent-cyan)' }}
              >
                All History
              </button>
            </div>

            {recentModels.length === 0 && savedExperiments.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No models trained yet in this session. Open Model Laboratory or Experiment Arena to run your first experiment.
              </p>
            ) : (
              <div className="space-y-3">
                {recentModels.slice(0, 4).map((m) => {
                  const metricText =
                    m.evaluation.problemType === 'classification'
                      ? `Test Acc: ${formatPercent((m.evaluation.testMetrics as ClassificationMetrics).accuracy, 1)}`
                      : `Test R²: ${formatNumber((m.evaluation.testMetrics as RegressionMetrics).r2, 3)}`;
                  return (
                    <div
                      key={m.id}
                      className="pb-2.5 border-b last:border-b-0 text-xs"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {ALGORITHMS[m.config.algorithm].name}
                      </div>
                      <div className="mt-0.5 font-mono-tabular" style={{ color: 'var(--accent-cyan)' }}>
                        {metricText} · {formatDurationMs(m.trainingTimeMs)}
                      </div>
                      <div className="mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        Target: {m.config.targetColumn} · Seed {m.config.randomSeed}
                      </div>
                    </div>
                  );
                })}

                {savedExperiments.slice(0, 3).map((exp) => (
                  <div
                    key={exp.id}
                    className="pb-2.5 border-b last:border-b-0 text-xs"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="font-medium" style={{ color: 'var(--text-primary)' }}>
                      Saved: {exp.name}
                    </div>
                    <div className="mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {exp.datasetName} · {formatTimestamp(exp.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* Product Feature Presentation */}
      <section id="mlbench-features" className="space-y-4 pt-2" aria-label="MLBench Capabilities">
        <div>
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            Capabilities Built for Methodical ML Experimentation
          </h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Every module in {APP_NAME} shares unified dataset, preprocessing, and model state locally in your browser.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {PLATFORM_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <button
                key={cap.id}
                type="button"
                onClick={() => navigate(cap.route)}
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
                className="rounded-lg border p-4 text-left flex flex-col justify-between gap-3 hover:opacity-90 cursor-pointer transition-opacity"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--accent-cyan)' }}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Open
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {cap.title}
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {cap.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Intended Audience & Product Benefits */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-1" aria-label="Intended Audience and Benefits">
        <Panel className="space-y-3">
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            Who MLBench Is Built For
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Designed for learners and practitioners who want transparent, reproducible machine learning experiments without cloud setup barriers.
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1" style={{ color: 'var(--text-secondary)' }}>
            <li className="p-2.5 rounded border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>College &amp; Engineering Students</strong>
              <div className="mt-0.5" style={{ color: 'var(--text-muted)' }}>Learn preprocessing, evaluation, and model trade-offs hands-on.</div>
            </li>
            <li className="p-2.5 rounded border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Educators &amp; Institutions</strong>
              <div className="mt-0.5" style={{ color: 'var(--text-muted)' }}>Demonstrate ML pipelines live in labs with zero API keys or logins.</div>
            </li>
            <li className="p-2.5 rounded border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Researchers &amp; Learners</strong>
              <div className="mt-0.5" style={{ color: 'var(--text-muted)' }}>Inspect data leakage, residual patterns, and permutation importances.</div>
            </li>
            <li className="p-2.5 rounded border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>ML Practitioners</strong>
              <div className="mt-0.5" style={{ color: 'var(--text-muted)' }}>Prototype tabular baselines rapidly and export structured reports.</div>
            </li>
          </ul>
        </Panel>

        <Panel className="space-y-3">
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            Why Teams &amp; Learners Choose MLBench
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Built around scientific rigor rather than opaque single-click predictions.
          </p>
          <ul className="space-y-2 text-xs pt-1" style={{ color: 'var(--text-secondary)' }}>
            <li className="flex items-start gap-2">
              <span className="font-mono-tabular font-semibold" style={{ color: 'var(--accent-cyan)' }}>01.</span>
              <span><strong style={{ color: 'var(--text-primary)' }}>100% Browser-Native Privacy:</strong> Datasets stay in local memory and IndexedDB with zero external uploads.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono-tabular font-semibold" style={{ color: 'var(--accent-cyan)' }}>02.</span>
              <span><strong style={{ color: 'var(--text-primary)' }}>Leakage-Free Preprocessing:</strong> Imputers, encoders, and scalers fit exclusively on training splits.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono-tabular font-semibold" style={{ color: 'var(--accent-cyan)' }}>03.</span>
              <span><strong style={{ color: 'var(--text-primary)' }}>Deterministic Reproducibility:</strong> Seeded PRNG splits, dataset fingerprints, and replayable configurations.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono-tabular font-semibold" style={{ color: 'var(--accent-cyan)' }}>04.</span>
              <span><strong style={{ color: 'var(--text-primary)' }}>Export-Ready Documentation:</strong> Generate 15-section PDF, XLSX, CSV, JSON, and ZIP packages in one click.</span>
            </li>
          </ul>
        </Panel>
      </section>

      {/* About MLBench & Campus Fern Parent Brand */}
      <section id="about-mlbench" className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2" aria-label="About MLBench">
        <Panel className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MLBenchLogo variant="lockup" showDescriptor />
            <span className="text-xs font-medium" style={{ color: 'var(--accent-highlight)' }}>
              {BRAND_ATTRIBUTION}
            </span>
          </div>

          <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
            About {APP_NAME}
          </h2>

          <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            <p>
              <strong>{APP_NAME}</strong> is an interactive browser-based {APP_DESCRIPTOR.toLowerCase()} created for college and engineering students, educators, researchers, and machine learning practitioners who want clear insight into every modeling decision rather than opaque predictions.
            </p>
            <p>
              Unlike a simple single-button training form, {APP_NAME} connects dataset quality inspection, train-only leakage-free preprocessing impact analysis, interactive statistical visualization, feature engineering, side-by-side model benchmarking, explainability diagnostics, and reproducible IndexedDB experiment records in one self-contained environment.
            </p>
          </div>

          <div
            id="about-campus-fern"
            className="pt-4 border-t space-y-1.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              {BRAND_ATTRIBUTION}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {CAMPUS_FERN_DESCRIPTION}
            </p>
          </div>
        </Panel>

        {/* Product Information Panel */}
        <Panel className="space-y-4">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Product Information
          </h3>
          <dl className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            {(
              [
                ['Product', APP_NAME],
                ['Category', 'Machine Learning Tools'],
                ['Platform', 'Browser-based'],
                ['Parent Brand', PARENT_BRAND_NAME],
                ['Product Type', 'Interactive ML Experimentation Studio'],
              ] as const
            ).map(([label, val]) => (
              <div key={label} className="py-2.5 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <dt style={{ color: 'var(--text-muted)' }}>{label}</dt>
                <dd className="font-medium text-right" style={{ color: 'var(--text-primary)' }}>
                  {val}
                </dd>
              </div>
            ))}
          </dl>
          <div className="pt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {APP_TAGLINE}
          </div>
        </Panel>
      </section>
    </div>
  );
};
