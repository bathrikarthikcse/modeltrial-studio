import { FeatureImportanceItem } from '../../types';
import { solveLinearSystem } from '../../utils/math';

export class RidgeLinearRegressor {
  private l2: number;
  private degree: number;
  private weights: number[] = [];
  private bias = 0;
  private expandedNames: string[] = [];

  constructor(params: { l2?: number; degree?: number } = {}) {
    this.l2 = params.l2 ?? 0.001;
    this.degree = Math.max(1, Math.min(4, Math.round(params.degree ?? 1)));
  }

  private expandRow(xi: number[]): number[] {
    if (this.degree === 1) return xi;
    const out: number[] = [...xi];
    for (let deg = 2; deg <= this.degree; deg++) {
      for (let j = 0; j < xi.length; j++) {
        out.push(Math.pow(xi[j], deg));
      }
    }
    return out;
  }

  fit(X: number[][], y: number[], featureNames: string[] = []): void {
    const n = X.length;
    if (n === 0) throw new Error('Cannot fit regression on empty training set.');

    const expandedX = X.map((row) => this.expandRow(row));
    const p = expandedX[0]?.length ?? 0;

    // Build expanded feature names for importance inspection
    this.expandedNames = [...featureNames];
    if (this.degree > 1) {
      for (let deg = 2; deg <= this.degree; deg++) {
        for (const name of featureNames) {
          this.expandedNames.push(`${name}^${deg}`);
        }
      }
    }

    // Solve normal equations (X_aug^T X_aug + lambda * I_no_bias) w = X_aug^T y
    const dim = p + 1; // +1 for intercept at index 0
    const XtX: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
    const Xty: number[] = new Array<number>(dim).fill(0);

    for (let i = 0; i < n; i++) {
      const row = [1, ...expandedX[i]];
      const yi = y[i];
      for (let a = 0; a < dim; a++) {
        Xty[a] += row[a] * yi;
        for (let b = a; b < dim; b++) {
          XtX[a][b] += row[a] * row[b];
        }
      }
    }

    for (let a = 0; a < dim; a++) {
      for (let b = 0; b < a; b++) {
        XtX[a][b] = XtX[b][a];
      }
      if (a > 0) {
        XtX[a][a] += this.l2;
      }
    }

    const beta = solveLinearSystem(XtX, Xty);
    this.bias = beta[0] ?? 0;
    this.weights = beta.slice(1);
  }

  predict(X: number[][]): number[] {
    return X.map((xi) => {
      const exp = this.expandRow(xi);
      let sum = this.bias;
      for (let j = 0; j < exp.length; j++) {
        sum += (this.weights[j] ?? 0) * exp[j];
      }
      return sum;
    });
  }

  getFeatureImportance(featureNames: string[]): FeatureImportanceItem[] {
    const names = this.expandedNames.length === this.weights.length ? this.expandedNames : featureNames;
    const raw = names.map((feature, j) => ({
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
