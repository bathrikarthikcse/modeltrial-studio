export type ThemeId =
  | 'professional-light'
  | 'professional-dark'
  | 'soft-lavender'
  | 'black-purple';

export type RouteId =
  | 'overview'
  | 'explorer'
  | 'preprocessing'
  | 'visualization'
  | 'feature-engineering'
  | 'model-lab'
  | 'evaluation'
  | 'arena'
  | 'explainability'
  | 'history'
  | 'reports'
  | 'settings';

export type ColumnType = 'numeric' | 'categorical' | 'boolean' | 'date';
export type ProblemType = 'classification' | 'regression';

export type DataValue = string | number | boolean | null;
export type DataRow = Record<string, DataValue>;

export interface ColumnProfile {
  name: string;
  inferredType: ColumnType;
  count: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  isConstant: boolean;
  isPotentialId: boolean;
  // Numeric statistics
  mean?: number;
  median?: number;
  std?: number;
  min?: number;
  max?: number;
  q1?: number;
  q3?: number;
  iqr?: number;
  outlierCountIQR?: number;
  outlierCountZScore?: number;
  // Categorical / frequency distribution
  topValues: Array<{ value: string; count: number; pct: number }>;
  sampleValues: string[];
}

export interface DatasetQualitySummary {
  rowCount: number;
  colCount: number;
  missingCells: number;
  missingPct: number;
  duplicateRows: number;
  duplicateRowIndices: number[];
  totalOutliersIQR: number;
  constantColumns: string[];
  potentialIdColumns: string[];
  highCardinalityColumns: string[];
  typeCounts: Record<ColumnType, number>;
  correlations: {
    columns: string[];
    matrix: number[][];
    highPairs: Array<{ colA: string; colB: string; r: number }>;
  };
  classBalance?: Array<{ label: string; count: number; pct: number }>;
}

export interface Dataset {
  id: string;
  name: string;
  fingerprint: string;
  sourceType: 'csv' | 'xlsx' | 'xls' | 'sample';
  fileSizeBytes: number;
  sheetNames?: string[];
  activeSheet?: string;
  columns: string[];
  rows: DataRow[];
  columnTypes: Record<string, ColumnType>;
  profiles: Record<string, ColumnProfile>;
  quality: DatasetQualitySummary;
  createdAt: string;
}

export type MissingStrategy =
  | 'drop_rows'
  | 'drop_column'
  | 'mean'
  | 'median'
  | 'mode'
  | 'constant';

export type EncodingStrategy = 'label' | 'onehot' | 'ordinal';
export type ScalingStrategy = 'standard' | 'minmax' | 'robust';
export type OutlierMethod = 'iqr' | 'zscore';
export type OutlierAction = 'cap' | 'remove';

export type PreprocessingOperation =
  | {
      id: string;
      type: 'missing';
      column: string;
      strategy: MissingStrategy;
      constantValue?: string;
      createdAt: string;
    }
  | {
      id: string;
      type: 'encoding';
      column: string;
      strategy: EncodingStrategy;
      ordinalOrder?: string[];
      createdAt: string;
    }
  | {
      id: string;
      type: 'scaling';
      columns: string[];
      strategy: ScalingStrategy;
      createdAt: string;
    }
  | {
      id: string;
      type: 'duplicates';
      action: 'remove';
      createdAt: string;
    }
  | {
      id: string;
      type: 'outliers';
      column: string;
      method: OutlierMethod;
      action: OutlierAction;
      threshold: number;
      createdAt: string;
    }
  | {
      id: string;
      type: 'column_rename';
      column: string;
      newName: string;
      createdAt: string;
    }
  | {
      id: string;
      type: 'column_drop';
      columns: string[];
      createdAt: string;
    }
  | {
      id: string;
      type: 'column_cast';
      column: string;
      targetType: ColumnType;
      createdAt: string;
    }
  | {
      id: string;
      type: 'column_reorder';
      order: string[];
      createdAt: string;
    };

export type FeatureTransformType =
  | 'log1p'
  | 'square'
  | 'sqrt'
  | 'interaction_multiply'
  | 'interaction_ratio'
  | 'interaction_diff'
  | 'interaction_sum'
  | 'polynomial_deg2'
  | 'binning_equal_width'
  | 'binning_quantile'
  | 'date_extract'
  | 'rare_category_group';

export interface FeatureEngineeringOperation {
  id: string;
  type: FeatureTransformType;
  sourceColumns: string[];
  outputName: string;
  bins?: number;
  datePart?: 'year' | 'month' | 'day' | 'dayofweek';
  rareThresholdPct?: number;
  createdAt: string;
}

export type AlgorithmId =
  | 'logistic_regression'
  | 'decision_tree_classifier'
  | 'random_forest_classifier'
  | 'knn_classifier'
  | 'naive_bayes'
  | 'svm_classifier'
  | 'linear_regression'
  | 'polynomial_regression'
  | 'decision_tree_regressor'
  | 'random_forest_regressor'
  | 'knn_regressor'
  | 'svm_regressor';

export type ValidationStrategy = 'holdout' | 'kfold' | 'stratified_kfold';

export interface HyperparameterValues {
  [key: string]: number | string | boolean;
}

export interface ModelConfig {
  algorithm: AlgorithmId;
  problemType: ProblemType;
  targetColumn: string;
  featureColumns: string[];
  trainRatio: number; // e.g. 0.8
  randomSeed: number;
  validationStrategy: ValidationStrategy;
  cvFolds: number;
  hyperparameters: HyperparameterValues;
}

export interface ClassificationMetrics {
  accuracy: number;
  precisionMacro: number;
  recallMacro: number;
  f1Macro: number;
  precisionWeighted: number;
  recallWeighted: number;
  f1Weighted: number;
  labels: string[];
  confusionMatrix: number[][];
  rocAuc?: number;
  rocCurve?: Array<{ fpr: number; tpr: number; threshold: number }>;
  prAuc?: number;
  prCurve?: Array<{ recall: number; precision: number; threshold: number }>;
}

export interface RegressionMetrics {
  mae: number;
  mse: number;
  rmse: number;
  r2: number;
}

export interface EvaluationResult {
  problemType: ProblemType;
  trainCount: number;
  testCount: number;
  trainMetrics: ClassificationMetrics | RegressionMetrics;
  testMetrics: ClassificationMetrics | RegressionMetrics;
  cvFoldScores?: number[];
  cvMeanScore?: number;
  cvStdScore?: number;
  cvMetricName?: string;
  yTrueTest: DataValue[];
  yPredTest: DataValue[];
  yProbTest?: number[][]; // class probabilities aligned with labels
  residuals?: number[];
  testRowIndices: number[];
}

export interface FeatureImportanceItem {
  feature: string;
  importance: number;
  normalized: number;
}

export interface TrainedModelResult {
  id: string;
  name: string;
  config: ModelConfig;
  datasetId: string;
  datasetName: string;
  datasetFingerprint: string;
  preprocessingOps: PreprocessingOperation[];
  featureEngineeringOps: FeatureEngineeringOperation[];
  effectiveFeatureNames: string[];
  evaluation: EvaluationResult;
  modelFeatureImportance: FeatureImportanceItem[];
  permutationImportance: FeatureImportanceItem[];
  trainingTimeMs: number;
  warnings: string[];
  createdAt: string;
  // Serialized lightweight predictor descriptor for local explanation & 2D boundary
  predictFn?: (row: DataRow) => { prediction: DataValue; probabilities?: number[] };
}

export interface PreprocessingImpactReport {
  beforeRowCount: number;
  afterRowCount: number;
  beforeColCount: number;
  afterColCount: number;
  beforeMissing: number;
  afterMissing: number;
  beforeDuplicates: number;
  afterDuplicates: number;
  beforeOutliers: number;
  afterOutliers: number;
  distributionShifts: Array<{
    column: string;
    beforeMean?: number;
    afterMean?: number;
    beforeStd?: number;
    afterStd?: number;
    beforeUnique: number;
    afterUnique: number;
  }>;
  modelComparison?: {
    problemType: ProblemType;
    metricName: string;
    beforeTrainScore: number;
    beforeTestScore: number;
    afterTrainScore: number;
    afterTestScore: number;
    deltaTestScore: number;
    algorithmName: string;
    explanation: string;
  };
}

export type ChartType =
  | 'bar'
  | 'horizontal_bar'
  | 'line'
  | 'area'
  | 'scatter'
  | 'bubble'
  | 'histogram'
  | 'box'
  | 'violin'
  | 'pie'
  | 'donut'
  | 'heatmap'
  | 'correlation_matrix'
  | 'pairwise';

export interface ChartConfig {
  id: string;
  title: string;
  type: ChartType;
  xColumn: string;
  yColumn?: string;
  sizeColumn?: string;
  groupColumn?: string;
  aggregation: 'none' | 'mean' | 'sum' | 'count' | 'median';
  xLabel?: string;
  yLabel?: string;
  showLegend: boolean;
  maxSampleRows: number;
  filterColumn?: string;
  filterValue?: string;
  createdAt: string;
}

export type DiagnosticSeverity = 'high' | 'medium' | 'low' | 'info';

export interface HealthDiagnostic {
  id: string;
  name: string;
  severity: DiagnosticSeverity;
  evidence: string;
  explanation: string;
  recommendation: string;
  resolved: boolean;
}

export interface SavedExperiment {
  id: string;
  name: string;
  notes?: string;
  datasetFingerprint: string;
  datasetName: string;
  rowCount: number;
  colCount: number;
  targetColumn: string;
  selectedFeatures: string[];
  preprocessingOps: PreprocessingOperation[];
  featureEngineeringOps: FeatureEngineeringOperation[];
  modelConfig: ModelConfig;
  evaluation: Omit<EvaluationResult, 'yProbTest'>;
  modelFeatureImportance: FeatureImportanceItem[];
  permutationImportance: FeatureImportanceItem[];
  diagnostics: HealthDiagnostic[];
  trainingTimeMs: number;
  timestamp: string;
  appVersion: string;
}

export interface ArenaComparison {
  id: string;
  name: string;
  datasetName: string;
  datasetFingerprint: string;
  problemType: ProblemType;
  targetColumn: string;
  rankMetric: string;
  randomSeed: number;
  trainRatio: number;
  results: TrainedModelResult[];
  createdAt: string;
}

export interface AppSettings {
  theme: ThemeId;
  defaultTrainRatio: number;
  defaultRandomSeed: number;
  maxChartSampleRows: number;
  autoRunHealthChecks: boolean;
}
