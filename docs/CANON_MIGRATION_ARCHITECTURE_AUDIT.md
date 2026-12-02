# Canon Migration Architecture Audit

**Target Repository:** `Square to Rhombus Geometry Lab` (`pythagoras-geometry-lab`)  
**Reference Repository:** `Pythagoras Circles Canon Geometry Lab` (`https://github.com/a50kv109/Pythagoras-circles-Canon-Geometry-lab`)  
**Audit Scope:** Phase 1 Read-Only Inspection (no modifications to the mathematical core)

---

## 1. Purpose of This Audit

This document audits the current codebase of **Square to Rhombus Geometry Lab** against **Pythagoras Circles Canon Geometry Lab ("Canon")** across two target objectives:

1. **Objective A — Canonical Geometry Convention:** Aligning triangle vertex, side, angle, and orientation definitions with Canon's `CANONICAL_OPPOSITE_SIDE_V1` standard via explicit adapters, without altering internal leg formulas or breaking existing square/rhombus/deformation math.
2. **Objective B — Adaptive Coordinate & Scaling Architecture:** Aligning world-to-screen coordinate transforms, `fitToView`, zoom/pan invariants, adaptive `1-2-5 × 10^k` coordinate grid stepping, manual grid override, and container resize behavior with Canon's engineering standards.

**Strict Scope Exclusion:** Circle-specific models from Canon (`FourCirclesModel`, `canonicalFourCircles`, `K_a, K_b, K_c, K_i, K_o`, `IncenterPartition`, `ThalesCircumcircle`, and Experiments 01–06) are **explicitly excluded** and must not be copied into this repository.

---

## 2. Inventory of Inspected Files

### 2.1 Reference Repository (`Pythagoras-circles-Canon-Geometry-lab`)

| File / Document | Role in Canon | Key Architectural Standard Observed |
|---|---|---|
| `docs/canonical/03_CANONICAL_NOTATION_STANDARD.md` | Canonical notation contract | Defines `CANONICAL_OPPOSITE_SIDE_V1`: right vertex $C=(0,0)$, $A=(0,\text{sideB})$, $B=(\text{sideA},0)$, opposite sides `sideA`, `sideB`, `sideC`, and `shapeRatio` $\rho = \text{sideA}/\text{sideB}$. |
| `docs/canonical/04_CANONICAL_INTERNAL_TRIANGLE_NAMING.md` | Naming reconciliation | Documents exact bridge between runtime leg-indexed frame ($a=\|OA\|, b=\|OB\|$) and canonical opposite-side frame ($\text{sideA}=\|BC\|, \text{sideB}=\|AC\|$). |
| `docs/canonical/05_CANONICAL_ARCHITECTURE.md` | Software architecture | Enforces strict separation between `src/canonical/`, `src/math/`, `src/geometry/transforms.ts`, and `src/components/`. |
| `src/canonical/types.ts` | Canonical TypeScript contracts | Defines `CanonicalPoint2D`, `CanonicalRightTriangle`, `CanonicalShapeRatioDefinition = 'sideA / sideB'`, `CanonicalOrientationMode`. |
| `src/canonical/legacyMapping.ts` | Equivalence bridge | Implements `vertex_preserving` adapter: $O \mapsto C(0,0)$, $A \mapsto A(0,a_{\text{legacy}})$, $B \mapsto B(b_{\text{legacy}},0)$, verifying `maxDeviation <= 1e-12`. |
| `src/geometry/transforms.ts` | World $\leftrightarrow$ screen transforms | Pure `toScreen`, `toMath`, `formatPoint`. |
| `src/components/geometry/CoordinateGrid.tsx` | Adaptive SVG grid | Scale-adaptive `1-2-5 × 10^k` step selection (`minPixelsPerUnit = 30`), `gridStep` manual override (`Auto / 0.25..10`), `densitySkip` safety cap, Quadrant III anchor for `O (0,0)`. |
| `src/components/geometry/GeometryBoard.tsx` | Interactive SVG board | Wide zoom range `[0.001, 10000]`, dynamic `handleFitView` scaled by `Math.max(a,b)` without hardcoded `15..120` clamp, `didInitialFitRef` on mount, `Reset View` wired to `handleFitView`, manual `gridStep` dropdown. |
| `src/tests/adaptiveCoordinates.test.ts` | Coordinate & scale tests | Verifies round-trip transforms across zoom `0.01..10000`, homogeneous scaling `lambda in [0.001, 1000]`, and extreme asymmetric/small cases (`[1, 100]`, `[0.003, 0.004]`). |

### 2.2 Target Repository (`Square to Rhombus Geometry Lab`)

| File | Current Responsibility | Audit Status |
|---|---|---|
| `src/types/geometry.ts` | Runtime math & UI interfaces (`RightTriangleCalculations`, `PythagoreanPantsCalculations`, `ActiveModuleId`) | Clean, strict typing; lacks canonical adapter types and explicit `ViewportState` contract. |
| `src/math/RightTriangle.ts` | Computes $O=(0,0), A=(0,a), B=(b,0)$, angles $\alpha, \beta$, altitude, projections | Pure, finite-guarded (`assertValidLegs`), scale-safe (`Math.hypot`, `atan2`). Preserved as runtime core. |
| `src/math/SquareConstruction.ts` | Exterior squares $Q_a$ (II quad), $Q_b$ (IV quad), $+45^\circ$ unit vector $\vec{e}$ | Pure; uses `a` on $+Oy$ and `b` on $+Ox$. Preserved. |
| `src/math/PythagoreanPants.ts` | Master L1→L2→L3 rhombus $ABB'A'$, diagonals $d_1, d_2$, metrics $t, q, A, \eta_S, \eta_L$ | Pure, overflow-safe. Preserved. |
| `src/math/AreaDeformation.ts` | Module 05 parallelogram/rhombus deformation ($S = ab\sin\theta$, checks `AREA-01..08`) | Pure, well-tested. Preserved. |
| `src/math/GeometryValidators.ts` | 9 scale-normalized invariants (`INV-01..INV-09`) | Pure, verified. Preserved. |
| `src/geometry/transforms.ts` | `toScreen`, `toMath`, `formatPoint` | Too minimal: no `ViewportState`, no `worldToScreen`/`screenToWorld`, no `fitToBounds`, no `selectAdaptiveGridStep`, no adaptive precision formatting. |
| `src/components/geometry/CoordinateGrid.tsx` | SVG grid and axes | **Major gaps** at extreme scales & negative panning (detailed in Section 4). |
| `src/components/geometry/GeometryBoard.tsx` | Main interactive board, zoom/pan, drag handles, fit/reset | **Major gaps** in zoom bounds `[15, 120]`, fit bounds `[18, 70]`, hardcoded `±1.5` margins, missing initial auto-fit, hardcoded reset `{260,440}`, missing manual grid control, and resize drift. |
| `src/components/geometry/RightTriangleView.tsx` | Triangle SVG layer, labels, angle arcs, hit-lines | Fixed `.toFixed(2)` formatting drops precision for `a, b < 0.01`; labels lack `a (|OA|)` / canonical cross-reference awareness. |
| `src/components/geometry/InteractivePoint.tsx` | Draggable vertex markers $A, B$ | Fixed `.toFixed(1)` label fails at micro-scales (`0.003` shows `0.0`). |
| `src/components/geometry/SquaresView.tsx` & `RhombusView.tsx` | $Q_a, Q_b$, rays, rhombus $ABB'A'$, diagonals, $h_r$ | Uses `toScreen` cleanly; uses fixed `.toFixed(1)`/`.toFixed(2)` on SVG labels. |
| `src/components/panels/ResearchPanel.tsx`, `ControlsPanel.tsx`, `ModuleRightTriangle.tsx` | Analytical UI & controls | Displays runtime `a, b, c, t`; does not expose canonical `(sideA, sideB, sideC, shapeRatio)` correspondence. |
| `src/App.tsx` | App state, `clampVal`, history, module layout | `clampVal` clamps `a, b` to `[0.2, 15]` (prevents small presets like `0.003` or large presets like `300` from entering state if loaded). |

---

## 3. Side-by-Side Comparison: Geometry Naming & Orientation

### 3.1 Vertex, Side, Angle & Coordinate Table

| Concept | Target Runtime (`RightTriangle.ts`, `PythagoreanPants.ts`) | Canon Standard (`CANONICAL_OPPOSITE_SIDE_V1`) | Equivalence / Adapter Mapping (`vertex_preserving`) |
|---|---|---|---|
| **Right-angle vertex ($\gamma = 90^\circ$)** | $O = (0, 0)$ | $C = (0, 0)$ | `canonical.vertexC === runtime.O` |
| **Vertex on $+Oy$** | $A = (0, a)$ | $A = (0, \text{sideB})$ | `canonical.vertexA === runtime.A` |
| **Vertex on $+Ox$** | $B = (b, 0)$ | $B = (\text{sideA}, 0)$ | `canonical.vertexB === runtime.B` |
| **Horizontal leg on $+Ox$** | `b = |OB|` | `sideA = |BC|` (opposite $A$) | **`canonical.sideA === runtime.b`** |
| **Vertical leg on $+Oy$** | `a = |OA|` | `sideB = |AC|` (opposite $B$) | **`canonical.sideB === runtime.a`** |
| **Hypotenuse** | `c = |AB|` | `sideC = |AB|` (opposite $C$) | **`canonical.sideC === runtime.c`** |
| **Angle at $A$** | $\alpha = \operatorname{atan2}(b, a)$ | $\alpha = \operatorname{atan2}(\text{sideA}, \text{sideB})$ | `canonical.angleAlphaRad === runtime.alphaRad` |
| **Angle at $B$** | $\beta = \operatorname{atan2}(a, b)$ | $\beta = \operatorname{atan2}(\text{sideB}, \text{sideA})$ | `canonical.angleBetaRad === runtime.betaRad` |
| **Angle at right vertex** | $\gamma = 90^\circ$ (at $O$) | $\gamma = 90^\circ$ (at $C$) | `canonical.angleGammaDeg === 90` |
| **Coordinate orientation** | Right-handed Cartesian ($+x$ right, $+y$ up; SVG flips $y$ only in `toScreen`) | Right-handed Cartesian ($+x$ right, $+y$ up; SVG flips $y$ only in `toScreen`) | **Identical mathematical orientation** |
| **Shape / asymmetry ratio** | `t = b / a = tan(α) = cot(β)` | `shapeRatio (ρ) = sideA / sideB = tan(α) = cot(β)` | **`canonical.shapeRatio === runtime.t`** |
| **Exterior square on $+Oy$ leg** | `squareA` ($Q_a$, side `a`, Quadrant II) | `squareB` ($Q_b$, side `sideB`, Quadrant II) | `canonical.legSquareOnOy` $\leftrightarrow$ `runtime.squareA` |
| **Exterior square on $+Ox$ leg** | `squareB` ($Q_b$, side `b`, Quadrant IV) | `squareA` ($Q_a$, side `sideA`, Quadrant IV) | `canonical.legSquareOnOx` $\leftrightarrow$ `runtime.squareB` |
| **Rhombus on hypotenuse** | $ABB'A'$ (`A'`, `B'`, $\vec{e}=(1/\sqrt{2}, 1/\sqrt{2})$, $\varphi_A, \varphi_B, S_r, d_1, d_2$) | Target-domain construction preserved identically | `canonical.rhombus` preserves exact `A', B', phiA, phiB, Sr, d1, d2` |

### 3.2 Critical Semantic Disambiguation

In the target runtime, `a` denotes the **vertical** leg $|OA|$ and `b` denotes the **horizontal** leg $|OB|$. In Canon's `CANONICAL_OPPOSITE_SIDE_V1`, `sideA` is the leg **opposite vertex $A$** (which is $|BC|$ along $+Ox$) and `sideB` is the leg **opposite vertex $B$** (which is $|AC|$ along $+Oy$).  
Therefore, under the vertex-preserving coordinate embedding ($O \leftrightarrow C$ at $(0,0)$, $A$ on $+Oy$, $B$ on $+Ox$):
- **Canonical `sideA` = Target `b`**
- **Canonical `sideB` = Target `a`**
- **Canonical `sideC` = Target `c`**

Attempting to rename `a` and `b` directly inside `RightTriangle.ts`, `SquareConstruction.ts`, or `PythagoreanPants.ts` would break `squareA`/`squareB` formulas, `q = (b-a)/(a+b)` sign conventions (`q > 0` horizontal bias, `q < 0` vertical bias), and `AreaDeformation.ts`. Using an explicit adapter layer achieves 100% Canon compatibility with zero breakage.

---

## 4. Coordinate, Grid & Scaling Pipeline Audit

### 4.1 Identified Defects & Scaling Failures in Target Code

1. **Zoom range bottleneck (`GeometryBoard.tsx:211, 357, 364`):**
   - `handleWheel` clamps `newScale` to `[15, 120]`.
   - Zoom buttons clamp `scale` to `[15, 120]`.
   - **Failure:** Cannot support zoom `0.01..1000`, `(0.003, 0.004, 0.005)` (needs `scale ~ 50,000` to fill a 600px board), or `(300, 400, 500)` (needs `scale ~ 0.3..0.6`).

2. **`handleFitView` hard clamps and fixed margins (`GeometryBoard.tsx:109–140`):**
   - Scale clamped to `[18, 70]`.
   - Margins hardcoded as `-1` and `+1.5` mathematical units regardless of triangle scale.
   - **Failure at micro scale `(0.003, 0.004)`:** Bounds `[-1.003, 1.509]` cover `2.51` units when the triangle itself is `0.004` units wide — the figure collapses to `< 2 px`!
   - **Failure at macro scale `(300, 400)`:** Required `fitScale ~ 0.45 px/unit`, clamped up to `18 px/unit` — figure spans `> 20,000 px` off-screen!
   - **Missing Module 05 framing:** `activeModule === 'module_area_deformation'` falls into the `else` branch using `calc.B_prime.x` / `calc.A_prime.y` even though only `RightTriangleView` renders on the main board in Module 05.

3. **Static grid stepping & micro/macro freeze (`CoordinateGrid.tsx:27–105`):**
   - Only 4 discrete steps exist: `0.5`, `1`, `2`, `5`.
   - **Failure at large scales / zoom `0.01`:** `stepPx = 5 * 0.01 = 0.05 px` $\implies$ `800 / 0.05 = 16,000` SVG `<line>` nodes rendered in one frame!
   - **Failure at small scales / zoom `1000`:** `stepPx = 0.5 * 1000 = 500 px` $\implies$ virtually no grid, AND `Math.round(val * 100) / 100` + `Math.abs(mathX) > 0.01` **hides all non-zero labels** when step `< 0.01`!
   - **Negative modulo & pan edge behavior:** `origin.x % stepPx` yields negative values when `origin.x < 0`; using explicit grid index bounds `kStart = Math.ceil((0 - origin.x) / stepPx)` to `kEnd = Math.floor((width - origin.x) / stepPx)` is exact, immune to accumulated float drift `x += stepPx`, and cleanly identifies the `k = 0` axis line.
   - **Missing manual grid step mode:** No `gridStep` prop (`Auto` vs manual step) exists in `CoordinateGrid.tsx` or `GeometryBoard.tsx`.
   - **Origin label placement:** `O (0,0)` lacks `textAnchor="end"`, overlapping Quadrant IV (`Q_b`) on smaller screens.

4. **Missing Initial Auto-Fit & Resize Instability (`GeometryBoard.tsx:73–107`):**
   - Initial state is hardcoded (`scale = 45`, `originOffset = { x: 260, y: 440 }`).
   - `Reset View` resets to those same hardcoded pixels rather than fitting the active geometry.
   - Container resize updates `dimensions` without preserving the world center or adapting `originOffset`, causing the figure to shift asymmetrically when toggling the right panel or resizing the window.

5. **Fixed-decimal UI formatting breaks extreme scales:**
   - `InteractivePoint.tsx` (`toFixed(1)`), `RightTriangleView.tsx` (`toFixed(2)`), `SquaresView.tsx`, and `RhombusView.tsx` round values like `0.003` to `0.0` or `0.00`.
   - `GeometryBoard.tsx` drag snapping (`Math.round(mathP.y * 10) / 10`) clamps `newA, newB` to `[0.5, 15]` and snaps to `0.1`, breaking drag precision when `a, b < 0.1` or zoomed far in/out.

---

## 5. Mathematical Preservation Guarantee (Invariants Protected)

The following modules and guarantees **must remain mathematically invariant** across Phases 4–5:
- `src/math/RightTriangle.ts`: $O=(0,0), A=(0,a), B=(b,0), c=\sqrt{a^2+b^2}, \alpha=\operatorname{atan2}(b,a), \beta=\operatorname{atan2}(a,b)$.
- `src/math/SquareConstruction.ts`: $Q_a$ in Quadrant II, $Q_b$ in Quadrant IV, $\vec{e}=(1/\sqrt{2},1/\sqrt{2})$.
- `src/math/PythagoreanPants.ts`: $A', B'$, $\varphi_A, \varphi_B, S_r, d_1, d_2, t, q, A, \eta_S, \eta_L$.
- `src/math/GeometryValidators.ts`: All 9 invariants (`INV-01..INV-09`).
- `src/math/AreaDeformation.ts`: Parallelogram & rhombus deformation (`AREA-01..AREA-08`).
- **View-Independence Law:** Viewport operations (`zoom`, `pan`, `fitToView`, `gridMode`, `manualGridStep`, `resize`) are strictly pure functions on `ViewportState` and have **zero dataflow edge** into `calculatePythagoreanPants(a, b)` or `validateAreaDeformation(...)`.
