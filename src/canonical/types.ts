/**
 * @license
 * SPDX-License-Identifier: MIT
 */

export interface CanonicalPoint2D {
  x: number;
  y: number;
}

export type CanonicalOrientationMode = 'vertex_preserving';
export type CanonicalShapeRatioDefinition = 'sideA / sideB';

/**
 * Canonical Right Triangle ABC (CANONICAL_OPPOSITE_SIDE_V1):
 *   - C = (0, 0) right-angle vertex (gamma = 90 deg)
 *   - A = (0, sideB) on +Oy, acute angle alpha = atan2(sideA, sideB)
 *   - B = (sideA, 0) on +Ox, acute angle beta  = atan2(sideB, sideA)
 * Opposite-side rule strictly holds:
 *   - sideA = |BC| opposite A
 *   - sideB = |AC| opposite B
 *   - sideC = |AB| opposite C
 */
export interface CanonicalRightTriangle {
  vertexA: CanonicalPoint2D;
  vertexB: CanonicalPoint2D;
  vertexC: CanonicalPoint2D;
  sideA: number;
  sideB: number;
  sideC: number;
  /** Axis-leg helpers for explicit correspondence with runtime OAB */
  legCB: number; // |CB| along +Ox === sideA (runtime triangle.b)
  legCA: number; // |CA| along +Oy === sideB (runtime triangle.a)
  angleAlphaRad: number;
  angleAlphaDeg: number;
  angleBetaRad: number;
  angleBetaDeg: number;
  angleGammaRad: number;
  angleGammaDeg: number;
  area: number;
  perimeter: number;
  semiperimeter: number;
  altitude: number;
  altitudePoint: CanonicalPoint2D;
  projectionSideA: number; // BH = sideA^2 / sideC
  projectionSideB: number; // AH = sideB^2 / sideC
  /** Canonical spectral ratio rho = sideA / sideB = tan(alpha) = cot(beta) === runtime t */
  shapeRatio: number;
  shapeRatioDefinition: CanonicalShapeRatioDefinition;
  ratioSideAToSideB: number;
  ratioSideBToSideA: number;
}

export interface CanonicalExteriorSquare {
  id: 'Qa_canon' | 'Qb_canon';
  attachedSide: 'sideA' | 'sideB';
  oppositeVertex: 'A' | 'B';
  sideLength: number;
  area: number;
  center: CanonicalPoint2D;
  originVertex: CanonicalPoint2D;
  legVertex: CanonicalPoint2D;
  outerVertex: CanonicalPoint2D;
  baseVertex: CanonicalPoint2D;
  designatedDiagStart: CanonicalPoint2D;
  designatedDiagEnd: CanonicalPoint2D;
}

export interface CanonicalSquareToRhombusModel {
  convention: 'CANONICAL_OPPOSITE_SIDE_V1';
  triangle: CanonicalRightTriangle;
  /** Exterior square on canonical sideA (|BC| along +Ox, Quadrant IV) -> runtime squareB */
  squareOnSideA: CanonicalExteriorSquare;
  /** Exterior square on canonical sideB (|AC| along +Oy, Quadrant II) -> runtime squareA */
  squareOnSideB: CanonicalExteriorSquare;
  directionE: CanonicalPoint2D;
  directionAngleDeg: number;
  A_prime: CanonicalPoint2D;
  B_prime: CanonicalPoint2D;
  rhombusSideLength: number;
  phiA_rad: number;
  phiA_deg: number;
  phiB_rad: number;
  phiB_deg: number;
  height: number;
  areaRhombus: number;
  perimeterRhombus: number;
  areaSquareHypotenuse: number;
  d1: number;
  d2: number;
  q: number;
  asymmetryAbs: number;
  etaS: number;
  etaL: number;
}

export interface LegacyToCanonicalSemanticMap {
  orientationMode: CanonicalOrientationMode;
  vertices: {
    runtimeO_to_canonicalC: { runtimeLabel: 'O'; canonicalLabel: 'C'; coordsDelta: number };
    runtimeA_to_canonicalA: { runtimeLabel: 'A'; canonicalLabel: 'A'; coordsDelta: number };
    runtimeB_to_canonicalB: { runtimeLabel: 'B'; canonicalLabel: 'B'; coordsDelta: number };
  };
  sides: {
    runtimeB_legOB_to_canonicalSideA: {
      runtimeField: 'triangle.b';
      canonicalField: 'triangle.sideA';
      delta: number;
    };
    runtimeA_legOA_to_canonicalSideB: {
      runtimeField: 'triangle.a';
      canonicalField: 'triangle.sideB';
      delta: number;
    };
    runtimeC_hypAB_to_canonicalSideC: {
      runtimeField: 'triangle.c';
      canonicalField: 'triangle.sideC';
      delta: number;
    };
  };
  angles: {
    alphaDeltaDeg: number;
    betaDeltaDeg: number;
    shapeRatioDelta: number;
  };
  squaresAndRhombus: {
    runtimeSquareB_to_canonicalSquareOnSideA: { areaDelta: number; centerDist: number };
    runtimeSquareA_to_canonicalSquareOnSideB: { areaDelta: number; centerDist: number };
    rhombusAreaDelta: number;
    rhombusHeightDelta: number;
    d1Delta: number;
    d2Delta: number;
    A_primeDelta: number;
    B_primeDelta: number;
    etaSDelta: number;
  };
  overallEquivalencePassed: boolean;
  maxDeviation: number;
}
