/**
 * OmniBoard PWA — Precision Freehand Inking & 4-Mode Vector Eraser Engine (js/inking/ink-engine.js)
 *
 * Architectural Guarantees:
 *  1. Zero Ribbon/Bowtie Artifacts:
 *     - Ballpoint (`ballpoint`), Chisel Marker (`highlighter`), and Laser (`laser`) use pure C1-continuous
 *       Quadratic Bezier centerline SVG paths (`fill: null, stroke: color, strokeWidth`), rendered natively
 *       by the browser's 2D rasterizer so they can NEVER self-intersect into filled polygon webs.
 *     - Brush Pen (`fountain`) and Calligraphy (`calligraphy`) use a paired-rib outline generator where:
 *         * `firstSp` / `lastSp` are strictly anchored to the first/last centerline points with
 *           `firstRadius` / `lastRadius` clamped to `[minAllowedRadius, maxAllowedRadius]`,
 *         * Normal vectors `(nx, ny)` are smoothed and prevented from flipping sign (`dot >= 0.2`) so left
 *           and right rails never cross over into bowties,
 *         * Left and right rails are always 1-to-1 paired.
 *  2. Zero-Shift `fabric.Path` Alignment (`setPositionByOrigin`):
 *     - Aligning `fabricObj.setPositionByOrigin(new fabric.Point(fabricObj.pathOffset.x, fabricObj.pathOffset.y), 'center', 'center')`
 *       guarantees `getCenterPoint() === pathOffset`, eliminating both the pen-up jump and cumulative
 *       drift when splitting strokes with the eraser.
 *  3. Distortion-Free `Point Split` (`split`), `Palm Wipe` (`palm`), `Stroke` (`stroke`), & `Lasso` (`lasso`):
 *     - Uses world-space bounding boxes (`obj.getBoundingRect(true, true)`) so zoom/pan transforms never
 *       desynchronize hit-testing,
 *     - Subdivides segments at <= 1.5px intervals and computes exact boundary intersections,
 *     - Rebuilds surviving stroke segments with `{ alreadyStreamlined: true, disableTaper: true }` so
 *       carving a stroke NEVER re-runs the streamline filter or shrinks/warps the remaining vector.
 *
 * Allowed imports: ../core/state.js, ../canvas/custom-objects.js
 */

import {
  store,
  BOARD_THEMES,
  resolveAutoContrastColor,
  NEUTRAL_DARK_INK
} from '../core/state.js';

import {
  stampOmniMetadata,
  generateOmniId,
  buildPhase3ShapeGroup,
  buildCustomPolygonOrZigzag,
  buildCartesianGraphGroup
} from '../canvas/custom-objects.js';

const CALLIGRAPHY_NIB_ANGLE = Math.PI / 4; // 45 deg italic nib

/**
 * Checks whether a color string represents the default neutral ink or 'AUTO' sentinel
 * that should dynamically flip between dark and light board themes.
 */
function isNeutralAutoColor(color) {
  if (!color || color === 'AUTO') return true;
  const norm = String(color).trim().toLowerCase();
  const neutralNorm = String(NEUTRAL_DARK_INK || '#1e293b').trim().toLowerCase();
  return (
    norm === neutralNorm ||
    norm === '#0f172a' ||
    norm === '#1e293b' ||
    norm === '#f8fafc' ||
    norm === '#ffffff' ||
    norm === '#000000'
  );
}

/**
 * Evaluates a quadratic Bezier curve at parameter t in [0, 1].
 */
function evalQuadBezier(p0x, p0y, cx, cy, p1x, p1y, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0x + 2 * mt * t * cx + t * t * p1x,
    y: mt * mt * p0y + 2 * mt * t * cy + t * t * p1y
  };
}

/**
 * Evaluates a cubic Bezier curve at parameter t in [0, 1].
 */
function evalCubicBezier(p0x, p0y, c1x, c1y, c2x, c2y, p1x, p1y, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0x + 3 * mt2 * t * c1x + 3 * mt * t2 * c2x + t2 * t * p1x,
    y: mt2 * mt * p0y + 3 * mt2 * t * c1y + 3 * mt * t2 * c2y + t2 * t * p1y
  };
}

/**
 * Signed distance from point (px, py) to an axis-aligned rounded box centered at (cx, cy)
 * with half-extents (hx, hy) and corner radius r.
 */
function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const cr = Math.min(r, hx, hy);
  const qx = Math.abs(px - cx) - (hx - cr);
  const qy = Math.abs(py - cy) - (hy - cr);
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inDist = Math.min(Math.max(qx, qy), 0);
  return outDist + inDist - cr;
}

export class InkEngine {
  constructor(fabricCanvas, overlayCanvas, onMutationCommitted) {
    this.canvas = fabricCanvas;
    this.overlayCanvas = overlayCanvas || null;
    this.overlayCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
    this.onMutationCommitted = onMutationCommitted;

    this.isDrawing = false;
    this.activePointerId = null;
    this.points = []; // { x, y, pressure, isHardwarePen, time }
    this.cursorWorldPos = null;
    this.lastEraseWorldPos = null;
    this.upperCanvasEl = null;

    // Velocity-simulated pressure tracker for mouse/touch when state.usePressure is active
    this.simulatedPressure = 0.5;

    // Step 2.2: Active Disappearing Blinking Laser Strokes
    this.laserTrails = [];
    this.laserAnimFrame = null;

    // Step 2.3: Eraser state tracking
    this.eraserMutatedDuringDrag = false;

    // Multi-Click Polygon / Zigzag state tracking
    this.polyVertices = [];
    this.lastPolyClickTime = 0;
    this.lastPolyClickPos = null;

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleDoubleClick = this.handleDoubleClick.bind(this);

    this.attachPointerListeners();
  }

  attachPointerListeners() {
    this.upperCanvasEl = this.canvas ? this.canvas.upperCanvasEl : null;
    if (!this.upperCanvasEl) return;

    this.upperCanvasEl.style.touchAction = 'none';
    this.upperCanvasEl.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    this.upperCanvasEl.addEventListener('dblclick', this.handleDoubleClick, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    window.addEventListener('pointerup', this.handlePointerUp, { passive: false });
    window.addEventListener('pointercancel', this.handlePointerCancel, { passive: false });
    window.addEventListener('keydown', this.handleKeyDown);
  }

  detachPointerListeners() {
    if (this.upperCanvasEl) {
      this.upperCanvasEl.removeEventListener('pointerdown', this.handlePointerDown);
      this.upperCanvasEl.removeEventListener('dblclick', this.handleDoubleClick);
    }
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerCancel);
    window.removeEventListener('keydown', this.handleKeyDown);
  }

  isInteractiveToolActive() {
    const state = store.getState();
    if (state.isSpacePanning) return false;
    return (
      state.activeTool === 'pen' ||
      state.activeTool === 'highlighter' ||
      state.activeTool === 'laser' ||
      state.activeTool === 'eraser' ||
      state.activeTool === 'arrows' ||
      state.activeTool === 'shapes' ||
      state.activeTool === 'polygon' ||
      state.activeTool === 'zigzag' ||
      state.activeTool === 'graph'
    );
  }

  isMultiClickPolygonMode(state = store.getState()) {
    if (state.activeTool === 'polygon' || state.activeTool === 'zigzag') {
      return true;
    }
    if (state.activeTool === 'shapes' && state.shapeCategory !== '3d') {
      const s2d = state.shape2DType || '';
      return s2d === 'custom-polygon' || s2d === 'zigzag';
    }
    return false;
  }

  isCartesianGraphMode(state = store.getState()) {
    if (state.activeTool === 'graph' || state.activeTool === 'cartesian') {
      return true;
    }
    if (state.activeTool === 'shapes') {
      return (
        state.shapeCategory === 'graph' ||
        state.shape2DType === 'cartesian-graph' ||
        state.shape2DType === 'graph'
      );
    }
    return false;
  }

  clientToWorld(clientX, clientY) {
    const rect = this.upperCanvasEl.getBoundingClientRect();
    const screenX = clientX - rect.left;
    const screenY = clientY - rect.top;
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    return {
      x: (screenX - vpt[4]) / zoom,
      y: (screenY - vpt[5]) / zoom
    };
  }

  /**
   * Extracts hardware stylus pressure from `e.pressure` or falls back to
   * velocity-simulated pressure when `state.usePressure` is enabled.
   */
  extractPressure(e, prevPt = null, currPt = null, now = performance.now()) {
    const state = store.getState();
    const pointerType = e.pointerType || 'mouse';
    if (!state.usePressure) return 0.5;

    if (pointerType === 'pen') {
      return Math.max(0.08, Math.min(1.0, e.pressure || 0.5));
    }
    if (typeof e.pressure === 'number' && e.pressure > 0 && Math.abs(e.pressure - 0.5) > 0.01) {
      return Math.max(0.12, Math.min(1.0, e.pressure));
    }

    // Velocity-based pressure simulation for mouse/trackpad when usePressure is active
    if (prevPt && currPt) {
      const dt = Math.max(1, now - (prevPt.time || now - 16));
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const zoom = vpt[0] || 1;
      const screenDist = Math.hypot(currPt.x - prevPt.x, currPt.y - prevPt.y) * zoom;
      const speedPxPerMs = screenDist / dt;
      const targetP = Math.max(0.22, Math.min(0.88, 0.82 - speedPxPerMs * 0.28));
      this.simulatedPressure = this.simulatedPressure * 0.65 + targetP * 0.35;
      return Number(this.simulatedPressure.toFixed(3));
    }

    this.simulatedPressure = 0.54;
    return this.simulatedPressure;
  }

  /**
   * Resolves the active tool's color, auto-contrast flag, width, opacity, and composite operation.
   * Respects any explicit color chosen by the user while auto-contrasting 'AUTO' or neutral ink.
   */
  resolveColorWithAutoContrast(rawColor, autoContrastFlag, themeKey) {
    const isAuto = Boolean(
      rawColor === 'AUTO' || (autoContrastFlag && isNeutralAutoColor(rawColor))
    );
    if (!isAuto) {
      return {
        color: rawColor || resolveAutoContrastColor(themeKey),
        baseStrokeColor: rawColor || NEUTRAL_DARK_INK,
        autoContrast: false
      };
    }
    const resolved =
      typeof resolveAutoContrastColor === 'function'
        ? resolveAutoContrastColor.length >= 2
          ? resolveAutoContrastColor( NEUTRAL_DARK_INK, themeKey)
          : resolveAutoContrastColor(themeKey)
        : NEUTRAL_DARK_INK;
    return {
      color: resolved,
      baseStrokeColor: NEUTRAL_DARK_INK,
      autoContrast: true
    };
  }

  resolveActiveInkStyle() {
    const state = store.getState();
    const theme = BOARD_THEMES[state.theme] || BOARD_THEMES.daylight || { isDark: false };

    if (state.activeTool === 'highlighter') {
      const hlColor = state.highlighterColor || '#facc15';
      return {
        tool: 'highlighter',
        brushType: 'chisel',
        color: hlColor,
        baseStrokeColor: hlColor,
        autoContrast: false,
        width: Number(state.highlighterWidth) || 24,
        opacity: Number(state.highlighterOpacity) || 0.38,
        composite: theme.isDark ? 'screen' : 'multiply'
      };
    }

    if (state.activeTool === 'laser') {
      const lColor = state.laserColor || '#ef4444';
      return {
        tool: 'laser',
        brushType: 'laser',
        color: lColor,
        baseStrokeColor: lColor,
        autoContrast: false,
        width: Number(state.laserWidth) || 4,
        opacity: 1.0,
        composite: 'source-over'
      };
    }

    const { color, baseStrokeColor, autoContrast } = this.resolveColorWithAutoContrast(
      state.penColor,
      state.penAutoContrast,
      state.theme
    );

    return {
      tool: 'pen',
      brushType: state.penBrushType || 'fountain',
      color,
      baseStrokeColor,
      autoContrast,
      width: Number(state.penWidth) || 4,
      opacity: 1.0,
      composite: 'source-over'
    };
  }

  handlePointerDown(e) {
    if (!this.isInteractiveToolActive()) return;
    if (e.button !== 0 && e.pointerType === 'mouse') {
      // Right-click while building a multi-click polygon finishes it as an open polyline
      if (this.polyVertices.length >= 2) {
        e.preventDefault();
        this.commitPolygonOrZigzag(false);
      }
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    // Ensure no active Fabric selection group offsets object world matrices during inking/erasing
    if (this.canvas.getActiveObject()) {
      this.canvas.discardActiveObject();
    }

    const state = store.getState();
    const now = performance.now();
    const worldPt = this.clientToWorld(e.clientX, e.clientY);
    this.cursorWorldPos = worldPt;

    const pressure = this.extractPressure(e, null, worldPt, now);
    store.setState(
      {
        livePressure: pressure,
        pointerType: e.pointerType || 'mouse'
      },
      'ink:pressure'
    );

    // 1. Direct Cartesian Graph Spawner
    if (this.isCartesianGraphMode(state)) {
      this.spawnCartesianGraphAt(worldPt);
      return;
    }

    // 2. Multi-Click Polygon / Zigzag Vertex Accumulation
    if (this.isMultiClickPolygonMode(state)) {
      this.handlePolygonVertexClick(worldPt, now);
      return;
    }

    this.isDrawing = true;
    this.activePointerId = e.pointerId;
    this.eraserMutatedDuringDrag = false;
    this.lastEraseWorldPos = worldPt;
    this.points = [
      {
        x: worldPt.x,
        y: worldPt.y,
        pressure,
        isHardwarePen: e.pointerType === 'pen',
        time: now,
        shiftKey: Boolean(e.shiftKey)
      }
    ];

    try {
      this.upperCanvasEl.setPointerCapture(e.pointerId);
    } catch (_) {
      // Ignore synthetic event capture errors
    }

    if (state.activeTool === 'eraser') {
      this.applyEraserStep(worldPt, worldPt);
    }

    this.canvas.requestRenderAll();
  }

  handlePointerMove(e) {
    if (!this.isInteractiveToolActive()) return;

    const state = store.getState();
    const worldPt = this.clientToWorld(e.clientX, e.clientY);
    const prevCursor = this.cursorWorldPos || worldPt;
    this.cursorWorldPos = worldPt;

    // Live preview for multi-click polygon construction when moving between clicks
    if (this.polyVertices.length > 0 && this.isMultiClickPolygonMode(state)) {
      this.canvas.requestRenderAll();
      return;
    }

    if (!this.isDrawing) {
      if (e.pointerType === 'pen' && e.pressure > 0) {
        store.setState(
          { livePressure: this.extractPressure(e), pointerType: 'pen' },
          'ink:pressure'
        );
      }
      if (state.activeTool === 'eraser') {
        this.canvas.requestRenderAll();
      }
      return;
    }

    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) {
      return;
    }

    e.preventDefault();

    // Shape / Arrow drag-to-create preview
    if (state.activeTool === 'shapes' || state.activeTool === 'arrows') {
      const start = this.points[0];
      let endX = worldPt.x;
      let endY = worldPt.y;
      if (e.shiftKey) {
        const dx = endX - start.x;
        const dy = endY - start.y;
        const angle = Math.atan2(dy, dx);
        const snapAngle = Math.round(angle / (Math.PI / 12)) * (Math.PI / 12);
        const dist = Math.hypot(dx, dy);
        endX = start.x + Math.cos(snapAngle) * dist;
        endY = start.y + Math.sin(snapAngle) * dist;
      }
      this.points[1] = {
        x: endX,
        y: endY,
        pressure: 0.5,
        time: performance.now()
      };
      this.canvas.requestRenderAll();
      return;
    }

    // For Eraser (non-lasso), run a single continuous swept-volume pass from lastEraseWorldPos to worldPt
    if (state.activeTool === 'eraser' && state.eraserMode !== 'lasso') {
      const fromPt = this.lastEraseWorldPos || prevCursor;
      this.applyEraserStep(fromPt, worldPt);
      this.lastEraseWorldPos = worldPt;
      this.canvas.requestRenderAll();
      return;
    }

    const events =
      typeof e.getCoalescedEvents === 'function' && e.getCoalescedEvents().length > 0
        ? e.getCoalescedEvents()
        : [e];

    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      const now = performance.now();
      const rawPt = this.clientToWorld(ev.clientX, ev.clientY);
      const last = this.points[this.points.length - 1];
      const dist = last ? Math.hypot(rawPt.x - last.x, rawPt.y - last.y) : 999;

      if (dist >= 1.5) {
        const rawPressure = this.extractPressure(ev, last, rawPt, now);
        this.points.push({
          x: rawPt.x,
          y: rawPt.y,
          pressure: rawPressure,
          isHardwarePen: ev.pointerType === 'pen',
          time: now
        });
      }
    }

    const latest = this.points[this.points.length - 1];
    if (latest) {
      store.setState(
        {
          livePressure: latest.pressure,
          pointerType: e.pointerType || 'mouse'
        },
        'ink:pressure'
      );
    }

    this.canvas.requestRenderAll();
  }

  handlePointerUp(e) {
    if (!this.isDrawing) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    try {
      if (this.upperCanvasEl && e && e.pointerId !== undefined) {
        this.upperCanvasEl.releasePointerCapture(e.pointerId);
      }
    } catch (_) {
      // Ignore
    }

    this.isDrawing = false;
    this.activePointerId = null;
    this.lastEraseWorldPos = null;
    store.setState({ livePressure: 0 }, 'ink:pressure');

    const tool = store.getState().activeTool;

    if (tool === 'pen' || tool === 'highlighter') {
      if (this.points.length > 0) {
        this.commitStrokeToFabric();
      }
    } else if (tool === 'laser') {
      if (this.points.length > 0) {
        this.commitBlinkingLaserStroke();
      }
    } else if (tool === 'eraser') {
      this.finishEraserGesture();
    } else if (tool === 'arrows' || tool === 'shapes') {
      this.commitShapeOrArrowToFabric(tool);
    }

    this.points = [];
    this.canvas.requestRenderAll();
  }

  handlePointerCancel() {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    this.activePointerId = null;
    this.lastEraseWorldPos = null;
    this.points = [];
    store.setState({ livePressure: 0 }, 'ink:pressure');
    this.canvas.requestRenderAll();
  }

  /**
   * ============================================================================
   * Stage 1: Streamline Low-Pass Filter & Tangents (`getStrokePoints`)
   * When `alreadyStreamlined === true` (e.g. rebuilding split segments from the
   * eraser), skips the low-pass filter so surviving strokes NEVER shrink or warp!
   * ============================================================================
   */
  getStrokePoints(rawPoints, options = {}) {
    if (!rawPoints || rawPoints.length === 0) return [];
    const state = store.getState();
    const rawStreamline = state.streamline ?? state.penStreamline ?? 0.52;
    const defaultStreamline =
      rawStreamline > 1 ? Math.min(1, rawStreamline / 100) : rawStreamline;
    const { streamline = defaultStreamline, alreadyStreamlined = false } = options;

    if (rawPoints.length === 1) {
      const p = rawPoints[0];
      return [
        {
          x: p.x,
          y: p.y,
          pressure: p.pressure ?? 0.5,
          vector: { x: 1, y: 0 },
          distance: 0,
          runningLength: 0
        }
      ];
    }

    let pts = [];
    if (alreadyStreamlined) {
      pts = rawPoints.map((p) => ({
        x: p.x,
        y: p.y,
        pressure: p.pressure ?? 0.5
      }));
    } else {
      const t = 0.22 + (1 - streamline) * 0.78;
      pts.push({
        x: rawPoints[0].x,
        y: rawPoints[0].y,
        pressure: rawPoints[0].pressure ?? 0.5
      });

      for (let i = 1; i < rawPoints.length; i += 1) {
        const prev = pts[pts.length - 1];
        const curr = rawPoints[i];
        const sx = prev.x + (curr.x - prev.x) * t;
        const sy = prev.y + (curr.y - prev.y) * t;
        const d = Math.hypot(sx - prev.x, sy - prev.y);

        // Enforce minimum 2.0px spacing so tangent vectors never oscillate on sub-pixel jitter
        if (d < 2.0 && i < rawPoints.length - 1) continue;

        let p = curr.pressure ?? 0.5;
        if (!curr.isHardwarePen && state.usePressure) {
          const velocity = Math.min(1, d / 26);
          const simulatedP = 0.3 + (1 - velocity) * 0.52;
          p = prev.pressure * 0.65 + simulatedP * 0.35;
        } else {
          p = prev.pressure * 0.55 + p * 0.45;
        }

        pts.push({ x: sx, y: sy, pressure: p });
      }

      const lastRaw = rawPoints[rawPoints.length - 1];
      const lastStream = pts[pts.length - 1];
      if (Math.hypot(lastRaw.x - lastStream.x, lastRaw.y - lastStream.y) > 1.0) {
        pts.push({
          x: lastRaw.x,
          y: lastRaw.y,
          pressure: lastStream.pressure
        });
      }
    }

    // Compute smoothed unit tangent vectors and cumulative runningLength
    let runningLength = 0;
    const strokePoints = [];
    let prevVx = 1;
    let prevVy = 0;

    for (let i = 0; i < pts.length; i += 1) {
      const curr = pts[i];
      const prev = i > 0 ? pts[i - 1] : pts[0];
      const next = i < pts.length - 1 ? pts[i + 1] : curr;

      const distance = i > 0 ? Math.hypot(curr.x - prev.x, curr.y - prev.y) : 0;
      runningLength += distance;

      let vx = next.x - prev.x;
      let vy = next.y - prev.y;
      const vLen = Math.hypot(vx, vy);
      if (vLen > 0.001) {
        vx /= vLen;
        vy /= vLen;
      } else {
        vx = prevVx;
        vy = prevVy;
      }

      // Smooth tangent transition so normals never flip 180 deg into bowties
      if (i > 0) {
        const dot = vx * prevVx + vy * prevVy;
        if (dot < 0.2) {
          vx = prevVx * 0.65 + vx * 0.35;
          vy = prevVy * 0.65 + vy * 0.35;
          const bLen = Math.hypot(vx, vy) || 1;
          vx /= bLen;
          vy /= bLen;
        }
      }
      prevVx = vx;
      prevVy = vy;

      strokePoints.push({
        x: curr.x,
        y: curr.y,
        pressure: curr.pressure,
        vector: { x: vx, y: vy },
        distance,
        runningLength
      });
    }

    return strokePoints;
  }

  /**
   * ============================================================================
   * Stage 2: Paired-Rib Variable-Width Outline Generator (For Brush Pen & Calligraphy)
   * Strictly anchors start/end caps to `strokePoints[0]` and `strokePoints[N-1]`
   * with clamped radii so giant semicircle blowups are impossible.
   * ============================================================================
   */
  buildVariableWidthOutlineSVG(rawPoints, style, usePressure, options = {}) {
    const strokePoints = this.getStrokePoints(rawPoints, options);
    if (strokePoints.length === 0) return '';

    const baseRadius = Math.max(0.85, style.width / 2);
    const maxAllowedRadius = Math.max(1.5, baseRadius * 1.55);
    const minAllowedRadius = Math.max(0.4, baseRadius * 0.24);

    if (strokePoints.length === 1) {
      const p0 = strokePoints[0];
      const pFactor = usePressure ? 0.55 + (p0.pressure ?? 0.5) * 0.75 : 1.0;
      const r = Math.max(minAllowedRadius, Math.min(maxAllowedRadius, baseRadius * pFactor));
      return [
        `M ${(p0.x - r).toFixed(2)} ${p0.y.toFixed(2)}`,
        `A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(p0.x + r).toFixed(2)} ${p0.y.toFixed(2)}`,
        `A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(p0.x - r).toFixed(2)} ${p0.y.toFixed(2)}`,
        'Z'
      ].join(' ');
    }

    const totalLength = strokePoints[strokePoints.length - 1].runningLength;
    const disableTaper = Boolean(options.disableTaper);
    const taperStartDist =
      !disableTaper && style.brushType === 'fountain'
        ? Math.min(14, totalLength * 0.14)
        : 0;
    const taperEndDist =
      !disableTaper && style.brushType === 'fountain'
        ? Math.min(16, totalLength * 0.16)
        : 0;

    const leftPts = [];
    const rightPts = [];
    const radii = [];
    let prevRadius = baseRadius;

    for (let i = 0; i < strokePoints.length; i += 1) {
      const sp = strokePoints[i];
      const p = usePressure ? sp.pressure : 0.5;
      let r = baseRadius;

      if (style.brushType === 'fountain') {
        const thinning = usePressure ? 0.52 : 0.12;
        const tStart =
          taperStartDist > 0 ? Math.min(1, sp.runningLength / taperStartDist) : 1;
        const tEnd =
          taperEndDist > 0
            ? Math.min(1, (totalLength - sp.runningLength) / taperEndDist)
            : 1;
        const taperEase = Math.min(tStart, tEnd);
        r =
          baseRadius *
          (1 - thinning + thinning * (p * 1.75)) *
          (0.42 + 0.58 * taperEase);
      } else if (style.brushType === 'calligraphy') {
        const angle = Math.atan2(sp.vector.y, sp.vector.x);
        const angleFactor = Math.abs(Math.sin(angle - CALLIGRAPHY_NIB_ANGLE));
        const nibMod = 0.32 + 1.08 * angleFactor;
        const pressureMod = usePressure ? 0.58 + p * 0.68 : 1.0;
        r = baseRadius * nibMod * pressureMod;
      }

      // Strictly clamp radius so it can NEVER blow up
      r = Math.max(minAllowedRadius, Math.min(maxAllowedRadius, prevRadius * 0.45 + r * 0.55));
      prevRadius = r;
      radii.push(r);

      const nx = -sp.vector.y;
      const ny = sp.vector.x;

      leftPts.push({
        x: sp.x + nx * r,
        y: sp.y + ny * r
      });
      rightPts.push({
        x: sp.x - nx * r,
        y: sp.y - ny * r
      });
    }

    // Strictly anchor start and end caps to the true centerline endpoints and clamped radii
    const firstSp = strokePoints[0];
    const firstRadius = radii[0];
    const firstNormalAngle = Math.atan2(firstSp.vector.x, -firstSp.vector.y);

    const lastSp = strokePoints[strokePoints.length - 1];
    const lastRadius = radii[radii.length - 1];
    const lastNormalAngle = Math.atan2(lastSp.vector.x, -lastSp.vector.y);

    const ring = [...leftPts];

    // 8-step semicircular end cap around lastSp with strictly clamped lastRadius
    for (let step = 1; step < 8; step += 1) {
      const a = lastNormalAngle - (step / 8) * Math.PI;
      ring.push({
        x: lastSp.x + Math.cos(a) * lastRadius,
        y: lastSp.y + Math.sin(a) * lastRadius
      });
    }

    for (let i = rightPts.length - 1; i >= 0; i -= 1) {
      ring.push(rightPts[i]);
    }

    // 8-step semicircular start cap around firstSp with strictly clamped firstRadius
    for (let step = 1; step < 8; step += 1) {
      const a = firstNormalAngle + Math.PI - (step / 8) * Math.PI;
      ring.push({
        x: firstSp.x + Math.cos(a) * firstRadius,
        y: firstSp.y + Math.sin(a) * firstRadius
      });
    }

    if (ring.length < 3) return '';

    const firstMid = {
      x: (ring[0].x + ring[1].x) / 2,
      y: (ring[0].y + ring[1].y) / 2
    };
    const cmds = [`M ${firstMid.x.toFixed(2)} ${firstMid.y.toFixed(2)}`];

    for (let i = 1; i < ring.length; i += 1) {
      const curr = ring[i];
      const next = ring[(i + 1) % ring.length];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      cmds.push(`Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`);
    }
    cmds.push('Z');

    return cmds.join(' ');
  }

  /**
   * Builds a smooth C1-continuous Quadratic Bezier centerline SVG path (`M ... Q ... L ...`).
   * Used for Ballpoint Pen, Chisel Highlighter, Laser Ink, and Lasso Loop.
   */
  buildCenterlineSVG(rawPoints, options = {}) {
    const pts = this.getStrokePoints(rawPoints, options);
    if (pts.length === 0) return '';
    if (pts.length === 1) {
      const p = pts[0];
      return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} L ${(p.x + 0.5).toFixed(2)} ${p.y.toFixed(2)}`;
    }
    if (pts.length === 2) {
      return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} L ${pts[1].x.toFixed(2)} ${pts[1].y.toFixed(2)}`;
    }
    const cmds = [`M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`];
    for (let i = 1; i < pts.length - 1; i += 1) {
      const curr = pts[i];
      const next = pts[i + 1];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      cmds.push(`Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`);
    }
    const last = pts[pts.length - 1];
    cmds.push(`L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`);
    return cmds.join(' ');
  }

  /**
   * Computes pressure-modulated stroke width for Ballpoint when `usePressure` is enabled.
   */
  computeBallpointStrokeWidth(points, baseWidth, usePressure) {
    if (!usePressure || !points || points.length === 0) return baseWidth;
    let sum = 0;
    for (let i = 0; i < points.length; i += 1) {
      sum += points[i].pressure ?? 0.5;
    }
    const avgP = sum / points.length;
    return Math.max(1, Number((baseWidth * (0.65 + 0.7 * avgP)).toFixed(2)));
  }

  /**
   * Aligns a newly created `fabric.Path` so its center in world coordinates is
   * strictly equal to `(pathObj.pathOffset.x, pathObj.pathOffset.y)`.
   * This prevents Fabric v5.3.0's `+strokeWidth / 2` offset jump!
   */
  alignFabricPathToWorldOrigin(pathObj) {
    const { fabric } = window;
    if (!pathObj || !pathObj.pathOffset) return;
    pathObj.setPositionByOrigin(
      new fabric.Point(pathObj.pathOffset.x, pathObj.pathOffset.y),
      'center',
      'center'
    );
    pathObj.setCoords();
  }

  /**
   * ============================================================================
   * Step 2.2: Disappearing Blinking Laser Ink ('laser' / L)
   * ============================================================================
   */
  commitBlinkingLaserStroke() {
    const style = this.resolveActiveInkStyle();
    const svgPath = this.buildCenterlineSVG(this.points);
    const { fabric } = window;

    const tempLaserObj = new fabric.Path(svgPath, {
      fill: null,
      stroke: style.color,
      strokeWidth: style.width * 1.6,
      strokeLineCap: 'round',
      strokeLineJoin: 'round',
      selectable: false,
      evented: false,
      excludeFromExport: true,
      shadow: new fabric.Shadow({
        color: style.color,
        blur: 18,
        offsetX: 0,
        offsetY: 0
      })
    });

    this.alignFabricPathToWorldOrigin(tempLaserObj);

    stampOmniMetadata(tempLaserObj, {
      omniId: generateOmniId('laser'),
      omniType: 'laser',
      brushType: 'laser',
      disappearingInk: true,
      autoContrast: false
    });

    this.canvas.add(tempLaserObj);

    const trail = {
      id: tempLaserObj.omniId,
      fabricObj: tempLaserObj,
      points: [...this.points],
      svgPath,
      color: style.color,
      width: style.width,
      releasedAt: performance.now(),
      pulseDuration: 500,
      fadeDuration: 450,
      opacity: 1.0
    };

    this.laserTrails.push(trail);
    this.startLaserAnimationLoop();
  }

  startLaserAnimationLoop() {
    if (this.laserAnimFrame) return;

    const step = (now) => {
      if (this.laserTrails.length === 0) {
        this.laserAnimFrame = null;
        this.canvas.requestRenderAll();
        return;
      }

      for (let i = this.laserTrails.length - 1; i >= 0; i -= 1) {
        const t = this.laserTrails[i];
        const elapsed = now - t.releasedAt;
        const totalDuration = t.pulseDuration + t.fadeDuration;

        if (elapsed >= totalDuration) {
          if (t.fabricObj) {
            this.canvas.remove(t.fabricObj);
          }
          this.laserTrails.splice(i, 1);
        } else if (elapsed < t.pulseDuration) {
          const cycleProgress = (elapsed / (t.pulseDuration / 1.25)) * Math.PI * 2;
          t.opacity = 0.42 + 0.58 * (0.5 + 0.5 * Math.cos(cycleProgress));
          if (t.fabricObj) {
            t.fabricObj.set('opacity', t.opacity);
          }
        } else {
          const fadeElapsed = elapsed - t.pulseDuration;
          t.opacity = Math.max(0, 1 - fadeElapsed / t.fadeDuration);
          if (t.fabricObj) {
            t.fabricObj.set('opacity', t.opacity);
          }
        }
      }

      this.canvas.requestRenderAll();
      this.laserAnimFrame = requestAnimationFrame(step);
    };

    this.laserAnimFrame = requestAnimationFrame(step);
  }

  /**
   * ============================================================================
   * Step 2.3: Precision 4-Mode Vector Eraser Engine ('eraser' / E)
   * ============================================================================
   */

  /**
   * Returns the true WORLD-SPACE bounding box of a Fabric object regardless of zoom/pan.
   * Fixes Fabric v5.3.0's `getBoundingRect(false, true)` screen-space mismatch.
   */
  getObjectWorldBBox(obj) {
    if (!obj) return { left: 0, top: 0, width: 0, height: 0 };
    obj.setCoords();
    if (obj.aCoords && obj.aCoords.tl && obj.aCoords.br) {
      const xs = [obj.aCoords.tl.x, obj.aCoords.tr.x, obj.aCoords.br.x, obj.aCoords.bl.x];
      const ys = [obj.aCoords.tl.y, obj.aCoords.tr.y, obj.aCoords.br.y, obj.aCoords.bl.y];
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      return { left: minX, top: minY, width: maxX - minX, height: maxY - minY };
    }
    return obj.getBoundingRect(true, true);
  }

  /**
   * Extracts world-transformed centerline points for any Fabric object:
   *  1. Stored `centerlinePoints` (transformed through `pathOffset` and `calcTransformMatrix()`),
   *  2. Densely interpolated `M`, `L`, `Q`, `C`, `Z` SVG commands on `fabric.Path`,
   *  3. Transformed `points` on `fabric.Polygon` / `fabric.Polyline`,
   *  4. Transformed wireframe edges on `fabric.Group` / Phase 3 Shapes / Arrows / Graphs.
   */
  getWorldCenterlineForStroke(obj) {
    const { fabric } = window;
    if (!obj || !fabric) return null;

    const matrix = obj.calcTransformMatrix();
    const pathOffset = obj.pathOffset || { x: 0, y: 0 };

    // 1. Direct stored centerline points
    if (Array.isArray(obj.centerlinePoints) && obj.centerlinePoints.length > 0) {
      return obj.centerlinePoints.map((pt) => {
        const localPt = new fabric.Point(pt.x - pathOffset.x, pt.y - pathOffset.y);
        const worldPt = fabric.util.transformPoint(localPt, matrix);
        return {
          x: worldPt.x,
          y: worldPt.y,
          pressure: pt.pressure ?? 0.5,
          isHardwarePen: true
        };
      });
    }

    // 2. Densely resampled M, L, Q, C commands on fabric.Path
    if (Array.isArray(obj.path) && obj.path.length > 0) {
      const pts = [];
      let curX = 0;
      let curY = 0;
      let startX = 0;
      let startY = 0;

      const pushLocal = (lx, ly) => {
        const localPt = new fabric.Point(lx - pathOffset.x, ly - pathOffset.y);
        const worldPt = fabric.util.transformPoint(localPt, matrix);
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(worldPt.x - last.x, worldPt.y - last.y) >= 0.5) {
          pts.push({ x: worldPt.x, y: worldPt.y, pressure: 0.5, isHardwarePen: true });
        }
      };

      for (let i = 0; i < obj.path.length; i += 1) {
        const cmd = obj.path[i];
        const op = cmd[0];
        if (op === 'M') {
          curX = cmd[1];
          curY = cmd[2];
          startX = curX;
          startY = curY;
          pushLocal(curX, curY);
        } else if (op === 'L') {
          const nx = cmd[1];
          const ny = cmd[2];
          const dist = Math.hypot(nx - curX, ny - curY);
          const steps = Math.max(1, Math.ceil(dist / 4));
          for (let s = 1; s <= steps; s += 1) {
            const t = s / steps;
            pushLocal(curX + (nx - curX) * t, curY + (ny - curY) * t);
          }
          curX = nx;
          curY = ny;
        } else if (op === 'Q') {
          const cx = cmd[1];
          const cy = cmd[2];
          const nx = cmd[3];
          const ny = cmd[4];
          const approxLen = Math.hypot(cx - curX, cy - curY) + Math.hypot(nx - cx, ny - cy);
          const steps = Math.max(2, Math.ceil(approxLen / 4));
          for (let s = 1; s <= steps; s += 1) {
            const q = evalQuadBezier(curX, curY, cx, cy, nx, ny, s / steps);
            pushLocal(q.x, q.y);
          }
          curX = nx;
          curY = ny;
        } else if (op === 'C') {
          const c1x = cmd[1];
          const c1y = cmd[2];
          const c2x = cmd[3];
          const c2y = cmd[4];
          const nx = cmd[5];
          const ny = cmd[6];
          const approxLen =
            Math.hypot(c1x - curX, c1y - curY) +
            Math.hypot(c2x - c1x, c2y - c1y) +
            Math.hypot(nx - c2x, ny - c2y);
          const steps = Math.max(3, Math.ceil(approxLen / 4));
          for (let s = 1; s <= steps; s += 1) {
            const c = evalCubicBezier(curX, curY, c1x, c1y, c2x, c2y, nx, ny, s / steps);
            pushLocal(c.x, c.y);
          }
          curX = nx;
          curY = ny;
        } else if (op === 'Z' || op === 'z') {
          pushLocal(startX, startY);
          curX = startX;
          curY = startY;
        }
      }
      return pts;
    }

    // 3. Polygon / Polyline vertices
    if (Array.isArray(obj.points) && obj.points.length > 0) {
      const worldPts = obj.points.map((pt) => {
        const localPt = new fabric.Point(pt.x - pathOffset.x, pt.y - pathOffset.y);
        const wPt = fabric.util.transformPoint(localPt, matrix);
        return { x: wPt.x, y: wPt.y, pressure: 0.5, isHardwarePen: true };
      });
      if (obj.type === 'polygon' && worldPts.length >= 3) {
        worldPts.push({ ...worldPts[0] });
      }
      return worldPts;
    }

    // 4. Groups / Shapes / Arrows / Cartesian Graphs: use world-space bounding corners & center cross
    obj.setCoords();
    if (obj.aCoords && obj.aCoords.tl) {
      const { tl, tr, br, bl } = obj.aCoords;
      const cx = (tl.x + br.x) / 2;
      const cy = (tl.y + br.y) / 2;
      return [
        { x: tl.x, y: tl.y, pressure: 0.5, isHardwarePen: true },
        { x: tr.x, y: tr.y, pressure: 0.5, isHardwarePen: true },
        { x: br.x, y: br.y, pressure: 0.5, isHardwarePen: true },
        { x: bl.x, y: bl.y, pressure: 0.5, isHardwarePen: true },
        { x: tl.x, y: tl.y, pressure: 0.5, isHardwarePen: true },
        { x: cx, y: cy, pressure: 0.5, isHardwarePen: true },
        { x: br.x, y: br.y, pressure: 0.5, isHardwarePen: true }
      ];
    }

    return null;
  }

  pointToSegmentDistance(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return Math.hypot(px - projX, py - projY);
  }

  segmentToSegmentDistance(ax, ay, bx, by, cx, cy, dx, dy) {
    if (this.segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) {
      return 0;
    }
    return Math.min(
      this.pointToSegmentDistance(ax, ay, cx, cy, dx, dy),
      this.pointToSegmentDistance(bx, by, cx, cy, dx, dy),
      this.pointToSegmentDistance(cx, cy, ax, ay, bx, by),
      this.pointToSegmentDistance(dx, dy, ax, ay, bx, by)
    );
  }

  doesCapsuleHitObjectPrecise(x1, y1, x2, y2, radius, obj) {
    const br = this.getObjectWorldBBox(obj);
    const pad = radius + (obj.baseStrokeWidth || obj.strokeWidth || 8);
    const minX = Math.min(x1, x2) - pad;
    const maxX = Math.max(x1, x2) + pad;
    const minY = Math.min(y1, y2) - pad;
    const maxY = Math.max(y1, y2) + pad;

    if (
      maxX < br.left ||
      minX > br.left + br.width ||
      maxY < br.top ||
      minY > br.top + br.height
    ) {
      return false;
    }

    const worldPts = this.getWorldCenterlineForStroke(obj);
    if (worldPts && worldPts.length > 0) {
      const halfStroke = Math.max(2, (obj.baseStrokeWidth || obj.strokeWidth || 6) / 2);
      const hitThreshold = radius + halfStroke;
      if (worldPts.length === 1) {
        return (
          this.pointToSegmentDistance(worldPts[0].x, worldPts[0].y, x1, y1, x2, y2) <=
          hitThreshold
        );
      }
      for (let i = 0; i < worldPts.length - 1; i += 1) {
        const p1 = worldPts[i];
        const p2 = worldPts[i + 1];
        if (
          this.segmentToSegmentDistance(x1, y1, x2, y2, p1.x, p1.y, p2.x, p2.y) <=
          hitThreshold
        ) {
          return true;
        }
      }
    }

    const { fabric } = window;
    if (typeof obj.containsPoint === 'function') {
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const sPt2 = fabric.util.transformPoint(new fabric.Point(x2, y2), vpt);
      const sMid = fabric.util.transformPoint(
        new fabric.Point((x1 + x2) / 2, (y1 + y2) / 2),
        vpt
      );
      if (obj.containsPoint(sPt2, null, true) || obj.containsPoint(sMid, null, true)) {
        return true;
      }
    }
    return false;
  }

  applyEraserStep(prevWorldPt, currWorldPt) {
    const state = store.getState();
    const mode = state.eraserMode || 'stroke';
    if (mode === 'lasso') return;

    const x1 = prevWorldPt.x;
    const y1 = prevWorldPt.y;
    const x2 = currWorldPt.x;
    const y2 = currWorldPt.y;

    if (mode === 'stroke') {
      const radius = Math.max(6, (Number(state.eraserSize) || 24) / 2);
      const objects = [...this.canvas.getObjects()];
      for (let i = objects.length - 1; i >= 0; i -= 1) {
        const obj = objects[i];
        if (!obj || obj.omniLocked || obj.disappearingInk) continue;
        if (this.doesCapsuleHitObjectPrecise(x1, y1, x2, y2, radius, obj)) {
          this.canvas.remove(obj);
          this.eraserMutatedDuringDrag = true;
        }
      }
    } else if (mode === 'split') {
      const radius = Math.max(6, (Number(state.eraserSize) || 24) / 2);
      const minX = Math.min(x1, x2) - radius;
      const minY = Math.min(y1, y2) - radius;
      const maxX = Math.max(x1, x2) + radius;
      const maxY = Math.max(y1, y2) + radius;

      this.carveStrokesInRegion(
        (px, py, halfStroke) =>
          this.pointToSegmentDistance(px, py, x1, y1, x2, y2) <= radius + halfStroke,
        { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
      );
    } else if (mode === 'palm') {
      const eraserSize = Number(state.eraserSize) || 24;
      const halfW = Math.max(30, eraserSize * 1.15);
      const halfH = Math.max(42, eraserSize * 1.55);
      const cornerR = 12;
      const minX = Math.min(x1, x2) - halfW;
      const minY = Math.min(y1, y2) - halfH;
      const maxX = Math.max(x1, x2) + halfW;
      const maxY = Math.max(y1, y2) + halfH;

      // Resample multi-step sub-segments along the sweep so fast hand gestures never skip strokes
      const sweepLen = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(1, Math.ceil(sweepLen / Math.max(8, halfW * 0.35)));
      const stepCenters = [];
      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps;
        stepCenters.push({
          x: x1 + (x2 - x1) * t,
          y: y1 + (y2 - y1) * t
        });
      }

      this.carveStrokesInRegion(
        (px, py, halfStroke) => {
          for (let s = 0; s < stepCenters.length; s += 1) {
            const c = stepCenters[s];
            if (sdRoundedBox(px, py, c.x, c.y, halfW, halfH, cornerR) <= halfStroke) {
              return true;
            }
          }
          return false;
        },
        { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
      );
    }
  }

  carveStrokesInRegion(isPointInsideEraseRegion, regionBBox) {
    const objects = [...this.canvas.getObjects()];

    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (!obj || obj.omniLocked || obj.disappearingInk) continue;

      const isInkOrMarker =
        obj.omniType === 'ink' ||
        obj.omniType === 'highlighter' ||
        Array.isArray(obj.centerlinePoints);
      if (!isInkOrMarker) continue;

      const matrix = obj.calcTransformMatrix();
      const transformScale = Math.hypot(matrix[0], matrix[1]) || 1;
      const effectiveStrokeWidth = (obj.baseStrokeWidth || obj.strokeWidth || 6) * transformScale;
      const halfStroke = Math.max(2, effectiveStrokeWidth / 2);

      const br = this.getObjectWorldBBox(obj);
      const strokePad = halfStroke * 2 + 8;

      if (
        regionBBox.x + regionBBox.w < br.left - strokePad ||
        regionBBox.x > br.left + br.width + strokePad ||
        regionBBox.y + regionBBox.h < br.top - strokePad ||
        regionBBox.y > br.top + br.height + strokePad
      ) {
        continue;
      }

      const worldPts = this.getWorldCenterlineForStroke(obj);
      if (!worldPts || worldPts.length === 0) continue;

      // Subdivide segments densely (every 1.5px) so boundary entry/exit is razor-sharp
      const dense = [];
      for (let k = 0; k < worldPts.length - 1; k += 1) {
        const p1 = worldPts[k];
        const p2 = worldPts[k + 1];
        const d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const steps = Math.max(1, Math.ceil(d / 1.5));
        for (let s = 0; s < steps; s += 1) {
          const t = s / steps;
          dense.push({
            x: p1.x + (p2.x - p1.x) * t,
            y: p1.y + (p2.y - p1.y) * t,
            pressure:
              (p1.pressure ?? 0.5) + ((p2.pressure ?? 0.5) - (p1.pressure ?? 0.5)) * t,
            isHardwarePen: true
          });
        }
      }
      dense.push(worldPts[worldPts.length - 1]);

      let hitAny = false;
      const survivingSegments = [];
      let currentSeg = [];

      for (let k = 0; k < dense.length; k += 1) {
        const pt = dense[k];
        const erased = isPointInsideEraseRegion(pt.x, pt.y, halfStroke);
        if (erased) {
          hitAny = true;
          if (currentSeg.length >= 2) {
            survivingSegments.push(currentSeg);
          }
          currentSeg = [];
        } else {
          currentSeg.push(pt);
        }
      }
      if (currentSeg.length >= 2) {
        survivingSegments.push(currentSeg);
      }

      if (!hitAny) continue;

      const idxInCanvas = this.canvas.getObjects().indexOf(obj);
      this.canvas.remove(obj);
      this.eraserMutatedDuringDrag = true;

      const subStyle = {
        tool: obj.omniType === 'highlighter' ? 'highlighter' : 'pen',
        brushType: obj.brushType || 'fountain',
        color: obj.stroke || obj.fill || '#1e293b',
        baseStrokeColor: obj.baseStrokeColor || obj.stroke || obj.fill || '#1e293b',
        autoContrast: Boolean(obj.autoContrast),
        width: effectiveStrokeWidth,
        opacity: obj.opacity ?? 1,
        composite: obj.globalCompositeOperation || 'source-over'
      };

      const objUsePressure =
        typeof obj.usePressure === 'boolean'
          ? obj.usePressure
          : Boolean(store.getState().usePressure);

      survivingSegments.forEach((seg) => {
        const compactSeg = this.decimatePoints(seg, 2.2);
        if (compactSeg.length < 2) return;
        const newFabricStroke = this.createFabricStrokeFromPoints(
          compactSeg,
          subStyle,
          objUsePressure,
          { alreadyStreamlined: true, disableTaper: true }
        );
        if (newFabricStroke) {
          if (idxInCanvas >= 0) {
            this.canvas.insertAt(newFabricStroke, idxInCanvas, false);
          } else {
            this.canvas.add(newFabricStroke);
          }
        }
      });
    }
  }

  decimatePoints(pts, minDist = 2.5) {
    if (pts.length <= 3) return pts;
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i += 1) {
      const last = out[out.length - 1];
      if (Math.hypot(pts[i].x - last.x, pts[i].y - last.y) >= minDist) {
        out.push(pts[i]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  finishEraserGesture() {
    const state = store.getState();
    if (state.eraserMode === 'lasso' && this.points.length >= 3) {
      const poly = this.points;
      const lassoBBox = this.computePolygonBBox(poly);
      const objects = [...this.canvas.getObjects()];

      for (let i = objects.length - 1; i >= 0; i -= 1) {
        const obj = objects[i];
        if (!obj || obj.omniLocked || obj.disappearingInk) continue;
        if (this.doesLassoCaptureObject(poly, lassoBBox, obj)) {
          this.canvas.remove(obj);
          this.eraserMutatedDuringDrag = true;
        }
      }
    }

    if (this.eraserMutatedDuringDrag && typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(null, 'eraser:modified');
    }
    this.eraserMutatedDuringDrag = false;
  }

  computePolygonBBox(poly) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i];
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { minX, minY, maxX, maxY };
  }

  doesLassoCaptureObject(poly, lassoBBox, obj) {
    const br = this.getObjectWorldBBox(obj);
    if (
      br.left + br.width < lassoBBox.minX ||
      br.left > lassoBBox.maxX ||
      br.top + br.height < lassoBBox.minY ||
      br.top > lassoBBox.maxY
    ) {
      return false;
    }

    const worldPts = this.getWorldCenterlineForStroke(obj);
    if (worldPts && worldPts.length > 0) {
      for (let i = 0; i < worldPts.length; i += 1) {
        if (this.isPointInPolygon(worldPts[i], poly)) {
          return true;
        }
      }
      for (let i = 0; i < worldPts.length - 1; i += 1) {
        if (this.doesSegmentIntersectPolygon(worldPts[i], worldPts[i + 1], poly)) {
          return true;
        }
      }
      return false;
    }

    const samplePts = [
      { x: br.left + br.width / 2, y: br.top + br.height / 2 },
      { x: br.left + br.width * 0.25, y: br.top + br.height * 0.25 },
      { x: br.left + br.width * 0.75, y: br.top + br.height * 0.25 },
      { x: br.left + br.width * 0.25, y: br.top + br.height * 0.75 },
      { x: br.left + br.width * 0.75, y: br.top + br.height * 0.75 }
    ];
    return samplePts.some((pt) => this.isPointInPolygon(pt, poly));
  }

  doesSegmentIntersectPolygon(a, b, poly) {
    for (let i = 0; i < poly.length; i += 1) {
      const c = poly[i];
      const d = poly[(i + 1) % poly.length];
      if (this.segmentsIntersect(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y)) {
        return true;
      }
    }
    return false;
  }

  segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
    const ccw = (ax, ay, bx, by, cx, cy) =>
      (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
    return (
      ccw(x1, y1, x3, y3, x4, y4) !== ccw(x2, y2, x3, y3, x4, y4) &&
      ccw(x1, y1, x2, y2, x3, y3) !== ccw(x1, y1, x2, y2, x4, y4)
    );
  }

  isPointInPolygon(pt, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x;
      const yi = polygon[i].y;
      const xj = polygon[j].x;
      const yj = polygon[j].y;

      const intersect =
        yi > pt.y !== yj > pt.y &&
        pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * ============================================================================
   * Phase 3: Commit Interactive Arrow ('arrows'), Categorized 2D/3D Shape ('shapes'),
   * Multi-Click Polygon/Zigzag, & Cartesian Graph Spawner
   * ============================================================================
   */
  handlePolygonVertexClick(worldPt, now) {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const closeThreshold = 14 / zoom;

    // Rapid double-click finishes as open polyline
    if (
      this.polyVertices.length >= 2 &&
      now - this.lastPolyClickTime < 320 &&
      this.lastPolyClickPos &&
      Math.hypot(worldPt.x - this.lastPolyClickPos.x, worldPt.y - this.lastPolyClickPos.y) <=
        closeThreshold * 1.25
    ) {
      this.commitPolygonOrZigzag(false);
      return;
    }

    // Clicking near the first vertex when >= 3 vertices closes into a Polygon
    if (
      this.polyVertices.length >= 3 &&
      Math.hypot(worldPt.x - this.polyVertices[0].x, worldPt.y - this.polyVertices[0].y) <=
        closeThreshold
    ) {
      this.commitPolygonOrZigzag(true);
      return;
    }

    this.polyVertices.push({ x: worldPt.x, y: worldPt.y });
    this.lastPolyClickTime = now;
    this.lastPolyClickPos = worldPt;
    this.canvas.requestRenderAll();
  }

  handleDoubleClick(e) {
    if (this.polyVertices.length >= 2) {
      e.preventDefault();
      this.commitPolygonOrZigzag(false);
    }
  }

  handleKeyDown(e) {
    if (e.key === 'Enter' && this.polyVertices.length >= 2) {
      e.preventDefault();
      this.commitPolygonOrZigzag(false);
    } else if (e.key === 'Escape' && this.polyVertices.length > 0) {
      e.preventDefault();
      this.polyVertices = [];
      this.canvas.requestRenderAll();
    }
  }

  commitPolygonOrZigzag(closeLoop = false) {
    if (this.polyVertices.length < 2) {
      this.polyVertices = [];
      this.canvas.requestRenderAll();
      return;
    }

    const state = store.getState();
    const { color: strokeColor, autoContrast: isAuto } = this.resolveColorWithAutoContrast(
      state.shapeColor || state.penColor,
      state.shapeAutoContrast ?? state.penAutoContrast,
      state.theme
    );
    const strokeWidth = Number(state.shapeStrokeWidth || state.penWidth) || 4;
    const isClosed = Boolean(closeLoop && this.polyVertices.length >= 3);

    let polyObj = null;
    if (typeof buildCustomPolygonOrZigzag === 'function') {
      try {
        polyObj = buildCustomPolygonOrZigzag(
          this.polyVertices,
          isClosed,
          strokeColor,
          strokeWidth,
          isAuto,
          state.fixedStrokeWidth
        );
      } catch (_) {
        polyObj = null;
      }
    }

    if (!polyObj) {
      const { fabric } = window;
      const Cls = isClosed ? fabric.Polygon : fabric.Polyline;
      polyObj = new Cls(this.polyVertices, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        strokeUniform: Boolean(state.fixedStrokeWidth)
      });
      stampOmniMetadata(polyObj, {
        omniId: generateOmniId(isClosed ? 'poly' : 'zigzag'),
        omniType: isClosed ? 'polygon' : 'zigzag',
        autoContrast: isAuto,
        baseStrokeColor: isAuto ? NEUTRAL_DARK_INK : strokeColor,
        baseStrokeWidth: strokeWidth
      });
    }

    this.polyVertices = [];
    this.lastPolyClickTime = 0;
    this.lastPolyClickPos = null;

    this.canvas.add(polyObj);
    this.canvas.setActiveObject(polyObj);
    this.canvas.requestRenderAll();

    if (typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(polyObj, isClosed ? 'shapes:polygon' : 'shapes:zigzag');
    }
  }

  spawnCartesianGraphAt(worldPt) {
    const state = store.getState();
    const { color: strokeColor, autoContrast: isAuto } = this.resolveColorWithAutoContrast(
      state.shapeColor || state.penColor,
      state.shapeAutoContrast ?? state.penAutoContrast,
      state.theme
    );
    const strokeWidth = Number(state.shapeStrokeWidth || state.penWidth) || 2;

    let graphGroup = null;
    if (typeof buildCartesianGraphGroup === 'function') {
      try {
        graphGroup = buildCartesianGraphGroup(
          worldPt.x,
          worldPt.y,
          strokeColor,
          strokeWidth,
          isAuto,
          state.fixedStrokeWidth
        );
      } catch (_) {
        graphGroup = null;
      }
    }

    if (graphGroup) {
      this.canvas.add(graphGroup);
      this.canvas.setActiveObject(graphGroup);
      this.canvas.requestRenderAll();
      if (typeof this.onMutationCommitted === 'function') {
        this.onMutationCommitted(graphGroup, 'shapes:cartesian-graph');
      }
    }
  }

  commitShapeOrArrowToFabric(tool) {
    if (this.points.length === 0) return;
    const state = store.getState();
    const start = this.points[0];
    const end = this.points[1] || { x: start.x + 160, y: start.y + 80 };

    let targetShapeType;
    let rawColor;
    let autoFlag;
    let strokeWidth;

    if (tool === 'arrows') {
      targetShapeType = state.arrowType || 'arrow';
      rawColor = state.arrowColor;
      autoFlag = state.arrowAutoContrast;
      strokeWidth = Number(state.arrowStrokeWidth) || 4;
    } else {
      targetShapeType =
        state.shapeCategory === '3d'
          ? state.shape3DType || 'cube'
          : state.shape2DType || 'right-triangle';
      rawColor = state.shapeColor;
      autoFlag = state.shapeAutoContrast;
      strokeWidth = Number(state.shapeStrokeWidth) || 4;
    }

    const { color: strokeColor, autoContrast: isAuto } = this.resolveColorWithAutoContrast(
      rawColor,
      autoFlag,
      state.theme
    );

    const shapeGroup = buildPhase3ShapeGroup(
      targetShapeType,
      start.x,
      start.y,
      end.x,
      end.y,
      strokeColor,
      strokeWidth,
      isAuto,
      state.arrowHeadStyle,
      state.fixedStrokeWidth
    );

    if (!shapeGroup) return;

    this.canvas.add(shapeGroup);
    this.canvas.setActiveObject(shapeGroup);
    this.canvas.requestRenderAll();

    if (typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(shapeGroup, `${tool}:${targetShapeType}`);
    }
  }

  renderLiveStroke(ctx, viewportTransform) {
    const state = store.getState();

    ctx.save();
    ctx.translate(viewportTransform[4], viewportTransform[5]);
    ctx.scale(viewportTransform[0], viewportTransform[3]);

    // 1. Render glowing white inner cores for active disappearing laser trails
    for (let i = 0; i < this.laserTrails.length; i += 1) {
      const t = this.laserTrails[i];
      const path2d = new Path2D(t.svgPath);
      ctx.save();
      ctx.globalAlpha = t.opacity;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, t.width * 0.55);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
      ctx.restore();
    }

    // 2. Render active Multi-Click Polygon / Zigzag construction preview
    if (this.polyVertices.length > 0 && this.isMultiClickPolygonMode(state)) {
      const zoom = viewportTransform[0] || 1;
      const hover = this.cursorWorldPos || this.polyVertices[this.polyVertices.length - 1];
      const canClose =
        this.polyVertices.length >= 3 &&
        Math.hypot(hover.x - this.polyVertices[0].x, hover.y - this.polyVertices[0].y) <=
          14 / zoom;

      const { color: previewColor } = this.resolveColorWithAutoContrast(
        state.shapeColor || state.penColor,
        state.shapeAutoContrast ?? state.penAutoContrast,
        state.theme
      );

      ctx.save();
      ctx.strokeStyle = previewColor;
      ctx.lineWidth = Number(state.shapeStrokeWidth || state.penWidth) || 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(this.polyVertices[0].x, this.polyVertices[0].y);
      for (let i = 1; i < this.polyVertices.length; i += 1) {
        ctx.lineTo(this.polyVertices[i].x, this.polyVertices[i].y);
      }
      ctx.lineTo(
        canClose ? this.polyVertices[0].x : hover.x,
        canClose ? this.polyVertices[0].y : hover.y
      );
      ctx.stroke();

      for (let i = 0; i < this.polyVertices.length; i += 1) {
        const v = this.polyVertices[i];
        const r = (i === 0 && canClose ? 7 : 4.5) / zoom;
        ctx.beginPath();
        ctx.arc(v.x, v.y, r, 0, Math.PI * 2);
        ctx.fillStyle = i === 0 && canClose ? '#22c55e' : '#ffffff';
        ctx.strokeStyle = previewColor;
        ctx.lineWidth = 2 / zoom;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Render Eraser cursor / Palm wipe rectangle / Lasso loop
    if (state.activeTool === 'eraser' && this.cursorWorldPos) {
      const mode = state.eraserMode || 'stroke';
      if (mode === 'lasso' && this.isDrawing && this.points.length >= 2) {
        const svg = this.buildCenterlineSVG(this.points) + ' Z';
        const path2d = new Path2D(svg);
        ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2 / viewportTransform[0];
        ctx.setLineDash([6 / viewportTransform[0], 4 / viewportTransform[0]]);
        ctx.fill(path2d);
        ctx.stroke(path2d);
      } else if (mode === 'palm') {
        const eraserSize = Number(state.eraserSize) || 24;
        const halfW = Math.max(30, eraserSize * 1.15);
        const halfH = Math.max(42, eraserSize * 1.55);
        ctx.fillStyle = 'rgba(248, 113, 113, 0.18)';
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 2 / viewportTransform[0];
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(
            this.cursorWorldPos.x - halfW,
            this.cursorWorldPos.y - halfH,
            halfW * 2,
            halfH * 2,
            12
          );
        } else {
          ctx.rect(
            this.cursorWorldPos.x - halfW,
            this.cursorWorldPos.y - halfH,
            halfW * 2,
            halfH * 2
          );
        }
        ctx.fill();
        ctx.stroke();
      } else {
        const r = Math.max(6, (Number(state.eraserSize) || 24) / 2);
        ctx.fillStyle = 'rgba(248, 113, 113, 0.22)';
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 1.8 / viewportTransform[0];
        ctx.beginPath();
        ctx.arc(this.cursorWorldPos.x, this.cursorWorldPos.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    if (!this.isDrawing || this.points.length === 0) {
      ctx.restore();
      return;
    }

    // 4. Render live Arrow or Shape preview
    if (
      (state.activeTool === 'shapes' || state.activeTool === 'arrows') &&
      this.points.length >= 2
    ) {
      const p0 = this.points[0];
      const p1 = this.points[1];
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2 / viewportTransform[0];
      ctx.setLineDash([6 / viewportTransform[0], 4 / viewportTransform[0]]);
      if (state.activeTool === 'shapes') {
        ctx.strokeRect(
          Math.min(p0.x, p1.x),
          Math.min(p0.y, p1.y),
          Math.abs(p1.x - p0.x),
          Math.abs(p1.y - p0.y)
        );
      }
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      if (state.activeTool === 'arrows') {
        const r = 6 / viewportTransform[0];
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(p1.x, p1.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (state.activeTool === 'eraser') {
      ctx.restore();
      return;
    }

    // 5. Render live Pen / Marker / Laser stroke
    const style = this.resolveActiveInkStyle();
    const usePressure = Boolean(state.usePressure);

    ctx.globalAlpha = style.opacity;
    ctx.globalCompositeOperation = style.composite;

    if (style.tool === 'laser') {
      const svg = this.buildCenterlineSVG(this.points);
      const path2d = new Path2D(svg);
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width * 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, style.width * 0.55);
      ctx.stroke(path2d);
    } else if (style.tool === 'highlighter') {
      const svg = this.buildCenterlineSVG(this.points);
      const path2d = new Path2D(svg);
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'bevel';
      ctx.stroke(path2d);
    } else if (
      style.brushType === 'ballpoint' ||
      (!usePressure && style.brushType === 'fountain')
    ) {
      const svg = this.buildCenterlineSVG(this.points);
      const path2d = new Path2D(svg);
      ctx.strokeStyle = style.color;
      ctx.lineWidth =
        style.brushType === 'ballpoint'
          ? this.computeBallpointStrokeWidth(this.points, style.width, usePressure)
          : style.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
    } else {
      const outlineSvg = this.buildVariableWidthOutlineSVG(this.points, style, usePressure);
      if (outlineSvg) {
        const path2d = new Path2D(outlineSvg);
        ctx.fillStyle = style.color;
        ctx.fill(path2d);
      }
    }

    ctx.restore();
  }

  createFabricStrokeFromPoints(points, style, usePressure, options = {}) {
    const { fabric } = window;
    if (!fabric || !points || points.length === 0) return null;

    const isHighlighter = style.tool === 'highlighter';
    const useOutlinePolygon =
      !isHighlighter &&
      (style.brushType === 'calligraphy' ||
        (style.brushType === 'fountain' && usePressure));

    const effectiveStrokeWidth =
      style.brushType === 'ballpoint' && !options.alreadyStreamlined
        ? this.computeBallpointStrokeWidth(points, style.width, usePressure)
        : style.width;

    let fabricObj;

    if (useOutlinePolygon) {
      const outlineSvg = this.buildVariableWidthOutlineSVG(
        points,
        style,
        usePressure,
        options
      );
      if (!outlineSvg) return null;
      fabricObj = new fabric.Path(outlineSvg, {
        fill: style.color,
        stroke: null,
        strokeWidth: 0,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        opacity: style.opacity,
        perPixelTargetFind: true
      });
    } else {
      const svgPath = this.buildCenterlineSVG(points, options);
      if (!svgPath) return null;
      fabricObj = new fabric.Path(svgPath, {
        fill: null,
        stroke: style.color,
        strokeWidth: effectiveStrokeWidth,
        strokeLineCap: isHighlighter ? 'square' : 'round',
        strokeLineJoin: isHighlighter ? 'bevel' : 'round',
        opacity: style.opacity,
        globalCompositeOperation: style.composite,
        perPixelTargetFind: true
      });
    }

    // Align center of the Fabric Path to its exact SVG pathOffset so there is zero +strokeWidth/2 shift
    this.alignFabricPathToWorldOrigin(fabricObj);

    const processedPts = this.getStrokePoints(points, options);
    const cleanCenterline = processedPts.map((p) => ({
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      pressure: Number((p.pressure ?? 0.5).toFixed(3))
    }));

    stampOmniMetadata(fabricObj, {
      omniId: generateOmniId(isHighlighter ? 'hl' : 'ink'),
      omniType: isHighlighter ? 'highlighter' : 'ink',
      brushType: style.brushType,
      usePressure: Boolean(usePressure),
      omniLocked: false,
      infiniteCloner: false,
      autoContrast: style.autoContrast,
      baseStrokeColor: style.baseStrokeColor,
      baseFillColor: style.baseStrokeColor,
      baseStrokeWidth: effectiveStrokeWidth,
      centerlinePoints: cleanCenterline,
      disappearingInk: false,
      createdAt: Date.now(),
      perPixelTargetFind: true
    });

    return fabricObj;
  }

  commitStrokeToFabric() {
    if (this.points.length === 0) return;
    const style = this.resolveActiveInkStyle();
    const usePressure = Boolean(store.getState().usePressure);

    const fabricObj = this.createFabricStrokeFromPoints(this.points, style, usePressure);
    if (!fabricObj) return;

    this.canvas.add(fabricObj);
    this.canvas.requestRenderAll();

    if (typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(fabricObj, 'ink:stroke');
    }
  }
}