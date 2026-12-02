/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  PythagoreanPantsCalculations,
  Point2D,
  ActiveModuleId,
  HoveredObject,
  ProofVariant,
} from '../../types/geometry.ts';
import { Translations } from '../../i18n/translations.ts';
import { CoordinateGrid } from './CoordinateGrid.tsx';
import { RightTriangleView } from './RightTriangleView.tsx';
import { SquaresView } from './SquaresView.tsx';
import { RhombusView } from './RhombusView.tsx';
import { PythagoreanProofView } from './PythagoreanProofView.tsx';
import { InteractivePoint } from './InteractivePoint.tsx';
import {
  ViewportState,
  computeFigureBounds,
  fitViewportToBounds,
  panViewport,
  preserveCenterOnResize,
  screenToWorld,
  worldToScreen,
  zoomViewportAtScreenPoint,
} from '../../geometry/transforms.ts';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Layers,
  Compass,
  PanelRightClose,
  PanelRightOpen,
  Info,
} from 'lucide-react';

interface GeometryBoardProps {
  calc: PythagoreanPantsCalculations;
  activeModule: ActiveModuleId;
  onChangeA: (newA: number, recordHistory?: boolean) => void;
  onChangeB: (newB: number, recordHistory?: boolean) => void;
  onCommitDrag?: () => void;
  highlightLayer: 'all' | 'L1' | 'L2' | 'L3';
  setHighlightLayer: (layer: 'all' | 'L1' | 'L2' | 'L3') => void;
  showSquareHypotenuse: boolean;
  setShowSquareHypotenuse: (show: boolean) => void;
  showDiagonals: boolean;
  setShowDiagonals: (show: boolean) => void;
  isRightPanelOpen: boolean;
  onToggleRightPanel: () => void;
  svgRefExternal?: React.RefObject<SVGSVGElement | null>;
  t: Translations;
}

const GRID_STEP_OPTIONS = [0.01, 0.1, 0.25, 0.5, 1, 2, 5, 10, 50, 100];

export const GeometryBoard: React.FC<GeometryBoardProps> = ({
  calc,
  activeModule,
  onChangeA,
  onChangeB,
  onCommitDrag,
  highlightLayer,
  setHighlightLayer,
  showSquareHypotenuse,
  setShowSquareHypotenuse,
  showDiagonals,
  setShowDiagonals,
  isRightPanelOpen,
  onToggleRightPanel,
  svgRefExternal,
  t,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const internalSvgRef = useRef<SVGSVGElement>(null);
  const svgRef = svgRefExternal || internalSvgRef;

  const [viewport, setViewport] = useState<ViewportState>(() =>
    fitViewportToBounds(
      computeFigureBounds(calc, activeModule, showSquareHypotenuse),
      800,
      600
    )
  );
  const didInitialFitRef = useRef(false);
  const [hasMeasured, setHasMeasured] = useState(false);

  // Dragging states
  const [activeDrag, setActiveDrag] = useState<'A' | 'B' | 'pan' | null>(null);
  const dragStartRef = useRef<{ clientX: number; clientY: number; origViewport: ViewportState }>({
    clientX: 0,
    clientY: 0,
    origViewport: viewport,
  });

  // Display toggles
  const [showGrid, setShowGrid] = useState(true);
  const [manualGridStep, setManualGridStep] = useState<number | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [showAngles, setShowAngles] = useState(true);
  const [showAltitude, setShowAltitude] = useState(true);
  const [proofVariant, setProofVariant] = useState<ProofVariant>('euclid');

  // Hovered object inspection
  const [hoveredObj, setHoveredObj] = useState<HoveredObject | null>(null);

  // Measure container and preserve world center + scale across resizes
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setViewport((prev) => preserveCenterOnResize(prev, width, height));
          setHasMeasured(true);
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const handleFitView = useCallback(() => {
    setViewport((prev) =>
      fitViewportToBounds(
        computeFigureBounds(calc, activeModule, showSquareHypotenuse),
        prev.width,
        prev.height
      )
    );
  }, [calc, activeModule, showSquareHypotenuse]);

  // Fit cleanly on initial mount once container dimensions have been measured
  useEffect(() => {
    if (hasMeasured && !didInitialFitRef.current && viewport.width > 100 && viewport.height > 100) {
      didInitialFitRef.current = true;
      handleFitView();
    }
  }, [hasMeasured, viewport.width, viewport.height, handleFitView]);

  const handlePointerDownA = (e: React.PointerEvent) => {
    e.stopPropagation();
    setActiveDrag('A');
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerDownB = (e: React.PointerEvent) => {
    e.stopPropagation();
    setActiveDrag('B');
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handleBackgroundPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    setActiveDrag('pan');
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origViewport: viewport,
    };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!activeDrag || !svgRef.current) return;

    if (activeDrag === 'pan') {
      const dx = e.clientX - dragStartRef.current.clientX;
      const dy = e.clientY - dragStartRef.current.clientY;
      setViewport(panViewport(dragStartRef.current.origViewport, dx, dy));
      return;
    }

    const rect = svgRef.current.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const mathP = screenToWorld({ x: screenX, y: screenY }, viewport);

    // Scale-aware drag snap step (0.1 at standard scale ~45 px/unit; finer when zoomed in, coarser when zoomed out)
    const snapStep = Math.pow(10, Math.floor(Math.log10(Math.max(1e-4, 10 / viewport.scale))));
    const snap = (val: number) =>
      Math.max(1e-4, Math.min(1e5, Math.round(val / snapStep) * snapStep));

    if (activeDrag === 'A') {
      onChangeA(snap(mathP.y), false);
    } else if (activeDrag === 'B') {
      onChangeB(snap(mathP.x), false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (activeDrag) {
      try {
        (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      if (activeDrag === 'A' || activeDrag === 'B') {
        onCommitDrag?.();
      }
      setActiveDrag(null);
    }
  };

  // Non-passive native wheel listener so preventDefault() never triggers passive-listener warnings
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
      const rect = svgEl.getBoundingClientRect();
      const anchorScreen: Point2D = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
      setViewport((prev) => zoomViewportAtScreenPoint(prev, anchorScreen, zoomFactor));
    };

    svgEl.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => svgEl.removeEventListener('wheel', onNativeWheel);
  }, [svgRef]);

  const zoomAroundCenter = (factor: number) => {
    setViewport((prev) =>
      zoomViewportAtScreenPoint(prev, { x: prev.width / 2, y: prev.height / 2 }, factor)
    );
  };

  const pO = worldToScreen(calc.triangle.O, viewport);
  const pA = worldToScreen(calc.triangle.A, viewport);
  const pB = worldToScreen(calc.triangle.B, viewport);

  const isPantsOrExp = activeModule === 'module_pants' || activeModule === 'module_experiments';

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[260px] lg:min-h-[400px] bg-slate-50 overflow-hidden select-none flex flex-col"
    >
      {/* Board Top Toolbar */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Contextual Left Toolbar: Layer selector for Pants, Proof selector for Pythagoras */}
        {isPantsOrExp && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-white/92 backdrop-blur-md rounded-lg border border-slate-200/90 shadow-xs pointer-events-auto max-w-full">
            <span className="text-[11px] font-semibold text-slate-500 px-2 flex items-center gap-1 whitespace-nowrap shrink-0">
              <Layers className="w-3.5 h-3.5 text-slate-400" /> {t.board.layers}
            </span>
            {(['all', 'L1', 'L2', 'L3'] as const).map((layer) => (
              <button
                key={layer}
                onClick={() => setHighlightLayer(layer)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  highlightLayer === layer
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {layer === 'all'
                  ? t.board.all
                  : layer === 'L1'
                  ? t.board.l1
                  : layer === 'L2'
                  ? t.board.l2
                  : t.board.l3}
              </button>
            ))}
          </div>
        )}

        {activeModule === 'module_pythagoras' && (
          <div className="flex items-center gap-1 p-1 bg-white/92 backdrop-blur-md rounded-lg border border-slate-200/90 shadow-xs pointer-events-auto">
            <button
              onClick={() => setProofVariant('euclid')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                proofVariant === 'euclid'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.board.proofEuclid}
            </button>
            <button
              onClick={() => setProofVariant('bhaskara')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                proofVariant === 'bhaskara'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.board.proofBhaskara}
            </button>
          </div>
        )}

        {activeModule === 'module_triangle' && (
          <div className="flex items-center gap-1 p-1 bg-white/92 backdrop-blur-md rounded-lg border border-slate-200/90 shadow-xs pointer-events-auto">
            <button
              onClick={() => setShowAltitude(!showAltitude)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                showAltitude
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.board.altitude} h_c
            </button>
          </div>
        )}

        {/* Visibility Toggles & Adaptive Zoom Deck */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white/92 backdrop-blur-md rounded-lg border border-slate-200/90 shadow-xs pointer-events-auto ml-auto max-w-full">
          <button
            onClick={() => setShowGrid(!showGrid)}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              showGrid ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            {t.board.grid}
          </button>

          <label
            className="flex items-center gap-1 px-1 text-[10px] text-slate-500 whitespace-nowrap shrink-0"
            title={t.board.gridStep}
          >
            <span>{t.board.gridStep}</span>
            <select
              aria-label={t.board.gridStep}
              className="rounded border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-mono text-slate-700"
              value={manualGridStep ?? 'auto'}
              onChange={(e) =>
                setManualGridStep(e.target.value === 'auto' ? null : Number(e.target.value))
              }
            >
              <option value="auto">{t.board.gridAuto}</option>
              {GRID_STEP_OPTIONS.map((step) => (
                <option key={step} value={step}>
                  {step}
                </option>
              ))}
            </select>
          </label>

          <button
            onClick={() => setShowLabels(!showLabels)}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              showLabels ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            {t.board.labels}
          </button>
          <button
            onClick={() => setShowAngles(!showAngles)}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              showAngles ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            {t.board.angles}
          </button>
          {isPantsOrExp && (
            <>
              <button
                onClick={() => setShowDiagonals(!showDiagonals)}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  showDiagonals ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                d₁, d₂
              </button>
              <button
                onClick={() => setShowSquareHypotenuse(!showSquareHypotenuse)}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  showSquareHypotenuse
                    ? 'bg-purple-100 text-purple-800 font-semibold'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {t.board.compareSc}
              </button>
            </>
          )}

          <div className="w-px h-4 bg-slate-200 mx-0.5" />

          <button
            onClick={() => zoomAroundCenter(1.18)}
            className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
            title={t.board.zoomInTitle}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => zoomAroundCenter(0.85)}
            className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
            title={t.board.zoomOutTitle}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={handleFitView}
            className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
            title={t.board.fitViewTitle}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleFitView}
            className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
            title={t.board.resetViewTitle}
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="hidden lg:block w-px h-4 bg-slate-200 mx-0.5" />
          <button
            onClick={onToggleRightPanel}
            className="hidden lg:flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded whitespace-nowrap shrink-0"
            title={isRightPanelOpen ? t.actions.expandBoard : t.actions.showPanel}
          >
            {isRightPanelOpen ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <>
                <PanelRightOpen className="w-4 h-4" />
                <span>{t.actions.showPanel}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <svg
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        width="100%"
        height="100%"
        className={`w-full h-full bg-slate-50 cursor-crosshair ${
          activeDrag === 'pan' ? 'cursor-grabbing' : ''
        }`}
        onPointerDown={handleBackgroundPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <CoordinateGrid
          width={viewport.width}
          height={viewport.height}
          origin={viewport.origin}
          scale={viewport.scale}
          gridStep={manualGridStep}
          showGrid={showGrid}
          showAxes={true}
        />

        {activeModule === 'module_pythagoras' && (
          <PythagoreanProofView
            calc={calc}
            origin={viewport.origin}
            scale={viewport.scale}
            proofVariant={proofVariant}
            showProofLines={true}
            onHoverObject={setHoveredObj}
          />
        )}

        {isPantsOrExp && (
          <>
            <SquaresView
              calc={calc}
              origin={viewport.origin}
              scale={viewport.scale}
              showSquares={true}
              showDiagonals={showDiagonals}
              showGuidingRays={showDiagonals}
              showLabels={showLabels}
              highlightLayer={highlightLayer}
              onHoverObject={setHoveredObj}
            />

            <RhombusView
              calc={calc}
              origin={viewport.origin}
              scale={viewport.scale}
              showRhombus={true}
              showDiagonals={showDiagonals}
              showHeight={showAltitude && highlightLayer !== 'L1' && highlightLayer !== 'L2'}
              showSquareHypotenuse={showSquareHypotenuse}
              showAngles={showAngles}
              showLabels={showLabels}
              highlightLayer={highlightLayer}
              onHoverObject={setHoveredObj}
            />
          </>
        )}

        <RightTriangleView
          triangle={calc.triangle}
          origin={viewport.origin}
          scale={viewport.scale}
          showLabels={showLabels}
          showAngles={showAngles}
          showAltitude={activeModule === 'module_triangle' && showAltitude}
          onHoverObject={setHoveredObj}
        />

        {/* Fixed Origin Vertex O (Canonical C) */}
        <circle
          cx={pO.x}
          cy={pO.y}
          r="5"
          fill="#1e293b"
          stroke="#ffffff"
          strokeWidth="2"
          className="cursor-pointer"
          onPointerEnter={() =>
            setHoveredObj({
              id: 'vertex-O',
              title: 'Вершина O ≡ C_canon (Прямой угол 90°)',
              details:
                'Фиксированное начало координат (0, 0). В каноне обозначается C (γ = 90°).',
              category: 'vertex',
            })
          }
          onPointerLeave={() => setHoveredObj(null)}
        />

        {/* Interactive Point A */}
        <InteractivePoint
          id="handle-vertex-A"
          name="A"
          point={pA}
          mathCoord={calc.triangle.A}
          color="#2563eb"
          isDraggable={true}
          axisConstraint="y-axis"
          isDragging={activeDrag === 'A'}
          onPointerDown={handlePointerDownA}
          onHoverObject={setHoveredObj}
        />

        {/* Interactive Point B */}
        <InteractivePoint
          id="handle-vertex-B"
          name="B"
          point={pB}
          mathCoord={calc.triangle.B}
          color="#2563eb"
          isDraggable={true}
          axisConstraint="x-axis"
          isDragging={activeDrag === 'B'}
          onPointerDown={handlePointerDownB}
          onHoverObject={setHoveredObj}
        />
      </svg>

      {/* Bottom Board HUD: Hover Inspector + Drag Hint */}
      <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="hidden sm:flex items-center gap-2 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 shadow-xs">
          <Compass className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{t.board.dragHint}</span>
        </div>

        <div className="flex items-center gap-2 bg-white/92 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-200 text-xs shadow-xs max-w-md truncate">
          <Info className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          {hoveredObj ? (
            <span className="truncate">
              <strong className="text-slate-900">{hoveredObj.title}:</strong>{' '}
              <span className="text-slate-600 font-mono text-[11px]">{hoveredObj.details}</span>
            </span>
          ) : (
            <span className="text-slate-500">{t.board.hoverDefault}</span>
          )}
        </div>
      </div>
    </div>
  );
};
