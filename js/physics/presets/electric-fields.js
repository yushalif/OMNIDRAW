/**
 * Preset — Electric Fields: Attraction & Repulsion
 * Two fixed point charges with traced field lines plus a movable test charge
 * driven by the Coulomb force F = k·q₁·qₜ / r² (RK4).
 * Scale note: charges in µC, test mass 1 g → readable SI accelerations.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';
import { rk4Step } from '../core/integrators.js?v=1.0.37';

const K = 8.99e9;
const MASS = 1e-3; // 1 gram
const MIN_R = 0.22;

export class ElectricFieldSim extends BaseSimulation {
  constructor() {
    super({
      id: 'electric-fields',
      name: 'Electric Field & Coulomb Force',
      category: 'Electricity',
      blurb: 'Like charges repel, opposite charges attract — field lines plus a test charge released from rest.'
    });
    this.defineParams([
      { key: 'q1', label: 'Charge q₁', min: -6, max: 6, step: 0.1, value: 3, unit: 'µC' },
      { key: 'q2', label: 'Charge q₂', min: -6, max: 6, step: 0.1, value: -3, unit: 'µC' },
      { key: 'sep', label: 'Separation d', min: 1.5, max: 8, step: 0.1, value: 4, unit: 'm' },
      { key: 'qt', label: 'Test charge qₜ', min: -2, max: 2, step: 0.1, value: 1, unit: 'µC' },
      { key: 'y0', label: 'Release height y₀', min: 0.6, max: 4, step: 0.1, value: 2.2, unit: 'm' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: true,
      ghosts: true,
      velocity: true,
      acceleration: true,
      netForce: true,
      forces: false
    };
    this.vectorScale = { v: 0.1, a: 0.07, F: 220 };
    this.trackedIds = ['test'];
    this.ghostDt = 0.4;
    this._fieldLines = null;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.pos = { x: 0, y: this.values.y0 };
    this.vel = { x: 0.55, y: 0 };
    this.finished = false;
    this._fieldLines = null;
    this.syncBodies();
  }

  onParamChange(key) {
    // Rebuild field lines and apply changes to the live test charge without
    // restarting the run. y₀ repositions it; charge/distance edits keep it moving.
    this._fieldLines = null;
    if (key === 'y0') {
      this.pos = { x: this.pos.x, y: this.values.y0 };
      this.finished = false;
    } else if (key === 'qt' || key === 'q1' || key === 'q2' || key === 'sep') {
      this.finished = false;
    }
    this.syncBodies();
  }

  charges() {
    const d = this.values.sep;
    return [
      { id: 'q1', x: -d / 2, y: 0, q: this.values.q1 },
      { id: 'q2', x: d / 2, y: 0, q: this.values.q2 }
    ];
  }

  fieldAt(x, y, excludeId = null) {
    let ex = 0;
    let ey = 0;
    this.charges().forEach((c) => {
      if (c.id === excludeId) return;
      const dx = x - c.x;
      const dy = y - c.y;
      const r2 = dx * dx + dy * dy;
      if (r2 < 1e-6) return;
      const r = Math.sqrt(r2);
      const e = (K * c.q * 1e-6) / r2;
      ex += (e * dx) / r;
      ey += (e * dy) / r;
    });
    return { x: ex, y: ey };
  }

  forceOnTest() {
    const q = this.values.qt;
    const e = this.fieldAt(this.pos.x, this.pos.y);
    return { x: e.x * q * 1e-6, y: e.y * q * 1e-6 };
  }

  step(dt) {
    this.time += dt;
    if (this.finished) return;
    const derive = (_t, s) => {
      const [x, y, vx, vy] = s;
      const e = this.fieldAt(x, y);
      const q = this.values.qt * 1e-6;
      return [vx, vy, (e.x * q) / MASS, (e.y * q) / MASS];
    };
    const [x, y, vx, vy] = rk4Step([this.pos.x, this.pos.y, this.vel.x, this.vel.y], this.time, dt, derive);
    this.pos = { x, y };
    this.vel = { x: vx, y: vy };

    const near = this.charges().some((c) => Math.hypot(x - c.x, y - c.y) < MIN_R);
    const escaped = x < -11 || x > 11 || y < -6 || y > 10;
    if (near || escaped) {
      this.finished = true;
      this.vel = { x: 0, y: 0 };
    }
    this.syncBodies();
  }

  syncBodies() {
    const [q1, q2] = this.charges();
    const f = this.forceOnTest();
    const e = this.fieldAt(this.pos.x, this.pos.y);
    const acc = { x: f.x / MASS, y: f.y / MASS };
    const speed = Math.hypot(this.vel.x, this.vel.y);
    const r1 = Math.hypot(this.pos.x - q1.x, this.pos.y - q1.y);
    const r2 = Math.hypot(this.pos.x - q2.x, this.pos.y - q2.y);
    const pe = K * this.values.qt * 1e-6 * (q1.q * 1e-6 / Math.max(MIN_R, r1) + q2.q * 1e-6 / Math.max(MIN_R, r2));

    const chargeGlyph = (q) => (q >= 0 ? `+${q.toFixed(1)}` : `−${Math.abs(q).toFixed(1)}`);
    this.bodies = [
      {
        id: 'q1',
        x: q1.x,
        y: q1.y,
        radius: 0.34,
        color: q1.q >= 0 ? '#ef4444' : '#2563eb',
        charge: q1.q >= 0 ? '+' : '−',
        label: `q₁ = ${chargeGlyph(q1.q)} µC`,
        noVectors: true
      },
      {
        id: 'q2',
        x: q2.x,
        y: q2.y,
        radius: 0.34,
        color: q2.q >= 0 ? '#ef4444' : '#2563eb',
        charge: q2.q >= 0 ? '+' : '−',
        label: `q₂ = ${chargeGlyph(q2.q)} µC`,
        noVectors: true
      },
      {
        id: 'test',
        x: this.pos.x,
        y: this.pos.y,
        radius: 0.24,
        color: '#10b981',
        charge: this.values.qt >= 0 ? '+' : '−',
        label: `qₜ = ${chargeGlyph(this.values.qt)} µC`,
        track: true,
        vel: { ...this.vel },
        acc,
        netForce: f
      }
    ];

    this.metrics = {
      x: this.pos.x,
      y: this.pos.y,
      vx: this.vel.x,
      vy: this.vel.y,
      speed,
      a: Math.hypot(acc.x, acc.y),
      F: Math.hypot(f.x, f.y)
    };
    this.telemetry = [
      { label: 'Force on qₜ', value: (Math.hypot(f.x, f.y) * 1000).toFixed(1), unit: 'mN', color: '#ef4444' },
      { label: 'Field |E| at qₜ', value: Math.hypot(e.x, e.y).toFixed(0), unit: 'N/C', color: '#8b5cf6' },
      { label: 'Distance to q₁', value: r1.toFixed(2), unit: 'm' },
      { label: 'Distance to q₂', value: r2.toFixed(2), unit: 'm' },
      { label: 'Speed', value: speed.toFixed(2), unit: 'm/s', color: '#0ea5e9' },
      { label: 'Acceleration', value: Math.hypot(acc.x, acc.y).toFixed(1), unit: 'm/s²' },
      { label: 'Potential energy', value: (pe * 1000).toFixed(1), unit: 'mJ' },
      { label: 'Interaction', value: this.values.q1 * this.values.qt >= 0 ? 'repulsion' : 'attraction', unit: '', color: '#10b981' }
    ];
    this.plotSeries = [
      { key: 'x', label: 'x position (m)', color: '#10b981' },
      { key: 'speed', label: 'speed (m/s)', color: '#0ea5e9' }
    ];
  }

  isFinished() {
    return this.finished;
  }

  getView() {
    return { xMin: -9.5, xMax: 9.5, yMin: -4.4, yMax: 8.6 };
  }

  buildFieldLines() {
    const lines = [];
    const charges = this.charges();
    const sources = charges.filter((c) => c.q > 0);
    const seeds = sources.length ? sources : charges.filter((c) => c.q < 0);
    const direction = sources.length ? 1 : -1;
    const count = 14;

    seeds.forEach((c) => {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + 0.18;
        let px = c.x + Math.cos(angle) * 0.34;
        let py = c.y + Math.sin(angle) * 0.34;
        const pts = [{ x: px, y: py }];
        for (let n = 0; n < 240; n += 1) {
          const e = this.fieldAt(px, py);
          const mag = Math.hypot(e.x, e.y);
          if (!mag) break;
          const h = 0.12;
          px += (direction * e.x * h) / mag;
          py += (direction * e.y * h) / mag;
          if (Math.abs(px) > 12 || py < -7 || py > 11) break;
          pts.push({ x: px, y: py });
          const hit = charges.find((cc) => {
            if (cc.q * c.q > 0) return false;
            return Math.hypot(px - cc.x, py - cc.y) < 0.3;
          });
          if (hit) break;
        }
        if (pts.length > 4) lines.push(pts);
      }
    });
    this._fieldLines = lines;
  }

  drawExtras(ctx, mapper, { palette }) {
    if (!this._fieldLines) this.buildFieldLines();
    const charges = this.charges();

    ctx.save();
    // field lines
    this._fieldLines.forEach((pts) => {
      ctx.beginPath();
      pts.forEach((p, i) => {
        const s = mapper.toScreen(p.x, p.y);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.strokeStyle = palette.isDark ? 'rgba(125,211,252,0.45)' : 'rgba(14,116,144,0.38)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // direction chevrons
      for (let i = 8; i < pts.length - 2; i += 22) {
        const a = mapper.toScreen(pts[i].x, pts[i].y);
        const b = mapper.toScreen(pts[i + 1].x, pts[i + 1].y);
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(ang);
        ctx.fillStyle = palette.isDark ? 'rgba(125,211,252,0.7)' : 'rgba(14,116,144,0.65)';
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, 4);
        ctx.lineTo(-4, -4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    });

    // ground reference line through the fixed charges
    const l = mapper.toScreen(-9, 0);
    const r = mapper.toScreen(9, 0);
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.3)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(r.x, r.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // separation dimension
    const a = mapper.toScreen(charges[0].x, 0);
    const b = mapper.toScreen(charges[1].x, 0);
    const yDim = mapper.toScreen(0, -1.1).y;
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(a.x, yDim);
    ctx.lineTo(b.x, yDim);
    ctx.moveTo(a.x, yDim - 4);
    ctx.lineTo(a.x, yDim + 4);
    ctx.moveTo(b.x, yDim - 4);
    ctx.lineTo(b.x, yDim + 4);
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`d = ${this.values.sep.toFixed(1)} m`, (a.x + b.x) / 2, yDim);

    // legend on a plaque so field lines never run through the text
    const legend = mapper.toScreen(-9, 8.45);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 13px Inter, sans-serif';
    const legendW = ctx.measureText('Field lines run + → − ; test charge feels F = qₜE').width;
    ctx.fillStyle = palette.panel;
    ctx.globalAlpha = 0.94;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(legend.x - 8, legend.y - 13, legendW + 18, 26, 6);
    else ctx.rect(legend.x - 8, legend.y - 13, legendW + 18, 26);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(56,189,248,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = palette.muted;
    ctx.fillText('Field lines run + → − ; test charge feels F = qₜE', legend.x, legend.y);
    ctx.restore();
  }

  getHandles() {
    const [q1, q2] = this.charges();
    return [
      { id: 'q1', x: q1.x, y: q1.y, r: 10, label: 'q₁', color: q1.q >= 0 ? '#ef4444' : '#2563eb' },
      { id: 'q2', x: q2.x, y: q2.y, r: 10, label: 'q₂', color: q2.q >= 0 ? '#ef4444' : '#2563eb' },
      { id: 'test', x: this.pos.x, y: this.pos.y, r: 10, label: 'test charge', color: '#10b981' }
    ];
  }

  dragHandle(id, point) {
    if (id === 'q1' || id === 'q2') {
      this.values.sep = Math.max(1.5, Math.min(8, Math.abs(point.x) * 2));
      this._fieldLines = null;
      this.finished = false;
      this.syncBodies();
      return true;
    }
    if (id === 'test') {
      this.pos = { x: point.x, y: point.y };
      this.finished = false;
      this.syncBodies();
      return true;
    }
    return false;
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

export default ElectricFieldSim;
