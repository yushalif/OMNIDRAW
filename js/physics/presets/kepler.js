/**
 * Preset — Kepler Orbits & Equal Areas
 * A planet on an ellipse with the star at one focus. Gravity is strongest at
 * perihelion, so the planet sweeps equal areas in equal times (Kepler II) and
 * T² ∝ a³ (Kepler III).
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const GM = 20;
const SEGMENTS = 12;

const polar = (r, th) => ({ x: r * Math.cos(th), y: r * Math.sin(th) });

export class KeplerSim extends BaseSimulation {
  constructor() {
    super({
      id: 'kepler',
      name: 'Kepler Orbits & Equal Areas',
      category: 'Astronomy',
      blurb: 'Elliptical orbits with the star at a focus — faster at perihelion, equal areas in equal times.'
    });
    this.defineParams([
      { key: 'a', label: 'Semi-major axis a', min: 2, max: 5, step: 0.05, value: 3.2, unit: 'AU' },
      { key: 'e', label: 'Eccentricity e', min: 0, max: 0.75, step: 0.01, value: 0.45, unit: '' },
      { key: 'speed', label: 'Time scale', min: 0.25, max: 2, step: 0.05, value: 1, unit: '×' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: true,
      ghosts: true,
      velocity: true,
      acceleration: false,
      netForce: false,
      forces: false
    };
    this.trackedIds = ['planet'];
    this.ghostDt = 0.45;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.orbitAngle = 0;
    this.wedgeStart = 0;
    this.wedgeClock = 0;
    this.wedges = [];
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  orbit() {
    const a = this.values.a;
    const e = this.values.e;
    const p = a * (1 - e * e);
    return {
      a,
      e,
      p,
      b: a * Math.sqrt(Math.max(0, 1 - e * e)),
      L: Math.sqrt(GM * p),
      period: 2 * Math.PI * Math.sqrt((a * a * a) / GM),
      rp: a * (1 - e),
      ra: a * (1 + e)
    };
  }

  radiusAt(th) {
    const { p, e } = this.orbit();
    return p / (1 + e * Math.cos(th));
  }

  step(dt) {
    const scaled = dt * this.values.speed;
    this.time += scaled;
    const o = this.orbit();
    const r = this.radiusAt(this.orbitAngle);
    const dth = (o.L / (r * r)) * scaled;
    this.orbitAngle += dth;
    this.wedgeClock += scaled;
    if (this.wedgeClock >= o.period / SEGMENTS) {
      this.wedges.push({ a0: this.wedgeStart, a1: this.orbitAngle });
      this.wedgeStart = this.orbitAngle;
      this.wedgeClock = 0;
      if (this.wedges.length > SEGMENTS) this.wedges.shift();
    }
    this.syncBodies();
  }

  syncBodies() {
    const o = this.orbit();
    const th = this.orbitAngle;
    const r = this.radiusAt(th);
    const pos = polar(r, th);
    const v = Math.sqrt(Math.max(0, GM * (2 / r - 1 / o.a)));
    const dTh = o.L / (r * r);
    const dr = (o.p * o.e * Math.sin(th)) / (1 + o.e * Math.cos(th)) ** 2;
    const vel = {
      x: dr * dTh * Math.cos(th) - r * Math.sin(th) * dTh,
      y: dr * dTh * Math.sin(th) + r * Math.cos(th) * dTh
    };
    const acc = {
      x: -GM * Math.cos(th) / (r * r),
      y: -GM * Math.sin(th) / (r * r)
    };
    const vPeri = Math.sqrt(GM * (2 / o.rp - 1 / o.a));
    const vApo = Math.sqrt(GM * (2 / o.ra - 1 / o.a));

    this.bodies = [
      {
        id: 'planet',
        x: pos.x,
        y: pos.y,
        radius: 0.22,
        color: '#38bdf8',
        label: 'planet',
        track: true,
        vel,
        acc,
        netForce: { x: acc.x * 1.0, y: acc.y * 1.0 }
      },
      {
        id: 'star',
        x: 0,
        y: 0,
        radius: 0.34,
        color: '#fbbf24',
        label: 'star',
        noVectors: true,
        render: (ctx, center, k) => {
          const R = Math.max(10, 0.34 * k);
          ctx.save();
          const glow = ctx.createRadialGradient(center.x, center.y, 0, center.x, center.y, R * 2.6);
          glow.addColorStop(0, 'rgba(251,191,36,0.55)');
          glow.addColorStop(1, 'rgba(251,191,36,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(center.x, center.y, R * 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fbbf24';
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(center.x, center.y, R, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    ];

    this.metrics = {
      r,
      v,
      theta: th,
      areaRate: o.L / 2,
      period: o.period,
      e: o.e,
      a: o.a
    };
    this.telemetry = [
      { label: 'Distance r', value: r.toFixed(2), unit: 'AU', color: '#38bdf8' },
      { label: 'Orbital speed v', value: v.toFixed(2), unit: 'AU/T', color: '#22c55e' },
      { label: 'Eccentricity e', value: o.e.toFixed(2), unit: '' },
      { label: 'Semi-major a', value: o.a.toFixed(2), unit: 'AU' },
      { label: 'Period T', value: o.period.toFixed(2), unit: 'T', color: '#a78bfa' },
      { label: 'Area rate dA/dt', value: (o.L / 2).toFixed(2), unit: 'AU²/T' },
      { label: 'Perihelion', value: `${o.rp.toFixed(2)} AU · ${vPeri.toFixed(2)}`, unit: 'AU/T', color: '#f59e0b' },
      { label: 'Aphelion', value: `${o.ra.toFixed(2)} AU · ${vApo.toFixed(2)}`, unit: 'AU/T', color: '#38bdf8' }
    ];
    this.plotSeries = [
      { key: 'r', label: 'distance r (AU)', color: '#38bdf8' },
      { key: 'v', label: 'speed v', color: '#22c55e' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    const o = this.orbit();
    const pad = 1.3;
    return {
      xMin: -o.ra - pad,
      xMax: o.rp + pad,
      yMin: -o.b - pad,
      yMax: o.b + pad
    };
  }

  wedgePath(ctx, mapper, a0, a1) {
    const steps = 24;
    const star = mapper.toScreen(0, 0);
    ctx.beginPath();
    ctx.moveTo(star.x, star.y);
    for (let i = 0; i <= steps; i += 1) {
      const th = a0 + ((a1 - a0) * i) / steps;
      const p = polar(this.radiusAt(th), th);
      const s = mapper.toScreen(p.x, p.y);
      ctx.lineTo(s.x, s.y);
    }
    ctx.closePath();
  }

  drawExtras(ctx, mapper, { palette }) {
    const o = this.orbit();
    const trail = [];
    for (let i = 0; i <= 260; i += 1) {
      const th = (i / 260) * Math.PI * 2;
      trail.push(polar(this.radiusAt(th), th));
    }
    const star = mapper.toScreen(0, 0);
    const peri = mapper.toScreen(o.rp, 0);
    const apo = mapper.toScreen(-o.ra, 0);

    ctx.save();
    // swept-area wedges
    this.wedges.forEach((w, i) => {
      this.wedgePath(ctx, mapper, w.a0, w.a1);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(56,189,248,0.15)' : 'rgba(245,158,11,0.13)';
      ctx.fill();
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(56,189,248,0.38)' : 'rgba(245,158,11,0.34)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    if (this.orbitAngle > this.wedgeStart + 1e-4) {
      this.wedgePath(ctx, mapper, this.wedgeStart, this.orbitAngle);
      ctx.fillStyle = 'rgba(34,197,94,0.2)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(34,197,94,0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // orbit ellipse
    ctx.beginPath();
    trail.forEach((p, i) => {
      const s = mapper.toScreen(p.x, p.y);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(148,163,184,0.66)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // major axis
    ctx.strokeStyle = 'rgba(148,163,184,0.3)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.moveTo(apo.x, apo.y);
    ctx.lineTo(peri.x, peri.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // foci
    const c = Math.sqrt(Math.max(0, o.a * o.a - o.b * o.b));
    const empty = mapper.toScreen(-2 * c, 0);
    ctx.strokeStyle = 'rgba(148,163,184,0.6)';
    ctx.beginPath();
    ctx.arc(empty.x, empty.y, 4, 0, Math.PI * 2);
    ctx.stroke();

    // labels
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('perihelion', peri.x - 4, peri.y + 20);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('aphelion', apo.x + 4, apo.y + 20);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText('empty focus', empty.x, empty.y - 10);

    // headline
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const top = mapper.toScreen(-o.ra - 0.2, o.b + 0.55);
    ctx.fillText('Kepler II — equal areas in equal times', top.x, top.y);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(
      `T² ∝ a³   ·   T = ${o.period.toFixed(2)}   ·   dA/dt = ${(o.L / 2).toFixed(2)} (constant)`,
      top.x,
      top.y + 22
    );
    ctx.restore();
  }

  getHandles() {
    const o = this.orbit();
    const p = polar(this.radiusAt(this.orbitAngle), this.orbitAngle);
    return [
      { id: 'planet', x: p.x, y: p.y, r: 10, label: 'planet', color: '#38bdf8' },
      { id: 'ecc', x: -o.ra, y: 0, r: 9, label: `e = ${o.e.toFixed(2)}`, color: '#f59e0b' },
      { id: 'size', x: o.rp, y: 0, r: 9, label: `a = ${o.a.toFixed(2)}`, color: '#a78bfa' }
    ];
  }

  dragHandle(id, point) {
    if (id === 'planet') {
      if (Math.hypot(point.x, point.y) < 0.15) return true;
      this.orbitAngle = Math.atan2(point.y, point.x);
      this.wedgeStart = this.orbitAngle;
      this.wedgeClock = 0;
    } else if (id === 'ecc') {
      const a = this.values.a;
      const e = Math.max(0, Math.min(0.75, -point.x / a - 1));
      this.values.e = Math.round(e * 100) / 100;
    } else if (id === 'size') {
      const a = Math.max(2, Math.min(5, point.x / Math.max(0.25, 1 - this.values.e)));
      this.values.a = Math.round(a * 20) / 20;
    } else {
      return false;
    }
    this.syncBodies();
    return true;
  }

  captureState() {
    return {
      orbitAngle: this.orbitAngle,
      wedgeStart: this.wedgeStart,
      wedgeClock: this.wedgeClock,
      wedges: this.wedges.map((w) => ({ ...w }))
    };
  }

  restoreState(state) {
    if (!state) return;
    this.orbitAngle = state.orbitAngle || 0;
    this.wedgeStart = state.wedgeStart || 0;
    this.wedgeClock = state.wedgeClock || 0;
    this.wedges = (state.wedges || []).map((w) => ({ ...w }));
  }
}

export default KeplerSim;
