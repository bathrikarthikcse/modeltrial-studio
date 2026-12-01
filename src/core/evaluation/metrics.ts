import { ClassificationMetrics, RegressionMetrics } from '../../types';

export function computeClassificationMetrics(
  yTrueRaw: (string | number | boolean | null)[],
  yPredRaw: (string | number | boolean | null)[],
  yProb?: number[][],
  probLabels?: string[]
): ClassificationMetrics {
  const yTrue = yTrueRaw.map((v) => String(v));
  const yPred = yPredRaw.map((v) => String(v));
  const labels =
    probLabels && probLabels.length > 0
      ? [...probLabels]
      : Array.from(new Set([...yTrue, ...yPred])).sort();

  const labelIdx = new Map<string, number>();
  labels.forEach((lbl, idx) => labelIdx.set(lbl, idx));

  const k = labels.length;
  const cm: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  let correct = 0;

  for (let i = 0; i < yTrue.length; i++) {
    const t = labelIdx.get(yTrue[i]);
    const p = labelIdx.get(yPred[i]);
    if (t !== undefined && p !== undefined) {
      cm[t][p]++;
      if (t === p) correct++;
    }
  }

  const n = Math.max(1, yTrue.length);
  const accuracy = correct / n;

  let precisionSum = 0;
  let recallSum = 0;
  let f1Sum = 0;
  let precisionWeighted = 0;
  let recallWeighted = 0;
  let f1Weighted = 0;

  for (let c = 0; c < k; c++) {
    const tp = cm[c][c];
    let fp = 0;
    let fn = 0;
    let support = 0;
    for (let r = 0; r < k; r++) {
      support += cm[c][r];
      if (r !== c) {
        fp += cm[r][c];
        fn += cm[c][r];
      }
    }
    const prec = tp + fp > 0 ? tp / (tp + fp) : 0;
    const rec = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0;

    precisionSum += prec;
    recallSum += rec;
    f1Sum += f1;

    precisionWeighted += prec * (support / n);
    recallWeighted += rec * (support / n);
    f1Weighted += f1 * (support / n);
  }

  const metrics: ClassificationMetrics = {
    accuracy,
    precisionMacro: k > 0 ? precisionSum / k : 0,
    recallMacro: k > 0 ? recallSum / k : 0,
    f1Macro: k > 0 ? f1Sum / k : 0,
    precisionWeighted,
    recallWeighted,
    f1Weighted,
    labels,
    confusionMatrix: cm,
  };

  // Compute binary ROC-AUC & PR-AUC when probabilities are available for 2 classes
  if (yProb && yProb.length === yTrue.length && labels.length === 2) {
    const posLabel = labels[1];
    const pairs = yTrue.map((yt, idx) => ({
      y: yt === posLabel ? 1 : 0,
      score: yProb[idx][1] ?? 0,
    }));
    const totalPos = pairs.filter((p) => p.y === 1).length;
    const totalNeg = pairs.length - totalPos;

    if (totalPos > 0 && totalNeg > 0) {
      const sorted = [...pairs].sort((a, b) => b.score - a.score);
      const rocCurve: Array<{ fpr: number; tpr: number; threshold: number }> = [
        { fpr: 0, tpr: 0, threshold: 1 },
      ];
      const prCurve: Array<{ recall: number; precision: number; threshold: number }> = [
        { recall: 0, precision: 1, threshold: 1 },
      ];

      let tp = 0;
      let fp = 0;
      for (let i = 0; i < sorted.length; i++) {
        if (sorted[i].y === 1) tp++;
        else fp++;
        if (i === sorted.length - 1 || sorted[i].score !== sorted[i + 1].score) {
          const tpr = tp / totalPos;
          const fpr = fp / totalNeg;
          const precision = tp / (tp + fp);
          rocCurve.push({ fpr, tpr, threshold: sorted[i].score });
          prCurve.push({ recall: tpr, precision, threshold: sorted[i].score });
        }
      }

      let rocAuc = 0;
      for (let i = 1; i < rocCurve.length; i++) {
        const dx = rocCurve[i].fpr - rocCurve[i - 1].fpr;
        const avgY = (rocCurve[i].tpr + rocCurve[i - 1].tpr) / 2;
        rocAuc += dx * avgY;
      }

      let prAuc = 0;
      for (let i = 1; i < prCurve.length; i++) {
        const dx = prCurve[i].recall - prCurve[i - 1].recall;
        const avgY = (prCurve[i].precision + prCurve[i - 1].precision) / 2;
        prAuc += dx * avgY;
      }

      metrics.rocAuc = Math.max(0, Math.min(1, rocAuc));
      metrics.rocCurve = rocCurve;
      metrics.prAuc = Math.max(0, Math.min(1, prAuc));
      metrics.prCurve = prCurve;
    }
  }

  return metrics;
}

export function computeRegressionMetrics(
  yTrue: number[],
  yPred: number[]
): RegressionMetrics {
  const n = Math.max(1, yTrue.length);
  let absSum = 0;
  let sqSum = 0;
  let ySum = 0;

  for (let i = 0; i < yTrue.length; i++) {
    const err = yTrue[i] - yPred[i];
    absSum += Math.abs(err);
    sqSum += err * err;
    ySum += yTrue[i];
  }

  const mae = absSum / n;
  const mse = sqSum / n;
  const rmse = Math.sqrt(mse);
  const yMean = ySum / n;

  let ssTot = 0;
  for (let i = 0; i < yTrue.length; i++) {
    const diff = yTrue[i] - yMean;
    ssTot += diff * diff;
  }

  const r2 = ssTot === 0 ? 0 : 1 - sqSum / ssTot;
  return { mae, mse, rmse, r2 };
}
