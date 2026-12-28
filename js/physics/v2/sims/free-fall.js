/**
 * Sim Lab v2 — Free Fall (js/physics/v2/sims/free-fall.js)
 *
 * Sign conventions
 *  - y grows up (m); the ground is y = 0; the ball is released at y = h₀.
 *  - u is the initial vertical velocity (+ up, − down), in m/s.
 *  - g = 9.8 m/s² (NCTB), acting along −y.
 *
 * Model
 *  - Optional linear air drag:  dv/dt = −g − b·v  (b in 1/s).
 *    Terminal velocity is v_t = g/b, so b = 1.0 gives the textbook 9.8 m/s.
 *  - Both cases are integrated with their exact per-step solution, so the
 *    vacuum run conserves energy to machine precision:
 *        vacuum:  y += u·dt − ½g·dt²,             v −= g·dt
 *        drag:    y += (v + v_t)(1 − e^(−b·dt))/b − v_t·dt,
 *                 v  = (v + v_t)e^(−b·dt) − v_t
 *  - When a step crosses y = 0 the impact is solved exactly inside it
 *    (quadratic root in vacuum, bisection for the drag solution).
 *  - Closed-form reference values (no air) drive the ghost column:
 *        T = (u + √(u² + 2gh₀)) / g,   v_impact = −√(u² + 2gh₀)
 *        H = h₀ + u²/(2g)  when u > 0
 */

import { G, drawArrow, drawPill, formatNumber } from '../sim-runtime.js?v=1.0.36';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const H_MAX = 100;
const U_MAX = 20;
const THROW_SCALE = 0.5; // metres of arrow per m/s of initial velocity
const VAC_SAMPLES = 64;
const TRAIL_CAP = 900;
const TRAIL_INTERVAL = 0.018;

function niceStep(span, target) {
  const raw = span / Math.max(1, target);
  const power = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))));
  const norm = raw / power;
  const multiplier = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return multiplier * power;
}

/* ------------------------------------------------------------------ *
 * Analytic solutions
 * ------------------------------------------------------------------ */

/** Exact vacuum solution for the current launch. */
function vacuumSolution(h0, u, g) {
  const disc = Math.max(0, u * u + 2 * g * h0);
  const impact = Math.sqrt(disc);
  const T = (u + impact) / g;
  return {
    T,
    impactV: -impact,
    apexY: h0 + (u > 0 ? (u * u) / (2 * g) : 0),
    apexT: u > 0 ? u / g : 0
  };
}

/** Height under linear drag at time t. */
function heightAt(t, h0, u, b, g) {
  if (b <= 1e-9) return h0 + u * t - 0.5 * g * t * t;
  const vt = g / b;
  return h0 + ((u + vt) * (1 - Math.exp(-b * t))) / b - vt * t;
}

/** Exact drag solution: flight time, impact speed, apex, terminal speed. */
function airSolution(h0, u, b, g) {
  if (b <= 1e-9) return { ...vacuumSolution(h0, u, g), terminal: Infinity };

  const vt = g / b;
  const apexT = u > 0 ? Math.log(1 + (b * u) / g) / b : 0;
  const apexY = heightAt(apexT, h0, u, b, g);

  let T = 0;
  if (h0 > 1e-9 || u > 0) {
    let lo = 0;
    let hi = 600;
    for (let i = 0; i < 80; i += 1) {
      const mid = (lo + hi) / 2;
      if (heightAt(mid, h0, u, b, g) > 0) lo = mid;
      else hi = mid;
    }
    T = (lo + hi) / 2;
  }
  const impactV = (u + vt) * Math.exp(-b * T) - vt;
  return { T, impactV, apexY, apexT, terminal: vt };
}

/* ------------------------------------------------------------------ */

export function createFreeFallSim() {
  return {
    id: 'free-fall',
    title: 'Free Fall',
    category: 'Kinematics',
    hint: 'Drag the ring to set the drop height (or the arrow tip to throw it), then press Play.',

    params: [
      { key: 'h0', label: 'Release height', unit: 'm', min: 0, max: H_MAX, step: 0.5, default: 20 },
      { key: 'u', label: 'Initial velocity', unit: 'm/s', min: -U_MAX, max: U_MAX, step: 0.5, default: 0 },
      { key: 'drag', label: 'Air drag b', unit: '1/s', min: 0, max: 1.2, step: 0.05, default: 0 }
    ],

    overlays: [
      { key: 'vectors', label: 'Velocity & g', default: true },
      { key: 'trail', label: 'Trail', default: true },
      { key: 'markers', label: 'Apex & impact', default: true },
      { key: 'vacuum', label: 'No-air reference', default: true }
    ],

    presets: [
      { name: 'Drop from 20 m', values: { h0: 20, u: 0, drag: 0 } },
      { name: 'Thrown down 10 m/s', values: { h0: 30, u: -10, drag: 0 } },
      { name: 'Thrown up 15 m/s', values: { h0: 2, u: 15, drag: 0 } },
      { name: 'Terminal speed b = 1', values: { h0: 60, u: 0, drag: 1 } },
      { name: 'Skydiver b = 1.2', values: { h0: 100, u: 0, drag: 1.2 } }
    ],

    graph: {
      window: 6,
      series: [
        { key: 'y', label: 'y', unit: 'm' },
        { key: 'v', label: 'v', unit: 'm/s' },
        { key: 'a', label: 'a', unit: 'm/s²' }
      ]
    },

    init(ctx) {
      this.G = ctx?.G || G;
      this.values = {
        h0: 20,
        u: 0,
        drag: 0,
        vectors: true,
        trail: true,
        markers: true,
        vacuum: true
      };
      this._aspect = 1.1;
      this._trailY = new Float64Array(TRAIL_CAP);
      this._trailT = new Float64Array(TRAIL_CAP);
      this._vacY = new Float64Array(VAC_SAMPLES + 1);
      this.reset();
    },

    reset() {
      const { h0, u, drag } = this.values;
      const g = this.G;
      const b = Math.max(0, drag);

      this.vac = vacuumSolution(h0, u, g);
      this.air = airSolution(h0, u, b, g);
      this.T = this.air.T;
      this.impactV = this.air.impactV;
      this.apexY = Math.max(h0, this.air.apexY);
      this.terminal = this.air.terminal;

      this.y = h0;
      this.vy = u;
      this.t = 0;
      this.landed = this.T <= 1e-9;
      if (this.landed) this.y = 0;

      // Trail + ghost path are precomputed so nothing allocates while running.
      this.trailN = 1;
      this._trailY[0] = this.y;
      this._trailT[0] = 0;
      this._trailMark = 0;

      const vacT = Math.max(1e-6, this.vac.T);
      for (let i = 0; i <= VAC_SAMPLES; i += 1) {
        const time = vacT * (i / VAC_SAMPLES);
        this._vacY[i] = Math.max(0, heightAt(time, h0, u, 0, g));
      }
      this._vacT = vacT;
    },

    onParamChange() {
      return true;
    },

    /* -------------------------------------------------------------- *
     * Physics
     * -------------------------------------------------------------- */

    step(dt) {
      if (this.landed) return;
      const g = this.G;
      const b = Math.max(0, this.values.drag);
      const startY = this.y;
      const startV = this.vy;
      const startT = this.t;

      if (b <= 1e-9) {
        this.y = startY + startV * dt - 0.5 * g * dt * dt;
        this.vy = startV - g * dt;
      } else {
        const vt = g / b;
        const decay = Math.exp(-b * dt);
        this.y = startY + ((startV + vt) * (1 - decay)) / b - vt * dt;
        this.vy = (startV + vt) * decay - vt;
      }
      this.t = startT + dt;

      if (this.y <= 0) {
        const tau = b <= 1e-9
          ? clamp((startV + Math.sqrt(Math.max(0, startV * startV + 2 * g * startY))) / g, 0, dt)
          : this._impactTau(startY, startV, b, g, dt);

        this.t = startT + tau;
        this.y = 0;
        this.vy = b <= 1e-9
          ? startV - g * tau
          : (startV + g / b) * Math.exp(-b * tau) - g / b;
        this.landed = true;
        this.impactV = this.vy;
        this._pushTrail(true);
        return;
      }

      this._pushTrail(false);
    },

    /** Solve y(τ) = 0 for 0 ≤ τ ≤ dt with the exact drag height law. */
    _impactTau(y0, v0, b, g, dt) {
      let lo = 0;
      let hi = dt;
      for (let i = 0; i < 40; i += 1) {
        const mid = (lo + hi) / 2;
        if (heightAt(mid, y0, v0, b, g) > 0) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    },

    _pushTrail(force) {
      if (!this.values.trail) return;
      if (this.trailN >= TRAIL_CAP) return;
      if (!force && this.t - this._trailMark < TRAIL_INTERVAL) return;
      this._trailMark = this.t;
      this._trailY[this.trailN] = this.y;
      this._trailT[this.trailN] = this.t;
      this.trailN += 1;
    },

    isFinished() {
      return this.landed;
    },

    /* -------------------------------------------------------------- *
     * Data
     * -------------------------------------------------------------- */

    readouts() {
      const g = this.G;
      const b = Math.max(0, this.values.drag);
      const speed = Math.abs(this.vy);
      const accel = -g - b * this.vy;
      const ke = 0.5 * speed * speed;
      const pe = g * Math.max(0, this.y);
      const launch = 0.5 * this.values.u * this.values.u + g * this.values.h0;
      const loss = Math.max(0, launch - (ke + pe));
      const drift = b <= 1e-9 && launch > 1e-9 ? (Math.abs(ke + pe - launch) / launch) * 100 : 0;

      const air = b > 1e-9;
      return {
        values: [
          { key: 't', label: 'Time', value: this.t, unit: 's' },
          { key: 'y', label: 'Height y', value: this.y, unit: 'm' },
          { key: 'v', label: 'Velocity v', value: this.vy, unit: 'm/s' },
          { key: 'speed', label: 'Speed |v|', value: speed, unit: 'm/s' },
          { key: 'a', label: 'Acceleration', value: accel, unit: 'm/s²' },
          { key: 'T', label: air ? 'Flight T (air)' : 'Flight T', value: this.T, unit: 's' },
          { key: 'vi', label: 'Impact speed', value: Math.abs(this.impactV), unit: 'm/s' },
          { key: 'H', label: 'Apex H', value: this.apexY, unit: 'm' },
          { key: 'vt', label: 'Terminal speed', value: this.terminal === Infinity ? NaN : this.terminal, unit: 'm/s' }
        ],
        equations: [
          'y(t) = h₀ + u·t − ½·g·t²',
          air
            ? `a = −g − b·v   ·   v_t = g/b = ${formatNumber(this.terminal, 3)} m/s`
            : `v = u − g·t   ·   v_impact = −√(u² + 2gh₀) = ${formatNumber(this.impactV, 3)} m/s`,
          air
            ? `T_vac = ${formatNumber(this.vac.T, 3)} s  →  T_air = ${formatNumber(this.T, 3)} s`
            : `T = (u + √(u² + 2gh₀)) / g = ${formatNumber(this.T, 3)} s`
        ],
        series: { y: this.y, v: this.vy, a: accel },
        energy: { ke, pe, loss, total: ke + pe + loss },
        __debug: { energyDriftPct: drift }
      };
    },

    getView() {
      const h0 = this.values.h0;
      const u = this.values.u;
      const top = Math.max(h0, this.apexY || h0, h0 + Math.max(0, u) * THROW_SCALE);
      const yMax = Math.max(2, top * 1.12 + 0.6);
      const yMin = -Math.max(0.6, yMax * 0.075);
      const span = yMax - yMin;
      const aspect = clamp(this._aspect || 1.1, 0.7, 2.6);
      const xSpan = clamp(span * aspect, 5.5, 300);
      return { xMin: -xSpan / 2, xMax: xSpan / 2, yMin, yMax };
    },

    getHandles() {
      const handles = [{ id: 'release', x: 0, y: this.values.h0, r: 20 }];
      const tip = this._throwTipWorld();
      if (Math.abs(this.values.u) >= 3) {
        handles.push({ id: 'throw', x: 0, y: Math.max(0.35, tip), r: 18 });
      }
      return handles;
    },

    _throwTipWorld() {
      return this.values.h0 + this.values.u * THROW_SCALE;
    },

    dragHandle(id, point) {
      if (!point) return false;

      if (id === 'release') {
        const next = clamp(Math.round(point.y * 2) / 2, 0, H_MAX);
        if (Math.abs(next - this.values.h0) < 1e-9) return false;
        this.values.h0 = next;
        this.reset();
        return true;
      }

      if (id === 'throw') {
        const raw = (point.y - this.values.h0) / THROW_SCALE;
        const next = clamp(Math.round(raw * 2) / 2, -U_MAX, U_MAX);
        if (Math.abs(next - this.values.u) < 1e-9) return false;
        this.values.u = next;
        this.reset();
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

      const livePx = g.sx(0);
      const ghostPx = g.w * 0.24;
      const rulerPx = g.w * 0.81;
      const groundY = g.sy(0);
      const b = Math.max(0, this.values.drag);
      const showGhost = Boolean(this.values.vacuum) && b > 0.01;
      const radius = clamp(g.scale * 0.14, 6, 13);

      this._backdrop(g, rulerPx, groundY);

      // Shaft: where the ball is allowed to move.
      ctx.save();
      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.75;
      ctx.setLineDash([2, 7]);
      ctx.beginPath();
      ctx.moveTo(livePx, g.sy(this.values.h0));
      ctx.lineTo(livePx, groundY);
      ctx.stroke();
      ctx.restore();

      // No-air reference column.
      if (showGhost) {
        this._ghost(g, ghostPx);
      }

      // Trail (screen-space, oldest first).
      if (this.values.trail) {
        ctx.save();
        ctx.fillStyle = palette.accent;
        for (let i = 0; i < this.trailN; i += 1) {
          const frac = (i + 1) / this.trailN;
          const y = g.sy(this._trailY[i]);
          if (y < -20 || y > g.h + 20) continue;
          ctx.globalAlpha = 0.06 + frac * 0.35;
          ctx.beginPath();
          ctx.arc(livePx, y, 1.4 + frac * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const px = livePx;
      const py = g.sy(this.y);

      // Ground shadow: tight when low, broad and faint when high.
      if (!this.landed) {
        const frac = clamp(this.y / Math.max(1, this.apexY), 0, 1);
        const rx = radius * (1.8 - 0.9 * frac);
        ctx.save();
        ctx.globalAlpha = 0.22 * (1 - 0.55 * frac);
        ctx.fillStyle = palette.axis;
        ctx.beginPath();
        ctx.ellipse(px, groundY - 2, rx, Math.max(1.6, rx * 0.26), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Apex + impact markers.
      if (this.values.markers) {
        this._markers(g, livePx, ghostPx, rulerPx, groundY);
      }

      // Ball.
      ctx.save();
      ctx.fillStyle = palette.accent;
      ctx.strokeStyle = palette.bg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(px - radius * 0.3, py - radius * 0.32, Math.max(1.4, radius * 0.24), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Height pill next to the ball while it moves.
      if (this.t > 0.02 && !this.landed) {
        drawPill(ctx, palette, px + radius + 12, py - radius - 12, `y = ${formatNumber(this.y, 3)} m`, {
          color: palette.fg,
          font: '700 12px Inter, system-ui, sans-serif',
          height: 20
        });
      }

      if (this.values.vectors) {
        this._vectors(g, px, py, radius, groundY);
      }

      this._controls(g, livePx);

      if (this.landed && this.values.markers) {
        this._impactBurst(g, livePx, groundY, radius);
      }

      // Status.
      const phase = this.landed
        ? 'Landed'
        : this.t < 1e-9
          ? 'Ready'
          : Math.abs(this.vy) < 0.35
            ? 'Apex'
            : this.vy > 0
              ? 'Rising'
              : 'Falling';
      drawPill(ctx, palette, g.w - 10, 16, `${phase} · t = ${formatNumber(this.t, 3)} s`, {
        align: 'right',
        color: this.landed ? palette.good : palette.fg,
        font: '700 12px Inter, system-ui, sans-serif',
        height: 22
      });

      if (this.t < 1e-9 && !this.landed) {
        drawPill(ctx, palette, g.w - 10, g.h - 14, 'drag the rings · Play to drop', {
          align: 'right',
          color: palette.muted,
          font: '600 11.5px Inter, system-ui, sans-serif',
          height: 18
        });
      }
    },

    _backdrop(g, rulerPx, groundY) {
      const { ctx, palette } = g;
      const yMax = g.yMax;
      const yMin = g.wy(g.h);
      const step = niceStep(Math.max(1e-6, yMax - yMin), 6);

      // Horizontal rules (labels live on the height ruler).
      ctx.save();
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'left';
      ctx.lineWidth = 1;
      for (let value = Math.ceil(yMin / step) * step; value <= yMax + 1e-9; value += step) {
        const y = g.sy(value);
        ctx.strokeStyle = value === 0 ? palette.axis : palette.grid;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(g.w, y);
        ctx.stroke();
      }
      ctx.restore();

      // Ground.
      ctx.save();
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(g.w, groundY);
      ctx.stroke();
      ctx.strokeStyle = palette.faint;
      ctx.lineWidth = 1;
      for (let x = 4; x < g.w; x += 11) {
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.lineTo(x - 7, groundY + 8);
        ctx.stroke();
      }
      ctx.restore();

      // Height ruler on the right.
      ctx.save();
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(rulerPx, g.sy(yMax));
      ctx.lineTo(rulerPx, groundY);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let value = 0; value <= yMax + 1e-9; value += step) {
        const y = g.sy(value);
        ctx.beginPath();
        ctx.moveTo(rulerPx, y);
        ctx.lineTo(rulerPx + (Math.abs(value) < 1e-9 ? 8 : 5), y);
        ctx.stroke();
        ctx.fillText(`${formatNumber(value, 2)} m`, rulerPx - 6, y);
      }
      ctx.restore();

      // Scale bar, bottom-left.
      const barPx = step * g.scale;
      const barY = g.h - 10;
      if (barPx > 20 && barPx < g.w * 0.5) {
        ctx.save();
        ctx.strokeStyle = palette.muted;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(12, barY);
        ctx.lineTo(12 + barPx, barY);
        ctx.moveTo(12, barY - 4);
        ctx.lineTo(12, barY + 4);
        ctx.moveTo(12 + barPx, barY - 4);
        ctx.lineTo(12 + barPx, barY + 4);
        ctx.stroke();
        ctx.fillStyle = palette.muted;
        ctx.font = '600 11.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${formatNumber(step, 2)} m`, 12, barY - 9);
        ctx.restore();
      }
    },

    _ghost(g, ghostPx) {
      const { ctx, palette } = g;
      ctx.save();
      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 6]);
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      for (let i = 0; i <= VAC_SAMPLES; i += 1) {
        const y = g.sy(this._vacY[i]);
        if (i === 0) ctx.moveTo(ghostPx, y);
        else ctx.lineTo(ghostPx, y);
      }
      ctx.stroke();
      ctx.restore();

      const t = Math.min(this.t, this._vacT);
      const y = Math.max(0, heightAt(t, this.values.h0, this.values.u, 0, this.G));
      const py = g.sy(y);
      ctx.save();
      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ghostPx, py, 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = palette.muted;
      ctx.fill();
      ctx.restore();

      drawPill(ctx, palette, ghostPx, 16, 'no air', {
        align: 'center',
        color: palette.muted,
        font: '700 11px Inter, system-ui, sans-serif',
        height: 18
      });
      drawPill(ctx, palette, g.sx(0), 16, 'with drag', {
        align: 'center',
        color: palette.muted,
        font: '700 11px Inter, system-ui, sans-serif',
        height: 18
      });
    },

    _markers(g, livePx, ghostPx, rulerPx, groundY) {
      const { ctx, palette } = g;
      if (this.values.u > 0 && this.apexY > this.values.h0 + 0.05) {
        const y = g.sy(this.apexY);
        ctx.save();
        ctx.strokeStyle = palette.accent2;
        ctx.globalAlpha = 0.5;
        ctx.setLineDash([3, 5]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ghostPx, y);
        ctx.lineTo(rulerPx, y);
        ctx.stroke();
        ctx.restore();
        drawPill(ctx, palette, livePx + 14, y - 11, `H = ${formatNumber(this.apexY, 3)} m`, {
          color: palette.accent2,
          font: '700 11.5px Inter, system-ui, sans-serif',
          height: 18
        });
      }
      if (this.landed) {
        drawPill(ctx, palette, livePx + 18, groundY - 16, `v_imp = ${formatNumber(Math.abs(this.impactV), 3)} m/s`, {
          color: palette.good,
          font: '700 11.5px Inter, system-ui, sans-serif',
          height: 18
        });
      }
    },

    _vectors(g, px, py, radius, groundY) {
      const { ctx, palette } = g;
      const speed = Math.abs(this.vy);
      if (speed > 0.2 && !this.landed) {
        const maxLen = Math.min(150, g.h * 0.3);
        const k = Math.min(7, maxLen / Math.max(1, speed));
        const len = Math.max(12, speed * k);
        const dir = this.vy >= 0 ? -1 : 1;
        const startY = py + dir * radius * 0.4;
        const endY = py + dir * (radius * 0.4 + len);
        drawArrow(ctx, px, startY, px, endY, palette.good, 2.4, 9);
        drawPill(ctx, palette, px + 14, endY, `v = ${formatNumber(speed, 3)} m/s`, {
          align: 'left',
          color: palette.good,
          font: '700 11.5px Inter, system-ui, sans-serif',
          height: 18
        });
      }

      // Gravity always points down; air drag adds a term opposite to motion.
      const ax = px - 30;
      drawArrow(ctx, ax, py, ax, Math.min(groundY - 4, py + 34), palette.accent2, 2, 7);
      drawPill(ctx, palette, ax - 4, Math.min(groundY - 6, py + 34) - 4, 'g', {
        align: 'right',
        color: palette.accent2,
        font: '700 11.5px Inter, system-ui, sans-serif',
        height: 16
      });
    },

    _controls(g, livePx) {
      const { ctx, palette } = g;
      const hx = livePx;
      const hy = g.sy(this.values.h0);
      const u = this.values.u;

      // Initial-velocity arrow (the throw handle sits on its tip).
      const tipWorld = clamp(this._throwTipWorld(), 0.3, g.yMax * 0.99);
      const tipY = g.sy(tipWorld);
      if (Math.abs(u) > 0.2) {
        drawArrow(ctx, hx, hy, hx, tipY, palette.accent2, 2.4, 9);
        drawPill(ctx, palette, hx + 16, tipY, `u = ${formatNumber(u, 3)} m/s`, {
          color: palette.accent2,
          font: '700 11.5px Inter, system-ui, sans-serif',
          height: 18
        });
      }

      if (Math.abs(u) >= 3) {
        this._ring(ctx, palette, hx, tipY, 9, palette.accent2);
      }

      // Release-height ring. Its label is only shown at rest or after landing
      // so it never crowds the live height pill during the fall.
      this._ring(ctx, palette, hx, hy, 10, palette.accent);
      if (this.t < 0.02 || this.landed) {
        drawPill(ctx, palette, hx + 18, hy + 18, `h₀ = ${formatNumber(this.values.h0, 3)} m`, {
          color: palette.fg,
          font: '700 11.5px Inter, system-ui, sans-serif',
          height: 18
        });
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

    _impactBurst(g, px, groundY, radius) {
      const { ctx, palette } = g;
      ctx.save();
      ctx.strokeStyle = palette.good;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, groundY, radius + 7, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(px, groundY, radius + 15, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();
    },

    destroy() {
      this._trailY = null;
      this._trailT = null;
      this._vacY = null;
    }
  };
}

export default createFreeFallSim;
