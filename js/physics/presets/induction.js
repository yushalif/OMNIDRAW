/**
 * Preset — Electromagnetic Induction
 * A bar magnet falls through a coil. The changing flux induces
 * EMF = −N·dΦ/dt; the galvanometer kicks one way as the magnet enters and
 * the other way as it leaves (Lenz's law).
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const G = 9.81;
const COIL_Y = 1.4;
const COIL_W = 0.4;
const AREA = 0.02;
const RESISTANCE = 2;
const MAGNET_H = 1.1;

export class InductionSim extends BaseSimulation {
  constructor() {
    super({
      id: 'induction',
      name: 'Electromagnetic Induction',
      category: 'Electricity',
      blurb: 'Drop a magnet through a coil — flux, induced EMF, current direction and Lenz’s law.'
    });
    this.defineParams([
      { key: 'N', label: 'Coil turns N', min: 10, max: 200, step: 5, value: 120, unit: '' },
      { key: 'B', label: 'Magnet strength', min: 20, max: 300, step: 5, value: 150, unit: 'mT' },
      { key: 'h', label: 'Release height', min: 1, max: 4, step: 0.1, value: 2.6, unit: 'm' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: false,
      ghosts: false,
      velocity: true,
      acceleration: true,
      netForce: true,
      forces: false
    };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.magnetY = COIL_Y + this.values.h;
    this.vy = 0;
    this.dropped = false;
    this.finished = false;
    this.syncBodies();
  }

  onParamChange(key) {
    if (key === 'h' && !this.dropped) this.magnetY = COIL_Y + this.values.h;
    this.syncBodies();
  }

  flux(y = this.magnetY) {
    const dy = y - COIL_Y;
    return this.values.B * 1e-3 * AREA * Math.exp(-((dy / COIL_W) ** 2));
  }

  emf(y = this.magnetY, v = this.vy) {
    const dy = y - COIL_Y;
    const dPhidt = this.values.B * 1e-3 * AREA * Math.exp(-((dy / COIL_W) ** 2)) * ((-2 * dy) / COIL_W ** 2) * v;
    return -this.values.N * dPhidt;
  }

  step(dt) {
    this.time += dt;
    if (this.finished) {
      this.syncBodies();
      return;
    }
    this.vy -= G * dt;
    this.magnetY += this.vy * dt;
    if (this.vy < -0.15) this.dropped = true;
    if (this.magnetY < COIL_Y - 3.2) {
      this.finished = true;
      this.vy = 0;
      this.magnetY = COIL_Y - 3.2;
    }
    this.syncBodies();
  }

  syncBodies() {
    const N = this.values.N;
    const flux = this.flux();
    const e = this.emf();
    const current = e / RESISTANCE;
    const speed = Math.abs(this.vy);

    this.bodies = [
      {
        id: 'magnet',
        x: 0,
        y: this.magnetY,
        radius: MAGNET_H / 2,
        color: '#ef4444',
        label: 'magnet',
        vel: { x: 0, y: this.vy },
        acc: { x: 0, y: -G },
        netForce: { x: 0, y: -0.8 * G },
        render: (ctx, center, k) => {
          const w = Math.max(12, 0.42 * k);
          const h = Math.max(30, MAGNET_H * k);
          ctx.save();
          ctx.translate(center.x, center.y);
          // north (top)
          ctx.fillStyle = 'rgba(239,68,68,0.28)';
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.rect(-w / 2, -h / 2, w, h / 2);
          ctx.fill();
          ctx.stroke();
          // south (bottom)
          ctx.fillStyle = 'rgba(37,99,235,0.28)';
          ctx.strokeStyle = '#3b82f6';
          ctx.beginPath();
          ctx.rect(-w / 2, 0, w, h / 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = '800 13px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#f8fafc';
          ctx.fillText('N', 0, -h / 4);
          ctx.fillText('S', 0, h / 4);
          ctx.restore();
        }
      }
    ];

    this.metrics = { emf: e, flux: flux * 1000, current, y: this.magnetY, speed };
    this.telemetry = [
      { label: 'Induced EMF', value: e.toFixed(2), unit: 'V', color: '#ef4444' },
      { label: 'Current', value: (current * 1000).toFixed(0), unit: 'mA', color: '#38bdf8' },
      { label: 'Magnetic flux', value: (flux * 1000).toFixed(2), unit: 'mWb' },
      { label: 'Magnet speed', value: speed.toFixed(2), unit: 'm/s' },
      { label: 'Height above coil', value: (this.magnetY - COIL_Y).toFixed(2), unit: 'm' },
      { label: 'Coil turns', value: String(N), unit: '' },
      { label: 'Magnet strength', value: this.values.B.toFixed(0), unit: 'mT' },
      {
        label: 'Lenz direction',
        value: Math.abs(e) < 0.02 ? '—' : e > 0 ? 'opposes entry' : 'opposes exit',
        unit: '',
        color: '#8b5cf6'
      }
    ];
    this.plotSeries = [
      { key: 'emf', label: 'EMF (V)', color: '#ef4444' },
      { key: 'flux', label: 'flux (mWb)', color: '#8b5cf6' }
    ];
  }

  isFinished() {
    return this.finished;
  }

  getFitArea() {
    return true;
  }

  getView() {
    return { xMin: -3.2, xMax: 6.4, yMin: COIL_Y - 3.9, yMax: COIL_Y + 5.4 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const coilCenter = mapper.toScreen(0, COIL_Y);
    const rx = 0.92 * mapper.k;
    const ry = Math.max(4, 0.2 * mapper.k);
    const e = this.emf();
    const current = e / RESISTANCE;

    ctx.save();
    // guide rails
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.4)' : 'rgba(100,116,139,0.35)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    [-1.15, 1.15].forEach((x) => {
      const a = mapper.toScreen(x, COIL_Y - 3.4);
      const b = mapper.toScreen(x, COIL_Y + 5.2);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // coil loops
    for (let i = 0; i < 5; i += 1) {
      const y = COIL_Y + (i - 2) * 0.13;
      const c = mapper.toScreen(0, y);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // flux lines around the coil
    ctx.strokeStyle = 'rgba(139,92,246,0.45)';
    ctx.lineWidth = 1.2;
    for (let i = -2; i <= 2; i += 1) {
      const off = i * 0.5;
      const a = mapper.toScreen(off, COIL_Y - 1.3);
      const b = mapper.toScreen(off, COIL_Y + 1.3);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.bezierCurveTo(a.x + 38, a.y + 30, b.x + 38, b.y - 30, b.x, b.y);
      ctx.stroke();
    }

    // induced-current direction arc
    if (Math.abs(e) > 0.02) {
      const cw = e < 0;
      ctx.strokeStyle = '#8b5cf6';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(coilCenter.x, coilCenter.y, rx + 14, ry + 10, 0, cw ? -0.4 : Math.PI + 0.4, cw ? Math.PI + 0.4 : Math.PI * 2 - 0.4);
      ctx.stroke();
      const tipAng = cw ? Math.PI + 0.4 : Math.PI * 2 - 0.4;
      const tx = coilCenter.x + Math.cos(tipAng) * (rx + 14);
      const ty = coilCenter.y + Math.sin(tipAng) * (ry + 10);
      ctx.fillStyle = '#8b5cf6';
      ctx.beginPath();
      ctx.arc(tx, ty, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // galvanometer
    const g = mapper.toScreen(4.5, COIL_Y + 0.4);
    const R = 0.78 * mapper.k;
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(g.x, g.y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // dial scale
    ctx.strokeStyle = 'rgba(148,163,184,0.7)';
    ctx.lineWidth = 1.2;
    for (let i = -4; i <= 4; i += 1) {
      const a = (i / 4) * 0.9;
      const x0 = g.x + Math.sin(a) * R * 0.72;
      const y0 = g.y - Math.cos(a) * R * 0.72;
      const x1 = g.x + Math.sin(a) * R * 0.9;
      const y1 = g.y - Math.cos(a) * R * 0.9;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    const ang = Math.max(-0.95, Math.min(0.95, current * 0.045));
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + Math.sin(ang) * R * 0.82, g.y - Math.cos(ang) * R * 0.82);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.muted;
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('galvanometer', g.x, g.y + R + 16);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 12px Inter, sans-serif';
    ctx.fillText(`${current >= 0 ? '+' : ''}${(current * 1000).toFixed(0)} mA`, g.x, g.y + R + 32);

    // headline
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMF = −N · dΦ/dt   (Lenz: induced current opposes the change)', mapper.toScreen(-3.1, COIL_Y + 4.8).x, mapper.toScreen(0, COIL_Y + 4.8).y);
    ctx.fillStyle = '#ef4444';
    ctx.font = '800 16px Inter, sans-serif';
    ctx.fillText(`ε = ${e.toFixed(2)} V`, mapper.toScreen(-3.1, COIL_Y + 4.25).x, mapper.toScreen(0, COIL_Y + 4.25).y);

    // coil label
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`coil N = ${this.values.N}`, coilCenter.x, coilCenter.y + 58);
    ctx.restore();
  }

  getHandles() {
    return [{ id: 'magnet', x: 0, y: this.magnetY, r: 16, label: 'magnet (drag to drop)', color: '#ef4444' }];
  }

  dragHandle(id, point) {
    if (id !== 'magnet') return false;
    this.magnetY = Math.max(COIL_Y - 0.4, Math.min(COIL_Y + 5.0, point.y));
    this.vy = 0;
    this.dropped = false;
    this.finished = false;
    this.syncBodies();
    return true;
  }

  captureState() {
    return { magnetY: this.magnetY, vy: this.vy, dropped: this.dropped, finished: this.finished };
  }

  restoreState(state) {
    if (!state) return;
    this.magnetY = state.magnetY;
    this.vy = state.vy;
    this.dropped = Boolean(state.dropped);
    this.finished = Boolean(state.finished);
  }
}

export default InductionSim;
