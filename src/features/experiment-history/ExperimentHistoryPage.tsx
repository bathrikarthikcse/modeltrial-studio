import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Play,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Button,
  ConfirmModal,
  NoticeBanner,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import { ALGORITHMS } from '../../config/algorithms';
import { triggerBlobDownload } from '../../services/exporter';
import { useLab } from '../../store/LabContext';
import { ClassificationMetrics, RegressionMetrics, SavedExperiment } from '../../types';
import { formatDurationMs, formatNumber, formatPercent, formatTimestamp } from '../../utils/format';
import { runModelTrainingAsync } from '../../workers/workerClient';

export const ExperimentHistoryPage: React.FC = () => {
  const {
    originalDataset,
    activeModel,
    savedExperiments,
    saveCurrentExperiment,
    renameSavedExperiment,
    duplicateSavedExperiment,
    removeSavedExperiment,
    importExperimentsJson,
    applyExperimentConfig,
    setActiveModelResult,
    diagnostics,
    toggleDiagnosticResolved,
    navigate,
  } = useLab();

  const [tab, setTab] = useState<'history' | 'health'>('history');
  const [saveName, setSaveName] = useState('');
  const [saveNotes, setSaveNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveActive = async () => {
    const saved = await saveCurrentExperiment(saveName, saveNotes);
    if (saved) {
      setSaveName('');
      setSaveNotes('');
      setStatusMessage(`Saved experiment "${saved.name}" to IndexedDB.`);
    }
  };

  const handleRerun = async (exp: SavedExperiment) => {
    if (!originalDataset) {
      setStatusMessage(
        `Original dataset "${exp.datasetName}" (${exp.datasetFingerprint}) must be loaded first to rerun this experiment.`
      );
      return;
    }
    if (originalDataset.fingerprint !== exp.datasetFingerprint) {
      setStatusMessage(
        `Dataset mismatch: This experiment used "${exp.datasetName}" (${exp.datasetFingerprint}), while the active dataset is "${originalDataset.name}" (${originalDataset.fingerprint}). Re-upload the original dataset for exact reproduction, or click Load Config to adapt.`
      );
      return;
    }
    try {
      const rerunResult = await runModelTrainingAsync({
        originalDataset,
        preprocessingOps: exp.preprocessingOps,
        featureEngineeringOps: exp.featureEngineeringOps,
        config: exp.modelConfig,
        customName: `${exp.name} (Rerun)`,
      });
      setActiveModelResult(rerunResult);
      setStatusMessage(`Reproduced "${exp.name}" with Seed ${exp.modelConfig.randomSeed}.`);
      navigate('evaluation');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to rerun experiment.');
    }
  };

  const handleExportAll = () => {
    const json = JSON.stringify(savedExperiments, null, 2);
    triggerBlobDownload(new Blob([json], { type: 'application/json' }), 'ml-experiments-history.json');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list: SavedExperiment[] = Array.isArray(parsed) ? parsed : [parsed];
      const count = await importExperimentsJson(list);
      setStatusMessage(`Imported ${count} experiment(s) into IndexedDB.`);
    } catch {
      setStatusMessage('Invalid experiment JSON file.');
    }
  };

  const comparedExperiments = savedExperiments.filter((e) => compareIds.includes(e.id));

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Reproducibility Lab & Experiment History"
        subtitle="Persistent IndexedDB experiment registry with dataset fingerprints, full pipeline snapshots, reruns, and Health Checker diagnostics."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                void handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" /> Import JSON
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportAll}
              disabled={savedExperiments.length === 0}
            >
              <Download className="w-3.5 h-3.5" /> Export All
            </Button>
          </div>
        }
      />

      {statusMessage && <NoticeBanner tone="info">{statusMessage}</NoticeBanner>}

      <div
        className="inline-flex p-1 rounded-md border"
        style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={() => setTab('history')}
          style={{
            backgroundColor: tab === 'history' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'history' ? 'var(--accent-primary)' : 'var(--text-secondary)',
          }}
          className="px-4 py-1.5 text-xs font-semibold rounded cursor-pointer"
        >
          Saved Experiments ({savedExperiments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('health')}
          style={{
            backgroundColor: tab === 'health' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'health' ? 'var(--accent-primary)' : 'var(--text-secondary)',
          }}
          className="px-4 py-1.5 text-xs font-semibold rounded cursor-pointer"
        >
          Experiment Health Checker ({diagnostics.filter((d) => !d.resolved && d.severity !== 'info').length} open)
        </button>
      </div>

      {tab === 'history' ? (
        <div className="space-y-6">
          {/* Save Current Active Model */}
          {activeModel && (
            <Panel className="space-y-3">
              <h2 className="text-sm font-semibold">Save Active Model Run to Reproducibility Lab</h2>
              <div className="flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Experiment Name
                  </label>
                  <input
                    type="text"
                    placeholder={activeModel.name}
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-3 py-1.5 text-xs rounded border"
                  />
                </div>
                <div className="flex-1 min-w-[220px]">
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Hypothesis or preprocessing summary..."
                    value={saveNotes}
                    onChange={(e) => setSaveNotes(e.target.value)}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-3 py-1.5 text-xs rounded border"
                  />
                </div>
                <Button variant="primary" size="sm" onClick={() => void handleSaveActive()}>
                  <Save className="w-3.5 h-3.5" /> Save Experiment
                </Button>
              </div>
            </Panel>
          )}

          {/* Historical Comparison Table */}
          {comparedExperiments.length >= 2 && (
            <Panel className="space-y-3 overflow-x-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Historical Comparison ({comparedExperiments.length} selected)</h3>
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="text-xs underline cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Clear Selection
                </button>
              </div>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b text-left" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-1.5 pr-3">Experiment</th>
                    <th className="py-1.5 px-3">Algorithm</th>
                    <th className="py-1.5 px-3">Dataset / Fingerprint</th>
                    <th className="py-1.5 px-3 text-right">Prep Ops</th>
                    <th className="py-1.5 px-3 text-right">Seed</th>
                    <th className="py-1.5 pl-3 text-right">Primary Test Metric</th>
                  </tr>
                </thead>
                <tbody>
                  {comparedExperiments.map((exp) => {
                    const metric =
                      exp.evaluation.problemType === 'classification'
                        ? `Acc: ${formatPercent((exp.evaluation.testMetrics as ClassificationMetrics).accuracy, 2)}`
                        : `R²: ${formatNumber((exp.evaluation.testMetrics as RegressionMetrics).r2, 4)}`;
                    return (
                      <tr key={exp.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="py-2 pr-3 font-semibold">{exp.name}</td>
                        <td className="py-2 px-3">{ALGORITHMS[exp.modelConfig.algorithm].name}</td>
                        <td className="py-2 px-3 font-mono-tabular">
                          {exp.datasetName} ({exp.datasetFingerprint})
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular">{exp.preprocessingOps.length}</td>
                        <td className="py-2 px-3 text-right font-mono-tabular">{exp.modelConfig.randomSeed}</td>
                        <td className="py-2 pl-3 text-right font-mono-tabular font-semibold" style={{ color: 'var(--accent-primary)' }}>
                          {metric}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Panel>
          )}

          {/* Saved Experiments List */}
          {savedExperiments.length === 0 ? (
            <Panel className="py-12 text-center space-y-2">
              <Clock className="w-8 h-8 mx-auto" style={{ color: 'var(--text-muted)' }} />
              <div className="text-sm font-medium">No Saved Experiments Yet</div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Train a model in Model Laboratory and click Save Experiment to persist its exact dataset fingerprint, hyperparameters, seed, and evaluation metrics in IndexedDB.
              </p>
            </Panel>
          ) : (
            <div className="space-y-3">
              {savedExperiments.map((exp) => {
                const isMatched = originalDataset?.fingerprint === exp.datasetFingerprint;
                const primaryMetric =
                  exp.evaluation.problemType === 'classification'
                    ? `Test Acc: ${formatPercent((exp.evaluation.testMetrics as ClassificationMetrics).accuracy, 2)} · F1: ${formatPercent((exp.evaluation.testMetrics as ClassificationMetrics).f1Macro, 2)}`
                    : `Test R²: ${formatNumber((exp.evaluation.testMetrics as RegressionMetrics).r2, 4)} · RMSE: ${formatNumber((exp.evaluation.testMetrics as RegressionMetrics).rmse, 3)}`;

                return (
                  <Panel key={exp.id} padding="p-4" className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          aria-label={`Compare experiment ${exp.name}`}
                          checked={compareIds.includes(exp.id)}
                          onChange={() =>
                            setCompareIds((prev) =>
                              prev.includes(exp.id) ? prev.filter((x) => x !== exp.id) : [...prev, exp.id]
                            )
                          }
                          className="mt-1"
                        />
                        <div className="min-w-0">
                          {editingId === exp.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editingText}
                                onChange={(e) => setEditingText(e.target.value)}
                                style={{
                                  backgroundColor: 'var(--bg-secondary)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }}
                                className="px-2 py-1 text-xs rounded border"
                              />
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                  if (editingText.trim()) {
                                    void renameSavedExperiment(exp.id, editingText.trim());
                                  }
                                  setEditingId(null);
                                }}
                              >
                                Save
                              </Button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(exp.id);
                                setEditingText(exp.name);
                              }}
                              className="text-sm font-semibold hover:underline text-left cursor-pointer"
                            >
                              {exp.name}
                            </button>
                          )}

                          <div className="text-xs mt-0.5 font-mono-tabular" style={{ color: 'var(--accent-primary)' }}>
                            {ALGORITHMS[exp.modelConfig.algorithm].name} · {primaryMetric}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                            Dataset: {exp.datasetName} ({exp.datasetFingerprint}) · Target: {exp.targetColumn} · Features: {exp.selectedFeatures.length} · Seed: {exp.modelConfig.randomSeed} · {formatDurationMs(exp.trainingTimeMs)}
                          </div>
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            Saved {formatTimestamp(exp.timestamp)} · App v{exp.appVersion}
                            {!isMatched && ' · Re-upload matching dataset to reproduce exact split'}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => void handleRerun(exp)}
                        >
                          <Play className="w-3 h-3" /> Rerun
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => applyExperimentConfig(exp)}
                        >
                          Load Config
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          aria-label={`Duplicate ${exp.name}`}
                          onClick={() => void duplicateSavedExperiment(exp.id)}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          aria-label={`Delete ${exp.name}`}
                          onClick={() => setDeleteTargetId(exp.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </Panel>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* EXPERIMENT HEALTH CHECKER */
        <div className="space-y-4">
          <NoticeBanner tone="info" title="Transparent Rule-Based Diagnostics">
            Experiment Health Checker evaluates deterministic statistical rules across your active dataset, feature selection, validation strategy, and model results.
          </NoticeBanner>

          {diagnostics.length === 0 ? (
            <Panel className="py-10 text-center text-xs">
              <p style={{ color: 'var(--text-muted)' }}>
                Load a dataset to run automated quality and modeling health diagnostics.
              </p>
            </Panel>
          ) : (
            <div className="space-y-3">
              {diagnostics.map((d) => (
                <Panel key={d.id} padding="p-4" className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <span
                          className="text-xs font-mono-tabular uppercase"
                          style={{
                            color: d.resolved
                              ? 'var(--status-success)'
                              : d.severity === 'high'
                                ? 'var(--status-error)'
                                : d.severity === 'medium'
                                  ? 'var(--status-warning)'
                                  : 'var(--accent-primary)',
                          }}
                        >
                          [{d.resolved ? 'RESOLVED' : d.severity}]
                        </span>
                        <span>{d.name}</span>
                      </div>
                      <div className="text-xs mt-1 font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
                        Evidence: {d.evidence}
                      </div>
                      <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                        {d.explanation}
                      </p>
                      <p className="text-xs mt-1 font-medium" style={{ color: 'var(--text-primary)' }}>
                        Recommendation: {d.recommendation}
                      </p>
                    </div>

                    <Button
                      size="sm"
                      variant={d.resolved ? 'secondary' : 'primary'}
                      onClick={() => toggleDiagnosticResolved(d.id)}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {d.resolved ? 'Reopen' : 'Mark Resolved'}
                    </Button>
                  </div>
                </Panel>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTargetId)}
        title="Delete Saved Experiment"
        message="This permanently removes the selected experiment record from local IndexedDB storage."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) void removeSavedExperiment(deleteTargetId);
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
};
