import React from 'react';
import { DecisionBoundaryGrid } from '../../core/explainability/explainer';
import { formatNumber } from '../../utils/format';

const BOUNDARY_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
];

export const DecisionBoundaryCanvas: React.FC<{ grid: DecisionBoundaryGrid }> = ({ grid }) => {
  const width = 620;
  const height = 400;
  const pad = { top: 28, right: 24, bottom: 48, left: 60 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const res = grid.resolution;
  const cellW = plotW / res;
  const cellH = plotH / res;

  const toX = (v: number) =>
    pad.left + ((v - grid.xMin) / Math.max(1e-9, grid.xMax - grid.xMin)) * plotW;
  const toY = (v: number) =>
    pad.top + plotH - ((v - grid.yMin) / Math.max(1e-9, grid.yMax - grid.yMin)) * plotH;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" data-testid="decision-boundary-svg">
        {/* Decision surface cells */}
        {grid.gridClassIndices.map((row, r) =>
          row.map((clsIdx, c) => (
            <rect
              key={`${r}_${c}`}
              x={pad.left + c * cellW}
              y={pad.top + r * cellH}
              width={cellW + 0.6}
              height={cellH + 0.6}
              fill={BOUNDARY_COLORS[clsIdx % BOUNDARY_COLORS.length]}
              fillOpacity={0.22}
            />
          ))
        )}

        {/* Frame */}
        <rect
          x={pad.left}
          y={pad.top}
          width={plotW}
          height={plotH}
          fill="none"
          stroke="var(--border-strong)"
        />

        {/* Test points */}
        {grid.points.map((pt, idx) => {
          const clsIdx = Math.max(0, grid.labels.indexOf(pt.actual));
          const isCorrect = pt.actual === pt.predicted;
          return (
            <circle
              key={idx}
              cx={toX(pt.x)}
              cy={toY(pt.y)}
              r={4.2}
              fill={BOUNDARY_COLORS[clsIdx % BOUNDARY_COLORS.length]}
              stroke={isCorrect ? 'var(--bg-card)' : 'var(--status-error)'}
              strokeWidth={isCorrect ? 1.5 : 2}
            />
          );
        })}

        {/* Axis labels */}
        <text
          x={pad.left + plotW / 2}
          y={height - 10}
          textAnchor="middle"
          fontSize="11"
          fill="var(--text-secondary)"
        >
          {grid.featureX} ({formatNumber(grid.xMin, 2)} to {formatNumber(grid.xMax, 2)})
        </text>
        <text
          x={16}
          y={pad.top + plotH / 2}
          textAnchor="middle"
          fontSize="11"
          fill="var(--text-secondary)"
          transform={`rotate(-90, 16, ${pad.top + plotH / 2})`}
        >
          {grid.featureY}
        </text>
      </svg>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
        {grid.labels.map((lbl, idx) => (
          <div key={lbl} className="flex items-center gap-1.5">
            <span
              className="inline-block w-3 h-3 rounded-sm"
              style={{ backgroundColor: BOUNDARY_COLORS[idx % BOUNDARY_COLORS.length] }}
            />
            <span>{lbl}</span>
          </div>
        ))}
        <span style={{ color: 'var(--text-muted)' }}>· Red outline indicates misclassified test points</span>
      </div>
    </div>
  );
};
