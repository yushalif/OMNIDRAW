# 🎨 OmniBoard (OmniDraw)

> **A high-performance, offline-capable Interactive Whiteboard Progressive Web App (PWA) designed for STEM lecturers, researchers, and students.**
> Combining the classroom teaching agility of **OpenBoard** and **EasiNote 3** with modern web standards: hardware stylus pressure inking, dynamic contrast-aware strokes, multi-page vector documents, authentic Casio scientific calculators, on-canvas LaTeX typography, 3D parametric graphing, and real-time WebRTC peer-to-peer collaboration.

[![PWA Ready](https://img.shields.io/badge/PWA-Offline--Capable-success?style=flat-square&logo=pwa)](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
[![Zero Build](https://img.shields.io/badge/Build-Zero%20Tooling%20(Vanilla%20ES6)-blue?style=flat-square&logo=javascript)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
[![Canvas Engine](https://img.shields.io/badge/Engine-Fabric.js%20v5.3-orange?style=flat-square)](https://fabricjs.com/)
[![Storage](https://img.shields.io/badge/Storage-Dexie.js%20IndexedDB-informational?style=flat-square)](https://dexie.org/)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](#license)

---

## 🌟 Highlights

- ⚡ **Zero Build Step & Instant Run:** Built entirely with standard vanilla ES6 modules, HTML5, and CSS3. No `npm install`, bundlers (Vite/Webpack), or build scripts required.
- 🖊️ **O(1) Incremental Wet-Ink Engine:** Centripetal Catmull-Rom spline fitting, 1€ speed-adaptive smoothing, and authentic nib pressure response for fountain, calligraphy, ballpoint, marker, laser, and chisel highlighters.
- 🌓 **Instant Inking Contrast Awareness:** Automatically detects image pixel luminance directly beneath the pointer in world coordinates—live strokes instantly invert from white to black when drawing over light images or slides right from sample 0.
- 📐 **Physical Geometric Construction Toolkit:** Interactive physics-accurate 3-zone compass, draggable transparent protractor with degree readouts, and scale-accurate ruler.
- 🔢 **Authentic Casio ClassWiz & fx-CG50 Scientific Calculators:** Interactive Casio calculators with natural two-box fraction templates (`\frac{□}{□}`), scientific physical constant libraries, matrix/vector operations, and calculation history.
- 📊 **Geogebra-Style Cartesian Coordinates & Function Plotter:** 5×5 sub-divided coordinate grids, flexible explicit/implicit equation plotting with square roots, interactive coordinate points, and selection guards protecting graphs against accidental box selection.
- 🧪 **Comprehensive STEM Ribbon & Studios:**
  - **LaTeX Formula Ribbon (`Alt+=`):** MathLive on-canvas WYSIWYG editor converting mathematical expressions into crisp TeX-to-SVG vectors.
  - **Chemical Reaction Studio:** Skeletal structures, atomic bonds, balance checks, and chemistry notations.
  - **Atomic & Orbital Studio:** Interactive Aufbau electron configuration, Bohr diagrams, and 3D spherical harmonic orbital visualizers ($s, p, d, f$).
  - **3D Spatial Geometry:** Three.js-powered 3D surface plotters, parametric equations, and glTF/OBJ model viewers.
  - **Physics Motion & Simulation Lab (`F6`):** Fixed-timestep (60 Hz) RK4/Matter.js simulations drawn straight onto the board overlay — **39 classroom presets across thirteen categories**, proportional vector overlays, dotted trails, equal-time ghost snapshots, live telemetry with $x(t)$/$v(t)$/energy plots, large high-contrast labels, and a scrubable recorded timeline. Launched from the bottom dock's **More** tray (or `F6`).
- 🗺️ **Miro-Style Mind Mapping:** Nodes, branches, tree layouts, and auto-expanding mind maps for brainstorming.
- 📄 **Multi-Page Vector Documents & True-Vector PDF:** Multi-page navigation, thumbnail sidebars, high-resolution PDF importing, and vector PDF export via `pdf-lib` and `svg2pdf.js`.
- 🌐 **Zero-Reload Web & Media Embeds:** Paste web links, YouTube videos, local MP4/WebM videos, or live camera feeds with transparent, zero-flicker draw-over annotation overlays.
- 🤝 **Peer-to-Peer WebRTC Collaboration & Podcast Mode:** Direct zero-server browser-to-browser screen/board sharing with voice screencasting and session recovery.

---

## 🚀 Quick Start

OmniBoard runs entirely in the browser using static file hosting. Any static web server will run it.

### Option 1: Python (Recommended)
```bash
# Navigate to the project directory
cd OMNIDRAW-main

# Start the OmniBoard server (app + OBS camera endpoints)
python serve.py
```
Open **[http://localhost:5500](http://localhost:5500)** in your browser (Google Chrome, Microsoft Edge, or Chromium-based browsers recommended for full WebHID/PointerEvent hardware pressure support).

`serve.py` also exposes the local "network camera" used for OBS: `http://localhost:5500/live.mjpg`. If you only need the whiteboard, `python -m http.server 5500` still works — the Camera pill hides itself when those endpoints are missing.

### Option 2: Node.js (`npx serve`)
```bash
npx serve -l 5500 .
```

### Option 3: VS Code Live Server
1. Open the repository folder in **VS Code**.
2. Right-click `index.html` and click **"Open with Live Server"**.

### Hosting on GitHub Pages
The whiteboard itself is fully static and deploys as-is: push the folder to a repository, then enable **Settings → Pages**. All paths are relative, so project pages (`https://<user>.github.io/<repo>/`) work out of the box, and `.nojekyll` is included.

One feature cannot run there: **live camera streaming for OBS**, because GitHub Pages cannot run `serve.py` (it needs a server to accept frames and republish them as `/live.mjpg`). On a hosted copy the **Camera** pill hides itself automatically. To use the OBS camera, run the app locally with `python serve.py`.

Note that browser storage is per-origin, so boards saved on `localhost` and boards saved on GitHub Pages are separate.

---

## 🏗️ Architecture & Technology Stack

OmniBoard is engineered with modular decoupled systems executing client-side with persistent storage in browser-native **IndexedDB** via **Dexie.js**.

```mermaid
flowchart TD
    Index["index.html (PWA Shell & Cache)"] --> Main["js/main.js (Bootstrap & Plugin Registry)"]
    
    subgraph Core ["Core Engine (/js/core)"]
        State["state.js (Unidirectional Redux Store)"]
        History["history.js (Command Pattern Undo/Redo)"]
        Utils["utils.js (Geometry & Matrix Math)"]
    end
    
    subgraph Canvas ["Canvas Architecture (/js/canvas)"]
        BM["board-manager.js (Multi-Page & Fabric.js Stack)"]
        CO["custom-objects.js (Smart Inversion & Handle Guards)"]
        GR["grid-renderer.js (Grid & Ruled Canvas)"]
    end
    
    subgraph Inking ["Inking Pipeline (/js/inking)"]
        IE["ink-engine.js (Centripetal Splines & Wet-Ink)"]
        LI["laser-ink.js (Transient Laser Trails)"]
    end
    
    subgraph Features ["Feature Plugins (/js/features)"]
        SC["scientific-calculator.js (Casio ClassWiz)"]
        GT["geometry-tools.js (Compass, Ruler, Protractor)"]
        LM["latex-math-and-fonts.js (MathLive / MathJax)"]
        PDF["pdf-import-export.js (Vector PDF)"]
        WEB["web-youtube-embeds.js (YouTube / Iframe Cards)"]
        ThreeD["model-3d-viewer.js (Three.js Spatial Lab)"]
        Mindmap["mindmap-flowchart.js (Mind Mapping)"]
    end
    
    Main --> Core
    Main --> Canvas
    Main --> Inking
    Main --> Features
    BM <--> IE
```

### The 4-Layer Canvas Stack
To ensure 60fps performance without re-rendering heavyweight vector objects on every touch move, OmniBoard utilizes a 4-canvas stacked architecture:
1. **Grid Canvas (`#grid-canvas`):** Background layer drawing parametric square grids, isometric triangles, dot matrices, ruled notebook lines, or blackboard textures.
2. **Board Canvas (`#board-canvas`):** Fabric.js lower canvas rendering committed strokes, images, PDF slides, Cartesian graphs, and text objects.
3. **Upper Canvas (`#upper-canvas`):** Fabric.js interactive event interception canvas handling pointer events, selection bounding boxes, and handle manipulation.
4. **Overlay Canvas (`#overlay-canvas`):** Ultra-low-latency wet-ink scratchpad rendering live Catmull-Rom spline curves, dynamic contrast-aware strokes, and laser pointer trails ahead of Fabric commit.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| **`P`** | Switch to **Pen** (Fountain / Ballpoint) |
| **`H`** | Switch to **Highlighter** (Chisel Nib) |
| **`E`** | Switch to **Eraser** (Tap for Stroke, hold for Lasso/Palm) |
| **`S`** | Switch to **Select Tool** |
| **`V`** / **`Space + Drag`** | **Pan Canvas** |
| **`Z`** | **Zoom Tool** (Click to zoom in, `Alt+Click` to zoom out) |
| **`L`** | Switch to **Laser Pointer** (hold while using **Pen** for a temporary laser that returns to Pen on release) |
| **`R`** | Toggle **Ruler Tool** |
| **`Ctrl + Z`** / **`Cmd + Z`** | **Undo** |
| **`Ctrl + Y`** / **`Ctrl + Shift + Z`** | **Redo** |
| **`Alt + =`** | Open on-canvas **LaTeX Formula Field** |
| **`PageUp` / `PageDown`** | Navigate Previous / Next Page |
| **`Shift + Drag`** | Multi-select crossing strokes or select Cartesian Coordinate Graphs |
| **`F11`** | Toggle **Fullscreen Presentation Mode** |
| **`F6`** | Open / close the **Physics Motion & Simulation Lab** |
| **`Ctrl + 0`** | Reset Zoom to 100% |

---

## 📂 Project Directory Structure

```text
OMNIDRAW-main/
├── index.html                 # PWA root shell, dependencies & layout templates
├── manifest.json              # Progressive Web App configuration & icons
├── sw.js                      # Service Worker offline asset cache
├── css/
│   ├── styles.css             # Main styling, responsive dock, toolbars & themes
│   └── physics-studio.css     # Physics lab panel, HUD & plot styling
├── js/
│   ├── main.js                # App bootstrap, visual QA error trap, plugin registry
│   ├── core/
│   │   ├── history.js         # Undo/redo stack manager
│   │   ├── state.js           # Central state store & theme presets
│   │   └── utils.js           # Vector math, matrix transforms & geometry helpers
│   ├── canvas/
│   │   ├── board-manager.js   # Multi-page documents, Fabric canvas management
│   │   ├── custom-objects.js  # Smart contrast inversion, handle hitboxes & guards
│   │   └── grid-renderer.js   # Grid, dot-matrix, isometric & ruled paper rendering
│   ├── inking/
│   │   ├── ink-engine.js      # Centripetal Catmull-Rom spline fitter & wet-ink pipeline
│   │   └── laser-ink.js       # Glowing phosphorescent laser pointer renderer
│   ├── ui/
│   │   ├── context-menu.js    # Radial / floating object context menu
│   │   ├── debug-hud.js       # FPS, coordinate telemetry & QA diagnostics
│   │   ├── minimap.js         # Radar navigation & bird's-eye canvas view
│   │   ├── toolbar.js         # Main interactive classroom dock & floating tools
│   │   └── vector-icons.js    # Embedded SVG iconography library
│   └── features/
│       ├── atomic-orbital-studio.js     # Electron configurations & 3D orbitals
│       ├── chemical-equations.js       # Chemical reaction balancing & formula ribbons
│       ├── collab-podcast-and-recovery.js # WebRTC peer-to-peer sync & audio recording
│       ├── geometry-tools.js           # Compass, protractor, and ruler tools
│       ├── latex-math-and-fonts.js     # MathLive WYSIWYG & MathJax TeX-to-SVG
│       ├── local-media-drop.js         # Drag-and-drop images, MP4 player & live camera
│       ├── mindmap-flowchart.js        # Interactive mind maps & tree graphs
│       ├── mobile-performance.js       # Viewport culling & touch handle optimizations
│       ├── model-3d-viewer.js          # Three.js 3D spatial models & equation plotter
│       ├── palm-and-stylus-guard.js    # Hardware stylus rejection & palm filtering
│       ├── pdf-import-export.js        # Multi-page PDF import & true-vector export
│       ├── physics-studio.js           # Physics lab launcher, toolbar & tray wiring
│       ├── scientific-calculator.js    # Casio ClassWiz & fx-CG50 scientific calculator
│       ├── shortcuts-and-touch-ux.js   # Gesture bindings & keyboard shortcut engine
│       ├── stem-formula-vault.js       # SSC / HSC / Bachelor formula library
│       ├── sticky-notes-and-textbar.js # Sticky notes & markdown text elements
│       ├── theme-and-layout-studio.js  # Color palette editor & Figma tokens
│       ├── web-youtube-embeds.js       # Web iframe & YouTube cards with draw-over
│       └── zoom-magnifier.js           # Precision magnifying glass overlay
│   └── physics/
│       ├── physics-engine.js            # Fixed-step loop, board mapping & overlay draw hook
│       ├── core/                        # Vec2 math, RK4/integrators, state recorder, sim base
│       ├── presets/                     # 39 self-contained simulations + registry
│       ├── renderers/                   # Bodies, vectors, trails, ghosts, markers
│       └── ui/                          # Floating panel, sliders, telemetry HUD & plots
```

---

## 🛠️ Key Capabilities & Subsystems

### 1. Inking & Inversion Awareness
- **Wet-Ink Pipeline:** Draws live strokes to an independent offscreen canvas ahead of Fabric path commitment, minimizing input latency to under 16ms on 60Hz/120Hz displays.
- **Image Contrast Inversion:** When drawing across white or light pixel images (documents, scanned worksheets, slides), the inking engine samples the underlying pixel luminance in local space and immediately renders in solid black right from sample 0, transitioning seamlessly across image boundaries.
- **Selection Safety:** Strokes maintain authored colors when selected individually or in groups, preventing inversion flicker.

### 2. Physical STEM Construction Tools
- **Ruler:** Draggable, rotatable straight-edge with centimeter and millimeter markings. Strokes drawn along the top edge automatically snap to straight lines.
- **Protractor:** Transparent $180^\circ$ and $360^\circ$ protractor with fine angle markings and interactive chord/angle readouts.
- **3-Zone Compass:** Realistic drafting compass with physical hinge needle point, radius adjustment slide, and pencil tip that traces accurate circular arcs and construction lines.

### 3. Scientific Computing & Graphing
- **Casio fx-991EX ClassWiz & fx-CG50:** Authentic calculator emulation supporting Natural Textbook Display fractions ($\frac{a}{b}$), 40+ fundamental physical constants (speed of light $c_0$, Planck's $h$, gravitational constant $G$), calculation history, and trigonometric functions.
- **Cartesian Graphing:** 5×5 sub-divided coordinate grids, explicit function plotting ($y = f(x)$), implicit plotting, square roots, Geogebra-style point coordinate snapping, and selection safeguards (`Shift`-only selection to prevent accidental moves during marquee selection).

### 4. Physics Motion & Simulation Lab
- **Deterministic Engine:** Fixed $1/60\,\text{s}$ timestep with optional sub-stepping, classical RK4 and analytic solvers for single bodies, and a headless Matter.js backend for collisions and multi-body contact. SI world units ($\text{m}, \text{s}, \text{kg}, \text{rad}$) map onto the canvas transform, so bodies pan and zoom with the board and appear in the OBS camera feed.
- **39 Teaching Presets in Thirteen Categories:**
  - **Kinematics:** free fall & air drag, projectile motion, linear motion ($x$, $v$, $a$), river crossing with current.
  - **Mechanics:** inclined plane & friction, Atwood machine, push vs. pull at an angle with a live work–energy ledger, block & tackle pulleys, rolling-bodies race, lever & torque balance, conical pendulum, banked curves.
  - **Momentum:** 1D & 2D collisions, plus an explosion mode with zero total momentum (Matter.js).
  - **Fields & Orbits:** circular motion & orbits, charged particle in $\vec{E}/\vec{B}$, Coulomb field & electric force.
  - **Oscillations:** SHM (spring/pendulum) with a live amplitude–frequency resonance curve.
  - **Waves:** transverse, longitudinal & interference ripples; sound, echo & media; standing waves on a string; Doppler effect.
  - **Fluids:** Pascal hydraulic press, buoyancy & Archimedes, Venturi/Bernoulli pipe.
  - **Electricity:** series/parallel circuits, magnetic field & compass, RC charge/discharge, electromagnetic induction.
  - **Thermal:** ideal-gas particles & pressure, piston/heat thermodynamics, steady-state heat conduction along a rod.
  - **Modern Physics:** p–n junction semiconductors, α/β/γ nuclear radiation, half-life & radioactive decay.
  - **Optics:** thin lenses & spherical mirrors, Young's double slit and diffraction grating, total internal reflection, prism dispersion.
  - **Astronomy:** Kepler orbits, elliptical motion & equal areas.
  - **Quantum:** photoelectric effect, threshold frequency & stopping potential.
- **Overlay Toolkit:** Color-coded proportional vectors ($\vec{v}$, $\vec{a}$, $\vec{F}_{net}$, gravity, normal, friction, tension, drag, buoyancy, Lorentz force) with optional $x/y$ decomposition, dotted trails, equal-time ghost snapshots, a live telemetry HUD, and $x(t)$ / $v(t)$ / energy mini-plots. Labels use large, high-contrast tags that stay legible on projector and OBS output.
- **Direct Manipulation:** Every preset exposes draggable handles on its simulated objects (masses, pistons, charges, slits, rays, walls, compass, cart…). Dashed rings mark each handle; grabbing one pauses the run, updates the preset's own physical state (not just the drawing), replaces the timeline snapshot at the cursor, and resumes playback from the same clock. The dashboard sliders follow the drag live.
- **Render Modes:** A one-click **Outline** mode redraws the whole scene as a white-on-black blueprint — fills collapse to faint white, strokes and labels stay crisp — while the regular colour mode remains the default. A **Grid & scale** overlay adds a faint world-coordinate grid and scale bar without touching the simulation.
- **Timeline Playback:** Play/pause/reset, single-frame step forward and back, $0.1\times$–$2\times$ speed, and a full scrubber over the recorded history (≈70 s at 60 Hz). Every preset exposes 2–5 live parameter sliders; changing a dial pauses, applies the new value in place, and continues from the current state and time instead of restarting the run.

---

## 💻 Browser & Device Compatibility

- **Supported Browsers:** Google Chrome 90+, Microsoft Edge 90+, Mozilla Firefox 95+, Apple Safari 15+.
- **Hardware Stylus Support:** Full pressure sensitivity and palm rejection tested with **Microsoft Surface Pen**, **Apple Pencil**, **Wacom EMR / AES**, and **Samsung S-Pen**.
- **Offline PWA:** Fully installable as a standalone desktop or tablet application with service worker offline caching.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
Feel free to use, adapt, and build upon OmniBoard for classroom, research, or commercial purposes.
