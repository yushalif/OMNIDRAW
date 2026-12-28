/**
 * Preset — Buoyancy & Floating (Archimedes' Principle)
 * A block in a tank of fluid: the upthrust equals the weight of fluid displaced.
 * Change the block density, size or add load and watch it float, sink or hover.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';
import { rk4Step } from '../core/integrators.js?v=1.0.37';

const G = 9.81;
const SURFACE = 2.6;
const TANK = { left: -3.4, right: 3.4, bottom: -2.6 };
const DEPTH = 1; // unit depth into the page, metres

const FLUIDS = {
  water: { label: 'Water', rho: 1000, color: 'rgba(56,189,248,0.34)' },
  seawater: { label: 'Seawater', rho: 1025, color: 'rgba(14,165,233,0.34)' },
  oil: { label: 'Vegetable oil', rho: 910, color: 'rgba(234,179,8,0.30)' },
  glycerin: { label: 'Glycerin', rho: 1260, color: 'rgba(168,85,247,0.28)' }
};

export class BuoyancySim extends BaseSimulation {
  constructor() {
    super({
      id: 'buoyancy',
      name: "Buoyancy & Archimedes' Principle",
      category: 'Mechanics',
      blurb: 'Upthrust equals the weight of displaced fluid — tune density and load to float or sink.'
    });
    this.defineParams([
      { key: 'fluid', label: 'Fluid', type: 'select', value: 'water', options: [
        { value: 'water', label: 'Water (1000 kg/m³)' },
        { value: 'seawater', label: 'Seawater (1025 kg/m³)' },
        { value: 'oil', label: 'Oil (910 kg/m³)' },
        { value: 'glycerin', label: 'Glycerin (1260 kg/m³)' }
      ] },
      { key: 'rho', label: 'Block density', min: 100, max: 3000, step: 10, value: 650, unit: 'kg/m³' },
      { key: 'edge', label: 'Block edge', min: 0.4, max: 1.8, step: 0.05, value: 1.2, unit: 'm' },
      { key: 'load', label: 'Added load on top', min: 0, max: 700, step: 10, value: 0, unit: 'kg' },
      { key: 'damping', label: 'Fluid damping', min: 0.1, max: 1, step: 0.05, value: 0.55, unit: '' }
    ]);
    this.overlays = { ...this.overlays, velocity: true, acceleration: false, netForce: false, forces: true, trail: false, ghosts: false };
    this.vectorScale = { v: 0.14, a: 0.05, F: 0.00012 };
    this.trackedIds = ['block'];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.y = SURFACE + 1.4;
    this.v = 0;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  fluid() {
    return FLUIDS[this.values.fluid] || FLUIDS.water;
  }

  volume() {
    return this.values.edge ** 3;
  }

  blockMass() {
    return this.values.rho * this.volume();
  }

  totalMass() {
    return this.blockMass() + this.values.load;
  }

  submergedVolume() {
    const h = this.values.edge;
    const bottom = this.y - h / 2;
    const subDepth = Math.max(0, Math.min(h, SURFACE - bottom));
    return subDepth * h * DEPTH; // display volume analog
  }

  buoyantForce() {
    return this.fluid().rho * G * this.submergedVolume();
  }

  weight() {
    return this.totalMass() * G;
  }

  step(dt) {
    this.time += dt;
    const m = Math.max(1, this.totalMass());
    const derive = (_t, s) => {
      const [y, v] = s;
      const h = this.values.edge;
      const bottom = y - h / 2;
      const subDepth = Math.max(0, Math.min(h, SURFACE - bottom));
      const subVol = subDepth * h * DEPTH;
      const Fb = this.fluid().rho * G * subVol;
      const drag = -this.values.damping * 900 * subDepth * v;
      let a = (Fb + drag) / m - G;
      // resting on the tank floor: no further motion
      if (bottom <= TANK.bottom + 0.01 && a < 0) a = 0;
      return [v, a];
    };
    const [y, v] = rk4Step([this.y, this.v], this.time, dt, derive);
    this.y = y;
    this.v = v;
    const floorY = TANK.bottom + this.values.edge / 2;
    if (this.y < floorY) {
      this.y = floorY;
      if (this.v < 0) this.v = 0;
    }
    const maxY = SURFACE + 3.4;
    if (this.y > maxY) {
      this.y = maxY;
      if (this.v > 0) this.v = 0;
    }
    this.syncBodies();
  }

  syncBodies() {
    const f = this.fluid();
    const h = this.values.edge;
    const V = this.volume();
    const subVol = this.submergedVolume();
    const Fb = this.buoyantForce();
    const W = this.weight();
    const net = Fb - W;
    const submergedFrac = subVol / V;
    const state = this.values.rho + this.values.load / V >= f.rho ? (this.y <= TANK.bottom + h / 2 + 1e-3 ? 'resting on the bottom' : 'sinking') : 'floating';
    const apparent = W - Fb;

    this.bodies = [
      {
        id: 'block',
        shape: 'rect',
        x: 0,
        y: this.y,
        w: h,
        h,
        color: '#f59e0b',
        label: `${(this.blockMass() + this.values.load).toFixed(0)} kg`,
        vel: { x: 0, y: this.v },
        acc: { x: 0, y: net / Math.max(1, this.totalMass()) },
        netForce: { x: 0, y: net },
        forces: {
          buoyancy: { x: 0, y: Fb },
          gravity: { x: 0, y: -W }
        }
      }
    ];

    this.metrics = {
      y: this.y,
      speed: this.v,
      Fb,
      W,
      subVol,
      submerged: submergedFrac * 100,
      apparent,
      rho: this.values.rho
    };
    this.telemetry = [
      { label: 'Buoyant force F_b', value: Fb.toFixed(0), unit: 'N', color: '#22d3ee' },
      { label: 'Weight W', value: W.toFixed(0), unit: 'N', color: '#ef4444' },
      { label: 'Net force', value: net.toFixed(0), unit: 'N', color: '#8b5cf6' },
      { label: 'Submerged fraction', value: (submergedFrac * 100).toFixed(0), unit: '%', color: '#0ea5e9' },
      { label: 'Displaced volume', value: (subVol * 1000).toFixed(1), unit: 'L', color: '#38bdf8' },
      { label: 'Block density', value: this.values.rho.toFixed(0), unit: 'kg/m³' },
      { label: 'Fluid density', value: f.rho.toFixed(0), unit: 'kg/m³' },
      { label: 'Apparent weight', value: Math.max(0, apparent).toFixed(0), unit: 'N' },
      { label: 'State', value: state, unit: '', color: state === 'floating' ? '#10b981' : '#ef4444' }
    ];
    this.plotSeries = [
      { key: 'y', label: 'block height (m)', color: '#f59e0b' },
      { key: 'speed', label: 'vertical speed (m/s)', color: '#0ea5e9' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -4.6, xMax: 4.6, yMin: -3.4, yMax: 7.4 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const f = this.fluid();
    const h = this.values.edge;
    const subVol = this.submergedVolume();
    const Fb = this.buoyantForce();
    const W = this.weight();
    const bottom = this.y - h / 2;

    const tankL = mapper.toScreen(TANK.left, SURFACE);
    const tankR = mapper.toScreen(TANK.right, TANK.bottom);
    const surfaceL = mapper.toScreen(TANK.left, SURFACE);
    const surfaceR = mapper.toScreen(TANK.right, SURFACE);

    ctx.save();
    // fluid
    ctx.fillStyle = f.color;
    ctx.fillRect(tankL.x, surfaceL.y, tankR.x - tankL.x, tankR.y - surfaceL.y);
    // surface highlight
    ctx.strokeStyle = 'rgba(56,189,248,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(surfaceL.x, surfaceL.y);
    ctx.lineTo(surfaceR.x, surfaceL.y);
    ctx.stroke();

    // tank walls
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tankL.x, surfaceL.y - 60);
    ctx.lineTo(tankL.x, tankR.y);
    ctx.lineTo(tankR.x, tankR.y);
    ctx.lineTo(tankR.x, surfaceL.y - 60);
    ctx.stroke();

    // block interior volume (outline via renderer)
    const bL = mapper.toScreen(-h / 2, bottom + h);
    const bR = mapper.toScreen(h / 2, bottom);
    const subTop = mapper.toScreen(0, Math.min(bottom + h, SURFACE)).y;
    // shaded submerged part
    ctx.fillStyle = 'rgba(14,165,233,0.42)';
    ctx.fillRect(bL.x, subTop, bR.x - bL.x, bR.y - subTop);

    // dimension: submerged depth
    if (bottom < SURFACE) {
      const depthTop = mapper.toScreen(0, Math.min(bottom + h, SURFACE));
      const depthBot = mapper.toScreen(0, Math.max(bottom, TANK.bottom));
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bR.x + 18, depthTop.y);
      ctx.lineTo(bR.x + 18, depthBot.y);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.font = '800 13px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${(subVol * 1000).toFixed(0)} L`, bR.x + 24, (depthTop.y + depthBot.y) / 2);
    }

    // weight / buoyancy arrows drawn by renderer if forces on; add summary badge
    const bx = mapper.toScreen(-4.4, 6.9);
    ctx.fillStyle = palette.panel;
    ctx.strokeStyle = 'rgba(56,189,248,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx.x, bx.y, 300, 84, 9);
    else ctx.rect(bx.x, bx.y, 300, 84);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = '800 16px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText("Archimedes' principle", bx.x + 14, bx.y + 12);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 13px Inter, sans-serif';
    ctx.fillText('Upthrust = weight of fluid displaced', bx.x + 14, bx.y + 36);
    ctx.fillStyle = '#22d3ee';
    ctx.font = '800 14px Inter, sans-serif';
    ctx.fillText(`F_b = ρ·g·V_displaced = ${Fb.toFixed(0)} N`, bx.x + 14, bx.y + 58);

    // waterline labels
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12.5px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('fluid surface', surfaceL.x - 10, surfaceL.y);
    ctx.restore();
  }

  getHandles() {
    return [{ id: 'block', x: 0, y: this.y, r: 12, label: 'block', color: '#f59e0b' }];
  }

  dragHandle(id, point) {
    if (id !== 'block') return false;
    const h = this.values.edge;
    const floorY = TANK.bottom + h / 2;
    this.y = Math.max(floorY, Math.min(SURFACE + 3.4, point.y));
    this.v = 0;
    this.syncBodies();
    return true;
  }

  captureState() {
    return { y: this.y, v: this.v };
  }

  restoreState(state) {
    if (!state) return;
    this.y = state.y;
    this.v = state.v;
  }
}

export default BuoyancySim;
