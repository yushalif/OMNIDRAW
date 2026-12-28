/**
 * Preset 9 — Charged Particle in Uniform E & B Fields
 * RK4 on the Lorentz force; B points out of the page.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';
import { rk4Step } from '../core/integrators.js?v=1.0.37';

export class ChargedSim extends BaseSimulation {
  constructor() {
    super({
      id: 'charged',
      name: 'Charged Particle in E & B',
      category: 'Fields & Orbits',
      blurb: 'Lorentz force with uniform E (vertical) and B (out of page).'
    });
    this.defineParams([
      { key: 'q', label: 'Charge q', min: -5, max: 5, step: 0.1, value: 1, unit: 'C' },
      { key: 'm', label: 'Mass m', min: 0.2, max: 5, step: 0.05, value: 1, unit: 'kg' },
      { key: 'v0', label: 'Initial speed v₀', min: 0, max: 20, step: 0.1, value: 6, unit: 'm/s' },
      { key: 'E', label: 'Electric field E', min: 0, max: 12, step: 0.1, value: 0, unit: 'N/C' },
      { key: 'B', label: 'Magnetic field B (out of page)', min: -6, max: 6, step: 0.1, value: 1.5, unit: 'T' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: true,
      ghosts: false,
      velocity: true,
      acceleration: true,
      netForce: true,
      forces: false
    };
    this.trackedIds = ['charge'];
    this.ghostDt = 0.35;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.pos = { x: -2, y: 3 };
    this.vel = { x: this.values.v0, y: 0 };
    this.finished = false;
    this.syncBodies();
  }

  acceleration(pos, vel) {
    const q = this.values.q;
    const m = this.values.m;
    const E = this.values.E;
    const B = this.values.B;
    const fx = q * (vel.y * B);
    const fy = q * (E - vel.x * B);
    return { x: fx / m, y: fy / m, fx, fy };
  }

  step(dt) {
    if (this.finished) return;
    this.time += dt;
    const derive = (_t, s) => {
      const a = this.acceleration({ x: s[0], y: s[1] }, { x: s[2], y: s[3] });
      return [s[2], s[3], a.x, a.y];
    };
    const next = rk4Step([this.pos.x, this.pos.y, this.vel.x, this.vel.y], this.time, dt, derive);
    this.pos = { x: next[0], y: next[1] };
    this.vel = { x: next[2], y: next[3] };
    if (Math.hypot(this.pos.x, this.pos.y) > 80) this.finished = true;
    this.syncBodies();
  }

  syncBodies() {
    const q = this.values.q;
    const m = this.values.m;
    const B = this.values.B;
    const E = this.values.E;
    const acc = this.acceleration(this.pos, this.vel);
    const speed = Math.hypot(this.vel.x, this.vel.y);
    const forceMag = Math.hypot(acc.fx, acc.fy);
    const lorenz = { x: acc.fx, y: acc.fy };
    const radius = Math.abs(q * B) > 1e-6 ? (m * speed) / Math.abs(q * B) : Infinity;
    const cyclotron = Math.abs(q * B) > 1e-6 ? (2 * Math.PI * m) / Math.abs(q * B) : 0;

    this.bodies = [
      {
        id: 'charge',
        x: this.pos.x,
        y: this.pos.y,
        radius: 0.42,
        color: q >= 0 ? '#ef4444' : '#2563eb',
        charge: q >= 0 ? '+' : '−',
        label: `${q >= 0 ? '+' : '−'}${Math.abs(q).toFixed(1)} C`,
        track: true,
        vel: { ...this.vel },
        acc: { x: acc.x, y: acc.y },
        netForce: lorenz,
        forces: { lorentz: lorenz }
      }
    ];

    const KE = 0.5 * m * speed * speed;
    const PE = -q * E * (this.pos.y - 1.5);
    this.metrics = {
      x: this.pos.x,
      y: this.pos.y,
      vx: this.vel.x,
      vy: this.vel.y,
      speed,
      a: Math.hypot(acc.x, acc.y),
      KE,
      PE,
      E: KE + PE,
      radius
    };

    this.telemetry = [
      { label: 'Speed |v|', value: speed.toFixed(2), unit: 'm/s', color: '#0ea5e9' },
      { label: 'vₓ / v_y', value: `${this.vel.x.toFixed(1)} / ${this.vel.y.toFixed(1)}`, unit: 'm/s' },
      { label: 'Lorentz force', value: forceMag.toFixed(2), unit: 'N', color: '#ec4899' },
      { label: 'Cyclotron radius', value: Number.isFinite(radius) ? radius.toFixed(2) : '∞', unit: 'm', color: '#14b8a6' },
      { label: 'Cyclotron period', value: cyclotron ? cyclotron.toFixed(2) : '—', unit: 's' },
      { label: 'q / m', value: (q / m).toFixed(2), unit: 'C/kg' },
      { label: 'KE', value: KE.toFixed(2), unit: 'J' },
      { label: 'KE + U_E', value: (KE + PE).toFixed(2), unit: 'J', color: '#8b5cf6' }
    ];
    this.plotSeries = [
      { key: 'speed', label: 'speed (m/s)', color: '#0ea5e9' },
      { key: 'KE', label: 'KE (J)', color: '#f59e0b' }
    ];
  }

  isFinished() {
    return this.finished;
  }

  getView() {
    return { xMin: -9, xMax: 9, yMin: -6, yMax: 9 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const E = this.values.E;
    const B = this.values.B;
    const view = this.getView();
    ctx.save();

    if (Math.abs(E) > 0.001) {
      ctx.strokeStyle = 'rgba(245,158,11,0.5)';
      ctx.fillStyle = 'rgba(245,158,11,0.7)';
      ctx.lineWidth = 1.2;
      for (let x = -8.8; x <= 8.8; x += 2.4) {
        for (let y = -4.8; y <= 8.8; y += 2.4) {
          const a = mapper.toScreen(x, y - 0.25);
          const b = mapper.toScreen(x, y + 0.25);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          // arrow head
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x - 3, b.y + 6);
          ctx.lineTo(b.x + 3, b.y + 6);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.fillStyle = '#d97706';
      ctx.font = '700 10px Inter, sans-serif';
      ctx.textAlign = 'left';
      const l = mapper.toScreen(view.xMin + 0.4, view.yMax - 0.6);
      ctx.fillText('E field ↑', l.x, l.y);
    }

    if (Math.abs(B) > 0.001) {
      ctx.strokeStyle = 'rgba(20,184,166,0.7)';
      ctx.fillStyle = 'rgba(20,184,166,0.7)';
      ctx.lineWidth = 1.2;
      for (let x = -8.8; x <= 8.8; x += 2.4) {
        for (let y = -4.8; y <= 8.8; y += 2.4) {
          const p = mapper.toScreen(x + 1.2, y + 1.2);
          if (B > 0) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.moveTo(p.x - 2.4, p.y - 2.4);
            ctx.lineTo(p.x + 2.4, p.y + 2.4);
            ctx.moveTo(p.x + 2.4, p.y - 2.4);
            ctx.lineTo(p.x - 2.4, p.y + 2.4);
            ctx.stroke();
          }
        }
      }
      ctx.fillStyle = '#0f766e';
      ctx.font = '700 10px Inter, sans-serif';
      ctx.textAlign = 'right';
      const l = mapper.toScreen(view.xMax - 0.4, view.yMax - 0.6);
      ctx.fillText(`B ${B > 0 ? 'out of page ⊙' : 'into page ⊗'}`, l.x, l.y);
    }

    ctx.fillStyle = palette.muted;
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('uniform fields · whiteboard axes in metres', mapper.toScreen(-8.4, -5.2).x, mapper.toScreen(-8.4, -5.2).y);
    ctx.restore();
  }

  getHandles() {
    return [{ id: 'charge', x: this.pos.x, y: this.pos.y, r: 10, label: 'charge', color: this.values.q >= 0 ? '#ef4444' : '#2563eb' }];
  }

  dragHandle(id, point) {
    if (id !== 'charge') return false;
    this.pos = { x: point.x, y: point.y };
    this.finished = false;
    this.syncBodies();
    return true;
  }

  captureState() {
    return { pos: { ...this.pos }, vel: { ...this.vel }, finished: this.finished };
  }

  restoreState(state) {
    if (!state) return;
    this.pos = { ...state.pos };
    this.vel = { ...state.vel };
    this.finished = Boolean(state.finished);
  }
}

export default ChargedSim;
