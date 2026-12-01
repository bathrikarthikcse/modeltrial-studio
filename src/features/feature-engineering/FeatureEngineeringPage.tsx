import React, { useMemo, useState } from 'react';
import { RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import {
  Button,
  EmptyState,
  NoticeBanner,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import { applyFeatureEngineeringOperation } from '../../core/feature-engineering/transforms';
import { useLab } from '../../store/LabContext';
import { FeatureEngineeringOperation, FeatureTransformType } from '../../types';
import { formatNumber } from '../../utils/format';
import { pearsonCorrelation, toNumeric } from '../../utils/math';
import { createId } from '../../utils/prng';

const TRANSFORMS: Array<{ value: FeatureTransformType; label: string; group: string }> = [
  { value: 'log1p', label: 'Log Transform (log(1 + x))', group: 'Math' },
  { value: 'square', label: 'Square (x²)', group: 'Math' },
  { value: 'sqrt', label: 'Square Root (√x)', group: 'Math' },
  { value: 'interaction_multiply', label: 'Interaction: Multiply (A × B)', group: 'Interaction' },
  { value: 'interaction_ratio', label: 'Interaction: Ratio (A / B)', group: 'Interaction' },
  { value: 'interaction_sum', label: 'Interaction: Sum (A + B)', group: 'Interaction' },
  { value: 'interaction_diff', label: 'Interaction: Difference (A - B)', group: 'Interaction' },
  { value: 'polynomial_deg2', label: 'Degree-2 Polynomial Expansion', group: 'Polynomial' },
  { value: 'binning_equal_width', label: 'Equal-Width Binning', group: 'Discretization' },
  { value: 'binning_quantile', label: 'Quantile Binning', group: 'Discretization' },
  { value: 'date_extract', label: 'Date Component Extraction', group: 'Temporal' },
  { value: 'rare_category_group', label: 'Rare Category Grouping (< threshold%)', group: 'Categorical' },
];

export const FeatureEngineeringPage: React.FC = () => {
  const {
    activeDataset,
    targetColumn,
    selectedFeatures,
    setSelectedFeatures,
    featureEngineeringOps,
    addFeatureEngineeringOp,
    undoFeatureEngineering,
    resetFeatureEngineering,
    navigate,
  } = useLab();

  const [transformType, setTransformType] = useState<FeatureTransformType>('log1p');
  const [colA, setColA] = useState<string>('');
  const [colB, setColB] = useState<string>('');
  const [polyCols, setPolyCols] = useState<string[]>([]);
  const [outputName, setOutputName] = useState<string>('');
  const [bins, setBins] = useState<number>(4);
  const [datePart, setDatePart] = useState<'year' | 'month' | 'day' | 'dayofweek'>('month');
  const [rarePct, setRarePct] = useState<number>(5);
  const [showPreview, setShowPreview] = useState<boolean>(false);

  const numericCols = useMemo(
    () => activeDataset?.columns.filter((c) => activeDataset.columnTypes[c] === 'numeric' && c !== targetColumn) ?? [],
    [activeDataset, targetColumn]
  );

  // Target correlation table for numeric predictors
  const targetCorrelations = useMemo(() => {
    if (!activeDataset || !targetColumn || activeDataset.columnTypes[targetColumn] !== 'numeric') {
      return [];
    }
    const targetNums = activeDataset.rows.map((r) => toNumeric(r[targetColumn]));
    return numericCols
      .map((col) => {
        const xs: number[] = [];
        const ys: number[] = [];
        for (let i = 0; i < activeDataset.rows.length; i++) {
          const x = toNumeric(activeDataset.rows[i][col]);
          const y = targetNums[i];
          if (x !== null && y !== null) {
            xs.push(x);
            ys.push(y);
          }
        }
        return { col, r: pearsonCorrelation(xs, ys) };
      })
      .sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  }, [activeDataset, targetColumn, numericCols]);

  if (!activeDataset) {
    return (
      <EmptyState
        icon={<Sparkles className="w-10 h-10" />}
        title="No Active Dataset"
        description="Load a dataset in Dataset Explorer to create mathematical transforms, interaction terms, bins, and polynomial features."
        action={
          <Button variant="primary" onClick={() => navigate('explorer')}>
            Open Dataset Explorer
          </Button>
        }
      />
    );
  }

  const resolvedA = colA && activeDataset.columns.includes(colA) ? colA : numericCols[0] ?? activeDataset.columns[0];
  const resolvedB = colB && activeDataset.columns.includes(colB) ? colB : numericCols[1] ?? numericCols[0] ?? activeDataset.columns[0];

  const isInteraction = transformType.startsWith('interaction_');
  const isPoly = transformType === 'polynomial_deg2';

  const defaultOutName = isPoly
    ? 'poly_expansion'
    : isInteraction
      ? `${resolvedA}_${transformType.replace('interaction_', '')}_${resolvedB}`
      : `${resolvedA}_${transformType}`;

  const buildOp = (): FeatureEngineeringOperation => ({
    id: createId('fe'),
    type: transformType,
    sourceColumns: isPoly
      ? polyCols.length > 0
        ? polyCols
        : numericCols.slice(0, 3)
      : isInteraction
        ? [resolvedA, resolvedB]
        : [resolvedA],
    outputName: outputName.trim() || defaultOutName,
    bins,
    datePart,
    rareThresholdPct: rarePct,
    createdAt: new Date().toISOString(),
  });

  const previewResult = showPreview
    ? applyFeatureEngineeringOperation(
        activeDataset.rows.slice(0, 8),
        activeDataset.columns,
        activeDataset.columnTypes,
        buildOp()
      )
    : null;

  const toggleFeature = (col: string) => {
    setSelectedFeatures(
      selectedFeatures.includes(col)
        ? selectedFeatures.filter((c) => c !== col)
        : [...selectedFeatures, col]
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Feature Engineering Lab"
        subtitle="Create safe, reproducible numeric, interaction, polynomial, binned, temporal, and categorical features without overwriting existing columns."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowPreview(false);
                undoFeatureEngineering();
              }}
              disabled={featureEngineeringOps.length === 0}
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowPreview(false);
                resetFeatureEngineering();
              }}
              disabled={featureEngineeringOps.length === 0}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Builder */}
        <Panel className="space-y-4 text-xs">
          <div>
            <label htmlFor="fe-transform" className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Transformation Type
            </label>
            <select
              id="fe-transform"
              value={transformType}
              onChange={(e) => {
                setTransformType(e.target.value as FeatureTransformType);
                setShowPreview(false);
              }}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-full px-3 py-2 rounded border"
            >
              {TRANSFORMS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.group}: {t.label}
                </option>
              ))}
            </select>
          </div>

          {!isPoly ? (
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Primary Source Column
              </label>
              <select
                value={resolvedA}
                onChange={(e) => {
                  setColA(e.target.value);
                  setShowPreview(false);
                }}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-3 py-2 rounded border"
              >
                {activeDataset.columns
                  .filter((c) => c !== targetColumn)
                  .map((c) => (
                    <option key={c} value={c}>
                      {c} ({activeDataset.columnTypes[c]})
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div>
              <div className="font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Numeric Columns to Expand (max 5)
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1 p-2 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                {numericCols.map((c) => (
                  <label key={c} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={polyCols.includes(c)}
                      onChange={() =>
                        setPolyCols((prev) =>
                          prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c].slice(0, 5)
                        )
                      }
                    />
                    <span>{c}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {isInteraction && (
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Secondary Source Column (B)
              </label>
              <select
                value={resolvedB}
                onChange={(e) => {
                  setColB(e.target.value);
                  setShowPreview(false);
                }}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-3 py-2 rounded border"
              >
                {activeDataset.columns
                  .filter((c) => c !== targetColumn)
                  .map((c) => (
                    <option key={c} value={c}>
                      {c} ({activeDataset.columnTypes[c]})
                    </option>
                  ))}
              </select>
            </div>
          )}

          {(transformType === 'binning_equal_width' || transformType === 'binning_quantile') && (
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Number of Bins
              </label>
              <input
                type="number"
                min={2}
                max={12}
                value={bins}
                onChange={(e) => setBins(Number(e.target.value))}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-3 py-2 rounded border font-mono-tabular"
              />
            </div>
          )}

          {transformType === 'date_extract' && (
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Date Component
              </label>
              <select
                value={datePart}
                onChange={(e) => setDatePart(e.target.value as 'year' | 'month' | 'day' | 'dayofweek')}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-3 py-2 rounded border"
              >
                <option value="year">Year</option>
                <option value="month">Month (1–12)</option>
                <option value="day">Day of Month (1–31)</option>
                <option value="dayofweek">Day of Week (0–6)</option>
              </select>
            </div>
          )}

          {transformType === 'rare_category_group' && (
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Frequency Threshold (%)
              </label>
              <input
                type="number"
                min={1}
                max={40}
                value={rarePct}
                onChange={(e) => setRarePct(Number(e.target.value))}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-3 py-2 rounded border font-mono-tabular"
              />
            </div>
          )}

          {!isPoly && (
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Output Feature Name
              </label>
              <input
                type="text"
                placeholder={defaultOutName}
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-3 py-2 rounded border"
              />
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="secondary" size="sm" onClick={() => setShowPreview(true)}>
              Preview Result
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                addFeatureEngineeringOp(buildOp());
                setOutputName('');
                setShowPreview(false);
              }}
            >
              Create Feature
            </Button>
          </div>

          {/* History */}
          <div className="pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
              Engineered Feature History ({featureEngineeringOps.length})
            </div>
            {featureEngineeringOps.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No engineered features created yet.</p>
            ) : (
              <ul className="space-y-1">
                {featureEngineeringOps.map((op, i) => (
                  <li key={op.id} className="font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
                    {i + 1}. {op.outputName} ({op.type})
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>

        {/* Preview + Feature Selection + Correlation */}
        <div className="xl:col-span-2 space-y-6">
          {previewResult && (
            <Panel className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Feature Preview (First 8 Rows)</h3>
                <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  Missing cells introduced in sample: {previewResult.missingIntroduced}
                </span>
              </div>
              {previewResult.missingIntroduced > 0 && (
                <NoticeBanner tone="warning">
                  This transform produced {previewResult.missingIntroduced} null value(s) in the sample (for example due to log/sqrt of negative values or division by zero).
                </NoticeBanner>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b text-left" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      {previewResult.columns.slice(-4).map((c) => (
                        <th key={c} className="py-1.5 px-3">
                          {c} ({previewResult.types[c]})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewResult.rows.map((r, i) => (
                      <tr key={i} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                        {previewResult.columns.slice(-4).map((c) => (
                          <td key={c} className="py-1.5 px-3 font-mono-tabular">
                            {r[c] === null ? 'null' : String(r[c])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {/* Active Feature Selector */}
          <Panel className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Active Model Feature Selection ({selectedFeatures.length} selected)
                </h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Select predictors passed to Model Laboratory and Experiment Arena. Target ({targetColumn || 'none'}) is automatically excluded.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setSelectedFeatures(activeDataset.columns.filter((c) => c !== targetColumn))
                  }
                >
                  Select All
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setSelectedFeatures(
                      activeDataset.columns.filter(
                        (c) => c !== targetColumn && !activeDataset.profiles[c]?.isPotentialId
                      )
                    )
                  }
                >
                  Exclude IDs
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {activeDataset.columns
                .filter((c) => c !== targetColumn)
                .map((col) => {
                  const prof = activeDataset.profiles[col];
                  return (
                    <label
                      key={col}
                      style={{ borderColor: 'var(--border-subtle)' }}
                      className="flex items-center justify-between gap-2 p-2.5 rounded border cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedFeatures.includes(col)}
                          onChange={() => toggleFeature(col)}
                        />
                        <span className="truncate font-medium">{col}</span>
                      </span>
                      <span className="text-[10px] font-mono-tabular shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {prof.inferredType.slice(0, 3)}
                      </span>
                    </label>
                  );
                })}
            </div>
          </Panel>

          {/* Correlation with Target */}
          {targetCorrelations.length > 0 && (
            <Panel className="space-y-3">
              <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Pearson Correlation with Numeric Target ({targetColumn})
              </h3>
              <div className="space-y-2 text-xs">
                {targetCorrelations.map((item) => (
                  <div key={item.col} className="flex items-center gap-3">
                    <span className="w-40 truncate font-medium">{item.col}</span>
                    <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-secondary)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.abs(item.r) * 100)}%`,
                          backgroundColor: item.r >= 0 ? 'var(--chart-1)' : 'var(--status-error)',
                        }}
                      />
                    </div>
                    <span className="w-16 text-right font-mono-tabular">{formatNumber(item.r, 3)}</span>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
};
