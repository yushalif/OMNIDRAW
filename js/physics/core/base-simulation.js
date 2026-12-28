/**
 * OmniBoard Physics Lab — Simulation Base Class (js/physics/core/base-simulation.js)
 *
 * Every preset is a small, self-contained subclass. It owns:
 *   • a parameter schema (rendered as live sliders by the UI)
 *   • its own internal state and fixed-step `step(dt)`
 *   • plain, renderer-friendly body descriptions
 *   • a compact serialisable state so the timeline can scrub backwards
 *
 * All world units are SI: metres, seconds, kilograms, newtons, radians.
 */

export const DEFAULT_OVERLAYS = Object.freeze({
  velocity: true,
  acceleration: false,
  netForce: false,
  forces: false,
  decomposition: false,
  trail: true,
  ghosts: false,
  grid: false
});

function clonePlain(value) {
  if (value == null) return value;
  try {
    return structuredClone(value);
  } catch (_) {
    return JSON.parse(JSON.stringify(value));
  }
}

export class BaseSimulation {
  constructor({ id, name, category = 'Mechanics', blurb = '' }) {
    this.id = id;
    this.name = name;
    this.category = category;
    this.blurb = blurb;

    this.time = 0;
    this.paramDefs = [];
    this.values = {};
    this.bodies = [];
    this.metrics = {};
    this.telemetry = [];
    this.markers = [];
    this.trackedIds = [];
    this.ghostDt = 0.3;
    this.overlays = { ...DEFAULT_OVERLAYS };
    this.plotSeries = [];
    this.vectorScale = { v: 0.16, a: 0.1, F: 0.014 };
  }

  defineParams(defs) {
    this.paramDefs = defs.map((def) => ({ ...def }));
    this.values = {};
    this.paramDefs.forEach((def) => {
      this.values[def.key] = def.value;
    });
  }

  getParams() {
    return this.paramDefs.map((def) => ({ ...def, value: this.values[def.key] }));
  }

  getParam(key) {
    return this.values[key];
  }

  setParam(key, rawValue) {
    const def = this.paramDefs.find((d) => d.key === key);
    if (!def) return this.values[key];
    let value = rawValue;
    if (def.type === 'toggle') value = Boolean(rawValue);
    else if (def.type === 'select') value = String(rawValue);
    else {
      value = Number(rawValue);
      if (!Number.isFinite(value)) value = def.value;
      value = Math.min(def.max, Math.max(def.min, value));
      if (def.integer) value = Math.round(value);
    }
    this.values[key] = value;
    if (typeof this.onParamChange === 'function') this.onParamChange(key, value);
    return value;
  }

  /** Subclasses must implement. */
  step(_dt) {}

  /** Subclasses rebuild `this.bodies` (and metrics) after any state change. */
  syncBodies() {}

  /** Default view rectangle in metres. */
  getView() {
    return { xMin: -5, xMax: 5, yMin: -1, yMax: 6 };
  }

  getTelemetry() {
    return this.telemetry;
  }

  getMarkers() {
    return this.markers;
  }

  getPlotSeries() {
    return this.plotSeries;
  }

  isFinished() {
    return false;
  }

  /**
   * World-space points the student can grab directly on the canvas.
   * Presets override this to expose meaningful handles (masses, pistons,
   * slits, charges…). The default exposes nothing so no accidental drags.
   */
  getHandles() {
    return [];
  }

  /**
   * Move a handle to a world point. Presets update their own live state and
   * call syncBodies(); the engine replaces the timeline snapshot at the
   * current cursor so the run continues from here. Return false if the handle
   * is unknown.
   */
  dragHandle(_id, _point) {
    return false;
  }

  /** Environment art (ramp, pulley, spring, field lines…). */
  drawExtras(_ctx, _mapper, _context) {}

  captureState() {
    return null;
  }

  restoreState(_state) {}

  bodySummary(body) {
    return {
      id: body.id,
      x: body.x,
      y: body.y,
      vx: body.vel ? body.vel.x : 0,
      vy: body.vel ? body.vel.y : 0,
      angle: body.angle || 0,
      r: body.radius || (body.w ? body.w / 2 : 0),
      color: body.color || '#0ea5e9'
    };
  }

  getSnapshot() {
    return {
      t: this.time,
      bodies: this.bodies.map((b) => this.bodySummary(b)),
      metrics: clonePlain(this.metrics),
      state: clonePlain(this.captureState()),
      finished: this.isFinished()
    };
  }

  applySnapshot(snapshot) {
    if (!snapshot) return;
    this.time = snapshot.t;
    this.restoreState(clonePlain(snapshot.state));
    this.syncBodies();
    if (snapshot.metrics) this.metrics = clonePlain(snapshot.metrics);
  }

  /** Convenience for derived metrics. */
  setMetrics(patch) {
    this.metrics = { ...this.metrics, ...patch };
  }

  /** Default telemetry rows builder used by several presets. */
  pushTelemetry(label, value, unit = '', color = '') {
    this.telemetry.push({ label, value, unit, color });
  }

  resetTelemetry() {
    this.telemetry = [];
  }
}
