/**
 * Preset — Electric Circuits: Series & Parallel (Ohm's law)
 * Battery + two resistors with animated conventional-current flow, live
 * equivalent resistance, branch currents and power. Schematic scales with the board.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const LOOP = {
  left: -4.6,
  right: 4.2,
  top: 2.8,
  bottom: -0.9,
  batteryTop: 0.55,
  batteryBottom: 0.05
};

export class CircuitSim extends BaseSimulation {
  constructor() {
    super({
      id: 'circuits',
      name: 'Electric Circuits: Series & Parallel',
      category: 'Electricity',
      blurb: 'Switch between series and parallel resistors — compare equivalent resistance, current and voltage.'
    });
    this.defineParams([
      { key: 'mode', label: 'Circuit', type: 'select', value: 'series', options: [
        { value: 'series', label: 'Series (same current)' },
        { value: 'parallel', label: 'Parallel (same voltage)' }
      ] },
      { key: 'V', label: 'Battery voltage V', min: 1, max: 24, step: 0.5, value: 12, unit: 'V' },
      { key: 'R1', label: 'Resistance R₁', min: 1, max: 40, step: 0.5, value: 10, unit: 'Ω' },
      { key: 'R2', label: 'Resistance R₂', min: 1, max: 40, step: 0.5, value: 20, unit: 'Ω' }
    ]);
    this.overlays = { ...this.overlays, trail: false, ghosts: false, velocity: false, acceleration: false, netForce: false, forces: false };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.charge = 0;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  valuesNow() {
    const { mode, V, R1, R2 } = this.values;
    if (mode === 'series') {
      const Req = R1 + R2;
      const I = V / Req;
      return { Req, I, I1: I, I2: I, V1: I * R1, V2: I * R2, P: V * I, P1: I * I * R1, P2: I * I * R2 };
    }
    const Req = (R1 * R2) / (R1 + R2);
    const I = V / Req;
    return { Req, I, I1: V / R1, I2: V / R2, V1: V, V2: V, P: V * I, P1: (V * V) / R1, P2: (V * V) / R2 };
  }

  step(dt) {
    this.time += dt;
    this.charge += this.valuesNow().I * dt;
    this.syncBodies();
  }

  syncBodies() {
    this.bodies = [];
    const c = this.valuesNow();
    this.metrics = { I: c.I, Req: c.Req, P: c.P, charge: this.charge, T: 0 };
    this.telemetry = [
      { label: 'Equivalent R', value: c.Req.toFixed(1), unit: 'Ω', color: '#22d3ee' },
      { label: 'Total current I', value: c.I.toFixed(2), unit: 'A', color: '#f59e0b' },
      { label: 'Current R₁', value: c.I1.toFixed(2), unit: 'A' },
      { label: 'Current R₂', value: c.I2.toFixed(2), unit: 'A' },
      { label: 'Voltage across R₁', value: c.V1.toFixed(1), unit: 'V' },
      { label: 'Voltage across R₂', value: c.V2.toFixed(1), unit: 'V' },
      { label: 'Total power', value: c.P.toFixed(1), unit: 'W', color: '#8b5cf6' },
      { label: 'Battery', value: this.values.V.toFixed(1), unit: 'V', color: '#10b981' }
    ];
    this.plotSeries = [
      { key: 'P', label: 'power (W)', color: '#8b5cf6' },
      { key: 'charge', label: 'charge flown (C)', color: '#f59e0b' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -6.4, xMax: 6.2, yMin: -3, yMax: 5.8 };
  }

  wire(ctx, mapper, a, b) {
    const A = mapper.toScreen(a.x, a.y);
    const B = mapper.toScreen(b.x, b.y);
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.stroke();
  }

  resistor(ctx, mapper, x, y, label, value, color) {
    const c = mapper.toScreen(x, y);
    const w = 74;
    const h = 30;
    ctx.save();
    ctx.fillStyle = 'rgba(30,41,59,0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(c.x - w / 2, c.y - h / 2, w, h, 6) : ctx.rect(c.x - w / 2, c.y - h / 2, w, h);
    ctx.fill();
    ctx.stroke();
    // zig-zag
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const x0 = c.x - w / 2 + 8;
    const x1 = c.x + w / 2 - 8;
    const steps = 6;
    for (let i = 0; i <= steps; i += 1) {
      const px = x0 + ((x1 - x0) * i) / steps;
      const py = c.y + (i === 0 || i === steps ? 0 : i % 2 === 0 ? 6 : -6);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${label} = ${value}`, c.x, c.y - h / 2 - 7);
    ctx.restore();
  }

  drawFlow(ctx, mapper, points, current, color) {
    if (!points.length || Math.abs(current) < 0.005) return;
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
    const speed = Math.min(150, 24 + Math.abs(current) * 22);
    const offset = (this.time * speed) % spacing;
    const count = Math.max(1, Math.floor(total / spacing));
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < count; i += 1) {
      let d = (i * spacing + offset) % total;
      const s = seg.find((q) => d >= q.start && d <= q.start + q.len) || seg[seg.length - 1];
      const t = Math.min(1, Math.max(0, (d - s.start) / (s.len || 1)));
      const x = s.a.x + (s.b.x - s.a.x) * t;
      const y = s.a.y + (s.b.y - s.a.y) * t;
      ctx.beginPath();
      ctx.arc(x, y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawExtras(ctx, mapper, { palette }) {
    const c = this.valuesNow();
    const isSeries = this.values.mode === 'series';
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#1e293b';
    ctx.lineWidth = 3.2;

    // battery (left side, both layouts)
    const bx = LOOP.left;
    this.wire(ctx, mapper, { x: bx, y: LOOP.batteryTop }, { x: bx, y: LOOP.top });
    this.wire(ctx, mapper, { x: bx, y: LOOP.bottom }, { x: bx, y: LOOP.batteryBottom });
    // battery plates
    const p1 = mapper.toScreen(bx, LOOP.batteryTop - 0.08);
    const p2 = mapper.toScreen(bx, LOOP.batteryBottom + 0.08);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(p1.x - 15, p1.y);
    ctx.lineTo(p1.x + 15, p1.y);
    ctx.moveTo(p2.x - 8, p2.y);
    ctx.lineTo(p2.x + 8, p2.y);
    ctx.stroke();
    ctx.fillStyle = '#10b981';
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${this.values.V} V`, p1.x - 22, (p1.y + p2.y) / 2);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.fillText('+', p1.x - 22, p1.y - 14);
    ctx.fillText('−', p2.x - 22, p2.y + 14);

    // wires
    ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#1e293b';
    ctx.lineWidth = 3.2;
    if (isSeries) {
      this.wire(ctx, mapper, { x: bx, y: LOOP.top }, { x: LOOP.right, y: LOOP.top });
      this.wire(ctx, mapper, { x: LOOP.right, y: LOOP.top }, { x: LOOP.right, y: LOOP.bottom });
      this.wire(ctx, mapper, { x: LOOP.right, y: LOOP.bottom }, { x: bx, y: LOOP.bottom });
      this.resistor(ctx, mapper, -1.9, LOOP.top, 'R₁', `${this.values.R1} Ω`, '#f59e0b');
      this.resistor(ctx, mapper, 1.9, LOOP.top, 'R₂', `${this.values.R2} Ω`, '#f59e0b');
      this.drawFlow(ctx, mapper, [
        { x: bx, y: LOOP.top },
        { x: LOOP.right, y: LOOP.top },
        { x: LOOP.right, y: LOOP.bottom },
        { x: bx, y: LOOP.bottom }
      ], c.I, '#fbbf24');
    } else {
      const bxRight = 0.4;
      this.wire(ctx, mapper, { x: bx, y: LOOP.top }, { x: bxRight, y: LOOP.top });
      this.wire(ctx, mapper, { x: bxRight, y: LOOP.top }, { x: bxRight, y: LOOP.bottom });
      this.wire(ctx, mapper, { x: bxRight, y: LOOP.bottom }, { x: bx, y: LOOP.bottom });
      this.wire(ctx, mapper, { x: bxRight, y: LOOP.top }, { x: LOOP.right, y: LOOP.top });
      this.wire(ctx, mapper, { x: bxRight, y: 1.0 }, { x: LOOP.right, y: 1.0 });
      this.wire(ctx, mapper, { x: LOOP.right, y: LOOP.top }, { x: LOOP.right, y: LOOP.bottom });
      this.resistor(ctx, mapper, 2.4, LOOP.top, 'R₁', `${this.values.R1} Ω`, '#f59e0b');
      this.resistor(ctx, mapper, 2.4, 1.0, 'R₂', `${this.values.R2} Ω`, '#f59e0b');
      this.drawFlow(ctx, mapper, [
        { x: bx, y: LOOP.top },
        { x: bxRight, y: LOOP.top },
        { x: bxRight, y: LOOP.bottom },
        { x: bx, y: LOOP.bottom }
      ], c.I, '#fbbf24');
      this.drawFlow(ctx, mapper, [{ x: bxRight, y: LOOP.top }, { x: LOOP.right, y: LOOP.top }], c.I1, '#fbbf24');
      this.drawFlow(ctx, mapper, [{ x: bxRight, y: 1.0 }, { x: LOOP.right, y: 1.0 }], c.I2, '#fbbf24');
    }

    // headline readouts
    ctx.fillStyle = palette.ink;
    ctx.font = '800 16px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isSeries ? 'Series: same current, voltages add' : 'Parallel: same voltage, currents add',
      mapper.toScreen(-6.2, 5.35).x,
      mapper.toScreen(0, 5.35).y
    );
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 15px Inter, sans-serif';
    ctx.fillText(
      `R_eq = ${c.Req.toFixed(1)} Ω    I = ${c.I.toFixed(2)} A    P = ${c.P.toFixed(1)} W`,
      mapper.toScreen(-6.2, 4.55).x,
      mapper.toScreen(0, 4.55).y
    );
    ctx.fillStyle = palette.muted;
    ctx.font = '600 13px Inter, sans-serif';
    ctx.fillText(
      isSeries ? 'I = V / (R₁ + R₂)' : 'R_eq = R₁R₂ / (R₁ + R₂)',
      mapper.toScreen(-6.2, 3.92).x,
      mapper.toScreen(0, 3.92).y
    );
    ctx.restore();
  }

  resistorPositions() {
    return this.values.mode === 'series'
      ? [{ id: 'R1', x: -1.9, y: LOOP.top }, { id: 'R2', x: 1.9, y: LOOP.top }]
      : [{ id: 'R1', x: 2.4, y: LOOP.top }, { id: 'R2', x: 2.4, y: 1.0 }];
  }

  getHandles() {
    const v = this.values.V;
    // A marker on the left-hand wire doubles as the battery-voltage slider.
    const batteryY = LOOP.bottom + ((v - 1) / 23) * (LOOP.top - LOOP.bottom);
    const handles = [{ id: 'battery', x: LOOP.left, y: batteryY, r: 9, label: `${v} V`, color: '#10b981' }];
    this.resistorPositions().forEach((r) => {
      handles.push({ id: r.id, x: r.x, y: r.y, r: 12, label: `${r.id} = ${this.values[r.id]} Ω`, color: '#f59e0b' });
    });
    return handles;
  }

  dragHandle(id, point, initial) {
    if (id === 'battery') {
      const frac = Math.max(0, Math.min(1, (point.y - LOOP.bottom) / (LOOP.top - LOOP.bottom)));
      this.values.V = Math.round((1 + frac * 23) * 2) / 2;
      this.syncBodies();
      return true;
    }
    if (id === 'R1' || id === 'R2') {
      if (initial || !this._dragLast || this._dragLast.id !== id) {
        this._dragLast = { id, x: point.x, y: point.y };
        return true;
      }
      const dx = point.x - this._dragLast.x;
      this._dragLast.x = point.x;
      this._dragLast.y = point.y;
      if (Math.abs(dx) > 1e-4) {
        this.values[id] = Math.max(1, Math.min(40, Math.round((this.values[id] + dx * 12) * 2) / 2));
        this.syncBodies();
      }
      return true;
    }
    return false;
  }

  captureState() {
    return { charge: this.charge };
  }

  restoreState(state) {
    if (!state) return;
    this.charge = state.charge || 0;
  }
}

export default CircuitSim;
