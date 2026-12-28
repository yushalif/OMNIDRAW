/**
 * Sim Lab v2 — Linear Motion (js/physics/v2/sims/linear-motion.js)
 *
 * Sign conventions
 *  - x grows right (m); the cart starts at x = 0.
 *  - v₀ is the initial velocity (+ right, − left), in m/s.
 *  - a is the constant acceleration, in m/s².
 *
 * Model
 *  - Exact constant-acceleration kinematics, one analytic step at a time:
 *        x += v·dt + ½·a·dt²,   v += a·dt
 *  - The run stops exactly at t = T, including a partial final step.
 *  - Distance travelled accumulates |dx| per step (split at a turn so an
 *    out-and-back run reports path length, not displacement).
 *  - Closed-form values drive the readouts and the finish marker:
 *        x_end = v₀T + ½aT²,  v_end = v₀ + aT,  t_turn = −v₀/a
 *
 * Layout
 *  - The track is y = 0. The cart rides on top, its velocity arrow above it.
 *  - Two draggable control arrows explain the setup: v₀ in an upper lane and
 *    a in a lower lane, both anchored at x = 0. Their tips are the handles.
 *  - Equal-time dots above the track are the motion diagram: their spacing is
 *    the position at 0, T/12, 2T/12 … so the run's acceleration is visible
 *    before Play (dim) and as it is traced (bright).
 */

import { drawArrow, drawPill, formatNumber } from '../sim-runtime.js?v=1.0.36';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const V0_MAX = 20;
const A_MAX = 6;
const T_MIN = 2;
const T_MAX = 12;
const VEL_SCALE = 0.35; // metres of control arrow per m/s of initial velocity
const ACC_SCALE = 0.9; // metres of control arrow per m/s² of acceleration
const STROBE_SEGMENTS = 12;
const STROBE_CAP = STROBE_SEGMENTS + 1;

function niceStep(span, target) {
  const raw = span / Math.max(1, target);
  const power = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))));
  const norm = raw / power;
  const multiplier = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return multiplier * power;
}

function positionAt(v0, a, t) {
  return v0 * t + 0.5 * a * t * t;
}

/** Keep a label inside the canvas; flip alignment when it would overflow. */
function fitLabel(g, text, font, x, align) {
  const ctx = g.ctx;
  ctx.save();
  ctx.font = font;
  const width = ctx.measureText(text).width + 16;
  ctx.restore();
  let a = align;
  let px = x;
  if (a === 'center') {
    px = clamp(px, 8 + width / 2, g.w - 8 - width / 2);
  } else {
    if (a === 'left' && px + width > g.w - 8) a = 'right';
    else if (a === 'right' && px - width < 8) a = 'left';
    if (a === 'left') px = clamp(px, 8, Math.max(8, g.w - 8 - width));
    else px = clamp(px, Math.min(g.w - 8, 8 + width), g.w - 8);
  }
  return { x: px, align: a };
}

/**
 * Label for a control arrow: beyond the tip when there is room, otherwise
 * tucked in on the far side of the ring and offset clear of the shaft.
 */
function placeControlLabel(g, text, font, tipX, laneY, dir, inwardDy) {
  const pref = tipX + dir * 20;
  const wanted = dir > 0 ? 'left' : 'right';
  const outward = fitLabel(g, text, font, pref, wanted);
  if (outward.align === wanted && Math.abs(outward.x - pref) < 0.5) {
    return { x: outward.x, y: laneY, align: outward.align };
  }
  const innerPref = tipX - dir * 20;
  const innerWanted = dir > 0 ? 'right' : 'left';
  const inward = fitLabel(g, text, font, innerPref, innerWanted);
  return { x: inward.x, y: laneY + inwardDy, align: inward.align };
}

export function createLinearMotionSim() {
  return {
    id: 'linear-motion',
    title: 'Linear Motion',
    category: 'Kinematics',
    hint: 'Drag the arrow tips to set v₀ and a, then press Play.',

    params: [
      { key: 'v0', label: 'Initial velocity v₀', unit: 'm/s', min: -V0_MAX, max: V0_MAX, step: 0.5, default: 0 },
      { key: 'a', label: 'Acceleration a', unit: 'm/s²', min: -A_MAX, max: A_MAX, step: 0.1, default: 2 },
      { key: 'T', label: 'Run time T', unit: 's', min: T_MIN, max: T_MAX, step: 0.5, default: 6 }
    ],

    overlays: [
      { key: 'vectors', label: 'Velocity vector', default: true },
      { key: 'strobe', label: 'Equal-time dots', default: true },
      { key: 'markers', label: 'Start, turn & finish', default: true }
    ],

    presets: [
      { name: 'From rest, a = 2', values: { v0: 0, a: 2, T: 6 } },
      { name: 'Constant speed 8 m/s', values: { v0: 8, a: 0, T: 6 } },
      { name: 'Braking to rest', values: { v0: 20, a: -2.5, T: 8 } },
      { name: 'Out and back', values: { v0: 12, a: -4, T: 6 } },
      { name: 'Reverse from rest', values: { v0: 0, a: -1.5, T: 6 } }
    ],

    graph: {
      window: 8,
      series: [
        { key: 'x', label: 'x', unit: 'm' },
        { key: 'v', label: 'v', unit: 'm/s' },
        { key: 'a', label: 'a', unit: 'm/s²' }
      ]
    },

    init() {
      this.values = {
        v0: 0,
        a: 2,
        T: 6,
        vectors: true,
        strobe: true,
        markers: true
      };
      this._aspect = 1.35;
      this._strobeX = new Float64Array(STROBE_CAP);
      this._strobeT = new Float64Array(STROBE_CAP);
      this._layout = { lo: -4, hi: 40, lane: 10, pad: 3 };
      this.vLane = 10;
      this.aLane = -10;
      this._view = { xMin: -4, xMax: 40, yMin: -12, yMax: 12 };
      this.reset();
    },

    reset(keepView = false) {
      const { v0, a, T } = this.values;

      this.xEnd = positionAt(v0, a, T);
      this.vEnd = v0 + a * T;
      this.turnT = a !== 0 && v0 / a < 0 ? -v0 / a : NaN;
      this.xTurn = Number.isFinite(this.turnT) && this.turnT < T
        ? positionAt(v0, a, this.turnT)
        : NaN;

      this.x = 0;
      this.v = v0;
      this.t = 0;
      this.distance = 0;
      this.finished = T <= 1e-9;

      // Equal-time markers, precomputed so draw() never allocates.
      const interval = T / STROBE_SEGMENTS;
      for (let i = 0; i <= STROBE_SEGMENTS; i += 1) {
        const time = interval * i;
        this._strobeT[i] = time;
        this._strobeX[i] = positionAt(v0, a, time);
      }

      // Setup lanes scale with the run, but stay a readable distance apart.
      let lo = Math.min(0, this.xEnd, v0 * VEL_SCALE, a * ACC_SCALE, -1);
      let hi = Math.max(0, this.xEnd, v0 * VEL_SCALE, a * ACC_SCALE, 1);
      if (Number.isFinite(this.xTurn)) {
        lo = Math.min(lo, this.xTurn);
        hi = Math.max(hi, this.xTurn);
      }
      const span = Math.max(6, hi - lo);
      const lane = clamp(span * 0.26, 2.5, 13);
      const pad = Math.max(1.8, span * 0.08);

      // The layout feeds getView(), which also positions the control lanes.
      // While dragging (keepView) the previous frame and lanes stay put so
      // the handles track the pointer instead of drifting vertically.
      this._layout = { lo, hi, lane, pad };
      if (!keepView) this.getView();
    },

    onParamChange() {
      return true;
    },

    /* -------------------------------------------------------------- *
     * Physics
     * -------------------------------------------------------------- */

    step(dt) {
      if (this.finished) return;
      const { a, T } = this.values;
      const remain = T - this.t;
      if (remain <= 1e-9) {
        this.finished = true;
        return;
      }
      const h = Math.min(dt, remain);
      const v0 = this.v;
      const v1 = v0 + a * h;
      const dx = v0 * h + 0.5 * a * h * h;

      this.x += dx;
      this.v = v1;
      this.t += h;

      // Exact path length: split the step at v = 0 when the cart turns.
      if (v0 * v1 < 0) {
        const tZero = -v0 / a;
        const dx1 = v0 * tZero + 0.5 * a * tZero * tZero;
        this.distance += Math.abs(dx1) + Math.abs(dx - dx1);
      } else {
        this.distance += Math.abs(dx);
      }

      if (this.t >= T - 1e-9) {
        this.t = T;
        this.finished = true;
      }
    },

    isFinished() {
      return this.finished;
    },

    /* -------------------------------------------------------------- *
     * Data
     * -------------------------------------------------------------- */

    readouts() {
      const a = this.values.a;
      const avg = this.t > 1e-9 ? this.x / this.t : NaN;
      const equations = [
        'x(t) = v₀·t + ½·a·t²',
        'v(t) = v₀ + a·t'
      ];
      if (Number.isFinite(this.turnT)) {
        equations.push(`turn at t = −v₀/a = ${formatNumber(this.turnT, 3)} s`);
      }
      equations.push(`x(T) = ${formatNumber(this.xEnd, 3)} m  ·  v(T) = ${formatNumber(this.vEnd, 3)} m/s`);

      return {
        values: [
          { key: 't', label: 'Time', value: this.t, unit: 's' },
          { key: 'x', label: 'Position x', value: this.x, unit: 'm' },
          { key: 'v', label: 'Velocity v', value: this.v, unit: 'm/s' },
          { key: 'a', label: 'Acceleration', value: a, unit: 'm/s²' },
          { key: 's', label: 'Displacement s', value: this.x, unit: 'm' },
          { key: 'd', label: 'Distance travelled', value: this.distance, unit: 'm' },
          { key: 'avg', label: 'Average velocity', value: avg, unit: 'm/s' },
          { key: 'xe', label: 'Final position x(T)', value: this.xEnd, unit: 'm' },
          { key: 've', label: 'Final velocity v(T)', value: this.vEnd, unit: 'm/s' }
        ],
        equations,
        series: { x: this.x, v: this.v, a }
      };
    },

    /**
     * Fit the run, the control lanes and enough horizontal room to keep the
     * plot from collapsing into a strip on a tall/narrow stage.
     */
    getView() {
      const { lo, hi, lane, pad } = this._layout;
      this.vLane = lane;
      this.aLane = -lane;
      const aspect = clamp(this._aspect || 1.35, 0.8, 2.6);
      const yMin = -(lane + 2.0);
      const yMax = lane + 2.0;
      let xMin = lo - pad;
      let xMax = hi + pad;
      const minWidth = (yMax - yMin) * aspect * 0.72;
      if (xMax - xMin < minWidth) {
        const center = (xMin + xMax) / 2;
        xMin = center - minWidth / 2;
        xMax = center + minWidth / 2;
      }
      this._view = { xMin, xMax, yMin, yMax };
      return this._view;
    },

    getHandles() {
      return [
        { id: 'vel', x: this.values.v0 * VEL_SCALE, y: this.vLane, r: 18 },
        { id: 'acc', x: this.values.a * ACC_SCALE, y: this.aLane, r: 18 }
      ];
    },

    dragHandle(id, point) {
      if (!point) return false;

      if (id === 'vel') {
        const raw = point.x / VEL_SCALE;
        const next = clamp(Math.round(raw * 2) / 2, -V0_MAX, V0_MAX);
        if (Math.abs(next - this.values.v0) < 1e-9) return false;
        this.values.v0 = next;
        // Keep the frame steady under the pointer; the runtime refits on
        // release so the new run is framed in one step.
        this.reset(true);
        return true;
      }

      if (id === 'acc') {
        const raw = point.x / ACC_SCALE;
        const next = clamp(Math.round(raw * 10) / 10, -A_MAX, A_MAX);
        if (Math.abs(next - this.values.a) < 1e-9) return false;
        this.values.a = next;
        this.reset(true);
        return true;
      }

      return false;
    },

    /* -------------------------------------------------------------- *
     * Rendering
     * -------------------------------------------------------------- */

    draw(g) {
      const { ctx, palette } = g;
      this._aspect = g.w / Math.max(1, g.h);
      const trackY = g.sy(0);

      this._drawGrid(g);
      this._drawGuide(g);
      if (this.values.strobe) this._drawStrobe(g, trackY);
      this._drawTrack(g, trackY);
      if (this.values.markers) this._drawMarkers(g, trackY);

      const cart = this._drawCart(g, trackY);
      if (this.values.vectors) this._drawVectors(g, cart);

      this._drawControls(g);

      // Status, top-right.
      const atRest = Math.abs(this.v) < 0.05 && this.t > 1e-9;
      const phase = this.finished
        ? 'Finished'
        : this.t < 1e-9
          ? 'Ready'
          : atRest
            ? 'Momentarily at rest'
            : this.v > 0
              ? 'Moving right'
              : 'Moving left';
      const statusColor = this.finished ? palette.good : atRest ? palette.accent2 : palette.fg;
      const statusText = this.finished
        ? `${phase} · T = ${formatNumber(this.values.T, 3)} s`
        : `${phase} · t = ${formatNumber(this.t, 3)} s`;
      drawPill(ctx, palette, g.w - 10, 16, statusText, {
        align: 'right',
        color: statusColor,
        font: '700 12px Inter, system-ui, sans-serif',
        height: 22
      });

      // Ready hint, below the status pill (top-right), so narrow stages never
      // collide with it.
      if (this.t < 1e-9 && !this.finished) {
        drawPill(ctx, palette, g.w - 10, 42, 'drag the arrow tips · Play to run', {
          align: 'right',
          color: palette.muted,
          font: '600 11.5px Inter, system-ui, sans-serif',
          height: 20
        });
      }
    },

    _drawGrid(g) {
      const { ctx, palette } = g;
      const view = this._view;
      const step = niceStep(view.xMax - view.xMin, 8);
      const trackY = g.sy(0);
      ctx.save();
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let x = Math.ceil(view.xMin / step) * step; x <= view.xMax + 1e-9; x += step) {
        const px = g.sx(x);
        ctx.strokeStyle = Math.abs(x) < 1e-9 ? palette.faint : palette.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, g.h);
        ctx.stroke();
        // Skip labels that would be sliced by the canvas edge.
        if (px < 22 || px > g.w - 22) continue;
        ctx.fillStyle = palette.muted;
        ctx.fillText(`${formatNumber(x, 3)} m`, px, trackY + 14);
      }
      ctx.restore();
    },

    /** Faint vertical rail through the start, joining both control lanes. */
    _drawGuide(g) {
      const { ctx, palette } = g;
      const sx0 = g.sx(0);
      ctx.save();
      ctx.strokeStyle = palette.faint;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      ctx.moveTo(sx0, g.sy(this.aLane - 0.5));
      ctx.lineTo(sx0, g.sy(this.vLane + 0.5));
      ctx.stroke();
      ctx.restore();
    },

    _drawStrobe(g, trackY) {
      const { ctx, palette } = g;
      const top = trackY - 9;
      ctx.save();
      ctx.strokeStyle = palette.accent;
      ctx.fillStyle = palette.accent;
      ctx.lineWidth = 1.4;
      for (let i = 0; i <= STROBE_SEGMENTS; i += 1) {
        const px = g.sx(this._strobeX[i]);
        if (px < -8 || px > g.w + 8) continue;
        const done = this._strobeT[i] <= this.t + 1e-9;
        ctx.globalAlpha = done ? 0.85 : 0.3;
        ctx.beginPath();
        ctx.moveTo(px, trackY);
        ctx.lineTo(px, top);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, top, done ? 3.2 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    _drawTrack(g, trackY) {
      const { ctx, palette } = g;
      const view = this._view;
      const step = niceStep(view.xMax - view.xMin, 8);
      ctx.save();
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, trackY);
      ctx.lineTo(g.w, trackY);
      ctx.stroke();

      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1.2;
      for (let x = Math.ceil(view.xMin / step) * step; x <= view.xMax + 1e-9; x += step) {
        const px = g.sx(x);
        ctx.beginPath();
        ctx.moveTo(px, trackY);
        ctx.lineTo(px, trackY + 5);
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawMarkers(g, trackY) {
      const { ctx, palette } = g;
      const font = '700 11.5px Inter, system-ui, sans-serif';
      const finishPx = g.sx(this.xEnd);
      const showFinish = Math.abs(this.xEnd) > 0.01 || this.finished;

      if (showFinish) {
        // A small flag on the axis, then the value below it.
        ctx.save();
        ctx.fillStyle = palette.accent2;
        ctx.beginPath();
        ctx.moveTo(finishPx, trackY + 2);
        ctx.lineTo(finishPx + 5, trackY + 8);
        ctx.lineTo(finishPx - 5, trackY + 8);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = palette.accent2;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(finishPx, trackY + 24);
        ctx.lineTo(finishPx, trackY + 34);
        ctx.stroke();
        ctx.restore();

        const text = Math.abs(this.xEnd) > 0.01
          ? `s = ${formatNumber(this.xEnd, 3)} m`
          : 'back at start · s = 0';
        const pos = fitLabel(g, text, font, finishPx, 'center');
        drawPill(ctx, palette, pos.x, trackY + 46, text, {
          align: pos.align,
          color: palette.accent2,
          font,
          height: 18
        });
      }

      if (Number.isFinite(this.xTurn)) {
        const tx = g.sx(this.xTurn);
        ctx.save();
        ctx.strokeStyle = palette.accent2;
        ctx.fillStyle = palette.accent2;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(tx, trackY - 8);
        ctx.lineTo(tx, trackY + 8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx, trackY - 8);
        ctx.lineTo(tx + 4, trackY - 4);
        ctx.lineTo(tx, trackY);
        ctx.lineTo(tx - 4, trackY - 4);
        ctx.closePath();
        ctx.globalAlpha = 0.9;
        ctx.fill();
        ctx.restore();

        // Only annotate the turn when its label cannot collide with the
        // finish label (same row, close x).
        if (!showFinish || Math.abs(finishPx - tx) > 130) {
          const text = `turn · ${formatNumber(this.xTurn, 3)} m`;
          const pos = fitLabel(g, text, font, tx, 'center');
          ctx.save();
          ctx.strokeStyle = palette.accent2;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 5]);
          ctx.beginPath();
          ctx.moveTo(tx, trackY + 24);
          ctx.lineTo(tx, trackY + 55);
          ctx.stroke();
          ctx.restore();
          drawPill(ctx, palette, pos.x, trackY + 64, text, {
            align: pos.align,
            color: palette.muted,
            font: '600 11px Inter, system-ui, sans-serif',
            height: 17
          });
        }
      }

      ctx.save();
      ctx.fillStyle = palette.accent2;
      ctx.beginPath();
      ctx.arc(g.sx(0), trackY - 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    _drawCart(g, trackY) {
      const { ctx, palette } = g;
      const scale = g.scale;
      const bodyW = clamp(1.35 * scale, 62, 118);
      const bodyH = clamp(0.62 * scale, 30, 52);
      const wheelR = clamp(bodyW * 0.09, 5, 10);
      const cx = g.sx(this.x);
      const bodyBottom = trackY - wheelR * 2 - 3;
      const bodyTop = bodyBottom - bodyH;
      const left = cx - bodyW / 2;
      const r = Math.min(9, bodyW * 0.16);

      // Body.
      ctx.save();
      ctx.fillStyle = palette.accent;
      ctx.strokeStyle = palette.bg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(left + r, bodyTop);
      ctx.lineTo(left + bodyW - r, bodyTop);
      ctx.quadraticCurveTo(left + bodyW, bodyTop, left + bodyW, bodyTop + r);
      ctx.lineTo(left + bodyW, bodyBottom - r);
      ctx.quadraticCurveTo(left + bodyW, bodyBottom, left + bodyW - r, bodyBottom);
      ctx.lineTo(left + r, bodyBottom);
      ctx.quadraticCurveTo(left, bodyBottom, left, bodyBottom - r);
      ctx.lineTo(left, bodyTop + r);
      ctx.quadraticCurveTo(left, bodyTop, left + r, bodyTop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cab window.
      ctx.fillStyle = palette.bg;
      ctx.globalAlpha = 0.42;
      const winW = bodyW * 0.3;
      const winH = bodyH * 0.44;
      const winX = left + bodyW * 0.56;
      const winY = bodyTop + bodyH * 0.22;
      const wr = Math.min(4, winW * 0.3);
      ctx.beginPath();
      ctx.moveTo(winX + wr, winY);
      ctx.lineTo(winX + winW - wr, winY);
      ctx.quadraticCurveTo(winX + winW, winY, winX + winW, winY + wr);
      ctx.lineTo(winX + winW, winY + winH - wr);
      ctx.quadraticCurveTo(winX + winW, winY + winH, winX + winW - wr, winY + winH);
      ctx.lineTo(winX + wr, winY + winH);
      ctx.quadraticCurveTo(winX, winY + winH, winX, winY + winH - wr);
      ctx.lineTo(winX, winY + wr);
      ctx.quadraticCurveTo(winX, winY, winX + wr, winY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Wheels sit on the rail, clear of the body.
      ctx.save();
      ctx.lineWidth = 2;
      for (const dir of [-1, 1]) {
        const wx = cx + dir * bodyW * 0.27;
        const wy = trackY - wheelR;
        ctx.fillStyle = palette.bg;
        ctx.strokeStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(wx, wy, wheelR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(wx, wy, Math.max(1.5, wheelR * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Position label beside the cart, kept inside the canvas.
      if (this.t > 0.02) {
        const text = `x = ${formatNumber(this.x, 3)} m`;
        const font = '700 11.5px Inter, system-ui, sans-serif';
        const preferRight = cx + bodyW / 2 + 10;
        const align = preferRight + 110 > g.w - 8 ? 'right' : 'left';
        const x = align === 'right' ? cx - bodyW / 2 - 10 : preferRight;
        const pos = fitLabel(g, text, font, x, align);
        drawPill(ctx, palette, pos.x, bodyTop + 9, text, {
          align: pos.align,
          color: palette.fg,
          font,
          height: 18
        });
      }

      return { cx, bodyW, bodyH, bodyTop, bodyBottom, wheelR };
    },

    _drawVectors(g, cart) {
      const { ctx, palette } = g;
      const speed = Math.abs(this.v);
      if (speed <= 0.15 || this.t <= 0.02) return;

      const dir = this.v >= 0 ? 1 : -1;
      const len = clamp(speed * 6, 18, 120);
      const arrowY = cart.bodyTop - 26;
      const tipX = cart.cx + dir * len;
      const text = `v = ${formatNumber(this.v, 3)} m/s`;
      const font = '700 11.5px Inter, system-ui, sans-serif';

      drawArrow(ctx, cart.cx, arrowY, tipX, arrowY, palette.good, 2.4, 9);
      const pos = fitLabel(g, text, font, tipX + dir * 8, dir > 0 ? 'left' : 'right');
      drawPill(ctx, palette, pos.x, arrowY - 14, text, {
        align: pos.align,
        color: palette.good,
        font,
        height: 18
      });
    },

    _drawControls(g) {
      const { ctx, palette } = g;
      const v0 = this.values.v0;
      const a = this.values.a;
      const sx0 = g.sx(0);
      const vY = g.sy(this.vLane);
      const aY = g.sy(this.aLane);
      const font = '700 11.5px Inter, system-ui, sans-serif';

      // Initial-velocity arrow (its tip is the handle).
      const vTipX = g.sx(v0 * VEL_SCALE);
      if (Math.abs(v0) > 0.2) {
        drawArrow(ctx, sx0, vY, vTipX, vY, palette.accent2, 2.4, 9);
      }
      this._ring(ctx, palette, vTipX, vY, 9, palette.accent2);
      const vText = `v₀ = ${formatNumber(v0, 3)} m/s`;
      const vDir = v0 < -0.01 ? -1 : 1;
      // Upper lane: the fallback sits above the shaft, away from the track.
      const vPos = placeControlLabel(g, vText, font, vTipX, vY, vDir, -20);
      drawPill(ctx, palette, vPos.x, vPos.y, vText, {
        align: vPos.align,
        color: palette.accent2,
        font,
        height: 18
      });

      // Acceleration arrow (its tip is the handle).
      const aTipX = g.sx(a * ACC_SCALE);
      if (Math.abs(a) > 0.05) {
        drawArrow(ctx, sx0, aY, aTipX, aY, palette.violet, 2.4, 9);
      }
      this._ring(ctx, palette, aTipX, aY, 9, palette.violet);
      const aText = `a = ${formatNumber(a, 3)} m/s²`;
      const aDir = a < -0.01 ? -1 : 1;
      // Lower lane: the fallback sits below the shaft, away from the track.
      const aPos = placeControlLabel(g, aText, font, aTipX, aY, aDir, 20);
      drawPill(ctx, palette, aPos.x, aPos.y, aText, {
        align: aPos.align,
        color: palette.violet,
        font,
        height: 18
      });
    },

    _ring(ctx, palette, x, y, r, color) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },

    destroy() {
      this._strobeX = null;
      this._strobeT = null;
    }
  };
}

export default createLinearMotionSim;
