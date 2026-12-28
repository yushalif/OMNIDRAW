/**
 * Sim Lab v2 — 1D & 2D Collisions (js/physics/v2/sims/collisions.js)
 *
 * Two frictionless discs on an air table (top-down view). Motion is in the
 * xy-plane; until contact both discs travel in straight lines at constant
 * velocity. Contact is resolved with an exact circle-circle root solve and a
 * restitution impulse along the line of centres, then the leftover time in the
 * 1/120 s step continues at the post-impact velocities.
 *
 *  - Disc 1 sits at (x₁, 0), disc 2 at (x₂, d): d is the impact offset and
 *    also the vertical gap between the centres. d = 0 → pure 1D collision;
 *    0 < d < R₁ + R₂ → 2D scatter; d ≥ R₁ + R₂ → the discs miss.
 *  - Impulse: J = −(1 + e)·uₙ / (1/m₁ + 1/m₂) along n (from 1 toward 2),
 *    v₁′ = v₁ − J·n/m₁, v₂′ = v₂ + J·n/m₂.
 *  - Momentum is conserved exactly; KE loss = ½·(1 − e²)·μ·uₙ², μ = m₁m₂/M.
 *  - Explosion scenario: a compressed spring releases between two discs at
 *    rest, v₁ = −(m₂/M)·v_rel, v₂ = (m₁/M)·v_rel, so p = 0 while the spring
 *    energy ½·μ·v_rel² becomes kinetic energy.
 *
 * Handles
 *  - Disc 1 / disc 2 dragged sideways → set v₁ / v₂ (or the burst speed v_rel
 *    in explosion mode).
 *  - Disc 2 dragged up/down → sets the impact offset d.
 */

import { G, drawArrow, drawPill, formatNumber } from '../sim-runtime.js?v=1.0.36';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const DEG = 180 / Math.PI;

const R1 = 0.42; // disc 1 radius (m)
const R2 = 0.46; // disc 2 radius (m)
const RSUM = R1 + R2; // contact distance 0.88 m
const X1_START = -2.05;
const X2_START = 1.75;
const EXPLODE_SEP = 1.2; // centre separation at release (m)
const EXIT_X = 2.95; // |x| past this and the disc has left the table
const EXIT_Y_TOP = 2.55; // y beyond the top/bottom of the stage → off the table
const EXIT_Y_BOT = -2.25;
const VIEW_X = 2.75;
const VIEW_Y_MIN = -2.05;
const VIEW_Y_MAX = 2.35;
const RULER_Y = -1.68;
const V_SLOW = 0.05; // m/s — slower than this counts as at rest once the discs are done
const U_GRAZE = 1e-5; // m/s — normal speeds below this are a graze, not an impact
const DISC_MIN = (U_GRAZE * RSUM) ** 2; // discriminant floor that filters out touch-only roots
const TOUCH_B = -U_GRAZE * RSUM;
const EXPLODE_MAX_T = 6; // s — a very heavy/slow partner must not keep the run open for minutes
const V_SCALE = 0.085; // metres of velocity arrow per m/s
const P_SCALE = 0.036; // metres of momentum arrow per kg·m/s
const V_MIN_LEN = 0.3;
const P_MIN_LEN = 0.26;
const V_MAX = 15;
const VSEP_MIN = 0.5;
const VSEP_MAX = 15;
const OFFSET_MAX = 1.2;
const FLASH_TIME = 0.28;
const BURST_TIME = 0.4;
const GHOST_DT = 0.25;
const TRAIL_CAP = 1600;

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

function circleRectOverlap(cx, cy, radius, rect) {
  const nx = clamp(cx, rect.left, rect.left + rect.width);
  const ny = clamp(cy, rect.top, rect.top + rect.height);
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < radius * radius;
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

export function createCollisionsSim() {
  return {
    id: 'collisions',
    title: 'Collisions (1D & 2D)',
    category: 'Momentum',
    hint: 'Drag a disc sideways to set its velocity; drag m₂ up or down for the impact offset, then press Play.',

    params: [
      { key: 'm1', label: 'Mass m₁', unit: 'kg', min: 0.2, max: 12, step: 0.1, default: 2 },
      { key: 'm2', label: 'Mass m₂', unit: 'kg', min: 0.2, max: 12, step: 0.1, default: 3 },
      { key: 'v1', label: 'Velocity v₁', unit: 'm/s', min: -V_MAX, max: V_MAX, step: 0.1, default: 6, when: (v) => !v.explosion },
      { key: 'v2', label: 'Velocity v₂', unit: 'm/s', min: -V_MAX, max: V_MAX, step: 0.1, default: -2, when: (v) => !v.explosion },
      { key: 'vsep', label: 'Burst speed v_rel', unit: 'm/s', min: VSEP_MIN, max: VSEP_MAX, step: 0.1, default: 4.8, when: (v) => Boolean(v.explosion) },
      { key: 'e', label: 'Restitution e', unit: '', min: 0, max: 1, step: 0.01, default: 1 },
      { key: 'offset', label: 'Impact offset d', unit: 'm', min: 0, max: OFFSET_MAX, step: 0.05, default: 0, when: (v) => !v.explosion }
    ],

    overlays: [
      { key: 'explosion', label: 'Explosion (spring apart)', default: false },
      { key: 'velocity', label: 'Velocity arrows', default: true },
      { key: 'momentum', label: 'Momentum arrows', default: true },
      { key: 'trail', label: 'Motion trails', default: true },
      { key: 'ghosts', label: 'Equal-time ghosts', default: true },
      { key: 'guides', label: 'Track ruler & offset guide', default: true }
    ],

    presets: [
      { name: 'Classic 1D collision', values: { explosion: false, m1: 2, m2: 3, v1: 6, v2: -2, vsep: 4.8, e: 1, offset: 0 } },
      { name: 'Perfectly inelastic', values: { explosion: false, m1: 2, m2: 3, v1: 6, v2: -2, vsep: 4.8, e: 0, offset: 0 } },
      { name: 'Equal masses, elastic', values: { explosion: false, m1: 3, m2: 3, v1: 5, v2: 0, vsep: 4.8, e: 1, offset: 0 } },
      { name: 'Light hits heavy', values: { explosion: false, m1: 0.5, m2: 6, v1: 8, v2: 0, vsep: 4.8, e: 1, offset: 0 } },
      { name: 'Partly elastic (e = 0.5)', values: { explosion: false, m1: 2, m2: 2, v1: 7, v2: 0, vsep: 4.8, e: 0.5, offset: 0 } },
      { name: 'Glancing blow (2D)', values: { explosion: false, m1: 2, m2: 3, v1: 6, v2: 0, vsep: 4.8, e: 1, offset: 0.6 } },
      { name: 'Explosion (spring apart)', values: { explosion: true, m1: 2, m2: 3, vsep: 4.8, e: 1, offset: 0 } }
    ],

    graph: {
      window: 4,
      series: [
        { key: 'p', label: 'p total', unit: 'kg·m/s', color: 'good' },
        { key: 'p1', label: 'p₁', unit: 'kg·m/s', color: 'accent' },
        { key: 'p2', label: 'p₂', unit: 'kg·m/s', color: 'accent2' },
        { key: 'ke', label: 'KE', unit: 'J', color: 'violet' }
      ]
    },

    init(ctx) {
      this.G = ctx?.G || G;
      this.values = {
        m1: 2,
        m2: 3,
        v1: 6,
        v2: -2,
        vsep: 4.8,
        e: 1,
        offset: 0,
        explosion: false,
        velocity: true,
        momentum: true,
        trail: true,
        ghosts: true,
        guides: true
      };
      this._view = { xMin: -VIEW_X, xMax: VIEW_X, yMin: VIEW_Y_MIN, yMax: VIEW_Y_MAX };
      this._tx1 = new Float64Array(TRAIL_CAP);
      this._ty1 = new Float64Array(TRAIL_CAP);
      this._tx2 = new Float64Array(TRAIL_CAP);
      this._ty2 = new Float64Array(TRAIL_CAP);
      this._tt = new Float64Array(TRAIL_CAP);
      this._gx1 = new Float64Array(TRAIL_CAP);
      this._gy1 = new Float64Array(TRAIL_CAP);
      this._gx2 = new Float64Array(TRAIL_CAP);
      this._gy2 = new Float64Array(TRAIL_CAP);
      this._gt = new Float64Array(TRAIL_CAP);
      this.reset();
    },

    onParamChange() {
      return true;
    },

    onOverlayChange(key) {
      // The explosion chip is a scenario switch; only it needs a restart.
      return key === 'explosion';
    },

    reset() {
      const { m1, m2, v1, v2, offset, explosion, vsep } = this.values;
      const M = m1 + m2;
      this.explosion = Boolean(explosion);
      if (this.explosion) {
        this.x1 = -(EXPLODE_SEP * m2) / M;
        this.y1 = 0;
        this.x2 = (EXPLODE_SEP * m1) / M;
        this.y2 = 0;
        this.v1x = -(m2 / M) * vsep;
        this.v1y = 0;
        this.v2x = (m1 / M) * vsep;
        this.v2y = 0;
      } else {
        this.x1 = X1_START;
        this.y1 = 0;
        this.x2 = X2_START;
        this.y2 = offset;
        this.v1x = v1;
        this.v1y = 0;
        this.v2x = v2;
        this.v2y = 0;
      }
      this.t = 0;
      this.hits = 0;
      this.collision = null;
      this.outcome = null;
      this.finished = false;
      this.off1 = false;
      this.off2 = false;
      this.flashT = this.explosion ? 0 : null;

      this.px0 = m1 * this.v1x + m2 * this.v2x;
      this.py0 = m1 * this.v1y + m2 * this.v2y;
      this.ke0 = 0.5 * m1 * (this.v1x * this.v1x + this.v1y * this.v1y) + 0.5 * m2 * (this.v2x * this.v2x + this.v2y * this.v2y);
      this.e0 = this.ke0;

      this._resetSamples();
      const sp1 = Math.hypot(this.v1x, this.v1y);
      const sp2 = Math.hypot(this.v2x, this.v2y);
      if (sp1 < V_SLOW && sp2 < V_SLOW) this.outcome = 'rest';
    },

    _resetSamples() {
      this.trailN = 1;
      this._tx1[0] = this.x1;
      this._ty1[0] = this.y1;
      this._tx2[0] = this.x2;
      this._ty2[0] = this.y2;
      this._tt[0] = 0;
      this.ghostN = 0;
      this._nextGhost = GHOST_DT;
    },

    _pushTrail(force = false) {
      const last = this.trailN - 1;
      const moved = Math.abs(this.x1 - this._tx1[last]) + Math.abs(this.x2 - this._tx2[last]) > 1e-9;
      if (!force && !moved) return;
      if (this.trailN >= TRAIL_CAP) return;
      const i = this.trailN;
      this._tx1[i] = this.x1;
      this._ty1[i] = this.y1;
      this._tx2[i] = this.x2;
      this._ty2[i] = this.y2;
      this._tt[i] = this.t;
      this.trailN += 1;
    },

    /* -------------------------------------------------------------- *
     * Physics
     * -------------------------------------------------------------- */

    /** First contact time within (0, maxT] (0 if already touching), or null. */
    _timeToContact(maxT = Infinity) {
      const rx = this.x2 - this.x1;
      const ry = this.y2 - this.y1;
      const ux = this.v2x - this.v1x;
      const uy = this.v2y - this.v1y;
      const a = ux * ux + uy * uy;
      if (a < 1e-18) return null;
      const b = rx * ux + ry * uy;
      const c = rx * rx + ry * ry - RSUM * RSUM;
      // Already touching: only a genuine inward relative speed counts as a hit,
      // otherwise a tangential/normal-zero contact (e = 0 in 2D) would repeat.
      if (c <= 1e-12) return b < TOUCH_B ? 0 : null;
      if (b >= 0) return null;
      const disc = b * b - a * c;
      if (disc <= DISC_MIN) return null;
      const t = (-b - Math.sqrt(disc)) / a;
      if (t < -1e-9) return null;
      const tt = Math.max(0, t);
      return tt <= maxT + 1e-12 ? Math.min(tt, maxT) : null;
    },

    /** Contact point, normal and impulse for the current positions/velocities. */
    _predictContact() {
      const tc = this._timeToContact();
      if (tc === null) return null;
      const p1x = this.x1 + this.v1x * tc;
      const p1y = this.y1 + this.v1y * tc;
      const p2x = this.x2 + this.v2x * tc;
      const p2y = this.y2 + this.v2y * tc;
      let nx = p2x - p1x;
      let ny = p2y - p1y;
      let dist = Math.hypot(nx, ny);
      if (dist < 1e-9) {
        const u = Math.hypot(this.v1x - this.v2x, this.v1y - this.v2y);
        if (u < 1e-9) return null;
        nx = (this.v1x - this.v2x) / u;
        ny = (this.v1y - this.v2y) / u;
        dist = -1;
      } else {
        nx /= dist;
        ny /= dist;
      }
      const u = this._impulse(nx, ny);
      if (!u) return null;
      return { tc, nx, ny, x: p1x + nx * R1, y: p1y + ny * R1, u };
    },

    /** Normal impulse + predicted post-impact velocities (null if separating). */
    _impulse(nx, ny) {
      const { m1, m2, e } = this.values;
      const rvx = this.v2x - this.v1x;
      const rvy = this.v2y - this.v1y;
      const un = rvx * nx + rvy * ny;
      // A grazing contact (normal speed ≈ 0) exchanges no momentum → not a hit.
      if (un >= -U_GRAZE) return null;
      const mu = (m1 * m2) / (m1 + m2);
      const j = (-(1 + e) * un) / (1 / m1 + 1 / m2);
      return {
        un,
        j,
        mu,
        v1x: this.v1x - (j / m1) * nx,
        v1y: this.v1y - (j / m1) * ny,
        v2x: this.v2x + (j / m2) * nx,
        v2y: this.v2y + (j / m2) * ny,
        loss: 0.5 * (1 - e * e) * mu * un * un
      };
    },

    /** Move both discs ballistically, recording equal-time ghost discs. */
    _advance(dt) {
      if (dt <= 0) return;
      const tEnd = this.t + dt;
      while (this._nextGhost <= tEnd + 1e-9 && this.ghostN < TRAIL_CAP) {
        const tau = this._nextGhost - this.t;
        const i = this.ghostN;
        this._gx1[i] = this.off1 ? this.x1 : this.x1 + this.v1x * tau;
        this._gy1[i] = this.off1 ? this.y1 : this.y1 + this.v1y * tau;
        this._gx2[i] = this.off2 ? this.x2 : this.x2 + this.v2x * tau;
        this._gy2[i] = this.off2 ? this.y2 : this.y2 + this.v2y * tau;
        this._gt[i] = this._nextGhost;
        this.ghostN += 1;
        this._nextGhost += GHOST_DT;
      }
      if (!this.off1) {
        this.x1 += this.v1x * dt;
        this.y1 += this.v1y * dt;
      }
      if (!this.off2) {
        this.x2 += this.v2x * dt;
        this.y2 += this.v2y * dt;
      }
      this.t = tEnd;
    },

    _offTable(x, y) {
      return Math.abs(x) > EXIT_X || y > EXIT_Y_TOP || y < EXIT_Y_BOT;
    },

    /** Returns true when a real impulse was applied. */
    _impact() {
      let nx = this.x2 - this.x1;
      let ny = this.y2 - this.y1;
      const dist = Math.hypot(nx, ny);
      if (dist < 1e-9) return false;
      nx /= dist;
      ny /= dist;
      // Remove any tiny overlap so the discs touch exactly.
      const push = (RSUM - dist) / 2;
      if (Math.abs(push) > 1e-12) {
        this.x1 -= nx * push;
        this.y1 -= ny * push;
        this.x2 += nx * push;
        this.y2 += ny * push;
      }
      const data = this._impulse(nx, ny);
      if (!data) return false;
      this.v1x = data.v1x;
      this.v1y = data.v1y;
      this.v2x = data.v2x;
      this.v2y = data.v2y;
      this.hits += 1;
      this.collision = { x: this.x1 + nx * R1, y: this.y1 + ny * R1, t: this.t, nx, ny };
      this.flashT = this.t;
      this._pushTrail(true);
      return true;
    },

    _bodyDone(x, y, vx, vy, off) {
      return off || Math.hypot(vx, vy) < V_SLOW;
    },

    _checkFinished() {
      if (this.outcome === 'rest') return;
      if (!this.off1 && this._offTable(this.x1, this.y1)) {
        this.off1 = true;
        this._pushTrail(true);
      }
      if (!this.off2 && this._offTable(this.x2, this.y2)) {
        this.off2 = true;
        this._pushTrail(true);
      }
      if (this.explosion && this.t >= EXPLODE_MAX_T - 1e-9) {
        this.finished = true;
        return;
      }
      if (
        this._bodyDone(this.x1, this.y1, this.v1x, this.v1y, this.off1) &&
        this._bodyDone(this.x2, this.y2, this.v2x, this.v2y, this.off2)
      ) {
        this.finished = true;
      }
    },

    step(dt) {
      if (this.isFinished()) return;
      let remain = dt;
      let guard = 0;
      while (remain > 1e-12 && guard < 4) {
        guard += 1;
        const tc = this._timeToContact(remain);
        if (tc === null) {
          this._advance(remain);
          remain = 0;
          break;
        }
        if (tc > 0) {
          this._advance(tc);
          remain -= tc;
        }
        const hit = this._impact();
        if (!hit) {
          // Touching but not approaching: no impulse, finish the step.
          this._advance(remain);
          remain = 0;
          break;
        }
      }
      this._pushTrail();
      this._checkFinished();
    },

    isFinished() {
      return this.outcome === 'rest' || this.finished;
    },

    /* -------------------------------------------------------------- *
     * Data
     * -------------------------------------------------------------- */

    _speed1() {
      return Math.hypot(this.v1x, this.v1y);
    },

    _speed2() {
      return Math.hypot(this.v2x, this.v2y);
    },

    _ke() {
      const { m1, m2 } = this.values;
      return 0.5 * m1 * (this.v1x * this.v1x + this.v1y * this.v1y) + 0.5 * m2 * (this.v2x * this.v2x + this.v2y * this.v2y);
    },

    _flashAge() {
      if (this.flashT === null) return Infinity;
      return this.t - this.flashT;
    },

    /** True once the bodies can no longer collide on this run. */
    _noContact() {
      return !this.explosion && this.hits === 0 && this._timeToContact() === null;
    },

    _hint() {
      if (this.t >= 1e-9) return '';
      if (this.explosion) return 'spring released at t = 0 · drag a disc sideways to set the burst speed v_rel';
      if (this.outcome === 'rest') return 'both velocities are zero · drag a disc sideways to give it a velocity';
      return 'drag a disc sideways to set its velocity · drag m₂ up or down for the offset · Play to run';
    },

    _status() {
      const t = formatNumber(this.t, 3);
      if (this.outcome === 'rest') return { text: 'Both discs at rest — set a velocity', tone: 'warn' };
      const age = this._flashAge();
      if (this.finished) {
        if (this.explosion) return { text: `Bodies separated · t = ${t} s`, tone: 'good' };
        if (this.hits > 0) return { text: `Collision complete · t = ${t} s`, tone: 'good' };
        return { text: `No contact — discs left the table · t = ${t} s`, tone: 'warn' };
      }
      if (this.explosion) {
        return { text: age < BURST_TIME ? `Spring released — discs fly apart · t = ${t} s` : `Separating · t = ${t} s`, tone: age < BURST_TIME ? 'warn' : 'fg' };
      }
      if (this.hits > 0) {
        if (age < FLASH_TIME) return { text: `Impact! · t = ${t} s`, tone: 'warn' };
        return { text: `Separating after impact · t = ${t} s`, tone: 'fg' };
      }
      if (this.t < 1e-9) return { text: 'Ready · t = 0 s', tone: 'fg' };
      if (this._noContact()) return { text: `No contact — discs pass each other · t = ${t} s`, tone: 'warn' };
      return { text: `Approaching · t = ${t} s`, tone: 'fg' };
    },

    readouts() {
      const { m1, m2, e, offset } = this.values;
      const M = m1 + m2;
      const ke = this._ke();
      const p1 = m1 * this.v1x;
      const p2 = m2 * this.v2x;
      const ptot = p1 + p2;
      const rawLoss = this.explosion ? 0 : Math.max(0, this.ke0 - ke);
      const loss = rawLoss < 1e-9 ? 0 : rawLoss;
      const rawRel = Math.hypot(this.v1x - this.v2x, this.v1y - this.v2y);
      const rel = rawRel < 1e-9 ? 0 : rawRel;
      const drift = (Math.abs(ke + loss - this.e0) / Math.max(1, Math.abs(this.e0))) * 100;

      const equations = this._equations(ke, p1, p2, loss, rel, M);

      return {
        values: [
          { key: 't', label: 'Time', value: this.t, unit: 's' },
          { key: 'v1', label: 'm₁ velocity v₁ₓ', value: this.v1x, unit: 'm/s' },
          { key: 'v2', label: 'm₂ velocity v₂ₓ', value: this.v2x, unit: 'm/s' },
          { key: 'p1', label: 'p₁ = m₁v₁ₓ', value: p1, unit: 'kg·m/s' },
          { key: 'p2', label: 'p₂ = m₂v₂ₓ', value: p2, unit: 'kg·m/s' },
          { key: 'ptot', label: 'Total pₓ', value: ptot, unit: 'kg·m/s' },
          { key: 'ke', label: 'Kinetic energy KE', value: ke, unit: 'J' },
          { key: 'loss', label: 'Energy lost to heat', value: loss, unit: 'J' },
          { key: 'rel', label: 'Relative speed', value: rel, unit: 'm/s' },
          { key: 'hits', label: 'Collisions', value: this.hits, unit: '' }
        ],
        equations,
        series: { p: ptot, p1, p2, ke },
        energy: { ke, pe: 0, loss, total: Math.max(this.e0, ke + loss) },
        __debug: { energyDriftPct: drift }
      };
    },

    getView() {
      const v = this._view;
      v.xMin = -VIEW_X;
      v.xMax = VIEW_X;
      v.yMin = VIEW_Y_MIN;
      v.yMax = VIEW_Y_MAX;
      return v;
    },

    _discRadiusPx(which) {
      const scale = this._pxScale || 90;
      return clamp((which === 1 ? R1 : R2) * scale, 24, 64);
    },

    getHandles() {
      return [
        { id: 'm1', x: this.x1, y: this.y1, r: this._discRadiusPx(1) },
        { id: 'm2', x: this.x2, y: this.y2, r: this._discRadiusPx(2) }
      ];
    },

    dragHandle(id, point, phase) {
      if (!point) return false;
      if (phase === 'end') {
        this._dragId = null;
        return false;
      }
      if (id !== 'm1' && id !== 'm2') return false;
      const { m1, m2 } = this.values;
      const M = m1 + m2;
      const anchor = id === 'm1' ? this.x1 : this.x2;

      if (this._dragId !== id) {
        this._dragId = id;
        if (this.explosion) {
          // Signed speed of this disc from the pointer offset along its arrow.
          const dir = id === 'm1' ? -1 : 1;
          const other = id === 'm1' ? m2 : m1;
          const signed = (dir * (point.x - anchor)) / V_SCALE;
          this._dragBaseH = this.values.vsep - (signed * M) / other;
        } else {
          const key = id === 'm1' ? 'v1' : 'v2';
          this._dragBaseH = this.values[key] - (point.x - anchor) / V_SCALE;
        }
        this._dragBaseY = this.values.offset - point.y;
      }

      let changed = false;
      const snap10 = (value) => Number((Math.round(value * 10) / 10).toFixed(1));

      if (this.explosion) {
        const dir = id === 'm1' ? -1 : 1;
        const other = id === 'm1' ? m2 : m1;
        const signed = (dir * (point.x - anchor)) / V_SCALE;
        const next = clamp(snap10((signed * M) / other + this._dragBaseH), VSEP_MIN, VSEP_MAX);
        if (Math.abs(next - this.values.vsep) > 1e-9) {
          this.values.vsep = next;
          changed = true;
        }
      } else {
        const key = id === 'm1' ? 'v1' : 'v2';
        const next = clamp(snap10((point.x - anchor) / V_SCALE + this._dragBaseH), -V_MAX, V_MAX);
        if (Math.abs(next - this.values[key]) > 1e-9) {
          this.values[key] = next;
          changed = true;
        }
        if (id === 'm2') {
          const raw = clamp(point.y + this._dragBaseY, 0, OFFSET_MAX);
          const snapped = Number((Math.round(raw / 0.05) * 0.05).toFixed(2));
          if (Math.abs(snapped - this.values.offset) > 1e-9) {
            this.values.offset = snapped;
            changed = true;
          }
        }
      }

      if (!changed) return false;
      this.reset();
      return true;
    },

    /* -------------------------------------------------------------- *
     * Rendering
     * -------------------------------------------------------------- */

    draw(g) {
      const { palette } = g;
      this._pxScale = g.scale;
      const placed = [];
      const hud = this._hudRect(g);
      const r1px = R1 * g.scale;
      const r2px = R2 * g.scale;

      this._drawTable(g);
      if (this.values.trail) this._drawTrails(g);
      if (this.values.ghosts) this._drawGhosts(g);

      const age = this._flashAge();
      const flashAlpha = age >= 0 && age < FLASH_TIME ? 1 - age / FLASH_TIME : 0;
      this._drawDisc(g, g.sx(this.x1), g.sy(this.y1), r1px, palette.accent, flashAlpha);
      this._drawDisc(g, g.sx(this.x2), g.sy(this.y2), r2px, palette.accent2, flashAlpha);

      // Reserve the mass labels first so arrow pills steer clear of them.
      const m1Text = `m₁ = ${fnum(this.values.m1)} kg`;
      const m2Text = `m₂ = ${fnum(this.values.m2)} kg`;
      const discs = [
        { cx: g.sx(this.x1), cy: g.sy(this.y1), r: r1px + 3 },
        { cx: g.sx(this.x2), cy: g.sy(this.y2), r: r2px + 3 }
      ];
      const m1Rect = this._placeLabel(g, m1Text, discs[0], discs, placed, hud);
      const m2Rect = this._placeLabel(g, m2Text, discs[1], discs, placed, hud);

      if (this.explosion) {
        this._drawSpring(g);
        this._drawBurst(g);
      }
      if (this.values.guides) this._drawOffsetGuide(g, placed, hud);
      if (this.values.momentum) this._drawMomentum(g, placed, hud);
      if (this.values.velocity) this._drawVelocity(g, placed, hud);

      paintRect(g, m1Text, m1Rect, palette.accent, FONT_SMALL);
      paintRect(g, m2Text, m2Rect, palette.accent2, FONT_SMALL);

      // Handle rings on both discs.
      this._ring(g, g.sx(this.x1), g.sy(this.y1), r1px + 6, palette.accent);
      this._ring(g, g.sx(this.x2), g.sy(this.y2), r2px + 6, palette.accent2);

      // Expanding impact ring on top.
      if (flashAlpha > 0 && this.collision) {
        const cx = g.sx(this.collision.x);
        const cy = g.sy(this.collision.y);
        const grow = 1 - flashAlpha;
        g.ctx.save();
        g.ctx.strokeStyle = palette.accent2;
        g.ctx.globalAlpha = flashAlpha * 0.95;
        g.ctx.lineWidth = 2.6;
        g.ctx.beginPath();
        g.ctx.arc(cx, cy, 8 + grow * 26, 0, Math.PI * 2);
        g.ctx.stroke();
        g.ctx.globalAlpha = flashAlpha * 0.5;
        g.ctx.beginPath();
        g.ctx.arc(cx, cy, 4 + grow * 14, 0, Math.PI * 2);
        g.ctx.stroke();
        g.ctx.restore();
      }

      this._drawStatus(g);
    },

    /** Mass pill above the disc, flipped to the clearest free side when discs crowd. */
    _placeLabel(g, text, disc, discs, placed, hud) {
      const height = 17;
      const padX = 8;
      const gap = 17;
      const width = pillWidth(g.ctx, text, FONT_SMALL, padX);
      const { cx, cy, r } = disc;
      const candidates = [
        { left: cx - width / 2, top: cy - r - gap - height / 2 },
        { left: cx - width / 2, top: cy + r + gap - height / 2 },
        { left: cx - r - gap - width, top: cy - height / 2 },
        { left: cx + r + gap, top: cy - height / 2 }
      ];
      let rect = null;
      for (const cand of candidates) {
        const raw = { ...cand, width, height };
        if (discs.some((d) => circleRectOverlap(d.cx, d.cy, d.r, raw))) continue;
        const fit = clampRect(raw, g, hud);
        if (placed.some((other) => overlaps(fit, other))) continue;
        rect = fit;
        break;
      }
      if (!rect) rect = clampRect({ ...candidates[0], width, height }, g, hud);
      placed.push(rect);
      return rect;
    },

    _hudRect(g) {
      const status = this._status();
      let width = pillWidth(g.ctx, status.text, FONT_TITLE);
      const hint = this._hint();
      if (hint) width = Math.max(width, pillWidth(g.ctx, hint, FONT_HINT));
      return { w: Math.min(g.w - 12, width + 22), h: hint ? 64 : 42 };
    },

    _ring(g, x, y, r, color) {
      const { ctx } = g;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },

    _drawTable(g) {
      const { ctx, palette } = g;
      const y0 = g.sy(0);
      const xL = g.sx(-VIEW_X + 0.12);
      const xR = g.sx(VIEW_X - 0.12);
      ctx.save();
      // Centre reference line the discs travel along (d = 0).
      ctx.strokeStyle = palette.axis;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(xL, y0);
      ctx.lineTo(xR, y0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (!this.values.guides) {
        ctx.restore();
        return;
      }
      // x ruler near the bottom of the stage.
      const yA = g.sy(RULER_Y);
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(xL, yA);
      ctx.lineTo(xR, yA);
      ctx.stroke();
      ctx.font = FONT_MUTED;
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.strokeStyle = palette.axis;
      for (let k = -3; k <= 3; k += 1) {
        const x = g.sx(k);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x, yA);
        ctx.lineTo(x, yA + 7);
        ctx.stroke();
        ctx.fillText(String(k), x, yA + 10);
        if (k < 3) {
          const xh = g.sx(k + 0.5);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(xh, yA);
          ctx.lineTo(xh, yA + 4);
          ctx.stroke();
        }
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('x (m)', xL, yA - 4);
      ctx.restore();
    },

    _drawTrails(g) {
      const { ctx, palette } = g;
      const n = this.trailN;
      if (n < 2) return;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (let pass = 0; pass < 2; pass += 1) {
        const xs = pass === 0 ? this._tx1 : this._tx2;
        const ys = pass === 0 ? this._ty1 : this._ty2;
        ctx.strokeStyle = pass === 0 ? palette.accent : palette.accent2;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i < n; i += 1) {
          const px = g.sx(xs[i]);
          const py = g.sy(ys[i]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = pass === 0 ? palette.accent : palette.accent2;
        ctx.beginPath();
        ctx.arc(g.sx(xs[0]), g.sy(ys[0]), 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    _drawGhosts(g) {
      const { ctx, palette } = g;
      const n = this.ghostN;
      if (!n) return;
      const r1 = R1 * g.scale;
      const r2 = R2 * g.scale;
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1.3;
      for (let pass = 0; pass < 2; pass += 1) {
        const xs = pass === 0 ? this._gx1 : this._gx2;
        const ys = pass === 0 ? this._gy1 : this._gy2;
        const r = pass === 0 ? r1 : r2;
        ctx.strokeStyle = pass === 0 ? palette.accent : palette.accent2;
        for (let i = 0; i < n; i += 1) {
          const px = g.sx(xs[i]);
          const py = g.sy(ys[i]);
          if (px < -r || px > g.w + r || py < -r || py > g.h + r) continue;
          ctx.globalAlpha = 0.42;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    _drawDisc(g, px, py, r, color, flashAlpha) {
      const { ctx, palette } = g;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = palette.bg;
      ctx.fill();
      ctx.globalAlpha = palette.isDark ? 0.28 : 0.16;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      if (flashAlpha > 0) {
        ctx.globalAlpha = flashAlpha;
        ctx.strokeStyle = palette.accent2;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(px, py, r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawSpring(g) {
      const age = this.t;
      if (age >= 0.6) return;
      const ax = this.x1 + R1;
      const bx = this.x2 - R2;
      if (bx <= ax || bx - ax > 1.9) return;
      const { ctx, palette } = g;
      const alpha = Math.max(0, 1 - age / 0.6);
      const xa = g.sx(ax);
      const xb = g.sx(bx);
      const y = g.sy(this.y1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = palette.violet;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      const coils = 7;
      const steps = coils * 2;
      const amp = 5;
      ctx.beginPath();
      for (let i = 0; i <= steps; i += 1) {
        const x = xa + ((xb - xa) * i) / steps;
        const yy = i === 0 || i === steps ? y : y + (i % 2 === 0 ? amp : -amp);
        if (i === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
      ctx.restore();
    },

    _drawBurst(g) {
      const age = this.t;
      if (age >= BURST_TIME) return;
      const { ctx, palette } = g;
      const k = age / BURST_TIME;
      const cx = g.sx(0);
      const cy = g.sy(0);
      ctx.save();
      ctx.strokeStyle = palette.accent2;
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2 + 0.26;
        const r0 = 10 + k * 24;
        const r1 = r0 + (i % 2 === 0 ? 13 : 8);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    },

    _drawOffsetGuide(g, placed, hud) {
      const { ctx, palette } = g;
      if (this.explosion || this.values.offset < 0.04) return;
      // After the impact the initial offset guide is just clutter.
      if (this.hits > 0 || this.finished) return;
      const gx = g.sx(this.x2 - R2 - 0.2);
      const yTop = g.sy(this.y2);
      const yBot = g.sy(0);
      ctx.save();
      ctx.strokeStyle = palette.violet;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(g.sx(this.x2), yTop);
      ctx.lineTo(gx - 4, yTop);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(gx, yTop);
      ctx.lineTo(gx, yBot);
      ctx.moveTo(gx - 4, yTop);
      ctx.lineTo(gx + 4, yTop);
      ctx.moveTo(gx - 4, yBot);
      ctx.lineTo(gx + 4, yBot);
      ctx.stroke();
      ctx.restore();
      const text = `offset d = ${formatNumber(this.values.offset, 3)} m`;
      const w = pillWidth(ctx, text, FONT_SMALL, 8);
      placeCentered(g, text, Math.max(6 + w / 2, gx - 8 - w / 2), (yTop + yBot) / 2, placed, {
        color: palette.violet,
        font: FONT_SMALL,
        height: 17,
        hud
      });
    },

    _drawMomentum(g, placed, hud) {
      const { ctx, palette, scale } = g;
      const { m1, m2 } = this.values;
      const items = [
        { x: this.x1, y: this.y1, vx: this.v1x, vy: this.v1y, m: m1, r: R1, label: 'p₁' },
        { x: this.x2, y: this.y2, vx: this.v2x, vy: this.v2y, m: m2, r: R2, label: 'p₂' }
      ];
      for (const it of items) {
        const px = it.m * it.vx;
        const py = it.m * it.vy;
        const mag = Math.hypot(px, py);
        if (mag < 1e-3) continue;
        const dirx = px / mag;
        const diry = py / mag;
        const ox = g.sx(it.x);
        const oy = g.sy(it.y - (it.r + 0.36));
        let len = Math.max(P_MIN_LEN, mag * P_SCALE) * scale;
        const dx = dirx;
        const dy = -diry;
        len = fitArrowLen(ox, oy, dx, dy, len, g, 24);
        if (len < 10) continue;
        drawArrow(ctx, ox, oy, ox + dx * len, oy + dy * len, palette.violet, 2.5, 9);
        placeTip(g, `${it.label} = ${fnum(mag)} kg·m/s`, ox + dx * len, oy + dy * len, dx, dy, placed, {
          color: palette.violet,
          font: FONT_SMALL,
          height: 17,
          hud
        });
      }
    },

    _drawVelocity(g, placed, hud) {
      const { ctx, palette, scale } = g;
      const items = [
        { x: this.x1, y: this.y1, vx: this.v1x, vy: this.v1y, label: 'v₁' },
        { x: this.x2, y: this.y2, vx: this.v2x, vy: this.v2y, label: 'v₂' }
      ];
      for (const it of items) {
        const sp = Math.hypot(it.vx, it.vy);
        if (sp < 0.05) continue;
        const dirx = it.vx / sp;
        const diry = it.vy / sp;
        const ox = g.sx(it.x);
        const oy = g.sy(it.y);
        let len = Math.max(V_MIN_LEN, sp * V_SCALE) * scale;
        const dx = dirx;
        const dy = -diry;
        len = fitArrowLen(ox, oy, dx, dy, len, g, 24);
        if (len < 10) continue;
        drawArrow(ctx, ox, oy, ox + dx * len, oy + dy * len, palette.good, 2.6, 9);
        placeTip(g, `${it.label} = ${fnum(sp)} m/s`, ox + dx * len, oy + dy * len, dx, dy, placed, {
          color: palette.good,
          font: FONT_SMALL,
          height: 17,
          hud
        });
      }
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
      this._tx1 = null;
      this._ty1 = null;
      this._tx2 = null;
      this._ty2 = null;
      this._tt = null;
      this._gx1 = null;
      this._gy1 = null;
      this._gx2 = null;
      this._gy2 = null;
      this._gt = null;
    },

    _equations(ke, p1, p2, loss, rel, M) {
      const { m1, m2, v1, v2, e, offset } = this.values;
      const t = this.t;
      const lines = [];

      if (this.explosion) {
        const vrel = this.values.vsep;
        const psum = Math.abs(p1 + p2) < 1e-9 ? 0 : p1 + p2;
        lines.push(`pₓ = m₁v₁ + m₂v₂ = ${fnum(p1)} + ${fnum(p2)} = ${fnum(psum)} kg·m/s  (spring forces are internal)`);
        lines.push(
          `v₁ = −(m₂/M)·v_rel = −(${fnum(m2)}/${fnum(M)})(${fnum(vrel)}) = ${fnum(this.v1x)} m/s  ·  v₂ = (m₁/M)·v_rel = ${fnum(this.v2x)} m/s`
        );
        lines.push(
          `E_spring = ½·(m₁m₂/M)·v_rel² = ${fnum(this.e0)} J → KE = ½m₁v₁² + ½m₂v₂² = ${fnum(ke)} J`
        );
        lines.push(
          this.finished
            ? `Bodies separated in ${fnum(t)} s  ·  p stays ${fnum(psum)} kg·m/s  ·  E stays ${fnum(ke)} J`
            : `Spring released at t = 0 s → the discs fly apart  ·  p stays ${fnum(psum)} kg·m/s`
        );
        return lines;
      }

      const px = this.px0;

      if (this.hits > 0 && this.collision) {
        const c = this.collision;
        const oneD = Math.abs(c.ny) < 1e-6;
        lines.push(
          `pₓ: (${fnum(m1)})(${fnum(v1)}) + (${fnum(m2)})(${fnum(v2)}) = ${fnum(px)} → (${fnum(m1)})(${fnum(this.v1x)}) + (${fnum(m2)})(${fnum(this.v2x)}) = ${fnum(p1 + p2)} kg·m/s`
        );
        if (oneD) {
          lines.push(`v₁′ = ${fnum(this.v1x)} m/s  ·  v₂′ = ${fnum(this.v2x)} m/s  (e = ${fnum(e)})`);
        } else {
          const phi = Math.asin(clamp(c.ny, -1, 1)) * DEG;
          lines.push(
            `v₁′ = (${fnum(this.v1x)}, ${fnum(this.v1y)}) m/s  ·  |v₁′| = ${fnum(this._speed1())} m/s  ·  φ = ${fnum(phi)}°`
          );
          lines.push(
            `v₂′ = (${fnum(this.v2x)}, ${fnum(this.v2y)}) m/s  ·  |v₂′| = ${fnum(this._speed2())} m/s`
          );
        }
        const lossShown = loss < 1e-9 ? 0 : loss;
        const pct = this.ke0 > 0 ? (lossShown / this.ke0) * 100 : 0;
        const relShown = rel < 1e-9 ? 0 : rel;
        lines.push(
          `KE: ${fnum(this.ke0)} J → ${fnum(ke)} J  ·  lost ${fnum(lossShown)} J (${fnum(pct)}%)  ·  relative speed after = ${fnum(relShown)} m/s`
        );
        lines.push(
          `Impact at (${fnum(c.x)}, ${fnum(c.y)}) m at t = ${fnum(c.t)} s  ·  pₓ is conserved in every collision`
        );
        return lines;
      }

      lines.push(
        `pₓ = m₁v₁ + m₂v₂ = (${fnum(m1)})(${fnum(v1)}) + (${fnum(m2)})(${fnum(v2)}) = ${fnum(px)} kg·m/s  (conserved)`
      );
      const predict = this._predictContact();

      if (predict) {
        const { tc, ny, u } = predict;
        if (Math.abs(ny) < 1e-9) {
          lines.push(
            `v₁′ = ((m₁ − e·m₂)v₁ + (1 + e)m₂v₂)/(m₁ + m₂) = ${fnum(u.v1x)} m/s`
          );
          lines.push(
            `v₂′ = ((m₂ − e·m₁)v₂ + (1 + e)m₁v₁)/(m₁ + m₂) = ${fnum(u.v2x)} m/s`
          );
          lines.push(
            `KE loss = ½·(m₁m₂/M)(1 − e²)(v₂ − v₁)² = ${fnum(u.loss)} J  ·  contact in Δt = ${fnum(tc)} s`
          );
        } else {
          const phi = Math.asin(clamp(ny, -1, 1)) * DEG;
          lines.push(
            `Offset d = ${fnum(offset)} m → contact at |r| = R₁ + R₂ = ${fnum(RSUM)} m, line of centres tilted φ = ${fnum(phi)}°`
          );
          lines.push(
            `uₙ = (v₂ − v₁)·n = ${fnum(u.un)} m/s  ·  J = −(1 + e)uₙ/(1/m₁ + 1/m₂) = ${fnum(u.j)} N·s`
          );
          lines.push(
            `v₁′ = (${fnum(u.v1x)}, ${fnum(u.v1y)}) m/s  ·  v₂′ = (${fnum(u.v2x)}, ${fnum(u.v2y)}) m/s`
          );
          lines.push(
            `KE loss = ½(1 − e²)·μ·uₙ² = ${fnum(u.loss)} J  ·  contact in Δt = ${fnum(tc)} s`
          );
        }
        return lines;
      }

      if (offset >= RSUM - 1e-9) {
        lines.push(
          `Contact needs |r| = R₁ + R₂ = ${fnum(RSUM)} m, but the offset d = ${fnum(offset)} m ≥ ${fnum(RSUM)} m`
        );
        lines.push(`The discs pass by without touching → v₁, v₂ stay ${fnum(v1)}, ${fnum(v2)} m/s`);
        lines.push(`KE stays ${fnum(ke)} J  ·  no momentum or energy is exchanged`);
        return lines;
      }

      lines.push(
        `v₂ − v₁ = ${fnum(v2 - v1)} m/s → the discs are not approaching, so they never meet`
      );
      lines.push(`KE = ½m₁v₁² + ½m₂v₂² = ${fnum(ke)} J stays constant`);
      return lines;
    },
  };
}

export default createCollisionsSim;
