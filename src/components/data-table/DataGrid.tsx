import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns,
  Search,
} from 'lucide-react';
import { Dataset } from '../../types';
import { formatNumber } from '../../utils/format';

interface DataGridProps {
  dataset: Dataset;
  selectedColumn?: string;
  onSelectColumn?: (col: string) => void;
  selectedRowIndices?: Set<number>;
  onToggleRowSelection?: (rowIndex: number) => void;
  pageSizeOptions?: number[];
}

export const DataGrid: React.FC<DataGridProps> = ({
  dataset,
  selectedColumn,
  onSelectColumn,
  selectedRowIndices,
  onToggleRowSelection,
  pageSizeOptions = [15, 30, 50, 100],
}) => {
  const [globalSearch, setGlobalSearch] = useState('');
  const [columnFilterCol, setColumnFilterCol] = useState<string>('');
  const [columnFilterQuery, setColumnFilterQuery] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(pageSizeOptions[0]);
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(new Set());
  const [showColPicker, setShowColPicker] = useState(false);

  const visibleColumns = useMemo(
    () => dataset.columns.filter((c) => !hiddenCols.has(c)),
    [dataset.columns, hiddenCols]
  );

  const indexedRows = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    const cq = columnFilterQuery.trim().toLowerCase();
    const out: Array<{ idx: number; row: Record<string, unknown> }> = [];

    for (let i = 0; i < dataset.rows.length; i++) {
      const r = dataset.rows[i];
      if (columnFilterCol && cq) {
        const cell = r[columnFilterCol];
        const cellStr = cell === null || cell === undefined ? '' : String(cell).toLowerCase();
        if (!cellStr.includes(cq)) continue;
      }
      if (q) {
        let matched = false;
        for (const col of visibleColumns) {
          const val = r[col];
          if (val !== null && val !== undefined && String(val).toLowerCase().includes(q)) {
            matched = true;
            break;
          }
        }
        if (!matched) continue;
      }
      out.push({ idx: i, row: r });
    }

    if (sortCol) {
      const isNum = dataset.columnTypes[sortCol] === 'numeric';
      out.sort((a, b) => {
        const va = a.row[sortCol];
        const vb = b.row[sortCol];
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        let cmp = 0;
        if (isNum) {
          cmp = Number(va) - Number(vb);
        } else {
          cmp = String(va).localeCompare(String(vb));
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
    }

    return out;
  }, [dataset.rows, dataset.columnTypes, globalSearch, columnFilterCol, columnFilterQuery, sortCol, sortDir, visibleColumns]);

  const totalPages = Math.max(1, Math.ceil(indexedRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageSlice = indexedRows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const handleSort = (col: string) => {
    if (sortCol === col) {
      if (sortDir === 'asc') setSortDir('desc');
      else {
        setSortCol(null);
        setSortDir('asc');
      }
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
    setPage(0);
  };

  const toggleColumnVisibility = (col: string) => {
    setHiddenCols((prev) => {
      const next = new Set(prev);
      if (next.has(col)) next.delete(col);
      else if (visibleColumns.length > 1) next.add(col);
      return next;
    });
  };

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-subtle)',
      }}
      className="rounded-lg border overflow-hidden"
    >
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 p-3 border-b"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}
      >
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search
              className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              aria-label="Search across all visible columns"
              placeholder="Search rows..."
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setPage(0);
              }}
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <select
              aria-label="Filter by specific column"
              value={columnFilterCol}
              onChange={(e) => {
                setColumnFilterCol(e.target.value);
                setPage(0);
              }}
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              className="px-2 py-1.5 text-xs rounded-md border"
            >
              <option value="">Column filter...</option>
              {dataset.columns.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {columnFilterCol && (
              <input
                type="text"
                aria-label="Column filter value"
                placeholder={`Filter ${columnFilterCol}...`}
                value={columnFilterQuery}
                onChange={(e) => {
                  setColumnFilterQuery(e.target.value);
                  setPage(0);
                }}
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="w-36 px-2.5 py-1.5 text-xs rounded-md border"
              />
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 relative">
          <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
            {indexedRows.length} / {dataset.rows.length} rows
          </span>

          <button
            type="button"
            onClick={() => setShowColPicker((v) => !v)}
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border cursor-pointer whitespace-nowrap"
          >
            <Columns className="w-3.5 h-3.5" />
            Columns ({visibleColumns.length}/{dataset.columns.length})
          </button>

          {showColPicker && (
            <div
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
              className="absolute right-0 top-9 z-30 w-56 max-h-64 overflow-y-auto rounded-md border p-2 shadow-lg"
            >
              <div className="text-xs font-semibold px-1.5 py-1" style={{ color: 'var(--text-primary)' }}>
                Column Visibility
              </div>
              {dataset.columns.map((col) => (
                <label
                  key={col}
                  className="flex items-center gap-2 px-1.5 py-1 text-xs cursor-pointer rounded hover:opacity-80"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <input
                    type="checkbox"
                    checked={!hiddenCols.has(col)}
                    onChange={() => toggleColumnVisibility(col)}
                  />
                  <span className="truncate">{col}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table viewport */}
      <div className="overflow-x-auto max-h-[520px]">
        <table className="w-full border-collapse text-xs">
          <thead
            className="sticky top-0 z-10"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <tr>
              {onToggleRowSelection && (
                <th className="px-2.5 py-2 text-left font-medium w-8" style={{ color: 'var(--text-muted)' }}>
                  #
                </th>
              )}
              <th className="px-3 py-2 text-right font-mono-tabular font-medium w-12" style={{ color: 'var(--text-muted)' }}>
                Row
              </th>
              {visibleColumns.map((col) => {
                const cType = dataset.columnTypes[col];
                const isSelected = selectedColumn === col;
                const isSorted = sortCol === col;
                return (
                  <th
                    key={col}
                    className="px-3 py-2 text-left font-semibold whitespace-nowrap border-l"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: isSelected ? 'var(--accent-soft)' : 'transparent',
                      color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectColumn?.(col)}
                        className="text-left hover:underline cursor-pointer truncate max-w-[160px]"
                        title={`Inspect column profile for ${col}`}
                      >
                        {col}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="text-[10px] font-mono-tabular"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {cType === 'numeric' ? '123' : cType === 'boolean' ? 'T/F' : cType === 'date' ? 'DT' : 'ABC'}
                        </span>
                        <button
                          type="button"
                          aria-label={`Sort by ${col}`}
                          onClick={() => handleSort(col)}
                          className="p-0.5 rounded cursor-pointer hover:opacity-80"
                          style={{ color: isSorted ? 'var(--accent-primary)' : 'var(--text-muted)' }}
                        >
                          {isSorted ? (
                            sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageSlice.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumns.length + (onToggleRowSelection ? 2 : 1)}
                  className="px-4 py-8 text-center text-sm"
                  style={{ color: 'var(--text-muted)' }}
                >
                  No rows match your current search or filter criteria.
                </td>
              </tr>
            ) : (
              pageSlice.map(({ idx, row }) => {
                const isRowSel = selectedRowIndices?.has(idx) ?? false;
                return (
                  <tr
                    key={idx}
                    className="border-t transition-colors"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: isRowSel ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    {onToggleRowSelection && (
                      <td className="px-2.5 py-2">
                        <input
                          type="checkbox"
                          aria-label={`Select row ${idx + 1}`}
                          checked={isRowSel}
                          onChange={() => onToggleRowSelection(idx)}
                        />
                      </td>
                    )}
                    <td
                      className="px-3 py-2 text-right font-mono-tabular"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {idx + 1}
                    </td>
                    {visibleColumns.map((col) => {
                      const val = row[col];
                      const isNull = val === null || val === undefined || val === '';
                      const isNum = dataset.columnTypes[col] === 'numeric';
                      return (
                        <td
                          key={col}
                          className={`px-3 py-2 border-l whitespace-nowrap max-w-[240px] truncate ${
                            isNum ? 'text-right font-mono-tabular' : 'text-left'
                          }`}
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: isNull ? 'var(--status-warning)' : 'var(--text-primary)',
                            fontStyle: isNull ? 'italic' : 'normal',
                          }}
                          title={isNull ? 'Missing' : String(val)}
                        >
                          {isNull
                            ? 'null'
                            : isNum && typeof val === 'number'
                              ? formatNumber(val, 4)
                              : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 border-t text-xs"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}
      >
        <div className="flex items-center gap-2">
          <span style={{ color: 'var(--text-secondary)' }}>Rows per page:</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(0);
            }}
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            className="px-2 py-1 rounded border font-mono-tabular"
          >
            {pageSizeOptions.map((sz) => (
              <option key={sz} value={sz}>
                {sz}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
            Page {safePage + 1} of {totalPages}
          </span>
          <button
            type="button"
            aria-label="Previous page"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            className="p-1.5 rounded border disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Next page"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            className="p-1.5 rounded border disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
