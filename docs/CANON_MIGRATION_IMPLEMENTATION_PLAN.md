# Canon Migration Implementation Plan

**Project:** `Square to Rhombus Geometry Lab` (`pythagoras-geometry-lab`)  
**Basis:** `docs/CANON_MIGRATION_ARCHITECTURE_AUDIT.md`

---

## Stage A — Regression Guardrails & Pre-Change Baseline

- **Goal:** Lock down all existing math, invariant, and deformation guarantees before modifying coordinate transforms, grid rendering, or adding the canonical adapter layer.
- **Dependencies:** None (Phase 1 audit completed).
- **Target Files:**
  - `src/tests/geometry.test.ts` (existing — keep passing)
  - `src/tests/areaDeformation.test.ts` (existing — keep passing)
  - `src/tests/canonicalAndCoordinates.test.ts` (new test suite wired into `package.json` `"test"`)
- **Planned Actions:**
  1. Capture baseline verification of `npm test`, `npm run lint`, and `npm run build`.
  2. Create `src/tests/canonicalAndCoordinates.test.ts` asserting:
     - All 6 simulation/control triangles (`(3,4,5)`, `(4,4,4√2)`, `(1,10,√101)`, `(10,1,√101)`, `(0.003,0.004,0.005)`, `(300,400,500)`) pass `validateAllInvariants(...)` and `validateAreaDeformation(...)`.
     - Canonical adapter mapping preserves vertices, opposite sides, angles, rhombus metrics, and `shapeRatio` to `< 1e-12`.
     - Coordinate round-trip (`worldToScreen` $\leftrightarrow$ `screenToWorld`), adaptive grid step selection, zoom/pan/resize invariance, and extreme bounds fit-to-view.
- **Risk Mitigation / Rollback:** Non-destructive addition of test suite; existing tests stay untouched.

---

## Stage B — Canonical Geometry Contract & Adapter Layer (Objective A)

- **Goal:** Establish Canon's `CANONICAL_OPPOSITE_SIDE_V1` representation and explicit bidirectional mapping for `Square to Rhombus Geometry Lab` without modifying internal `a, b` calculations or copying any Canon circle modules.
- **Dependencies:** Stage A.
- **Target Files:**
  - `src/canonical/types.ts` (new): `CanonicalPoint2D`, `CanonicalRightTriangle`, `CanonicalOppositeSquare`, `CanonicalRhombusModel`, `CanonicalGeometryAdapterModel`, `LegacyToCanonicalMap`.
  - `src/canonical/canonicalTriangle.ts` (new): `buildCanonicalRightTriangle(sideA, sideB)` with `C=(0,0), A=(0,sideB), B=(sideA,0)`, opposite-side mapping, `shapeRatio = sideA / sideB`, and `assertValidCanonicalSides`.
  - `src/canonical/legacyMapping.ts` (new): `toCanonicalFromPants(calc)`, `toRuntimeLegsFromCanonical(sideA, sideB)`, `verifyCanonicalEquivalence(calc, tolerance)`.
  - `src/canonical/index.ts` (new): Clean barrel exports.
  - `docs/CANONICAL_GEOMETRY_CONVENTION.md` (new): Formal specification and mapping table.
- **Explicit Preservation:**
  - `RightTriangle.ts`, `SquareConstruction.ts`, `PythagoreanPants.ts`, `GeometryValidators.ts`, `AreaDeformation.ts`, `CoordinatePathB.ts` retain their exact internal formulas and field names (`a=|OA|`, `b=|OB|`, `squareA`, `squareB`, `t=b/a`, `q=(b-a)/(a+b)`).
  - Zero Canon circle models (`K_a, K_b, K_c, K_i, K_o`, incenter, circumcircle) are introduced.
- **Risk Mitigation / Rollback:** Pure additive module `src/canonical/`; removing imports reverts cleanly with zero side effects.

---

## Stage C — Adaptive Coordinate, Scaling & Grid Architecture (Objective B)

- **Goal:** Upgrade world-to-screen transforms, viewport state management, fit-to-view framing, cursor-anchored zoom, pan, container resize stability, and `1-2-5 × 10^k` grid stepping to handle arbitrary scales (`0.003..500+`) and zoom (`0.01..1000+`) with strict math-view separation.
- **Dependencies:** Stage A.
- **Target Files:**
  - `src/geometry/transforms.ts`:
    - Define `ViewportState` (`origin: Point2D`, `scale: number`, `width: number`, `height: number`), `WorldBounds`, `GridStepSelection`.
    - Export `worldToScreen` / `screenToWorld` alongside backward-compatible `toScreen` / `toMath`.
    - Export `MIN_VIEWPORT_SCALE = 1e-4`, `MAX_VIEWPORT_SCALE = 1e6`, `clampViewportScale`.
    - Export `computeFigureBounds(calc, activeModule, includeSquareHypotenuse)` using proportional padding (not fixed `±1.5` units!).
    - Export `fitViewportToBounds(bounds, width, height, paddingFraction = 0.78)`.
    - Export `zoomViewportAtScreenPoint(viewport, anchorScreen, zoomFactor)`.
    - Export `panViewport(viewport, dxScreen, dyScreen)`.
    - Export `preserveCenterOnResize(viewport, nextWidth, nextHeight)` so resizing keeps the exact `scale` and world center under the screen center without jumping or distorting math.
    - Export `selectAdaptiveGridStep(scale, width, height, manualStep)` using `1-2-5 × 10^k` decade stepping + `densitySkip` cap (`maxLines <= 120`) + `formatGridTick(value, step)` + `formatAdaptiveNumber(value)` / `formatPoint(p, precision)`.
  - `src/components/geometry/CoordinateGrid.tsx`:
    - Use `selectAdaptiveGridStep` and index-based grid generation (`kStart..kEnd`) eliminating negative modulo artifacts and floating-point drift.
    - Support `gridStep?: number | null` (`null` = Auto).
    - Anchor `O (0,0)` cleanly in Quadrant III (`textAnchor="end"` with halo stroke) and clamp tick labels safely inside viewport bounds.
  - `src/components/geometry/GeometryBoard.tsx`:
    - Manage pure `ViewportState` (initialized cleanly, auto-fitted on initial container measurement via `didInitialFitRef`).
    - Widen zoom clamp to `[MIN_VIEWPORT_SCALE, MAX_VIEWPORT_SCALE]` (`[1e-4, 1e6]`, easily covering `0.01..1000` and micro/macro figures).
    - Wire `handleFitView` and `Reset View` to `fitViewportToBounds(computeFigureBounds(...))`.
    - Preserve world center on `ResizeObserver` updates (`preserveCenterOnResize`) after initial fit.
    - Add `Grid: Auto / 0.1 / 0.25 / 0.5 / 1 / 2 / 5 / 10 / 50 / 100` selector (`manualGridStep`) and display current grid step + zoom cleanly in toolbar/title.
    - Make vertex drag snapping scale-aware (`snapStep` derived from `selectAdaptiveGridStep`) and avoid destructive `[0.5, 15]` clamping when working with preset/custom extreme scales.
  - `docs/ADAPTIVE_COORDINATE_SYSTEM.md` (new): Complete architectural and mathematical spec.
- **Risk Mitigation / Rollback:** `toScreen` / `toMath` signatures remain 100% backward compatible for all SVG view components (`SquaresView`, `RhombusView`, `RightTriangleView`, `PythagoreanProofView`).

---

## Stage D — Non-Intrusive UI Canonical Alignment & Scale-Aware Formatting

- **Goal:** Expose canonical vertex/side correspondence (`C=(0,0)`, `sideA=|OB|=b`, `sideB=|OA|=a`, `shapeRatio ρ=t`) clearly in tooltips, inspector coordinates, and labels without breaking existing labels or cluttering the canvas, and ensure SVG labels/inputs handle micro (`0.003`) and macro (`300`) values cleanly.
- **Dependencies:** Stages B & C.
- **Target Files:**
  - `src/App.tsx`: Relax `clampVal` to allow positive finite numbers `[1e-4, 1e5]` so extreme scale test/preset configurations aren't silently crushed to `0.2..15`, while sliders remain `[0.5, 12]`.
  - `src/components/geometry/InteractivePoint.tsx`, `RightTriangleView.tsx`, `SquaresView.tsx`, `RhombusView.tsx`: Use `formatAdaptiveNumber` / `formatAdaptivePoint` for micro/macro legibility (`0.003` displays `0.003` instead of `0.00`; `300` displays `300` cleanly), and enrich hover details with canonical mapping (`sideA = |OB|`, `sideB = |OA|`, `O ≡ C(0,0)`).
  - `src/components/panels/ResearchPanel.tsx`, `ModuleRightTriangle.tsx`, `ControlsPanel.tsx`: Add concise canonical notation badge/collapsible equivalence block (`Canonical CANONICAL_OPPOSITE_SIDE_V1: sideA = b = |OB|, sideB = a = |OA|, shapeRatio ρ = sideA/sideB = t`) and keep `KaTeX` 0-warning compliant.
  - `src/i18n/translations.ts`: Add localized grid-step and canonical correspondence labels (`ru`, `uk`, `en`).

---

## Stage E — Verification, Documentation & Final Audit

- **Goal:** Execute comprehensive unit tests, extreme-scale simulations, TypeScript typecheck, production build, KaTeX strict audit, and dev server check; update repository documentation.
- **Dependencies:** Stages B, C, D.
- **Target Files & Outputs:**
  - `src/tests/canonicalAndCoordinates.test.ts` (expanded with full Stage B–D assertions)
  - `package.json` (`"test"` script runs all three test suites)
  - `README.md` & `docs/ARCHITECTURE.md` (updated with Canonical Convention & Adaptive Coordinate references)
  - `docs/CANON_MIGRATION_FINAL_REPORT.md` (final verdict and verification matrix)
