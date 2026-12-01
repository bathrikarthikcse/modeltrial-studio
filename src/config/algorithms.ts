import { AlgorithmId, HyperparameterValues, ProblemType } from '../types';

export interface HyperparameterSpec {
  key: string;
  label: string;
  type: 'number' | 'select' | 'boolean';
  defaultValue: number | string | boolean;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: string; label: string }>;
  description: string;
}

export interface AlgorithmSpec {
  id: AlgorithmId;
  name: string;
  problemType: ProblemType;
  supportsProbabilities: boolean;
  supportsFeatureImportance: boolean;
  summary: string;
  complexityNote: string;
  hyperparameters: HyperparameterSpec[];
}

export const ALGORITHMS: Record<AlgorithmId, AlgorithmSpec> = {
  logistic_regression: {
    id: 'logistic_regression',
    name: 'Logistic Regression',
    problemType: 'classification',
    supportsProbabilities: true,
    supportsFeatureImportance: true,
    summary: 'Linear log-odds classifier optimized with L2-regularized gradient descent (supports binary & multinomial OvR).',
    complexityNote: 'Fast, interpretable linear weights; assumes additive linear separability.',
    hyperparameters: [
      {
        key: 'learningRate',
        label: 'Learning Rate',
        type: 'number',
        defaultValue: 0.1,
        min: 0.001,
        max: 2.0,
        step: 0.01,
        description: 'Step size during gradient descent optimization.',
      },
      {
        key: 'maxIter',
        label: 'Max Iterations',
        type: 'number',
        defaultValue: 300,
        min: 50,
        max: 2000,
        step: 50,
        description: 'Maximum optimization epochs over the training set.',
      },
      {
        key: 'l2',
        label: 'L2 Regularization (λ)',
        type: 'number',
        defaultValue: 0.01,
        min: 0,
        max: 10,
        step: 0.01,
        description: 'Penalizes large coefficients to reduce overfitting.',
      },
    ],
  },
  decision_tree_classifier: {
    id: 'decision_tree_classifier',
    name: 'Decision Tree Classifier',
    problemType: 'classification',
    supportsProbabilities: true,
    supportsFeatureImportance: true,
    summary: 'CART recursive partitioning classifier using Gini impurity reduction.',
    complexityNote: 'Captures non-linear thresholds; prone to overfitting if max depth is unrestricted.',
    hyperparameters: [
      {
        key: 'maxDepth',
        label: 'Max Depth',
        type: 'number',
        defaultValue: 6,
        min: 1,
        max: 20,
        step: 1,
        description: 'Maximum levels of splits allowed in the tree.',
      },
      {
        key: 'minSamplesSplit',
        label: 'Min Samples Split',
        type: 'number',
        defaultValue: 4,
        min: 2,
        max: 50,
        step: 1,
        description: 'Minimum number of samples required to split an internal node.',
      },
    ],
  },
  random_forest_classifier: {
    id: 'random_forest_classifier',
    name: 'Random Forest Classifier',
    problemType: 'classification',
    supportsProbabilities: true,
    supportsFeatureImportance: true,
    summary: 'Bootstrap-aggregated ensemble of CART trees with random feature subsampling at each split.',
    complexityNote: 'Strong baseline for tabular classification; reduces variance over a single tree.',
    hyperparameters: [
      {
        key: 'nEstimators',
        label: 'Number of Trees',
        type: 'number',
        defaultValue: 25,
        min: 5,
        max: 100,
        step: 5,
        description: 'Total decision trees averaged in the ensemble.',
      },
      {
        key: 'maxDepth',
        label: 'Max Tree Depth',
        type: 'number',
        defaultValue: 6,
        min: 2,
        max: 16,
        step: 1,
        description: 'Maximum depth of each individual tree.',
      },
      {
        key: 'minSamplesSplit',
        label: 'Min Samples Split',
        type: 'number',
        defaultValue: 4,
        min: 2,
        max: 30,
        step: 1,
        description: 'Minimum node sample count before attempting a split.',
      },
    ],
  },
  knn_classifier: {
    id: 'knn_classifier',
    name: 'K-Nearest Neighbours Classifier',
    problemType: 'classification',
    supportsProbabilities: true,
    supportsFeatureImportance: false,
    summary: 'Instance-based classifier voting across the K closest training samples in feature space.',
    complexityNote: 'Sensitive to feature scaling and irrelevant dimensions.',
    hyperparameters: [
      {
        key: 'k',
        label: 'Neighbours (K)',
        type: 'number',
        defaultValue: 5,
        min: 1,
        max: 35,
        step: 1,
        description: 'Number of nearest neighbors consulted per prediction.',
      },
      {
        key: 'metric',
        label: 'Distance Metric',
        type: 'select',
        defaultValue: 'euclidean',
        options: [
          { value: 'euclidean', label: 'Euclidean (L2)' },
          { value: 'manhattan', label: 'Manhattan (L1)' },
        ],
        description: 'Geometry used to measure distance between samples.',
      },
      {
        key: 'weighted',
        label: 'Inverse-Distance Weighting',
        type: 'boolean',
        defaultValue: true,
        description: 'Give closer neighbors higher voting weight.',
      },
    ],
  },
  naive_bayes: {
    id: 'naive_bayes',
    name: 'Gaussian Naive Bayes',
    problemType: 'classification',
    supportsProbabilities: true,
    supportsFeatureImportance: false,
    summary: 'Probabilistic Bayes classifier modeling conditional feature likelihoods as Gaussian distributions.',
    complexityNote: 'Very fast even on small datasets; assumes conditional independence across features.',
    hyperparameters: [
      {
        key: 'varSmoothing',
        label: 'Variance Smoothing',
        type: 'number',
        defaultValue: 1e-6,
        min: 1e-9,
        max: 1e-1,
        step: 1e-5,
        description: 'Portion of largest variance added to all variances for numerical stability.',
      },
    ],
  },
  svm_classifier: {
    id: 'svm_classifier',
    name: 'Linear Support Vector Machine',
    problemType: 'classification',
    supportsProbabilities: true,
    supportsFeatureImportance: true,
    summary: 'Maximum-margin linear SVM trained via hinge-loss subgradient optimization (binary & OvR).',
    complexityNote: 'Effective in high-dimensional standardized feature spaces.',
    hyperparameters: [
      {
        key: 'c',
        label: 'Regularization (C)',
        type: 'number',
        defaultValue: 1.0,
        min: 0.01,
        max: 20,
        step: 0.1,
        description: 'Trade-off between wide margin and training hinge-loss violations.',
      },
      {
        key: 'maxIter',
        label: 'Epochs',
        type: 'number',
        defaultValue: 250,
        min: 50,
        max: 1500,
        step: 50,
        description: 'Optimization passes over the training samples.',
      },
    ],
  },
  linear_regression: {
    id: 'linear_regression',
    name: 'Linear Regression (Ridge OLS)',
    problemType: 'regression',
    supportsProbabilities: false,
    supportsFeatureImportance: true,
    summary: 'Exact closed-form normal equation solver with optional L2 Ridge penalty.',
    complexityNote: 'Directly estimates linear feature coefficients; sensitive to collinearity when λ=0.',
    hyperparameters: [
      {
        key: 'l2',
        label: 'Ridge Penalty (λ)',
        type: 'number',
        defaultValue: 0.001,
        min: 0,
        max: 50,
        step: 0.05,
        description: 'L2 regularization stabilizes correlated features.',
      },
    ],
  },
  polynomial_regression: {
    id: 'polynomial_regression',
    name: 'Polynomial Regression',
    problemType: 'regression',
    supportsProbabilities: false,
    supportsFeatureImportance: true,
    summary: 'Expands numeric features up to degree D (squared/cubic terms) followed by Ridge regression.',
    complexityNote: 'Captures smooth curvature; high degrees can extrapolate sharply.',
    hyperparameters: [
      {
        key: 'degree',
        label: 'Polynomial Degree',
        type: 'number',
        defaultValue: 2,
        min: 2,
        max: 4,
        step: 1,
        description: 'Maximum power expansion applied to numeric predictors.',
      },
      {
        key: 'l2',
        label: 'Ridge Penalty (λ)',
        type: 'number',
        defaultValue: 0.1,
        min: 0,
        max: 50,
        step: 0.05,
        description: 'Stabilizes expanded polynomial terms against overfitting.',
      },
    ],
  },
  decision_tree_regressor: {
    id: 'decision_tree_regressor',
    name: 'Decision Tree Regression',
    problemType: 'regression',
    supportsProbabilities: false,
    supportsFeatureImportance: true,
    summary: 'CART regression tree minimizing within-leaf MSE variance.',
    complexityNote: 'Produces piecewise-constant predictions; cannot extrapolate beyond training range.',
    hyperparameters: [
      {
        key: 'maxDepth',
        label: 'Max Depth',
        type: 'number',
        defaultValue: 6,
        min: 1,
        max: 20,
        step: 1,
        description: 'Maximum tree split depth.',
      },
      {
        key: 'minSamplesSplit',
        label: 'Min Samples Split',
        type: 'number',
        defaultValue: 4,
        min: 2,
        max: 50,
        step: 1,
        description: 'Minimum samples required to split an internal node.',
      },
    ],
  },
  random_forest_regressor: {
    id: 'random_forest_regressor',
    name: 'Random Forest Regression',
    problemType: 'regression',
    supportsProbabilities: false,
    supportsFeatureImportance: true,
    summary: 'Bootstrap ensemble of regression trees averaging leaf predictions.',
    complexityNote: 'Robust non-linear regressor; handles mixed feature scales naturally.',
    hyperparameters: [
      {
        key: 'nEstimators',
        label: 'Number of Trees',
        type: 'number',
        defaultValue: 25,
        min: 5,
        max: 100,
        step: 5,
        description: 'Number of regression trees in the forest.',
      },
      {
        key: 'maxDepth',
        label: 'Max Tree Depth',
        type: 'number',
        defaultValue: 6,
        min: 2,
        max: 16,
        step: 1,
        description: 'Maximum depth of each tree.',
      },
      {
        key: 'minSamplesSplit',
        label: 'Min Samples Split',
        type: 'number',
        defaultValue: 4,
        min: 2,
        max: 30,
        step: 1,
        description: 'Minimum samples required to split a node.',
      },
    ],
  },
  knn_regressor: {
    id: 'knn_regressor',
    name: 'K-Nearest Neighbours Regression',
    problemType: 'regression',
    supportsProbabilities: false,
    supportsFeatureImportance: false,
    summary: 'Predicts target by averaging the K nearest training samples in standardized space.',
    complexityNote: 'Non-parametric local smoothing; sensitive to feature scaling.',
    hyperparameters: [
      {
        key: 'k',
        label: 'Neighbours (K)',
        type: 'number',
        defaultValue: 5,
        min: 1,
        max: 35,
        step: 1,
        description: 'Number of nearest neighbors averaged per prediction.',
      },
      {
        key: 'metric',
        label: 'Distance Metric',
        type: 'select',
        defaultValue: 'euclidean',
        options: [
          { value: 'euclidean', label: 'Euclidean (L2)' },
          { value: 'manhattan', label: 'Manhattan (L1)' },
        ],
        description: 'Distance metric in feature space.',
      },
      {
        key: 'weighted',
        label: 'Inverse-Distance Weighting',
        type: 'boolean',
        defaultValue: true,
        description: 'Weight closer neighbors more heavily in average.',
      },
    ],
  },
  svm_regressor: {
    id: 'svm_regressor',
    name: 'Linear Support Vector Regression',
    problemType: 'regression',
    supportsProbabilities: false,
    supportsFeatureImportance: true,
    summary: 'Epsilon-insensitive linear SVR minimizing tube deviations with L2 regularization.',
    complexityNote: 'Resistant to moderate outliers outside the epsilon margin.',
    hyperparameters: [
      {
        key: 'c',
        label: 'Regularization (C)',
        type: 'number',
        defaultValue: 1.0,
        min: 0.05,
        max: 20,
        step: 0.1,
        description: 'Penalty weight for errors outside epsilon tube.',
      },
      {
        key: 'epsilon',
        label: 'Epsilon Tube (ε)',
        type: 'number',
        defaultValue: 0.1,
        min: 0.01,
        max: 2.0,
        step: 0.05,
        description: 'Insensitive margin width where errors are not penalized.',
      },
      {
        key: 'maxIter',
        label: 'Epochs',
        type: 'number',
        defaultValue: 250,
        min: 50,
        max: 1500,
        step: 50,
        description: 'Gradient descent passes.',
      },
    ],
  },
};

export function getAlgorithmsForProblem(problemType: ProblemType): AlgorithmSpec[] {
  return Object.values(ALGORITHMS).filter((a) => a.problemType === problemType);
}

export function getDefaultHyperparameters(algorithmId: AlgorithmId): HyperparameterValues {
  const spec = ALGORITHMS[algorithmId];
  const values: HyperparameterValues = {};
  for (const hp of spec.hyperparameters) {
    values[hp.key] = hp.defaultValue;
  }
  return values;
}
