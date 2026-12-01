# Architecture — MLBench

**MLBench** (*Machine Learning Experimentation Studio*) follows a modular, feature-based frontend architecture with strict separation between React UI views, shared context state, pure TypeScript ML algorithms, and browser storage/export services.

## Folder Structure

```text
src/
  App.tsx                       # Root application shell, route switch, and ErrorBoundary
  main.tsx                      # React 19 entry point
  config/
    algorithms.ts               # Hyperparameter schemas & metadata for 12 ML algorithms
    constants.ts                # Official MLBench & Campus Fern constants, file limits, routes
    themes.ts                   # 4 theme token sets (MLBench Obsidian, Dark, Light, Soft Lavender)
  core/
    dataset/                    # CSV/XLSX/XLS parser, column profiler, FNV-1a fingerprints, 3 benchmarks
    preprocessing/              # Leakage-free fit/transform pipeline & Preprocessing Impact Analyzer
    feature-engineering/        # Safe non-eval transforms (math, interactions, polynomials, binning, dates)
    machine-learning/           # Vectorizer, stratified/holdout/CV splitters, 12 estimators, trainer
    evaluation/                 # Confusion matrix, macro/weighted F1, ROC/PR curves, R²/RMSE/MAE
    explainability/             # Permutation importance, local sensitivity, error analysis, 2D boundaries
    health-checker/             # 14 rule-based experiment health diagnostics
  services/
    storage.ts                  # IndexedDB persistence via `idb` (`ml_experiment_lab_db`)
    exporter.ts                 # Branded PDF, multi-sheet XLSX, CSV, JSON, SVG/PNG, and ZIP exporters
  workers/                      # Background Web Worker & async yield runner
  store/LabContext.tsx          # Unified shared React Context state & hash routing
  components/
    common/                     # MLBenchLogo, MLBenchMark, Button, Panel, MetricTile, EmptyState
    data-table/                 # Searchable, sortable, paginated DataGrid
    layout/                     # AppShell (responsive sidebar, header theme switcher, Campus Fern footer)
    visualization/              # Interactive ChartCanvas (14 chart types)
  features/                     # 12 domain views wired to shared LabContext
  styles/themes.css             # CSS custom properties & accessible focus/print/reduced-motion rules
  tests/                        # Vitest core math/pipeline tests & React UI integration tests
```

## Scientific & Engineering Guarantees

### 1. Data-Leakage Prevention
During training and cross-validation (`src/core/machine-learning/trainer.ts` and `src/core/preprocessing/pipeline.ts`), raw rows are partitioned into training and test/validation folds **before** computing imputation statistics (mean/median/mode), outlier fences (IQR/Z-score), category encodings, or feature scaling parameters. Fitted parameters are then applied strictly out-of-fold to validation/test rows.

### 2. Reproducibility
A deterministic Mulberry32 PRNG (`src/utils/prng.ts`) controls train/test splits, K-Fold and Stratified K-Fold assignments, Random Forest bootstrap sampling, and permutation importance shuffles. Every dataset receives a deterministic FNV-1a fingerprint stored alongside experiment records in `IndexedDB`.

### 3. Static-Host Routing & Subpath Compatibility
Navigation uses URL hash routing (`window.location.hash`, e.g., `#/explorer`, `#/arena`) via `LabContext`, while `vite.config.ts` respects `VITE_BASE_PATH` (configured as `/mlbench/` in GitHub Pages deployments) and `index.html` links relative `./` static assets. Direct page reloads on any route work cleanly on GitHub Pages without server-side rewrites.
