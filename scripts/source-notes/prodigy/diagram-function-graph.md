# Prodigy diagram: function-graph — current capability and what the linear-equations nodes need

Sources: prodigy-content MCP `diagrams_get("function-graph")` and the renderer code
`diagrams/library/function-graph/logic.ts` (read 2026-12-18).

## 1. What it does today (v1)

| Area | Current behaviour |
|---|---|
| Lines per graph | **One** equation per instance |
| Equation format | **Only `y = f(x)`** (parser rejects anything else). Allowed: x, numbers, + − * / ^, sin, cos, abs, sqrt, pi, e |
| Standard form `ax + by + c = 0` | **Not accepted** — author must rearrange (2x + 3y = 12 → y = 4 - (2/3)*x) |
| Vertical lines `x = k` | **Impossible** (not a function of x) |
| Horizontal lines `y = k` | Works (`y = 3`) |
| Actions | `plot` (show line), `ask` (line hidden; student plots points at given x-values), `explore` (in code; not in manifest docs), `reset`, `remove` (unpin) |
| ask checking | Student point must lie on the line **and** have an x in `targets` (≤ 20 targets) |
| Ranges | x/y range 1–200 units; view always includes the origin |
| Snap | 0.01–10; must let the student reach every target |
| Labels | No axis labels, no line labels, no point labels |
| Events | `graph-point` {x, y, correct, complete, remaining} |

## 2. What the nodes need

| Node | Teaching moment | Needed from the diagram | Today |
|---|---|---|---|
| N04 Solutions as ordered pairs | Plot several solutions, see they line up | Plot points for given x (and given y) | Partly: x-targets only |
| N05 Graph of one equation | Draw 2x + 3y = 12 from intercepts; lines x = 3, y = 0, x = 0 | Standard-form input; vertical lines; let student pick **any** two points (not preset x) | Gaps: standard form, x = k, free points |
| N07 Forming a pair (word problem) | Pens/pencils: see each condition as a line | Axis labels ("pencils", "pens"); first-quadrant view | Gap: labels |
| N08 Graphical solution, three cases | Two lines on one axes → read intersection; parallel; coincident | **Two equations on one graph**, distinct colours + labels; student plots each line, then **marks the intersection**; coincident shown visibly (e.g., dashed overlay) | Missing |
| N09 Consistency & find k | Change k and watch lines turn parallel/coincident | **Parameter slider** (k) in one equation; live ratio readout a1/a2, b1/b2, c1/c2 | Missing |
| N12 Word problems | Verify an algebraic answer graphically | Same as N08 with axis labels and integer snap | Missing |

## 3. Requirements (priority order)

**R1 — Two (or more) lines on one graph** (blocks N08, N09, N12)
- Up to 3 equations, each with its own colour and short label (L1, L2 or "Day 1", "Day 2").
- Per-line show/hide so a plan can reveal L1, then L2.

**R2 — Standard-form and vertical-line input** (blocks N05; needed by all pair nodes, since NCERT writes pairs as ax + by + c = 0)
- Accept `ax + by + c = 0`, `ax + by = c`, `y = mx + c`, `x = k`, `y = k`.
- Keep the safe parser (no JS eval); linear forms only are enough for these nodes.

**R3 — Intersection tasks** (N08, N12)
- `ask-intersection`: student taps where the lines meet; feedback correct/incorrect; event with chosen point.
- For parallel lines the student can answer "no intersection"; for coincident lines "infinitely many".

**R4 — Free-point plotting** (N05)
- `ask` without fixed x-targets: any N correct points on the line complete the task (e.g., "plot any two points, then draw the line").
- Optional y-targets (given y, find x) for intercept practice.

**R5 — Labels and view** (N07, N12)
- Axis labels; optional first-quadrant-only view; point labels such as (2, 3).

**R6 — Parameter slider** (N09)
- One parameter (k) in an equation with a range and step; line updates live; optional readout of a1/a2, b1/b2, c1/c2 and the case name; event when the student settles on a value.

## 4. Proposed directive syntax (PROPOSAL — not supported yet; plans must not use it until built)

```
model: function-graph
/equations: L1: x + 2*y = 8 ; L2: 2*x - 3*y = 2
/action: plot                      # or: ask (per line), ask-intersection, explore
/show: L1                          # reveal lines one at a time
/axis-labels: pencils, pens
/quadrant: first
/x-range: 0,10
/y-range: 0,10
/snap: 1
```
```
model: function-graph
/equations: L1: 2*x + 3*y = 7 ; L2: (k-1)*x + (k+2)*y = 3
/parameter: k = -5..5 step 1
/show-ratios: true
/action: explore
```
New events: `graph-intersection` {x, y | none | infinite, correct}, `graph-parameter` {name, value, case}.

## 5. Acceptance checks
1. `2x + 3y = 12` and `x = 3` render without rearranging.
2. Pair `2x + y - 6 = 0`, `4x - 2y - 4 = 0`: student marks (2, 2) → correct; any other point → incorrect.
3. Pair `x - y = 8`, `3x - 3y = 16`: student answers "no intersection" → correct.
4. Pair `x + y = 5`, `2x + 2y = 10`: lines shown as coincident (visibly distinct), student answers "infinitely many" → correct.
5. Slider on k for `2x + 3y = 7`, `(k-1)x + (k+2)y = 3`: case label switches to parallel at the right k.
6. Existing v1 plans (`y = ...`, plot/ask/remove) behave exactly as before.

## 6. Until built
- N04/N05: use v1 with `y = ...` equations; avoid x = k tasks in the diagram (teach them in text).
- N08/N09/N12: teach with static images or text tables of points; or two stacked v1 graphs (weak — no shared axes).
