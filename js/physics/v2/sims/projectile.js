/**
 * Sim Lab v2 — reference simulation: Projectile Motion
 * (js/physics/v2/sims/projectile.js)
 *
 * Sign conventions
 *  - Origin is the launch point's ground projection. x grows right (m),
 *    y grows up (m). Ground is y = 0.
 *  - Launch angle θ is measured from +x, counter-clockwise, in degrees.
 *  - g = 9.8 m/s² (NCTB), acting along −y. No drag (textbook model).
 *
 * Model
 *  - Exact constant-acceleration kinematics, integrated stepwise with the
 *    analytic per-step solution (no Euler drift):
 *        x += vx·dt,  y += vy·dt − ½g·dt²,  vy −= g·dt
 *  - Impact is solved exactly inside the step that crosses y = 0.
 *  - Closed-form values used for the readouts and view fitting:
 *        T = (u sinθ + √(u²sin²θ + 2gh₀)) / g
 *        R = u cosθ · T
 *        H = h₀ + (u sinθ)² / (2g)   (when u sinθ > 0)
 */

import { G, drawArrow, drawPill, formatNumber } from '../sim-runtime.js?v=1.0.36';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const DEG = Math.PI / 180;
const PATH_SAMPLES = 160;

function niceStep(span, target) {
  const raw = span / Math.max(1, target);
  const power = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))));
  const norm = raw / power;
  const multiplier = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return multiplier * power;
}

function buildPath(params, g) {
  const rad = params.angle * DEG;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const vx = params.u * cos;
  const vy = params.u * sin;
  const h0 = params.h0;
  const disc = vy * vy + 2 * g * h0;
  const flightT = disc <= 0 ? 0 : (vy + Math.sqrt(disc)) / g;
  const range = vx * flightT;
  const apexT = vy > 0 ? vy / g : 0;
  const apexH = h0 + (vy > 0 ? (vy * vy) / (2 * g) : 0);
  const apexX = vx * apexT;

  const px = new Float64Array(PATH_SAMPLES + 1);
  const py = new Float64Array(PATH_SAMPLES + 1);
  for (let i = 0; i <= PATH_SAMPLES; i += 1) {
    const t = flightT * (i / PATH_SAMPLES);
    px[i] = vx * t;
    py[i] = Math.max(0, h0 + vy * t - 0.5 * g * t * t);
  }
  return { px, py, flightT, range, apexH, apexX, cos, sin, vx, vy };
}

export function createProjectileSim() {
  return {
    id: 'projectile',
    title: 'Projectile Motion',
    category: 'Kinematics',

    params: [
      { key: 'u', label: 'Launch speed', unit: 'm/s', min: 5, max: 60, step: 0.5, default: 20 },
      { key: 'angle', label: 'Launch angle', unit: '°', min: 0, max: 85, step: 0.5, default: 30 },
      { key: 'h0', label: 'Launch height', unit: 'm', min: 0, max: 40, step: 0.5, default: 0 }
    ],

    overlays: [
      { key: 'vectors', label: 'Velocity vector', default: true },
      { key: 'components', label: 'vx / vy components', default: false },
      { key: 'trail', label: 'Trail', default: true },
      { key: 'markers', label: 'Apex & range', default: true }
    ],

    presets: [
      { name: '45° max range', values: { u: 20, angle: 45, h0: 0 } },
      { name: '30° textbook shot', values: { u: 20, angle: 30, h0: 0 } },
      { name: 'Horizontal from cliff', values: { u: 15, angle: 0, h0: 20 } },
      { name: 'Long shot', values: { u: 45, angle: 35, h0: 0 } }
    ],

    graph: {
      window: 6,
      series: [
        { key: 'x', label: 'x', unit: 'm' },
        { key: 'y', label: 'y', unit: 'm' },
        { key: 'v', label: 'v', unit: 'm/s' }
      ]
    },

    init(ctx) {
      this.G = ctx?.G || G;
      this.values = {
        u: 20,
        angle: 30,
        h0: 0,
        vectors: true,
        components: false,
        trail: true,
        markers: true
      };
      this._prevParams = null;
      this.ghost = null;
      this._ghostPath = null;
      this._allowGhost = false;
      this.reset();
    },

    reset() {
      const values = this.values;
      const params = { u: values.u, angle: values.angle, h0: values.h0 };

      if (this._allowGhost && this._prevParams && this._differs(this._prevParams, params)) {
        this.ghost = { ...this._prevParams };
        this._ghostPath = buildPath(this.ghost, this.G);
      }
      this._prevParams = params;

      const path = buildPath(params, this.G);
      this.path = path;
      this.vx0 = path.vx;
      this.vy0 = path.vy;
      this.x = 0;
      this.y = params.h0;
      this.vx = path.vx;
      this.vy = path.vy;
      this.t = 0;
      this.landed = path.flightT <= 1e-6;
      this.flightT = path.flightT;
      this.range = path.range;
      this.apexH = path.apexH;
      this.apexX = path.apexX;
      if (this.landed) {
        this.t = 0;
        this.y = 0;
      }
    },

    _differs(a, b) {
      return Math.abs(a.u - b.u) > 1e-9 || Math.abs(a.angle - b.angle) > 1e-9 || Math.abs(a.h0 - b.h0) > 1e-9;
    },

    onParamChange() {
      this.reset();
      return true;
    },

    step(dt) {
      if (this.landed) return;
      this._allowGhost = true;
      const g = this.G;
      const startT = this.t;
      const startY = this.y;
      const startVy = this.vy;

      this.x += this.vx * dt;
      this.y += this.vy * dt - 0.5 * g * dt * dt;
      this.vy -= g * dt;
      this.t += dt;

      if (this.y <= 0) {
        // Exact impact time inside this step: y0 + vy0·τ − ½gτ² = 0
        const disc = startVy * startVy + 2 * g * startY;
        const tau = disc <= 0 ? dt : (startVy + Math.sqrt(disc)) / g;
        const impactT = clamp(tau, 0, dt);
        this.x = this.vx * (startT + impactT);
        this.t = startT + impactT;
        this.y = 0;
        this.vy = startVy - g * impactT;
        this.landed = true;
      }
    },

    isFinished() {
      return this.landed;
    },

    readouts() {
      const g = this.G;
      const speed = Math.hypot(this.vx, this.vy);
      const ke = 0.5 * speed * speed;
      const pe = g * Math.max(0, this.y);
      const launchTotal = 0.5 * this.values.u * this.values.u + g * this.values.h0;
      const drift = launchTotal > 1e-9 ? Math.abs(ke + pe - launchTotal) / launchTotal * 100 : 0;
      return {
        values: [
          { key: 't', label: 'Time', value: this.t, unit: 's' },
          { key: 'x', label: 'Horizontal x', value: this.x, unit: 'm' },
          { key: 'y', label: 'Height y', value: this.y, unit: 'm' },
          { key: 'vx', label: 'vx', value: this.vx, unit: 'm/s' },
          { key: 'vy', label: 'vy', value: this.vy, unit: 'm/s' },
          { key: 'v', label: 'Speed', value: speed, unit: 'm/s' },
          { key: 'R', label: 'Range R', value: this.range, unit: 'm' },
          { key: 'H', label: 'Apex H', value: this.apexH, unit: 'm' },
          { key: 'T', label: 'Flight T', value: this.flightT, unit: 's' }
        ],
        equations: [
          `T = (u sinθ + √((u sinθ)² + 2gh₀)) / g = ${formatNumber(this.flightT, 3)} s`,
          `R = u cosθ · T = ${formatNumber(this.range, 3)} m`,
          `H = h₀ + (u sinθ)²/(2g) = ${formatNumber(this.apexH, 3)} m`
        ],
        series: { x: this.x, y: this.y, v: speed },
        energy: { ke, pe, loss: 0, total: ke + pe },
        __debug: { energyDriftPct: drift }
      };
    },

    getView() {
      const maxX = Math.max(1, this.range * 1.12);
      const maxY = Math.max(1, this.apexH * 1.3);
      return { xMin: -maxX * 0.03, xMax: maxX, yMin: -maxY * 0.14, yMax: maxY };
    },

    getHandles() {
      return [{ id: 'launch', x: 0, y: this.values.h0, r: 20 }];
    },

    dragHandle(id, point) {
      if (id !== 'launch' || !point) return false;
      const dx = point.x;
      const dy = point.y - this.values.h0;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.35) return false;
      const angle = dy < 0 ? 0 : clamp(Math.atan2(dy, dx) / DEG, 0, 85);
      const speed = clamp(dist * 2.5, 5, 60);
      if (Math.abs(angle - this.values.angle) < 0.05 && Math.abs(speed - this.values.u) < 0.05) return false;
      this.values.angle = Math.round(angle * 2) / 2;
      this.values.u = Math.round(speed * 2) / 2;
      this.reset();
      return true;
    },

    /* -------------------------------------------------------------- *
     * Rendering
     * -------------------------------------------------------------- */

    draw(g) {
      const { ctx, palette } = g;
      const view = this.getView();
      const scale = g.scale;
      const sx = g.sx;
      const sy = g.sy;

      this._drawGrid(g, view, scale);

      // Ground
      ctx.save();
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, sy(0));
      ctx.lineTo(g.w, sy(0));
      ctx.stroke();
      ctx.strokeStyle = palette.faint;
      ctx.lineWidth = 1;
      for (let px = 6; px < g.w; px += 12) {
        ctx.beginPath();
        ctx.moveTo(px, sy(0));
        ctx.lineTo(px - 6, sy(0) + 6);
        ctx.stroke();
      }
      ctx.restore();

      // Ghost of the previous shot
      if (this._ghostPath && this.values.trail) {
        const ghost = this._ghostPath;
        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = palette.muted;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.5;
        this._strokePath(g, ghost);
        ctx.restore();
      }

      // Full ideal path (faint) + travelled path (solid)
      if (this.path) {
        ctx.save();
        ctx.strokeStyle = palette.accent;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1.5;
        this._strokePath(g, this.path);
        ctx.restore();

        if (this.values.trail) {
          ctx.save();
          ctx.strokeStyle = palette.accent;
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 2.5;
          this._strokeTravelled(g, this.path);
          ctx.restore();
        }
      }

      // Apex + range markers
      if (this.values.markers) {
        if (this.apexH > this.values.h0 + 1e-6) {
          const ax = sx(this.apexX);
          const ay = sy(this.apexH);
          ctx.save();
          ctx.fillStyle = palette.accent2;
          ctx.beginPath();
          ctx.moveTo(ax, ay - 5);
          ctx.lineTo(ax + 5, ay);
          ctx.lineTo(ax, ay + 5);
          ctx.lineTo(ax - 5, ay);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          drawPill(ctx, palette, clamp(ax, 52, g.w - 52), ay - 28, `H = ${formatNumber(this.apexH, 3)} m`, {
            align: 'center',
            color: palette.accent2,
            font: '700 13.5px Inter, system-ui, sans-serif',
            height: 20
          });
        }
        if (this.range > 0.05) {
          const rx = sx(this.range);
          const ry = sy(0);
          ctx.save();
          ctx.strokeStyle = palette.accent2;
          ctx.setLineDash([3, 4]);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(rx, ry - 4);
          ctx.lineTo(rx, ry + 4);
          ctx.stroke();
          ctx.restore();
          drawPill(ctx, palette, rx, Math.min(g.h - 14, ry + 18), `R = ${formatNumber(this.range, 3)} m`, {
            align: 'center',
            color: palette.accent2,
            font: '700 13.5px Inter, system-ui, sans-serif',
            height: 20
          });
        }
      }

      // Launch angle arc
      const originX = sx(0);
      const originY = sy(this.values.h0);
      if (this.values.angle > 0.5) {
        ctx.save();
        ctx.strokeStyle = palette.muted;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(originX, originY, 30, -this.values.angle * DEG, 0);
        ctx.stroke();
        ctx.fillStyle = palette.muted;
        ctx.font = '600 13.5px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${formatNumber(this.values.angle, 3)}°`, originX + 44, originY - 16);
        ctx.restore();
      }

      // Projectile
      const px = sx(this.x);
      const py = sy(this.y);
      const radius = clamp(scale * 0.18, 5.5, 10);
      ctx.save();
      ctx.fillStyle = palette.accent;
      ctx.strokeStyle = palette.bg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Velocity vector + components
      const speed = Math.hypot(this.vx, this.vy);
      if (this.values.vectors && speed > 0.05 && !this.landed) {
        const maxLen = Math.min(120, Math.min(g.w, g.h) * 0.3);
        const vectorScale = Math.min(4.2, maxLen / Math.max(1, speed));
        const ex = px + this.vx * vectorScale;
        const ey = py - this.vy * vectorScale;
        drawArrow(ctx, px, py, ex, ey, palette.good, 2.4, 9);
        const dx = ex - px;
        const dy = ey - py;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const labelX = px + dx * 0.72 + nx * 18;
        const labelY = py + dy * 0.72 + ny * 18;
        drawPill(ctx, palette, labelX, labelY, `${formatNumber(speed, 3)} m/s`, {
          align: 'center',
          color: palette.good,
          font: '700 13.5px Inter, system-ui, sans-serif',
          height: 20
        });

        if (this.values.components) {
          const cx = px + this.vx * vectorScale;
          const cy = py - this.vy * vectorScale;
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = palette.muted;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(cx, py);
          ctx.lineTo(cx, cy);
          ctx.stroke();
          ctx.restore();
          drawArrow(ctx, px, py, cx, py, palette.violet, 2, 7);
          drawArrow(ctx, cx, py, cx, cy, palette.accent2, 2, 7);
          drawPill(ctx, palette, cx, py + 14, `vx ${formatNumber(this.vx, 3)}`, {
            align: 'center',
            color: palette.violet,
            font: '700 12px Inter, system-ui, sans-serif',
            height: 18
          });
          drawPill(ctx, palette, cx + 8, (py + cy) / 2, `vy ${formatNumber(this.vy, 3)}`, {
            color: palette.accent2,
            font: '700 12px Inter, system-ui, sans-serif',
            height: 18
          });
        }
      }

      // Launch handle
      const handle = this.getHandles()[0];
      const hx = sx(handle.x);
      const hy = sy(handle.y);
      ctx.save();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(hx, hy, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (!this.values.components) {
        drawPill(ctx, palette, hx + 18, hy + 20, 'drag to aim', {
          color: palette.muted,
          font: '600 12px Inter, system-ui, sans-serif',
          height: 18
        });
      }

      // Status
      if (this.landed) {
        const text = `Landed · T = ${formatNumber(this.flightT, 3)} s`;
        drawPill(ctx, palette, g.w - 10, 18, text, {
          align: 'right',
          color: palette.fg,
          font: '700 13.5px Inter, system-ui, sans-serif',
          height: 22
        });
      }

      // Scale bar
      const step = niceStep(view.xMax - view.xMin, 6);
      const barPx = step * scale;
      const barY = g.h - 16;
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
      ctx.font = '600 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${formatNumber(step, 2)} m`, 12, barY - 9);
      ctx.restore();
    },

    _drawGrid(g, view, scale) {
      const { ctx, palette } = g;
      const xStep = niceStep(view.xMax - view.xMin, 7);
      const yStep = niceStep(view.yMax - view.yMin, 5);
      ctx.save();
      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      ctx.font = '600 11.5px Inter, system-ui, sans-serif';
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'center';
      for (let x = Math.ceil(view.xMin / xStep) * xStep; x <= view.xMax; x += xStep) {
        const px = g.sx(x);
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, g.h);
        ctx.stroke();
        if (Math.abs(x) > 1e-9) ctx.fillText(formatNumber(x, 2), px, g.h - 4);
      }
      ctx.textAlign = 'right';
      for (let y = Math.ceil(view.yMin / yStep) * yStep; y <= view.yMax; y += yStep) {
        const py = g.sy(y);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(g.w, py);
        ctx.stroke();
        ctx.fillText(formatNumber(y, 2), 28, py);
      }
      ctx.restore();
    },

    _strokePath(g, path) {
      const { ctx } = g;
      ctx.beginPath();
      for (let i = 0; i <= PATH_SAMPLES; i += 1) {
        const x = g.sx(path.px[i]);
        const y = g.sy(path.py[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    },

    _strokeTravelled(g, path) {
      const { ctx } = g;
      const flight = path.flightT || 1e-6;
      const progress = clamp(this.t / flight, 0, 1) * PATH_SAMPLES;
      const last = Math.floor(progress);
      ctx.beginPath();
      for (let i = 0; i <= last; i += 1) {
        const x = g.sx(path.px[i]);
        const y = g.sy(path.py[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      if (last < PATH_SAMPLES) {
        const frac = progress - last;
        const x0 = path.px[last];
        const y0 = path.py[last];
        const x1 = path.px[last + 1];
        const y1 = path.py[last + 1];
        ctx.lineTo(g.sx(x0 + (x1 - x0) * frac), g.sy(y0 + (y1 - y0) * frac));
      }
      ctx.stroke();
    },

    destroy() {
      this.path = null;
      this.ghost = null;
      this._ghostPath = null;
    }
  };
}

export default createProjectileSim;
