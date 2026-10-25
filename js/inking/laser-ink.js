/**
 * OmniBoard Phase 2 (Step 2.2) — Note 3 Disappearing Blinking Laser Ink (`js/inking/laser-ink.js`)
 *
 * Behaviour:
 * - Active when the `laser` tool is selected (`L` key or the dock Laser button).
 * - While the pointer is down the beam is drawn live on `canvas.contextTop` (60fps, no object churn).
 * - On pen-up (`mouse:up`) the beam is committed as 3 stacked `fabric.Path` layers
 *   (soft halo, colored beam with glow, white-hot neon core) that:
 *     1. Pulse (blink) 3 times  — LASER_PULSE_COUNT x LASER_PULSE_PERIOD_MS
 *     2. Fade out over 500ms    — LASER_FADE_MS
 *     3. Are removed from the canvas automatically.
 * - Every laser layer is flagged `disappearingInk: true` (+ `excludeFromExport: true`), is never
 *   selectable/evented, and never calls `historyManager.recordState`, so it can never pollute
 *   Undo/Redo, saved page JSON, the object counter, the minimap, or page thumbnails.
 *
 * Hook contract with `BoardManager` (set up in Step 2.1):
 *   onMouseDown(opt) / onMouseMove(opt) / onMouseUp(opt)  — called from Fabric `mouse:*` events
 *   finishActiveStroke()                                   — called when panning/pinching starts
 *   clearAll()                                             — called on page switch / clear page
 */

import { store } from '../core/state.js';
import { generateOmniId } from '../canvas/custom-objects.js';

/* ==========================================================================
   TIMELINE CONSTANTS (tweak here to change the feel of the laser)
   ========================================================================== */
export const LASER_PULSE_COUNT = 3;
export const LASER_PULSE_PERIOD_MS = 200; // one blink = bright -> dim -> bright
export const LASER_PULSE_DIM_LEVEL = 0.3; // opacity at the dimmest point of each blink
export const LASER_FADE_MS = 500;

const LASER_PULSE_TOTAL_MS = LASER_PULSE_COUNT * LASER_PULSE_PERIOD_MS;
export const LASER_TOTAL_LIFETIME_MS = LASER_PULSE_TOTAL_MS + LASER_FADE_MS;

const LASER_MIN_POINT_DIST_PX = 1.4; // minimum screen-space distance between recorded samples
const FALLBACK_LASER_HEX = '#ef4444';

/* ==========================================================================
   PURE HELPERS (exported so they can be unit-tested without a canvas)
   ========================================================================== */

function fmt(n) {
  return Number(n.toFixed(2));
}

function parseHex(hex) {
  if (typeof hex !== 'string') return null;
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const num = parseInt(full, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function toHex({ r, g, b }) {
  const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** Mixes a color toward white (amount 0..1) to produce the white-hot neon core tint. */
export function mixWithWhite(hex, amount) {
  const rgb = parseHex(hex) || parseHex(FALLBACK_LASER_HEX);
  return toHex({
    r: rgb.r + (255 - rgb.r) * amount,
    g: rgb.g + (255 - rgb.g) * amount,
    b: rgb.b + (255 - rgb.b) * amount
  });
}

/**
 * Smooth centerline SVG path (`M ... Q ... L ...`) through the recorded points.
 * A single point becomes a tiny segment so round caps render a glowing dot on a simple tap.
 */
export function buildLaserSvgPath(points) {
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
 * The 3 stacked layers that make up the neon look. Used by BOTH the live preview and the
 * committed fabric objects so there is no visual jump when the pen lifts.
 *   halo — wide, faint colored aura
 *   beam — the colored laser line with a soft glow
 *   core — thin white-hot center
 */
export function getLaserLayers(color, width) {
  const w = Math.max(1, Number(width) || 6);
  return [
    { id: 'halo', width: w * 2.8, stroke: color, alpha: 0.24, glow: 0 },
    { id: 'beam', width: w, stroke: color, alpha: 1, glow: Math.max(8, w * 2.4) },
    { id: 'core', width: Math.max(1.2, w * 0.4), stroke: mixWithWhite(color, 0.88), alpha: 1, glow: 0 }
  ];
}

/**
 * Opacity multiplier (0..1) of a committed laser stroke `elapsedMs` after pen-up.
 *   0 .. 600ms  : 3 blinks (bright -> dim -> bright), starting and ending at 1.0
 *   600 .. 1100 : linear fade out over LASER_FADE_MS
 */
export function computeLaserOpacity(elapsedMs) {
  if (elapsedMs <= 0) return 1;
  if (elapsedMs < LASER_PULSE_TOTAL_MS) {
    const phase = (elapsedMs % LASER_PULSE_PERIOD_MS) / LASER_PULSE_PERIOD_MS;
    const wave = 0.5 + 0.5 * Math.cos(phase * Math.PI * 2); // 1 -> 0 -> 1
    return LASER_PULSE_DIM_LEVEL + (1 - LASER_PULSE_DIM_LEVEL) * wave;
  }
  const fade = (elapsedMs - LASER_PULSE_TOTAL_MS) / LASER_FADE_MS;
  return Math.max(0, 1 - fade);
}

/* ==========================================================================
   LASER INK ENGINE
   ========================================================================== */
export class LaserInk {
  constructor(boardManager) {
    this.boardManager = boardManager;
    this.canvas = boardManager.canvas;

    this.isDrawing = false;
    this.points = [];
    this.strokeStyle = null; // { color, layers } locked at pointer-down

    this.fadingStrokes = []; // [{ releasedAt, layers: [{ obj, baseOpacity }] }]
    this.rafId = null;
    this.tick = this.tick.bind(this);

    this.init();
  }

  init() {
    store.subscribe('tool:changed', (tool) => {
      if (tool === 'laser') {
        store.emit('toast:show', '🔦 Laser Ink — draw, then lift: it blinks 3 times and fades away');
      }
    });

    // If the window loses focus mid-stroke the mouse-up is never delivered; commit what we have.
    window.addEventListener('blur', () => this.finishActiveStroke());
  }

  /** Number of committed laser strokes that are still blinking/fading (useful for QA). */
  getFadingStrokeCount() {
    return this.fadingStrokes.length;
  }

  /* ----------------------------- coordinates ----------------------------- */

  clientToWorld(clientX, clientY) {
    const rect = this.canvas.upperCanvasEl.getBoundingClientRect();
    const vpt = this.canvas.viewportTransform;
    const zoom = vpt[0] || 1;
    return {
      x: (clientX - rect.left - vpt[4]) / zoom,
      y: (clientY - rect.top - vpt[5]) / zoom
    };
  }

  worldPointFromEvent(opt) {
    const client = this.boardManager.getClientCoordinates(opt && opt.e);
    return this.clientToWorld(client.x, client.y);
  }

  /* ------------------------- BoardManager hooks -------------------------- */

  onMouseDown(opt) {
    // A previous stroke somehow never received its mouse-up: commit it first.
    if (this.isDrawing) this.finishActiveStroke();

    const settings = store.getState().inkSettings;
    const color = settings.laserColor || FALLBACK_LASER_HEX;
    this.strokeStyle = {
      color,
      layers: getLaserLayers(color, settings.laserWidth)
    };

    this.isDrawing = true;
    this.points = [this.worldPointFromEvent(opt)];
    this.renderLivePreview();
  }

  onMouseMove(opt) {
    if (!this.isDrawing) return;

    // Safety net: the button was released outside the window and mouse-up was missed.
    const e = opt && opt.e;
    if (e && e.type === 'mousemove' && e.buttons === 0) {
      this.finishActiveStroke();
      return;
    }

    const pt = this.worldPointFromEvent(opt);
    const last = this.points[this.points.length - 1];
    const zoom = this.canvas.getZoom() || 1;
    const minDist = LASER_MIN_POINT_DIST_PX / zoom;

    if (Math.hypot(pt.x - last.x, pt.y - last.y) >= minDist) {
      this.points.push(pt);
      this.renderLivePreview();
    }
  }

  onMouseUp(opt) {
    if (!this.isDrawing) return;

    // Include the exact release position so the stroke ends where the pen lifted.
    if (opt && opt.e) {
      const pt = this.worldPointFromEvent(opt);
      const last = this.points[this.points.length - 1];
      const zoom = this.canvas.getZoom() || 1;
      if (Math.hypot(pt.x - last.x, pt.y - last.y) > 0.25 / zoom) {
        this.points.push(pt);
      }
    }
    this.finishActiveStroke();
  }

  /**
   * Commits the in-progress stroke (if any) into blinking/fading ink. Safe to call at any time.
   * Used for pen-up, tool switches, Spacebar/middle-click pan starts, pinch-zoom and window blur.
   */
  finishActiveStroke() {
    if (!this.isDrawing) return;
    this.isDrawing = false;

    const points = this.points;
    const style = this.strokeStyle;
    this.points = [];
    this.strokeStyle = null;

    if (!points.length || !style) {
      this.clearTopContext();
      return;
    }
    this.commitStroke(points, style);
  }

  /* ------------------------------ rendering ------------------------------ */

  clearTopContext() {
    if (!this.canvas || !this.canvas.contextTop) return;
    this.canvas.clearContext(this.canvas.contextTop);
  }

  /** Draws the live beam on `contextTop` using the exact same 3 layers as the committed ink. */
  renderLivePreview() {
    const ctx = this.canvas.contextTop;
    if (!ctx) return;

    this.clearTopContext();
    if (!this.points.length || !this.strokeStyle) return;

    const vpt = this.canvas.viewportTransform;
    const zoom = vpt[0] || 1;
    const dpr = this.canvas.enableRetinaScaling ? window.devicePixelRatio || 1 : 1;
    const path2d = new Path2D(buildLaserSvgPath(this.points));

    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const layer of this.strokeStyle.layers) {
      ctx.save();
      ctx.globalAlpha = layer.alpha;
      ctx.strokeStyle = layer.stroke;
      ctx.lineWidth = layer.width;
      if (layer.glow > 0) {
        ctx.shadowColor = this.strokeStyle.color;
        ctx.shadowBlur = layer.glow * zoom * dpr; // shadowBlur ignores the transform matrix
      }
      ctx.stroke(path2d);
      ctx.restore();
    }

    ctx.restore();
  }

  buildLayerObject(layer, svgPath, color) {
    const fabric = window.fabric;
    const obj = new fabric.Path(svgPath, {
      omniId: generateOmniId('laser'),
      omniType: 'laser',
      brushType: 'laser',
      omniLocked: false,
      infiniteCloner: false,
      autoContrast: false,
      baseStrokeColor: color,
      baseFillColor: null,
      disappearingInk: true,
      createdAt: Date.now(),
      fill: null,
      stroke: layer.stroke,
      strokeWidth: layer.width,
      strokeLineCap: 'round',
      strokeLineJoin: 'round',
      opacity: layer.alpha,
      globalCompositeOperation: 'source-over',
      selectable: false,
      evented: false,
      hasControls: false,
      hasBorders: false,
      excludeFromExport: true,
      perPixelTargetFind: false,
      objectCaching: false
    });

    if (layer.glow > 0) {
      obj.set(
        'shadow',
        new fabric.Shadow({ color, blur: layer.glow, offsetX: 0, offsetY: 0 })
      );
    }
    obj.setCoords();
    return obj;
  }

  /** Converts the finished stroke into 3 transient fabric paths and starts the blink/fade timeline. */
  commitStroke(points, style) {
    const svgPath = buildLaserSvgPath(points);
    const layers = style.layers.map((layer) => ({
      obj: this.buildLayerObject(layer, svgPath, style.color),
      baseOpacity: layer.alpha
    }));

    layers.forEach(({ obj }) => this.canvas.add(obj));

    // Render the committed ink synchronously, THEN wipe the live preview, so there is no 1-frame flicker.
    this.canvas.renderAll();
    this.clearTopContext();

    this.fadingStrokes.push({ releasedAt: performance.now(), layers });
    this.startLoop();
  }

  /* ----------------------------- animation loop --------------------------- */

  startLoop() {
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  tick(now) {
    this.rafId = null;
    const t = typeof now === 'number' ? now : performance.now();

    // Objects can vanish underneath us (Undo/Redo, page switch and Clear Page reload the canvas).
    const live = new Set(this.canvas.getObjects());
    const survivors = [];
    let needsRender = false;

    for (const stroke of this.fadingStrokes) {
      const attached = stroke.layers.some(({ obj }) => live.has(obj));
      if (!attached) continue; // wiped externally — just forget it

      const elapsed = t - stroke.releasedAt;
      if (elapsed >= LASER_TOTAL_LIFETIME_MS) {
        stroke.layers.forEach(({ obj }) => this.canvas.remove(obj));
        needsRender = true;
        continue;
      }

      const factor = computeLaserOpacity(elapsed);
      stroke.layers.forEach(({ obj, baseOpacity }) => obj.set('opacity', baseOpacity * factor));
      survivors.push(stroke);
      needsRender = true;
    }

    this.fadingStrokes = survivors;
    if (needsRender) this.canvas.requestRenderAll();
    if (this.fadingStrokes.length > 0) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  /**
   * Instantly removes all laser ink (live + fading). Called before a page switch or Clear Page.
   */
  clearAll() {
    this.isDrawing = false;
    this.points = [];
    this.strokeStyle = null;
    this.stopLoop();

    const strokes = this.fadingStrokes;
    this.fadingStrokes = [];
    strokes.forEach((stroke) => stroke.layers.forEach(({ obj }) => this.canvas.remove(obj)));

    this.clearTopContext();
    if (strokes.length > 0) this.canvas.requestRenderAll();
  }
}
