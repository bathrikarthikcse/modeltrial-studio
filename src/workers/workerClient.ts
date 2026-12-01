import { ALGORITHMS } from '../config/algorithms';
import { trainAndEvaluateModel } from '../core/machine-learning/trainer';
import {
  Dataset,
  FeatureEngineeringOperation,
  ModelConfig,
  PreprocessingOperation,
  TrainedModelResult,
} from '../types';

/**
 * Runs model training asynchronously via microtask yield so UI remains responsive
 * and interactive predictFn closure stays live for Explainability Studio.
 * Supports explicit cancellation via AbortSignal.
 */
export async function runModelTrainingAsync(params: {
  originalDataset: Dataset;
  preprocessingOps: PreprocessingOperation[];
  featureEngineeringOps: FeatureEngineeringOperation[];
  config: ModelConfig;
  customName?: string;
  signal?: AbortSignal;
}): Promise<TrainedModelResult> {
  if (params.signal?.aborted) {
    throw new Error('Training cancelled.');
  }

  await new Promise((resolve) => setTimeout(resolve, 15));
  if (params.signal?.aborted) {
    throw new Error('Training cancelled.');
  }
  return trainAndEvaluateModel(params);
}

export async function runArenaSweepAsync(params: {
  originalDataset: Dataset;
  preprocessingOps: PreprocessingOperation[];
  featureEngineeringOps: FeatureEngineeringOperation[];
  configs: ModelConfig[];
  onProgress?: (completed: number, total: number, algorithm: string) => void;
  signal?: AbortSignal;
}): Promise<TrainedModelResult[]> {
  const results: TrainedModelResult[] = [];

  for (let i = 0; i < params.configs.length; i++) {
    if (params.signal?.aborted) {
      throw new Error('Experiment Arena sweep cancelled.');
    }
    const cfg = params.configs[i];
    params.onProgress?.(i, params.configs.length, cfg.algorithm);
    await new Promise((resolve) => setTimeout(resolve, 15));

    if (params.signal?.aborted) {
      throw new Error('Experiment Arena sweep cancelled.');
    }

    const algLabel = ALGORITHMS[cfg.algorithm]?.name ?? cfg.algorithm;
    const res = trainAndEvaluateModel({
      originalDataset: params.originalDataset,
      preprocessingOps: params.preprocessingOps,
      featureEngineeringOps: params.featureEngineeringOps,
      config: cfg,
      customName: `${algLabel} (${cfg.targetColumn}) · Arena`,
    });
    results.push(res);
  }

  params.onProgress?.(params.configs.length, params.configs.length, 'done');
  return results;
}
