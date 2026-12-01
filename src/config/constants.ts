import { AppSettings, RouteId } from '../types';

export const APP_VERSION = '1.0.0';
export const APP_NAME = 'ModelTrial Studio';
export const APP_DESCRIPTOR = 'Machine Learning Experimentation Studio';
export const APP_TAGLINE = 'Experiment. Evaluate. Evolve.';
export const APP_WORKFLOW_TAGLINE = 'Explore Data. Experiment with Models. Understand Every Result.';
export const PARENT_BRAND_NAME = 'Campus Fern';
export const BRAND_ATTRIBUTION = 'A Campus Fern Product';
export const CAMPUS_FERN_DESCRIPTION =
  'Campus Fern builds practical digital products and solutions designed to address real-world challenges for students, educators, institutions and professionals.';
export const CAMPUS_FERN_URL = '#about-campus-fern';

export const FILE_LIMITS = {
  maxFileSizeBytes: 50 * 1024 * 1024, // 50 MB client safety limit
  recommendedMaxRows: 50000,
  chartDefaultSampleRows: 1500,
  acceptedExtensions: ['.csv', '.xlsx', '.xls'],
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'black-purple',
  defaultTrainRatio: 0.8,
  defaultRandomSeed: 42,
  maxChartSampleRows: 1500,
  autoRunHealthChecks: true,
};

export interface NavItemConfig {
  id: RouteId;
  label: string;
  shortLabel: string;
  section: 'data' | 'modeling' | 'analysis' | 'system';
  description: string;
}

export const NAVIGATION_ITEMS: NavItemConfig[] = [
  {
    id: 'overview',
    label: 'Overview',
    shortLabel: 'Overview',
    section: 'data',
    description: 'Workspace summary, dataset health, recent runs, and quick entry points',
  },
  {
    id: 'explorer',
    label: 'Dataset Explorer',
    shortLabel: 'Dataset',
    section: 'data',
    description: 'Upload CSV/XLSX, inspect data grid, column profiles, quality, and target',
  },
  {
    id: 'preprocessing',
    label: 'Preprocessing Studio',
    shortLabel: 'Preprocess',
    section: 'data',
    description: 'Leakage-free cleaning, encoding, scaling, and Preprocessing Impact Analyzer',
  },
  {
    id: 'visualization',
    label: 'Visualization Studio',
    shortLabel: 'Visualize',
    section: 'data',
    description: 'Interactive statistical charts, correlation matrices, and SVG/PNG/CSV export',
  },
  {
    id: 'feature-engineering',
    label: 'Feature Engineering Lab',
    shortLabel: 'Features',
    section: 'data',
    description: 'Mathematical transforms, interactions, polynomials, binning, and date parts',
  },
  {
    id: 'model-lab',
    label: 'Model Laboratory',
    shortLabel: 'Model Lab',
    section: 'modeling',
    description: 'Configure algorithms, hyperparameters, validation strategy, and train locally',
  },
  {
    id: 'evaluation',
    label: 'Model Evaluation',
    shortLabel: 'Evaluation',
    section: 'modeling',
    description: 'Holdout & CV metrics, confusion matrix, ROC/PR curves, and residual plots',
  },
  {
    id: 'arena',
    label: 'Experiment Arena',
    shortLabel: 'Arena',
    section: 'modeling',
    description: 'Benchmark multiple models on identical splits and rank trade-offs',
  },
  {
    id: 'explainability',
    label: 'Explainability Studio',
    shortLabel: 'Explain',
    section: 'analysis',
    description: 'Permutation importance, local prediction attribution, error analysis, 2D boundaries',
  },
  {
    id: 'history',
    label: 'Experiment History',
    shortLabel: 'History',
    section: 'analysis',
    description: 'Reproducibility Lab, IndexedDB experiment registry, and Health Checker',
  },
  {
    id: 'reports',
    label: 'Reports & Exports',
    shortLabel: 'Reports',
    section: 'system',
    description: 'Structured 15-section scientific report and PDF/XLSX/CSV/JSON/ZIP exports',
  },
  {
    id: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    section: 'system',
    description: 'Theme selection, reproducibility defaults, and local browser storage controls',
  },
];
