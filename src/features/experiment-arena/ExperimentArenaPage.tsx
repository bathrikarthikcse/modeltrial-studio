import React, { useMemo, useRef, useState } from 'react';
import { GitCompare, Play, Save, Square } from 'lucide-react';
import { MLBenchMark } from '../../components/common/MLBenchLogo';
import {
  Button,
  EmptyState,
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
  ModelConfig,
  RegressionMetrics,
  TrainedModelResult,
} from '../../types';
import { formatDurationMs, formatNumber, formatPercent } from '../../utils/format';
import { runArenaSweepAsync } from '../../workers/workerClient';

export const ExperimentArenaPage: React.FC = () => {
  const {
    originalDataset,
    activeDataset,
    targetColumn,
    problemType,
    selectedFeatures,
    preprocessingOps,
    featureEngineeringOps,
    settings,
    arenaResults,
    setArenaResults,
    saveCurrentArena,
    savedArenas,
    setActiveModelResult,
    navigate,
  } = useLab();

  const availableAlgorithms = useMemo(
    () => getAlgorithmsForProblem(problemType),
    [problemType]
  );

  const [selectedAlgs, setSelectedAlgs] = useState<AlgorithmId[]>([]);
  const [trainRatio, setTrainRatio] = useState<number>(settings.defaultTrainRatio);
  const [randomSeed, setRandomSeed] = useState<number>(settings.defaultRandomSeed);
  const [rankMetric, setRankMetric] = useState<string>(
    problemType === 'classification' ? 'accuracy' : 'r2'
  );
  const [running, setRunning] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activeSelection = useMemo(() => {
    const valid = selectedAlgs.filter((id) => availableAlgorithms.some((a) => a.id === id));
    return valid.length > 0 ? valid : availableAlgorithms.map((a) => a.id);
  }, [selectedAlgs, availableAlgorithms]);

  const resolvedRankMetric =
    problemType === 'classification'
      ? ['accuracy', 'f1Macro', 'precisionMacro', 'recallMacro', 'rocAuc'].includes(rankMetric)
        ? rankMetric
        : 'accuracy'
      : ['r2', 'rmse', 'mae'].includes(rankMetric)
        ? rankMetric
        : 'r2';

  const rankedResults = useMemo(() => {
    if (arenaResults.length === 0) return [];
    const copy = [...arenaResults];
    const getVal = (r: TrainedModelResult): number => {
      if (r.evaluation.problemType === 'classification') {
        const m = r.evaluation.testMetrics as ClassificationMetrics;
        if (resolvedRankMetric === 'f1Macro') return m.f1Macro;
        if (resolvedRankMetric === 'precisionMacro') return m.precisionMacro;
        if (resolvedRankMetric === 'recallMacro') return m.recallMacro;
        if (resolvedRankMetric === 'rocAuc') return m.rocAuc ?? -1;
        return m.accuracy;
      } else {
        const m = r.evaluation.testMetrics as RegressionMetrics;
        if (resolvedRankMetric === 'rmse') return -m.rmse;
        if (resolvedRankMetric === 'mae') return -m.mae;
        return m.r2;
      }
    };
    return copy.sort((a, b) => getVal(b) - getVal(a));
  }, [arenaResults, resolvedRankMetric]);

  if (!originalDataset || !activeDataset) {
    return (
      <EmptyState
        icon={<GitCompare className="w-10 h-10" />}
        title="No Dataset Loaded"
        description="Load a dataset in Dataset Explorer to benchmark multiple machine learning models side by side on identical splits."
        action={
          <Button variant="primary" onClick={() => navigate('explorer')}>
            Open Dataset Explorer
          </Button>
        }
      />
    );
  }

  const toggleAlg = (id: AlgorithmId) => {
    setSelectedAlgs((prev) => {
      const base = prev.length === 0 ? availableAlgorithms.map((a) => a.id) : prev;
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    });
  };

  const handleRunArena = async () => {
    if (!targetColumn || selectedFeatures.length === 0) {
      setErrorMsg('Please select a target column and at least one predictor feature.');
      return;
    }
    setErrorMsg(null);
    setSavedNotice(null);
    setRunning(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const configs: ModelConfig[] = activeSelection.map((alg) => ({
      algorithm: alg,
      problemType,
      targetColumn,
      featureColumns: selectedFeatures,
      trainRatio,
      randomSeed,
      validationStrategy: 'holdout',
      cvFolds: 5,
      hyperparameters: getDefaultHyperparameters(alg),
    }));

    try {
      const results = await runArenaSweepAsync({
        originalDataset,
        preprocessingOps,
        featureEngineeringOps,
        configs,
        onProgress: (done, total, alg) => {
          setProgressText(`Training ${done + 1}/${total}: ${ALGORITHMS[alg as AlgorithmId]?.name ?? alg}`);
        },
        signal: controller.signal,
      });
      setArenaResults(results);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Arena benchmark failed.');
    } finally {
      setRunning(false);
      setProgressText('');
      abortRef.current = null;
    }
  };

  const handleSaveComparison = async () => {
    await saveCurrentArena(
      `Arena (${activeDataset.name} · ${targetColumn})`,
      resolvedRankMetric
    );
    setSavedNotice('Comparison snapshot saved to IndexedDB.');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Experiment Arena"
        subtitle="Benchmark multiple algorithms simultaneously on identical train/test splits and compare metric trade-offs fairly."
        actions={
          <div className="flex items-center gap-2">
            {arenaResults.length > 0 && (
              <Button variant="secondary" onClick={() => void handleSaveComparison()}>
                <Save className="w-4 h-4" /> Save Comparison
              </Button>
            )}
            {running ? (
              <Button variant="danger" onClick={() => abortRef.current?.abort()}>
                <Square className="w-4 h-4" /> Cancel Sweep
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => void handleRunArena()}
                disabled={!targetColumn || selectedFeatures.length === 0}
              >
                <Play className="w-4 h-4" /> Run Arena Benchmark ({activeSelection.length})
              </Button>
            )}
          </div>
        }
      />

      {errorMsg && <NoticeBanner tone="error">{errorMsg}</NoticeBanner>}
      {savedNotice && <NoticeBanner tone="success">{savedNotice}</NoticeBanner>}

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        {/* Arena Settings */}
        <Panel className="space-y-4 text-xs">
          <div>
            <div className="font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
              Algorithms ({problemType})
            </div>
            <div className="space-y-1.5">
              {availableAlgorithms.map((a) => (
                <label key={a.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeSelection.includes(a.id)}
                    onChange={() => toggleAlg(a.id)}
                  />
                  <span>{a.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Ranking Metric
              </label>
              <select
                value={resolvedRankMetric}
                onChange={(e) => setRankMetric(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-2.5 py-1.5 rounded border"
              >
                {problemType === 'classification' ? (
                  <>
                    <option value="accuracy">Test Accuracy</option>
                    <option value="f1Macro">Test Macro F1-Score</option>
                    <option value="precisionMacro">Test Macro Precision</option>
                    <option value="recallMacro">Test Macro Recall</option>
                    <option value="rocAuc">Test ROC-AUC (Binary)</option>
                  </>
                ) : (
                  <>
                    <option value="r2">Test R² (Higher is better)</option>
                    <option value="rmse">Test RMSE (Lower is better)</option>
                    <option value="mae">Test MAE (Lower is better)</option>
                  </>
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Train Ratio
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={0.9}
                  step={0.05}
                  value={trainRatio}
                  onChange={(e) => setTrainRatio(Number(e.target.value))}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="w-full px-2 py-1.5 rounded border font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Shared Seed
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
                  className="w-full px-2 py-1.5 rounded border font-mono-tabular"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
            Shared conditions: {preprocessingOps.length} preprocessing op(s), {featureEngineeringOps.length} engineered feature(s), {selectedFeatures.length} predictor(s).
          </div>
        </Panel>

        {/* Leaderboard & Comparison Chart */}
        <div className="xl:col-span-3 space-y-6">
          {running && (
            <Panel className="space-y-2.5">
              <div className="flex items-center gap-3">
                <MLBenchMark size={24} className="shrink-0" />
                <div className="text-xs">
                  <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    MLBench Arena Sweep Running
                  </div>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    {progressText || 'Benchmarking algorithms on identical splits...'}
                  </div>
                </div>
              </div>
              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <div className="h-full w-2/3 mlbench-gradient-bar animate-pulse rounded-full" />
              </div>
            </Panel>
          )}

          {rankedResults.length === 0 ? (
            <Panel className="py-12 text-center space-y-2">
              <GitCompare className="w-8 h-8 mx-auto" style={{ color: 'var(--text-muted)' }} />
              <div className="text-sm font-medium">No Arena Comparison Run Yet</div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Click Run Arena Benchmark to train and rank the selected {problemType} algorithms on an identical data split.
              </p>
            </Panel>
          ) : (
            <>
              <NoticeBanner tone="info" title="Fair Comparison Note">
                Models are ranked here by <strong>{resolvedRankMetric}</strong> on the identical test split (Seed {randomSeed}). Different metrics reflect different trade-offs (e.g., accuracy vs macro-F1, runtime vs error); inspect each model individually before choosing.
              </NoticeBanner>

              {/* Leaderboard Table */}
              <Panel className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b text-left" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      <th className="py-2 pr-3">Rank</th>
                      <th className="py-2 px-3">Algorithm</th>
                      {problemType === 'classification' ? (
                        <>
                          <th className="py-2 px-3 text-right">Test Acc</th>
                          <th className="py-2 px-3 text-right">Train Acc</th>
                          <th className="py-2 px-3 text-right">Macro F1</th>
                          <th className="py-2 px-3 text-right">Precision</th>
                          <th className="py-2 px-3 text-right">Recall</th>
                        </>
                      ) : (
                        <>
                          <th className="py-2 px-3 text-right">Test R²</th>
                          <th className="py-2 px-3 text-right">Train R²</th>
                          <th className="py-2 px-3 text-right">RMSE</th>
                          <th className="py-2 px-3 text-right">MAE</th>
                        </>
                      )}
                      <th className="py-2 px-3 text-right">Time</th>
                      <th className="py-2 pl-3 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankedResults.map((res, idx) => (
                      <tr key={res.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="py-2.5 pr-3 font-mono-tabular font-semibold" style={{ color: idx === 0 ? 'var(--accent-primary)' : 'var(--text-muted)' }}>
                          #{idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">{ALGORITHMS[res.config.algorithm].name}</td>
                        {res.evaluation.problemType === 'classification' ? (
                          <>
                            <td className="py-2.5 px-3 text-right font-mono-tabular">
                              {formatPercent((res.evaluation.testMetrics as ClassificationMetrics).accuracy, 2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                              {formatPercent((res.evaluation.trainMetrics as ClassificationMetrics).accuracy, 2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular">
                              {formatPercent((res.evaluation.testMetrics as ClassificationMetrics).f1Macro, 2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular">
                              {formatPercent((res.evaluation.testMetrics as ClassificationMetrics).precisionMacro, 2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular">
                              {formatPercent((res.evaluation.testMetrics as ClassificationMetrics).recallMacro, 2)}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-2.5 px-3 text-right font-mono-tabular">
                              {formatNumber((res.evaluation.testMetrics as RegressionMetrics).r2, 4)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                              {formatNumber((res.evaluation.trainMetrics as RegressionMetrics).r2, 4)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular">
                              {formatNumber((res.evaluation.testMetrics as RegressionMetrics).rmse, 3)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular">
                              {formatNumber((res.evaluation.testMetrics as RegressionMetrics).mae, 3)}
                            </td>
                          </>
                        )}
                        <td className="py-2.5 px-3 text-right font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                          {formatDurationMs(res.trainingTimeMs)}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModelResult(res);
                              navigate('evaluation');
                            }}
                            className="underline cursor-pointer"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            Evaluate
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>

              {/* Visual Bar Comparison */}
              <Panel className="space-y-3">
                <h3 className="text-sm font-semibold">Visual Comparison ({resolvedRankMetric})</h3>
                <div className="space-y-2.5 text-xs">
                  {rankedResults.map((res) => {
                    let score = 0;
                    let display = '';
                    if (res.evaluation.problemType === 'classification') {
                      const m = res.evaluation.testMetrics as ClassificationMetrics;
                      score =
                        resolvedRankMetric === 'f1Macro'
                          ? m.f1Macro
                          : resolvedRankMetric === 'precisionMacro'
                            ? m.precisionMacro
                            : resolvedRankMetric === 'recallMacro'
                              ? m.recallMacro
                              : resolvedRankMetric === 'rocAuc'
                                ? m.rocAuc ?? 0
                                : m.accuracy;
                      display = formatPercent(score, 2);
                    } else {
                      const m = res.evaluation.testMetrics as RegressionMetrics;
                      if (resolvedRankMetric === 'r2') {
                        score = Math.max(0, Math.min(1, m.r2));
                        display = formatNumber(m.r2, 4);
                      } else {
                        const val = resolvedRankMetric === 'mae' ? m.mae : m.rmse;
                        const maxErr = Math.max(
                          ...rankedResults.map((x) =>
                            resolvedRankMetric === 'mae'
                              ? (x.evaluation.testMetrics as RegressionMetrics).mae
                              : (x.evaluation.testMetrics as RegressionMetrics).rmse
                          ),
                          1e-6
                        );
                        score = val / maxErr;
                        display = formatNumber(val, 3);
                      }
                    }

                    return (
                      <div key={res.id} className="flex items-center gap-3">
                        <span className="w-48 truncate font-medium">
                          {ALGORITHMS[res.config.algorithm].name}
                        </span>
                        <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-secondary)' }}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, Math.min(100, score * 100))}%`,
                              background: rankedResults[0]?.id === res.id ? 'var(--brand-gradient)' : 'var(--chart-1)',
                            }}
                          />
                        </div>
                        <span className="w-20 text-right font-mono-tabular">{display}</span>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            </>
          )}

          {savedArenas.length > 0 && (
            <Panel className="space-y-2 text-xs">
              <div className="font-semibold">Saved Arena Snapshots ({savedArenas.length})</div>
              {savedArenas.slice(0, 4).map((a) => (
                <div key={a.id} className="flex justify-between py-1 border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span>{a.name} ({a.results.length} models · Seed {a.randomSeed})</span>
                  <span style={{ color: 'var(--text-muted)' }}>Ranked by {a.rankMetric}</span>
                </div>
              ))}
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
};
