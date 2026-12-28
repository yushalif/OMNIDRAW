/**
 * Preset — Nuclear Radiation: α, β, γ
 * A mixed radioactive beam crosses an electric field between charged plates and
 * then hits a shield: alpha bends one way, beta strongly the other, gamma not at all.
 * Paper / aluminium / lead show the penetration differences.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const SOURCE = { x: -5.6, y: 0.6 };
const PLATE = { x0: -3.2, x1: 1.8, y: 2.1 };
const SHIELD_X = 3.7;
const DETECTOR_X = 5.4;
const TYPES = {
  alpha: { label: 'α', color: '#ef4444', defl: -1.8, tag: 'alpha' },
  beta: { label: 'β', color: '#2563eb', defl: 8.5, tag: 'beta' },
  gamma: { label: 'γ', color: '#8b5cf6', defl: 0, tag: 'gamma' }
};
const SHIELDS = {
  none: { label: 'No shield', stops: [] },
  paper: { label: 'Paper (0.1 mm)', stops: ['alpha'] },
  aluminium: { label: 'Aluminium (3 mm)', stops: ['alpha', 'beta'] },
  lead: { label: 'Lead (10 mm)', stops: ['alpha', 'beta', 'gamma'] }
};

export class NuclearRadiationSim extends BaseSimulation {
  constructor() {
    super({
      id: 'nuclear-radiation',
      name: 'Nuclear Radiation: α, β, γ',
      category: 'Modern Physics',
      blurb: 'Deflection in an electric field and penetration through paper, aluminium and lead.'
    });
    this.defineParams([
      { key: 'shield', label: 'Shield material', type: 'select', value: 'paper', options: [
        { value: 'none', label: 'No shield' },
        { value: 'paper', label: 'Paper — stops α' },
        { value: 'aluminium', label: 'Aluminium — stops α, β' },
        { value: 'lead', label: 'Lead — stops all' }
      ] },
      { key: 'field', label: 'Field strength', min: 0, max: 1, step: 0.05, value: 0.7, unit: '' },
      { key: 'polarity', label: 'Field polarity', min: -1, max: 1, step: 0.1, value: 1, unit: '' },
      { key: 'beam', label: 'Emission', type: 'select', value: 'mixed', options: [
        { value: 'mixed', label: 'Mixed α + β + γ' },
        { value: 'alpha', label: 'Alpha only' },
        { value: 'beta', label: 'Beta only' },
        { value: 'gamma', label: 'Gamma only' }
      ] },
      { key: 'speed', label: 'Beam speed', min: 2.4, max: 7, step: 0.1, value: 4.2, unit: 'm/s' }
    ]);
    this.overlays = { ...this.overlays, trail: false, ghosts: false, velocity: false, acceleration: false, netForce: false, forces: false };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.particles = [];
    this.marks = [];
    this.counts = { alpha: 0, beta: 0, gamma: 0 };
    this.absorbed = 0;
    this.nextEmit = 0;
    this.emitIndex = 0;
    this.source = { ...SOURCE };
    this.shieldX = SHIELD_X;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  shieldInfo() {
    return SHIELDS[this.values.shield] || SHIELDS.none;
  }

  emissionList() {
    if (this.values.beam === 'mixed') return ['alpha', 'beta', 'gamma'];
    return [this.values.beam];
  }

  step(dt) {
    this.time += dt;
    if (this.time >= this.nextEmit) {
      const type = this.emissionList()[this.emitIndex % this.emissionList().length];
      this.emitIndex += 1;
      this.particles.push({
        type,
        x: this.source.x + 0.35,
        y: this.source.y + (Math.random() - 0.5) * 0.22,
        vx: this.values.speed,
        vy: (Math.random() - 0.5) * 0.25,
        counted: false,
        trail: []
      });
      this.nextEmit = this.time + 0.42;
    }

    const inField = (p) => p.x > PLATE.x0 && p.x < PLATE.x1 && Math.abs(p.y) < PLATE.y;
    const stops = this.shieldInfo().stops;
    this.particles.forEach((p) => {
      if (p.dead) return;
      const defl = TYPES[p.type].defl * this.values.field * this.values.polarity;
      if (inField(p)) p.vy += defl * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (Math.abs(p.y) > PLATE.y - 0.1 && p.x > PLATE.x0 && p.x < PLATE.x1) {
        p.y = Math.sign(p.y) * (PLATE.y - 0.1);
        p.vy = -p.vy * 0.2;
      }
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 20) p.trail.shift();

      if (p.x >= this.shieldX && p.x < this.shieldX + 0.5 && stops.includes(p.type)) {
        p.dead = true;
        this.absorbed += 1;
        this.marks.push({ x: this.shieldX, y: p.y, type: p.type });
        if (this.marks.length > 40) this.marks.shift();
      }
      if (p.x >= DETECTOR_X && !p.counted) {
        p.counted = true;
        this.counts[p.type] += 1;
      }
      if (p.x > 7.6) p.dead = true;
    });
    this.particles = this.particles.filter((p) => !p.dead);
    this.syncBodies();
  }

  syncBodies() {
    this.bodies = [];
    const alive = this.particles.filter((p) => !p.dead).length;
    this.metrics = {
      alpha: this.counts.alpha,
      beta: this.counts.beta,
      gamma: this.counts.gamma,
      absorbed: this.absorbed,
      alive
    };
    this.telemetry = [
      { label: 'α detected', value: String(this.counts.alpha), unit: '', color: '#ef4444' },
      { label: 'β detected', value: String(this.counts.beta), unit: '', color: '#2563eb' },
      { label: 'γ detected', value: String(this.counts.gamma), unit: '', color: '#8b5cf6' },
      { label: 'Absorbed by shield', value: String(this.absorbed), unit: '', color: '#64748b' },
      { label: 'Particles in beam', value: String(alive), unit: '' },
      { label: 'Field strength', value: (this.values.field * 100).toFixed(0), unit: '%' },
      { label: 'Shield', value: this.shieldInfo().label, unit: '' },
      { label: 'Beam', value: this.values.beam === 'mixed' ? 'α + β + γ' : TYPES[this.values.beam].label, unit: '' }
    ];
    this.plotSeries = [
      { key: 'alpha', label: 'α detections', color: '#ef4444' },
      { key: 'beta', label: 'β detections', color: '#2563eb' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -7, xMax: 7.4, yMin: -3.8, yMax: 4.4 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const plateY = PLATE.y;
    const topPlate = mapper.toScreen(PLATE.x0, plateY);
    const bottomPlate = mapper.toScreen(PLATE.x1, -plateY);
    const pol = this.values.polarity;
    const shield = this.shieldInfo();

    ctx.save();
    // plates
    const plateThickness = 10;
    ctx.fillStyle = pol >= 0 ? 'rgba(239,68,68,0.85)' : 'rgba(37,99,235,0.85)';
    ctx.fillRect(topPlate.x, topPlate.y - plateThickness, bottomPlate.x - topPlate.x, plateThickness);
    ctx.fillStyle = pol >= 0 ? 'rgba(37,99,235,0.85)' : 'rgba(239,68,68,0.85)';
    ctx.fillRect(topPlate.x, bottomPlate.y, bottomPlate.x - topPlate.x, plateThickness);
    ctx.strokeStyle = palette.isDark ? 'rgba(226,232,240,0.8)' : 'rgba(15,23,42,0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(topPlate.x, topPlate.y - plateThickness, bottomPlate.x - topPlate.x, plateThickness);
    ctx.strokeRect(topPlate.x, bottomPlate.y, bottomPlate.x - topPlate.x, plateThickness);

    // field arrows between plates
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.3)';
    ctx.lineWidth = 1.2;
    for (let x = PLATE.x0 + 0.35; x < PLATE.x1; x += 0.55) {
      const a = mapper.toScreen(x, pol >= 0 ? plateY - 0.15 : -plateY + 0.15);
      const b = mapper.toScreen(x, pol >= 0 ? -plateY + 0.15 : plateY - 0.15);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - 4, b.y - (pol >= 0 ? -8 : 8));
      ctx.lineTo(b.x + 4, b.y - (pol >= 0 ? -8 : 8));
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    }
    ctx.fillStyle = palette.ink;
    ctx.font = '900 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pol >= 0 ? '+' : '−', topPlate.x - 16, topPlate.y - 4);
    ctx.fillText(pol >= 0 ? '−' : '+', topPlate.x - 16, bottomPlate.y + 4);

    // source
    const src = mapper.toScreen(this.source.x, this.source.y);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(src.x, src.y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = '900 15px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('α β γ', src.x, src.y);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.fillText('source', src.x, src.y + 38);

    // shield
    if (this.values.shield !== 'none') {
      const colors = { paper: 'rgba(234,179,8,0.55)', aluminium: 'rgba(148,163,184,0.75)', lead: 'rgba(51,65,85,0.9)' };
      const w = { paper: 10, aluminium: 22, lead: 34 }[this.values.shield] || 12;
      const x = mapper.toScreen(this.shieldX, 0).x;
      const yTop = mapper.toScreen(0, 2.6).y;
      const yBot = mapper.toScreen(0, -2.6).y;
      ctx.fillStyle = colors[this.values.shield];
      ctx.fillRect(x, yTop, w, yBot - yTop);
      ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#334155';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x, yTop, w, yBot - yTop);
      // label sits below the shield bar so the bar stays clearly visible
      ctx.fillStyle = palette.ink;
      ctx.font = '800 12.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shield.label, x + w / 2, yBot + 18);
    }

    // marks where particles were absorbed
    this.marks.forEach((m) => {
      const p = mapper.toScreen(m.x + 0.05, m.y);
      ctx.strokeStyle = TYPES[m.type].color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(p.x - 6, p.y - 6);
      ctx.lineTo(p.x + 6, p.y + 6);
      ctx.moveTo(p.x + 6, p.y - 6);
      ctx.lineTo(p.x - 6, p.y + 6);
      ctx.stroke();
    });

    // particles + trails
    this.particles.forEach((p) => {
      const info = TYPES[p.type];
      if (p.trail.length > 1) {
        ctx.strokeStyle = info.color;
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 2;
        ctx.beginPath();
        p.trail.forEach((pt, i) => {
          const s = mapper.toScreen(pt.x, pt.y);
          if (i === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const s = mapper.toScreen(p.x, p.y);
      ctx.fillStyle = info.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.label, s.x, s.y + 0.5);
    });

    // detector screen
    const dx = mapper.toScreen(DETECTOR_X, 0).x;
    const dTop = mapper.toScreen(0, 2.6).y;
    const dBot = mapper.toScreen(0, -2.6).y;
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dx, dTop);
    ctx.lineTo(dx, dBot);
    ctx.stroke();

    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Detected:', mapper.toScreen(4.2, 3.85).x, mapper.toScreen(0, 3.85).y);
    ctx.font = '800 14px Inter, sans-serif';
    ctx.fillStyle = '#ef4444';
    ctx.fillText(`α ${this.counts.alpha}`, mapper.toScreen(4.2, 3.4).x, mapper.toScreen(0, 3.4).y);
    ctx.fillStyle = '#2563eb';
    ctx.fillText(`β ${this.counts.beta}`, mapper.toScreen(4.9, 3.4).x, mapper.toScreen(0, 3.4).y);
    ctx.fillStyle = '#8b5cf6';
    ctx.fillText(`γ ${this.counts.gamma}`, mapper.toScreen(5.6, 3.4).x, mapper.toScreen(0, 3.4).y);

    ctx.fillStyle = palette.muted;
    ctx.font = '700 13px Inter, sans-serif';
    ctx.fillText('α = helium nucleus (+2e)   β = electron (−e)   γ = photon (neutral)', mapper.toScreen(-7, -3.4).x, mapper.toScreen(0, -3.4).y);
    ctx.restore();
  }

  getHandles() {
    const handles = [{
      id: 'source',
      x: this.source.x,
      y: this.source.y,
      r: 18,
      label: 'source',
      color: '#f59e0b'
    }];
    if (this.values.shield !== 'none') {
      handles.push({ id: 'shield', x: this.shieldX, y: 0, r: 10, label: 'shield', color: '#cbd5e1' });
    }
    return handles;
  }

  dragHandle(id, point) {
    if (id === 'source') {
      this.source.x = Math.max(-6.6, Math.min(-4.2, point.x));
      this.source.y = Math.max(-0.8, Math.min(2.0, point.y));
      this.syncBodies();
      return true;
    }
    if (id === 'shield') {
      this.shieldX = Math.max(PLATE.x1 + 0.6, Math.min(DETECTOR_X - 0.6, point.x));
      this.syncBodies();
      return true;
    }
    return false;
  }

  captureState() {
    return {
      particles: this.particles.map((p) => ({ ...p, trail: p.trail.map((t) => ({ ...t })) })),
      marks: this.marks.map((m) => ({ ...m })),
      counts: { ...this.counts },
      absorbed: this.absorbed,
      nextEmit: this.nextEmit,
      emitIndex: this.emitIndex,
      source: { ...this.source },
      shieldX: this.shieldX
    };
  }

  restoreState(state) {
    if (!state) return;
    this.particles = state.particles.map((p) => ({ ...p, trail: p.trail.map((t) => ({ ...t })) }));
    this.marks = state.marks.map((m) => ({ ...m }));
    this.counts = { ...state.counts };
    this.absorbed = state.absorbed;
    this.nextEmit = state.nextEmit;
    this.emitIndex = state.emitIndex;
    if (state.source) this.source = { ...state.source };
    if (typeof state.shieldX === 'number') this.shieldX = state.shieldX;
  }
}

export default NuclearRadiationSim;
