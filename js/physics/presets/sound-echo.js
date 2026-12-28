/**
 * Preset — Sound, Echo & Different Media
 * Pulses leave a loudspeaker, reflect off a wall and return as an echo.
 * Air, water and steel change the propagation speed (and therefore the delay),
 * while all pulses keep the same round-trip geometry.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const SOURCE_X = -5.4;
const WALL_MAX = 9.4;
const MEDIA = {
  air: { label: 'Air (20 °C)', speed: 343, color: '#0ea5e9' },
  water: { label: 'Water', speed: 1480, color: '#2563eb' },
  steel: { label: 'Steel', speed: 5960, color: '#8b5cf6' }
};
const DISPLAY_FACTOR = 0.004;
const MAX_PULSES = 2;

export class SoundEchoSim extends BaseSimulation {
  constructor() {
    super({
      id: 'sound-echo',
      name: 'Sound, Echo & Media',
      category: 'Waves',
      blurb: 'Send sound pulses to a wall: compare echo delay in air, water and steel.'
    });
    this.defineParams([
      { key: 'medium', label: 'Medium', type: 'select', value: 'air', options: [
        { value: 'air', label: 'Air (343 m/s)' },
        { value: 'water', label: 'Water (1480 m/s)' },
        { value: 'steel', label: 'Steel (5960 m/s)' }
      ] },
      { key: 'dist', label: 'Distance to wall', min: 2, max: 8, step: 0.1, value: 6, unit: 'm' },
      { key: 'period', label: 'Pulse interval', min: 0.4, max: 1.6, step: 0.05, value: 1.1, unit: 's' },
      { key: 'gain', label: 'Echo strength', min: 0.2, max: 1, step: 0.05, value: 0.7, unit: '' }
    ]);
    this.overlays = { ...this.overlays, trail: false, ghosts: false, velocity: false, acceleration: false, netForce: false, forces: false };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.echoFlash = 0;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  pulseTimes() {
    const out = [];
    const period = Math.max(0.05, this.values.period);
    for (let t = 0; t <= this.time; t += period) out.push(t);
    return out.slice(-14);
  }

  medium() {
    return MEDIA[this.values.medium] || MEDIA.air;
  }

  wallX() {
    return Math.min(WALL_MAX, SOURCE_X + this.values.dist);
  }

  displaySpeed() {
    return this.medium().speed * DISPLAY_FACTOR;
  }

  echoSeconds() {
    return (2 * this.values.dist) / this.medium().speed;
  }

  step(dt) {
    this.time += dt;
    const v = this.displaySpeed();
    const wall = this.wallX();
    const arrival = (2 * (wall - SOURCE_X)) / v;
    let flash = 0;
    this.pulseTimes().forEach((t0) => {
      const age = this.time - t0;
      const delta = Math.abs(age - arrival);
      if (delta < 0.09) flash = Math.max(flash, 1 - delta / 0.09);
    });
    this.echoFlash = flash;
    this.syncBodies();
  }

  syncBodies() {
    this.bodies = [];
    const m = this.medium();
    const wall = this.wallX();
    const roundTrip = 2 * this.values.dist;
    const echoMs = this.echoSeconds() * 1000;
    this.metrics = { echoMs, speed: m.speed, dist: this.values.dist, flash: this.echoFlash, medium: this.values.medium };
    this.telemetry = [
      { label: 'Medium speed', value: m.speed.toFixed(0), unit: 'm/s', color: m.color },
      { label: 'Echo delay', value: echoMs.toFixed(1), unit: 'ms', color: '#f97316' },
      { label: 'Round-trip distance', value: roundTrip.toFixed(1), unit: 'm' },
      { label: 'Wall distance', value: this.values.dist.toFixed(1), unit: 'm' },
      { label: 'Pulse interval', value: this.values.period.toFixed(2), unit: 's' },
      { label: 'Pulses in flight', value: String(this.pulseTimes().length), unit: '' },
      { label: 'Medium', value: m.label, unit: '', color: m.color },
      { label: 'Echo heard', value: this.echoFlash > 0.2 ? 'yes' : '—', unit: '', color: '#10b981' }
    ];
    this.plotSeries = [
      { key: 'echoMs', label: 'echo delay (ms)', color: '#f97316' },
      { key: 'speed', label: 'sound speed (m/s)', color: '#0ea5e9' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -7.4, xMax: 4.6, yMin: -4.4, yMax: 4.8 };
  }

  drawPulse(ctx, mapper, pulse, wall, v) {
    const age = this.time - pulse.t;
    const radius = v * age;
    if (radius <= 0.05) return;
    const dim = Math.max(0.06, 1 - age / 8);
    const src = mapper.toScreen(SOURCE_X, 0.2);
    const imgX = 2 * wall - SOURCE_X;
    const img = mapper.toScreen(imgX, 0.2);
    const wallScreen = mapper.toScreen(wall, 0).x;
    const rpx = radius * mapper.k;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, wallScreen, mapper.toScreen(0, 5).y + 2000);
    ctx.clip();
    ctx.strokeStyle = `rgba(14,165,233,${0.55 * dim})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(src.x, src.y, rpx, 0, Math.PI * 2);
    ctx.stroke();
    if (radius > this.values.dist) {
      ctx.strokeStyle = `rgba(245,158,11,${0.5 * dim * this.values.gain})`;
      ctx.beginPath();
      ctx.arc(img.x, img.y, rpx, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawExtras(ctx, mapper, { palette }) {
    const wall = this.wallX();
    const v = this.displaySpeed();
    const wallPt = mapper.toScreen(wall, 0);
    const floor = mapper.toScreen(0, -2.4).y;
    const src = mapper.toScreen(SOURCE_X, 0.2);

    ctx.save();
    // floor
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.4)' : 'rgba(100,116,139,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mapper.toScreen(-7.2, -2.4).x, floor);
    ctx.lineTo(wallPt.x + 40, floor);
    ctx.stroke();

    // pulses
    const maxAge = (3.2 * (wall - SOURCE_X)) / v;
    this.pulseTimes().slice(-MAX_PULSES).forEach((t0) => {
      if (this.time - t0 <= maxAge) this.drawPulse(ctx, mapper, { t: t0 }, wall, v);
    });

    // wall
    const wallTop = mapper.toScreen(0, 3.2).y;
    const wallBottom = mapper.toScreen(0, -2.4).y;
    ctx.fillStyle = palette.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(203,213,225,0.85)';
    ctx.fillRect(wallPt.x, wallTop, 16, wallBottom - wallTop);
    ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(wallPt.x, wallTop, 16, wallBottom - wallTop);
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.6)' : 'rgba(71,85,105,0.6)';
    ctx.lineWidth = 1.2;
    for (let y = wallTop + 8; y < wallBottom; y += 14) {
      ctx.beginPath();
      ctx.moveTo(wallPt.x + 16, y);
      ctx.lineTo(wallPt.x + 30, y + 10);
      ctx.stroke();
    }

    // loudspeaker
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(src.x - 26, src.y - 10);
    ctx.lineTo(src.x - 12, src.y - 10);
    ctx.lineTo(src.x + 2, src.y - 24);
    ctx.lineTo(src.x + 2, src.y + 24);
    ctx.lineTo(src.x - 12, src.y + 10);
    ctx.lineTo(src.x - 26, src.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // echo glow at the source
    if (this.echoFlash > 0.01) {
      ctx.strokeStyle = `rgba(16,185,129,${this.echoFlash})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(src.x, src.y, 40 + 18 * (1 - this.echoFlash), 0, Math.PI * 2);
      ctx.stroke();
    }

    // dimension line
    const dimY = mapper.toScreen(0, -1.7).y;
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(src.x, dimY);
    ctx.lineTo(wallPt.x, dimY);
    ctx.moveTo(src.x, dimY - 5);
    ctx.lineTo(src.x, dimY + 5);
    ctx.moveTo(wallPt.x, dimY - 5);
    ctx.lineTo(wallPt.x, dimY + 5);
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`d = ${this.values.dist.toFixed(1)} m`, (src.x + wallPt.x) / 2, dimY - 12);

    // headline
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.ink;
    ctx.font = '800 16px Inter, sans-serif';
    ctx.fillText(`${this.medium().label} · v = ${this.medium().speed} m/s`, mapper.toScreen(-7.2, 4.35).x, mapper.toScreen(0, 4.35).y);
    ctx.fillStyle = '#f97316';
    ctx.font = '800 15px Inter, sans-serif';
    ctx.fillText(`Echo delay = 2d / v = ${this.echoSeconds() < 0.01 ? (this.echoSeconds() * 1e6).toFixed(0) + ' µs' : this.echoSeconds().toFixed(3) + ' s'}`, mapper.toScreen(-7.2, 3.75).x, mapper.toScreen(0, 3.75).y);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 13px Inter, sans-serif';
    ctx.fillText('Pulse travel is slowed for visibility; the delay shown is the true value.', mapper.toScreen(-7.2, 3.2).x, mapper.toScreen(0, 3.2).y);
    ctx.restore();
  }

  getHandles() {
    return [{ id: 'wall', x: this.wallX(), y: 0, r: 10, label: 'wall', color: '#cbd5e1' }];
  }

  dragHandle(id, point) {
    if (id !== 'wall') return false;
    this.values.dist = Math.max(2, Math.min(8, point.x - SOURCE_X));
    this.syncBodies();
    return true;
  }

  captureState() {
    return null;
  }

  restoreState() {}
}

export default SoundEchoSim;
