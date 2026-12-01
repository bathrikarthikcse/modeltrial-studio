import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, Play, Square } from 'lucide-react';
import { MLBenchMark } from '../../components/common/MLBenchLogo';
import {
  Button,
  EmptyState,
  MetricTile,
  NoticeBanner,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import {
  ALGORITHMS,
  getAlgorithmsForProblem,
  getDefaultHyperparameters,
} from '../../config/algorithms';
import { useLab } from '../../store/LabContext';
import {
  AlgorithmId,
  ClassificationMetrics,
  HyperparameterValues,
  RegressionMetrics,
  ValidationStrategy,
} from '../../types';
import { formatDurationMs, formatNumber, formatPercent } from '../../utils/format';
import { runModelTrainingAsync } from '../../workers/workerClient';

export const ModelLaboratoryPage: React.FC = () => {
  const {
    originalDataset,
    activeDataset,
    targetColumn,
    problemType,
    selectedFeatures,
    setTargetColumn,
    setProblemType,
    setSelectedFeatures,
    preprocessingOps,
    featureEngineeringOps,
    settings,
    activeModel,
    setActiveModelResult,
    saveCurrentExperiment,
    navigate,
  } = useLab();

  const availableAlgorithms = useMemo(
    () => getAlgorithmsForProblem(problemType),
    [problemType]
  );

  const [algorithm, setAlgorithm] = useState<AlgorithmId>(
    availableAlgorithms[0]?.id ?? 'logistic_regression'
  );
  const [hyperparams, setHyperparams] = useState<HyperparameterValues>(() =>
    getDefaultHyperparameters(availableAlgorithms[0]?.id ?? 'logistic_regression')
  );
  const [trainRatio, setTrainRatio] = useState<number>(settings.defaultTrainRatio);
  const [randomSeed, setRandomSeed] = useState<number>(settings.defaultRandomSeed);
  const [validationStrategy, setValidationStrategy] = useState<ValidationStrategy>('holdout');
  const [cvFolds, setCvFolds] = useState<number>(5);
  const [modelName, setModelName] = useState<string>('');
  const [training, setTraining] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const valid = availableAlgorithms.some((a) => a.id === algorithm);
    if (!valid && availableAlgorithms[0]) {
      setAlgorithm(availableAlgorithms[0].id);
      setHyperparams(getDefaultHyperparameters(availableAlgorithms[0].id));
    }
  }, [availableAlgorithms, algorithm]);

  if (!originalDataset || !activeDataset) {
    return (
      <EmptyState
        icon={<Cpu className="w-10 h-10" />}
        title="Load a Dataset to Train Models"
        description="Import a CSV/Excel dataset or choose a benchmark in Dataset Explorer before configuring and training machine learning models."
        action={
          <Button variant="primary" onClick={() => navigate('explorer')}>
            Open Dataset Explorer
          </Button>
        }
      />
    );
  }

  const algSpec = ALGORITHMS[algorithm];

  const handleAlgorithmChange = (nextId: AlgorithmId) => {
    setAlgorithm(nextId);
    setHyperparams(getDefaultHyperparameters(nextId));
    setErrorMsg(null);
  };

  const handleTrain = async () => {
    setErrorMsg(null);
    setSavedMsg(null);
    setTraining(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await runModelTrainingAsync({
        originalDataset,
        preprocessingOps,
        featureEngineeringOps,
        config: {
          algorithm,
          problemType,
          targetColumn,
          featureColumns: selectedFeatures,
          trainRatio,
          randomSeed,
          validationStrategy,
          cvFolds,
          hyperparameters: hyperparams,
        },
        customName: modelName.trim() || undefined,
        signal: controller.signal,
      });

      setActiveModelResult(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Training failed.');
    } finally {
      setTraining(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleSaveToHistory = async () => {
    const saved = await saveCurrentExperiment();
    if (saved) {
      setSavedMsg(`Saved "${saved.name}" to Experiment History (IndexedDB).`);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Model Laboratory"
        subtitle="Train genuine browser-based machine learning models with train-only preprocessing fit, reproducible seeds, and cross-validation."
        actions={
          training ? (
            <Button variant="danger" onClick={handleCancel}>
              <Square className="w-4 h-4" /> Cancel Training
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={() => void handleTrain()}
              disabled={!targetColumn || selectedFeatures.length === 0}
            >
              <Play className="w-4 h-4" /> Train Model
            </Button>
          )
        }
      />

      {errorMsg && (
        <NoticeBanner tone="error" title="Training Error">
          {errorMsg}
        </NoticeBanner>
      )}

      {savedMsg && (
        <NoticeBanner tone="success" title="Saved">
          {savedMsg}
        </NoticeBanner>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Left: Algorithm & Hyperparameter Config */}
        <Panel className="space-y-4 text-xs">
          <div>
            <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Task Type
            </label>
            <div
              className="grid grid-cols-2 p-1 rounded border"
              style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
            >
              {(['classification', 'regression'] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setProblemType(pt)}
                  style={{
                    backgroundColor: problemType === pt ? 'var(--bg-card)' : 'transparent',
                    color: problemType === pt ? 'var(--accent-primary)' : 'var(--text-secondary)',
                  }}
                  className="py-1.5 font-semibold rounded capitalize cursor-pointer"
                >
                  {pt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="lab-algorithm" className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Algorithm
            </label>
            <select
              id="lab-algorithm"
              value={algorithm}
              onChange={(e) => handleAlgorithmChange(e.target.value as AlgorithmId)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-full px-3 py-2 rounded border"
            >
              {availableAlgorithms.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {algSpec.summary} {algSpec.complexityNote}
            </p>
          </div>

          <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Hyperparameters
            </div>
            {algSpec.hyperparameters.map((hp) => (
              <div key={hp.key}>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-medium" style={{ color: 'var(--text-primary)' }}>
                    {hp.label}
                  </label>
                  {hp.type === 'number' && (
                    <span className="font-mono-tabular" style={{ color: 'var(--accent-primary)' }}>
                      {String(hyperparams[hp.key] ?? hp.defaultValue)}
                    </span>
                  )}
                </div>

                {hp.type === 'number' && (
                  <input
                    type="number"
                    min={hp.min}
                    max={hp.max}
                    step={hp.step}
                    value={Number(hyperparams[hp.key] ?? hp.defaultValue)}
                    onChange={(e) =>
                      setHyperparams((prev) => ({ ...prev, [hp.key]: Number(e.target.value) }))
                    }
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-2.5 py-1.5 rounded border font-mono-tabular"
                  />
                )}

                {hp.type === 'select' && (
                  <select
                    value={String(hyperparams[hp.key] ?? hp.defaultValue)}
                    onChange={(e) =>
                      setHyperparams((prev) => ({ ...prev, [hp.key]: e.target.value }))
                    }
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-2.5 py-1.5 rounded border"
                  >
                    {hp.options?.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}

                {hp.type === 'boolean' && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(hyperparams[hp.key] ?? hp.defaultValue)}
                      onChange={(e) =>
                        setHyperparams((prev) => ({ ...prev, [hp.key]: e.target.checked }))
                      }
                    />
                    <span>Enabled</span>
                  </label>
                )}

                <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {hp.description}
                </p>
              </div>
            ))}
          </div>
        </Panel>

        {/* Middle: Target, Features & Validation */}
        <Panel className="space-y-4 text-xs">
          <div>
            <label htmlFor="lab-target" className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Target Column
            </label>
            <select
              id="lab-target"
              value={targetColumn}
              onChange={(e) => setTargetColumn(e.target.value)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-full px-3 py-2 rounded border"
            >
              <option value="">Select target...</option>
              {activeDataset.columns.map((c) => (
                <option key={c} value={c}>
                  {c} ({activeDataset.columnTypes[c]})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                Predictor Features ({selectedFeatures.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedFeatures(
                    activeDataset.columns.filter(
                      (c) => c !== targetColumn && !activeDataset.profiles[c]?.isPotentialId
                    )
                  )
                }
                className="underline cursor-pointer"
                style={{ color: 'var(--accent-primary)' }}
              >
                Auto-select valid
              </button>
            </div>
            <div className="max-h-44 overflow-y-auto space-y-1 p-2.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
              {activeDataset.columns
                .filter((c) => c !== targetColumn)
                .map((col) => (
                  <label key={col} className="flex items-center justify-between gap-2 cursor-pointer py-0.5">
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedFeatures.includes(col)}
                        onChange={() =>
                          setSelectedFeatures(
                            selectedFeatures.includes(col)
                              ? selectedFeatures.filter((x) => x !== col)
                              : [...selectedFeatures, col]
                          )
                        }
                      />
                      <span className="truncate">{col}</span>
                    </span>
                    <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {activeDataset.columnTypes[col]}
                    </span>
                  </label>
                ))}
            </div>
          </div>

          <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Validation & Reproducibility
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span style={{ color: 'var(--text-secondary)' }}>Train / Test Split Ratio</span>
                <span className="font-mono-tabular font-semibold">
                  {Math.round(trainRatio * 100)}% / {Math.round((1 - trainRatio) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={0.9}
                step={0.05}
                value={trainRatio}
                onChange={(e) => setTrainRatio(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Validation Strategy
                </label>
                <select
                  value={validationStrategy}
                  onChange={(e) => setValidationStrategy(e.target.value as ValidationStrategy)}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="w-full px-2 py-1.5 rounded border"
                >
                  <option value="holdout">Train / Test Holdout</option>
                  <option value="kfold">K-Fold Cross-Validation</option>
                  {problemType === 'classification' && (
                    <option value="stratified_kfold">Stratified K-Fold CV</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Random Seed
                </label>
                <input
                  type="number"
                  value={randomSeed}
                  onChange={(e) => setRandomSeed(Number(e.target.value))}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="w-full px-2.5 py-1.5 rounded border font-mono-tabular"
                />
              </div>
            </div>

            {validationStrategy !== 'holdout' && (
              <div>
                <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Cross-Validation Folds (K)
                </label>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={cvFolds}
                  onChange={(e) => setCvFolds(Number(e.target.value))}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="w-full px-2.5 py-1.5 rounded border font-mono-tabular"
                />
              </div>
            )}

            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Experiment Label (Optional)
              </label>
              <input
                type="text"
                placeholder={`${algSpec.name} (${targetColumn})`}
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-2.5 py-1.5 rounded border"
              />
            </div>
          </div>
        </Panel>

        {/* Right: Training Status & Result Summary */}
        <div className="space-y-4">
          {training ? (
            <Panel className="py-12 px-6 text-center space-y-3">
              <div className="flex justify-center">
                <MLBenchMark size={36} />
              </div>
              <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Training {algSpec.name}...
              </div>
              <div className="max-w-xs mx-auto h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-secondary)' }}>
                <div className="h-full w-2/3 rounded-full mlbench-gradient-bar" />
              </div>
              <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--text-secondary)' }}>
                Fitting preprocessing pipeline strictly on training split and computing held-out evaluation + permutation importance.
              </p>
            </Panel>
          ) : activeModel ? (
            <Panel className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {activeModel.config.problemType.toUpperCase()} · SEED {activeModel.config.randomSeed}
                  </div>
                  <h2 className="text-base font-semibold mt-0.5">{activeModel.name}</h2>
                </div>
                <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {formatDurationMs(activeModel.trainingTimeMs)}
                </span>
              </div>

              {activeModel.warnings.length > 0 && (
                <NoticeBanner tone="warning">
                  {activeModel.warnings.join(' ')}
                </NoticeBanner>
              )}

              {activeModel.evaluation.problemType === 'classification' ? (
                <div className="grid grid-cols-2 gap-3">
                  <MetricTile
                    label="Test Accuracy"
                    value={formatPercent((activeModel.evaluation.testMetrics as ClassificationMetrics).accuracy, 2)}
                    detail={`Train: ${formatPercent((activeModel.evaluation.trainMetrics as ClassificationMetrics).accuracy, 2)}`}
                    tone="accent"
                  />
                  <MetricTile
                    label="Test F1 (Macro)"
                    value={formatPercent((activeModel.evaluation.testMetrics as ClassificationMetrics).f1Macro, 2)}
                    detail={`Precision: ${formatPercent((activeModel.evaluation.testMetrics as ClassificationMetrics).precisionMacro, 1)}`}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <MetricTile
                    label="Test R²"
                    value={formatNumber((activeModel.evaluation.testMetrics as RegressionMetrics).r2, 4)}
                    detail={`Train R²: ${formatNumber((activeModel.evaluation.trainMetrics as RegressionMetrics).r2, 4)}`}
                    tone="accent"
                  />
                  <MetricTile
                    label="Test RMSE"
                    value={formatNumber((activeModel.evaluation.testMetrics as RegressionMetrics).rmse, 3)}
                    detail={`MAE: ${formatNumber((activeModel.evaluation.testMetrics as RegressionMetrics).mae, 3)}`}
                  />
                </div>
              )}

              {activeModel.evaluation.cvMeanScore !== undefined && (
                <div className="p-3 rounded border text-xs" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
                  <div className="font-semibold">
                    {activeModel.config.cvFolds}-Fold CV ({activeModel.evaluation.cvMetricName}):{' '}
                    <span className="font-mono-tabular" style={{ color: 'var(--accent-primary)' }}>
                      {formatNumber(activeModel.evaluation.cvMeanScore, 4)} ± {formatNumber(activeModel.evaluation.cvStdScore, 4)}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                <Button variant="primary" size="sm" onClick={() => navigate('evaluation')}>
                  Full Evaluation
                </Button>
                <Button variant="secondary" size="sm" onClick={() => navigate('explainability')}>
                  Explain Model
                </Button>
                <Button variant="secondary" size="sm" onClick={() => void handleSaveToHistory()}>
                  Save Experiment
                </Button>
              </div>
            </Panel>
          ) : (
            <Panel className="py-10 text-center space-y-2">
              <div className="flex justify-center">
                <MLBenchMark size={30} />
              </div>
              <div className="text-sm font-medium">Ready to Train in MLBench</div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Select an algorithm, verify your target and predictor features, and click Train Model.
              </p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
};
