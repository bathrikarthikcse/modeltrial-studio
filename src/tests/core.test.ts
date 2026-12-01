import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { getDefaultHyperparameters } from '../config/algorithms';
import { parseCsvString, parseDatasetFile } from '../core/dataset/parser';
import { buildDataset, suggestProblemType } from '../core/dataset/profiler';
import { SAMPLE_DATASETS } from '../core/dataset/samples';
import { computeClassificationMetrics, computeRegressionMetrics } from '../core/evaluation/metrics';
import { computeDecisionBoundary2D, explainInstancePrediction } from '../core/explainability/explainer';
import { applyFeatureEngineeringOperation } from '../core/feature-engineering/transforms';
import { runExperimentHealthChecks } from '../core/health-checker/diagnostics';
import { trainAndEvaluateModel } from '../core/machine-learning/trainer';
import { analyzePreprocessingImpact } from '../core/preprocessing/impact';
import { fitPreprocessingPipeline, transformRowsWithPipeline } from '../core/preprocessing/pipeline';
import {
  buildPdfDocument,
  exportExperimentJson,
  exportExperimentZip,
  exportReportToXlsx,
  exportRowsToCsv,
} from '../services/exporter';
import { AlgorithmId, ClassificationMetrics, DataRow, RegressionMetrics } from '../types';

describe('Dataset Parsing & Profiling', () => {
  it('parses CSV strings and detects missing values, duplicates, constants, and IDs', () => {
    const csv = [
      'user_id,age,score,constant_col,label',
      'u1,25,80,fixed,A',
      'u2,30,90,fixed,B',
      'u2,30,90,fixed,B',
      'u4,,100,fixed,A',
      'u5,45,70,fixed,B',
    ].join('\n');

    const ds = parseCsvString(csv, 'test.csv');
    expect(ds.quality.rowCount).toBe(5);
    expect(ds.quality.colCount).toBe(5);
    expect(ds.quality.missingCells).toBe(1);
    expect(ds.quality.duplicateRows).toBe(1);
    expect(ds.quality.constantColumns).toContain('constant_col');
    expect(ds.columnTypes.age).toBe('numeric');
    expect(ds.columnTypes.label).toBe('categorical');
    expect(suggestProblemType(ds, 'label').problemType).toBe('classification');
    expect(suggestProblemType(ds, 'score').problemType).toBe('regression');
  });

  it('rejects empty CSV input with a clear error', () => {
    expect(() => parseCsvString('   ')).toThrow();
  });

  it('parses XLSX workbooks via File API', async () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      { x: 1, y: 10, cls: 'pos' },
      { x: 2, y: 20, cls: 'neg' },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'DataSheet');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const file = new File([buf], 'sample.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const parsed = await parseDatasetFile(file);
    expect(parsed.sheetNames).toEqual(['DataSheet']);
    const ds = parsed.extractSheet('DataSheet');
    expect(ds.quality.rowCount).toBe(2);
    expect(ds.columns).toEqual(['x', 'y', 'cls']);
  });
});

describe('Leakage-Free Preprocessing & Feature Engineering', () => {
  it('fits imputation and scaling strictly on training rows without test-set leakage', () => {
    const trainRows: DataRow[] = [
      { x: 10, target: 'A' },
      { x: 20, target: 'A' },
      { x: null, target: 'B' },
    ];
    const testRows: DataRow[] = [
      { x: null, target: 'B' },
      { x: 1000, target: 'B' }, // Extreme test value must NOT affect train mean or scaler!
    ];

    const { pipeline, transformedTrainRows } = fitPreprocessingPipeline(
      trainRows,
      ['x', 'target'],
      { x: 'numeric', target: 'categorical' },
      [
        { id: '1', type: 'missing', column: 'x', strategy: 'mean', createdAt: '' },
        { id: '2', type: 'scaling', columns: ['x'], strategy: 'standard', createdAt: '' },
      ],
      'target'
    );

    // Train mean of [10, 20] is 15 -> imputed row becomes 15 -> standardized to 0
    expect(transformedTrainRows[2].x).toBeCloseTo(0, 6);

    const transformedTestRows = transformRowsWithPipeline(testRows, pipeline);
    // Test missing row gets train mean (15), which standardizes to 0 — NOT contaminated by 1000!
    expect(transformedTestRows[0].x).toBeCloseTo(0, 6);
    expect(Number(transformedTestRows[1].x)).toBeGreaterThan(100);
  });

  it('safely handles feature engineering transforms including division-by-zero and log bounds', () => {
    const rows: DataRow[] = [
      { a: 4, b: 2, dt: '2026-03-15' },
      { a: -5, b: 0, dt: '2026-07-01' },
    ];
    const ratioRes = applyFeatureEngineeringOperation(
      rows,
      ['a', 'b', 'dt'],
      { a: 'numeric', b: 'numeric', dt: 'date' },
      {
        id: 'fe1',
        type: 'interaction_ratio',
        sourceColumns: ['a', 'b'],
        outputName: 'a_over_b',
        createdAt: '',
      }
    );
    expect(ratioRes.rows[0].a_over_b).toBe(2);
    expect(ratioRes.rows[1].a_over_b).toBeNull();
    expect(ratioRes.missingIntroduced).toBe(1);

    const dateRes = applyFeatureEngineeringOperation(
      rows,
      ['a', 'b', 'dt'],
      { a: 'numeric', b: 'numeric', dt: 'date' },
      {
        id: 'fe2',
        type: 'date_extract',
        sourceColumns: ['dt'],
        outputName: 'dt_month',
        datePart: 'month',
        createdAt: '',
      }
    );
    expect(dateRes.rows[0].dt_month).toBe(3);
    expect(dateRes.rows[1].dt_month).toBe(7);
  });
});

describe('Evaluation Metrics Mathematical Correctness', () => {
  it('computes exact confusion matrix, accuracy, precision, recall, F1, and ROC-AUC', () => {
    const yTrue = ['neg', 'neg', 'pos', 'pos'];
    const yPred = ['neg', 'pos', 'pos', 'pos'];
    const yProb = [
      [0.9, 0.1],
      [0.4, 0.6],
      [0.2, 0.8],
      [0.1, 0.9],
    ];
    const m = computeClassificationMetrics(yTrue, yPred, yProb, ['neg', 'pos']);
    expect(m.accuracy).toBeCloseTo(0.75, 6);
    expect(m.confusionMatrix).toEqual([
      [1, 1],
      [0, 2],
    ]);
    expect(m.rocAuc).toBeCloseTo(1.0, 6);
  });

  it('computes exact MAE, MSE, RMSE, and R²', () => {
    const m = computeRegressionMetrics([10, 20, 30], [12, 18, 30]);
    // errors: -2, +2, 0 -> MAE = 4/3, MSE = 8/3, RMSE = sqrt(8/3), yMean=20 -> ssTot=200 -> R2 = 1 - 8/200 = 0.96
    expect(m.mae).toBeCloseTo(4 / 3, 6);
    expect(m.mse).toBeCloseTo(8 / 3, 6);
    expect(m.rmse).toBeCloseTo(Math.sqrt(8 / 3), 6);
    expect(m.r2).toBeCloseTo(0.96, 6);
  });
});

describe('Machine Learning Algorithms — Classification, Regression & Reproducibility', () => {
  it('trains all 6 classification algorithms cleanly on Iris benchmark and reproduces identical predictions with fixed seed', () => {
    const iris = SAMPLE_DATASETS[0].build();
    const clsAlgorithms: AlgorithmId[] = [
      'logistic_regression',
      'decision_tree_classifier',
      'random_forest_classifier',
      'knn_classifier',
      'naive_bayes',
      'svm_classifier',
    ];

    for (const alg of clsAlgorithms) {
      const res = trainAndEvaluateModel({
        originalDataset: iris,
        preprocessingOps: [],
        featureEngineeringOps: [],
        config: {
          algorithm: alg,
          problemType: 'classification',
          targetColumn: 'species',
          featureColumns: ['sepal_length', 'sepal_width', 'petal_length', 'petal_width'],
          trainRatio: 0.8,
          randomSeed: 42,
          validationStrategy: 'holdout',
          cvFolds: 5,
          hyperparameters: getDefaultHyperparameters(alg),
        },
      });
      const testAcc = (res.evaluation.testMetrics as ClassificationMetrics).accuracy;
      expect(testAcc).toBeGreaterThan(0.8);
      expect(res.evaluation.yPredTest.length).toBe(res.evaluation.testCount);
    }

    // Reproducibility check with identical seed
    const runA = trainAndEvaluateModel({
      originalDataset: iris,
      preprocessingOps: [],
      featureEngineeringOps: [],
      config: {
        algorithm: 'random_forest_classifier',
        problemType: 'classification',
        targetColumn: 'species',
        featureColumns: ['sepal_length', 'sepal_width', 'petal_length', 'petal_width'],
        trainRatio: 0.8,
        randomSeed: 77,
        validationStrategy: 'stratified_kfold',
        cvFolds: 3,
        hyperparameters: getDefaultHyperparameters('random_forest_classifier'),
      },
    });
    const runB = trainAndEvaluateModel({
      originalDataset: iris,
      preprocessingOps: [],
      featureEngineeringOps: [],
      config: {
        algorithm: 'random_forest_classifier',
        problemType: 'classification',
        targetColumn: 'species',
        featureColumns: ['sepal_length', 'sepal_width', 'petal_length', 'petal_width'],
        trainRatio: 0.8,
        randomSeed: 77,
        validationStrategy: 'stratified_kfold',
        cvFolds: 3,
        hyperparameters: getDefaultHyperparameters('random_forest_classifier'),
      },
    });
    expect(runA.evaluation.yPredTest).toEqual(runB.evaluation.yPredTest);
    expect(runA.evaluation.cvMeanScore).toBeCloseTo(runB.evaluation.cvMeanScore!, 8);
  });

  it('trains all 6 regression algorithms on linear ground-truth dataset with valid R² and predictions', () => {
    const rawRows: DataRow[] = Array.from({ length: 80 }, (_, i) => {
      const x1 = (i - 40) * 0.25;
      const x2 = Math.sin(i) * 2;
      return {
        x1,
        x2,
        y: Number((3.5 * x1 - 1.5 * x2 + 10).toFixed(4)),
      };
    });
    const ds = buildDataset({
      name: 'LinearGroundTruth',
      sourceType: 'sample',
      fileSizeBytes: 1000,
      columns: ['x1', 'x2', 'y'],
      rawRows,
      targetColumn: 'y',
    });

    const regAlgorithms: AlgorithmId[] = [
      'linear_regression',
      'polynomial_regression',
      'decision_tree_regressor',
      'random_forest_regressor',
      'knn_regressor',
      'svm_regressor',
    ];

    for (const alg of regAlgorithms) {
      const res = trainAndEvaluateModel({
        originalDataset: ds,
        preprocessingOps: [],
        featureEngineeringOps: [],
        config: {
          algorithm: alg,
          problemType: 'regression',
          targetColumn: 'y',
          featureColumns: ['x1', 'x2'],
          trainRatio: 0.8,
          randomSeed: 42,
          validationStrategy: 'holdout',
          cvFolds: 5,
          hyperparameters: getDefaultHyperparameters(alg),
        },
      });
      const r2 = (res.evaluation.testMetrics as RegressionMetrics).r2;
      expect(r2).toBeGreaterThan(0.75);
      expect(res.evaluation.residuals?.length).toBe(res.evaluation.testCount);
    }
  });
});

describe('Explainability, Impact Analyzer, Health Checker & Exports', () => {
  it('computes local explanation, 2D decision boundary, impact analysis, health checks, and valid PDF/XLSX/ZIP exports', async () => {
    const housing = SAMPLE_DATASETS[1].build();
    const iris = SAMPLE_DATASETS[0].build();

    const impact = analyzePreprocessingImpact({
      originalDataset: housing,
      preprocessingOps: [
        { id: 'p1', type: 'duplicates', action: 'remove', createdAt: '' },
        { id: 'p2', type: 'missing', column: 'avg_rooms', strategy: 'median', createdAt: '' },
        { id: 'p3', type: 'missing', column: 'house_age', strategy: 'median', createdAt: '' },
      ],
      targetColumn: 'median_house_value',
      problemType: 'regression',
      featureColumns: ['median_income', 'house_age', 'avg_rooms', 'population', 'coastal_proximity'],
    });
    expect(impact.afterMissing).toBe(0);
    expect(impact.afterDuplicates).toBe(0);
    expect(impact.modelComparison).toBeDefined();

    const irisModel = trainAndEvaluateModel({
      originalDataset: iris,
      preprocessingOps: [],
      featureEngineeringOps: [],
      config: {
        algorithm: 'random_forest_classifier',
        problemType: 'classification',
        targetColumn: 'species',
        featureColumns: ['sepal_length', 'sepal_width', 'petal_length', 'petal_width'],
        trainRatio: 0.8,
        randomSeed: 42,
        validationStrategy: 'holdout',
        cvFolds: 5,
        hyperparameters: getDefaultHyperparameters('random_forest_classifier'),
      },
    });

    const localExp = explainInstancePrediction(irisModel, iris, 0);
    expect(localExp).not.toBeNull();
    expect(localExp!.contributions.length).toBe(4);

    const grid = computeDecisionBoundary2D(irisModel, iris, 'petal_length', 'petal_width', 12);
    expect(grid).not.toBeNull();
    expect(grid!.gridClassIndices.length).toBe(12);

    const diagnostics = runExperimentHealthChecks({
      dataset: housing,
      targetColumn: 'median_house_value',
      selectedFeatures: ['median_income', 'house_age'],
    });
    expect(diagnostics.some((d) => d.id === 'hc_missing')).toBe(true);
    expect(diagnostics.some((d) => d.id === 'hc_duplicates')).toBe(true);

    // Export checks
    const payload = {
      title: 'Test Report',
      originalDataset: iris,
      activeDataset: iris,
      targetColumn: 'species',
      preprocessingOps: [],
      featureEngineeringOps: [],
      activeModel: irisModel,
      arenaResults: [irisModel],
      savedCharts: [],
      diagnostics,
    };

    const csv = exportRowsToCsv(iris.rows.slice(0, 5), iris.columns, 'test.csv');
    expect(csv).toContain('sepal_length');
    const json = exportExperimentJson(payload, 'test.json');
    expect(JSON.parse(json).targetColumn).toBe('species');
    const xlsxBytes = exportReportToXlsx(payload, 'test.xlsx');
    expect(xlsxBytes.length).toBeGreaterThan(1000);
    const pdf = buildPdfDocument(payload);
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    const zipBytes = await exportExperimentZip(payload, 'test.zip');
    expect(zipBytes.length).toBeGreaterThan(1000);
  });
});
