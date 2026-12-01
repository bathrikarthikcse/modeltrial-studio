import React, { useMemo, useState } from 'react';
import { BarChart3, BookmarkPlus, Trash2 } from 'lucide-react';
import { ChartCanvas } from '../../components/charts/ChartCanvas';
import {
  Button,
  EmptyState,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import { useLab } from '../../store/LabContext';
import { ChartConfig, ChartType } from '../../types';
import { createId } from '../../utils/prng';

const CHART_TYPES: Array<{ value: ChartType; label: string }> = [
  { value: 'bar', label: 'Bar Chart' },
  { value: 'horizontal_bar', label: 'Horizontal Bar Chart' },
  { value: 'line', label: 'Line / Time-Series Chart' },
  { value: 'area', label: 'Area Chart' },
  { value: 'scatter', label: 'Scatter Plot' },
  { value: 'bubble', label: 'Bubble Chart' },
  { value: 'histogram', label: 'Histogram' },
  { value: 'box', label: 'Box Plot' },
  { value: 'violin', label: 'Violin Plot' },
  { value: 'pie', label: 'Pie Chart' },
  { value: 'donut', label: 'Donut Chart' },
  { value: 'heatmap', label: '2D Frequency Heatmap' },
  { value: 'correlation_matrix', label: 'Correlation Matrix' },
  { value: 'pairwise', label: 'Pairwise Relationship Matrix' },
];

export const VisualizationStudioPage: React.FC = () => {
  const {
    activeDataset,
    settings,
    savedCharts,
    saveChart,
    removeChart,
    navigate,
  } = useLab();

  const numericCols = useMemo(
    () => activeDataset?.columns.filter((c) => activeDataset.columnTypes[c] === 'numeric') ?? [],
    [activeDataset]
  );

  const [chartType, setChartType] = useState<ChartType>('scatter');
  const [xColumn, setXColumn] = useState<string>('');
  const [yColumn, setYColumn] = useState<string>('');
  const [groupColumn, setGroupColumn] = useState<string>('');
  const [sizeColumn, setSizeColumn] = useState<string>('');
  const [aggregation, setAggregation] = useState<ChartConfig['aggregation']>('mean');
  const [title, setTitle] = useState<string>('');
  const [xLabel, setXLabel] = useState<string>('');
  const [yLabel, setYLabel] = useState<string>('');
  const [showLegend, setShowLegend] = useState<boolean>(true);
  const [filterColumn, setFilterColumn] = useState<string>('');
  const [filterValue, setFilterValue] = useState<string>('');
  const [maxSampleRows, setMaxSampleRows] = useState<number>(settings.maxChartSampleRows);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  if (!activeDataset) {
    return (
      <EmptyState
        icon={<BarChart3 className="w-10 h-10" />}
        title="No Dataset Available"
        description="Load a dataset in Dataset Explorer to build interactive visualizations, correlation matrices, and exportable charts."
        action={
          <Button variant="primary" onClick={() => navigate('explorer')}>
            Open Dataset Explorer
          </Button>
        }
      />
    );
  }

  const resolvedX =
    xColumn && activeDataset.columns.includes(xColumn)
      ? xColumn
      : numericCols[0] ?? activeDataset.columns[0];
  const resolvedY =
    yColumn && activeDataset.columns.includes(yColumn)
      ? yColumn
      : numericCols[1] ?? numericCols[0] ?? activeDataset.columns[1] ?? resolvedX;

  const autoTitle =
    chartType === 'correlation_matrix'
      ? 'Pearson Correlation Matrix (Numeric Features)'
      : chartType === 'pairwise'
        ? 'Pairwise Relationship Matrix'
        : `${CHART_TYPES.find((t) => t.value === chartType)?.label ?? chartType}: ${resolvedX}${
            resolvedY && chartType !== 'histogram' && chartType !== 'pie' && chartType !== 'donut'
              ? ` vs ${resolvedY}`
              : ''
          }`;

  const activeConfig: ChartConfig = {
    id: createId('chart'),
    title: title.trim() || autoTitle,
    type: chartType,
    xColumn: resolvedX,
    yColumn: resolvedY,
    groupColumn: groupColumn || undefined,
    sizeColumn: sizeColumn || undefined,
    aggregation,
    xLabel: xLabel.trim() || resolvedX,
    yLabel: yLabel.trim() || resolvedY,
    showLegend,
    maxSampleRows,
    filterColumn: filterColumn || undefined,
    filterValue: filterValue || undefined,
    createdAt: new Date().toISOString(),
  };

  const handleSaveChart = async () => {
    await saveChart(activeConfig);
    setSaveFeedback('Chart saved to Reports & Exports.');
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Visualization Studio"
        subtitle="Explore univariate distributions, bivariate relationships, correlation heatmaps, and export high-resolution SVG, PNG, or CSV."
        actions={
          <Button variant="primary" onClick={() => void handleSaveChart()}>
            <BookmarkPlus className="w-4 h-4" />
            Save Chart to Report
          </Button>
        }
      />

      {saveFeedback && (
        <div className="text-xs font-medium" style={{ color: 'var(--status-success)' }}>
          {saveFeedback}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        {/* Configuration Panel */}
        <Panel className="space-y-3 text-xs">
          <div>
            <label htmlFor="viz-type" className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Chart Type
            </label>
            <select
              id="viz-type"
              value={chartType}
              onChange={(e) => setChartType(e.target.value as ChartType)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-full px-2.5 py-2 rounded border"
            >
              {CHART_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="viz-x" className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              X-Axis / Primary Column
            </label>
            <select
              id="viz-x"
              value={resolvedX}
              onChange={(e) => setXColumn(e.target.value)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-full px-2.5 py-2 rounded border"
            >
              {activeDataset.columns.map((c) => (
                <option key={c} value={c}>
                  {c} ({activeDataset.columnTypes[c]})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="viz-y" className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Y-Axis / Value Column
            </label>
            <select
              id="viz-y"
              value={resolvedY}
              onChange={(e) => setYColumn(e.target.value)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-full px-2.5 py-2 rounded border"
            >
              {activeDataset.columns.map((c) => (
                <option key={c} value={c}>
                  {c} ({activeDataset.columnTypes[c]})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Group / Color
              </label>
              <select
                value={groupColumn}
                onChange={(e) => setGroupColumn(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-2 py-1.5 rounded border"
              >
                <option value="">None</option>
                {activeDataset.columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Aggregation
              </label>
              <select
                value={aggregation}
                onChange={(e) => setAggregation(e.target.value as ChartConfig['aggregation'])}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-2 py-1.5 rounded border"
              >
                <option value="mean">Mean</option>
                <option value="median">Median</option>
                <option value="sum">Sum</option>
                <option value="count">Count</option>
              </select>
            </div>
          </div>

          {chartType === 'bubble' && (
            <div>
              <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Bubble Size Column
              </label>
              <select
                value={sizeColumn}
                onChange={(e) => setSizeColumn(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-full px-2.5 py-1.5 rounded border"
              >
                <option value="">Uniform</option>
                {numericCols.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Chart Title
            </label>
            <input
              type="text"
              placeholder="Auto-generated title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-full px-2.5 py-1.5 rounded border"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="X-Axis Label"
              value={xLabel}
              onChange={(e) => setXLabel(e.target.value)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="px-2 py-1.5 rounded border"
            />
            <input
              type="text"
              placeholder="Y-Axis Label"
              value={yLabel}
              onChange={(e) => setYLabel(e.target.value)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="px-2 py-1.5 rounded border"
            />
          </div>

          <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="font-medium" style={{ color: 'var(--text-secondary)' }}>
              Filter & Sampling
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={filterColumn}
                onChange={(e) => setFilterColumn(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="px-2 py-1.5 rounded border"
              >
                <option value="">No filter</option>
                {activeDataset.columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Contains..."
                value={filterValue}
                onChange={(e) => setFilterValue(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="px-2 py-1.5 rounded border"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <label style={{ color: 'var(--text-secondary)' }}>Max sample rows:</label>
              <input
                type="number"
                min={50}
                max={10000}
                step={100}
                value={maxSampleRows}
                onChange={(e) => setMaxSampleRows(Number(e.target.value))}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-24 px-2 py-1 rounded border font-mono-tabular text-right"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showLegend}
                onChange={(e) => setShowLegend(e.target.checked)}
              />
              <span>Show Legend</span>
            </label>
          </div>
        </Panel>

        {/* Chart Viewport & Saved Gallery */}
        <div className="xl:col-span-3 space-y-6">
          <ChartCanvas dataset={activeDataset} config={activeConfig} height={440} />

          {savedCharts.length > 0 && (
            <Panel className="space-y-3">
              <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Saved Report Charts ({savedCharts.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {savedCharts.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between gap-3 p-3 rounded border text-xs"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setChartType(ch.type);
                        setXColumn(ch.xColumn);
                        if (ch.yColumn) setYColumn(ch.yColumn);
                        setGroupColumn(ch.groupColumn ?? '');
                        setTitle(ch.title);
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer hover:underline"
                    >
                      <div className="font-semibold truncate">{ch.title}</div>
                      <div style={{ color: 'var(--text-muted)' }}>
                        {ch.type.replace(/_/g, ' ')} · {ch.xColumn}
                        {ch.yColumn ? ` / ${ch.yColumn}` : ''}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete chart ${ch.title}`}
                      onClick={() => void removeChart(ch.id)}
                      className="p-1.5 rounded cursor-pointer hover:opacity-75"
                      style={{ color: 'var(--status-error)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
