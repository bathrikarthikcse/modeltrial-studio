<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/assets/mlbench-logo.png" />
    <source media="(prefers-color-scheme: light)" srcset="./public/assets/mlbench-logo-light.png" />
    <img alt="ModelTrial Studio — Machine Learning Experimentation Studio" src="./public/assets/mlbench-logo.png" width="520" />
  </picture>

  <h1>ModelTrial Studio</h1>
  <p><strong>Machine Learning Experimentation Studio</strong></p>
  <p><em>Experiment. Evaluate. Evolve.</em> · <strong>A Campus Fern Product</strong></p>
  <p><strong>Explore Data. Experiment with Models. Understand Every Result.</strong></p>
</div>

---

## About ModelTrial Studio

**ModelTrial Studio** is an interactive Machine Learning Experimentation Studio designed to make machine learning workflows more understandable, accessible and reproducible.

It is an independent digital product by **Campus Fern** that runs **100% locally in the browser**—requiring no backend server, no cloud database, no login, and no external AI API keys.

---

## Product Vision

> *"Users should understand every important decision in their ML experiment, not simply receive a prediction."*

Rather than offering an opaque single-button training screen, ModelTrial Studio connects dataset quality diagnostics, train-only leakage-free preprocessing impact analysis, interactive statistical visualization, feature engineering, side-by-side model benchmarking, explainability diagnostics, and reproducible local storage in a single scientific studio.

---

## Key Features

### Five Signature Capabilities

1. **Preprocessing Impact Analyzer** (`src/core/preprocessing/pipeline.ts`, `PreprocessingStudioPage.tsx`) — Quantifies exact before-vs-after metric deltas (train vs. test) across preprocessing steps fitted strictly on training splits.
2. **Experiment Arena** (`ExperimentArenaPage.tsx`) — Trains and ranks multiple supervised algorithms simultaneously on identical seeded train/test splits with configurable ranking metrics.
3. **Model Explainability Studio** (`ExplainabilityPage.tsx`, `src/core/explainability/explainer.ts`) — Held-out permutation feature importance, intrinsic model coefficients/feature weights, local instance perturbation attribution, residual/misclassification error inspection, and interactive 2D classification decision boundaries.
4. **Experiment Health Checker** (`src/core/health-checker/diagnostics.ts`) — Rule-based diagnostic engine detecting class imbalance, overfitting gaps, constant/near-constant features, potential ID/leakage columns, missingness, and split concerns with actionable fixes.
5. **Reproducibility Lab** (`ExperimentHistoryPage.tsx`, `src/services/storage.ts`) — Deterministic `IndexedDB` persistence storing FNV-1a dataset fingerprints, preprocessing pipelines, feature engineering specs, hyperparameters, seeds, and exact metric snapshots for deterministic replay.

### Complete Studio Capabilities

- **Dataset Explorer**: Client-side CSV, XLSX, and XLS parsing (`PapaParse` + `SheetJS`), multi-sheet Excel selection, searchable/sortable/paginated grid, automatic column profiling, IQR outlier and duplicate detection, correlation overview, and target suitability guidance.
- **Preprocessing Studio**: Missing-value imputation, categorical encoding (one-hot, label, ordinal), scaling (Standard, MinMax, Robust), outlier capping/removal, duplicate removal, column drop/rename/cast/reorder, and Undo/Redo/Reset history.
- **Visualization Studio**: 14 chart types (Bar, Horizontal Bar, Line, Area, Scatter, Bubble, Histogram, Box, Violin, Pie, Donut, Heatmap, Correlation Matrix, Pairwise Scatter) with zoom/pan, sampling, filtering, and PNG/SVG/CSV exports.
- **Feature Engineering Lab**: Safe non-`eval` mathematical transforms (`log1p`, `square`, `sqrt`), pairwise interactions (`multiply`, `ratio`, `sum`, `diff`), degree-2 polynomials, equal-width/quantile binning, date part extraction, and rare-category grouping.
- **Model Laboratory**: 12 supervised browser-native algorithms across Classification and Regression with Holdout, K-Fold, and Stratified K-Fold cross-validation.
- **Model Evaluation**: Confusion matrix, Accuracy, Macro/Weighted Precision/Recall/F1, binary ROC-AUC & PR-AUC curves, MAE, MSE, RMSE, R², actual-vs-predicted plots, and residual analysis.
- **Reports & Exports**: Structured 15-section scientific report exported to PDF, multi-sheet XLSX, CSV, JSON, and bundled ZIP packages.
- **4 Built-In Themes**: *ModelTrial Obsidian* (default `#09090F` obsidian + `#8B5CF6` purple + `#06B6D4` cyan), *Professional Dark*, *Professional Light*, and *Soft Lavender*.

---

## Supported ML Workflows

### Classification Algorithms (6)

- Logistic Regression
- Decision Tree Classifier
- Random Forest Classifier
- K-Nearest Neighbours Classifier (KNN)
- Gaussian Naive Bayes
- Linear Support Vector Machine (SVM)

### Regression Algorithms (6)

- Ridge Linear Regression
- Polynomial Regression
- Decision Tree Regressor
- Random Forest Regressor
- K-Nearest Neighbours Regressor (KNN)
- Linear Support Vector Regressor (SVR)

### Built-In Benchmark Datasets

- **Iris Botanical Classification** (`150 × 5`, multi-class classification)
- **District Housing Valuation** (`223 × 6`, regression with missing values, outliers, and duplicates)
- **Subscription Customer Churn** (`200 × 7`, mixed numeric/categorical/boolean binary classification with ID column)

---

## Target Audience

- **College & Engineering Students**: Learn end-to-end supervised ML workflows, data leakage prevention, and model trade-offs hands-on.
- **Educators & Institutions**: Run interactive classroom ML labs in any modern browser without accounts, paid APIs, or backend setup.
- **Researchers & Data Science Learners**: Inspect column quality, feature engineering impact, permutation importances, and residual errors.
- **Machine Learning Practitioners**: Prototype tabular baselines rapidly and export reproducible experiment packages.

---

## Technology Stack

- **Frontend Framework**: React 19, TypeScript, Vite 8
- **Styling**: Tailwind CSS v4 with CSS custom properties across 4 themes
- **Icons**: Lucide React
- **Browser Data Parsing & Export**: PapaParse (CSV), SheetJS `xlsx` (Excel), jsPDF + `jspdf-autotable` (PDF), JSZip (ZIP)
- **Local Persistence**: IndexedDB via `idb`
- **Testing**: Vitest, React Testing Library, `jsdom`
- **Package Manager & CI/CD**: Bun (`bun.lock`), GitHub Actions, GitHub Pages

---

## Screenshots

### Overview & Landing Studio (`ModelTrial Obsidian`)
![ModelTrial Studio Overview Hero in Obsidian Dark Theme](./docs/screenshots/mlbench-hero-dark.png)

### Overview in `Professional Light` Theme
![ModelTrial Studio Overview Hero in Professional Light Theme](./docs/screenshots/mlbench-hero-light.png)

### Dataset Explorer — Intelligence Center
![ModelTrial Studio Dataset Explorer showing Iris Botanical Classification](./docs/screenshots/mlbench-explorer.png)

### Experiment Arena — Side-by-Side Benchmarking
![ModelTrial Studio Experiment Arena Leaderboard and Comparison Bars](./docs/screenshots/mlbench-arena.png)

---

## Installation

Prerequisites: [Bun](https://bun.sh/) (matching `bun.lock`) and Node.js 20+ (Node 22 recommended).

```bash
bun install --frozen-lockfile
```

---

## Development

Start the local Vite development server on port `3000`:

```bash
bun run dev
```

Open `http://localhost:3000` in your browser.

Available scripts in `package.json`:

| Command | Description |
| --- | --- |
| `bun run dev` | Start Vite development server on `http://localhost:3000` |
| `bun run lint` | Run TypeScript static checks (`tsc --noEmit`) |
| `bun run typecheck` | Run TypeScript compiler validation (`tsc --noEmit`) |
| `bun run test` | Run automated Vitest unit and UI integration tests |
| `bun run test:watch` | Run Vitest in watch mode |
| `bun run build` | Build production static bundle into `dist/` |
| `bun run preview` | Preview the built `dist/` bundle locally |
| `bun run clean` | Remove `dist` build directory |

---

## Production Build

Standard root-path build:

```bash
bun run build
```

Subpath build for GitHub Pages (`https://YOUR-USERNAME.github.io/modeltrial-studio/`):

```bash
VITE_BASE_PATH=/modeltrial-studio/ bun run build
```

---

## Deployment

ModelTrial Studio builds to a static bundle in `dist/` and deploys for free on **GitHub Pages** using the preconfigured GitHub Actions workflow in `.github/workflows/deploy.yml`—with **zero terminal or CLI commands required**.

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for the step-by-step browser-only upload and GitHub Pages activation guide.

---

## Privacy and Data Handling

All dataset parsing, preprocessing, training, evaluation, explainability, and document exports execute strictly inside your browser. No data is uploaded to any server or third-party AI API.

See **[PRIVACY.md](./PRIVACY.md)** for storage details and limits.

---

## Project Structure

```text
modeltrial-studio/
├── .github/
│   └── workflows/
│       ├── ci.yml                # Automated Bun CI (lint, typecheck, test, build)
│       └── deploy.yml            # GitHub Pages static deployment workflow
├── docs/
│   └── screenshots/              # Verified application screenshots
├── public/
│   ├── assets/
│   │   ├── mlbench-icon.png      # 512x512 app icon
│   │   ├── mlbench-logo.png      # Dark-mode brand lockup
│   │   └── mlbench-logo-light.png# Light-mode brand lockup
│   ├── favicon.ico               # Multi-size ICO favicon (32x32, 48x48)
│   ├── favicon.svg               # Vector flask-and-nodes favicon
│   └── site.webmanifest          # Web application manifest
├── src/
│   ├── components/               # MLBenchLogo, AppShell, DataGrid, ChartCanvas, UI primitives
│   ├── config/                   # Constants, algorithm specs, 4 theme definitions
│   ├── core/                     # Pure TS ML engines (dataset, preprocessing, FE, ML, eval, XAI, health)
│   ├── features/                 # 12 domain views wired to LabContext
│   ├── services/                 # IndexedDB persistence (`idb`) & PDF/XLSX/CSV/JSON/ZIP exporters
│   ├── store/                    # LabContext shared state & hash router
│   ├── styles/                   # CSS variables & theme utilities
│   ├── tests/                    # Vitest core & UI integration tests
│   ├── types/                    # Central TypeScript interfaces
│   ├── utils/                    # Deterministic PRNG & formatters
│   └── workers/                  # Web Worker & async yield runner
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── bun.lock
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── ARCHITECTURE.md
├── DEVELOPMENT.md
├── DEPLOYMENT.md
├── TESTING.md
├── PRIVACY.md
└── LICENSE_STATUS.md
```

---

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System modules, leakage-free pipeline design, PRNG reproducibility, and static routing
- [DEVELOPMENT.md](./DEVELOPMENT.md) — Prerequisites, Bun setup, adding algorithms/transforms/themes
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Beginner-friendly GitHub web upload & GitHub Pages setup
- [TESTING.md](./TESTING.md) — Automated test coverage, commands, and known limitations
- [PRIVACY.md](./PRIVACY.md) — Browser-local computation, `IndexedDB` retention, and data clearing
- [LICENSE_STATUS.md](./LICENSE_STATUS.md) — Current software licensing status

---

## Contribution Guidelines

1. Install dependencies with `bun install --frozen-lockfile`.
2. Keep pure ML logic under `src/core/` decoupled from React views in `src/features/`.
3. Never commit secrets, `.env` files, or private datasets.
4. Ensure `bun run lint`, `bun run typecheck`, `bun run test`, and `bun run build` pass before opening a pull request against `main`.

---

## License Status

No open-source license has been formally assigned to this repository yet. See **[LICENSE_STATUS.md](./LICENSE_STATUS.md)** for full details.

---

## About Campus Fern

**ModelTrial Studio — A Campus Fern Product**

Campus Fern builds practical digital products and solutions designed to address real-world challenges for students, educators, institutions and professionals.
