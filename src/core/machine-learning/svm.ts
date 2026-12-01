import { FeatureImportanceItem } from '../../types';
import { clamp } from '../../utils/math';

export class LinearSVMClassifier {
  private c: number;
  private maxIter: number;
  private labels: string[] = [];
  private weights: number[][] = [];
  private biases: number[] = [];

  constructor(params: { c?: number; maxIter?: number } = {}) {
    this.c = params.c ?? 1.0;
    this.maxIter = params.maxIter ?? 250;
  }

  private fitBinary(X: number[][], ySigned: number[]): { w: number[]; b: number } {
    const n = X.length;
    const d = X[0]?.length ?? 0;
    const w = new Array<number>(d).fill(0);
    let b = 0;
    const lambda = 1 / Math.max(0.01, this.c * n);

    for (let epoch = 1; epoch <= this.maxIter; epoch++) {
      const lr = 0.1 / (1 + 0.02 * epoch);
      for (let i = 0; i < n; i++) {
        const xi = X[i];
        const yi = ySigned[i];
        let margin = b;
        for (let j = 0; j < d; j++) margin += w[j] * xi[j];

        if (yi * margin < 1) {
          for (let j = 0; j < d; j++) {
            w[j] = w[j] * (1 - lr * lambda) + lr * yi * xi[j];
          }
          b += lr * yi;
        } else {
          for (let j = 0; j < d; j++) {
            w[j] = w[j] * (1 - lr * lambda);
          }
        }
      }
    }
    return { w, b };
  }

  fit(X: number[][], y: string[]): void {
    const strY = y.map((v) => String(v));
    this.labels = Array.from(new Set(strY)).sort();

    if (this.labels.length <= 2) {
      const posLabel = this.labels[this.labels.length - 1] ?? '1';
      const ySigned = strY.map((lbl) => (lbl === posLabel ? 1 : -1));
      const { w, b } = this.fitBinary(X, ySigned);
      if (this.labels.length === 1) {
        this.weights = [w];
        this.biases = [b];
      } else {
        this.weights = [w.map((v) => -v), w];
        this.biases = [-b, b];
      }
      return;
    }

    this.weights = [];
    this.biases = [];
    for (const cls of this.labels) {
      const ySigned = strY.map((lbl) => (lbl === cls ? 1 : -1));
      const { w, b } = this.fitBinary(X, ySigned);
      this.weights.push(w);
      this.biases.push(b);
    }
  }

  predictProba(X: number[][]): { labels: string[]; probabilities: number[][] } {
    const probabilities = X.map((xi) => {
      if (this.labels.length === 1) return [1];
      if (this.labels.length === 2) {
        let score = this.biases[1];
        const w = this.weights[1];
        for (let j = 0; j < xi.length; j++) score += w[j] * xi[j];
        const p1 = 1 / (1 + Math.exp(-clamp(score, -20, 20)));
        return [1 - p1, p1];
      }
      const scores = this.weights.map((w, c) => {
        let s = this.biases[c];
        for (let j = 0; j < xi.length; j++) s += w[j] * xi[j];
        return s;
      });
      const maxS = Math.max(...scores);
      const exps = scores.map((s) => Math.exp(clamp(s - maxS, -20, 20)));
      const sum = exps.reduce((a, b) => a + b, 0) || 1;
      return exps.map((e) => e / sum);
    });
    return { labels: this.labels, probabilities };
  }

  predict(X: number[][]): string[] {
    const { labels, probabilities } = this.predictProba(X);
    return probabilities.map((probs) => {
      let best = 0;
      for (let i = 1; i < probs.length; i++) {
        if (probs[i] > probs[best]) best = i;
      }
      return labels[best];
    });
  }

  getFeatureImportance(featureNames: string[]): FeatureImportanceItem[] {
    const d = featureNames.length;
    const raw = new Array<number>(d).fill(0);
    for (let j = 0; j < d; j++) {
      let s = 0;
      for (const w of this.weights) s += Math.abs(w[j] ?? 0);
      raw[j] = s / Math.max(1, this.weights.length);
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

export class LinearSVRRegressor {
  private c: number;
  private epsilon: number;
  private maxIter: number;
  private weights: number[] = [];
  private bias = 0;

  constructor(params: { c?: number; epsilon?: number; maxIter?: number } = {}) {
    this.c = params.c ?? 1.0;
    this.epsilon = params.epsilon ?? 0.1;
    this.maxIter = params.maxIter ?? 250;
  }

  fit(X: number[][], y: number[]): void {
    const n = X.length;
    const d = X[0]?.length ?? 0;
    const w = new Array<number>(d).fill(0);
    // Center bias at target mean for fast convergence
    let yMean = 0;
    for (let i = 0; i < n; i++) yMean += y[i];
    yMean /= Math.max(1, n);
    let yStd = 0;
    for (let i = 0; i < n; i++) yStd += (y[i] - yMean) * (y[i] - yMean);
    yStd = Math.sqrt(yStd / Math.max(1, n)) || 1;

    let b = yMean;
    const epsScaled = this.epsilon * yStd;
    const lrBase = 0.05 * yStd;

    for (let epoch = 1; epoch <= this.maxIter; epoch++) {
      const lr = lrBase / (1 + 0.03 * epoch);
      const gradW = new Array<number>(d).fill(0);
      let gradB = 0;

      for (let i = 0; i < n; i++) {
        let pred = b;
        const xi = X[i];
        for (let j = 0; j < d; j++) pred += w[j] * xi[j];
        const diff = pred - y[i];
        if (Math.abs(diff) > epsScaled) {
          const sign = diff > 0 ? 1 : -1;
          gradB += sign;
          for (let j = 0; j < d; j++) {
            gradW[j] += sign * xi[j];
          }
        }
      }

      const reg = 1 / Math.max(0.05, this.c);
      b -= lr * (gradB / Math.max(1, n));
      for (let j = 0; j < d; j++) {
        w[j] -= lr * (gradW[j] / Math.max(1, n) + (reg / Math.max(1, n)) * w[j]);
      }
    }

    this.weights = w;
    this.bias = b;
  }

  predict(X: number[][]): number[] {
    return X.map((xi) => {
      let s = this.bias;
      for (let j = 0; j < xi.length; j++) s += (this.weights[j] ?? 0) * xi[j];
      return s;
    });
  }

  getFeatureImportance(featureNames: string[]): FeatureImportanceItem[] {
    const raw = featureNames.map((feature, j) => ({
      feature,
      importance: Math.abs(this.weights[j] ?? 0),
    }));
    const maxVal = Math.max(...raw.map((r) => r.importance), 1e-12);
    return raw
      .map((r) => ({
        feature: r.feature,
        importance: r.importance,
        normalized: r.importance / maxVal,
      }))
      .sort((a, b) => b.importance - a.importance);
  }
}
