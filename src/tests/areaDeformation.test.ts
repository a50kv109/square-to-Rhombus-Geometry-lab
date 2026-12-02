/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import assert from 'node:assert/strict';
import { calculatePythagoreanPants } from '../math/PythagoreanPants.ts';
import {
  InvalidDeformationInputError,
  analyzePantsAreaDeformation,
  computeParallelogramAnalytic,
  computeParallelogramCoordinates,
  computePolygonAreaShoelace,
  runExperimentA,
  runExperimentB,
  validateAreaDeformation,
} from '../math/AreaDeformation.ts';

const TOL = 1e-9;

function assertClose(actual: number, expected: number, label: string, tol = TOL) {
  const diff = Math.abs(actual - expected);
  assert.ok(diff <= tol, `${label}: expected ${expected}, got ${actual} (diff=${diff})`);
}

console.log('Running Area Deformation Experiment Test Suite...\n');

// 1. Rectangle (90°)
{
  const ana = computeParallelogramAnalytic(10, 6, 90);
  const coord = computeParallelogramCoordinates(10, 6, 90);
  assert.equal(ana.isRhombus, false, '10x6 rectangle is not a rhombus');
  assertClose(ana.baselineAreaS0, 60, 'Rectangle S0 = 60');
  assertClose(ana.correctionFactorK, 1, 'K(90°) = 1');
  assertClose(ana.areaAnalytic, 60, 'Rectangle S_analytic = 60');
  assertClose(ana.areaBaseHeight, 60, 'Rectangle S_baseHeight = 60');
  assertClose(coord.areaShoelace, 60, 'Rectangle S_shoelace = 60');
  assertClose(ana.d1, Math.hypot(10, 6), 'Rectangle d1');
  assertClose(ana.d2, Math.hypot(10, 6), 'Rectangle d2');
  console.log('✓ Rectangle (10x6, 90°) passed.');
}

// 2. Rhombus (90°, 60°, 45°)
for (const [side, theta] of [
  [8, 90],
  [8, 60],
  [8, 45],
] as const) {
  const ana = computeParallelogramAnalytic(side, side, theta);
  const coord = computeParallelogramCoordinates(side, side, theta);
  const expectedS = side * side * Math.sin((theta * Math.PI) / 180);
  assert.equal(ana.isRhombus, true, `Rhombus (${side}x${side}, ${theta}°) must be detected as rhombus`);
  assert.ok(ana.areaDiagonalsRhombus !== null);
  assertClose(ana.areaAnalytic, expectedS, `Rhombus ${theta}° S_analytic`);
  assertClose(ana.areaBaseHeight, expectedS, `Rhombus ${theta}° S_baseHeight`);
  assertClose(ana.areaDiagonalsRhombus!, expectedS, `Rhombus ${theta}° d1*d2/2`);
  assertClose(coord.areaShoelace, expectedS, `Rhombus ${theta}° S_shoelace`);
  assertClose(coord.diagonalCosine, 0, `Rhombus ${theta}° orthogonal diagonals`);
  assertClose(ana.diagonalsSquareSum, 4 * side * side, `Rhombus ${theta}° d1^2 + d2^2 = 4l^2`);
  console.log(`✓ Rhombus (${side}x${side}, ${theta}°) passed.`);
}

// 3. Acute (30°, 10°) and Obtuse (120°, 150°) parallelogram angles + non-rhombus diagonal distinction
{
  const acute = computeParallelogramAnalytic(10, 6, 30);
  const obtuse = computeParallelogramAnalytic(10, 6, 150);
  const acuteCoord = computeParallelogramCoordinates(10, 6, 30);
  const obtuseCoord = computeParallelogramCoordinates(10, 6, 150);

  assertClose(acute.areaAnalytic, 30, 'Parallelogram 10x6 at 30° area = 30');
  assertClose(obtuse.areaAnalytic, 30, 'Parallelogram 10x6 at 150° area = 30');
  assertClose(acuteCoord.areaShoelace, 30, 'Shoelace at 30° = 30');
  assertClose(obtuseCoord.areaShoelace, 30, 'Shoelace at 150° = 30');
  assert.equal(acute.areaDiagonalsRhombus, null, 'Non-rhombus must not use rhombus d1*d2/2 shortcut');

  // Verify 120° rhombus vs 60° rhombus symmetry
  const r60 = computeParallelogramAnalytic(7, 7, 60);
  const r120 = computeParallelogramAnalytic(7, 7, 120);
  assertClose(r60.areaAnalytic, r120.areaAnalytic, 'S(60°) == S(120°)');
  assertClose(r60.d1, r120.d2, 'Diagonals swap between 60° and 120°');
  console.log('✓ Acute (30°) and obtuse (120°, 150°) checks passed.');
}

// 4. Experiment A sweep (10x6 over 90°..10°) monotonicity & shoelace agreement
{
  const rowsA = runExperimentA(10, 6, [90, 80, 70, 60, 50, 40, 30, 20, 10]);
  assert.equal(rowsA.length, 9);
  for (let i = 0; i < rowsA.length; i++) {
    const r = rowsA[i];
    assertClose(r.S_analytic, r.S_shoelace, `ExpA ${r.thetaDeg}° analytic vs shoelace`);
    assertClose(r.S_baseHeight, r.S_shoelace, `ExpA ${r.thetaDeg}° base*h vs shoelace`);
    assertClose(r.ratioSOverS0, r.Ktheta, `ExpA ${r.thetaDeg}° ratio == sin(theta)`);
    if (i > 0) {
      assert.ok(r.S_analytic < rowsA[i - 1].S_analytic, `ExpA monotonicity at ${r.thetaDeg}°`);
    }
  }
  console.log('✓ Experiment A (10x6, 90°..10°) sweep & monotonicity passed.');
}

// 5. Experiment B: Symmetric (4,4) & Strong Asymmetry (1,10), (10,1), (1,1000) + Angle Separation
{
  const configs: [number, number][] = [
    [4, 4],
    [4, 2],
    [2, 4],
    [1, 10],
    [10, 1],
    [1, 1000],
  ];
  const rowsB = runExperimentB(configs, calculatePythagoreanPants);

  for (const r of rowsB) {
    assertClose(r.Sr_formula, r.Sr_trig, `(${r.a},${r.b}) c(a+b)/sqrt(2) == c^2*sin(phi)`);
    assertClose(r.Sr_formula, r.Sr_diags, `(${r.a},${r.b}) Sr == d1*d2/2`);
    assertClose(r.Sr_formula, r.Sr_shoelace, `(${r.a},${r.b}) Sr == shoelace`);
    assertClose(r.etaS, r.sinPhiA, `(${r.a},${r.b}) etaS == sin(phi)`);
    assert.ok(r.diagSumRelDiff < TOL, `(${r.a},${r.b}) d1^2+d2^2 == 4c^2`);
    assert.equal(r.guidingDirectionDeg, 45, 'Guiding direction remains +45°');
    if (r.a !== r.b) {
      assert.ok(
        r.phiA_deg > 45 && r.phiB_deg > 45 && Math.abs(r.phiA_deg - r.guidingDirectionDeg) > 1e-4,
        `(${r.a},${r.b}) internal angles phiA=${r.phiA_deg}°, phiB=${r.phiB_deg}° must stay strictly > +45° guiding angle`
      );
    }
  }

  // Symmetric case (4,4): etaS == 1, phiA == 90°
  const sym = rowsB[0];
  assertClose(sym.phiA_deg, 90, 'Symmetry (4,4) phiA = 90°');
  assertClose(sym.etaS, 1, 'Symmetry (4,4) etaS = 1');
  assertClose(sym.Sr_formula, sym.Sc, 'Symmetry (4,4) Sr = Sc');
  console.log('✓ Experiment B (symmetric, asymmetric, extreme 1:1000, angle separation) passed.');
}

// 6. AREA-01 .. AREA-08 verification for both parallelogram and rhombus modes
{
  const calc = calculatePythagoreanPants(4, 2);
  for (const [sa, sb, th] of [
    [10, 6, 90],
    [10, 6, 60],
    [10, 6, 120],
    [calc.sideLength, calc.sideLength, calc.phiA_deg],
  ] as const) {
    const checks = validateAreaDeformation(sa, sb, th, calc, TOL);
    assert.equal(checks.length, 8);
    for (const chk of checks) {
      assert.ok(chk.isValid, `${chk.id} failed for (${sa},${sb},${th}°): delta=${chk.delta}`);
    }
  }
  console.log('✓ Checks AREA-01 .. AREA-08 passed across parallelogram & rhombus states.');
}

// 7. Boundary & Invalid Input Rejection
{
  const badInputs: Array<[number, number, number]> = [
    [0, 6, 60],
    [10, 0, 60],
    [-10, 6, 60],
    [10, -6, 60],
    [10, 6, 0],
    [10, 6, 180],
    [10, 6, -30],
    [10, 6, 200],
    [NaN, 6, 60],
    [10, Infinity, 60],
    [10, 6, NaN],
    [10, 6, Infinity],
  ];

  for (const [sa, sb, th] of badInputs) {
    assert.throws(() => computeParallelogramAnalytic(sa, sb, th), InvalidDeformationInputError);
    assert.throws(() => computeParallelogramCoordinates(sa, sb, th), InvalidDeformationInputError);
  }
  assert.throws(() => computePolygonAreaShoelace([{ x: 0, y: 0 }, { x: 1, y: 0 }]), InvalidDeformationInputError);
  // Near-boundary valid angles (0.001° and 179.999°)
  const tinyAngle = computeParallelogramAnalytic(10, 6, 0.001);
  const tinyCoord = computeParallelogramCoordinates(10, 6, 0.001);
  assertClose(tinyAngle.areaAnalytic, tinyCoord.areaShoelace, 'Boundary 0.001° analytic vs shoelace', 1e-11);
  const nearFlat = computeParallelogramAnalytic(10, 6, 179.999);
  const nearFlatCoord = computeParallelogramCoordinates(10, 6, 179.999);
  assertClose(nearFlat.areaAnalytic, nearFlatCoord.areaShoelace, 'Boundary 179.999° analytic vs shoelace', 1e-11);
  console.log('✓ Boundary & invalid input contract tests passed.');
}

// Sanity check on bridge equivalence
{
  const calc = calculatePythagoreanPants(3, 4);
  const bridge = analyzePantsAreaDeformation(calc);
  assertClose(bridge.etaS, 1 / Math.sqrt(1 + calc.A * calc.A), 'Bridge etaS identity');
}

console.log('\nALL AREA DEFORMATION EXPERIMENT TESTS PASSED SUCCESSFULLY!');
