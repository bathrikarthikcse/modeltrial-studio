/**
 * Deterministic Mulberry32 Pseudo-Random Number Generator.
 * Ensures reproducible train/test splits, cross-validation folds,
 * Random Forest bootstrap sampling, and permutation importance.
 */
export class SeededPRNG {
  private state: number;

  constructor(seed: number) {
    this.state = (seed | 0) || 1;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns an integer in [0, max). */
  nextInt(max: number): number {
    return Math.floor(this.next() * max);
  }

  /** Returns a standard normal N(0,1) sample via Box-Muller transform. */
  nextGaussian(): number {
    const u1 = Math.max(1e-12, this.next());
    const u2 = this.next();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  /** Fisher-Yates shuffle returning a new array. */
  shuffle<T>(items: readonly T[]): T[] {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.nextInt(i + 1);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
}

/**
 * Computes a deterministic 64-bit-style hex fingerprint (two FNV-1a passes)
 * of dataset schema and row contents for experiment reproducibility tracking.
 */
export function computeDatasetFingerprint(
  columns: string[],
  rows: Record<string, unknown>[]
): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;

  const update = (str: string) => {
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + (i & 0xff);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
  };

  update(columns.join('|'));
  update(`#${rows.length}`);
  const step = Math.max(1, Math.floor(rows.length / 250));
  for (let r = 0; r < rows.length; r += step) {
    const row = rows[r];
    for (let c = 0; c < columns.length; c++) {
      const val = row[columns[c]];
      update(val === null || val === undefined ? '∅' : String(val));
    }
  }

  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `ds-${p1}${p2}`;
}

export function createId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
