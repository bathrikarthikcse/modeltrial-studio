import React, { useMemo, useRef, useState } from 'react';
import { Database, FileSpreadsheet, Upload } from 'lucide-react';
import {
  Button,
  MetricTile,
  NoticeBanner,
  Panel,
  SectionHeader,
} from '../../components/common/UIPrimitives';
import { DataGrid } from '../../components/data-table/DataGrid';
import { ParsedWorkbook, parseDatasetFile } from '../../core/dataset/parser';
import { suggestProblemType } from '../../core/dataset/profiler';
import { SAMPLE_DATASETS } from '../../core/dataset/samples';
import { useLab } from '../../store/LabContext';
import { formatBytes, formatNumber, formatPercent } from '../../utils/format';

export const DatasetExplorerPage: React.FC = () => {
  const {
    activeDataset,
    originalDataset,
    targetColumn,
    problemType,
    setTargetColumn,
    setProblemType,
    loadNewDataset,
    loadSampleDataset,
    navigate,
  } = useLab();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingWorkbook, setPendingWorkbook] = useState<ParsedWorkbook | null>(null);
  const [selectedColumn, setSelectedColumn] = useState<string>('');
  const [selectedRowIndices, setSelectedRowIndices] = useState<Set<number>>(new Set());

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      const wb = await parseDatasetFile(file);
      if (wb.sheetNames.length > 1) {
        setPendingWorkbook(wb);
        const ds = wb.extractSheet(wb.sheetNames[0]);
        loadNewDataset(ds);
        setSelectedColumn(ds.columns[0] ?? '');
      } else {
        setPendingWorkbook(null);
        const ds = wb.extractSheet(wb.sheetNames[0]);
        loadNewDataset(ds);
        setSelectedColumn(ds.columns[0] ?? '');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse uploaded file.');
    } finally {
      setLoading(false);
    }
  };

  const handleSheetChange = (sheetName: string) => {
    if (!pendingWorkbook) return;
    try {
      const ds = pendingWorkbook.extractSheet(sheetName);
      loadNewDataset(ds);
      setSelectedColumn(ds.columns[0] ?? '');
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load worksheet.');
    }
  };

  const activeColName =
    selectedColumn && activeDataset?.columns.includes(selectedColumn)
      ? selectedColumn
      : activeDataset?.columns[0] ?? '';

  const activeProfile = activeDataset && activeColName ? activeDataset.profiles[activeColName] : null;

  const targetAdvice = useMemo(() => {
    if (!activeDataset || !targetColumn) return null;
    return suggestProblemType(activeDataset, targetColumn);
  }, [activeDataset, targetColumn]);

  const toggleRowSelection = (idx: number) => {
    setSelectedRowIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Dataset Explorer — Intelligence Center"
        subtitle="Upload CSV/XLSX/XLS files locally, inspect column profiles, assess data quality, and configure your supervised target."
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Button variant="primary" onClick={() => fileInputRef.current?.click()} disabled={loading}>
              <Upload className="w-4 h-4" />
              {loading ? 'Importing...' : 'Import CSV / Excel'}
            </Button>
            {activeDataset && (
              <Button variant="secondary" onClick={() => navigate('preprocessing')}>
                Next: Preprocess Data
              </Button>
            )}
          </>
        }
      />

      {errorMsg && (
        <NoticeBanner tone="error" title="File Import Error">
          {errorMsg}
        </NoticeBanner>
      )}

      {/* Drag & Drop + Sample Quick Picker */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          style={{
            backgroundColor: dragActive ? 'var(--accent-soft)' : 'var(--bg-card)',
            borderColor: dragActive ? 'var(--accent-primary)' : 'var(--border-strong)',
          }}
          className="lg:col-span-2 rounded-lg border border-dashed p-5 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-8 h-8 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Drop CSV, XLSX, or XLS dataset here
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Processed 100% locally in browser memory · No server upload · Max 50 MB
              </div>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
            Browse File
          </Button>
        </div>

        <Panel padding="p-4" className="flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            Quick Benchmark Datasets
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_DATASETS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  loadSampleDataset(s.id);
                  setPendingWorkbook(null);
                  setErrorMsg(null);
                }}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="px-2.5 py-1.5 text-xs rounded border cursor-pointer hover:opacity-80"
              >
                {s.title.split(' ')[0]} ({s.problemType === 'classification' ? 'Cls' : 'Reg'})
              </button>
            ))}
          </div>
        </Panel>
      </div>

      {/* Excel Sheet Selector */}
      {pendingWorkbook && pendingWorkbook.sheetNames.length > 1 && (
        <Panel padding="p-4" className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            Excel Worksheet:
          </span>
          <select
            aria-label="Select Excel worksheet"
            value={activeDataset?.activeSheet ?? pendingWorkbook.sheetNames[0]}
            onChange={(e) => handleSheetChange(e.target.value)}
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            className="px-3 py-1.5 text-xs rounded border"
          >
            {pendingWorkbook.sheetNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </Panel>
      )}

      {!activeDataset ? (
        <Panel className="py-12 text-center">
          <Database className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Upload a file or select one of the benchmark datasets above to begin exploring.
          </p>
        </Panel>
      ) : (
        <>
          {/* Quality Overview Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <MetricTile
              label="Rows × Columns"
              value={`${activeDataset.quality.rowCount} × ${activeDataset.quality.colCount}`}
              detail={`${formatBytes(activeDataset.fileSizeBytes)} · ${originalDataset?.fingerprint ?? ''}`}
            />
            <MetricTile
              label="Missing Cells"
              value={activeDataset.quality.missingCells}
              detail={formatPercent(activeDataset.quality.missingPct)}
              tone={activeDataset.quality.missingCells > 0 ? 'warning' : 'success'}
            />
            <MetricTile
              label="Duplicate Rows"
              value={activeDataset.quality.duplicateRows}
              detail={activeDataset.quality.duplicateRows > 0 ? 'Clean in Preprocessing' : 'None detected'}
              tone={activeDataset.quality.duplicateRows > 0 ? 'warning' : 'success'}
            />
            <MetricTile
              label="Outliers (1.5×IQR)"
              value={activeDataset.quality.totalOutliersIQR}
              detail={`${activeDataset.quality.constantColumns.length} constant col(s)`}
            />
            <MetricTile
              label="Column Types"
              value={`${activeDataset.quality.typeCounts.numeric}N / ${activeDataset.quality.typeCounts.categorical}C`}
              detail={`${activeDataset.quality.typeCounts.boolean}B · ${activeDataset.quality.typeCounts.date}D`}
            />
          </div>

          {/* Target Selection & Suitability Advisor */}
          <Panel className="space-y-3">
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-[220px]">
                <label
                  htmlFor="target-column-select"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Target Column (Supervised Label)
                </label>
                <select
                  id="target-column-select"
                  value={targetColumn}
                  onChange={(e) => setTargetColumn(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="w-full px-3 py-2 text-sm rounded-md border"
                >
                  <option value="">Select target column...</option>
                  {activeDataset.columns.map((c) => (
                    <option key={c} value={c}>
                      {c} ({activeDataset.columnTypes[c]})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Problem Type
                </span>
                <div
                  className="inline-flex p-1 rounded-md border"
                  style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
                >
                  {(['classification', 'regression'] as const).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setProblemType(pt)}
                      style={{
                        backgroundColor: problemType === pt ? 'var(--bg-card)' : 'transparent',
                        color: problemType === pt ? 'var(--accent-primary)' : 'var(--text-secondary)',
                      }}
                      className="px-3 py-1 text-xs font-medium rounded capitalize cursor-pointer"
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>

              {targetAdvice && (
                <div className="flex-1 min-w-[240px] text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Advisor:
                  </span>{' '}
                  {targetAdvice.reason}
                </div>
              )}
            </div>

            {targetAdvice && targetAdvice.suitabilityWarnings.length > 0 && (
              <NoticeBanner tone="warning" title="Target Suitability Warning">
                {targetAdvice.suitabilityWarnings.join(' ')}
              </NoticeBanner>
            )}
          </Panel>

          {/* Main Grid + Column Profile Inspector */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
            <div className="xl:col-span-2 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Interactive Data Table
                </h2>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Click any column header to inspect its full statistical profile · {selectedRowIndices.size} row(s) selected
                </span>
              </div>
              <DataGrid
                dataset={activeDataset}
                selectedColumn={activeColName}
                onSelectColumn={setSelectedColumn}
                selectedRowIndices={selectedRowIndices}
                onToggleRowSelection={toggleRowSelection}
              />
            </div>

            {/* Column Intelligence Panel */}
            <Panel className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Column Profile
                </h2>
                <select
                  aria-label="Inspect column profile"
                  value={activeColName}
                  onChange={(e) => setSelectedColumn(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  className="px-2.5 py-1 text-xs rounded border max-w-[180px]"
                >
                  {activeDataset.columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {activeProfile && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div style={{ color: 'var(--text-muted)' }}>Type</div>
                      <div className="mt-0.5 font-semibold capitalize">{activeProfile.inferredType}</div>
                    </div>
                    <div className="p-2.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div style={{ color: 'var(--text-muted)' }}>Unique</div>
                      <div className="mt-0.5 font-mono-tabular font-semibold">{activeProfile.uniqueCount}</div>
                    </div>
                    <div className="p-2.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div style={{ color: 'var(--text-muted)' }}>Missing</div>
                      <div className="mt-0.5 font-mono-tabular font-semibold">
                        {activeProfile.missingCount} ({formatPercent(activeProfile.missingPct)})
                      </div>
                    </div>
                    <div className="p-2.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div style={{ color: 'var(--text-muted)' }}>Flags</div>
                      <div className="mt-0.5 font-medium">
                        {activeProfile.isConstant
                          ? 'Constant'
                          : activeProfile.isPotentialId
                            ? 'Potential ID'
                            : 'Normal'}
                      </div>
                    </div>
                  </div>

                  {activeProfile.inferredType === 'numeric' && (
                    <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        Numeric Summary
                      </div>
                      <div className="grid grid-cols-2 gap-y-1 font-mono-tabular">
                        <span style={{ color: 'var(--text-muted)' }}>Mean:</span>
                        <span className="text-right">{formatNumber(activeProfile.mean, 3)}</span>
                        <span style={{ color: 'var(--text-muted)' }}>Median:</span>
                        <span className="text-right">{formatNumber(activeProfile.median, 3)}</span>
                        <span style={{ color: 'var(--text-muted)' }}>Std Dev:</span>
                        <span className="text-right">{formatNumber(activeProfile.std, 3)}</span>
                        <span style={{ color: 'var(--text-muted)' }}>Min / Max:</span>
                        <span className="text-right">
                          {formatNumber(activeProfile.min, 2)} / {formatNumber(activeProfile.max, 2)}
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>Q1 / Q3:</span>
                        <span className="text-right">
                          {formatNumber(activeProfile.q1, 2)} / {formatNumber(activeProfile.q3, 2)}
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>Outliers (IQR / Z):</span>
                        <span className="text-right">
                          {activeProfile.outlierCountIQR ?? 0} / {activeProfile.outlierCountZScore ?? 0}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Top Value Distribution
                    </div>
                    {activeProfile.topValues.slice(0, 7).map((tv) => (
                      <div key={tv.value} className="space-y-0.5">
                        <div className="flex justify-between gap-2">
                          <span className="truncate">{tv.value}</span>
                          <span className="font-mono-tabular shrink-0" style={{ color: 'var(--text-muted)' }}>
                            {tv.count} ({formatPercent(tv.pct)})
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-secondary)' }}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, tv.pct * 100)}%`,
                              backgroundColor: 'var(--accent-primary)',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
};
