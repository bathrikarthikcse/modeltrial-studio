import { FeatureImportanceItem } from '../../types';
import { clamp } from '../../utils/math';

export interface LogisticModelState {
  labels: string[];
  weights: number[][]; // [classIdx][featureIdx]
  biases: number[];
}

function sigmoid(z: number): number {
  const cz = clamp(z, -30, 30);
  return 1 / (1 + Math.exp(-cz));
}

export class LogisticRegressionClassifier {
  private learningRate: number;
  private maxIter: number;
  private l2: number;
  private state: LogisticModelState | null = null;

  constructor(params: { learningRate?: number; maxIter?: number; l2?: number } = {}) {
    this.learningRate = params.learningRate ?? 0.1;
    this.maxIter = params.maxIter ?? 300;
    this.l2 = params.l2 ?? 0.01;
  }

  fit(X: number[][], y: string[]): void {
    const n = X.length;
    const d = X[0]?.length ?? 0;
    const labels = Array.from(new Set(y)).sort();

    if (labels.length <= 2) {
      const posLabel = labels[labels.length - 1] ?? '1';
      const yBin = y.map((lbl) => (lbl === posLabel ? 1 : 0));
      const w = new Array<number>(d).fill(0);
      let b = 0;

      for (let iter = 0; iter < this.maxIter; iter++) {
        const gradW = new Array<number>(d).fill(0);
        let gradB = 0;

        for (let i = 0; i < n; i++) {
          let z = b;
          const xi = X[i];
          for (let j = 0; j < d; j++) z += w[j] * xi[j];
          const p = sigmoid(z);
          const err = p - yBin[i];
          gradB += err;
          for (let j = 0; j < d; j++) {
            gradW[j] += err * xi[j];
          }
        }

        b -= this.learningRate * (gradB / Math.max(1, n));
        for (let j = 0; j < d; j++) {
          const reg = this.l2 * w[j];
          w[j] -= this.learningRate * (gradW[j] / Math.max(1, n) + reg);
        }
      }

      // Store in 2-class OvR layout: index 0 is neg (-w), index 1 is pos (+w)
      this.state = {
        labels: labels.length === 1 ? [labels[0]] : [labels[0], posLabel],
        weights: labels.length === 1 ? [w] : [w.map((v) => -v), w],
        biases: labels.length === 1 ? [b] : [-b, b],
      };
      return;
    }

    // One-vs-Rest multiclass
    const weights: number[][] = [];
    const biases: number[] = [];

    for (const cls of labels) {
      const yBin = y.map((lbl) => (lbl === cls ? 1 : 0));
      const w = new Array<number>(d).fill(0);
      let b = 0;
      for (let iter = 0; iter < this.maxIter; iter++) {
        const gradW = new Array<number>(d).fill(0);
        let gradB = 0;
        for (let i = 0; i < n; i++) {
          let z = b;
          const xi = X[i];
          for (let j = 0; j < d; j++) z += w[j] * xi[j];
          const err = sigmoid(z) - yBin[i];
          gradB += err;
          for (let j = 0; j < d; j++) gradW[j] += err * xi[j];
        }
        b -= this.learningRate * (gradB / Math.max(1, n));
        for (let j = 0; j < d; j++) {
          w[j] -= this.learningRate * (gradW[j] / Math.max(1, n) + this.l2 * w[j]);
        }
      }
      weights.push(w);
      biases.push(b);
    }

    this.state = { labels, weights, biases };
  }

  predictProba(X: number[][]): { labels: string[]; probabilities: number[][] } {
    if (!this.state) throw new Error('LogisticRegressionClassifier is not fitted.');
    const { labels, weights, biases } = this.state;

    const probabilities = X.map((xi) => {
      if (labels.length === 1) return [1];
      if (labels.length === 2) {
        let z = biases[1];
        const w = weights[1];
        for (let j = 0; j < xi.length; j++) z += w[j] * xi[j];
        const p1 = sigmoid(z);
        return [1 - p1, p1];
      }
      const raw = weights.map((w, c) => {
        let z = biases[c];
        for (let j = 0; j < xi.length; j++) z += w[j] * xi[j];
        return sigmoid(z);
      });
      const sum = raw.reduce((a, b) => a + b, 0) || 1;
      return raw.map((p) => p / sum);
    });

    return { labels, probabilities };
  }

  predict(X: number[][]): string[] {
    const { labels, probabilities } = this.predictProba(X);
    return probabilities.map((probs) => {
      let bestIdx = 0;
      for (let i = 1; i < probs.length; i++) {
        if (probs[i] > probs[bestIdx]) bestIdx = i;
      }
      return labels[bestIdx];
    });
  }

  getFeatureImportance(featureNames: string[]): FeatureImportanceItem[] {
    if (!this.state) return [];
    const { weights } = this.state;
    const d = featureNames.length;
    const raw = new Array<number>(d).fill(0);
    for (let j = 0; j < d; j++) {
      let sumAbs = 0;
      for (const w of weights) {
        sumAbs += Math.abs(w[j] ?? 0);
      }
      raw[j] = sumAbs / Math.max(1, weights.length);
    }
    const maxVal = Math.max(...raw, 1e-12);
    return featureNames
      .map((feature, j) => ({
        feature,
        importance: raw[j],
        normalized: raw[j] / maxVal,
      }))
      .sort((a, b) => b.importance - a.importance);
  }
}
