/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type {
  PythagoreanPantsCalculations,
  RightTriangleCalculations,
  SquareVertices,
} from '../types/geometry.ts';
import { calculatePythagoreanPants } from '../math/PythagoreanPants.ts';
import {
  buildCanonicalRightTriangle,
  buildCanonicalSquareToRhombus,
} from './canonicalTriangle.ts';
import type {
  CanonicalPoint2D,
  CanonicalRightTriangle,
  CanonicalSquareToRhombusModel,
  LegacyToCanonicalSemanticMap,
} from './types.ts';

function pointDist(p: CanonicalPoint2D, q: CanonicalPoint2D): number {
  return Math.hypot(p.x - q.x, p.y - q.y);
}

function runtimeSquareCenter(sq: SquareVertices): CanonicalPoint2D {
  return {
    x: (sq.O.x + sq.legVertex.x + sq.outerVertex.x + sq.baseVertex.x) / 4,
    y: (sq.O.y + sq.legVertex.y + sq.outerVertex.y + sq.baseVertex.y) / 4,
  };
}

/**
 * Vertex-preserving adapter from runtime triangle OAB (a=|OA|, b=|OB|)
 * to CanonicalRightTriangle ABC (C=O, sideA=|OB|=b, sideB=|OA|=a, sideC=c).
 */
export function toCanonicalFromRightTriangle(
  triangle: RightTriangleCalculations
): CanonicalRightTriangle {
  return buildCanonicalRightTriangle(triangle.b, triangle.a);
}

/**
 * Vertex-preserving adapter from runtime PythagoreanPantsCalculations
 * to CanonicalSquareToRhombusModel without modifying any internal runtime formulas.
 */
export function toCanonicalFromPants(
  calc: PythagoreanPantsCalculations
): CanonicalSquareToRhombusModel {
  return buildCanonicalSquareToRhombus(calc.triangle.b, calc.triangle.a);
}

/**
 * Maps canonical opposite-side inputs (sideA = |BC|, sideB = |AC|)
 * back to runtime leg parameters (a = |OA| = sideB, b = |OB| = sideA).
 */
export function toRuntimeLegsFromCanonical(
  sideA: number,
  sideB: number
): { a: number; b: number } {
  return { a: sideB, b: sideA };
}

/**
 * Builds runtime PythagoreanPantsCalculations directly from canonical (sideA, sideB).
 */
export function toRuntimePantsFromCanonical(
  sideA: number,
  sideB: number
): PythagoreanPantsCalculations {
  const { a, b } = toRuntimeLegsFromCanonical(sideA, sideB);
  return calculatePythagoreanPants(a, b);
}

/**
 * Verifies point-by-point, side-by-side, angle-by-angle, and rhombus metric
 * equivalence between runtime PythagoreanPantsCalculations and its canonical adapter.
 */
export function verifyCanonicalEquivalence(
  calc: PythagoreanPantsCalculations,
  tolerance = 1e-12
): {
  canonical: CanonicalSquareToRhombusModel;
  mapping: LegacyToCanonicalSemanticMap;
} {
  const canonical = toCanonicalFromPants(calc);
  const scaleNorm = Math.max(1, calc.sideLength);

  const distO = pointDist(calc.triangle.O, canonical.triangle.vertexC) / scaleNorm;
  const distA = pointDist(calc.triangle.A, canonical.triangle.vertexA) / scaleNorm;
  const distB = pointDist(calc.triangle.B, canonical.triangle.vertexB) / scaleNorm;

  const sideADelta = Math.abs(calc.triangle.b - canonical.triangle.sideA) / scaleNorm;
  const sideBDelta = Math.abs(calc.triangle.a - canonical.triangle.sideB) / scaleNorm;
  const sideCDelta = Math.abs(calc.triangle.c - canonical.triangle.sideC) / scaleNorm;

  const alphaDeltaDeg = Math.abs(calc.triangle.alphaDeg - canonical.triangle.angleAlphaDeg);
  const betaDeltaDeg = Math.abs(calc.triangle.betaDeg - canonical.triangle.angleBetaDeg);
  const shapeRatioDelta =
    Math.abs(calc.t - canonical.triangle.shapeRatio) / Math.max(1, canonical.triangle.shapeRatio);

  const areaScale = Math.max(1, calc.areaSquareHypotenuse);
  const sqB_to_sideA = {
    areaDelta: Math.abs(calc.squareB.area - canonical.squareOnSideA.area) / areaScale,
    centerDist:
      pointDist(runtimeSquareCenter(calc.squareB), canonical.squareOnSideA.center) / scaleNorm,
  };
  const sqA_to_sideB = {
    areaDelta: Math.abs(calc.squareA.area - canonical.squareOnSideB.area) / areaScale,
    centerDist:
      pointDist(runtimeSquareCenter(calc.squareA), canonical.squareOnSideB.center) / scaleNorm,
  };

  const rhombusAreaDelta = Math.abs(calc.areaRhombus - canonical.areaRhombus) / areaScale;
  const rhombusHeightDelta = Math.abs(calc.height - canonical.height) / scaleNorm;
  const d1Delta = Math.abs(calc.d1 - canonical.d1) / scaleNorm;
  const d2Delta = Math.abs(calc.d2 - canonical.d2) / scaleNorm;
  const A_primeDelta = pointDist(calc.A_prime, canonical.A_prime) / scaleNorm;
  const B_primeDelta = pointDist(calc.B_prime, canonical.B_prime) / scaleNorm;
  const etaSDelta = Math.abs(calc.etaS - canonical.etaS);

  const maxDeviation = Math.max(
    distO,
    distA,
    distB,
    sideADelta,
    sideBDelta,
    sideCDelta,
    alphaDeltaDeg,
    betaDeltaDeg,
    shapeRatioDelta,
    sqB_to_sideA.areaDelta,
    sqB_to_sideA.centerDist,
    sqA_to_sideB.areaDelta,
    sqA_to_sideB.centerDist,
    rhombusAreaDelta,
    rhombusHeightDelta,
    d1Delta,
    d2Delta,
    A_primeDelta,
    B_primeDelta,
    etaSDelta
  );

  const mapping: LegacyToCanonicalSemanticMap = {
    orientationMode: 'vertex_preserving',
    vertices: {
      runtimeO_to_canonicalC: { runtimeLabel: 'O', canonicalLabel: 'C', coordsDelta: distO },
      runtimeA_to_canonicalA: { runtimeLabel: 'A', canonicalLabel: 'A', coordsDelta: distA },
      runtimeB_to_canonicalB: { runtimeLabel: 'B', canonicalLabel: 'B', coordsDelta: distB },
    },
    sides: {
      runtimeB_legOB_to_canonicalSideA: {
        runtimeField: 'triangle.b',
        canonicalField: 'triangle.sideA',
        delta: sideADelta,
      },
      runtimeA_legOA_to_canonicalSideB: {
        runtimeField: 'triangle.a',
        canonicalField: 'triangle.sideB',
        delta: sideBDelta,
      },
      runtimeC_hypAB_to_canonicalSideC: {
        runtimeField: 'triangle.c',
        canonicalField: 'triangle.sideC',
        delta: sideCDelta,
      },
    },
    angles: {
      alphaDeltaDeg,
      betaDeltaDeg,
      shapeRatioDelta,
    },
    squaresAndRhombus: {
      runtimeSquareB_to_canonicalSquareOnSideA: sqB_to_sideA,
      runtimeSquareA_to_canonicalSquareOnSideB: sqA_to_sideB,
      rhombusAreaDelta,
      rhombusHeightDelta,
      d1Delta,
      d2Delta,
      A_primeDelta,
      B_primeDelta,
      etaSDelta,
    },
    overallEquivalencePassed: maxDeviation <= tolerance,
    maxDeviation,
  };

  return { canonical, mapping };
}
