# OmniBoard Sim Lab v2 (`js/physics/v2/`)

Rebuilt simulation framework, embedded directly in the original **Physics Motion
Lab** panel (F6 / **+ More → Physics Motion & Simulation Lab**). There is no
second launcher or private widget: v2 sims draw on OmniBoard's overlay canvas
inside a fixed 16:9 stage (capped at 1920 × 1080) fitted to the board area free
of the lab panel and telemetry HUD.

| File | Role |
| --- | --- |
| `sim-runtime.js` | Fixed 120 Hz clock, integrator, transform, palette, persistence, handle dragging, timeline recorder/snapshots, teardown. Also supports a headless/external-stage mode. |
| `sim-host.js` | Embeds one sim in the original lab: fits the 16:9 stage to `engine.freeArea()`, paints it on the board overlay canvas, maps board pointer events into stage pixels, samples plot history, and exposes the legacy-lab facade (`getParams`, `getTelemetry`, `getPlotSeries`, `getOverlayDefs`, `getOverlayValue`, `getPresets`, `metrics`, `isFinished`). |
| `sims/<id>.js` | One simulation per module, default-exporting a factory. |
| `sims/index.js` | v2 sim registry. |

`js/physics/lab-registry.js` merges the v2 registry with the remaining legacy
presets. A v2 sim replaces the legacy preset with the same `id`; legacy presets
remain only for simulations that have no v2 replacement. The panel renders v2
numeric parameters as sliders in the original horizontal `.physics-params`
box, v2 overlays as chips beside them, and v2 scenario presets as chips above
the overlay list. The HUD chart tabs and telemetry come from the sim's
`getPlotSeries()` / `getTelemetry()` through the facade.

Included v2 sims: **Projectile Motion**, **Free Fall**, **Linear Motion**,
**River Crossing**, **Inclined Plane**, **Atwood Machine**, **Collisions
(1D & 2D)**, **Circular Motion & Orbits**, **SHM: Spring & Pendulum**.

## Sim contract

```js
export function createMySim() {
  return {
    id, title, category,
    params:   [{ key, label, unit, min, max, step, default, when?(values) }],
    overlays: [{ key, label, default: boolean }],
    presets:  [{ name, values }],
    graph:    { window, series: [{ key, label, unit, color? }] },

    init(ctx),                 // ctx = { G, palette } — create this.values defaults here
    step(dt),                  // fixed dt = 1/120 s, SI units
    draw(frame),               // frame = { ctx, palette, w, h, scale, sx, sy, wx, wy }
    reset(),                   // exact initial state every time
    readouts(),                // { values, equations, series, energy?, __debug? }
    getView(),                 // { xMin, xMax, yMin, yMax } in world units
    getHandles(),              // [{ id, x, y, r }] draggable on-canvas handles
    dragHandle(id, point),     // update values; return true if the clock must restart
    onParamChange(key, value), // return true to restart
    onOverlayChange(key, value),
    isFinished?(),
    destroy?()
  };
}
```

`readouts()` shape:

```js
{
  values: [{ key, label, value, unit, digits? }],
  equations: ['T = ... = 2.04 s'],
  series: { x: 6.9, y: 3.2, v: 18.4 },     // keys must match graph.series
  energy: { ke, pe, loss, total },
  __debug: { energyDriftPct: 0 }            // conservation sims only
}
```

## Timeline recorder & scrubbing (legacy parity)

- The runtime records the fixed-step run into a 8400-step timeline (70 s at
  120 Hz). A full snapshot of the sim's own mutable state is stored every 60
  steps (0.5 s) as a keyframe; the cursor is the exact step index.
- `seek(index)` restores the nearest earlier keyframe and replays the remaining
  fixed steps, so scrubbing backward/forward is deterministic. The panel
  scrubber and the back-step button call `seek()` / `stepBackward()`;
  `stepOnce()` replays the next recorded step when the cursor is behind the tip.
- Scrubbing updates readouts and the graph without pushing duplicate samples:
  the plot history is clipped to the cursor time. Playing from a scrubbed
  position (or editing at the cursor) truncates the recorded future and drops
  graph samples after the cursor.
- Parameter changes, overlay mode switches, presets and effective handle drags
  restart the run and rebuild the timeline from the reset state.
- The full state is captured/cloned from the sim instance (own mutable data,
  arrays, plain objects, typed arrays) while static metadata (`id`, `title`,
  `category`, `hint`, `params`, `overlays`, `presets`, `graph`) and functions
  are skipped. Sims must keep all evolving state on `this`; do not hide it in
  module-level variables, closures, private `#fields` or getters.

## Rules

- SI units everywhere; convert to pixels only inside `draw()`.
- The Y flip lives only in the runtime (`frame.sy` / `frame.wy`).
- Fixed timestep, max 5 substeps, frame gaps clamped by the runtime.
- No globals, no Fabric board access, no external libraries.
- Do not allocate large arrays inside `step()` / `draw()`; precompute on `reset()`.
- Colours come from `frame.palette` so every OmniBoard theme works.
- Persist nothing yourself — `values` under `params` + `overlays` are saved to
  `localStorage` as `omniboard.sim.<id>`.
- Every sim must declare at least one draggable handle and a live graph.

## Adding a sim

1. Write `sims/<id>.js` exporting `create<Name>Sim` (and a default export).
2. Register it in `sims/index.js`; `js/physics/lab-registry.js` picks it up
   automatically and lists it before the legacy presets. Reusing a legacy `id`
   replaces that legacy preset.
3. No new tray entry or panel is needed — the merged lab reads the registry.
4. Bump `?v=` on every `js/physics/v2/**` import plus the physics engine/UI,
   `js/features/physics-studio.js`, `js/main.js`, the `css/physics-studio.css`
   link in `index.html`, and `sw.js` `CACHE_NAME` / precache entries.
5. Run the manual acceptance checklist: default view, textbook values, exact
   reset, slider extremes, pause/step, timeline scrub + back-step + resume
   (future truncation), live overlays, every theme, narrow window, open/close
   ×20, panel collapse/HUD collapse (stage refits), and handle dragging on the
   board canvas.
