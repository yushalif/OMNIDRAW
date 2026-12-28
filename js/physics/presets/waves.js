/**
 * Preset 8 — Waves & Superposition
 * Transverse standing waves, longitudinal particle view, and a 2-source ripple field.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const TWO_PI = Math.PI * 2;

export class WavesSim extends BaseSimulation {
  constructor() {
    super({
      id: 'waves',
      name: 'Waves & Superposition',
      category: 'Waves',
      blurb: 'Two sources with live amplitude, frequency, wavelength and phase.'
    });
    this.defineParams([
      {
        key: 'mode',
        label: 'View',
        type: 'select',
        value: 'transverse',
        options: [
          { value: 'transverse', label: 'Transverse superposition' },
          { value: 'longitudinal', label: 'Longitudinal particles' },
          { value: 'ripples', label: '2-source ripple field' }
        ]
      },
      { key: 'a1', label: 'Amplitude A₁', min: 0, max: 2, step: 0.01, value: 1, unit: 'm' },
      { key: 'a2', label: 'Amplitude A₂', min: 0, max: 2, step: 0.01, value: 1, unit: 'm' },
      { key: 'f', label: 'Frequency f', min: 0.05, max: 3, step: 0.01, value: 0.7, unit: 'Hz' },
      { key: 'lambda', label: 'Wavelength λ', min: 0.5, max: 10, step: 0.1, value: 4, unit: 'm' },
      { key: 'phase', label: 'Phase φ', min: 0, max: 360, step: 1, value: 90, unit: '°' }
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
    this.showEnergy = false;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.sources = [{ x: -3, y: 2.6 }, { x: 3, y: 2.6 }];
    this.syncBodies();
  }

  omega() {
    return TWO_PI * this.values.f;
  }

  k() {
    return TWO_PI / this.values.lambda;
  }

  phaseRad() {
    return (this.values.phase * Math.PI) / 180;
  }

  resultant(x) {
    const k = this.k();
    const w = this.omega();
    const t = this.time;
    const p = this.phaseRad();
    const y1 = this.values.a1 * Math.sin(k * x - w * t);
    const y2 = this.values.a2 * Math.sin(k * x + w * t + p);
    return y1 + y2;
  }

  step(dt) {
    this.time += dt;
    this.syncBodies();
  }

  syncBodies() {
    this.bodies = [];
    const v = this.values.f * this.values.lambda;
    const phaseDiff = this.values.phase;
    const resultAtZero = this.resultant(0);
    const maxAmp = this.values.a1 + this.values.a2;
    const minAmp = Math.abs(this.values.a1 - this.values.a2);

    this.metrics = {
      x: 0,
      y: resultAtZero,
      vx: 0,
      vy: 0,
      speed: v,
      a: resultAtZero,
      KE: 0,
      PE: 0,
      E: 0,
      maxAmp,
      minAmp
    };

    this.telemetry = [
      { label: 'Frequency f', value: this.values.f.toFixed(2), unit: 'Hz', color: '#0ea5e9' },
      { label: 'Wavelength λ', value: this.values.lambda.toFixed(2), unit: 'm' },
      { label: 'Speed v = fλ', value: v.toFixed(2), unit: 'm/s', color: '#10b981' },
      { label: 'Phase φ', value: `${this.values.phase.toFixed(0)}°` },
      { label: 'A₁ / A₂', value: `${this.values.a1.toFixed(2)} / ${this.values.a2.toFixed(2)}`, unit: 'm' },
      { label: 'Σ displacement at x=0', value: resultAtZero.toFixed(3), unit: 'm', color: '#8b5cf6' },
      { label: 'Max amplitude', value: maxAmp.toFixed(2), unit: 'm' },
      { label: 'Node amplitude', value: minAmp.toFixed(2), unit: 'm', color: '#f59e0b' }
    ];
    this.plotSeries = [
      { key: 'y', label: 'Σ at x=0 (m)', color: '#8b5cf6' },
      { key: 'speed', label: 'wave speed (m/s)', color: '#10b981' }
    ];
  }

  getView() {
    if (this.values.mode === 'ripples') {
      return { xMin: -8.5, xMax: 8.5, yMin: -2.5, yMax: 7.5 };
    }
    return { xMin: -9.5, xMax: 9.5, yMin: -3.2, yMax: 4.6 };
  }

  drawExtras(ctx, mapper, { palette }) {
    if (this.values.mode === 'ripples') {
      this.drawRipples(ctx, mapper, palette);
      return;
    }
    if (this.values.mode === 'longitudinal') {
      this.drawLongitudinal(ctx, mapper, palette);
      return;
    }
    this.drawTransverse(ctx, mapper, palette);
  }

  drawTransverse(ctx, mapper, palette) {
    const baseY = 1.2;
    const k = this.k();
    const w = this.omega();
    const p = this.phaseRad();
    const A1 = this.values.a1;
    const A2 = this.values.a2;
    const xMin = -9;
    const xMax = 9;
    const samples = 520;

    ctx.save();
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(mapper.toScreen(xMin, baseY).x, mapper.toScreen(0, baseY).y);
    ctx.lineTo(mapper.toScreen(xMax, baseY).x, mapper.toScreen(0, baseY).y);
    ctx.stroke();

    const plot = (color, width, dash, fn) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i <= samples; i += 1) {
        const x = xMin + ((xMax - xMin) * i) / samples;
        const y = baseY + fn(x);
        const pt = mapper.toScreen(x, y);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };

    plot('rgba(14,165,233,0.55)', 1.4, [4, 4], (x) => A1 * Math.sin(k * x - w * this.time));
    plot('rgba(249,115,22,0.55)', 1.4, [4, 4], (x) => A2 * Math.sin(k * x + w * this.time + p));
    plot('#8b5cf6', 2.6, [], (x) => this.resultant(x));

    // Nodes: visible when the two amplitudes nearly match (standing wave).
    if (Math.abs(A1 - A2) < 0.03) {
      const nodes = [];
      for (let n = -20; n <= 20; n += 1) {
        const x = (n * Math.PI - p / 2) / k;
        if (x >= xMin && x <= xMax) nodes.push(x);
      }
      nodes.forEach((x) => {
        const pt = mapper.toScreen(x, baseY);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
      if (nodes.length) {
        ctx.fillStyle = '#f59e0b';
        ctx.font = '600 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('nodes (destructive)', mapper.toScreen(nodes[Math.floor(nodes.length / 2)], baseY).x, mapper.toScreen(0, baseY).y + 18);
      }
    }

    // legend
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'left';
    const ly = mapper.toScreen(xMin, baseY - 1.8);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillText('wave 1 →', ly.x, ly.y);
    ctx.fillStyle = '#f97316';
    ctx.fillText('← wave 2', ly.x + 62, ly.y);
    ctx.fillStyle = '#8b5cf6';
    ctx.fillText('superposition', ly.x + 126, ly.y);
    ctx.restore();
  }

  drawLongitudinal(ctx, mapper, palette) {
    const baseY = 1.0;
    const xMin = -9;
    const xMax = 9;
    const count = 90;
    const scale = 0.7;

    ctx.save();
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(mapper.toScreen(xMin, baseY).x, mapper.toScreen(0, baseY).y);
    ctx.lineTo(mapper.toScreen(xMax, baseY).x, mapper.toScreen(0, baseY).y);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i <= count; i += 1) {
      const x0 = xMin + ((xMax - xMin) * i) / count;
      const disp = this.resultant(x0) * scale;
      const pt = mapper.toScreen(x0 + disp, baseY);
      const alpha = 0.25 + 0.6 * Math.min(1, Math.abs(disp) / Math.max(0.3, scale));
      ctx.fillStyle = `rgba(139,92,246,${alpha})`;
      ctx.strokeStyle = 'rgba(139,92,246,0.85)';
      ctx.lineWidth = 1;
      const r = Math.max(1.4, mapper.k * 0.035);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = palette.muted;
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('compressions', mapper.toScreen(-4.5, baseY).x, mapper.toScreen(0, baseY).y - 24);
    ctx.fillText('rarefactions', mapper.toScreen(4.5, baseY).x, mapper.toScreen(0, baseY).y - 24);
    ctx.restore();
  }

  drawRipples(ctx, mapper, palette) {
    const k = this.k();
    const w = this.omega();
    const p = this.phaseRad();
    const s1 = this.sources ? this.sources[0] : { x: -3, y: 2.6 };
    const s2 = this.sources ? this.sources[1] : { x: 3, y: 2.6 };
    const xMin = -8;
    const xMax = 8;
    const yMin = -2;
    const yMax = 7;
    const step = 0.16;
    const dot = Math.max(1.4, Math.min(2.6, mapper.k * 0.032));

    ctx.save();
    for (let x = xMin; x <= xMax; x += step) {
      for (let y = yMin; y <= yMax; y += step) {
        const r1 = Math.hypot(x - s1.x, y - s1.y);
        const r2 = Math.hypot(x - s2.x, y - s2.y);
        const y1 = (this.values.a1 * Math.sin(k * r1 - w * this.time)) / Math.sqrt(Math.max(0.6, r1));
        const y2 = (this.values.a2 * Math.sin(k * r2 - w * this.time + p)) / Math.sqrt(Math.max(0.6, r2));
        const amp = y1 + y2;
        const norm = Math.max(0.12, Math.min(1, Math.abs(amp) * 1.7));
        const pt = mapper.toScreen(x, y);
        ctx.fillStyle = amp >= 0 ? `rgba(14,165,233,${norm})` : `rgba(239,68,68,${norm})`;
        ctx.fillRect(pt.x - dot / 2, pt.y - dot / 2, dot, dot);
      }
    }

    [s1, s2].forEach((s, i) => {
      const pt = mapper.toScreen(s.x, s.y);
      const color = i === 0 ? '#0ea5e9' : '#f97316';
      ctx.fillStyle = 'rgba(15,23,42,0.9)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      // label plate so S1/S2 stay legible over the interference field
      ctx.font = '800 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = `S${i + 1}`;
      const lw = ctx.measureText(label).width + 10;
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(pt.x - lw / 2, pt.y - 25, lw, 14, 4) : ctx.rect(pt.x - lw / 2, pt.y - 25, lw, 14);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillText(label, pt.x, pt.y - 18);
    });

    ctx.fillStyle = palette.muted;
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'left';
    const legend = mapper.toScreen(-8, 7);
    ctx.fillStyle = 'rgba(14,165,233,0.9)';
    ctx.fillText('crest', legend.x, legend.y + 13);
    ctx.fillStyle = 'rgba(239,68,68,0.9)';
    ctx.fillText('trough', legend.x + 50, legend.y + 13);
    ctx.restore();
  }

  getHandles() {
    if (this.values.mode === 'ripples') {
      const s = this.sources || [{ x: -3, y: 2.6 }, { x: 3, y: 2.6 }];
      return [
        { id: 's1', x: s[0].x, y: s[0].y, r: 10, label: 'S₁', color: '#0ea5e9' },
        { id: 's2', x: s[1].x, y: s[1].y, r: 10, label: 'S₂', color: '#f97316' }
      ];
    }
    const baseY = this.values.mode === 'longitudinal' ? 1.0 : 1.2;
    return [
      { id: 'a1', x: 0, y: baseY + this.values.a1, label: 'A₁', color: '#0ea5e9' },
      { id: 'a2', x: 0.6, y: baseY - this.values.a2, label: 'A₂', color: '#f97316' }
    ];
  }

  dragHandle(id, point) {
    if (id === 's1' || id === 's2') {
      if (!this.sources) this.sources = [{ x: -3, y: 2.6 }, { x: 3, y: 2.6 }];
      const idx = id === 's1' ? 0 : 1;
      this.sources[idx] = {
        x: Math.max(-7.5, Math.min(7.5, point.x)),
        y: Math.max(-1.5, Math.min(6.8, point.y))
      };
      this.syncBodies();
      return true;
    }
    const baseY = this.values.mode === 'longitudinal' ? 1.0 : 1.2;
    if (id === 'a1') {
      this.values.a1 = Math.max(0, Math.min(2, point.y - baseY));
      this.syncBodies();
      return true;
    }
    if (id === 'a2') {
      this.values.a2 = Math.max(0, Math.min(2, baseY - point.y));
      this.syncBodies();
      return true;
    }
    return false;
  }

  captureState() {
    return { sources: (this.sources || []).map((s) => ({ ...s })) };
  }

  restoreState(state) {
    if (!state || !state.sources) return;
    this.sources = state.sources.map((s) => ({ ...s }));
  }
}

export default WavesSim;
