import {
  ColumnType,
  DataRow,
  FeatureEngineeringOperation,
} from '../../types';
import { isMissingValue, quantile, toNumeric } from '../../utils/math';

export interface FeatureTransformResult {
  rows: DataRow[];
  columns: string[];
  types: Record<string, ColumnType>;
  missingIntroduced: number;
}

function makeUniqueColName(desired: string, existing: string[]): string {
  const clean = desired.trim().replace(/\s+/g, '_') || 'engineered_feature';
  if (!existing.includes(clean)) return clean;
  let i = 2;
  while (existing.includes(`${clean}_${i}`)) i++;
  return `${clean}_${i}`;
}

export function applyFeatureEngineeringOperation(
  inputRows: DataRow[],
  inputColumns: string[],
  inputTypes: Record<string, ColumnType>,
  op: FeatureEngineeringOperation
): FeatureTransformResult {
  const rows = inputRows.map((r) => ({ ...r }));
  const columns = [...inputColumns];
  const types: Record<string, ColumnType> = { ...inputTypes };
  let missingIntroduced = 0;

  const colA = op.sourceColumns[0];
  const colB = op.sourceColumns[1];

  if (!colA || !columns.includes(colA)) {
    return { rows, columns, types, missingIntroduced: 0 };
  }

  if (op.type === 'polynomial_deg2') {
    const srcCols = op.sourceColumns.filter((c) => columns.includes(c) && types[c] === 'numeric').slice(0, 5);
    for (let i = 0; i < srcCols.length; i++) {
      const sqName = makeUniqueColName(`${srcCols[i]}_sq`, columns);
      columns.push(sqName);
      types[sqName] = 'numeric';
      for (const r of rows) {
        const v = toNumeric(r[srcCols[i]]);
        if (v === null) {
          r[sqName] = null;
          missingIntroduced++;
        } else {
          r[sqName] = Number((v * v).toFixed(6));
        }
      }
      for (let j = i + 1; j < srcCols.length; j++) {
        const interName = makeUniqueColName(`${srcCols[i]}_x_${srcCols[j]}`, columns);
        columns.push(interName);
        types[interName] = 'numeric';
        for (const r of rows) {
          const va = toNumeric(r[srcCols[i]]);
          const vb = toNumeric(r[srcCols[j]]);
          if (va === null || vb === null) {
            r[interName] = null;
            missingIntroduced++;
          } else {
            r[interName] = Number((va * vb).toFixed(6));
          }
        }
      }
    }
    return { rows, columns, types, missingIntroduced };
  }

  const outName = makeUniqueColName(op.outputName, columns);
  columns.push(outName);

  if (op.type === 'log1p' || op.type === 'square' || op.type === 'sqrt') {
    types[outName] = 'numeric';
    for (const r of rows) {
      const v = toNumeric(r[colA]);
      if (v === null) {
        r[outName] = null;
        missingIntroduced++;
        continue;
      }
      if (op.type === 'log1p') {
        if (v <= -1) {
          r[outName] = null;
          missingIntroduced++;
        } else {
          r[outName] = Number(Math.log1p(v).toFixed(6));
        }
      } else if (op.type === 'square') {
        r[outName] = Number((v * v).toFixed(6));
      } else if (op.type === 'sqrt') {
        if (v < 0) {
          r[outName] = null;
          missingIntroduced++;
        } else {
          r[outName] = Number(Math.sqrt(v).toFixed(6));
        }
      }
    }
    return { rows, columns, types, missingIntroduced };
  }

  if (
    op.type === 'interaction_multiply' ||
    op.type === 'interaction_ratio' ||
    op.type === 'interaction_diff' ||
    op.type === 'interaction_sum'
  ) {
    types[outName] = 'numeric';
    if (!colB || !columns.includes(colB)) {
      for (const r of rows) {
        r[outName] = null;
        missingIntroduced++;
      }
      return { rows, columns, types, missingIntroduced };
    }
    for (const r of rows) {
      const a = toNumeric(r[colA]);
      const b = toNumeric(r[colB]);
      if (a === null || b === null) {
        r[outName] = null;
        missingIntroduced++;
        continue;
      }
      if (op.type === 'interaction_multiply') {
        r[outName] = Number((a * b).toFixed(6));
      } else if (op.type === 'interaction_sum') {
        r[outName] = Number((a + b).toFixed(6));
      } else if (op.type === 'interaction_diff') {
        r[outName] = Number((a - b).toFixed(6));
      } else if (op.type === 'interaction_ratio') {
        if (Math.abs(b) < 1e-12) {
          r[outName] = null;
          missingIntroduced++;
        } else {
          r[outName] = Number((a / b).toFixed(6));
        }
      }
    }
    return { rows, columns, types, missingIntroduced };
  }

  if (op.type === 'binning_equal_width' || op.type === 'binning_quantile') {
    types[outName] = 'categorical';
    const numBins = Math.max(2, Math.min(12, op.bins ?? 4));
    const vals = rows
      .map((r) => toNumeric(r[colA]))
      .filter((v): v is number => v !== null);
    if (vals.length === 0) {
      for (const r of rows) {
        r[outName] = null;
        missingIntroduced++;
      }
      return { rows, columns, types, missingIntroduced };
    }

    const edges: number[] = [];
    if (op.type === 'binning_equal_width') {
      const mn = Math.min(...vals);
      const mx = Math.max(...vals);
      const step = (mx - mn) / numBins || 1;
      for (let i = 0; i <= numBins; i++) edges.push(mn + i * step);
    } else {
      const sorted = [...vals].sort((a, b) => a - b);
      for (let i = 0; i <= numBins; i++) edges.push(quantile(sorted, i / numBins));
    }

    for (const r of rows) {
      const v = toNumeric(r[colA]);
      if (v === null) {
        r[outName] = null;
        missingIntroduced++;
        continue;
      }
      let binIdx = numBins - 1;
      for (let b = 0; b < numBins; b++) {
        if (v <= edges[b + 1] || b === numBins - 1) {
          binIdx = b;
          break;
        }
      }
      r[outName] = `B${binIdx + 1}[${edges[binIdx].toFixed(1)}..${edges[binIdx + 1].toFixed(1)}]`;
    }
    return { rows, columns, types, missingIntroduced };
  }

  if (op.type === 'date_extract') {
    types[outName] = 'numeric';
    const part = op.datePart ?? 'month';
    for (const r of rows) {
      const raw = r[colA];
      if (isMissingValue(raw)) {
        r[outName] = null;
        missingIntroduced++;
        continue;
      }
      const d = new Date(String(raw));
      if (Number.isNaN(d.getTime())) {
        r[outName] = null;
        missingIntroduced++;
        continue;
      }
      if (part === 'year') r[outName] = d.getUTCFullYear();
      else if (part === 'month') r[outName] = d.getUTCMonth() + 1;
      else if (part === 'day') r[outName] = d.getUTCDate();
      else r[outName] = d.getUTCDay();
    }
    return { rows, columns, types, missingIntroduced };
  }

  if (op.type === 'rare_category_group') {
    types[outName] = 'categorical';
    const pctThreshold = Math.max(0.01, Math.min(0.4, (op.rareThresholdPct ?? 5) / 100));
    const counts = new Map<string, number>();
    let total = 0;
    for (const r of rows) {
      const v = r[colA];
      if (!isMissingValue(v)) {
        const s = String(v);
        counts.set(s, (counts.get(s) ?? 0) + 1);
        total++;
      }
    }
    for (const r of rows) {
      const v = r[colA];
      if (isMissingValue(v)) {
        r[outName] = null;
        missingIntroduced++;
      } else {
        const s = String(v);
        const freq = total > 0 ? (counts.get(s) ?? 0) / total : 0;
        r[outName] = freq < pctThreshold ? 'Other' : s;
      }
    }
    return { rows, columns, types, missingIntroduced };
  }

  return { rows, columns, types, missingIntroduced };
}
