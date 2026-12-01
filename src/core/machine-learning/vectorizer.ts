import { ColumnType, DataRow } from '../../types';
import { isMissingValue, mean, median, stdDev, toNumeric } from '../../utils/math';

export interface VectorizerColumnSpec {
  sourceCol: string;
  kind: 'numeric' | 'categorical';
  imputeMedian?: number;
  mean?: number;
  std?: number;
  categories?: string[];
  outputNames: string[];
}

export class FeatureVectorizer {
  private specs: VectorizerColumnSpec[] = [];
  public outputNames: string[] = [];
  private standardizeNumeric: boolean;

  constructor(standardizeNumeric = true) {
    this.standardizeNumeric = standardizeNumeric;
  }

  fit(rows: DataRow[], featureColumns: string[], columnTypes: Record<string, ColumnType>): void {
    this.specs = [];
    this.outputNames = [];

    for (const col of featureColumns) {
      const colType = columnTypes[col] ?? 'categorical';
      if (colType === 'numeric') {
        const nums = rows
          .map((r) => toNumeric(r[col]))
          .filter((v): v is number => v !== null);
        const med = nums.length > 0 ? median(nums) : 0;
        const filled = rows.map((r) => toNumeric(r[col]) ?? med);
        const m = mean(filled);
        const s = stdDev(filled, m) || 1;
        this.specs.push({
          sourceCol: col,
          kind: 'numeric',
          imputeMedian: med,
          mean: m,
          std: s,
          outputNames: [col],
        });
        this.outputNames.push(col);
      } else {
        const counts = new Map<string, number>();
        for (const r of rows) {
          const val = r[col];
          if (!isMissingValue(val)) {
            const key = String(val);
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }
        const topCats = Array.from(counts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 15)
          .map(([k]) => k);
        const cats = topCats.length > 0 ? topCats : ['__missing__'];
        const outNames = cats.map((c) => `${col}=${c}`);
        this.specs.push({
          sourceCol: col,
          kind: 'categorical',
          categories: cats,
          outputNames: outNames,
        });
        this.outputNames.push(...outNames);
      }
    }
  }

  transformRow(row: DataRow): number[] {
    const vec: number[] = [];
    for (const spec of this.specs) {
      if (spec.kind === 'numeric') {
        const raw = toNumeric(row[spec.sourceCol]);
        const val = raw !== null ? raw : (spec.imputeMedian ?? 0);
        if (this.standardizeNumeric) {
          vec.push((val - (spec.mean ?? 0)) / (spec.std ?? 1));
        } else {
          vec.push(val);
        }
      } else {
        const raw = row[spec.sourceCol];
        const key = isMissingValue(raw) ? null : String(raw);
        for (const cat of spec.categories ?? []) {
          vec.push(key === cat ? 1 : 0);
        }
      }
    }
    return vec;
  }

  transform(rows: DataRow[]): number[][] {
    return rows.map((r) => this.transformRow(r));
  }
}
