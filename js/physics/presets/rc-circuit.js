/**
 * Preset — RC Circuit: Charge & Discharge
 * A capacitor charges through a resistor with τ = RC. Voltage and current
 * follow exponentials; the stored energy is ½CV².
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const LOOP = { left: -4.4, right: 3.4, top: 2.5, bottom: -0.7 };
const RESISTOR = { x: -0.4, y: 2.5 };
const PLATE_GAP = 0.34;

export class RcCircuitSim extends BaseSimulation {
  constructor() {
    super({
      id: 'rc-circuit',
      name: 'RC Circuit: Charge & Discharge',
      category: 'Electricity',
      blurb: 'Watch V and I decay with time constant τ = RC; stored energy follows ½CV².'
    });
    this.defineParams([
      { key: 'mode', label: 'Process', type: 'select', value: 'charge', options: [
        { value: 'charge', label: 'Charging (switch to battery)' },
        { value: 'discharge', label: 'Discharging (switch to short)' }
      ] },
      { key: 'V', label: 'Battery voltage V', min: 1, max: 24, step: 0.5, value: 12, unit: 'V' },
      { key: 'R', label: 'Resistance R', min: 10, max: 1000, step: 10, value: 220, unit: 'Ω' },
      { key: 'C', label: 'Capacitance C', min: 10, max: 500, step: 10, value: 220, unit: 'µF' }
    ]);
    this.overlays = { ...this.overlays, trail: false, ghosts: false, velocity: false, acceleration: false, netForce: false, forces: false };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.vc = this.values.mode === 'charge' ? 0 : this.values.V;
    this.syncBodies();
  }

  onParamChange(key) {
    if (key === 'mode') {
      this.vc = this.values.mode === 'charge' ? 0 : this.values.V;
    }
    this.syncBodies();
  }

  tau() {
    return this.values.R * this.values.C * 1e-6;
  }

  current() {
    return this.values.mode === 'charge'
      ? (this.values.V - this.vc) / this.values.R
      : -this.vc / this.values.R;
  }

  step(dt) {
    this.time += dt;
    const tau = Math.max(1e-6, this.tau());
    if (this.values.mode === 'charge') {
      this.vc = this.values.V + (this.vc - this.values.V) * Math.exp(-dt / tau);
    } else {
      this.vc *= Math.exp(-dt / tau);
    }
    this.syncBodies();
  }

  syncBodies() {
    this.bodies = [];
    const tau = this.tau();
    const I = this.current();
    const C = this.values.C * 1e-6;
    const Q = C * this.vc;
    const energy = 0.5 * C * this.vc * this.vc;
    const pct = (this.vc / this.values.V) * 100;

    this.metrics = { Vc: this.vc, I, Q: Q * 1e6, energy: energy * 1000, tau, pct };
    this.telemetry = [
      { label: 'Capacitor V_C', value: this.vc.toFixed(2), unit: 'V', color: '#f59e0b' },
      { label: 'Current I', value: (Math.abs(I) * 1000).toFixed(1), unit: 'mA', color: '#38bdf8' },
      { label: 'Charge Q', value: (Q * 1e6).toFixed(1), unit: 'µC' },
      { label: 'Time constant τ', value: (tau * 1000).toFixed(1), unit: 'ms', color: '#8b5cf6' },
      { label: 'Charged', value: pct.toFixed(1), unit: '%' },
      { label: 'Stored energy', value: (energy * 1000).toFixed(2), unit: 'mJ' },
      { label: 'Elapsed / τ', value: (this.time / tau).toFixed(2), unit: '×' },
      { label: 'Battery V', value: this.values.V.toFixed(1), unit: 'V', color: '#10b981' }
    ];
    this.plotSeries = [
      { key: 'Vc', label: 'capacitor V_C (V)', color: '#f59e0b' },
      { key: 'I', label: 'current (A)', color: '#38bdf8' }
    ];
  }

  isFinished() {
    return false;
  }

  getFitArea() {
    return true;
  }

  getView() {
    return { xMin: -6.4, xMax: 5.6, yMin: -2.6, yMax: 5.2 };
  }

  wire(ctx, mapper, a, b) {
    const A = mapper.toScreen(a.x, a.y);
    const B = mapper.toScreen(b.x, b.y);
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.stroke();
  }

  drawFlow(ctx, mapper, points, current) {
    if (!points.length || Math.abs(current) < 1e-4) return;
    const screen = points.map((p) => mapper.toScreen(p.x, p.y));
    let total = 0;
    const seg = [];
    for (let i = 0; i < screen.length - 1; i += 1) {
      const a = screen[i];
      const b = screen[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      seg.push({ a, b, len, start: total });
      total += len;
    }
    const spacing = 46;
    const speed = Math.min(190, 30 + Math.abs(current) * 9500);
    const dir = current >= 0 ? 1 : -1;
    const offset = (this.time * speed) % spacing;
    const count = Math.max(1, Math.floor(total / spacing));
    ctx.fillStyle = '#fbbf24';
    for (let i = 0; i < count; i += 1) {
      let d = (i * spacing + offset) % total;
      if (dir < 0) d = total - d;
      const s = seg.find((q) => d >= q.start && d <= q.start + q.len) || seg[seg.length - 1];
      const t = Math.min(1, Math.max(0, (d - s.start) / (s.len || 1)));
      ctx.beginPath();
      ctx.arc(s.a.x + (s.b.x - s.a.x) * t, s.a.y + (s.b.y - s.a.y) * t, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawExtras(ctx, mapper, { palette }) {
    const I = this.current();
    const tau = this.tau();
    const vc = this.vc;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#1e293b';
    ctx.lineWidth = 3.2;

    // battery wires (left)
    const bx = LOOP.left;
    const bTop = LOOP.top;
    const bBottom = LOOP.bottom;
    const gapT = 0.95;
    const gapB = 0.45;
    this.wire(ctx, mapper, { x: bx, y: bTop }, { x: bx, y: gapT });
    this.wire(ctx, mapper, { x: bx, y: gapB }, { x: bx, y: bBottom });

    // battery plates
    const p1 = mapper.toScreen(bx, gapT);
    const p2 = mapper.toScreen(bx, gapB);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(p1.x - 16, p1.y);
    ctx.lineTo(p1.x + 16, p1.y);
    ctx.moveTo(p2.x - 9, p2.y);
    ctx.lineTo(p2.x + 9, p2.y);
    ctx.stroke();
    ctx.fillStyle = '#10b981';
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${this.values.V} V`, p1.x - 22, (p1.y + p2.y) / 2);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.fillText('+', p1.x - 24, p1.y - 13);
    ctx.fillText('−', p2.x - 24, p2.y + 13);

    // loop wires
    ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#1e293b';
    ctx.lineWidth = 3.2;
    this.wire(ctx, mapper, { x: bx, y: bTop }, { x: RESISTOR.x - 0.72, y: bTop });
    this.wire(ctx, mapper, { x: RESISTOR.x + 0.72, y: bTop }, { x: LOOP.right, y: bTop });
    this.wire(ctx, mapper, { x: LOOP.right, y: bTop }, { x: LOOP.right, y: 1.35 });
    this.wire(ctx, mapper, { x: LOOP.right, y: 0.35 }, { x: LOOP.right, y: bBottom });
    this.wire(ctx, mapper, { x: LOOP.right, y: bBottom }, { x: bx, y: bBottom });

    // resistor box
    const rc = mapper.toScreen(RESISTOR.x, RESISTOR.y);
    const rw = 92;
    const rh = 34;
    ctx.fillStyle = 'rgba(30,41,59,0.9)';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(rc.x - rw / 2, rc.y - rh / 2, rw, rh, 6);
    else ctx.rect(rc.x - rw / 2, rc.y - rh / 2, rw, rh);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const x0 = rc.x - rw / 2 + 10;
    const x1 = rc.x + rw / 2 - 10;
    for (let i = 0; i <= 6; i += 1) {
      const px = x0 + ((x1 - x0) * i) / 6;
      const py = rc.y + (i === 0 || i === 6 ? 0 : i % 2 === 0 ? 6 : -6);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`R = ${this.values.R} Ω`, rc.x, rc.y - rh / 2 - 8);

    // capacitor plates on the right wire
    const cTop = mapper.toScreen(LOOP.right, 1.35);
    const cBot = mapper.toScreen(LOOP.right, 0.35);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cTop.x - 26, cTop.y);
    ctx.lineTo(cTop.x + 26, cTop.y);
    ctx.moveTo(cBot.x - 26, cBot.y);
    ctx.lineTo(cBot.x + 26, cBot.y);
    ctx.stroke();
    // charge signs
    const frac = Math.max(0, Math.min(1, Math.abs(vc) / Math.max(1, this.values.V)));
    ctx.fillStyle = vc >= 0 ? '#ef4444' : '#38bdf8';
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const signs = Math.round(1 + frac * 5);
    for (let i = 0; i < signs; i += 1) {
      const x = cTop.x - 20 + (40 * i) / Math.max(1, signs - 1);
      ctx.fillText(vc >= 0 ? '+' : '−', x, cTop.y - 12);
      ctx.fillStyle = vc >= 0 ? '#38bdf8' : '#ef4444';
      ctx.fillText(vc >= 0 ? '−' : '+', x, cBot.y + 12);
      ctx.fillStyle = vc >= 0 ? '#ef4444' : '#38bdf8';
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`C = ${this.values.C} µF`, cTop.x, cTop.y - 44);
    ctx.fillStyle = '#f59e0b';
    ctx.font = '800 12px Inter, sans-serif';
    ctx.fillText(`V_C = ${vc.toFixed(2)} V`, cTop.x, cBot.y + 44);

    // switch symbol near the battery
    const sw = mapper.toScreen(bx, bBottom + 0.65);
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, 3, 0, Math.PI * 2);
    ctx.stroke();

    // current flow
    const path = [
      { x: bx, y: bTop },
      { x: LOOP.right, y: bTop },
      { x: LOOP.right, y: bBottom },
      { x: bx, y: bBottom }
    ];
    this.drawFlow(ctx, mapper, path, I);

    // headline readouts
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.ink;
    ctx.font = '800 16px Inter, sans-serif';
    ctx.fillText(
      this.values.mode === 'charge' ? 'Charging: V_C rises towards V' : 'Discharging: V_C falls towards 0',
      mapper.toScreen(-6.2, 4.85).x,
      mapper.toScreen(0, 4.85).y
    );
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 14px Inter, sans-serif';
    ctx.fillText(
      `τ = RC = ${(tau * 1000).toFixed(1)} ms    V_C = ${vc.toFixed(2)} V    I = ${(I * 1000).toFixed(1)} mA`,
      mapper.toScreen(-6.2, 4.15).x,
      mapper.toScreen(0, 4.15).y
    );
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(
      this.values.mode === 'charge' ? 'V_C = V(1 − e^(−t/τ))' : 'V_C = V₀ e^(−t/τ)',
      mapper.toScreen(-6.2, 3.58).x,
      mapper.toScreen(0, 3.58).y
    );
    ctx.restore();
  }

  capHandleY() {
    return 0.35 + ((this.values.C - 10) / 490) * 1.0;
  }

  getHandles() {
    const batteryY = LOOP.bottom + ((this.values.V - 1) / 23) * (LOOP.top - LOOP.bottom);
    return [
      { id: 'battery', x: LOOP.left, y: batteryY, r: 9, label: `${this.values.V} V`, color: '#10b981' },
      {
        id: 'capacitor',
        x: LOOP.right + 0.9,
        y: this.capHandleY(),
        r: 9,
        label: `${this.values.C} µF`,
        color: '#f59e0b'
      }
    ];
  }

  dragHandle(id, point) {
    if (id === 'battery') {
      const frac = Math.max(0, Math.min(1, (point.y - LOOP.bottom) / (LOOP.top - LOOP.bottom)));
      this.values.V = Math.round((1 + frac * 23) * 2) / 2;
      this.syncBodies();
      return true;
    }
    if (id === 'capacitor') {
      const frac = Math.max(0, Math.min(1, (point.y - 0.35) / 1.0));
      this.values.C = Math.round((10 + frac * 490) / 10) * 10;
      this.syncBodies();
      return true;
    }
    return false;
  }

  captureState() {
    return { vc: this.vc };
  }

  restoreState(state) {
    if (!state) return;
    this.vc = typeof state.vc === 'number' ? state.vc : 0;
  }
}

export default RcCircuitSim;
