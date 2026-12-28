/**
 * Sim Lab v2 — Atwood Machine / Pulley on an Incline (js/physics/v2/sims/atwood.js)
 *
 * Sign conventions
 *  - s is the along-slope coordinate of m₁ in metres from the ramp foot.
 *    m₁'s block is centred half a block-height above the slope at s.
 *  - v = ds/dt and a are signed along +s (up-slope positive).
 *  - The rope runs from m₁ over the pulley down to m₂, so m₂ descends 1:1 as s
 *    grows: its centre height is h₂(s) = HANG_BASE − s.
 *
 * Model (g = G = 9.8 m/s²)
 *  - N = m₁·g·cosθ,  drive = m₂·g − m₁·g·sinθ,  friction limit = μ·N
 *  - At rest: held when |drive| ≤ μ·N (static friction = −drive); otherwise
 *    kinetic friction μ·N opposes the drive, and while sliding it opposes v.
 *  - a = (drive + friction)/(m₁ + m₂),  T = m₂·(g − a)  (m₂·g when at rest).
 *  - Every 1/120 s step uses exact constant-acceleration formulas, split at
 *    v = 0 and bisected to the end stops: m₂ touches the ground at s = 2.60 m;
 *    the lower stop is m₂ reaching the pulley or m₁ reaching the ramp foot.
 *  - Energy ledger: KE + PE + loss (friction heat + stop) = E₀, with heights
 *    measured from the ground (y = 0) and m₂ at its centre height h₂(s).
 *
 * Handles
 *  - m₁ block: drag along the slope to set the start position s₀ (0.05 m snap).
 *  - m₂ mass: drag up/down to set the same start position via h₂ = 2.96 − s₀.
 *  - Ramp top corner: drag around the foot to tilt the ramp (θ 0–70°, 1° snap).
 */

import { G, drawArrow, drawPill, formatNumber } from '../sim-runtime.js?v=1.0.36';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const DEG = Math.PI / 180;

const L = 4.2; // ramp length (m)
const M1_W = 0.82;
const M1_H = 0.55;
const M2_W = 0.72;
const M2_H = 0.72;
const S_MIN = M1_W / 2; // 0.41 m — block's own lower stop on the ramp
const S0_MIN = 0.5;
const S0_MAX = 2.55;
const S0_DEFAULT = 1.15;
const HANG_BASE = 2.96; // h₂ = HANG_BASE − s
const H2_FLOOR = M2_H / 2; // m₂ centre height when resting on the ground
const S_GROUND = HANG_BASE - H2_FLOOR; // 2.60 m — m₂ touches the ground
const PULLEY_R = 0.24;
const PULLEY_DX = 0.42;
const PULLEY_LIFT = 0.55;
const PULLEY_MIN_Y = 3.2;
const POLE_GAP = 0.62; // gap between m₂'s right edge and the support post
const THETA_MIN = 0;
const THETA_MAX = 70;
const V_EPS = 0.02;
const TRAIL_DT = 0.1;
const TRAIL_CAP = 400;
const FORCE_SPAN = 1.9; // longest force arrow in metres
const FORCE_MIN = 0.45;

const FONT_TITLE = '700 12px Inter, system-ui, sans-serif';
const FONT_PILL = '700 11.5px Inter, system-ui, sans-serif';
const FONT_SMALL = '700 11px Inter, system-ui, sans-serif';
const FONT_MUTED = '600 11px Inter, system-ui, sans-serif';
const FONT_HINT = '600 11.5px Inter, system-ui, sans-serif';
const FONT_MASS = '700 11.5px Inter, system-ui, sans-serif';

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

export function createAtwoodSim() {
  return {
    id: 'atwood',
    title: 'Atwood Machine',
    category: 'Mechanics',
    hint: 'Drag m₁, m₂, or the ramp corner to set up the system, then press Play.',

    params: [
      { key: 'm1', label: 'Mass on incline m₁', unit: 'kg', min: 0.2, max: 20, step: 0.1, default: 2 },
      { key: 'm2', label: 'Hanging mass m₂', unit: 'kg', min: 0.2, max: 20, step: 0.1, default: 2.4 },
      { key: 'theta', label: 'Incline angle θ', unit: '°', min: THETA_MIN, max: THETA_MAX, step: 1, default: 40 },
      { key: 'mu', label: 'Friction μ', unit: '', min: 0, max: 0.9, step: 0.01, default: 0.3 },
      { key: 's0', label: 'Start position s₀', unit: 'm', min: S0_MIN, max: S0_MAX, step: 0.05, default: S0_DEFAULT }
    ],

    overlays: [
      { key: 'forces', label: 'Free-body forces', default: true },
      { key: 'vectors', label: 'Velocity & acceleration', default: true },
      { key: 'trail', label: 'Equal-time trail', default: true },
      { key: 'markers', label: 'Ramp guides & heights', default: true }
    ],

    presets: [
      { name: 'Classic setup', values: { m1: 2, m2: 2.4, theta: 40, mu: 0.3, s0: 1.15 } },
      { name: 'Held by friction', values: { m1: 4, m2: 2.6, theta: 30, mu: 0.4, s0: 1.15 } },
      { name: 'm₁ slides down', values: { m1: 6, m2: 1, theta: 25, mu: 0.2, s0: 2.2 } },
      { name: 'Frictionless', values: { m1: 3, m2: 3, theta: 35, mu: 0, s0: 1.15 } },
      { name: 'Heavy hanging mass', values: { m1: 1, m2: 12, theta: 50, mu: 0.25, s0: 1.0 } },
      { name: 'Flat track (θ = 0°)', values: { m1: 3, m2: 1.5, theta: 0, mu: 0.2, s0: 1.15 } }
    ],

    graph: {
      window: 6,
      series: [
        { key: 's', label: 's', unit: 'm', color: 'good' },
        { key: 'v', label: 'v', unit: 'm/s', color: 'accent' },
        { key: 'a', label: 'a', unit: 'm/s²', color: 'accent2' }
      ]
    },

    init(ctx) {
      this.G = ctx?.G || G;
      this.values = {
        m1: 2,
        m2: 2.4,
        theta: 40,
        mu: 0.3,
        s0: S0_DEFAULT,
        forces: true,
        vectors: true,
        trail: true,
        markers: true
      };
      this._aspect = 1.3;
      this._view = { xMin: -0.95, xMax: 5.36, yMin: -0.9, yMax: 3.85 };
      this._trailS = new Float64Array(TRAIL_CAP);
      this._trailT = new Float64Array(TRAIL_CAP);
      this.reset();
    },

    /** Exact initial state. `keepView` holds the frame still under a drag. */
    reset(keepView = false) {
      this._resetGeom();
      const { m1, m2, s0 } = this.values;
      this.s = s0;
      this.v = 0;
      this.t = 0;
      this.outcome = null;
      this.dissipated = 0;
      this._e0 = m1 * this.G * s0 * this.sin + m2 * this.G * (HANG_BASE - s0);

      this.trailN = 1;
      this._trailS[0] = s0;
      this._trailT[0] = 0;
      this._trailMark = 0;

      this._sync();
      if (this.held) this.outcome = 'held';
      if (!keepView) this.getView();
    },

    onParamChange() {
      return true;
    },

    /** Ramp, pulley and stop geometry for the current inclination. */
    _resetGeom() {
      const th = this.values.theta * DEG;
      this.th = th;
      this.sin = Math.sin(th);
      this.cos = Math.cos(th);
      this.pulley = {
        x: L * this.cos + PULLEY_DX,
        y: Math.max(L * this.sin + PULLEY_LIFT, PULLEY_MIN_Y)
      };
      this.hangX = this.pulley.x + PULLEY_R;
      this.poleX = this.pulley.x + PULLEY_R + M2_W / 2 + POLE_GAP;
      this.h2Max = this.pulley.y - PULLEY_R - 0.12 - M2_H / 2;
      const pulleyStop = HANG_BASE - this.h2Max;
      this.sLow = Math.max(S_MIN, pulleyStop);
      this.sLowKind = pulleyStop > S_MIN + 1e-9 ? 'pulley' : 'bottom';
      this.sHigh = S_GROUND;
    },

    /* -------------------------------------------------------------- *
     * Physics
     * -------------------------------------------------------------- */

    /** Forces and acceleration at along-slope velocity v (signed, up +). */
    _forces(v) {
      const { m1, m2, mu } = this.values;
      const N = Math.max(0, m1 * this.G * this.cos);
      const drive = m2 * this.G - m1 * this.G * this.sin;
      const limit = mu * N;
      const total = m1 + m2;
      if (Math.abs(v) < V_EPS) {
        if (Math.abs(drive) <= limit + 1e-9) {
          return { N, drive, limit, friction: -drive, a: 0, staticHold: true };
        }
        const dir = Math.sign(drive) || 1;
        const friction = -dir * limit;
        const a = (drive + friction) / total;
        if (a * drive <= 0) {
          return { N, drive, limit, friction: -drive, a: 0, staticHold: true };
        }
        return { N, drive, limit, friction, a, staticHold: false };
      }
      const friction = -Math.sign(v) * limit;
      return { N, drive, limit, friction, a: (drive + friction) / total, staticHold: false };
    },

    _sync() {
      const f = this._forces(this.v);
      const { m2 } = this.values;
      this.N = f.N;
      this.drive = f.drive;
      this.limit = f.limit;
      this.held = f.staticHold;
      if (this.outcome) {
        this.a = 0;
        this.friction =
          Math.abs(f.drive) <= f.limit + 1e-9 ? -f.drive : -(Math.sign(f.drive) || 1) * f.limit;
        this.tension = m2 * this.G;
      } else {
        this.a = f.a;
        this.friction = f.friction;
        this.tension = Math.max(0, m2 * (this.G - f.a));
      }
    },

    step(dt) {
      if (this.outcome) return;
      let remain = dt;
      let guard = 0;

      while (remain > 1e-12 && guard < 4) {
        guard += 1;
        const f = this._forces(this.v);
        if (f.staticHold) {
          this.v = 0;
          this.outcome = 'held';
          break;
        }
        const a = f.a;
        const v0 = this.v;
        const s0 = this.s;
        const chunk = remain;

        // Shorten the chunk if the system comes to rest (v = 0) inside it.
        let seg = chunk;
        if (v0 !== 0 && v0 * (v0 + a * chunk) < 0) {
          const tZero = -v0 / a;
          if (tZero > 1e-12 && tZero < seg) seg = tZero;
        }

        const ds = v0 * seg + 0.5 * a * seg * seg;
        const sEnd = s0 + ds;
        const hitLow = sEnd <= this.sLow + 1e-12;
        const hitHigh = sEnd >= this.sHigh - 1e-12;

        if (hitLow || hitHigh) {
          const target = hitLow ? this.sLow : this.sHigh;
          let lo = 0;
          let hi = seg;
          for (let i = 0; i < 44; i += 1) {
            const mid = (lo + hi) / 2;
            const sm = s0 + v0 * mid + 0.5 * a * mid * mid;
            if (hitLow ? sm <= target : sm >= target) hi = mid;
            else lo = mid;
          }
          const tau = (lo + hi) / 2;
          const dsHit = target - s0;
          this.dissipated += Math.max(0, -f.friction * dsHit);
          this.s = target;
          this.v = 0;
          this.t += tau;
          this.outcome = hitLow ? this.sLowKind : 'ground';
          remain = 0;
          break;
        }

        this.dissipated += Math.max(0, -f.friction * ds);
        this.s = sEnd;
        this.v = v0 + a * seg;
        this.t += seg;
        remain = chunk - seg;
        if (seg < chunk - 1e-12) this.v = 0;
      }

      this._sync();
      this._pushTrail(Boolean(this.outcome));
    },

    _pushTrail(force) {
      const last = this.trailN - 1;
      if (!force && Math.abs(this.s - this._trailS[last]) < 1e-5) return;
      if (!force && this.t - this._trailMark < TRAIL_DT) return;
      if (this.trailN >= TRAIL_CAP) return;
      this._trailS[this.trailN] = this.s;
      this._trailT[this.trailN] = this.t;
      this.trailN += 1;
      this._trailMark = this.t;
    },

    isFinished() {
      return this.outcome !== null;
    },

    /* -------------------------------------------------------------- *
     * Data
     * -------------------------------------------------------------- */

    _hint() {
      if (this.t >= 1e-9) return '';
      return this.outcome === 'held'
        ? 'held by static friction · raise m₂, steepen θ, or lower μ'
        : 'drag m₁, m₂, or the ramp corner · Play to run';
    },

    _status() {
      if (this.outcome === 'held') {
        if (this.t < 1e-9) return { text: 'Held by static friction', tone: 'warn' };
        return { text: `Stopped by friction · t = ${formatNumber(this.t, 3)} s`, tone: 'warn' };
      }
      if (this.outcome === 'ground') {
        return { text: `m₂ reached the ground · t = ${formatNumber(this.t, 3)} s`, tone: 'good' };
      }
      if (this.outcome === 'pulley') {
        return { text: `m₂ reached the pulley · t = ${formatNumber(this.t, 3)} s`, tone: 'good' };
      }
      if (this.outcome === 'bottom') {
        return { text: `m₁ reached the ramp foot · t = ${formatNumber(this.t, 3)} s`, tone: 'good' };
      }
      if (this.t < 1e-9) return { text: 'Ready · t = 0 s', tone: 'fg' };
      const dir = this.v >= 0 ? 'm₁ up-slope · m₂ falling' : 'm₁ down-slope · m₂ rising';
      return { text: `${dir} · t = ${formatNumber(this.t, 3)} s`, tone: 'fg' };
    },

    readouts() {
      const { m1, m2 } = this.values;
      const speed = Math.abs(this.v);
      const h2 = HANG_BASE - this.s;
      const ke = 0.5 * (m1 + m2) * speed * speed;
      const pe = m1 * this.G * this.s * this.sin + m2 * this.G * h2;
      const avail = this._e0;
      const loss = Math.max(0, avail - (ke + pe));
      const drift = (Math.abs(ke + pe + loss - avail) / Math.max(1, Math.abs(avail))) * 100;

      const mgSin = m1 * this.G * this.sin;
      const equations = [
        `N = m₁·g·cos θ = ${fnum(this.N)} N   ·   m₁·g·sin θ = ${fnum(mgSin)} N`,
        `drive = m₂·g − m₁·g·sin θ = ${fnum(this.drive)} N`,
        `μ·N = ${fnum(this.limit)} N   ·   m₁ + m₂ = ${fnum(m1 + m2)} kg`
      ];
      if (this.outcome === 'held') {
        const within = Math.abs(this.drive) <= this.limit + 1e-9;
        const head = within
          ? `|drive| ≤ μ·N → static friction holds, a = 0, T = m₂·g = ${fnum(this.tension)} N`
          : 'kinetic friction exceeds the drive → held, a = 0';
        equations.push(this.t < 1e-9 ? head : `stopped by friction at s = ${fnum(this.s)} m → a = 0`);
      } else if (this.outcome === 'ground') {
        equations.push(`m₂ reached the ground in t = ${fnum(this.t)} s at s = ${fnum(this.s)} m`);
      } else if (this.outcome === 'pulley') {
        equations.push(`m₂ reached the pulley in t = ${fnum(this.t)} s at s = ${fnum(this.s)} m`);
      } else if (this.outcome === 'bottom') {
        equations.push(`m₁ reached the ramp foot in t = ${fnum(this.t)} s at s = ${fnum(this.s)} m`);
      } else {
        equations.push(
          `a = (drive + f)/(m₁ + m₂) = ${fnum(this.a)} m/s²  ·  T = m₂(g − a) = ${fnum(this.tension)} N`
        );
      }

      return {
        values: [
          { key: 't', label: 'Time', value: this.t, unit: 's' },
          { key: 's', label: 'm₁ position s', value: this.s, unit: 'm' },
          { key: 'v', label: 'Velocity v (up-slope +)', value: this.v, unit: 'm/s' },
          { key: 'a', label: 'Acceleration a (up +)', value: this.a, unit: 'm/s²' },
          { key: 'T', label: 'Tension T', value: this.tension, unit: 'N' },
          { key: 'N', label: 'Normal force N', value: this.N, unit: 'N' },
          { key: 'f', label: 'Friction force f', value: Math.abs(this.friction), unit: 'N' },
          { key: 'h2', label: 'm₂ height', value: h2, unit: 'm' }
        ],
        equations,
        series: { s: this.s, v: this.v, a: this.a },
        energy: { ke, pe, loss, total: ke + pe + loss },
        __debug: { energyDriftPct: drift }
      };
    },

    /** Frame around the wedge, support post, pulley and hanging mass. */
    getView() {
      const th = this.values.theta * DEG;
      const cos = Math.cos(th);
      const sin = Math.sin(th);
      const py = Math.max(L * sin + PULLEY_LIFT, PULLEY_MIN_Y);
      const px = L * cos + PULLEY_DX;
      const poleX = px + PULLEY_R + M2_W / 2 + POLE_GAP;
      let xMin = -0.95;
      let xMax = Math.max(L * cos, poleX) + 0.5;
      const yMin = -0.9;
      const yMax = py + 0.6;
      const ySpan = yMax - yMin;
      const aspect = clamp(this._aspect || 1.3, 0.55, 3.2);
      const minWidth = ySpan * aspect;
      if (xMax - xMin < minWidth) {
        const center = (xMin + xMax) / 2;
        xMin = center - minWidth / 2;
        xMax = center + minWidth / 2;
      }
      this._view = { xMin, xMax, yMin, yMax };
      return this._view;
    },

    _blockCenter() {
      return {
        x: this.s * this.cos - (M1_H / 2) * this.sin,
        y: this.s * this.sin + (M1_H / 2) * this.cos
      };
    },

    getHandles() {
      const center = this._blockCenter();
      return [
        { id: 'm1', x: center.x, y: center.y, r: 22 },
        { id: 'm2', x: this.hangX, y: HANG_BASE - this.values.s0, r: 24 },
        { id: 'tip', x: L * this.cos, y: L * this.sin, r: 18 }
      ];
    },

    dragHandle(id, point) {
      if (!point) return false;

      if (id === 'm1' || id === 'm2') {
        let along;
        if (id === 'm1') {
          along =
            (point.x + this.sin * (M1_H / 2)) * this.cos +
            (point.y - this.cos * (M1_H / 2)) * this.sin;
        } else {
          along = HANG_BASE - point.y;
        }
        const snapped = Number(clamp(Math.round(along / 0.05) * 0.05, S0_MIN, S0_MAX).toFixed(2));
        if (Math.abs(snapped - this.values.s0) < 1e-9) return false;
        this.values.s0 = snapped;
        this.reset(true);
        return true;
      }

      if (id === 'tip') {
        if (Math.hypot(point.x, point.y) < 0.3) return false;
        const next = clamp(Math.round(Math.atan2(point.y, point.x) / DEG), THETA_MIN, THETA_MAX);
        if (Math.abs(next - this.values.theta) < 1e-9) return false;
        this.values.theta = next;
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
      const placed = [];
      const hud = this._hudRect(g);
      const h2 = HANG_BASE - this.s;
      const block = this._blockCenter();
      const geom = {
        px1: g.sx(block.x),
        py1: g.sy(block.y),
        px2: g.sx(this.hangX),
        py2: g.sy(h2),
        hangX: this.hangX,
        h2
      };

      this._drawRig(g, placed);

      // Reserve the mass labels first so force/vector pills steer clear of them.
      const m1Text = `m₁ = ${fnum(this.values.m1)} kg`;
      const m2Text = `m₂ = ${fnum(this.values.m2)} kg`;
      const nx = -this.sin;
      const ny = -this.cos;
      const inset = (M1_H / 2) * g.scale + 16;
      const m1Rect = placeCentered(g, m1Text, geom.px1 - nx * inset, geom.py1 - ny * inset, placed, {
        color: palette.accent,
        font: FONT_SMALL,
        height: 17,
        hud,
        reserve: true
      });
      const m2Rect = placeCentered(g, m2Text, geom.px2, geom.py2 + (M2_H / 2) * g.scale + 16, placed, {
        color: palette.accent2,
        font: FONT_SMALL,
        height: 17,
        hud,
        reserve: true
      });

      if (this.values.trail) this._drawTrail(g);
      if (this.values.vectors) this._drawVectors(g, geom, placed, hud);
      this._drawBlocks(g, geom);
      if (this.values.forces) this._drawForces(g, geom, placed, hud);

      paintRect(g, m1Text, m1Rect, palette.accent, FONT_SMALL);
      paintRect(g, m2Text, m2Rect, palette.accent2, FONT_SMALL);

      // Handle rings: m₁ grip, m₂ grip, tilt ring on the ramp's top corner.
      this._ring(ctx, palette, geom.px1, geom.py1, 9, palette.accent);
      this._ring(ctx, palette, geom.px2, geom.py2, 10, palette.accent2);
      this._ring(ctx, palette, g.sx(L * this.cos), g.sy(L * this.sin), 8, palette.fg);

      this._drawStatus(g);
    },

    _hudRect(g) {
      const status = this._status();
      let width = pillWidth(g.ctx, status.text, FONT_TITLE);
      const hint = this._hint();
      if (hint) width = Math.max(width, pillWidth(g.ctx, hint, FONT_HINT));
      return { w: Math.min(g.w - 12, width + 22), h: hint ? 64 : 42 };
    },

    _roundRectPath(ctx, x, y, w, h, r) {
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
    },

    _drawRig(g, placed) {
      const { ctx, palette } = g;
      const th = this.th;
      const cos = this.cos;
      const sin = this.sin;
      const scale = g.scale;
      const Ax = g.sx(0);
      const Ay = g.sy(0);
      const Bx = g.sx(L * cos);
      const Cx = Bx;
      const Cy = g.sy(L * sin);
      const P = this.pulley;
      const px = g.sx(P.x);
      const py = g.sy(P.y);
      const poleSX = g.sx(this.poleX);
      const rr = PULLEY_R * scale;
      const guide = this.values.markers;
      const h2 = HANG_BASE - this.s;

      ctx.save();
      // Wedge body.
      ctx.beginPath();
      ctx.moveTo(Ax, Ay);
      ctx.lineTo(Bx, Ay);
      ctx.lineTo(Cx, Cy);
      ctx.closePath();
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = palette.isDark ? 0.13 : 0.09;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Ground line and hatching across the whole stage.
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(6, Ay);
      ctx.lineTo(g.w - 6, Ay);
      ctx.stroke();
      ctx.strokeStyle = palette.muted;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const step = Math.max(18, 0.42 * scale);
      for (let x = 12; x < g.w - 6; x += step) {
        ctx.moveTo(x, Ay);
        ctx.lineTo(x - 7, Ay + 8);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Wedge edges: vertical back edge and the thick slope surface.
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(Bx, Ay);
      ctx.lineTo(Cx, Cy);
      ctx.stroke();
      if (th > 0.001) {
        ctx.strokeStyle = palette.fg;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(Ax, Ay);
        ctx.lineTo(Cx, Cy);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Support post with base plate, bracket arm and pulley wheel.
      ctx.strokeStyle = palette.muted;
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(poleSX, Ay);
      ctx.lineTo(poleSX, py);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(poleSX, py);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(poleSX - 0.24 * scale, Ay);
      ctx.lineTo(poleSX + 0.24 * scale, Ay);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px, py, rr, 0, Math.PI * 2);
      ctx.fillStyle = palette.panel;
      ctx.fill();
      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const spin = this.s / PULLEY_R;
      for (let k = 0; k < 3; k += 1) {
        const a = spin + (k * Math.PI) / 3;
        const dx = Math.cos(a) * rr * 0.72;
        const dy = Math.sin(a) * rr * 0.72;
        ctx.moveTo(px - dx, py - dy);
        ctx.lineTo(px + dx, py + dy);
      }
      ctx.stroke();
      ctx.strokeStyle = palette.accent2;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = palette.accent2;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2.2, rr * 0.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.muted;
      ctx.beginPath();
      ctx.arc(poleSX, py, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Rope: block attach → rim tangent, over the wheel, down to m₂.
      const block = this._blockCenter();
      const attachX = g.sx(block.x + cos * (M1_W / 2));
      const attachY = g.sy(block.y + sin * (M1_W / 2));
      const ropeR = rr + 1.4;
      ctx.strokeStyle = palette.fg;
      ctx.globalAlpha = palette.isDark ? 0.78 : 0.7;
      ctx.lineWidth = 1.7;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(attachX, attachY);
      ctx.lineTo(g.sx(P.x - PULLEY_R * cos), g.sy(P.y - PULLEY_R * sin));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, ropeR, Math.PI - th, Math.PI * 2, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px + ropeR, py);
      ctx.lineTo(g.sx(this.hangX), g.sy(h2 + M2_H / 2));
      ctx.stroke();
      ctx.restore();

      if (!guide) return;

      // Angle arc + θ pill at the ramp foot.
      if (th > 0.02) {
        const arcR = clamp(0.85 * scale, 28, 54);
        ctx.save();
        ctx.strokeStyle = palette.accent2;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(Ax, Ay, arcR, -th, 0, false);
        ctx.stroke();
        ctx.restore();
        const mid = th / 2;
        placeCentered(
          g,
          `θ = ${formatNumber(this.values.theta, 3)}°`,
          Ax + Math.cos(mid) * (arcR + 26),
          Ay - Math.sin(mid) * (arcR + 26),
          placed,
          { color: palette.accent2, font: FONT_PILL, height: 18 }
        );
      }

      // Ramp length, tucked inside the wedge below the slope midpoint.
      const wedgeDepth = Ay - Cy;
      if (wedgeDepth > 46) {
        const mx = (Ax + Cx) / 2;
        const my = (Ay + Cy) / 2;
        const bx = (Ax + Bx) / 2;
        placeCentered(
          g,
          `L = ${formatNumber(L, 3)} m`,
          mx + 0.45 * (bx - mx),
          my + 0.45 * (Ay - my),
          placed,
          { color: palette.muted, font: FONT_MUTED, height: 17 }
        );
      }

      // m₂ height guide between the wedge and the hanging mass.
      const gx = g.sx(L * cos + PULLEY_DX + PULLEY_R - M2_W / 2 - 0.22);
      const topY = g.sy(h2 - M2_H / 2);
      if (Ay - topY > 16) {
        ctx.save();
        ctx.strokeStyle = palette.muted;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(gx, Ay - 1);
        ctx.lineTo(gx, topY + 1);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(gx - 5, topY);
        ctx.lineTo(gx + 5, topY);
        ctx.moveTo(gx - 5, Ay - 6);
        ctx.lineTo(gx + 5, Ay - 6);
        ctx.stroke();
        ctx.restore();
        placeCentered(g, `h₂ = ${formatNumber(h2, 3)} m`, gx + 2, (topY + Ay) / 2, placed, {
          color: palette.muted,
          font: FONT_MUTED,
          height: 17
        });
      }
    },

    _drawTrail(g) {
      const { ctx, palette } = g;
      const n = this.trailN;
      const cos = this.cos;
      const sin = this.sin;
      if (n <= 1) return;
      const startX = g.sx(this._trailS[0] * cos);
      const startY = g.sy(this._trailS[0] * sin);
      const curX = g.sx(this._trailS[n - 1] * cos);
      const curY = g.sy(this._trailS[n - 1] * sin);

      if (Math.hypot(curX - startX, curY - startY) > 2) {
        ctx.save();
        ctx.strokeStyle = palette.accent;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(curX, curY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = palette.accent;
      for (let i = 0; i < n; i += 1) {
        const x = g.sx(this._trailS[i] * cos);
        const y = g.sy(this._trailS[i] * sin);
        ctx.globalAlpha = i === 0 ? 0.95 : 0.78;
        ctx.beginPath();
        ctx.arc(x, y, i === 0 ? 2.8 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = palette.accent2;
      const beadX = g.sx(this.hangX + M2_W / 2 + 0.05);
      for (let i = 0; i < n; i += 1) {
        const y = g.sy(HANG_BASE - this._trailS[i]);
        ctx.globalAlpha = i === 0 ? 0.95 : 0.78;
        ctx.beginPath();
        ctx.arc(beadX, y, i === 0 ? 2.6 : 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    _drawBlocks(g, geom) {
      const { ctx, palette, scale } = g;
      const w1 = M1_W * scale;
      const h1 = M1_H * scale;
      ctx.save();
      ctx.translate(geom.px1, geom.py1);
      ctx.rotate(-this.th);
      this._roundRectPath(ctx, -w1 / 2, -h1 / 2, w1, h1, Math.min(7, w1 * 0.12));
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = palette.isDark ? 0.26 : 0.16;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const w2 = M2_W * scale;
      const h2 = M2_H * scale;
      ctx.save();
      this._roundRectPath(ctx, geom.px2 - w2 / 2, geom.py2 - h2 / 2, w2, h2, Math.min(8, w2 * 0.14));
      ctx.fillStyle = palette.accent2;
      ctx.globalAlpha = palette.isDark ? 0.24 : 0.15;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = palette.accent2;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    },

    _drawForces(g, geom, placed, hud) {
      const { ctx, palette, scale } = g;
      const { m1, m2 } = this.values;
      const gg = this.G;
      const ref = Math.max(m1 * gg, m2 * gg, 1e-6);
      const ux = this.cos;
      const uy = -this.sin;
      const nx = -this.sin;
      const ny = -this.cos;
      const bottomY = g.sy((this._view.yMin || -0.9) + 0.12);
      const pxLen = (mag) => (mag < 0.05 ? 0 : Math.max(FORCE_MIN, (mag / ref) * FORCE_SPAN) * scale);
      const opts = { font: FONT_SMALL, height: 17, hud };
      const downArrow = (ox, oy, mag, label) => {
        let len = pxLen(mag);
        if (len < 1) return;
        len = Math.min(len, Math.max(0.35 * scale, bottomY - oy));
        drawArrow(ctx, ox, oy, ox, oy + len, palette.violet, 2.4, 9);
        placeTip(g, label, ox, oy + len, 0, 1, placed, { ...opts, color: palette.violet });
      };
      const dirArrow = (ox, oy, dx, dy, mag, color, label, maxLen = Infinity) => {
        let len = pxLen(mag);
        if (len < 1) return;
        len = Math.min(len, maxLen);
        if (len < 8) return;
        drawArrow(ctx, ox, oy, ox + dx * len, oy + dy * len, color, 2.4, 9);
        placeTip(g, label, ox + dx * len, oy + dy * len, dx, dy, placed, { ...opts, color });
      };

      // m₁: weight at the centre, normal and friction at the slope contact,
      // tension at the rope's attachment on the up-slope face.
      const half = (M1_H / 2) * scale;
      downArrow(geom.px1, geom.py1, m1 * gg, `m₁g = ${fnum(m1 * gg)} N`);
      dirArrow(geom.px1 - nx * half, geom.py1 - ny * half, nx, ny, this.N, palette.good, `N = ${fnum(this.N)} N`);
      const attachX = geom.px1 + ux * (M1_W / 2) * scale;
      const attachY = geom.py1 + uy * (M1_W / 2) * scale;
      const tangentX = g.sx(this.pulley.x - PULLEY_R * this.cos);
      const tangentY = g.sy(this.pulley.y - PULLEY_R * this.sin);
      dirArrow(
        attachX,
        attachY,
        ux,
        uy,
        this.tension,
        palette.bad,
        `T = ${fnum(this.tension)} N`,
        Math.max(18, Math.hypot(tangentX - attachX, tangentY - attachY) - 4)
      );
      const fmag = Math.abs(this.friction);
      if (fmag >= 0.05) {
        const sgn = Math.sign(this.friction) || 1;
        const lift = half - 0.08 * scale;
        dirArrow(geom.px1 - nx * lift, geom.py1 - ny * lift, sgn * ux, sgn * uy, fmag, palette.accent2, `f = ${fnum(fmag)} N`);
      }

      // m₂: weight at the centre, tension at the top face.
      const top2 = (M2_H / 2) * scale;
      downArrow(geom.px2, geom.py2, m2 * gg, `m₂g = ${fnum(m2 * gg)} N`);
      const pulleyY = g.sy(this.pulley.y + 0.02);
      dirArrow(
        geom.px2,
        geom.py2 - top2,
        0,
        -1,
        this.tension,
        palette.bad,
        `T = ${fnum(this.tension)} N`,
        Math.max(18, geom.py2 - top2 - pulleyY)
      );
    },

    _drawVectors(g, geom, placed, hud) {
      const { ctx, palette, scale } = g;
      const ux = this.cos;
      const uy = -this.sin;
      const nx = -this.sin;
      const ny = -this.cos;
      const lane = (ox, oy, dx, dy, mag, scaleM, color, label) => {
        const full = clamp(mag * scaleM, 0.4, 1.9) * scale;
        const len = fitArrowLen(ox, oy, dx, dy, full, g, 24);
        if (len < 12) return;
        drawArrow(ctx, ox, oy, ox + dx * len, oy + dy * len, color, 2.7, 10);
        placeTip(g, label, ox + dx * len, oy + dy * len, dx, dy, placed, {
          color,
          font: FONT_SMALL,
          height: 17,
          hud
        });
      };

      // m₁: v and a lanes parallel to the slope, lifted off the block's normal.
      const baseOff = (M1_H / 2) * scale + 26;
      if (Math.abs(this.v) > 0.08) {
        const sgn = Math.sign(this.v);
        const o = baseOff;
        lane(geom.px1 + nx * o, geom.py1 + ny * o, sgn * ux, sgn * uy, Math.abs(this.v), 0.22, palette.good, `v = ${fnum(this.v)} m/s`);
      }
      if (Math.abs(this.a) > 0.05) {
        const sgn = Math.sign(this.a);
        const o = baseOff + 28;
        lane(geom.px1 + nx * o, geom.py1 + ny * o, sgn * ux, sgn * uy, Math.abs(this.a), 0.15, palette.accent2, `a = ${fnum(this.a)} m/s²`);
      }

      // m₂: vertical lanes between the hanging mass and the support post
      // (up is positive for v₂ and a₂).
      const v2 = -this.v;
      const a2 = -this.a;
      const xr = g.sx(geom.hangX + M2_W / 2);
      if (Math.abs(v2) > 0.08) {
        lane(xr + 0.16 * scale, geom.py2, 0, v2 > 0 ? -1 : 1, Math.abs(v2), 0.2, palette.good, `v₂ = ${fnum(v2)} m/s`);
      }
      if (Math.abs(a2) > 0.05) {
        lane(xr + 0.38 * scale, geom.py2, 0, a2 > 0 ? -1 : 1, Math.abs(a2), 0.14, palette.accent2, `a₂ = ${fnum(a2)} m/s²`);
      }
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
      this._trailS = null;
      this._trailT = null;
    }
  };
}

export default createAtwoodSim;
