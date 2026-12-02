/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import React from 'react';
import { Point2D } from '../../types/geometry.ts';
import { formatGridTick, selectAdaptiveGridStep } from '../../geometry/transforms.ts';

interface CoordinateGridProps {
  width: number;
  height: number;
  origin: Point2D;
  scale: number;
  gridStep?: number | null;
  showGrid?: boolean;
  showAxes?: boolean;
}

export const CoordinateGrid: React.FC<CoordinateGridProps> = ({
  width,
  height,
  origin,
  scale,
  gridStep = null,
  showGrid = true,
  showAxes = true,
}) => {
  const { displayedUnit, stepPx } = selectAdaptiveGridStep(scale, width, height, gridStep, 30, 120);

  const lines: React.ReactNode[] = [];
  const labels: React.ReactNode[] = [];

  if (showGrid && Number.isFinite(stepPx) && stepPx > 0) {
    // Vertical grid lines (index-based to handle origin < 0 and avoid float drift)
    const minWorldX = (0 - origin.x) / scale;
    const maxWorldX = (width - origin.x) / scale;
    const kxStart = Math.ceil(minWorldX / displayedUnit);
    const kxEnd = Math.floor(maxWorldX / displayedUnit);

    for (let k = kxStart; k <= kxEnd; k++) {
      const mathX = k * displayedUnit;
      const x = origin.x + mathX * scale;
      const isAxis = k === 0;
      lines.push(
        <line
          key={`v-${k}`}
          x1={x}
          y1={0}
          x2={x}
          y2={height}
          stroke={isAxis ? '#94a3b8' : '#e2e8f0'}
          strokeWidth={isAxis ? 1.5 : 0.75}
          strokeDasharray={isAxis ? undefined : '2,2'}
        />
      );
      if (!isAxis) {
        const label = formatGridTick(mathX, displayedUnit);
        labels.push(
          <text
            key={`lbl-x-${k}`}
            x={x}
            y={Math.min(height - 10, Math.max(16, origin.y + 14))}
            textAnchor="middle"
            className="text-[10px] font-mono fill-slate-400 select-none pointer-events-none"
          >
            {label}
          </text>
        );
      }
    }

    // Horizontal grid lines (SVG y grows downward, so mathY = (origin.y - y) / scale)
    const minWorldY = (origin.y - height) / scale;
    const maxWorldY = origin.y / scale;
    const kyStart = Math.ceil(minWorldY / displayedUnit);
    const kyEnd = Math.floor(maxWorldY / displayedUnit);

    for (let k = kyStart; k <= kyEnd; k++) {
      const mathY = k * displayedUnit;
      const y = origin.y - mathY * scale;
      const isAxis = k === 0;
      lines.push(
        <line
          key={`h-${k}`}
          x1={0}
          y1={y}
          x2={width}
          y2={y}
          stroke={isAxis ? '#94a3b8' : '#e2e8f0'}
          strokeWidth={isAxis ? 1.5 : 0.75}
          strokeDasharray={isAxis ? undefined : '2,2'}
        />
      );
      if (!isAxis) {
        const label = formatGridTick(mathY, displayedUnit);
        labels.push(
          <text
            key={`lbl-y-${k}`}
            x={Math.max(26, Math.min(width - 8, origin.x - 8))}
            y={y + 3}
            textAnchor="end"
            className="text-[10px] font-mono fill-slate-400 select-none pointer-events-none"
          >
            {label}
          </text>
        );
      }
    }
  }

  return (
    <g className="coordinate-grid" data-grid-step={displayedUnit}>
      {lines}
      {showAxes && (
        <>
          {/* Main X Axis */}
          <line
            x1={0}
            y1={origin.y}
            x2={width}
            y2={origin.y}
            stroke="#64748b"
            strokeWidth={1.5}
          />
          {/* Main Y Axis */}
          <line
            x1={origin.x}
            y1={0}
            x2={origin.x}
            y2={height}
            stroke="#64748b"
            strokeWidth={1.5}
          />
          {/* Origin Label (anchored in Quadrant III to clear Qa, Qb, and triangle) */}
          <text
            x={origin.x - 8}
            y={origin.y + 16}
            textAnchor="end"
            stroke="#f8fafc"
            strokeWidth="3"
            style={{ paintOrder: 'stroke' }}
            className="text-xs font-mono font-semibold fill-slate-600 select-none pointer-events-none"
          >
            O (0,0)
          </text>
          {/* Axis Labels */}
          <text
            x={width - 20}
            y={Math.min(height - 10, Math.max(16, origin.y - 8))}
            className="text-xs font-mono font-bold fill-slate-600 select-none pointer-events-none"
          >
            +X
          </text>
          <text
            x={Math.max(8, Math.min(width - 24, origin.x + 8))}
            y={20}
            className="text-xs font-mono font-bold fill-slate-600 select-none pointer-events-none"
          >
            +Y
          </text>
        </>
      )}
      {labels}
    </g>
  );
};
