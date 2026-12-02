/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type {
  CanonicalExteriorSquare,
  CanonicalPoint2D,
  CanonicalRightTriangle,
  CanonicalSquareToRhombusModel,
} from './types.ts';

const RAD2DEG = 180 / Math.PI;
const INV_SQRT_2 = 1 / Math.SQRT2;

export class InvalidCanonicalTriangleInputError extends RangeError {
  readonly sideName: 'sideA' | 'sideB';
  readonly value: number;

  constructor(sideName: 'sideA' | 'sideB', value: number, detail?: string) {
    super(
      detail ??
        `Invalid canonical ${sideName}: expected a finite positive number (> 0), got ${String(value)}.`
    );
    this.name = 'InvalidCanonicalTriangleInputError';
    this.sideName = sideName;
    this.value = value;
  }
}

export function assertValidCanonicalSide(value: number, sideName: 'sideA' | 'sideB'): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    const opp = sideName === 'sideA' ? '(|BC| opposite A)' : '(|AC| opposite B)';
    throw new InvalidCanonicalTriangleInputError(
      sideName,
      value,
      `Invalid canonical ${sideName} ${opp}: expected positive finite number, got ${String(value)}`
    );
  }
  return value;
}

export function assertValidCanonicalSides(sideA: number, sideB: number): [number, number] {
  return [assertValidCanonicalSide(sideA, 'sideA'), assertValidCanonicalSide(sideB, 'sideB')];
}

/**
 * Pure canonical construction of right triangle ABC (CANONICAL_OPPOSITE_SIDE_V1):
 *   - C = (0, 0), gamma = 90 deg
 *   - A = (0, sideB) on +Oy, angle alpha = atan2(sideA, sideB)
 *   - B = (sideA, 0) on +Ox, angle beta  = atan2(sideB, sideA)
 *   - sideA = |BC| opposite A, sideB = |AC| opposite B, sideC = |AB| opposite C
 */
export function buildCanonicalRightTriangle(sideA: number, sideB: number): CanonicalRightTriangle {
  const [validSideA, validSideB] = assertValidCanonicalSides(sideA, sideB);
  const sideC = Math.hypot(validSideA, validSideB);

  const angleAlphaRad = Math.atan2(validSideA, validSideB);
  const angleBetaRad = Math.atan2(validSideB, validSideA);
  const angleAlphaDeg = angleAlphaRad * RAD2DEG;
  const angleBetaDeg = angleBetaRad * RAD2DEG;
  const angleGammaRad = Math.PI / 2;
  const angleGammaDeg = 90;

  const area = 0.5 * validSideA * validSideB;
  const perimeter = validSideA + validSideB + sideC;
  const semiperimeter = perimeter / 2;

  // Overflow-safe direction ratios along hypotenuse AB
  const cosAlpha = validSideB / sideC; // sideB / sideC = |AC| / |AB|
  const sinAlpha = validSideA / sideC; // sideA / sideC = |BC| / |AB|
  const altitude = validSideB * sinAlpha; // sideA * sideB / sideC

  const altitudePoint: CanonicalPoint2D = {
    x: validSideA * cosAlpha * cosAlpha,
    y: validSideB * sinAlpha * sinAlpha,
  };

  const projectionSideA = validSideA * sinAlpha; // sideA^2 / sideC
  const projectionSideB = validSideB * cosAlpha; // sideB^2 / sideC

  const maxSide = Math.max(validSideA, validSideB);
  const normA = validSideA / maxSide;
  const normB = validSideB / maxSide;
  const shapeRatio = normA / normB;

  return {
    vertexA: { x: 0, y: validSideB },
    vertexB: { x: validSideA, y: 0 },
    vertexC: { x: 0, y: 0 },
    sideA: validSideA,
    sideB: validSideB,
    sideC,
    legCB: validSideA,
    legCA: validSideB,
    angleAlphaRad,
    angleAlphaDeg,
    angleBetaRad,
    angleBetaDeg,
    angleGammaRad,
    angleGammaDeg,
    area,
    perimeter,
    semiperimeter,
    altitude,
    altitudePoint,
    projectionSideA,
    projectionSideB,
    shapeRatio,
    shapeRatioDefinition: 'sideA / sideB',
    ratioSideAToSideB: shapeRatio,
    ratioSideBToSideA: normB / normA,
  };
}

/**
 * Pure canonical construction of the Square-to-Rhombus system (L1 -> L2 -> L3)
 * parameterized by canonical opposite sides (sideA = |BC|, sideB = |AC|).
 */
export function buildCanonicalSquareToRhombus(
  sideA: number,
  sideB: number
): CanonicalSquareToRhombusModel {
  const triangle = buildCanonicalRightTriangle(sideA, sideB);
  const sA = triangle.sideA;
  const sB = triangle.sideB;
  const c = triangle.sideC;

  // Square on canonical sideA (|BC| along +Ox, Quadrant IV)
  const squareOnSideA: CanonicalExteriorSquare = {
    id: 'Qa_canon',
    attachedSide: 'sideA',
    oppositeVertex: 'A',
    sideLength: sA,
    area: sA * sA,
    center: { x: sA / 2, y: -sA / 2 },
    originVertex: { x: 0, y: 0 },
    legVertex: { x: sA, y: 0 },
    outerVertex: { x: sA, y: -sA },
    baseVertex: { x: 0, y: -sA },
    designatedDiagStart: { x: 0, y: -sA },
    designatedDiagEnd: { x: sA, y: 0 },
  };

  // Square on canonical sideB (|AC| along +Oy, Quadrant II)
  const squareOnSideB: CanonicalExteriorSquare = {
    id: 'Qb_canon',
    attachedSide: 'sideB',
    oppositeVertex: 'B',
    sideLength: sB,
    area: sB * sB,
    center: { x: -sB / 2, y: sB / 2 },
    originVertex: { x: 0, y: 0 },
    legVertex: { x: 0, y: sB },
    outerVertex: { x: -sB, y: sB },
    baseVertex: { x: -sB, y: 0 },
    designatedDiagStart: { x: -sB, y: 0 },
    designatedDiagEnd: { x: 0, y: sB },
  };

  const directionE: CanonicalPoint2D = { x: INV_SQRT_2, y: INV_SQRT_2 };
  const cOverSqrt2 = c * INV_SQRT_2;

  const A_prime: CanonicalPoint2D = {
    x: cOverSqrt2,
    y: sB + cOverSqrt2,
  };
  const B_prime: CanonicalPoint2D = {
    x: sA + cOverSqrt2,
    y: cOverSqrt2,
  };

  const maxSide = Math.max(sA, sB);
  const normA = sA / maxSide;
  const normB = sB / maxSide;
  const q = (normA - normB) / (normA + normB);
  const asymmetryAbs = Math.abs(q);

  const phiA_rad = Math.PI / 4 + triangle.angleBetaRad;
  const phiA_deg = phiA_rad * RAD2DEG;
  const phiB_rad = Math.PI / 4 + triangle.angleAlphaRad;
  const phiB_deg = phiB_rad * RAD2DEG;

  const height = (sA + sB) * INV_SQRT_2;
  const areaRhombus = c * height;
  const perimeterRhombus = 4 * c;
  const areaSquareHypotenuse = c * c;

  const sideDiffOverC = (sA - sB) / c;
  const d1 = c * Math.sqrt(Math.max(0, 2 + Math.SQRT2 * sideDiffOverC));
  const d2 = c * Math.sqrt(Math.max(0, 2 - Math.SQRT2 * sideDiffOverC));

  const etaS = 1 / Math.sqrt(1 + asymmetryAbs * asymmetryAbs);
  const etaL = Math.sqrt(1 + asymmetryAbs * asymmetryAbs);

  return {
    convention: 'CANONICAL_OPPOSITE_SIDE_V1',
    triangle,
    squareOnSideA,
    squareOnSideB,
    directionE,
    directionAngleDeg: 45,
    A_prime,
    B_prime,
    rhombusSideLength: c,
    phiA_rad,
    phiA_deg,
    phiB_rad,
    phiB_deg,
    height,
    areaRhombus,
    perimeterRhombus,
    areaSquareHypotenuse,
    d1,
    d2,
    q,
    asymmetryAbs,
    etaS,
    etaL,
  };
}
