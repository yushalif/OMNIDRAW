# OmniBoard PWA — Master System Architecture & Agent Guidelines (`AGENTS.md`)

## 1. Architectural Philosophy & Non-Negotiable Constraints
1. **Zero-Build Vanilla ES6 Modules:** No Webpack, Vite, Rollup, or TypeScript compilation steps. The application runs natively in any modern browser over static HTTP using standard `<script type="module" src="./js/main.js"></script>`.
2. **Pinned Dependencies (CDN + Offline Service Worker Cache):**
   - **Fabric.js v5.3.0:** `https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.0/fabric.min.js` (Global `window.fabric`)
   - **Dexie.js v3.2.4:** `https://cdnjs.cloudflare.com/ajax/libs/dexie/3.2.4/dexie.min.js` (Global `window.Dexie`)
3. **Visual QA Error Trap (No DevTools Required):**
   - `js/main.js` registers global `window.onerror` and `window.onunhandledrejection` handlers before initializing subsystems.
   - Any uncaught runtime error or promise rejection immediately displays a floating red toast banner with a one-click "Copy Error Report for AI" button containing the stack trace and current state snapshot.
4. **Zero Truncation Policy:** Every file generated must be complete and production-ready with zero placeholders or `# TODO` items.

---

## 2. Full 5-Phase Master Architecture Roadmap

### Phase 1 (Completed & QA-Verified): Core Elastic Canvas, Themes, Grids, Minimap & Note 3 Context Menu
- **Elastic OpenBoard-Style Canvas (`js/canvas/board-manager.js`):**
  - Standard `1920×1080` reference frame inside an elastic `3120×2080px` initial world with automatic elastic expansion (+900px whenever objects approach within 220px of boundaries, or via manual `Expand Canvas (+)` button).
  - Smooth cursor-centered wheel zoom (15% to 500%), Hand Pan mode, Spacebar+Drag pan, Middle-click pan, and two-finger touch pan/pinch zoom.
- **5 Background Themes with Auto-Contrast Stroke Inversion (`js/core/state.js`, `js/canvas/custom-objects.js`):**
  - Themes: `daylight` (Daylight White), `sepia` (Warm Cream), `chalkboard` (Dark Slate), `greenboard` (Classroom Green), `blueprint` (Engineering Blue).
  - Objects with `autoContrast: true` automatically invert neutral dark/light strokes and text fills (`#1e293b` <-> `#f8fafc`) when switching between light and dark board themes.
- **6 Dynamic Procedural Grids (`js/canvas/grid-renderer.js`):**
  - Synchronized HTML5 2D background canvas rendering `none`, `square`, `dot`, `ruled` (with margin line), `isometric`, and `music` (5-line staff) grids with selectable grid spacing (`25px`, `50px (Std)`, `100px`) and adaptive LOD line skipping at low zoom.
- **Note 3 Press-and-Hold (400ms) Floating Object Context Menu (`js/ui/context-menu.js`):**
  - Normal clicks only show standard selection/rotation handles without obstructing the top rotation handle (`mtr`).
  - Holding pointer down for 400ms on any object body (ignoring control handles) or Right-Clicking opens the floating menu:
    - Lock / Unlock (`omniLocked`) — Disables transforms, shows amber dashed border, unlockable via 400ms hold.
    - Clone (`Ctrl+D`) — Duplicates single objects or multi-selections with +28px offset.
    - Infinite Cloner (`infiniteCloner`) — Displays green screen-space `∞` badge; dragging spawns a new clone while leaving source anchored.
    - Auto-Contrast Toggle — Toggles theme-aware color inversion per object.
    - Layer Order — Front, Forward, Backward, Back.
    - Transform Flip — Flip Horizontal, Flip Vertical.
    - Delete (`Delete` / `Backspace`) — Synchronously removes single objects or active multi-selections without freezing or altering viewport scaling.
  - Status badges (`🔒` and `∞`) are rendered via a post-render screen-space overlay pass in `board-manager.js` to prevent multi-selection coordinate jumping.
- **Radar Minimap (`js/ui/minimap.js`):** Interactive viewport box, live object footprints, `Center` button, and `-` minimize button.
- **Document Pages Sidebar (`js/ui/toolbar.js`):** Left collapsible `DOCUMENT PAGES` sidebar with `+ New Page`, live page cards, `↑` `↓` reorder, `⧉` duplicate, `✕` delete, and 100-step per-page Undo/Redo (`MAX_HISTORY_STEPS = 100`).
- **QA Telemetry HUD (`js/ui/debug-hud.js`):** 2-column card grid showing FPS/Render, Active Tool, Zoom/Pan, Elastic World, Page/Objects, Undo/Redo, Selected Object Props, 400ms Hold Menu Status, `Copy State / Error JSON`, and `⚡ Test Error Trap`.

### Phase 2 (Completed — Steps 2.1, 2.2 & 2.3): Inking, Disappearing Laser & Multi-Mode Eraser Engine
- **Step 2.1 — Hardware Stylus Pressure Engine & 3 Pen Brushes + Chisel Marker (`js/inking/ink-engine.js`):**
  - Direct `PointerEvent` pressure engine capturing raw `e.pressure` (0.0 to 1.0) and `e.getCoalescedEvents()`.
  - 3 Pen Brush Types (`P` cycles): `ballpoint` (✒️ Ballpoint), `fountain` (🖌️ Brush Pen), `calligraphy` (🖋️ Calligraphy).
  - `⚡ Pressure: ON/OFF` toggle pill with integrated live pressure meter bar, Auto-Contrast Ink Swatch (`◑`), 7 color swatches + Custom Color Picker (`🎨` `<input type="color">`), Size slider (`1px–48px`), and live stroke preview box.
  - Multiply-Blend Chisel Marker (`highlighter` / `M`) with flat chisel ends (`square` cap, `bevel` join) and live chisel preview box.
- **Step 2.2 — Note 3 Disappearing Blinking Laser Ink (`laser` / `L`):**
  - Temporary neon-cored laser path (`disappearingInk: true`) with white hot core and outer neon glow (`#ef4444`, `#22c55e`, `#38bdf8`, `#f59e0b`, or custom color).
  - Upon pen-up, pulses 3 times clearly and fades out smoothly over 500ms without ever polluting Undo/Redo stacks or page thumbnails.
- **Step 2.3 — Multi-Mode Eraser Engine (`eraser` / `E`):**
  - `🗑️ Whole Stroke`: Touches any stroke or unlocked object along the eraser path to remove it immediately.
  - `✂️ Point Split`: Geometrically splits ink/marker paths at the exact eraser intersection radius into independent sub-paths while keeping remaining segments intact.
  - `➰ Lasso Loop`: Draws a closed purple dashed lasso loop and batch-deletes all unlocked objects inside/intersecting the polygon upon release.
  - `🖐️ Palm Wipe`: Wide flat-palm classroom wipe area erasing strokes across broad sweeps.

### Phase 3 (Completed): Note 3 Shapes & 3D Geometric Solids Suite (`shapes` / `S`)
- **Connectors & Arrows:** Straight Arrow, Double-Headed Arrow, Curved Bezier Arrow, and Dashed Elbow Connector with automatic 15° angle snapping when holding `Shift`.
- **2D Classroom Polygons:** Right Triangle (with automatic right-angle square marker `∟` and vertex angle arc markers), Rectangle, Circle, and Regular Hexagon.
- **3D Geometric Solids:** Cube, Cylinder, Cone, Pyramid, and Sphere rendered with solid front edges and automatic dashed hidden back-edges.

---

## 3. Custom Fabric.js v5.3.0 Properties (`CUSTOM_FABRIC_PROPS`)
`['omniId', 'omniType', 'brushType', 'omniLocked', 'infiniteCloner', 'autoContrast', 'baseStrokeColor', 'baseFillColor', 'disappearingInk', 'createdAt', 'perPixelTargetFind']`

---

## 4. Modular File Boundaries & Responsibility Matrix (16 Files)
| File Path | Responsibility | Allowed Imports |
| :--- | :--- | :--- |
| `js/main.js` | Global visual error toast trap, bootstrap sequence, keyboard shortcuts | All `core/`, `canvas/`, `inking/`, `ui/` modules |
| `js/core/state.js` | Reactive pub/sub store, themes, grids, page descriptors, ink/laser/eraser/shape settings, dock state | None (Leaf module) |
| `js/core/history.js` | 100-step per-page Undo/Redo stack manager, filters out `disappearingInk` | `custom-objects.js`, `state.js` |
| `js/canvas/custom-objects.js` | Custom Fabric properties, Lock/Cloner/Auto-Contrast logic, 5 screenshot test shapes, Phase 3 2D/3D shape builders | `state.js` |
| `js/canvas/grid-renderer.js` | Procedural HTML5 2D canvas background (6 grids, grid size selector, reference frame, elastic bounds) | `state.js` |
| `js/canvas/board-manager.js` | Fabric canvas lifecycle, pan/zoom, elastic expansion, 400ms hold detector, screen badges | `state.js`, `history.js`, `custom-objects.js`, `grid-renderer.js`, `ink-engine.js` |
| `js/inking/ink-engine.js` | Hardware stylus pressure engine, 3 brushes, chisel marker, blinking laser ink, 4-mode eraser, interactive shape drawing | `state.js`, `custom-objects.js` |
| `js/ui/toolbar.js` | Top bar, left Document Pages sidebar, moveable/lockable/hideable dock, contextual Tool Options Bar | `state.js`, `history.js` |
| `js/ui/context-menu.js` | Note 3 400ms press-and-hold & right-click floating object dropdown | `state.js` |
| `js/ui/minimap.js` | Bottom-right interactive Radar Minimap canvas | `state.js` |
| `js/ui/debug-hud.js` | Top-left 2-column QA telemetry overlay, FPS meter, state/error clipboard exporter & error trap tester | `state.js`, `history.js` |
