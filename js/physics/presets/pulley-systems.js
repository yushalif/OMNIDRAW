/**
 * Preset — Pulley Systems: Block and Tackle
 * One rope, several strands: the mechanical advantage of a block-and-tackle is
 * the number of strands supporting the movable block. Pull n metres of rope to
 * lift the load 1 metre — but the effort is divided by n.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const G = 9.81;
const CEILING = 5.6;
const LOAD_W = 2.2;
const LOAD_H = 1.3;
const FLOOR = -0.1;
const Y_MIN = 1.0;
const Y_MAX = 3.1;

export class PulleySystemSim extends BaseSimulation {
  constructor() {
    super({
      id: 'pulley-systems',
      name: 'Pulley Systems: Block & Tackle',
      category: 'Mechanics',
      blurb: 'Trade distance for force: more supporting strands mean less effort for the same load.'
    });
    this.defineParams([
      { key: 'strands', label: 'Supporting strands n', min: 2, max: 6, step: 1, value: 3, unit: '', integer: true },
      { key: 'load', label: 'Load mass', min: 10, max: 240, step: 5, value: 80, unit: 'kg' },
      { key: 'effort', label: 'Effort applied', min: 0, max: 900, step: 10, value: 300, unit: 'N' },
      { key: 'eff', label: 'Efficiency η', min: 0.5, max: 1, step: 0.02, value: 0.92, unit: '' }
    ]);
    this.overlays = { ...this.overlays, velocity: true, acceleration: false, netForce: false, forces: false, trail: false, ghosts: false };
    this.vectorScale = { v: 0.16, a: 0.65, F: 0.0016 };
    this.trackedIds = ['load'];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.y = 1.6;
    this.v = 0;
    this.distance = 0;
    this.lifted = 0;
    this.syncBodies();
  }

  onParamChange() {
    // Apply new strand count / load / effort to the running system rather than
    // restarting the lift, so students can compare mechanical advantage live.
    this.syncBodies();
  }

  tension() {
    return this.values.effort * this.values.eff * this.values.strands;
  }

  acceleration() {
    const m = this.values.load;
    const net = this.tension() - m * G;
    const a = net / m;
    if (this.v <= 0 && a < 0) return 0;
    return a;
  }

  step(dt) {
    this.time += dt;
    const a = this.acceleration();
    this.v += a * dt;
    if (this.v < 0) this.v = 0;
    const dy = this.v * dt;
    this.y += dy;
    if (dy > 0) {
      this.lifted += dy;
      this.distance += dy * this.values.strands;
    }
    if (this.y >= Y_MAX) {
      this.y = Y_MAX;
      this.v = 0;
    }
    if (this.y < Y_MIN) {
      this.y = Y_MIN;
      this.v = 0;
    }
    this.syncBodies();
  }

  syncBodies() {
    const n = this.values.strands;
    const m = this.values.load;
    const F = this.values.effort;
    const a = this.acceleration();
    const T = this.tension();
    const weight = m * G;
    const idealEffort = weight / n;
    const ma = m * a;
    const speed = this.v;

    this.bodies = [
      {
        id: 'load',
        shape: 'rect',
        x: 0,
        y: this.y,
        w: LOAD_W,
        h: LOAD_H,
        color: '#f59e0b',
        label: `${m} kg`,
        vel: { x: 0, y: speed },
        acc: { x: 0, y: a },
        netForce: { x: 0, y: T - weight },
        forces: {
          tension: { x: 0, y: T },
          gravity: { x: 0, y: -weight }
        }
      }
    ];

    const power = T * speed;
    const workIn = F * this.distance;
    const workOut = weight * this.lifted;
    this.metrics = {
      speed,
      a,
      y: this.y,
      MA: n,
      lift: this.lifted,
      workIn,
      workOut,
      efficiency: workIn > 0 ? (workOut / workIn) * 100 : 0
    };
    this.telemetry = [
      { label: 'Mechanical advantage', value: String(n), unit: '×', color: '#8b5cf6' },
      { label: 'Ideal effort', value: idealEffort.toFixed(0), unit: 'N', color: '#22d3ee' },
      { label: 'Actual effort', value: F.toFixed(0), unit: 'N', color: '#f59e0b' },
      { label: 'Total rope tension', value: T.toFixed(0), unit: 'N', color: '#ef4444' },
      { label: 'Load weight', value: weight.toFixed(0), unit: 'N' },
      { label: 'Acceleration', value: a.toFixed(2), unit: 'm/s²' },
      { label: 'Load speed', value: speed.toFixed(2), unit: 'm/s', color: '#0ea5e9' },
      { label: 'Height lifted', value: this.lifted.toFixed(2), unit: 'm' },
      { label: 'Rope pulled', value: this.distance.toFixed(2), unit: 'm' },
      { label: 'Power delivered', value: power.toFixed(0), unit: 'W' },
      { label: 'Work in / out', value: `${workIn.toFixed(0)} / ${workOut.toFixed(0)}`, unit: 'J' },
      { label: 'Efficiency', value: this.metrics.efficiency.toFixed(0), unit: '%' }
    ];
    this.plotSeries = [
      { key: 'speed', label: 'load speed (m/s)', color: '#0ea5e9' },
      { key: 'workOut', label: 'work out (J)', color: '#f59e0b' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -5.2, xMax: 5.2, yMin: -1.2, yMax: 6.8 };
  }

  ropePath() {
    const n = this.values.strands;
    const loadTop = this.y + LOAD_H / 2;
    const pts = [];
    // fixed block pulley row along the ceiling
    const spread = 3.0;
    for (let i = 0; i < n; i += 1) {
      const x = -spread / 2 + (spread * i) / (n - 1);
      pts.push({ x, y: CEILING - 0.55 });
      pts.push({ x, y: loadTop + 0.55 });
    }
    return pts;
  }

  drawExtras(ctx, mapper, { palette }) {
    const n = this.values.strands;
    const loadTop = this.y + LOAD_H / 2;
    const spread = 3.0;

    ctx.save();
    // ceiling
    const cl = mapper.toScreen(-4.6, CEILING);
    const cr = mapper.toScreen(4.6, CEILING);
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cl.x, cl.y);
    ctx.lineTo(cr.x, cr.y);
    ctx.stroke();
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.45)' : 'rgba(100,116,139,0.4)';
    ctx.lineWidth = 1.4;
    for (let x = -4.4; x < 4.6; x += 0.5) {
      const p = mapper.toScreen(x, CEILING);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 4);
      ctx.lineTo(p.x - 8, p.y - 16);
      ctx.stroke();
    }

    // fixed mounting bar
    ctx.strokeStyle = palette.isDark ? '#64748b' : '#475569';
    ctx.lineWidth = 6;
    const bl = mapper.toScreen(-spread / 2 - 0.4, CEILING - 0.55);
    const br = mapper.toScreen(spread / 2 + 0.4, CEILING - 0.55);
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y);
    ctx.lineTo(br.x, br.y);
    ctx.stroke();

    // fixed pulleys
    for (let i = 0; i < n; i += 1) {
      const x = -spread / 2 + (spread * i) / (n - 1);
      const c = mapper.toScreen(x, CEILING - 0.55);
      ctx.fillStyle = palette.isDark ? '#1e293b' : '#e2e8f0';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
    }

    // movable block bar
    ctx.strokeStyle = palette.isDark ? '#64748b' : '#475569';
    ctx.lineWidth = 6;
    const ml = mapper.toScreen(-spread / 2 - 0.4, loadTop + 0.55);
    const mr = mapper.toScreen(spread / 2 + 0.4, loadTop + 0.55);
    ctx.beginPath();
    ctx.moveTo(ml.x, ml.y);
    ctx.lineTo(mr.x, mr.y);
    ctx.stroke();

    // hangers from the movable block down to the load box
    ctx.strokeStyle = palette.isDark ? '#64748b' : '#475569';
    ctx.lineWidth = 3;
    [-LOAD_W * 0.3, LOAD_W * 0.3].forEach((hx) => {
      const t = mapper.toScreen(hx, loadTop + 0.5);
      const b = mapper.toScreen(hx, loadTop);
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    // movable pulleys
    for (let i = 0; i < n; i += 1) {
      const x = -spread / 2 + (spread * i) / (n - 1);
      const c = mapper.toScreen(x, loadTop + 0.55);
      ctx.fillStyle = palette.isDark ? '#1e293b' : '#e2e8f0';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
    }

    // rope strands
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < n; i += 1) {
      const x = -spread / 2 + (spread * i) / (n - 1);
      const a = mapper.toScreen(x, CEILING - 0.55);
      const b = mapper.toScreen(x, loadTop + 0.55);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // free end pulled downward (effort)
    const lastX = spread / 2;
    const freeTop = mapper.toScreen(lastX, CEILING - 0.55);
    const freeX = mapper.toScreen(lastX + 0.55, 0).x;
    const freeEnd = mapper.toScreen(lastX + 0.55, Math.max(FLOOR + 0.4, this.y - 1.2));
    ctx.beginPath();
    ctx.moveTo(freeTop.x, freeTop.y);
    ctx.lineTo(freeX, freeTop.y);
    ctx.lineTo(freeX, freeEnd.y);
    ctx.stroke();
    // hand / effort arrow
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(freeX, freeEnd.y + 12);
    ctx.lineTo(freeX - 9, freeEnd.y - 4);
    ctx.lineTo(freeX + 9, freeEnd.y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(`F = ${this.values.effort.toFixed(0)} N`, freeX + 14, freeEnd.y - 6);

    // load box label sits via renderer
    // headline teaching note
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.ink;
    ctx.font = '900 18px Inter, sans-serif';
    ctx.fillText(`MA = ${n}`, mapper.toScreen(-4.9, 4.85).x, mapper.toScreen(0, 4.85).y);
    ctx.fillStyle = '#22d3ee';
    ctx.font = '800 13.5px Inter, sans-serif';
    ctx.fillText(
      `F = mg / ${n} = ${((this.values.load * G) / n).toFixed(0)} N`,
      mapper.toScreen(-4.9, 4.4).x,
      mapper.toScreen(0, 4.4).y
    );
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12.5px Inter, sans-serif';
    ctx.fillText(`${n} strands support the load`, mapper.toScreen(-4.9, 4.0).x, mapper.toScreen(0, 4.0).y);
    ctx.restore();
  }

  getHandles() {
    return [{ id: 'load', x: 0, y: this.y, r: 14, label: 'load', color: '#f59e0b' }];
  }

  dragHandle(id, point) {
    if (id !== 'load') return false;
    this.y = Math.max(Y_MIN, Math.min(Y_MAX, point.y));
    this.v = 0;
    this.syncBodies();
    return true;
  }

  captureState() {
    return { y: this.y, v: this.v, distance: this.distance, lifted: this.lifted };
  }

  restoreState(state) {
    if (!state) return;
    this.y = state.y;
    this.v = state.v;
    this.distance = state.distance || 0;
    this.lifted = state.lifted || 0;
  }
}

export default PulleySystemSim;
