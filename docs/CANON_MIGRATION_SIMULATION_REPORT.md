# Canon Migration Pre-Implementation Simulation Report

**Simulation Date:** 2026-12-02  
**Execution Method:** Executed standalone TypeScript simulation via `npx tsx` directly against `src/math/PythagoreanPants.ts`, `src/math/GeometryValidators.ts`, and `src/math/AreaDeformation.ts`, coupled with proposed canonical adapter & adaptive viewport/grid equations.

---

## 1. Test Cases & Canonical Equivalence Matrix

All 6 benchmark/extreme configurations (including the mirror swap `(3,4)` vs `(4,3)` and asymmetric `(1,10)` vs `(10,1)`) were evaluated against the runtime math core and projected through the `vertex_preserving` canonical adapter (`sideA = b`, `sideB = a`, `sideC = c`, `shapeRatio = sideA / sideB`).

| Case | Runtime `(a, b)` | Canonical `(sideA, sideB, sideC)` | `α° / β°` | `shapeRatio (ρ = t)` | `q` | Rhombus `S_r` | All 9 Invariants (`max Δ`) | `AREA-01..08` |
|---|---|---|---|---|---|---|---|---|
| **Egyptian `(4, 3, 5)`** | `(4, 3)` | `(3, 4, 5)` | `36.8699° / 53.1301°` | `0.75` | `-0.142857` | `24.7487` | PASS (`2.24e-16`) | PASS |
| **Egyptian Mirror `(3, 4, 5)`** | `(3, 4)` | `(4, 3, 5)` | `53.1301° / 36.8699°` | `1.33333` | `+0.142857` | `24.7487` | PASS (`2.22e-16`) | PASS |
| **Symmetric `(4, 4, 4√2)`** | `(4, 4)` | `(4, 4, 5.6568542)` | `45.0000° / 45.0000°` | `1.0` | `0.000000` | `32.0000` | PASS (`5.55e-16`) | PASS |
| **Asymmetric Horiz `(1, 10, √101)`** | `(1, 10)` | `(10, 1, 10.049876)` | `84.2894° / 5.7106°` | `10.0` | `+0.818182` | `78.1697` | PASS (`2.22e-16`) | PASS |
| **Asymmetric Vert `(10, 1, √101)`** | `(10, 1)` | `(1, 10, 10.049876)` | `5.7106° / 84.2894°` | `0.1` | `-0.818182` | `78.1697` | PASS (`2.22e-16`) | PASS |
| **Micro `(0.004, 0.003, 0.005)`** | `(0.004, 0.003)` | `(0.003, 0.004, 0.005)` | `36.8699° / 53.1301°` | `0.75` | `-0.142857` | `2.47487e-5` | PASS (`2.24e-16`) | PASS |
| **Macro `(400, 300, 500)`** | `(400, 300)` | `(300, 400, 500)` | `36.8699° / 53.1301°` | `0.75` | `-0.142857` | `247487` | PASS (`4.55e-16`) | PASS |

### Mirror Symmetry Check `(4, 3)` vs `(3, 4)` and `(1, 10)` vs `(10, 1)`
- Swapping `(a, b) ↔ (b, a)` exactly swaps `(sideA, sideB) ↔ (sideB, sideA)`, swaps `α ↔ β`, inverts `shapeRatio → 1 / shapeRatio`, negates `q → -q`, and preserves `c`, `S_r`, `S_c`, `A = |q|`, and `η_S` identically.

---

## 2. Multi-Aspect-Ratio Fit-to-View & Adaptive Grid Simulation

Simulating `fitViewportToBounds(computeBounds(calc), width, height)` across desktop (`1280×800`), square (`800×800`), and narrow mobile (`390×600`) viewports:

| Case | Fit Scale `1280×800` | Fit Scale `800×800` | Fit Scale `390×600` | Auto Grid Step (`1280×800`) | Grid Spacing (`px`) | Round-Trip Error on `B` |
|---|---|---|---|---|---|---|
| `(4, 3)` | `51.059` | `51.059` | `24.891` | `1` | `51.06 px` | `4.44e-16` |
| `(3, 4)` | `51.059` | `51.059` | `24.891` | `1` | `51.06 px` | `0` |
| `(4, 4)` | `44.828` | `44.828` | `21.853` | `1` | `44.83 px` | `4.44e-16` |
| `(1, 10)` | `29.710` | `29.710` | `14.483` | `2` | `59.42 px` | `1.78e-15` |
| `(10, 1)` | `29.710` | `29.710` | `14.483` | `2` | `59.42 px` | `4.44e-16` |
| `(0.004, 0.003)` | `51059` | `51059` | `24891` | `0.001` | `51.06 px` | `4.34e-19` |
| `(400, 300)` | `0.51059` | `0.51059` | `0.24891` | `100` | `51.06 px` | `5.68e-14` |

**Key Simulation Contrast vs. Current Code:**
- Current `GeometryBoard.tsx` clamps `fitScale` to `[18, 70]`. For `(0.004, 0.003)` the figure shrinks to `< 1 px`; for `(400, 300)` it exceeds the canvas by `~35×`. Widening viewport scale bounds to `[1e-4, 1e6]` keeps every configuration scaled cleanly to 78% of the smallest viewport dimension with `~45–60 px` grid cells.

---

## 3. Zoom, Pan, Grid Mode & Container Resize Simulation

Simulated across `zoom ∈ {0.01, 0.2, 1, 15, 45, 1000}` on `1000×700`, with positive pan `(-250, +180)`, negative off-screen origin pan `(-600, -420)`, manual step `1`, and container resize `1000×700 → 420×520` preserving world center:

| Zoom (`px/unit`) | Auto Step (`math`) | Auto Spacing (`px`) | Vertical Lines (`1000px`) | Manual `1` Displayed Step (`skip`) | Resize Center Drift | Round-Trip Err `A'` | Neg-Pan Round-Trip Err `B'` |
|---|---|---|---|---|---|---|---|
| `0.01` | `5000` | `50.00 px` | `21` | `1000` (`skip=1000`) | `0` | `1.52e-12` | `2.48e-12` |
| `0.2` | `200` | `40.00 px` | `26` | `50` (`skip=50`) | `0` | `8.55e-14` | `1.45e-13` |
| `1` | `50` | `50.00 px` | `21` | `10` (`skip=10`) | `0` | `2.84e-14` | `3.99e-14` |
| `15` | `5` | `75.00 px` | `14` | `1` (`skip=1`) | `0` | `1.78e-15` | `2.22e-15` |
| `45` | `1` | `45.00 px` | `23` | `1` (`skip=1`) | `0` | `8.88e-16` | `1.26e-15` |
| `1000` | `0.05` | `50.00 px` | `21` | `1` (`skip=1`) | `0` | `0` | `0` |

### Findings from Simulation
1. **DOM Freeze Prevention:** Without `densitySkip`, manual step `1` at `zoom = 0.01` would emit `100,000` SVG `<line>` elements. With `densitySkip = ceil(max(w, h) / (unit * scale) / 100)`, line count is strictly bounded (`<= 101` lines) at all zoom levels and grid modes.
2. **Negative Origin Safety:** Using explicit index range `kStart = Math.ceil((0 - origin.x) / stepPx)` to `kEnd = Math.floor((width - origin.x) / stepPx)` guarantees exact line coordinates regardless of whether `origin` is inside, far positive, or far negative (`(-600, -420)`), and eliminates cumulative floating-point drift.
3. **Zero Math Coupling:** Across all 6 zoom factors, positive/negative pan offsets, auto/manual grid modes, and viewport resizes, `calc` (`c`, `phiA`, `phiB`, `Sr`, `Sc`, `d1`, `d2`, `etaS`) and all 9 invariants + 8 `AREA` checks had **exactly `0` numerical change**.

---

## 4. Go / No-Go Verdict for Phase 4

**GO.** Simulation confirms zero mathematical regressions, sub-`1e-11` coordinate round-trip accuracy across `[0.01, 1000]` zoom and `10^-3..10^2` triangle magnitudes, and clean center preservation on resize. Proceed to Phase 4 Implementation.
