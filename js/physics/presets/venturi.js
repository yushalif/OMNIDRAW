/**
 * Preset — Venturi / Bernoulli Pipe
 * Water flows through a pipe with a constriction. Continuity (A₁v₁ = A₂v₂)
 * speeds the flow up in the throat and Bernoulli (P + ½ρv² = const) drops the
 * pressure — read straight off the differential manometer.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const RHO = 1000;
const G = 9.81;
const PATM = 101325;
const CENTER_Y = 1.55;
const H = 1.15;
const X_START = -5.6;
const X_END = 5.6;
const THROAT_HALF = 0.78;
const TRANSITION = 2.7;

export class VenturiSim extends BaseSimulation {
  constructor() {
    super({
      id: 'venturi',
      name: 'Venturi / Bernoulli Pipe',
      category: 'Fluids',
      blurb: 'A narrow throat speeds the flow up and drops the pressure — continuity and Bernoulli in one pipe.'
    });
    this.defineParams([
      { key: 'v1', label: 'Inlet speed v₁', min: 1, max: 4, step: 0.1, value: 2.2, unit: 'm/s' },
      { key: 'ratio', label: 'Throat height ratio', min: 0.35, max: 0.9, step: 0.01, value: 0.5, unit: '' }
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
    this.particles = Array.from({ length: 150 }, () => ({
      x: X_START + Math.random() * (X_END - X_START),
      f: (Math.random() * 2 - 1) * 0.82
    }));
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  halfHeight(x) {
    const ratio = this.values.ratio;
    const ax = Math.abs(x);
    if (ax <= THROAT_HALF) return H * ratio;
    if (ax >= TRANSITION) return H;
    const t = (ax - THROAT_HALF) / (TRANSITION - THROAT_HALF);
    const s = t * t * (3 - 2 * t);
    return H * (ratio + (1 - ratio) * s);
  }

  flow() {
    const v1 = this.values.v1;
    const v2 = v1 / this.values.ratio;
    const drop = 0.5 * RHO * (v2 * v2 - v1 * v1);
    const head = drop / (RHO * G);
    const p1 = PATM + 0.5 * RHO * v1 * v1 + 800;
    return { v1, v2, drop, head, p1, p2: p1 - drop, ratio: this.values.ratio };
  }

  speedAt(x) {
    return (this.values.v1 * H) / this.halfHeight(x);
  }

  step(dt) {
    this.time += dt;
    this.particles.forEach((p) => {
      p.x += this.speedAt(p.x) * dt;
      if (p.x > X_END) {
        p.x = X_START;
        p.f = (Math.random() * 2 - 1) * 0.82;
      }
    });
    this.syncBodies();
  }

  syncBodies() {
    const f = this.flow();
    this.bodies = [];
    this.metrics = {
      v1: f.v1,
      v2: f.v2,
      drop: f.drop / 1000,
      head: f.head,
      p2: f.p2 / 1000
    };
    this.telemetry = [
      { label: 'Inlet speed v₁', value: f.v1.toFixed(2), unit: 'm/s', color: '#38bdf8' },
      { label: 'Throat speed v₂', value: f.v2.toFixed(2), unit: 'm/s', color: '#f97316' },
      { label: 'Pressure drop ΔP', value: (f.drop / 1000).toFixed(1), unit: 'kPa', color: '#ef4444' },
      { label: 'Manometer Δh', value: f.head.toFixed(2), unit: 'm' },
      { label: 'Throat ratio A₂/A₁', value: f.ratio.toFixed(2), unit: '' },
      { label: 'Continuity A₁v₁', value: (2 * H * f.v1).toFixed(2), unit: 'm³/s' },
      { label: 'Throat pressure P₂', value: (f.p2 / 1000).toFixed(1), unit: 'kPa' },
      { label: 'Bernoulli head', value: `${(f.head * 100).toFixed(0)}`, unit: 'cm' }
    ];
    this.plotSeries = [
      { key: 'v1', label: 'inlet v₁ (m/s)', color: '#38bdf8' },
      { key: 'v2', label: 'throat v₂ (m/s)', color: '#f97316' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    return { xMin: -7.2, xMax: 6.4, yMin: -2.6, yMax: 5.6 };
  }

  pipePath(ctx, mapper) {
    ctx.beginPath();
    for (let i = 0; i <= 140; i += 1) {
      const x = X_START + ((X_END - X_START) * i) / 140;
      const s = mapper.toScreen(x, CENTER_Y + this.halfHeight(x));
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    for (let i = 140; i >= 0; i -= 1) {
      const x = X_START + ((X_END - X_START) * i) / 140;
      const s = mapper.toScreen(x, CENTER_Y - this.halfHeight(x));
      ctx.lineTo(s.x, s.y);
    }
    ctx.closePath();
  }

  drawExtras(ctx, mapper, { palette }) {
    const f = this.flow();
    const mid = mapper.toScreen(0, CENTER_Y);
    const left = mapper.toScreen(X_START, CENTER_Y);
    const right = mapper.toScreen(X_END, CENTER_Y);

    ctx.save();
    // pipe body
    this.pipePath(ctx, mapper);
    const g = ctx.createLinearGradient(0, mapper.toScreen(0, CENTER_Y + H).y, 0, mapper.toScreen(0, CENTER_Y - H).y);
    g.addColorStop(0, 'rgba(14,165,233,0.16)');
    g.addColorStop(0.5, 'rgba(14,165,233,0.28)');
    g.addColorStop(1, 'rgba(14,165,233,0.14)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = palette.isDark ? '#7dd3fc' : '#0369a1';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // streamlines
    ctx.strokeStyle = palette.isDark ? 'rgba(125,211,252,0.28)' : 'rgba(3,105,161,0.24)';
    ctx.lineWidth = 1;
    [-0.68, -0.34, 0.34, 0.68].forEach((frac) => {
      ctx.beginPath();
      for (let i = 0; i <= 120; i += 1) {
        const x = X_START + ((X_END - X_START) * i) / 120;
        const s = mapper.toScreen(x, CENTER_Y + frac * this.halfHeight(x));
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
    });

    // flowing particles, faster (and more spread) in the throat
    this.particles.forEach((p) => {
      const y = CENTER_Y + p.f * this.halfHeight(p.x) * 0.92;
      const s = mapper.toScreen(p.x, y);
      const sp = this.speedAt(p.x);
      ctx.strokeStyle = `rgba(125,211,252,${0.35 + Math.min(0.45, sp * 0.06)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x - Math.min(10, sp * 2.2), s.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    });

    // throat highlight
    const throat = mapper.toScreen(0, CENTER_Y);
    const th = this.halfHeight(0) * mapper.k;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(249,115,22,0.7)';
    ctx.lineWidth = 1.4;
    [-THROAT_HALF, THROAT_HALF].forEach((x) => {
      const p = mapper.toScreen(x, CENTER_Y);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - th - 6);
      ctx.lineTo(p.x, p.y + th + 6);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.fillStyle = '#f97316';
    ctx.font = '800 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('throat', throat.x, mapper.toScreen(0, CENTER_Y - H - 0.35).y);

    // differential U-tube manometer
    const x1 = -3.8;
    const x2 = 0;
    const p1 = mapper.toScreen(x1, CENTER_Y);
    const p2 = mapper.toScreen(x2, CENTER_Y);
    const b1 = mapper.toScreen(x1, CENTER_Y - this.halfHeight(x1));
    const b2 = mapper.toScreen(x2, CENTER_Y - this.halfHeight(x2));
    const bottomY = mapper.toScreen(0, -1.85).y;
    const levelL = mapper.toScreen(0, -0.25).y;
    const dh = Math.min(1.15, f.head * 0.5);
    const levelR = levelL + dh * mapper.k;

    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.85)' : '#475569';
    ctx.lineWidth = 2.4;
    // risers from the pipe down to the U-tube
    ctx.beginPath();
    ctx.moveTo(p1.x, b1.y);
    ctx.lineTo(p1.x, bottomY);
    ctx.lineTo(p2.x, bottomY);
    ctx.lineTo(p2.x, b2.y);
    ctx.stroke();
    // tubes
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.5)' : 'rgba(71,85,105,0.45)';
    ctx.beginPath();
    ctx.moveTo(p1.x - 7, b1.y);
    ctx.lineTo(p1.x - 7, bottomY + 7);
    ctx.lineTo(p2.x + 7, bottomY + 7);
    ctx.lineTo(p2.x + 7, b2.y);
    ctx.stroke();

    // liquid columns
    ctx.fillStyle = 'rgba(56,189,248,0.3)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.fillRect(p1.x - 7, levelL, 14, bottomY + 7 - levelL);
    ctx.strokeRect(p1.x - 7, levelL, 14, bottomY + 7 - levelL);
    ctx.fillRect(p2.x - 7, levelR, 14, bottomY + 7 - levelR);
    ctx.strokeRect(p2.x - 7, levelR, 14, bottomY + 7 - levelR);

    // Δh bracket
    const bx = p2.x + 26;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p2.x + 10, levelL);
    ctx.lineTo(bx, levelL);
    ctx.moveTo(p2.x + 10, levelR);
    ctx.lineTo(bx, levelR);
    ctx.moveTo(bx, levelL);
    ctx.lineTo(bx, levelR);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Δh = ${f.head.toFixed(2)} m`, bx + 5, (levelL + levelR) / 2);

    // pressure labels
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`P₁ ${(f.p1 / 1000).toFixed(0)} kPa`, p1.x, b1.y + 20);
    ctx.fillStyle = '#f97316';
    ctx.fillText(`P₂ ${(f.p2 / 1000).toFixed(0)} kPa`, p2.x, b2.y + 20);

    // speed labels at inlet / throat
    ctx.fillStyle = palette.ink;
    ctx.font = '800 14px Inter, sans-serif';
    ctx.fillText(`v₁ = ${f.v1.toFixed(1)} m/s`, p1.x, p1.y - this.halfHeight(x1) * mapper.k - 18);
    ctx.fillText(`v₂ = ${f.v2.toFixed(1)} m/s`, throat.x, mapper.toScreen(0, CENTER_Y + this.halfHeight(0)).y - 12);

    // headline
    ctx.textAlign = 'left';
    const head = mapper.toScreen(-7.1, 5.15);
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.fillText('A₁v₁ = A₂v₂   ·   P + ½ρv² = constant', head.x, head.y);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(
      `ΔP = ½ρ(v₂² − v₁²) = ${(f.drop / 1000).toFixed(1)} kPa   ·   water, ρ = 1000 kg/m³`,
      head.x,
      head.y + 23
    );
    ctx.restore();
  }

  getHandles() {
    const r = this.values.ratio;
    return [
      {
        id: 'throat',
        x: 0,
        y: CENTER_Y + H * r,
        r: 10,
        label: `throat ${Math.round(r * 100)}%`,
        color: '#f97316'
      },
      {
        id: 'flow',
        x: -4.6,
        y: CENTER_Y + H + 0.45,
        r: 9,
        label: `v₁ = ${this.values.v1.toFixed(1)} m/s`,
        color: '#38bdf8'
      }
    ];
  }

  dragHandle(id, point) {
    if (id === 'throat') {
      const ratio = Math.max(0.35, Math.min(0.9, (point.y - CENTER_Y) / H));
      this.values.ratio = Math.round(ratio * 100) / 100;
    } else if (id === 'flow') {
      const frac = Math.max(0, Math.min(1, (point.x + 5.4) / 2.0));
      this.values.v1 = Math.round((1 + frac * 3) * 10) / 10;
    } else {
      return false;
    }
    this.syncBodies();
    return true;
  }

  captureState() {
    return { particles: this.particles.map((p) => ({ ...p })) };
  }

  restoreState(state) {
    if (!state) return;
    this.particles = (state.particles || []).map((p) => ({ ...p }));
  }
}

export default VenturiSim;
