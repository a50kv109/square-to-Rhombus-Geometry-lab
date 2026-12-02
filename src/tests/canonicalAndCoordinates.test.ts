/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import assert from 'node:assert/strict';
import { calculatePythagoreanPants } from '../math/PythagoreanPants.ts';
import { validateInvariants } from '../math/GeometryValidators.ts';
import { validateAreaDeformation } from '../math/AreaDeformation.ts';
import {
  InvalidCanonicalTriangleInputError,
  buildCanonicalRightTriangle,
  toCanonicalFromPants,
  toRuntimeLegsFromCanonical,
  toRuntimePantsFromCanonical,
  verifyCanonicalEquivalence,
} from '../canonical/index.ts';
import {
  computeFigureBounds,
  fitViewportToBounds,
  formatAdaptiveNumber,
  formatGridTick,
  formatPoint,
  panViewport,
  preserveCenterOnResize,
  screenToWorld,
  selectAdaptiveGridStep,
  toMath,
  toScreen,
  worldToScreen,
  zoomViewportAtScreenPoint,
} from '../geometry/transforms.ts';
import type { ActiveModuleId } from '../types/geometry.ts';

console.log('Running Canonical Geometry & Adaptive Coordinate System Test Suite...');

// 1. Control & extreme cases: Canonical equivalence + 9 invariants + AREA checks
const controlCases: Array<{ name: string; a: number; b: number }> = [
  { name: 'Egyptian (4,3,5)', a: 4, b: 3 },
  { name: 'Egyptian mirror (3,4,5)', a: 3, b: 4 },
  { name: 'Symmetric (4,4,4sqrt2)', a: 4, b: 4 },
  { name: 'Asymmetric horiz (1,10)', a: 1, b: 10 },
  { name: 'Asymmetric vert (10,1)', a: 10, b: 1 },
  { name: 'Micro (0.004,0.003)', a: 0.004, b: 0.003 },
  { name: 'Macro (400,300)', a: 400, b: 300 },
];

for (const tc of controlCases) {
  const calc = calculatePythagoreanPants(tc.a, tc.b);
  const { canonical, mapping } = verifyCanonicalEquivalence(calc, 1e-12);

  assert.equal(
    mapping.overallEquivalencePassed,
    true,
    `Canonical equivalence failed for ${tc.name} (maxDeviation=${mapping.maxDeviation})`
  );
  assert.equal(canonical.triangle.sideA, calc.triangle.b);
  assert.equal(canonical.triangle.sideB, calc.triangle.a);
  assert.equal(canonical.triangle.sideC, calc.triangle.c);
  assert.deepEqual(canonical.triangle.vertexC, { x: 0, y: 0 });
  assert.deepEqual(canonical.triangle.vertexA, { x: 0, y: calc.triangle.a });
  assert.deepEqual(canonical.triangle.vertexB, { x: calc.triangle.b, y: 0 });
  assert.ok(Math.abs(canonical.triangle.shapeRatio - calc.t) < 1e-12);

  // Bidirectional runtime reconstruction
  const { a: rtA, b: rtB } = toRuntimeLegsFromCanonical(
    canonical.triangle.sideA,
    canonical.triangle.sideB
  );
  assert.equal(rtA, tc.a);
  assert.equal(rtB, tc.b);
  const rebuilt = toRuntimePantsFromCanonical(canonical.triangle.sideA, canonical.triangle.sideB);
  assert.equal(rebuilt.sideLength, calc.sideLength);

  // Preserve all 9 invariants + Module 05 AREA checks
  const invs = validateInvariants(calc);
  assert.equal(invs.length, 9);
  assert.ok(invs.every((i) => i.isValid), `Invariants failed for ${tc.name}`);

  const areaChks = validateAreaDeformation(calc.sideLength, calc.sideLength, calc.phiA_deg, calc);
  assert.equal(areaChks.length, 8);
  assert.ok(areaChks.every((c) => c.isValid), `Area deformation checks failed for ${tc.name}`);
}

// 2. Mirror symmetry verification: (4, 3) vs (3, 4) and (1, 10) vs (10, 1)
for (const [a, b] of [
  [4, 3],
  [1, 10],
  [0.004, 0.003],
]) {
  const c1 = toCanonicalFromPants(calculatePythagoreanPants(a, b));
  const c2 = toCanonicalFromPants(calculatePythagoreanPants(b, a));
  assert.equal(c1.triangle.sideA, c2.triangle.sideB);
  assert.equal(c1.triangle.sideB, c2.triangle.sideA);
  assert.ok(Math.abs(c1.triangle.angleAlphaDeg - c2.triangle.angleBetaDeg) < 1e-12);
  assert.ok(Math.abs(c1.triangle.shapeRatio * c2.triangle.shapeRatio - 1) < 1e-12);
  assert.ok(Math.abs(c1.q + c2.q) < 1e-12);
  assert.ok(Math.abs(c1.areaRhombus - c2.areaRhombus) < 1e-12 * Math.max(1, c1.areaRhombus));
}

// 3. Canonical input validation guards
for (const bad of [0, -2, NaN, Infinity, -Infinity]) {
  assert.throws(() => buildCanonicalRightTriangle(bad, 3), InvalidCanonicalTriangleInputError);
  assert.throws(() => buildCanonicalRightTriangle(4, bad), InvalidCanonicalTriangleInputError);
}

// 4. World <-> Screen round-trip across zoom [0.01..1000] and positive/negative origins
const testOrigins = [
  { x: 360, y: 240 },
  { x: -600, y: -420 },
  { x: 1200, y: -150 },
];
const testPoints = [
  { x: 0, y: 0 },
  { x: 3, y: 4 },
  { x: -12, y: 1.5 },
  { x: 0.003, y: 0.004 },
  { x: 300, y: 400 },
];

for (const origin of testOrigins) {
  for (const zoom of [0.01, 0.2, 1, 15, 45, 1000]) {
    const vp = { origin, scale: zoom, width: 1000, height: 700 };
    for (const p of testPoints) {
      const s1 = toScreen(p, origin, zoom);
      const s2 = worldToScreen(p, vp);
      assert.deepEqual(s1, s2);
      const r1 = toMath(s1, origin, zoom);
      const r2 = screenToWorld(s2, vp);
      assert.deepEqual(r1, r2);
      const tol = 1e-9 * Math.max(1, Math.hypot(p.x, p.y));
      assert.ok(Math.abs(r2.x - p.x) < tol);
      assert.ok(Math.abs(r2.y - p.y) < tol);
    }
  }
}

// 5. Fit-to-view across modules, extreme scales, and aspect ratios
const modules: ActiveModuleId[] = [
  'module_triangle',
  'module_pythagoras',
  'module_pants',
  'module_experiments',
  'module_area_deformation',
];
const viewports = [
  { width: 1280, height: 800 },
  { width: 800, height: 800 },
  { width: 390, height: 600 },
];

for (const tc of controlCases) {
  const calc = calculatePythagoreanPants(tc.a, tc.b);
  for (const mod of modules) {
    const bounds = computeFigureBounds(calc, mod, true);
    for (const dim of viewports) {
      const vp = fitViewportToBounds(bounds, dim.width, dim.height);
      const sO = worldToScreen(calc.triangle.O, vp);
      const sA = worldToScreen(calc.triangle.A, vp);
      const sB = worldToScreen(calc.triangle.B, vp);
      for (const s of [sO, sA, sB]) {
        assert.ok(s.x >= 0 && s.x <= dim.width, `${tc.name} ${mod} vertex X out of viewport`);
        assert.ok(s.y >= 0 && s.y <= dim.height, `${tc.name} ${mod} vertex Y out of viewport`);
      }
      if (mod === 'module_pants') {
        const sAp = worldToScreen(calc.A_prime, vp);
        const sBp = worldToScreen(calc.B_prime, vp);
        for (const s of [sAp, sBp]) {
          assert.ok(s.x >= 0 && s.x <= dim.width, `${tc.name} A'/B' X out of viewport`);
          assert.ok(s.y >= 0 && s.y <= dim.height, `${tc.name} A'/B' Y out of viewport`);
        }
      }
    }
  }
}

// 6. Cursor-anchored zoom, positive/negative pan, and resize center preservation
const baseCalc = calculatePythagoreanPants(4, 3);
const beforeInvs = validateInvariants(baseCalc).map((i) => i.delta);
let vp = fitViewportToBounds(computeFigureBounds(baseCalc, 'module_pants'), 1000, 700);
const anchorScreen = { x: 640, y: 290 };
const anchorWorldBefore = screenToWorld(anchorScreen, vp);

vp = zoomViewportAtScreenPoint(vp, anchorScreen, 12.5);
const anchorWorldAfterZoom = screenToWorld(anchorScreen, vp);
assert.ok(Math.hypot(anchorWorldAfterZoom.x - anchorWorldBefore.x, anchorWorldAfterZoom.y - anchorWorldBefore.y) < 1e-12);

vp = panViewport(vp, -420, 260);
const centerWorldBeforeResize = screenToWorld({ x: vp.width / 2, y: vp.height / 2 }, vp);
const scaleBeforeResize = vp.scale;

const vpResized = preserveCenterOnResize(vp, 420, 520);
assert.equal(vpResized.scale, scaleBeforeResize);
const centerWorldAfterResize = screenToWorld(
  { x: vpResized.width / 2, y: vpResized.height / 2 },
  vpResized
);
assert.ok(
  Math.hypot(
    centerWorldAfterResize.x - centerWorldBeforeResize.x,
    centerWorldAfterResize.y - centerWorldBeforeResize.y
  ) < 1e-12
);

// Confirm zero math mutation after viewport operations
const afterInvs = validateInvariants(baseCalc).map((i) => i.delta);
assert.deepEqual(afterInvs, beforeInvs);

// 7. Adaptive 1-2-5 grid step, DOM density safety cap, and clean formatting
for (const zoom of [0.01, 0.2, 1, 15, 45, 1000]) {
  const autoGrid = selectAdaptiveGridStep(zoom, 1280, 800, null);
  assert.ok(autoGrid.stepPx >= 30, `Auto grid stepPx too dense at zoom=${zoom}`);
  assert.ok(1280 / autoGrid.stepPx <= 125, `Too many lines at zoom=${zoom}`);

  // Even extreme manual step 0.01 at zoom=0.01 must cap line count cleanly
  const manualSafe = selectAdaptiveGridStep(zoom, 1280, 800, 0.01);
  assert.ok(1280 / manualSafe.stepPx <= 125, `Manual grid safety cap failed at zoom=${zoom}`);
}

assert.equal(formatGridTick(0.30000000000000004, 0.1), '0.3');
assert.equal(formatGridTick(-1e-16, 0.001), '0');
assert.equal(formatGridTick(0.003, 0.001), '0.003');
assert.equal(formatAdaptiveNumber(0.003, 2), '0.003');
assert.equal(formatPoint({ x: 0, y: 0.004 }, 2), '(0, 0.004)');

// 8. Extreme numerical range & float64 overflow/underflow boundary tests (1e-200 .. 1e200)
const extremeFiniteCases: Array<[number, number]> = [
  [1e-160, 2e-160],
  [1e-12, 3e-12],
  [1, 1e10],
  [1e-100, 1e100],
  [1e150, 1e150],
];

for (const [ea, eb] of extremeFiniteCases) {
  const pants = calculatePythagoreanPants(ea, eb);
  const { canonical, mapping } = verifyCanonicalEquivalence(pants, 1e-12);
  assert.equal(
    mapping.overallEquivalencePassed,
    true,
    `Canonical extreme finite equivalence failed for (${ea}, ${eb}): maxDeviation=${mapping.maxDeviation}`
  );
  assert.ok(Number.isFinite(canonical.triangle.sideC), `sideC not finite for (${ea}, ${eb})`);
  assert.ok(Number.isFinite(canonical.triangle.shapeRatio), `shapeRatio not finite for (${ea}, ${eb})`);
  assert.ok(Number.isFinite(canonical.areaRhombus), `areaRhombus not finite for (${ea}, ${eb})`);
  assert.ok(Number.isFinite(canonical.d1) && Number.isFinite(canonical.d2), `diagonals not finite for (${ea}, ${eb})`);
  assert.ok(Number.isFinite(canonical.etaS) && Number.isFinite(canonical.etaL), `etaS/etaL not finite for (${ea}, ${eb})`);
}

// 8a. Quadratic L^2 underflow boundary at 1e-200: L^1 & dimensionless quantities remain finite and exact
{
  const tinyPants = calculatePythagoreanPants(1e-200, 1e-200);
  const tinyCanon = toCanonicalFromPants(tinyPants);
  assert.ok(Number.isFinite(tinyCanon.triangle.sideC) && tinyCanon.triangle.sideC > 0);
  assert.ok(Number.isFinite(tinyCanon.d1) && Number.isFinite(tinyCanon.d2));
  assert.ok(Number.isFinite(tinyCanon.height) && Number.isFinite(tinyCanon.triangle.altitude));
  assert.equal(tinyCanon.triangle.sideC, tinyPants.sideLength);
  assert.equal(tinyCanon.triangle.shapeRatio, 1);
  assert.equal(tinyCanon.q, 0);
  assert.equal(tinyCanon.etaS, 1);
  assert.equal(tinyCanon.etaL, 1);
  assert.equal(tinyCanon.areaRhombus, 0);
  assert.equal(tinyPants.areaRhombus, 0);
}

// 8b. Quadratic L^2 overflow boundary at 1e200: L^1 & scale-invariant quantities remain finite & equivalent
{
  const hugePants = calculatePythagoreanPants(1e200, 1e200);
  const hugeCanon = toCanonicalFromPants(hugePants);
  const { mapping } = verifyCanonicalEquivalence(hugePants, 1e-12);

  assert.ok(Number.isFinite(hugeCanon.triangle.sideC), 'sideC must remain finite at 1e200');
  assert.ok(Number.isFinite(hugeCanon.d1) && Number.isFinite(hugeCanon.d2), 'd1/d2 must remain finite at 1e200');
  assert.ok(Number.isFinite(hugeCanon.height) && Number.isFinite(hugeCanon.triangle.altitude), 'heights must remain finite at 1e200');
  assert.ok(
    Number.isFinite(hugeCanon.A_prime.x) &&
      Number.isFinite(hugeCanon.A_prime.y) &&
      Number.isFinite(hugeCanon.B_prime.x) &&
      Number.isFinite(hugeCanon.B_prime.y),
    'rhombus vertices A_prime/B_prime must remain finite at 1e200'
  );
  assert.equal(hugeCanon.triangle.sideC, hugePants.sideLength);
  assert.equal(hugeCanon.triangle.shapeRatio, hugePants.t);
  assert.equal(hugeCanon.phiA_deg, hugePants.phiA_deg);
  assert.equal(hugeCanon.phiB_deg, hugePants.phiB_deg);
  assert.equal(hugeCanon.etaS, hugePants.etaS);
  assert.equal(hugeCanon.etaL, hugePants.etaL);

  // Quadratic areas overflow float64 cleanly to Infinity and equivalence must NOT falsely pass
  assert.equal(hugeCanon.areaRhombus, Infinity);
  assert.equal(hugeCanon.areaSquareHypotenuse, Infinity);
  assert.equal(mapping.overallEquivalencePassed, false);
}

console.log('All Canonical Geometry & Adaptive Coordinate System tests passed!');
