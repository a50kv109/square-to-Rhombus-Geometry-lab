/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { Point2D, PythagoreanPantsCalculations } from '../types/geometry.ts';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const DEFAULT_TOLERANCE = 1e-9;

export class InvalidDeformationInputError extends RangeError {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidDeformationInputError';
  }
}

export interface ParallelogramAnalyticResult {
  sideA: number;
  sideB: number;
  thetaDeg: number;
  thetaRad: number;
  supplementaryAngleDeg: number;
  isRhombus: boolean;
  baselineAreaS0: number;
  correctionFactorK: number; // sin(theta)
  areaAnalytic: number; // a * b * sin(theta)
  height: number; // b * sin(theta)
  areaBaseHeight: number; // a * height
  areaRatioEtaTheta: number; // S / S0 = sin(theta)
  d1: number; // diagonal from (0,0) to (a + b cos theta, b sin theta)
  d2: number; // diagonal from (a,0) to (b cos theta, b sin theta)
  areaDiagonalsRhombus: number | null; // (d1 * d2) / 2 when isRhombus === true
  diagonalsSquareSum: number; // d1^2 + d2^2 = 2(a^2 + b^2)
}

export interface ParallelogramCoordinateResult {
  vertices: [Point2D, Point2D, Point2D, Point2D]; // P0, P1, P2, P3 (CCW)
  baselineVertices: [Point2D, Point2D, Point2D, Point2D]; // Rectangle S0
  areaShoelace: number;
  baselineAreaShoelace: number;
  heightCoord: number;
  d1Coord: number;
  d2Coord: number;
  diagonalCosine: number; // cos(angle between d1 and d2); 0 iff rhombus
  diagonalSine: number; // sin(angle between d1 and d2)
  areaFromCrossDiags: number; // 0.5 * |d1 x d2| (exact for any convex quad)
}

export interface PantsDeformationBridge {
  a: number;
  b: number;
  c: number;
  t: number;
  q: number;
  A: number;
  phiA_deg: number;
  phiB_deg: number;
  guidingDirectionDeg: number; // +45° (kept distinct from phiA/phiB)
  areaSquareSc: number; // c^2
  areaRhombusFormula: number; // c * (a + b) / sqrt(2)
  areaRhombusTrig: number; // c^2 * sin(phiA)
  areaRhombusDiags: number; // (d1 * d2) / 2
  areaRhombusShoelace: number; // Gauss shoelace from A, B, B', A'
  sinPhiA: number;
  sinPhiB: number;
  expectedSinFromLegs: number; // (a + b) / (sqrt(2) * c)
  etaS: number; // Sr / Sc = 1 / sqrt(1 + A^2)
  d1: number;
  d2: number;
  diagsSquareSum: number; // d1^2 + d2^2
  fourCSquared: number; // 4 * c^2
}

export interface AreaCheckResult {
  id: 'AREA-01' | 'AREA-02' | 'AREA-03' | 'AREA-04' | 'AREA-05' | 'AREA-06' | 'AREA-07' | 'AREA-08';
  title: string;
  formula: string;
  description: string;
  calculated: string;
  expected: string;
  delta: number;
  isValid: boolean;
}

export interface ExperimentARow {
  sideA: number;
  sideB: number;
  thetaDeg: number;
  S0: number;
  Ktheta: number;
  S_analytic: number;
  S_baseHeight: number;
  S_shoelace: number;
  height: number;
  d1: number;
  d2: number;
  ratioSOverS0: number;
  isRhombus: boolean;
  S_diagsRhombus: number | null;
}

export interface ExperimentBRow {
  a: number;
  b: number;
  c: number;
  t: number;
  q: number;
  A: number;
  phiA_deg: number;
  phiB_deg: number;
  guidingDirectionDeg: number;
  height: number;
  Sr_formula: number;
  Sr_trig: number;
  Sr_diags: number;
  Sr_shoelace: number;
  Sc: number;
  etaS: number;
  sinPhiA: number;
  d1: number;
  d2: number;
  diagSumRelDiff: number;
}

export function assertValidDeformationInputs(sideA: number, sideB: number, thetaDeg: number): void {
  if (!Number.isFinite(sideA) || sideA <= 0) {
    throw new InvalidDeformationInputError(`Invalid sideA (${sideA}): expected finite number > 0.`);
  }
  if (!Number.isFinite(sideB) || sideB <= 0) {
    throw new InvalidDeformationInputError(`Invalid sideB (${sideB}): expected finite number > 0.`);
  }
  if (!Number.isFinite(thetaDeg) || thetaDeg <= 0 || thetaDeg >= 180) {
    throw new InvalidDeformationInputError(
      `Invalid interior angle theta (${thetaDeg}°): expected finite angle in (0°, 180°).`
    );
  }
}

/**
 * Computes Gauss shoelace polygon area for an ordered vertex list.
 */
export function computePolygonAreaShoelace(vertices: readonly Point2D[]): number {
  if (vertices.length < 3) {
    throw new InvalidDeformationInputError('At least 3 vertices are required for shoelace area.');
  }
  let sum = 0;
  for (let i = 0; i < vertices.length; i++) {
    const curr = vertices[i];
    const next = vertices[(i + 1) % vertices.length];
    if (
      !Number.isFinite(curr.x) ||
      !Number.isFinite(curr.y) ||
      !Number.isFinite(next.x) ||
      !Number.isFinite(next.y)
    ) {
      return NaN;
    }
    sum += curr.x * next.y - next.x * curr.y;
  }
  return 0.5 * Math.abs(sum);
}

/**
 * Path 1 (Analytic Trigonometric): Parallelogram / Rhombus area & diagonals from (sideA, sideB, thetaDeg).
 */
export function computeParallelogramAnalytic(
  sideA: number,
  sideB: number,
  thetaDeg: number
): ParallelogramAnalyticResult {
  assertValidDeformationInputs(sideA, sideB, thetaDeg);

  const thetaRad = thetaDeg * DEG2RAD;
  const sinTheta = Math.sin(thetaRad);
  const cosTheta = Math.cos(thetaRad);

  const baselineAreaS0 = sideA * sideB;
  const correctionFactorK = sinTheta;
  const areaAnalytic = baselineAreaS0 * correctionFactorK;
  const height = sideB * sinTheta;
  const areaBaseHeight = sideA * height;
  const areaRatioEtaTheta = areaAnalytic / baselineAreaS0;

  // Law of cosines for both diagonals (overflow-safe scaling by max side)
  const maxSide = Math.max(sideA, sideB);
  const u = sideA / maxSide;
  const v = sideB / maxSide;
  const d1 = maxSide * Math.sqrt(Math.max(0, u * u + v * v + 2 * u * v * cosTheta));
  const d2 = maxSide * Math.sqrt(Math.max(0, u * u + v * v - 2 * u * v * cosTheta));
  const diagonalsSquareSum = d1 * d1 + d2 * d2;

  const isRhombus = Math.abs(sideA - sideB) <= 1e-12 * maxSide;
  const areaDiagonalsRhombus = isRhombus ? (d1 * d2) / 2 : null;

  return {
    sideA,
    sideB,
    thetaDeg,
    thetaRad,
    supplementaryAngleDeg: 180 - thetaDeg,
    isRhombus,
    baselineAreaS0,
    correctionFactorK,
    areaAnalytic,
    height,
    areaBaseHeight,
    areaRatioEtaTheta,
    d1,
    d2,
    areaDiagonalsRhombus,
    diagonalsSquareSum,
  };
}

/**
 * Path 2 (Independent Coordinate / Shoelace): Builds vertices directly in R^2 and computes
 * area via Gauss shoelace formula, height via perpendicular projection, and diagonal lengths via Math.hypot.
 */
export function computeParallelogramCoordinates(
  sideA: number,
  sideB: number,
  thetaDeg: number
): ParallelogramCoordinateResult {
  assertValidDeformationInputs(sideA, sideB, thetaDeg);

  const thetaRad = thetaDeg * DEG2RAD;
  const dx = sideB * Math.cos(thetaRad);
  const dy = sideB * Math.sin(thetaRad);

  const P0: Point2D = { x: 0, y: 0 };
  const P1: Point2D = { x: sideA, y: 0 };
  const P2: Point2D = { x: sideA + dx, y: dy };
  const P3: Point2D = { x: dx, y: dy };

  const R0: Point2D = { x: 0, y: 0 };
  const R1: Point2D = { x: sideA, y: 0 };
  const R2: Point2D = { x: sideA, y: sideB };
  const R3: Point2D = { x: 0, y: sideB };

  const vertices: [Point2D, Point2D, Point2D, Point2D] = [P0, P1, P2, P3];
  const baselineVertices: [Point2D, Point2D, Point2D, Point2D] = [R0, R1, R2, R3];

  const areaShoelace = computePolygonAreaShoelace(vertices);
  const baselineAreaShoelace = computePolygonAreaShoelace(baselineVertices);

  // Height orthogonal to base P0P1 (along +Ox)
  const heightCoord = P3.y;

  // Diagonals as Euclidean distances
  const diag1Vec = { x: P2.x - P0.x, y: P2.y - P0.y };
  const diag2Vec = { x: P3.x - P1.x, y: P3.y - P1.y };
  const d1Coord = Math.hypot(diag1Vec.x, diag1Vec.y);
  const d2Coord = Math.hypot(diag2Vec.x, diag2Vec.y);

  const dot = diag1Vec.x * diag2Vec.x + diag1Vec.y * diag2Vec.y;
  const cross = Math.abs(diag1Vec.x * diag2Vec.y - diag1Vec.y * diag2Vec.x);
  const denom = d1Coord * d2Coord;
  const diagonalCosine = denom > 0 ? dot / denom : NaN;
  const diagonalSine = denom > 0 ? cross / denom : NaN;
  const areaFromCrossDiags = 0.5 * cross;

  return {
    vertices,
    baselineVertices,
    areaShoelace,
    baselineAreaShoelace,
    heightCoord,
    d1Coord,
    d2Coord,
    diagonalCosine,
    diagonalSine,
    areaFromCrossDiags,
  };
}

/**
 * Bridges the existing Pythagorean Pants calculation (L1 -> L2 -> L3) into the area-deformation framework
 * without mutating or replacing any existing mathematical definitions.
 */
export function analyzePantsAreaDeformation(calc: PythagoreanPantsCalculations): PantsDeformationBridge {
  const { triangle, A_prime, B_prime } = calc;
  const c = calc.sideLength;

  const areaSquareSc = c * c;
  const areaRhombusFormula = (c * (triangle.a + triangle.b)) / Math.SQRT2;
  const sinPhiA = Math.sin(calc.phiA_rad);
  const sinPhiB = Math.sin(calc.phiB_rad);
  const areaRhombusTrig = areaSquareSc * sinPhiA;
  const areaRhombusDiags = (calc.d1 * calc.d2) / 2;
  const areaRhombusShoelace = computePolygonAreaShoelace([triangle.A, triangle.B, B_prime, A_prime]);
  const expectedSinFromLegs = (triangle.a + triangle.b) / (Math.SQRT2 * c);

  return {
    a: triangle.a,
    b: triangle.b,
    c,
    t: calc.t,
    q: calc.q,
    A: calc.A,
    phiA_deg: calc.phiA_deg,
    phiB_deg: calc.phiB_deg,
    guidingDirectionDeg: calc.directionAngleDeg, // +45°
    areaSquareSc,
    areaRhombusFormula,
    areaRhombusTrig,
    areaRhombusDiags,
    areaRhombusShoelace,
    sinPhiA,
    sinPhiB,
    expectedSinFromLegs,
    etaS: calc.etaS,
    d1: calc.d1,
    d2: calc.d2,
    diagsSquareSum: calc.d1 * calc.d1 + calc.d2 * calc.d2,
    fourCSquared: 4 * areaSquareSc,
  };
}

/**
 * Verifies checks AREA-01 through AREA-08 using independent analytic, coordinate, and Pythagorean Pants paths.
 */
export function validateAreaDeformation(
  sideA: number,
  sideB: number,
  thetaDeg: number,
  pantsCalc: PythagoreanPantsCalculations,
  tol = DEFAULT_TOLERANCE
): AreaCheckResult[] {
  const ana = computeParallelogramAnalytic(sideA, sideB, thetaDeg);
  const coord = computeParallelogramCoordinates(sideA, sideB, thetaDeg);
  const pants = analyzePantsAreaDeformation(pantsCalc);

  // Reference 90° configuration (for AREA-05 and AREA-06)
  const ana90 = computeParallelogramAnalytic(sideA, sideB, 90);
  const coord90 = computeParallelogramCoordinates(sideA, sideB, 90);

  // AREA-01: S = a * b * sin(theta) vs independent coordinate shoelace
  const d1Rel = Math.abs(ana.areaAnalytic - coord.areaShoelace) / Math.max(ana.baselineAreaS0, 1e-300);

  // AREA-02: S = base * height (using coordinate height & base, vs analytic)
  const sBaseHeightCoord = sideA * coord.heightCoord;
  const d2Rel = Math.abs(sBaseHeightCoord - ana.areaAnalytic) / Math.max(ana.baselineAreaS0, 1e-300);

  // AREA-03: S = d1 * d2 / 2 (strictly for rhombus: if interactive figure is rhombus, test it;
  // also always verify the Pythagorean Pants rhombus ABB'A' via coordinate diagonals!)
  const d1PantsCoord = Math.hypot(
    pantsCalc.B_prime.x - pantsCalc.triangle.A.x,
    pantsCalc.B_prime.y - pantsCalc.triangle.A.y
  );
  const d2PantsCoord = Math.hypot(
    pantsCalc.A_prime.x - pantsCalc.triangle.B.x,
    pantsCalc.A_prime.y - pantsCalc.triangle.B.y
  );
  const sPantsDiagsCoord = (d1PantsCoord * d2PantsCoord) / 2;
  const d3PantsRel =
    Math.abs(sPantsDiagsCoord - pants.areaRhombusShoelace) / Math.max(pants.areaSquareSc, 1e-300);
  const d3InteractiveRel = ana.isRhombus
    ? Math.abs((coord.d1Coord * coord.d2Coord) / 2 - coord.areaShoelace) /
      Math.max(ana.baselineAreaS0, 1e-300)
    : 0;
  const d3Rel = Math.max(d3PantsRel, d3InteractiveRel);

  // AREA-04: S_coord / (a * b) = sin(theta)
  const ratioCoord = coord.areaShoelace / coord.baselineAreaShoelace;
  const d4Rel = Math.abs(ratioCoord - Math.sin(thetaDeg * DEG2RAD));

  // AREA-05: At theta = 90°, area == a * b
  const d5Rel = Math.abs(coord90.areaShoelace - ana90.baselineAreaS0) / ana90.baselineAreaS0;

  // AREA-06: On (0°, 90°], area does not exceed S(90°) = a * b and is strictly non-increasing as theta decreases
  const thetaCheck = thetaDeg <= 90 ? thetaDeg : 180 - thetaDeg;
  const sCheck = computeParallelogramCoordinates(sideA, sideB, thetaCheck).areaShoelace;
  const epsAngle = Math.max(0.5, thetaCheck * 0.5);
  const sSteep = computeParallelogramCoordinates(sideA, sideB, Math.max(1e-3, thetaCheck - epsAngle)).areaShoelace;
  const nonIncreaseExcess = Math.max(0, sCheck - ana90.baselineAreaS0, sSteep - sCheck) / ana90.baselineAreaS0;

  // AREA-07: For existing Pythagorean Pants rhombus: Sr = c*(a+b)/sqrt(2) == c^2 * sin(phi) and etaS = sin(phi)
  const d7Rel = Math.max(
    Math.abs(pants.areaRhombusFormula - pants.areaRhombusTrig) / pants.areaSquareSc,
    Math.abs(pants.sinPhiA - pants.expectedSinFromLegs),
    Math.abs(pants.etaS - pants.sinPhiA)
  );

  // AREA-08: Analytic vs Shoelace cross-check (both interactive figure and ABB'A')
  const d8Rel = Math.max(
    d1Rel,
    Math.abs(pants.areaRhombusFormula - pants.areaRhombusShoelace) / pants.areaSquareSc
  );

  return [
    {
      id: 'AREA-01',
      title: 'Площадь через синус угла',
      formula: 'S = a \\cdot b \\cdot \\sin(\\theta)',
      description: 'Сверка аналитического произведения S₀·sin(θ) с независимой площадью по формуле Гаусса.',
      calculated: ana.areaAnalytic.toFixed(4),
      expected: coord.areaShoelace.toFixed(4),
      delta: d1Rel,
      isValid: Number.isFinite(d1Rel) && d1Rel < tol,
    },
    {
      id: 'AREA-02',
      title: 'Основание на высоту',
      formula: 'S = \\text{base} \\cdot h,\\; h = b\\sin(\\theta)',
      description: 'Произведение основания на координатную высоту h сопоставляется с S = a·b·sin(θ).',
      calculated: sBaseHeightCoord.toFixed(4),
      expected: ana.areaAnalytic.toFixed(4),
      delta: d2Rel,
      isValid: Number.isFinite(d2Rel) && d2Rel < tol,
    },
    {
      id: 'AREA-03',
      title: 'Площадь ромба через диагонали',
      formula: 'S = \\frac{d_1 \\cdot d_2}{2}',
      description: ana.isRhombus
        ? 'Для ромба (и конструкции ABB\'A\') полупроизведение диагоналей равно координатной площади.'
        : 'Для ромба ABB\'A\' полупроизведение диагоналей равно площади (у неромбического параллелограмма диагонали не ортогональны).',
      calculated: ana.isRhombus
        ? ((coord.d1Coord * coord.d2Coord) / 2).toFixed(4)
        : sPantsDiagsCoord.toFixed(4),
      expected: ana.isRhombus
        ? coord.areaShoelace.toFixed(4)
        : pants.areaRhombusShoelace.toFixed(4),
      delta: d3Rel,
      isValid: Number.isFinite(d3Rel) && d3Rel < tol,
    },
    {
      id: 'AREA-04',
      title: 'Отношение площадей равно синусу',
      formula: '\\frac{S}{a \\cdot b} = K_\\theta = \\sin(\\theta)',
      description: 'Безразмерное отношение координатной площади к базовой S₀ = a·b совпадает с sin(θ).',
      calculated: ratioCoord.toFixed(6),
      expected: Math.sin(thetaDeg * DEG2RAD).toFixed(6),
      delta: d4Rel,
      isValid: Number.isFinite(d4Rel) && d4Rel < tol,
    },
    {
      id: 'AREA-05',
      title: 'Эталон прямоугольника (θ = 90°)',
      formula: '\\theta = 90^\\circ \\implies S = a \\cdot b = S_0',
      description: 'При ортогональных сторонах коэффициент коррекции K(90°) = 1 и деформация отсутствует.',
      calculated: coord90.areaShoelace.toFixed(4),
      expected: ana90.baselineAreaS0.toFixed(4),
      delta: d5Rel,
      isValid: Number.isFinite(d5Rel) && d5Rel < tol,
    },
    {
      id: 'AREA-06',
      title: 'Монотонность убывания на (0°, 90°]',
      formula: '0 < \\theta_2 < \\theta_1 \\le 90^\\circ \\implies S(\\theta_2) \\le S(\\theta_1) \\le S_0',
      description: 'При неизменных сторонах переход от 90° к более острому углу не увеличивает площадь.',
      calculated: sCheck.toFixed(4),
      expected: `≤ ${ana90.baselineAreaS0.toFixed(4)}`,
      delta: nonIncreaseExcess,
      isValid: Number.isFinite(nonIncreaseExcess) && nonIncreaseExcess < tol,
    },
    {
      id: 'AREA-07',
      title: 'Эквивалентность для ромба ABB\'A\'',
      formula: 'S_r = \\frac{c(a+b)}{\\sqrt{2}} = c^2\\sin(\\varphi),\\; \\eta_S = \\sin(\\varphi)',
      description: 'Связывает тригонометрическую модель площади с конструкцией L1→L2→L3 и асимметрией A.',
      calculated: `${pants.areaRhombusTrig.toFixed(4)} (sin φ=${pants.sinPhiA.toFixed(4)})`,
      expected: `${pants.areaRhombusFormula.toFixed(4)} (η_S=${pants.etaS.toFixed(4)})`,
      delta: d7Rel,
      isValid: Number.isFinite(d7Rel) && d7Rel < tol,
    },
    {
      id: 'AREA-08',
      title: 'Сверка аналитики и координат',
      formula: '|S_{\\text{analytic}} - S_{\\text{shoelace}}| / S_0 < 10^{-9}',
      description: 'Перекрёстная проверка аналитических формул и координатной формулы Гаусса для обеих фигур.',
      calculated: `${ana.areaAnalytic.toFixed(4)} / ${pants.areaRhombusFormula.toFixed(4)}`,
      expected: `${coord.areaShoelace.toFixed(4)} / ${pants.areaRhombusShoelace.toFixed(4)}`,
      delta: d8Rel,
      isValid: Number.isFinite(d8Rel) && d8Rel < tol,
    },
  ];
}

export function runExperimentA(
  sideA = 10,
  sideB = 6,
  angles: readonly number[] = [90, 80, 70, 60, 50, 40, 30, 20, 10]
): ExperimentARow[] {
  return angles.map((thetaDeg) => {
    const ana = computeParallelogramAnalytic(sideA, sideB, thetaDeg);
    const coord = computeParallelogramCoordinates(sideA, sideB, thetaDeg);
    return {
      sideA,
      sideB,
      thetaDeg,
      S0: ana.baselineAreaS0,
      Ktheta: ana.correctionFactorK,
      S_analytic: ana.areaAnalytic,
      S_baseHeight: ana.areaBaseHeight,
      S_shoelace: coord.areaShoelace,
      height: ana.height,
      d1: ana.d1,
      d2: ana.d2,
      ratioSOverS0: coord.areaShoelace / ana.baselineAreaS0,
      isRhombus: ana.isRhombus,
      S_diagsRhombus: ana.areaDiagonalsRhombus,
    };
  });
}

export function runExperimentB(
  configs: readonly [number, number][],
  calculatePants: (a: number, b: number) => PythagoreanPantsCalculations
): ExperimentBRow[] {
  return configs.map(([a, b]) => {
    const calc = calculatePants(a, b);
    const bridge = analyzePantsAreaDeformation(calc);
    return {
      a,
      b,
      c: bridge.c,
      t: bridge.t,
      q: bridge.q,
      A: bridge.A,
      phiA_deg: bridge.phiA_deg,
      phiB_deg: bridge.phiB_deg,
      guidingDirectionDeg: bridge.guidingDirectionDeg,
      height: calc.height,
      Sr_formula: bridge.areaRhombusFormula,
      Sr_trig: bridge.areaRhombusTrig,
      Sr_diags: bridge.areaRhombusDiags,
      Sr_shoelace: bridge.areaRhombusShoelace,
      Sc: bridge.areaSquareSc,
      etaS: bridge.etaS,
      sinPhiA: bridge.sinPhiA,
      d1: bridge.d1,
      d2: bridge.d2,
      diagSumRelDiff: Math.abs(bridge.diagsSquareSum - bridge.fourCSquared) / bridge.fourCSquared,
    };
  });
}

export function radToDeg(rad: number): number {
  return rad * RAD2DEG;
}
