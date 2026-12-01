import React, { useMemo, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { DecisionBoundaryCanvas } from '../../components/charts/DecisionBoundaryCanvas';
import {
  Button,
  EmptyState,
  NoticeBanner,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import { ALGORITHMS } from '../../config/algorithms';
import {
  computeDecisionBoundary2D,
  explainInstancePrediction,
} from '../../core/explainability/explainer';
import { useLab } from '../../store/LabContext';
import { formatNumber, formatPercent } from '../../utils/format';

export const ExplainabilityStudioPage: React.FC = () => {
  const { activeModel, originalDataset, navigate } = useLab();

  const [samplePos, setSamplePos] = useState<number>(0);
  const [boundaryX, setBoundaryX] = useState<string>('');
  const [boundaryY, setBoundaryY] = useState<string>('');

  const numericPredictors = useMemo(() => {
    if (!originalDataset || !activeModel) return [];
    return activeModel.config.featureColumns.filter(
      (c) => originalDataset.columnTypes[c] === 'numeric'
    );
  }, [originalDataset, activeModel]);

  const resolvedBX =
    boundaryX && numericPredictors.includes(boundaryX)
      ? boundaryX
      : numericPredictors[0] ?? '';
  const resolvedBY =
    boundaryY && numericPredictors.includes(boundaryY)
      ? boundaryY
      : numericPredictors[1] ?? numericPredictors[0] ?? '';

  const localExplanation = useMemo(() => {
    if (!activeModel || !originalDataset) return null;
    const clampedPos = Math.max(0, Math.min(activeModel.evaluation.testCount - 1, samplePos));
    return explainInstancePrediction(activeModel, originalDataset, clampedPos);
  }, [activeModel, originalDataset, samplePos]);

  const boundaryGrid = useMemo(() => {
    if (
      !activeModel ||
      !originalDataset ||
      activeModel.evaluation.problemType !== 'classification' ||
      numericPredictors.length < 2 ||
      !resolvedBX ||
      !resolvedBY ||
      resolvedBX === resolvedBY
    ) {
      return null;
    }
    return computeDecisionBoundary2D(activeModel, originalDataset, resolvedBX, resolvedBY, 34);
  }, [activeModel, originalDataset, numericPredictors.length, resolvedBX, resolvedBY]);

  // Error analysis rows (largest regression residuals or misclassified test rows)
  const errorRows = useMemo(() => {
    if (!activeModel) return [];
    const { evaluation } = activeModel;
    return evaluation.yTrueTest
      .map((actual, idx) => {
        const predicted = evaluation.yPredTest[idx];
        const rowIndex = evaluation.testRowIndices[idx];
        if (evaluation.problemType === 'regression') {
          const err = Number(actual) - Number(predicted);
          return { pos: idx, rowIndex, actual, predicted, error: err, absError: Math.abs(err) };
        }
        const wrong = String(actual) !== String(predicted);
        return { pos: idx, rowIndex, actual, predicted, error: wrong ? 1 : 0, absError: wrong ? 1 : 0 };
      })
      .filter((r) => (evaluation.problemType === 'regression' ? true : r.absError > 0))
      .sort((a, b) => b.absError - a.absError)
      .slice(0, 12);
  }, [activeModel]);

  if (!activeModel || !originalDataset) {
    return (
      <EmptyState
        icon={<Lightbulb className="w-10 h-10" />}
        title="Train a Model to Inspect Explanations"
        description="Train a model in Model Laboratory first so Explainability Studio can compute permutation importance, local sensitivity attributions, error patterns, and 2D decision boundaries."
        action={
          <Button variant="primary" onClick={() => navigate('model-lab')}>
            Open Model Laboratory
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Model Explainability Studio"
        subtitle={`${ALGORITHMS[activeModel.config.algorithm].name} · Permutation importance, local prediction attribution, error inspection, and 2D decision surfaces.`}
      />

      <NoticeBanner tone="info" title="Association vs. Causation">
        Feature importances and local perturbation sensitivities reflect predictive associations learned by the model on this dataset. They do not prove causal mechanisms or real-world intervention effects.
      </NoticeBanner>

      {/* Global Feature Importance + Permutation Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold">Permutation Importance (Held-Out Test Split)</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Drop in test {activeModel.evaluation.problemType === 'classification' ? 'Accuracy' : 'R²'} when each predictor is randomly shuffled across test rows.
            </p>
          </div>
          {activeModel.permutationImportance.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Insufficient test samples to compute permutation importance.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {activeModel.permutationImportance.slice(0, 12).map((item) => (
                <div key={item.feature} className="flex items-center gap-3">
                  <span className="w-40 truncate font-medium">{item.feature}</span>
                  <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-secondary)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, item.normalized * 100)}%`,
                        backgroundColor: 'var(--chart-1)',
                      }}
                    />
                  </div>
                  <span className="w-16 text-right font-mono-tabular">{formatNumber(item.importance, 4)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold">Model-Intrinsic Feature Importance</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {ALGORITHMS[activeModel.config.algorithm].supportsFeatureImportance
                ? 'Derived directly from tree split impurity reduction or standardized linear coefficient magnitudes.'
                : 'This algorithm (KNN / Naive Bayes) does not produce intrinsic weights; rely on Permutation Importance on the left.'}
            </p>
          </div>
          {activeModel.modelFeatureImportance.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              No intrinsic weights defined for {ALGORITHMS[activeModel.config.algorithm].name}.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {activeModel.modelFeatureImportance.slice(0, 12).map((item) => (
                <div key={item.feature} className="flex items-center gap-3">
                  <span className="w-40 truncate font-medium">{item.feature}</span>
                  <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-secondary)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, item.normalized * 100)}%`,
                        backgroundColor: 'var(--chart-2)',
                      }}
                    />
                  </div>
                  <span className="w-16 text-right font-mono-tabular">{formatNumber(item.importance, 4)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* Prediction-Level Local Explanation */}
      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Local Prediction-Level Explanation</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Inspect how each feature value on a single test row shifts the prediction relative to the dataset median/mode baseline.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="local-row-idx" style={{ color: 'var(--text-secondary)' }}>
              Test Sample #
            </label>
            <input
              id="local-row-idx"
              type="number"
              min={0}
              max={Math.max(0, activeModel.evaluation.testCount - 1)}
              value={samplePos}
              onChange={(e) => setSamplePos(Number(e.target.value))}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-20 px-2.5 py-1 rounded border font-mono-tabular"
            />
          </div>
        </div>

        {!localExplanation ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Live prediction explanation is unavailable for restored historical snapshots until rerun.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-6 text-xs p-3 rounded border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Original Row:</span>{' '}
                <strong className="font-mono-tabular">#{localExplanation.rowIndex + 1}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Actual Target:</span>{' '}
                <strong className="font-mono-tabular">{String(localExplanation.actualValue)}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Model Prediction:</span>{' '}
                <strong className="font-mono-tabular" style={{ color: 'var(--accent-primary)' }}>
                  {String(localExplanation.predictedValue)}
                </strong>
              </div>
              {localExplanation.probabilities && (
                <div className="flex flex-wrap gap-2 font-mono-tabular">
                  {localExplanation.probabilities.map((p) => (
                    <span key={p.label}>
                      {p.label}: {formatPercent(p.prob, 1)}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b text-left" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-2 pr-3">Feature</th>
                    <th className="py-2 px-3 text-right">Row Value</th>
                    <th className="py-2 px-3 text-right">Baseline (Med/Mode)</th>
                    <th className="py-2 pl-3 text-right">Sensitivity Shift</th>
                  </tr>
                </thead>
                <tbody>
                  {localExplanation.contributions.map((c) => (
                    <tr key={c.feature} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-2 pr-3 font-medium">{c.feature}</td>
                      <td className="py-2 px-3 text-right font-mono-tabular">{String(c.instanceValue ?? 'null')}</td>
                      <td className="py-2 px-3 text-right font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                        {String(c.baselineValue ?? 'null')}
                      </td>
                      <td
                        className="py-2 pl-3 text-right font-mono-tabular font-semibold"
                        style={{
                          color:
                            c.impactScore > 1e-5
                              ? 'var(--status-success)'
                              : c.impactScore < -1e-5
                                ? 'var(--status-error)'
                                : 'var(--text-muted)',
                        }}
                      >
                        {c.impactScore >= 0 ? '+' : ''}
                        {formatNumber(c.impactScore, 4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Panel>

      {/* Error Analysis + 2D Decision Boundary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold">
            {activeModel.evaluation.problemType === 'classification'
              ? `Misclassified Test Samples (${errorRows.length} shown)`
              : 'Largest Test Residuals (Error Analysis)'}
          </h2>
          {errorRows.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--status-success)' }}>
              Zero misclassifications on the held-out test split.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b text-left" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-1.5 pr-2">Test #</th>
                    <th className="py-1.5 px-2">Actual</th>
                    <th className="py-1.5 px-2">Predicted</th>
                    <th className="py-1.5 pl-2 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {errorRows.map((er) => (
                    <tr key={er.pos} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-1.5 pr-2 font-mono-tabular">#{er.pos} (row {er.rowIndex + 1})</td>
                      <td className="py-1.5 px-2 font-mono-tabular">
                        {typeof er.actual === 'number' ? formatNumber(er.actual, 3) : String(er.actual)}
                      </td>
                      <td className="py-1.5 px-2 font-mono-tabular">
                        {typeof er.predicted === 'number' ? formatNumber(er.predicted, 3) : String(er.predicted)}
                      </td>
                      <td className="py-1.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => setSamplePos(er.pos)}
                          className="underline cursor-pointer"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          Explain Row
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">2D Decision Boundary Slice</h2>
            {activeModel.evaluation.problemType === 'classification' && numericPredictors.length >= 2 && (
              <div className="flex items-center gap-2 text-xs">
                <select
                  aria-label="Decision boundary X feature"
                  value={resolvedBX}
                  onChange={(e) => setBoundaryX(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="px-2 py-1 rounded border"
                >
                  {numericPredictors.map((c) => (
                    <option key={c} value={c}>
                      X: {c}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Decision boundary Y feature"
                  value={resolvedBY}
                  onChange={(e) => setBoundaryY(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="px-2 py-1 rounded border"
                >
                  {numericPredictors.map((c) => (
                    <option key={c} value={c}>
                      Y: {c}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {boundaryGrid ? (
            <DecisionBoundaryCanvas grid={boundaryGrid} />
          ) : (
            <p className="text-xs py-6" style={{ color: 'var(--text-muted)' }}>
              2D decision boundary visualization requires a trained classification model with at least two distinct numeric features.
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
};
