/**
 * Preset — Standing Waves on a String
 * A string fixed at both ends driven at one of its natural frequencies.
 * f_n = (n/2L)·√(T/μ); nodes stay still while antinodes oscillate.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const CENTER_Y = 1.9;

export class StandingWavesSim extends BaseSimulation {
  constructor() {
    super({
      id: 'standing-waves',
      name: 'Standing Waves on a String',
      category: 'Waves',
      blurb: 'Tension, density and length set the harmonics — nodes, antinodes and f = (n/2L)√(T/μ).'
    });
    this.defineParams([
      { key: 'T', label: 'Tension T', min: 2, max: 120, step: 1, value: 40, unit: 'N' },
      { key: 'mu', label: 'Linear density μ', min: 0.002, max: 0.02, step: 0.001, value: 0.008, unit: 'kg/m' },
      { key: 'L', label: 'String length L', min: 2, max: 6, step: 0.1, value: 4, unit: 'm' },
      { key: 'n', label: 'Harmonic n', min: 1, max: 5, step: 1, value: 1, unit: '' },
      { key: 'A', label: 'Antinode amplitude', min: 0.05, max: 0.6, step: 0.01, value: 0.34, unit: 'm' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: false,
      ghosts: false,
      velocity: true,
      acceleration: false,
      netForce: false,
      forces: false
    };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  physics() {
    const { T, mu, L, n, A } = this.values;
    const v = Math.sqrt(T / mu);
    const lambda = (2 * L) / n;
    const f = v / lambda;
    const period = 1 / f;
    return { v, lambda, f, period, n, L, A, k: (n * Math.PI) / L };
  }

  step(dt) {
    this.time += dt;
    this.syncBodies();
  }

  waveY(x, t = this.time) {
    const p = this.physics();
    return p.A * Math.sin(p.k * x) * Math.cos(2 * Math.PI * p.f * t);
  }

  syncBodies() {
    const p = this.physics();
    const t = this.time;
    const xA = p.L / (2 * p.n);
    const yA = this.waveY(xA, t);
    const vA = -p.A * 2 * Math.PI * p.f * Math.cos(2 * Math.PI * p.f * t);

    this.bodies = [];
    this.metrics = {
      f: p.f,
      v: p.v,
      lambda: p.lambda,
      amplitude: p.A,
      yA,
      vA,
      nodes: p.n + 1
    };
    this.telemetry = [
      { label: 'Frequency f', value: p.f.toFixed(2), unit: 'Hz', color: '#38bdf8' },
      { label: 'Wave speed v', value: p.v.toFixed(1), unit: 'm/s' },
      { label: 'Wavelength λ', value: p.lambda.toFixed(2), unit: 'm', color: '#22c55e' },
      { label: 'Harmonic n', value: String(p.n), unit: '' },
      { label: 'Nodes', value: String(p.n + 1), unit: '' },
      { label: 'Antinodes', value: String(p.n), unit: '' },
      { label: 'Period T', value: `${(p.period * 1000).toFixed(0)}`, unit: 'ms' },
      { label: 'String mass', value: (p.L * this.values.mu * 1000).toFixed(0), unit: 'g' }
    ];
    this.plotSeries = [
      { key: 'yA', label: 'antinode y (m)', color: '#38bdf8' },
      { key: 'vA', label: 'antinode v (m/s)', color: '#f59e0b' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    return { xMin: -1.1, xMax: this.values.L + 1.1, yMin: -0.9, yMax: 4.4 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const p = this.physics();
    const L = p.L;
    const left = mapper.toScreen(0, CENTER_Y);
    const right = mapper.toScreen(L, CENTER_Y);
    const amplitudePx = p.A * mapper.k;

    ctx.save();
    // envelope
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i <= 100; i += 1) {
      const x = (L * i) / 100;
      const s = mapper.toScreen(x, CENTER_Y + p.A * Math.abs(Math.sin(p.k * x)));
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    for (let i = 100; i >= 0; i -= 1) {
      const x = (L * i) / 100;
      const s = mapper.toScreen(x, CENTER_Y - p.A * Math.abs(Math.sin(p.k * x)));
      ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // supports
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#475569';
    ctx.lineWidth = 2.6;
    [left, right].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - amplitudePx - 34);
      ctx.lineTo(s.x, s.y + amplitudePx + 34);
      ctx.stroke();
      for (let i = -amplitudePx - 30; i <= amplitudePx + 30; i += 10) {
        ctx.beginPath();
        ctx.moveTo(s.x, s.y + i);
        ctx.lineTo(s.x + (s === left ? -8 : 8), s.y + i + 6);
        ctx.strokeStyle = palette.muted;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 2.6;
    });

    // nodes
    ctx.fillStyle = '#f59e0b';
    for (let k = 0; k <= p.n; k += 1) {
      const x = (k * L) / p.n;
      const s = mapper.toScreen(x, CENTER_Y);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // string
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= 160; i += 1) {
      const x = (L * i) / 160;
      const s = mapper.toScreen(x, CENTER_Y + this.waveY(x));
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();

    // antinode label
    const ax = L / (2 * p.n);
    const ap = mapper.toScreen(ax, CENTER_Y + p.A);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('antinode', ap.x, ap.y - 10);

    // readout plaque
    ctx.fillStyle = palette.panel;
    ctx.strokeStyle = 'rgba(56,189,248,0.5)';
    ctx.lineWidth = 1.2;
    const bx = mapper.toScreen(-1.0, 0).x;
    const by = mapper.toScreen(0, 4.05).y;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, 250, 58, 7);
    else ctx.rect(bx, by, 250, 58);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`f${this.sub(p.n)} = ${p.f.toFixed(2)} Hz`, bx + 12, by + 18);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(`n = ${p.n}   λ = ${p.lambda.toFixed(2)} m   v = ${p.v.toFixed(1)} m/s`, bx + 12, by + 39);
    ctx.restore();
  }

  sub(n) {
    return String(n)
      .split('')
      .map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)] || d)
      .join('');
  }

  getHandles() {
    const p = this.physics();
    const xA = p.L / (2 * p.n);
    return [
      { id: 'amplitude', x: xA, y: CENTER_Y + p.A, r: 9, label: 'amplitude', color: '#38bdf8' },
      { id: 'length', x: p.L, y: CENTER_Y, r: 9, label: 'string length', color: '#f59e0b' }
    ];
  }

  dragHandle(id, point) {
    const p = this.physics();
    if (id === 'amplitude') {
      this.values.A = Math.max(0.05, Math.min(0.6, Math.abs(point.y - CENTER_Y)));
    } else if (id === 'length') {
      this.values.L = Math.max(2, Math.min(6, point.x));
    } else {
      return false;
    }
    this.syncBodies();
    return true;
  }

  captureState() {
    return { time: this.time };
  }

  restoreState(state) {
    if (state && Number.isFinite(state.time)) this.time = state.time;
    this.syncBodies();
  }
}

export default StandingWavesSim;
