/**
 * OmniBoard PWA — O(1) Incremental Wet-Ink Engine, Centripetal Catmull-Rom Spline Fitter & 4-Mode Vector Eraser
 * (`js/inking/ink-engine.js`)
 * Allowed imports: ../core/state.js, ../canvas/custom-objects.js
 */
import {
  store,
  BOARD_THEMES,
  resolveAutoContrastColor,
  NEUTRAL_DARK_INK,
  NEUTRAL_LIGHT_INK
} from '../core/state.js';
import {
  stampOmniMetadata,
  generateOmniId,
  buildPhase3ShapeGroup,
  buildCustomPolygonOrZigzag,
  buildCartesianGraphGroup,
  isBoardImageObject,
  getImageAverageLuminance,
  collectFlatShapeSurfaces,
  pointInFlatPoly,
  getBoardBackdropLuminance
} from '../canvas/custom-objects.js';
import { segmentsIntersect, isPointInPolygon, dist } from '../core/utils.js';

const CALLIGRAPHY_NIB_ANGLE = Math.PI / 4; // 45 deg italic nib

function isNeutralAutoColor(color) {
  if (!color || color === 'AUTO') return true;
  const norm = String(color).trim().toLowerCase().replace(/\s+/g, '');
  if (
    norm === '#fff' ||
    norm === '#ffffff' ||
    norm === '#000' ||
    norm === '#000000' ||
    norm === '#0a0f1d' ||
    norm === '#0f172a' ||
    norm === '#1e293b' ||
    norm === '#f8fafc' ||
    norm === 'rgb(255,255,255)' ||
    norm === 'rgb(0,0,0)' ||
    norm === 'rgb(10,15,29)' ||
    norm.startsWith('rgba(255,255,255') ||
    norm.startsWith('rgba(0,0,0') ||
    norm.startsWith('rgba(10,15,29')
  ) {
    return true;
  }
  const neutralNorm = String(NEUTRAL_DARK_INK || '#1e293b').trim().toLowerCase().replace(/\s+/g, '');
  return norm === neutralNorm;
}

function adjustColorForBackground(color, bgLuminance) {
  if (!color || typeof color !== 'string') return color;
  const isDarkBg = bgLuminance < 128;
  let r = 0, g = 0, b = 0;
  const norm = color.trim().toLowerCase();
  if (norm.startsWith('#')) {
    const hex = norm.slice(1);
    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
    } else if (hex.length >= 6) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
    }
  } else if (norm.startsWith('rgb')) {
    const match = norm.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (match) {
      r = parseInt(match[1], 10);
      g = parseInt(match[2], 10);
      b = parseInt(match[3], 10);
    }
  }
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if ((isDarkBg && lum < 100) || (!isDarkBg && lum > 155)) {
    const targetLum = isDarkBg ? 230 : 25;
    const factor = targetLum / Math.max(1, lum);
    r = Math.min(255, Math.round(r * factor));
    g = Math.min(255, Math.round(g * factor));
    b = Math.min(255, Math.round(b * factor));
  }
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function evalQuadBezier(p0x, p0y, cx, cy, p1x, p1y, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0x + 2 * mt * t * cx + t * t * p1x,
    y: mt * mt * p0y + 2 * mt * t * cy + t * t * p1y
  };
}

function evalCubicBezier(p0x, p0y, c1x, c1y, c2x, c2y, p1x, p1y, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0x + 3 * mt2 * t * c1x + 3 * mt * t2 * c2x + t2 * t * p1x,
    y: mt2 * mt * p0y + 3 * mt2 * t * c1y + 3 * mt * t2 * c2y + t2 * t * p1y
  };
}

function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const cr = Math.min(r, hx, hy);
  const qx = Math.abs(px - cx) - (hx - cr);
  const qy = Math.abs(py - cy) - (hy - cr);
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inDist = Math.min(Math.max(qx, qy), 0);
  return outDist + inDist - cr;
}

/**
 * Centripetal Catmull-Rom spline interpolation between p1 and p2 (given neighbors p0 and p3).
 * Eliminates sharp polygonal corners when swiping fast on mobile touch screens.
 */
function interpolateCatmullRomSegment(p0, p1, p2, p3, numSteps) {
  const out = [];
  for (let s = 1; s <= numSteps; s += 1) {
    const t = s / numSteps;
    const t2 = t * t;
    const t3 = t2 * t;

    const c0 = -0.5 * t3 + t2 - 0.5 * t;
    const c1 = 1.5 * t3 - 2.5 * t2 + 1.0;
    const c2 = -1.5 * t3 + 2.0 * t2 + 0.5 * t;
    const c3 = 0.5 * t3 - 0.5 * t2;

    const x = c0 * p0.x + c1 * p1.x + c2 * p2.x + c3 * p3.x;
    const y = c0 * p0.y + c1 * p1.y + c2 * p2.y + c3 * p3.y;
    const pressure = (p1.pressure ?? 0.5) + ((p2.pressure ?? 0.5) - (p1.pressure ?? 0.5)) * t;

    out.push({
      x,
      y,
      pressure,
      isHardwarePen: p2.isHardwarePen
    });
  }
  return out;
}

function perpendicularDistance(pt, lineStart, lineEnd) {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const magSq = dx * dx + dy * dy;
  if (magSq < 1e-6) return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  let u = ((pt.x - lineStart.x) * dx + (pt.y - lineStart.y) * dy) / magSq;
  u = Math.max(0, Math.min(1, u));
  return Math.hypot(pt.x - (lineStart.x + u * dx), pt.y - (lineStart.y + u * dy));
}

export function simplifyPointsRDP(points, epsilon = 0.55) {
  if (!points || points.length <= 4) return points;
  const n = points.length;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;

  const stack = [[0, n - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop();
    if (last - first <= 1) continue;

    let maxDist = 0;
    let index = first;
    const startPt = points[first];
    const endPt = points[last];

    for (let i = first + 1; i < last; i += 1) {
      const d = perpendicularDistance(points[i], startPt, endPt);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }

    if (maxDist > epsilon) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }

  const simplified = [];
  for (let i = 0; i < n; i += 1) {
    if (keep[i]) simplified.push(points[i]);
  }
  return simplified;
}

export class InkEngine {
  constructor(fabricCanvas, overlayCanvas, onMutationCommitted) {
    this.canvas = fabricCanvas;
    this.overlayCanvas = overlayCanvas || null;
    this.overlayCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
    this.onMutationCommitted = onMutationCommitted;

    // Offscreen O(1) wet-ink backing canvas so 1,000+ point scribbles never slow down on mobile
    this.wetInkCanvas = document.createElement('canvas');
    this.wetInkCtx = this.wetInkCanvas.getContext('2d');
    this.wetBakedIndex = 0;
    this.lastBakedRadius = null;

    this.isDrawing = false;
    this.activePointerId = null;
    this.rawInputPoints = []; // Raw pointer samples for Catmull-Rom spline subdivision
    this.points = []; // Subdivided, silky-smooth world points
    this.predictedTip = null;
    this.cursorWorldPos = null;
    this.lastEraseWorldPos = null;
    this.upperCanvasEl = null;

    this.simulatedPressure = 0.5;
    this.lastPressureEmitTime = 0;
    this.liveOverlayRafId = null;

    this.laserTrails = [];
    this.laserAnimFrame = null;

    this.eraserMutatedDuringDrag = false;

    this.polyVertices = [];
    this.lastPolyClickTime = 0;
    this.lastPolyClickPos = null;

    // Section A: Real-Time P2P Wet-Ink & Shape Stream State
    this.remoteLiveStrokes = new Map(); // senderKey -> live stroke/shape/eraser state
    this.activeLiveStrokeId = null;
    this.lastLiveBroadcastTime = 0;
    this.lastBroadcastPointIndex = 0;

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleDoubleClick = this.handleDoubleClick.bind(this);

    this.attachPointerListeners();
    this.enableHardwareCachingOnExistingStrokes();
    if (this.canvas && typeof this.canvas.on === 'function') {
      this.canvas.on('object:modified', (opt) => {
        const target = opt?.target;
        if (target) {
          this.handleStrokeMovedOrRepositioned(target);
        }
      });
    }
  }

  get polygonVertices() {
    return this.polyVertices;
  }

  finishActivePolygon(closeLoop = false) {
    this.commitPolygonOrZigzag(closeLoop);
  }

  cancelActivePolygon() {
    if (this.polyVertices.length > 0) {
      this.polyVertices = [];
      this.scheduleLiveOverlayRepaint();
      return true;
    }
    return false;
  }

  sanitizeLegacyDifferenceStrokes() {
    if (!this.canvas) return;
    let mutated = false;
    const objs = this.canvas.getObjects();
    for (let i = 0; i < objs.length; i += 1) {
      const o = objs[i];
      if (o && o.globalCompositeOperation === 'difference') {
        o.set('globalCompositeOperation', 'source-over');
        o.dirty = true;
        mutated = true;
      }
      if (o && o.type === 'group' && typeof o.getObjects === 'function') {
        o.getObjects().forEach((child) => {
          if (child.globalCompositeOperation === 'difference') {
            child.set('globalCompositeOperation', 'source-over');
            child.dirty = true;
            mutated = true;
          }
        });
      }
    }
    if (mutated) {
      this.canvas.requestRenderAll();
    }
  }

  handleStrokeMovedOrRepositioned(target) {
    if (!target) return;
    if (target.type === 'activeSelection' && typeof target.getObjects === 'function') {
      target.getObjects().forEach((child) => this.handleStrokeMovedOrRepositioned(child));
      return;
    }

    const isInk =
      target.omniType === 'ink' ||
      target.smartAwarenessInking ||
      (target.type === 'path' && target.autoContrast);
    if (!isInk) return;

    // Freehand strokes must retain their natural ink colors without accidental mutation or inversion on drag/selection
    if (target.globalCompositeOperation === 'difference') {
      target.set('globalCompositeOperation', 'source-over');
      target.dirty = true;
    }

    const state = store.getState();
    const targetNeutral = resolveAutoContrastColor(state.theme, state.customBgColor);
    const isDark = targetNeutral === NEUTRAL_LIGHT_INK;

    // Self-healing: if an auto-contrast stroke was previously stamped with dark/black ink on a dark board, heal it to clean white
    if (isDark && target.autoContrast !== false) {
      if (target.stroke && (target.stroke === '#000000' || target.stroke === '#1e293b' || target.stroke === 'black')) {
        target.set('stroke', targetNeutral);
        target.dirty = true;
      }
      if (typeof target.fill === 'string' && (target.fill === '#000000' || target.fill === '#1e293b' || target.fill === 'black')) {
        target.set('fill', targetNeutral);
        target.dirty = true;
      }
    }

    if (target.type === 'group' && typeof target.getObjects === 'function') {
      target.getObjects().forEach((child) => {
        if (child.globalCompositeOperation === 'difference') {
          child.set('globalCompositeOperation', 'source-over');
          child.dirty = true;
        }
        if (isDark && child.autoContrast !== false) {
          if (child.stroke && (child.stroke === '#000000' || child.stroke === '#1e293b' || child.stroke === 'black')) {
            child.set('stroke', targetNeutral);
            child.dirty = true;
          }
          if (typeof child.fill === 'string' && (child.fill === '#000000' || child.fill === '#1e293b' || child.fill === 'black')) {
            child.set('fill', targetNeutral);
            child.dirty = true;
          }
        }
      });
    }
  }

  enableHardwareCachingOnExistingStrokes() {
    if (!this.canvas) return;
    const upgradePaths = () => {
      this.sanitizeLegacyDifferenceStrokes();
      const objs = this.canvas.getObjects();
      for (let i = 0; i < objs.length; i += 1) {
        const o = objs[i];
        if (o && (o.type === 'path' || o.omniType === 'ink' || o.omniType === 'highlighter')) {
          // Freehand strokes must NEVER use objectCaching; offscreen backing stores cause GPU/RAM exhaustion & Out of Memory crashes!
          o.objectCaching = false;
          o.statefullCache = false;
          o.noScaleCache = true;
          if (o._cacheCanvas) {
            o._cacheCanvas.width = 0;
            o._cacheCanvas.height = 0;
            o._cacheCanvas = null;
          }
          if (o._cacheContext) {
            o._cacheContext = null;
          }
        }
      }
    };
    setTimeout(upgradePaths, 150);
    store.on('page:switched', () => setTimeout(upgradePaths, 60));
  }

  syncWetInkCanvasDimensions() {
    if (!this.overlayCanvas) return;
    if (
      this.wetInkCanvas.width !== this.overlayCanvas.width ||
      this.wetInkCanvas.height !== this.overlayCanvas.height
    ) {
      this.wetInkCanvas.width = this.overlayCanvas.width;
      this.wetInkCanvas.height = this.overlayCanvas.height;
    }
    const dpr = window.__OMNIBOARD__?.boardManager?.overlayDpr || Math.min(window.devicePixelRatio || 1, 2);
    this.wetInkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.wetInkCtx.clearRect(
      0,
      0,
      this.wetInkCanvas.width / dpr,
      this.wetInkCanvas.height / dpr
    );
    this.wetBakedIndex = 0;
    this.lastBakedRadius = null;
  }

  clearWetInk() {
    if (this.wetInkCtx && this.wetInkCanvas) {
      const dpr = window.__OMNIBOARD__?.boardManager?.overlayDpr || Math.min(window.devicePixelRatio || 1, 2);
      this.wetInkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.wetInkCtx.clearRect(0, 0, this.wetInkCanvas.width / dpr, this.wetInkCanvas.height / dpr);
    }
    this.wetBakedIndex = 0;
    this.lastBakedRadius = null;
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

  /**
   * Repaints ONLY the #overlay-canvas in O(1) time without calling Fabric's `canvas.requestRenderAll()`
   */
  scheduleLiveOverlayRepaint() {
    if (this.liveOverlayRafId) return;
    this.liveOverlayRafId = requestAnimationFrame(() => {
      this.liveOverlayRafId = null;
      if (!this.overlayCtx || !this.overlayCanvas) return;
      const bm = window.__OMNIBOARD__?.boardManager;
      const vpt = this.canvas?.viewportTransform || [1, 0, 0, 1, 0, 0];
      const dpr = bm?.overlayDpr || Math.min(window.devicePixelRatio || 1, 2);

      if (bm && typeof bm.renderScreenSpaceOverlay === 'function') {
        bm.renderScreenSpaceOverlay(vpt);
      } else {
        this.overlayCtx.save();
        this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.overlayCtx.clearRect(
          0,
          0,
          this.overlayCanvas.width / dpr,
          this.overlayCanvas.height / dpr
        );
        this.renderLiveStroke(this.overlayCtx, vpt);
        this.overlayCtx.restore();
      }
    });
  }

  emitLightweightPressure(pressure, pointerType = 'mouse', force = false) {
    store.state.livePressure = pressure;
    store.state.pointerType = pointerType;
    const now = performance.now();
    if (force || now - this.lastPressureEmitTime >= 80) {
      this.lastPressureEmitTime = now;
      store.emit('ink:pressure', store.state);
    }
  }

  isInteractiveToolActive() {
    const state = store.getState();
    if (state.isSpacePanning) return false;
    if (state.activeTool === 'arrows' && state.addCurvaturePointMode) return false;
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
      return s2d === 'polygon' || s2d === 'custom-polygon' || s2d === 'zigzag';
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

  extractPressure(e, prevPt = null, currPt = null, now = performance.now()) {
    const state = store.getState();
    const pointerType = e.pointerType || 'mouse';
    if (!state.usePressure) return 0.5;
    if (pointerType === 'pen') {
      return Math.max(0.015, Math.min(1.0, e.pressure || 0.5));
    }
    if (typeof e.pressure === 'number' && e.pressure > 0 && Math.abs(e.pressure - 0.5) > 0.01) {
      return Math.max(0.02, Math.min(1.0, e.pressure));
    }
    if (prevPt && currPt) {
      const dt = Math.max(1, now - (prevPt.time || now - 16));
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const zoom = vpt[0] || 1;
      const screenDist = Math.hypot(currPt.x - prevPt.x, currPt.y - prevPt.y) * zoom;
      const speedPxPerMs = screenDist / dt;
      const targetP = Math.max(0.26, Math.min(0.84, 0.78 - speedPxPerMs * 0.22));
      this.simulatedPressure = this.simulatedPressure * 0.76 + targetP * 0.24;
      return Number(this.simulatedPressure.toFixed(3));
    }
    this.simulatedPressure = 0.54;
    return this.simulatedPressure;
  }

  resolveColorWithAutoContrast(rawColor, autoContrastFlag, themeKey) {
    const state = store.getState();
    const isAuto = Boolean(
      rawColor === 'AUTO' || (autoContrastFlag && isNeutralAutoColor(rawColor))
    );
    if (!isAuto) {
      return {
        color: rawColor || resolveAutoContrastColor(themeKey, state.customBgColor),
        baseStrokeColor: rawColor || NEUTRAL_DARK_INK,
        autoContrast: false
      };
    }
    const resolved = resolveAutoContrastColor(themeKey, state.customBgColor);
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

    const rawPenWidth = Number(state.penWidth) || 4;
    const zoom = this.canvas.getZoom() || 1;
    const effectivePenWidth = state.penZoomScaling ? rawPenWidth : Math.max(1, rawPenWidth / zoom);

    const isSmartInkingActive = Boolean(state.smartAwarenessInking) && autoContrast;

    return {
      tool: 'pen',
      brushType: state.penBrushType || 'fountain',
      color,
      baseStrokeColor,
      autoContrast,
      width: effectivePenWidth,
      opacity: 1.0,
      composite: 'source-over',
      smartAwarenessInking: isSmartInkingActive
    };
  }

  parseHexOrRgbLuminance(colorStr) {
    if (!colorStr || typeof colorStr !== 'string') return 128;
    const s = colorStr.trim();
    if (s.startsWith('#')) {
      const hex = s.slice(1);
      if (hex.length === 3) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      }
      if (hex.length >= 6) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      }
    }
    const match = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (match) {
      const r = parseInt(match[1], 10);
      const g = parseInt(match[2], 10);
      const b = parseInt(match[3], 10);
      return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }
    return 128;
  }

  getImageLuminanceGrid(imgObj) {
    if (
      imgObj.__omniLuminanceGrid &&
      (imgObj.__omniLuminanceGrid instanceof Uint8Array ||
        typeof imgObj.__omniLuminanceGrid[0] === 'number')
    ) {
      return imgObj.__omniLuminanceGrid;
    }
    const elem =
      imgObj._element ||
      (typeof imgObj.getElement === 'function' ? imgObj.getElement() : null);
    if (!elem) {
      const avg = typeof getImageAverageLuminance === 'function'
        ? getImageAverageLuminance(imgObj)
        : (imgObj.__omniAvgLum ?? 240);
      const GRID_SIZE = 64;
      const fallback = new Uint8Array(GRID_SIZE * GRID_SIZE);
      fallback.fill(avg);
      fallback.__avgLum = avg;
      fallback.__isFallback = true;
      imgObj.__omniLuminanceGrid = fallback;
      return fallback;
    }
    const GRID_SIZE = 64;
    const offCanvas = document.createElement('canvas');
    offCanvas.width = GRID_SIZE;
    offCanvas.height = GRID_SIZE;
    const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
    try {
      offCtx.drawImage(elem, 0, 0, GRID_SIZE, GRID_SIZE);
      const imgData = offCtx.getImageData(0, 0, GRID_SIZE, GRID_SIZE).data;
      const totalPixels = GRID_SIZE * GRID_SIZE;
      const grid = new Uint8Array(totalPixels);
      let sumLum = 0;
      let validPixels = 0;
      for (let i = 0; i < totalPixels; i += 1) {
        const r = imgData[i * 4];
        const g = imgData[i * 4 + 1];
        const b = imgData[i * 4 + 2];
        const a = imgData[i * 4 + 3];
        if (a < 32) {
          grid[i] = 127; // Transparent pixel flag
        } else {
          const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
          grid[i] = lum;
          sumLum += lum;
          validPixels += 1;
        }
      }
      grid.__avgLum = validPixels > 0 ? Math.round(sumLum / validPixels) : 240;
      imgObj.__omniLuminanceGrid = grid;
      return grid;
    } catch (_) {
      const avg = typeof getImageAverageLuminance === 'function'
        ? getImageAverageLuminance(imgObj)
        : (imgObj.__omniAvgLum ?? 240);
      const totalPixels = GRID_SIZE * GRID_SIZE;
      const fallback = new Uint8Array(totalPixels);
      fallback.fill(avg);
      fallback.__avgLum = avg;
      fallback.__isFallback = true;
      imgObj.__omniLuminanceGrid = fallback;
      return fallback;
    }
  }

  isWorldPointInsideObject(obj, pt) {
    if (!obj || !obj.visible || obj.opacity === 0) return null;
    const { fabric } = window;
    if (!fabric) return null;

    try {
      // Fast AABB rejection check in world space
      if (typeof obj.getBoundingRect === 'function') {
        const br = obj.getBoundingRect(true, true);
        if (
          br &&
          !isNaN(br.left) &&
          (pt.x < br.left ||
            pt.x > br.left + br.width ||
            pt.y < br.top ||
            pt.y > br.top + br.height)
        ) {
          return null;
        }
      }

      // Calculate normalized u, v coordinates (0..1) inside the object in local object space
      const matrix = obj.calcTransformMatrix();
      const inv = fabric.util.invertTransform(matrix);
      const centerPt = fabric.util.transformPoint(new fabric.Point(pt.x, pt.y), inv);
      const w = obj.width || 1;
      const h = obj.height || 1;

      const halfW = w / 2;
      const halfH = h / 2;
      const isInside =
        centerPt.x >= -halfW &&
        centerPt.x <= halfW &&
        centerPt.y >= -halfH &&
        centerPt.y <= halfH;

      if (!isInside) return null;

      const u = Math.max(0, Math.min(1, (centerPt.x + halfW) / w));
      const v = Math.max(0, Math.min(1, (centerPt.y + halfH) / h));

      return { isInside: true, u, v };
    } catch (_) {}

    return null;
  }

  getImageLuminanceAtWorldPoint(imgObj, pt, surfaceHit = null) {
    // Flat filled shapes (rect, ellipse, triangle, polygon, sticky notes…) carry a ready luminance
    if (surfaceHit && surfaceHit.isFlatShape && typeof surfaceHit.lum === 'number') {
      return surfaceHit.lum;
    }
    const avgLum = typeof getImageAverageLuminance === 'function'
      ? getImageAverageLuminance(imgObj)
      : (imgObj.__omniAvgLum ?? imgObj.__omniLuminanceGrid?.__avgLum ?? 240);

    const grid = this.getImageLuminanceGrid(imgObj);
    if (!grid || typeof grid[0] !== 'number') {
      return imgObj.omniInverted ? 255 - avgLum : avgLum;
    }

    let u = surfaceHit?.u;
    let v = surfaceHit?.v;

    if (u === undefined || v === undefined) {
      const hit = this.isWorldPointInsideObject(imgObj, pt);
      if (!hit || !hit.isInside) {
        const avg = grid.__avgLum !== undefined ? grid.__avgLum : avgLum;
        return imgObj.omniInverted ? 255 - avg : avg;
      }
      u = hit.u;
      v = hit.v;
    }

    const GRID_SIZE = 64;
    const gx = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(u * GRID_SIZE)));
    const gy = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(v * GRID_SIZE)));
    let lum = grid[gy * GRID_SIZE + gx];
    if (lum === undefined || isNaN(lum) || lum === 127) {
      lum = grid.__avgLum !== undefined ? grid.__avgLum : avgLum;
    }
    if (imgObj.omniInverted) {
      lum = 255 - lum;
    }
    return lum;
  }

  findSurfaceUnderWorldPoint(pt) {
    const objects = this.canvas.getObjects();
    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (!obj || !obj.visible || obj.opacity === 0 || obj.disappearingInk) continue;
      if (
        obj.omniType === 'ink' ||
        obj.omniType === 'highlighter' ||
        obj.omniType === 'laser' ||
        obj.type === 'path' ||
        obj.type === 'line' ||
        (obj.type === 'group' && (obj.omniType === 'ink' || obj.smartAwarenessInking))
      ) continue;

      const hit = this.isWorldPointInsideObject(obj, pt);
      if (!hit || !hit.isInside) continue;

      if (
        isBoardImageObject(obj) ||
        (obj.type === 'image' && obj._element) ||
        (obj.omniType === 'local-image' && obj._element) ||
        (obj.omniType === 'pdf-slide')
      ) {
        return { type: 'image', obj, u: hit.u, v: hit.v };
      }

      // Opaque filled shapes also count as a surface, so ink inverts over them exactly like over images
      const shapeLum = this.sampleFlatShapeLuminance(obj, pt);
      if (typeof shapeLum === 'number') {
        return { type: 'image', obj, u: hit.u, v: hit.v, lum: shapeLum, isFlatShape: true };
      }
    }
    return null;
  }

  /** Effective luminance (0-255) of an opaque flat fill under a world point, or null when not over one. */
  sampleFlatShapeLuminance(obj, pt) {
    const surfaces = collectFlatShapeSurfaces(obj, [], getBoardBackdropLuminance());
    for (let i = surfaces.length - 1; i >= 0; i -= 1) {
      if (pointInFlatPoly(surfaces[i].poly, pt.x, pt.y)) return surfaces[i].lum;
    }
    return null;
  }

  resolveSmartInkColorForPoint(pt, baseStyle = null) {
    const state = store.getState();
    if (!state.smartAwarenessInking) {
      return baseStyle?.color || resolveAutoContrastColor(state.theme, state.customBgColor);
    }
    if (baseStyle && (baseStyle.tool === 'highlighter' || baseStyle.tool === 'laser')) {
      return baseStyle.color;
    }
    if (baseStyle && !baseStyle.autoContrast && !isNeutralAutoColor(baseStyle.color)) {
      const surface = this.findSurfaceUnderWorldPoint(pt);
      if (surface && surface.type === 'image') {
        const lum = this.getImageLuminanceAtWorldPoint(surface.obj, pt, surface);
        if (typeof lum === 'number' && !isNaN(lum)) {
          return adjustColorForBackground(baseStyle.color, lum);
        }
        const avg = typeof getImageAverageLuminance === 'function'
          ? getImageAverageLuminance(surface.obj)
          : 240;
        return adjustColorForBackground(baseStyle.color, avg);
      }
      return baseStyle.color;
    }

    const surface = this.findSurfaceUnderWorldPoint(pt);
    if (surface && surface.type === 'image') {
      const lum = this.getImageLuminanceAtWorldPoint(surface.obj, pt, surface);
      if (typeof lum === 'number' && !isNaN(lum)) {
        return lum > 128 ? '#000000' : '#ffffff';
      }
      const avg = typeof getImageAverageLuminance === 'function'
        ? getImageAverageLuminance(surface.obj)
        : 240;
      return avg > 128 ? '#000000' : '#ffffff';
    }

    return resolveAutoContrastColor(state.theme, state.customBgColor);
  }

  clearShapeHoldTimer() {
    if (this.shapeHoldTimer) {
      clearTimeout(this.shapeHoldTimer);
      this.shapeHoldTimer = null;
    }
    this.shapeHoldOrigin = null;
  }

  findDrawnShapeAtWorldPoint(worldPt) {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const objects = this.canvas.getObjects();
    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (!obj || !obj.visible || obj.disappearingInk) continue;
      const isShapeObj =
        String(obj.omniType || '').startsWith('shape-') ||
        String(obj.omniType || '').startsWith('test-') ||
        Boolean(obj.shapeMeta) ||
        obj.type === 'polygon' ||
        obj.type === 'polyline' ||
        obj.type === 'rect' ||
        obj.type === 'circle';
      if (!isShapeObj) continue;

      if (this.doesCapsuleHitObjectPrecise(worldPt.x, worldPt.y, worldPt.x, worldPt.y, 10 / zoom, obj)) {
        return obj;
      }
    }
    return null;
  }

  openHoldMenuForShape(targetShape, clientX, clientY) {
    this.handlePointerCancel();
    const bm = window.__OMNIBOARD__?.boardManager;
    this.canvas.setActiveObject(targetShape);
    this.canvas.requestRenderAll();
    bm?.updateSelectionTelemetry();
    if (bm && typeof bm.onContextMenuRequest === 'function') {
      bm.onContextMenuRequest(targetShape, clientX, clientY);
    }
  }

  handlePointerDown(e) {
    if (!this.isInteractiveToolActive()) return;
    const state = store.getState();
    const worldPt = this.clientToWorld(e.clientX, e.clientY);

    if (e.button !== 0 && e.pointerType === 'mouse') {
      if (this.polyVertices.length >= 2) {
        e.preventDefault();
        this.commitPolygonOrZigzag(false);
        return;
      }
      if (e.button === 2 && (state.activeTool === 'shapes' || state.activeTool === 'arrows')) {
        const hitShape = this.findDrawnShapeAtWorldPoint(worldPt);
        if (hitShape) {
          e.preventDefault();
          e.stopPropagation();
          this.openHoldMenuForShape(hitShape, e.clientX, e.clientY);
        }
      }
      return;
    }

    const now = performance.now();
    this.cursorWorldPos = worldPt;
    this.predictedTip = null;
    this.clearShapeHoldTimer();

    // Task 23: If in 'arrows' mode and the user clicks directly on an existing line/curve anchor,
    // yield to BoardManager so the user can bend or move that anchor immediately!
    if (state.activeTool === 'arrows' && e.button === 0) {
      const bm = window.__OMNIBOARD__?.boardManager;
      const nearHit = bm?.findArrowAndAnchorNearClient?.(e.clientX, e.clientY);
      if (
        nearHit &&
        nearHit.anchor &&
        nearHit.arrowObj &&
        (nearHit.anchor === 'curve' || nearHit.anchor.startsWith('curvePoint:'))
      ) {
        this.canvas.setActiveObject(nearHit.arrowObj);
        bm.activeArrowAnchor = nearHit.anchor;
        bm.activeArrowObject = nearHit.arrowObj;
        this.canvas.selection = false;
        this.canvas.requestRenderAll();
        return;
      }
    }

    if (this.isCartesianGraphMode(state)) {
      e.preventDefault();
      e.stopPropagation();
      this.spawnCartesianGraphAt(worldPt);
      return;
    }

    // Task 21: When in 'shapes' mode and hovering/clicking directly on the boundary of an existing drawn shape
    // (while not in the middle of placing multi-click polygon vertices), let Fabric select/move/resize that shape!
    if (state.activeTool === 'shapes' && this.polyVertices.length === 0) {
      const activeObj = this.canvas.getActiveObject();
      let isClickingActiveControl = false;
      if (activeObj && activeObj._findTargetCorner) {
        const pointer = this.canvas.getPointer(e, true);
        isClickingActiveControl = Boolean(
          activeObj._findTargetCorner(pointer, e.pointerType === 'touch')
        );
      }
      const hitShape = isClickingActiveControl
        ? activeObj
        : this.findDrawnShapeAtWorldPoint(worldPt);

      if (hitShape && !hitShape.omniLocked && !this.canvas.__omniPhysicsActive) {
        const startClientX = e.clientX;
        const startClientY = e.clientY;
        this.shapeHoldOrigin = { x: startClientX, y: startClientY };
        this.shapeHoldTimer = window.setTimeout(() => {
          this.shapeHoldTimer = null;
          this.openHoldMenuForShape(hitShape, startClientX, startClientY);
        }, 400);

        this.isHoveringExistingShapeInShapeMode = true;
        this.canvas.skipTargetFind = false;
        this.canvas.selection = true;
        if (!isClickingActiveControl) {
          this.canvas.setActiveObject(hitShape);
          this.canvas.requestRenderAll();
          window.__OMNIBOARD__?.boardManager?.updateSelectionTelemetry();
        }
        // Return without calling stopPropagation() so Fabric's native drag/move/scale handles this pointerdown!
        return;
      }
    }

    e.preventDefault();
    e.stopPropagation();

    // When drawing arrows (or locked shapes) on phone/tablet, pressing & holding 400ms opens its Context Menu!
    if (state.activeTool === 'shapes' || state.activeTool === 'arrows') {
      const hitShape = this.findDrawnShapeAtWorldPoint(worldPt);
      if (hitShape) {
        const startClientX = e.clientX;
        const startClientY = e.clientY;
        this.shapeHoldOrigin = { x: startClientX, y: startClientY };
        this.shapeHoldTimer = window.setTimeout(() => {
          this.shapeHoldTimer = null;
          this.openHoldMenuForShape(hitShape, startClientX, startClientY);
        }, 400);
      }
    }

    if (this.canvas.getActiveObject()) {
      this.canvas.discardActiveObject();
      this.canvas.requestRenderAll();
    }

    const pressure = this.extractPressure(e, null, worldPt, now);
    this.emitLightweightPressure(pressure, e.pointerType || 'mouse', true);

    if (this.isMultiClickPolygonMode(state)) {
      this.handlePolygonVertexClick(worldPt, now);
      return;
    }

    this.isDrawing = true;
    this.activePointerId = e.pointerId;
    this.eraserMutatedDuringDrag = false;
    this.lastEraseWorldPos = worldPt;
    this.sanitizeLegacyDifferenceStrokes();

    const activeInkStyle = this.resolveActiveInkStyle();
    const surface = this.findSurfaceUnderWorldPoint(worldPt);
    const isOverImage = Boolean(surface && surface.type === 'image');
    const smartColor = this.resolveSmartInkColorForPoint(worldPt, activeInkStyle);

    // If starting on an image with smart awareness, immediately adopt smartColor for active style
    // so wet ink, active stroke tail, and initial single dot render in inverted color from the very first frame!
    if (isOverImage && smartColor) {
      activeInkStyle.color = smartColor;
      activeInkStyle.baseStrokeColor = smartColor;
    }

    let startX = worldPt.x;
    let startY = worldPt.y;
    if (state.activeTool === 'arrows') {
      const bm = window.__OMNIBOARD__?.boardManager;
      const magSnap = bm?.findMagneticArrowEndpoint?.(startX, startY, null);
      if (magSnap) {
        startX = magSnap.x;
        startY = magSnap.y;
        bm.activeMagneticSnapPoint = { x: magSnap.x, y: magSnap.y };
      } else if (bm) {
        bm.activeMagneticSnapPoint = null;
      }
    }

    const firstPt = {
      x: startX,
      y: startY,
      pressure,
      isHardwarePen: e.pointerType === 'pen',
      time: now,
      shiftKey: Boolean(e.shiftKey),
      smartColor,
      isOverImage
    };
    this.rawInputPoints = [firstPt];
    this.points = [firstPt];
    this.syncWetInkCanvasDimensions();

    try {
      this.upperCanvasEl.setPointerCapture(e.pointerId);
    } catch (_) {
      // Ignore synthetic event capture errors
    }

    this.activeLiveStrokeId = generateOmniId('live');
    this.lastBroadcastPointIndex = 0;
    this.emitLiveInkFrame('start', true);

    if (state.activeTool === 'eraser') {
      this.applyEraserStep(worldPt, worldPt);
      this.canvas.requestRenderAll();
    } else {
      this.scheduleLiveOverlayRepaint();
    }
  }

  /**
   * Appends a raw touch/stylus point, applies 1€ speed-adaptive smoothing,
   * and subdivides wide mobile swipe gaps using a Centripetal Catmull-Rom spline
   * so fast curves are 100% round and never polygonal.
   */
  appendRawSampleWithSplineSubdivision(rawPt, pressure, isHardwarePen, now, zoom) {
    const activeInkStyle = this.resolveActiveInkStyle();
    const rawList = this.rawInputPoints;
    const prevRaw = rawList[rawList.length - 1];
    if (!prevRaw) {
      const surf = this.findSurfaceUnderWorldPoint(rawPt);
      const isOverImage = Boolean(surf && surf.type === 'image');
      const pt = {
        x: rawPt.x,
        y: rawPt.y,
        pressure,
        isHardwarePen,
        time: now,
        isOverImage,
        smartColor: this.resolveSmartInkColorForPoint(rawPt, activeInkStyle)
      };
      rawList.push(pt);
      this.points.push(pt);
      return;
    }

    const dt = Math.max(1, now - (prevRaw.time || now - 16));
    const screenDist = Math.hypot(rawPt.x - prevRaw.x, rawPt.y - prevRaw.y) * zoom;
    const speedPxPerMs = screenDist / dt;

    const brushType = store.getState().penBrushType || 'ballpoint';
    const isExpressiveBrush =
      store.getState().activeTool === 'pen' &&
      (brushType === 'fountain' || brushType === 'calligraphy');

    // 1€ Speed-Adaptive Filter: silky-smooth wave curves for Brush & Calligraphy
    const alpha = isExpressiveBrush
      ? Math.max(0.34, Math.min(0.86, 0.36 + speedPxPerMs * 0.3))
      : Math.max(0.38, Math.min(0.92, 0.42 + speedPxPerMs * 0.35));
    const filteredCoords = {
      x: prevRaw.x + (rawPt.x - prevRaw.x) * alpha,
      y: prevRaw.y + (rawPt.y - prevRaw.y) * alpha
    };
    const surfFiltered = this.findSurfaceUnderWorldPoint(filteredCoords);
    const isFilteredOverImage = Boolean(surfFiltered && surfFiltered.type === 'image');
    const filteredPt = {
      x: filteredCoords.x,
      y: filteredCoords.y,
      pressure: prevRaw.pressure * 0.66 + pressure * 0.34,
      isHardwarePen,
      time: now,
      isOverImage: isFilteredOverImage,
      smartColor: this.resolveSmartInkColorForPoint(filteredCoords, activeInkStyle)
    };

    rawList.push(filteredPt);

    const n = rawList.length;
    if (n === 2) {
      this.points.push(filteredPt);
      return;
    }

    // Subdivide the segment between rawList[n-3] and rawList[n-2] using Catmull-Rom spline
    const p0 = n >= 4 ? rawList[n - 4] : rawList[n - 3];
    const p1 = rawList[n - 3];
    const p2 = rawList[n - 2];
    const p3 = rawList[n - 1];

    const segScreenLen = Math.hypot(p2.x - p1.x, p2.y - p1.y) * zoom;
    const subSteps = isExpressiveBrush
      ? Math.max(3, Math.min(12, Math.ceil(segScreenLen / 2.2)))
      : Math.max(1, Math.min(6, Math.ceil(segScreenLen / 6)));

    // Replace the un-subdivided tip point with the Catmull-Rom subdivided points + new tip
    this.points.pop();
    const interpPts = interpolateCatmullRomSegment(p0, p1, p2, p3, subSteps);
    for (let k = 0; k < interpPts.length; k += 1) {
      const surfK = this.findSurfaceUnderWorldPoint(interpPts[k]);
      interpPts[k].isOverImage = Boolean(surfK && surfK.type === 'image');
      interpPts[k].smartColor = this.resolveSmartInkColorForPoint(interpPts[k], activeInkStyle);
      this.points.push(interpPts[k]);
    }
    const surf3 = this.findSurfaceUnderWorldPoint(p3);
    p3.isOverImage = Boolean(surf3 && surf3.type === 'image');
    p3.smartColor = this.resolveSmartInkColorForPoint(p3, activeInkStyle);
    this.points.push(p3);
  }

  handlePointerMove(e) {
    if (!this.isInteractiveToolActive()) return;
    const state = store.getState();
    const worldPt = this.clientToWorld(e.clientX, e.clientY);
    const prevCursor = this.cursorWorldPos || worldPt;
    this.cursorWorldPos = worldPt;

    if (this.polyVertices.length > 0 && this.isMultiClickPolygonMode(state)) {
      this.emitLiveInkFrame('poly', false);
      this.scheduleLiveOverlayRepaint();
      return;
    }

    if (this.shapeHoldOrigin) {
      const movedPx = Math.hypot(
        e.clientX - this.shapeHoldOrigin.x,
        e.clientY - this.shapeHoldOrigin.y
      );
      if (movedPx > 8) {
        this.clearShapeHoldTimer();
      }
    }

    if (!this.isDrawing) {
      const bm = window.__OMNIBOARD__?.boardManager;
      if (bm && bm.activeArrowAnchor && bm.activeArrowObject) {
        return;
      }
      if (e.pointerType === 'pen' && e.pressure > 0) {
        this.emitLightweightPressure(this.extractPressure(e), 'pen');
      }
      if (state.activeTool === 'eraser') {
        this.scheduleLiveOverlayRepaint();
      }
      // Task 21: In 'shapes' mode, auto-detect hovering over a drawn shape's boundary to allow immediate select/move
      if (state.activeTool === 'shapes' && this.polyVertices.length === 0 && e.buttons === 0) {
        const activeObj = this.canvas.getActiveObject();
        let overControl = false;
        if (activeObj && activeObj._findTargetCorner) {
          const pointer = this.canvas.getPointer(e, true);
          overControl = Boolean(activeObj._findTargetCorner(pointer, false));
        }
        const hitShape = overControl
          ? activeObj
          : this.findDrawnShapeAtWorldPoint(worldPt);
        const shouldEnableSelect = Boolean(
          !this.canvas.__omniPhysicsActive && hitShape && !hitShape.omniLocked
        );

        if (shouldEnableSelect !== Boolean(this.isHoveringExistingShapeInShapeMode)) {
          this.isHoveringExistingShapeInShapeMode = shouldEnableSelect;
          const bm = window.__OMNIBOARD__?.boardManager;
          this.canvas.skipTargetFind = !shouldEnableSelect;
          this.canvas.selection = shouldEnableSelect;
          if (bm && bm.workspaceEl) {
            bm.workspaceEl.classList.toggle('cursor-crosshair', !shouldEnableSelect);
          }
          if (this.upperCanvasEl) {
            this.upperCanvasEl.style.cursor = shouldEnableSelect ? 'move' : '';
          }
        }
      }
      return;
    }

    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) {
      return;
    }

    if (this.shapeHoldOrigin) {
      const movedPx = Math.hypot(
        e.clientX - this.shapeHoldOrigin.x,
        e.clientY - this.shapeHoldOrigin.y
      );
      if (movedPx > 8) {
        this.clearShapeHoldTimer();
      }
    }

    e.preventDefault();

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
      if (state.activeTool === 'arrows') {
        const bm = window.__OMNIBOARD__?.boardManager;
        const magSnap = bm?.findMagneticArrowEndpoint?.(endX, endY, null);
        if (magSnap) {
          endX = magSnap.x;
          endY = magSnap.y;
          bm.activeMagneticSnapPoint = { x: magSnap.x, y: magSnap.y };
        } else if (bm) {
          bm.activeMagneticSnapPoint = null;
        }
      }
      this.points[1] = {
        x: endX,
        y: endY,
        pressure: 0.5,
        time: performance.now()
      };
      this.emitLiveInkFrame('move', false);
      this.scheduleLiveOverlayRepaint();
      return;
    }

    if (state.activeTool === 'eraser' && state.eraserMode !== 'lasso') {
      const fromPt = this.lastEraseWorldPos || prevCursor;
      this.applyEraserStep(fromPt, worldPt);
      this.lastEraseWorldPos = worldPt;
      this.emitLiveInkFrame('move', false);
      if (this.eraserMutatedDuringDrag) {
        this.canvas.requestRenderAll();
      } else {
        this.scheduleLiveOverlayRepaint();
      }
      return;
    }

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const isExpressiveBrush =
      state.activeTool === 'pen' &&
      (state.penBrushType === 'fountain' || state.penBrushType === 'calligraphy');
    const minSampleScreenPx = isExpressiveBrush ? 1.15 : 2.2;

    const events =
      typeof e.getCoalescedEvents === 'function' && e.getCoalescedEvents().length > 0
        ? e.getCoalescedEvents()
        : [e];

    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      const now = performance.now();
      const rawPt = this.clientToWorld(ev.clientX, ev.clientY);
      const lastRaw = this.rawInputPoints[this.rawInputPoints.length - 1];
      const screenDist = lastRaw
        ? Math.hypot(rawPt.x - lastRaw.x, rawPt.y - lastRaw.y) * zoom
        : 999;

      if (screenDist >= minSampleScreenPx) {
        const rawPressure = this.extractPressure(ev, lastRaw, rawPt, now);
        this.appendRawSampleWithSplineSubdivision(
          rawPt,
          rawPressure,
          ev.pointerType === 'pen',
          now,
          zoom
        );
      }
    }

    // 1-step hardware predicted tip for zero-latency touch feedback
    this.predictedTip = null;
    if (typeof e.getPredictedEvents === 'function') {
      const predicted = e.getPredictedEvents();
      if (predicted && predicted.length > 0) {
        const pe = predicted[0];
        const pWorld = this.clientToWorld(pe.clientX, pe.clientY);
        const last = this.points[this.points.length - 1];
        if (last && Math.hypot(pWorld.x - last.x, pWorld.y - last.y) * zoom <= 26) {
          this.predictedTip = {
            x: last.x * 0.4 + pWorld.x * 0.6,
            y: last.y * 0.4 + pWorld.y * 0.6,
            pressure: last.pressure
          };
        }
      }
    }

    const latest = this.points[this.points.length - 1];
    if (latest) {
      this.emitLightweightPressure(latest.pressure, e.pointerType || 'mouse', false);
    }

    this.emitLiveInkFrame('move', false);
    this.scheduleLiveOverlayRepaint();
  }

  handlePointerUp(e) {
    this.clearShapeHoldTimer();
    if (!this.isDrawing) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    if (e && typeof e.clientX === 'number' && this.points.length >= 1) {
      let endWorld = this.clientToWorld(e.clientX, e.clientY);
      const last = this.points[this.points.length - 1];
      if (store.getState().activeTool === 'arrows' && this.points.length === 1) {
        const bmSnap = window.__OMNIBOARD__?.boardManager?.findMagneticArrowEndpoint?.(
          endWorld.x,
          endWorld.y,
          null
        );
        if (bmSnap) {
          endWorld = { x: bmSnap.x, y: bmSnap.y };
        }
      }
      if (Math.hypot(endWorld.x - last.x, endWorld.y - last.y) > 0.4) {
        const style = this.resolveActiveInkStyle();
        const surfEnd = this.findSurfaceUnderWorldPoint(endWorld);
        this.points.push({
          x: endWorld.x,
          y: endWorld.y,
          pressure: last.pressure,
          isHardwarePen: last.isHardwarePen,
          time: performance.now(),
          isOverImage: Boolean(surfEnd && surfEnd.type === 'image'),
          smartColor: this.resolveSmartInkColorForPoint(endWorld, style)
        });
      }
    }

    try {
      if (this.upperCanvasEl && e && e.pointerId !== undefined) {
        this.upperCanvasEl.releasePointerCapture(e.pointerId);
      }
    } catch (_) {
      // Ignore
    }

    this.emitLiveInkFrame('end', true);
    this.isDrawing = false;
    this.activePointerId = null;
    this.lastEraseWorldPos = null;
    this.predictedTip = null;
    this.emitLightweightPressure(0, e?.pointerType || 'mouse', true);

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

    const bm = window.__OMNIBOARD__?.boardManager;
    if (bm) bm.activeMagneticSnapPoint = null;
    this.rawInputPoints = [];
    this.points = [];
    this.clearWetInk();
    this.canvas.requestRenderAll();
  }

  handlePointerCancel() {
    this.clearShapeHoldTimer();
    if (!this.isDrawing) return;
    const bm = window.__OMNIBOARD__?.boardManager;
    if (bm) bm.activeMagneticSnapPoint = null;
    this.emitLiveInkFrame('end', true);
    this.isDrawing = false;
    this.activePointerId = null;
    this.lastEraseWorldPos = null;
    this.predictedTip = null;
    this.rawInputPoints = [];
    this.points = [];
    this.clearWetInk();
    this.emitLightweightPressure(0, 'mouse', true);
    this.scheduleLiveOverlayRepaint();
  }

  getStrokePoints(rawPoints, options = {}) {
    if (!rawPoints || rawPoints.length === 0) return [];
    const { skipRDP = false } = options;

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

    const vpt = this.canvas?.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const basePts =
      !skipRDP && rawPoints.length > 12
        ? simplifyPointsRDP(rawPoints, 0.45 / zoom)
        : rawPoints;

    let runningLength = 0;
    const strokePoints = [];
    let prevVx = 1;
    let prevVy = 0;

    for (let i = 0; i < basePts.length; i += 1) {
      const curr = basePts[i];
      const prev = i > 0 ? basePts[i - 1] : basePts[0];
      const next = i < basePts.length - 1 ? basePts[i + 1] : curr;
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

      if (i > 0) {
        const dot = vx * prevVx + vy * prevVy;
        if (dot < 0.35) {
          vx = prevVx * 0.55 + vx * 0.45;
          vy = prevVy * 0.55 + vy * 0.45;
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
        pressure: curr.pressure ?? 0.5,
        vector: { x: vx, y: vy },
        distance,
        runningLength
      });
    }

    return strokePoints;
  }

  computeVariableWidthRibbonRing(rawPoints, style, usePressure, options = {}) {
    const strokePoints = this.getStrokePoints(rawPoints, options);
    if (strokePoints.length === 0) return null;

    const baseRadius = Math.max(0.5, style.width / 2);
    const maxAllowedRadius = Math.max(1.2, baseRadius * 1.72);
    const minAllowedRadius = Math.max(0.18, baseRadius * 0.1);

    if (strokePoints.length === 1) {
      const p0 = strokePoints[0];
      const p = Math.max(0.015, Math.min(1.0, p0.pressure ?? 0.5));
      const pFactor = usePressure ? 0.12 + Math.pow(p, 1.4) * 1.45 : 0.85;
      const r = Math.max(minAllowedRadius, Math.min(maxAllowedRadius, baseRadius * pFactor));
      return { singleDot: { x: p0.x, y: p0.y, r } };
    }

    const totalLength = strokePoints[strokePoints.length - 1].runningLength;
    const disableTaper = Boolean(options.disableTaper);
    const disableStartTaper = disableTaper || Boolean(options.disableStartTaper);
    const disableEndTaper = disableTaper || Boolean(options.disableEndTaper);
    const taperStartDist = !disableStartTaper ? Math.min(16, totalLength * 0.14) : 0;
    const taperEndDist = !disableEndTaper ? Math.min(20, totalLength * 0.16) : 0;

    const rawRadii = new Array(strokePoints.length);

    for (let i = 0; i < strokePoints.length; i += 1) {
      const sp = strokePoints[i];
      const p = usePressure ? Math.max(0.015, Math.min(1.0, sp.pressure ?? 0.5)) : 0.5;
      let r = baseRadius;

      const tStart =
        taperStartDist > 0 ? Math.min(1, sp.runningLength / taperStartDist) : 1;
      const tEnd =
        taperEndDist > 0
          ? Math.min(1, (totalLength - sp.runningLength) / taperEndDist)
          : 1;
      const taperEase = Math.sin((Math.min(tStart, tEnd) * Math.PI) / 2);
      const taperFactor = 0.25 + 0.75 * taperEase;

      if (style.brushType === 'fountain') {
        // Non-linear gamma response matching reference image:
        // Soft fine pressure -> ~0.11x hairline; Medium -> ~0.58x; Hard -> ~1.66x bold swell
        const pCurve = usePressure ? Math.pow(p, 1.45) : 0.42;
        const pressureScale = 0.11 + 1.55 * pCurve;
        r = baseRadius * pressureScale * taperFactor;
      } else if (style.brushType === 'calligraphy') {
        const angle = Math.atan2(sp.vector.y, sp.vector.x);
        const angleFactor = Math.abs(Math.sin(angle - CALLIGRAPHY_NIB_ANGLE));
        const nibMod = 0.24 + 0.98 * angleFactor;
        const pCurve = usePressure ? Math.pow(p, 1.35) : 0.45;
        const pressureMod = 0.14 + 1.48 * pCurve;
        r = baseRadius * nibMod * pressureMod * taperFactor;
      }

      rawRadii[i] = Math.max(minAllowedRadius, Math.min(maxAllowedRadius, r));
    }

    // 2-Pass Gaussian smoothing on radii so continuous wave strokes swell and thin without stepping
    const radii = new Array(strokePoints.length);
    for (let pass = 0; pass < 2; pass += 1) {
      const src = pass === 0 ? rawRadii : [...radii];
      for (let i = 0; i < strokePoints.length; i += 1) {
        const rPrev2 = src[Math.max(0, i - 2)];
        const rPrev1 = src[Math.max(0, i - 1)];
        const rCurr = src[i];
        const rNext1 = src[Math.min(strokePoints.length - 1, i + 1)];
        const rNext2 = src[Math.min(strokePoints.length - 1, i + 2)];
        radii[i] =
          rPrev2 * 0.1 + rPrev1 * 0.22 + rCurr * 0.36 + rNext1 * 0.22 + rNext2 * 0.1;
      }
    }

    const leftPts = [];
    const rightPts = [];
    for (let i = 0; i < strokePoints.length; i += 1) {
      const sp = strokePoints[i];
      const r = radii[i];
      const nx = -sp.vector.y;
      const ny = sp.vector.x;

      leftPts.push({ x: sp.x + nx * r, y: sp.y + ny * r });
      rightPts.push({ x: sp.x - nx * r, y: sp.y - ny * r });
    }

    const firstSp = strokePoints[0];
    const firstRadius = radii[0];
    const firstNormalAngle = Math.atan2(firstSp.vector.x, -firstSp.vector.y);

    const lastSp = strokePoints[strokePoints.length - 1];
    const lastRadius = radii[radii.length - 1];
    const lastNormalAngle = Math.atan2(lastSp.vector.x, -lastSp.vector.y);

    const ring = [...leftPts];

    for (let step = 1; step < 6; step += 1) {
      const a = lastNormalAngle - (step / 6) * Math.PI;
      ring.push({
        x: lastSp.x + Math.cos(a) * lastRadius,
        y: lastSp.y + Math.sin(a) * lastRadius
      });
    }

    for (let i = rightPts.length - 1; i >= 0; i -= 1) {
      ring.push(rightPts[i]);
    }

    for (let step = 1; step < 6; step += 1) {
      const a = firstNormalAngle + Math.PI - (step / 6) * Math.PI;
      ring.push({
        x: firstSp.x + Math.cos(a) * firstRadius,
        y: firstSp.y + Math.sin(a) * firstRadius
      });
    }

    return { ring };
  }

  buildVariableWidthOutlineSVG(rawPoints, style, usePressure, options = {}) {
    const geom = this.computeVariableWidthRibbonRing(rawPoints, style, usePressure, options);
    if (!geom) return '';

    if (geom.singleDot) {
      const { x, y, r } = geom.singleDot;
      const k = r * 0.55228475;
      return [
        `M ${(x - r).toFixed(2)} ${y.toFixed(2)}`,
        `C ${(x - r).toFixed(2)} ${(y - k).toFixed(2)}, ${(x - k).toFixed(2)} ${(y - r).toFixed(2)}, ${x.toFixed(2)} ${(y - r).toFixed(2)}`,
        `C ${(x + k).toFixed(2)} ${(y - r).toFixed(2)}, ${(x + r).toFixed(2)} ${(y - k).toFixed(2)}, ${(x + r).toFixed(2)} ${y.toFixed(2)}`,
        `C ${(x + r).toFixed(2)} ${(y + k).toFixed(2)}, ${(x + k).toFixed(2)} ${(y + r).toFixed(2)}, ${x.toFixed(2)} ${(y + r).toFixed(2)}`,
        `C ${(x - k).toFixed(2)} ${(y + r).toFixed(2)}, ${(x - r).toFixed(2)} ${(y + k).toFixed(2)}, ${(x - r).toFixed(2)} ${y.toFixed(2)}`,
        'Z'
      ].join(' ');
    }

    const { ring } = geom;
    if (!ring || ring.length < 3) return '';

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
   * Builds a compound SVG path of short overlapping variable-width ribbon capsules (8 points per sub-path).
   * Because each sub-path is short and convex with matching clockwise winding, self-intersecting loops
   * never cancel out or leave black triangular holes!
   */
  buildSegmentedVariableWidthSVG(rawPoints, style, usePressure, options = {}) {
    const pts = this.getStrokePoints(rawPoints, options);
    if (pts.length <= 8) {
      return this.buildVariableWidthOutlineSVG(pts, style, usePressure, {
        ...options,
        skipRDP: true
      });
    }

    const chunkSize = 6;
    const subPaths = [];
    for (let i = 0; i < pts.length - 1; i += chunkSize) {
      const slice = pts.slice(i, Math.min(pts.length, i + chunkSize + 2));
      if (slice.length < 2) continue;
      const isFirst = i === 0;
      const isLast = i + chunkSize + 2 >= pts.length;
      const subSvg = this.buildVariableWidthOutlineSVG(slice, style, usePressure, {
        ...options,
        skipRDP: true,
        disableStartTaper: !isFirst,
        disableEndTaper: !isLast
      });
      if (subSvg) subPaths.push(subSvg);
    }
    return subPaths.join(' ');
  }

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

  traceSmoothCenterlineOnCtx(ctx, pts) {
    if (!pts || pts.length === 0) return;
    ctx.beginPath();
    if (pts.length === 1) {
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[0].x + 0.5, pts[0].y);
      return;
    }
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) {
      ctx.lineTo(pts[1].x, pts[1].y);
      return;
    }
    for (let i = 1; i < pts.length - 1; i += 1) {
      const curr = pts[i];
      const next = pts[i + 1];
      ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  /**
   * O(1) Incremental Wet-Ink Baker:
   * Bakes older segments of an active stroke into `this.wetInkCanvas` so each frame only
   * processes the newest points, keeping 1,000+ point scribbles at a locked 60 FPS on mobile!
   */
  bakeIncrementalSegmentsToWetCanvas(style, usePressure, vpt) {
    const n = this.points.length;
    const safeBakeEnd = n - 5;
    if (safeBakeEnd <= this.wetBakedIndex || safeBakeEnd < 2) return;

    const wCtx = this.wetInkCtx;
    if (!wCtx) return;

    wCtx.save();
    wCtx.translate(vpt[4], vpt[5]);
    wCtx.scale(vpt[0], vpt[3]);

    const sliceStart = Math.max(0, this.wetBakedIndex - 1);
    const chunk = this.points.slice(sliceStart, safeBakeEnd + 1);

    if (
      style.tool === 'pen' &&
      (style.brushType === 'calligraphy' || style.brushType === 'fountain')
    ) {
      let subRuns = [];
      let curRun = [chunk[0]];
      let curCol = chunk[0].smartColor || style.color;
      for (let j = 1; j < chunk.length; j += 1) {
        const p = chunk[j];
        const c = p.smartColor || style.color;
        if (c === curCol) {
          curRun.push(p);
        } else {
          curRun.push(p);
          subRuns.push({ color: curCol, points: curRun });
          curRun = [p];
          curCol = c;
        }
      }
      if (curRun.length >= 1) subRuns.push({ color: curCol, points: curRun });

      subRuns.forEach((sr, idx) => {
        if (sr.points.length < 2) return;
        const geom = this.computeVariableWidthRibbonRing(sr.points, { ...style, color: sr.color }, usePressure, {
          skipRDP: true,
          disableStartTaper: sliceStart > 0 || idx > 0,
          disableEndTaper: true
        });
        if (geom && geom.ring && geom.ring.length >= 3) {
          const { ring } = geom;
          wCtx.fillStyle = sr.color;
          wCtx.beginPath();
          wCtx.moveTo((ring[0].x + ring[1].x) * 0.5, (ring[0].y + ring[1].y) * 0.5);
          for (let i = 1; i < ring.length; i += 1) {
            const curr = ring[i];
            const next = ring[(i + 1) % ring.length];
            wCtx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
          }
          wCtx.closePath();
          wCtx.fill();
        }
      });
    } else {
      wCtx.lineWidth = style.width;
      wCtx.lineCap = style.tool === 'highlighter' ? 'square' : 'round';
      wCtx.lineJoin = style.tool === 'highlighter' ? 'bevel' : 'round';
      for (let i = this.wetBakedIndex; i < safeBakeEnd; i += 1) {
        const p0 = i > 0 ? this.points[i - 1] : this.points[0];
        const p1 = this.points[i];
        const p2 = this.points[i + 1];
        const segColor = p1.smartColor || style.color;
        wCtx.strokeStyle = segColor;
        wCtx.beginPath();
        const startMidX = i === 0 ? p0.x : (p0.x + p1.x) * 0.5;
        const startMidY = i === 0 ? p0.y : (p0.y + p1.y) * 0.5;
        const endMidX = (p1.x + p2.x) * 0.5;
        const endMidY = (p1.y + p2.y) * 0.5;
        wCtx.moveTo(startMidX, startMidY);
        wCtx.quadraticCurveTo(p1.x, p1.y, endMidX, endMidY);
        wCtx.stroke();
      }
    }

    wCtx.restore();
    this.wetBakedIndex = safeBakeEnd;
  }

  computeBallpointStrokeWidth(points, baseWidth, usePressure) {
    if (!usePressure || !points || points.length === 0) return baseWidth;
    let sum = 0;
    for (let i = 0; i < points.length; i += 1) {
      sum += points[i].pressure ?? 0.5;
    }
    const avgP = sum / points.length;
    return Math.max(1, Number((baseWidth * (0.68 + 0.64 * avgP)).toFixed(2)));
  }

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
      objectCaching: true,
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
    tempLaserObj.set({
      objectCaching: false,
      statefullCache: false,
      noScaleCache: true
    });

    this.canvas.add(tempLaserObj);

    const trail = {
      id: tempLaserObj.omniId,
      fabricObj: tempLaserObj,
      points: [...this.points],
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

  getObjectWorldBBox(obj) {
    if (!obj) return { left: 0, top: 0, width: 0, height: 0 };
    try {
      obj.setCoords();
      if (typeof obj.getBoundingRect === 'function') {
        const r = obj.getBoundingRect(true, true);
        if (r && !isNaN(r.left) && !isNaN(r.top) && !isNaN(r.width) && !isNaN(r.height)) {
          return r;
        }
      }
      if (obj.aCoords && obj.aCoords.tl && obj.aCoords.br) {
        const xs = [obj.aCoords.tl.x, obj.aCoords.tr.x, obj.aCoords.br.x, obj.aCoords.bl.x].filter((v) => !isNaN(v));
        const ys = [obj.aCoords.tl.y, obj.aCoords.tr.y, obj.aCoords.br.y, obj.aCoords.bl.y].filter((v) => !isNaN(v));
        if (xs.length === 4 && ys.length === 4) {
          const minX = Math.min(...xs);
          const maxX = Math.max(...xs);
          const minY = Math.min(...ys);
          const maxY = Math.max(...ys);
          return { left: minX, top: minY, width: maxX - minX, height: maxY - minY };
        }
      }
    } catch (_) {}
    return {
      left: obj.left || 0,
      top: obj.top || 0,
      width: (obj.width || 0) * (obj.scaleX || 1),
      height: (obj.height || 0) * (obj.scaleY || 1)
    };
  }

  /**
   * Extracts dense world-space geometry points for any object (including recursive child paths inside Groups!)
   * Used by both the 4-Mode Vector Eraser and the High-Precision Vector Lasso Selector.
   */
  getWorldCenterlineForStroke(obj) {
    const { fabric } = window;
    if (!obj || !fabric) return null;

    const matrix = obj.calcTransformMatrix();
    const pathOffset = obj.pathOffset || { x: 0, y: 0 };

    // 1. Centerline points stamped on object (single path or group)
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

    // 2. Groups without their own centerlinePoints: recurse into child strokes
    if (obj.type === 'group' && typeof obj.getObjects === 'function') {
      const groupPts = [];
      const children = obj.getObjects();
      for (let i = 0; i < children.length; i += 1) {
        const childPts = this.getWorldCenterlineForStroke(children[i]);
        if (childPts && childPts.length > 0) {
          groupPts.push(...childPts);
        }
      }
      if (groupPts.length > 0) return groupPts;
    }

    // 3. Shape metadata (for lines, arrows, curves)
    if (obj.shapeMeta && typeof obj.shapeMeta.x1 === 'number') {
      const m = obj.shapeMeta;
      const chain = [
        { x: m.x1, y: m.y1 },
        ...(Array.isArray(m.curvePoints) ? m.curvePoints : []),
        ...(typeof m.cx === 'number' ? [{ x: m.cx, y: m.cy }] : []),
        { x: m.x2, y: m.y2 }
      ];
      const dense = [];
      for (let i = 0; i < chain.length - 1; i += 1) {
        const a = chain[i];
        const b = chain[i + 1];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const steps = Math.max(1, Math.ceil(dist / 8));
        for (let s = 0; s <= steps; s += 1) {
          const t = s / steps;
          dense.push({
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            pressure: 0.5,
            isHardwarePen: true
          });
        }
      }
      return dense;
    }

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
        if (!last || Math.hypot(worldPt.x - last.x, worldPt.y - last.y) >= 1.0) {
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
          const steps = Math.max(1, Math.ceil(dist / 8));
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
          const steps = Math.max(2, Math.ceil(approxLen / 8));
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
          const steps = Math.max(3, Math.ceil(approxLen / 8));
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

    const w = obj.width || 0;
    const h = obj.height || 0;
    if (w > 0 || h > 0) {
      const cornersLocal = [
        new fabric.Point(-w / 2, -h / 2),
        new fabric.Point(0, -h / 2),
        new fabric.Point(w / 2, -h / 2),
        new fabric.Point(w / 2, 0),
        new fabric.Point(w / 2, h / 2),
        new fabric.Point(0, h / 2),
        new fabric.Point(-w / 2, h / 2),
        new fabric.Point(-w / 2, 0),
        new fabric.Point(0, 0)
      ];
      return cornersLocal.map((lp) => {
        const wp = fabric.util.transformPoint(lp, matrix);
        return { x: wp.x, y: wp.y, pressure: 0.5, isHardwarePen: true };
      });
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

    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    if (
      this.isWorldPointInsideObject(obj, { x: x2, y: y2 }) ||
      this.isWorldPointInsideObject(obj, { x: midX, y: midY }) ||
      this.isWorldPointInsideObject(obj, { x: x1, y: y1 })
    ) {
      return true;
    }

    const { fabric } = window;
    if (typeof obj.containsPoint === 'function') {
      const p2 = new fabric.Point(x2, y2);
      const pMid = new fabric.Point(midX, midY);
      if (obj.containsPoint(p2, null, true) || obj.containsPoint(pMid, null, true)) {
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
        if (!obj || obj.omniLocked || obj.disappearingInk || isBoardImageObject(obj)) continue;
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
      if (!obj || obj.omniLocked || obj.disappearingInk || isBoardImageObject(obj)) continue;

      const isInkOrMarker =
        obj.omniType === 'ink' ||
        obj.omniType === 'highlighter' ||
        obj.type === 'path' ||
        obj.type === 'group' ||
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

      const firstChild = obj.getObjects ? obj.getObjects()[0] : null;
      const isSmart = Boolean(obj.smartAwarenessInking || firstChild?.smartAwarenessInking);
      const rawStrokeColor =
        obj.stroke ||
        obj.fill ||
        firstChild?.stroke ||
        firstChild?.fill ||
        (store.getState().theme === 'blackboard' ? '#ffffff' : '#1e293b');

      const isHighlighter = obj.omniType === 'highlighter';
      const targetComposite = isHighlighter
        ? (store.getState().theme === 'blackboard' ? 'screen' : 'multiply')
        : (obj.globalCompositeOperation && obj.globalCompositeOperation !== 'difference'
            ? obj.globalCompositeOperation
            : 'source-over');

      const subStyle = {
        tool: isHighlighter ? 'highlighter' : 'pen',
        brushType: obj.brushType || firstChild?.brushType || 'ballpoint',
        color: rawStrokeColor,
        baseStrokeColor: obj.baseStrokeColor || firstChild?.baseStrokeColor || rawStrokeColor,
        autoContrast: Boolean(obj.autoContrast ?? firstChild?.autoContrast ?? true),
        width: effectiveStrokeWidth,
        opacity: obj.opacity ?? firstChild?.opacity ?? 1,
        composite: targetComposite,
        smartAwarenessInking: isSmart
      };
      const objUsePressure =
        typeof obj.usePressure === 'boolean'
          ? obj.usePressure
          : Boolean(store.getState().usePressure);

      survivingSegments.forEach((seg) => {
        const compactSeg = this.decimatePoints(seg, 2.2);
        if (compactSeg.length < 2) return;

        let segStyle = { ...subStyle };
        if (isSmart) {
          const themeCol = resolveAutoContrastColor(store.getState().theme, store.getState().customBgColor);
          segStyle.color = (obj.autoContrast || firstChild?.autoContrast) ? themeCol : rawStrokeColor;
          segStyle.baseStrokeColor = segStyle.color;
          segStyle.autoContrast = Boolean(obj.autoContrast ?? firstChild?.autoContrast ?? true);
          segStyle.smartAwarenessInking = true;
        }

        const newFabricStroke = this.createFabricStrokeFromPoints(
          compactSeg,
          segStyle,
          objUsePressure,
          { skipRDP: true, disableTaper: true }
        );
        if (newFabricStroke) {
          newFabricStroke.set('globalCompositeOperation', targetComposite);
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
        if (!obj || obj.omniLocked || obj.disappearingInk || isBoardImageObject(obj)) continue;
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
    return segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4);
  }

  isPointInPolygon(pt, polygon) {
    return isPointInPolygon(pt, polygon);
  }

  handlePolygonVertexClick(worldPt, now) {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const closeThreshold = 14 / zoom;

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
    this.scheduleLiveOverlayRepaint();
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
      this.scheduleLiveOverlayRepaint();
    }
  }

  commitPolygonOrZigzag(closeLoop = false) {
    if (this.polyVertices.length < 2) {
      this.polyVertices = [];
      this.scheduleLiveOverlayRepaint();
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

    const polyObj = buildCustomPolygonOrZigzag(
      this.polyVertices,
      isClosed,
      strokeColor,
      strokeWidth,
      isAuto,
      state.fixedStrokeWidth,
      state.shapeFillMode || 'outline',
      state.shapeFillColor || '#38bdf8'
    );

    this.polyVertices = [];
    this.lastPolyClickTime = 0;
    this.lastPolyClickPos = null;

    if (polyObj) {
      this.canvas.add(polyObj);
      this.canvas.setActiveObject(polyObj);
      if (!state.continuousShapeDraw) {
        store.setState({ activeTool: 'select' }, 'tool:changed');
      }
      this.canvas.requestRenderAll();
      if (typeof this.onMutationCommitted === 'function') {
        this.onMutationCommitted(polyObj, isClosed ? 'shapes:polygon' : 'shapes:zigzag');
      }
    }
  }

  spawnCartesianGraphAt(worldPt) {
    const state = store.getState();
    const range = state.graphDefaultRange || { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };

    const graphGroup = buildCartesianGraphGroup({
      ox: Math.round(worldPt.x),
      oy: Math.round(worldPt.y),
      unitPx: state.graphUnitPx || 32,
      xMin: range.xMin,
      xMax: range.xMax,
      yMin: range.yMin,
      yMax: range.yMax,
      showGrid: state.graphShowGrid,
      equations: []
    });

    if (graphGroup) {
      this.canvas.add(graphGroup);
      this.canvas.setActiveObject(graphGroup);
      store.setState({ activeTool: 'select' }, 'tool:changed');
      this.canvas.requestRenderAll();
      if (typeof this.onMutationCommitted === 'function') {
        this.onMutationCommitted(graphGroup, 'graph:spawned');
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
    if (tool === 'shapes' && !state.continuousShapeDraw) {
      store.setState({ activeTool: 'select' }, 'tool:changed');
    } else if (tool === 'arrows' && !state.continuousArrowDraw) {
      store.setState({ activeTool: 'select' }, 'tool:changed');
    }
    this.canvas.requestRenderAll();

    if (typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(shapeGroup, `${tool}:${targetShapeType}`);
    }
  }

  /**
   * O(1) Live Stroke Renderer:
   * Bakes older segments of long continuous strokes onto `this.wetInkCanvas` and only
   * computes the active 6-point tail on each animation frame.
   */
  /**
   * Emits incremental live stroke/shape/eraser frames at ~42fps for real-time P2P streaming
   */
  emitLiveInkFrame(phase = 'move', force = false) {
    const now = performance.now();
    if (!force && now - this.lastLiveBroadcastTime < 24) return;
    this.lastLiveBroadcastTime = now;

    const state = store.getState();
    const tool = state.activeTool;

    if (phase === 'end') {
      window.dispatchEvent(
        new CustomEvent('omni:live-ink-frame', {
          detail: {
            phase: 'end',
            strokeId: this.activeLiveStrokeId,
            tool
          }
        })
      );
      return;
    }

    if (phase === 'poly') {
      const { color: previewColor } = this.resolveColorWithAutoContrast(
        state.shapeColor || state.penColor,
        state.shapeAutoContrast ?? state.penAutoContrast,
        state.theme
      );
      window.dispatchEvent(
        new CustomEvent('omni:live-ink-frame', {
          detail: {
            phase: 'poly',
            tool: 'polygon',
            polyVertices: this.polyVertices.map((p) => ({
              x: Number(p.x.toFixed(1)),
              y: Number(p.y.toFixed(1))
            })),
            cursorWorldPos: this.cursorWorldPos
              ? {
                  x: Number(this.cursorWorldPos.x.toFixed(1)),
                  y: Number(this.cursorWorldPos.y.toFixed(1))
                }
              : null,
            color: previewColor,
            width: Number(state.shapeStrokeWidth || state.penWidth) || 4
          }
        })
      );
      return;
    }

    const style = this.resolveActiveInkStyle();
    const isShapeOrArrow = tool === 'shapes' || tool === 'arrows';
    // Overlap by 2 points so Catmull-Rom spline subdivisions stay 100% synchronized
    const syncStartIdx =
      phase === 'start' || isShapeOrArrow
        ? 0
        : Math.max(0, this.lastBroadcastPointIndex - 2);

    const slicePts = this.points.slice(syncStartIdx).map((p) => ({
      x: Number(p.x.toFixed(1)),
      y: Number(p.y.toFixed(1)),
      pressure: Number((p.pressure ?? 0.5).toFixed(3))
    }));
    this.lastBroadcastPointIndex = this.points.length;

    window.dispatchEvent(
      new CustomEvent('omni:live-ink-frame', {
        detail: {
          phase,
          strokeId: this.activeLiveStrokeId,
          tool,
          style,
          usePressure: Boolean(state.usePressure),
          eraserMode: state.eraserMode || 'stroke',
          eraserSize: Number(state.eraserSize) || 24,
          cursorWorldPos: this.cursorWorldPos
            ? {
                x: Number(this.cursorWorldPos.x.toFixed(1)),
                y: Number(this.cursorWorldPos.y.toFixed(1))
              }
            : null,
          startIndex: syncStartIdx,
          newPoints: slicePts
        }
      })
    );
  }

  /**
   * Receives and buffers incoming live stroke/shape/eraser frames from a remote peer
   */
  applyRemoteLiveInkFrame(msg) {
    if (!msg) return;
    const senderKey = msg.senderName || msg.strokeId || 'remote-peer';

    if (msg.phase === 'end') {
      const existing = this.remoteLiveStrokes.get(senderKey);
      if (existing) {
        // Hold for 85ms so the committed Fabric object lands before clearing the overlay preview
        setTimeout(() => {
          const cur = this.remoteLiveStrokes.get(senderKey);
          if (cur && cur.strokeId === msg.strokeId) {
            this.remoteLiveStrokes.delete(senderKey);
            this.scheduleLiveOverlayRepaint();
          }
        }, 85);
      }
      return;
    }

    if (msg.phase === 'poly') {
      this.remoteLiveStrokes.set(senderKey, {
        ...msg,
        updatedAt: performance.now()
      });
      this.scheduleLiveOverlayRepaint();
      return;
    }

    let entry = this.remoteLiveStrokes.get(senderKey);
    if (!entry || msg.phase === 'start' || entry.strokeId !== msg.strokeId) {
      entry = {
        strokeId: msg.strokeId,
        tool: msg.tool,
        style: msg.style || this.resolveActiveInkStyle(),
        usePressure: Boolean(msg.usePressure),
        eraserMode: msg.eraserMode || 'stroke',
        eraserSize: msg.eraserSize || 24,
        cursorWorldPos: msg.cursorWorldPos || null,
        points: Array.isArray(msg.newPoints) ? [...msg.newPoints] : [],
        updatedAt: performance.now()
      };
      this.remoteLiveStrokes.set(senderKey, entry);
    } else {
      entry.tool = msg.tool || entry.tool;
      if (msg.style) entry.style = msg.style;
      if (msg.cursorWorldPos) entry.cursorWorldPos = msg.cursorWorldPos;
      if (Array.isArray(msg.newPoints) && msg.newPoints.length > 0) {
        const startIdx =
          typeof msg.startIndex === 'number'
            ? Math.max(0, Math.min(entry.points.length, msg.startIndex))
            : entry.points.length;
        entry.points.splice(startIdx, entry.points.length - startIdx, ...msg.newPoints);
      }
      entry.updatedAt = performance.now();
    }

    this.scheduleLiveOverlayRepaint();
  }

  renderRemoteLiveStrokesOnCtx(ctx, viewportTransform) {
    if (!this.remoteLiveStrokes || this.remoteLiveStrokes.size === 0) return;
    const now = performance.now();
    const zoom = viewportTransform[0] || 1;

    this.remoteLiveStrokes.forEach((remote, key) => {
      // Auto-expire stale frames if a packet was dropped
      if (now - (remote.updatedAt || 0) > 4000) {
        this.remoteLiveStrokes.delete(key);
        return;
      }

      ctx.save();

      // 1. Remote Multi-Click Polygon / Zigzag Live Preview
      if (remote.phase === 'poly' && Array.isArray(remote.polyVertices) && remote.polyVertices.length > 0) {
        const hover = remote.cursorWorldPos || remote.polyVertices[remote.polyVertices.length - 1];
        ctx.strokeStyle = remote.color || '#38bdf8';
        ctx.lineWidth = remote.width || 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(remote.polyVertices[0].x, remote.polyVertices[0].y);
        for (let i = 1; i < remote.polyVertices.length; i += 1) {
          ctx.lineTo(remote.polyVertices[i].x, remote.polyVertices[i].y);
        }
        ctx.lineTo(hover.x, hover.y);
        ctx.stroke();
        ctx.restore();
        return;
      }

      // 2. Remote Eraser Cursor & Lasso Loop
      if (remote.tool === 'eraser') {
        if (remote.eraserMode === 'lasso' && remote.points.length >= 2) {
          this.traceSmoothCenterlineOnCtx(ctx, remote.points);
          ctx.closePath();
          ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
          ctx.strokeStyle = '#a855f7';
          ctx.lineWidth = 2 / zoom;
          ctx.setLineDash([6 / zoom, 4 / zoom]);
          ctx.fill();
          ctx.stroke();
        } else if (remote.cursorWorldPos) {
          const r = Math.max(6, (Number(remote.eraserSize) || 24) / 2);
          ctx.fillStyle = 'rgba(248, 113, 113, 0.24)';
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 1.8 / zoom;
          ctx.beginPath();
          ctx.arc(remote.cursorWorldPos.x, remote.cursorWorldPos.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      // 3. Remote Shapes & Arrows Drag Preview
      if ((remote.tool === 'shapes' || remote.tool === 'arrows') && remote.points.length >= 2) {
        const p0 = remote.points[0];
        const p1 = remote.points[1];
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2 / zoom;
        ctx.setLineDash([6 / zoom, 4 / zoom]);
        if (remote.tool === 'shapes') {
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
        ctx.restore();
        return;
      }

      // 4. Remote Live Pen, Brush, Calligraphy, Highlighter & Laser Strokes
      if (!remote.points || remote.points.length === 0) {
        ctx.restore();
        return;
      }

      const style = remote.style || this.resolveActiveInkStyle();
      ctx.globalAlpha = style.opacity ?? 1.0;
      ctx.globalCompositeOperation = style.composite || 'source-over';

      if (style.tool === 'laser' || remote.tool === 'laser') {
        ctx.shadowColor = style.color || '#ef4444';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = style.color || '#ef4444';
        ctx.lineWidth = (style.width || 4) * 1.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        this.traceSmoothCenterlineOnCtx(ctx, remote.points);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, (style.width || 4) * 0.55);
        ctx.stroke();
      } else if (style.tool === 'highlighter' || remote.tool === 'highlighter') {
        ctx.strokeStyle = style.color || '#facc15';
        ctx.lineWidth = style.width || 24;
        ctx.lineCap = 'square';
        ctx.lineJoin = 'bevel';
        this.traceSmoothCenterlineOnCtx(ctx, remote.points);
        ctx.stroke();
      } else if (style.brushType === 'ballpoint') {
        ctx.strokeStyle = style.color || '#38bdf8';
        ctx.lineWidth = style.width || 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        this.traceSmoothCenterlineOnCtx(ctx, remote.points);
        ctx.stroke();
      } else {
        const geom = this.computeVariableWidthRibbonRing(
          remote.points,
          style,
          remote.usePressure,
          { skipRDP: true }
        );
        if (geom) {
          ctx.fillStyle = style.color || '#38bdf8';
          ctx.beginPath();
          if (geom.singleDot) {
            ctx.arc(geom.singleDot.x, geom.singleDot.y, geom.singleDot.r, 0, Math.PI * 2);
          } else if (geom.ring && geom.ring.length >= 3) {
            const { ring } = geom;
            ctx.moveTo((ring[0].x + ring[1].x) * 0.5, (ring[0].y + ring[1].y) * 0.5);
            for (let i = 1; i < ring.length; i += 1) {
              const curr = ring[i];
              const next = ring[(i + 1) % ring.length];
              ctx.quadraticCurveTo(
                curr.x,
                curr.y,
                (curr.x + next.x) * 0.5,
                (curr.y + next.y) * 0.5
              );
            }
            ctx.closePath();
          }
          ctx.fill();
        }
      }

      ctx.restore();
    });
  }

  renderLiveStroke(ctx, viewportTransform) {
    const state = store.getState();

    ctx.save();
    ctx.translate(viewportTransform[4], viewportTransform[5]);
    ctx.scale(viewportTransform[0], viewportTransform[3]);

    // Render any incoming real-time strokes/shapes/erasers from connected peers
    this.renderRemoteLiveStrokesOnCtx(ctx, viewportTransform);

    for (let i = 0; i < this.laserTrails.length; i += 1) {
      const t = this.laserTrails[i];
      ctx.save();
      ctx.globalAlpha = t.opacity;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, t.width * 0.55);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      this.traceSmoothCenterlineOnCtx(ctx, t.points);
      ctx.stroke();
      ctx.restore();
    }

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

    if (state.activeTool === 'eraser' && this.cursorWorldPos) {
      const mode = state.eraserMode || 'stroke';
      if (mode === 'lasso' && this.isDrawing && this.points.length >= 2) {
        this.traceSmoothCenterlineOnCtx(ctx, this.points);
        ctx.closePath();
        ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2 / viewportTransform[0];
        ctx.setLineDash([6 / viewportTransform[0], 4 / viewportTransform[0]]);
        ctx.fill();
        ctx.stroke();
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

    const style = this.resolveActiveInkStyle();
    const firstPointSmart = this.points[0]?.smartColor;
    if (firstPointSmart && this.points[0]?.isOverImage) {
      style.color = firstPointSmart;
      style.baseStrokeColor = firstPointSmart;
    }
    const usePressure = Boolean(state.usePressure);
    ctx.globalAlpha = style.opacity;
    ctx.globalCompositeOperation = style.composite;

    if (style.tool === 'laser') {
      const livePts = this.predictedTip ? [...this.points, this.predictedTip] : this.points;
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width * 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      this.traceSmoothCenterlineOnCtx(ctx, livePts);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, style.width * 0.55);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Incrementally bake older segments into `this.wetInkCanvas` in O(1) time
    this.bakeIncrementalSegmentsToWetCanvas(style, usePressure, viewportTransform);

    // Blit the pre-baked wet ink canvas in screen space, then draw only the active 6-point tail!
    if (this.wetBakedIndex > 0 && this.wetInkCanvas.width > 0) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.wetInkCanvas, 0, 0);
      ctx.restore();
    }

    const tailStart = Math.max(0, this.wetBakedIndex - 1);
    const activeTail = this.points.slice(tailStart);
    if (this.predictedTip) {
      activeTail.push(this.predictedTip);
    }

    if (style.tool === 'highlighter') {
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'bevel';
      this.traceSmoothCenterlineOnCtx(ctx, activeTail);
      ctx.stroke();
    } else if (style.brushType === 'ballpoint') {
      // Ballpoint is always a crisp, uniform technical pen
      ctx.lineWidth = style.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (activeTail.length >= 2) {
        for (let i = 0; i < activeTail.length - 1; i += 1) {
          const pt = activeTail[i];
          const nextPt = activeTail[i + 1];
          ctx.strokeStyle = pt.smartColor || style.color;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(nextPt.x, nextPt.y);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = activeTail[0]?.smartColor || style.color;
        this.traceSmoothCenterlineOnCtx(ctx, activeTail);
        ctx.stroke();
      }
    } else {
      let subRuns = [];
      let curRun = [activeTail[0]];
      let curCol = activeTail[0]?.smartColor || style.color;
      for (let j = 1; j < activeTail.length; j += 1) {
        const p = activeTail[j];
        const c = p.smartColor || style.color;
        if (c === curCol) {
          curRun.push(p);
        } else {
          curRun.push(p);
          subRuns.push({ color: curCol, points: curRun });
          curRun = [p];
          curCol = c;
        }
      }
      if (curRun.length >= 1) subRuns.push({ color: curCol, points: curRun });

      subRuns.forEach((sr, idx) => {
        const geom = this.computeVariableWidthRibbonRing(sr.points, { ...style, color: sr.color }, usePressure, {
          skipRDP: true,
          disableStartTaper: tailStart > 0 || idx > 0,
          disableEndTaper: false
        });
        if (geom) {
          ctx.fillStyle = sr.color;
          ctx.beginPath();
          if (geom.singleDot) {
            ctx.arc(geom.singleDot.x, geom.singleDot.y, geom.singleDot.r, 0, Math.PI * 2);
          } else if (geom.ring && geom.ring.length >= 3) {
            const { ring } = geom;
            ctx.moveTo((ring[0].x + ring[1].x) * 0.5, (ring[0].y + ring[1].y) * 0.5);
            for (let i = 1; i < ring.length; i += 1) {
              const curr = ring[i];
              const next = ring[(i + 1) % ring.length];
              ctx.quadraticCurveTo(
                curr.x,
                curr.y,
                (curr.x + next.x) * 0.5,
                (curr.y + next.y) * 0.5
              );
            }
            ctx.closePath();
          }
          ctx.fill();
        }
      });
    }

    ctx.restore();
  }

  createFabricStrokeFromPoints(points, style, usePressure, options = {}) {
    const { fabric } = window;
    if (!fabric || !points || points.length === 0) return null;

    const isHighlighter = style.tool === 'highlighter';
    const useOutlinePolygon =
      !isHighlighter &&
      (style.brushType === 'calligraphy' || style.brushType === 'fountain');

    const effectiveStrokeWidth = style.width;

    let fabricObj;
    if (useOutlinePolygon) {
      const outlineSvg = this.buildSegmentedVariableWidthSVG(
        points,
        style,
        usePressure,
        options
      );
      if (!outlineSvg) return null;
      fabricObj = new fabric.Path(outlineSvg, {
        fill: style.color,
        fillRule: 'nonzero',
        stroke: null,
        strokeWidth: 0,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        opacity: style.opacity,
        globalCompositeOperation: style.composite || 'source-over',
        objectCaching: false,
        noScaleCache: true,
        statefullCache: false,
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
        objectCaching: false,
        noScaleCache: true,
        statefullCache: false,
        perPixelTargetFind: true
      });
    }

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
      perPixelTargetFind: true,
      smartAwarenessInking: Boolean(style.smartAwarenessInking)
    });

    fabricObj.set({
      objectCaching: false,
      noScaleCache: true,
      statefullCache: false
    });
    return fabricObj;
  }

  commitStrokeToFabric() {
    if (this.points.length === 0) return;
    const style = this.resolveActiveInkStyle();
    const usePressure = Boolean(store.getState().usePressure);
    const { fabric } = window;
    if (!fabric) return;

    // Single continuous unbroken fabric.Path for the entire stroke; image awareness is handled dynamically in fabric.Path._render
    const fabricObj = this.createFabricStrokeFromPoints(this.points, style, usePressure);
    if (!fabricObj) return;

    this.canvas.add(fabricObj);
    this.canvas.requestRenderAll();

    if (typeof this.onMutationCommitted === 'function') {
      this.onMutationCommitted(fabricObj, 'ink:stroke');
    }
  }
}

export default InkEngine;