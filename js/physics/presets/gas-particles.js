/**
 * Preset — Gas Particles & Pressure (kinetic theory)
 * N molecules in a closed box; temperature sets molecular speed, wall impacts
 * build pressure. Visual motion is slowed for the classroom; telemetry reports
 * the true SI root-mean-square speed.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const BOX_W = 8;
const BOX_H = 5;
const BOX_D = 1;
const K_B = 1.380649e-23;
const U = 1.6605390666e-27; // atomic mass unit

export class GasParticlesSim extends BaseSimulation {
  constructor() {
    super({
      id: 'gas-particles',
      name: 'Gas Particles & Pressure',
      category: 'Thermal',
      blurb: 'Kinetic theory in a box: heat the gas, watch molecules speed up and pressure rise.'
    });
    this.defineParams([
      { key: 'T', label: 'Temperature T', min: 80, max: 900, step: 5, value: 300, unit: 'K' },
      { key: 'N', label: 'Molecules shown', min: 12, max: 60, step: 1, value: 36, unit: '', integer: true },
      { key: 'molar', label: 'Molar mass', min: 2, max: 44, step: 1, value: 28, unit: 'g/mol' },
      { key: 'pause', label: 'Freeze motion', type: 'toggle', value: false }
    ]);
    this.overlays = { ...this.overlays, trail: false, ghosts: false, velocity: false, acceleration: false, netForce: false, forces: false };
    this.trackedIds = [];
    this.reset();
  }

  molarMassKg() {
    return this.values.molar * 1e-3;
  }

  rmsSpeed() {
    return Math.sqrt((3 * K_B * this.values.T * 6.02214076e23) / this.molarMassKg());
  }

  reset() {
    this.time = 0;
    this.particles = [];
    this.wallHits = 0;
    this.hitWindow = [];
    this.impulseWindow = [];
    this.seedParticles(this.values.N);
    this.syncBodies();
  }

  seedParticles(count) {
    this.particles = [];
    const base = this.displaySpeedFactor();
    for (let i = 0; i < count; i += 1) {
      this.particles.push(this.makeParticle(base));
    }
  }

  makeParticle(base = this.displaySpeedFactor()) {
    const angle = Math.random() * Math.PI * 2;
    const speed = base * (0.7 + Math.random() * 0.7);
    return {
      x: -BOX_W / 2 + 0.15 + Math.random() * (BOX_W - 0.3),
      y: -BOX_H / 2 + 0.15 + Math.random() * (BOX_H - 0.3),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      m: this.molarMassKg() / 6.02214076e23
    };
  }

  /** Add or remove molecules in place so the run clock never restarts. */
  ensureParticleCount() {
    const target = this.values.N;
    while (this.particles.length < target) {
      this.particles.push(this.makeParticle());
    }
    if (this.particles.length > target) this.particles.length = target;
  }

  onParamChange(key) {
    if (key === 'N') this.ensureParticleCount();
    if (key === 'T') this.rescaleSpeeds();
    if (key === 'molar') {
      const m = this.molarMassKg() / 6.02214076e23;
      this.particles.forEach((p) => { p.m = m; });
      this.rescaleSpeeds();
    }
    this.syncBodies();
  }

  displaySpeedFactor() {
    // display speeds kept in a comfortable 1.2–3.3 m/s range
    return 0.35 + 0.65 * Math.sqrt(this.values.T / 300);
  }

  rescaleSpeeds() {
    this.particles.forEach((p) => {
      const s = Math.hypot(p.vx, p.vy) || 1;
      const target = this.displaySpeedFactor() * (0.85 + Math.random() * 0.3);
      p.vx = (p.vx / s) * target;
      p.vy = (p.vy / s) * target;
    });
  }

  /** Relax the mean molecular speed toward the value set by T (keeps the spread). */
  thermalize(dt) {
    if (!this.particles.length) return;
    const target = this.displaySpeedFactor();
    const mean = this.particles.reduce((s, p) => s + Math.hypot(p.vx, p.vy), 0) / this.particles.length;
    if (mean <= 1e-6) return;
    const k = 1 + (target / mean - 1) * Math.min(1, dt * 1.8);
    this.particles.forEach((p) => {
      p.vx *= k;
      p.vy *= k;
    });
  }

  step(dt) {
    this.time += dt;
    const frozen = this.values.pause;
    const halfW = BOX_W / 2 - 0.12;
    const halfH = BOX_H / 2 - 0.12;
    let hits = 0;
    if (!frozen) {
      this.thermalize(dt);
      this.particles.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < -halfW) {
          p.x = -halfW;
          p.vx = Math.abs(p.vx);
          hits += 1;
        } else if (p.x > halfW) {
          p.x = halfW;
          p.vx = -Math.abs(p.vx);
          hits += 1;
        }
        if (p.y < -halfH) {
          p.y = -halfH;
          p.vy = Math.abs(p.vy);
          hits += 1;
        } else if (p.y > halfH) {
          p.y = halfH;
          p.vy = -Math.abs(p.vy);
          hits += 1;
        }
      });
    }
    this.wallHits += hits;
    this.hitWindow.push({ t: this.time, hits });
    while (this.hitWindow.length && this.time - this.hitWindow[0].t > 1.5) this.hitWindow.shift();
    this.syncBodies();
  }

  syncBodies() {
    this.bodies = [];
    const T = this.values.T;
    const vRms = this.rmsSpeed();
    const volume = BOX_W * BOX_H * BOX_D;
    const pressureRel = ((this.values.N / 36) * (T / 300) * (40 / volume)) * 100;
    const totalHits = this.hitWindow.reduce((s, w) => s + w.hits, 0);
    const span = Math.max(0.4, this.hitWindow.length ? this.time - this.hitWindow[0].t : 0.4);
    const collisionRate = totalHits / span;
    const avgSpeed = this.particles.reduce((s, p) => s + Math.hypot(p.vx, p.vy), 0) / Math.max(1, this.particles.length);
    const ke = 1.5 * K_B * T;

    this.metrics = { T, vRms, pressureRel, collisionRate, speed: avgSpeed, volume };
    this.telemetry = [
      { label: 'Temperature', value: T.toFixed(0), unit: 'K', color: '#f97316' },
      { label: 'Pressure (relative)', value: pressureRel.toFixed(1), unit: 'kPa eq.', color: '#ef4444' },
      { label: 'RMS speed (real)', value: vRms.toFixed(0), unit: 'm/s', color: '#0ea5e9' },
      { label: 'Mean KE / molecule', value: (ke / 1e-21).toFixed(2), unit: '×10⁻²¹ J' },
      { label: 'Wall collisions', value: collisionRate.toFixed(0), unit: '/s', color: '#8b5cf6' },
      { label: 'Mean speed (display)', value: avgSpeed.toFixed(2), unit: 'm/s', color: '#22d3ee' },
      { label: 'Molecules', value: String(this.values.N), unit: '' },
      { label: 'Molar mass', value: this.values.molar.toFixed(0), unit: 'g/mol' }
    ];
    this.plotSeries = [
      { key: 'pressureRel', label: 'pressure (kPa eq.)', color: '#ef4444' },
      { key: 'speed', label: 'mean display speed (m/s)', color: '#0ea5e9' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -5.4, xMax: 5.4, yMin: -3.2, yMax: 4.6 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const l = mapper.toScreen(-BOX_W / 2, -BOX_H / 2);
    const r = mapper.toScreen(BOX_W / 2, BOX_H / 2);
    ctx.save();
    // container
    ctx.fillStyle = palette.isDark ? 'rgba(15,23,42,0.5)' : 'rgba(241,245,249,0.65)';
    ctx.fillRect(l.x, r.y, r.x - l.x, l.y - r.y);
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#475569';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(l.x, r.y, r.x - l.x, l.y - r.y);

    // particles
    const maxSpeed = Math.max(1, ...this.particles.map((p) => Math.hypot(p.vx, p.vy)));
    this.particles.forEach((p) => {
      const s = mapper.toScreen(p.x, p.y);
      const frac = Math.hypot(p.vx, p.vy) / maxSpeed;
      const hue = 205 - 205 * frac;
      ctx.fillStyle = `hsl(${hue}, 88%, ${52 + 8 * frac}%)`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // thermometer bar on the left
    const tX = mapper.toScreen(-5.1, 0).x;
    const tTop = mapper.toScreen(0, 4.3).y;
    const tBot = mapper.toScreen(0, -2.9).y;
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(tX, tTop, 12, tBot - tTop);
    const frac = (this.values.T - 80) / (900 - 80);
    const fillH = (tBot - tTop) * frac;
    const grad = ctx.createLinearGradient(0, tBot, 0, tTop);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#ef4444');
    ctx.fillStyle = grad;
    ctx.fillRect(tX + 1.5, tBot - fillH, 9, fillH);
    ctx.fillStyle = palette.ink;
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${this.values.T.toFixed(0)} K`, tX + 18, tBot - fillH);

    // speed distribution above the box (Maxwell–Boltzmann style)
    const hLeft = mapper.toScreen(-2.8, 0).x;
    const hRight = mapper.toScreen(4.7, 0).x;
    const hTop = mapper.toScreen(0, 4.12).y;
    const hBot = mapper.toScreen(0, 2.82).y;
    ctx.fillStyle = palette.isDark ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.78)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(hLeft, hTop, hRight - hLeft, hBot - hTop, 6);
    else ctx.rect(hLeft, hTop, hRight - hLeft, hBot - hTop);
    ctx.fill();
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.32)' : 'rgba(100,116,139,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = palette.muted;
    ctx.font = '800 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('speed distribution — heating shifts it right', hLeft + 8, hTop + 5);

    const bins = 20;
    const maxBin = Math.max(0.4, maxSpeed * 1.15);
    const counts = new Array(bins).fill(0);
    this.particles.forEach((p) => {
      const idx = Math.min(bins - 1, Math.floor((Math.hypot(p.vx, p.vy) / maxBin) * bins));
      counts[idx] += 1;
    });
    const peak = Math.max(1, ...counts);
    const plotTop = hTop + 22;
    const plotBot = hBot - 5;
    const plotW = hRight - hLeft - 16;
    const bw = plotW / bins;
    counts.forEach((c, i) => {
      const bh = ((plotBot - plotTop) * c) / peak;
      const hue = 205 - 175 * (i / (bins - 1));
      ctx.fillStyle = `hsla(${hue}, 88%, 58%, 0.9)`;
      ctx.fillRect(hLeft + 8 + i * bw + 0.6, plotBot - bh, Math.max(1, bw - 1.2), bh);
    });

    // caption
    ctx.fillStyle = palette.muted;
    ctx.font = '600 13px Inter, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('Molecules move faster as T rises — more wall impacts, higher pressure.', mapper.toScreen(-BOX_W / 2, -2.9).x, mapper.toScreen(-BOX_W / 2, -2.9).y);
    ctx.restore();
  }

  getHandles() {
    const frac = (this.values.T - 80) / (900 - 80);
    return [{ id: 'temp', x: -5.0, y: -2.9 + frac * 7.2, r: 8, label: 'temperature', color: '#f97316' }];
  }

  dragHandle(id, point) {
    if (id !== 'temp') return false;
    const frac = Math.max(0, Math.min(1, (point.y + 2.9) / 7.2));
    this.values.T = Math.round((80 + frac * 820) / 5) * 5;
    this.rescaleSpeeds();
    this.syncBodies();
    return true;
  }

  captureState() {
    return {
      particles: this.particles.map((p) => [p.x, p.y, p.vx, p.vy]),
      wallHits: this.wallHits
    };
  }

  restoreState(state) {
    if (!state) return;
    const m = this.molarMassKg() / 6.02214076e23;
    this.particles = state.particles.map(([x, y, vx, vy]) => ({ x, y, vx, vy, m }));
    this.wallHits = state.wallHits || 0;
  }
}

export default GasParticlesSim;
