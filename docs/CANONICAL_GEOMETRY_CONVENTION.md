# Canonical Geometry Convention (`CANONICAL_OPPOSITE_SIDE_V1`)

**Repository:** `Square to Rhombus Geometry Lab` (`pythagoras-geometry-lab`)  
**Aligned Reference:** `Pythagoras Circles Canon Geometry Lab` (`docs/canonical/03_CANONICAL_NOTATION_STANDARD.md`, `04_CANONICAL_INTERNAL_TRIANGLE_NAMING.md`)

---

## 1. Purpose

This specification defines how **Square to Rhombus Geometry Lab** aligns with Canon's canonical opposite-side triangle convention (`CANONICAL_OPPOSITE_SIDE_V1`) **through an explicit semantic adapter layer** (`src/canonical/`), while preserving 100% of the existing runtime mathematics (`a = |OA|`, `b = |OB|`, $Q_a, Q_b$, $+45^\circ$ guiding diagonals, rhombus $ABB'A'$, asymmetry metrics $q, A, \eta_S, \eta_L$, and Module 05 deformation checks `AREA-01..08`).

**Scope Exclusion:** Circle-specific concepts from Canon (`K_a, K_b, K_c, K_i, K_o`, inradius, circumcircle, incenter partition) are not part of this repository and are intentionally excluded.

---

## 2. Canonical vs. Runtime Mapping Table (`vertex_preserving`)

Both representations share the **exact same right-handed Cartesian plane** ($+Ox$ right, $+Oy$ up; SVG $y$-flip occurs strictly in `toScreen` / `worldToScreen`):

| Mathematical Entity | Runtime Frame (`src/math/`, `src/types/geometry.ts`) | Canonical Frame (`CANONICAL_OPPOSITE_SIDE_V1`, `src/canonical/`) | Exact Correspondence |
|---|---|---|---|
| **Right-angle vertex ($\gamma = 90^\circ$)** | $O = (0, 0)$ | $C = (0, 0)$ | `canonical.vertexC === runtime.O` |
| **Vertical acute vertex** | $A = (0, a)$ | $A = (0, \text{sideB})$ | `canonical.vertexA === runtime.A` |
| **Horizontal acute vertex** | $B = (b, 0)$ | $B = (\text{sideA}, 0)$ | `canonical.vertexB === runtime.B` |
| **Leg along $+Ox$ (opposite $A$)** | `triangle.b` ($b = \|OB\|$) | `triangle.sideA` ($a_{\text{c}} = \|BC\|$) | **`canonical.sideA === runtime.b`** |
| **Leg along $+Oy$ (opposite $B$)** | `triangle.a` ($a = \|OA\|$) | `triangle.sideB` ($b_{\text{c}} = \|AC\|$) | **`canonical.sideB === runtime.a`** |
| **Hypotenuse (opposite right angle)** | `triangle.c` ($c = \|AB\|$) | `triangle.sideC` ($c = \|AB\|$) | **`canonical.sideC === runtime.c`** |
| **Angle at $A$** | $\alpha = \operatorname{atan2}(b, a)$ | $\alpha = \operatorname{atan2}(\text{sideA}, \text{sideB})$ | Identical (`angleAlphaDeg === alphaDeg`) |
| **Angle at $B$** | $\beta = \operatorname{atan2}(a, b)$ | $\beta = \operatorname{atan2}(\text{sideB}, \text{sideA})$ | Identical (`angleBetaDeg === betaDeg`) |
| **Shape / asymmetry ratio** | `t = b / a = tan(α)` | `shapeRatio (ρ) = sideA / sideB = tan(α)` | **`canonical.shapeRatio === runtime.t`** |
| **Exterior square on $+Oy$ leg** | `squareA` ($Q_a$, Quadrant II) | `squareOnSideB` ($Q_b^{\text{canon}}$, Quadrant II) | Same vertices & area (`a^2 = sideB^2`) |
| **Exterior square on $+Ox$ leg** | `squareB` ($Q_b$, Quadrant IV) | `squareOnSideA` ($Q_a^{\text{canon}}$, Quadrant IV) | Same vertices & area (`b^2 = sideA^2`) |
| **Guiding unit vector (L2)** | $\vec{e} = (1/\sqrt{2}, 1/\sqrt{2})$ ($+45^\circ$) | $\vec{e} = (1/\sqrt{2}, 1/\sqrt{2})$ ($+45^\circ$) | Identical |
| **Rhombus vertices (L3)** | $A' = A + c\vec{e}$, $B' = B + c\vec{e}$ | $A' = A + c\vec{e}$, $B' = B + c\vec{e}$ | Identical coordinates, area $S_r$, diagonals $d_1, d_2$, $\eta_S$ |

---

## 3. Adapter API (`src/canonical/`)

- `buildCanonicalRightTriangle(sideA, sideB)` — constructs the pure `CanonicalRightTriangle` from opposite-side lengths (`sideA` opposite $A$, `sideB` opposite $B$).
- `buildCanonicalSquareToRhombus(sideA, sideB)` — constructs the full canonical Square-to-Rhombus model.
- `toCanonicalFromRightTriangle(triangle)` — adapts runtime `RightTriangleCalculations` without mutating internal fields.
- `toCanonicalFromPants(calc)` — adapts runtime `PythagoreanPantsCalculations` into `CanonicalSquareToRhombusModel`.
- `toRuntimeLegsFromCanonical(sideA, sideB)` — maps canonical `(sideA, sideB)` back to runtime `{ a: sideB, b: sideA }`.
- `verifyCanonicalEquivalence(calc, tolerance)` — proves point-by-point, angle-by-angle, square-by-square, and rhombus-metric equivalence (`maxDeviation <= 1e-12`).
