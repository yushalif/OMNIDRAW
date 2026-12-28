/**
 * Sim Lab v2 — SHM: Spring–Mass & Simple Pendulum (js/physics/v2/sims/shm.js)
 *
 * Two damped/driven oscillators selected by the `pendulum` overlay chip:
 *
 *  Spring–mass (horizontal, x = displacement from equilibrium):
 *    m·ẍ + b·ẋ + k·x = F_d(t),  F_d(t) = driveAmp·cos(2π·driveFreq·t)
 *    a = (−kx − bv + F_d)/m,  T = 2π√(m/k),  KE = ½mv²,  PE = ½kx²
 *
 *  Simple pendulum (θ from the downward vertical):
 *    θ̈ = −(g/L)sinθ − (b/m)θ̇ + F_d(t)/(m·L)
 *    T ≈ 2π√(L/g),  bob speed = L|ω|,  Tension = m(g cosθ + Lω²)
 *    KE = ½m(Lω)²,  PE = mgL(1 − cosθ)
 *
 * Integration is classic RK4 at the runtime's fixed 120 Hz, carrying two
 * extra quadrature states so the energy ledger stays exact to RK4 accuracy:
 *    E + loss − input = E₀ (loss = ∫ b·v_rel² dt, input = ∫ F_d·v_rel dt)
 * `__debug.energyDriftPct` reports the relative closure error of that ledger.
 *
 * Handle
 *  - osc: mass on the rail (sets initial displacement x, v = 0) or the
 *    pendulum bob (sets initial angle θ, ω = 0).  Drag restarts the clock.
 */

import { G, drawArrow, drawPill, formatNumber } from '../sim-runtime.js?v=1.0.36';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;

/* Spring rig geometry (world metres). Displacement x is also the world x
 * coordinate of the mass; equilibrium sits at x = 0 and the stop at ±6 m. */
const S_X_LIMIT = 6;
const S_FLOOR = 0.6;
const S_R = 0.55;
const S_MASS_Y = S_FLOOR + S_R; // 1.15
const S_WALL_X = -6.6;
const S_WALL_TOP = 2.35;
// Kinematic vector lanes above the mass. Screen-space offsets keep the pills
// separated at any stage size; the first lane sits clear of the x = 0 pill.
const LANE_V_PX = 48;
const LANE_GAP_PX = 26;
const S_TRAIL_Y = -0.22;

/* Pendulum geometry (world metres). */
const PIVOT_LIFT = 1.2;
const BOB_R = 0.3;
const THETA_MIN = -2.9;
const THETA_MAX = 2.9;
const THETA0 = 0.55;
const X0 = 0.9;

/* Equal-time history for the trail and ghost markers: one sample every
 * 0.025 s (every 3rd 120 Hz step); every 10th sample is a 0.25 s ghost. */
const HIST_CAP = 480;
const HIST_DT = 0.025;
const GHOST_STRIDE = 10;
const GHOST_MAX = 40;
const TRAIL_SPRING = 180;
const TRAIL_PEND = 300;

const RES_N = 64;
const RES_F_MIN = 0.05;
const RES_F_MAX = 3;

const FONT_TITLE = '700 12px Inter, system-ui, sans-serif';
const FONT_PILL = '700 11.5px Inter, system-ui, sans-serif';
const FONT_SMALL = '700 11px Inter, system-ui, sans-serif';
const FONT_MUTED = '600 11px Inter, system-ui, sans-serif';
const FONT_HINT = '600 11.5px Inter, system-ui, sans-serif';

/** 3 s.f. number with a true minus sign for prose and equations. */
function fnum(value, digits = 3) {
  return formatNumber(value, digits).replace('-', '−');
}

function pillWidth(ctx, text, font, padX = 8) {
  ctx.save();
  ctx.font = font;
  const width = ctx.measureText(text).width + padX * 2;
  ctx.restore();
  return width;
}

function clampRect(rect, g, hud) {
  const { width, height } = rect;
  let left = clamp(rect.left, 6, Math.max(6, g.w - 6 - width));
  let top = clamp(rect.top, 4, Math.max(4, g.h - 4 - height));
  if (hud && left + width > g.w - hud.w && top < hud.h) {
    top = Math.min(g.h - 4 - height, hud.h + 4);
  }
  return { left, top, width, height };
}

function overlaps(a, b, pad = 3) {
  return (
    a.left < b.left + b.width + pad &&
    a.left + a.width + pad > b.left &&
    a.top < b.top + b.height + pad &&
    a.top + a.height + pad > b.top
  );
}

function paintRect(g, text, rect, color, font, padX = 8) {
  drawPill(g.ctx, g.palette, rect.left + rect.width / 2, rect.top + rect.height / 2, text, {
    align: 'center',
    color,
    font,
    height: rect.height,
    padX
  });
}

/** Centred pill snapped inside the canvas, nudged off an already placed pill. */
function placeCentered(g, text, cx, cy, placed, options = {}) {
  const { font = FONT_PILL, height = 18, padX = 8, hud = null, reserve = false } = options;
  const width = pillWidth(g.ctx, text, font, padX);
  let rect = clampRect({ left: cx - width / 2, top: cy - height / 2, width, height }, g, hud);
  const hit = placed.find((other) => overlaps(rect, other));
  if (hit) {
    const down = clampRect({ left: rect.left, top: hit.top + hit.height + 4, width, height }, g, hud);
    const up = clampRect({ left: rect.left, top: hit.top - height - 4, width, height }, g, hud);
    if (!overlaps(down, hit)) rect = down;
    else if (!overlaps(up, hit)) rect = up;
  }
  placed.push(rect);
  if (!reserve) paintRect(g, text, rect, options.color || g.palette.fg, font, padX);
  return rect;
}

/** Pill near an arrow tip: outward first, then nudged sideways, then flipped. */
function placeTip(g, text, tipX, tipY, dirX, dirY, placed, options = {}) {
  const { font = FONT_PILL, height = 18, padX = 8, hud = null, gap = 18 } = options;
  const width = pillWidth(g.ctx, text, font, padX);
  const len = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / len;
  const uy = dirY / len;
  const modes = [];
  const add = (x, y) => {
    if (ux > 0.35) modes.push(() => ({ left: x, top: y - height / 2 }));
    else if (ux < -0.35) modes.push(() => ({ left: x - width, top: y - height / 2 }));
    else if (uy > 0.35) modes.push(() => ({ left: x - width / 2, top: y }));
    else if (uy < -0.35) modes.push(() => ({ left: x - width / 2, top: y - height }));
    else modes.push(() => ({ left: x - width / 2, top: y - height / 2 }));
  };
  add(tipX + ux * gap, tipY + uy * gap);
  for (const band of [1, 2]) {
    for (const s of [-1, 1]) {
      const ox = -uy * s * (height + 8) * band;
      const oy = ux * s * (height + 8) * band;
      add(tipX + ux * gap + ox, tipY + uy * gap + oy);
    }
  }
  add(tipX - ux * gap, tipY - uy * gap);
  let chosen = null;
  for (const make of modes) {
    const raw = make();
    const rect = clampRect({ ...raw, width, height }, g, hud);
    if (!placed.some((other) => overlaps(rect, other))) {
      chosen = rect;
      break;
    }
  }
  if (!chosen) chosen = clampRect({ ...modes[0](), width, height }, g, hud);
  placed.push(chosen);
  paintRect(g, text, chosen, options.color || g.palette.fg, font, padX);
  return chosen;
}

/** Longest arrow along (dx,dy) from (ox,oy) that stays inside the canvas. */
function fitArrowLen(ox, oy, dx, dy, len, g, pad = 26) {
  let max = len;
  if (dx > 1e-6) max = Math.min(max, (g.w - pad - ox) / dx);
  if (dx < -1e-6) max = Math.min(max, (pad - ox) / dx);
  if (dy > 1e-6) max = Math.min(max, (g.h - pad - oy) / dy);
  if (dy < -1e-6) max = Math.min(max, (pad - oy) / dy);
  return Math.max(0, max);
}

function roundRectPath(ctx, x, y, w, h, r) {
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

export function createShmSim() {
  return {
    id: 'shm',
    title: 'SHM: Spring & Pendulum',
    category: 'Oscillations',
    hint: 'Drag the mass along the rail (or the pendulum bob) to set the start, then press Play.',

    params: [
      { key: 'm', label: 'Mass m', unit: 'kg', min: 0.2, max: 5, step: 0.05, default: 1 },
      {
        key: 'k',
        label: 'Spring constant k',
        unit: 'N/m',
        min: 1,
        max: 100,
        step: 0.5,
        default: 20,
        when: (val) => !val.pendulum
      },
      {
        key: 'L',
        label: 'Pendulum length L',
        unit: 'm',
        min: 0.5,
        max: 6,
        step: 0.05,
        default: 2.5,
        when: (val) => Boolean(val.pendulum)
      },
      { key: 'b', label: 'Damping b', unit: 'kg/s', min: 0, max: 2, step: 0.01, default: 0.18 },
      { key: 'driveAmp', label: 'Driving amplitude', unit: 'N', min: 0, max: 8, step: 0.1, default: 0 },
      { key: 'driveFreq', label: 'Driving frequency', unit: 'Hz', min: 0.05, max: 3, step: 0.01, default: 0.6 }
    ],

    overlays: [
      { key: 'pendulum', label: 'Simple pendulum mode', default: false },
      { key: 'trail', label: 'Motion trail', default: true },
      { key: 'ghosts', label: 'Equal-time ghosts', default: true },
      { key: 'velocity', label: 'Velocity vector', default: true },
      { key: 'acceleration', label: 'Acceleration vector', default: true },
      { key: 'netForce', label: 'Net force vector', default: true },
      { key: 'forces', label: 'Free-body forces', default: false }
    ],

    presets: [
      {
        name: 'Spring–mass (default)',
        values: { pendulum: false, m: 1, k: 20, L: 2.5, b: 0.18, driveAmp: 0, driveFreq: 0.6 }
      },
      {
        name: 'Undamped spring (b = 0)',
        values: { pendulum: false, m: 1, k: 20, L: 2.5, b: 0, driveAmp: 0, driveFreq: 0.6 }
      },
      {
        name: 'Heavier mass (m = 3 kg)',
        values: { pendulum: false, m: 3, k: 20, L: 2.5, b: 0.18, driveAmp: 0, driveFreq: 0.6 }
      },
      {
        name: 'Stiff spring (k = 60 N/m)',
        values: { pendulum: false, m: 1, k: 60, L: 2.5, b: 0.18, driveAmp: 0, driveFreq: 0.6 }
      },
      {
        name: 'Driven near resonance',
        values: { pendulum: false, m: 1, k: 20, L: 2.5, b: 0.35, driveAmp: 3, driveFreq: 0.71 }
      },
      {
        name: 'Pendulum (default)',
        values: { pendulum: true, m: 1, k: 20, L: 2.5, b: 0.18, driveAmp: 0, driveFreq: 0.6 }
      },
      {
        name: 'Long pendulum (L = 4 m)',
        values: { pendulum: true, m: 1, k: 20, L: 4, b: 0.18, driveAmp: 0, driveFreq: 0.6 }
      },
      {
        name: 'Driven pendulum',
        values: { pendulum: true, m: 1, k: 20, L: 2.5, b: 0.3, driveAmp: 1, driveFreq: 0.32 }
      }
    ],

    graph: {
      window: 8,
      series: [
        { key: 'q', label: 'x / θ', unit: 'm / rad', color: 'accent' },
        { key: 'v', label: 'v / ω', unit: 'm/s / rad/s', color: 'good' },
        { key: 'a', label: 'a / α', unit: 'm/s² / rad/s²', color: 'accent2' }
      ]
    },

    init(ctx) {
      this.G = ctx?.G || G;
      this.values = {
        m: 1,
        k: 20,
        L: 2.5,
        b: 0.18,
        driveAmp: 0,
        driveFreq: 0.6,
        pendulum: false,
        trail: true,
        ghosts: true,
        velocity: true,
        acceleration: true,
        netForce: true,
        forces: false
      };
      this._view = { xMin: -7.55, xMax: 7.55, yMin: -0.75, yMax: 4.15 };
      this._lastScale = 50;
      this._histT = new Float64Array(HIST_CAP);
      this._histQ = new Float64Array(HIST_CAP);
      this._histPX = new Float64Array(HIST_CAP);
      this._histPY = new Float64Array(HIST_CAP);
      this._resCurve = new Float64Array(RES_N + 1);
      this._y = new Float64Array(4);
      this._tmp = new Float64Array(4);
      this._k1 = new Float64Array(4);
      this._k2 = new Float64Array(4);
      this._k3 = new Float64Array(4);
      this._k4 = new Float64Array(4);
      this.t = 0;
      this.loss = 0;
      this.input = 0;
      this._histHead = 0;
      this._histCount = 0;
      this._histTotal = 0;
      this._histAcc = 0;
      this.reset();
    },

    onParamChange() {
      return true;
    },

    onOverlayChange(key) {
      // Only the oscillator-mode chip changes the equations of motion.
      return key === 'pendulum';
    },

    reset() {
      if (this.values.pendulum) {
        this.theta = THETA0;
        this.omega = 0;
      } else {
        this.x = X0;
        this.v = 0;
      }
      this._restartState();
    },

    /* -------------------------------------------------------------- *
     * Physics
     * -------------------------------------------------------------- */

    _drive(t) {
      return this.values.driveAmp * Math.cos(TAU * this.values.driveFreq * t);
    },

    _mechEnergy() {
      const m = this.values.m;
      if (this.values.pendulum) {
        const L = this.values.L;
        return 0.5 * m * L * L * this.omega * this.omega + m * this.G * L * (1 - Math.cos(this.theta));
      }
      return 0.5 * m * this.v * this.v + 0.5 * this.values.k * this.x * this.x;
    },

    _restartState() {
      this.t = 0;
      this.loss = 0;
      this.input = 0;
      this._e0 = this._mechEnergy();
      this._histHead = 0;
      this._histCount = 0;
      this._histTotal = 0;
      this._histAcc = 0;
      this._record();
    },

    _record() {
      const i = this._histHead;
      this._histT[i] = this.t;
      if (this.values.pendulum) {
        const L = this.values.L;
        const pivotY = L + PIVOT_LIFT;
        this._histQ[i] = this.theta;
        this._histPX[i] = L * Math.sin(this.theta);
        this._histPY[i] = pivotY - L * Math.cos(this.theta);
      } else {
        this._histQ[i] = this.x;
        this._histPX[i] = this.x;
        this._histPY[i] = S_MASS_Y;
      }
      this._histHead = (i + 1) % HIST_CAP;
      if (this._histCount < HIST_CAP) this._histCount += 1;
      this._histTotal += 1;
    },

    /** Derivative of y = [q, q̇, dissipated loss, drive input work]. */
    _deriv(t, y, out) {
      const { m, b, driveAmp, driveFreq } = this.values;
      const drive = driveAmp * Math.cos(TAU * driveFreq * t);
      if (this.values.pendulum) {
        const L = this.values.L;
        const th = y[0];
        const w = y[1];
        out[0] = w;
        out[1] = -(this.G / L) * Math.sin(th) - (b / m) * w + drive / (m * L);
        out[2] = b * L * L * w * w;
        out[3] = drive * L * w;
      } else {
        const k = this.values.k;
        const x = y[0];
        const v = y[1];
        out[0] = v;
        out[1] = (-k * x - b * v + drive) / m;
        out[2] = b * v * v;
        out[3] = drive * v;
      }
    },

    step(dt) {
      const y = this._y;
      const tmp = this._tmp;
      const k1 = this._k1;
      const k2 = this._k2;
      const k3 = this._k3;
      const k4 = this._k4;
      if (this.values.pendulum) {
        y[0] = this.theta;
        y[1] = this.omega;
      } else {
        y[0] = this.x;
        y[1] = this.v;
      }
      y[2] = this.loss;
      y[3] = this.input;

      this._deriv(this.t, y, k1);
      for (let i = 0; i < 4; i += 1) tmp[i] = y[i] + 0.5 * dt * k1[i];
      this._deriv(this.t + 0.5 * dt, tmp, k2);
      for (let i = 0; i < 4; i += 1) tmp[i] = y[i] + 0.5 * dt * k2[i];
      this._deriv(this.t + 0.5 * dt, tmp, k3);
      for (let i = 0; i < 4; i += 1) tmp[i] = y[i] + dt * k3[i];
      this._deriv(this.t + dt, tmp, k4);
      const sixth = dt / 6;
      for (let i = 0; i < 4; i += 1) {
        y[i] += sixth * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
      }
      this.t += dt;

      if (this.values.pendulum) {
        this.theta = y[0];
        this.omega = y[1];
        this.loss = Math.max(0, y[2]);
        this.input = y[3];
      } else {
        let x = y[0];
        let v = y[1];
        if (Math.abs(x) > S_X_LIMIT) {
          const k = this.values.k;
          const m = this.values.m;
          const preE = 0.5 * k * x * x + 0.5 * m * v * v;
          x = x > 0 ? S_X_LIMIT : -S_X_LIMIT;
          v = 0;
          const postE = 0.5 * k * x * x;
          this.loss = Math.max(0, y[2] + (preE - postE));
        } else {
          this.loss = Math.max(0, y[2]);
        }
        this.input = y[3];
        this.x = x;
        this.v = v;
      }

      this._histAcc += dt;
      if (this._histAcc >= HIST_DT - 1e-9) {
        this._histAcc -= HIST_DT;
        if (this._histAcc < 0) this._histAcc = 0;
        this._record();
      }
    },

    isFinished() {
      return false;
    },

    _bodyPosition() {
      if (this.values.pendulum) {
        const L = this.values.L;
        return {
          x: L * Math.sin(this.theta),
          y: L + PIVOT_LIFT - L * Math.cos(this.theta)
        };
      }
      return { x: this.x, y: S_MASS_Y };
    },

    getHandles() {
      const p = this._bodyPosition();
      const scale = this._lastScale || 50;
      const r = this.values.pendulum
        ? clamp(BOB_R * scale + 16, 24, 44)
        : clamp(S_R * scale + 14, 26, 54);
      return [{ id: 'osc', x: p.x, y: p.y, r }];
    },

    dragHandle(id, point) {
      if (id !== 'osc' || !point) return false;
      if (this.values.pendulum) {
        const L = this.values.L;
        const pivotY = L + PIVOT_LIFT;
        const next = clamp(Math.atan2(point.x, pivotY - point.y), THETA_MIN, THETA_MAX);
        const changed = Math.abs(next - this.theta) > 1e-9;
        const wasRunning = this.t > 0 || this.omega !== 0;
        this.theta = next;
        this.omega = 0;
        if (!changed && !wasRunning) return false;
        this._restartState();
        return true;
      }
      const next = clamp(point.x, -S_X_LIMIT, S_X_LIMIT);
      const changed = Math.abs(next - this.x) > 1e-9;
      const wasRunning = this.t > 0 || this.v !== 0;
      this.x = next;
      this.v = 0;
      if (!changed && !wasRunning) return false;
      this._restartState();
      return true;
    },

    getView() {
      const v = this._view;
      if (this.values.pendulum) {
        const L = this.values.L;
        v.xMin = -(L + 1.7);
        v.xMax = L + 1.7;
        v.yMin = -1.0;
        v.yMax = 2 * L + 2.5;
      } else {
        v.xMin = -7.55;
        v.xMax = 7.55;
        v.yMin = -0.75;
        v.yMax = 4.15;
      }
      return v;
    },

    /* -------------------------------------------------------------- *
     * Data
     * -------------------------------------------------------------- */

    _hint() {
      if (this.t >= 1e-9) return '';
      return this.values.pendulum
        ? 'drag the bob around the pivot · Play to run'
        : 'drag the mass along the rail · Play to run';
    },

    _status() {
      const t = formatNumber(this.t, 3);
      if (this.t < 1e-9) return { text: 'Ready · t = 0 s', tone: 'fg' };
      const label = this.values.pendulum ? 'Simple pendulum' : 'Spring–mass';
      return { text: `${label} · t = ${t} s`, tone: 'fg' };
    },

    _hudRect(g) {
      const status = this._status();
      let width = pillWidth(g.ctx, status.text, FONT_TITLE);
      const hint = this._hint();
      if (hint) width = Math.max(width, pillWidth(g.ctx, hint, FONT_HINT));
      return { w: Math.min(g.w - 12, width + 22), h: hint ? 64 : 42 };
    },

    readouts() {
      const { m, b } = this.values;

      if (this.values.pendulum) {
        const L = this.values.L;
        const th = this.theta;
        const w = this.omega;
        const driveD = this._drive(this.t);
        const alpha = -(this.G / L) * Math.sin(th) - (b / m) * w + driveD / (m * L);
        const speed = L * Math.abs(w);
        const tension = Math.max(0, m * (this.G * Math.cos(th) + L * w * w));
        const ke = 0.5 * m * L * L * w * w;
        const pe = m * this.G * L * (1 - Math.cos(th));
        const E = ke + pe;
        const period = TAU * Math.sqrt(L / this.G);
        const f0 = 1 / period;
        const phase = Math.atan2(-w, th) * DEG;
        const thetaDeg = th * DEG;
        const drift =
          (Math.abs(E + this.loss - this.input - this._e0) /
            Math.max(1, Math.abs(this._e0) + Math.abs(this.input))) *
          100;
        const equations = [
          `T ≈ 2π√(L/g) = 2π√(${fnum(L)}/${fnum(this.G)}) = ${fnum(period)} s  ·  f₀ = 1/T = ${fnum(f0)} Hz`,
          `θ = ${fnum(thetaDeg)}° (${fnum(th)} rad)  ·  ω = ${fnum(w)} rad/s  ·  α = −(g/L)sinθ − (b/m)ω + F_d/(mL) = ${fnum(alpha)} rad/s²`,
          `v = L|ω| = ${fnum(speed)} m/s  ·  T = m(g cosθ + Lω²) = ${fnum(tension)} N  ·  τ_drive = F_d·L = ${fnum(driveD * L)} N·m`,
          `KE = ½m(Lω)² = ${fnum(ke)} J  ·  PE = mgL(1 − cosθ) = ${fnum(pe)} J  ·  E = ${fnum(E)} J  ·  loss = ${fnum(this.loss)} J`
        ];
        return {
          values: [
            { key: 't', label: 'Time', value: this.t, unit: 's' },
            { key: 'theta', label: 'Angle θ', value: thetaDeg, unit: '°' },
            { key: 'omega', label: 'Angular velocity ω', value: w, unit: 'rad/s' },
            { key: 'alpha', label: 'Angular accel α', value: alpha, unit: 'rad/s²' },
            { key: 'speed', label: 'Bob speed v', value: speed, unit: 'm/s' },
            { key: 'tension', label: 'Tension T', value: tension, unit: 'N' },
            { key: 'period', label: 'Period T (small θ)', value: period, unit: 's' },
            { key: 'phase', label: 'Phase φ', value: phase, unit: '°' },
            { key: 'E', label: 'Mechanical energy E', value: E, unit: 'J' }
          ],
          equations,
          series: { q: th, v: w, a: alpha },
          energy: {
            ke,
            pe,
            loss: this.loss,
            total: ke + pe + this.loss
          },
          __debug: { energyDriftPct: drift }
        };
      }

      const k = this.values.k;
      const x = this.x;
      const v = this.v;
      const driveD = this._drive(this.t);
      const Fs = -k * x;
      const Fd = -b * v;
      const a = (Fs + Fd + driveD) / m;
      const ke = 0.5 * m * v * v;
      const pe = 0.5 * k * x * x;
      const E = ke + pe;
      const period = TAU * Math.sqrt(m / k);
      const f0 = 1 / period;
      const phase = Math.atan2(-v, x) * DEG;
      const drift =
        (Math.abs(E + this.loss - this.input - this._e0) /
          Math.max(1, Math.abs(this._e0) + Math.abs(this.input))) *
        100;
      const equations = [
        `T = 2π√(m/k) = 2π√(${fnum(m)}/${fnum(k)}) = ${fnum(period)} s  ·  f₀ = 1/T = ${fnum(f0)} Hz`,
        `x = ${fnum(x)} m  ·  v = ${fnum(v)} m/s  ·  a = (−kx − bv + F_d)/m = ${fnum(a)} m/s²`,
        `F_s = −kx = ${fnum(Fs)} N  ·  F_d = −bv = ${fnum(Fd)} N  ·  F_drive = ${fnum(driveD)} N`,
        `KE = ½mv² = ${fnum(ke)} J  ·  PE = ½kx² = ${fnum(pe)} J  ·  E = ${fnum(E)} J  ·  loss = ${fnum(this.loss)} J`
      ];
      return {
        values: [
          { key: 't', label: 'Time', value: this.t, unit: 's' },
          { key: 'x', label: 'Displacement x', value: x, unit: 'm' },
          { key: 'v', label: 'Velocity v', value: v, unit: 'm/s' },
          { key: 'a', label: 'Acceleration a', value: a, unit: 'm/s²' },
          { key: 'Fs', label: 'Spring force −kx', value: Fs, unit: 'N' },
          { key: 'period', label: 'Period T', value: period, unit: 's' },
          { key: 'f0', label: 'Natural frequency f₀', value: f0, unit: 'Hz' },
          { key: 'phase', label: 'Phase φ', value: phase, unit: '°' },
          { key: 'E', label: 'Mechanical energy E', value: E, unit: 'J' }
        ],
        equations,
        series: { q: x, v, a },
        energy: {
          ke,
          pe,
          loss: this.loss,
          total: ke + pe + this.loss
        },
        __debug: { energyDriftPct: drift }
      };
    },

    /* -------------------------------------------------------------- *
     * Rendering
     * -------------------------------------------------------------- */

    _resCardRect(g, hud) {
      if (g.w < 220 || g.h < 190) return null;
      const width = 150;
      const height = 86;
      let left = 12;
      let top = 12;
      if (hud && left + width > g.w - hud.w - 8 && top < hud.h + 4) {
        top = hud.h + 12;
      }
      left = clamp(left, 6, Math.max(6, g.w - 6 - width));
      top = clamp(top, 6, Math.max(6, g.h - 6 - height));
      return { left, top, width, height };
    },

    draw(g) {
      const { ctx, palette } = g;
      this._lastScale = g.scale;
      const placed = [];
      const hud = this._hudRect(g);
      const card = this._resCardRect(g, hud);
      if (card) placed.push({ ...card });
      if (this.values.pendulum) this._drawPendulumScene(g, placed, hud);
      else this._drawSpringScene(g, placed, hud);
      if (card) this._drawResonance(g, card);
      this._drawStatus(g);
    },

    _drawResonance(g, rect) {
      const { ctx, palette } = g;
      const { left, top, width, height } = rect;
      const { m, b, L } = this.values;
      const w0 = this.values.pendulum ? Math.sqrt(this.G / L) : Math.sqrt(this.values.k / m);
      const f0 = w0 / TAU;
      const curve = this._resCurve;
      let peak = 1e-9;
      for (let i = 0; i <= RES_N; i += 1) {
        const f = RES_F_MIN + ((RES_F_MAX - RES_F_MIN) * i) / RES_N;
        const w = TAU * f;
        const den = Math.hypot(w0 * w0 - w * w, (b * w) / m);
        const val = den > 1e-9 ? (w0 * w0) / den : 1;
        curve[i] = val;
        if (Number.isFinite(val) && val > peak) peak = val;
      }

      ctx.save();
      roundRectPath(ctx, left, top, width, height, 8);
      ctx.fillStyle = palette.panel;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textBaseline = 'middle';
      ctx.font = '800 9.5px Inter, system-ui, sans-serif';
      ctx.fillStyle = palette.fg;
      ctx.textAlign = 'left';
      ctx.fillText('resonance A/A₀', left + 9, top + 12);
      ctx.font = '600 8.5px Inter, system-ui, sans-serif';
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'right';
      ctx.fillText(`f₀ = ${formatNumber(f0, 3)} Hz`, left + width - 9, top + 12);

      const x0 = left + 11;
      const x1 = left + width - 11;
      const y0 = top + 22;
      const y1 = top + height - 22;
      ctx.strokeStyle = palette.axis;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0, y1);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const f0Norm = clamp((f0 - RES_F_MIN) / (RES_F_MAX - RES_F_MIN), 0, 1);
      const f0x = x0 + f0Norm * (x1 - x0);
      ctx.strokeStyle = palette.violet;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(f0x, y1);
      ctx.lineTo(f0x, y0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      const plotH = Math.max(4, y1 - y0 - 2);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i <= RES_N; i += 1) {
        const x = x0 + (i / RES_N) * (x1 - x0);
        const y = y1 - Math.min(1, curve[i] / peak) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const driveFreq = this.values.driveFreq;
      const wd = TAU * driveFreq;
      const den = Math.hypot(w0 * w0 - wd * wd, (b * wd) / m);
      const cur = den > 1e-9 ? (w0 * w0) / den : 1;
      const cx = x0 + clamp((driveFreq - RES_F_MIN) / (RES_F_MAX - RES_F_MIN), 0, 1) * (x1 - x0);
      const cy = y1 - Math.min(1, cur / peak) * plotH;
      ctx.fillStyle = palette.accent2;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.4, 0, TAU);
      ctx.fill();

      ctx.font = '600 8px Inter, system-ui, sans-serif';
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'left';
      ctx.fillText(formatNumber(RES_F_MIN, 2), x0, top + height - 9);
      ctx.textAlign = 'center';
      ctx.fillText('drive f (Hz)', (x0 + x1) / 2, top + height - 9);
      ctx.textAlign = 'right';
      ctx.fillText(formatNumber(RES_F_MAX, 3), x1, top + height - 9);
      ctx.restore();
    },

    _drawSpringTrail(g) {
      const n = Math.min(this._histCount, TRAIL_SPRING);
      if (n < 2) return;
      const { ctx, palette } = g;
      const y = g.sy(S_TRAIL_Y);
      const oldestRing = this._histHead - this._histCount + HIST_CAP * 2;
      const skip = this._histCount - n;
      ctx.save();
      ctx.fillStyle = palette.accent2;
      for (let j = skip; j < this._histCount; j += 1) {
        const idx = (oldestRing + j) % HIST_CAP;
        const k = (j - skip + 1) / n;
        ctx.globalAlpha = 0.06 + 0.56 * k * k;
        ctx.beginPath();
        ctx.arc(g.sx(this._histPX[idx]), y, 1.5 + 1.2 * k, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    },

    _drawPendulumTrail(g) {
      const n = Math.min(this._histCount, TRAIL_PEND);
      if (n < 2) return;
      const { ctx, palette } = g;
      const oldestRing = this._histHead - this._histCount + HIST_CAP * 2;
      const skip = this._histCount - n;
      ctx.save();
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let j = skip; j < this._histCount; j += 1) {
        const idx = (oldestRing + j) % HIST_CAP;
        const x = g.sx(this._histPX[idx]);
        const y = g.sy(this._histPY[idx]);
        if (j === skip) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    },

    _drawGhosts(g) {
      const count = this._histCount;
      const total = this._histTotal;
      if (count < 2 || total < 2) return;
      const oldest = total - count;
      const lastK = Math.floor((total - 1) / GHOST_STRIDE);
      const firstK = Math.max(0, Math.ceil(oldest / GHOST_STRIDE), lastK - GHOST_MAX + 1);
      if (lastK < firstK) return;
      const { ctx, palette, scale } = g;
      const isPend = this.values.pendulum;
      const startRing = this._histHead - count + HIST_CAP * 2;
      const ringR = isPend ? clamp(BOB_R * scale * 0.8, 5, 12) : clamp(0.15 * scale, 4, 9);
      ctx.save();
      ctx.strokeStyle = palette.violet;
      ctx.fillStyle = palette.violet;
      ctx.lineWidth = 1.4;
      for (let k = firstK; k <= lastK; k += 1) {
        const idx = (startRing + (k * GHOST_STRIDE - oldest)) % HIST_CAP;
        const x = g.sx(this._histPX[idx]);
        const y = isPend ? g.sy(this._histPY[idx]) : g.sy(S_MASS_Y);
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 0.48;
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawStatus(g) {
      const { ctx, palette } = g;
      const status = this._status();
      const color =
        status.tone === 'good' ? palette.good : status.tone === 'warn' ? palette.accent2 : palette.fg;
      drawPill(ctx, palette, g.w - 10, 16, status.text, {
        align: 'right',
        color,
        font: FONT_TITLE,
        height: 22
      });
      const hint = this._hint();
      if (hint) {
        drawPill(ctx, palette, g.w - 10, 42, hint, {
          align: 'right',
          color: palette.muted,
          font: FONT_HINT,
          height: 20
        });
      }
    },

    _horizontalArrow(g, xPx, py, value, threshold, color, text, placed, hud, base, perUnit, cap) {
      const { ctx } = g;
      const mag = Math.abs(value);
      if (mag <= threshold) return;
      const dir = value > 0 ? 1 : -1;
      const ox = xPx;
      let len = clamp(base + mag * perUnit, 22, cap);
      len = fitArrowLen(ox, py, dir, 0, len, g, 26);
      if (len < 11) return;
      drawArrow(ctx, ox, py, ox + dir * len, py, color, 2.7, 10);
      placeTip(g, text, ox + dir * len, py, dir, 0, placed, {
        color,
        font: FONT_SMALL,
        height: 17,
        hud
      });
    },

    _drawSpringScene(g, placed, hud) {
      const { ctx, palette, scale } = g;
      const vals = this.values;
      const { m, k, b } = vals;
      const x = this.x;
      const v = this.v;
      const driveD = this._drive(this.t);
      const Fs = -k * x;
      const Fd = -b * v;
      const a = (Fs + Fd + driveD) / m;
      const Fnet = m * a;
      const xPx = g.sx(x);
      const massY = g.sy(S_MASS_Y);
      const floorY = g.sy(S_FLOOR);
      const eqPx = g.sx(0);
      const wallPx = g.sx(S_WALL_X);
      const bodyR = clamp(S_R * scale, 14, 38);
      const topPx = g.sy(S_WALL_TOP);
      const floorLeft = Math.max(6, wallPx);
      const floorRight = Math.min(g.w - 6, g.sx(7.05));
      const eqLabelRise = (S_R + 0.34) * scale;
      const vLaneY = massY - Math.max(LANE_V_PX, eqLabelRise + 21);
      const aLaneY = vLaneY - LANE_GAP_PX;
      const fLaneY = aLaneY - LANE_GAP_PX;

      // Floor, hatching, wall and its hatching, equilibrium marker.
      ctx.save();
      ctx.strokeStyle = palette.fg;
      ctx.globalAlpha = palette.isDark ? 0.55 : 0.5;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(floorLeft, floorY);
      ctx.lineTo(floorRight, floorY);
      ctx.stroke();

      ctx.strokeStyle = palette.muted;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const stepPx = Math.max(16, 0.34 * scale);
      for (let px = floorLeft + 5; px <= floorRight; px += stepPx) {
        ctx.moveTo(px, floorY);
        ctx.lineTo(px - 6, floorY + 8);
      }
      ctx.stroke();

      ctx.strokeStyle = palette.fg;
      ctx.globalAlpha = palette.isDark ? 0.6 : 0.55;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wallPx, floorY);
      ctx.lineTo(wallPx, topPx);
      ctx.stroke();

      ctx.strokeStyle = palette.muted;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const wallStep = Math.max(10, 0.22 * scale);
      for (let py = topPx + 7; py < floorY; py += wallStep) {
        ctx.moveTo(wallPx, py);
        ctx.lineTo(wallPx - 7, py + 7);
      }
      ctx.stroke();

      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = palette.muted;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(eqPx, floorY);
      ctx.lineTo(eqPx, g.sy(S_MASS_Y + S_R + 0.22));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      placeCentered(g, 'x = 0', eqPx, g.sy(S_MASS_Y + S_R + 0.34), placed, {
        color: palette.muted,
        font: FONT_SMALL,
        height: 17,
        hud
      });

      if (vals.trail) this._drawSpringTrail(g);
      if (vals.ghosts) this._drawGhosts(g);

      // Spring coil from the wall to the mass's left edge.
      const coilEnd = xPx - bodyR;
      const span = coilEnd - wallPx;
      ctx.save();
      ctx.strokeStyle = palette.violet;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wallPx, massY);
      if (span > 4) {
        const coils = 13;
        const segs = coils * 2;
        const amp = clamp(span * 0.09, 2.5, 0.3 * scale);
        for (let i = 1; i < segs; i += 1) {
          const px = wallPx + (span * i) / segs;
          const py = massY + (i % 2 === 1 ? -amp : amp);
          ctx.lineTo(px, py);
        }
        ctx.lineTo(coilEnd, massY);
      } else {
        ctx.lineTo(coilEnd, massY);
      }
      ctx.stroke();
      ctx.restore();

      // Mass body + handle rings.
      ctx.save();
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = 0.15;
      ctx.beginPath();
      ctx.arc(xPx, massY, bodyR * 1.6, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(xPx, massY, bodyR, 0, TAU);
      ctx.fill();
      ctx.fillStyle = palette.bg;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(xPx - bodyR * 0.28, massY - bodyR * 0.28, bodyR * 0.3, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = palette.bg;
      ctx.font = '700 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('m', xPx, massY + 0.5);
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(xPx, massY, bodyR + 6, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(xPx, massY, bodyR + 11, 0, TAU);
      ctx.stroke();
      ctx.restore();

      const mText = `m = ${fnum(m)} kg`;
      const mRect = placeCentered(g, mText, xPx, floorY + 16, placed, {
        color: palette.accent,
        font: FONT_SMALL,
        height: 17,
        hud,
        reserve: true
      });
      paintRect(g, mText, mRect, palette.accent, FONT_SMALL);

      // Kinematic vectors. Velocity sits on its own lane above the rig so it
      // never scribbles over the spring coil or the mass labels.
      if (vals.velocity) {
        this._horizontalArrow(
          g,
          xPx,
          vLaneY,
          v,
          1e-4,
          palette.good,
          `v = ${fnum(v)} m/s`,
          placed,
          hud,
          20,
          14,
          112
        );
      }
      if (vals.acceleration) {
        this._horizontalArrow(
          g,
          xPx,
          aLaneY,
          a,
          0.005,
          palette.accent2,
          `a = ${fnum(a)} m/s²`,
          placed,
          hud,
          20,
          7,
          100
        );
      }
      if (vals.netForce) {
        this._horizontalArrow(
          g,
          xPx,
          fLaneY,
          Fnet,
          0.01,
          palette.bad,
          `ΣF = ${fnum(Fnet)} N`,
          placed,
          hud,
          20,
          3.5,
          100
        );
      }

      // Free-body forces: spring, damping and drive, all horizontal. Each force
      // gets its own screen-space lane so two same-direction forces stay
      // readable, and arrows start at the mass edge instead of crossing it.
      if (vals.forces) {
        const ref = Math.max(Math.abs(Fs), Math.abs(Fd), Math.abs(driveD), 1e-9);
        const spanPx = clamp(1.9 * scale, 42, 130);
        const forceArrow = (mag, color, text, dy) => {
          if (Math.abs(mag) < 0.05) return;
          const dir = mag > 0 ? 1 : -1;
          const oy = massY + dy;
          const ox = xPx + dir * (bodyR + 2);
          const len = fitArrowLen(
            ox,
            oy,
            dir,
            0,
            Math.max(20, (Math.abs(mag) / ref) * spanPx),
            g,
            26
          );
          if (len < 10) return;
          drawArrow(ctx, ox, oy, ox + dir * len, oy, color, 2.4, 9);
          placeTip(g, text, ox + dir * len, oy, dir, 0, placed, {
            color,
            font: FONT_SMALL,
            height: 17,
            hud
          });
        };
        forceArrow(Fs, palette.violet, `F_s = ${fnum(Fs)} N`, -22);
        forceArrow(Fd, palette.accent2, `F_d = ${fnum(Fd)} N`, 0);
        forceArrow(driveD, palette.bad, `F_drive = ${fnum(driveD)} N`, 22);
      }
    },

    _drawPendulumScene(g, placed, hud) {
      const { ctx, palette, scale } = g;
      const vals = this.values;
      const { m, b, L } = vals;
      const th = this.theta;
      const w = this.omega;
      const driveD = this._drive(this.t);
      const alpha = -(this.G / L) * Math.sin(th) - (b / m) * w + driveD / (m * L);
      const pivotY = L + PIVOT_LIFT;
      const px = g.sx(0);
      const py = g.sy(pivotY);
      const sin = Math.sin(th);
      const cos = Math.cos(th);
      const bx = g.sx(L * sin);
      const by = g.sy(pivotY - L * cos);
      const bobR = clamp(BOB_R * scale, 11, 26);
      const ceilHalf = clamp(0.5 * L * scale, 42, 110);

      // Ceiling, hatching, vertical reference and angle arc.
      ctx.save();
      ctx.strokeStyle = palette.fg;
      ctx.globalAlpha = palette.isDark ? 0.55 : 0.5;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - ceilHalf, py);
      ctx.lineTo(px + ceilHalf, py);
      ctx.stroke();

      ctx.strokeStyle = palette.muted;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let dx = -ceilHalf + 7; dx < ceilHalf; dx += 12) {
        ctx.moveTo(px + dx, py);
        ctx.lineTo(px + dx - 6, py - 7);
      }
      ctx.stroke();

      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, g.sy(pivotY - L));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      const rArc = clamp(0.45 * L * scale, 26, 110);
      if (Math.abs(th) > 0.01) {
        ctx.strokeStyle = palette.accent2;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(px, py, rArc, Math.PI / 2, Math.PI / 2 - th, th > 0);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      if (vals.trail) this._drawPendulumTrail(g);
      if (vals.ghosts) this._drawGhosts(g);

      if (Math.abs(th) > 0.01) {
        const mid = Math.PI / 2 - th / 2;
        placeCentered(
          g,
          `θ = ${formatNumber(th * DEG, 3)}°`,
          px + Math.cos(mid) * (rArc + 24),
          py + Math.sin(mid) * (rArc + 24),
          placed,
          { color: palette.accent2, font: FONT_SMALL, height: 17, hud }
        );
      }

      // Rod, pivot and bob with handle rings.
      ctx.save();
      ctx.strokeStyle = palette.violet;
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = palette.fg;
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = palette.accent2;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, TAU);
      ctx.stroke();

      ctx.fillStyle = palette.violet;
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.arc(bx, by, bobR * 1.65, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(bx, by, bobR, 0, TAU);
      ctx.fill();
      ctx.fillStyle = palette.bg;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(bx - bobR * 0.28, by - bobR * 0.28, bobR * 0.3, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = palette.bg;
      ctx.font = '700 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('m', bx, by + 0.5);

      ctx.strokeStyle = palette.violet;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, bobR + 6, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(bx, by, bobR + 11, 0, TAU);
      ctx.stroke();
      ctx.restore();

      // Rod-length label and mass label.
      const rodDx = bx - px;
      const rodDy = by - py;
      const rodLen = Math.hypot(rodDx, rodDy) || 1;
      const nx = -rodDy / rodLen;
      const ny = rodDx / rodLen;
      placeCentered(
        g,
        `L = ${fnum(L)} m`,
        (px + bx) / 2 + nx * 17,
        (py + by) / 2 + ny * 17,
        placed,
        { color: palette.muted, font: FONT_MUTED, height: 17, hud }
      );
      const mText = `m = ${fnum(m)} kg`;
      // With free-body arrows showing, tuck the mass label beside the bob so
      // the downward weight arrow passes cleanly below the bob.
      const mLabelX = vals.forces ? bx + bobR + 30 : bx;
      const mLabelY = vals.forces ? by + bobR + 15 : by + bobR + 17;
      const mRect = placeCentered(g, mText, mLabelX, mLabelY, placed, {
        color: palette.violet,
        font: FONT_SMALL,
        height: 17,
        hud,
        reserve: true
      });
      paintRect(g, mText, mRect, palette.violet, FONT_SMALL);

      // Kinetic vectors.
      const vBob = L * w;
      if (vals.velocity && Math.abs(vBob) > 1e-4) {
        const sgn = w > 0 ? 1 : -1;
        const dirx = cos * sgn;
        const diry = -sin * sgn;
        const ox = bx + dirx * (bobR + 4);
        const oy = by + diry * (bobR + 4);
        const len = fitArrowLen(
          ox,
          oy,
          dirx,
          diry,
          clamp(20 + Math.abs(vBob) * 11, 24, 108),
          g,
          26
        );
        if (len > 10) {
          drawArrow(ctx, ox, oy, ox + dirx * len, oy + diry * len, palette.good, 2.7, 10);
          placeTip(
            g,
            `v = ${fnum(vBob)} m/s`,
            ox + dirx * len,
            oy + diry * len,
            dirx,
            diry,
            placed,
            { color: palette.good, font: FONT_SMALL, height: 17, hud }
          );
        }
      }

      const ax = L * (alpha * cos - w * w * sin);
      const ay = L * (alpha * sin + w * w * cos);
      const aMag = Math.hypot(ax, ay);
      if (aMag > 1e-4) {
        const dirx = ax / aMag;
        const diry = -ay / aMag;
        if (vals.acceleration) {
          const ox = bx + dirx * (bobR + 4);
          const oy = by + diry * (bobR + 4);
          const len = fitArrowLen(ox, oy, dirx, diry, clamp(20 + aMag * 6, 24, 94), g, 26);
          if (len > 10) {
            drawArrow(ctx, ox, oy, ox + dirx * len, oy + diry * len, palette.accent2, 2.7, 10);
            placeTip(
              g,
              `a = ${fnum(aMag)} m/s²`,
              ox + dirx * len,
              oy + diry * len,
              dirx,
              diry,
              placed,
              { color: palette.accent2, font: FONT_SMALL, height: 17, hud }
            );
          }
        }
        if (vals.netForce) {
          const Fmag = m * aMag;
          const ox = bx + dirx * (bobR + 1);
          const oy = by + diry * (bobR + 1);
          const len = fitArrowLen(ox, oy, dirx, diry, clamp(24 + Fmag * 6, 30, 116), g, 26);
          if (len > 10) {
            drawArrow(ctx, ox, oy, ox + dirx * len, oy + diry * len, palette.bad, 2.7, 10);
            placeTip(
              g,
              `ΣF = ${fnum(Fmag)} N`,
              ox + dirx * len,
              oy + diry * len,
              dirx,
              diry,
              placed,
              { color: palette.bad, font: FONT_SMALL, height: 17, hud }
            );
          }
        }
      }

      // Free-body forces: weight and tension from the bob.
      if (vals.forces) {
        const tension = Math.max(0, m * (this.G * cos + L * w * w));
        const mg = m * this.G;
        const ref = Math.max(mg, tension, 1e-9);
        const spanPx = clamp(1.5 * scale, 34, 118);
        const forceArrow = (mag, dirx, diry, color, text) => {
          if (mag < 0.05) return;
          const dLen = Math.hypot(dirx, diry) || 1;
          const ux = dirx / dLen;
          const uy = diry / dLen;
          const ox = bx + ux * (bobR + 2);
          const oy = by + uy * (bobR + 2);
          const len = fitArrowLen(
            ox,
            oy,
            ux,
            uy,
            Math.max(18, (mag / ref) * spanPx),
            g,
            26
          );
          if (len < 10) return;
          drawArrow(ctx, ox, oy, ox + ux * len, oy + uy * len, color, 2.4, 9);
          placeTip(g, text, ox + ux * len, oy + uy * len, ux, uy, placed, {
            color,
            font: FONT_SMALL,
            height: 17,
            hud
          });
        };
        forceArrow(mg, 0, 1, palette.bad, `mg = ${fnum(mg)} N`);
        forceArrow(tension, px - bx, py - by, palette.accent, `T = ${fnum(tension)} N`);
      }
    },

    destroy() {
      this._histT = null;
      this._histQ = null;
      this._histPX = null;
      this._histPY = null;
      this._resCurve = null;
      this._y = null;
      this._tmp = null;
      this._k1 = null;
      this._k2 = null;
      this._k3 = null;
      this._k4 = null;
    }
  };
}

export default createShmSim;
