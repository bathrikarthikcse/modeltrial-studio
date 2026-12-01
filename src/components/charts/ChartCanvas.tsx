import React, { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  exportRowsToCsv,
  exportSvgElementAsPng,
  exportSvgElementAsSvg,
} from '../../services/exporter';
import { ChartConfig, DataRow, Dataset } from '../../types';
import { formatNumber } from '../../utils/format';
import { mean, median, quantile, toNumeric } from '../../utils/math';

interface ChartCanvasProps {
  dataset: Dataset;
  config: ChartConfig;
  height?: number;
  showExportControls?: boolean;
}

const CHART_VARS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
];

function computeAgg(vals: number[], agg: ChartConfig['aggregation']): number {
  if (vals.length === 0) return 0;
  if (agg === 'count') return vals.length;
  if (agg === 'sum') return vals.reduce((a, b) => a + b, 0);
  if (agg === 'median') return median(vals);
  return mean(vals);
}

function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (Math.abs(max - min) < 1e-12) return [min - 1, min, min + 1];
  const step = (max - min) / Math.max(1, count - 1);
  return Array.from({ length: count }, (_, i) => min + i * step);
}

export const ChartCanvas: React.FC<ChartCanvasProps> = ({
  dataset,
  config,
  height = 420,
  showExportControls = true,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [hiddenGroups, setHiddenGroups] = useState<Set<string>>(new Set());
  const [hoverInfo, setHoverInfo] = useState<{ x: number; y: number; lines: string[] } | null>(null);

  const filteredRows = useMemo(() => {
    let rows = dataset.rows;
    if (config.filterColumn && config.filterValue && config.filterValue.trim() !== '') {
      const needle = config.filterValue.trim().toLowerCase();
      rows = rows.filter((r) => String(r[config.filterColumn!] ?? '').toLowerCase().includes(needle));
    }
    const maxN = Math.max(50, config.maxSampleRows || 1500);
    if (rows.length <= maxN) return rows;
    const step = rows.length / maxN;
    const sampled: DataRow[] = [];
    for (let i = 0; i < maxN; i++) {
      sampled.push(rows[Math.floor(i * step)]);
    }
    return sampled;
  }, [dataset.rows, config.filterColumn, config.filterValue, config.maxSampleRows]);

  const width = 820;
  const pad = { top: 44, right: 28, bottom: 58, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const toggleGroup = (g: string) => {
    setHiddenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(g)) next.delete(g);
      else next.add(g);
      return next;
    });
  };

  // Prepare underlying tabular data for CSV export
  const exportChartData = () => {
    const cols = [config.xColumn, config.yColumn, config.groupColumn, config.sizeColumn].filter(
      (c): c is string => typeof c === 'string' && c.length > 0 && dataset.columns.includes(c)
    );
    exportRowsToCsv(
      filteredRows,
      cols.length > 0 ? cols : dataset.columns,
      `${config.title.replace(/\s+/g, '_').toLowerCase() || 'chart'}.csv`
    );
  };

  const renderContent = () => {
    const { type, xColumn, yColumn, groupColumn, sizeColumn, aggregation } = config;

    // 1. CORRELATION MATRIX
    if (type === 'correlation_matrix') {
      const cols = dataset.quality.correlations.columns;
      const mat = dataset.quality.correlations.matrix;
      if (cols.length < 2) {
        return (
          <text x={width / 2} y={height / 2} textAnchor="middle" fill="var(--text-muted)" fontSize="13">
            At least 2 numeric columns are required for a correlation matrix.
          </text>
        );
      }
      const n = cols.length;
      const cellSize = Math.min(plotW / n, plotH / n, 92);
      const gridW = cellSize * n;
      const startX = pad.left + (plotW - gridW) / 2;
      const startY = pad.top + Math.max(0, (plotH - gridW) / 2 - 8);
      const maxBottomChars = cellSize >= 84 ? 14 : cellSize >= 64 ? 11 : 8;

      return (
        <g>
          {cols.map((rowCol, r) =>
            cols.map((colCol, c) => {
              const val = mat[r]?.[c] ?? 0;
              const intensity = Math.min(1, Math.abs(val));
              const fill =
                val >= 0
                  ? `rgba(37, 99, 235, ${0.12 + intensity * 0.78})`
                  : `rgba(220, 38, 38, ${0.12 + intensity * 0.78})`;
              const x = startX + c * cellSize;
              const y = startY + r * cellSize;
              return (
                <g
                  key={`${r}_${c}`}
                  onMouseEnter={() =>
                    setHoverInfo({
                      x: x + cellSize / 2,
                      y,
                      lines: [`${rowCol} × ${colCol}`, `Pearson r = ${val.toFixed(3)}`],
                    })
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                >
                  <rect
                    x={x}
                    y={y}
                    width={cellSize - 2}
                    height={cellSize - 2}
                    rx={3}
                    fill={fill}
                    stroke="var(--border-subtle)"
                  />
                  {cellSize >= 28 && (
                    <text
                      x={x + (cellSize - 2) / 2}
                      y={y + (cellSize - 2) / 2 + 4}
                      textAnchor="middle"
                      fontSize={cellSize < 38 ? '9' : '11'}
                      fill={intensity > 0.55 ? '#FFFFFF' : 'var(--text-primary)'}
                      className="font-mono-tabular"
                    >
                      {val.toFixed(2)}
                    </text>
                  )}
                </g>
              );
            })
          )}
          {cols.map((col, idx) => (
            <React.Fragment key={col}>
              <text
                x={startX - 8}
                y={startY + idx * cellSize + cellSize / 2 + 3}
                textAnchor="end"
                fontSize="10"
                fill="var(--text-secondary)"
              >
                {col.length > 15 ? `${col.slice(0, 14)}…` : col}
              </text>
              <text
                x={startX + idx * cellSize + cellSize / 2}
                y={startY + gridW + 16}
                textAnchor="middle"
                fontSize="9.5"
                fill="var(--text-secondary)"
              >
                {col.length > maxBottomChars ? `${col.slice(0, maxBottomChars - 1)}…` : col}
              </text>
            </React.Fragment>
          ))}
        </g>
      );
    }

    // 2. PAIRWISE SCATTER MATRIX (up to 4 numeric columns)
    if (type === 'pairwise') {
      const numCols = dataset.columns
        .filter((c) => dataset.columnTypes[c] === 'numeric')
        .slice(0, 4);
      if (numCols.length < 2) {
        return (
          <text x={width / 2} y={height / 2} textAnchor="middle" fill="var(--text-muted)" fontSize="13">
            Pairwise plot requires at least 2 numeric columns.
          </text>
        );
      }
      const k = numCols.length;
      const cellW = plotW / k;
      const cellH = plotH / k;
      const sample = filteredRows.slice(0, 180);
      const groups = groupColumn
        ? Array.from(new Set(sample.map((r) => String(r[groupColumn] ?? 'N/A')))).slice(0, 6)
        : ['All'];

      const ranges = numCols.map((c) => {
        const vals = sample.map((r) => toNumeric(r[c])).filter((v): v is number => v !== null);
        const mn = vals.length ? Math.min(...vals) : 0;
        const mx = vals.length ? Math.max(...vals) : 1;
        return { min: mn, max: mx === mn ? mn + 1 : mx };
      });

      return (
        <g>
          {numCols.map((colY, r) =>
            numCols.map((colX, c) => {
              const bx = pad.left + c * cellW + 4;
              const by = pad.top + r * cellH + 4;
              const bw = cellW - 8;
              const bh = cellH - 8;

              if (r === c) {
                return (
                  <g key={`${r}_${c}`}>
                    <rect
                      x={bx}
                      y={by}
                      width={bw}
                      height={bh}
                      fill="var(--bg-secondary)"
                      stroke="var(--border-subtle)"
                    />
                    <text
                      x={bx + bw / 2}
                      y={by + bh / 2 + 4}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="600"
                      fill="var(--text-primary)"
                    >
                      {colX.slice(0, 16)}
                    </text>
                  </g>
                );
              }

              return (
                <g key={`${r}_${c}`}>
                  <rect
                    x={bx}
                    y={by}
                    width={bw}
                    height={bh}
                    fill="var(--bg-primary)"
                    stroke="var(--border-subtle)"
                  />
                  {sample.map((row, i) => {
                    const vx = toNumeric(row[colX]);
                    const vy = toNumeric(row[colY]);
                    if (vx === null || vy === null) return null;
                    const gx = bx + 4 + ((vx - ranges[c].min) / (ranges[c].max - ranges[c].min)) * (bw - 8);
                    const gy = by + bh - 4 - ((vy - ranges[r].min) / (ranges[r].max - ranges[r].min)) * (bh - 8);
                    const gKey = groupColumn ? String(row[groupColumn] ?? 'N/A') : 'All';
                    const gIdx = Math.max(0, groups.indexOf(gKey));
                    return (
                      <circle
                        key={i}
                        cx={gx}
                        cy={gy}
                        r={2.3}
                        fill={CHART_VARS[gIdx % CHART_VARS.length]}
                        fillOpacity={0.75}
                      />
                    );
                  })}
                </g>
              );
            })
          )}
        </g>
      );
    }

    // 3. HEATMAP (2 categorical/binned axes)
    if (type === 'heatmap') {
      const yCol = yColumn && dataset.columns.includes(yColumn) ? yColumn : dataset.columns[1] ?? xColumn;
      const xVals = Array.from(new Set(filteredRows.map((r) => String(r[xColumn] ?? 'null')))).slice(0, 12);
      const yVals = Array.from(new Set(filteredRows.map((r) => String(r[yCol] ?? 'null')))).slice(0, 10);
      const counts = new Map<string, number>();
      let maxCount = 1;
      for (const r of filteredRows) {
        const key = `${String(r[xColumn] ?? 'null')}\u0001${String(r[yCol] ?? 'null')}`;
        const c = (counts.get(key) ?? 0) + 1;
        counts.set(key, c);
        if (c > maxCount) maxCount = c;
      }
      const cw = plotW / Math.max(1, xVals.length);
      const ch = plotH / Math.max(1, yVals.length);

      return (
        <g>
          {yVals.map((yv, ri) =>
            xVals.map((xv, ci) => {
              const cnt = counts.get(`${xv}\u0001${yv}`) ?? 0;
              const alpha = 0.08 + (cnt / maxCount) * 0.85;
              const x = pad.left + ci * cw;
              const y = pad.top + ri * ch;
              return (
                <g
                  key={`${ri}_${ci}`}
                  onMouseEnter={() =>
                    setHoverInfo({
                      x: x + cw / 2,
                      y,
                      lines: [`${xColumn}: ${xv}`, `${yCol}: ${yv}`, `Count: ${cnt}`],
                    })
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                >
                  <rect
                    x={x}
                    y={y}
                    width={cw - 2}
                    height={ch - 2}
                    fill="var(--accent-primary)"
                    fillOpacity={alpha}
                    stroke="var(--border-subtle)"
                  />
                  <text
                    x={x + (cw - 2) / 2}
                    y={y + (ch - 2) / 2 + 4}
                    textAnchor="middle"
                    fontSize="10"
                    fill={alpha > 0.55 ? '#fff' : 'var(--text-primary)'}
                    className="font-mono-tabular"
                  >
                    {cnt}
                  </text>
                </g>
              );
            })
          )}
          {xVals.map((xv, ci) => (
            <text
              key={xv}
              x={pad.left + ci * cw + cw / 2}
              y={pad.top + plotH + 16}
              textAnchor="middle"
              fontSize="10"
              fill="var(--text-secondary)"
            >
              {xv.slice(0, 10)}
            </text>
          ))}
          {yVals.map((yv, ri) => (
            <text
              key={yv}
              x={pad.left - 8}
              y={pad.top + ri * ch + ch / 2 + 3}
              textAnchor="end"
              fontSize="10"
              fill="var(--text-secondary)"
            >
              {yv.slice(0, 10)}
            </text>
          ))}
        </g>
      );
    }

    // 4. PIE / DONUT
    if (type === 'pie' || type === 'donut') {
      const counts = new Map<string, number>();
      for (const r of filteredRows) {
        const key = String(r[xColumn] ?? 'Missing');
        const val = yColumn && aggregation !== 'count' ? (toNumeric(r[yColumn]) ?? 0) : 1;
        counts.set(key, (counts.get(key) ?? 0) + val);
      }
      const slices = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .filter(([k]) => !hiddenGroups.has(k));

      const total = slices.reduce((a, b) => a + Math.max(0, b[1]), 0) || 1;
      const cx = pad.left + plotW * 0.42;
      const cy = pad.top + plotH * 0.5;
      const outerR = Math.min(plotW * 0.34, plotH * 0.44);
      const innerR = type === 'donut' ? outerR * 0.54 : 0;

      let angle = -Math.PI / 2;
      return (
        <g>
          {slices.map(([label, val], idx) => {
            const frac = Math.max(0, val) / total;
            const sweep = frac * Math.PI * 2;
            const endAngle = angle + sweep;
            const largeArc = sweep > Math.PI ? 1 : 0;

            const x1 = cx + outerR * Math.cos(angle);
            const y1 = cy + outerR * Math.sin(angle);
            const x2 = cx + outerR * Math.cos(endAngle);
            const y2 = cy + outerR * Math.sin(endAngle);

            let path = '';
            if (slices.length === 1) {
              path = `M ${cx} ${cy - outerR} A ${outerR} ${outerR} 0 1 1 ${cx - 0.01} ${cy - outerR} Z`;
            } else if (innerR > 0) {
              const ix1 = cx + innerR * Math.cos(endAngle);
              const iy1 = cy + innerR * Math.sin(endAngle);
              const ix2 = cx + innerR * Math.cos(angle);
              const iy2 = cy + innerR * Math.sin(angle);
              path = `M ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
            } else {
              path = `M ${cx} ${cy} L ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} Z`;
            }

            const midAngle = angle + sweep / 2;
            angle = endAngle;
            const color = CHART_VARS[idx % CHART_VARS.length];

            return (
              <path
                key={label}
                d={path}
                fill={color}
                stroke="var(--bg-card)"
                strokeWidth={2}
                onMouseEnter={() =>
                  setHoverInfo({
                    x: cx + (outerR * 0.65) * Math.cos(midAngle),
                    y: cy + (outerR * 0.65) * Math.sin(midAngle),
                    lines: [label, `Value: ${formatNumber(val, 2)} (${(frac * 100).toFixed(1)}%)`],
                  })
                }
                onMouseLeave={() => setHoverInfo(null)}
              />
            );
          })}
          {config.showLegend &&
            slices.map(([label, val], idx) => (
              <g
                key={label}
                className="cursor-pointer"
                onClick={() => toggleGroup(label)}
                transform={`translate(${cx + outerR + 36}, ${pad.top + 24 + idx * 22})`}
              >
                <rect width={10} height={10} rx={2} fill={CHART_VARS[idx % CHART_VARS.length]} />
                <text x={16} y={9} fontSize="11" fill="var(--text-secondary)">
                  {label.slice(0, 18)} ({((val / total) * 100).toFixed(1)}%)
                </text>
              </g>
            ))}
        </g>
      );
    }

    // 5. HISTOGRAM
    if (type === 'histogram') {
      const nums = filteredRows
        .map((r) => toNumeric(r[xColumn]))
        .filter((v): v is number => v !== null);
      if (nums.length === 0) {
        return (
          <text x={width / 2} y={height / 2} textAnchor="middle" fill="var(--text-muted)" fontSize="13">
            Select a numeric column for histogram.
          </text>
        );
      }
      const mn = Math.min(...nums);
      const mx = Math.max(...nums);
      const binsCount = Math.min(20, Math.max(5, Math.round(Math.sqrt(nums.length))));
      const span = mx - mn || 1;
      const binW = span / binsCount;
      const counts = new Array<number>(binsCount).fill(0);
      for (const v of nums) {
        const bi = Math.min(binsCount - 1, Math.floor((v - mn) / binW));
        counts[bi]++;
      }
      const maxC = Math.max(...counts, 1);
      const bw = plotW / binsCount;
      const yTicks = niceTicks(0, maxC, 5);

      return (
        <g>
          {yTicks.map((t, i) => {
            const y = pad.top + plotH - (t / maxC) * plotH;
            return (
              <g key={i}>
                <line x1={pad.left} y1={y} x2={pad.left + plotW} y2={y} stroke="var(--border-subtle)" strokeDasharray="3,3" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)" className="font-mono-tabular">
                  {Math.round(t)}
                </text>
              </g>
            );
          })}
          {counts.map((cnt, bi) => {
            const bh = (cnt / maxC) * plotH;
            const x = pad.left + bi * bw;
            const y = pad.top + plotH - bh;
            const lo = mn + bi * binW;
            const hi = lo + binW;
            return (
              <rect
                key={bi}
                x={x + 1}
                y={y}
                width={Math.max(2, bw - 2)}
                height={bh}
                fill="var(--chart-1)"
                fillOpacity={0.85}
                onMouseEnter={() =>
                  setHoverInfo({
                    x: x + bw / 2,
                    y,
                    lines: [`Range: [${formatNumber(lo, 2)}, ${formatNumber(hi, 2)}]`, `Count: ${cnt}`],
                  })
                }
                onMouseLeave={() => setHoverInfo(null)}
              />
            );
          })}
          {[0, Math.floor(binsCount / 2), binsCount].map((bi) => {
            const val = mn + bi * binW;
            const x = pad.left + bi * bw;
            return (
              <text key={bi} x={x} y={pad.top + plotH + 16} textAnchor="middle" fontSize="10" fill="var(--text-muted)" className="font-mono-tabular">
                {formatNumber(val, 2)}
              </text>
            );
          })}
        </g>
      );
    }

    // 6. BOX PLOT / VIOLIN PLOT
    if (type === 'box' || type === 'violin') {
      const valueCol = yColumn && dataset.columnTypes[yColumn] === 'numeric' ? yColumn : xColumn;
      const catCol = yColumn && dataset.columnTypes[yColumn] === 'numeric' ? xColumn : groupColumn;

      const grouped = new Map<string, number[]>();
      for (const r of filteredRows) {
        const val = toNumeric(r[valueCol]);
        if (val === null) continue;
        const grp = catCol ? String(r[catCol] ?? 'Missing') : valueCol;
        const arr = grouped.get(grp) ?? [];
        arr.push(val);
        grouped.set(grp, arr);
      }

      const entries = Array.from(grouped.entries()).slice(0, 10);
      const allVals = entries.flatMap(([, arr]) => arr);
      if (allVals.length === 0) {
        return (
          <text x={width / 2} y={height / 2} textAnchor="middle" fill="var(--text-muted)" fontSize="13">
            Select a numeric Y column for box/violin distribution.
          </text>
        );
      }

      const yMin = Math.min(...allVals);
      const yMax = Math.max(...allVals);
      const ySpan = yMax - yMin || 1;
      const toY = (v: number) => pad.top + plotH - ((v - yMin) / ySpan) * plotH;
      const colW = plotW / Math.max(1, entries.length);
      const yTicks = niceTicks(yMin, yMax, 5);

      return (
        <g>
          {yTicks.map((t, i) => {
            const y = toY(t);
            return (
              <g key={i}>
                <line x1={pad.left} y1={y} x2={pad.left + plotW} y2={y} stroke="var(--border-subtle)" strokeDasharray="3,3" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)" className="font-mono-tabular">
                  {formatNumber(t, 2)}
                </text>
              </g>
            );
          })}
          {entries.map(([grp, vals], idx) => {
            const sorted = [...vals].sort((a, b) => a - b);
            const q1 = quantile(sorted, 0.25);
            const med = quantile(sorted, 0.5);
            const q3 = quantile(sorted, 0.75);
            const iqr = q3 - q1;
            const loW = sorted.find((v) => v >= q1 - 1.5 * iqr) ?? sorted[0];
            const hiW = [...sorted].reverse().find((v) => v <= q3 + 1.5 * iqr) ?? sorted[sorted.length - 1];
            const cx = pad.left + idx * colW + colW / 2;
            const boxW = Math.min(44, colW * 0.45);
            const color = CHART_VARS[idx % CHART_VARS.length];

            // Simple KDE approximation for violin silhouette
            let violinPath = '';
            if (type === 'violin') {
              const steps = 16;
              const bwKde = (ySpan / 8) || 1;
              const leftPts: string[] = [];
              const rightPts: string[] = [];
              const densities: number[] = [];
              const ys: number[] = [];
              for (let s = 0; s <= steps; s++) {
                const v = yMin + (s / steps) * ySpan;
                ys.push(v);
                let d = 0;
                for (let p = 0; p < sorted.length; p += Math.max(1, Math.floor(sorted.length / 80))) {
                  const u = (v - sorted[p]) / bwKde;
                  d += Math.exp(-0.5 * u * u);
                }
                densities.push(d);
              }
              const maxD = Math.max(...densities, 1e-6);
              for (let s = 0; s <= steps; s++) {
                const halfW = (densities[s] / maxD) * (colW * 0.34);
                const py = toY(ys[s]);
                rightPts.push(`${cx + halfW},${py}`);
                leftPts.unshift(`${cx - halfW},${py}`);
              }
              violinPath = `M ${rightPts.join(' L ')} L ${leftPts.join(' L ')} Z`;
            }

            return (
              <g
                key={grp}
                onMouseEnter={() =>
                  setHoverInfo({
                    x: cx,
                    y: toY(med),
                    lines: [
                      grp,
                      `Min: ${formatNumber(sorted[0], 2)} · Q1: ${formatNumber(q1, 2)}`,
                      `Median: ${formatNumber(med, 2)} · Q3: ${formatNumber(q3, 2)} · Max: ${formatNumber(sorted[sorted.length - 1], 2)}`,
                    ],
                  })
                }
                onMouseLeave={() => setHoverInfo(null)}
              >
                {type === 'violin' && violinPath && (
                  <path d={violinPath} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1.5} />
                )}
                <line x1={cx} y1={toY(hiW)} x2={cx} y2={toY(loW)} stroke={color} strokeWidth={1.5} />
                <rect
                  x={cx - (type === 'violin' ? 6 : boxW / 2)}
                  y={toY(q3)}
                  width={type === 'violin' ? 12 : boxW}
                  height={Math.max(2, toY(q1) - toY(q3))}
                  fill={color}
                  fillOpacity={type === 'violin' ? 0.75 : 0.3}
                  stroke={color}
                  strokeWidth={1.5}
                />
                <line
                  x1={cx - (type === 'violin' ? 8 : boxW / 2)}
                  y1={toY(med)}
                  x2={cx + (type === 'violin' ? 8 : boxW / 2)}
                  y2={toY(med)}
                  stroke="var(--text-primary)"
                  strokeWidth={2}
                />
                <text x={cx} y={pad.top + plotH + 16} textAnchor="middle" fontSize="10" fill="var(--text-secondary)">
                  {grp.slice(0, 12)}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    // 7. SCATTER / BUBBLE
    if (type === 'scatter' || type === 'bubble') {
      const yCol = yColumn && dataset.columns.includes(yColumn) ? yColumn : dataset.columns[1] ?? xColumn;
      const pts = filteredRows
        .map((r) => ({
          x: toNumeric(r[xColumn]),
          y: toNumeric(r[yCol]),
          sz: sizeColumn ? (toNumeric(r[sizeColumn]) ?? 1) : 1,
          grp: groupColumn ? String(r[groupColumn] ?? 'N/A') : 'All',
        }))
        .filter((p): p is { x: number; y: number; sz: number; grp: string } => p.x !== null && p.y !== null);

      if (pts.length === 0) {
        return (
          <text x={width / 2} y={height / 2} textAnchor="middle" fill="var(--text-muted)" fontSize="13">
            Scatter and bubble plots require numeric X and Y columns.
          </text>
        );
      }

      const groups = Array.from(new Set(pts.map((p) => p.grp))).slice(0, 8);
      const visiblePts = pts.filter((p) => !hiddenGroups.has(p.grp));
      const xMin = Math.min(...pts.map((p) => p.x));
      const xMax = Math.max(...pts.map((p) => p.x));
      const yMin = Math.min(...pts.map((p) => p.y));
      const yMax = Math.max(...pts.map((p) => p.y));
      const sMin = Math.min(...pts.map((p) => p.sz));
      const sMax = Math.max(...pts.map((p) => p.sz));
      const xSpan = xMax - xMin || 1;
      const ySpan = yMax - yMin || 1;
      const sSpan = sMax - sMin || 1;

      const toX = (v: number) => pad.left + ((v - xMin) / xSpan) * plotW;
      const toY = (v: number) => pad.top + plotH - ((v - yMin) / ySpan) * plotH;
      const xTicks = niceTicks(xMin, xMax, 5);
      const yTicks = niceTicks(yMin, yMax, 5);

      return (
        <g>
          {yTicks.map((t, i) => (
            <g key={`y_${i}`}>
              <line x1={pad.left} y1={toY(t)} x2={pad.left + plotW} y2={toY(t)} stroke="var(--border-subtle)" strokeDasharray="3,3" />
              <text x={pad.left - 8} y={toY(t) + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)" className="font-mono-tabular">
                {formatNumber(t, 2)}
              </text>
            </g>
          ))}
          {xTicks.map((t, i) => (
            <text key={`x_${i}`} x={toX(t)} y={pad.top + plotH + 16} textAnchor="middle" fontSize="10" fill="var(--text-muted)" className="font-mono-tabular">
              {formatNumber(t, 2)}
            </text>
          ))}
          {visiblePts.map((p, idx) => {
            const gIdx = Math.max(0, groups.indexOf(p.grp));
            const color = CHART_VARS[gIdx % CHART_VARS.length];
            const radius = type === 'bubble' ? 4 + ((p.sz - sMin) / sSpan) * 12 : 4;
            const cx = toX(p.x);
            const cy = toY(p.y);
            return (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={radius}
                fill={color}
                fillOpacity={0.72}
                stroke={color}
                strokeWidth={1}
                onMouseEnter={() =>
                  setHoverInfo({
                    x: cx,
                    y: cy,
                    lines: [
                      `${xColumn}: ${formatNumber(p.x, 3)}`,
                      `${yCol}: ${formatNumber(p.y, 3)}`,
                      ...(groupColumn ? [`${groupColumn}: ${p.grp}`] : []),
                    ],
                  })
                }
                onMouseLeave={() => setHoverInfo(null)}
              />
            );
          })}
          {config.showLegend && groupColumn && (
            <g>
              {groups.map((g, idx) => (
                <g
                  key={g}
                  className="cursor-pointer"
                  onClick={() => toggleGroup(g)}
                  transform={`translate(${pad.left + idx * 105}, ${pad.top - 18})`}
                >
                  <circle cx={5} cy={5} r={4.5} fill={CHART_VARS[idx % CHART_VARS.length]} opacity={hiddenGroups.has(g) ? 0.25 : 1} />
                  <text x={14} y={9} fontSize="10.5" fill="var(--text-secondary)" opacity={hiddenGroups.has(g) ? 0.45 : 1}>
                    {g.slice(0, 12)}
                  </text>
                </g>
              ))}
            </g>
          )}
        </g>
      );
    }

    // 8. BAR / HORIZONTAL BAR / LINE / AREA
    const yCol = yColumn && dataset.columns.includes(yColumn) ? yColumn : '';
    const aggMap = new Map<string, number[]>();
    for (const r of filteredRows) {
      const key = String(r[xColumn] ?? 'Missing');
      const val = yCol && aggregation !== 'count' ? toNumeric(r[yCol]) : 1;
      if (val === null) continue;
      const arr = aggMap.get(key) ?? [];
      arr.push(val);
      aggMap.set(key, arr);
    }
    const items = Array.from(aggMap.entries())
      .map(([label, vals]) => ({
        label,
        value: computeAgg(vals, yCol ? aggregation : 'count'),
      }))
      .slice(0, type === 'line' || type === 'area' ? 60 : 18);

    if (items.length === 0) {
      return (
        <text x={width / 2} y={height / 2} textAnchor="middle" fill="var(--text-muted)" fontSize="13">
          No valid data points for selected columns.
        </text>
      );
    }

    const maxVal = Math.max(...items.map((i) => i.value), 1e-6);
    const minVal = Math.min(0, ...items.map((i) => i.value));
    const span = maxVal - minVal || 1;

    if (type === 'horizontal_bar') {
      const rowH = plotH / items.length;
      const xTicks = niceTicks(minVal, maxVal, 5);
      return (
        <g>
          {xTicks.map((t, i) => {
            const x = pad.left + ((t - minVal) / span) * plotW;
            return (
              <g key={i}>
                <line x1={x} y1={pad.top} x2={x} y2={pad.top + plotH} stroke="var(--border-subtle)" strokeDasharray="3,3" />
                <text x={x} y={pad.top + plotH + 16} textAnchor="middle" fontSize="10" fill="var(--text-muted)" className="font-mono-tabular">
                  {formatNumber(t, 1)}
                </text>
              </g>
            );
          })}
          {items.map((item, idx) => {
            const bw = ((item.value - minVal) / span) * plotW;
            const y = pad.top + idx * rowH + 3;
            const bh = Math.max(4, rowH - 6);
            return (
              <g
                key={item.label}
                onMouseEnter={() =>
                  setHoverInfo({
                    x: pad.left + bw,
                    y: y + bh / 2,
                    lines: [`${item.label}`, `Value: ${formatNumber(item.value, 3)}`],
                  })
                }
                onMouseLeave={() => setHoverInfo(null)}
              >
                <rect x={pad.left} y={y} width={Math.max(2, bw)} height={bh} rx={2} fill="var(--chart-1)" fillOpacity={0.85} />
                <text x={pad.left - 8} y={y + bh / 2 + 3} textAnchor="end" fontSize="10" fill="var(--text-secondary)">
                  {item.label.slice(0, 11)}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    if (type === 'bar') {
      const bw = plotW / items.length;
      const yTicks = niceTicks(minVal, maxVal, 5);
      const zeroY = pad.top + plotH - ((0 - minVal) / span) * plotH;
      return (
        <g>
          {yTicks.map((t, i) => {
            const y = pad.top + plotH - ((t - minVal) / span) * plotH;
            return (
              <g key={i}>
                <line x1={pad.left} y1={y} x2={pad.left + plotW} y2={y} stroke="var(--border-subtle)" strokeDasharray="3,3" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)" className="font-mono-tabular">
                  {formatNumber(t, 1)}
                </text>
              </g>
            );
          })}
          {items.map((item, idx) => {
            const valY = pad.top + plotH - ((item.value - minVal) / span) * plotH;
            const barY = Math.min(valY, zeroY);
            const barH = Math.max(2, Math.abs(zeroY - valY));
            const x = pad.left + idx * bw + bw * 0.14;
            const w = Math.max(4, bw * 0.72);
            return (
              <g
                key={item.label}
                onMouseEnter={() =>
                  setHoverInfo({
                    x: x + w / 2,
                    y: barY,
                    lines: [item.label, `${aggregation}: ${formatNumber(item.value, 3)}`],
                  })
                }
                onMouseLeave={() => setHoverInfo(null)}
              >
                <rect x={x} y={barY} width={w} height={barH} rx={2} fill="var(--chart-1)" fillOpacity={0.88} />
                {items.length <= 14 && (
                  <text x={x + w / 2} y={pad.top + plotH + 16} textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)">
                    {item.label.slice(0, 9)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      );
    }

    // LINE / AREA
    const yTicks = niceTicks(minVal, maxVal, 5);
    const pts = items.map((item, idx) => ({
      x: pad.left + (idx / Math.max(1, items.length - 1)) * plotW,
      y: pad.top + plotH - ((item.value - minVal) / span) * plotH,
      label: item.label,
      value: item.value,
    }));
    const polyPts = pts.map((p) => `${p.x},${p.y}`).join(' ');
    const areaPath = `M ${pts[0].x},${pad.top + plotH} L ${pts.map((p) => `${p.x},${p.y}`).join(' L ')} L ${pts[pts.length - 1].x},${pad.top + plotH} Z`;

    return (
      <g>
        {yTicks.map((t, i) => {
          const y = pad.top + plotH - ((t - minVal) / span) * plotH;
          return (
            <g key={i}>
              <line x1={pad.left} y1={y} x2={pad.left + plotW} y2={y} stroke="var(--border-subtle)" strokeDasharray="3,3" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)" className="font-mono-tabular">
                {formatNumber(t, 1)}
              </text>
            </g>
          );
        })}
        {type === 'area' && (
          <path d={areaPath} fill="var(--chart-1)" fillOpacity={0.18} />
        )}
        <polyline fill="none" stroke="var(--chart-1)" strokeWidth={2.2} points={polyPts} />
        {pts.map((p, idx) => (
          <circle
            key={idx}
            cx={p.x}
            cy={p.y}
            r={3.5}
            fill="var(--chart-1)"
            onMouseEnter={() =>
              setHoverInfo({
                x: p.x,
                y: p.y,
                lines: [p.label, `Value: ${formatNumber(p.value, 3)}`],
              })
            }
            onMouseLeave={() => setHoverInfo(null)}
          />
        ))}
      </g>
    );
  };

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-subtle)',
      }}
      className="rounded-lg border p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {config.title || `${config.type.replace(/_/g, ' ')}`}
          </h3>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Showing {filteredRows.length} of {dataset.rows.length} rows
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label="Zoom in chart"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.2).toFixed(1))))}
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            className="p-1.5 rounded border cursor-pointer hover:opacity-80"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Zoom out chart"
            onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(1))))}
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            className="p-1.5 rounded border cursor-pointer hover:opacity-80"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Reset chart zoom and pan"
            onClick={() => {
              setZoom(1);
              setPanX(0);
              setPanY(0);
            }}
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            className="p-1.5 rounded border cursor-pointer hover:opacity-80"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {showExportControls && (
            <>
              <button
                type="button"
                onClick={() =>
                  svgRef.current &&
                  exportSvgElementAsPng(
                    svgRef.current,
                    `${config.title.replace(/\s+/g, '_').toLowerCase() || 'chart'}.png`
                  )
                }
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border cursor-pointer hover:opacity-80"
              >
                <Download className="w-3 h-3" /> PNG
              </button>
              <button
                type="button"
                onClick={() =>
                  svgRef.current &&
                  exportSvgElementAsSvg(
                    svgRef.current,
                    `${config.title.replace(/\s+/g, '_').toLowerCase() || 'chart'}.svg`
                  )
                }
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border cursor-pointer hover:opacity-80"
              >
                <Download className="w-3 h-3" /> SVG
              </button>
              <button
                type="button"
                onClick={exportChartData}
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border cursor-pointer hover:opacity-80"
              >
                <Download className="w-3 h-3" /> CSV
              </button>
            </>
          )}
        </div>
      </div>

      <div className="relative overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          data-testid="visualization-svg"
        >
          <g transform={`translate(${panX}, ${panY}) scale(${zoom})`}>
            {/* Axes frame for standard cartesian plots */}
            {!['pie', 'donut', 'correlation_matrix', 'pairwise', 'heatmap'].includes(config.type) && (
              <g>
                <line
                  x1={pad.left}
                  y1={pad.top}
                  x2={pad.left}
                  y2={pad.top + plotH}
                  stroke="var(--border-strong)"
                />
                <line
                  x1={pad.left}
                  y1={pad.top + plotH}
                  x2={pad.left + plotW}
                  y2={pad.top + plotH}
                  stroke="var(--border-strong)"
                />
              </g>
            )}

            {renderContent()}

            {/* Axis Labels for cartesian plots */}
            {!['pie', 'donut', 'correlation_matrix', 'pairwise'].includes(config.type) && config.xLabel && (
              <text
                x={pad.left + plotW / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight="500"
                fill="var(--text-secondary)"
              >
                {config.xLabel}
              </text>
            )}
            {!['pie', 'donut', 'correlation_matrix', 'pairwise'].includes(config.type) && config.yLabel && (
              <text
                x={18}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                fontSize="11"
                fontWeight="500"
                fill="var(--text-secondary)"
                transform={`rotate(-90, 18, ${pad.top + plotH / 2})`}
              >
                {config.yLabel}
              </text>
            )}

            {/* Hover Tooltip */}
            {hoverInfo && (
              <g transform={`translate(${Math.min(width - 190, Math.max(12, hoverInfo.x + 10))}, ${Math.max(12, hoverInfo.y - 36)})`}>
                <rect
                  width={182}
                  height={16 + hoverInfo.lines.length * 14}
                  rx={4}
                  fill="var(--bg-elevated)"
                  stroke="var(--border-strong)"
                />
                {hoverInfo.lines.map((line, i) => (
                  <text
                    key={i}
                    x={8}
                    y={16 + i * 14}
                    fontSize="10"
                    fill="var(--text-primary)"
                    className="font-mono-tabular"
                  >
                    {line.slice(0, 28)}
                  </text>
                ))}
              </g>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
};
