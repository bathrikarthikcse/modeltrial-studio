export class GaussianNaiveBayes {
  private varSmoothing: number;
  private labels: string[] = [];
  private priors: number[] = [];
  private means: number[][] = [];
  private vars: number[][] = [];

  constructor(params: { varSmoothing?: number } = {}) {
    this.varSmoothing = params.varSmoothing ?? 1e-6;
  }

  fit(X: number[][], y: string[]): void {
    const n = X.length;
    const d = X[0]?.length ?? 0;
    const strY = y.map((v) => String(v));
    this.labels = Array.from(new Set(strY)).sort();

    // Compute global variance max for smoothing
    let maxGlobalVar = 1e-9;
    for (let j = 0; j < d; j++) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += X[i][j];
      const m = sum / Math.max(1, n);
      let vSum = 0;
      for (let i = 0; i < n; i++) {
        const diff = X[i][j] - m;
        vSum += diff * diff;
      }
      const v = vSum / Math.max(1, n);
      if (v > maxGlobalVar) maxGlobalVar = v;
    }
    const eps = this.varSmoothing * maxGlobalVar + 1e-9;

    this.priors = [];
    this.means = [];
    this.vars = [];

    for (const cls of this.labels) {
      const classRows = X.filter((_, idx) => strY[idx] === cls);
      const count = classRows.length;
      this.priors.push(count / Math.max(1, n));

      const clsMean = new Array<number>(d).fill(0);
      const clsVar = new Array<number>(d).fill(eps);

      for (let j = 0; j < d; j++) {
        let sum = 0;
        for (const r of classRows) sum += r[j];
        const m = sum / Math.max(1, count);
        clsMean[j] = m;

        let vSum = 0;
        for (const r of classRows) {
          const diff = r[j] - m;
          vSum += diff * diff;
        }
        clsVar[j] = vSum / Math.max(1, count) + eps;
      }

      this.means.push(clsMean);
      this.vars.push(clsVar);
    }
  }

  predictProba(X: number[][]): { labels: string[]; probabilities: number[][] } {
    const probabilities = X.map((xi) => {
      const logPosts = this.labels.map((_, c) => {
        let logProb = Math.log(Math.max(1e-12, this.priors[c]));
        const m = this.means[c];
        const v = this.vars[c];
        for (let j = 0; j < xi.length; j++) {
          const varJ = v[j];
          const diff = xi[j] - m[j];
          logProb += -0.5 * Math.log(2 * Math.PI * varJ) - (diff * diff) / (2 * varJ);
        }
        return logProb;
      });

      const maxLog = Math.max(...logPosts);
      const exps = logPosts.map((lp) => Math.exp(lp - maxLog));
      const sumExp = exps.reduce((a, b) => a + b, 0) || 1;
      return exps.map((e) => e / sumExp);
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
}
