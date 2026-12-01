import { IDBPDatabase, openDB } from 'idb';
import { DEFAULT_SETTINGS } from '../config/constants';
import {
  AppSettings,
  ArenaComparison,
  ChartConfig,
  Dataset,
  SavedExperiment,
} from '../types';

const DB_NAME = 'ml_experiment_lab_db';
const DB_VERSION = 1;

interface LabDBSchema {
  experiments: SavedExperiment;
  charts: ChartConfig;
  arenas: ArenaComparison;
  datasets: Dataset;
  settings: { id: string; value: AppSettings };
}

let dbPromise: Promise<IDBPDatabase<LabDBSchema>> | null = null;

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

async function getDB(): Promise<IDBPDatabase<LabDBSchema> | null> {
  if (!hasIndexedDB()) return null;
  if (!dbPromise) {
    dbPromise = openDB<LabDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('experiments')) {
          db.createObjectStore('experiments', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('charts')) {
          db.createObjectStore('charts', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('arenas')) {
          db.createObjectStore('arenas', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('datasets')) {
          db.createObjectStore('datasets', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const db = await getDB();
    if (!db) {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('ml_lab_settings') : null;
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
    }
    const rec = await db.get('settings', 'app_settings');
    return rec?.value ? { ...DEFAULT_SETTINGS, ...rec.value } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('ml_lab_settings', JSON.stringify(settings));
    }
    const db = await getDB();
    if (db) {
      await db.put('settings', { id: 'app_settings', value: settings });
    }
  } catch {
    // ignore storage quota errors gracefully
  }
}

export async function listExperiments(): Promise<SavedExperiment[]> {
  try {
    const db = await getDB();
    if (!db) return [];
    const all = await db.getAll('experiments');
    return all.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } catch {
    return [];
  }
}

export async function saveExperiment(exp: SavedExperiment): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.put('experiments', exp);
}

export async function deleteExperiment(id: string): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.delete('experiments', id);
}

export async function listSavedCharts(): Promise<ChartConfig[]> {
  try {
    const db = await getDB();
    if (!db) return [];
    const all = await db.getAll('charts');
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function saveChartConfig(chart: ChartConfig): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.put('charts', chart);
}

export async function deleteChartConfig(id: string): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.delete('charts', id);
}

export async function listArenaComparisons(): Promise<ArenaComparison[]> {
  try {
    const db = await getDB();
    if (!db) return [];
    const all = await db.getAll('arenas');
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function saveArenaComparison(arena: ArenaComparison): Promise<void> {
  const db = await getDB();
  if (!db) return;
  // Strip non-cloneable predictFn closures before storing in IndexedDB
  const serializable: ArenaComparison = {
    ...arena,
    results: arena.results.map(({ predictFn: _fn, ...rest }) => rest),
  };
  await db.put('arenas', serializable);
}

export async function deleteArenaComparison(id: string): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.delete('arenas', id);
}

export async function saveActiveDatasetSnapshot(dataset: Dataset): Promise<void> {
  try {
    // Only cache datasets under ~15,000 rows automatically to stay within browser storage comfort
    if (dataset.rows.length > 15000) return;
    const db = await getDB();
    if (!db) return;
    await db.put('datasets', { ...dataset, id: 'active_dataset_snapshot' });
  } catch {
    // Ignore quota limits
  }
}

export async function loadActiveDatasetSnapshot(): Promise<Dataset | null> {
  try {
    const db = await getDB();
    if (!db) return null;
    const rec = await db.get('datasets', 'active_dataset_snapshot');
    return rec ?? null;
  } catch {
    return null;
  }
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await Promise.all([
    db.clear('experiments'),
    db.clear('charts'),
    db.clear('arenas'),
    db.clear('datasets'),
  ]);
}
