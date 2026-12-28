/**
 * Preset — Conical Pendulum
 * A bob on a string sweeps a horizontal circle. The vertical component of the
 * tension supports the weight, the horizontal component provides the
 * centripetal force: T·cosθ = mg, T·sinθ = mv²/r.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const G = 9.81;
const PIVOT_Y = 4.2;
const SQUASH = 0.36;

export class ConicalPendulumSim extends BaseSimulation {
  constructor() {
    super({
      id: 'conical-pendulum',
      name: 'Conical Pendulum',
      category: 'Mechanics',
      blurb: 'A bob sweeping a horizontal circle — tension, centripetal force and period.'
    });
    this.defineParams([
      { key: 'm', label: 'Bob mass m', min: 0.2, max: 3, step: 0.05, value: 0.6, unit: 'kg' },
      { key: 'L', label: 'String length L', min: 1, max: 3.6, step: 0.05, value: 2.4, unit: 'm' },
      { key: 'theta', label: 'Cone half-angle θ', min: 10, max: 70, step: 1, value: 38, unit: '°' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: true,
      ghosts: true,
      velocity: true,
      acceleration: false,
      netForce: false,
      forces: false
    };
    this.trackedIds = ['bob'];
    this.ghostDt = 0.25;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.psi = 0;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  physics() {
    const th = (this.values.theta * Math.PI) / 180;
    const L = this.values.L;
    const m = this.values.m;
    const r = L * Math.sin(th);
    const omega = Math.sqrt(G / (L * Math.cos(th)));
    const v = omega * r;
    const tension = (m * G) / Math.cos(th);
    const cp = m * v * v / (r || 1e-6);
    const period = (2 * Math.PI) / omega;
    return { th, L, m, r, omega, v, tension, cp, period };
  }

  step(dt) {
    this.time += dt;
    const { omega } = this.physics();
    this.psi += omega * dt;
    if (this.psi > Math.PI * 4) this.psi -= Math.PI * 4;
    this.syncBodies();
  }

  bobPoint() {
    const { r, th, psi } = { ...this.physics(), psi: this.psi };
    const centerY = PIVOT_Y - this.values.L * Math.cos(th);
    return {
      x: r * Math.cos(psi),
      y: centerY + r * SQUASH * Math.sin(psi)
    };
  }

  syncBodies() {
    const p = this.physics();
    const bob = this.bobPoint();
    const { th, m, r, v, tension, cp, period } = p;

    const gravity = { x: 0, y: -m * G };
    const tensionVec = { x: -tension * Math.sin(th) * Math.cos(this.psi), y: tension * Math.cos(th) };
    const centripetal = { x: -cp * Math.cos(this.psi), y: 0 };

    this.bodies = [
      {
        id: 'bob',
        x: bob.x,
        y: bob.y,
        radius: 0.26,
        color: '#7c3aed',
        label: 'bob',
        track: true,
        vel: { x: -v * Math.sin(this.psi), y: v * SQUASH * Math.cos(this.psi) },
        acc: { x: -(v * v / (r || 1e-6)) * Math.cos(this.psi), y: 0 },
        netForce: centripetal,
        forces: { gravity, tension: tensionVec }
      }
    ];

    this.metrics = {
      theta: this.values.theta,
      r,
      v,
      omega: p.omega,
      tension,
      cp,
      period,
      bobX: bob.x,
      bobY: bob.y
    };
    this.telemetry = [
      { label: 'Cone angle θ', value: ((th * 180) / Math.PI).toFixed(0), unit: '°', color: '#7c3aed' },
      { label: 'Circle radius r', value: r.toFixed(2), unit: 'm' },
      { label: 'Bob speed v', value: v.toFixed(2), unit: 'm/s', color: '#38bdf8' },
      { label: 'Angular speed ω', value: p.omega.toFixed(2), unit: 'rad/s' },
      { label: 'Tension T', value: tension.toFixed(1), unit: 'N', color: '#eab308' },
      { label: 'Centripetal F', value: cp.toFixed(1), unit: 'N', color: '#ef4444' },
      { label: 'Period T', value: period.toFixed(2), unit: 's' },
      { label: 'T·cosθ vs mg', value: `${(tension * Math.cos(th)).toFixed(1)} / ${(m * G).toFixed(1)}`, unit: 'N' }
    ];
    this.plotSeries = [
      { key: 'bobX', label: 'bob x (m)', color: '#7c3aed' },
      { key: 'bobY', label: 'bob y (m)', color: '#38bdf8' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    const L = this.values.L;
    return { xMin: -L - 1.6, xMax: L + 1.6, yMin: -1.0, yMax: PIVOT_Y + 0.8 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const p = this.physics();
    const pivot = mapper.toScreen(0, PIVOT_Y);
    const bob = this.bobPoint();
    const B = mapper.toScreen(bob.x, bob.y);
    const centerY = PIVOT_Y - p.L * Math.cos(p.th);
    const C = mapper.toScreen(0, centerY);
    const rx = p.r * mapper.k;
    const ry = p.r * SQUASH * mapper.k;

    ctx.save();
    // ceiling
    const cy = mapper.toScreen(0, PIVOT_Y).y;
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#475569';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pivot.x - 58, cy);
    ctx.lineTo(pivot.x + 58, cy);
    ctx.stroke();
    for (let i = -54; i <= 54; i += 12) {
      ctx.beginPath();
      ctx.moveTo(pivot.x + i, cy);
      ctx.lineTo(pivot.x + i - 7, cy + 8);
      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // vertical axis
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = 'rgba(148,163,184,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(pivot.x, C.y + ry + 12);
    ctx.stroke();
    ctx.setLineDash([]);

    // projected circular path
    ctx.strokeStyle = 'rgba(124,58,237,0.45)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(C.x, C.y, rx, Math.max(2, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // dashed height / radius hints
    ctx.strokeStyle = 'rgba(148,163,184,0.5)';
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(C.x, C.y);
    ctx.lineTo(B.x, C.y);
    ctx.moveTo(C.x, C.y);
    ctx.lineTo(pivot.x, pivot.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // string
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(B.x, B.y);
    ctx.stroke();

    // pivot
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 4, 0, Math.PI * 2);
    ctx.fill();

    // angle label
    ctx.fillStyle = '#a78bfa';
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`θ = ${this.values.theta}°`, pivot.x + 10, pivot.y + (B.y - pivot.y) * 0.32);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText(`L = ${p.L.toFixed(2)} m`, pivot.x + 10, pivot.y + (B.y - pivot.y) * 0.62);
    ctx.textAlign = 'center';
    ctx.fillText(`r = ${p.r.toFixed(2)} m`, (C.x + B.x) / 2, C.y + 14);

    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      'T·cosθ supports mg  ·  T·sinθ supplies mv²/r',
      mapper.toScreen(-p.L - 1.4, -0.7).x,
      mapper.toScreen(0, -0.7).y
    );
    ctx.restore();
  }

  getHandles() {
    const bob = this.bobPoint();
    return [{ id: 'bob', x: bob.x, y: bob.y, r: 11, label: 'bob', color: '#a78bfa' }];
  }

  dragHandle(id, point) {
    if (id !== 'bob') return false;
    const L = this.values.L;
    const r = Math.max(0.15, Math.min(L * Math.sin((70 * Math.PI) / 180), Math.abs(point.x)));
    const deg = (Math.asin(Math.min(1, r / L)) * 180) / Math.PI;
    this.values.theta = Math.round(Math.max(10, Math.min(70, deg)));
    this.syncBodies();
    return true;
  }

  captureState() {
    return { psi: this.psi };
  }

  restoreState(state) {
    if (!state) return;
    this.psi = state.psi || 0;
  }
}

export default ConicalPendulumSim;
