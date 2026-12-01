import React, { useState } from 'react';
import { Archive, FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import { MLBenchLogo } from '../../components/common/MLBenchLogo';
import {
  Button,
  EmptyState,
  NoticeBanner,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import { ALGORITHMS } from '../../config/algorithms';
import { APP_NAME, APP_TAGLINE, BRAND_ATTRIBUTION } from '../../config/constants';
import {
  exportExperimentJson,
  exportExperimentZip,
  exportReportToPdf,
  exportReportToXlsx,
  exportRowsToCsv,
  ReportPayload,
} from '../../services/exporter';
import { useLab } from '../../store/LabContext';
import { ClassificationMetrics, RegressionMetrics } from '../../types';
import { formatBytes, formatDurationMs, formatNumber, formatPercent } from '../../utils/format';

export const ReportsExportsPage: React.FC = () => {
  const {
    originalDataset,
    activeDataset,
    targetColumn,
    problemType,
    preprocessingOps,
    featureEngineeringOps,
    activeModel,
    arenaResults,
    savedCharts,
    diagnostics,
    navigate,
  } = useLab();

  const [reportTitle, setReportTitle] = useState(
    activeDataset ? `${activeDataset.name} — ${APP_NAME} Experiment Report` : `${APP_NAME} Experiment Report`
  );
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  if (!activeDataset) {
    return (
      <EmptyState
        icon={<FileText className="w-10 h-10" />}
        title="No Active Experiment Data to Export"
        description="Load a dataset and optionally run preprocessing or train a model to generate comprehensive PDF, XLSX, CSV, JSON, and ZIP reports."
        action={
          <Button variant="primary" onClick={() => navigate('explorer')}>
            Open Dataset Explorer
          </Button>
        }
      />
    );
  }

  const payload: ReportPayload = {
    title: reportTitle,
    originalDataset,
    activeDataset,
    targetColumn,
    preprocessingOps,
    featureEngineeringOps,
    activeModel,
    arenaResults,
    savedCharts,
    diagnostics,
  };

  const handleExportPdf = () => {
    exportReportToPdf(payload, 'mlbench-experiment-report.pdf');
    setExportStatus('Generated PDF report (mlbench-experiment-report.pdf).');
  };

  const handleExportXlsx = () => {
    exportReportToXlsx(payload, 'mlbench-experiment-report.xlsx');
    setExportStatus('Generated multi-sheet Excel workbook (mlbench-experiment-report.xlsx).');
  };

  const handleExportCsv = () => {
    exportRowsToCsv(activeDataset.rows, activeDataset.columns, 'mlbench-processed-dataset.csv');
    setExportStatus('Exported processed dataset CSV (mlbench-processed-dataset.csv).');
  };

  const handleExportJson = () => {
    exportExperimentJson(payload, 'mlbench-experiment-report.json');
    setExportStatus('Exported reproducible JSON specification (mlbench-experiment-report.json).');
  };

  const handleExportZip = async () => {
    await exportExperimentZip(payload, 'mlbench-experiment-package.zip');
    setExportStatus('Bundled complete ZIP package (mlbench-experiment-package.zip).');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Reports & Exports"
        subtitle="Generate academic and professional documentation containing actual dataset profiles, preprocessing history, evaluation metrics, explainability, and diagnostics."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={handleExportPdf}>
              <FileDown className="w-3.5 h-3.5" /> PDF Report
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportXlsx}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> XLSX Workbook
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportCsv}>
              CSV Dataset
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportJson}>
              JSON Spec
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleExportZip()}>
              <Archive className="w-3.5 h-3.5" /> ZIP Package
            </Button>
          </div>
        }
      />

      {exportStatus && <NoticeBanner tone="success">{exportStatus}</NoticeBanner>}

      <Panel className="flex flex-wrap items-center gap-4">
        <label htmlFor="report-title-input" className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
          Report Title:
        </label>
        <input
          id="report-title-input"
          type="text"
          value={reportTitle}
          onChange={(e) => setReportTitle(e.target.value)}
          style={{
            backgroundColor: 'var(--bg-secondary)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          className="flex-1 min-w-[260px] px-3 py-1.5 text-sm rounded border"
        />
      </Panel>

      {/* 15-Section Live Preview */}
      <Panel className="space-y-6 text-sm leading-relaxed">
        <div
          className="border-b pb-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-lg font-bold">{reportTitle}</h2>
            <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Dataset Fingerprint: <span className="font-mono-tabular">{activeDataset.fingerprint}</span> · Problem Type: {problemType} · Target: {targetColumn || 'Not selected'}
            </div>
          </div>
          <MLBenchLogo variant="lockup" showDescriptor className="shrink-0" />
        </div>

        <section className="space-y-1">
          <h3 className="text-sm font-semibold">01. Experiment Overview & 02. Dataset Description</h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Active dataset <strong>{activeDataset.name}</strong> contains{' '}
            <span className="font-mono-tabular">{activeDataset.quality.rowCount}</span> rows and{' '}
            <span className="font-mono-tabular">{activeDataset.quality.colCount}</span> columns (
            {formatBytes(activeDataset.fileSizeBytes)}). Column types: {activeDataset.quality.typeCounts.numeric} numeric, {activeDataset.quality.typeCounts.categorical} categorical, {activeDataset.quality.typeCounts.boolean} boolean, {activeDataset.quality.typeCounts.date} date.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="text-sm font-semibold">03. Dataset Quality & 04. Missing-Value Analysis</h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Missing cells: <span className="font-mono-tabular">{activeDataset.quality.missingCells} ({formatPercent(activeDataset.quality.missingPct)})</span> · Duplicate rows: <span className="font-mono-tabular">{activeDataset.quality.duplicateRows}</span> · Total IQR outliers: <span className="font-mono-tabular">{activeDataset.quality.totalOutliersIQR}</span> · Constant columns: {activeDataset.quality.constantColumns.join(', ') || 'None'}.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="text-sm font-semibold">05. Preprocessing Steps & 06. Feature Engineering</h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {preprocessingOps.length} preprocessing step(s) applied:{' '}
            {preprocessingOps.length > 0
              ? preprocessingOps
                  .map((op) => {
                    if (op.type === 'duplicates') return 'remove duplicates';
                    if (op.type === 'missing') return `impute ${op.column} (${op.strategy})`;
                    if (op.type === 'encoding') return `encode ${op.column} (${op.strategy})`;
                    if (op.type === 'scaling') return `scale ${op.columns.length} cols (${op.strategy})`;
                    if (op.type === 'outliers') return `${op.action} outliers on ${op.column}`;
                    if (op.type === 'column_drop') return `drop ${op.columns.join(', ')}`;
                    if (op.type === 'column_rename') return `rename ${op.column} → ${op.newName}`;
                    if (op.type === 'column_cast') return `cast ${op.column} → ${op.targetType}`;
                    return 'reorder columns';
                  })
                  .join(' → ')
              : 'None (raw data)'}.{' '}
            {featureEngineeringOps.length} engineered feature(s):{' '}
            {featureEngineeringOps.length > 0 ? featureEngineeringOps.map((f) => f.outputName).join(', ') : 'None'}.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">07. Model Configuration, 08. Validation & 09. Evaluation Metrics</h3>
          {activeModel ? (
            <div className="text-xs space-y-2" style={{ color: 'var(--text-secondary)' }}>
              <p>
                Algorithm: <strong>{ALGORITHMS[activeModel.config.algorithm].name}</strong> · Train/Test Split:{' '}
                {Math.round(activeModel.config.trainRatio * 100)}% / {Math.round((1 - activeModel.config.trainRatio) * 100)}% · Validation: {activeModel.config.validationStrategy} · Seed: {activeModel.config.randomSeed} · Runtime: {formatDurationMs(activeModel.trainingTimeMs)}.
              </p>
              <div className="p-3 rounded border font-mono-tabular" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)' }}>
                {activeModel.evaluation.problemType === 'classification' ? (
                  <>
                    Test Accuracy: {formatPercent((activeModel.evaluation.testMetrics as ClassificationMetrics).accuracy, 2)} | Macro F1: {formatPercent((activeModel.evaluation.testMetrics as ClassificationMetrics).f1Macro, 2)} | Precision: {formatPercent((activeModel.evaluation.testMetrics as ClassificationMetrics).precisionMacro, 2)} | Recall: {formatPercent((activeModel.evaluation.testMetrics as ClassificationMetrics).recallMacro, 2)}
                  </>
                ) : (
                  <>
                    Test R²: {formatNumber((activeModel.evaluation.testMetrics as RegressionMetrics).r2, 4)} | RMSE: {formatNumber((activeModel.evaluation.testMetrics as RegressionMetrics).rmse, 4)} | MAE: {formatNumber((activeModel.evaluation.testMetrics as RegressionMetrics).mae, 4)} | MSE: {formatNumber((activeModel.evaluation.testMetrics as RegressionMetrics).mse, 4)}
                  </>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              No trained model active yet. Train a model in Model Laboratory to populate evaluation metrics.
            </p>
          )}
        </section>

        <section className="space-y-1">
          <h3 className="text-sm font-semibold">10. Model Comparisons (Arena) & 11. Saved Charts</h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Arena models evaluated: {arenaResults.length}. Saved visualization charts attached to report metadata: {savedCharts.length}.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="text-sm font-semibold">12. Explainability Results & 13. Health-Check Findings</h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Top permutation features:{' '}
            {activeModel && activeModel.permutationImportance.length > 0
              ? activeModel.permutationImportance
                  .slice(0, 5)
                  .map((p) => `${p.feature} (${formatNumber(p.importance, 4)})`)
                  .join(', ')
              : 'Not computed yet'}
            . Open health diagnostics: {diagnostics.filter((d) => !d.resolved && d.severity !== 'info').length}.
          </p>
        </section>

        <section className="space-y-1">
          <h3 className="text-sm font-semibold">14. Limitations & 15. Conclusion</h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            All computations executed strictly within local browser memory without external API transmission. Preprocessing statistics were fitted exclusively on training folds to prevent leakage. Predictive feature importances represent statistical associations within this sample rather than causal mechanisms.
          </p>
        </section>

        <footer
          className="pt-4 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <span>{BRAND_ATTRIBUTION}</span>
          <span>{APP_TAGLINE} · 100% Local Browser Execution</span>
        </footer>
      </Panel>
    </div>
  );
};
