import React, { useMemo, useState } from 'react';
import { Redo2, RotateCcw, SlidersHorizontal, Undo2 } from 'lucide-react';
import {
  Button,
  EmptyState,
  MetricTile,
  NoticeBanner,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import { DataGrid } from '../../components/data-table/DataGrid';
import { analyzePreprocessingImpact } from '../../core/preprocessing/impact';
import { applyAllTransformationsForView } from '../../core/preprocessing/pipeline';
import { useLab } from '../../store/LabContext';
import {
  ColumnType,
  EncodingStrategy,
  MissingStrategy,
  OutlierAction,
  OutlierMethod,
  PreprocessingOperation,
  ScalingStrategy,
} from '../../types';
import { formatNumber, formatPercent } from '../../utils/format';
import { createId } from '../../utils/prng';

export const PreprocessingStudioPage: React.FC = () => {
  const {
    originalDataset,
    activeDataset,
    targetColumn,
    problemType,
    selectedFeatures,
    preprocessingOps,
    featureEngineeringOps,
    canUndoPreprocessing,
    canRedoPreprocessing,
    addPreprocessingOp,
    undoPreprocessing,
    redoPreprocessing,
    resetPreprocessing,
    navigate,
  } = useLab();

  const [tab, setTab] = useState<'studio' | 'impact'>('studio');
  const [opCategory, setOpCategory] = useState<
    'missing' | 'encoding' | 'scaling' | 'outliers' | 'duplicates' | 'columns'
  >('missing');

  // Form states
  const [selectedCol, setSelectedCol] = useState<string>('');
  const [missingStrategy, setMissingStrategy] = useState<MissingStrategy>('median');
  const [constantVal, setConstantVal] = useState<string>('0');

  const [encodingStrategy, setEncodingStrategy] = useState<EncodingStrategy>('onehot');
  const [ordinalOrderText, setOrdinalOrderText] = useState<string>('');

  const [scalingStrategy, setScalingStrategy] = useState<ScalingStrategy>('standard');
  const [scalingCols, setScalingCols] = useState<string[]>([]);

  const [outlierMethod, setOutlierMethod] = useState<OutlierMethod>('iqr');
  const [outlierAction, setOutlierAction] = useState<OutlierAction>('cap');
  const [outlierThreshold, setOutlierThreshold] = useState<number>(1.5);

  const [colAction, setColAction] = useState<'rename' | 'drop' | 'cast'>('rename');
  const [renameText, setRenameText] = useState<string>('');
  const [castType, setCastType] = useState<ColumnType>('numeric');

  const [previewOp, setPreviewOp] = useState<PreprocessingOperation | null>(null);

  const colName =
    selectedCol && activeDataset?.columns.includes(selectedCol)
      ? selectedCol
      : activeDataset?.columns[0] ?? '';

  const colType = activeDataset?.columnTypes[colName] ?? 'categorical';
  const numericCols = useMemo(
    () => activeDataset?.columns.filter((c) => activeDataset.columnTypes[c] === 'numeric' && c !== targetColumn) ?? [],
    [activeDataset, targetColumn]
  );

  // Suitable missing strategies for selected column
  const suitableMissingOptions: Array<{ value: MissingStrategy; label: string }> =
    colType === 'numeric'
      ? [
          { value: 'mean', label: 'Mean Imputation' },
          { value: 'median', label: 'Median Imputation' },
          { value: 'mode', label: 'Mode Imputation' },
          { value: 'constant', label: 'Constant Value' },
          { value: 'drop_rows', label: 'Remove Rows with Missing' },
          { value: 'drop_column', label: 'Remove Column' },
        ]
      : [
          { value: 'mode', label: 'Mode Imputation' },
          { value: 'constant', label: 'Constant Value' },
          { value: 'drop_rows', label: 'Remove Rows with Missing' },
          { value: 'drop_column', label: 'Remove Column' },
        ];

  const buildPendingOperation = (): PreprocessingOperation | null => {
    const now = new Date().toISOString();
    if (opCategory === 'missing' && colName) {
      return {
        id: createId('prep'),
        type: 'missing',
        column: colName,
        strategy: missingStrategy,
        constantValue: missingStrategy === 'constant' ? constantVal : undefined,
        createdAt: now,
      };
    }
    if (opCategory === 'encoding' && colName) {
      return {
        id: createId('prep'),
        type: 'encoding',
        column: colName,
        strategy: encodingStrategy,
        ordinalOrder:
          encodingStrategy === 'ordinal'
            ? ordinalOrderText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : undefined,
        createdAt: now,
      };
    }
    if (opCategory === 'scaling') {
      const cols = scalingCols.length > 0 ? scalingCols : numericCols;
      if (cols.length === 0) return null;
      return {
        id: createId('prep'),
        type: 'scaling',
        columns: cols,
        strategy: scalingStrategy,
        createdAt: now,
      };
    }
    if (opCategory === 'duplicates') {
      return {
        id: createId('prep'),
        type: 'duplicates',
        action: 'remove',
        createdAt: now,
      };
    }
    if (opCategory === 'outliers' && colName) {
      return {
        id: createId('prep'),
        type: 'outliers',
        column: colName,
        method: outlierMethod,
        action: outlierAction,
        threshold: outlierThreshold,
        createdAt: now,
      };
    }
    if (opCategory === 'columns' && colName) {
      if (colAction === 'rename' && renameText.trim()) {
        return {
          id: createId('prep'),
          type: 'column_rename',
          column: colName,
          newName: renameText.trim(),
          createdAt: now,
        };
      }
      if (colAction === 'drop') {
        return {
          id: createId('prep'),
          type: 'column_drop',
          columns: [colName],
          createdAt: now,
        };
      }
      if (colAction === 'cast') {
        return {
          id: createId('prep'),
          type: 'column_cast',
          column: colName,
          targetType: castType,
          createdAt: now,
        };
      }
    }
    return null;
  };

  const previewDataset = useMemo(() => {
    if (!originalDataset || !previewOp) return null;
    return applyAllTransformationsForView(
      originalDataset,
      [...preprocessingOps, previewOp],
      featureEngineeringOps,
      targetColumn || undefined
    );
  }, [originalDataset, previewOp, preprocessingOps, featureEngineeringOps, targetColumn]);

  const impactReport = useMemo(() => {
    if (!originalDataset || tab !== 'impact') return null;
    return analyzePreprocessingImpact({
      originalDataset,
      preprocessingOps,
      featureEngineeringOps,
      targetColumn: targetColumn || undefined,
      problemType,
      featureColumns: selectedFeatures,
    });
  }, [originalDataset, tab, preprocessingOps, featureEngineeringOps, targetColumn, problemType, selectedFeatures]);

  if (!originalDataset || !activeDataset) {
    return (
      <EmptyState
        icon={<SlidersHorizontal className="w-10 h-10" />}
        title="No Dataset Loaded"
        description="Import a CSV/Excel file or load a benchmark dataset in Dataset Explorer before configuring preprocessing transformations."
        action={
          <Button variant="primary" onClick={() => navigate('explorer')}>
            Go to Dataset Explorer
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Preprocessing Studio & Impact Analyzer"
        subtitle="Configure leakage-free cleaning, encoding, and scaling. Original data is preserved; all training fits strictly on train splits."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPreviewOp(null);
                undoPreprocessing();
              }}
              disabled={!canUndoPreprocessing}
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPreviewOp(null);
                redoPreprocessing();
              }}
              disabled={!canRedoPreprocessing}
            >
              <Redo2 className="w-3.5 h-3.5" /> Redo
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPreviewOp(null);
                resetPreprocessing();
              }}
              disabled={preprocessingOps.length === 0}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </Button>
          </div>
        }
      />

      {/* Mode Switcher */}
      <div
        className="inline-flex p-1 rounded-md border"
        style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={() => setTab('studio')}
          style={{
            backgroundColor: tab === 'studio' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'studio' ? 'var(--accent-primary)' : 'var(--text-secondary)',
          }}
          className="px-4 py-1.5 text-xs font-semibold rounded cursor-pointer"
        >
          Preprocessing Pipeline ({preprocessingOps.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('impact')}
          style={{
            backgroundColor: tab === 'impact' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'impact' ? 'var(--accent-primary)' : 'var(--text-secondary)',
          }}
          className="px-4 py-1.5 text-xs font-semibold rounded cursor-pointer"
        >
          Preprocessing Impact Analyzer
        </button>
      </div>

      {tab === 'studio' ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          {/* Operation Builder */}
          <Panel className="space-y-4">
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['missing', 'Missing'],
                  ['encoding', 'Encoding'],
                  ['scaling', 'Scaling'],
                  ['outliers', 'Outliers'],
                  ['duplicates', 'Duplicates'],
                  ['columns', 'Columns'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setOpCategory(id);
                    setPreviewOp(null);
                  }}
                  style={{
                    backgroundColor: opCategory === id ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                    color: opCategory === id ? 'var(--accent-text)' : 'var(--text-secondary)',
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>

            {opCategory !== 'duplicates' && opCategory !== 'scaling' && (
              <div>
                <label
                  htmlFor="prep-col-select"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Target Column for Operation
                </label>
                <select
                  id="prep-col-select"
                  value={colName}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedCol(next);
                    const nextType = activeDataset.columnTypes[next];
                    if (nextType !== 'numeric' && (missingStrategy === 'mean' || missingStrategy === 'median')) {
                      setMissingStrategy('mode');
                    }
                    setPreviewOp(null);
                  }}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="w-full px-3 py-2 text-xs rounded border"
                >
                  {activeDataset.columns.map((c) => (
                    <option key={c} value={c}>
                      {c} ({activeDataset.columnTypes[c]}, {activeDataset.profiles[c].missingCount} missing)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {opCategory === 'missing' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Imputation / Removal Strategy
                  </label>
                  <select
                    value={missingStrategy}
                    onChange={(e) => setMissingStrategy(e.target.value as MissingStrategy)}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-3 py-2 text-xs rounded border"
                  >
                    {suitableMissingOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                {missingStrategy === 'constant' && (
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Constant Fill Value
                    </label>
                    <input
                      type="text"
                      value={constantVal}
                      onChange={(e) => setConstantVal(e.target.value)}
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                      className="w-full px-3 py-2 text-xs rounded border"
                    />
                  </div>
                )}
              </div>
            )}

            {opCategory === 'encoding' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Encoding Method
                  </label>
                  <select
                    value={encodingStrategy}
                    onChange={(e) => setEncodingStrategy(e.target.value as EncodingStrategy)}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-3 py-2 text-xs rounded border"
                  >
                    <option value="onehot">One-Hot Encoding (Binary Columns)</option>
                    <option value="label">Label Encoding (0..K-1)</option>
                    <option value="ordinal">Ordinal Encoding (Custom Order)</option>
                  </select>
                </div>
                {encodingStrategy === 'ordinal' && (
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Ordered Categories (comma-separated)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Low, Medium, High"
                      value={ordinalOrderText}
                      onChange={(e) => setOrdinalOrderText(e.target.value)}
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                      className="w-full px-3 py-2 text-xs rounded border"
                    />
                  </div>
                )}
              </div>
            )}

            {opCategory === 'scaling' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Scaler Method
                  </label>
                  <select
                    value={scalingStrategy}
                    onChange={(e) => setScalingStrategy(e.target.value as ScalingStrategy)}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-3 py-2 text-xs rounded border"
                  >
                    <option value="standard">StandardScaler (z = (x - μ) / σ)</option>
                    <option value="minmax">MinMaxScaler ([0, 1])</option>
                    <option value="robust">RobustScaler (Median & IQR)</option>
                  </select>
                </div>
                <div>
                  <div className="text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Numeric Columns (leave unchecked to scale all numeric features)
                  </div>
                  <div className="max-h-32 overflow-y-auto space-y-1 p-2 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                    {numericCols.map((c) => (
                      <label key={c} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={scalingCols.includes(c)}
                          onChange={() =>
                            setScalingCols((prev) =>
                              prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
                            )
                          }
                        />
                        <span>{c}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {opCategory === 'outliers' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Detection
                    </label>
                    <select
                      value={outlierMethod}
                      onChange={(e) => {
                        const m = e.target.value as OutlierMethod;
                        setOutlierMethod(m);
                        setOutlierThreshold(m === 'iqr' ? 1.5 : 3.0);
                      }}
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                      className="w-full px-2.5 py-2 text-xs rounded border"
                    >
                      <option value="iqr">IQR Fence</option>
                      <option value="zscore">Z-Score</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Action
                    </label>
                    <select
                      value={outlierAction}
                      onChange={(e) => setOutlierAction(e.target.value as OutlierAction)}
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                      className="w-full px-2.5 py-2 text-xs rounded border"
                    >
                      <option value="cap">Cap (Winsorize)</option>
                      <option value="remove">Remove Rows</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Threshold ({outlierMethod === 'iqr' ? '× IQR' : 'σ'})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="6"
                    value={outlierThreshold}
                    onChange={(e) => setOutlierThreshold(Number(e.target.value))}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-3 py-1.5 text-xs rounded border font-mono-tabular"
                  />
                </div>
              </div>
            )}

            {opCategory === 'duplicates' && (
              <div className="text-xs space-y-2" style={{ color: 'var(--text-secondary)' }}>
                <p>
                  Detected{' '}
                  <strong className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
                    {activeDataset.quality.duplicateRows}
                  </strong>{' '}
                  exact duplicate row(s) across {activeDataset.quality.rowCount} total records.
                </p>
              </div>
            )}

            {opCategory === 'columns' && (
              <div className="space-y-3">
                <select
                  value={colAction}
                  onChange={(e) => setColAction(e.target.value as 'rename' | 'drop' | 'cast')}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="w-full px-3 py-2 text-xs rounded border"
                >
                  <option value="rename">Rename Column</option>
                  <option value="drop">Drop Column</option>
                  <option value="cast">Change Data Type</option>
                </select>
                {colAction === 'rename' && (
                  <input
                    type="text"
                    placeholder="New column name"
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-3 py-2 text-xs rounded border"
                  />
                )}
                {colAction === 'cast' && (
                  <select
                    value={castType}
                    onChange={(e) => setCastType(e.target.value as ColumnType)}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-full px-3 py-2 text-xs rounded border"
                  >
                    <option value="numeric">Numeric</option>
                    <option value="categorical">Categorical</option>
                    <option value="boolean">Boolean</option>
                    <option value="date">Date</option>
                  </select>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const op = buildPendingOperation();
                  if (op) setPreviewOp(op);
                }}
              >
                Preview Effect
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const op = buildPendingOperation();
                  if (op) {
                    addPreprocessingOp(op);
                    setPreviewOp(null);
                  }
                }}
              >
                Apply Operation
              </Button>
            </div>

            {/* Operation History */}
            <div className="pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-xs font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
                Applied Pipeline History ({preprocessingOps.length})
              </h3>
              {preprocessingOps.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  No preprocessing operations applied yet. Original dataset is active.
                </p>
              ) : (
                <ol className="space-y-1.5 text-xs">
                  {preprocessingOps.map((op, i) => (
                    <li
                      key={op.id}
                      className="flex items-center justify-between gap-2 py-1 border-b last:border-b-0"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <span className="font-mono-tabular">
                        {i + 1}. {op.type}
                        {'column' in op ? ` (${op.column})` : ''}
                        {'strategy' in op ? ` · ${op.strategy}` : ''}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Panel>

          {/* Preview + Live Transformed Data */}
          <div className="xl:col-span-2 space-y-4">
            {previewDataset && previewOp && (
              <NoticeBanner tone="info" title={`Previewing "${previewOp.type}" Transformation (Not Yet Applied)`}>
                <div className="text-xs font-mono-tabular mt-1">
                  Rows: {activeDataset.quality.rowCount} → {previewDataset.quality.rowCount} · Columns:{' '}
                  {activeDataset.quality.colCount} → {previewDataset.quality.colCount} · Missing Cells:{' '}
                  {activeDataset.quality.missingCells} → {previewDataset.quality.missingCells} · Duplicates:{' '}
                  {activeDataset.quality.duplicateRows} → {previewDataset.quality.duplicateRows}
                </div>
              </NoticeBanner>
            )}

            <DataGrid dataset={previewDataset ?? activeDataset} />
          </div>
        </div>
      ) : (
        /* PREPROCESSING IMPACT ANALYZER */
        impactReport && (
          <div className="space-y-6">
            <NoticeBanner tone="info" title="Data-Leakage Guardrail Active">
              Model impact metrics below fit all preprocessing statistics strictly on the 80% training split and evaluate on the held-out 20% test split using identical random splits.
            </NoticeBanner>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <MetricTile
                label="Rows (Before → After)"
                value={`${impactReport.beforeRowCount} → ${impactReport.afterRowCount}`}
                detail={`Δ ${impactReport.afterRowCount - impactReport.beforeRowCount} rows`}
              />
              <MetricTile
                label="Features (Before → After)"
                value={`${impactReport.beforeColCount} → ${impactReport.afterColCount}`}
                detail={`Δ ${impactReport.afterColCount - impactReport.beforeColCount} cols`}
              />
              <MetricTile
                label="Missing Cells"
                value={`${impactReport.beforeMissing} → ${impactReport.afterMissing}`}
                tone={impactReport.afterMissing < impactReport.beforeMissing ? 'success' : 'neutral'}
              />
              <MetricTile
                label="Duplicate Rows"
                value={`${impactReport.beforeDuplicates} → ${impactReport.afterDuplicates}`}
                tone={impactReport.afterDuplicates < impactReport.beforeDuplicates ? 'success' : 'neutral'}
              />
              <MetricTile
                label="IQR Outliers"
                value={`${impactReport.beforeOutliers} → ${impactReport.afterOutliers}`}
                tone={impactReport.afterOutliers < impactReport.beforeOutliers ? 'success' : 'neutral'}
              />
            </div>

            {impactReport.modelComparison ? (
              <Panel className="space-y-4">
                <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Before vs After Baseline Model Impact ({impactReport.modelComparison.algorithmName})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <MetricTile
                    label={`Before Preprocessing (${impactReport.modelComparison.metricName})`}
                    value={
                      impactReport.modelComparison.problemType === 'classification'
                        ? formatPercent(impactReport.modelComparison.beforeTestScore, 2)
                        : formatNumber(impactReport.modelComparison.beforeTestScore, 4)
                    }
                    detail={`Train: ${
                      impactReport.modelComparison.problemType === 'classification'
                        ? formatPercent(impactReport.modelComparison.beforeTrainScore, 2)
                        : formatNumber(impactReport.modelComparison.beforeTrainScore, 4)
                    }`}
                  />
                  <MetricTile
                    label={`After Preprocessing (${impactReport.modelComparison.metricName})`}
                    value={
                      impactReport.modelComparison.problemType === 'classification'
                        ? formatPercent(impactReport.modelComparison.afterTestScore, 2)
                        : formatNumber(impactReport.modelComparison.afterTestScore, 4)
                    }
                    detail={`Train: ${
                      impactReport.modelComparison.problemType === 'classification'
                        ? formatPercent(impactReport.modelComparison.afterTrainScore, 2)
                        : formatNumber(impactReport.modelComparison.afterTrainScore, 4)
                    }`}
                    tone="accent"
                  />
                  <MetricTile
                    label="Test Performance Delta"
                    value={
                      impactReport.modelComparison.problemType === 'classification'
                        ? `${impactReport.modelComparison.deltaTestScore >= 0 ? '+' : ''}${(
                            impactReport.modelComparison.deltaTestScore * 100
                          ).toFixed(2)} pts`
                        : `${impactReport.modelComparison.deltaTestScore >= 0 ? '+' : ''}${formatNumber(
                            impactReport.modelComparison.deltaTestScore,
                            4
                          )}`
                    }
                    tone={
                      impactReport.modelComparison.deltaTestScore > 0.002
                        ? 'success'
                        : impactReport.modelComparison.deltaTestScore < -0.002
                          ? 'warning'
                          : 'neutral'
                    }
                  />
                </div>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {impactReport.modelComparison.explanation}
                </p>
              </Panel>
            ) : (
              <NoticeBanner tone="warning" title="Target Required for Model Impact Comparison">
                Select a valid target column in Dataset Explorer to measure before-and-after baseline model metrics.
              </NoticeBanner>
            )}

            <Panel>
              <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
                Column Distribution Shifts
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b text-left" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      <th className="py-2 pr-4">Column</th>
                      <th className="py-2 px-3 text-right">Before Mean</th>
                      <th className="py-2 px-3 text-right">After Mean</th>
                      <th className="py-2 px-3 text-right">Before Std</th>
                      <th className="py-2 px-3 text-right">After Std</th>
                      <th className="py-2 pl-3 text-right">Unique (Before → After)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {impactReport.distributionShifts.map((s) => (
                      <tr key={s.column} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="py-2 pr-4 font-medium">{s.column}</td>
                        <td className="py-2 px-3 text-right font-mono-tabular">{formatNumber(s.beforeMean, 3)}</td>
                        <td className="py-2 px-3 text-right font-mono-tabular">{formatNumber(s.afterMean, 3)}</td>
                        <td className="py-2 px-3 text-right font-mono-tabular">{formatNumber(s.beforeStd, 3)}</td>
                        <td className="py-2 px-3 text-right font-mono-tabular">{formatNumber(s.afterStd, 3)}</td>
                        <td className="py-2 pl-3 text-right font-mono-tabular">
                          {s.beforeUnique} → {s.afterUnique}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
        )
      )}
    </div>
  );
};
