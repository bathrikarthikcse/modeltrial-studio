import React from 'react';
import { Activity } from 'lucide-react';
import {
  Button,
  EmptyState,
  MetricTile,
  NoticeBanner,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import { ALGORITHMS } from '../../config/algorithms';
import { useLab } from '../../store/LabContext';
import { ClassificationMetrics, RegressionMetrics } from '../../types';
import { formatDurationMs, formatNumber, formatPercent } from '../../utils/format';

export const ModelEvaluationPage: React.FC = () => {
  const { activeModel, recentModels, setActiveModelResult, navigate } = useLab();

  if (!activeModel) {
    return (
      <EmptyState
        icon={<Activity className="w-10 h-10" />}
        title="No Trained Model to Evaluate"
        description="Train a classification or regression model in Model Laboratory to inspect train vs test metrics, confusion matrices, ROC/PR curves, and residual diagnostics."
        action={
          <Button variant="primary" onClick={() => navigate('model-lab')}>
            Open Model Laboratory
          </Button>
        }
      />
    );
  }

  const { evaluation, config } = activeModel;
  const isCls = evaluation.problemType === 'classification';

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Model Evaluation"
        subtitle={`${ALGORITHMS[config.algorithm].name} · Target: ${config.targetColumn} · Train ${evaluation.trainCount} / Test ${evaluation.testCount} · Seed ${config.randomSeed}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {recentModels.length > 1 && (
              <select
                aria-label="Switch evaluated model"
                value={activeModel.id}
                onChange={(e) => {
                  const found = recentModels.find((m) => m.id === e.target.value);
                  if (found) setActiveModelResult(found);
                }}
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="px-3 py-1.5 text-xs rounded border"
              >
                {recentModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({formatDurationMs(m.trainingTimeMs)})
                  </option>
                ))}
              </select>
            )}
            <Button variant="secondary" size="sm" onClick={() => navigate('explainability')}>
              Open Explainability Studio
            </Button>
          </div>
        }
      />

      {isCls ? (
        <ClassificationEvaluationView
          train={evaluation.trainMetrics as ClassificationMetrics}
          test={evaluation.testMetrics as ClassificationMetrics}
          cvScores={evaluation.cvFoldScores}
          cvMean={evaluation.cvMeanScore}
          cvStd={evaluation.cvStdScore}
        />
      ) : (
        <RegressionEvaluationView
          train={evaluation.trainMetrics as RegressionMetrics}
          test={evaluation.testMetrics as RegressionMetrics}
          yTrue={evaluation.yTrueTest.map(Number)}
          yPred={evaluation.yPredTest.map(Number)}
          residuals={evaluation.residuals ?? []}
          cvScores={evaluation.cvFoldScores}
          cvMean={evaluation.cvMeanScore}
          cvStd={evaluation.cvStdScore}
        />
      )}
    </div>
  );
};

const ClassificationEvaluationView: React.FC<{
  train: ClassificationMetrics;
  test: ClassificationMetrics;
  cvScores?: number[];
  cvMean?: number;
  cvStd?: number;
}> = ({ train, test, cvScores, cvMean, cvStd }) => {
  const maxCm = Math.max(1, ...test.confusionMatrix.flat());

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <MetricTile
          label="Test Accuracy"
          value={formatPercent(test.accuracy, 2)}
          detail={`Train: ${formatPercent(train.accuracy, 2)}`}
          tone="accent"
        />
        <MetricTile
          label="Precision (Macro)"
          value={formatPercent(test.precisionMacro, 2)}
          detail={`Weighted: ${formatPercent(test.precisionWeighted, 2)}`}
        />
        <MetricTile
          label="Recall (Macro)"
          value={formatPercent(test.recallMacro, 2)}
          detail={`Weighted: ${formatPercent(test.recallWeighted, 2)}`}
        />
        <MetricTile
          label="F1-Score (Macro)"
          value={formatPercent(test.f1Macro, 2)}
          detail={`Weighted: ${formatPercent(test.f1Weighted, 2)}`}
        />
        <MetricTile
          label="ROC-AUC / PR-AUC"
          value={test.rocAuc !== undefined ? formatNumber(test.rocAuc, 3) : 'Multi-class'}
          detail={test.prAuc !== undefined ? `PR-AUC: ${formatNumber(test.prAuc, 3)}` : 'Binary probabilities only'}
        />
      </div>

      <NoticeBanner tone="info" title="Metric Interpretation & Limitations">
        Accuracy measures overall correctness but can mask minority-class failures under class imbalance. Macro F1 weights every class equally; Weighted F1 weights by class support. Train metrics reflect in-sample fit while Test metrics measure held-out generalization.
      </NoticeBanner>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Confusion Matrix */}
        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold">Held-Out Test Confusion Matrix</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr>
                  <th className="p-2 text-left" style={{ color: 'var(--text-muted)' }}>
                    Actual \ Pred
                  </th>
                  {test.labels.map((lbl) => (
                    <th key={lbl} className="p-2 text-center font-semibold">
                      {lbl}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {test.labels.map((actualLbl, r) => (
                  <tr key={actualLbl}>
                    <td className="p-2 font-semibold">{actualLbl}</td>
                    {test.labels.map((predLbl, c) => {
                      const val = test.confusionMatrix[r]?.[c] ?? 0;
                      const isDiag = r === c;
                      const alpha = 0.1 + (val / maxCm) * 0.72;
                      return (
                        <td
                          key={predLbl}
                          className="p-3 text-center font-mono-tabular border"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: isDiag
                              ? `rgba(37, 99, 235, ${alpha})`
                              : val > 0
                                ? `rgba(220, 38, 38, ${Math.min(0.6, alpha)})`
                                : 'transparent',
                            color: alpha > 0.5 && val > 0 ? '#FFFFFF' : 'var(--text-primary)',
                          }}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* ROC / PR Curves */}
        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold">
            {test.rocCurve ? 'ROC & Precision-Recall Curves (Test Split)' : 'Cross-Validation & Class Summary'}
          </h2>
          {test.rocCurve && test.prCurve ? (
            <svg viewBox="0 0 520 260" className="w-full h-auto" data-testid="roc-pr-svg">
              {/* Left panel: ROC */}
              <rect x={40} y={20} width={190} height={190} fill="none" stroke="var(--border-strong)" />
              <line x1={40} y1={210} x2={230} y2={20} stroke="var(--text-muted)" strokeDasharray="4,4" />
              <polyline
                fill="none"
                stroke="var(--chart-1)"
                strokeWidth={2.2}
                points={test.rocCurve.map((p) => `${40 + p.fpr * 190},${210 - p.tpr * 190}`).join(' ')}
              />
              <text x={135} y={240} textAnchor="middle" fontSize="10.5" fill="var(--text-secondary)">
                ROC (AUC = {formatNumber(test.rocAuc, 3)})
              </text>

              {/* Right panel: PR */}
              <rect x={290} y={20} width={190} height={190} fill="none" stroke="var(--border-strong)" />
              <polyline
                fill="none"
                stroke="var(--chart-2)"
                strokeWidth={2.2}
                points={test.prCurve.map((p) => `${290 + p.recall * 190},${210 - p.precision * 190}`).join(' ')}
              />
              <text x={385} y={240} textAnchor="middle" fontSize="10.5" fill="var(--text-secondary)">
                PR Curve (AP = {formatNumber(test.prAuc, 3)})
              </text>
            </svg>
          ) : (
            <div className="text-xs space-y-2" style={{ color: 'var(--text-secondary)' }}>
              <p>
                ROC-AUC and Precision-Recall curves are rendered for binary classification tasks with probability estimates. Current target has {test.labels.length} classes.
              </p>
              {cvScores && (
                <div className="pt-2">
                  <div className="font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
                    CV Fold Accuracies (Mean {formatPercent(cvMean, 2)} ± {formatPercent(cvStd, 2)}):
                  </div>
                  <div className="flex flex-wrap gap-2 font-mono-tabular">
                    {cvScores.map((sc, i) => (
                      <span key={i} className="px-2 py-1 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                        Fold {i + 1}: {formatPercent(sc, 1)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
};

const RegressionEvaluationView: React.FC<{
  train: RegressionMetrics;
  test: RegressionMetrics;
  yTrue: number[];
  yPred: number[];
  residuals: number[];
  cvScores?: number[];
  cvMean?: number;
  cvStd?: number;
}> = ({ train, test, yTrue, yPred, residuals, cvScores, cvMean, cvStd }) => {
  const minVal = Math.min(...yTrue, ...yPred);
  const maxVal = Math.max(...yTrue, ...yPred);
  const span = maxVal - minVal || 1;

  const maxAbsRes = Math.max(...residuals.map(Math.abs), 1e-6);
  const predMin = Math.min(...yPred);
  const predMax = Math.max(...yPred);
  const predSpan = predMax - predMin || 1;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricTile
          label="Test R²"
          value={formatNumber(test.r2, 4)}
          detail={`Train R²: ${formatNumber(train.r2, 4)}`}
          tone="accent"
        />
        <MetricTile
          label="Test RMSE"
          value={formatNumber(test.rmse, 4)}
          detail={`Train RMSE: ${formatNumber(train.rmse, 4)}`}
        />
        <MetricTile
          label="Test MAE"
          value={formatNumber(test.mae, 4)}
          detail={`Train MAE: ${formatNumber(train.mae, 4)}`}
        />
        <MetricTile
          label="Test MSE"
          value={formatNumber(test.mse, 4)}
          detail={cvMean !== undefined ? `CV R²: ${formatNumber(cvMean, 3)} ± ${formatNumber(cvStd, 3)}` : 'Holdout split'}
        />
      </div>

      <NoticeBanner tone="info" title="Regression Metric Limitations">
        RMSE penalizes large errors quadratically and shares target units, whereas MAE treats all errors linearly. R² measures variance explained relative to the mean baseline and can become negative on poorly fitting models.
      </NoticeBanner>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Actual vs Predicted */}
        <Panel className="space-y-2">
          <h2 className="text-sm font-semibold">Actual vs Predicted (Test Split)</h2>
          <svg viewBox="0 0 460 280" className="w-full h-auto" data-testid="actual-vs-pred-svg">
            <rect x={52} y={18} width={380} height={210} fill="none" stroke="var(--border-strong)" />
            <line x1={52} y1={228} x2={432} y2={18} stroke="var(--text-muted)" strokeDasharray="4,4" />
            {yTrue.slice(0, 300).map((yt, i) => {
              const yp = yPred[i];
              const cx = 52 + ((yt - minVal) / span) * 380;
              const cy = 228 - ((yp - minVal) / span) * 210;
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={3.5}
                  fill="var(--chart-1)"
                  fillOpacity={0.72}
                />
              );
            })}
            <text x={242} y={260} textAnchor="middle" fontSize="10.5" fill="var(--text-secondary)">
              Actual Target
            </text>
            <text
              x={16}
              y={123}
              textAnchor="middle"
              fontSize="10.5"
              fill="var(--text-secondary)"
              transform="rotate(-90, 16, 123)"
            >
              Predicted Target
            </text>
          </svg>
        </Panel>

        {/* Residuals vs Predicted */}
        <Panel className="space-y-2">
          <h2 className="text-sm font-semibold">Residual Plot (Error = Actual - Predicted)</h2>
          <svg viewBox="0 0 460 280" className="w-full h-auto" data-testid="residual-plot-svg">
            <rect x={52} y={18} width={380} height={210} fill="none" stroke="var(--border-strong)" />
            <line x1={52} y1={123} x2={432} y2={123} stroke="var(--text-muted)" strokeDasharray="4,4" />
            {residuals.slice(0, 300).map((res, i) => {
              const yp = yPred[i];
              const cx = 52 + ((yp - predMin) / predSpan) * 380;
              const cy = 123 - (res / maxAbsRes) * 95;
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={3.5}
                  fill="var(--chart-4)"
                  fillOpacity={0.75}
                />
              );
            })}
            <text x={242} y={260} textAnchor="middle" fontSize="10.5" fill="var(--text-secondary)">
              Predicted Value
            </text>
            <text
              x={16}
              y={123}
              textAnchor="middle"
              fontSize="10.5"
              fill="var(--text-secondary)"
              transform="rotate(-90, 16, 123)"
            >
              Residual
            </text>
          </svg>
        </Panel>
      </div>

      {cvScores && (
        <Panel className="text-xs">
          <div className="font-semibold mb-2">Cross-Validation Fold R² Scores</div>
          <div className="flex flex-wrap gap-2 font-mono-tabular">
            {cvScores.map((sc, i) => (
              <span key={i} className="px-2.5 py-1 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                Fold {i + 1}: {formatNumber(sc, 4)}
              </span>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
};
