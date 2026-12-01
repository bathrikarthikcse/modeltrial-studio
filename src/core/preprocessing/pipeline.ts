import {
  ColumnType,
  DataRow,
  Dataset,
  FeatureEngineeringOperation,
  PreprocessingOperation,
} from '../../types';
import {
  isMissingValue,
  mean,
  median,
  modeValue,
  quantile,
  stdDev,
  toNumeric,
} from '../../utils/math';
import { buildDataset } from '../dataset/profiler';
import { applyFeatureEngineeringOperation } from '../feature-engineering/transforms';

export interface FittedStep {
  op: PreprocessingOperation;
  // Imputation parameters fitted on train
  imputeValue?: string | number | boolean | null;
  // Outlier fences fitted on train
  lowerFence?: number;
  upperFence?: number;
  // Encoding maps fitted on train
  categoryToInt?: Record<string, number>;
  oneHotCategories?: string[];
  // Scaling parameters fitted on train
  scaleParams?: Record<string, { center: number; scale: number }>;
}

export interface FittedPipeline {
  steps: FittedStep[];
  outputColumns: string[];
  outputTypes: Record<string, ColumnType>;
}

function cloneRows(rows: DataRow[]): DataRow[] {
  return rows.map((r) => ({ ...r }));
}

function removeDuplicateRows(rows: DataRow[], columns: string[]): DataRow[] {
  const seen = new Set<string>();
  const out: DataRow[] = [];
  for (const row of rows) {
    const sig = columns.map((c) => (row[c] === null || row[c] === undefined ? '∅' : String(row[c]))).join('\u0001');
    if (!seen.has(sig)) {
      seen.add(sig);
      out.push(row);
    }
  }
  return out;
}

/**
 * Fits preprocessing transformations strictly on training rows to prevent data leakage,
 * then applies the exact fitted parameters to transform either training or evaluation rows.
 */
export function fitPreprocessingPipeline(
  rawTrainRows: DataRow[],
  initialColumns: string[],
  initialTypes: Record<string, ColumnType>,
  ops: PreprocessingOperation[],
  targetColumn?: string
): { pipeline: FittedPipeline; transformedTrainRows: DataRow[] } {
  let rows = cloneRows(rawTrainRows);
  let columns = [...initialColumns];
  const types: Record<string, ColumnType> = { ...initialTypes };
  const fittedSteps: FittedStep[] = [];

  for (const op of ops) {
    if (op.type === 'duplicates') {
      rows = removeDuplicateRows(rows, columns);
      fittedSteps.push({ op });
      continue;
    }

    if (op.type === 'column_drop') {
      const toDrop = new Set(op.columns.filter((c) => c !== targetColumn));
      columns = columns.filter((c) => !toDrop.has(c));
      for (const r of rows) {
        for (const c of toDrop) delete r[c];
      }
      fittedSteps.push({ op });
      continue;
    }

    if (op.type === 'column_rename') {
      const idx = columns.indexOf(op.column);
      if (idx !== -1 && op.newName && !columns.includes(op.newName)) {
        columns[idx] = op.newName;
        types[op.newName] = types[op.column];
        delete types[op.column];
        for (const r of rows) {
          r[op.newName] = r[op.column];
          delete r[op.column];
        }
      }
      fittedSteps.push({ op });
      continue;
    }

    if (op.type === 'column_reorder') {
      const valid = op.order.filter((c) => columns.includes(c));
      const remaining = columns.filter((c) => !valid.includes(c));
      columns = [...valid, ...remaining];
      fittedSteps.push({ op });
      continue;
    }

    if (op.type === 'column_cast') {
      if (columns.includes(op.column)) {
        types[op.column] = op.targetType;
        for (const r of rows) {
          const val = r[op.column];
          if (isMissingValue(val)) {
            r[op.column] = null;
          } else if (op.targetType === 'numeric') {
            r[op.column] = toNumeric(val);
          } else if (op.targetType === 'boolean') {
            const s = String(val).trim().toLowerCase();
            r[op.column] = ['true', 'yes', '1', 'y', 't'].includes(s);
          } else {
            r[op.column] = String(val);
          }
        }
      }
      fittedSteps.push({ op });
      continue;
    }

    if (op.type === 'missing') {
      if (!columns.includes(op.column)) continue;
      if (op.strategy === 'drop_column') {
        if (op.column !== targetColumn) {
          columns = columns.filter((c) => c !== op.column);
          for (const r of rows) delete r[op.column];
        }
        fittedSteps.push({ op });
        continue;
      }
      if (op.strategy === 'drop_rows') {
        rows = rows.filter((r) => !isMissingValue(r[op.column]));
        fittedSteps.push({ op });
        continue;
      }

      let imputeVal: string | number | boolean | null = null;
      if (op.strategy === 'mean' || op.strategy === 'median') {
        const nums = rows
          .map((r) => toNumeric(r[op.column]))
          .filter((v): v is number => v !== null);
        imputeVal =
          nums.length > 0
            ? op.strategy === 'mean'
              ? mean(nums)
              : median(nums)
            : 0;
      } else if (op.strategy === 'mode') {
        const vals = rows
          .map((r) => r[op.column])
          .filter((v): v is string | number | boolean => !isMissingValue(v));
        imputeVal = modeValue(vals);
      } else if (op.strategy === 'constant') {
        if (types[op.column] === 'numeric') {
          imputeVal = toNumeric(op.constantValue) ?? 0;
        } else {
          imputeVal = op.constantValue ?? 'Unknown';
        }
      }

      for (const r of rows) {
        if (isMissingValue(r[op.column])) {
          r[op.column] = imputeVal;
        }
      }
      fittedSteps.push({ op, imputeValue: imputeVal });
      continue;
    }

    if (op.type === 'outliers') {
      if (!columns.includes(op.column) || types[op.column] !== 'numeric') continue;
      const nums = rows
        .map((r) => toNumeric(r[op.column]))
        .filter((v): v is number => v !== null);
      if (nums.length < 4) continue;

      let lower = -Infinity;
      let upper = Infinity;
      if (op.method === 'iqr') {
        const sorted = [...nums].sort((a, b) => a - b);
        const q1 = quantile(sorted, 0.25);
        const q3 = quantile(sorted, 0.75);
        const iqr = q3 - q1;
        lower = q1 - op.threshold * iqr;
        upper = q3 + op.threshold * iqr;
      } else {
        const m = mean(nums);
        const s = stdDev(nums, m);
        if (s > 0) {
          lower = m - op.threshold * s;
          upper = m + op.threshold * s;
        }
      }

      if (op.action === 'remove') {
        rows = rows.filter((r) => {
          const n = toNumeric(r[op.column]);
          return n === null || (n >= lower && n <= upper);
        });
      } else {
        for (const r of rows) {
          const n = toNumeric(r[op.column]);
          if (n !== null) {
            if (n < lower) r[op.column] = lower;
            else if (n > upper) r[op.column] = upper;
          }
        }
      }
      fittedSteps.push({ op, lowerFence: lower, upperFence: upper });
      continue;
    }

    if (op.type === 'encoding') {
      if (!columns.includes(op.column) || op.column === targetColumn) continue;
      const distinct = Array.from(
        new Set(
          rows
            .map((r) => r[op.column])
            .filter((v) => !isMissingValue(v))
            .map((v) => String(v))
        )
      ).sort();

      if (op.strategy === 'label' || op.strategy === 'ordinal') {
        const order =
          op.strategy === 'ordinal' && op.ordinalOrder && op.ordinalOrder.length > 0
            ? [...op.ordinalOrder, ...distinct.filter((d) => !op.ordinalOrder!.includes(d))]
            : distinct;
        const map: Record<string, number> = {};
        order.forEach((cat, idx) => {
          map[cat] = idx;
        });
        for (const r of rows) {
          const val = r[op.column];
          r[op.column] = isMissingValue(val) ? null : (map[String(val)] ?? -1);
        }
        types[op.column] = 'numeric';
        fittedSteps.push({ op, categoryToInt: map });
      } else if (op.strategy === 'onehot') {
        const limitedCats = distinct.slice(0, 25); // guard explosion
        const colIdx = columns.indexOf(op.column);
        const newCols = limitedCats.map((cat) => `${op.column}__${cat}`);
        columns.splice(colIdx, 1, ...newCols);
        delete types[op.column];
        for (const nc of newCols) types[nc] = 'numeric';

        for (const r of rows) {
          const rawVal = r[op.column];
          const strVal = isMissingValue(rawVal) ? null : String(rawVal);
          delete r[op.column];
          limitedCats.forEach((cat, idx) => {
            r[newCols[idx]] = strVal === cat ? 1 : 0;
          });
        }
        fittedSteps.push({ op, oneHotCategories: limitedCats });
      }
      continue;
    }

    if (op.type === 'scaling') {
      const scaleParams: Record<string, { center: number; scale: number }> = {};
      for (const col of op.columns) {
        if (!columns.includes(col) || col === targetColumn || types[col] !== 'numeric') continue;
        const nums = rows
          .map((r) => toNumeric(r[col]))
          .filter((v): v is number => v !== null);
        if (nums.length === 0) continue;

        let center = 0;
        let scale = 1;
        if (op.strategy === 'standard') {
          center = mean(nums);
          scale = stdDev(nums, center) || 1;
        } else if (op.strategy === 'minmax') {
          const mn = Math.min(...nums);
          const mx = Math.max(...nums);
          center = mn;
          scale = mx - mn || 1;
        } else if (op.strategy === 'robust') {
          const sorted = [...nums].sort((a, b) => a - b);
          center = quantile(sorted, 0.5);
          const q1 = quantile(sorted, 0.25);
          const q3 = quantile(sorted, 0.75);
          scale = q3 - q1 || 1;
        }

        scaleParams[col] = { center, scale };
        for (const r of rows) {
          const n = toNumeric(r[col]);
          if (n !== null) {
            r[col] = (n - center) / scale;
          }
        }
      }
      fittedSteps.push({ op, scaleParams });
    }
  }

  return {
    pipeline: {
      steps: fittedSteps,
      outputColumns: columns,
      outputTypes: types,
    },
    transformedTrainRows: rows,
  };
}

/**
 * Applies a previously fitted preprocessing pipeline to unseen validation or test rows.
 * Note: row-removal operations (drop_rows, duplicates, outlier row removal) are NOT applied
 * blindly to test data when evaluating predictions unless explicitly filtered beforehand,
 * preserving test-set alignment; imputation/capping/encoding/scaling use train-fitted params.
 */
export function transformRowsWithPipeline(
  rawRows: DataRow[],
  pipeline: FittedPipeline
): DataRow[] {
  let rows = cloneRows(rawRows);

  for (const step of pipeline.steps) {
    const op = step.op;

    if (op.type === 'duplicates') {
      continue;
    }

    if (op.type === 'column_drop') {
      const toDrop = new Set(op.columns);
      for (const r of rows) {
        for (const c of toDrop) delete r[c];
      }
      continue;
    }

    if (op.type === 'column_rename') {
      for (const r of rows) {
        if (op.column in r) {
          r[op.newName] = r[op.column];
          delete r[op.column];
        }
      }
      continue;
    }

    if (op.type === 'column_cast') {
      for (const r of rows) {
        const val = r[op.column];
        if (isMissingValue(val)) {
          r[op.column] = null;
        } else if (op.targetType === 'numeric') {
          r[op.column] = toNumeric(val);
        } else if (op.targetType === 'boolean') {
          const s = String(val).trim().toLowerCase();
          r[op.column] = ['true', 'yes', '1', 'y', 't'].includes(s);
        } else {
          r[op.column] = String(val);
        }
      }
      continue;
    }

    if (op.type === 'missing') {
      if (op.strategy === 'drop_column') {
        for (const r of rows) delete r[op.column];
        continue;
      }
      if (op.strategy === 'drop_rows') {
        // Keep test rows aligned or impute fallback? In ML evaluation, keep rows unless target missing;
        // if feature missing after drop_rows training, leave null for model imputer guard
        continue;
      }
      for (const r of rows) {
        if (isMissingValue(r[op.column])) {
          r[op.column] = step.imputeValue ?? null;
        }
      }
      continue;
    }

    if (op.type === 'outliers') {
      if (op.action === 'cap' && step.lowerFence !== undefined && step.upperFence !== undefined) {
        for (const r of rows) {
          const n = toNumeric(r[op.column]);
          if (n !== null) {
            if (n < step.lowerFence) r[op.column] = step.lowerFence;
            else if (n > step.upperFence) r[op.column] = step.upperFence;
          }
        }
      }
      continue;
    }

    if (op.type === 'encoding') {
      if (step.categoryToInt) {
        for (const r of rows) {
          const val = r[op.column];
          r[op.column] = isMissingValue(val) ? null : (step.categoryToInt[String(val)] ?? -1);
        }
      } else if (step.oneHotCategories) {
        for (const r of rows) {
          const rawVal = r[op.column];
          const strVal = isMissingValue(rawVal) ? null : String(rawVal);
          delete r[op.column];
          for (const cat of step.oneHotCategories) {
            r[`${op.column}__${cat}`] = strVal === cat ? 1 : 0;
          }
        }
      }
      continue;
    }

    if (op.type === 'scaling' && step.scaleParams) {
      for (const [col, { center, scale }] of Object.entries(step.scaleParams)) {
        for (const r of rows) {
          const n = toNumeric(r[col]);
          if (n !== null) {
            r[col] = (n - center) / scale;
          }
        }
      }
    }
  }

  return rows;
}

/**
 * Computes a derived Dataset for interactive UI inspection (Preprocessing Studio / Visualization / Feature Lab)
 * while keeping the original dataset completely untouched.
 */
export function applyAllTransformationsForView(
  originalDataset: Dataset,
  preprocessingOps: PreprocessingOperation[],
  featureOps: FeatureEngineeringOperation[],
  targetColumn?: string
): Dataset {
  if (preprocessingOps.length === 0 && featureOps.length === 0) {
    return originalDataset;
  }

  const { pipeline, transformedTrainRows } = fitPreprocessingPipeline(
    originalDataset.rows,
    originalDataset.columns,
    originalDataset.columnTypes,
    preprocessingOps,
    targetColumn
  );

  let columns = [...pipeline.outputColumns];
  let rows = transformedTrainRows;
  const forcedTypes: Record<string, ColumnType> = { ...pipeline.outputTypes };

  for (const fop of featureOps) {
    const res = applyFeatureEngineeringOperation(rows, columns, forcedTypes, fop);
    rows = res.rows;
    columns = res.columns;
    Object.assign(forcedTypes, res.types);
  }

  return buildDataset({
    id: originalDataset.id,
    name: originalDataset.name,
    sourceType: originalDataset.sourceType,
    fileSizeBytes: originalDataset.fileSizeBytes,
    columns,
    rawRows: rows,
    sheetNames: originalDataset.sheetNames,
    activeSheet: originalDataset.activeSheet,
    forcedTypes,
    targetColumn,
  });
}
