import {
  Dataset,
  FeatureEngineeringOperation,
  ModelConfig,
  PreprocessingOperation,
} from '../types';
import { trainAndEvaluateModel } from '../core/machine-learning/trainer';

export type MLWorkerRequest =
  | {
      type: 'train_single';
      requestId: string;
      originalDataset: Dataset;
      preprocessingOps: PreprocessingOperation[];
      featureEngineeringOps: FeatureEngineeringOperation[];
      config: ModelConfig;
      customName?: string;
    }
  | {
      type: 'train_arena';
      requestId: string;
      originalDataset: Dataset;
      preprocessingOps: PreprocessingOperation[];
      featureEngineeringOps: FeatureEngineeringOperation[];
      configs: ModelConfig[];
    };

self.onmessage = (event: MessageEvent<MLWorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'train_single') {
      const result = trainAndEvaluateModel({
        originalDataset: msg.originalDataset,
        preprocessingOps: msg.preprocessingOps,
        featureEngineeringOps: msg.featureEngineeringOps,
        config: msg.config,
        customName: msg.customName,
      });
      // Strip closure before postMessage
      const { predictFn: _fn, ...serializable } = result;
      self.postMessage({ type: 'complete_single', requestId: msg.requestId, result: serializable });
    } else if (msg.type === 'train_arena') {
      const results = [];
      for (let i = 0; i < msg.configs.length; i++) {
        self.postMessage({
          type: 'progress',
          requestId: msg.requestId,
          completed: i,
          total: msg.configs.length,
          currentAlgorithm: msg.configs[i].algorithm,
        });
        const res = trainAndEvaluateModel({
          originalDataset: msg.originalDataset,
          preprocessingOps: msg.preprocessingOps,
          featureEngineeringOps: msg.featureEngineeringOps,
          config: msg.configs[i],
        });
        const { predictFn: _fn, ...serializable } = res;
        results.push(serializable);
      }
      self.postMessage({ type: 'complete_arena', requestId: msg.requestId, results });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      requestId: msg.requestId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
