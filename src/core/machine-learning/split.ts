import { DataRow, ProblemType } from '../../types';
import { SeededPRNG } from '../../utils/prng';

export interface SplitIndices {
  trainIndices: number[];
  testIndices: number[];
}

export function trainTestSplitIndices(
  rows: DataRow[],
  targetColumn: string,
  problemType: ProblemType,
  trainRatio: number,
  seed: number
): SplitIndices {
  const n = rows.length;
  const rng = new SeededPRNG(seed);
  const clampedRatio = Math.max(0.2, Math.min(0.95, trainRatio));

  if (problemType === 'classification') {
    const byClass = new Map<string, number[]>();
    for (let i = 0; i < n; i++) {
      const label = String(rows[i][targetColumn] ?? '');
      const list = byClass.get(label) ?? [];
      list.push(i);
      byClass.set(label, list);
    }

    // Use stratified split if every class has >= 2 samples
    const canStratify = Array.from(byClass.values()).every((arr) => arr.length >= 2);
    if (canStratify && byClass.size >= 2) {
      const trainIndices: number[] = [];
      const testIndices: number[] = [];
      for (const indices of byClass.values()) {
        const shuffled = rng.shuffle(indices);
        const splitAt = Math.max(1, Math.min(shuffled.length - 1, Math.round(shuffled.length * clampedRatio)));
        trainIndices.push(...shuffled.slice(0, splitAt));
        testIndices.push(...shuffled.slice(splitAt));
      }
      return {
        trainIndices: rng.shuffle(trainIndices),
        testIndices: rng.shuffle(testIndices),
      };
    }
  }

  const all = rng.shuffle(Array.from({ length: n }, (_, i) => i));
  const splitAt = Math.max(1, Math.min(n - 1, Math.round(n * clampedRatio)));
  return {
    trainIndices: all.slice(0, splitAt),
    testIndices: all.slice(splitAt),
  };
}

export function createKFoldSplits(
  rows: DataRow[],
  targetColumn: string,
  k: number,
  stratified: boolean,
  seed: number
): SplitIndices[] {
  const n = rows.length;
  const numFolds = Math.max(2, Math.min(k, n));
  const rng = new SeededPRNG(seed);
  const folds: number[][] = Array.from({ length: numFolds }, () => []);

  if (stratified) {
    const byClass = new Map<string, number[]>();
    for (let i = 0; i < n; i++) {
      const label = String(rows[i][targetColumn] ?? '');
      const list = byClass.get(label) ?? [];
      list.push(i);
      byClass.set(label, list);
    }
    let offset = 0;
    for (const indices of byClass.values()) {
      const shuffled = rng.shuffle(indices);
      for (const idx of shuffled) {
        folds[offset % numFolds].push(idx);
        offset++;
      }
    }
  } else {
    const shuffled = rng.shuffle(Array.from({ length: n }, (_, i) => i));
    for (let i = 0; i < shuffled.length; i++) {
      folds[i % numFolds].push(shuffled[i]);
    }
  }

  return folds.map((testIndices, fIdx) => {
    const testSet = new Set(testIndices);
    const trainIndices: number[] = [];
    for (let i = 0; i < n; i++) {
      if (!testSet.has(i)) trainIndices.push(i);
    }
    return {
      trainIndices,
      testIndices: folds[fIdx],
    };
  });
}
