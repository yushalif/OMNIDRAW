/**
 * Preset — Thermodynamics: Heat, Work & a Moving Piston
 * A fixed amount of ideal gas in a cylinder. Heat it (or cool it) with a burner
 * and watch T, P and V respond; the free piston shows isobaric expansion while
 * a locked piston shows isochoric pressure rise.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const R = 8.314;
const N_MOL = 0.05;
const CV = 1.5 * R;
const CP = 2.5 * R;
const V_MIN = 0.006; // 6 L
const V_MAX = 0.032; // 32 L
const V0 = 0.012;
const P0 = (N_MOL * R * 300) / V0;
const CYL_W = 3;
const PISTON_AREA = 0.02; // m² — schematic bore
const ROD_AREA = 0.01; // m² — conduction rod cross-section
const RESERVOIR_C = 900; // J/K — each reservoir's heat capacity
// External pressure that balances the default 10 kg piston at P0.
const P_EXT = P0 - (10 * 9.81) / PISTON_AREA;

export class ThermodynamicsSim extends BaseSimulation {
  constructor() {
    super({
      id: 'thermodynamics',
      name: 'Thermodynamics: Piston & Heat',
      category: 'Thermal',
      blurb: 'Heat a gas in a cylinder: temperature, pressure, volume, work and internal energy respond together.'
    });
    this.defineParams([
      { key: 'mode', label: 'Process', type: 'select', value: 'free', options: [
        { value: 'free', label: 'Free piston (constant P)' },
        { value: 'locked', label: 'Locked piston (constant V)' },
        { value: 'conduction', label: 'Heat conduction along a rod' }
      ] },
      { key: 'Qdot', label: 'Heat rate Q̇', min: -600, max: 1800, step: 25, value: 600, unit: 'W' },
      { key: 'n', label: 'Gas amount n', min: 0.02, max: 0.12, step: 0.01, value: N_MOL, unit: 'mol' },
      { key: 'pistonMass', label: 'Piston mass', min: 2, max: 30, step: 1, value: 10, unit: 'kg' },
      { key: 'k', label: 'Rod conductivity k', min: 40, max: 400, step: 5, value: 205, unit: 'W/(m·K)' },
      { key: 'rodLength', label: 'Rod length L', min: 0.2, max: 1.5, step: 0.05, value: 0.6, unit: 'm' }
    ]);
    this.overlays = { ...this.overlays, trail: false, ghosts: false, velocity: false, acceleration: false, netForce: false, forces: false };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.T = 300;
    this.V = V0;
    this.Q = 0;
    this.W = 0;
    this.Th = 420;
    this.Tc = 300;
    this.Qcond = 0;
    this.particles = [];
    for (let i = 0; i < 22; i += 1) {
      this.particles.push({
        x: -CYL_W / 2 + 0.2 + Math.random() * (CYL_W - 0.4),
        y: 0.15 + Math.random() * 1.6,
        vx: (Math.random() - 0.5) * 2.4,
        vy: (Math.random() - 0.5) * 2.4
      });
    }
    this.syncBodies();
  }

  onParamChange(key) {
    // A free piston re-equilibrates its volume when the gas amount or the
    // piston load changes; the clock and the rest of the state are preserved.
    if (key === 'mode' || key === 'n' || key === 'pistonMass') {
      if (this.values.mode === 'free') {
        const P = this.externalPressure();
        this.V = Math.min(V_MAX, Math.max(V_MIN, (this.values.n * R * this.T) / P));
      }
    }
    if (this.values.mode === 'conduction' && !Number.isFinite(this.Th)) {
      this.Th = 420;
      this.Tc = 300;
      this.Qcond = 0;
    }
    this.syncBodies();
  }

  externalPressure() {
    return P_EXT + (this.values.pistonMass * 9.81) / PISTON_AREA;
  }

  pressure() {
    return (this.values.n * R * this.T) / this.V;
  }

  conductionPower() {
    const dT = this.Th - this.Tc;
    return (this.values.k * ROD_AREA * dT) / Math.max(0.05, this.values.rodLength);
  }

  rodSpan() {
    // Screen-world span of the rod for the current length slider, centred.
    const half = 0.35 + 2.25 * ((this.values.rodLength - 0.2) / 1.3);
    return { start: -half, end: half, y: 2.45 };
  }

  pistonY() {
    const t = (this.V - V_MIN) / (V_MAX - V_MIN);
    return 1.5 + t * 3.9;
  }

  step(dt) {
    this.time += dt;
    if (this.values.mode === 'conduction') {
      const P = this.conductionPower();
      const dQ = P * dt;
      this.Th = Math.max(150, Math.min(1200, this.Th - dQ / RESERVOIR_C));
      this.Tc = Math.max(150, Math.min(1200, this.Tc + dQ / RESERVOIR_C));
      this.Qcond += dQ;
      this.syncBodies();
      return;
    }
    const n = this.values.n;
    const Qdot = this.values.Qdot;
    const free = this.values.mode === 'free';
    const dQ = Qdot * dt;
    this.Q += dQ;

    if (free) {
      const P = this.externalPressure();
      // Isobaric heating: ΔT = Q / (n·C_P), then V follows the ideal-gas law.
      let nextT = this.T + dQ / (n * CP);
      let nextV = (n * R * nextT) / P;

      if (nextV > V_MAX) {
        const actualdV = V_MAX - this.V;
        nextV = V_MAX;
        this.W += P * actualdV;
        nextT = Math.min(1100, this.T + (dQ - P * actualdV) / (n * CV));
      } else if (nextV < V_MIN) {
        const actualdV = V_MIN - this.V;
        nextV = V_MIN;
        this.W += P * actualdV;
        nextT = Math.max(120, this.T + (dQ - P * actualdV) / (n * CV));
      } else {
        this.W += P * (nextV - this.V);
      }
      this.V = nextV;
      this.T = Math.min(1100, Math.max(120, nextT));
    } else {
      this.T = Math.min(1100, Math.max(120, this.T + dQ / (n * CV)));
    }

    // particles follow temperature and the moving piston
    const top = this.pistonY() - 0.12;
    const target = 0.9 + Math.sqrt(this.T / 300) * 1.1;
    this.particles.forEach((p) => {
      const s = Math.hypot(p.vx, p.vy) || 1;
      const k = 1 + (target / s - 1) * Math.min(1, dt * 2.2);
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const halfW = CYL_W / 2 - 0.15;
      if (p.x < -halfW) { p.x = -halfW; p.vx = Math.abs(p.vx); }
      if (p.x > halfW) { p.x = halfW; p.vx = -Math.abs(p.vx); }
      if (p.y < 0.12) { p.y = 0.12; p.vy = Math.abs(p.vy); }
      if (p.y > top) { p.y = top; p.vy = -Math.abs(p.vy); }
    });
    this.syncBodies();
  }

  syncBodies() {
    this.bodies = [];
    if (this.values.mode === 'conduction') {
      const P = this.conductionPower();
      const Rth = this.values.rodLength / (this.values.k * ROD_AREA);
      const dT = this.Th - this.Tc;
      this.metrics = {
        T: (this.Th + this.Tc) / 2,
        Th: this.Th,
        Tc: this.Tc,
        dT,
        P,
        Q: this.Qcond,
        R: Rth
      };
      this.telemetry = [
        { label: 'Hot reservoir T_h', value: this.Th.toFixed(1), unit: 'K', color: '#ef4444' },
        { label: 'Cold reservoir T_c', value: this.Tc.toFixed(1), unit: 'K', color: '#38bdf8' },
        { label: 'Temperature gap ΔT', value: dT.toFixed(1), unit: 'K', color: '#f59e0b' },
        { label: 'Heat current P', value: P.toFixed(0), unit: 'W', color: '#f97316' },
        { label: 'Heat transferred Q', value: (this.Qcond / 1000).toFixed(2), unit: 'kJ' },
        { label: 'Conductivity k', value: this.values.k.toFixed(0), unit: 'W/(m·K)', color: '#8b5cf6' },
        { label: 'Rod length L', value: this.values.rodLength.toFixed(2), unit: 'm' },
        { label: 'Thermal resistance', value: Rth.toFixed(3), unit: 'K/W', color: '#10b981' }
      ];
      this.plotSeries = [
        { key: 'Th', label: 'hot reservoir (K)', color: '#ef4444' },
        { key: 'Tc', label: 'cold reservoir (K)', color: '#38bdf8' }
      ];
      return;
    }
    const P = this.pressure();
    const dU = this.values.n * CV * (this.T - 300);
    const pistonCm = ((this.V - V_MIN) / (V_MAX - V_MIN)) * 40;

    this.metrics = {
      T: this.T,
      P: P / 1000,
      V: this.V * 1000,
      Q: this.Q / 1000,
      W: this.W,
      dU,
      piston: pistonCm
    };
    this.telemetry = [
      { label: 'Temperature', value: this.T.toFixed(0), unit: 'K', color: '#f97316' },
      { label: 'Pressure', value: (P / 1000).toFixed(1), unit: 'kPa', color: '#ef4444' },
      { label: 'Volume', value: (this.V * 1000).toFixed(1), unit: 'L', color: '#0ea5e9' },
      { label: 'Heat added Q', value: (this.Q / 1000).toFixed(2), unit: 'kJ', color: '#f59e0b' },
      { label: 'Work done W', value: this.W.toFixed(1), unit: 'J' },
      { label: 'Internal energy ΔU', value: dU.toFixed(1), unit: 'J', color: '#8b5cf6' },
      { label: 'Piston mass', value: this.values.pistonMass.toFixed(0), unit: 'kg' },
      { label: 'Process', value: this.values.mode === 'free' ? 'isobaric' : 'isochoric', unit: '', color: '#10b981' }
    ];
    this.plotSeries = [
      { key: 'T', label: 'temperature (K)', color: '#f97316' },
      { key: 'V', label: 'volume (L)', color: '#0ea5e9' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    if (this.values.mode === 'conduction') {
      return { xMin: -4.2, xMax: 4.2, yMin: -0.8, yMax: 4.8 };
    }
    return { xMin: -3.8, xMax: 3.8, yMin: -1.6, yMax: 7.2 };
  }

  drawExtras(ctx, mapper, { palette }) {
    if (this.values.mode === 'conduction') {
      this.drawConduction(ctx, mapper, palette);
      return;
    }
    const hw = CYL_W / 2;
    const base = mapper.toScreen(-hw, 0);
    const top = mapper.toScreen(hw, 0);
    const gasTop = mapper.toScreen(0, this.pistonY()).y;
    const wallBottom = mapper.toScreen(0, 0).y;

    ctx.save();
    // gas body
    const grad = ctx.createLinearGradient(0, wallBottom, 0, gasTop);
    grad.addColorStop(0, 'rgba(249,115,22,0.16)');
    grad.addColorStop(1, `rgba(249,115,22,${0.08 + 0.22 * Math.min(1, this.T / 900)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(base.x, gasTop, top.x - base.x, wallBottom - gasTop);

    // cylinder walls
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(base.x, gasTop - 4);
    ctx.lineTo(base.x, wallBottom);
    ctx.lineTo(top.x, wallBottom);
    ctx.lineTo(top.x, gasTop - 4);
    ctx.stroke();

    // particles
    this.particles.forEach((p) => {
      const s = mapper.toScreen(p.x, p.y);
      ctx.fillStyle = `hsl(${205 - 190 * Math.min(1, Math.hypot(p.vx, p.vy) / 3.2)}, 90%, 55%)`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // piston
    const py = mapper.toScreen(0, this.pistonY()).y;
    ctx.fillStyle = palette.isDark ? '#64748b' : '#cbd5e1';
    ctx.strokeStyle = palette.isDark ? '#e2e8f0' : '#334155';
    ctx.lineWidth = 2;
    ctx.fillRect(base.x, py - 14, top.x - base.x, 16);
    ctx.strokeRect(base.x, py - 14, top.x - base.x, 16);
    // piston rod
    const rodTop = mapper.toScreen(0, 6.7).y;
    ctx.fillStyle = palette.isDark ? '#475569' : '#94a3b8';
    ctx.fillRect(mapper.toScreen(-0.19, 6.7).x, py - 14, mapper.toScreen(0.19, 6.7).x - mapper.toScreen(-0.19, 6.7).x, rodTop - (py - 14));
    ctx.strokeRect(mapper.toScreen(-0.19, 6.7).x, py - 14, mapper.toScreen(0.19, 6.7).x - mapper.toScreen(-0.19, 6.7).x, rodTop - (py - 14));

    // burner / cooler
    const bx = mapper.toScreen(0, -0.55);
    if (this.values.Qdot > 0) {
      const flame = 0.45 + 0.2 * Math.sin(this.time * 9);
      ctx.fillStyle = 'rgba(249,115,22,0.85)';
      ctx.beginPath();
      ctx.moveTo(bx.x - 28, bx.y + 14);
      ctx.quadraticCurveTo(bx.x - 10, bx.y - 16 * flame, bx.x, bx.y - 34 * flame);
      ctx.quadraticCurveTo(bx.x + 10, bx.y - 16 * flame, bx.x + 28, bx.y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(253,224,71,0.9)';
      ctx.beginPath();
      ctx.moveTo(bx.x - 13, bx.y + 12);
      ctx.quadraticCurveTo(bx.x - 4, bx.y - 6 * flame, bx.x, bx.y - 17 * flame);
      ctx.quadraticCurveTo(bx.x + 4, bx.y - 6 * flame, bx.x + 13, bx.y + 12);
      ctx.closePath();
      ctx.fill();
    } else if (this.values.Qdot < 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(bx.x - 22 + i * 22, bx.y + 8);
        ctx.lineTo(bx.x - 10 + i * 22, bx.y - 6);
        ctx.lineTo(bx.x - 22 + i * 22, bx.y - 20);
        ctx.stroke();
      }
    }

    // labels on a plaque so the piston rod never cuts through the text
    const plaqueTop = mapper.toScreen(-hw - 1.0, 6.72);
    const plaqueBot = mapper.toScreen(hw + 1.0, 5.5);
    ctx.fillStyle = palette.isDark ? 'rgba(15,23,42,0.97)' : 'rgba(255,255,255,0.97)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(plaqueTop.x, plaqueTop.y, plaqueBot.x - plaqueTop.x, plaqueBot.y - plaqueTop.y, 7);
    else ctx.rect(plaqueTop.x, plaqueTop.y, plaqueBot.x - plaqueTop.x, plaqueBot.y - plaqueTop.y);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(249,115,22,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`T = ${this.T.toFixed(0)} K`, mapper.toScreen(-hw, 6.4).x, mapper.toScreen(0, 6.4).y);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 13px Inter, sans-serif';
    ctx.fillText(
      `P = ${(this.pressure() / 1000).toFixed(1)} kPa   ·   V = ${(this.V * 1000).toFixed(1)} L   ·   piston ${this.values.pistonMass.toFixed(0)} kg`,
      mapper.toScreen(-hw, 5.82).x,
      mapper.toScreen(0, 5.82).y
    );
    ctx.fillStyle = this.values.Qdot >= 0 ? '#f97316' : '#38bdf8';
    ctx.font = '800 13.5px Inter, sans-serif';
    ctx.fillText(
      this.values.Qdot === 0 ? 'No heat flow' : this.values.Qdot > 0 ? `Heating at ${this.values.Qdot} W` : `Cooling at ${-this.values.Qdot} W`,
      mapper.toScreen(-hw, -1.15).x,
      mapper.toScreen(0, -1.15).y
    );
    ctx.restore();
  }

  drawConduction(ctx, mapper, palette) {
    const span = this.rodSpan();
    const P = this.conductionPower();
    const dT = this.Th - this.Tc;
    const y = span.y;
    const rodL = mapper.toScreen(span.start, y);
    const rodR = mapper.toScreen(span.end, y);
    const halfH = 0.27 * mapper.k;
    const hotL = mapper.toScreen(span.start - 0.95, y);
    const coldR = mapper.toScreen(span.end + 0.95, y);
    const resTop = mapper.toScreen(0, y + 0.75).y;
    const resBot = mapper.toScreen(0, y - 0.75).y;

    ctx.save();
    // reservoirs
    ctx.fillStyle = 'rgba(239,68,68,0.22)';
    ctx.strokeStyle = 'rgba(239,68,68,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(hotL.x, resTop, rodL.x - hotL.x, resBot - resTop, 8);
    else ctx.rect(hotL.x, resTop, rodL.x - hotL.x, resBot - resTop);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(56,189,248,0.2)';
    ctx.strokeStyle = 'rgba(56,189,248,0.8)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(rodR.x, resTop, coldR.x - rodR.x, resBot - resTop, 8);
    else ctx.rect(rodR.x, resTop, coldR.x - rodR.x, resBot - resTop);
    ctx.fill();
    ctx.stroke();

    // rod with a live temperature gradient
    const grad = ctx.createLinearGradient(rodL.x, 0, rodR.x, 0);
    const hotWarm = `rgba(239,68,68,${0.35 + 0.35 * Math.min(1, this.Th / 700)})`;
    const coldWarm = `rgba(56,189,248,${0.35 + 0.35 * Math.min(1, this.Tc / 700)})`;
    grad.addColorStop(0, hotWarm);
    grad.addColorStop(0.5, 'rgba(148,163,184,0.55)');
    grad.addColorStop(1, coldWarm);
    ctx.fillStyle = grad;
    ctx.fillRect(rodL.x, rodL.y - halfH, rodR.x - rodL.x, halfH * 2);
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(rodL.x, rodL.y - halfH, rodR.x - rodL.x, halfH * 2);

    // heat-flow arrows (length/opacity follow the current)
    const strength = Math.min(1, Math.abs(P) / 900);
    const dir = Math.sign(P) || 1;
    const steps = 6;
    ctx.strokeStyle = `rgba(249,115,22,${0.3 + 0.65 * strength})`;
    ctx.fillStyle = `rgba(249,115,22,${0.35 + 0.6 * strength})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < steps; i += 1) {
      const t = (i + 0.5) / steps;
      const ax = rodL.x + (rodR.x - rodL.x) * t;
      const ay = rodL.y;
      const len = 11 + 16 * strength;
      ctx.beginPath();
      ctx.moveTo(ax - (dir * len) / 2, ay);
      ctx.lineTo(ax + (dir * len) / 2, ay);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ax + (dir * len) / 2, ay);
      ctx.lineTo(ax + (dir * len) / 2 - dir * 6, ay - 5);
      ctx.lineTo(ax + (dir * len) / 2 - dir * 6, ay + 5);
      ctx.closePath();
      ctx.fill();
    }

    // reservoir readouts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ef4444';
    ctx.font = '800 15px Inter, sans-serif';
    ctx.fillText(`${this.Th.toFixed(0)} K`, (hotL.x + rodL.x) / 2, rodL.y - 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`${this.Tc.toFixed(0)} K`, (rodR.x + coldR.x) / 2, rodL.y - 4);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 11px Inter, sans-serif';
    ctx.fillText('hot', (hotL.x + rodL.x) / 2, rodL.y + 18);
    ctx.fillText('cold', (rodR.x + coldR.x) / 2, rodL.y + 18);

    // equation plaque above the rod, clear of the control panel
    const px = mapper.toScreen(-3.35, 4.5).x;
    const py = mapper.toScreen(-3.35, 4.5).y;
    const pw = mapper.toScreen(3.35, 0).x - px;
    ctx.fillStyle = palette.panel;
    ctx.strokeStyle = 'rgba(249,115,22,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(px, py, pw, 74, 8);
    else ctx.rect(px, py, pw, 74);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.ink;
    ctx.font = '800 14px Inter, sans-serif';
    ctx.fillText(`P = kA ΔT / L = ${P.toFixed(0)} W`, px + 12, py + 19);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(
      `k = ${this.values.k.toFixed(0)} W/(m·K)  ·  L = ${this.values.rodLength.toFixed(2)} m  ·  A = 0.01 m²  ·  ΔT = ${dT.toFixed(1)} K`,
      px + 12,
      py + 39
    );
    ctx.fillStyle = this.Th - this.Tc < 2 ? '#22c55e' : '#f97316';
    ctx.font = '700 12px Inter, sans-serif';
    ctx.fillText(
      this.Th - this.Tc < 2
        ? 'Thermal equilibrium — net heat flow has stopped'
        : `Heat flows hot → cold · Q total = ${(this.Qcond / 1000).toFixed(2)} kJ`,
      px + 12,
      py + 58
    );
    ctx.restore();
  }

  getHandles() {
    if (this.values.mode === 'conduction') {
      const span = this.rodSpan();
      return [
        { id: 'rod', x: span.end, y: span.y, r: 10, label: `L = ${this.values.rodLength.toFixed(2)} m`, color: '#38bdf8' },
        { id: 'hot', x: span.start - 0.55, y: 1.9 + ((this.Th - 300) / 300) * 2.6, r: 9, label: `T_h = ${this.Th.toFixed(0)} K`, color: '#ef4444' }
      ];
    }
    if (this.values.mode !== 'free') return [];
    return [{ id: 'piston', x: 0, y: this.pistonY(), r: 10, label: 'piston', color: '#38bdf8' }];
  }

  dragHandle(id, point) {
    if (this.values.mode === 'conduction') {
      if (id === 'rod') {
        const frac = Math.max(0, Math.min(1, (Math.abs(point.x) - 0.35) / 2.25));
        this.values.rodLength = Math.round((0.2 + frac * 1.3) * 100) / 100;
        this.syncBodies();
        return true;
      }
      if (id === 'hot') {
        const frac = Math.max(0, Math.min(1, (point.y - 1.9) / 2.6));
        this.Th = Math.round(300 + frac * 300);
        if (this.Th < this.Tc) this.Tc = Math.max(150, this.Th - 20);
        this.syncBodies();
        return true;
      }
      return false;
    }
    if (id !== 'piston' || this.values.mode !== 'free') return false;
    const frac = Math.max(0, Math.min(1, (point.y - 1.5) / 3.9));
    this.V = V_MIN + frac * (V_MAX - V_MIN);
    // Move along the isobar: T is fixed by the external pressure at this volume.
    this.T = Math.max(120, Math.min(1100, (this.externalPressure() * this.V) / (this.values.n * R)));
    const top = this.pistonY() - 0.14;
    this.particles.forEach((p) => {
      if (p.y > top) {
        p.y = top;
        p.vy = -Math.abs(p.vy);
      }
    });
    this.syncBodies();
    return true;
  }

  captureState() {
    return {
      T: this.T,
      V: this.V,
      Q: this.Q,
      W: this.W,
      Th: this.Th,
      Tc: this.Tc,
      Qcond: this.Qcond,
      particles: this.particles.map((p) => [p.x, p.y, p.vx, p.vy])
    };
  }

  restoreState(state) {
    if (!state) return;
    this.T = state.T;
    this.V = state.V;
    this.Q = state.Q;
    this.W = state.W;
    this.Th = typeof state.Th === 'number' ? state.Th : 420;
    this.Tc = typeof state.Tc === 'number' ? state.Tc : 300;
    this.Qcond = state.Qcond || 0;
    this.particles = state.particles.map(([x, y, vx, vy]) => ({ x, y, vx, vy }));
  }
}

export default ThermodynamicsSim;
