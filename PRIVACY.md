# Privacy & Local Storage Policy — MLBench

## 100% Local Browser Processing

- All CSV, XLSX, and XLS files uploaded into MLBench are parsed strictly inside your browser using client-side JavaScript (`PapaParse` and `SheetJS`).
- Preprocessing, feature engineering, model training, cross-validation, explainability, health checks, charting, and PDF/XLSX/CSV/JSON/ZIP report generation run solely in local browser memory.
- No uploaded datasets, model weights, predictions, or experiment metadata are transmitted to external servers, telemetry trackers, or generative AI APIs.

## Local Browser Storage (`IndexedDB`)

- Saved experiments, saved chart configurations, Experiment Arena comparisons, and user preferences are stored locally in your browser's `IndexedDB` database (`ml_experiment_lab_db`, preserved across updates so existing saved experiments are not lost).
- Active datasets with up to 15,000 rows are cached locally for reload convenience. Larger datasets (`>15,000` rows) remain in active memory only to respect browser storage quotas; re-upload the original dataset file if you reopen the browser tab later.
- You can inspect counts or erase all locally stored data at any time via **Settings → Clear Local IndexedDB Data**.

## Third-Party Assets

- Typography (`Plus Jakarta Sans` and `IBM Plex Mono`) is loaded from Google Fonts in `index.html` with standard system font fallbacks if offline.
