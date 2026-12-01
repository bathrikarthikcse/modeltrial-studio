# Testing & Verification — MLBench

MLBench uses **Vitest** and **React Testing Library** (`jsdom`) for automated unit and UI integration testing, plus TypeScript static checking (`tsc --noEmit`).

## Running Automated Checks

```bash
bun run lint
bun run typecheck
bun run test
```

Watch mode during active development:

```bash
bun run test:watch
```

## Automated Test Suite (`src/tests/`)

1. **Dataset Parsing & Profiling (`src/tests/core.test.ts`)**: CSV & XLSX parsing, invalid file rejection, missing value counts, duplicate row detection, constant column detection, and supervised problem-type inference.
2. **Leakage-Free Preprocessing (`src/tests/core.test.ts`)**: Confirms that extreme test-split values never contaminate train-fitted imputation statistics or standard scalers.
3. **Feature Engineering (`src/tests/core.test.ts`)**: Validates safe interaction ratios, division-by-zero null safety, and date part extraction.
4. **Evaluation Metrics (`src/tests/core.test.ts`)**: Verifies Confusion Matrix, Accuracy, ROC-AUC, MAE, MSE, RMSE, and R² against analytical ground truths.
5. **All 12 ML Algorithms (`src/tests/core.test.ts`)**: Trains all 6 classifiers on the built-in Iris benchmark and all 6 regressors on a linear ground-truth dataset, validating metric thresholds, output shapes, and deterministic seeded repeatability.
6. **Explainability, Health Checks & Exports (`src/tests/core.test.ts`)**: Verifies local prediction explanations, 2D classification decision boundaries, Preprocessing Impact Analyzer, Health Checker rules, and real CSV, JSON, XLSX, PDF, and ZIP export generation.
7. **UI Integration (`src/tests/ui.test.tsx`)**: Renders `App`, verifies MLBench branding and Campus Fern attribution, loads a benchmark dataset, switches across all 4 themes (checking CSS variables `--bg-primary`, `--accent-primary`, `--accent-cyan`), and navigates between modules.

## Known Limitations

- **Client-Side Memory & Dataset Size**: All computation runs inside browser memory; `FILE_LIMITS.maxFileSizeBytes` enforces a 50 MB upload safety limit and recommends up to 50,000 rows (`>15,000` rows are not cached in `IndexedDB`).
- **Node/jsdom Chart Canvas**: Automated `jsdom` tests verify application state and metrics; visual canvas/SVG layout, mobile responsiveness, and browser routing are verified separately in headless Chromium.
- **Unassigned License**: See [LICENSE_STATUS.md](./LICENSE_STATUS.md) before redistributing.
