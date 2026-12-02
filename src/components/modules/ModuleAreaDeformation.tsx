/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import React, { useMemo, useState } from 'react';
import { PythagoreanPantsCalculations } from '../../types/geometry.ts';
import { calculatePythagoreanPants } from '../../math/PythagoreanPants.ts';
import {
  analyzePantsAreaDeformation,
  computeParallelogramAnalytic,
  computeParallelogramCoordinates,
  runExperimentA,
  runExperimentB,
  validateAreaDeformation,
} from '../../math/AreaDeformation.ts';
import { MathFormula } from '../common/MathFormula.tsx';
import { MetricCard } from '../common/MetricCard.tsx';
import {
  Compass,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  Link2,
  Layers,
  Table2,
  LineChart,
} from 'lucide-react';

interface ModuleAreaDeformationProps {
  calc: PythagoreanPantsCalculations;
  onSetBoth: (newA: number, newB: number) => void;
}

const ANGLE_PRESETS = [90, 80, 70, 60, 50, 45, 40, 30, 20, 10, 120];
const BENCHMARK_PAIRS: [number, number][] = [
  [4, 4],
  [4, 2],
  [2, 4],
  [1, 10],
  [10, 1],
];

export const ModuleAreaDeformation: React.FC<ModuleAreaDeformationProps> = ({ calc, onSetBoth }) => {
  // Experiment A / C interactive state (defaults to a=10, b=6, theta=60° from specification)
  const [sideA, setSideA] = useState<number>(10);
  const [sideB, setSideB] = useState<number>(6);
  const [thetaDeg, setThetaDeg] = useState<number>(60);
  const [sidesLocked, setSidesLocked] = useState<boolean>(true);
  const [isRhombusMode, setIsRhombusMode] = useState<boolean>(false);
  const [activeSubTab, setActiveSubTab] = useState<'lab' | 'charts' | 'tables' | 'checks'>('lab');

  const effectiveSideB = isRhombusMode ? sideA : sideB;

  const analytic = useMemo(
    () => computeParallelogramAnalytic(sideA, effectiveSideB, thetaDeg),
    [sideA, effectiveSideB, thetaDeg]
  );

  const coords = useMemo(
    () => computeParallelogramCoordinates(sideA, effectiveSideB, thetaDeg),
    [sideA, effectiveSideB, thetaDeg]
  );

  const pantsBridge = useMemo(() => analyzePantsAreaDeformation(calc), [calc]);

  const areaChecks = useMemo(
    () => validateAreaDeformation(sideA, effectiveSideB, thetaDeg, calc),
    [sideA, effectiveSideB, thetaDeg, calc]
  );

  const experimentATable = useMemo(
    () => runExperimentA(sideA, effectiveSideB, [90, 80, 70, 60, 50, 40, 30, 20, 10]),
    [sideA, effectiveSideB]
  );

  const experimentBTable = useMemo(
    () => runExperimentB(BENCHMARK_PAIRS, calculatePythagoreanPants),
    []
  );

  const passedChecks = areaChecks.filter((c) => c.isValid).length;

  const handleSideAChange = (val: number) => {
    if (sidesLocked || !Number.isFinite(val)) return;
    const clamped = Math.max(1, Math.min(20, Math.round(val * 10) / 10));
    setSideA(clamped);
  };

  const handleSideBChange = (val: number) => {
    if (sidesLocked || isRhombusMode || !Number.isFinite(val)) return;
    const clamped = Math.max(1, Math.min(20, Math.round(val * 10) / 10));
    setSideB(clamped);
  };

  const handleSyncWithPants = () => {
    setSidesLocked(false);
    setIsRhombusMode(true);
    const roundedC = Math.max(1, Math.min(20, Math.round(calc.sideLength * 100) / 100));
    setSideA(roundedC);
    setSideB(roundedC);
    setThetaDeg(Math.max(5, Math.min(175, Math.round(calc.phiA_deg * 10) / 10)));
  };

  // Dual SVG geometry viewport calculation
  const dualSvg = useMemo(() => {
    const W = 440;
    const H = 220;
    const allPts = [...coords.baselineVertices, ...coords.vertices];
    const minX = Math.min(...allPts.map((p) => p.x), 0);
    const maxX = Math.max(...allPts.map((p) => p.x), sideA);
    const minY = Math.min(...allPts.map((p) => p.y), 0);
    const maxY = Math.max(...allPts.map((p) => p.y), effectiveSideB);

    const pad = 26;
    const spanX = Math.max(maxX - minX, 1);
    const spanY = Math.max(maxY - minY, 1);
    const scale = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanY);

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const toSvg = (p: { x: number; y: number }) => ({
      x: W / 2 + (p.x - cx) * scale,
      y: H / 2 - (p.y - cy) * scale,
    });

    const rectPts = coords.baselineVertices.map(toSvg);
    const defPts = coords.vertices.map(toSvg);
    const [p0, p1, p2, p3] = defPts;
    const footH = toSvg({ x: coords.vertices[3].x, y: 0 });

    // Angle arc at P0 (between +Ox base and P0->P3)
    const arcR = Math.min(26, Math.max(12, Math.min(sideA, effectiveSideB) * scale * 0.28));
    const endArcX = p0.x + arcR * Math.cos(-analytic.thetaRad);
    const endArcY = p0.y + arcR * Math.sin(-analytic.thetaRad);
    const arcPath = `M ${p0.x} ${p0.y} L ${p0.x + arcR} ${p0.y} A ${arcR} ${arcR} 0 0 0 ${endArcX} ${endArcY} Z`;

    return { W, H, rectPts, defPts, p0, p1, p2, p3, footH, arcPath };
  }, [coords, sideA, effectiveSideB, analytic.thetaRad]);

  // Chart helper curves
  const charts = useMemo(() => {
    const cw = 300;
    const ch = 135;
    const pad = { l: 34, r: 12, t: 14, b: 22 };
    const pw = cw - pad.l - pad.r;
    const ph = ch - pad.t - pad.b;

    const thToX = (th: number) => pad.l + ((th - 5) / 170) * pw;
    const valToY = (v: number, maxV: number) => pad.t + ph * (1 - v / maxV);

    const kPts: string[] = [];
    const sPts: string[] = [];
    const d1Pts: string[] = [];
    const d2Pts: string[] = [];
    const maxD = sideA + effectiveSideB;

    for (let th = 5; th <= 175; th += 2.5) {
      const res = computeParallelogramAnalytic(sideA, effectiveSideB, th);
      const x = thToX(th);
      kPts.push(`${x},${valToY(res.correctionFactorK, 1)}`);
      sPts.push(`${x},${valToY(res.areaAnalytic, res.baselineAreaS0)}`);
      d1Pts.push(`${x},${valToY(res.d1, maxD)}`);
      d2Pts.push(`${x},${valToY(res.d2, maxD)}`);
    }

    // Chart 4: etaS vs asymmetry A in [0, 1)
    const aToX = (A: number) => pad.l + (A / 0.98) * pw;
    const etaPts: string[] = [];
    for (let A = 0; A <= 0.98; A += 0.02) {
      const eta = 1 / Math.sqrt(1 + A * A);
      etaPts.push(`${aToX(A)},${valToY(eta - 0.65, 0.35)}`);
    }

    return {
      cw,
      ch,
      pad,
      thToX,
      valToY,
      kPts: kPts.join(' '),
      sPts: sPts.join(' '),
      d1Pts: d1Pts.join(' '),
      d2Pts: d2Pts.join(' '),
      etaPts: etaPts.join(' '),
      aToX,
      maxD,
    };
  }, [sideA, effectiveSideB]);

  return (
    <div className="space-y-4">
      {/* Intro Banner */}
      <div className="p-3.5 bg-indigo-50/70 rounded-xl border border-indigo-200/70 text-xs text-slate-700 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-bold text-indigo-950 flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-indigo-600" />
            Модуль 05: Деформация площади при изменении угла
          </h4>
          <span
            className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded border ${
              passedChecks === areaChecks.length
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            AREA {passedChecks}/{areaChecks.length}
          </span>
        </div>
        <p className="leading-relaxed">
          Экспериментальная проверка закона угловой коррекции площади{' '}
          <MathFormula tex="S = S_0 \cdot K_\theta = a \cdot b \cdot \sin(\theta)" /> и его связи с
          конструкцией «Пифагоровы штаны» (<MathFormula tex="\eta_S = \sin(\varphi) = 1/\sqrt{1 + A^2}" />).
        </p>
      </div>

      {/* Sub-navigation inside Module 05 */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
        {[
          { id: 'lab', label: 'Симулятор (A & C)', icon: Layers },
          { id: 'charts', label: 'Графики (4)', icon: LineChart },
          { id: 'tables', label: 'Таблицы (A & B)', icon: Table2 },
          { id: 'checks', label: `Проверки AREA-01..08`, icon: CheckCircle2 },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as typeof activeSubTab)}
              className={`flex-1 min-w-[110px] px-2.5 py-1.5 rounded-md flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                activeSubTab === tab.id
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Interactive Controls (always accessible) */}
      <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setSidesLocked(!sidesLocked)}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 border transition-colors ${
                sidesLocked
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {sidesLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              {sidesLocked ? 'Стороны зафиксированы' : 'Стороны свободны'}
            </button>

            <button
              onClick={() => setIsRhombusMode(!isRhombusMode)}
              className={`px-2.5 py-1 rounded-md font-semibold border transition-colors ${
                isRhombusMode
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {isRhombusMode ? 'Ромб (l₁ = l₂)' : 'Параллелограмм (a ≠ b)'}
            </button>
          </div>

          <button
            onClick={handleSyncWithPants}
            className="px-2.5 py-1 rounded-md font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 flex items-center gap-1 transition-colors"
            title="Взять сторону c и угол φ_A из текущего ромба ABB'A'"
          >
            <Link2 className="w-3 h-3" /> Взять c и φ_A от ABB'A'
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <div className="flex justify-between font-mono">
              <span className="text-slate-600 font-sans font-semibold">Сторона a:</span>
              <span className="font-bold text-slate-900">{sideA.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="1"
              max="20"
              step="0.5"
              disabled={sidesLocked}
              value={sideA}
              onChange={(e) => handleSideAChange(parseFloat(e.target.value))}
              className="w-full accent-indigo-600 disabled:opacity-40 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono">
              <span className="text-slate-600 font-sans font-semibold">Сторона b:</span>
              <span className="font-bold text-slate-900">{effectiveSideB.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="1"
              max="20"
              step="0.5"
              disabled={sidesLocked || isRhombusMode}
              value={effectiveSideB}
              onChange={(e) => handleSideBChange(parseFloat(e.target.value))}
              className="w-full accent-indigo-600 disabled:opacity-40 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono">
              <span className="text-slate-600 font-sans font-semibold">Угол θ:</span>
              <span className="font-bold text-indigo-700">{thetaDeg.toFixed(1)}°</span>
            </div>
            <input
              type="range"
              min="5"
              max="175"
              step="1"
              value={thetaDeg}
              onChange={(e) => setThetaDeg(parseFloat(e.target.value))}
              className="w-full accent-rose-600 cursor-pointer"
            />
          </div>
        </div>

        {/* Angle Presets */}
        <div className="flex flex-wrap items-center gap-1 pt-1">
          <span className="text-[11px] text-slate-500 mr-1">Углы θ:</span>
          {ANGLE_PRESETS.map((ang) => (
            <button
              key={ang}
              onClick={() => setThetaDeg(ang)}
              className={`px-2 py-0.5 rounded font-mono text-[11px] transition-colors ${
                Math.abs(thetaDeg - ang) < 0.5
                  ? 'bg-indigo-600 text-white font-bold'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {ang}°
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Dual Figure Visualizer & Model Bridge */}
      {activeSubTab === 'lab' && (
        <div className="space-y-4">
          {/* Simultaneous Dual SVG */}
          <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-900">
                Исходный прямоугольник S₀ и деформированный {analytic.isRhombus ? 'ромб' : 'параллелограмм'} S
              </span>
              <div className="flex items-center gap-3 text-[11px] font-mono">
                <span className="text-slate-500">--- S₀ = {analytic.baselineAreaS0.toFixed(2)}</span>
                <span className="text-indigo-700 font-bold">S = {analytic.areaAnalytic.toFixed(2)}</span>
              </div>
            </div>

            <svg
              viewBox={`0 0 ${dualSvg.W} ${dualSvg.H}`}
              className="w-full h-52 bg-slate-50/70 rounded-lg border border-slate-100 select-none"
            >
              {/* Baseline Rectangle S0 (dashed) */}
              <polygon
                points={dualSvg.rectPts.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="#94a3b8"
                fillOpacity="0.08"
                stroke="#64748b"
                strokeWidth="1.5"
                strokeDasharray="5,4"
              />

              {/* Deformed Parallelogram / Rhombus */}
              <polygon
                points={dualSvg.defPts.map((p) => `${p.x},${p.y}`).join(' ')}
                fill={analytic.isRhombus ? '#8b5cf6' : '#4f46e5'}
                fillOpacity="0.16"
                stroke={analytic.isRhombus ? '#7c3aed' : '#4338ca'}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />

              {/* Interior angle arc */}
              <path
                d={dualSvg.arcPath}
                fill="#f43f5e"
                fillOpacity="0.22"
                stroke="#e11d48"
                strokeWidth="1.2"
              />

              {/* Diagonals d1 and d2 */}
              <line
                x1={dualSvg.p0.x}
                y1={dualSvg.p0.y}
                x2={dualSvg.p2.x}
                y2={dualSvg.p2.y}
                stroke="#ec4899"
                strokeWidth="1.5"
                strokeDasharray="4,3"
              />
              <line
                x1={dualSvg.p1.x}
                y1={dualSvg.p1.y}
                x2={dualSvg.p3.x}
                y2={dualSvg.p3.y}
                stroke="#06b6d4"
                strokeWidth="1.5"
                strokeDasharray="4,3"
              />

              {/* Height perpendicular from P3 to base */}
              <line
                x1={dualSvg.p3.x}
                y1={dualSvg.p3.y}
                x2={dualSvg.footH.x}
                y2={dualSvg.footH.y}
                stroke="#e11d48"
                strokeWidth="1.8"
                strokeDasharray="3,2"
              />
              <circle cx={dualSvg.footH.x} cy={dualSvg.footH.y} r="2.5" fill="#e11d48" />

              {/* Labels */}
              <text
                x={(dualSvg.p0.x + dualSvg.p2.x) / 2}
                y={(dualSvg.p0.y + dualSvg.p2.y) / 2 - 6}
                textAnchor="middle"
                className="text-[11px] font-mono font-bold fill-indigo-900"
              >
                S = {analytic.areaAnalytic.toFixed(2)} ({(analytic.correctionFactorK * 100).toFixed(1)}% от S₀)
              </text>
              <text
                x={dualSvg.p3.x - 4}
                y={(dualSvg.p3.y + dualSvg.footH.y) / 2}
                textAnchor="end"
                className="text-[10px] font-mono font-bold fill-rose-600"
              >
                h={analytic.height.toFixed(2)}
              </text>
              <text
                x={dualSvg.p0.x + 28}
                y={dualSvg.p0.y - 6}
                className="text-[10px] font-mono font-bold fill-rose-700"
              >
                θ={thetaDeg.toFixed(0)}°
              </text>
            </svg>

            {/* Primary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <MetricCard
                label="База S₀ = a·b"
                symbol="S₀"
                value={analytic.baselineAreaS0}
                subtext="при θ = 90°"
              />
              <MetricCard
                label="Коэффициент K_θ"
                symbol="sin(θ)"
                value={analytic.correctionFactorK}
                subtext={`θ = ${thetaDeg.toFixed(1)}°`}
                highlight={true}
                accentColor="amber"
              />
              <MetricCard
                label="Площадь S = S₀·K_θ"
                symbol="S"
                value={analytic.areaAnalytic}
                subtext={`Гаусс: ${coords.areaShoelace.toFixed(3)}`}
                highlight={true}
                accentColor="indigo"
              />
              <MetricCard
                label="Высота h = b·sin(θ)"
                symbol="h"
                value={analytic.height}
                subtext={`base·h = ${analytic.areaBaseHeight.toFixed(2)}`}
              />
              <MetricCard
                label="Диагональ d₁"
                symbol="d₁"
                value={analytic.d1}
                subtext={`cos(d₁,d₂) = ${coords.diagonalCosine.toFixed(3)}`}
              />
              <MetricCard
                label="Диагональ d₂"
                symbol="d₂"
                value={analytic.d2}
                subtext={
                  analytic.isRhombus
                    ? `d₁·d₂/2 = ${analytic.areaDiagonalsRhombus?.toFixed(2)}`
                    : 'не ромб (d₁ ⟂̸ d₂)'
                }
              />
            </div>
          </div>

          {/* Experiment C: Connection with Pythagorean Pants ABB'A' */}
          <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900">
                Модель конструкции «Пифагоровы штаны» (ABB'A') vs общая модель
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                a={calc.triangle.a}, b={calc.triangle.b}, c={calc.sideLength.toFixed(3)}
              </span>
            </div>

            {/* Strict Angle Separation Warning Box */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-[11px] font-bold text-purple-900 block">
                  Внутренний угол ромба (определяет площадь):
                </span>
                <span className="font-mono text-slate-700">
                  φ_A = {pantsBridge.phiA_deg.toFixed(2)}°, φ_B = {pantsBridge.phiB_deg.toFixed(2)}° →{' '}
                  <b>sin(φ) = {pantsBridge.sinPhiA.toFixed(5)}</b>
                </span>
              </div>
              <div>
                <span className="text-[11px] font-bold text-amber-800 block">
                  Угол направления боковых сторон к +Ox:
                </span>
                <span className="font-mono text-slate-700">
                  θ_dir = <b>+{pantsBridge.guidingDirectionDeg}°</b> (инвариант слоя L2, не равен φ)
                </span>
              </div>
            </div>

            {/* 3 Independent Area Computations on ABB'A' */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
              <div className="p-2 rounded bg-indigo-50/50 border border-indigo-100">
                <div className="text-slate-500 font-sans">1. c² · sin(φ_A)</div>
                <div className="font-bold text-indigo-900">{pantsBridge.areaRhombusTrig.toFixed(6)}</div>
                <div className="text-[10px] text-indigo-700">S_c · sin(φ)</div>
              </div>
              <div className="p-2 rounded bg-emerald-50/50 border border-emerald-100">
                <div className="text-slate-500 font-sans">2. (d₁ · d₂) / 2</div>
                <div className="font-bold text-emerald-900">{pantsBridge.areaRhombusDiags.toFixed(6)}</div>
                <div className="text-[10px] text-emerald-700">d₁²+d₂² = {pantsBridge.diagsSquareSum.toFixed(2)}</div>
              </div>
              <div className="p-2 rounded bg-purple-50/50 border border-purple-100">
                <div className="text-slate-500 font-sans">3. Гаусс (координаты)</div>
                <div className="font-bold text-purple-900">{pantsBridge.areaRhombusShoelace.toFixed(6)}</div>
                <div className="text-[10px] text-purple-700">c(a+b)/√2 = {pantsBridge.areaRhombusFormula.toFixed(4)}</div>
              </div>
            </div>

            <div className="p-2 rounded bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span>
                Связь угловой деформации и асимметрии: <MathFormula tex="\eta_S = \sin(\varphi) = \frac{1}{\sqrt{1 + A^2}}" />
              </span>
              <span className="font-mono font-bold text-emerald-700">
                {pantsBridge.etaS.toFixed(6)} ≡ {pantsBridge.sinPhiA.toFixed(6)}
              </span>
            </div>

            {/* Quick benchmark loader for main board */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-slate-500">Конфигурации (Эксперимент B):</span>
              {BENCHMARK_PAIRS.map(([ba, bb]) => (
                <button
                  key={`${ba}-${bb}`}
                  onClick={() => onSetBoth(ba, bb)}
                  className={`px-2 py-0.5 rounded font-mono text-[11px] border transition-colors ${
                    Math.abs(calc.triangle.a - ba) < 0.05 && Math.abs(calc.triangle.b - bb) < 0.05
                      ? 'bg-purple-600 text-white border-purple-600 font-bold'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  ({ba}, {bb})
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 4 Required SVG Charts */}
      {activeSubTab === 'charts' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Chart 1: K_theta vs theta */}
          <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
            <div className="text-xs font-bold text-slate-800">1. Коэффициент K_θ = sin(θ) от θ</div>
            <svg viewBox={`0 0 ${charts.cw} ${charts.ch}`} className="w-full h-32">
              <line x1={charts.pad.l} y1={charts.valToY(0, 1)} x2={charts.cw - charts.pad.r} y2={charts.valToY(0, 1)} stroke="#cbd5e1" />
              <line x1={charts.thToX(90)} y1={charts.pad.t} x2={charts.thToX(90)} y2={charts.ch - charts.pad.b} stroke="#cbd5e1" strokeDasharray="3,3" />
              <polyline points={charts.kPts} fill="none" stroke="#d97706" strokeWidth="2" />
              <circle cx={charts.thToX(thetaDeg)} cy={charts.valToY(analytic.correctionFactorK, 1)} r="4" fill="#d97706" stroke="#fff" strokeWidth="1.5" />
              <text x={charts.pad.l - 4} y={charts.valToY(1, 1) + 4} textAnchor="end" className="text-[9px] font-mono fill-slate-400">1.0</text>
              <text x={charts.thToX(90)} y={charts.ch - 6} textAnchor="middle" className="text-[9px] font-mono fill-slate-500">90°</text>
            </svg>
          </div>

          {/* Chart 2: S vs theta at fixed sides */}
          <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
            <div className="text-xs font-bold text-slate-800">2. Площадь S(θ) при a={sideA}, b={effectiveSideB}</div>
            <svg viewBox={`0 0 ${charts.cw} ${charts.ch}`} className="w-full h-32">
              <line x1={charts.pad.l} y1={charts.valToY(1, 1)} x2={charts.cw - charts.pad.r} y2={charts.valToY(1, 1)} stroke="#94a3b8" strokeDasharray="4,3" />
              <polyline points={charts.sPts} fill="none" stroke="#4f46e5" strokeWidth="2" />
              <circle cx={charts.thToX(thetaDeg)} cy={charts.valToY(analytic.areaAnalytic, analytic.baselineAreaS0)} r="4" fill="#4f46e5" stroke="#fff" strokeWidth="1.5" />
              <text x={charts.pad.l - 4} y={charts.valToY(1, 1) + 4} textAnchor="end" className="text-[9px] font-mono fill-slate-400">S₀</text>
              <text x={charts.thToX(90)} y={charts.ch - 6} textAnchor="middle" className="text-[9px] font-mono fill-slate-500">90°</text>
            </svg>
          </div>

          {/* Chart 3: Diagonals d1 and d2 vs theta */}
          <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
            <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
              <span>3. Диагонали d₁, d₂ от θ</span>
              <span className="text-[10px] font-mono font-normal">
                <span className="text-pink-600">d₁</span> / <span className="text-cyan-700">d₂</span>
              </span>
            </div>
            <svg viewBox={`0 0 ${charts.cw} ${charts.ch}`} className="w-full h-32">
              <line x1={charts.thToX(90)} y1={charts.pad.t} x2={charts.thToX(90)} y2={charts.ch - charts.pad.b} stroke="#cbd5e1" strokeDasharray="3,3" />
              <polyline points={charts.d1Pts} fill="none" stroke="#ec4899" strokeWidth="2" />
              <polyline points={charts.d2Pts} fill="none" stroke="#0891b2" strokeWidth="2" />
              <circle cx={charts.thToX(thetaDeg)} cy={charts.valToY(analytic.d1, charts.maxD)} r="3.5" fill="#ec4899" stroke="#fff" strokeWidth="1.2" />
              <circle cx={charts.thToX(thetaDeg)} cy={charts.valToY(analytic.d2, charts.maxD)} r="3.5" fill="#0891b2" stroke="#fff" strokeWidth="1.2" />
              <text x={charts.thToX(90)} y={charts.ch - 6} textAnchor="middle" className="text-[9px] font-mono fill-slate-500">90°</text>
            </svg>
          </div>

          {/* Chart 4: etaS vs asymmetry A for ABB'A' */}
          <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
            <div className="text-xs font-bold text-slate-800">4. η_S = sin(φ) от асимметрии A (ABB'A')</div>
            <svg viewBox={`0 0 ${charts.cw} ${charts.ch}`} className="w-full h-32">
              <line x1={charts.pad.l} y1={charts.valToY(1 / Math.SQRT2 - 0.65, 0.35)} x2={charts.cw - charts.pad.r} y2={charts.valToY(1 / Math.SQRT2 - 0.65, 0.35)} stroke="#94a3b8" strokeDasharray="3,3" />
              <polyline points={charts.etaPts} fill="none" stroke="#059669" strokeWidth="2" />
              <circle cx={charts.aToX(Math.min(0.98, calc.A))} cy={charts.valToY(calc.etaS - 0.65, 0.35)} r="4" fill="#059669" stroke="#fff" strokeWidth="1.5" />
              <text x={charts.pad.l - 4} y={charts.valToY(1 - 0.65, 0.35) + 4} textAnchor="end" className="text-[9px] font-mono fill-slate-400">1.0</text>
              <text x={charts.pad.l - 4} y={charts.valToY(1 / Math.SQRT2 - 0.65, 0.35) + 4} textAnchor="end" className="text-[9px] font-mono fill-slate-400">1/√2</text>
              <text x={charts.aToX(0)} y={charts.ch - 6} textAnchor="middle" className="text-[9px] font-mono fill-slate-500">A=0</text>
              <text x={charts.aToX(0.95)} y={charts.ch - 6} textAnchor="end" className="text-[9px] font-mono fill-slate-500">A→1</text>
            </svg>
          </div>
        </div>
      )}

      {/* TAB 3: Parametric Tables A and B */}
      {activeSubTab === 'tables' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-900">
              Эксперимент A: Чистая угловая деформация (a={sideA}, b={effectiveSideB}, S₀={analytic.baselineAreaS0.toFixed(1)})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono tabular-nums">
                <thead className="bg-slate-50/70 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-1.5 px-2 text-left">θ</th>
                    <th className="py-1.5 px-2 text-right">K_θ</th>
                    <th className="py-1.5 px-2 text-right">S</th>
                    <th className="py-1.5 px-2 text-right">h</th>
                    <th className="py-1.5 px-2 text-right">d₁</th>
                    <th className="py-1.5 px-2 text-right">d₂</th>
                    <th className="py-1.5 px-2 text-right">S/S₀</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {experimentATable.map((row) => (
                    <tr
                      key={row.thetaDeg}
                      onClick={() => setThetaDeg(row.thetaDeg)}
                      className={`cursor-pointer hover:bg-indigo-50/50 ${
                        Math.abs(row.thetaDeg - thetaDeg) < 0.5 ? 'bg-indigo-50 font-bold text-indigo-900' : ''
                      }`}
                    >
                      <td className="py-1.5 px-2">{row.thetaDeg}°</td>
                      <td className="py-1.5 px-2 text-right">{row.Ktheta.toFixed(4)}</td>
                      <td className="py-1.5 px-2 text-right">{row.S_analytic.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-right">{row.height.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-right">{row.d1.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-right">{row.d2.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-right">{row.ratioSOverS0.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-900">
              Эксперимент B: Ромб ABB'A' в конструкции L1→L2→L3 (направление сторон +45°)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono tabular-nums">
                <thead className="bg-slate-50/70 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-1.5 px-2 text-left">(a, b)</th>
                    <th className="py-1.5 px-2 text-right">c</th>
                    <th className="py-1.5 px-2 text-right">φ_A</th>
                    <th className="py-1.5 px-2 text-right">sin(φ)</th>
                    <th className="py-1.5 px-2 text-right">η_S</th>
                    <th className="py-1.5 px-2 text-right">S_r</th>
                    <th className="py-1.5 px-2 text-right">d₁·d₂/2</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {experimentBTable.map((row) => (
                    <tr
                      key={`${row.a}-${row.b}`}
                      onClick={() => onSetBoth(row.a, row.b)}
                      className="cursor-pointer hover:bg-purple-50/50"
                    >
                      <td className="py-1.5 px-2 font-bold">({row.a}, {row.b})</td>
                      <td className="py-1.5 px-2 text-right">{row.c.toFixed(3)}</td>
                      <td className="py-1.5 px-2 text-right">{row.phiA_deg.toFixed(2)}°</td>
                      <td className="py-1.5 px-2 text-right">{row.sinPhiA.toFixed(4)}</td>
                      <td className="py-1.5 px-2 text-right">{row.etaS.toFixed(4)}</td>
                      <td className="py-1.5 px-2 text-right">{row.Sr_formula.toFixed(3)}</td>
                      <td className="py-1.5 px-2 text-right">{row.Sr_diags.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AREA-01 .. AREA-08 Checks */}
      {activeSubTab === 'checks' && (
        <div className="space-y-2">
          {areaChecks.map((chk) => (
            <div
              key={chk.id}
              className="p-2.5 rounded-lg border border-slate-200/80 bg-white space-y-1 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                      {chk.id}
                    </span>
                    <span className="font-bold text-slate-900">{chk.title}</span>
                  </div>
                  <div className="text-indigo-700 max-w-full overflow-x-auto">
                    <MathFormula tex={chk.formula} />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border font-semibold ${
                      chk.isValid
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200/60'
                        : 'text-rose-700 bg-rose-50 border-rose-200/60'
                    }`}
                  >
                    {chk.delta < 1e-12 ? 'Δ < 10⁻¹²' : `Δ = ${chk.delta.toExponential(1)}`}
                  </span>
                  {chk.isValid ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                  )}
                </div>
              </div>
              <p className="text-[11px] text-slate-500">{chk.description}</p>
              <div className="flex items-center justify-between text-[11px] font-mono pt-1 border-t border-slate-100 text-slate-600">
                <span>Расчёт: {chk.calculated}</span>
                <span>Эталон: {chk.expected}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
