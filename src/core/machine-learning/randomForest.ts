import { FeatureImportanceItem } from '../../types';
import { SeededPRNG } from '../../utils/prng';
import { DecisionTreeModel } from './decisionTree';

export class RandomForestModel {
  private mode: 'classification' | 'regression';
  private nEstimators: number;
  private maxDepth: number;
  private minSamplesSplit: number;
  private seed: number;
  private trees: DecisionTreeModel[] = [];
  private labels: string[] = [];
  private numFeatures = 0;

  constructor(params: {
    mode: 'classification' | 'regression';
    nEstimators?: number;
    maxDepth?: number;
    minSamplesSplit?: number;
    seed?: number;
  }) {
    this.mode = params.mode;
    this.nEstimators = Math.max(3, Math.min(120, params.nEstimators ?? 25));
    this.maxDepth = params.maxDepth ?? 6;
    this.minSamplesSplit = params.minSamplesSplit ?? 4;
    this.seed = params.seed ?? 42;
  }

  fit(X: number[][], y: (string | number)[]): void {
    const n = X.length;
    this.numFeatures = X[0]?.length ?? 0;
    const rng = new SeededPRNG(this.seed);
    this.trees = [];

    if (this.mode === 'classification') {
      this.labels = Array.from(new Set(y.map((v) => String(v)))).sort();
    }

    const maxFeatures =
      this.mode === 'classification'
        ? Math.max(1, Math.round(Math.sqrt(this.numFeatures)))
        : Math.max(1, Math.round(this.numFeatures / 3));

    for (let t = 0; t < this.nEstimators; t++) {
      const bootX: number[][] = [];
      const bootY: (string | number)[] = [];
      for (let i = 0; i < n; i++) {
        const idx = rng.nextInt(n);
        bootX.push(X[idx]);
        bootY.push(y[idx]);
      }

      const tree = new DecisionTreeModel({
        mode: this.mode,
        maxDepth: this.maxDepth,
        minSamplesSplit: this.minSamplesSplit,
        maxFeatures,
        seed: this.seed + t * 17 + 1,
      });
      tree.fit(bootX, bootY);
      this.trees.push(tree);
    }
  }

  predictProba(X: number[][]): { labels: string[]; probabilities: number[][] } {
    if (this.mode !== 'classification' || this.trees.length === 0) {
      throw new Error('RandomForestModel is not fitted for classification.');
    }
    const probabilities = X.map(() => new Array<number>(this.labels.length).fill(0));
    const labelMap = new Map<string, number>();
    this.labels.forEach((lbl, idx) => labelMap.set(lbl, idx));

    for (const tree of this.trees) {
      const { labels: treeLabels, probabilities: treeProbs } = tree.predictProba(X);
      for (let i = 0; i < X.length; i++) {
        for (let c = 0; c < treeLabels.length; c++) {
          const globalIdx = labelMap.get(treeLabels[c]);
          if (globalIdx !== undefined) {
            probabilities[i][globalIdx] += treeProbs[i][c];
          }
        }
      }
    }

    for (let i = 0; i < probabilities.length; i++) {
      const sum = probabilities[i].reduce((a, b) => a + b, 0) || 1;
      for (let c = 0; c < probabilities[i].length; c++) {
        probabilities[i][c] /= sum;
      }
    }

    return { labels: this.labels, probabilities };
  }

  predictClassification(X: number[][]): string[] {
    const { labels, probabilities } = this.predictProba(X);
    return probabilities.map((probs) => {
      let best = 0;
      for (let i = 1; i < probs.length; i++) {
        if (probs[i] > probs[best]) best = i;
      }
      return labels[best];
    });
  }

  predictRegression(X: number[][]): number[] {
    if (this.mode !== 'regression' || this.trees.length === 0) {
      throw new Error('RandomForestModel is not fitted for regression.');
    }
    const sums = new Array<number>(X.length).fill(0);
    for (const tree of this.trees) {
      const preds = tree.predictRegression(X);
      for (let i = 0; i < X.length; i++) {
        sums[i] += preds[i];
      }
    }
    return sums.map((s) => s / this.trees.length);
  }

  getFeatureImportance(featureNames: string[]): FeatureImportanceItem[] {
    const agg = new Array<number>(this.numFeatures).fill(0);
    for (const tree of this.trees) {
      const raw = tree.getRawImportances();
      for (let j = 0; j < this.numFeatures; j++) {
        agg[j] += raw[j] ?? 0;
      }
    }
    const total = agg.reduce((a, b) => a + b, 0) || 1;
    const maxVal = Math.max(...agg, 1e-12);
    return featureNames
      .map((feature, j) => ({
        feature,
        importance: (agg[j] ?? 0) / total,
        normalized: (agg[j] ?? 0) / maxVal,
      }))
      .sort((a, b) => b.importance - a.importance);
  }
}
