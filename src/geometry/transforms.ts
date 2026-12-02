/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  ActiveModuleId,
  Point2D,
  PythagoreanPantsCalculations,
} from '../types/geometry.ts';

export const MIN_VIEWPORT_SCALE = 1e-4;
export const MAX_VIEWPORT_SCALE = 1e6;

export interface ViewportState {
  origin: Point2D; // Screen pixel position of math origin (0, 0)
  scale: number;   // Pixels per 1 mathematical unit
  width: number;   // Viewport width in CSS pixels
  height: number;  // Viewport height in CSS pixels
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface GridStepResult {
  baseUnit: number;
  displayedUnit: number;
  stepPx: number;
  densitySkip: number;
  isManual: boolean;
}

export function clampViewportScale(scale: number): number {
  if (!Number.isFinite(scale) || scale <= 0) return 45;
  return Math.min(MAX_VIEWPORT_SCALE, Math.max(MIN_VIEWPORT_SCALE, scale));
}

/**
 * Transforms Cartesian math point to SVG screen coordinates.
 * Y axis is flipped because SVG y grows downwards.
 */
export function toScreen(p: Point2D, origin: Point2D, scale: number): Point2D {
  return {
    x: origin.x + p.x * scale,
    y: origin.y - p.y * scale,
  };
}

/**
 * Transforms SVG screen coordinates back to Cartesian math coordinates.
 */
export function toMath(screenP: Point2D, origin: Point2D, scale: number): Point2D {
  return {
    x: (screenP.x - origin.x) / scale,
    y: (origin.y - screenP.y) / scale,
  };
}

/**
 * Canonical ViewportState alias for world-to-screen projection.
 */
export function worldToScreen(
  p: Point2D,
  viewport: Pick<ViewportState, 'origin' | 'scale'>
): Point2D {
  return toScreen(p, viewport.origin, viewport.scale);
}

/**
 * Canonical ViewportState alias for screen-to-world projection.
 */
export function screenToWorld(
  screenP: Point2D,
  viewport: Pick<ViewportState, 'origin' | 'scale'>
): Point2D {
  return toMath(screenP, viewport.origin, viewport.scale);
}

/**
 * Computes scale-proportional mathematical bounding box for the active geometry module.
 * Never clamps to fixed pixel-unit margins, ensuring (0.003, 0.004) and (300, 400) frame identically.
 */
export function computeFigureBounds(
  calc: PythagoreanPantsCalculations,
  activeModule: ActiveModuleId,
  includeSquareHypotenuse = false
): WorldBounds {
  const { triangle, squareA, squareB, A_prime, B_prime } = calc;
  const a = triangle.a;
  const b = triangle.b;

  const xs: number[] = [triangle.O.x, triangle.A.x, triangle.B.x];
  const ys: number[] = [triangle.O.y, triangle.A.y, triangle.B.y];

  if (activeModule === 'module_pythagoras') {
    xs.push(
      squareA.outerVertex.x,
      squareA.baseVertex.x,
      squareB.outerVertex.x,
      squareB.baseVertex.x,
      a + b
    );
    ys.push(
      squareA.outerVertex.y,
      squareA.baseVertex.y,
      squareB.outerVertex.y,
      squareB.baseVertex.y,
      a + b
    );
  } else if (activeModule === 'module_pants' || activeModule === 'module_experiments') {
    xs.push(
      squareA.outerVertex.x,
      squareA.baseVertex.x,
      squareB.outerVertex.x,
      squareB.baseVertex.x,
      A_prime.x,
      B_prime.x
    );
    ys.push(
      squareA.outerVertex.y,
      squareA.baseVertex.y,
      squareB.outerVertex.y,
      squareB.baseVertex.y,
      A_prime.y,
      B_prime.y
    );
    if (includeSquareHypotenuse) {
      xs.push(b + a, a);
      ys.push(b, a + b);
    }
  }

  const rawMinX = Math.min(...xs);
  const rawMaxX = Math.max(...xs);
  const rawMinY = Math.min(...ys);
  const rawMaxY = Math.max(...ys);

  const span = Math.max(rawMaxX - rawMinX, rawMaxY - rawMinY, 1e-9);
  const margin =
    activeModule === 'module_triangle' || activeModule === 'module_area_deformation'
      ? span * 0.22
      : span * 0.08;

  return {
    minX: rawMinX - margin,
    maxX: rawMaxX + margin,
    minY: rawMinY - margin,
    maxY: rawMaxY + margin,
  };
}

/**
 * Fits a world bounding box cleanly into a viewport of (width, height) pixels.
 */
export function fitViewportToBounds(
  bounds: WorldBounds,
  width: number,
  height: number,
  fillFraction = 0.78
): ViewportState {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const mathWidth = Math.max(bounds.maxX - bounds.minX, 1e-12);
  const mathHeight = Math.max(bounds.maxY - bounds.minY, 1e-12);

  const fitScaleX = (safeW * fillFraction) / mathWidth;
  const fitScaleY = (safeH * fillFraction) / mathHeight;
  const scale = clampViewportScale(Math.min(fitScaleX, fitScaleY));

  const centerMathX = (bounds.minX + bounds.maxX) / 2;
  const centerMathY = (bounds.minY + bounds.maxY) / 2;

  return {
    origin: {
      x: safeW / 2 - centerMathX * scale,
      y: safeH / 2 + centerMathY * scale,
    },
    scale,
    width: safeW,
    height: safeH,
  };
}

/**
 * Zooms viewport around a screen anchor point while keeping the world point under the anchor stationary.
 */
export function zoomViewportAtScreenPoint(
  viewport: ViewportState,
  anchorScreen: Point2D,
  zoomFactor: number
): ViewportState {
  const nextScale = clampViewportScale(viewport.scale * zoomFactor);
  const ratio = nextScale / viewport.scale;
  return {
    ...viewport,
    scale: nextScale,
    origin: {
      x: anchorScreen.x - (anchorScreen.x - viewport.origin.x) * ratio,
      y: anchorScreen.y - (anchorScreen.y - viewport.origin.y) * ratio,
    },
  };
}

/**
 * Translates viewport origin by screen pixel deltas.
 */
export function panViewport(
  viewport: ViewportState,
  dxScreen: number,
  dyScreen: number
): ViewportState {
  return {
    ...viewport,
    origin: {
      x: viewport.origin.x + dxScreen,
      y: viewport.origin.y + dyScreen,
    },
  };
}

/**
 * Preserves the exact world center and scale across container resizes.
 */
export function preserveCenterOnResize(
  viewport: ViewportState,
  nextWidth: number,
  nextHeight: number
): ViewportState {
  const safeW = Math.max(1, nextWidth);
  const safeH = Math.max(1, nextHeight);
  const prevCenterWorld = screenToWorld(
    { x: viewport.width / 2, y: viewport.height / 2 },
    viewport
  );
  return {
    origin: {
      x: safeW / 2 - prevCenterWorld.x * viewport.scale,
      y: safeH / 2 + prevCenterWorld.y * viewport.scale,
    },
    scale: viewport.scale,
    width: safeW,
    height: safeH,
  };
}

/**
 * Selects a nice 1-2-5 x 10^k grid step (or applies manual step with DOM density safety skip).
 */
export function selectAdaptiveGridStep(
  scale: number,
  width: number,
  height: number,
  manualStep: number | null = null,
  minPixelsPerUnit = 30,
  maxLinesPerAxis = 120
): GridStepResult {
  const safeScale = Math.max(scale, 1e-12);
  const isManual = manualStep !== null && Number.isFinite(manualStep) && manualStep > 0;

  let baseUnit: number;
  if (isManual) {
    baseUnit = manualStep as number;
  } else {
    const target = minPixelsPerUnit / safeScale;
    const power = 10 ** Math.floor(Math.log10(target));
    baseUnit =
      [1, 2, 5, 10].map((m) => m * power).find((step) => step * safeScale >= minPixelsPerUnit) ??
      10 * power;
  }

  const maxSpan = Math.max(width, height, 1);
  const densitySkip = Math.max(
    1,
    Math.ceil(maxSpan / Math.max(baseUnit * safeScale, 1e-12) / maxLinesPerAxis)
  );
  const displayedUnit = baseUnit * densitySkip;
  const stepPx = displayedUnit * safeScale;

  return {
    baseUnit,
    displayedUnit,
    stepPx,
    densitySkip,
    isManual,
  };
}

/**
 * Formats a grid axis tick cleanly without floating-point epsilon noise.
 */
export function formatGridTick(value: number, step: number): string {
  if (!Number.isFinite(value)) return '0';
  const safeStep = Math.max(Math.abs(step), 1e-12);
  if (Math.abs(value) < safeStep * 1e-6) return '0';

  const absVal = Math.abs(value);
  if (absVal >= 1e6 || (absVal > 0 && absVal < 1e-4)) {
    return Number(value.toPrecision(4)).toString();
  }

  const decimals = Math.min(8, Math.max(0, Math.ceil(-Math.log10(safeStep) + 1e-9)));
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

/**
 * Formats numbers adaptively so micro-scales (0.003) don't collapse to 0.00
 * and macro-scales (400) stay crisp.
 */
export function formatAdaptiveNumber(value: number, normalPrecision = 2): string {
  if (!Number.isFinite(value)) return 'NaN';
  if (Math.abs(value) < 1e-12) return '0';
  const abs = Math.abs(value);
  if (abs < 0.05) {
    return Number(value.toPrecision(Math.max(3, normalPrecision + 1))).toString();
  }
  if (abs >= 1000) {
    return Number(value.toPrecision(Math.max(4, normalPrecision + 2))).toString();
  }
  return value.toFixed(normalPrecision);
}

/**
 * Formats a point as (x, y) using adaptive precision for extreme scales,
 * or fixed precision in normal ranges.
 */
export function formatPoint(p: Point2D, precision = 2): string {
  const maxMag = Math.max(Math.abs(p.x), Math.abs(p.y));
  if (maxMag > 0 && (maxMag < 0.05 || maxMag >= 1000)) {
    return `(${formatAdaptiveNumber(p.x, precision)}, ${formatAdaptiveNumber(p.y, precision)})`;
  }
  return `(${p.x.toFixed(precision)}, ${p.y.toFixed(precision)})`;
}
