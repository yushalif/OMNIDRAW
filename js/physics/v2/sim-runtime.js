/**
 * OmniBoard Sim Lab v2 — shared runtime (js/physics/v2/sim-runtime.js)
 *
 * One fixed-step clock for every simulation:
 *  - physics at 120 Hz (max 5 substeps/frame, tab-switch gaps clamped)
 *  - rendering at the display rate
 *  - a single world <-> screen transform (metres in, CSS pixels out, Y flipped here only)
 *  - theme-aware palette read from OmniBoard's CSS variables
 *  - pause / play / reset / step / speed handled once, not per sim
 *  - direct dragging of sim-declared handles
 *  - per-sim parameter persistence in localStorage
 *
 * Sim contract (default export of sims/<id>.js):
 * {
 *   id, title, category,
 *   params:   [{ key, label, unit, min, max, step, default, when?(values) }],
 *   overlays: [{ key, label, default: boolean }],
 *   presets:  [{ name, values }],
 *   graph?:   { window, series: [{ key, label, unit, color? }] },
 *   init(ctx), step(dt), draw(g), reset(), readouts(), getView?(),
 *   getHandles?(), dragHandle?(id, point), onParamChange?(key, value),
 *   onOverlayChange?(key, value), isFinished?(), destroy?()
 * }
 *
 * `readouts()` returns:
 * { values: [{ key, label, value, unit, digits? }], equations: string[],
 *   series: { ...graph keys }, energy?: { ke, pe, loss, total } }
 */

export const G = 9.8; // NCTB convention
export const FIXED_DT = 1 / 120;
export const MAX_SUBSTEPS = 5;
export const FRAME_CLAMP = 0.25;
export const SPEEDS = [0.1, 0.25, 0.5, 1, 2];
export const TIMELINE_STEPS = 8400; // 70 s at 120 Hz, same window as the legacy lab
export const KEYFRAME_STRIDE = 60; // full snapshot every 0.5 s; scrub replays from here

const STORAGE_PREFIX = 'omniboard.sim.';
const SAVE_DEBOUNCE = 180;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function parseColor(value) {
  if (!value) return null;
  const text = String(value).trim();
  let match = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (match) {
    let hex = match[1];
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16)
    };
  }
  match = text.match(/^rgba?\(([^)]+)\)$/i);
  if (match) {
    const parts = match[1].split(',').map((part) => parseFloat(part));
    return { r: parts[0] || 0, g: parts[1] || 0, b: parts[2] || 0 };
  }
  return null;
}

function relativeLuminance(color) {
  const channel = (value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

/** Reads the live board palette so every sim works in all OmniBoard themes. */
export function readPalette() {
  const css = typeof document !== 'undefined' ? getComputedStyle(document.body) : null;
  const rawBoard = css ? css.getPropertyValue('--bg-board').trim() : '';
  const board = parseColor(rawBoard) || { r: 0, g: 0, b: 0 };
  const bg = rawBoard || '#000000';
  const dark = relativeLuminance(board) < 0.45;

  if (dark) {
    return {
      bg, isDark: true,
      fg: '#f8fafc',
      muted: 'rgba(226, 232, 240, 0.66)',
      faint: 'rgba(148, 163, 184, 0.14)',
      grid: 'rgba(148, 163, 184, 0.17)',
      axis: 'rgba(226, 232, 240, 0.46)',
      panel: 'rgba(9, 13, 22, 0.9)',
      border: 'rgba(148, 163, 184, 0.34)',
      accent: '#38bdf8',
      accent2: '#f59e0b',
      good: '#34d399',
      bad: '#f87171',
      violet: '#a78bfa'
    };
  }
  return {
    bg, isDark: false,
    fg: '#0f172a',
    muted: 'rgba(15, 23, 42, 0.66)',
    faint: 'rgba(15, 23, 42, 0.06)',
    grid: 'rgba(15, 23, 42, 0.12)',
    axis: 'rgba(15, 23, 42, 0.5)',
    panel: 'rgba(255, 255, 255, 0.93)',
    border: 'rgba(15, 23, 42, 0.22)',
    accent: '#2563eb',
    accent2: '#b45309',
    good: '#047857',
    bad: '#b91c1c',
    violet: '#6d28d9'
  };
}

/** Shared number formatter: 3 significant figures, no float noise, units added by callers. */
export function formatNumber(value, digits = 3) {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e6 || abs < 1e-4) {
    return value.toExponential(Math.max(0, digits - 1)).replace('e+', 'e');
  }
  const rounded = Number(value.toPrecision(digits));
  return String(rounded);
}

/* ---------------------------------------------------------------- *
 * Timeline snapshots
 *
 * A sim keeps all mutable state on its own object (typed trail buffers,
 * cached layout, integrator arrays, `values`). Capturing that object is
 * therefore a complete snapshot without adding per-sim snapshot code.
 * Full snapshots are stored only every KEYFRAME_STRIDE steps; a scrub
 * restores the nearest earlier keyframe and replays the few fixed steps
 * in between, so memory stays bounded even for long runs.
 * ---------------------------------------------------------------- */

const SIM_STATIC_KEYS = new Set(['id', 'title', 'category', 'hint', 'params', 'overlays', 'presets', 'graph']);

function cloneStateValue(value) {
  if (value === null || typeof value !== 'object') return value;
  if (ArrayBuffer.isView(value)) return new value.constructor(value);
  if (Array.isArray(value)) {
    const out = new Array(value.length);
    for (let i = 0; i < value.length; i += 1) out[i] = cloneStateValue(value[i]);
    return out;
  }
  const out = {};
  for (const key of Object.keys(value)) out[key] = cloneStateValue(value[key]);
  return out;
}

function captureSimState(sim) {
  const state = {};
  for (const key of Object.keys(sim)) {
    if (SIM_STATIC_KEYS.has(key)) continue;
    const value = sim[key];
    if (typeof value === 'function' || value === undefined) continue;
    state[key] = cloneStateValue(value);
  }
  return state;
}

function restoreSimState(sim, state) {
  for (const key of Object.keys(sim)) {
    if (SIM_STATIC_KEYS.has(key)) continue;
    if (typeof sim[key] === 'function') continue;
    if (!(key in state)) delete sim[key];
  }
  for (const key of Object.keys(state)) sim[key] = cloneStateValue(state[key]);
}

class TimelineRecorder {
  constructor(sim) {
    this.sim = sim;
    this.keyframes = [];
    this.lastIndex = 0;
    this.clear();
  }

  clear() {
    this.keyframes.length = 0;
    this.lastIndex = 0;
    this.keyframes.push({ step: 0, time: 0, state: captureSimState(this.sim) });
  }

  record(step, time) {
    if (step % KEYFRAME_STRIDE !== 0) return;
    this.capture(step, time);
  }

  capture(step, time) {
    const frame = { step, time, state: captureSimState(this.sim) };
    const frames = this.keyframes;
    let i = frames.length - 1;
    while (i >= 0 && frames[i].step > step) i -= 1;
    if (i >= 0 && frames[i].step === step) frames[i] = frame;
    else frames.splice(i + 1, 0, frame);
  }

  truncateAfter(index) {
    const step = Math.max(0, Math.min(index, this.lastIndex));
    let keep = this.keyframes.length;
    while (keep > 0 && this.keyframes[keep - 1].step > step) keep -= 1;
    this.keyframes.length = keep;
    this.lastIndex = step;
    if (!this.keyframes.length) {
      this.keyframes.push({ step: 0, time: 0, state: captureSimState(this.sim) });
    }
  }

  restoreTo(index) {
    const step = Math.max(0, Math.min(index, this.lastIndex));
    let frame = this.keyframes[0];
    for (const candidate of this.keyframes) {
      if (candidate.step <= step) frame = candidate;
      else break;
    }
    restoreSimState(this.sim, frame.state);
    for (let s = frame.step + 1; s <= step; s += 1) this.sim.step(FIXED_DT);
    return step;
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** Arrow for vectors. Coordinates are screen-space CSS pixels. */
export function drawArrow(ctx, x1, y1, x2, y2, color, width = 2, head = 8) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.8) return;
  const ux = dx / len;
  const uy = dy / len;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - ux * head * 0.55, y2 - uy * head * 0.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - ux * head + uy * head * 0.42, y2 - uy * head - ux * head * 0.42);
  ctx.lineTo(x2 - ux * head - uy * head * 0.42, y2 - uy * head + ux * head * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Text on a backed pill so labels never sit on busy graphics. */
export function drawPill(ctx, palette, x, y, text, options = {}) {
  const {
    font = '700 14px Inter, system-ui, sans-serif',
    align = 'left',
    color = palette.fg,
    border = palette.border,
    padX = 8,
    height = 24
  } = options;
  ctx.save();
  ctx.font = font;
  const width = ctx.measureText(text).width + padX * 2;
  let left = x;
  if (align === 'center') left = x - width / 2;
  else if (align === 'right') left = x - width;
  const top = y - height / 2;
  roundRect(ctx, left, top, width, height, 7);
  ctx.fillStyle = palette.panel;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, left + padX, top + height / 2 + 0.5);
  ctx.restore();
}

export class SimRuntime {
  constructor({
    sim,
    canvas = null,
    stage = null,
    onState,
    onSample,
    onDraw = null,
    headless = false,
    size = null,
    interactive = true
  }) {
    if (!sim || (!canvas && !headless)) throw new Error('SimRuntime needs a sim and a canvas');
    this.sim = sim;
    this.canvas = canvas;
    this.headless = Boolean(headless) || !canvas;
    this.stage = stage || (canvas && canvas.parentElement) || null;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.onState = onState || null;
    this.onSample = onSample || null;
    this.onPalette = null;
    this.onDraw = onDraw || null;
    this.interactive = interactive !== false && Boolean(canvas);

    this.playing = false;
    this.speed = 1;
    this.time = 0;
    this.acc = 0;
    this.raf = 0;
    this.lastFrame = 0;
    this.lastSample = 0;
    this.destroyed = false;
    this.cursor = 0;
    this.timeline = null;

    this.dpr = 1;
    this.width = 0;
    this.height = 0;
    // Hosts that project the logical stage through a zoom transform set this
    // to screen-pixels-per-logical-pixel so hit radii stay finger-friendly.
    this.interactionScale = 1;
    this.palette = readPalette();
    this.view = { xMin: -1, xMax: 10, yMin: -1, yMax: 6 };
    this.frame = {
      ctx: this.ctx,
      palette: this.palette,
      w: 0,
      h: 0,
      scale: 1,
      left: 0,
      top: 0,
      xMin: 0,
      yMax: 1,
      sx: (x) => this.sx(x),
      sy: (y) => this.sy(y),
      wx: (px) => this.wx(px),
      wy: (py) => this.wy(py)
    };

    this._dragging = null;
    this._dragRestarted = false;
    this._saveTimer = 0;
    this._hoverId = null;
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPointerLeave = this._onPointerLeave.bind(this);
    this._loop = this._loop.bind(this);

    this.sim.init({ G, palette: this.palette });
    this._applySavedValues();
    this.reset({ silent: true });

    if (this.headless) {
      // Embedded on a host canvas (the board overlay): the host supplies the
      // stage size and paints in its own render pass.
      this.setStageSize(
        Math.max(80, Number(size?.width) || 1920),
        Math.max(60, Number(size?.height) || 1080),
        Math.max(1, Number(size?.dpr) || 1)
      );
    } else {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      if (this.stage) this._resizeObserver.observe(this.stage);
    }

    this._themeObserver = new MutationObserver(() => this._refreshPalette());
    if (typeof document !== 'undefined' && document.body) {
      this._themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] });
    }

    if (this.interactive) this._bindPointer();
    if (!this.headless) this.resize();
    else this.draw();
  }

  /* ---------------------------------------------------------------- *
   * View / transform
   * ---------------------------------------------------------------- */

  sx(x) {
    return this.frame.left + (x - this.view.xMin) * this.frame.scale;
  }

  sy(y) {
    return this.frame.top + (this.view.yMax - y) * this.frame.scale;
  }

  wx(px) {
    return this.view.xMin + (px - this.frame.left) / this.frame.scale;
  }

  wy(py) {
    return this.view.yMax - (py - this.frame.top) / this.frame.scale;
  }

  _computeFrame() {
    const view = this.view;
    const spanX = Math.max(1e-6, view.xMax - view.xMin);
    const spanY = Math.max(1e-6, view.yMax - view.yMin);
    const padX = Math.min(30, this.width * 0.06);
    const padY = Math.min(26, this.height * 0.08);
    const scale = Math.max(
      1e-6,
      Math.min((this.width - padX * 2) / spanX, (this.height - padY * 2) / spanY)
    );
    const usedW = spanX * scale;
    const usedH = spanY * scale;
    this.frame.w = this.width;
    this.frame.h = this.height;
    this.frame.scale = scale;
    this.frame.left = (this.width - usedW) / 2;
    this.frame.top = (this.height - usedH) / 2;
    this.frame.xMin = view.xMin;
    this.frame.yMax = view.yMax;
  }

  /** Host-driven stage size (headless embedding); no DOM canvas involved. */
  setStageSize(width, height, dpr = 1) {
    this.width = Math.max(80, Number(width) || this.width || 1280);
    this.height = Math.max(60, Number(height) || this.height || 720);
    this.dpr = Math.max(1, Math.min(2.5, Number(dpr) || 1));
    this._computeFrame();
  }

  resize() {
    if (this.destroyed || this.headless || !this.ctx || !this.stage) return;
    const rect = this.stage.getBoundingClientRect();
    const width = Math.max(120, Math.round(rect.width));
    const height = Math.max(120, Math.round(rect.height));
    const dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    if (width === this.width && height === this.height && dpr === this.dpr) {
      this.draw();
      return;
    }
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._computeFrame();
    // Draw once so aspect-aware sims see the new stage shape, then re-fit
    // their view for it.
    this.draw();
    this.fit();
  }

  fit() {
    const view = this.sim.getView ? this.sim.getView() : null;
    if (view) {
      const xMin = Number(view.xMin);
      const xMax = Number(view.xMax);
      const yMin = Number(view.yMin);
      const yMax = Number(view.yMax);
      if ([xMin, xMax, yMin, yMax].every(Number.isFinite) && xMax > xMin && yMax > yMin) {
        this.view = { xMin, xMax, yMin, yMax };
      }
    }
    this._computeFrame();
    this.draw();
  }

  /* ---------------------------------------------------------------- *
   * Clock
   * ---------------------------------------------------------------- */

  play() {
    if (this.playing || this.destroyed) return;
    // Resuming from a scrubbed position drops the recorded future, exactly
    // like the legacy lab's timeline.
    if (this.cursor < this.timeline.lastIndex) {
      this.timeline.truncateAfter(this.cursor);
      this.timeline.capture(this.cursor, this.time);
      this._emit('truncate');
    }
    // Pressing Play after the motion finished replays it from the exact start
    // (and clears the graph via the reset event) instead of doing nothing.
    if (this.time > 0 && this.sim.isFinished && this.sim.isFinished()) {
      this.reset();
    }
    this.playing = true;
    this.acc = 0;
    this.lastFrame = performance.now();
    this._emit('play');
    this.raf = requestAnimationFrame(this._loop);
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this._emit('pause');
    this.sample(true);
    this.draw();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  setSpeed(value) {
    const next = Number(value);
    if (!Number.isFinite(next) || next <= 0) return;
    this.speed = clamp(next, 0.1, 2);
    this._emit('speed');
  }

  reset({ silent = false } = {}) {
    if (this.destroyed) return;
    this.time = 0;
    this.acc = 0;
    this.sim.reset();
    this._resetTimeline();
    this.fit();
    if (!silent) this._emit('reset');
    this.sample(true);
    this.draw();
  }

  /** Rebuild the recorded timeline from the sim's current reset state. */
  _resetTimeline() {
    this.cursor = 0;
    this.timeline = new TimelineRecorder(this.sim);
  }

  /** Record one new fixed step at the tip of the timeline. */
  _advanceOne() {
    if (!this.timeline || this.timeline.lastIndex >= TIMELINE_STEPS) return false;
    this.sim.step(FIXED_DT);
    const step = this.timeline.lastIndex + 1;
    this.timeline.lastIndex = step;
    this.cursor = step;
    this.time = step * FIXED_DT;
    this.timeline.record(step, this.time);
    return true;
  }

  /** Drop any recorded future and replace the snapshot under the cursor. */
  _truncateAtCursor() {
    if (!this.timeline) return;
    if (this.cursor < 0 || this.cursor > this.timeline.lastIndex) {
      this.cursor = this.timeline.lastIndex;
    }
    const hadFuture = this.cursor < this.timeline.lastIndex;
    this.timeline.truncateAfter(this.cursor);
    this.timeline.capture(this.cursor, this.time);
    if (hadFuture) this._emit('truncate');
  }

  stepOnce() {
    if (this.destroyed) return;
    this.pause();
    if (this.cursor < this.timeline.lastIndex) {
      this.seek(this.cursor + 1);
      return;
    }
    if (this.sim.isFinished && this.sim.isFinished()) {
      this._emit('step');
      return;
    }
    if (!this._advanceOne()) {
      this._emit('cap');
      return;
    }
    this.sample(true);
    this.draw();
    this._emit('step');
  }

  stepBackward() {
    if (this.destroyed) return;
    this.pause();
    if (this.cursor > 0) this.seek(this.cursor - 1);
    else this._emit('step');
  }

  /** Restore a recorded step (pausing first), replaying from its keyframe. */
  seek(index) {
    if (this.destroyed || !this.timeline) return;
    if (this.playing) this.pause();
    const target = clamp(Math.round(Number(index) || 0), 0, this.timeline.lastIndex);
    this.acc = 0;
    this.cursor = target;
    this.timeline.restoreTo(target);
    this.time = target * FIXED_DT;
    this._emit('seek');
    this.sample(true, { graph: false });
    this.draw();
  }

  duration() {
    return this.timeline ? this.timeline.lastIndex * FIXED_DT : 0;
  }

  _loop(now) {
    if (this.destroyed || !this.playing) {
      this.raf = 0;
      return;
    }
    this.raf = requestAnimationFrame(this._loop);

    let frame = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    if (!Number.isFinite(frame) || frame <= 0) frame = FIXED_DT;
    frame = Math.min(frame, FRAME_CLAMP);

    this.acc += frame * this.speed;
    let steps = 0;
    let stopped = null;
    while (this.acc >= FIXED_DT && steps < MAX_SUBSTEPS) {
      if (!this._advanceOne()) {
        stopped = 'cap';
        this.acc = 0;
        break;
      }
      this.acc -= FIXED_DT;
      steps += 1;
      if (this.sim.isFinished && this.sim.isFinished()) {
        stopped = 'finish';
        this.acc = 0;
        break;
      }
    }
    if (steps === MAX_SUBSTEPS) this.acc = 0;
    if (stopped) {
      this.playing = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.sample(true);
      this.draw();
      this._emit(stopped);
      return;
    }

    this.draw();
    if (now - this.lastSample >= 90) {
      // `sample()` owns the throttle timestamp; stamping `lastSample` here
      // first would make its own guard reject every live sample while playing.
      this.sample(true);
    }
  }

  /* ---------------------------------------------------------------- *
   * Data flow
   * ---------------------------------------------------------------- */

  sample(force = false, options = {}) {
    if (this.destroyed) return;
    const now = performance.now();
    if (!force && now - this.lastSample < 80) return;
    this.lastSample = now;
    if (!this.onSample) return;
    let data = null;
    try {
      data = this.sim.readouts ? this.sim.readouts() : null;
    } catch (err) {
      console.error('[Sim Lab v2] readouts failed', err);
      return;
    }
    if (data) this.onSample(this.time, data, { graph: options.graph !== false });
  }

  draw() {
    if (this.destroyed) return;
    if (this.headless) {
      this._computeFrame();
      this.onDraw?.();
      return;
    }
    if (!this.ctx || this.width <= 0 || this.height <= 0) return;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = this.palette.bg;
    ctx.fillRect(0, 0, this.width, this.height);
    this._computeFrame();
    this.frame.ctx = ctx;
    this.frame.palette = this.palette;
    ctx.save();
    try {
      this.sim.draw(this.frame);
    } catch (err) {
      console.error('[Sim Lab v2] draw failed', err);
    } finally {
      ctx.restore();
    }
  }

  /* ---------------------------------------------------------------- *
   * Parameters / overlays / persistence
   * ---------------------------------------------------------------- */

  getParamDefinition(key) {
    return (this.sim.params || []).find((def) => def.key === key) || null;
  }

  setParam(key, value) {
    const def = this.getParamDefinition(key);
    if (!def) return false;
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return false;
    const clamped = clamp(numeric, def.min, def.max);
    this.sim.values[key] = clamped;
    const restarted = this.sim.onParamChange ? this.sim.onParamChange(key, clamped) === true : false;
    if (restarted) {
      this.time = 0;
      this.acc = 0;
      this.sim.reset();
      this._resetTimeline();
      // A parameter change can move the scene's bounds (e.g. river width or
      // launch speed); refit so the canvas never keeps the old frame.
      this.fit();
      this._emit('reset');
    } else {
      // Apply live at the current cursor and drop any scrubbed future.
      this._truncateAtCursor();
    }
    this.sample(true);
    this.draw();
    this._scheduleSave();
    return true;
  }

  setOverlay(key, value) {
    const def = (this.sim.overlays || []).find((entry) => entry.key === key);
    if (!def) return;
    this.sim.values[key] = Boolean(value);
    const restarted = this.sim.onOverlayChange ? this.sim.onOverlayChange(key, Boolean(value)) === true : false;
    if (restarted) {
      this.time = 0;
      this.acc = 0;
      this.sim.reset();
      this._resetTimeline();
      // A mode switch can change the scene bounds (e.g. spring vs pendulum).
      this.fit();
      this._emit('reset');
    }
    this.sample(true);
    this.draw();
    this._scheduleSave();
  }

  applyValues(values) {
    if (!values) return;
    const params = this.sim.params || [];
    const overlays = this.sim.overlays || [];
    for (const def of params) {
      if (!(def.key in values)) continue;
      const numeric = Number(values[def.key]);
      if (Number.isFinite(numeric)) this.sim.values[def.key] = clamp(numeric, def.min, def.max);
    }
    for (const def of overlays) {
      if (def.key in values) this.sim.values[def.key] = Boolean(values[def.key]);
    }
    this.time = 0;
    this.acc = 0;
    this.sim.reset();
    this._resetTimeline();
    this.fit();
    this._emit('reset');
    this.sample(true);
    this.draw();
    this._scheduleSave();
  }

  _applySavedValues() {
    let saved = null;
    try {
      saved = JSON.parse(window.localStorage.getItem(STORAGE_PREFIX + this.sim.id) || 'null');
    } catch (_) {
      saved = null;
    }
    if (!saved || typeof saved !== 'object') return;
    for (const def of this.sim.params || []) {
      const value = Number(saved[def.key]);
      if (Number.isFinite(value)) this.sim.values[def.key] = clamp(value, def.min, def.max);
    }
    for (const def of this.sim.overlays || []) {
      if (typeof saved[def.key] === 'boolean') this.sim.values[def.key] = saved[def.key];
    }
  }

  _scheduleSave() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      this._saveTimer = 0;
      this._writeValues();
    }, SAVE_DEBOUNCE);
  }

  _writeValues() {
    const out = {};
    for (const def of this.sim.params || []) out[def.key] = Number(this.sim.values[def.key]);
    for (const def of this.sim.overlays || []) out[def.key] = Boolean(this.sim.values[def.key]);
    try {
      window.localStorage.setItem(STORAGE_PREFIX + this.sim.id, JSON.stringify(out));
    } catch (_) {
      /* storage may be unavailable in private mode */
    }
  }

  /* ---------------------------------------------------------------- *
   * Handle dragging
   * ---------------------------------------------------------------- */

  _pointerPoint(evt) {
    const rect = this.canvas.getBoundingClientRect();
    const px = evt.clientX - rect.left;
    const py = evt.clientY - rect.top;
    return { px, py, x: this.wx(px), y: this.wy(py) };
  }

  _hitHandle(px, py) {
    const handles = this.sim.getHandles ? this.sim.getHandles() : null;
    if (!handles || !handles.length) return null;
    let best = null;
    let bestDist = Infinity;
    for (const handle of handles) {
      const hx = this.sx(handle.x);
      const hy = this.sy(handle.y);
      const radius = handle.r || 18;
      const reach = (radius + 6) / Math.max(1e-6, this.interactionScale || 1);
      const dist = Math.hypot(px - hx, py - hy);
      if (dist <= reach && dist < bestDist) {
        best = handle;
        bestDist = dist;
      }
    }
    return best;
  }

  /**
   * Pointer API in stage CSS pixels. The DOM handlers below use it, and a
   * host canvas (the board overlay) calls it after mapping its own pointer
   * coordinates into the embedded stage.
   */
  pointerDownAt(px, py) {
    if (this.destroyed) return false;
    const handle = this._hitHandle(px, py);
    if (!handle) return false;
    this.pause();
    this._dragging = handle.id;
    this._dragRestarted = false;
    this._dragMove(handle.id, { px, py, x: this.wx(px), y: this.wy(py) });
    return true;
  }

  pointerMoveAt(px, py) {
    if (this.destroyed) return null;
    if (this._dragging) {
      this._dragMove(this._dragging, { px, py, x: this.wx(px), y: this.wy(py) });
      return this._dragging;
    }
    const handle = this._hitHandle(px, py);
    return handle ? handle.id : null;
  }

  pointerUpAt(px, py) {
    if (this.destroyed || !this._dragging) return false;
    const id = this._dragging;
    this._dragging = null;
    if (this.sim.dragHandle) {
      this.sim.dragHandle(id, { x: this.wx(px), y: this.wy(py) }, 'end');
    }
    if (this._dragRestarted) {
      this._dragRestarted = false;
      // The drag kept the frame fixed so the handle tracked the pointer;
      // reframe once on release for the new extremes.
      this.fit();
      this._emit('reset');
    } else {
      this._truncateAtCursor();
    }
    this.sample(true);
    this.draw();
    this._scheduleSave();
    return true;
  }

  pointerCancel() {
    this._dragging = null;
    this._dragRestarted = false;
    this._hoverId = null;
  }

  _bindPointer() {
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
  }

  _onPointerDown(evt) {
    if (this.destroyed || evt.button !== 0) return;
    const point = this._pointerPoint(evt);
    if (!this.pointerDownAt(point.px, point.py)) return;
    evt.preventDefault();
    evt.stopPropagation();
    try {
      this.canvas.setPointerCapture(evt.pointerId);
    } catch (_) {}
    this.canvas.style.cursor = 'grabbing';
  }

  _onPointerMove(evt) {
    if (this.destroyed) return;
    const point = this._pointerPoint(evt);
    if (this._dragging) {
      evt.preventDefault();
      this.pointerMoveAt(point.px, point.py);
      return;
    }
    const next = this.pointerMoveAt(point.px, point.py);
    if (next !== this._hoverId) {
      this._hoverId = next;
      this.canvas.style.cursor = next ? 'grab' : 'default';
    }
  }

  _dragMove(id, point) {
    if (!this.sim.dragHandle) return;
    const restarted = this.sim.dragHandle(id, { x: point.x, y: point.y }) === true;
    if (restarted) {
      this._dragRestarted = true;
      this.time = 0;
      this.acc = 0;
      // The preset rebuilt its start state from the dragged parameter.
      this._resetTimeline();
    } else if (!this._dragRestarted) {
      // Live body edits rewrite the snapshot under the timeline cursor.
      this._truncateAtCursor();
    }
    this.sample(true, { graph: false });
    this.draw();
  }

  _onPointerUp(evt) {
    if (!this._dragging) return;
    const point = this._pointerPoint(evt);
    try {
      this.canvas.releasePointerCapture(evt.pointerId);
    } catch (_) {}
    this.canvas.style.cursor = 'default';
    this._hoverId = null;
    this.pointerUpAt(point.px, point.py);
  }

  _onPointerLeave() {
    if (this._dragging) return;
    if (this._hoverId !== null) {
      this._hoverId = null;
      this.canvas.style.cursor = 'default';
    }
  }

  /* ---------------------------------------------------------------- *
   * Theme / teardown
   * ---------------------------------------------------------------- */

  _refreshPalette() {
    const next = readPalette();
    if (next.bg === this.palette.bg && next.isDark === this.palette.isDark) return;
    this.palette = next;
    this.frame.palette = next;
    this.onPalette?.(next);
    this.draw();
  }

  _emit(type) {
    if (!this.onState) return;
    this.onState({
      type,
      playing: this.playing,
      speed: this.speed,
      time: this.time,
      cursor: this.cursor,
      steps: this.timeline ? this.timeline.lastIndex : 0,
      duration: this.duration(),
      capacity: TIMELINE_STEPS
    });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.playing = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this._themeObserver) this._themeObserver.disconnect();
    if (this._saveTimer) clearTimeout(this._saveTimer);
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      this.canvas.removeEventListener('pointermove', this._onPointerMove);
      this.canvas.removeEventListener('pointerup', this._onPointerUp);
      this.canvas.removeEventListener('pointercancel', this._onPointerUp);
      this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    }
    try {
      this.sim.destroy?.();
    } catch (_) {}
    this.onState = null;
    this.onSample = null;
    this.onPalette = null;
    this.onDraw = null;
  }
}
