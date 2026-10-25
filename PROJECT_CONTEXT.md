# OmniBoard PWA — Comprehensive Project Context & Architecture Documentation

> **File:** `PROJECT_CONTEXT.md`  
> **Repository/Project:** OmniBoard PWA (OmniDraw)  
> **Path:** `c:\Users\ESHA\Desktop\omnidraw - pwa`  
> **Last Updated:** October 2026  
> **Status:** Production-Ready PWA Implementation (Phases 1–4 Complete)

---

## 1. Executive Summary & Project Vision

**OmniBoard PWA** is a high-performance, offline-capable interactive whiteboard and classroom presentation Progressive Web App. It merges the document-centric elastic canvas architecture of **OpenBoard** with the specialized interactive classroom tools, gesture workflows, and precision vector inking of **EasiNote 3 (Seewo / Maxhub)**.

### Core Tenets
1. **Zero-Build ES6 Vanilla Architecture:** No Webpack/Vite/Rollup or transpilation required; uses standard ES6 modules running directly in modern Chromium, Gecko, and WebKit browsers.
2. **Pinned External Dependencies:** Loaded via pinned CDNs (`fabric.js v5.3.0` and `dexie.js v3.2.4`) and cached locally via Service Worker.
3. **Dual-Layer Persistence:** IndexedDB via Dexie with an automatic `localStorage` mirror for instantaneous, zero-dialog auto-saving and full offline readiness.
4. **Hardware Stylus Precision:** Sub-pixel pointer tracking, real-time pressure curve modeling (`PointerEvent.pressure`), and zero-artifact geometry pipelines.
5. **Teacher-Centric Classroom Ergonomics:** Floating movable/lockable bottom dock with dual orientation (horizontal/vertical), 400ms press-and-hold contextual menus, radar minimap, and multi-page document navigation.

---

## 2. Directory Structure & File Inventory

```
c:\Users\ESHA\Desktop\omnidraw - pwa\
│
├── index.html                  # Main application shell, DOM elements, dialogs, overlays, HUD
├── manifest.json               # PWA Web App Manifest (standalone, icons, metadata)
├── sw.js                       # Service Worker (Network-First caching, offline fallback)
├── vendor/
│   ├── fabric.min.js           # Pinned Fabric.js v5.3.0 (local offline-first copy)
│   └── dexie.min.js            # Pinned Dexie.js v3.2.4 (local offline-first copy)
├── PROJECT_CONTEXT.md          # Complete project architectural documentation (this document)
│
├── css/
│   └── styles.css              # Unified responsive design system, dark/light themes, docking layouts
│
└── js/
    ├── main.js                 # Global bootstrapping, Visual QA Error Trap, keyboard shortcut router
    │
    ├── core/
    │   ├── state.js            # Leaf module: Reactive Pub/Sub State Store, themes, constants
    │   └── history.js          # 100-step per-page isolated Undo/Redo stack manager
    │
    ├── canvas/
    │   ├── board-manager.js    # Fabric canvas controller, zoom/pan, elastic world bounds, anchor manager
    │   ├── custom-objects.js   # Custom Fabric properties, 2D/3D shape generators, arrow builders
    │   └── grid-renderer.js    # Procedural 2D HTML5 background grid renderer (6 patterns, 3 scales)
    │
    ├── inking/
    │   ├── ink-engine.js       # Precision freehand inking (Ballpoint, Brush Pen, Calligraphy, Eraser)
    │   └── laser-ink.js        # Note 3 disappearing blinking laser beam engine
    │
    └── ui/
        ├── toolbar.js          # Top bar, pages sidebar, movable dock, popovers, file library modal
        ├── context-menu.js     # Note 3 400ms press-and-hold & right-click floating object menu
        ├── minimap.js          # Interactive radar minimap with draggable viewport rect
        └── debug-hud.js        # Top-left QA Telemetry HUD & synthetic error injection
```

---

## 3. Dependency & Responsibility Matrix

To prevent circular dependencies and state desynchronization, the project adheres to a strict hierarchical dependency graph:

```
                  ┌──────────────────────┐
                  │      index.html      │
                  └──────────┬───────────┘
                             │
                      ┌──────▼──────┐
                      │   main.js   │
                      └──────┬──────┘
         ┌───────────────────┼───────────────────┐
         │                   │                   │
  ┌──────▼──────┐     ┌──────▼──────┐     ┌──────▼──────┐
  │  ui/*.js    │     │ board-mgr.js│     │ ink-engine  │
  └──────┬──────┘     └──────┬──────┘     └──────┬──────┘
         │                   │                   │
         └─────────────┬─────┴───────────────────┘
                       │
              ┌────────▼────────┐
              │custom-objects.js│
              └────────┬────────┘
                       │
              ┌────────▼────────┐
              │   history.js    │
              └────────┬────────┘
                       │
              ┌────────▼────────┐
              │    state.js     │  (LEAF MODULE: Zero internal imports)
              └─────────────────┘
```

### Module Responsibilities

| Module | Classification | Primary Responsibilities | Allowed Imports |
| :--- | :--- | :--- | :--- |
| `js/core/state.js` | **Leaf Module** | Single source of truth. Reactive pub/sub store, board themes, UI chrome themes, grid modes, swatches, auto-contrast calculator. | None |
| `js/core/history.js` | Core Service | Manages 100 undo/redo snapshots per page. Clean canvas serialization excluding `disappearingInk` objects. | `state.js`, `custom-objects.js` |
| `js/canvas/grid-renderer.js` | Canvas Layer | Procedural HTML5 2D canvas drawing 6 grid types, grid size scaling, 1920×1080 standard reference frame, and elastic boundary border. | `state.js` |
| `js/canvas/custom-objects.js` | Geometry Core | Defines custom Fabric properties (`omniId`, `omniType`, `omniLocked`, `infiniteCloner`, etc.), builds 2D polygons, 3D solids, and anchor-controlled arrows. | `state.js` |
| `js/canvas/board-manager.js` | Orchestrator | Fabric.js canvas wrapper, viewport transform (zoom/pan), elastic boundary expansion (+900px), screen-space overlay for interactive anchor handles, Dexie + localStorage persistence. | `state.js`, `history.js`, `custom-objects.js`, `grid-renderer.js`, `ink-engine.js` |
| `js/inking/ink-engine.js` | Inking Engine | Vector pen generation (Ballpoint, Brush Pen, Calligraphy nib), 4-mode eraser (Whole stroke, Point split, Lasso loop, Palm wipe), zero-shift `setPositionByOrigin` alignment. | `state.js`, `custom-objects.js` |
| `js/inking/laser-ink.js` | Presentation | Temporary high-visibility laser pointer: 3-layer neon beam, 3 pulses at 200ms period + 500ms fadeout, non-polluting to history/export. | `state.js`, `custom-objects.js` |
| `js/ui/toolbar.js` | UI Controller | Controls top bar, pages sidebar, movable/lockable bottom dock, tool popover palettes, theme pickers, and OpenBoard file library modal. | `state.js`, `history.js` |
| `js/ui/context-menu.js` | UI Overlay | Handles 400ms long-press or right-click object operations: Lock, Clone, Infinite Cloner, Auto-Contrast, Fixed Stroke Width, Layer reordering, Flipping, Deletion. | `state.js` |
| `js/ui/minimap.js` | UI Widget | Renders the radar minimap representing world space, drawn objects, and viewport rectangle. Supports click/drag pan navigation. | `state.js` |
| `js/ui/debug-hud.js` | Telemetry & QA | Displays live FPS, active tool, zoom/pan coordinates, world bounds, object count, undo/redo stack depth, selection attributes, and state/error JSON export. | `state.js`, `history.js` |
| `js/main.js` | Bootstrap | Application entry point. Installs Visual QA Error Trap banner, registers keyboard shortcuts, registers service worker, wires components together. | All `core/`, `canvas/`, `inking/`, `ui/` |

---

## 4. Key Architectural Features & Implementations

### 4.1. Anchor-Controlled Arrows (Zero Rectangular Selection Box)
* **Problem Solved:** Traditional vector arrows in bounding boxes present confusing 8-corner scale handles that distort arrowheads and angles when stretched.
* **Implementation:**
  - Arrow types (`arrow`, `curved-arrow`, `elbow-arrow`) are set with `hasBorders: false`, `hasControls: false`, and `perPixelTargetFind: true`.
  - When selected, `board-manager.js` draws custom interactive circular handles on the `overlay-canvas`:
    - **Tail Handle (`x1, y1`):** White circle with royal blue border. Repositions the arrow tail while the head remains pinned.
    - **Head Handle (`x2, y2`):** Sky-blue circle with white border. Pulling this rotates and extends the arrow body, using the Tail as the origin.
    - **Middle Curviness / Bend Handle (`cx, cy`):** Amber circular handle for Curved Bezier arrows (shifting the quadratic control point) and Elbow Connectors (shifting the orthogonal bend step).
  - Dragging the arrow shaft translates the entire arrow and all associated anchor coordinates synchronously.
  - Supports **6 Arrowhead styles**: `▲ Solid Triangle`, `➤ Stealth Dart`, `〉Open V`, `⇄ Double-Headed`, `● Circle Anchor`, and `◆ Diamond Rhombus`.

### 4.2. Categorized 2D Polygons & 3D Solids
* **Separated Tool Palettes:** Dedicated popovers for 2D vs 3D shapes.
* **2D Geometry:**
  - `right-triangle`: Includes an authentic right-angle corner square (`∟`) and opposite vertex angle arc.
  - `iso-triangle`, `rectangle`, `circle`, `pentagon`, `hexagon`.
* **3D Solids:**
  - `cube`: Perspective oblique cube with isometric face and dashed hidden back-edges.
  - `cylinder`: Top and bottom ellipses with dashed hidden lower rear curve.
  - `cone`: Circular base with dashed rear curve and apex lines.
  - `pyramid`: Quadrilateral base with dashed hidden back edges meeting at top apex.
  - `sphere`: Circular outline with equatorial dashed back-ellipse and solid front-ellipse.
* **Fixed vs Scaled Stroke Width (`fixedStrokeWidth`):**
  - **Fixed Width (Default):** Scaling or extending shapes preserves exact stroke thickness (e.g., maintaining a crisp 4px stroke regardless of resize).
  - **Scale Width:** Stroke scales proportionally with bounding dimensions.
  - Toggleable per-object via context menu and globally in tool options.

### 4.3. High-Fidelity Vector Inking Engine
* **Zero Ribbon / Bowtie Artifacts:**
  - **Ballpoint:** Centerline Quadratic Bezier paths using native browser 2D rasterization (`fill: null, stroke: color`). Guaranteed zero self-intersection webs.
  - **Brush Pen / Fountain:** Paired-rib outline generator. Normals `(nx, ny)` are smoothed with angle dot-product gating (`dot >= 0.2`) to prevent ribbon flipping. Start and end caps clamp to `[0.5, strokeWidth]` to eliminate giant end semicircles.
  - **Calligraphy:** 45° angled italic nib rendering variable ribbon width based on drawing angle.
  - **Chisel Marker (Highlighter):** Semi-transparent (42% opacity) multiply-blend marker stroke.
* **Zero-Shift Fabric.js Path Alignment:**
  - Uses `fabricObj.setPositionByOrigin(new fabric.Point(fabricObj.pathOffset.x, fabricObj.pathOffset.y), 'center', 'center')` on commit to eliminate pen-up jumps and drift.

### 4.4. 4-Mode Vector Eraser
1. **Whole Stroke (`stroke`):** Removes any vector stroke or object intersecting the eraser radius.
2. **Point Split (`split`):** Carves into existing strokes, splitting them into clean surviving sub-paths with sub-segment 2px precision. Surviving segments maintain their line profile without distortion.
3. **Lasso Loop (`lasso`):** Closed freehand boundary selection that removes all objects fully or partially enclosed upon loop closure.
4. **Palm Wipe (`palm`):** Broad radius eraser mimicking palm gestures on interactive displays.

### 4.5. Disappearing Blinking Laser Ink (`laser`)
- High-visibility presentation tool (`L` key).
- Renders 3 stacked layers (wide glow halo, vivid neon beam, white-hot core).
- Automatically executes 3 distinct pulses (200ms period, dimming to 30%) followed by a smooth 500ms fadeout.
- Strictly isolated with `disappearingInk: true`: never added to Undo/Redo stacks, minimap, or exported JSON files.

### 4.6. Note 3 Press-and-Hold (400ms) Context Menu
- Triggered by holding an object for 400ms (within 8px movement tolerance) or right-clicking.
- Features:
  - **Lock / Unlock (`omniLocked`):** Disables drag, resize, rotate, and deletion until unlocked.
  - **Clone (`Ctrl+D`):** Instant duplicate with an offset.
  - **Infinite Cloner:** Dragging a stamped object leaves the original in place and spawns a new clone under the pointer.
  - **Auto-Contrast Toggle (◑):** Automatically recalculates stroke/fill contrast between dark/light board themes.
  - **Fixed / Scale Stroke Width Toggle.**
  - **Z-Index Layer Shifting:** Bring to Front, Bring Forward, Send Backward, Send to Bottom.
  - **Flip:** Horizontal and Vertical reflections.
  - **Delete (`Del` / `Backspace`).**

### 4.7. Procedural Grids & Elastic World Expansion
- **6 Procedural Grids:** None, Square Grid, Dot Matrix, Ruled Paper (with red margin guide), Isometric Grid, Music Staff.
- **Grid Spacing Scales:** 25px (Fine), 50px (Standard), 100px (Wide).
- **Elastic World Bounds:** Default 3120×2080px with a 1920×1080 standard reference frame.
- **Dynamic Boundary Growth:** Expands automatically by +900px when dragging objects near borders (220px margin) or manually via the "Expand Canvas (+)" top bar pill.

### 4.8. Multi-Page Document Model & Persistence
- **OpenBoard Document Structure:** Pages array where each page encapsulates:
  - Independent Fabric JSON object tree.
  - Dedicated 100-step Undo/Redo stack.
  - Individual theme, background color, and grid settings.
  - Viewport zoom, pan coordinates, and world bounds.
  - Real-time rendered raster thumbnail for the sidebar.
- **Dual Persistence Architecture:**
  - **Primary:** IndexedDB via Dexie (`OmniBoardDB`).
  - **Mirror:** `localStorage` fallback mirror (`omniboard_files_backup_v3`).
  - Automatic zero-dialog saving on mutations.
  - Full `.omniboard.json` file export and import.

### 4.9. Ergonomic Floating Bottom Dock
- **Movable & Drag-Lockable:** Unlocking (🔓) enables free positioning anywhere on the screen.
- **Dual Orientation:** Toggles between traditional horizontal bottom bar and longitudinal vertical portrait dock (`O` key).
- **Collapsible:** Collapses into a minimal pill (`▼`) to maximize drawing area.

### 4.10. Built-in QA Telemetry HUD & Visual Error Trap
- **Top-Left Telemetry HUD (`D` key):** Displays live 60 FPS counter, active tool, zoom %, pan coordinates, world dimensions, page/object stats, undo/redo depth, selected object details, and hold-menu status.
- **Zero-DevTools Visual QA Error Trap:** Intercepts `window.onerror` and `window.onunhandledrejection`, displaying a red diagnostic banner on the page with a one-click button to copy complete state and stack traces to clipboard.

---

## 5. Keyboard Shortcuts Reference Table

| Key | Action | Description |
| :--- | :--- | :--- |
| `V` | **Select Tool** | Enters selection and transformation mode. |
| `H` / `Spacebar (Hold)` | **Pan Tool** | Panning mode for moving around the canvas. |
| `P` | **Stylus Pen** | Activates pen; repeated presses cycle Ballpoint → Brush Pen → Calligraphy. |
| `M` | **Chisel Marker** | Selects semi-transparent multiply highlighter. |
| `L` | **Laser Pointer** | Disappearing blinking laser ink. |
| `E` | **Eraser Tool** | Multi-mode vector eraser. |
| `A` | **Arrows Tool** | Anchor-controlled straight, curved, and elbow arrows. |
| `S` | **Shapes Tool** | Categorized 2D polygons and 3D solids. |
| `Ctrl + Z` | **Undo** | Reverts previous action on the current page (up to 100 steps). |
| `Ctrl + Y` / `Ctrl + Shift + Z` | **Redo** | Re-applies undone action. |
| `Ctrl + D` | **Clone** | Duplicates selected object(s). |
| `Ctrl + 0` | **Reset Zoom** | Sets canvas zoom level to exactly 100%. |
| `Delete` / `Backspace` | **Delete** | Removes selected canvas object(s). |
| `PageUp` | **Previous Page** | Switches to previous document page. |
| `PageDown` | **Next Page** | Switches to next document page. |
| `F9` | **Present Mode** | Full-screen presentation mode (hides all UI while keeping active tool). |
| `O` | **Dock Orientation** | Toggles bottom dock between Horizontal and Vertical layouts. |
| `R` | **Radar Minimap** | Toggles radar minimap visibility (plain `R` only; browser shortcuts like `Ctrl+Shift+R` and `Ctrl+R` are protected). |
| `D` | **QA Telemetry HUD** | Toggles diagnostic HUD. |
| `Escape` | **Deselect / Exit** | Deselects active objects, closes menus, or exits presentation mode. |

---

## 6. Color Themes & Palette System

### Board Background Themes
1. **Daylight White (`daylight`):** `#f8fafc` background, slate grid lines, light theme.
2. **Pure Black (`pureblack`):** `#000000` pitch black, high-contrast white/cyan grid, dark theme.
3. **Chalkboard Slate (`chalkboard`):** `#1e293b` deep slate gray, soft white grid lines, dark theme.
4. **Classroom Green (`greenboard`):** `#143628` traditional chalkboard dark green, amber guides, dark theme.
5. **Engineering Blue (`blueprint`):** `#0f294a` blueprint navy blue, sky cyan grid lines, dark theme.
6. **Custom Color (`custom`):** User-selected hex color via native color input with automatic dark/light detection.

### Auto-Contrast Engine (`AUTO` Swatch / `◑`)
- When set to `AUTO`, objects automatically invert between `#1e293b` (Neutral Dark Slate) and `#f8fafc` (Neutral Light Chalk) when switching between light and dark board themes.
- Per-object override available in the 400ms context menu.

---

## 7. Data Models & File Format Specifications

### Custom Fabric Object Schema
All Fabric objects serialized by OmniBoard include custom metadata:
```typescript
interface OmniFabricObjectMetadata {
  omniId: string;              // Unique identifier (e.g., 'omni_1729900000_abc123')
  omniType: string;            // 'pen-stroke' | 'shape-2d' | 'shape-3d' | 'shape-arrow' | 'shape-curved-arrow' | etc.
  brushType?: string;          // 'ballpoint' | 'fountain' | 'calligraphy' | 'marker'
  omniLocked: boolean;         // Prevents selection/transformation when true
  infiniteCloner: boolean;     // Spawns duplicates on drag
  autoContrast: boolean;       // Dynamically recalculates color based on board theme
  fixedStrokeWidth: boolean;   // Maintains absolute pixel width during scale/extend
  baseStrokeColor: string;     // Original hex color prior to auto-contrast adjustments
  baseFillColor: string;       // Original fill hex
  disappearingInk: boolean;    // Flag for temporary laser strokes (excluded from persistence)
  createdAt: number;           // Epoch timestamp
  shapeMeta?: {
    shapeType: string;         // 'right-triangle' | 'cube' | 'arrow' | etc.
    shapeCat: '2d' | '3d';
    x1?: number; y1?: number;  // Anchor tail coordinates
    x2?: number; y2?: number;  // Anchor head coordinates
    cx?: number; cy?: number;  // Curviness / middle bend point
    [key: string]: any;
  };
}
```

### Export File Format (`.omniboard.json`)
```json
{
  "version": "3.0.0",
  "appName": "OmniBoard PWA",
  "exportedAt": "2026-10-26T02:00:00.000Z",
  "activeFile": {
    "id": "file_stem_101",
    "title": "Geometry & Mechanics Board",
    "courseFolder": "STEM Classroom"
  },
  "pages": [
    {
      "id": "page_1729900000_xyz",
      "name": "Page 1",
      "theme": "daylight",
      "customBgColor": "#1e1b4b",
      "grid": "square",
      "gridSize": 50,
      "worldBounds": { "minX": -600, "minY": -500, "maxX": 2520, "maxY": 1580 },
      "viewportTransform": [1, 0, 0, 1, 47, 62],
      "fabricJSON": { /* Clean Fabric.js v5.3.0 serialized object tree */ }
    }
  ]
}
```

---

## 8. Verification & QA Status

The application has been thoroughly tested across the following operational verification gates:
- [x] **Zero DevTools Dependency:** Visual QA error catcher catches uncaught exceptions and unhandled promise rejections, displaying an on-screen dialog with instant JSON copy.
- [x] **No Ghost Laser Inks:** Laser strokes fade completely and leave zero residue in undo stacks, page thumbnails, or file exports.
- [x] **Distortion-Free Eraser Splitting:** Splitting complex brush strokes maintains line widths and curves without ribboning or warping.
- [x] **Reliable Arrows:** Arrow selection shows interactive circular anchors without rectangular bounding box handles. Head handle dragging extends and rotates arrow cleanly.
- [x] **State Persistence:** IndexedDB + LocalStorage auto-restore restores drawn objects, themes, and page positions upon browser refresh.
- [x] **Clean PWA Installation:** Passes standard PWA manifest criteria, works offline with Service Worker caching.
