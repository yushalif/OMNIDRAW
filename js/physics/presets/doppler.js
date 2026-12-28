/**
 * Preset — Doppler Effect
 * A moving source emits circular wavefronts in a scaled ripple tank. The
 * observer hears f' = f₀·c/(c ∓ v) — compressed ahead, stretched behind.
 * Display units are scaled for the canvas: c = 6 m/s, f₀ in Hz.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const C = 6;
const START_X = -8.4;
const RESET_X = 10.4;
const OBSERVER_Y = 0;

export class DopplerSim extends BaseSimulation {
  constructor() {
    super({
      id: 'doppler',
      name: 'Doppler Effect',
      category: 'Waves',
      blurb: 'Wavefronts bunch ahead of a moving source and stretch behind — watch the observed frequency shift.'
    });
    this.defineParams([
      { key: 'f0', label: 'Source frequency f₀', min: 1, max: 5, step: 0.1, value: 2.5, unit: 'Hz' },
      { key: 'vs', label: 'Source speed v', min: 0, max: 5, step: 0.1, value: 2.2, unit: 'm/s' },
      { key: 'obs', label: 'Observer position', min: 4, max: 10, step: 0.1, value: 7, unit: 'm' }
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
    this.sourceX = START_X;
    this.nextEmit = 0;
    this.wavefronts = [];
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  step(dt) {
    this.time += dt;
    this.sourceX += this.values.vs * dt;
    if (this.sourceX > RESET_X) {
      this.sourceX = START_X;
      this.wavefronts = [];
      this.nextEmit = this.time;
    }
    const period = 1 / this.values.f0;
    let guard = 0;
    while (this.time >= this.nextEmit && guard < 8) {
      this.wavefronts.push({ x: this.sourceX, t0: this.time });
      this.nextEmit += period;
      guard += 1;
    }
    this.wavefronts = this.wavefronts.filter((w) => (this.time - w.t0) * C < 34);
    this.syncBodies();
  }

  observed() {
    const obs = this.values.obs;
    const toward = Math.sign(obs - this.sourceX) * this.values.vs;
    const denom = Math.max(0.2 * C, C - toward);
    const fObs = (this.values.f0 * C) / denom;
    return { toward, fObs };
  }

  syncBodies() {
    const { toward, fObs } = this.observed();
    const vs = this.values.vs;
    this.bodies = [
      {
        id: 'source',
        x: this.sourceX,
        y: 0,
        radius: 0.38,
        color: '#f97316',
        label: 'source',
        vel: { x: vs, y: 0 },
        noVectors: vs === 0
      },
      {
        id: 'observer',
        x: this.values.obs,
        y: OBSERVER_Y,
        radius: 0.26,
        color: '#10b981',
        label: 'observer',
        noVectors: true
      }
    ];

    this.metrics = {
      fObs,
      f0: this.values.f0,
      xSrc: this.sourceX,
      vs,
      lambdaAhead: ((C - vs) / this.values.f0),
      lambdaBehind: ((C + vs) / this.values.f0),
      ratio: vs / C
    };
    this.telemetry = [
      { label: 'Observed f′', value: fObs.toFixed(2), unit: 'Hz', color: '#10b981' },
      { label: 'Source f₀', value: this.values.f0.toFixed(2), unit: 'Hz' },
      { label: 'Shift', value: `${(fObs - this.values.f0 >= 0 ? '+' : '')}${(fObs - this.values.f0).toFixed(2)}`, unit: 'Hz', color: fObs >= this.values.f0 ? '#f59e0b' : '#38bdf8' },
      { label: 'Source speed', value: vs.toFixed(1), unit: 'm/s' },
      { label: 'v / c', value: (vs / C).toFixed(2), unit: '' },
      { label: 'λ ahead', value: (((C - vs) / this.values.f0)).toFixed(2), unit: 'm', color: '#ef4444' },
      { label: 'λ behind', value: (((C + vs) / this.values.f0)).toFixed(2), unit: 'm', color: '#38bdf8' },
      { label: 'Motion', value: toward > 0.05 ? 'APPROACHING' : toward < -0.05 ? 'RECEDING' : 'STATIC', unit: '', color: toward >= 0 ? '#f59e0b' : '#38bdf8' }
    ];
    this.plotSeries = [
      { key: 'fObs', label: 'observed f′ (Hz)', color: '#10b981' },
      { key: 'xSrc', label: 'source x (m)', color: '#f97316' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    return { xMin: -10.6, xMax: 11.2, yMin: -5.4, yMax: 5.4 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const { fObs } = this.observed();
    const src = mapper.toScreen(this.sourceX, 0);
    const obs = mapper.toScreen(this.values.obs, 0);

    ctx.save();
    // wavefronts
    this.wavefronts.forEach((w) => {
      const age = this.time - w.t0;
      const r = age * C * mapper.k;
      const c = mapper.toScreen(w.x, 0);
      const a = Math.max(0.06, 0.42 - age * 0.035);
      ctx.strokeStyle = `rgba(56,189,248,${a})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // axis
    const a0 = mapper.toScreen(-10.5, 0);
    const a1 = mapper.toScreen(11.1, 0);
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(100,116,139,0.25)';
    ctx.setLineDash([3, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a0.x, a0.y);
    ctx.lineTo(a1.x, a1.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // observer icon
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.4;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, 20, dir > 0 ? -0.55 : Math.PI - 0.55, dir > 0 ? 0.55 : Math.PI + 0.55);
      ctx.stroke();
    });
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(obs.x, obs.y, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // frequency readout at the observer
    ctx.fillStyle = palette.panel;
    ctx.strokeStyle = 'rgba(16,185,129,0.55)';
    ctx.lineWidth = 1.2;
    const bw = 132;
    const bh = 42;
    const bx = obs.x - bw / 2;
    const by = obs.y - 92;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 6);
    else ctx.rect(bx, by, bw, bh);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`f′ = ${fObs.toFixed(2)} Hz`, bx + bw / 2, by + 15);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText(`f₀ = ${this.values.f0.toFixed(2)} Hz`, bx + bw / 2, by + 31);

    // source halo
    ctx.strokeStyle = 'rgba(249,115,22,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(src.x, src.y, 26, 0, Math.PI * 2);
    ctx.stroke();

    // formula + legend
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('f′ = f₀ · c / (c ∓ v)', mapper.toScreen(-10.4, 4.7).x, mapper.toScreen(0, 4.7).y);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(
      `scaled ripple tank: c = ${C} m/s  ·  approach → shorter λ, higher f′`,
      mapper.toScreen(-10.4, 4.15).x,
      mapper.toScreen(0, 4.15).y
    );
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f97316';
    ctx.fillText('source', src.x, src.y + 44);
    ctx.fillStyle = '#10b981';
    ctx.fillText('observer', obs.x, obs.y + 44);
    ctx.restore();
  }

  getHandles() {
    return [
      { id: 'source', x: this.sourceX, y: 0, r: 13, label: 'source', color: '#f97316' },
      { id: 'observer', x: this.values.obs, y: OBSERVER_Y, r: 10, label: 'observer', color: '#10b981' }
    ];
  }

  dragHandle(id, point) {
    if (id === 'source') {
      this.sourceX = Math.max(-9.6, Math.min(10, point.x));
      this.syncBodies();
      return true;
    }
    if (id === 'observer') {
      this.values.obs = Math.max(4, Math.min(10, point.x));
      this.syncBodies();
      return true;
    }
    return false;
  }

  captureState() {
    return {
      sourceX: this.sourceX,
      nextEmit: this.nextEmit,
      wavefronts: this.wavefronts.map((w) => ({ ...w })),
      obs: this.values.obs
    };
  }

  restoreState(state) {
    if (!state) return;
    this.sourceX = state.sourceX;
    this.nextEmit = state.nextEmit;
    this.wavefronts = (state.wavefronts || []).map((w) => ({ ...w }));
    if (typeof state.obs === 'number') this.values.obs = state.obs;
  }
}

export default DopplerSim;
