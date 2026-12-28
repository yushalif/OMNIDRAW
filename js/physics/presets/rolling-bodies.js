/**
 * Preset — Rolling Bodies Race (moment of inertia)
 * A solid sphere, a solid cylinder and a hoop race down the same incline.
 * Rolling without slipping gives a = g·sinθ / (1 + I/mR²), so the race is
 * decided by shape alone — mass and radius cancel out.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const G = 9.81;
const L = 4.6;
const R = 0.26;

const BODIES = [
  { id: 'sphere', label: 'solid sphere', color: '#38bdf8', k: 2 / 5, lane: 0.62 },
  { id: 'cylinder', label: 'solid cylinder', color: '#22c55e', k: 1 / 2, lane: 0 },
  { id: 'hoop', label: 'hoop', color: '#f59e0b', k: 1, lane: -0.62 }
];

export class RollingBodiesSim extends BaseSimulation {
  constructor() {
    super({
      id: 'rolling-bodies',
      name: 'Rolling Bodies Race',
      category: 'Mechanics',
      blurb: 'Sphere, cylinder and hoop roll from rest — I/mR² decides the winner, not mass.'
    });
    this.defineParams([
      { key: 'theta', label: 'Ramp angle θ', min: 8, max: 45, step: 1, value: 24, unit: '°' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: false,
      ghosts: false,
      velocity: true,
      acceleration: true,
      netForce: false,
      forces: false
    };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.s = BODIES.map(() => 0);
    this.v = BODIES.map(() => 0);
    this.done = BODIES.map(() => false);
    this.finish = BODIES.map(() => 0);
    this.syncBodies();
  }

  geom() {
    const th = (this.values.theta * Math.PI) / 180;
    return {
      th,
      sin: Math.sin(th),
      cos: Math.cos(th),
      top: { x: 0, y: L * Math.sin(th) },
      dir: { x: Math.cos(th), y: -Math.sin(th) },
      normal: { x: Math.sin(th), y: Math.cos(th) }
    };
  }

  accel(i) {
    const { sin } = this.geom();
    return (G * sin) / (1 + BODIES[i].k);
  }

  step(dt) {
    this.time += dt;
    let allDone = true;
    BODIES.forEach((_b, i) => {
      if (this.done[i]) return;
      this.v[i] += this.accel(i) * dt;
      this.s[i] += this.v[i] * dt;
      if (this.s[i] >= L) {
        this.s[i] = L;
        this.v[i] = 0;
        this.done[i] = true;
        this.finish[i] = this.time;
      } else {
        allDone = false;
      }
    });
    if (allDone) this.time = this.time;
    this.syncBodies();
  }

  bodyPoint(i) {
    const { top, dir, normal } = this.geom();
    const lane = BODIES[i].lane;
    const along = this.s[i];
    return {
      x: top.x + dir.x * along + normal.x * (lane + R),
      y: top.y + dir.y * along + normal.y * (lane + R)
    };
  }

  surfacePoint(s, lane = 0) {
    const { top, dir, normal } = this.geom();
    return {
      x: top.x + dir.x * s + normal.x * lane,
      y: top.y + dir.y * s + normal.y * lane
    };
  }

  syncBodies() {
    const { sin, cos, th } = this.geom();
    this.bodies = BODIES.map((def, i) => {
      const p = this.bodyPoint(i);
      const a = this.accel(i);
      const speed = this.v[i];
      const spin = this.s[i] / R;
      return {
        id: def.id,
        x: p.x,
        y: p.y,
        radius: R,
        noVectors: true,
        color: def.color,
        label: def.label,
        render: (ctx, center, k) => {
          const r = Math.max(6, R * k);
          ctx.save();
          ctx.translate(center.x, center.y);
          ctx.rotate(spin);
          ctx.strokeStyle = def.color;
          ctx.fillStyle = def.color;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          if (def.id !== 'hoop') {
            ctx.globalAlpha = 0.22;
            ctx.fill();
            ctx.globalAlpha = 1;
          }
          ctx.stroke();
          // tread ticks make the no-slip rotation visible
          const ticks = def.id === 'hoop' ? 1 : 3;
          ctx.lineWidth = 1.8;
          for (let t = 0; t < ticks; t += 1) {
            const ang = (t / ticks) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * r * 0.18, Math.sin(ang) * r * 0.18);
            ctx.lineTo(Math.cos(ang) * r * 0.82, Math.sin(ang) * r * 0.82);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(1.4, r * 0.12), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        },
        vel: { x: speed * cos, y: -speed * sin },
        acc: { x: a * cos, y: -a * sin }
      };
    });

    const times = BODIES.map((b, i) => ({ id: b.id, t: this.finish[i], dry: !this.done[i] }));
    const winner = times.filter((x) => !x.dry).sort((a, b) => a.t - b.t)[0];
    this.metrics = {
      s0: this.s[0],
      s1: this.s[1],
      s2: this.s[2],
      v0: this.v[0],
      v1: this.v[1],
      v2: this.v[2],
      a0: this.accel(0),
      a1: this.accel(1),
      a2: this.accel(2),
      theta: this.values.theta
    };

    this.telemetry = [
      { label: 'Elapsed', value: this.time.toFixed(2), unit: 's' },
      { label: 'Sphere a', value: this.accel(0).toFixed(2), unit: 'm/s²', color: '#38bdf8' },
      { label: 'Cylinder a', value: this.accel(1).toFixed(2), unit: 'm/s²', color: '#22c55e' },
      { label: 'Hoop a', value: this.accel(2).toFixed(2), unit: 'm/s²', color: '#f59e0b' },
      {
        label: 'Leader',
        value: winner ? BODIES.find((b) => b.id === winner.id).label : '—',
        unit: '',
        color: '#e2e8f0'
      },
      { label: 'Sphere s', value: this.s[0].toFixed(2), unit: 'm', color: '#38bdf8' },
      { label: 'Cylinder s', value: this.s[1].toFixed(2), unit: 'm', color: '#22c55e' },
      { label: 'Hoop s', value: this.s[2].toFixed(2), unit: 'm', color: '#f59e0b' }
    ];
    this.plotSeries = [
      { key: 's0', label: 'sphere s (m)', color: '#38bdf8' },
      { key: 's2', label: 'hoop s (m)', color: '#f59e0b' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    const { cos, sin } = this.geom();
    return {
      xMin: -1.8,
      xMax: L * cos + 2.0,
      yMin: -1.2,
      yMax: L * sin + 2.4
    };
  }

  drawExtras(ctx, mapper, { palette }) {
    const { top, dir, normal, cos, sin, th } = this.geom();
    const lift = 0.95;
    const p0 = this.surfacePoint(0, lift);
    const p1 = this.surfacePoint(L, lift);
    const q0 = this.surfacePoint(0, -lift);
    const q1 = this.surfacePoint(L, -lift);
    const A = mapper.toScreen(p0.x, p0.y);
    const B = mapper.toScreen(p1.x, p1.y);
    const C = mapper.toScreen(q1.x, q1.y);
    const D = mapper.toScreen(q0.x, q0.y);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.lineTo(C.x, C.y);
    ctx.lineTo(D.x, D.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(56,189,248,0.06)';
    ctx.fill();
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#475569';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // lane separators
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.34)' : 'rgba(100,116,139,0.3)';
    ctx.lineWidth = 1;
    [-0.93, -0.31, 0.31, 0.93].forEach((lane) => {
      const a = this.surfacePoint(0, lane);
      const b = this.surfacePoint(L, lane);
      const S = mapper.toScreen(a.x, a.y);
      const E = mapper.toScreen(b.x, b.y);
      ctx.beginPath();
      ctx.moveTo(S.x, S.y);
      ctx.lineTo(E.x, E.y);
      ctx.stroke();
    });

    // ground line
    const g0 = mapper.toScreen(-1.2, 0);
    const g1 = mapper.toScreen(L * cos + 1.4, 0);
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(g0.x, g0.y);
    ctx.lineTo(g1.x, g1.y);
    ctx.stroke();

    // start gate
    const sTop = this.surfacePoint(0, lift + 0.2);
    const sBot = this.surfacePoint(0, -lift - 0.2);
    const st = mapper.toScreen(sTop.x, sTop.y);
    const sb = mapper.toScreen(sBot.x, sBot.y);
    ctx.strokeStyle = '#fbbf24';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(st.x, st.y);
    ctx.lineTo(sb.x, sb.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // finish gate
    const fTop = this.surfacePoint(L, lift + 0.35);
    const fBot = this.surfacePoint(L, -0.2);
    const ft = mapper.toScreen(fTop.x, fTop.y);
    const fb = mapper.toScreen(fBot.x, fBot.y);
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ft.x, ft.y);
    ctx.lineTo(fb.x, fb.y);
    ctx.stroke();

    // angle arc at the bottom corner
    const corner = mapper.toScreen(L * cos, 0);
    const arcR = Math.min(44, Math.abs(corner.x - mapper.toScreen(0, 0).x) * 0.4);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(corner.x, corner.y, arcR, Math.PI, Math.PI + th, false);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${this.values.theta}°`,
      corner.x - Math.cos(th / 2) * (arcR + 14),
      corner.y - Math.sin(th / 2) * (arcR + 14) + 4
    );

    // finish-time plaques
    BODIES.forEach((b, i) => {
      if (!this.done[i]) return;
      const p = this.bodyPoint(i);
      const c = mapper.toScreen(p.x, p.y);
      const t = this.finish[i];
      ctx.fillStyle = b.color;
      ctx.font = '700 11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${t.toFixed(2)} s`, c.x + 14, c.y + 4);
    });

    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      'a = g·sinθ / (1 + I/mR²) — mass and radius cancel',
      mapper.toScreen(-1.6, -0.72).x,
      mapper.toScreen(0, -0.72).y
    );
    ctx.restore();
  }

  getHandles() {
    const { top, normal } = this.geom();
    const handles = BODIES.map((b, i) => {
      const p = this.bodyPoint(i);
      return { id: b.id, x: p.x, y: p.y, r: 11, label: b.label, color: b.color };
    });
    handles.push({
      id: 'angle',
      x: top.x + normal.x * 1.35,
      y: top.y + normal.y * 1.35,
      r: 8,
      label: 'ramp angle',
      color: '#f59e0b'
    });
    return handles;
  }

  dragHandle(id, point) {
    if (id === 'angle') {
      const sin = Math.max(Math.sin((8 * Math.PI) / 180), Math.min(Math.sin((45 * Math.PI) / 180), point.y / L));
      this.values.theta = Math.round((Math.asin(sin) * 180) / Math.PI);
      this.syncBodies();
      return true;
    }
    const i = BODIES.findIndex((b) => b.id === id);
    if (i < 0) return false;
    const { top, dir, normal } = this.geom();
    const lane = BODIES[i].lane;
    const s = (point.x - top.x - normal.x * (lane + R)) * dir.x + (point.y - top.y - normal.y * (lane + R)) * dir.y;
    this.s[i] = Math.max(0, Math.min(L, s));
    this.v[i] = 0;
    this.done[i] = false;
    this.finish[i] = 0;
    this.syncBodies();
    return true;
  }

  isFinished() {
    return this.done.every(Boolean);
  }

  captureState() {
    return { s: this.s.slice(), v: this.v.slice(), done: this.done.slice(), finish: this.finish.slice() };
  }

  restoreState(state) {
    if (!state) return;
    this.s = state.s.slice();
    this.v = state.v.slice();
    this.done = state.done.slice();
    this.finish = state.finish.slice();
  }
}

export default RollingBodiesSim;
