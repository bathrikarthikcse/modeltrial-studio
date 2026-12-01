import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { APP_VERSION, DEFAULT_SETTINGS, NAVIGATION_ITEMS } from '../config/constants';
import { applyThemeToDocument } from '../config/themes';
import { suggestProblemType } from '../core/dataset/profiler';
import { SAMPLE_DATASETS } from '../core/dataset/samples';
import { runExperimentHealthChecks } from '../core/health-checker/diagnostics';
import { applyAllTransformationsForView } from '../core/preprocessing/pipeline';
import {
  clearAllLocalData,
  deleteArenaComparison,
  deleteChartConfig,
  deleteExperiment,
  listArenaComparisons,
  listExperiments,
  listSavedCharts,
  loadActiveDatasetSnapshot,
  loadSettings,
  saveActiveDatasetSnapshot,
  saveArenaComparison,
  saveChartConfig,
  saveExperiment,
  saveSettings,
} from '../services/storage';
import {
  AppSettings,
  ArenaComparison,
  ChartConfig,
  Dataset,
  FeatureEngineeringOperation,
  HealthDiagnostic,
  PreprocessingOperation,
  ProblemType,
  RouteId,
  SavedExperiment,
  ThemeId,
  TrainedModelResult,
} from '../types';
import { createId } from '../utils/prng';

interface LabContextValue {
  activeRoute: RouteId;
  navigate: (route: RouteId) => void;
  settings: AppSettings;
  setTheme: (theme: ThemeId) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;

  // Datasets
  originalDataset: Dataset | null;
  activeDataset: Dataset | null;
  loadNewDataset: (dataset: Dataset, preferredTarget?: string) => void;
  loadSampleDataset: (sampleId: string) => void;

  // Target & Features
  targetColumn: string;
  problemType: ProblemType;
  selectedFeatures: string[];
  setTargetColumn: (col: string) => void;
  setProblemType: (pt: ProblemType) => void;
  setSelectedFeatures: (cols: string[]) => void;

  // Preprocessing (with Undo / Redo / Reset)
  preprocessingOps: PreprocessingOperation[];
  canUndoPreprocessing: boolean;
  canRedoPreprocessing: boolean;
  addPreprocessingOp: (op: PreprocessingOperation) => void;
  undoPreprocessing: () => void;
  redoPreprocessing: () => void;
  resetPreprocessing: () => void;

  // Feature Engineering (with Undo / Reset)
  featureEngineeringOps: FeatureEngineeringOperation[];
  addFeatureEngineeringOp: (op: FeatureEngineeringOperation) => void;
  undoFeatureEngineering: () => void;
  resetFeatureEngineering: () => void;

  // Trained Models & Arena
  activeModel: TrainedModelResult | null;
  recentModels: TrainedModelResult[];
  setActiveModelResult: (res: TrainedModelResult) => void;
  arenaResults: TrainedModelResult[];
  setArenaResults: (results: TrainedModelResult[]) => void;
  savedArenas: ArenaComparison[];
  saveCurrentArena: (name: string, rankMetric: string) => Promise<void>;
  removeSavedArena: (id: string) => Promise<void>;

  // Experiments & Reproducibility Lab (IndexedDB)
  savedExperiments: SavedExperiment[];
  saveCurrentExperiment: (name?: string, notes?: string) => Promise<SavedExperiment | null>;
  renameSavedExperiment: (id: string, newName: string) => Promise<void>;
  duplicateSavedExperiment: (id: string) => Promise<void>;
  removeSavedExperiment: (id: string) => Promise<void>;
  importExperimentsJson: (exps: SavedExperiment[]) => Promise<number>;
  applyExperimentConfig: (exp: SavedExperiment) => void;

  // Saved Charts
  savedCharts: ChartConfig[];
  saveChart: (chart: ChartConfig) => Promise<void>;
  removeChart: (id: string) => Promise<void>;

  // Health Checker
  diagnostics: HealthDiagnostic[];
  resolvedDiagnosticIds: string[];
  toggleDiagnosticResolved: (id: string) => void;

  // Storage reset
  wipeAllLocalStorage: () => Promise<void>;
}

const LabContext = createContext<LabContextValue | null>(null);

const VALID_ROUTES = new Set<RouteId>(NAVIGATION_ITEMS.map((n) => n.id));

function parseRouteFromHash(): RouteId {
  if (typeof window === 'undefined') return 'overview';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0] as RouteId;
  return VALID_ROUTES.has(raw) ? raw : 'overview';
}

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRoute, setActiveRoute] = useState<RouteId>(parseRouteFromHash);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [originalDataset, setOriginalDataset] = useState<Dataset | null>(null);
  const [targetColumn, setTargetColumnState] = useState<string>('');
  const [problemType, setProblemType] = useState<ProblemType>('classification');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);

  const [preprocessingOps, setPreprocessingOps] = useState<PreprocessingOperation[]>([]);
  const [redoStack, setRedoStack] = useState<PreprocessingOperation[]>([]);
  const [featureEngineeringOps, setFeatureEngineeringOps] = useState<FeatureEngineeringOperation[]>([]);

  const [activeModel, setActiveModel] = useState<TrainedModelResult | null>(null);
  const [recentModels, setRecentModels] = useState<TrainedModelResult[]>([]);
  const [arenaResults, setArenaResults] = useState<TrainedModelResult[]>([]);
  const [savedArenas, setSavedArenas] = useState<ArenaComparison[]>([]);
  const [savedExperiments, setSavedExperiments] = useState<SavedExperiment[]>([]);
  const [savedCharts, setSavedCharts] = useState<ChartConfig[]>([]);
  const [resolvedDiagnosticIds, setResolvedDiagnosticIds] = useState<string[]>([]);

  // Hash routing listener for GitHub Pages refresh compatibility
  useEffect(() => {
    const onHashChange = () => setActiveRoute(parseRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((route: RouteId) => {
    setActiveRoute(route);
    if (typeof window !== 'undefined') {
      window.location.hash = `#/${route}`;
    }
  }, []);

  // Hydrate persisted settings, experiments, charts, arenas, and dataset snapshot from IndexedDB
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedSettings, exps, charts, arenas, cachedDs] = await Promise.all([
        loadSettings(),
        listExperiments(),
        listSavedCharts(),
        listArenaComparisons(),
        loadActiveDatasetSnapshot(),
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);
      applyThemeToDocument(loadedSettings.theme);
      setSavedExperiments(exps);
      setSavedCharts(charts);
      setSavedArenas(arenas);

      if (cachedDs) {
        setOriginalDataset(cachedDs);
        const lastCol = cachedDs.columns[cachedDs.columns.length - 1] ?? '';
        setTargetColumnState(lastCol);
        if (lastCol) {
          const suggestion = suggestProblemType(cachedDs, lastCol);
          setProblemType(suggestion.problemType);
          setSelectedFeatures(
            cachedDs.columns.filter((c) => c !== lastCol && !cachedDs.profiles[c]?.isPotentialId)
          );
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Apply theme whenever settings.theme changes
  useEffect(() => {
    applyThemeToDocument(settings.theme);
  }, [settings.theme]);

  const setTheme = useCallback((theme: ThemeId) => {
    setSettings((prev) => {
      const next = { ...prev, theme };
      void saveSettings(next);
      return next;
    });
  }, []);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      void saveSettings(next);
      return next;
    });
  }, []);

  // Derive activeDataset cleanly without ever mutating originalDataset
  const activeDataset = useMemo(() => {
    if (!originalDataset) return null;
    return applyAllTransformationsForView(
      originalDataset,
      preprocessingOps,
      featureEngineeringOps,
      targetColumn || undefined
    );
  }, [originalDataset, preprocessingOps, featureEngineeringOps, targetColumn]);

  const setTargetColumn = useCallback(
    (col: string) => {
      setTargetColumnState(col);
      if (activeDataset && col) {
        const suggestion = suggestProblemType(activeDataset, col);
        setProblemType(suggestion.problemType);
        setSelectedFeatures(
          activeDataset.columns.filter(
            (c) => c !== col && !activeDataset.profiles[c]?.isPotentialId
          )
        );
      }
    },
    [activeDataset]
  );

  const loadNewDataset = useCallback((dataset: Dataset, preferredTarget?: string) => {
    setOriginalDataset(dataset);
    setPreprocessingOps([]);
    setRedoStack([]);
    setFeatureEngineeringOps([]);
    setActiveModel(null);
    setArenaResults([]);
    setResolvedDiagnosticIds([]);

    const defaultTarget =
      preferredTarget && dataset.columns.includes(preferredTarget)
        ? preferredTarget
        : dataset.columns[dataset.columns.length - 1] ?? '';
    setTargetColumnState(defaultTarget);

    if (defaultTarget) {
      const suggestion = suggestProblemType(dataset, defaultTarget);
      setProblemType(suggestion.problemType);
      setSelectedFeatures(
        dataset.columns.filter(
          (c) => c !== defaultTarget && !dataset.profiles[c]?.isPotentialId
        )
      );
    } else {
      setSelectedFeatures([]);
    }

    void saveActiveDatasetSnapshot(dataset);
  }, []);

  const loadSampleDataset = useCallback(
    (sampleId: string) => {
      const found = SAMPLE_DATASETS.find((s) => s.id === sampleId);
      if (!found) return;
      const ds = found.build();
      loadNewDataset(ds, found.recommendedTarget);
    },
    [loadNewDataset]
  );

  // Sync selectedFeatures when new engineered columns appear or preprocessed columns change
  useEffect(() => {
    if (!activeDataset) return;
    setSelectedFeatures((prev) => {
      const valid = prev.filter((c) => activeDataset.columns.includes(c) && c !== targetColumn);
      if (valid.length === 0 && activeDataset.columns.length > 1) {
        return activeDataset.columns.filter(
          (c) => c !== targetColumn && !activeDataset.profiles[c]?.isPotentialId
        );
      }
      return valid;
    });
  }, [activeDataset, targetColumn]);

  const addPreprocessingOp = useCallback((op: PreprocessingOperation) => {
    setPreprocessingOps((prev) => [...prev, op]);
    setRedoStack([]);
  }, []);

  const undoPreprocessing = useCallback(() => {
    setPreprocessingOps((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, last]);
      return prev.slice(0, -1);
    });
  }, []);

  const redoPreprocessing = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setPreprocessingOps((ops) => [...ops, last]);
      return prev.slice(0, -1);
    });
  }, []);

  const resetPreprocessing = useCallback(() => {
    setPreprocessingOps([]);
    setRedoStack([]);
  }, []);

  const addFeatureEngineeringOp = useCallback(
    (op: FeatureEngineeringOperation) => {
      setFeatureEngineeringOps((prev) => [...prev, op]);
      if (op.outputName) {
        setSelectedFeatures((prev) =>
          prev.includes(op.outputName) ? prev : [...prev, op.outputName]
        );
      }
    },
    []
  );

  const undoFeatureEngineering = useCallback(() => {
    setFeatureEngineeringOps((prev) => prev.slice(0, -1));
  }, []);

  const resetFeatureEngineering = useCallback(() => {
    setFeatureEngineeringOps([]);
  }, []);

  const setActiveModelResult = useCallback((res: TrainedModelResult) => {
    setActiveModel(res);
    setRecentModels((prev) => [res, ...prev.slice(0, 14)]);
  }, []);

  const diagnostics = useMemo(() => {
    const raw = runExperimentHealthChecks({
      dataset: activeDataset,
      targetColumn,
      selectedFeatures,
      preprocessingOps,
      modelResult: activeModel,
    });
    return raw.map((d) => ({
      ...d,
      resolved: d.resolved || resolvedDiagnosticIds.includes(d.id),
    }));
  }, [activeDataset, targetColumn, selectedFeatures, preprocessingOps, activeModel, resolvedDiagnosticIds]);

  const toggleDiagnosticResolved = useCallback((id: string) => {
    setResolvedDiagnosticIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const saveCurrentExperiment = useCallback(
    async (name?: string, notes?: string): Promise<SavedExperiment | null> => {
      if (!activeModel || !originalDataset) return null;
      const { yProbTest: _yProb, ...evalClean } = activeModel.evaluation;
      const exp: SavedExperiment = {
        id: createId('exp'),
        name: name?.trim() || activeModel.name,
        notes,
        datasetFingerprint: originalDataset.fingerprint,
        datasetName: originalDataset.name,
        rowCount: originalDataset.quality.rowCount,
        colCount: originalDataset.quality.colCount,
        targetColumn: activeModel.config.targetColumn,
        selectedFeatures: [...activeModel.config.featureColumns],
        preprocessingOps: [...activeModel.preprocessingOps],
        featureEngineeringOps: [...activeModel.featureEngineeringOps],
        modelConfig: { ...activeModel.config },
        evaluation: evalClean,
        modelFeatureImportance: [...activeModel.modelFeatureImportance],
        permutationImportance: [...activeModel.permutationImportance],
        diagnostics: [...diagnostics],
        trainingTimeMs: activeModel.trainingTimeMs,
        timestamp: new Date().toISOString(),
        appVersion: APP_VERSION,
      };
      await saveExperiment(exp);
      setSavedExperiments((prev) => [exp, ...prev]);
      return exp;
    },
    [activeModel, originalDataset, diagnostics]
  );

  const renameSavedExperiment = useCallback(async (id: string, newName: string) => {
    setSavedExperiments((prev) =>
      prev.map((e) => {
        if (e.id === id) {
          const updated = { ...e, name: newName };
          void saveExperiment(updated);
          return updated;
        }
        return e;
      })
    );
  }, []);

  const duplicateSavedExperiment = useCallback(async (id: string) => {
    const found = savedExperiments.find((e) => e.id === id);
    if (!found) return;
    const copy: SavedExperiment = {
      ...found,
      id: createId('exp'),
      name: `${found.name} (Copy)`,
      timestamp: new Date().toISOString(),
    };
    await saveExperiment(copy);
    setSavedExperiments((prev) => [copy, ...prev]);
  }, [savedExperiments]);

  const removeSavedExperiment = useCallback(async (id: string) => {
    await deleteExperiment(id);
    setSavedExperiments((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const importExperimentsJson = useCallback(async (exps: SavedExperiment[]) => {
    let imported = 0;
    for (const exp of exps) {
      if (exp && exp.id && exp.modelConfig) {
        const clean: SavedExperiment = {
          ...exp,
          id: createId('exp'),
        };
        await saveExperiment(clean);
        setSavedExperiments((prev) => [clean, ...prev]);
        imported++;
      }
    }
    return imported;
  }, []);

  const applyExperimentConfig = useCallback((exp: SavedExperiment) => {
    setPreprocessingOps([...exp.preprocessingOps]);
    setRedoStack([]);
    setFeatureEngineeringOps([...exp.featureEngineeringOps]);
    setTargetColumnState(exp.targetColumn);
    setProblemType(exp.modelConfig.problemType);
    setSelectedFeatures([...exp.selectedFeatures]);
    navigate('model-lab');
  }, [navigate]);

  const saveChart = useCallback(async (chart: ChartConfig) => {
    await saveChartConfig(chart);
    setSavedCharts((prev) => [chart, ...prev.filter((c) => c.id !== chart.id)]);
  }, []);

  const removeChart = useCallback(async (id: string) => {
    await deleteChartConfig(id);
    setSavedCharts((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const saveCurrentArena = useCallback(
    async (name: string, rankMetric: string) => {
      if (!originalDataset || arenaResults.length === 0) return;
      const first = arenaResults[0];
      const arena: ArenaComparison = {
        id: createId('arena'),
        name: name.trim() || `Arena (${originalDataset.name})`,
        datasetName: originalDataset.name,
        datasetFingerprint: originalDataset.fingerprint,
        problemType: first.config.problemType,
        targetColumn: first.config.targetColumn,
        rankMetric,
        randomSeed: first.config.randomSeed,
        trainRatio: first.config.trainRatio,
        results: arenaResults,
        createdAt: new Date().toISOString(),
      };
      await saveArenaComparison(arena);
      setSavedArenas((prev) => [arena, ...prev]);
    },
    [originalDataset, arenaResults]
  );

  const removeSavedArena = useCallback(async (id: string) => {
    await deleteArenaComparison(id);
    setSavedArenas((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const wipeAllLocalStorage = useCallback(async () => {
    await clearAllLocalData();
    setSavedExperiments([]);
    setSavedCharts([]);
    setSavedArenas([]);
  }, []);

  const value: LabContextValue = {
    activeRoute,
    navigate,
    settings,
    setTheme,
    updateSettings,
    originalDataset,
    activeDataset,
    loadNewDataset,
    loadSampleDataset,
    targetColumn,
    problemType,
    selectedFeatures,
    setTargetColumn,
    setProblemType,
    setSelectedFeatures,
    preprocessingOps,
    canUndoPreprocessing: preprocessingOps.length > 0,
    canRedoPreprocessing: redoStack.length > 0,
    addPreprocessingOp,
    undoPreprocessing,
    redoPreprocessing,
    resetPreprocessing,
    featureEngineeringOps,
    addFeatureEngineeringOp,
    undoFeatureEngineering,
    resetFeatureEngineering,
    activeModel,
    recentModels,
    setActiveModelResult,
    arenaResults,
    setArenaResults,
    savedArenas,
    saveCurrentArena,
    removeSavedArena,
    savedExperiments,
    saveCurrentExperiment,
    renameSavedExperiment,
    duplicateSavedExperiment,
    removeSavedExperiment,
    importExperimentsJson,
    applyExperimentConfig,
    savedCharts,
    saveChart,
    removeChart,
    diagnostics,
    resolvedDiagnosticIds,
    toggleDiagnosticResolved,
    wipeAllLocalStorage,
  };

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
};

export function useLab(): LabContextValue {
  const ctx = useContext(LabContext);
  if (!ctx) throw new Error('useLab must be used inside LabProvider.');
  return ctx;
}
