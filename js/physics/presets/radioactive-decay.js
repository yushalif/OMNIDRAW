/**
 * Preset — Half-Life & Radioactive Decay
 * A sample of identical nuclei decays randomly, yet the ensemble follows
 * N = N₀·2^(−t/T½). The half-life gauge drags in real time, and the in-canvas
 * decay curve shows the exponential alongside the live count.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const COLS = 24;
const ROWS = 15;
const MAX_N = COLS * ROWS;
const GRID = { x: -5.4, y: 4.35, w: 6.6, h: 3.6 };
const CURVE = { x: 2.35, y: 4.35, w: 4.1, h: 3.4 };

export class RadioactiveDecaySim extends BaseSimulation {
  constructor() {
    super({
      id: 'radioactive-decay',
      name: 'Half-Life & Radioactive Decay',
      category: 'Modern Physics',
      blurb: 'Random individual decays, predictable ensemble: N = N₀·2^(−t/T½), activity λN and the decay curve.'
    });
    this.defineParams([
      { key: 'halfLife', label: 'Half-life T½', min: 0.5, max: 10, step: 0.1, value: 3, unit: 's' },
      { key: 'n0', label: 'Initial nuclei N₀', min: 60, max: MAX_N, step: 20, value: 300, unit: '' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: false,
      ghosts: false,
      velocity: false,
      acceleration: false,
      netForce: false,
      forces: false
    };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.seed = Array.from({ length: MAX_N }, () => Math.random());
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  decayedCount(t = this.time) {
    const tau = this.values.halfLife / Math.LN2;
    const alive = Math.exp(-t / tau);
    let n = 0;
    for (let i = 0; i < this.values.n0; i += 1) {
      if (this.seed[i] > alive) n += 1;
    }
    return n;
  }

  step(dt) {
    this.time += dt;
    this.syncBodies();
  }

  syncBodies() {
    const n0 = this.values.n0;
    const tau = this.values.halfLife / Math.LN2;
    const decayed = this.decayedCount();
    const remaining = n0 - decayed;
    const theoretical = n0 * Math.exp(-this.time / tau);
    const activity = (remaining * Math.LN2) / this.values.halfLife;

    this.bodies = [];
    this.metrics = {
      remaining,
      theoretical,
      activity,
      decayed,
      fraction: remaining / n0,
      halves: this.time / this.values.halfLife
    };
    this.telemetry = [
      { label: 'Remaining nuclei', value: String(remaining), unit: `of ${n0}`, color: '#22c55e' },
      { label: 'Decayed', value: String(decayed), unit: '', color: '#f97316' },
      { label: 'Predicted N', value: theoretical.toFixed(1), unit: '', color: '#38bdf8' },
      { label: 'Half-lives elapsed', value: (this.time / this.values.halfLife).toFixed(2), unit: '×', color: '#a78bfa' },
      { label: 'Activity A', value: activity.toFixed(1), unit: 'Bq', color: '#f59e0b' },
      { label: 'Half-life T½', value: this.values.halfLife.toFixed(1), unit: 's' },
      { label: 'Elapsed', value: this.time.toFixed(2), unit: 's' },
      { label: 'Fraction left', value: (100 * remaining / n0).toFixed(1), unit: '%' }
    ];
    this.plotSeries = [
      { key: 'remaining', label: 'nuclei left', color: '#22c55e' },
      { key: 'theoretical', label: 'N₀e^(−λt)', color: '#38bdf8' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    return { xMin: -6.6, xMax: 7.2, yMin: -1.4, yMax: 5.9 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const n0 = this.values.n0;
    const tau = this.values.halfLife / Math.LN2;
    const decayed = this.decayedCount();
    const remaining = n0 - decayed;
    const gx = mapper.toScreen(GRID.x, GRID.y).x;
    const gy = mapper.toScreen(GRID.x, GRID.y).y;
    const gw = GRID.w * mapper.k;
    const gh = GRID.h * mapper.k;
    const cell = Math.min(gw / COLS, gh / ROWS);

    ctx.save();
    // sample panel
    ctx.fillStyle = palette.isDark ? 'rgba(15,23,42,0.35)' : 'rgba(241,245,249,0.6)';
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.3)' : 'rgba(100,116,139,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(gx - 8, gy - 8, COLS * cell + 16, ROWS * cell + 16, 8);
    else ctx.rect(gx - 8, gy - 8, COLS * cell + 16, ROWS * cell + 16);
    ctx.fill();
    ctx.stroke();

    const alive = Math.exp(-this.time / tau);
    for (let i = 0; i < n0; i += 1) {
      const c = i % COLS;
      const r = Math.floor(i / COLS);
      const cx = gx + c * cell + cell * 0.5;
      const cy = gy + r * cell + cell * 0.5;
      const isAlive = this.seed[i] <= alive;
      const radius = Math.max(1.4, cell * 0.26);
      if (isAlive) {
        ctx.fillStyle = '#22c55e';
        ctx.globalAlpha = 0.9;
      } else {
        ctx.fillStyle = '#f97316';
        ctx.globalAlpha = 0.4;
      }
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      if (!isAlive) {
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 1.4, cy);
        ctx.lineTo(cx + radius * 1.4, cy);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // legend / labels
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#22c55e';
    ctx.fillText(`● parent ${remaining}`, gx, gy + ROWS * cell + 32);
    ctx.fillStyle = '#f97316';
    ctx.fillText(`○ daughter ${decayed}`, gx + 104, gy + ROWS * cell + 32);

    // decay curve panel
    const cx = mapper.toScreen(CURVE.x, CURVE.y).x;
    const cy = mapper.toScreen(CURVE.x, CURVE.y).y;
    const cw = CURVE.w * mapper.k;
    const ch = CURVE.h * mapper.k;
    ctx.fillStyle = palette.isDark ? 'rgba(15,23,42,0.35)' : 'rgba(241,245,249,0.7)';
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.3)' : 'rgba(100,116,139,0.28)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(cx, cy, cw, ch, 8);
    else ctx.rect(cx, cy, cw, ch);
    ctx.fill();
    ctx.stroke();

    const plotX = cx + 36;
    const plotY = cy + ch - 30;
    const plotW = cw - 54;
    const plotH = ch - 52;
    const tMax = this.values.halfLife * 4.2;

    // axes + gridlines
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotX, plotY - plotH);
    ctx.lineTo(plotX, plotY);
    ctx.lineTo(plotX + plotW, plotY);
    ctx.stroke();
    for (let h = 0; h <= 4; h += 1) {
      const x = plotX + (plotW * h) / 4.2;
      ctx.beginPath();
      ctx.moveTo(x, plotY);
      ctx.lineTo(x, plotY + 5);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.font = '600 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${h}`, x, plotY + 16);
    }
    for (let f = 0; f <= 1; f += 0.5) {
      const y = plotY - plotH * f;
      ctx.beginPath();
      ctx.moveTo(plotX - 4, y);
      ctx.lineTo(plotX, y);
      ctx.stroke();
      ctx.fillStyle = palette.muted;
      ctx.font = '600 9px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${f}`, plotX - 7, y + 3);
    }

    // half-life marker
    const hx = plotX + (plotW * this.values.halfLife) / tMax;
    ctx.strokeStyle = 'rgba(167,139,250,0.55)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(hx, plotY);
    ctx.lineTo(hx, plotY - plotH * 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#a78bfa';
    ctx.font = '700 9px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('T½', hx + 3, plotY - plotH * 0.5 + 2);

    // theoretical curve
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 120; i += 1) {
      const t = (tMax * i) / 120;
      const n = Math.exp(-t / tau);
      const x = plotX + (plotW * t) / tMax;
      const y = plotY - plotH * n;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // live point
    const liveX = plotX + Math.min(plotW, (plotW * this.time) / tMax);
    const liveY = plotY - plotH * (remaining / n0);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(liveX, liveY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = palette.ink;
    ctx.font = '800 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('N / N₀', cx + 8, cy + 16);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 9.5px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('half-lives →', cx + cw - 9, cy + ch - 8);

    // headline
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const hx0 = mapper.toScreen(-6.5, 5.35).x;
    const hy0 = mapper.toScreen(0, 5.35).y;
    ctx.fillText('N = N₀ · 2^(−t/T½)', hx0, hy0);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(
      `A = λN = ${((remaining * Math.LN2) / this.values.halfLife).toFixed(1)} Bq   ·   λ = ${(Math.LN2 / this.values.halfLife).toFixed(3)} s⁻¹`,
      hx0,
      hy0 + 22
    );

    // half-life gauge
    const gx2 = mapper.toScreen(-6.85, 0).x;
    const y0 = mapper.toScreen(0, 0.6).y;
    const y1 = mapper.toScreen(0, 4.6).y;
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.45)' : 'rgba(100,116,139,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx2, y0);
    ctx.lineTo(gx2, y1);
    ctx.stroke();
    const frac = (this.values.halfLife - 0.5) / 9.5;
    const hy = y0 + (y1 - y0) * (1 - frac);
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx2, y0);
    ctx.lineTo(gx2, hy);
    ctx.stroke();
    ctx.fillStyle = '#a78bfa';
    ctx.font = '800 11px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`T½ ${this.values.halfLife.toFixed(1)} s`, gx2 - 8, hy + 4);
    ctx.restore();
  }

  getHandles() {
    return [
      {
        id: 'halflife',
        x: -6.85,
        y: 0.6 + 4.0 * ((this.values.halfLife - 0.5) / 9.5),
        r: 9,
        label: `T½ = ${this.values.halfLife.toFixed(1)} s`,
        color: '#a78bfa'
      },
      {
        id: 'count',
        x: GRID.x + (this.values.n0 / MAX_N) * 2.6,
        y: GRID.y + 0.18,
        r: 8,
        label: `N₀ = ${this.values.n0}`,
        color: '#22c55e'
      }
    ];
  }

  dragHandle(id, point) {
    if (id === 'halflife') {
      const frac = Math.max(0, Math.min(1, (point.y - 0.6) / 4.0));
      this.values.halfLife = Math.round((0.5 + frac * 9.5) * 10) / 10;
    } else if (id === 'count') {
      const frac = Math.max(0, Math.min(1, (point.x - GRID.x) / 2.6));
      this.values.n0 = Math.round((60 + frac * (MAX_N - 60)) / 20) * 20;
    } else {
      return false;
    }
    this.syncBodies();
    return true;
  }

  captureState() {
    return { seed: this.seed.slice() };
  }

  restoreState(state) {
    if (!state) return;
    this.seed = (state.seed || this.seed).slice(0, MAX_N);
  }
}

export default RadioactiveDecaySim;
