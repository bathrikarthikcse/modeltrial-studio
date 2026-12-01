import {
  ClassificationMetrics,
  DataRow,
  DataValue,
  Dataset,
  TrainedModelResult,
} from '../../types';
import { toNumeric } from '../../utils/math';

export interface LocalContribution {
  feature: string;
  instanceValue: DataValue;
  baselineValue: DataValue;
  impactScore: number;
  direction: 'positive' | 'negative' | 'neutral';
}

export interface LocalExplanation {
  rowIndex: number;
  actualValue: DataValue;
  predictedValue: DataValue;
  probabilities?: Array<{ label: string; prob: number }>;
  contributions: LocalContribution[];
}

/**
 * Generates a transparent perturbation-based local prediction explanation:
 * measures how replacing each feature in the selected test row with the dataset's
 * central tendency (median/mode) changes the model's predicted target or target-class probability.
 * Explicitly distinct from causal inference.
 */
export function explainInstancePrediction(
  model: TrainedModelResult,
  dataset: Dataset,
  testSamplePosition: number
): LocalExplanation | null {
  if (!model.predictFn) return null;
  const origRowIndex = model.evaluation.testRowIndices[testSamplePosition];
  const row = dataset.rows[origRowIndex];
  if (!row) return null;

  const baseResult = model.predictFn(row);
  const actualValue = model.evaluation.yTrueTest[testSamplePosition];
  const predictedValue = baseResult.prediction;

  // Build baseline reference row using dataset profile medians/modes
  const baselineRow: DataRow = { ...row };
  for (const col of model.config.featureColumns) {
    const prof = dataset.profiles[col];
    if (!prof) continue;
    if (prof.inferredType === 'numeric') {
      baselineRow[col] = prof.median ?? prof.mean ?? 0;
    } else {
      baselineRow[col] = prof.topValues[0]?.value ?? null;
    }
  }

  let targetProbIdx = 0;
  let labels: string[] = [];
  if (model.evaluation.problemType === 'classification') {
    labels = (model.evaluation.testMetrics as ClassificationMetrics).labels;
    targetProbIdx = Math.max(0, labels.indexOf(String(predictedValue)));
  }

  const contributions: LocalContribution[] = [];

  for (const col of model.config.featureColumns) {
    const perturbed: DataRow = { ...row, [col]: baselineRow[col] };
    const pertRes = model.predictFn(perturbed);

    let impact = 0;
    if (model.evaluation.problemType === 'regression') {
      impact = Number(predictedValue) - Number(pertRes.prediction);
    } else if (baseResult.probabilities && pertRes.probabilities) {
      const pOrig = baseResult.probabilities[targetProbIdx] ?? 0;
      const pPert = pertRes.probabilities[targetProbIdx] ?? 0;
      impact = pOrig - pPert;
    } else {
      impact = String(pertRes.prediction) !== String(predictedValue) ? 1 : 0;
    }

    contributions.push({
      feature: col,
      instanceValue: row[col] ?? null,
      baselineValue: baselineRow[col] ?? null,
      impactScore: impact,
      direction: Math.abs(impact) < 1e-6 ? 'neutral' : impact > 0 ? 'positive' : 'negative',
    });
  }

  contributions.sort((a, b) => Math.abs(b.impactScore) - Math.abs(a.impactScore));

  return {
    rowIndex: origRowIndex,
    actualValue,
    predictedValue,
    probabilities:
      baseResult.probabilities && labels.length > 0
        ? labels.map((label, idx) => ({
            label,
            prob: baseResult.probabilities![idx] ?? 0,
          }))
        : undefined,
    contributions,
  };
}

export interface DecisionBoundaryGrid {
  featureX: string;
  featureY: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  resolution: number;
  labels: string[];
  gridClassIndices: number[][];
  points: Array<{ x: number; y: number; actual: string; predicted: string }>;
}

/**
 * Computes a 2D decision surface across two numeric features while holding
 * remaining features at their median/mode reference values.
 */
export function computeDecisionBoundary2D(
  model: TrainedModelResult,
  dataset: Dataset,
  featureX: string,
  featureY: string,
  resolution = 36
): DecisionBoundaryGrid | null {
  if (!model.predictFn || model.evaluation.problemType !== 'classification') return null;

  const profX = dataset.profiles[featureX];
  const profY = dataset.profiles[featureY];
  if (!profX || !profY || profX.inferredType !== 'numeric' || profY.inferredType !== 'numeric') {
    return null;
  }

  const xMin = profX.min ?? 0;
  const xMax = profX.max ?? 1;
  const yMin = profY.min ?? 0;
  const yMax = profY.max ?? 1;
  const xPad = (xMax - xMin) * 0.08 || 0.5;
  const yPad = (yMax - yMin) * 0.08 || 0.5;
  const gxMin = xMin - xPad;
  const gxMax = xMax + xPad;
  const gyMin = yMin - yPad;
  const gyMax = yMax + yPad;

  const templateRow: DataRow = {};
  for (const col of dataset.columns) {
    const p = dataset.profiles[col];
    if (!p) continue;
    templateRow[col] = p.inferredType === 'numeric' ? (p.median ?? 0) : (p.topValues[0]?.value ?? null);
  }

  const labels = (model.evaluation.testMetrics as ClassificationMetrics).labels;
  const labelMap = new Map<string, number>();
  labels.forEach((lbl, idx) => labelMap.set(lbl, idx));

  const gridClassIndices: number[][] = [];
  for (let row = 0; row < resolution; row++) {
    const yVal = gyMax - (row / Math.max(1, resolution - 1)) * (gyMax - gyMin);
    const gridRow: number[] = [];
    for (let col = 0; col < resolution; col++) {
      const xVal = gxMin + (col / Math.max(1, resolution - 1)) * (gxMax - gxMin);
      const probe: DataRow = { ...templateRow, [featureX]: xVal, [featureY]: yVal };
      const res = model.predictFn(probe);
      gridRow.push(labelMap.get(String(res.prediction)) ?? 0);
    }
    gridClassIndices.push(gridRow);
  }

  const points = model.evaluation.testRowIndices.slice(0, 250).map((rowIdx, idx) => {
    const r = dataset.rows[rowIdx];
    return {
      x: toNumeric(r?.[featureX]) ?? 0,
      y: toNumeric(r?.[featureY]) ?? 0,
      actual: String(model.evaluation.yTrueTest[idx]),
      predicted: String(model.evaluation.yPredTest[idx]),
    };
  });

  return {
    featureX,
    featureY,
    xMin: gxMin,
    xMax: gxMax,
    yMin: gyMin,
    yMax: gyMax,
    resolution,
    labels,
    gridClassIndices,
    points,
  };
}
