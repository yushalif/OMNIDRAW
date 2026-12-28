/**
 * Preset — Magnetic Field & Compass
 * Bar-magnet dipole field lines with a compass needle that orbits the magnet and
 * aligns with the local field. Shows that field strength falls off with distance.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const POLE = 0.9;
const COMPASS_R = 0.34;

export class MagneticFieldSim extends BaseSimulation {
  constructor() {
    super({
      id: 'magnetic-effects',
      name: 'Magnetic Field & Compass',
      category: 'Electricity',
      blurb: 'A bar magnet’s field lines, with a compass needle that always points along the local field.'
    });
    this.defineParams([
      { key: 'strength', label: 'Pole strength (relative)', min: 0.05, max: 1, step: 0.05, value: 0.45, unit: '' },
      { key: 'dist', label: 'Compass distance', min: 1.5, max: 4.6, step: 0.1, value: 2.6, unit: 'm' },
      { key: 'omega', label: 'Orbit rate', min: 0, max: 0.9, step: 0.05, value: 0.35, unit: 'rad/s' },
      { key: 'flip', label: 'Flip magnet poles', type: 'toggle', value: false }
    ]);
    this.overlays = { ...this.overlays, trail: false, ghosts: false, velocity: false, acceleration: false, netForce: false, forces: false };
    this.trackedIds = [];
    this._lines = null;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.phase = 0;
    this._lines = null;
    this.syncBodies();
  }

  onParamChange() {
    this._lines = null;
    this.syncBodies();
  }

  poleSign() {
    return this.values.flip ? -1 : 1;
  }

  compassPos() {
    const r = this.values.dist;
    const a = this.phase + 0.9;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  }

  dipoleField(x, y) {
    const sign = this.poleSign();
    const poles = [
      { x: POLE, y: 0, q: sign },
      { x: -POLE, y: 0, q: -sign }
    ];
    let bx = 0;
    let by = 0;
    poles.forEach((p) => {
      const dx = x - p.x;
      const dy = y - p.y;
      const r2 = dx * dx + dy * dy;
      if (r2 < 1e-4) return;
      const r = Math.sqrt(r2);
      const f = p.q / (r2 * r);
      bx += f * dx;
      by += f * dy;
    });
    const scale = this.values.strength * 2;
    return { x: bx * scale, y: by * scale };
  }

  step(dt) {
    this.time += dt;
    this.phase += this.values.omega * dt;
    this.syncBodies();
  }

  syncBodies() {
    this.bodies = [];
    const p = this.compassPos();
    const b = this.dipoleField(p.x, p.y);
    const bMag = Math.hypot(b.x, b.y);
    const needle = Math.atan2(b.y, b.x);
    const angleDeg = ((needle * 180) / Math.PI + 360) % 360;

    this.metrics = { B: bMag * 1000, angle: angleDeg, dist: this.values.dist, speed: this.values.omega };
    this.telemetry = [
      { label: 'Field at compass', value: (bMag * 1000).toFixed(1), unit: 'mT', color: '#22d3ee' },
      { label: 'Needle direction', value: angleDeg.toFixed(0), unit: '°', color: '#f97316' },
      { label: 'Compass distance', value: this.values.dist.toFixed(1), unit: 'm' },
      { label: 'Pole strength', value: (this.values.strength * 100).toFixed(0), unit: '%' },
      { label: 'Field fall-off', value: '∝ 1/r³ (dipole)', unit: '', color: '#8b5cf6' },
      { label: 'North pole', value: this.values.flip ? 'left' : 'right', unit: '' },
      { label: 'Orbit rate', value: this.values.omega.toFixed(2), unit: 'rad/s' },
      { label: 'Compass angle', value: ((this.phase * 180) / Math.PI % 360).toFixed(0), unit: '°' }
    ];
    this.plotSeries = [
      { key: 'B', label: 'B at compass (mT)', color: '#22d3ee' },
      { key: 'angle', label: 'needle angle (°)', color: '#f97316' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -6, xMax: 6, yMin: -4.6, yMax: 4.6 };
  }

  buildLines() {
    const lines = [];
    const sign = this.poleSign();
    const sx = sign > 0 ? POLE : -POLE;
    const sy = 0;
    const count = 18;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      let px = sx + Math.cos(angle) * 0.22;
      let py = sy + Math.sin(angle) * 0.22;
      const pts = [{ x: px, y: py }];
      for (let n = 0; n < 260; n += 1) {
        const b = this.dipoleField(px, py);
        const mag = Math.hypot(b.x, b.y);
        if (!mag) break;
        px += (b.x / mag) * 0.14;
        py += (b.y / mag) * 0.14;
        if (Math.abs(px) > 6.1 || Math.abs(py) > 5.0) break;
        pts.push({ x: px, y: py });
        if (Math.hypot(px + sx, py - sy) < 0.26) break;
      }
      if (pts.length > 5) lines.push(pts);
    }
    this._lines = lines;
  }

  drawExtras(ctx, mapper, { palette }) {
    if (!this._lines) this.buildLines();
    const sign = this.poleSign();

    ctx.save();
    // field lines
    this._lines.forEach((pts) => {
      ctx.beginPath();
      pts.forEach((p, i) => {
        const s = mapper.toScreen(p.x, p.y);
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.strokeStyle = palette.isDark ? 'rgba(125,211,252,0.42)' : 'rgba(14,116,144,0.32)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      for (let i = 10; i < pts.length - 2; i += 24) {
        const a = mapper.toScreen(pts[i].x, pts[i].y);
        const b = mapper.toScreen(pts[i + 1].x, pts[i + 1].y);
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(ang);
        ctx.fillStyle = palette.isDark ? 'rgba(125,211,252,0.75)' : 'rgba(14,116,144,0.7)';
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-4, 4.5);
        ctx.lineTo(-4, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    });

    // bar magnet
    const left = mapper.toScreen(sign > 0 ? -1.25 : 1.25, 0.42);
    const right = mapper.toScreen(sign > 0 ? 1.25 : -1.25, -0.42);
    const mx = Math.min(left.x, right.x);
    const my = Math.min(left.y, right.y);
    const mw = Math.abs(right.x - left.x);
    const mh = Math.abs(right.y - left.y);
    ctx.fillStyle = sign > 0 ? '#2563eb' : '#ef4444';
    ctx.fillRect(mx, my, mw / 2, mh);
    ctx.fillStyle = sign > 0 ? '#ef4444' : '#2563eb';
    ctx.fillRect(mx + mw / 2, my, mw / 2, mh);
    ctx.strokeStyle = palette.isDark ? '#e2e8f0' : '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, my, mw, mh);
    ctx.fillStyle = '#fff';
    ctx.font = '900 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sign > 0 ? 'S' : 'N', mx + mw * 0.25, my + mh / 2);
    ctx.fillText(sign > 0 ? 'N' : 'S', mx + mw * 0.75, my + mh / 2);

    // compass
    const p = this.compassPos();
    const sc = mapper.toScreen(p.x, p.y);
    const b = this.dipoleField(p.x, p.y);
    const ang = Math.atan2(b.y, b.x);
    const r = COMPASS_R * mapper.k;
    ctx.fillStyle = palette.isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)';
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(sc.x, sc.y);
    ctx.rotate(-ang);
    // north half red, south half white
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(r * 0.82, 0);
    ctx.lineTo(0, -r * 0.24);
    ctx.lineTo(0, r * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = palette.isDark ? '#e2e8f0' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-r * 0.82, 0);
    ctx.lineTo(0, -r * 0.24);
    ctx.lineTo(0, r * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = palette.isDark ? '#0f172a' : '#fff';
    ctx.fill();

    // labels
    ctx.fillStyle = '#f97316';
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('N', mapper.toScreen(p.x, p.y + COMPASS_R + 0.24).x, mapper.toScreen(p.x, p.y + 0.02).y - r - 8);

    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Magnetic field lines: N → S outside the magnet', mapper.toScreen(-5.8, 4.15).x, mapper.toScreen(0, 4.15).y);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 13px Inter, sans-serif';
    ctx.fillText(`Compass at ${this.values.dist.toFixed(1)} m — needle follows the local field`, mapper.toScreen(-5.8, 3.6).x, mapper.toScreen(0, 3.6).y);
    ctx.restore();
  }

  getHandles() {
    const p = this.compassPos();
    return [{ id: 'compass', x: p.x, y: p.y, r: 11, label: 'compass', color: '#f97316' }];
  }

  dragHandle(id, point) {
    if (id !== 'compass') return false;
    this.values.dist = Math.max(1.5, Math.min(4.6, Math.hypot(point.x, point.y)));
    this.phase = Math.atan2(point.y, point.x) - 0.9;
    this.syncBodies();
    return true;
  }

  captureState() {
    return { phase: this.phase };
  }

  restoreState(state) {
    if (!state) return;
    this.phase = state.phase || 0;
  }
}

export default MagneticFieldSim;
