/**
 * OmniBoard Physics Lab — v2 simulation host (js/physics/v2/sim-host.js)
 *
 * Runs a v2 simulation inside the original Physics Motion Lab:
 *  - the simulation draws straight onto OmniBoard's overlay canvas, inside a
 *    fixed 16:9 stage (max 1920×1080) fitted to the free board area;
 *  - pointer events are mapped from the board canvas into stage pixels so
 *    draggable handles work directly on the canvas;
 *  - the legacy lab UI talks to the sim through a small facade exposing
 *    getParams()/getTelemetry()/getPlotSeries()/metrics.
 */

import { SimRuntime, formatNumber } from './sim-runtime.js?v=1.0.36';

const OUTLINE_PALETTE = Object.freeze({
  bg: '#000000',
  isDark: true,
  fg: '#ffffff',
  muted: 'rgba(255, 255, 255, 0.72)',
  faint: 'rgba(255, 255, 255, 0.14)',
  grid: 'rgba(255, 255, 255, 0.18)',
  axis: 'rgba(255, 255, 255, 0.55)',
  panel: 'rgba(0, 0, 0, 0.86)',
  border: 'rgba(255, 255, 255, 0.45)',
  accent: '#ffffff',
  accent2: 'rgba(255, 255, 255, 0.82)',
  good: 'rgba(255, 255, 255, 0.92)',
  bad: 'rgba(255, 255, 255, 0.68)',
  violet: 'rgba(255, 255, 255, 0.86)'
});

const SERIES_FALLBACK = ['accent', 'accent2', 'good', 'violet'];
const STAGE_MAX_W = 1920;
const STAGE_MAX_H = 1080;
const STAGE_ASPECT = 16 / 9;

function roundedRect(ctx, x, y, w, h, r) {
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

/* ------------------------------------------------------------------ *
 * Legacy-lab facade
 * ------------------------------------------------------------------ */

class V2SimFacade {
  constructor(host) {
    this.host = host;
    this.sim = host.sim;
  }

  get id() {
    return this.sim.id;
  }

  get name() {
    return this.sim.title || this.sim.id;
  }

  get blurb() {
    return this.sim.hint || '';
  }

  get values() {
    return this.sim.values || {};
  }

  get metrics() {
    const energy = this.host.lastReadouts && this.host.lastReadouts.energy;
    if (!energy) return {};
    const ke = Number(energy.ke) || 0;
    const pe = Number(energy.pe) || 0;
    const loss = Number(energy.loss) || 0;
    return { KE: ke, PE: pe, E: Number.isFinite(Number(energy.total)) ? Number(energy.total) : ke + pe + loss };
  }

  /** Visible numeric parameters only (v2 `when` filters scenario rows). */
  getParams() {
    const values = this.values;
    return (this.sim.params || [])
      .filter((def) => !def.when || def.when(values))
      .map((def) => ({
        key: def.key,
        label: def.label,
        unit: def.unit || '',
        min: def.min,
        max: def.max,
        step: def.step ?? 0.01,
        value: values[def.key],
        type: 'range'
      }));
  }

  getOverlayDefs() {
    return (this.sim.overlays || []).map((def) => ({ key: def.key, label: def.label }));
  }

  getOverlayValue(key) {
    return Boolean(this.values[key]);
  }

  get overlays() {
    const out = {};
    for (const def of this.sim.overlays || []) out[def.key] = Boolean(this.values[def.key]);
    return out;
  }

  getPresets() {
    return this.sim.presets || [];
  }

  get hasEnergy() {
    return Boolean(this.host.lastReadouts && this.host.lastReadouts.energy);
  }

  getTelemetry() {
    const data = this.host.lastReadouts;
    if (!data || !data.values) return [];
    return data.values.map((row) => ({
      label: row.label || row.key,
      value: formatNumber(row.value, row.digits ?? 3),
      unit: row.unit || ''
    }));
  }

  getPlotSeries() {
    const palette = this.host.runtime.palette;
    return (this.sim.graph?.series || []).map((def, index) => ({
      key: def.key,
      label: def.label || def.key,
      unit: def.unit || '',
      color:
        (def.color && palette[def.color]) ||
        palette[SERIES_FALLBACK[index % SERIES_FALLBACK.length]] ||
        palette.accent
    }));
  }

  getView() {
    return this.sim.getView ? this.sim.getView() : null;
  }

  isFinished() {
    return this.sim.isFinished ? this.sim.isFinished() : false;
  }

  /* Handles are hit-tested by the host in stage pixels. */
  getHandles() {
    return [];
  }

  dragHandle() {
    return false;
  }

  getSnapshot() {
    return null;
  }

  applySnapshot() {}

  syncBodies() {}
}

/* ------------------------------------------------------------------ *
 * Host
 * ------------------------------------------------------------------ */

export class V2SimHost {
  constructor({ sim, engine }) {
    this.sim = sim;
    this.engine = engine;
    this.id = sim.id;
    this.stageRect = null;
    this._stageW = 0;
    this._stageH = 0;
    this._dpr = 0;
    this._lastEmit = 0;
    this._wasPlaying = false;
    this._draggingHandle = null;
    this._hoverId = null;
    this.lastReadouts = null;
    this.plotHistory = [];

    this.runtime = new SimRuntime({
      sim,
      headless: true,
      interactive: false,
      size: { width: STAGE_MAX_W, height: STAGE_MAX_H, dpr: 1 },
      onState: (state) => this._onState(state),
      onSample: (time, data, meta) => this._onSample(time, data, meta),
      onDraw: () => this.engine.drawNow()
    });

    this.facade = new V2SimFacade(this);
  }

  /* ---------------------------------------------------------------- *
   * Runtime callbacks
   * ---------------------------------------------------------------- */

  _onSample(time, data, meta = {}) {
    this.lastReadouts = data;
    if (!data || !data.series) return;
    if (meta.graph === false) return; // scrubbed keyframe: no new history
    const values = { ...data.series };
    const history = this.plotHistory;
    const last = history[history.length - 1];
    if (last && Math.abs(last.t - time) < 1e-6) {
      last.values = values;
      return;
    }
    while (history.length && history[history.length - 1].t > time + 1e-9) history.pop();
    history.push({ t: time, values });
    if (history.length > 4000) history.splice(0, 1000);
  }

  _onState(state) {
    if (state.type === 'reset') {
      this.plotHistory.length = 0;
    } else if (state.type === 'truncate') {
      const history = this.plotHistory;
      while (history.length && history[history.length - 1].t > state.time + 1e-9) history.pop();
    }
    this.engine._onV2State(state);
  }

  /* ---------------------------------------------------------------- *
   * Stage geometry — fixed 16:9 area capped at 1920×1080
   * ---------------------------------------------------------------- */

  /**
   * Stage rectangle in board-canvas screen pixels. The stage is locked to the
   * canvas's world-space reference frame (0,0 → 1920×1080) and projected
   * through the live Fabric viewport transform, so panning/zooming moves the
   * simulation together with the reference frame instead of detaching it.
   * The logical stage stays a fixed 16:9 1920×1080 surface; only its screen
   * projection scales with the viewport.
   */
  computeStage(w, h, vptOverride) {
    const canvas = this.engine.canvas;
    const vpt = vptOverride || (canvas && canvas.viewportTransform) || [1, 0, 0, 1, 0, 0];
    const state = this.engine.store?.getState ? this.engine.store.getState() : null;
    const ref = (state && state.referenceFrame) || { width: STAGE_MAX_W, height: STAGE_MAX_H };
    const refW = Math.max(1, Number(ref.width) || STAGE_MAX_W);
    const refH = Math.max(1, Number(ref.height) || STAGE_MAX_H);
    const frameZoom = Math.max(1e-4, Math.abs(vpt[0]) || 1);
    // Exact 16:9 stage capped at 1920×1080 logical pixels; if the viewport is
    // zoomed past 100% it is centre-locked inside the scaled reference frame.
    const scale = Math.min(frameZoom, STAGE_MAX_W / refW, STAGE_MAX_H / refH);
    const width = refW * scale;
    const height = refH * scale;
    const x = vpt[4] + (refW * frameZoom - width) / 2;
    const y = vpt[5] + (refH * frameZoom - height) / 2;
    return { x, y, w: width, h: height, scale, stageW: refW, stageH: refH };
  }

  /** Paint the sim inside the reference-frame stage. ctx is already dpr-transformed. */
  drawOverlay(ctx, dpr, w, h, vptOverride) {
    const engine = this.engine;
    const rect = this.computeStage(w, h, vptOverride);
    this.stageRect = rect;

    const runtime = this.runtime;
    // Keep pointer hit radii in screen pixels regardless of the board zoom.
    runtime.interactionScale = rect.scale || 1;
    runtime._computeFrame();

    const palette = engine.renderMode === 'outline' ? OUTLINE_PALETTE : runtime.palette;
    this._paintStage(ctx, rect, palette);

    // Crisp border drawn on the reference-frame boundary (the stage interior
    // covers the world-space frame fill, so the two read as one surface).
    ctx.save();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rect.x + 0.75, rect.y + 0.75, Math.max(0, rect.w - 1.5), Math.max(0, rect.h - 1.5));
    ctx.restore();
  }

  _paintStage(ctx, rect, palette) {
    const runtime = this.runtime;
    const frame = runtime.frame;
    const logicalW = rect.stageW || STAGE_MAX_W;
    const logicalH = rect.stageH || STAGE_MAX_H;
    frame.ctx = ctx;
    frame.palette = palette;
    frame.w = logicalW;
    frame.h = logicalH;

    ctx.save();
    // Square clip: the stage fills the reference frame edge-to-edge.
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    ctx.fillStyle = palette.bg;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    const scale = rect.w / logicalW;
    ctx.translate(rect.x, rect.y);
    ctx.scale(scale, scale);
    try {
      this.sim.draw(frame);
    } catch (err) {
      console.error('[Physics Lab] v2 draw failed', err);
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------------- *
   * Pointer interaction on the board canvas
   * ---------------------------------------------------------------- */

  _baseRect() {
    const canvas = this.engine.canvas;
    const el = canvas && (canvas.upperCanvasEl || canvas.lowerCanvasEl);
    return el ? el.getBoundingClientRect() : null;
  }

  _localPoint(clientX, clientY) {
    const base = this._baseRect();
    const rect = this.stageRect;
    if (!base || !rect) return null;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
    const rawX = clientX - base.left - rect.x;
    const rawY = clientY - base.top - rect.y;
    const inside = rawX >= 0 && rawY >= 0 && rawX <= rect.w && rawY <= rect.h;
    // Map board-canvas screen pixels into the fixed 1920×1080 logical stage.
    const logicalW = rect.stageW || STAGE_MAX_W;
    const logicalH = rect.stageH || STAGE_MAX_H;
    const sx = rect.w > 0 ? logicalW / rect.w : 1;
    const sy = rect.h > 0 ? logicalH / rect.h : 1;
    this.runtime.interactionScale = rect.scale || 1;
    return { px: rawX * sx, py: rawY * sy, inside };
  }

  _setCursor(kind) {
    this.engine._setCursor(kind);
  }

  onPointerDown(evt) {
    const native = evt && evt.e ? evt.e : evt;
    if (!native) return;
    if (typeof native.button === 'number' && native.button !== 0) return;
    const point = this._localPoint(native.clientX, native.clientY);
    if (!point || !point.inside) return;
    const hit = this.runtime._hitHandle(point.px, point.py);
    if (!hit) return;
    if (typeof native.preventDefault === 'function') native.preventDefault();
    this._wasPlaying = this.runtime.playing;
    this._draggingHandle = hit.id;
    this._hoverId = hit.id;
    this.runtime.pointerDownAt(point.px, point.py);
    this._setCursor('grabbing');
    this._emitDrag(true);
  }

  onPointerMove(evt) {
    const native = evt && evt.e ? evt.e : evt;
    if (!native) return;
    const point = this._localPoint(native.clientX, native.clientY);
    if (!point) return;
    if (this._draggingHandle) {
      if (typeof native.preventDefault === 'function') native.preventDefault();
      this.runtime.pointerMoveAt(point.px, point.py);
      this._setCursor('grabbing');
      this._emitDrag(false);
      return;
    }
    const handle = point.inside ? this.runtime._hitHandle(point.px, point.py) : null;
    const next = handle ? handle.id : null;
    if (next !== this._hoverId) {
      this._hoverId = next;
      this._setCursor(next ? 'grab' : 'default');
      this.engine.drawNow();
    }
  }

  onPointerUp(evt) {
    if (!this._draggingHandle) return;
    const native = evt && evt.e ? evt.e : evt;
    const point = native ? this._localPoint(native.clientX, native.clientY) : null;
    this._draggingHandle = null;
    this._hoverId = null;
    this._setCursor('default');
    const resume = this._wasPlaying;
    this._wasPlaying = false;
    if (point) this.runtime.pointerUpAt(point.px, point.py);
    this.engine._emitState();
    if (resume) this.runtime.play();
  }

  onPointerLeave() {
    if (this._draggingHandle) return;
    if (this._hoverId !== null) {
      this._hoverId = null;
      this._setCursor('default');
      this.engine.drawNow();
    }
  }

  _emitDrag(initial) {
    const now = performance.now();
    if (initial || now - this._lastEmit > 70) {
      this._lastEmit = now;
      this.engine._emitState();
    }
  }

  /* ---------------------------------------------------------------- *
   * Runtime controls
   * ---------------------------------------------------------------- */

  get playing() {
    return this.runtime.playing;
  }

  get time() {
    return this.runtime.time;
  }

  get cursor() {
    return this.runtime.cursor;
  }

  get steps() {
    return this.runtime.timeline ? this.runtime.timeline.lastIndex : 0;
  }

  duration() {
    return this.runtime.duration();
  }

  play() {
    this.runtime.play();
  }

  pause() {
    this.runtime.pause();
  }

  toggle() {
    this.runtime.toggle();
  }

  reset() {
    this.runtime.reset();
  }

  seek(index) {
    this.runtime.seek(index);
  }

  stepForward() {
    this.runtime.stepOnce();
  }

  stepBackward() {
    this.runtime.stepBackward();
  }

  setSpeed(value) {
    this.runtime.setSpeed(value);
  }

  setParam(key, value) {
    return this.runtime.setParam(key, value);
  }

  setOverlay(key, value) {
    this.runtime.setOverlay(key, value);
  }

  applyValues(values) {
    this.runtime.applyValues(values);
  }

  fit() {
    this.runtime.fit();
  }

  getPlotHistory(key) {
    const out = [];
    const limit = this.runtime.time + 1e-9;
    for (const sample of this.plotHistory) {
      if (sample.t > limit) break;
      const value = Number(sample.values ? sample.values[key] : NaN);
      if (Number.isFinite(value)) out.push({ t: sample.t, v: value });
    }
    return out;
  }

  destroy() {
    this._draggingHandle = null;
    this._hoverId = null;
    this.plotHistory.length = 0;
    this.lastReadouts = null;
    try {
      this.runtime.destroy();
    } catch (err) {
      console.warn('[Physics Lab] v2 host destroy failed', err);
    }
  }
}

export default V2SimHost;
