# 🎨 OmniBoard / OmniDraw — Complete Capabilities & Architecture Documentation

> **OmniBoard (OmniDraw)** is a high-performance, offline-capable Interactive Whiteboard Progressive Web App (PWA) designed specifically for STEM educators, lecturers, and students. It blends the best classroom teaching workflows of **OpenBoard** and **EasiNote 3** with modern web technologies: multi-page documents, true-vector PDF export, real-time peer-to-peer WebRTC collaboration, an authentic Casio fx-CG50 scientific calculator, MS-Word-style on-canvas formula ribbons, Miro-style mind mapping, 3D parametric geometry, and physical construction instruments.

---

## 📑 Table of Contents

1. [Executive Summary & Technical Stack](#1-executive-summary--technical-stack)
2. [Application Architecture & Initialization Flow](#2-application-architecture--initialization-flow)
3. [Core Canvas Engine & Multi-Page Document Model](#3-core-canvas-engine--multi-page-document-model)
4. [Inking & Digital Stylus Engine](#4-inking--digital-stylus-engine)
5. [Hardware Stylus, Pressure & 3-Layer Palm Rejection](#5-hardware-stylus-pressure--3-layer-palm-rejection)
6. [Geometric Construction Toolkit (Ruler, Protractor, 3-Zone Compass)](#6-geometric-construction-toolkit)
7. [Parametric Shapes, Categorized 2D/3D & Smart Arrows](#7-parametric-shapes-categorized-2d3d--smart-arrows)
8. [Interactive Cartesian Graph & Built-In Equation Plotter](#8-interactive-cartesian-graph--built-in-equation-plotter)
9. [Interactive Dynamic Tables](#9-interactive-dynamic-tables)
10. [On-Canvas LaTeX Math Editor (`Alt+=`) & Academic Typography](#10-on-canvas-latex-math-editor-alt--academic-typography)
11. [Ribbon-Style Chemical Formula, Reaction & Skeletal Studio](#11-ribbon-style-chemical-formula-reaction--skeletal-studio)
12. [Multi-Tier STEM Formula Vault (SSC / HSC / Bachelor's)](#12-multi-tier-stem-formula-vault)
13. [Atomic & Orbital Dissection Studio (Aufbau, Bohr & Hybrid Orbitals)](#13-atomic--orbital-dissection-studio)
14. [Authentic Casio fx-CG50 PRIZM Graphing & Scientific Calculator](#14-authentic-casio-fx-cg50-prizm-calculator)
15. [3D Model Viewer, Parametric Spatial Lab & 3D Equation Plotter](#15-3d-model-viewer-parametric-spatial-lab--3d-equation-plotter)
16. [Miro-Style Interactive Mind Map & Tree Builder](#16-miro-style-interactive-mind-map--tree-builder)
17. [STEM Sticky Notes & Fast Text System](#17-stem-sticky-notes--fast-text-system)
18. [Borderless Live Camera Feed & Local Video/Media Player](#18-borderless-live-camera-feed--local-videomedia-player)
19. [Zero-Reload Web & YouTube Embeds with Draw-Over Mode](#19-zero-reload-web--youtube-embeds-with-draw-over-mode)
20. [True-Vector Multi-Page PDF Import & Hybrid Export](#20-true-vector-multi-page-pdf-import--hybrid-export)
21. [Real-Time WebRTC Collaboration & "Podcast Mode" Screencaster](#21-real-time-webrtc-collaboration--podcast-mode-screencaster)
22. [No-Code Visual Theme, Layout & Figma Tokens Studio](#22-no-code-visual-theme-layout--figma-tokens-studio)
23. [Mobile & Touch Performance Optimizations](#23-mobile--touch-performance-optimizations)
24. [Zoom, Viewport & Radar Minimap Navigation](#24-zoom-viewport--radar-minimap-navigation)
25. [Zero-Dialog Autosave & Course File Library (`.omniboard.json`)](#25-zero-dialog-autosave--course-file-library)
26. [Physics Motion & Simulation Lab (`F6`)](#26-physics-motion--simulation-lab)
27. [Global Visual QA Error Trap & Telemetry HUD](#27-global-visual-qa-error-trap--telemetry-hud)
28. [Complete Keyboard Shortcuts & Touch Gestures Reference](#28-complete-keyboard-shortcuts--touch-gestures-reference)
29. [Repository Directory & File Map](#29-repository-directory--file-map)

---

## 1. Executive Summary & Technical Stack

OmniBoard is engineered to execute entirely client-side within the browser without requiring a backend runtime server. All persistent data is managed via browser-native **IndexedDB (via Dexie.js 3.2.4)** and **LocalStorage**.

### Core Technology Stack:
- **Base Framework:** Vanilla Modern JavaScript (ES6+ Modules), zero build step or bundler needed.
- **Canvas Rendering Engine:** [Fabric.js v5.3.0](https://fabricjs.com/) (pinned CDN in `index.html`).
- **Database / Storage:** [Dexie.js v3.2.4](https://dexie.org/) for IndexedDB multi-megabyte document persistence and session storage.
- **Math & Chemistry Rendering:**
  - [MathLive v0.98.6](https://cortexjs.io/mathlive/) for on-canvas WYSIWYG LaTeX math field editing.
  - [MathJax v3](https://www.mathjax.org/) for high-precision TeX-to-SVG vector conversion.
- **PDF Vector Engine:**
  - [PDF.js v3.11.174](https://mozilla.github.io/pdf.js/) for multi-page PDF document parsing.
  - [pdf-lib v1.17.1](https://pdf-lib.js.org/) for true-vector stream preservation and PDF page merging.
  - [jsPDF v2.5.1](https://github.com/parallax/jsPDF) & [svg2pdf.js v2.2.4](https://github.com/yWorks/svg2pdf.js) for vector PDF compilation.
- **3D Graphics Engine:**
  - [Three.js v0.128.0](https://threejs.org/) with OrbitControls, GLTFLoader, DRACOLoader, OBJLoader, STLLoader, and GLTFExporter.
- **Networking / Collaboration:**
  - [PeerJS v1.5.4](https://peerjs.com/) for zero-server WebRTC Peer-to-Peer data streaming and classroom synchronization.
- **Audio / Media:**
  - Browser-native `MediaRecorder` API and `getDisplayMedia` for 60fps canvas + microphone "Podcast Mode" screencasting.
  - Browser-native `navigator.mediaDevices.getUserMedia` for multi-source live document and camera feeds.

---

## 2. Application Architecture & Initialization Flow

OmniBoard uses an event-driven pub/sub architecture built around a central store and sequential plugin registry.

```
index.html
  │
  └── js/main.js (Bootstrap Entry Point)
        │
        ├── 1. installVisualQAErrorTrap()
        ├── 2. new BoardManager()  ───────┬─> fabric.Canvas (#board-canvas)
        │                                  ├─> 2D Grid Canvas (#grid-canvas)
        │                                  └─> 2D Wet Overlay (#overlay-canvas)
        ├── 3. new ContextMenu()   ───────┬─> 400ms Press-and-Hold / Right-Click Menu
        ├── 4. new ToolbarController() ───┬─> Draggable Dock & Consolidated Top Bar
        ├── 5. new MinimapRadar()  ───────┬─> Interactive Radar Viewport
        ├── 6. new DebugHud()      ───────┬─> Live QA Telemetry Monitor
        ├── 7. registerKeyboardShortcuts()
        ├── 8. registerServiceWorker()
        ├── 9. runStartupIntegrityCheck()
        │
        └── 10. Sequential Plugin Loader (19 modules in js/features/):
              ├── latex-math-and-fonts.js
              ├── zoom-magnifier.js
              ├── web-youtube-embeds.js
              ├── pdf-import-export.js
              ├── vector-ui-and-menus.js (builds SVG icons & "+ More" tray)
              ├── chemical-equations.js
              ├── local-media-drop.js
              ├── mindmap-flowchart.js
              ├── sticky-notes-and-textbar.js
              ├── model-3d-viewer.js
              ├── geometry-tools.js
              ├── shortcuts-and-touch-ux.js
              ├── scientific-calculator.js
              ├── palm-and-stylus-guard.js
              ├── collab-podcast-and-recovery.js
              ├── stem-formula-vault.js
              ├── atomic-orbital-studio.js
              ├── mobile-performance.js
              └── theme-and-layout-studio.js
```

### Global Namespace (`window.__OMNIBOARD__`)
The bootstrapper exposes a central registry on `window.__OMNIBOARD__` containing:
- `store`: Reactive state container with `.getState()`, `.setState(patch, topic)`, `.on(topic, fn)`.
- `historyManager`: Multi-page 100-step undo/redo stack manager.
- `boardManager`: Central canvas and document coordinator.
- `toolbar`: Top-bar and draggable floating dock controller.
- `contextMenu`: Object-level press-and-hold contextual actions controller.
- `minimap`: Radar canvas navigator.
- `debugHud`: Diagnostic telemetry instance.
- `showStatusToast(message, durationMs)`: Global non-intrusive notification pill.
- `registerFeature(name, initFn)` & `loadFeaturePlugin(name, modulePath)`.

---

## 3. Core Canvas Engine & Multi-Page Document Model

The canvas engine (`js/canvas/board-manager.js`, 122KB) manages three coordinated HTML5 canvas layers:
1. `#grid-canvas`: Background layer rendering procedural grids, theme fills, 1080p reference frames, and world bounds.
2. `#board-canvas`: Main interactive Fabric.js canvas layer hosting all persistent drawing strokes, vectors, shapes, text, formulas, and media.
3. `#overlay-canvas`: Zero-latency top layer rendering live wet ink, predicted stylus splines, arrow anchor handles, graph axis controls, and selection badges.

### Multi-Page Document Capabilities
- **Document Model:** Files consist of an ordered collection of pages (`page_id`, `name`, `theme`, `grid`, `gridSize`, `gridThickness`, `fabricJSON`, `thumbnail`, `worldBounds`, `viewportTransform`).
- **Sidebar Drawer (`#page-drawer`):**
  - Displays thumbnail previews of all pages.
  - Add new page (`Alt+N` or `Ctrl+N`).
  - Switch pages (`PageUp`, `PageDown` or click).
  - Pointer-based drag-and-drop page reordering with edge auto-scrolling.
  - Duplicate page and delete page.
  - Page ratio counter badge (`1 / N`).
- **Elastic World Bounds & Viewport:**
  - Built-in 1920×1080 standard reference frame (`fitReferenceFrame()`).
  - Elastic world bounds that expand automatically when objects are dragged or drawn past the perimeter.
  - Manual canvas expansion button (`expandCanvasManually()`).
- **100-Step Per-Page Undo/Redo (`js/core/history.js`):**
  - Dedicated stack per page.
  - Snapshots serialized to clean Fabric JSON.
  - Strictly ignores and excludes temporary laser ink (`disappearingInk: true`) so laser beams never corrupt undo history.
- **Selection & Manipulation Operations:**
  - Select, translate, scale (8 handles), rotate.
  - Group (`Ctrl+G`) / Ungroup (`Ctrl+Shift+G`).
  - Clone / Duplicate (`Ctrl+D`).
  - Cut, Copy, Paste (`Ctrl+C`, `Ctrl+X`, `Ctrl+V`).
  - Layer reordering (Bring Forward, Send Backward, Bring to Front, Send to Back).
  - Horizontal & Vertical flip.
  - Object locking (`ctx-btn-lock`): freezes object position and transform.
  - **Infinite Cloner Mode (`ctx-btn-cloner`):** Transforms any object or shape into an infinite dispenser — clicking and dragging the object leaves the original in place and spawns a new duplicate under the cursor!
  - **Fixed vs. Scaled Stroke Width (`ctx-btn-fixed-width`):** When enabled, resizing a shape preserves its exact stroke thickness instead of stretching lines.
  - **Auto-Contrast Adaptation:** Neutral dark and light inks automatically invert when switching between daylight and chalkboard themes.

---

## 4. Inking & Digital Stylus Engine

The inking subsystem (`js/inking/ink-engine.js`, 95KB) provides pressure-sensitive drawing with hardware-accelerated wet ink rendering.

### Brush Types:
1. **Ballpoint Pen (`ballpoint`):** Crisp, velocity-smoothed centerline stroke with natural pressure modulation.
2. **Fountain Pen (`fountain`):** Dynamic width variance based on angle of attack and stylus pressure.
3. **Chisel Calligraphy Pen (`calligraphy`):** Fixed-angle chisel tip that generates ribbon polygons (`computeVariableWidthRibbonRing`) producing thick down-strokes and thin cross-strokes.
4. **Chisel Marker / Highlighter (`highlighter`):** Semi-transparent wide stroke (default 26px width, 0.42 opacity) rendered with `multiply` blend mode so text and lines underneath remain legible.

### Multi-Mode Vector Eraser (`eraser`):
- **Stroke Eraser (`stroke`):** Touches any vector stroke or object to erase the entire object instantly.
- **Split Eraser (`split`):** Uses capsule-segment intersection mathematics (`doesCapsuleHitObjectPrecise`) to cut vector paths into two distinct independent sub-paths at the point of contact.
- **Lasso Eraser (`lasso`):** Draw a freehand boundary to delete all objects enclosed within it.
- **Palm Eraser (`palm`):** Large-radius contact eraser activated automatically when a broad touch or palm contact is detected.

### Disappearing Blinking Laser Ink (`js/inking/laser-ink.js`):
- Activated via `L` key or toolbar button.
- Live drawing renders on top canvas at 60fps with zero object churn.
- On pen release, commits 3 stacked Fabric.js layers:
  1. Soft outer colored halo.
  2. Colored beam with outer glow.
  3. White-hot neon core tint (`mixWithWhite()`).
- **Animation Sequence:** Pulses/blinks 3 times (200ms per period) at dimming levels, then smoothly fades out over 500ms and self-destructs.
- Never saved to undo/redo stacks, project JSON, minimap, or thumbnails.

### Spline Subdivision & Fast-Path Inking:
- Employs Catmull-Rom spline interpolation to subdivide raw pointer events into smooth curves.
- Bakes incremental wet-ink segments to an overlay canvas during drag, converting to a single permanent `fabric.Path` on pointer release to eliminate frame drops.

---

## 5. Hardware Stylus, Pressure & 3-Layer Palm Rejection

The stylus protection layer (`js/features/palm-and-stylus-guard.js`, 16KB) provides enterprise-grade input discrimination:

### 3-Layer Palm Rejection System:
1. **Temporal Lockout:** Blocks all capacitive touch contacts while a stylus is active, maintaining a 650ms lockout window after the pen lifts.
2. **Contact Patch Geometry Filter:** Rejects any touch whose contact width/height exceeds 26px or whose contact area exceeds 580px², immediately identifying resting palms or wrists.
3. **Spatial Exclusion Zone:** For 1500ms following pen activity, suppresses all touch events within a 280px radius of the last recorded pen coordinates.

### Pressure & Tilt Dynamics:
- Captures native `e.pressure` (0.0 to 1.0) and `e.tiltX`/`e.tiltY`.
- Modulates stroke width via a non-linear gamma curve:
  $$\text{pressureFactor} = 0.35 + 1.15 \cdot p^{0.85}$$
- Automatically switches tools when a hardware stylus is detected (e.g. flips from Hand Pan to Pen, or switches to Eraser when the stylus barrel eraser button is pressed).
- On-screen telemetry HUD reports live pen pressure percentage and palm rejection counts.

---

## 6. Geometric Construction Toolkit

Implemented in `js/features/geometry-tools.js` (60KB), this module injects authentic classroom drawing instruments onto the canvas.

```
       ┌────────────────────────────────────────────────────────┐
       │   RULER: Dual-end rotation handles + mm/cm graduation   │
       │   Pen snaps to straightedge to draw perfect lines      │
       └────────────────────────────────────────────────────────┘

       ┌────────────────────────────────────────────────────────┐
       │   PROTRACTOR: Semicircular 0°-180° dual-scale          │
       │   Origin crosshair + angle-ray & rim-arc snapping      │
       └────────────────────────────────────────────────────────┘

       ┌────────────────────────────────────────────────────────┐
       │   COMPASS (3-Zone Interactive):                        │
       │   [Zone 1: Needle] Drag & auto-snap to intersections   │
       │   [Zone 2: Pencil] Drag to adjust radius R             │
       │   [Zone 3: Head]   Rotate to draw vector ink arc       │
       └────────────────────────────────────────────────────────┘
```

1. **Classroom Ruler:**
   - On-canvas straightedge rendered with real millimeter and centimeter graduation marks.
   - Dual-end interactive rotation handles.
   - **Edge Snapping:** When the pen draws within proximity of the ruler edge, the stroke locks to the straightedge, generating mathematically straight vector lines.
2. **Dual-Scale Protractor:**
   - Semicircular 0° to 180° transparent protractor with inner and outer degree scales.
   - Center origin crosshair for angle placement.
   - Ray-snapping locks drawn lines to standard angular increments (15°, 30°, 45°, 60°, 90°, etc.).
3. **3-Zone Construction Compass:**
   - **Zone 1 (Needle Point):** Drag to position the center; automatically detects and snaps to intersections of lines, shapes, and previously drawn compass arcs using segment-to-segment intersection formulas.
   - **Zone 2 (Pencil / Lead Leg):** Drag outward/inward to adjust the compass radius $R$.
   - **Zone 3 (Knurled Top Head):** Drag around the needle to sweep the compass and generate a vector circular arc directly on the board.

---

## 7. Parametric Shapes, Categorized 2D/3D & Smart Arrows

Defined in `js/canvas/custom-objects.js`:

### 2D Geometric Shapes:
- **Right-Angle Triangle:** Automatically renders perpendicular right-angle symbol.
- **Isosceles Triangle:** Equal-side markers.
- **Rectangle / Square:** Adjustable corner radius.
- **Circle / Ellipse:** Perfect aspect locking.
- **Regular Pentagon & Hexagon:** Mathematically computed equal-length sides.
- **Polygon / Zigzag (`polygon`):** Click-by-click vertex placement (`Enter` commits, `Escape` cancels).

### 3D Perspective Shapes:
- **3D Cube / Cuboid:** Renders isometric/perspective front, top, and side faces with depth shading.
- **3D Cylinder:** Parametric top and bottom ellipses with bounding tangents.
- **3D Cone:** Apex point with elliptical curved base.
- **3D Pyramid:** Apex point with perspective quadrilateral base and shaded triangular faces.
- **3D Sphere:** Latitude ring and radial gradient illumination.

### Smart Lines & Arrows (`A` Key):
- **Line Subtypes:**
  - Straight Line (`arrow`).
  - Curved Arc (`curved-arrow`): Features an interactive midpoint curvature handle that can be dragged live on the canvas to curve the arrow into a Bézier arc.
  - Orthogonal Elbow (`elbow-arrow`): Automatically routes around obstacles with 90° bends.
- **Arrowhead Styles:** Independently selectable for Start and End terminals:
  - `None` (plain line)
  - `Stealth` (aerodynamic notched triangle)
  - `Solid Triangle`
  - `Open V`
  - `Circle`
  - `Diamond`
- **Line Dash Modes:** Solid, Dashed (`[12, 8]`), Dotted (`[3, 6]`).

---

## 8. Interactive Cartesian Graph & Built-In Equation Plotter

Built directly into the core canvas (`js/canvas/custom-objects.js` & `js/ui/toolbar.js`):

### Cartesian Graph Object (`omniType: 'cartesian-graph'`):
- Generates a full Cartesian coordinate system with:
  - Primary $X$ and $Y$ axes with arrow terminals.
  - Subdivided tick marks and integer numeric labels.
  - Toggleable internal grid lines (`graphShowGrid`).
  - Interactive axes control handles on the canvas for dynamic range scaling ($x_{\min}, x_{\max}, y_{\min}, y_{\max}$).
- Axis endpoints can be dragged in real time to re-scale the coordinate space.

### Built-In Equation Plotter Modal (`#equation-pad-modal`):
- Accessible via dock button or `G` key.
- Accepts mathematical expressions: e.g. `2x + 1`, `sin(x)`, `x^2 - 4`, `0.25*x^3 - x`, `log_2(x)`.
- Features built-in scientific keypad buttons (`x`, $x^2$, $x^3$, $x^n$, $\sqrt{}$, $|x|$, $\sin$, $\cos$, $\tan$, $\ln$).
- Compiles safe JavaScript evaluation functions (`compileMathEquation`) and plots smooth curve paths directly over the active Cartesian graph on the board.
- Supports multiple curve overlays with customizable curve colors.

---

## 9. Interactive Dynamic Tables

Implemented via `buildInteractiveTableGroup` (`js/canvas/custom-objects.js`):
- Creates a structured grid of rows, columns, headers, and cells.
- **Interactive Inline Editing:** Double-clicking any table cell overlays a transparent text editor at the exact screen coordinates; typing updates the underlying cell data on `Enter` or blur.
- **Structure Controls (Toolbar):**
  - Add Row / Delete Row.
  - Add Column / Delete Column.
  - Auto-wrap and cell padding calculations.

---

## 10. On-Canvas LaTeX Math Editor (`Alt+=`) & Academic Typography

Implemented in `js/features/latex-math-and-fonts.js` (66KB):

### Workflow & Interaction:
- Pressing `Alt+=` (or clicking the Math tool) spawns an on-canvas equation box directly at the cursor location.
- **Zero Floating Dialog:** Editing takes place directly on the whiteboard surface using a docked MS-Word-style Equation Ribbon.
- Powered by **MathLive v0.98.6** and **MathJax v3 TeX-SVG**.
- Supports inline LaTeX keystroke triggers: e.g., typing `\frac` followed by Space automatically constructs a fraction template; `\sqrt` followed by Space creates a radical.
- Pressing `Ctrl+L` toggles between WYSIWYG mathematical formatting and raw linear LaTeX editing.
- Clicking outside commits the formula as a native Fabric.js vector SVG group.

### Equation Ribbon Palettes:
- **Fraction:** Simple fraction, skewed fraction, linear fraction.
- **Radical:** Square root, cube root, $n$-th root.
- **Integral:** Single, double, triple, contour integrals with upper/lower limits.
- **Large Operators:** Summation ($\sum$), Product ($\prod$), Coproduct, Union ($\bigcup$), Intersection ($\bigcap$).
- **Brackets:** Round parentheses, square brackets, curly braces, angle brackets, absolute value bars.
- **Functions:** Trigonometric, hyperbolic, logarithmic, inverse.
- **Matrices:** $2\times2$, $3\times3$, identity, bracketed, determinant forms.

### Academic Typography Engine:
Supports curated fonts loaded via Google Fonts CDN:
- `Latin Modern Math` (Default academic serif)
- `Cambria Math / STIX Two Text`
- `EB Garamond` (Book serif)
- `Playfair Display` (Display title)
- `Caveat` (Handwritten script)
- `Patrick Hand` (Classroom chalkboard font)
- `Fira Code` (Technical monospace)

---

## 11. Ribbon-Style Chemical Formula, Reaction & Skeletal Studio

Implemented in `js/features/chemical-equations.js` (234KB), this module replicates the Smartboard Chemistry Ribbon:

### Tabbed Ribbon Interface:
1. **[H₂O Chemistry] Tab:**
   - Periodic element quick-insert chips.
   - Physical state symbols: `(s)`, `(l)`, `(g)`, `(aq)`.
   - Charge & ion formatting: `+`, `-`, `2+`, `3-`, `e⁻`.
2. **[⇄ Arrows & Conditions] Tab:**
   - Forward reaction arrow ($\rightarrow$), reversible equilibrium arrow ($\rightleftharpoons$), resonance arrow ($\leftrightarrow$), gas evolution ($\uparrow$), precipitate ($\downarrow$).
   - Visual template buttons with placeholder boxes ($\square$) to attach reaction conditions above or below the arrow (temperature $\Delta$, catalyst $\text{Pt}$, pressure $\text{atm}$).
3. **[a² Scripts & Isotopes] Tab:**
   - Subscripts and superscripts for molecular formulas ($H_2SO_4$, $[Fe(CN)_6]^{4-}$).
   - Nuclear isotope formatting: mass number $A$ and atomic number $Z$ stacked before element symbol ($^{235}_{\ 92}\text{U}$).
4. **[( ) Brackets & Bonds] Tab:**
   - Coordination complex brackets: `[ ... ]`, `{ ... }`.
   - Structural bond types: Single bond (`-`), Double bond (`=`), Triple bond (`≡`), Wedge bond, Dash bond.
5. **[⌬ Skeletal & Rings] Tab:**
   - Benzene ring ($C_6H_6$), Cyclohexane chair/boat, Cyclopentane, Cyclopropane.
   - Substituent attachments: Methyl ($-CH_3$), Ethyl ($-C_2H_5$), Carbonyl ($=O$), Hydroxyl ($-OH$), Halogens ($-Cl, -Br$), Amino ($-NH_2$).
6. **[⚡ Presets] Tab:**
   - Pre-built chemical equations: Photosynthesis, Haber-Bosch ammonia synthesis, Acid-base neutralization, Combustion of methane.

### Modular Insertion Freedom:
Educators can choose how equations are placed onto the canvas:
- **Combined Group:** Full reaction placed as a single movable unit.
- **Reactants Only:** Inserts only the left-hand reactant terms.
- **Arrow + Conditions Only:** Inserts just the reaction arrow and catalyst indicators.
- **Products Only:** Inserts only the resulting products.
- **3 Separate Movable Pieces:** Reactants, Arrow, and Products spawn as independent unlocked vector objects for interactive classroom drag-and-drop balancing exercises.

---

## 12. Multi-Tier STEM Formula Vault

Implemented in `js/features/stem-formula-vault.js` (53KB):

### Multi-Tier Educational Structure:
Contains pre-indexed formulas mapped across three academic tiers:
- **SSC (Secondary School Certificate / High School):** Fundamental kinematics, Ohm's law, basic stoichiometry, quadratic equations.
- **HSC (Higher Secondary Certificate / College):** Projectile motion, thermodynamics, electromagnetic induction, wave optics, organic reaction mechanisms.
- **Bachelor's (University Degree):** Incompressible Navier-Stokes equation, Schrödinger wave equation, Maxwell's equations in differential form, relativistic momentum.

### Key Capabilities:
- **Typeset Math Display:** Every card displays true vector math rendered via MathJax SVG with an instant 2D HTML fallback.
- **Variable Definitions Breakdown:** Automatically unpacks all symbols (e.g. $F$: Force, $m$: Mass, $a$: Acceleration) with standard SI units.
- **Direct Canvas Placement:** Clicking "Place on Board" stamps the formula as an editable `latex-math` Fabric object. Clicking or double-clicking the placed formula on the board immediately opens the on-canvas Math Editor Ribbon for real-time customization.
- **Search & Filter:** Instant search filtering across formula names, variables, topics, and academic tiers.
- **IndexedDB Persistence (`OmniBoardFormulaVaultDB`):** Add, edit, or delete formula cards with full local database persistence.

---

## 13. Atomic & Orbital Dissection Studio

Implemented in `js/features/atomic-orbital-studio.js` (97KB):

```
       ┌────────────────────────────────────────────────────────┐
       │   ATOMIC & ORBITAL DISSECTION STUDIO                   │
       ├────────────────────────────────────────────────────────┤
       │ • 118-Element Quantum Database                         │
       │ • Exact Aufbau / Madelung + d/f Exception Solver       │
       │ • Hund's Rule Electron Spin Boxes (↑, ↓)               │
       │ • 3D Rutherford Planetary & Quantized Bohr Shells      │
       │ • Quantum Wavefunction Clouds: s, px, py, pz, d, f    │
       │ • Hybrid Orbitals: sp (180°), sp² (120°), sp³ (109.5°) │
       │   sp³d (trigonal bipyramidal), sp³d² (octahedral)      │
       │ • Stamp 2D/3D Diagrams Directly onto Board             │
       └────────────────────────────────────────────────────────┘
```

1. **118-Element Quantum Data Engine:**
   - Contains quantum characteristics for all 118 periodic elements: atomic number, atomic mass, chemical group, electronegativity, electron configurations.
   - **Aufbau & Madelung Exception Solver:** Accurately calculates anomalous electron configurations (e.g. Chromium $[Ar]\ 3d^5 4s^1$, Copper $[Ar]\ 3d^{10} 4s^1$, Palladium, Silver, Gold).
   - **Hund's Rule Spin Boxes:** Visual orbital filling boxes with electron arrows ($\uparrow, \downarrow$) showing degenerate orbital occupation and spin alignment.
2. **Interactive Rutherford Planetary & Bohr Shell Engine:**
   - 3D-projected Rutherford planetary visualization.
   - Quantized Bohr shells ($K, L, M, N, O, P, Q$) with orbiting electron nodes.
3. **Quantum Mechanical Wavefunction & Hybrid Orbital Engine:**
   - Generates 3D electron probability density clouds for atomic orbitals: $s$, $p_x, p_y, p_z$, $d_{xy}, d_{yz}, d_{xz}, d_{x^2-y^2}, d_{z^2}$, and $f$ orbitals.
   - **Hybridized Orbitals:**
     - $sp$ (Linear, 180° bond angle)
     - $sp^2$ (Trigonal Planar, 120° bond angle)
     - $sp^3$ (Tetrahedral, 109.5° bond angle)
     - $sp^3d$ (Trigonal Bipyramidal, 90° and 120° angles)
     - $sp^3d^2$ (Octahedral, 90° bond angle)
4. **Canvas Stamper:** Stamps clean vector orbital geometries and electron configurations directly onto the active whiteboard page.

---

## 14. Authentic Casio fx-CG50 PRIZM Graphing & Scientific Calculator

Implemented in `js/features/scientific-calculator.js` (264KB):

An authentic, fully simulated recreation of the industry-standard **Casio fx-CG50 PRIZM** color graphing calculator:

### Hardware Form Factor & Keypad:
- **Casio Metallic Soft-Keys (F1 – F6):** Dynamic soft-key labels matching the current operating screen mode.
- **Left Control Cluster:** `SHIFT` (gold legend), `OPTN`, `VARS`, `MENU`, `ALPHA` (coral-pink legend), $x^2$, $\wedge$, `EXIT`.
- **Right Navigation:** Circular silver 4-way D-Pad.
- **Scientific Keys:** $\sqrt{}$, $x^{-1}$, $\sin$, $\cos$, $\tan$, $a\,b/c$ fraction, $F\leftrightarrow D$, $($, $)$, $X,\theta,T$, $\log$, $\ln$.
- **Number Pad:** Contoured white keys with royal-blue `DEL` and `AC/ON` keys, and high-visibility blue `EXE` (Execute) key.
- **PC Keyboard Mapping:** Direct typing from physical keyboard (numbers, arithmetic operators, Enter=`EXE`, Backspace=`DEL`, Function keys `F1`–`F6`).

### Full 4×3 Casio OS Color Menu:
1. `1: Run-Matrix` — Arithmetic calculations, fractions, matrices, complex numbers.
2. `2: Statistics` — Single/two-variable data analysis, linear/polynomial regression.
3. `3: eActivity` — Educational activity documentation.
4. `4: Spreadsheet` — Tabular cell formulas and evaluations.
5. `5: Graph` — Function graphing ($y=f(x)$, polar, parametric), trace mode, root/intercept finding.
6. `6: Dyna Graph` — Dynamic parameter animations ($y=Ax^2$).
7. `7: Table` — Table generation from plotted functions.
8. `8: Recursion` — Recursive sequence generation ($a_{n+1} = p\cdot a_n + q$).
9. `9: Conic Graphs` — Parabolas, circles, ellipses, hyperbolas.
10. `A: Equation` — Simultaneous linear equations ($2\times2$ to $6\times6$), polynomial equations (degree 2 to 6), and general root solver.
11. `B: Programming` — Basic algorithmic script execution.
12. `C: Financial` — Simple/compound interest, loan amortization, cash flow.

### Screen & Status Indicators:
- Top status bar displays battery life, input mode `[Math]`, angle unit `[Rad]` / `[Deg]`, display format `[Norm1]`, fraction mode `[d/c]`, and numerical domain `[Real]`.
- Casio confirmation dialog popups (e.g. *"Delete All? / Yes:[F1] / No:[F6]"*).

---

## 15. 3D Model Viewer, Parametric Spatial Lab & 3D Equation Plotter

Implemented in `js/features/model-3d-viewer.js` (117KB):

### 3D Capabilities:
- **On-Demand Engine:** Dynamically loads **Three.js v0.128.0**, OrbitControls, and loaders only when opened.
- **File Format Support:** Imports `.gltf`, `.glb`, `.obj`, `.stl` 3D model formats.
- **Parametric Shape Studio:** Generates interactive 3D Platonic solids, torus knots, cylinders, prisms, and spheres with live parametric wireframe and solid surface adjustments.
- **3D Spatial Vector Lab:** Visualizes Cartesian 3D basis vectors ($\vec{i}, \vec{j}, \vec{k}$), spatial position vectors, cross-products ($\vec{u} \times \vec{v}$), and vector projection planes.
- **3D Equation Surface Plotter:** Renders bivariate 3D mathematical surfaces:
  $$z = f(x, y)$$
  (e.g., saddle surfaces $z = x^2 - y^2$, paraboloids $z = x^2 + y^2$, ripples $\sin(\sqrt{x^2+y^2})$).
- **Face & Edge Texture Labeling:** Allows labeling 3D geometry faces and edges with text labels.
- **Binary .GLB Exporter:** Exports constructed 3D scenes as standard binary `.glb` files.
- **Board Snapshot:** Captures the current 3D WebGL viewport and inserts it as a high-resolution image directly onto the whiteboard canvas.

---

## 16. Miro-Style Interactive Mind Map & Tree Builder

Implemented in `js/features/mindmap-flowchart.js` (84KB):

### 6 One-Click Mind Map Layout Presets:
1. **Horizontal Curved:** Tree expanding rightward with smooth Bézier curve branches.
2. **Vertical Curved:** Top-down organizational tree with curved branches.
3. **Horizontal Elbow:** Rightward expansion with orthogonal 90° elbow connectors.
4. **Vertical Elbow:** Top-down expansion with orthogonal 90° elbow connectors.
5. **Bilateral Curved:** Central root node expanding symmetrically to both left and right sides.
6. **Bilateral Elbow:** Central root node with dual-sided orthogonal elbow branches.

### Node Styling & Branch Controls:
- **Node Shapes:**
  - `Pill` (Capsule root node).
  - `Rounded` (Rounded rectangle).
  - `Rectangle`.
  - `None` (Borderless text node featuring a subtle underline stub upon selection or hover).
- **Keyboard Branching:** Pressing `Tab` adds a child branch; pressing `Enter` adds a sibling node.
- **Branch Stubs & Collapse Badge:** Clicking the `-` button on any parent branch stubs collapses all child subtrees into a numbered circular badge (e.g. `(3)`), indicating the hidden descendant count; clicking the badge re-expands the tree.
- **Contextual Floating Toolbar:** Change node shapes, toggle horizontal vs. vertical layout, toggle curved vs. elbow connectors, enable Auto-Layout, select from 8 branch colors, and adjust font sizes.

---

## 17. STEM Sticky Notes & Fast Text System

Implemented in `js/features/sticky-notes-and-textbar.js` (23KB):

### Classroom Sticky Notes:
- **8 Preset Color Themes:** Post-It Yellow, Sky Blue, Mint Green, Rose Pink, Lavender, Peach Amber, Slate Dark, Pure White.
- **5 Physical Shape Variants:**
  - `Note`: Classic physical sticky note featuring a 24px folded lower corner.
  - `Card`: Rounded rectangle ($rx = 10$).
  - `Round`: Soft card ($rx = 22$).
  - `Sharp`: Technical square corners ($rx = 0$).
  - `Pill`: Pill capsule shape.
- **Subject Tag Badges:** Optional color-coded badges rendered at the top-left: `Math`, `Physics`, `Chemistry`, `Q&A`.
- **Seamless In-Place Textarea Overlay:** Double-clicking any sticky note overlays a transparent native textarea exactly matching the card's world coordinates and zoom scale, auto-wrapping text without double-layer font artifacts.
- **Quick Spawn:** Pressing `Alt+S` immediately spawns a sticky note at the viewport center and focuses the text editor.

---

## 18. Borderless Live Camera Feed & Local Video/Media Player

Implemented in `js/features/local-media-drop.js` (53KB):

### Borderless Live Camera Studio:
- **Multi-Device Video Enumerator:** Automatically detects all connected video input hardware (integrated webcams, USB document cameras, tethered smartphones, OBS Virtual Camera).
- **Under-Canvas Stage Mounting:** Mounts the live camera video stream in an under-canvas layer ($z\text{-index}: 1$) beneath the interactive whiteboard.
- **Live Draw-Over Annotation:** Teachers can write, highlight, circle, and annotate directly over the live document camera or webcam feed without obstruction.
- **Floating Camera Control Bar:**
  - Live source switcher dropdown.
  - Horizontal mirror flip ($\leftrightarrow$).
  - Circular / Rectangular Picture-in-Picture (PIP) toggle.
  - Frame freeze / unfreeze.
  - Snap frame to board: captures a still image from the video feed and stamps it onto the canvas.

### Local Media Player & Drag-and-Drop:
- Drag-and-drop or clipboard paste (`Ctrl+V`) for images (`.png`, `.jpg`, `.webp`, `.svg`, `.gif`).
- Drag-and-drop local video files (`.mp4`, `.webm`, `.ogg`, `.mov`).
- Interactive video playback bar with play/pause, scrub slider, timecode, and loop controls, supporting full inking draw-over during playback.

---

## 19. Zero-Reload Web & YouTube Embeds with Draw-Over Mode

Implemented in `js/features/web-youtube-embeds.js` (62KB):

### Web & YouTube Embed System:
- **URL Normalizer:** Converts standard YouTube watch URLs, short URLs (`youtu.be`), and Shorts into borderless embed iframes with `enablejsapi=1` and `modestbranding=1`.
- **Supported STEM Embeds:** PhET Interactive Science Simulations, Desmos Graphing Calculator, GeoGebra, Wikipedia articles, and standard web URLs.
- **Draw-Over Annotation Mode:** Toggles iframe pointer events on and off so educators can draw annotations directly over active simulations and videos.
- **Classroom Bookmarks Library:** Preloaded with frequently used educational resources (3Blue1Brown Neural Networks, Desmos, PhET DC Circuits, Wikipedia Chemistry).

### Surgical Freehand Lasso Selection:
- Integrates a freehand vector polygon lasso selection tool (`V` key submode).
- Allows drawing arbitrary freehand boundaries around complex ink strokes and objects to create active multi-object selections using ray-casting point-in-polygon mathematics.

---

## 20. True-Vector Multi-Page PDF Import & Hybrid Export

Implemented in `js/features/pdf-import-export.js` (52KB):

### Section G: Multi-Page PDF Import (`pdf.js` + `pdf-lib`):
- Imports multi-page PDF textbooks, lecture slides, and exam worksheets.
- Automatically creates one OmniBoard page per PDF page.
- **Vector Stream Preservation:** Caches the underlying raw PDF vector byte stream in memory (`importedVectorPdfStore`) so vector text and vector line art remain crisp and unrasterized.

### Section H: True-Vector & Hybrid Multi-Page PDF Export:
- Powered by `pdf-lib`, `jsPDF`, and `svg2pdf.js`.
- Exports all pages at standard 1920×1080 resolution.
- **True Vector Output:**
  - Preserves 100% of vector text and fonts from imported PDF pages via `pdf-lib` page embedding.
  - Converts OmniBoard digital ink strokes, geometric shapes, arrows, tables, and rich text into clean SVG and PDF vector paths.
  - Embeds raster images as raster layers without degrading the surrounding vector mathematics.
- **Slide Inversion (`Ctrl+Shift+I`):** Inverts PDF slides and images to optimize contrast when teaching on dark chalkboard themes.

---

## 21. Real-Time WebRTC Collaboration & "Podcast Mode" Screencaster

Implemented in `js/features/collab-podcast-and-recovery.js` (112KB):

### Peer-to-Peer WebRTC Classroom Collaboration:
- **Zero-Server Signaling:** Uses PeerJS 1.5.4 to establish peer-to-peer WebRTC data channels.
- **Room Code Generation:** Generates human-friendly room codes (e.g. `omni-xxxx-xxxx`) and direct join URLs (`?omniroom=...`).
- **Host / Student Roles:**
  - **Teacher Restriction Toggle ("Lock Students to Laser-Only"):** When enabled by the host, student toolbars lock exclusively to the disappearing Laser Pointer (`L`) and Hand Pan (`H`). Students cannot erase or modify whiteboard contents, but their laser beams stream live to the teacher's screen to indicate questions.
- **Live 3D Viewport Synchronization:** Automatically syncs 3D camera orbits (30fps), parametric shapes, 3D equations, and vector slice planes to all connected student screens.
- Synchronizes page switches, object additions, transformations, and deletions.

### Browser-Native 60fps "Podcast Mode" Screencaster:
- Initiates browser screen capture via `navigator.mediaDevices.getDisplayMedia` combined with microphone audio.
- Records video at 60fps via `MediaRecorder` API into standard WebM files.
- Generates high-quality lecture recordings with live board drawing and audio voiceover without installing third-party recording software.

---

## 22. No-Code Visual Theme, Layout & Figma Tokens Studio

Implemented in `js/features/theme-and-layout-studio.js` (92KB):

### Capabilities:
1. **High-Specificity CSS Cascade Override Engine:**
   - Overrides `:root` CSS variables and embedded feature modal color rules in real time.
2. **Visual Palette, Glassmorphism & Radius Editor:**
   - Controls background panel colors, pill colors, primary/highlight accents, borders, corner radii (panel and button), and backdrop glassmorphism blur.
   - **Preset Themes:** OmniBoard Slate, Obsidian OLED Pitch, Nord Frost Arctic, Cyberpunk Neon Magenta, Apple macOS Sequoia Frosted Light, Dracula Dark Purple, Solarized Dark, Monokai Pro.
3. **Figma "Copy as SVG" Icon Swapper:**
   - Allows users to copy any vector icon in Figma ("Copy as SVG") and paste it directly into the Studio to replace any toolbar icon (with built-in XSS sanitization).
4. **Toolbar Layout Organizer:**
   - Move the Main Dock to Bottom, Left, Right, or Top-Floating positions.
   - Toggle compact top-bar mode.
   - Reassign buttons between the Main Dock and the 4 collapsible toolbox drawers (STEM, Geometry, Media, Features).
5. **Two-Way W3C Design Tokens (`.tokens.json`) Bridge:**
   - Export and import standard W3C Design Tokens JSON compatible with Figma Tokens Studio.

---

## 23. Mobile & Touch Performance Optimizations

Implemented in `js/features/mobile-performance.js` (16KB):

### Adaptive Device Optimization:
- **Device Detection:** Detects coarse touch pointers and screens $\le 1024\text{px}$.
- **Adaptive DPR Capping:** Automatically caps `devicePixelRatio` to 1.25 on mobile hardware (versus 2.0 on desktop) to eliminate GPU fill-rate bottlenecks.
- **Viewport Frustum Culling:** An automated loop running every 180ms checks object bounding boxes against the visible viewport, setting off-screen objects to `visible = false` to accelerate render cycles.
- **Fast-Path Overlay Inking:** Routes live stylus drawing directly to the lightweight overlay canvas via `requestAnimationFrame` with up to 2 predicted touch samples (`e.getPredictedEvents()`) for near-zero stroke latency.
- **Backdrop Blur Stripping:** Replaces expensive CSS `backdrop-filter: blur()` with solid high-opacity backgrounds on mobile devices to preserve a steady 60 FPS.
- **Touch Target Scaling:** Expands touch selection corners from 24px to 36px on touchscreens.

---

## 24. Zoom, Viewport & Radar Minimap Navigation

Implemented in `js/features/zoom-magnifier.js` and `js/ui/minimap.js`:

### Zoom & Magnifier Tool (`Z` Key):
- **Point-Click Zoom:** Click to zoom in by $1.35\times$; `Alt+Click` to zoom out by $1/1.35\times$.
- **Marquee Box Zoom:** Drag a selection rectangle over any board area to fit that region directly to the screen with a live percentage badge preview.
- **Quick Zoom Presets:** 50%, 100%, 150%, 200%, 300%.
- **Fit Actions:**
  - 🎯 **Fit Content:** Centers and scales all board objects to fit the screen with 80px breathing room.
  - ⛶ **Fit 1080p:** Snaps to the standard 1920×1080 reference frame.
- **Two-Finger Pinch-Zoom & Pan:** Native multi-touch gesture engine.

### Radar Minimap (`R` Key):
- Located at the bottom-right of the screen.
- Renders a scaled real-time bird's-eye view of all board objects.
- Features a draggable viewport rectangle: dragging inside the radar smoothly pans the main canvas viewport.
- Center button (`btn-minimap-center`) and collapse button.

---

## 25. Zero-Dialog Autosave & Course File Library

Implemented in `js/canvas/board-manager.js`:

### Zero-Dialog Autosave Architecture:
- Every stroke, edit, text entry, and page switch automatically persists to browser **IndexedDB (`OmniBoardDB`)** and **LocalStorage**.
- An on-screen status badge (`#badge-autosave`) reflects the live state: *"Saving..."* $\rightarrow$ *"Saved"*.
- Eliminates accidental data loss on browser refresh, tab close, or device power loss.

### Course & File Library Modal (`#library-modal`):
- Organized by Course / Folder (e.g. `Physics 101`, `STEM Classroom`) and File Title.
- Create new whiteboard files without leaving the app.
- Switch between stored board documents instantly.
- Rename files, rename folders, and delete files.
- **Export File (`.omniboard.json`):** Downloads the complete multi-page board document, themes, grids, and vector data as a portable `.omniboard.json` file.
- **Import File (`.omniboard.json`):** Drag or select any `.omniboard.json` file to restore the entire multi-page whiteboard project.

---

## 26. Physics Motion & Simulation Lab (`F6`)

Implemented in `js/physics/` (engine, `core/`, `presets/`, `renderers/`, `ui/`) and launched by the `js/features/physics-studio.js` plugin from the bottom dock's **More** tray (or `F6`). The simulation draws into OmniBoard's `#overlay-canvas` inside the `canvas:rendered` hook, so it follows pan/zoom and is captured by the OBS camera feed exactly like ink.

### Deterministic Simulation Core:
- **Fixed Timestep:** $dt = 1/60\,\text{s}$ accumulator with optional sub-stepping and a capped catch-up budget, so motion never depends on display refresh rate.
- **Solvers:** Classical **RK4** for single-body continuous dynamics (drag, gravity, Lorentz, SHM), analytic parametric solutions where closed form exists, and a headless **Matter.js** world (`vendor/matter.min.js`) for collisions and multi-body contact.
- **State Recorder:** Ring-capped history (4200 snapshots ≈ 70 s) stores `{t, bodies, metrics, state, finished}`; scrubbing calls `applySnapshot()` so every preset restores exactly, including sub-stepped integrator state.
- **SI World Units:** Metres, seconds, kilograms and radians map to canvas pixels through `fitView()` (`ppm = k / zoom`), so bodies stay glued to board objects while panning and zooming.

### 39 Teaching Presets in Thirteen Categories:
| Category | Presets | Highlights |
| :--- | :--- | :--- |
| Kinematics | Free fall & drag; projectile; linear motion; river crossing | Drag vs. gravity, range/apex, uniform $v$ vs. uniform $a$, current drift and shortest-path heading |
| Mechanics | Inclined plane; Atwood; push vs. pull; block & tackle; rolling bodies; lever; conical pendulum; banked curve | Friction and normal force, tension, $N=mg\mp F\sin\theta$ with a work–energy ledger, mechanical advantage, rolling race by moment of inertia, torque balance, $T\cos\theta=mg$, banked-turn design |
| Momentum | 1D & 2D collisions; explosion | Momentum and energy budgets at several restitutions, plus a spring explosion with $p_\text{total}=0$ (Matter.js) |
| Fields & Orbits | Circular motion & orbits; charged particle; Coulomb field | Centripetal force, orbital speed, Lorentz force, field lines and $qE$ |
| Oscillations | Spring & pendulum SHM | Period, damping, phase, energy exchange and a live resonance curve $A/A_0(\omega)$ |
| Waves | Transverse, longitudinal, ripples; sound & echo; standing waves; Doppler | Superposition, wavefronts, echo delay $2d/v$, media speed, nodes/harmonics, $f'=f(v\pm v_o)/(v\mp v_s)$ |
| Fluids | Pascal press; buoyancy; Venturi pipe | Pascal's law, Archimedes, continuity $A_1v_1=A_2v_2$ and Bernoulli pressure drop |
| Electricity | Series & parallel circuits; magnetic field; RC circuit; induction | Equivalent resistance, $V=IR$, dipole field lines, $\tau=RC$ charge/discharge, Faraday/Lenz EMF |
| Thermal | Gas particles; piston & heat; conduction rod | Kinetic theory, pressure, isobaric/isochoric work and $\Delta U$, $P=kA\Delta T/L$ with a live temperature gradient |
| Modern Physics | p–n junction; α/β/γ radiation; half-life decay | Depletion layer, Shockley diode curve, deflection and shielding, $N=N_0\,2^{-t/T_{1/2}}$ and activity $\lambda N$ |
| Optics | Lenses & mirrors; Young's double slit & grating; total internal reflection; prism | Principal rays and real/virtual images, fringe spacing $\Delta y=\lambda L/d$, $N$-slit grating maxima, $\theta_c=\sin^{-1}(n_2/n_1)$, Fresnel reflectance, dispersion |
| Astronomy | Kepler orbits & equal areas | Elliptical orbits, vis-viva speed and swept-area conservation |
| Quantum | Photoelectric effect | Threshold frequency, work function, stopping potential and $K_{max}=hf-\phi$ |

Every preset exposes 2–5 live sliders or mode selectors, its own initial state, and a curated set of active overlays. Changing a dial pauses the run, applies the new value in place, truncates any scrubbed future, and resumes from the current state and clock. Large, high-contrast labels and plaques keep text legible on projectors, recordings and the OBS camera feed.

### Direct Manipulation, Render Modes & Grid:
- **Draggable Handles:** Each preset publishes world-space handle points for its meaningful objects — release heights, projectiles, blocks, carts, orbiting bodies, pendulum bobs, ripple sources, charges, gas thermometers, pistons, compass, battery/resistors, walls, shields, lenses, slits and rays. Faint dashed rings mark them; hover or grab thickens the ring and shows its label.
- **Physics-Preserving Drags:** `dragHandle()` mutates the preset's own state (angles, release heights, separations, piston volume, ray angle, obstacle distance…), calls `syncBodies()`, and the engine replaces the snapshot at the timeline cursor. The run pauses on grab and resumes from the same clock on release; the dashboard readouts and slider thumbs refresh live.
- **Colour / White-Outline Themes:** The **Outline** button (persisted in `localStorage`) renders every preset as a white-on-black blueprint by folding fills to faint white and strokes, gradients and text to bright white. Colour mode remains the default.
- **Grid & Scale Overlay:** An optional faint world-coordinate grid with a scale bar, toggled from the teaching-overlays panel, gives students a sense of distance without obscuring bodies or labels.

### Overlays, Telemetry & Playback:
- **Proportional Vectors:** $\vec{v}$, $\vec{a}$, $\vec{F}_{net}$, gravity, normal, friction, tension, drag, buoyancy and Lorentz force, each colour-coded with optional $x/y$ decomposition drawn as dashed component legs.
- **Visual Aids:** Dotted trails, equal-time ghost snapshots, arc/hatching annotations, and a live telemetry HUD with $x(t)$, $v(t)$ and energy mini-plots.
- **Timeline:** Play/pause, reset, single-frame step forward/back, $0.1\times$–$2\times$ speeds, and a scrubber over the full recorded history; preset switches tear down and recreate state cleanly with no leaked listeners or rAF loops.

---

## 27. Global Visual QA Error Trap & Telemetry HUD

Implemented in `js/main.js` and `js/ui/debug-hud.js`:

### Zero-DevTools Visual QA Error Banner (`#qa-error-banner`):
- Listens to global `window.onerror` and `window.onunhandledrejection`.
- Injects a prominent red floating warning banner on screen when any unhandled error occurs.
- **"Copy Error Report for AI":** Gathers error message, full stack trace, timestamp, and a snapshot of current store state, copying a formatted JSON diagnostic report to the clipboard with one click.
- Features a synthetic test button to verify error catching functionality.

### QA Telemetry HUD (`D` Key):
- Top-left 2-column heads-up display displaying:
  - Live FPS counter.
  - Active tool identifier.
  - Viewport zoom and pan coordinates.
  - Elastic world boundary dimensions.
  - Total active canvas objects count.
  - Undo and redo stack depth.
  - Selection summary and active flags (locked, cloner, auto-contrast, fixed-width).
  - Press-and-hold timer status.

---

## 28. Complete Keyboard Shortcuts & Touch Gestures Reference

All shortcuts can be viewed and rebound via the customizable shortcuts dialog (`(!)` button in page drawer footer):

### Drawing & Classroom Tools:
| Shortcut | Action |
|---|---|
| `V` | Select & Transform Tool (Click dock icon to toggle Box vs. Freehand Lasso) |
| `H` | Hand Pan Tool (or hold `Space` + drag) |
| `P` | Stylus Pen (Ballpoint / Fountain / Calligraphy) |
| `M` | Chisel Marker / Highlighter |
| `L` | Disappearing Blinking Laser Pointer |
| `E` | Multi-Mode Vector Eraser (Stroke / Split / Lasso / Palm) |
| `A` | Lines, Curved Arcs & Elbow Arrows Tool |
| `S` | Categorized 2D & 3D Geometric Shapes Tool |
| `T` | Rich Text Box Tool |
| `B` | Interactive Table Tool |
| `G` | Cartesian x,y Graph Tool |
| `Z` | Zoom & Marquee Box Magnifier Tool |
| `Shift + Z` | Hold & drag up/down on blank canvas to Zoom In/Out |
| `Alt + =` | Direct On-Canvas LaTeX Equation Editor |
| `Alt + S` | Spawn STEM Sticky Note Card |
| `F6` | Open / close the Physics Motion & Simulation Lab |

### Selection & Object Editing:
| Shortcut | Action |
|---|---|
| `Ctrl + Z` | Undo last action (per-page stack) |
| `Ctrl + Y` or `Ctrl + Shift + Z` | Redo action |
| `Ctrl + C` | Copy selected objects |
| `Ctrl + X` | Cut selected objects |
| `Ctrl + V` | Paste clipboard objects |
| `Ctrl + D` | Duplicate / clone selection |
| `Ctrl + G` | Group selected objects |
| `Ctrl + Shift + G` | Ungroup selected group |
| `Delete` or `Backspace` | Delete selected objects |
| `Ctrl + Shift + I` | Invert PDF slide / image colors for dark themes |
| `Ctrl + 0` | Reset canvas zoom to 100% |
| `Ctrl + +` / `Ctrl + -` | Zoom In / Zoom Out |
| `Escape` | Close Physics Lab if open / Deselect active object / Cancel polygon drawing / Exit fullscreen |

### Document & View Navigation:
| Shortcut | Action |
|---|---|
| `Alt + N` or `Ctrl + N` | Create New Document Page |
| `PageUp` | Navigate to Previous Page |
| `PageDown` | Navigate to Next Page |
| `Ctrl + Shift + S` | Manual Save to IndexedDB now |
| `F9` | Toggle Full-Screen Presentation Mode |
| `O` | Toggle Bottom Dock Orientation (Horizontal $\leftrightarrow$ Vertical) |
| `R` | Toggle Radar Minimap panel |
| `D` | Toggle QA Telemetry HUD |

### Touch Gestures:
- **Two-Finger Pinch:** Smooth zoom centered at pinch midpoint.
- **Two-Finger Drag:** Pan canvas viewport.
- **Touch-and-Hold (400ms):** Opens object contextual menu (auto-shortens to 320ms on firm pressure; cancelled if finger moves $>10\text{px}$).

---

## 29. Repository Directory & File Map

```
OMNIDRAW-main/
├── index.html                                  # App HTML structure & pinned CDN scripts (Fabric, Dexie)
├── manifest.json                               # PWA installation manifest
├── sw.js                                       # Cache-first offline service worker
├── APP_CAPABILITIES.md                         # Complete capabilities documentation (this file)
│
├── css/
│   └── styles.css                              # Core stylesheet (dock, popovers, themes, modals)
│
└── js/
    ├── main.js                                 # Bootstrap entry, error trap & sequential plugin loader
    │
    ├── core/
    │   ├── state.js                            # Pub/Sub reactive store, themes, and initial state
    │   └── history.js                          # 100-step per-page undo/redo manager
    │
    ├── canvas/
    │   ├── board-manager.js                    # Core canvas coordinator, multi-page, storage, events
    │   ├── custom-objects.js                   # Custom Fabric objects, 2D/3D shapes, graphs, tables
    │   └── grid-renderer.js                    # 2D procedural grid renderer (square, dot, isometric, music)
    │
    ├── inking/
    │   ├── ink-engine.js                       # Brush rendering, spline subdivision, split eraser
    │   └── laser-ink.js                        # Disappearing blinking 3-layer laser pointer
    │
    ├── ui/
    │   ├── toolbar.js                          # Main dock, top bar, popovers, page drawer
    │   ├── context-menu.js                     # 400ms hold & right-click contextual menu
    │   ├── debug-hud.js                        # QA telemetry HUD & diagnostic report builder
    │   └── minimap.js                          # Interactive radar minimap
    │
    ├── physics/                                # Motion & Simulation Lab (fixed-step engine)
    │   ├── physics-engine.js                   # 60 Hz loop, timeline, view fitting, overlay draw hook
    │   ├── core/                               # Vec2 math, RK4/integrators, recorder, sim base class
    │   ├── presets/                            # 39 self-contained simulations + preset registry
    │   ├── renderers/                          # Bodies, proportional vectors, trails, ghosts
    │   └── ui/                                 # Floating panel, sliders, telemetry HUD, plots
    │
    └── features/
        ├── scientific-calculator.js            # Authentic Casio fx-CG50 PRIZM calculator (264KB)
        ├── chemical-equations.js               # Smartboard chemistry ribbon, skeletal editor (234KB)
        ├── model-3d-viewer.js                  # Three.js 3D viewer, spatial lab, 3D equations (117KB)
        ├── collab-podcast-and-recovery.js      # WebRTC P2P collab, 60fps podcast recorder (112KB)
        ├── atomic-orbital-studio.js            # 118-element Aufbau, Bohr & hybrid orbitals (97KB)
        ├── theme-and-layout-studio.js          # No-code theme, icon swapper & Figma tokens (92KB)
        ├── mindmap-flowchart.js                # Miro-style mind maps, branch collapse & tree layouts (84KB)
        ├── vector-ui-and-menus.js              # Crisp vector SVG icons & "+ More Tools" tray (70KB)
        ├── latex-math-and-fonts.js             # On-canvas MS-Word LaTeX equation editor (66KB)
        ├── web-youtube-embeds.js               # Zero-reload YouTube/web embeds, lasso select (62KB)
        ├── geometry-tools.js                   # Classroom ruler, protractor & 3-zone compass (60KB)
        ├── local-media-drop.js                 # Live camera feed studio & local video player (53KB)
        ├── stem-formula-vault.js               # Multi-tier formula vault with MathJax SVG (53KB)
        ├── pdf-import-export.js                # True-vector multi-page PDF import and export (52KB)
        ├── physics-studio.js                   # Physics lab launcher, More-tray wiring (7KB)
        ├── shortcuts-and-touch-ux.js           # Rebindable shortcuts & mobile touch gestures (34KB)
        ├── sticky-notes-and-textbar.js         # STEM sticky notes & fast text editor (23KB)
        ├── zoom-magnifier.js                   # Dedicated zoom tool & marquee box zoom (17KB)
        ├── mobile-performance.js               # Adaptive DPR, frustum culling, fast-path inking (16KB)
        └── palm-and-stylus-guard.js            # 3-layer palm rejection & stylus pressure (16KB)
```

---
*Generated from comprehensive structural analysis of the OmniBoard / OmniDraw codebase.*
