import { ALGORITHMS } from '../../config/algorithms';
import {
  AlgorithmId,
  ClassificationMetrics,
  ColumnType,
  DataRow,
  DataValue,
  Dataset,
  EvaluationResult,
  FeatureEngineeringOperation,
  FeatureImportanceItem,
  ModelConfig,
  PreprocessingOperation,
  RegressionMetrics,
  TrainedModelResult,
} from '../../types';
import { isMissingValue, mean, stdDev, toNumeric } from '../../utils/math';
import { createId, SeededPRNG } from '../../utils/prng';
import { computeClassificationMetrics, computeRegressionMetrics } from '../evaluation/metrics';
import { applyFeatureEngineeringOperation } from '../feature-engineering/transforms';
import { fitPreprocessingPipeline, transformRowsWithPipeline } from '../preprocessing/pipeline';
import { DecisionTreeModel } from './decisionTree';
import { KNNModel } from './knn';
import { RidgeLinearRegressor } from './linearRegression';
import { LogisticRegressionClassifier } from './logisticRegression';
import { GaussianNaiveBayes } from './naiveBayes';
import { RandomForestModel } from './randomForest';
import { createKFoldSplits, trainTestSplitIndices } from './split';
import { LinearSVMClassifier, LinearSVRRegressor } from './svm';
import { FeatureVectorizer } from './vectorizer';

interface FittedEstimator {
  predictLabelsOrValues: (X: number[][]) => DataValue[];
  predictProba?: (X: number[][]) => { labels: string[]; probabilities: number[][] };
  getFeatureImportance: (featureNames: string[]) => FeatureImportanceItem[];
}

function createAndFitEstimator(
  algorithm: AlgorithmId,
  hyperparameters: Record<string, number | string | boolean>,
  XTrain: number[][],
  yTrain: DataValue[],
  featureNames: string[],
  seed: number
): FittedEstimator {
  const strY = yTrain.map((v) => String(v));
  const numY = yTrain.map((v) => Number(v));

  switch (algorithm) {
    case 'logistic_regression': {
      const model = new LogisticRegressionClassifier({
        learningRate: Number(hyperparameters.learningRate ?? 0.1),
        maxIter: Number(hyperparameters.maxIter ?? 300),
        l2: Number(hyperparameters.l2 ?? 0.01),
      });
      model.fit(XTrain, strY);
      return {
        predictLabelsOrValues: (X) => model.predict(X),
        predictProba: (X) => model.predictProba(X),
        getFeatureImportance: (names) => model.getFeatureImportance(names),
      };
    }
    case 'decision_tree_classifier': {
      const model = new DecisionTreeModel({
        mode: 'classification',
        maxDepth: Number(hyperparameters.maxDepth ?? 6),
        minSamplesSplit: Number(hyperparameters.minSamplesSplit ?? 4),
        seed,
      });
      model.fit(XTrain, strY);
      return {
        predictLabelsOrValues: (X) => model.predictClassification(X),
        predictProba: (X) => model.predictProba(X),
        getFeatureImportance: (names) => model.getFeatureImportance(names),
      };
    }
    case 'random_forest_classifier': {
      const model = new RandomForestModel({
        mode: 'classification',
        nEstimators: Number(hyperparameters.nEstimators ?? 25),
        maxDepth: Number(hyperparameters.maxDepth ?? 6),
        minSamplesSplit: Number(hyperparameters.minSamplesSplit ?? 4),
        seed,
      });
      model.fit(XTrain, strY);
      return {
        predictLabelsOrValues: (X) => model.predictClassification(X),
        predictProba: (X) => model.predictProba(X),
        getFeatureImportance: (names) => model.getFeatureImportance(names),
      };
    }
    case 'knn_classifier': {
      const model = new KNNModel({
        mode: 'classification',
        k: Number(hyperparameters.k ?? 5),
        metric: (hyperparameters.metric as 'euclidean' | 'manhattan') ?? 'euclidean',
        weighted: Boolean(hyperparameters.weighted ?? true),
      });
      model.fit(XTrain, strY);
      return {
        predictLabelsOrValues: (X) => model.predictClassification(X),
        predictProba: (X) => model.predictProba(X),
        getFeatureImportance: () => [],
      };
    }
    case 'naive_bayes': {
      const model = new GaussianNaiveBayes({
        varSmoothing: Number(hyperparameters.varSmoothing ?? 1e-6),
      });
      model.fit(XTrain, strY);
      return {
        predictLabelsOrValues: (X) => model.predict(X),
        predictProba: (X) => model.predictProba(X),
        getFeatureImportance: () => [],
      };
    }
    case 'svm_classifier': {
      const model = new LinearSVMClassifier({
        c: Number(hyperparameters.c ?? 1.0),
        maxIter: Number(hyperparameters.maxIter ?? 250),
      });
      model.fit(XTrain, strY);
      return {
        predictLabelsOrValues: (X) => model.predict(X),
        predictProba: (X) => model.predictProba(X),
        getFeatureImportance: (names) => model.getFeatureImportance(names),
      };
    }
    case 'linear_regression': {
      const model = new RidgeLinearRegressor({
        l2: Number(hyperparameters.l2 ?? 0.001),
        degree: 1,
      });
      model.fit(XTrain, numY, featureNames);
      return {
        predictLabelsOrValues: (X) => model.predict(X),
        getFeatureImportance: (names) => model.getFeatureImportance(names),
      };
    }
    case 'polynomial_regression': {
      const model = new RidgeLinearRegressor({
        l2: Number(hyperparameters.l2 ?? 0.1),
        degree: Number(hyperparameters.degree ?? 2),
      });
      model.fit(XTrain, numY, featureNames);
      return {
        predictLabelsOrValues: (X) => model.predict(X),
        getFeatureImportance: (names) => model.getFeatureImportance(names),
      };
    }
    case 'decision_tree_regressor': {
      const model = new DecisionTreeModel({
        mode: 'regression',
        maxDepth: Number(hyperparameters.maxDepth ?? 6),
        minSamplesSplit: Number(hyperparameters.minSamplesSplit ?? 4),
        seed,
      });
      model.fit(XTrain, numY);
      return {
        predictLabelsOrValues: (X) => model.predictRegression(X),
        getFeatureImportance: (names) => model.getFeatureImportance(names),
      };
    }
    case 'random_forest_regressor': {
      const model = new RandomForestModel({
        mode: 'regression',
        nEstimators: Number(hyperparameters.nEstimators ?? 25),
        maxDepth: Number(hyperparameters.maxDepth ?? 6),
        minSamplesSplit: Number(hyperparameters.minSamplesSplit ?? 4),
        seed,
      });
      model.fit(XTrain, numY);
      return {
        predictLabelsOrValues: (X) => model.predictRegression(X),
        getFeatureImportance: (names) => model.getFeatureImportance(names),
      };
    }
    case 'knn_regressor': {
      const model = new KNNModel({
        mode: 'regression',
        k: Number(hyperparameters.k ?? 5),
        metric: (hyperparameters.metric as 'euclidean' | 'manhattan') ?? 'euclidean',
        weighted: Boolean(hyperparameters.weighted ?? true),
      });
      model.fit(XTrain, numY);
      return {
        predictLabelsOrValues: (X) => model.predictRegression(X),
        getFeatureImportance: () => [],
      };
    }
    case 'svm_regressor': {
      const model = new LinearSVRRegressor({
        c: Number(hyperparameters.c ?? 1.0),
        epsilon: Number(hyperparameters.epsilon ?? 0.1),
        maxIter: Number(hyperparameters.maxIter ?? 250),
      });
      model.fit(XTrain, numY);
      return {
        predictLabelsOrValues: (X) => model.predict(X),
        getFeatureImportance: (names) => model.getFeatureImportance(names),
      };
    }
  }
}

function applyFeatureOpsBatch(
  rows: DataRow[],
  columns: string[],
  types: Record<string, ColumnType>,
  featureOps: FeatureEngineeringOperation[]
): { rows: DataRow[]; columns: string[]; types: Record<string, ColumnType> } {
  let currRows = rows.map((r) => ({ ...r }));
  let currCols = [...columns];
  const currTypes = { ...types };
  for (const op of featureOps) {
    const res = applyFeatureEngineeringOperation(currRows, currCols, currTypes, op);
    currRows = res.rows;
    currCols = res.columns;
    Object.assign(currTypes, res.types);
  }
  return { rows: currRows, columns: currCols, types: currTypes };
}

/**
 * Computes permutation feature importance strictly on the held-out test matrix.
 * Measures drop in test Accuracy (classification) or R2 (regression) when each feature
 * column is randomly permuted across test samples.
 */
function computePermutationImportance(
  estimator: FittedEstimator,
  XTest: number[][],
  yTest: DataValue[],
  featureNames: string[],
  problemType: 'classification' | 'regression',
  seed: number
): FeatureImportanceItem[] {
  if (XTest.length < 4 || featureNames.length === 0) return [];
  const rng = new SeededPRNG(seed + 999);

  const baselinePreds = estimator.predictLabelsOrValues(XTest);
  const baselineScore =
    problemType === 'classification'
      ? computeClassificationMetrics(yTest, baselinePreds).accuracy
      : computeRegressionMetrics(
          yTest.map(Number),
          baselinePreds.map(Number)
        ).r2;

  const rawDrops = featureNames.map((feature, colIdx) => {
    const permIndices = rng.shuffle(Array.from({ length: XTest.length }, (_, i) => i));
    const XPerm = XTest.map((row, rowIdx) => {
      const copy = [...row];
      copy[colIdx] = XTest[permIndices[rowIdx]][colIdx];
      return copy;
    });
    const permPreds = estimator.predictLabelsOrValues(XPerm);
    const permScore =
      problemType === 'classification'
        ? computeClassificationMetrics(yTest, permPreds).accuracy
        : computeRegressionMetrics(
            yTest.map(Number),
            permPreds.map(Number)
          ).r2;
    return {
      feature,
      importance: Math.max(0, baselineScore - permScore),
    };
  });

  const maxDrop = Math.max(...rawDrops.map((d) => d.importance), 1e-12);
  return rawDrops
    .map((d) => ({
      feature: d.feature,
      importance: d.importance,
      normalized: d.importance / maxDrop,
    }))
    .sort((a, b) => b.importance - a.importance);
}

/**
 * Trains and evaluates an ML model end-to-end with strict train/test leakage prevention:
 * 1) Filters rows with valid target values.
 * 2) Splits raw rows into train/test BEFORE fitting any preprocessing imputation/scaling/encoding.
 * 3) Fits preprocessing + vectorizer ONLY on train rows, then transforms train and test separately.
 * 4) Optionally runs K-Fold or Stratified K-Fold CV with per-fold preprocessing fitting.
 */
export function trainAndEvaluateModel(params: {
  originalDataset: Dataset;
  preprocessingOps: PreprocessingOperation[];
  featureEngineeringOps: FeatureEngineeringOperation[];
  config: ModelConfig;
  customName?: string;
}): TrainedModelResult {
  const startMs = performance.now();
  const { originalDataset, preprocessingOps, featureEngineeringOps, config, customName } = params;
  const warnings: string[] = [];

  if (!config.targetColumn) {
    throw new Error('Please select a target column before training.');
  }
  if (config.featureColumns.length === 0) {
    throw new Error('Please select at least one feature column before training.');
  }

  const algSpec = ALGORITHMS[config.algorithm];
  if (!algSpec || algSpec.problemType !== config.problemType) {
    throw new Error(`Algorithm "${config.algorithm}" does not match problem type "${config.problemType}".`);
  }

  // Filter out rows where target is missing or non-numeric for regression
  const validRows: DataRow[] = [];
  for (const row of originalDataset.rows) {
    const tVal = row[config.targetColumn];
    if (isMissingValue(tVal)) continue;
    if (config.problemType === 'regression' && toNumeric(tVal) === null) continue;
    validRows.push(row);
  }

  if (validRows.length < 10) {
    throw new Error(`At least 10 valid rows with non-missing target are required (found ${validRows.length}).`);
  }
  if (validRows.length < 30) {
    warnings.push(`Small sample size (${validRows.length} rows). Validation metrics may have high variance.`);
  }

  // Check if classification has enough classes
  if (config.problemType === 'classification') {
    const distinctClasses = new Set(validRows.map((r) => String(r[config.targetColumn])));
    if (distinctClasses.size < 2) {
      throw new Error('Classification requires at least 2 distinct target classes.');
    }
  }

  // Step 1: Split BEFORE fitting preprocessing to prevent data leakage
  const { trainIndices, testIndices } = trainTestSplitIndices(
    validRows,
    config.targetColumn,
    config.problemType,
    config.trainRatio,
    config.randomSeed
  );

  const rawTrain = trainIndices.map((i) => validRows[i]);
  const rawTest = testIndices.map((i) => validRows[i]);

  // Step 2: Fit preprocessing strictly on train rows
  const { pipeline, transformedTrainRows } = fitPreprocessingPipeline(
    rawTrain,
    originalDataset.columns,
    originalDataset.columnTypes,
    preprocessingOps,
    config.targetColumn
  );
  const transformedTestRows = transformRowsWithPipeline(rawTest, pipeline);

  // Step 3: Apply deterministic row-wise / derived feature engineering ops
  const trainEng = applyFeatureOpsBatch(
    transformedTrainRows,
    pipeline.outputColumns,
    pipeline.outputTypes,
    featureEngineeringOps
  );
  const testEng = applyFeatureOpsBatch(
    transformedTestRows,
    pipeline.outputColumns,
    pipeline.outputTypes,
    featureEngineeringOps
  );

  // Determine active feature columns present after preprocessing (including expanded one-hot columns)
  const requestedSet = new Set(config.featureColumns);
  const activeFeatures = trainEng.columns.filter((col) => {
    if (col === config.targetColumn) return false;
    if (requestedSet.has(col)) return true;
    // Include one-hot derived columns whose source column was selected
    for (const req of requestedSet) {
      if (col.startsWith(`${req}__`)) return true;
    }
    return false;
  });

  if (activeFeatures.length === 0) {
    throw new Error('None of the selected feature columns remained available after preprocessing.');
  }

  // Vectorize train and test using train-fitted statistics only
  const needsStandardization = [
    'logistic_regression',
    'svm_classifier',
    'knn_classifier',
    'linear_regression',
    'polynomial_regression',
    'knn_regressor',
    'svm_regressor',
  ].includes(config.algorithm);

  const vectorizer = new FeatureVectorizer(needsStandardization);
  vectorizer.fit(trainEng.rows, activeFeatures, trainEng.types);

  const XTrain = vectorizer.transform(trainEng.rows);
  const XTest = vectorizer.transform(testEng.rows);

  const yTrain = trainEng.rows.map((r) =>
    config.problemType === 'regression' ? Number(toNumeric(r[config.targetColumn]) ?? 0) : String(r[config.targetColumn])
  );
  const yTest = testEng.rows.map((r) =>
    config.problemType === 'regression' ? Number(toNumeric(r[config.targetColumn]) ?? 0) : String(r[config.targetColumn])
  );

  // Step 4: Train final model on train split
  const estimator = createAndFitEstimator(
    config.algorithm,
    config.hyperparameters,
    XTrain,
    yTrain,
    vectorizer.outputNames,
    config.randomSeed
  );

  const yPredTrain = estimator.predictLabelsOrValues(XTrain);
  const yPredTest = estimator.predictLabelsOrValues(XTest);

  let trainMetrics: ClassificationMetrics | RegressionMetrics;
  let testMetrics: ClassificationMetrics | RegressionMetrics;
  let yProbTest: number[][] | undefined;
  let residuals: number[] | undefined;

  if (config.problemType === 'classification') {
    const trainProbs = estimator.predictProba?.(XTrain);
    const testProbs = estimator.predictProba?.(XTest);
    yProbTest = testProbs?.probabilities;
    trainMetrics = computeClassificationMetrics(
      yTrain,
      yPredTrain,
      trainProbs?.probabilities,
      trainProbs?.labels
    );
    testMetrics = computeClassificationMetrics(
      yTest,
      yPredTest,
      testProbs?.probabilities,
      testProbs?.labels
    );
  } else {
    const yTrainNum = yTrain.map(Number);
    const yTestNum = yTest.map(Number);
    const yPredTrainNum = yPredTrain.map(Number);
    const yPredTestNum = yPredTest.map(Number);
    trainMetrics = computeRegressionMetrics(yTrainNum, yPredTrainNum);
    testMetrics = computeRegressionMetrics(yTestNum, yPredTestNum);
    residuals = yTestNum.map((yt, idx) => yt - yPredTestNum[idx]);
  }

  // Step 5: Optional Cross-Validation (with per-fold leakage-free preprocessing)
  let cvFoldScores: number[] | undefined;
  let cvMeanScore: number | undefined;
  let cvStdScore: number | undefined;
  let cvMetricName: string | undefined;

  if (config.validationStrategy === 'kfold' || config.validationStrategy === 'stratified_kfold') {
    const useStratified =
      config.validationStrategy === 'stratified_kfold' && config.problemType === 'classification';
    if (config.validationStrategy === 'stratified_kfold' && config.problemType === 'regression') {
      warnings.push('Stratified K-Fold is only applicable to classification; falling back to standard K-Fold.');
    }

    const folds = createKFoldSplits(
      validRows,
      config.targetColumn,
      config.cvFolds,
      useStratified,
      config.randomSeed
    );

    cvFoldScores = [];
    cvMetricName = config.problemType === 'classification' ? 'Accuracy' : 'R²';

    for (let f = 0; f < folds.length; f++) {
      const fTrainRaw = folds[f].trainIndices.map((i) => validRows[i]);
      const fValRaw = folds[f].testIndices.map((i) => validRows[i]);

      const { pipeline: fPipe, transformedTrainRows: fTrainProc } = fitPreprocessingPipeline(
        fTrainRaw,
        originalDataset.columns,
        originalDataset.columnTypes,
        preprocessingOps,
        config.targetColumn
      );
      const fValProc = transformRowsWithPipeline(fValRaw, fPipe);

      const fTrainEng = applyFeatureOpsBatch(fTrainProc, fPipe.outputColumns, fPipe.outputTypes, featureEngineeringOps);
      const fValEng = applyFeatureOpsBatch(fValProc, fPipe.outputColumns, fPipe.outputTypes, featureEngineeringOps);

      const fVec = new FeatureVectorizer(needsStandardization);
      fVec.fit(fTrainEng.rows, activeFeatures, fTrainEng.types);
      const fXTrain = fVec.transform(fTrainEng.rows);
      const fXVal = fVec.transform(fValEng.rows);

      const fyTrain = fTrainEng.rows.map((r) =>
        config.problemType === 'regression' ? Number(toNumeric(r[config.targetColumn]) ?? 0) : String(r[config.targetColumn])
      );
      const fyVal = fValEng.rows.map((r) =>
        config.problemType === 'regression' ? Number(toNumeric(r[config.targetColumn]) ?? 0) : String(r[config.targetColumn])
      );

      const fEst = createAndFitEstimator(
        config.algorithm,
        config.hyperparameters,
        fXTrain,
        fyTrain,
        fVec.outputNames,
        config.randomSeed + f
      );
      const fPred = fEst.predictLabelsOrValues(fXVal);

      if (config.problemType === 'classification') {
        cvFoldScores.push(computeClassificationMetrics(fyVal, fPred).accuracy);
      } else {
        cvFoldScores.push(computeRegressionMetrics(fyVal.map(Number), fPred.map(Number)).r2);
      }
    }

    cvMeanScore = mean(cvFoldScores);
    cvStdScore = stdDev(cvFoldScores, cvMeanScore);
  }

  const evaluation: EvaluationResult = {
    problemType: config.problemType,
    trainCount: trainEng.rows.length,
    testCount: testEng.rows.length,
    trainMetrics,
    testMetrics,
    cvFoldScores,
    cvMeanScore,
    cvStdScore,
    cvMetricName,
    yTrueTest: yTest,
    yPredTest,
    yProbTest,
    residuals,
    testRowIndices: testIndices,
  };

  const modelFeatureImportance = estimator.getFeatureImportance(vectorizer.outputNames);
  const permutationImportance = computePermutationImportance(
    estimator,
    XTest,
    yTest,
    vectorizer.outputNames,
    config.problemType,
    config.randomSeed
  );

  // Build live prediction helper for local explainability and 2D decision boundary rendering
  const predictFn = (row: DataRow): { prediction: DataValue; probabilities?: number[] } => {
    const procRows = transformRowsWithPipeline([row], pipeline);
    const eng = applyFeatureOpsBatch(procRows, pipeline.outputColumns, pipeline.outputTypes, featureEngineeringOps);
    const xRow = vectorizer.transform(eng.rows);
    const pred = estimator.predictLabelsOrValues(xRow)[0];
    const probs = estimator.predictProba?.(xRow).probabilities[0];
    return { prediction: pred, probabilities: probs };
  };

  const elapsed = Math.max(1, Math.round(performance.now() - startMs));

  return {
    id: createId('model'),
    name: customName ?? `${algSpec.name} (${config.targetColumn})`,
    config,
    datasetId: originalDataset.id,
    datasetName: originalDataset.name,
    datasetFingerprint: originalDataset.fingerprint,
    preprocessingOps: [...preprocessingOps],
    featureEngineeringOps: [...featureEngineeringOps],
    effectiveFeatureNames: vectorizer.outputNames,
    evaluation,
    modelFeatureImportance,
    permutationImportance,
    trainingTimeMs: elapsed,
    warnings,
    createdAt: new Date().toISOString(),
    predictFn,
  };
}
