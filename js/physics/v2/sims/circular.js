/**
 * Sim Lab v2 — Circular Motion & Orbits (js/physics/v2/sims/circular.js)
 *
 * Uniform circular motion in the xy-plane, either at a chosen constant speed v
 * or as a circular gravity orbit set by μ = GM (v = √(μ/r)).  The orbit is a
 * point mass on a circle centred on the origin; the mathematics is exact:
 *
 *   θ(t) = θ₀ + ωt,  ω = v/r,  position = (r cos θ, r sin θ)
 *   velocity = v(−sin θ, cos θ)   (tangent, counter-clockwise)
 *   acceleration = −(v²/r)(cos θ, sin θ) = −μ/r² r̂  (toward the centre)
 *   period T = 2πr/v = 2π√(r³/μ),  speed-mode KE = ½mv²
 *   gravity orbit (m = 1 kg): KE = ½μ/r, PE = −μ/r, E = −μ/(2r)  (constant)
 *
 * The step just advances the clock; everything else is closed-form, so there
 * is no integration drift, and drags/slider changes restart the clock.
 *
 * Handle
 *  - body: dragged around the centre → sets radius r (from pointer distance)
 *    and starting angle θ₀ = values.angle (from pointer angle); view refits
 *    on release.
 */

import { G, drawArrow, drawPill, formatNumber } from '../sim-runtime.js?v=1.0.36';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;

const BODY_R = 0.42; // body radius (m) at the reference scale
const R_MIN = 1;
const R_MAX = 20;
const V_MIN = 0.5;
const V_MAX = 20;
const MU_MIN = 5;
const MU_MAX = 300;
const GHOST_DT = 0.5; // s between equal-time ghosts
const GHOST_CAP = 80; // most ghosts drawn at once
const TRAIL_SPAN = TAU * 1.3; // trail covers at most 1.3 turns

const FONT_TITLE = '700 12px Inter, system-ui, sans-serif';
const FONT_PILL = '700 11.5px Inter, system-ui, sans-serif';
const FONT_SMALL = '700 11px Inter, system-ui, sans-serif';
const FONT_HINT = '600 11.5px Inter, system-ui, sans-serif';
const FONT_CENTRE = '600 11px Inter, system-ui, sans-serif';
const CENTRE_PAD = 7;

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
function fitArrowLen(ox, oy, dx, dy, len, g, pad = 24) {
  let max = len;
  if (dx > 1e-6) max = Math.min(max, (g.w - pad - ox) / dx);
  if (dx < -1e-6) max = Math.min(max, (pad - ox) / dx);
  if (dy > 1e-6) max = Math.min(max, (g.h - pad - oy) / dy);
  if (dy < -1e-6) max = Math.min(max, (pad - oy) / dy);
  return Math.max(0, max);
}

export function createCircularSim() {
  return {
    id: 'circular',
    title: 'Circular Motion & Orbits',
    category: 'Fields & Orbits',
    hint: 'Drag the body around the centre to set the radius and starting angle, then press Play.',

    params: [
      { key: 'r', label: 'Orbit radius r', unit: 'm', min: R_MIN, max: R_MAX, step: 0.1, default: 6 },
      { key: 'v', label: 'Speed v', unit: 'm/s', min: V_MIN, max: V_MAX, step: 0.1, default: 5, when: (val) => !val.orbit },
      { key: 'mu', label: 'Central μ = GM', unit: 'm³/s²', min: MU_MIN, max: MU_MAX, step: 1, default: 90, when: (val) => Boolean(val.orbit) },
      { key: 'angle', label: 'Start angle θ₀', unit: '°', min: 0, max: 360, step: 1, default: 0 }
    ],

    overlays: [
      { key: 'orbit', label: 'Gravity orbit (μ = GM)', default: false },
      { key: 'velocity', label: 'Tangential velocity', default: true },
      { key: 'acceleration', label: 'Centripetal acceleration', default: true },
      { key: 'radius', label: 'Radius spoke', default: true },
      { key: 'trail', label: 'Orbit trail', default: true },
      { key: 'ghosts', label: 'Equal-time ghosts', default: true }
    ],

    presets: [
      { name: 'Uniform circular motion', values: { orbit: false, r: 6, v: 5, mu: 90, angle: 0 } },
      { name: 'Faster lap (v = 10 m/s)', values: { orbit: false, r: 6, v: 10, mu: 90, angle: 0 } },
      { name: 'Tight turn (r = 2 m)', values: { orbit: false, r: 2, v: 5, mu: 90, angle: 0 } },
      { name: 'Wide sweep (r = 12 m)', values: { orbit: false, r: 12, v: 5, mu: 90, angle: 0 } },
      { name: 'Gravity orbit (μ = 90)', values: { orbit: true, r: 6, v: 5, mu: 90, angle: 0 } },
      { name: 'Close orbit (r = 3 m)', values: { orbit: true, r: 3, v: 5, mu: 90, angle: 0 } },
      { name: 'High orbit (μ = 300, r = 12 m)', values: { orbit: true, r: 12, v: 5, mu: 300, angle: 0 } }
    ],

    graph: {
      window: 8,
      series: [
        { key: 'x', label: 'x', unit: 'm', color: 'accent' },
        { key: 'y', label: 'y', unit: 'm', color: 'accent2' },
        { key: 'v', label: 'v', unit: 'm/s', color: 'good' },
        { key: 'a', label: 'a_c', unit: 'm/s²', color: 'violet' }
      ]
    },

    init(ctx) {
      this.G = ctx?.G || G;
      this.values = {
        r: 6,
        v: 5,
        mu: 90,
        angle: 0,
        orbit: false,
        velocity: true,
        acceleration: true,
        radius: true,
        trail: true,
        ghosts: true
      };
      this.t = 0;
      this._view = { xMin: -7.44, xMax: 7.44, yMin: -7.44, yMax: 7.44 };
      this._pxScale = 80;
      this.reset();
    },

    onParamChange() {
      return true;
    },

    onOverlayChange(key) {
      // The orbit chip is the drive-mode switch; only it needs a restart.
      return key === 'orbit';
    },

    reset() {
      this.t = 0;
    },

    /* -------------------------------------------------------------- *
     * Physics (closed-form)
     * -------------------------------------------------------------- */

    _speed() {
      const { r, v, mu, orbit } = this.values;
      return orbit ? Math.sqrt(mu / r) : v;
    },

    _omega() {
      return this._speed() / this.values.r;
    },

    /** Starting angle θ₀ in radians (the persisted param is in degrees). */
    _startAngle() {
      return this.values.angle * (Math.PI / 180);
    },

    /** Current angle at time t (rad, unwrapped). */
    _theta() {
      return this._startAngle() + this._omega() * this.t;
    },

    _deg() {
      const raw = (this._theta() * DEG) % 360;
      return raw < 0 ? raw + 360 : raw;
    },

    /** Orbit-circle padding in world metres around radius r. */
    _pad(R) {
      return Math.max(1.05, 0.24 * R);
    },

    step(dt) {
      // Uniform circular motion is exact in time: just advance the clock.
      this.t += dt;
    },

    isFinished() {
      return false;
    },

    /* -------------------------------------------------------------- *
     * Interaction
     * -------------------------------------------------------------- */

    getHandles() {
      const R = this.values.r;
      const theta = this._theta();
      const bodyPx = clamp(BODY_R * (this._pxScale || 80), 10, 34);
      return [
        {
          id: 'body',
          x: R * Math.cos(theta),
          y: R * Math.sin(theta),
          r: Math.max(20, bodyPx + 8)
        }
      ];
    },

    dragHandle(id, point) {
      if (id !== 'body' || !point) return false;
      const dist = Math.hypot(point.x, point.y);
      const nextR = clamp(Math.round(dist * 10) / 10, R_MIN, R_MAX);
      // Start angle is a 1° parameter, so quantise the pointer angle to match.
      let nextAngle = this.values.angle;
      if (dist > 1e-6) {
        const deg = Math.atan2(point.y, point.x) * DEG;
        nextAngle = ((Math.round(deg) % 360) + 360) % 360;
      }
      const changed =
        Math.abs(nextR - this.values.r) > 1e-9 ||
        nextAngle !== this.values.angle ||
        this.t !== 0;
      this.values.r = nextR;
      this.values.angle = nextAngle;
      this.t = 0;
      return changed;
    },

    getView() {
      const R = this.values.r;
      const pad = this._pad(R);
      const v = this._view;
      v.xMin = -(R + pad);
      v.xMax = R + pad;
      v.yMin = -(R + pad);
      v.yMax = R + pad;
      return v;
    },

    /* -------------------------------------------------------------- *
     * Data
     * -------------------------------------------------------------- */

    _hint() {
      if (this.t >= 1e-9) return '';
      return 'drag the body to set radius & start angle · Play to run';
    },

    _status() {
      const t = formatNumber(this.t, 3);
      if (this.t < 1e-9) return { text: 'Ready · t = 0 s', tone: 'fg' };
      const deg = formatNumber(this._deg(), 3);
      const label = this.values.orbit ? 'Gravity orbit' : 'Circular motion';
      return { text: `${label} · θ = ${deg}° · t = ${t} s`, tone: 'fg' };
    },

    readouts() {
      const { r, mu, orbit } = this.values;
      const sp = this._speed();
      const omega = sp / r;
      const ac = (sp * sp) / r;
      const T = (TAU * r) / sp;
      const f = 1 / T;
      const theta = this._theta();
      const deg = ((theta * DEG) % 360 + 360) % 360;
      const x = r * Math.cos(theta);
      const y = r * Math.sin(theta);
      const ke = 0.5 * sp * sp; // m = 1 kg
      const pe = orbit ? -mu / r : 0;
      const E = ke + pe;

      return {
        values: [
          { key: 't', label: 'Time', value: this.t, unit: 's' },
          { key: 'theta', label: 'Angle θ', value: deg, unit: '°' },
          { key: 'omega', label: 'Angular speed ω', value: omega, unit: 'rad/s' },
          { key: 'v', label: 'Speed v', value: sp, unit: 'm/s' },
          { key: 'a', label: 'Centripetal a_c', value: ac, unit: 'm/s²' },
          { key: 'period', label: 'Period T', value: T, unit: 's' },
          { key: 'freq', label: 'Frequency f', value: f, unit: 'Hz' },
          { key: 'ke', label: 'Kinetic energy KE', value: ke, unit: 'J' },
          { key: 'pe', label: 'Potential energy PE', value: pe, unit: 'J' },
          { key: 'E', label: 'Total energy E', value: E, unit: 'J' }
        ],
        equations: this._equations(sp, omega, ac, T, f, deg, ke, pe, E),
        series: { x, y, v: sp, a: ac },
        energy: null,
        __debug: { energyDriftPct: 0 }
      };
    },

    _equations(sp, omega, ac, T, f, deg, ke, pe, E) {
      const { r, mu, orbit } = this.values;
      const t = this.t;
      const theta0 = ((this.values.angle % 360) + 360) % 360;
      const lines = [];

      if (orbit) {
        lines.push(
          `v = √(μ/r) = √(${fnum(mu)}/${fnum(r)}) = ${fnum(sp)} m/s  ·  T = 2π√(r³/μ) = ${fnum(T)} s  ·  f = ${fnum(f)} Hz`
        );
        lines.push(
          `ω = v/r = √(μ/r³) = ${fnum(omega)} rad/s  ·  a_c = μ/r² = v²/r = ${fnum(ac)} m/s²`
        );
        lines.push(
          `m = 1 kg: KE = ½v² = ½μ/r = ${fnum(ke)} J  ·  PE = −μ/r = ${fnum(pe)} J  ·  E = KE + PE = −μ/(2r) = ${fnum(E)} J`
        );
        lines.push(
          `θ = θ₀ + ωt = ${fnum(theta0)}° + (${fnum(omega)} rad/s)t → θ = ${fnum(deg)}° at t = ${fnum(t)} s  ·  E stays ${fnum(E)} J`
        );
        return lines;
      }

      lines.push(
        `v = 2πr/T → T = 2πr/v = 2π(${fnum(r)})/(${fnum(sp)}) = ${fnum(T)} s  ·  f = 1/T = ${fnum(f)} Hz`
      );
      lines.push(
        `ω = v/r = ${fnum(sp)}/${fnum(r)} = ${fnum(omega)} rad/s  ·  a_c = v²/r = ${fnum(ac)} m/s²  (toward the centre)`
      );
      lines.push(
        `θ = θ₀ + ωt = ${fnum(theta0)}° + (${fnum(omega)} rad/s)t → θ = ${fnum(deg)}° at t = ${fnum(t)} s`
      );
      lines.push(
        `KE = ½mv² = ${fnum(ke)} J (m = 1 kg)  ·  a_c ⊥ v, so the centripetal force does no work and v stays ${fnum(sp)} m/s`
      );
      return lines;
    },

    /* -------------------------------------------------------------- *
     * Rendering
     * -------------------------------------------------------------- */

    draw(g) {
      const { palette } = g;
      this._pxScale = g.scale;
      const R = this.values.r;
      const sp = this._speed();
      const omega = sp / R;
      const ac = (sp * sp) / R;
      const theta = this._theta();
      const ox = g.sx(0);
      const oy = g.sy(0);
      const rPx = R * g.scale;
      const bx = g.sx(R * Math.cos(theta));
      const by = g.sy(R * Math.sin(theta));
      const bodyPx = clamp(BODY_R * g.scale, 10, 34);
      const placed = [];
      const hud = this._hudRect(g);

      this._drawAxes(g, ox, oy, rPx);
      this._drawOrbitGuide(g, ox, oy, rPx);
      if (this.values.trail) this._drawTrail(g, ox, oy, R, theta);
      if (this.values.ghosts) this._drawGhosts(g, ox, oy, R, omega);

      // The spoke guide runs under the centre caption pill and body.
      if (this.values.radius) this._drawSpokeGuide(g, ox, oy, bx, by);
      this._drawCentre(g, ox, oy, placed, hud);

      // Reserve the radius pill before the vector pills so they steer clear.
      let spoke = null;
      if (this.values.radius) spoke = this._drawSpokeLine(g, ox, oy, bx, by, placed, hud);

      this._drawBody(g, bx, by, bodyPx);

      if (this.values.acceleration) {
        this._drawAccel(g, bx, by, theta, bodyPx, rPx, ac, placed, hud);
      }
      if (this.values.velocity) {
        this._drawVelocity(g, bx, by, theta, bodyPx, sp, placed, hud);
      }
      if (spoke) paintRect(g, spoke.text, spoke.rect, palette.accent, FONT_SMALL);

      this._drawStatus(g);
    },

    _hudRect(g) {
      const status = this._status();
      let width = pillWidth(g.ctx, status.text, FONT_TITLE);
      const hint = this._hint();
      if (hint) width = Math.max(width, pillWidth(g.ctx, hint, FONT_HINT));
      return { w: Math.min(g.w - 12, width + 22), h: hint ? 64 : 42 };
    },

    _drawAxes(g, ox, oy, rPx) {
      const { ctx, palette } = g;
      const reach = rPx + Math.max(26, rPx * 0.1);
      ctx.save();
      ctx.strokeStyle = palette.axis;
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(Math.max(10, ox - reach), oy);
      ctx.lineTo(Math.min(g.w - 10, ox + reach), oy);
      ctx.moveTo(ox, Math.max(10, oy - reach));
      ctx.lineTo(ox, Math.min(g.h - 10, oy + reach));
      ctx.stroke();
      ctx.restore();
    },

    _drawOrbitGuide(g, ox, oy, rPx) {
      const { ctx, palette } = g;
      ctx.save();
      ctx.strokeStyle = palette.axis;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(ox, oy, rPx, 0, TAU);
      ctx.stroke();
      ctx.restore();
    },

    _drawTrail(g, ox, oy, R, theta) {
      const { ctx, palette } = g;
      const start = Math.max(this._startAngle(), theta - TRAIL_SPAN);
      const sweep = theta - start;
      if (sweep < 1e-4) return;
      const N = 44;
      ctx.save();
      ctx.strokeStyle = palette.accent;
      ctx.lineCap = 'round';
      for (let i = 0; i < N; i += 1) {
        const a0 = start + (sweep * i) / N;
        const a1 = start + (sweep * (i + 1)) / N;
        const k = (i + 1) / N;
        ctx.globalAlpha = 0.05 + 0.55 * k * k;
        ctx.lineWidth = 1 + 2.1 * k;
        ctx.beginPath();
        ctx.moveTo(g.sx(R * Math.cos(a0)), g.sy(R * Math.sin(a0)));
        ctx.lineTo(g.sx(R * Math.cos(a1)), g.sy(R * Math.sin(a1)));
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawGhosts(g, ox, oy, R, omega) {
      const total = Math.floor((this.t - 1e-9) / GHOST_DT);
      if (total <= 0) return;
      const first = Math.max(0, total - GHOST_CAP);
      const { ctx, palette } = g;
      ctx.save();
      ctx.strokeStyle = palette.violet;
      ctx.fillStyle = palette.violet;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.28;
      for (let k = first; k < total; k += 1) {
        const th = this._startAngle() + omega * k * GHOST_DT;
        const px = g.sx(R * Math.cos(th));
        const py = g.sy(R * Math.sin(th));
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.stroke();
        ctx.globalAlpha = 0.28;
      }
      ctx.restore();
    },

    _centreLabel() {
      const { orbit, mu } = this.values;
      return orbit ? `central mass μ = ${fnum(mu)} m³/s²` : 'centre of orbit';
    },

    _drawCentre(g, ox, oy, placed, hud) {
      const { ctx, palette } = g;
      ctx.save();
      ctx.fillStyle = palette.accent2;
      ctx.globalAlpha = 0.1;
      ctx.beginPath();
      ctx.arc(ox, oy, 26, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.arc(ox, oy, 15, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(ox, oy, 8.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = palette.fg;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(ox - 2.2, oy - 2.2, 2.4, 0, TAU);
      ctx.fill();
      ctx.restore();

      // A backed caption stays legible where the axes, spoke or guide cross it.
      const text = this._centreLabel();
      const width = pillWidth(ctx, text, FONT_CENTRE, CENTRE_PAD);
      const height = 18;
      const rect = clampRect(
        { left: ox - width / 2, top: oy + 19, width, height },
        g,
        hud
      );
      placed.push(rect);
      paintRect(g, text, rect, palette.muted, FONT_CENTRE, CENTRE_PAD);
    },

    _drawSpokeGuide(g, ox, oy, bx, by) {
      const { ctx, palette } = g;
      ctx.save();
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();
    },

    _drawSpokeLine(g, ox, oy, bx, by, placed, hud) {
      const { palette } = g;
      const mx = (ox + bx) / 2;
      const my = (oy + by) / 2;
      const dx = bx - ox;
      const dy = by - oy;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * 19;
      const ny = (dx / len) * 19;
      const text = `r = ${fnum(this.values.r)} m`;
      const rect = placeCentered(g, text, mx + nx, my + ny, placed, {
        color: palette.accent,
        font: FONT_SMALL,
        height: 17,
        hud,
        reserve: true
      });
      return { text, rect };
    },

    _drawBody(g, bx, by, bodyPx) {
      const { ctx, palette } = g;
      ctx.save();
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = 0.15;
      ctx.beginPath();
      ctx.arc(bx, by, bodyPx * 1.75, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(bx, by, bodyPx, 0, TAU);
      ctx.fill();
      ctx.fillStyle = palette.bg;
      ctx.globalAlpha = 0.32;
      ctx.beginPath();
      ctx.arc(bx - bodyPx * 0.26, by - bodyPx * 0.26, bodyPx * 0.3, 0, TAU);
      ctx.fill();
      // Handle rings (the grab target is larger than the painted body).
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, bodyPx + 7, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(bx, by, bodyPx + 11, 0, TAU);
      ctx.stroke();
      ctx.restore();
    },

    _drawVelocity(g, bx, by, theta, bodyPx, sp, placed, hud) {
      const { ctx, palette } = g;
      if (sp < 1e-9) return;
      // Tangent, counter-clockwise. World y is up; screen y is down.
      const dx = -Math.sin(theta);
      const dy = -Math.cos(theta);
      const base = bodyPx * 0.8;
      const ox = bx + dx * base;
      const oy = by + dy * base;
      let len = clamp(18 + sp * 6, 24, 86);
      len = fitArrowLen(ox, oy, dx, dy, len, g, 26);
      if (len < 12) return;
      drawArrow(ctx, ox, oy, ox + dx * len, oy + dy * len, palette.good, 2.6, 9);
      placeTip(g, `v = ${fnum(sp)} m/s`, ox + dx * len, oy + dy * len, dx, dy, placed, {
        color: palette.good,
        font: FONT_SMALL,
        height: 17,
        hud
      });
    },

    _drawAccel(g, bx, by, theta, bodyPx, rPx, ac, placed, hud) {
      const { ctx, palette } = g;
      // Toward the origin: world (−cos θ, −sin θ) → screen (−cos θ, +sin θ).
      const dx = -Math.cos(theta);
      const dy = Math.sin(theta);
      const base = bodyPx * 0.8;
      const ox = bx + dx * base;
      const oy = by + dy * base;
      const room = Math.max(14, rPx - base - 12);
      let len = Math.min(clamp(20 + ac * 6, 22, 84), room);
      len = fitArrowLen(ox, oy, dx, dy, len, g, 26);
      if (len < 11) return;
      drawArrow(ctx, ox, oy, ox + dx * len, oy + dy * len, palette.violet, 2.6, 9);
      placeTip(g, `a_c = ${fnum(ac)} m/s²`, ox + dx * len, oy + dy * len, dx, dy, placed, {
        color: palette.violet,
        font: FONT_SMALL,
        height: 17,
        hud
      });
    },

    _drawStatus(g) {
      const { ctx, palette } = g;
      const status = this._status();
      const color = status.tone === 'good' ? palette.good : status.tone === 'warn' ? palette.accent2 : palette.fg;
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

    destroy() {
      // Closed-form motion keeps no buffers; nothing to release.
    }
  };
}

export default createCircularSim;
