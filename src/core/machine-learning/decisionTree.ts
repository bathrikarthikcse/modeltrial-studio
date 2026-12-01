import { FeatureImportanceItem } from '../../types';
import { SeededPRNG } from '../../utils/prng';

interface TreeNode {
  isLeaf: boolean;
  featureIndex?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
  classProbs?: number[];
  predictedClassIndex?: number;
  predictedValue?: number;
}

function giniImpurity(counts: number[], total: number): number {
  if (total === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < counts.length; i++) {
    const p = counts[i] / total;
    sumSq += p * p;
  }
  return 1 - sumSq;
}

export class DecisionTreeModel {
  private mode: 'classification' | 'regression';
  private maxDepth: number;
  private minSamplesSplit: number;
  private maxFeatures?: number;
  private rng: SeededPRNG;
  private root: TreeNode | null = null;
  private labels: string[] = [];
  private importances: number[] = [];

  constructor(params: {
    mode: 'classification' | 'regression';
    maxDepth?: number;
    minSamplesSplit?: number;
    maxFeatures?: number;
    seed?: number;
  }) {
    this.mode = params.mode;
    this.maxDepth = Math.max(1, params.maxDepth ?? 6);
    this.minSamplesSplit = Math.max(2, params.minSamplesSplit ?? 4);
    this.maxFeatures = params.maxFeatures;
    this.rng = new SeededPRNG(params.seed ?? 42);
  }

  fit(X: number[][], y: (string | number)[]): void {
    const numFeatures = X[0]?.length ?? 0;
    this.importances = new Array<number>(numFeatures).fill(0);

    if (this.mode === 'classification') {
      const strY = y.map((v) => String(v));
      this.labels = Array.from(new Set(strY)).sort();
      const labelIdxMap = new Map<string, number>();
      this.labels.forEach((lbl, idx) => labelIdxMap.set(lbl, idx));
      const yIdx = strY.map((lbl) => labelIdxMap.get(lbl) ?? 0);
      const indices = Array.from({ length: X.length }, (_, i) => i);
      this.root = this.buildClassificationTree(X, yIdx, indices, 0, X.length);
    } else {
      const yNum = y.map((v) => Number(v));
      const indices = Array.from({ length: X.length }, (_, i) => i);
      this.root = this.buildRegressionTree(X, yNum, indices, 0, X.length);
    }
  }

  private selectCandidateFeatures(totalFeatures: number): number[] {
    const all = Array.from({ length: totalFeatures }, (_, i) => i);
    if (!this.maxFeatures || this.maxFeatures >= totalFeatures) return all;
    return this.rng.shuffle(all).slice(0, this.maxFeatures);
  }

  private buildClassificationTree(
    X: number[][],
    y: number[],
    indices: number[],
    depth: number,
    totalSamples: number
  ): TreeNode {
    const numClasses = this.labels.length;
    const counts = new Array<number>(numClasses).fill(0);
    for (const idx of indices) counts[y[idx]]++;

    let bestClass = 0;
    for (let c = 1; c < numClasses; c++) {
      if (counts[c] > counts[bestClass]) bestClass = c;
    }
    const probs = counts.map((c) => c / Math.max(1, indices.length));
    const parentGini = giniImpurity(counts, indices.length);

    if (
      depth >= this.maxDepth ||
      indices.length < this.minSamplesSplit ||
      parentGini === 0
    ) {
      return { isLeaf: true, classProbs: probs, predictedClassIndex: bestClass };
    }

    const numFeatures = X[0]?.length ?? 0;
    const candidateFeatures = this.selectCandidateFeatures(numFeatures);
    let bestGain = 1e-9;
    let bestFeat = -1;
    let bestThreshold = 0;
    let bestLeft: number[] = [];
    let bestRight: number[] = [];

    for (const f of candidateFeatures) {
      const pairs = indices.map((idx) => ({ val: X[idx][f], cls: y[idx], idx }));
      pairs.sort((a, b) => a.val - b.val);

      const leftCounts = new Array<number>(numClasses).fill(0);
      const rightCounts = [...counts];
      let leftN = 0;
      let rightN = indices.length;

      for (let i = 0; i < pairs.length - 1; i++) {
        const cls = pairs[i].cls;
        leftCounts[cls]++;
        rightCounts[cls]--;
        leftN++;
        rightN--;

        if (pairs[i].val === pairs[i + 1].val) continue;

        const gLeft = giniImpurity(leftCounts, leftN);
        const gRight = giniImpurity(rightCounts, rightN);
        const weightedGini = (leftN / indices.length) * gLeft + (rightN / indices.length) * gRight;
        const gain = parentGini - weightedGini;

        if (gain > bestGain) {
          bestGain = gain;
          bestFeat = f;
          bestThreshold = (pairs[i].val + pairs[i + 1].val) / 2;
        }
      }
    }

    if (bestFeat === -1) {
      return { isLeaf: true, classProbs: probs, predictedClassIndex: bestClass };
    }

    bestLeft = [];
    bestRight = [];
    for (const idx of indices) {
      if (X[idx][bestFeat] <= bestThreshold) bestLeft.push(idx);
      else bestRight.push(idx);
    }

    if (bestLeft.length === 0 || bestRight.length === 0) {
      return { isLeaf: true, classProbs: probs, predictedClassIndex: bestClass };
    }

    this.importances[bestFeat] += (indices.length / Math.max(1, totalSamples)) * bestGain;

    return {
      isLeaf: false,
      featureIndex: bestFeat,
      threshold: bestThreshold,
      left: this.buildClassificationTree(X, y, bestLeft, depth + 1, totalSamples),
      right: this.buildClassificationTree(X, y, bestRight, depth + 1, totalSamples),
    };
  }

  private buildRegressionTree(
    X: number[][],
    y: number[],
    indices: number[],
    depth: number,
    totalSamples: number
  ): TreeNode {
    let sum = 0;
    let sumSq = 0;
    for (const idx of indices) {
      const v = y[idx];
      sum += v;
      sumSq += v * v;
    }
    const n = indices.length;
    const meanVal = sum / Math.max(1, n);
    const parentVar = Math.max(0, sumSq / Math.max(1, n) - meanVal * meanVal);

    if (depth >= this.maxDepth || n < this.minSamplesSplit || parentVar < 1e-12) {
      return { isLeaf: true, predictedValue: meanVal };
    }

    const numFeatures = X[0]?.length ?? 0;
    const candidateFeatures = this.selectCandidateFeatures(numFeatures);
    let bestGain = 1e-9;
    let bestFeat = -1;
    let bestThreshold = 0;

    for (const f of candidateFeatures) {
      const pairs = indices.map((idx) => ({ val: X[idx][f], yVal: y[idx], idx }));
      pairs.sort((a, b) => a.val - b.val);

      let leftSum = 0;
      let leftSq = 0;
      let leftN = 0;
      let rightSum = sum;
      let rightSq = sumSq;
      let rightN = n;

      for (let i = 0; i < pairs.length - 1; i++) {
        const yv = pairs[i].yVal;
        leftSum += yv;
        leftSq += yv * yv;
        leftN++;
        rightSum -= yv;
        rightSq -= yv * yv;
        rightN--;

        if (pairs[i].val === pairs[i + 1].val) continue;

        const leftMean = leftSum / leftN;
        const rightMean = rightSum / rightN;
        const leftVar = Math.max(0, leftSq / leftN - leftMean * leftMean);
        const rightVar = Math.max(0, rightSq / rightN - rightMean * rightMean);
        const weightedVar = (leftN / n) * leftVar + (rightN / n) * rightVar;
        const gain = parentVar - weightedVar;

        if (gain > bestGain) {
          bestGain = gain;
          bestFeat = f;
          bestThreshold = (pairs[i].val + pairs[i + 1].val) / 2;
        }
      }
    }

    if (bestFeat === -1) {
      return { isLeaf: true, predictedValue: meanVal };
    }

    const leftIdx: number[] = [];
    const rightIdx: number[] = [];
    for (const idx of indices) {
      if (X[idx][bestFeat] <= bestThreshold) leftIdx.push(idx);
      else rightIdx.push(idx);
    }

    if (leftIdx.length === 0 || rightIdx.length === 0) {
      return { isLeaf: true, predictedValue: meanVal };
    }

    this.importances[bestFeat] += (n / Math.max(1, totalSamples)) * bestGain;

    return {
      isLeaf: false,
      featureIndex: bestFeat,
      threshold: bestThreshold,
      left: this.buildRegressionTree(X, y, leftIdx, depth + 1, totalSamples),
      right: this.buildRegressionTree(X, y, rightIdx, depth + 1, totalSamples),
    };
  }

  private traverse(node: TreeNode, xi: number[]): TreeNode {
    let curr = node;
    while (!curr.isLeaf && curr.featureIndex !== undefined && curr.threshold !== undefined) {
      curr = xi[curr.featureIndex] <= curr.threshold ? curr.left! : curr.right!;
    }
    return curr;
  }

  predictProba(X: number[][]): { labels: string[]; probabilities: number[][] } {
    if (!this.root || this.mode !== 'classification') {
      throw new Error('DecisionTreeModel is not fitted for classification.');
    }
    const probabilities = X.map((xi) => {
      const leaf = this.traverse(this.root!, xi);
      return leaf.classProbs ?? new Array<number>(this.labels.length).fill(0);
    });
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
    if (!this.root || this.mode !== 'regression') {
      throw new Error('DecisionTreeModel is not fitted for regression.');
    }
    return X.map((xi) => this.traverse(this.root!, xi).predictedValue ?? 0);
  }

  getRawImportances(): number[] {
    return this.importances;
  }

  getFeatureImportance(featureNames: string[]): FeatureImportanceItem[] {
    const total = this.importances.reduce((a, b) => a + b, 0) || 1;
    const maxVal = Math.max(...this.importances, 1e-12);
    return featureNames
      .map((feature, j) => ({
        feature,
        importance: (this.importances[j] ?? 0) / total,
        normalized: (this.importances[j] ?? 0) / maxVal,
      }))
      .sort((a, b) => b.importance - a.importance);
  }
}
