/**
 * Preset — Banked Curve
 * A car on a frictionless-ideal banked track. The horizontal component of the
 * normal force supplies mv²/r, so the design speed is v = √(gr·tanθ); friction
 * only has to make up the difference when the car is too fast or too slow.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const G = 9.81;
const M = 1200;
const CAR_Y = 2.6;
const HALF_ROAD = 4.6;

export class BankedCurveSim extends BaseSimulation {
  constructor() {
    super({
      id: 'banked-curve',
      name: 'Banked Curve',
      category: 'Mechanics',
      blurb: 'Banking lets the normal force supply the centripetal force — find the design speed v = √(gr·tanθ).'
    });
    this.defineParams([
      { key: 'theta', label: 'Bank angle θ', min: 5, max: 55, step: 1, value: 25, unit: '°' },
      { key: 'r', label: 'Curve radius r', min: 40, max: 200, step: 5, value: 80, unit: 'm' },
      { key: 'v', label: 'Car speed v', min: 5, max: 45, step: 0.5, value: 22, unit: 'm/s' },
      { key: 'mu', label: 'Tyre friction μ', min: 0, max: 0.9, step: 0.05, value: 0.4, unit: '' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: false,
      ghosts: false,
      velocity: false,
      acceleration: false,
      netForce: true,
      forces: true
    };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  step(dt) {
    this.time += dt;
    this.syncBodies();
  }

  forces() {
    const th = (this.values.theta * Math.PI) / 180;
    const C = (M * this.values.v * this.values.v) / this.values.r;
    const W = M * G;
    const N = C * Math.sin(th) + W * Math.cos(th);
    const f = W * Math.sin(th) - C * Math.cos(th);
    const muReq = N > 1 ? Math.abs(f) / N : 99;
    const vDesign = Math.sqrt(G * this.values.r * Math.tan(th));
    return { th, C, W, N, f, muReq, vDesign };
  }

  syncBodies() {
    const { th, C, N, f, muReq, vDesign } = this.forces();
    const over = this.values.v > vDesign;
    const grip = muReq <= this.values.mu;
    const state = grip ? (over ? 'GRIP (fast side)' : 'GRIP (slow side)') : over ? 'SLIDES OUT' : 'SLIDES IN';

    this.bodies = [
      {
        id: 'car',
        x: 0,
        y: CAR_Y,
        shape: 'rect',
        w: 1.28,
        h: 0.52,
        angle: th,
        color: '#f59e0b',
        label: 'car',
        noVectors: true,
        render: (ctx, center, k) => {
          const w = Math.max(18, 1.28 * k);
          const h = Math.max(9, 0.52 * k);
          ctx.save();
          ctx.translate(center.x, center.y);
          ctx.rotate(-th);
          ctx.shadowColor = 'rgba(245,158,11,0.4)';
          ctx.shadowBlur = 10;
          ctx.fillStyle = 'rgba(245,158,11,0.28)';
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, 4) : ctx.rect(-w / 2, -h / 2, w, h);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;
          // cabin
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(-w * 0.24, -h * 0.5 - h * 0.55, w * 0.48, h * 0.55, 3);
          else ctx.rect(-w * 0.24, -h * 0.5 - h * 0.55, w * 0.48, h * 0.55);
          ctx.fillStyle = 'rgba(56,189,248,0.25)';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.6;
          ctx.fill();
          ctx.stroke();
          // wheels
          ctx.fillStyle = '#0f172a';
          [-w * 0.3, w * 0.3].forEach((x) => {
            ctx.beginPath();
            ctx.arc(x, h * 0.5, Math.max(2.5, h * 0.22), 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        }
      }
    ];

    this.metrics = {
      theta: this.values.theta,
      N,
      f,
      muReq,
      vDesign,
      mu: this.values.mu
    };
    this.telemetry = [
      { label: 'Bank angle θ', value: this.values.theta.toFixed(0), unit: '°', color: '#f59e0b' },
      { label: 'Design speed', value: vDesign.toFixed(1), unit: 'm/s', color: '#10b981' },
      { label: 'Car speed', value: this.values.v.toFixed(1), unit: 'm/s', color: '#38bdf8' },
      { label: 'Centripetal force', value: (C / 1000).toFixed(1), unit: 'kN', color: '#ef4444' },
      { label: 'Normal force N', value: (N / 1000).toFixed(1), unit: 'kN' },
      { label: 'Friction needed', value: `${(Math.abs(f) / 1000).toFixed(1)} ${f >= 0 ? '↗' : '↙'}`, unit: 'kN', color: '#a78bfa' },
      { label: 'Required μ', value: muReq.toFixed(2), unit: '', color: grip ? '#10b981' : '#ef4444' },
      { label: 'Traction', value: state, unit: '', color: grip ? '#10b981' : '#ef4444' }
    ];
    this.plotSeries = [
      { key: 'vDesign', label: 'design speed (m/s)', color: '#10b981' },
      { key: 'f', label: 'friction (N)', color: '#a78bfa' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    const th = (this.values.theta * Math.PI) / 180;
    return {
      xMin: -8.6,
      xMax: 7.4,
      yMin: -2.3,
      yMax: Math.max(7.0, CAR_Y + HALF_ROAD * Math.sin(th) + 2.2)
    };
  }

  arrow(ctx, from, dir, len, color, label) {
    const s = { x: dir.x, y: -dir.y };
    const tip = { x: from.x + s.x * len, y: from.y + s.y * len };
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    const ang = Math.atan2(s.y, s.x);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x - 9 * Math.cos(ang - 0.4), tip.y - 9 * Math.sin(ang - 0.4));
    ctx.lineTo(tip.x - 9 * Math.cos(ang + 0.4), tip.y - 9 * Math.sin(ang + 0.4));
    ctx.closePath();
    ctx.fill();
    if (label) {
      const lx = tip.x + s.x * 10;
      const ly = tip.y + s.y * 10 - 7;
      ctx.font = '800 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx, ly);
    }
  }

  drawExtras(ctx, mapper, { palette }) {
    const { th, C, N, f, muReq, vDesign } = this.forces();
    const cos = Math.cos(th);
    const sin = Math.sin(th);
    const left = mapper.toScreen(-HALF_ROAD * cos, CAR_Y - HALF_ROAD * sin);
    const right = mapper.toScreen(HALF_ROAD * cos, CAR_Y + HALF_ROAD * sin);
    const car = mapper.toScreen(0, CAR_Y);
    const nx = -sin * 0.16;
    const ny = cos * 0.16;

    ctx.save();
    // embankment fill below the road
    const lLow = mapper.toScreen(-HALF_ROAD * cos, CAR_Y - HALF_ROAD * sin - 0.12);
    const rLow = mapper.toScreen(HALF_ROAD * cos, CAR_Y + HALF_ROAD * sin - 0.12);
    const floor = mapper.toScreen(0, -2.3).y;
    ctx.beginPath();
    ctx.moveTo(lLow.x, lLow.y);
    ctx.lineTo(rLow.x, rLow.y);
    ctx.lineTo(rLow.x, floor);
    ctx.lineTo(lLow.x, floor);
    ctx.closePath();
    ctx.fillStyle = palette.isDark ? 'rgba(51,65,85,0.35)' : 'rgba(203,213,225,0.5)';
    ctx.fill();
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // hatching
    for (let x = -HALF_ROAD; x <= HALF_ROAD; x += 0.45) {
      const top = mapper.toScreen(x * cos, CAR_Y + x * sin - 0.12);
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(top.x - 8, top.y + 10);
      ctx.stroke();
    }

    // road surface band
    ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#334155';
    ctx.lineWidth = Math.max(3, Math.min(9, 0.085 * mapper.k));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([9, 9]);
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // centre-of-curve indicator
    const centre = mapper.toScreen(-7.4, CAR_Y);
    ctx.strokeStyle = 'rgba(56,189,248,0.55)';
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y);
    ctx.lineTo(centre.x, centre.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(centre.x + 10, centre.y);
    ctx.lineTo(centre.x + 1, centre.y - 5);
    ctx.lineTo(centre.x + 1, centre.y + 5);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`centre of curve · r = ${this.values.r} m`, centre.x + 6, centre.y - 12);

    // force vectors from the car
    const scaleN = Math.min(1.9, (N / (M * G)) * 1.35);
    const scaleF = Math.min(1.3, (Math.abs(f) / (M * G)) * 1.4);
    const scaleC = Math.min(1.6, (C / (M * G)) * 1.2);
    this.arrow(ctx, car, { x: -sin, y: cos }, Math.max(26, scaleN * mapper.k * 0.52), '#22c55e', 'N');
    this.arrow(ctx, car, { x: 0, y: -1 }, Math.max(24, mapper.k * 0.5), '#ef4444', 'mg');
    if (Math.abs(f) > 40) {
      this.arrow(
        ctx,
        car,
        { x: Math.sign(f) * cos, y: Math.sign(f) * sin },
        Math.max(20, scaleF * mapper.k * 0.5),
        '#a78bfa',
        'f'
      );
    }
    if (C > 100) {
      this.arrow(ctx, car, { x: -1, y: 0 }, Math.max(20, scaleC * mapper.k * 0.5), '#38bdf8', 'F_c');
    }

    // speed gauge on the left
    const gx = mapper.toScreen(-7.9, 0).x;
    const gy0 = mapper.toScreen(0, 0.4).y;
    const gy1 = mapper.toScreen(0, 5.4).y;
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.4)' : 'rgba(100,116,139,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, gy0);
    ctx.lineTo(gx, gy1);
    ctx.stroke();
    const vFrac = Math.max(0, Math.min(1, (this.values.v - 5) / 40));
    const vy = gy0 + (gy1 - gy0) * (1 - vFrac);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, gy0);
    ctx.lineTo(gx, vy);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 12px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${this.values.v.toFixed(1)} m/s`, gx - 9, vy + 4);
    ctx.fillStyle = '#10b981';
    ctx.font = '700 11px Inter, sans-serif';
    const dy = gy0 + (gy1 - gy0) * (1 - Math.max(0, Math.min(1, (vDesign - 5) / 40)));
    ctx.fillText('design', gx + 8, dy + 4);

    // verdict plaque
    const over = this.values.v > vDesign;
    const grip = muReq <= this.values.mu;
    const bx = mapper.toScreen(-7.4, 6.9).x;
    const by = mapper.toScreen(0, 6.9).y;
    ctx.fillStyle = grip ? 'rgba(16,185,129,0.13)' : 'rgba(239,68,68,0.14)';
    ctx.strokeStyle = grip ? '#10b981' : '#ef4444';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, 236, 30, 7);
    else ctx.rect(bx, by, 236, 30);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = grip ? '#10b981' : '#ef4444';
    ctx.font = '800 12.5px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      grip
        ? `Holds the curve · μ needed ${muReq.toFixed(2)} ≤ ${this.values.mu.toFixed(2)}`
        : `${over ? 'Too fast — slides up the bank' : 'Too slow — slides down'} · μ ${muReq.toFixed(2)}`,
      bx + 11,
      by + 16
    );

    // headline
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.fillText('N·sinθ supplies mv²/r   ·   design speed v = √(gr·tanθ)', bx, by - 14);
    ctx.restore();
  }

  getHandles() {
    const th = (this.values.theta * Math.PI) / 180;
    const gy0 = 0.4;
    const gy1 = 5.4;
    const vy = gy0 + (gy1 - gy0) * ((this.values.v - 5) / 40);
    return [
      {
        id: 'angle',
        x: HALF_ROAD * Math.cos(th),
        y: CAR_Y + HALF_ROAD * Math.sin(th),
        r: 10,
        label: `θ = ${this.values.theta}°`,
        color: '#f59e0b'
      },
      { id: 'speed', x: -7.9, y: vy, r: 8, label: `v = ${this.values.v.toFixed(1)} m/s`, color: '#38bdf8' }
    ];
  }

  dragHandle(id, point) {
    if (id === 'angle') {
      const dx = point.x;
      const dy = point.y - CAR_Y;
      if (Math.hypot(dx, dy) < 0.4) return true;
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      this.values.theta = Math.round(Math.max(5, Math.min(55, deg)));
    } else if (id === 'speed') {
      const frac = Math.max(0, Math.min(1, (point.y - 0.4) / 5.0));
      this.values.v = Math.round((5 + frac * 40) * 2) / 2;
    } else {
      return false;
    }
    this.syncBodies();
    return true;
  }

  captureState() {
    return { time: this.time };
  }

  restoreState(state) {
    if (state && Number.isFinite(state.time)) this.time = state.time;
    this.syncBodies();
  }
}

export default BankedCurveSim;
