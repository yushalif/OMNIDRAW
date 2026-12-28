/**
 * Preset — Lever & Torque Balance
 * A see-saw with two movable masses. Net torque τ = g·cosθ·(m₂d₂ − m₁d₁)
 * drives the beam; students discover m₁d₁ = m₂d₂ and mechanical advantage.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';
import { rk4Step } from '../core/integrators.js?v=1.0.37';

const G = 9.81;
const PIVOT = { x: 0, y: 1.6 };
const HALF = 3.0;
const MAX_TILT = 0.38;
const DAMPING = 2.8;
const BEAM_MASS = 1.2;

export class LeverSim extends BaseSimulation {
  constructor() {
    super({
      id: 'lever',
      name: 'Lever & Torque Balance',
      category: 'Mechanics',
      blurb: 'Move the masses along the beam: the see-saw balances when m₁d₁ = m₂d₂.'
    });
    this.defineParams([
      { key: 'm1', label: 'Left mass m₁', min: 0.5, max: 12, step: 0.1, value: 4, unit: 'kg' },
      { key: 'd1', label: 'Left distance d₁', min: 0.4, max: HALF, step: 0.05, value: 2.4, unit: 'm' },
      { key: 'm2', label: 'Right mass m₂', min: 0.5, max: 12, step: 0.1, value: 6, unit: 'kg' },
      { key: 'd2', label: 'Right distance d₂', min: 0.4, max: HALF, step: 0.05, value: 1.6, unit: 'm' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: false,
      ghosts: false,
      velocity: false,
      acceleration: false,
      netForce: false,
      forces: false
    };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.theta = 0;
    this.omega = 0;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  inertia() {
    const { m1, m2, d1, d2 } = this.values;
    return m1 * d1 * d1 + m2 * d2 * d2 + (BEAM_MASS * (2 * HALF) ** 2) / 12;
  }

  netTorque(theta = this.theta) {
    const { m1, m2, d1, d2 } = this.values;
    return G * Math.cos(theta) * (m2 * d2 - m1 * d1);
  }

  step(dt) {
    this.time += dt;
    const derive = (_t, st) => {
      const [th, w] = st;
      const alpha = (this.netTorque(th) - DAMPING * w) / this.inertia();
      return [w, alpha];
    };
    const next = rk4Step([this.theta, this.omega], this.time, dt, derive);
    this.theta = next[0];
    this.omega = next[1];
    if (Math.abs(this.theta) >= MAX_TILT) {
      this.theta = Math.sign(this.theta) * MAX_TILT;
      this.omega = 0;
    }
    this.syncBodies();
  }

  massPoint(side) {
    const th = this.theta;
    const d = side === 'left' ? this.values.d1 : this.values.d2;
    const sign = side === 'left' ? -1 : 1;
    return {
      x: PIVOT.x + sign * d * Math.cos(th),
      y: PIVOT.y - sign * d * Math.sin(th)
    };
  }

  syncBodies() {
    const th = this.theta;
    const net = this.netTorque();
    const left = this.massPoint('left');
    const right = this.massPoint('right');
    const tauL = this.values.m1 * G * this.values.d1 * Math.cos(th);
    const tauR = this.values.m2 * G * this.values.d2 * Math.cos(th);
    const balanced = Math.abs(net) < 0.8 && Math.abs(this.omega) < 0.05;

    this.bodies = [
      {
        id: 'm1',
        x: left.x,
        y: left.y,
        radius: 0.34,
        color: '#38bdf8',
        label: `m₁ = ${this.values.m1.toFixed(1)} kg`
      },
      {
        id: 'm2',
        x: right.x,
        y: right.y,
        radius: 0.34,
        color: '#f472b6',
        label: `m₂ = ${this.values.m2.toFixed(1)} kg`
      }
    ];

    this.metrics = { theta: th, omega: this.omega, net: net, tauL, tauR };
    this.telemetry = [
      { label: 'Beam angle θ', value: ((th * 180) / Math.PI).toFixed(1), unit: '°', color: '#e2e8f0' },
      { label: 'Left torque', value: tauL.toFixed(0), unit: 'N·m', color: '#38bdf8' },
      { label: 'Right torque', value: tauR.toFixed(0), unit: 'N·m', color: '#f472b6' },
      { label: 'Net torque', value: net.toFixed(0), unit: 'N·m', color: '#f59e0b' },
      { label: 'm₁ × d₁', value: (this.values.m1 * this.values.d1).toFixed(2), unit: 'kg·m' },
      { label: 'm₂ × d₂', value: (this.values.m2 * this.values.d2).toFixed(2), unit: 'kg·m' },
      {
        label: 'State',
        value: balanced ? 'BALANCED' : Math.abs(th) >= MAX_TILT - 1e-3 ? 'ON STOP' : 'ROTATING',
        unit: '',
        color: balanced ? '#10b981' : '#f59e0b'
      },
      { label: 'Force ratio', value: (this.values.m2 / this.values.m1).toFixed(2), unit: '×' }
    ];
    this.plotSeries = [
      { key: 'theta', label: 'beam angle (rad)', color: '#e2e8f0' },
      { key: 'net', label: 'net torque (N·m)', color: '#f59e0b' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    return { xMin: -HALF - 1.6, xMax: HALF + 1.6, yMin: -1.4, yMax: 3.9 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const th = this.theta;
    const pv = mapper.toScreen(PIVOT.x, PIVOT.y);
    const a = mapper.toScreen(-HALF * Math.cos(th), PIVOT.y + HALF * Math.sin(th));
    const b = mapper.toScreen(HALF * Math.cos(th), PIVOT.y - HALF * Math.sin(th));

    ctx.save();
    // ground
    const g0 = mapper.toScreen(-HALF - 1.2, -0.6);
    const g1 = mapper.toScreen(HALF + 1.2, -0.6);
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(g0.x, g0.y);
    ctx.lineTo(g1.x, g1.y);
    ctx.stroke();
    for (let x = -HALF - 1.1; x < HALF + 1.2; x += 0.24) {
      const s = mapper.toScreen(x, -0.6);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - 5, s.y + 7);
      ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.4)' : 'rgba(100,116,139,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // fulcrum
    const baseY = mapper.toScreen(0, -0.6).y;
    ctx.fillStyle = palette.isDark ? 'rgba(148,163,184,0.25)' : 'rgba(100,116,139,0.18)';
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#64748b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(pv.x, pv.y);
    ctx.lineTo(pv.x - 44, baseY);
    ctx.lineTo(pv.x + 44, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // beam
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    // pivot pin
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(pv.x, pv.y, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // distance ticks along the beam
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(148,163,184,0.55)';
    ctx.lineWidth = 1;
    [this.values.d1, this.values.d2].forEach((d, i) => {
      const sign = i === 0 ? -1 : 1;
      const p = mapper.toScreen(sign * d * Math.cos(th), PIVOT.y - sign * d * Math.sin(th));
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y + (i === 0 ? 28 : 28));
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.font = '700 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${i === 0 ? 'd₁' : 'd₂'} = ${d.toFixed(2)} m`, p.x, p.y + 42);
    });
    ctx.setLineDash([]);

    // torque arrows at each mass
    const arrow = (p, tau, color) => {
      if (Math.abs(tau) < 1) return;
      const len = Math.min(70, 16 + Math.abs(tau) * 0.16);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 4);
      ctx.lineTo(p.x, p.y + len);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - 5, p.y + len - 8);
      ctx.lineTo(p.x + 5, p.y + len - 8);
      ctx.lineTo(p.x, p.y + len);
      ctx.closePath();
      ctx.fill();
    };
    const lp = this.massPoint('left');
    const rp = this.massPoint('right');
    const L = mapper.toScreen(lp.x, lp.y);
    const R = mapper.toScreen(rp.x, rp.y);
    arrow(L, this.values.m1 * G * this.values.d1, '#38bdf8');
    arrow(R, this.values.m2 * G * this.values.d2, '#f472b6');

    // balance badge
    const net = this.netTorque();
    const ok = Math.abs(net) < 0.8;
    ctx.fillStyle = ok ? 'rgba(16,185,129,0.14)' : 'rgba(245,158,11,0.14)';
    ctx.strokeStyle = ok ? '#10b981' : '#f59e0b';
    ctx.lineWidth = 1.4;
    const bw = 168;
    const bh = 26;
    const bx = pv.x - bw / 2;
    const by = mapper.toScreen(0, 3.55).y;
    this.roundRect(ctx, bx, by, bw, bh, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ok ? '#10b981' : '#f59e0b';
    ctx.font = '800 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ok ? 'Στ = 0 — balanced' : `Στ = ${net.toFixed(0)} N·m`, pv.x, by + bh / 2 + 0.5);

    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Balance when m₁·d₁ = m₂·d₂', mapper.toScreen(-HALF - 1.2, -1.05).x, mapper.toScreen(0, -1.05).y);
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    ctx.rect(x, y, w, h);
  }

  getHandles() {
    const l = this.massPoint('left');
    const r = this.massPoint('right');
    return [
      { id: 'm1', x: l.x, y: l.y, r: 12, label: 'left mass', color: '#38bdf8' },
      { id: 'm2', x: r.x, y: r.y, r: 12, label: 'right mass', color: '#f472b6' }
    ];
  }

  dragHandle(id, point) {
    const th = this.theta;
    const dx = point.x - PIVOT.x;
    const dy = point.y - PIVOT.y;
    const along = dx * Math.cos(th) - dy * Math.sin(th);
    if (id === 'm1') {
      this.values.d1 = Math.max(0.4, Math.min(HALF, Math.abs(along)));
    } else if (id === 'm2') {
      this.values.d2 = Math.max(0.4, Math.min(HALF, Math.abs(along)));
    } else {
      return false;
    }
    this.syncBodies();
    return true;
  }

  captureState() {
    return { theta: this.theta, omega: this.omega };
  }

  restoreState(state) {
    if (!state) return;
    this.theta = state.theta || 0;
    this.omega = state.omega || 0;
  }
}

export default LeverSim;
