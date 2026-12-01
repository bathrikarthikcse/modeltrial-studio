import {
  ColumnProfile,
  ColumnType,
  DataRow,
  DataValue,
  Dataset,
  DatasetQualitySummary,
  ProblemType,
} from '../../types';
import {
  isMissingValue,
  mean,
  pearsonCorrelation,
  quantile,
  stdDev,
  toNumeric,
} from '../../utils/math';
import { computeDatasetFingerprint, createId } from '../../utils/prng';

const BOOLEAN_TRUE = new Set(['true', 'yes', 'y', '1', 't']);
const BOOLEAN_FALSE = new Set(['false', 'no', 'n', '0', 'f']);

function looksLikeDateString(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length < 6 || /^\d+(\.\d+)?$/.test(trimmed)) return false;
  // ISO-like or common slash/dash date patterns
  if (!/[-/]/.test(trimmed) && !/[A-Za-z]{3}/.test(trimmed)) return false;
  const parsed = Date.parse(trimmed);
  return !Number.isNaN(parsed);
}

export function inferColumnType(values: DataValue[]): ColumnType {
  const nonMissing = values.filter((v) => !isMissingValue(v));
  if (nonMissing.length === 0) return 'categorical';

  let numericCount = 0;
  let boolCount = 0;
  let dateCount = 0;

  for (const v of nonMissing) {
    if (typeof v === 'boolean') {
      boolCount++;
      continue;
    }
    const str = String(v).trim().toLowerCase();
    if (BOOLEAN_TRUE.has(str) || BOOLEAN_FALSE.has(str)) {
      boolCount++;
    }
    if (toNumeric(v) !== null) {
      numericCount++;
    } else if (looksLikeDateString(String(v))) {
      dateCount++;
    }
  }

  const total = nonMissing.length;
  // Pure boolean strings/booleans (excluding purely 0/1 unless all are boolean)
  const onlyExplicitBools = nonMissing.every(
    (v) =>
      typeof v === 'boolean' ||
      ['true', 'false', 'yes', 'no'].includes(String(v).trim().toLowerCase())
  );
  if (onlyExplicitBools && boolCount === total) return 'boolean';
  if (numericCount / total >= 0.85) return 'numeric';
  if (dateCount / total >= 0.8) return 'date';
  return 'categorical';
}

export function normalizeCellValue(raw: unknown, type: ColumnType): DataValue {
  if (isMissingValue(raw)) return null;
  if (type === 'numeric') {
    const n = toNumeric(raw);
    return n !== null ? n : null;
  }
  if (type === 'boolean') {
    if (typeof raw === 'boolean') return raw;
    const s = String(raw).trim().toLowerCase();
    if (BOOLEAN_TRUE.has(s)) return true;
    if (BOOLEAN_FALSE.has(s)) return false;
    return null;
  }
  return String(raw).trim();
}

export function profileColumn(
  name: string,
  rows: DataRow[],
  forcedType?: ColumnType
): ColumnProfile {
  const rawValues = rows.map((r) => (r[name] === undefined ? null : r[name]));
  const inferredType = forcedType ?? inferColumnType(rawValues);
  const count = rows.length;
  let missingCount = 0;

  const freq = new Map<string, number>();
  const numericValues: number[] = [];

  for (const raw of rawValues) {
    if (isMissingValue(raw)) {
      missingCount++;
      continue;
    }
    const key = String(raw).trim();
    freq.set(key, (freq.get(key) ?? 0) + 1);
    if (inferredType === 'numeric') {
      const n = toNumeric(raw);
      if (n !== null) numericValues.push(n);
    }
  }

  const nonMissingCount = count - missingCount;
  const uniqueCount = freq.size;
  const isConstant = nonMissingCount > 0 && uniqueCount <= 1;

  const lowerName = name.toLowerCase();
  const idNameHint =
    lowerName === 'id' ||
    lowerName.endsWith('_id') ||
    lowerName.endsWith('id') && lowerName.length <= 8 ||
    lowerName.includes('uuid') ||
    lowerName.includes('serial');
  const isPotentialId =
    nonMissingCount >= 10 &&
    uniqueCount === nonMissingCount &&
    (idNameHint || inferredType === 'categorical');

  const topValues = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([value, c]) => ({
      value,
      count: c,
      pct: nonMissingCount > 0 ? c / nonMissingCount : 0,
    }));

  const sampleValues = Array.from(freq.keys()).slice(0, 5);

  const profile: ColumnProfile = {
    name,
    inferredType,
    count,
    missingCount,
    missingPct: count > 0 ? missingCount / count : 0,
    uniqueCount,
    isConstant,
    isPotentialId,
    topValues,
    sampleValues,
  };

  if (inferredType === 'numeric' && numericValues.length > 0) {
    const sorted = [...numericValues].sort((a, b) => a - b);
    const m = mean(numericValues);
    const s = stdDev(numericValues, m);
    const q1 = quantile(sorted, 0.25);
    const med = quantile(sorted, 0.5);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;

    let outlierIQR = 0;
    let outlierZ = 0;
    for (const v of numericValues) {
      if (iqr > 0 && (v < lowerFence || v > upperFence)) outlierIQR++;
      if (s > 0 && Math.abs((v - m) / s) > 3) outlierZ++;
    }

    profile.mean = m;
    profile.median = med;
    profile.std = s;
    profile.min = sorted[0];
    profile.max = sorted[sorted.length - 1];
    profile.q1 = q1;
    profile.q3 = q3;
    profile.iqr = iqr;
    profile.outlierCountIQR = outlierIQR;
    profile.outlierCountZScore = outlierZ;
  }

  return profile;
}

export function buildDataset(params: {
  id?: string;
  name: string;
  sourceType: Dataset['sourceType'];
  fileSizeBytes: number;
  columns: string[];
  rawRows: DataRow[];
  sheetNames?: string[];
  activeSheet?: string;
  forcedTypes?: Record<string, ColumnType>;
  targetColumn?: string;
}): Dataset {
  const {
    id = createId('ds'),
    name,
    sourceType,
    fileSizeBytes,
    columns,
    rawRows,
    sheetNames,
    activeSheet,
    forcedTypes = {},
    targetColumn,
  } = params;

  const columnTypes: Record<string, ColumnType> = {};
  for (const col of columns) {
    if (forcedTypes[col]) {
      columnTypes[col] = forcedTypes[col];
    } else {
      columnTypes[col] = inferColumnType(rawRows.map((r) => r[col] ?? null));
    }
  }

  const rows: DataRow[] = rawRows.map((raw) => {
    const clean: DataRow = {};
    for (const col of columns) {
      clean[col] = normalizeCellValue(raw[col], columnTypes[col]);
    }
    return clean;
  });

  const profiles: Record<string, ColumnProfile> = {};
  for (const col of columns) {
    profiles[col] = profileColumn(col, rows, columnTypes[col]);
  }

  // Quality diagnostics
  let missingCells = 0;
  for (const col of columns) {
    missingCells += profiles[col].missingCount;
  }
  const totalCells = rows.length * columns.length;

  // Duplicate detection
  const seen = new Set<string>();
  const duplicateRowIndices: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const sig = columns.map((c) => (rows[i][c] === null ? '∅' : String(rows[i][c]))).join('\u0001');
    if (seen.has(sig)) {
      duplicateRowIndices.push(i);
    } else {
      seen.add(sig);
    }
  }

  const typeCounts: Record<ColumnType, number> = {
    numeric: 0,
    categorical: 0,
    boolean: 0,
    date: 0,
  };
  const constantColumns: string[] = [];
  const potentialIdColumns: string[] = [];
  const highCardinalityColumns: string[] = [];
  let totalOutliersIQR = 0;

  for (const col of columns) {
    const p = profiles[col];
    typeCounts[p.inferredType]++;
    if (p.isConstant) constantColumns.push(col);
    if (p.isPotentialId) potentialIdColumns.push(col);
    if (p.inferredType === 'categorical' && p.uniqueCount > 20 && !p.isPotentialId) {
      highCardinalityColumns.push(col);
    }
    totalOutliersIQR += p.outlierCountIQR ?? 0;
  }

  // Correlation matrix across up to 12 numeric columns
  const numericCols = columns.filter((c) => columnTypes[c] === 'numeric').slice(0, 12);
  const matrix: number[][] = numericCols.map(() => new Array<number>(numericCols.length).fill(0));
  const highPairs: Array<{ colA: string; colB: string; r: number }> = [];

  for (let i = 0; i < numericCols.length; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < numericCols.length; j++) {
      const colA = numericCols[i];
      const colB = numericCols[j];
      const xs: number[] = [];
      const ys: number[] = [];
      for (const row of rows) {
        const a = toNumeric(row[colA]);
        const b = toNumeric(row[colB]);
        if (a !== null && b !== null) {
          xs.push(a);
          ys.push(b);
        }
      }
      const r = pearsonCorrelation(xs, ys);
      matrix[i][j] = r;
      matrix[j][i] = r;
      if (Math.abs(r) >= 0.85) {
        highPairs.push({ colA, colB, r });
      }
    }
  }

  const quality: DatasetQualitySummary = {
    rowCount: rows.length,
    colCount: columns.length,
    missingCells,
    missingPct: totalCells > 0 ? missingCells / totalCells : 0,
    duplicateRows: duplicateRowIndices.length,
    duplicateRowIndices,
    totalOutliersIQR,
    constantColumns,
    potentialIdColumns,
    highCardinalityColumns,
    typeCounts,
    correlations: {
      columns: numericCols,
      matrix,
      highPairs,
    },
    classBalance: targetColumn && profiles[targetColumn]
      ? profiles[targetColumn].topValues.map((tv) => ({
          label: tv.value,
          count: tv.count,
          pct: tv.pct,
        }))
      : undefined,
  };

  return {
    id,
    name,
    fingerprint: computeDatasetFingerprint(columns, rows),
    sourceType,
    fileSizeBytes,
    sheetNames,
    activeSheet,
    columns,
    rows,
    columnTypes,
    profiles,
    quality,
    createdAt: new Date().toISOString(),
  };
}

export function suggestProblemType(dataset: Dataset, targetColumn: string): {
  problemType: ProblemType;
  reason: string;
  suitabilityWarnings: string[];
} {
  const profile = dataset.profiles[targetColumn];
  if (!profile) {
    return {
      problemType: 'classification',
      reason: 'Defaulting to classification.',
      suitabilityWarnings: ['Selected target column was not found.'],
    };
  }

  const warnings: string[] = [];
  if (profile.isConstant) {
    warnings.push('Target column has only 1 unique non-missing value; models cannot learn variation from a constant target.');
  }
  if (profile.isPotentialId) {
    warnings.push('Target column appears to be a unique identifier (100% unique values), which is unsuitable for supervised prediction.');
  }
  if (profile.missingPct > 0.3) {
    warnings.push(`${(profile.missingPct * 100).toFixed(1)}% of target values are missing. Rows with missing targets will be excluded during training.`);
  }
  if (profile.inferredType === 'date') {
    warnings.push('Date columns are usually unsuitable as direct supervised targets unless transformed into a numeric duration or categorical label.');
  }

  if (profile.inferredType === 'boolean' || profile.inferredType === 'categorical') {
    if (profile.uniqueCount > 25 && !profile.isPotentialId) {
      warnings.push(`High class cardinality (${profile.uniqueCount} classes) may degrade multi-class accuracy on small datasets.`);
    }
    return {
      problemType: 'classification',
      reason: `"${targetColumn}" is ${profile.inferredType} with ${profile.uniqueCount} unique classes.`,
      suitabilityWarnings: warnings,
    };
  }

  // Numeric target: if integer-like and very few distinct values (<= 10), suggest classification, otherwise regression
  const nonMissingNums = dataset.rows
    .map((r) => toNumeric(r[targetColumn]))
    .filter((v): v is number => v !== null);
  const allIntegers = nonMissingNums.every((n) => Number.isInteger(n));

  if (allIntegers && profile.uniqueCount <= 10 && dataset.rows.length >= 20) {
    return {
      problemType: 'classification',
      reason: `"${targetColumn}" has ${profile.uniqueCount} discrete integer classes (can be switched to regression if ordinal).`,
      suitabilityWarnings: warnings,
    };
  }

  return {
    problemType: 'regression',
    reason: `"${targetColumn}" is continuous numeric (${profile.uniqueCount} distinct values, range ${profile.min?.toFixed(2)} to ${profile.max?.toFixed(2)}).`,
    suitabilityWarnings: warnings,
  };
}
