export class KNNModel {
  private mode: 'classification' | 'regression';
  private k: number;
  private metric: 'euclidean' | 'manhattan';
  private weighted: boolean;
  private trainX: number[][] = [];
  private trainY: (string | number)[] = [];
  private labels: string[] = [];

  constructor(params: {
    mode: 'classification' | 'regression';
    k?: number;
    metric?: 'euclidean' | 'manhattan';
    weighted?: boolean;
  }) {
    this.mode = params.mode;
    this.k = Math.max(1, Math.round(params.k ?? 5));
    this.metric = params.metric ?? 'euclidean';
    this.weighted = params.weighted ?? true;
  }

  fit(X: number[][], y: (string | number)[]): void {
    this.trainX = X.map((row) => [...row]);
    this.trainY = [...y];
    if (this.mode === 'classification') {
      this.labels = Array.from(new Set(y.map((v) => String(v)))).sort();
    }
  }

  private distance(a: number[], b: number[]): number {
    let sum = 0;
    if (this.metric === 'manhattan') {
      for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
      return sum;
    }
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      sum += d * d;
    }
    return Math.sqrt(sum);
  }

  private getNeighbors(xi: number[]): Array<{ idx: number; dist: number }> {
    const kEff = Math.min(this.k, this.trainX.length);
    const dists = this.trainX.map((row, idx) => ({ idx, dist: this.distance(xi, row) }));
    dists.sort((a, b) => a.dist - b.dist);
    return dists.slice(0, kEff);
  }

  predictProba(X: number[][]): { labels: string[]; probabilities: number[][] } {
    if (this.mode !== 'classification') {
      throw new Error('KNNModel is not configured for classification.');
    }
    const labelMap = new Map<string, number>();
    this.labels.forEach((lbl, idx) => labelMap.set(lbl, idx));

    const probabilities = X.map((xi) => {
      const neighbors = this.getNeighbors(xi);
      const weights = new Array<number>(this.labels.length).fill(0);
      for (const nb of neighbors) {
        const clsIdx = labelMap.get(String(this.trainY[nb.idx]));
        if (clsIdx !== undefined) {
          const w = this.weighted ? 1 / (nb.dist + 1e-6) : 1;
          weights[clsIdx] += w;
        }
      }
      const total = weights.reduce((a, b) => a + b, 0) || 1;
      return weights.map((w) => w / total);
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
    if (this.mode !== 'regression') {
      throw new Error('KNNModel is not configured for regression.');
    }
    return X.map((xi) => {
      const neighbors = this.getNeighbors(xi);
      let num = 0;
      let den = 0;
      for (const nb of neighbors) {
        const w = this.weighted ? 1 / (nb.dist + 1e-6) : 1;
        num += w * Number(this.trainY[nb.idx]);
        den += w;
      }
      return den > 0 ? num / den : 0;
    });
  }
}
