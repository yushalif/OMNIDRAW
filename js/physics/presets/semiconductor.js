/**
 * Preset — Semiconductors: The p-n Junction Diode
 * A p-type slab (holes) meets an n-type slab (electrons); the depletion layer
 * widens under reverse bias and collapses under forward bias, so current flows
 * one way only. Uses the Shockley diode equation I = I₀(e^(V/nV_T) − 1).
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const JUNCTION_X = 0;
const HALF_W = 5.4;
const HALF_H = 2.2;
const K_B = 1.380649e-23;
const Q_E = 1.602176634e-19;
const V_T = (K_B * 300) / Q_E; // ≈ 0.02585 V

const MATERIALS = {
  silicon: { label: 'Silicon', Eg: 1.12, n: 1.9, I0: 1.6e-8, color: '#0ea5e9' },
  germanium: { label: 'Germanium', Eg: 0.67, n: 1.25, I0: 2e-7, color: '#f59e0b' }
};

export class SemiconductorSim extends BaseSimulation {
  constructor() {
    super({
      id: 'semiconductor',
      name: 'Semiconductors: p-n Junction',
      category: 'Modern Physics',
      blurb: 'Forward bias collapses the depletion layer and current flows; reverse bias widens it and blocks.'
    });
    this.defineParams([
      { key: 'material', label: 'Material', type: 'select', value: 'silicon', options: [
        { value: 'silicon', label: 'Silicon (Si)' },
        { value: 'germanium', label: 'Germanium (Ge)' }
      ] },
      { key: 'bias', label: 'Bias direction', type: 'select', value: 'forward', options: [
        { value: 'forward', label: 'Forward bias (+)' },
        { value: 'reverse', label: 'Reverse bias (−)' }
      ] },
      { key: 'voltage', label: 'Applied voltage', min: 0, max: 1.2, step: 0.01, value: 0.62, unit: 'V' },
      { key: 'doping', label: 'Doping (relative)', min: 0.2, max: 1, step: 0.05, value: 0.6, unit: '' },
      { key: 'temp', label: 'Temperature', min: 250, max: 400, step: 5, value: 300, unit: 'K' }
    ]);
    this.overlays = { ...this.overlays, trail: false, ghosts: false, velocity: false, acceleration: false, netForce: false, forces: false };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.carriers = [];
    this.crossed = 0;
    this._seedCarriers();
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  material() {
    return MATERIALS[this.values.material] || MATERIALS.silicon;
  }

  signedVoltage() {
    return this.values.bias === 'forward' ? this.values.voltage : -this.values.voltage;
  }

  thermalVoltage() {
    return (K_B * this.values.temp) / Q_E;
  }

  currentAmps() {
    const m = this.material();
    const V = this.signedVoltage();
    const nVt = m.n * this.thermalVoltage();
    const I = m.I0 * (Math.exp(Math.min(30, V / nVt)) - 1);
    // clamp to a classroom-friendly range (reverse leakage stays tiny)
    return Math.max(-1e-9, Math.min(0.25, I));
  }

  depletionWidth() {
    // wider when reverse biased, narrow when forward biased
    const V = this.signedVoltage();
    const builtIn = this.material().Eg * 0.62;
    const rel = Math.max(0.02, 1 - V / builtIn);
    return Math.min(1.9, 0.28 + 0.95 * Math.sqrt(rel * this.values.doping + 0.02));
  }

  _seedCarriers() {
    this.carriers = [];
    for (let i = 0; i < 26; i += 1) {
      const nSide = i % 2 === 0;
      this.carriers.push({
        kind: nSide ? 'electron' : 'hole',
        x: nSide ? 0.4 + Math.random() * (HALF_W - 0.6) : -HALF_W + 0.2 + Math.random() * (HALF_W - 0.6),
        y: -HALF_H + 0.25 + Math.random() * (HALF_H * 2 - 0.5),
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        drift: Math.random() < 0.5
      });
    }
  }

  step(dt) {
    this.time += dt;
    const I = this.currentAmps();
    const mA = I * 1000;
    const dep = this.depletionWidth();
    const forward = this.values.bias === 'forward';
    const drive = Math.max(-1.4, Math.min(2.4, mA / 6));
    this.carriers.forEach((c) => {
      // random thermal wander
      c.vx += (Math.random() - 0.5) * 0.9 * dt;
      c.vy += (Math.random() - 0.5) * 0.9 * dt;
      c.vx *= 0.985;
      c.vy *= 0.985;
      // electric drift: electrons opposite to conventional current
      const dir = c.kind === 'electron' ? 1 : -1;
      c.x += (c.vx + drive * dir) * dt;
      c.y += c.vy * dt;
      if (c.y < -HALF_H + 0.16) { c.y = -HALF_H + 0.16; c.vy = Math.abs(c.vy); }
      if (c.y > HALF_H - 0.16) { c.y = HALF_H - 0.16; c.vy = -Math.abs(c.vy); }
      if (c.x < -HALF_W + 0.16) { c.x = -HALF_W + 0.16; c.vx = Math.abs(c.vx); }
      if (c.x > HALF_W - 0.16) { c.x = HALF_W - 0.16; c.vx = -Math.abs(c.vx); }
      // block crossing the depletion layer unless forward biased
      const blocked = forward ? Math.abs(c.x) < dep * 0.06 : Math.abs(c.x) < dep * 0.5;
      if (blocked && Math.sign(c.x) !== Math.sign(c.vx + drive * dir)) {
        c.x = Math.sign(c.x || 1) * (dep * (forward ? 0.06 : 0.5) + 0.02);
        c.vx *= -0.4;
      }
    });
    this.syncBodies();
  }

  syncBodies() {
    this.bodies = [];
    const m = this.material();
    const V = this.signedVoltage();
    const I = this.currentAmps();
    const dep = this.depletionWidth();
    const Vt = this.thermalVoltage();
    const forward = this.values.bias === 'forward';
    const barrier = forward ? Math.max(0.05, m.Eg * 0.62 - this.values.voltage) : m.Eg * 0.62 + this.values.voltage;

    this.metrics = {
      I: I * 1000,
      V,
      dep,
      barrier,
      R: Math.abs(I) > 1e-12 ? Math.abs(V / I) / 1000 : 0,
      temp: this.values.temp
    };
    this.telemetry = [
      { label: 'Applied voltage', value: V.toFixed(2), unit: 'V', color: '#22d3ee' },
      { label: 'Current', value: Math.abs(I) < 1e-6 ? (I * 1e6).toFixed(2) + ' µA' : (I * 1000).toFixed(2) + ' mA', unit: '', color: '#f59e0b' },
      { label: 'Depletion width', value: (dep * 100).toFixed(0), unit: 'nm eq.', color: '#8b5cf6' },
      { label: 'Barrier potential', value: barrier.toFixed(2), unit: 'V', color: '#ef4444' },
      { label: 'Dynamic resistance', value: Math.abs(I) > 1e-9 ? (Math.abs(V / I) / 1000).toFixed(2) : '∞', unit: 'kΩ' },
      { label: 'Material', value: m.label, unit: '' },
      { label: 'Band gap E_g', value: m.Eg.toFixed(2), unit: 'eV' },
      { label: 'State', value: forward ? (I > 1e-4 ? 'conducting' : 'below threshold') : 'blocking', unit: '', color: forward ? '#10b981' : '#ef4444' }
    ];
    this.plotSeries = [
      { key: 'I', label: 'current (mA)', color: '#f59e0b' },
      { key: 'dep', label: 'depletion width (nm eq.)', color: '#8b5cf6' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -6.2, xMax: 6.2, yMin: -3.4, yMax: 4.2 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const dep = this.depletionWidth();
    const forward = this.values.bias === 'forward';
    const I = this.currentAmps();
    const m = this.material();

    const topLeft = mapper.toScreen(-HALF_W, HALF_H);
    const botRight = mapper.toScreen(HALF_W, -HALF_H);
    const midY = mapper.toScreen(0, 0).y;
    const jLeft = mapper.toScreen(JUNCTION_X - dep, HALF_H);
    const jRight = mapper.toScreen(JUNCTION_X + dep, -HALF_H);

    ctx.save();
    // p region
    ctx.fillStyle = 'rgba(239,68,68,0.14)';
    ctx.fillRect(topLeft.x, topLeft.y, jLeft.x - topLeft.x, botRight.y - topLeft.y);
    // n region
    ctx.fillStyle = 'rgba(37,99,235,0.14)';
    ctx.fillRect(jRight.x, topLeft.y, botRight.x - jRight.x, botRight.y - topLeft.y);
    // depletion layer
    ctx.fillStyle = palette.isDark ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.14)';
    ctx.fillRect(jLeft.x, topLeft.y, jRight.x - jLeft.x, botRight.y - topLeft.y);
    // fixed ionised dopants in the depletion layer
    ctx.strokeStyle = palette.isDark ? 'rgba(226,232,240,0.55)' : 'rgba(51,65,85,0.5)';
    ctx.lineWidth = 1.6;
    const ionRows = 4;
    for (let i = 0; i < ionRows; i += 1) {
      const y = topLeft.y + 18 + ((botRight.y - topLeft.y - 36) * i) / (ionRows - 1);
      ctx.beginPath();
      ctx.moveTo(jLeft.x + 4, y);
      ctx.lineTo(jRight.x - 4, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(jLeft.x + 10, y, 2.4, 0, Math.PI * 2);
      ctx.arc(jRight.x - 10, y, 2.4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // outer slab border
    ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#334155';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(topLeft.x, topLeft.y, botRight.x - topLeft.x, botRight.y - topLeft.y);

    // p / n labels
    ctx.fillStyle = '#ef4444';
    ctx.font = '900 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('p-type', mapper.toScreen(-HALF_W / 2 - 0.4, 1.45).x, mapper.toScreen(0, 1.45).y);
    ctx.fillStyle = '#2563eb';
    ctx.fillText('n-type', mapper.toScreen(HALF_W / 2 + 0.4, 1.45).x, mapper.toScreen(0, 1.45).y);

    // depletion label
    ctx.fillStyle = palette.muted;
    ctx.font = '800 13px Inter, sans-serif';
    ctx.fillText('depletion layer', mapper.toScreen(0, -HALF_H - 0.5).x, mapper.toScreen(0, -HALF_H - 0.5).y);
    ctx.fillStyle = '#8b5cf6';
    ctx.font = '800 14px Inter, sans-serif';
    ctx.fillText(`${(dep * 100).toFixed(0)} nm eq.`, mapper.toScreen(0, -HALF_H - 0.95).x, mapper.toScreen(0, -HALF_H - 0.95).y);

    // carriers
    this.carriers.forEach((c) => {
      const s = mapper.toScreen(c.x, c.y);
      ctx.fillStyle = c.kind === 'electron' ? '#3b82f6' : '#f87171';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.kind === 'electron' ? '−' : '+', s.x, s.y + 0.5);
    });

    // current arrow across the whole junction
    const arrowY = mapper.toScreen(0, HALF_H + 0.75).y;
    const a = mapper.toScreen(-HALF_W + 0.4, 0).x;
    const b = mapper.toScreen(HALF_W - 0.4, 0).x;
    const mA = I * 1000;
    ctx.strokeStyle = Math.abs(mA) > 0.02 ? '#f59e0b' : palette.muted;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a, arrowY);
    ctx.lineTo(b, arrowY);
    ctx.stroke();
    const tip = forward ? b : a;
    const dir = forward ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(tip, arrowY);
    ctx.lineTo(tip - dir * 16, arrowY - 7);
    ctx.lineTo(tip - dir * 16, arrowY + 7);
    ctx.closePath();
    ctx.fill();
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(
      Math.abs(mA) < 0.01 ? 'I ≈ 0 — blocked' : `I = ${Math.abs(mA).toFixed(1)} mA (conventional)`,
      (a + b) / 2,
      arrowY + 8
    );

    // headline
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.ink;
    ctx.font = '800 16px Inter, sans-serif';
    ctx.fillText(`${m.label} diode · ${forward ? 'forward' : 'reverse'} bias`, mapper.toScreen(-6, 3.95).x, mapper.toScreen(0, 3.95).y);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 13px Inter, sans-serif';
    ctx.fillText(
      `Shockley: I = I₀(e^(V/nV_T) − 1)   n = ${m.n}   V_T = ${(this.thermalVoltage() * 1000).toFixed(1)} mV`,
      mapper.toScreen(-6, 3.4).x,
      mapper.toScreen(0, 3.4).y
    );
    ctx.restore();
  }

  getHandles() {
    // Bias slider: vertical travel along the n-side contact sets the applied voltage.
    const frac = Math.max(0, Math.min(1, this.values.voltage / 1.2));
    return [{
      id: 'bias',
      x: HALF_W - 0.7,
      y: -1.7 + frac * 3.4,
      r: 10,
      label: `bias ${this.values.voltage.toFixed(2)} V`,
      color: '#22d3ee'
    }];
  }

  dragHandle(id, point) {
    if (id !== 'bias') return false;
    const frac = Math.max(0, Math.min(1, (point.y + 1.7) / 3.4));
    this.values.voltage = Math.round(frac * 120) / 100;
    this.syncBodies();
    return true;
  }

  captureState() {
    return {
      carriers: this.carriers.map((c) => ({ kind: c.kind, x: c.x, y: c.y, vx: c.vx, vy: c.vy })),
      crossed: this.crossed
    };
  }

  restoreState(state) {
    if (!state) return;
    this.carriers = state.carriers.map((c) => ({ ...c }));
    this.crossed = state.crossed || 0;
  }
}

export default SemiconductorSim;
