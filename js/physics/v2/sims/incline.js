/**
 * Sim Lab v2 — Inclined Plane & Friction (js/physics/v2/sims/incline.js)
 *
 * Sign conventions
 *  - s is the along-slope coordinate in metres, measured from the ramp foot
 *    (A at the origin) up toward the top (C). Positive s is up the slope.
 *  - v and a are signed along +s (up the slope positive).
 *  - θ is the ramp angle; the wedge is A(0,0) – B(L·cosθ,0) – C(L·cosθ,L·sinθ).
 *  - The block rides on the slope AC, centred half a block-height above it.
 *
 * Model (g = G = 9.8 m/s²)
 *  - N = m·g·cosθ,  drive = F − m·g·sinθ
 *  - At rest: held when |drive| ≤ μs·N; otherwise kinetic friction μk·N
 *    opposes the drive. While sliding, μk·N opposes v.
 *  - Each 1/120 s step is integrated with the exact constant-acceleration
 *    formulas, split at v = 0 (so a turn or stick is exact) and bisected to
 *    the bottom/top stop so the finish time is exact.
 *  - Energy ledger: E₀ + W_applied = KE + PE + loss (friction + end-stop).
 *
 * Handles
 *  - The block itself slides along the ramp and sets the start position s₀.
 *  - The ring on the ramp's top corner rotates the ramp to set θ (5–60°).
 */

import { G, drawArrow, drawPill, formatNumber } from '../sim-runtime.js?v=1.0.36';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const DEG = Math.PI / 180;

const L = 5.0; // ramp length (m)
const BLOCK_W = 0.9;
const BLOCK_H = 0.58;
const S_MIN = BLOCK_W / 2; // 0.45 m
const S_MAX = L - BLOCK_W / 2; // 4.55 m
const THETA_MIN = 5;
const THETA_MAX = 60;
const V_EPS = 0.02; // at-rest threshold (m/s)
const TRAIL_DT = 0.1;
const TRAIL_CAP = 400;
const FORCE_SPAN = 2.0; // longest force arrow in metres
const FORCE_MIN = 0.45;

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
  const { font = FONT_PILL, height = 18, padX = 8, hud = null } = options;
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
  paintRect(g, text, rect, options.color || g.palette.fg, font, padX);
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

export function createInclineSim() {
  return {
    id: 'incline',
    title: 'Inclined Plane',
    category: 'Mechanics',
    hint: 'Drag the block along the ramp or the ring at the top corner to tilt it, then press Play.',

    params: [
      { key: 'theta', label: 'Ramp angle θ', unit: '°', min: THETA_MIN, max: THETA_MAX, step: 1, default: 25 },
      { key: 'm', label: 'Block mass m', unit: 'kg', min: 0.5, max: 20, step: 0.1, default: 3 },
      { key: 'mus', label: 'Static μs', unit: '', min: 0, max: 1.2, step: 0.01, default: 0.3 },
      { key: 'muk', label: 'Kinetic μk', unit: '', min: 0, max: 1.2, step: 0.01, default: 0.2 },
      { key: 'fapp', label: 'Applied force F (up slope)', unit: 'N', min: -80, max: 160, step: 1, default: 0 },
      { key: 's0', label: 'Start position s₀', unit: 'm', min: S_MIN, max: S_MAX, step: 0.05, default: 3.9 }
    ],

    overlays: [
      { key: 'forces', label: 'Free-body forces', default: true },
      { key: 'vectors', label: 'Velocity & acceleration', default: true },
      { key: 'trail', label: 'Equal-time trail', default: true },
      { key: 'markers', label: 'Ramp guides & angle', default: true }
    ],

    presets: [
      { name: 'Default slide', values: { theta: 25, m: 3, mus: 0.3, muk: 0.2, fapp: 0, s0: 3.9 } },
      { name: 'Held by friction', values: { theta: 20, m: 3, mus: 0.6, muk: 0.2, fapp: 0, s0: 3.9 } },
      { name: 'Frictionless 30°', values: { theta: 30, m: 2, mus: 0, muk: 0, fapp: 0, s0: 3.9 } },
      { name: 'Push up the ramp', values: { theta: 30, m: 2, mus: 0.3, muk: 0.2, fapp: 40, s0: 1.2 } },
      { name: 'Pushed but stuck', values: { theta: 30, m: 2, mus: 0.6, muk: 0.45, fapp: 8, s0: 3.9 } },
      { name: 'Steep heavy load', values: { theta: 45, m: 10, mus: 0.4, muk: 0.25, fapp: 0, s0: 3.9 } }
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
        theta: 25,
        m: 3,
        mus: 0.3,
        muk: 0.2,
        fapp: 0,
        s0: 3.9,
        forces: true,
        vectors: true,
        trail: true,
        markers: true
      };
      this._aspect = 1.1;
      this._view = { xMin: -0.95, xMax: 5.9, yMin: -1.05, yMax: 4.5 };
      this._trailS = new Float64Array(TRAIL_CAP);
      this._trailT = new Float64Array(TRAIL_CAP);
      this.reset();
    },

    /** Exact initial state. `keepView` holds the frame still under a drag. */
    reset(keepView = false) {
      const { theta, m, s0 } = this.values;
      this.th = theta * DEG;
      this.sin = Math.sin(this.th);
      this.cos = Math.cos(this.th);

      this.s = s0;
      this.v = 0;
      this.t = 0;
      this.outcome = null;
      this.workApplied = 0;
      this.dissipated = 0;
      this._e0 = m * this.G * s0 * this.sin;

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

    /* -------------------------------------------------------------- *
     * Physics
     * -------------------------------------------------------------- */

    /** Forces and acceleration at along-slope velocity v (signed, up +). */
    _forces(v) {
      const { m, mus, muk, fapp } = this.values;
      const N = Math.max(0, m * this.G * this.cos);
      const drive = fapp - m * this.G * this.sin;
      if (Math.abs(v) < V_EPS) {
        if (Math.abs(drive) <= mus * N + 1e-9) {
          return { N, drive, friction: -drive, a: 0, staticHold: true };
        }
        const dir = Math.sign(drive) || 1;
        const friction = -dir * muk * N;
        const a = (drive + friction) / m;
        if (a * drive <= 0) {
          // μk > μs oddity: kinetic friction alone cannot start motion from rest.
          return { N, drive, friction: -drive, a: 0, staticHold: true };
        }
        return { N, drive, friction, a, staticHold: false };
      }
      const friction = -Math.sign(v) * muk * N;
      return { N, drive, friction, a: (drive + friction) / m, staticHold: false };
    },

    _sync() {
      const f = this._forces(this.v);
      this.N = f.N;
      this.drive = f.drive;
      this.held = f.staticHold;
      if (this.outcome === 'bottom' || this.outcome === 'top') {
        this.a = 0;
        this.friction = f.staticHold ? -f.drive : f.friction;
      } else if (this.outcome === 'held') {
        this.a = 0;
        this.friction = -f.drive;
      } else {
        this.a = f.a;
        this.friction = f.friction;
      }
      this.net = this.values.m * this.a;
    },

    step(dt) {
      if (this.outcome) return;
      const fapp = this.values.fapp;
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

        // Shorten the chunk if the block comes to rest (v = 0) inside it.
        let seg = chunk;
        if (v0 * (v0 + a * chunk) < 0) {
          const tZero = -v0 / a;
          if (tZero > 1e-12 && tZero < seg) seg = tZero;
        }

        const ds = v0 * seg + 0.5 * a * seg * seg;
        const sEnd = s0 + ds;
        const hitTop = sEnd >= S_MAX - 1e-12;
        const hitBottom = sEnd <= S_MIN + 1e-12;

        if (hitTop || hitBottom) {
          const target = hitTop ? S_MAX : S_MIN;
          let lo = 0;
          let hi = seg;
          for (let i = 0; i < 44; i += 1) {
            const mid = (lo + hi) / 2;
            const sm = s0 + v0 * mid + 0.5 * a * mid * mid;
            if (hitTop ? sm >= target : sm <= target) hi = mid;
            else lo = mid;
          }
          const tau = (lo + hi) / 2;
          const dsHit = target - s0;
          this.workApplied += fapp * dsHit;
          this.dissipated += Math.max(0, -f.friction * dsHit);
          this.s = target;
          this.v = 0;
          this.t += tau;
          this.outcome = hitTop ? 'top' : 'bottom';
          remain = 0;
          break;
        }

        this.workApplied += fapp * ds;
        this.dissipated += Math.max(0, -f.friction * ds);
        this.s = sEnd;
        this.v = v0 + a * seg;
        this.t += seg;
        remain = chunk - seg;
        if (seg < chunk - 1e-12) {
          // Reached v = 0 mid-step: re-evaluate static vs kinetic next pass.
          this.v = 0;
        }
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
        ? 'held by static friction · raise θ, lower μs, or push'
        : 'drag the block or the ramp tip · Play to run';
    },

    _status() {
      if (this.outcome === 'held') {
        if (this.t < 1e-9) return { text: 'Held by static friction', tone: 'warn' };
        return { text: `Stopped by friction · t = ${formatNumber(this.t, 3)} s`, tone: 'warn' };
      }
      if (this.outcome === 'bottom' || this.outcome === 'top') {
        return { text: `Reached ${this.outcome} · t = ${formatNumber(this.t, 3)} s`, tone: 'good' };
      }
      if (this.t < 1e-9) return { text: 'Ready · t = 0 s', tone: 'fg' };
      return { text: `${this.v >= 0 ? 'Sliding up' : 'Sliding down'} · t = ${formatNumber(this.t, 3)} s`, tone: 'fg' };
    },

    readouts() {
      const { m, mus, muk, fapp } = this.values;
      const speed = Math.abs(this.v);
      const ke = 0.5 * m * speed * speed;
      const pe = m * this.G * Math.max(0, this.s * this.sin);
      const avail = this._e0 + this.workApplied;
      const loss = Math.max(0, avail - (ke + pe));
      const drift = Math.abs(ke + pe + loss - avail) / Math.max(1, Math.abs(avail)) * 100;

      const mgSin = m * this.G * this.sin;
      const muSN = mus * this.N;
      const mukN = muk * this.N;
      const equations = [
        `N = m·g·cos θ = ${fnum(this.N)} N   ·   m·g·sin θ = ${fnum(mgSin)} N`,
        `drive = F − m·g·sin θ = ${fnum(this.drive)} N`,
        `static limit μs·N = ${fnum(muSN)} N   ·   kinetic μk·N = ${fnum(mukN)} N`
      ];
      if (this.outcome === 'held') {
        const within = Math.abs(this.drive) <= muSN + 1e-9;
        const head = within
          ? `|drive| ≤ μs·N → static friction holds, a = 0, f = ${fnum(Math.abs(this.friction))} N`
          : 'μk > μs → kinetic friction exceeds drive: held, a = 0';
        equations.push(this.t < 1e-9 ? head : `stopped by friction at s = ${fnum(this.s)} m → a = 0`);
      } else if (this.outcome === 'bottom' || this.outcome === 'top') {
        equations.push(`reached the ${this.outcome} stop in t = ${fnum(this.t)} s at s = ${fnum(this.s)} m`);
      } else {
        equations.push(`a = (drive − sign(v)·μk·N) / m = ${fnum(this.a)} m/s²  ·  f = ${fnum(Math.abs(this.friction))} N`);
      }

      return {
        values: [
          { key: 't', label: 'Time', value: this.t, unit: 's' },
          { key: 's', label: 'Along-slope position s', value: this.s, unit: 'm' },
          { key: 'h', label: 'Height h = s·sin θ', value: this.s * this.sin, unit: 'm' },
          { key: 'v', label: 'Velocity v (up +)', value: this.v, unit: 'm/s' },
          { key: 'a', label: 'Acceleration a (up +)', value: this.a, unit: 'm/s²' },
          { key: 'N', label: 'Normal force N', value: this.N, unit: 'N' },
          { key: 'f', label: 'Friction force f', value: Math.abs(this.friction), unit: 'N' },
          { key: 'F', label: 'Applied force F', value: fapp, unit: 'N' },
          { key: 'net', label: 'Net force ΣF', value: this.net, unit: 'N' }
        ],
        equations,
        series: { s: this.s, v: this.v, a: this.a },
        energy: { ke, pe, loss, total: ke + pe + loss },
        __debug: { energyDriftPct: drift }
      };
    },

    /** Fit the wedge, force reaches and ramp-tip lever, padded for wide stages. */
    getView() {
      const th = this.values.theta * DEG;
      const cos = Math.cos(th);
      const sin = Math.sin(th);
      const topY = L * sin;
      const yMin = -1.05;
      const yMax = topY + 2.35;
      let xMin = -0.95;
      let xMax = L * cos + 1.35;
      const ySpan = yMax - yMin;
      const aspect = clamp(this._aspect || 1.1, 0.6, 3.0);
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
        x: this.s * this.cos - (BLOCK_H / 2) * this.sin,
        y: this.s * this.sin + (BLOCK_H / 2) * this.cos
      };
    },

    getHandles() {
      const center = this._blockCenter();
      return [
        { id: 'block', x: center.x, y: center.y, r: 22 },
        { id: 'tip', x: L * this.cos, y: L * this.sin, r: 18 }
      ];
    },

    dragHandle(id, point) {
      if (!point) return false;

      if (id === 'block') {
        const nx = -this.sin;
        const ny = this.cos;
        const along = (point.x - nx * (BLOCK_H / 2)) * this.cos + (point.y - ny * (BLOCK_H / 2)) * this.sin;
        const snapped = Number(clamp(Math.round(along / 0.05) * 0.05, S_MIN, S_MAX).toFixed(2));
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
      const center = this._blockCenter();
      const geom = {
        wx: center.x,
        wy: center.y,
        px: g.sx(center.x),
        py: g.sy(center.y),
        cos: this.cos,
        sin: this.sin
      };

      this._drawRamp(g, placed);
      if (this.values.trail) this._drawTrail(g);
      this._drawBlock(g, geom);
      if (this.values.forces) this._drawForces(g, geom, placed, hud);
      if (this.values.vectors) this._drawVectors(g, geom, placed, hud);

      // Handle rings: block grip at its centre, tilt ring on the top corner.
      this._ring(ctx, palette, geom.px, geom.py, 9, palette.accent);
      this._ring(ctx, palette, g.sx(L * this.cos), g.sy(L * this.sin), 9, palette.accent);

      this._drawStatus(g);
    },

    _hudRect(g) {
      const status = this._status();
      let width = pillWidth(g.ctx, status.text, FONT_TITLE);
      const hint = this._hint();
      if (hint) width = Math.max(width, pillWidth(g.ctx, hint, FONT_HINT));
      return { w: Math.min(g.w - 12, width + 22), h: hint ? 64 : 42 };
    },

    _drawRamp(g, placed) {
      const { ctx, palette } = g;
      const th = this.th;
      const cos = this.cos;
      const sin = this.sin;
      const Ax = g.sx(0);
      const Ay = g.sy(0);
      const Bx = g.sx(L * cos);
      const Cx = Bx;
      const Cy = g.sy(L * sin);
      const showGuides = this.values.markers;

      ctx.save();
      // Wedge body.
      ctx.beginPath();
      ctx.moveTo(Ax, Ay);
      ctx.lineTo(Bx, Ay);
      ctx.lineTo(Cx, Cy);
      ctx.closePath();
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = palette.isDark ? 0.14 : 0.1;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Ground line and hatching.
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(g.sx(this._view.xMin) + 6, Ay);
      ctx.lineTo(Bx + 18, Ay);
      ctx.stroke();
      if (showGuides) {
        ctx.strokeStyle = palette.muted;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        const step = Math.max(18, 0.42 * g.scale);
        const startX = Math.max(10, Ax - 18);
        for (let x = startX; x < Bx - 2; x += step) {
          ctx.moveTo(x, Ay);
          ctx.lineTo(x - 7, Ay + 8);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Back edge (vertical) and the slope surface (thicker).
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(Bx, Ay);
      ctx.lineTo(Cx, Cy);
      ctx.stroke();
      ctx.strokeStyle = palette.fg;
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(Ax, Ay);
      ctx.lineTo(Cx, Cy);
      ctx.stroke();
      ctx.restore();

      if (!showGuides) return;

      // Angle arc at the foot.
      const arcR = clamp(0.9 * g.scale, 30, 56);
      ctx.save();
      ctx.strokeStyle = palette.accent2;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(Ax, Ay, arcR, -th, 0, false);
      ctx.stroke();
      ctx.restore();

      const midA = th / 2;
      const reach = arcR + 24;
      placeCentered(g, `θ = ${formatNumber(this.values.theta, 3)}°`, Ax + Math.cos(midA) * reach, Ay - Math.sin(midA) * reach, placed, {
        color: palette.accent2,
        font: FONT_PILL,
        height: 18
      });

      // Ramp length, tucked inside the wedge below the slope midpoint.
      const wedgeDepth = Math.max(0, Ay - Cy);
      const inset = clamp(0.24 * wedgeDepth, 12, 30);
      const lengthText = `L = ${formatNumber(L, 3)} m`;
      placeCentered(g, lengthText, (Ax + Cx) / 2 + sin * inset, (Ay + Cy) / 2 + cos * inset, placed, {
        color: palette.muted,
        font: FONT_MUTED,
        height: 17,
        hud: { w: 240, h: 60 }
      });
    },

    _drawTrail(g) {
      const { ctx, palette } = g;
      const n = this.trailN;
      const cos = this.cos;
      const sin = this.sin;
      const Ax = g.sx(0);
      const Ay = g.sy(0);
      const startX = g.sx(this._trailS[0] * cos);
      const startY = g.sy(this._trailS[0] * sin);
      const curX = g.sx(this._trailS[n - 1] * cos);
      const curY = g.sy(this._trailS[n - 1] * sin);

      // Start tick on the slope once the block has left it.
      if (Math.hypot(curX - startX, curY - startY) > 8) {
        ctx.save();
        ctx.strokeStyle = palette.accent2;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(startX + sin * 16, startY - cos * 16);
        ctx.lineTo(startX - sin * 12, startY + cos * 12);
        ctx.stroke();
        ctx.restore();
      }
      if (n <= 1) return;

      // Highlighted travelled stretch of the slope.
      if (Math.hypot(curX - startX, curY - startY) > 2) {
        ctx.save();
        ctx.strokeStyle = palette.accent2;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(curX, curY);
        ctx.stroke();
        ctx.restore();
      }

      // Equal-time beads along the surface.
      ctx.save();
      ctx.fillStyle = palette.accent2;
      for (let i = 0; i < n; i += 1) {
        const x = g.sx(this._trailS[i] * cos);
        const y = g.sy(this._trailS[i] * sin);
        ctx.beginPath();
        ctx.arc(x, y, i === 0 ? 3 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      void Ax;
      void Ay;
    },

    _drawBlock(g, geom) {
      const { ctx, palette } = g;
      const wPx = BLOCK_W * g.scale;
      const hPx = BLOCK_H * g.scale;
      const r = Math.min(7, wPx * 0.12);
      ctx.save();
      ctx.translate(geom.px, geom.py);
      ctx.rotate(-this.th);
      ctx.beginPath();
      ctx.moveTo(-wPx / 2 + r, -hPx / 2);
      ctx.lineTo(wPx / 2 - r, -hPx / 2);
      ctx.quadraticCurveTo(wPx / 2, -hPx / 2, wPx / 2, -hPx / 2 + r);
      ctx.lineTo(wPx / 2, hPx / 2 - r);
      ctx.quadraticCurveTo(wPx / 2, hPx / 2, wPx / 2 - r, hPx / 2);
      ctx.lineTo(-wPx / 2 + r, hPx / 2);
      ctx.quadraticCurveTo(-wPx / 2, hPx / 2, -wPx / 2, hPx / 2 - r);
      ctx.lineTo(-wPx / 2, -hPx / 2 + r);
      ctx.quadraticCurveTo(-wPx / 2, -hPx / 2, -wPx / 2 + r, -hPx / 2);
      ctx.closePath();
      ctx.fillStyle = palette.isDark ? 'rgba(148, 163, 184, 0.26)' : 'rgba(71, 85, 105, 0.2)';
      ctx.fill();
      ctx.strokeStyle = palette.fg;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    },

    _drawForces(g, geom, placed, hud) {
      const { ctx, palette } = g;
      const cx = geom.px;
      const cy = geom.py;
      const scale = g.scale;
      const ux = geom.cos;
      const uy = -geom.sin;
      const nx = -geom.sin;
      const ny = -geom.cos;

      const m = this.values.m;
      const mg = m * this.G;
      const fapp = this.values.fapp;
      const ref = Math.max(mg, Math.abs(fapp), 1e-6);
      const lenM = (mag) => (mag < 0.05 ? 0 : Math.max(FORCE_MIN, (mag / ref) * FORCE_SPAN));
      const arrow = (dx, dy, mag, color) => {
        const len = lenM(mag) * scale;
        drawArrow(ctx, cx, cy, cx + dx * len, cy + dy * len, color, 2.4, 9);
        return len;
      };
      const tipX = (dx, dy, mag) => cx + dx * lenM(mag) * scale;
      const tipY = (dx, dy, mag) => cy + dy * lenM(mag) * scale;

      // Weight mg, straight down; keep its tip above the canvas bottom.
      const mgLen = Math.min(lenM(mg) * scale, Math.max(FORCE_MIN * scale * 0.6, g.sy(this._view.yMin + 0.12) - cy));
      drawArrow(ctx, cx, cy, cx, cy + mgLen, palette.violet, 2.4, 9);
      placeTip(g, `mg = ${fnum(mg)} N`, cx, cy + mgLen, 0, 1, placed, { color: palette.violet, font: FONT_SMALL, height: 17, hud });

      // Normal force N along the outward normal.
      arrow(nx, ny, this.N, palette.good);
      placeTip(g, `N = ${fnum(this.N)} N`, tipX(nx, ny, this.N), tipY(nx, ny, this.N), nx, ny, placed, {
        color: palette.good,
        font: FONT_SMALL,
        height: 17,
        hud
      });

      // Friction f along the slope (kinetic while sliding, static value when held).
      const fmag = Math.abs(this.friction);
      if (fmag >= 0.05) {
        const sgn = Math.sign(this.friction) || 1;
        const dx = sgn * ux;
        const dy = sgn * uy;
        arrow(dx, dy, fmag, palette.accent2);
        placeTip(g, `f = ${fnum(fmag)} N`, tipX(dx, dy, fmag), tipY(dx, dy, fmag), dx, dy, placed, {
          color: palette.accent2,
          font: FONT_SMALL,
          height: 17,
          hud
        });
      }

      // Applied force F when present.
      if (Math.abs(fapp) >= 0.5) {
        const sgn = Math.sign(fapp);
        const dx = sgn * ux;
        const dy = sgn * uy;
        const mag = Math.abs(fapp);
        arrow(dx, dy, mag, palette.accent);
        placeTip(g, `F = ${fnum(fapp)} N`, tipX(dx, dy, mag), tipY(dx, dy, mag), dx, dy, placed, {
          color: palette.accent,
          font: FONT_SMALL,
          height: 17,
          hud
        });
      }
    },

    _drawVectors(g, geom, placed, hud) {
      const { ctx, palette } = g;
      const scale = g.scale;
      const ux = geom.cos;
      const uy = -geom.sin;
      const nx = -geom.sin;
      const ny = -geom.cos;
      const baseOff = (BLOCK_H / 2) * scale + 26;

      const lane = (sign, mag, scaleM, width, head, color, label, offset) => {
        const ox = geom.px + nx * offset;
        const oy = geom.py + ny * offset;
        const dx = sign * ux;
        const dy = sign * uy;
        const full = clamp(mag * scaleM, 0.4, 1.9) * scale;
        const len = fitArrowLen(ox, oy, dx, dy, full, g, 24);
        if (len < 10) return;
        drawArrow(ctx, ox, oy, ox + dx * len, oy + dy * len, color, width, head);
        placeTip(g, label, ox + dx * len, oy + dy * len, dx, dy, placed, {
          color,
          font: FONT_SMALL,
          height: 17,
          hud
        });
      };

      if (Math.abs(this.v) > 0.08) {
        lane(Math.sign(this.v), Math.abs(this.v), 0.22, 2.8, 10, palette.good, `v = ${fnum(this.v)} m/s`, baseOff);
      }
      if (Math.abs(this.a) > 0.05) {
        lane(Math.sign(this.a), Math.abs(this.a), 0.15, 2.4, 9, palette.accent2, `a = ${fnum(this.a)} m/s²`, baseOff + 28);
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

export default createInclineSim;
