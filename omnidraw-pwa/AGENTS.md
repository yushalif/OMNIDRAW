# OmniBoard PWA — Master System Architecture & Agent Guidelines (`AGENTS.md`)

## 1. Architectural Philosophy & Non-Negotiable Constraints
1. **Zero-Build Vanilla ES6 Modules:** No Webpack, Vite, Rollup, or TypeScript compilation steps. The application runs natively in any modern browser over static HTTP using standard `<script type="module" src="./js/main.js"></script>`.
2. **Pinned Dependencies (CDN + Offline Service Worker Cache):**
   - **Fabric.js v5.3.0:** `https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.0/fabric.min.js` (Global `window.fabric`)
   - **Dexie.js v3.2.4:** `https://cdnjs.cloudflare.com/ajax/libs/dexie/3.2.4/dexie.min.js` (Global `window.Dexie`)
3. **Visual QA Error Trap (No DevTools Required):**
   - `js/main.js` registers global `window.onerror` and `window.onunhandledrejection` handlers before initializing subsystems.
   - Any uncaught runtime error or promise rejection immediately displays a floating red toast banner with a one-click **"Copy Error Report for AI"** button containing the stack trace and current state snapshot.
4. **Zero Truncation Policy:** Every module update in future phases must preserve existing exports and event contracts.

---

## 2. Full 5-Phase Master Architecture Roadmap

### Phase 1 (Implemented): Core Engine, Elastic Canvas, Themes, Grids, Minimap & Note 3 Context Menu
- **Elastic OpenBoard-Style Canvas (`js/canvas/board-manager.js`):**
  - Starts with a standard `1920×1080` reference frame and a `4000×3000` initial elastic world boundary.
  - Automatically expands world coordinates (`worldBounds`) whenever objects are dragged or scaled within `220px` of any edge, or manually via the **"Expand Canvas (+)"** button.
  - Smooth cursor-centered wheel zoom (`15%` to `500%`), Hand Pan mode, Spacebar+Drag pan, Middle-click drag pan, and two-finger touch pan/pinch zoom.
- **5 Background Themes with Auto-Contrast Stroke Inversion (`js/core/state.js`, `js/canvas/custom-objects.js`):**
  - Themes: `daylight` (White), `sepia` (Warm Cream), `chalkboard` (Dark Slate), `greenboard` (Classroom Green), `blueprint` (Engineering Blue).
  - Objects with `autoContrast: true` automatically invert neutral dark/light strokes and text fills (`#1e293b` ↔ `#f8fafc`) when switching between light and dark board themes.
- **6 Dynamic Procedural Grids (`js/canvas/grid-renderer.js`):**
  - Synchronized HTML5 2D background canvas rendering `none`, `square`, `dot`, `ruled` (with margin line), `isometric`, and `music` (5-line staff) grids that transform accurately with `viewportTransform`.
- **Note 3 Press-and-Hold (300ms) Floating Object Context Menu (`js/ui/context-menu.js`):**
  - Holding pointer down for `300ms` on any canvas object (with animated radial hold ring), right-clicking, or clicking the floating EasiNote selection badge (`⋮`) opens the object action menu:
    - **Lock / Unlock (`omniLocked`)** — Prevents movement/scaling/rotation while remaining selectable via 300ms hold or right-click to unlock.
    - **Clone** — Duplicates object with `+28px, +28px` offset.
    - **Infinite Cloner (`infiniteCloner`)** — Displays an `∞` badge on the object; dragging spawns an immediate clone while leaving the source object stationary.
    - **Layering** — Bring to Front, Bring Forward, Send Backward, Send to Back.
    - **Flip** — Flip Horizontal (`flipX`), Flip Vertical (`flipY`).
    - **Auto-Contrast Toggle** — Toggle theme-aware stroke inversion on the object.
    - **Delete** — Removes object and records per-page undo history.
- **Minimap Radar (`js/ui/minimap.js`), Multi-Page Drawer (`js/ui/toolbar.js`), & QA Telemetry HUD (`js/ui/debug-hud.js`).**

### Phase 2 (Planned): Inking & Erasing Engine
- High-precision freehand Pen with velocity/pressure smoothing.
- Multiply-blend Chisel Highlighter.
- **Note 3 Disappearing Blinking Laser Ink:** Pulses 3 times upon `mouse:up`, fades out over `500ms`, marked with `disappearingInk: true` so it never pollutes `HistoryManager` or thumbnails.
- **Multi-Mode Eraser:** Point split-eraser, Whole-stroke eraser, Lasso-loop eraser, and Flat-Palm touch wipe.

### Phase 3 (Planned): Note 3 Shapes & Connectors Suite
- Straight Arrows (single, double, dashed, 15° angle-snapping), Curved 3-point Bezier Arrows, and Elbow Connectors.
- 2D Polygons with automatic right-angle square markers and vertex arc markers.
- **3D Geometric Solids:** Cube, Cylinder, Cone, Pyramid, and Sphere with automatic dashed hidden back-edges.

### Phase 4 (Planned): OpenBoard Zero-Dialog Autosave & File Library
- Real-time IndexedDB delta autosave via Dexie.js (zero modal confirmation dialogs).
- Hierarchical Course / Folder / Session Library Modal.
- Cross-Session Page Drag-and-Drop and Local Folder Sync via `File System Access API`.

### Phase 5 (Planned): Media, PDF, Recording & Desktop Projection
- Multi-page PDF import/export (`PDF.js` & `jsPDF`).
- Offline QR Code Note Sharing.
- Built-in Audio + Canvas Video Podcast Recorder (`MediaRecorder` API).
- Live Desktop Window Projection & Region Snipping (`navigator.mediaDevices.getDisplayMedia`).

---

## 3. Custom Fabric.js v5.3.0 Properties (`CUSTOM_FABRIC_PROPS`)
All Fabric objects created or serialized in OmniBoard include the following custom properties registered in `js/canvas/custom-objects.js`:
- `omniId` (`string`): UUID for deterministic tracking and delta sync.
- `omniType` (`string`): Semantic object type (`test-shape`, `callout`, `stamp`, `stroke`, `laser`, `solid-3d`, etc.).
- `omniLocked` (`boolean`): When `true`, movement, scaling, and rotation are disabled (`lockMovementX/Y`, `lockScalingX/Y`, `lockRotation`, `hasControls: false`), border is rendered in amber dashed style, and object can be unlocked via the 300ms hold menu.
- `infiniteCloner` (`boolean`): When `true`, dragging the object spawns a clone under the pointer while keeping the source template anchored at its original coordinates.
- `autoContrast` (`boolean`): When `true`, neutral dark/light strokes and text fills automatically invert when toggling between light (`daylight`, `sepia`) and dark (`chalkboard`, `greenboard`, `blueprint`) themes.
- `baseStrokeColor` (`string | null`): Original semantic stroke color before theme inversion.
- `baseFillColor` (`string | null`): Original semantic fill color before theme inversion.
- `disappearingInk` (`boolean`): When `true`, excluded from `HistoryManager` snapshots and page persistence.
- `createdAt` (`number`): Unix timestamp (`ms`).

---

## 4. Modular File Boundaries & Responsibility Matrix
| File Path | Responsibility | Allowed Imports |
| :--- | :--- | :--- |
| `js/main.js` | Global error toast trap, bootstrap sequence, keyboard shortcuts | All `core/`, `canvas/`, `ui/` modules |
| `js/core/state.js` | Reactive pub/sub state store, theme definitions, grid definitions, page metadata | None (Leaf module) |
| `js/core/history.js` | Per-page Undo/Redo JSON stacks, filters out `disappearingInk` | `custom-objects.js`, `state.js` |
| `js/canvas/custom-objects.js` | Fabric.js v5.3.0 prototype extensions, lock/cloner/auto-contrast helpers, test shape generator | `state.js` |
| `js/canvas/grid-renderer.js` | Procedural HTML5 2D background canvas for grids and page frames | `state.js` |
| `js/canvas/board-manager.js` | Fabric canvas lifecycle, pan/zoom, elastic bounds, 300ms hold detector, Infinite Cloner drag | `state.js`, `history.js`, `custom-objects.js`, `grid-renderer.js` |
| `js/ui/toolbar.js` | Top bar, Left multi-page drawer with live thumbnails, Bottom tool dock | `state.js`, `history.js` |
| `js/ui/context-menu.js` | Note 3 300ms press-and-hold floating menu + quick selection badge | `state.js`, `custom-objects.js` |
| `js/ui/minimap.js` | Bottom-right interactive viewport radar canvas | `state.js` |
| `js/ui/debug-hud.js` | Top-left QA telemetry overlay, FPS meter, state/error clipboard exporter | `state.js`, `history.js` |