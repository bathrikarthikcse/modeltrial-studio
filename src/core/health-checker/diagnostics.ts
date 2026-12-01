import {
  ClassificationMetrics,
  Dataset,
  HealthDiagnostic,
  PreprocessingOperation,
  RegressionMetrics,
  TrainedModelResult,
} from '../../types';
import { pearsonCorrelation, toNumeric } from '../../utils/math';

export function runExperimentHealthChecks(params: {
  dataset: Dataset | null;
  targetColumn?: string;
  selectedFeatures?: string[];
  preprocessingOps?: PreprocessingOperation[];
  modelResult?: TrainedModelResult | null;
}): HealthDiagnostic[] {
  const { dataset, targetColumn, selectedFeatures = [], preprocessingOps = [], modelResult } = params;
  const diagnostics: HealthDiagnostic[] = [];

  if (!dataset) return diagnostics;

  // 1. Missing values
  if (dataset.quality.missingCells > 0) {
    diagnostics.push({
      id: 'hc_missing',
      name: 'Missing Values Present',
      severity: dataset.quality.missingPct > 0.1 ? 'high' : 'medium',
      evidence: `${dataset.quality.missingCells} missing cells (${(dataset.quality.missingPct * 100).toFixed(1)}% of dataset).`,
      explanation: 'Missing cells reduce effective sample size or trigger fallback median imputation during model vectorization.',
      recommendation: 'Inspect affected columns in Preprocessing Studio and apply explicit imputation or column removal.',
      resolved: false,
    });
  } else {
    diagnostics.push({
      id: 'hc_missing_ok',
      name: 'Zero Missing Cells',
      severity: 'info',
      evidence: '0 missing cells across all active columns.',
      explanation: 'Active dataset has complete cell coverage.',
      recommendation: 'No missing-value action required.',
      resolved: true,
    });
  }

  // 2. Duplicate rows
  if (dataset.quality.duplicateRows > 0) {
    diagnostics.push({
      id: 'hc_duplicates',
      name: 'Duplicate Rows Detected',
      severity: 'medium',
      evidence: `${dataset.quality.duplicateRows} exact duplicate row(s) found.`,
      explanation: 'Duplicate records appearing across both training and test splits can artificially inflate test metrics.',
      recommendation: 'Remove duplicate rows in Preprocessing Studio before splitting.',
      resolved: false,
    });
  }

  // 3. Outliers
  if (dataset.quality.totalOutliersIQR > 0) {
    diagnostics.push({
      id: 'hc_outliers',
      name: 'Statistical Outliers (1.5×IQR)',
      severity: dataset.quality.totalOutliersIQR > dataset.quality.rowCount * 0.15 ? 'medium' : 'low',
      evidence: `${dataset.quality.totalOutliersIQR} outlier cell(s) detected across numeric columns.`,
      explanation: 'Extreme values can skew linear model weights, Euclidean distances (KNN), and standard scalers.',
      recommendation: 'Inspect box/violin plots and evaluate RobustScaler or IQR capping in Preprocessing Impact Analyzer.',
      resolved: false,
    });
  }

  // 4. Constant columns
  if (dataset.quality.constantColumns.length > 0) {
    diagnostics.push({
      id: 'hc_constants',
      name: 'Constant (Zero-Variance) Columns',
      severity: 'medium',
      evidence: `Columns with ≤1 unique value: ${dataset.quality.constantColumns.join(', ')}.`,
      explanation: 'Zero-variance features carry no predictive signal and increase dimensionality unnecessarily.',
      recommendation: 'Drop constant columns in Preprocessing Studio or deselect them in Model Laboratory.',
      resolved: false,
    });
  }

  // 5. Potential ID columns included in features
  const selectedIds = dataset.quality.potentialIdColumns.filter((c) => selectedFeatures.includes(c));
  if (selectedIds.length > 0) {
    diagnostics.push({
      id: 'hc_id_leak',
      name: 'Potential Identifier Column in Features',
      severity: 'high',
      evidence: `100% unique identifier-like column(s) selected: ${selectedIds.join(', ')}.`,
      explanation: 'Unique IDs cause models to memorize row identities rather than generalizable patterns.',
      recommendation: 'Exclude identifier columns from feature selection.',
      resolved: false,
    });
  }

  // 6. High-cardinality categorical features
  const selectedHighCard = dataset.quality.highCardinalityColumns.filter((c) => selectedFeatures.includes(c));
  if (selectedHighCard.length > 0) {
    diagnostics.push({
      id: 'hc_high_card',
      name: 'High-Cardinality Categorical Features',
      severity: 'medium',
      evidence: `Columns with >20 categories selected: ${selectedHighCard.join(', ')}.`,
      explanation: 'High-cardinality categories create sparse one-hot expansions that increase overfitting risk on small samples.',
      recommendation: 'Use Rare Category Grouping in Feature Engineering Lab or verify whether the column is an identifier.',
      resolved: false,
    });
  }

  // 7. Small sample size
  if (dataset.quality.rowCount < 50) {
    diagnostics.push({
      id: 'hc_small_n',
      name: 'Small Sample Size',
      severity: dataset.quality.rowCount < 25 ? 'high' : 'medium',
      evidence: `Dataset has ${dataset.quality.rowCount} rows.`,
      explanation: 'Holdout test splits on small datasets exhibit high variance; a single misclassified row heavily shifts metrics.',
      recommendation: 'Prefer K-Fold or Stratified K-Fold cross-validation in Model Laboratory.',
      resolved: false,
    });
  }

  // 8. Class imbalance (if classification target selected)
  if (targetColumn && dataset.profiles[targetColumn]) {
    const prof = dataset.profiles[targetColumn];
    if (prof.inferredType !== 'numeric' || prof.uniqueCount <= 10) {
      const counts = prof.topValues.map((v) => v.count);
      if (counts.length >= 2) {
        const maxC = Math.max(...counts);
        const minC = Math.min(...counts);
        if (minC > 0 && maxC / minC >= 3) {
          diagnostics.push({
            id: 'hc_imbalance',
            name: 'Class Imbalance Detected',
            severity: maxC / minC >= 6 ? 'high' : 'medium',
            evidence: `Majority-to-minority class ratio is ${(maxC / minC).toFixed(1)}:1 (${prof.topValues[0]?.value} vs ${prof.topValues[prof.topValues.length - 1]?.value}).`,
            explanation: 'Accuracy alone can appear deceptively high on imbalanced targets by favoring the majority class.',
            recommendation: 'Evaluate Macro-F1, Precision, Recall, and PR-AUC rather than Accuracy alone, and use Stratified K-Fold.',
            resolved: false,
          });
        }
      }
    }
  }

  // 9. Highly correlated features
  const selectedHighCorr = dataset.quality.correlations.highPairs.filter(
    (p) =>
      p.colA !== targetColumn &&
      p.colB !== targetColumn &&
      (selectedFeatures.length === 0 || (selectedFeatures.includes(p.colA) && selectedFeatures.includes(p.colB)))
  );
  if (selectedHighCorr.length > 0) {
    diagnostics.push({
      id: 'hc_collinearity',
      name: 'Multicollinearity Between Features',
      severity: 'low',
      evidence: selectedHighCorr
        .slice(0, 3)
        .map((p) => `${p.colA} ↔ ${p.colB} (r=${p.r.toFixed(2)})`)
        .join('; '),
      explanation: 'Strongly correlated predictors destabilize linear regression weights and dilute tree split importances.',
      recommendation: 'Consider dropping one of the redundant predictors or applying Ridge regularization.',
      resolved: false,
    });
  }

  // 10. Target leakage risk (extremely high single-feature correlation or identical name/values)
  if (targetColumn && dataset.columnTypes[targetColumn] === 'numeric') {
    const targetNums = dataset.rows.map((r) => toNumeric(r[targetColumn]));
    for (const feat of selectedFeatures) {
      if (feat === targetColumn || dataset.columnTypes[feat] !== 'numeric') continue;
      const xs: number[] = [];
      const ys: number[] = [];
      for (let i = 0; i < dataset.rows.length; i++) {
        const fx = toNumeric(dataset.rows[i][feat]);
        const ty = targetNums[i];
        if (fx !== null && ty !== null) {
          xs.push(fx);
          ys.push(ty);
        }
      }
      const r = Math.abs(pearsonCorrelation(xs, ys));
      if (r >= 0.985) {
        diagnostics.push({
          id: `hc_leak_${feat}`,
          name: 'Potential Target Leakage Feature',
          severity: 'high',
          evidence: `Feature "${feat}" correlates at |r| = ${r.toFixed(4)} with target "${targetColumn}".`,
          explanation: 'Near-perfect correlation may indicate a post-outcome measurement or derived duplicate of the target.',
          recommendation: `Verify whether "${feat}" is genuinely known at prediction time before keeping it in the model.`,
          resolved: false,
        });
      }
    }
  }

  // 11. Model-specific checks (Overfitting, Suspiciously High Score, Scaling sensitivity)
  if (modelResult) {
    const { evaluation, config } = modelResult;
    if (evaluation.problemType === 'classification') {
      const tr = (evaluation.trainMetrics as ClassificationMetrics).accuracy;
      const te = (evaluation.testMetrics as ClassificationMetrics).accuracy;
      if (tr - te > 0.12) {
        diagnostics.push({
          id: 'hc_overfit_cls',
          name: 'Generalization Gap (Potential Overfitting)',
          severity: 'high',
          evidence: `Train accuracy (${(tr * 100).toFixed(1)}%) exceeds Test accuracy (${(te * 100).toFixed(1)}%) by ${((tr - te) * 100).toFixed(1)} pts.`,
          explanation: 'The model fits training noise closely without generalizing proportionally to held-out data.',
          recommendation: 'Reduce tree depth, increase L2 regularization, or remove redundant features.',
          resolved: false,
        });
      }
      if (te >= 0.995 && evaluation.testCount >= 20) {
        diagnostics.push({
          id: 'hc_suspicious_acc',
          name: 'Suspiciously High Test Accuracy',
          severity: 'medium',
          evidence: `Test accuracy reached ${(te * 100).toFixed(2)}% on ${evaluation.testCount} samples.`,
          explanation: 'Near-100% accuracy warrants auditing for target leakage, duplicate records, or trivially separable data.',
          recommendation: 'Inspect Permutation Importance in Explainability Studio and verify no post-hoc features are included.',
          resolved: false,
        });
      }
    } else {
      const tr = (evaluation.trainMetrics as RegressionMetrics).r2;
      const te = (evaluation.testMetrics as RegressionMetrics).r2;
      if (tr - te > 0.18) {
        diagnostics.push({
          id: 'hc_overfit_reg',
          name: 'Regression Overfitting Risk',
          severity: 'high',
          evidence: `Train R² (${tr.toFixed(3)}) exceeds Test R² (${te.toFixed(3)}) by ${(tr - te).toFixed(3)}.`,
          explanation: 'Model variance is high on the held-out split.',
          recommendation: 'Increase Ridge penalty λ, lower polynomial degree, or constrain tree depth.',
          resolved: false,
        });
      }
      if (te >= 0.998 && evaluation.testCount >= 20) {
        diagnostics.push({
          id: 'hc_suspicious_r2',
          name: 'Suspiciously High R² Score',
          severity: 'medium',
          evidence: `Test R² = ${te.toFixed(4)} on ${evaluation.testCount} samples.`,
          explanation: 'Near-perfect R² on real-world data often indicates target leakage or a deterministic formula column.',
          recommendation: 'Audit feature importances and column provenance.',
          resolved: false,
        });
      }
    }

    if (
      config.validationStrategy === 'holdout' &&
      dataset.quality.rowCount < 80
    ) {
      diagnostics.push({
        id: 'hc_val_strategy',
        name: 'Single Holdout Split on Small Dataset',
        severity: 'low',
        evidence: `Holdout evaluation used ${evaluation.testCount} test samples.`,
        explanation: 'A single random split on <80 rows may produce noisy estimates depending on seed.',
        recommendation: 'Switch Validation Strategy to 5-Fold or Stratified 5-Fold CV in Model Laboratory.',
        resolved: false,
      });
    }

    if (
      preprocessingOps.length === 0 &&
      (dataset.quality.missingCells > 0 || dataset.quality.totalOutliersIQR > 0)
    ) {
      diagnostics.push({
        id: 'hc_unpreprocessed',
        name: 'Model Trained Without Explicit Preprocessing',
        severity: 'info',
        evidence: 'Automatic fallback median imputation/standardization was used inside the model vectorizer.',
        explanation: 'While internal safeguards prevented crashes, explicit preprocessing gives you control over outliers and encoding.',
        recommendation: 'Test explicit cleaning in Preprocessing Impact Analyzer.',
        resolved: false,
      });
    }
  }

  return diagnostics;
}
