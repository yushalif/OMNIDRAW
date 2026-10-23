/**
 * OmniBoard Phase 2 — Hardware Stylus Pressure & Multi-Brush Inking Engine (`js/inking/ink-engine.js`)
 * Built for XP-Pen Deco V2 & Windows Ink / Wintab PointerEvents:
 * - Captures native `PointerEvent.pressure` (0.0 to 1.0) + `e.getCoalescedEvents()`
 * - Supports 3 distinct Pen Brush Types:
 *     1. 'ballpoint'   — Fine Ballpoint (subtle pressure modulation or uniform round stroke)
 *     2. 'fountain'    — Dynamic Brush Pen (wide pressure taper 0.18x to 1.85x)
 *     3. 'calligraphy' — 45° Italic Calligraphy Nib (angle-dependent + pressure ribbon stroke)
 * - Supports toggling Pressure Sensitivity ON or OFF for all 3 brushes
 * - Supports Multiply-Blend Chisel Highlighter
 */

import { store } from '../core/state.js';
import { generateOmniId } from '../canvas/custom-objects.js';

const NEUTRAL_INK_HEX = '#1e293b';
const CALLIGRAPHY_ANGLE_RAD = -Math.PI / 4; // -45 degrees italic nib
const NIB_DIR_X = Math.cos(CALLIGRAPHY_ANGLE_RAD);
const NIB_DIR_Y = Math.sin(CALLIGRAPHY_ANGLE_RAD);

export function hexToRgba(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') return `rgba(30, 41, 59, ${alpha})`;
  const cleaned = hex.replace('#', '').trim();
  const fullHex =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const num = parseInt(fullHex, 16);
  if (Number.isNaN(num)) return hex;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function fmt(n) {
  return Number(n.toFixed(2));
}

export class InkEngine {
  constructor(boardManager) {
    this.boardManager = boardManager;
    this.canvas = boardManager.canvas;

    this.isDrawingStroke = false;
    this.activePointerId = null;
    this.rawPoints = [];

    this.init();
  }

  init() {
    const upperEl = this.canvas.upperCanvasEl;

    // Bind native PointerEvents to capture true XP-Pen Deco V2 hardware pressure
    upperEl.addEventListener('pointerdown', (e) => this.handlePointerDown(e));
    upperEl.addEventListener('pointermove', (e) => this.handlePointerMove(e));
    upperEl.addEventListener('pointerup', (e) => this.handlePointerUp(e));
    upperEl.addEventListener('pointercancel', (e) => this.handlePointerUp(e));

    store.subscribe('ink:changed', () => {
      this.syncBrushWithState();
    });

    store.subscribe('theme:changed', () => {
      this.syncBrushWithState();
    });
  }

  getEffectivePenColor(rawHex) {
    const isDarkTheme = store.getThemeConfig().isDark;
    const normalized = (rawHex || '').trim().toLowerCase();
    if (normalized === NEUTRAL_INK_HEX || normalized === '#f8fafc' || normalized === '#000000') {
      return isDarkTheme ? '#f8fafc' : '#1e293b';
    }
    return rawHex;
  }

  isNeutralAutoContrastColor(rawHex) {
    const normalized = (rawHex || '').trim().toLowerCase();
    return normalized === NEUTRAL_INK_HEX || normalized === '#f8fafc' || normalized === '#000000';
  }

  syncBrushWithState() {
    if (!this.canvas) return;
    // Always keep Fabric's legacy mouse-only PencilBrush disabled so our PointerEvent engine runs cleanly
    this.canvas.isDrawingMode = false;

    const tool = store.getState().activeTool;
    if (tool === 'pen' || tool === 'highlighter') {
      this.canvas.selection = false;
      this.canvas.defaultCursor = 'crosshair';
      this.canvas.hoverCursor = 'crosshair';
    }
  }

  disableDrawingMode() {
    if (this.isDrawingStroke) {
      this.cancelActiveStroke();
    }
    if (this.canvas) {
      this.canvas.isDrawingMode = false;
    }
  }

  cancelActiveStroke() {
    this.isDrawingStroke = false;
    this.activePointerId = null;
    this.rawPoints = [];
    this.clearTopContext();
  }

  clearTopContext() {
    if (!this.canvas || !this.canvas.contextTop) return;
    this.canvas.clearContext(this.canvas.contextTop);
  }

  /**
   * Converts a PointerEvent client coordinate into Fabric world space coordinates.
   */
  clientToWorld(clientX, clientY) {
    const rect = this.canvas.upperCanvasEl.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const vpt = this.canvas.viewportTransform;
    const zoom = vpt[0] || 1;
    return {
      x: (sx - vpt[4]) / zoom,
      y: (sy - vpt[5]) / zoom
    };
  }

  /**
   * Reads normalized pressure (0.05..1.0) from an XP-Pen stylus or simulates velocity pressure for a mouse.
   */
  extractPointSample(e, prevSample = null) {
    const world = this.clientToWorld(e.clientX, e.clientY);
    const now = e.timeStamp || performance.now();
    const pointerType = e.pointerType || 'mouse';

    let pressure = 0.5;
    if (pointerType === 'pen') {
      // Hardware Stylus (XP-Pen Deco V2 reports 0.0..1.0 across 8192 pressure levels)
      pressure = typeof e.pressure === 'number' && e.pressure > 0 ? e.pressure : 0.5;
    } else if (pointerType === 'touch') {
      pressure = typeof e.pressure === 'number' && e.pressure > 0 ? e.pressure : 0.55;
    } else {
      // Mouse fallback: subtle velocity-based pressure simulation when Pressure is toggled ON
      if (prevSample) {
        const dt = Math.max(1, now - prevSample.t);
        const dist = Math.hypot(world.x - prevSample.x, world.y - prevSample.y);
        const velocity = dist / dt; // px per ms
        const targetP = Math.max(0.28, Math.min(0.88, 0.82 - velocity * 0.18));
        pressure = prevSample.p * 0.65 + targetP * 0.35;
      } else {
        pressure = 0.55;
      }
    }

    pressure = Math.max(0.05, Math.min(1.0, pressure));
    store.updateStylusTelemetry(pointerType, pressure);

    return {
      x: world.x,
      y: world.y,
      p: pressure,
      t: now,
      pointerType
    };
  }

  handlePointerDown(e) {
    const state = store.getState();
    const tool = state.activeTool;

    if (tool !== 'pen' && tool !== 'highlighter') return;
    if (this.boardManager.isSpacePressed || this.boardManager.isPanning) return;
    if (this.boardManager.touchState && this.boardManager.touchState.active) return;
    if (e.button === 1 || e.button === 2) return; // Ignore middle/right click

    e.preventDefault();
    this.isDrawingStroke = true;
    this.activePointerId = e.pointerId;

    try {
      this.canvas.upperCanvasEl.setPointerCapture(e.pointerId);
    } catch (_) {
      // Ignore if pointer capture unsupported
    }

    const firstSample = this.extractPointSample(e, null);
    this.rawPoints = [firstSample];
    this.renderLiveStrokePreview();
  }

  handlePointerMove(e) {
    const tool = store.getState().activeTool;
    if (tool === 'pen' || tool === 'highlighter') {
      // Update live hover/telemetry if stylus is hovering or pressing
      if (e.pointerType === 'pen' && !this.isDrawingStroke) {
        store.updateStylusTelemetry('pen', e.pressure || 0);
      }
    }

    if (!this.isDrawingStroke || e.pointerId !== this.activePointerId) return;
    if (this.boardManager.isSpacePressed || this.boardManager.isPanning) {
      this.cancelActiveStroke();
      return;
    }

    const zoom = this.canvas.getZoom() || 1;
    const minSampleDist = Math.max(0.6, 1.35 / zoom);

    // Use getCoalescedEvents() for 200Hz+ XP-Pen Deco V2 tablet report rate smoothness
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
    const eventList = events && events.length > 0 ? events : [e];

    for (const ev of eventList) {
      const lastPt = this.rawPoints[this.rawPoints.length - 1];
      const sample = this.extractPointSample(ev, lastPt);
      const dist = Math.hypot(sample.x - lastPt.x, sample.y - lastPt.y);

      if (dist >= minSampleDist) {
        // Smooth pressure transitions slightly
        sample.p = lastPt.p * 0.35 + sample.p * 0.65;
        this.rawPoints.push(sample);
      } else {
        // Update peak pressure in place if held still
        lastPt.p = Math.max(lastPt.p, sample.p);
      }
    }

    this.renderLiveStrokePreview();
  }

  handlePointerUp(e) {
    if (!this.isDrawingStroke || e.pointerId !== this.activePointerId) return;

    try {
      this.canvas.upperCanvasEl.releasePointerCapture(e.pointerId);
    } catch (_) {
      // Ignore
    }

    this.isDrawingStroke = false;
    this.activePointerId = null;
    this.clearTopContext();

    if (this.rawPoints.length === 0) return;

    const pathObj = this.buildFabricObjectFromPoints(this.rawPoints);
    this.rawPoints = [];

    if (pathObj) {
      this.canvas.add(pathObj);
      this.boardManager.onInkStrokeCreated(pathObj);
    }

    // Reset live pressure bar to 0 on pen-up
    store.updateStylusTelemetry(e.pointerType || 'mouse', 0);
  }

  /**
   * Computes smoothed coordinates, normals, and per-point radius for the current brush configuration.
   */
  computeStrokeProfile(points, baseWidth, brushType, pressureEnabled) {
    const n = points.length;
    if (n === 0) return [];

    // Smooth positions with a lightweight 3-point filter
    const smoothed = points.map((pt, i) => {
      if (i === 0 || i === n - 1) return { ...pt };
      const prev = points[i - 1];
      const next = points[i + 1];
      return {
        x: prev.x * 0.2 + pt.x * 0.6 + next.x * 0.2,
        y: prev.y * 0.2 + pt.y * 0.6 + next.y * 0.2,
        p: prev.p * 0.25 + pt.p * 0.5 + next.p * 0.25
      };
    });

    const profile = [];

    for (let i = 0; i < n; i++) {
      const curr = smoothed[i];
      const prev = i > 0 ? smoothed[i - 1] : curr;
      const next = i < n - 1 ? smoothed[i + 1] : curr;

      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      const len = Math.hypot(tx, ty);
      if (len > 0.0001) {
        tx /= len;
        ty /= len;
      } else {
        tx = 1;
        ty = 0;
      }

      // Perpendicular normal
      const nx = -ty;
      const ny = tx;

      // Determine pressure multiplier
      let pFactor = 1.0;
      if (pressureEnabled) {
        const p = curr.p;
        if (brushType === 'ballpoint') {
          // Subtle, crisp ballpoint pressure response
          pFactor = 0.62 + 0.65 * Math.pow(p, 0.85);
        } else if (brushType === 'fountain') {
          // Expressive wide-range brush pen curve (0.18x to 1.85x) with gentle tip taper
          let taper = 1.0;
          if (n > 4) {
            if (i === 0) taper = 0.45;
            else if (i === 1) taper = 0.75;
            else if (i === n - 1) taper = 0.45;
            else if (i === n - 2) taper = 0.75;
          }
          pFactor = (0.18 + 1.67 * Math.pow(p, 1.15)) * taper;
        } else if (brushType === 'calligraphy') {
          // Calligraphy nib pressure response
          pFactor = 0.45 + 1.15 * Math.pow(p, 0.9);
        }
      } else if (brushType === 'fountain') {
        pFactor = 1.12;
      }

      let radius = Math.max(0.5, (baseWidth * pFactor) / 2);

      // If Calligraphy brush, modulate width by the angle between stroke normal and the 45° italic nib
      if (brushType === 'calligraphy') {
        const dot = Math.abs(nx * NIB_DIR_X + ny * NIB_DIR_Y);
        const angleFactor = Math.max(0.22, Math.min(1.35, 0.22 + dot * 1.15));
        radius = Math.max(0.6, (baseWidth * 0.75 * pFactor) * angleFactor);
      }

      profile.push({
        x: curr.x,
        y: curr.y,
        tx,
        ty,
        nx,
        ny,
        r: radius
      });
    }

    return profile;
  }

  /**
   * Builds an SVG Path string (`M ... Q ... Z`) representing the outer contour of a variable-width
   * or calligraphy stroke so Fabric.js v5.3.0 can render it as a filled vector `fabric.Path`.
   */
  buildVariableWidthPolygonSvgPath(profile) {
    const n = profile.length;
    if (n === 0) return '';

    const first = profile[0];
    if (n === 1) {
      const r = Math.max(1, first.r);
      const cx = fmt(first.x);
      const cy = fmt(first.y);
      return `M ${fmt(first.x - r)} ${cy} A ${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(first.x + r)} ${cy} A ${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(first.x - r)} ${cy} Z`;
    }

    const leftPts = [];
    const rightPts = [];

    for (let i = 0; i < n; i++) {
      const pt = profile[i];
      leftPts.push({
        x: pt.x + pt.nx * pt.r,
        y: pt.y + pt.ny * pt.r
      });
      rightPts.push({
        x: pt.x - pt.nx * pt.r,
        y: pt.y - pt.ny * pt.r
      });
    }

    const cmds = [];
    cmds.push(`M ${fmt(leftPts[0].x)} ${fmt(leftPts[0].y)}`);

    // Forward along left edge using smooth quadratic midpoint splines
    for (let i = 1; i < n - 1; i++) {
      const midX = (leftPts[i].x + leftPts[i + 1].x) / 2;
      const midY = (leftPts[i].y + leftPts[i + 1].y) / 2;
      cmds.push(`Q ${fmt(leftPts[i].x)} ${fmt(leftPts[i].y)} ${fmt(midX)} ${fmt(midY)}`);
    }
    const lastL = leftPts[n - 1];
    cmds.push(`L ${fmt(lastL.x)} ${fmt(lastL.y)}`);

    // Rounded end cap around the last point
    const lastP = profile[n - 1];
    const lastR = rightPts[n - 1];
    const endTipX = lastP.x + lastP.tx * lastP.r;
    const endTipY = lastP.y + lastP.ty * lastP.r;
    cmds.push(`Q ${fmt(endTipX)} ${fmt(endTipY)} ${fmt(lastR.x)} ${fmt(lastR.y)}`);

    // Backward along right edge using smooth quadratic midpoint splines
    for (let i = n - 2; i > 0; i--) {
      const midX = (rightPts[i].x + rightPts[i - 1].x) / 2;
      const midY = (rightPts[i].y + rightPts[i - 1].y) / 2;
      cmds.push(`Q ${fmt(rightPts[i].x)} ${fmt(rightPts[i].y)} ${fmt(midX)} ${fmt(midY)}`);
    }
    const firstR = rightPts[0];
    cmds.push(`L ${fmt(firstR.x)} ${fmt(firstR.y)}`);

    // Rounded start cap around the first point
    const startTipX = first.x - first.tx * first.r;
    const startTipY = first.y - first.ty * first.r;
    cmds.push(`Q ${fmt(startTipX)} ${fmt(startTipY)} ${fmt(leftPts[0].x)} ${fmt(leftPts[0].y)} Z`);

    return cmds.join(' ');
  }

  /**
   * Builds a smooth centerline SVG path string (`M ... Q ...`) for uniform-width strokes
   * (e.g., Chisel Highlighter, or Ballpoint/Brush Pen when Pressure Sensitivity is OFF).
   */
  buildCenterlineSvgPath(points) {
    const n = points.length;
    if (n === 0) return '';
    if (n === 1) {
      const p = points[0];
      return `M ${fmt(p.x)} ${fmt(p.y)} L ${fmt(p.x + 0.1)} ${fmt(p.y + 0.1)}`;
    }

    const cmds = [`M ${fmt(points[0].x)} ${fmt(points[0].y)}`];
    for (let i = 1; i < n - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      cmds.push(`Q ${fmt(points[i].x)} ${fmt(points[i].y)} ${fmt(midX)} ${fmt(midY)}`);
    }
    const last = points[n - 1];
    cmds.push(`L ${fmt(last.x)} ${fmt(last.y)}`);
    return cmds.join(' ');
  }

  /**
   * Renders the active stroke in real time onto `canvas.contextTop` at 60fps+.
   */
  renderLiveStrokePreview() {
    const ctx = this.canvas.contextTop;
    if (!ctx) return;

    this.clearTopContext();
    if (this.rawPoints.length === 0) return;

    const state = store.getState();
    const tool = state.activeTool;
    const ink = state.inkSettings;
    const vpt = this.canvas.viewportTransform;

    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);

    if (tool === 'highlighter') {
      const d = this.buildCenterlineSvgPath(this.rawPoints);
      const path2d = new Path2D(d);
      ctx.strokeStyle = hexToRgba(ink.highlighterColor, ink.highlighterOpacity || 0.42);
      ctx.lineWidth = Number(ink.highlighterWidth) || 26;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'bevel';
      ctx.stroke(path2d);
    } else {
      const effectiveColor = this.getEffectivePenColor(ink.penColor);
      const baseWidth = Number(ink.penWidth) || 6;
      const brushType = ink.penBrushType || 'fountain';
      const pressureEnabled = ink.pressureEnabled !== false;

      const usePolygonFill = pressureEnabled || brushType === 'calligraphy';

      if (usePolygonFill) {
        const profile = this.computeStrokeProfile(this.rawPoints, baseWidth, brushType, pressureEnabled);
        const svgPath = this.buildVariableWidthPolygonSvgPath(profile);
        const path2d = new Path2D(svgPath);
        ctx.fillStyle = effectiveColor;
        ctx.fill(path2d);
      } else {
        const d = this.buildCenterlineSvgPath(this.rawPoints);
        const path2d = new Path2D(d);
        ctx.strokeStyle = effectiveColor;
        ctx.lineWidth = brushType === 'fountain' ? baseWidth * 1.12 : baseWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke(path2d);
      }
    }

    ctx.restore();
  }

  /**
   * Converts the completed raw points array into a persistent `fabric.Path` object on `pointerup`.
   */
  buildFabricObjectFromPoints(points) {
    const fabric = window.fabric;
    const state = store.getState();
    const tool = state.activeTool;
    const ink = state.inkSettings;
    const isDarkTheme = store.getThemeConfig().isDark;

    if (tool === 'highlighter') {
      const d = this.buildCenterlineSvgPath(points);
      const solidHex = ink.highlighterColor || '#facc15';
      const opacity = Number(ink.highlighterOpacity) || 0.42;

      const hlPath = new fabric.Path(d, {
        omniId: generateOmniId('hl'),
        omniType: 'highlighter-stroke',
        brushType: 'highlighter',
        omniLocked: false,
        infiniteCloner: false,
        autoContrast: false,
        baseStrokeColor: solidHex,
        baseFillColor: null,
        disappearingInk: false,
        createdAt: Date.now(),
        fill: null,
        stroke: solidHex,
        strokeWidth: Number(ink.highlighterWidth) || 26,
        opacity,
        strokeLineCap: 'square',
        strokeLineJoin: 'bevel',
        globalCompositeOperation: isDarkTheme ? 'source-over' : 'multiply',
        selectable: false,
        evented: false,
        perPixelTargetFind: true
      });
      hlPath.setCoords();
      return hlPath;
    }

    // Pen Tool (Ballpoint, Brush Pen, or Calligraphy)
    const isAutoContrast = this.isNeutralAutoContrastColor(ink.penColor);
    const effectiveColor = this.getEffectivePenColor(ink.penColor);
    const baseWidth = Number(ink.penWidth) || 6;
    const brushType = ink.penBrushType || 'fountain';
    const pressureEnabled = ink.pressureEnabled !== false;

    const usePolygonFill = pressureEnabled || brushType === 'calligraphy';

    if (usePolygonFill) {
      const profile = this.computeStrokeProfile(points, baseWidth, brushType, pressureEnabled);
      const svgPath = this.buildVariableWidthPolygonSvgPath(profile);

      const varPath = new fabric.Path(svgPath, {
        omniId: generateOmniId('pen'),
        omniType: 'pen-stroke',
        brushType,
        omniLocked: false,
        infiniteCloner: false,
        autoContrast: isAutoContrast,
        baseStrokeColor: ink.penColor,
        baseFillColor: ink.penColor,
        disappearingInk: false,
        createdAt: Date.now(),
        fill: effectiveColor,
        stroke: effectiveColor,
        strokeWidth: 0.35,
        strokeLineJoin: 'round',
        strokeLineCap: 'round',
        opacity: 1.0,
        globalCompositeOperation: 'source-over',
        selectable: false,
        evented: false,
        perPixelTargetFind: true
      });
      varPath.setCoords();
      return varPath;
    } else {
      const d = this.buildCenterlineSvgPath(points);
      const uniformWidth = brushType === 'fountain' ? baseWidth * 1.12 : baseWidth;

      const uniformPath = new fabric.Path(d, {
        omniId: generateOmniId('pen'),
        omniType: 'pen-stroke',
        brushType,
        omniLocked: false,
        infiniteCloner: false,
        autoContrast: isAutoContrast,
        baseStrokeColor: ink.penColor,
        baseFillColor: null,
        disappearingInk: false,
        createdAt: Date.now(),
        fill: null,
        stroke: effectiveColor,
        strokeWidth: uniformWidth,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        opacity: 1.0,
        globalCompositeOperation: 'source-over',
        selectable: false,
        evented: false,
        perPixelTargetFind: true
      });
      uniformPath.setCoords();
      return uniformPath;
    }
  }
}