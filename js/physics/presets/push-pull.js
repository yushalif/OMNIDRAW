/**
 * Preset — Push vs. Pull (applied force at an angle, friction, normal force)
 * Pulling up at angle θ reduces the normal force (N = mg − F·sinθ),
 * pushing down increases it (N = mg + F·sinθ) — hence pulling is easier.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const CRATE_W = 1.5;
const CRATE_H = 1.1;
const G = 9.81;

export class PushPullSim extends BaseSimulation {
  constructor() {
    super({
      id: 'push-pull',
      name: 'Push vs. Pull Forces',
      category: 'Mechanics',
      blurb: 'Apply the same force at an angle by pushing down or pulling up — compare normal force, friction and motion.'
    });
    this.defineParams([
      { key: 'mode', label: 'Applied force', type: 'select', value: 'pull', options: [
        { value: 'pull', label: 'Pull upward (rope)' },
        { value: 'push', label: 'Push downward (hand)' }
      ] },
      { key: 'F', label: 'Force magnitude F', min: 0, max: 400, step: 5, value: 160, unit: 'N' },
      { key: 'angle', label: 'Angle θ above ground', min: 0, max: 65, step: 1, value: 30, unit: '°' },
      { key: 'm', label: 'Crate mass m', min: 5, max: 60, step: 1, value: 25, unit: 'kg' },
      { key: 'mu', label: 'Friction coefficient μ', min: 0, max: 0.8, step: 0.01, value: 0.25, unit: '' }
    ]);
    this.overlays = {
      ...this.overlays,
      velocity: true,
      acceleration: true,
      netForce: true,
      forces: true,
      trail: true,
      ghosts: false
    };
    this.trackedIds = ['crate'];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.x = -4.6;
    this.v = 0;
    this.elapsed = 0;
    this.Wapplied = 0;
    this.Wfriction = 0;
    this.syncBodies();
  }

  onParamChange() {
    // Keep the crate where it is and let the new push/pull forces act on the
    // moving body — changing a dial should not teleport it back to the start.
    this.v = Math.max(0, this.v);
    this.syncBodies();
  }

  angleRad() {
    return (this.values.angle * Math.PI) / 180;
  }

  forces() {
    const { mode, F, m, mu } = this.values;
    const th = this.angleRad();
    const isPull = mode === 'pull';
    const N = Math.max(0, m * G + (isPull ? -1 : 1) * F * Math.sin(th));
    const drive = F * Math.cos(th);
    const staticMax = 1.3 * mu * N;
    const kinetic = mu * N;
    let friction = 0;
    let a = 0;
    let state = 'static';
    if (Math.abs(this.v) < 0.02) {
      if (drive > staticMax) {
        friction = -kinetic;
        a = (drive + friction) / m;
        state = 'breaking free';
      } else {
        friction = -drive;
        a = 0;
        state = drive > 0 ? 'held by static friction' : 'at rest';
      }
    } else {
      friction = -Math.sign(this.v) * kinetic;
      a = (drive + friction) / m;
      // do not let friction reverse a slow slide within one tick
      if (Math.sign(this.v) * (drive + friction) < 0 && Math.abs(this.v) < 0.05) a = 0;
      state = a * this.v > 0 ? 'speeding up' : 'slowing down';
    }
    return { N, drive, friction, a, state, kinetic, isPull, th };
  }

  step(dt) {
    this.time += dt;
    this.elapsed += dt;
    const f = this.forces();
    const prevX = this.x;
    this.x += this.v * dt + 0.5 * f.a * dt * dt;
    this.v += f.a * dt;
    if (Math.abs(this.x) > 6.2) {
      this.x = Math.sign(this.x) * 6.2;
      this.v = 0;
    }
    if (this.v < 0) this.v = 0; // crate is dragged, never pushed backwards
    const dx = this.x - prevX;
    this.Wapplied += f.drive * dx;
    this.Wfriction += f.friction * dx;
    this.syncBodies();
  }

  syncBodies() {
    const { m, F } = this.values;
    const f = this.forces();
    const applied = {
      x: F * Math.cos(f.th),
      y: (f.isPull ? 1 : -1) * F * Math.sin(f.th)
    };
    const net = { x: f.drive + f.friction, y: f.N + (f.isPull ? applied.y : applied.y) - m * G };

    this.bodies = [
      {
        id: 'crate',
        shape: 'rect',
        x: this.x,
        y: CRATE_H / 2,
        w: CRATE_W,
        h: CRATE_H,
        color: '#f59e0b',
        label: f.isPull ? 'pull' : 'push',
        track: true,
        vel: { x: this.v, y: 0 },
        acc: { x: f.a, y: 0 },
        netForce: { x: net.x, y: 0 },
        forces: {
          applied,
          gravity: { x: 0, y: -m * G },
          normal: { x: 0, y: f.N },
          friction: { x: f.friction, y: 0 }
        }
      }
    ];

    const KE = 0.5 * m * this.v * this.v;
    const netWork = this.Wapplied + this.Wfriction;
    this.metrics = {
      x: this.x,
      vx: this.v,
      vy: 0,
      speed: this.v,
      a: f.a,
      KE,
      N: f.N,
      workApplied: this.Wapplied,
      workFriction: this.Wfriction,
      netWork
    };
    this.telemetry = [
      { label: 'Normal force N', value: f.N.toFixed(0), unit: 'N', color: '#22d3ee' },
      { label: 'Applied F·cosθ', value: f.drive.toFixed(0), unit: 'N', color: '#f59e0b' },
      { label: 'Friction f', value: Math.abs(f.friction).toFixed(0), unit: 'N', color: '#ef4444' },
      { label: 'Net force', value: (f.drive + f.friction).toFixed(0), unit: 'N', color: '#ef4444' },
      { label: 'Acceleration', value: f.a.toFixed(2), unit: 'm/s²', color: '#8b5cf6' },
      { label: 'Velocity', value: this.v.toFixed(2), unit: 'm/s', color: '#0ea5e9' },
      { label: 'Work by F', value: this.Wapplied.toFixed(0), unit: 'J' },
      { label: 'Motion state', value: f.state, unit: '', color: '#10b981' }
    ];
    this.plotSeries = [
      { key: 'x', label: 'position x (m)', color: '#f59e0b' },
      { key: 'speed', label: 'velocity v (m/s)', color: '#0ea5e9' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -7.2, xMax: 7.2, yMin: -1.6, yMax: 5.2 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const f = this.forces();
    const left = mapper.toScreen(-7, 0);
    const right = mapper.toScreen(7, 0);
    ctx.save();
    // ground
    ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#334155';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.4)' : 'rgba(100,116,139,0.35)';
    ctx.lineWidth = 1.2;
    for (let x = -7; x < 7; x += 0.5) {
      const p = mapper.toScreen(x, 0);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 7, p.y + 9);
      ctx.stroke();
    }

    // applied-force angle arc
    const c = mapper.toScreen(this.x, CRATE_H);
    const arcR = 46;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (f.isPull) ctx.arc(c.x, c.y, arcR, -f.th, 0);
    else ctx.arc(c.x, c.y, arcR, 0, f.th);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const label = `θ = ${this.values.angle}°`;
    const mid = f.isPull ? -f.th / 2 : f.th / 2;
    ctx.textAlign = 'center';
    ctx.fillText(label, c.x + Math.cos(mid) * (arcR + 26), c.y + Math.sin(mid) * (arcR + 26));

    // normal-force comparison badge
    const boxX = mapper.toScreen(-6.8, 4.7).x;
    const boxY = mapper.toScreen(-6.8, 4.7).y;
    ctx.fillStyle = palette.panel;
    ctx.strokeStyle = 'rgba(34,211,238,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(boxX, boxY, 330, 54, 8) : ctx.rect(boxX, boxY, 330, 54);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(f.isPull ? 'PULLING upward reduces N' : 'PUSHING downward increases N', boxX + 12, boxY + 19);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 13px Inter, sans-serif';
    ctx.fillText(f.isPull ? 'N = mg − F·sinθ  →  less friction' : 'N = mg + F·sinθ  →  more friction', boxX + 12, boxY + 39);

    // ---- work–energy ledger -------------------------------------------
    const KE = 0.5 * this.values.m * this.v * this.v;
    const gX = boxX;
    const gY = boxY + 62;
    const gW = 330;
    const gH = 88;
    ctx.fillStyle = palette.panel;
    ctx.strokeStyle = 'rgba(34,197,94,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(gX, gY, gW, gH, 8) : ctx.rect(gX, gY, gW, gH);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.ink;
    ctx.font = '800 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Work–energy ledger', gX + 12, gY + 14);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 9.5px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('W_F + W_f = ΔKE', gX + gW - 12, gY + 14);

    const scale = Math.max(1, Math.abs(this.Wapplied), Math.abs(this.Wfriction), KE);
    const zeroX = gX + 118;
    const barMax = gW - 168;
    const rows = [
      { label: 'F·d', value: this.Wapplied, color: '#f59e0b' },
      { label: 'f·d', value: this.Wfriction, color: '#ef4444' },
      { label: 'KE', value: KE, color: '#22c55e' }
    ];
    rows.forEach((row, i) => {
      const y = gY + 32 + i * 18;
      ctx.fillStyle = palette.muted;
      ctx.font = '700 10px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(row.label, gX + 12, y);
      ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(zeroX, y - 6);
      ctx.lineTo(zeroX, y + 6);
      ctx.stroke();
      const len = (row.value / scale) * barMax;
      ctx.fillStyle = row.color;
      ctx.globalAlpha = 0.85;
      if (len >= 0) ctx.fillRect(zeroX, y - 4, Math.max(1, len), 8);
      else ctx.fillRect(zeroX + len, y - 4, Math.max(1, -len), 8);
      ctx.globalAlpha = 1;
      ctx.fillStyle = row.color;
      ctx.font = '800 10px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${row.value >= 0 ? '' : '−'}${Math.abs(row.value).toFixed(0)} J`, gX + gW - 12, y);
    });
    ctx.restore();
  }

  getHandles() {
    const f = this.forces();
    const len = 0.9 + (this.values.F / 400) * 1.9;
    return [
      {
        id: 'force',
        x: this.x + Math.cos(f.th) * len,
        y: CRATE_H + (f.isPull ? 1 : -1) * Math.sin(f.th) * len,
        r: 11,
        label: 'applied F',
        color: '#f59e0b'
      }
    ];
  }

  dragHandle(id, point) {
    if (id !== 'force') return false;
    const dx = point.x - this.x;
    const dy = point.y - CRATE_H;
    const dist = Math.hypot(dx, dy);
    const deg = (Math.atan2(Math.abs(dy), Math.max(0.05, dx)) * 180) / Math.PI;
    this.values.angle = Math.max(0, Math.min(65, Math.round(deg)));
    // Invert the handle-length → force mapping so grabbing never jumps the value.
    this.values.F = Math.max(0, Math.min(400, Math.round(((dist - 0.9) / 1.9) * 400)));
    this.v = Math.max(0, this.v);
    this.syncBodies();
    return true;
  }

  captureState() {
    return { x: this.x, v: this.v, elapsed: this.elapsed, Wapplied: this.Wapplied, Wfriction: this.Wfriction };
  }

  restoreState(state) {
    if (!state) return;
    this.x = state.x;
    this.v = state.v;
    this.elapsed = state.elapsed;
    this.Wapplied = state.Wapplied || 0;
    this.Wfriction = state.Wfriction || 0;
  }
}

export default PushPullSim;
