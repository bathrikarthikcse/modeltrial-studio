import { getDefaultHyperparameters } from '../../config/algorithms';
import {
  ClassificationMetrics,
  Dataset,
  FeatureEngineeringOperation,
  PreprocessingImpactReport,
  PreprocessingOperation,
  ProblemType,
  RegressionMetrics,
} from '../../types';
import { trainAndEvaluateModel } from '../machine-learning/trainer';
import { applyAllTransformationsForView } from './pipeline';

export function analyzePreprocessingImpact(params: {
  originalDataset: Dataset;
  preprocessingOps: PreprocessingOperation[];
  featureEngineeringOps?: FeatureEngineeringOperation[];
  targetColumn?: string;
  problemType?: ProblemType;
  featureColumns?: string[];
  randomSeed?: number;
}): PreprocessingImpactReport {
  const {
    originalDataset,
    preprocessingOps,
    featureEngineeringOps = [],
    targetColumn,
    problemType,
    featureColumns,
    randomSeed = 42,
  } = params;

  const processed = applyAllTransformationsForView(
    originalDataset,
    preprocessingOps,
    featureEngineeringOps,
    targetColumn
  );

  const sharedCols = originalDataset.columns.filter((c) => processed.columns.includes(c));
  const distributionShifts = sharedCols.slice(0, 10).map((col) => {
    const beforeProf = originalDataset.profiles[col];
    const afterProf = processed.profiles[col];
    return {
      column: col,
      beforeMean: beforeProf?.mean,
      afterMean: afterProf?.mean,
      beforeStd: beforeProf?.std,
      afterStd: afterProf?.std,
      beforeUnique: beforeProf?.uniqueCount ?? 0,
      afterUnique: afterProf?.uniqueCount ?? 0,
    };
  });

  const report: PreprocessingImpactReport = {
    beforeRowCount: originalDataset.quality.rowCount,
    afterRowCount: processed.quality.rowCount,
    beforeColCount: originalDataset.quality.colCount,
    afterColCount: processed.quality.colCount,
    beforeMissing: originalDataset.quality.missingCells,
    afterMissing: processed.quality.missingCells,
    beforeDuplicates: originalDataset.quality.duplicateRows,
    afterDuplicates: processed.quality.duplicateRows,
    beforeOutliers: originalDataset.quality.totalOutliersIQR,
    afterOutliers: processed.quality.totalOutliersIQR,
    distributionShifts,
  };

  // Run before-vs-after baseline model comparison if target and features are configured
  if (targetColumn && problemType) {
    const usableFeatures = (featureColumns ?? originalDataset.columns).filter(
      (c) => c !== targetColumn
    );
    if (usableFeatures.length > 0 && originalDataset.rows.length >= 16) {
      const algId =
        problemType === 'classification' ? 'logistic_regression' : 'linear_regression';
      const algName =
        problemType === 'classification' ? 'Logistic Regression' : 'Linear Regression';

      try {
        const beforeRun = trainAndEvaluateModel({
          originalDataset,
          preprocessingOps: [],
          featureEngineeringOps: [],
          config: {
            algorithm: algId,
            problemType,
            targetColumn,
            featureColumns: usableFeatures,
            trainRatio: 0.8,
            randomSeed,
            validationStrategy: 'holdout',
            cvFolds: 5,
            hyperparameters: getDefaultHyperparameters(algId),
          },
        });

        const afterRun = trainAndEvaluateModel({
          originalDataset,
          preprocessingOps,
          featureEngineeringOps,
          config: {
            algorithm: algId,
            problemType,
            targetColumn,
            featureColumns: usableFeatures,
            trainRatio: 0.8,
            randomSeed,
            validationStrategy: 'holdout',
            cvFolds: 5,
            hyperparameters: getDefaultHyperparameters(algId),
          },
        });

        const metricName = problemType === 'classification' ? 'Test Accuracy' : 'Test R²';
        const beforeTrainScore =
          problemType === 'classification'
            ? (beforeRun.evaluation.trainMetrics as ClassificationMetrics).accuracy
            : (beforeRun.evaluation.trainMetrics as RegressionMetrics).r2;
        const beforeTestScore =
          problemType === 'classification'
            ? (beforeRun.evaluation.testMetrics as ClassificationMetrics).accuracy
            : (beforeRun.evaluation.testMetrics as RegressionMetrics).r2;
        const afterTrainScore =
          problemType === 'classification'
            ? (afterRun.evaluation.trainMetrics as ClassificationMetrics).accuracy
            : (afterRun.evaluation.trainMetrics as RegressionMetrics).r2;
        const afterTestScore =
          problemType === 'classification'
            ? (afterRun.evaluation.testMetrics as ClassificationMetrics).accuracy
            : (afterRun.evaluation.testMetrics as RegressionMetrics).r2;

        const delta = afterTestScore - beforeTestScore;
        let explanation: string;
        if (Math.abs(delta) < 0.002) {
          explanation = `${algName} ${metricName} changed negligibly (${(delta * 100).toFixed(2)} pts). Preprocessing primarily improved data hygiene without altering linear separability.`;
        } else if (delta > 0) {
          explanation = `${algName} ${metricName} improved by +${(delta * 100).toFixed(2)} pts on the identical test split after fitting transformations strictly on the training split.`;
        } else {
          explanation = `${algName} ${metricName} decreased by ${(delta * 100).toFixed(2)} pts. Review whether row removal, aggressive capping, or encoding altered informative signal.`;
        }

        report.modelComparison = {
          problemType,
          metricName,
          beforeTrainScore,
          beforeTestScore,
          afterTrainScore,
          afterTestScore,
          deltaTestScore: delta,
          algorithmName: algName,
          explanation,
        };
      } catch {
        // Omit model comparison if dataset cannot yet support baseline training
      }
    }
  }

  return report;
}
