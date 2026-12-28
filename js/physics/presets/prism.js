/**
 * Preset — Prism & Dispersion
 * White light refracts twice through a triangular prism. Because the
 * refractive index depends on wavelength, each colour leaves at a slightly
 * different angle: the spectrum fans out on the screen.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const APEX = { x: 0, y: 2.2 };
const LEFT = { x: -1.55, y: -0.484 };
const RIGHT = { x: 1.55, y: -0.484 };
const APEX_ANGLE = 60; // equilateral prism, degrees
const ENTRY_T = 0.42;
const SCREEN_X = 5.5;
const BEAM_LENGTH = 6.0;

const MATERIALS = {
  crown: { label: 'Crown glass', A: 1.5046, B: 0.0055, color: '#7dd3fc' },
  flint: { label: 'Flint glass', A: 1.62, B: 0.014, color: '#c4b5fd' },
  diamond: { label: 'Diamond', A: 2.38, B: 0.03, color: '#e2e8f0' }
};

const SPECTRUM = [
  { nm: 405, color: '#8b5cf6' },
  { nm: 435, color: '#6366f1' },
  { nm: 470, color: '#3b82f6' },
  { nm: 505, color: '#06b6d4' },
  { nm: 545, color: '#22c55e' },
  { nm: 580, color: '#eab308' },
  { nm: 610, color: '#f97316' },
  { nm: 660, color: '#ef4444' }
];

const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a, s) => ({ x: a.x * s, y: a.y * s });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const norm = (a) => {
  const l = Math.hypot(a.x, a.y) || 1;
  return { x: a.x / l, y: a.y / l };
};

/** Snell refraction. `n` opposes the incoming direction (n·d < 0). */
function refract(d, n, eta) {
  const c = -dot(n, d);
  const k = 1 - eta * eta * (1 - c * c);
  if (k < 0) return null;
  return norm(add(mul(d, eta), mul(n, eta * c - Math.sqrt(k))));
}

/** Ray p + s·d against segment a→b. Returns { s, u } or null. */
function intersectRaySegment(p, d, a, b) {
  const e = sub(b, a);
  const den = cross(d, e);
  if (Math.abs(den) < 1e-8) return null;
  const ap = sub(a, p);
  return { s: cross(ap, e) / den, u: cross(ap, d) / den };
}

export class PrismSim extends BaseSimulation {
  constructor() {
    super({
      id: 'prism',
      name: 'Prism & Dispersion',
      category: 'Optics',
      blurb: 'A prism splits white light: each wavelength refracts by a different angle, painting a spectrum.'
    });
    this.defineParams([
      {
        key: 'material',
        label: 'Prism material',
        type: 'select',
        value: 'crown',
        options: Object.entries(MATERIALS).map(([value, m]) => ({ value, label: m.label }))
      },
      { key: 'incidence', label: 'Angle of incidence i₁', min: 35, max: 65, step: 1, value: 48, unit: '°' },
      { key: 'entry', label: 'Entry point along face', min: 0.2, max: 0.72, step: 0.01, value: ENTRY_T, unit: '' }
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
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  step(dt) {
    this.time += dt;
  }

  indexAt(nm) {
    const m = MATERIALS[this.values.material];
    const um = nm / 1000;
    return m.A + m.B / (um * um);
  }

  entryPoint(t = this.values.entry) {
    return {
      x: APEX.x + (LEFT.x - APEX.x) * t,
      y: APEX.y + (LEFT.y - APEX.y) * t
    };
  }

  trace() {
    const H = this.entryPoint();
    const nIn = norm({ x: LEFT.y - APEX.y, y: -(LEFT.x - APEX.x) }); // outward, up-left
    const d1 = { x: Math.cos(rad(-30 + this.values.incidence)), y: Math.sin(rad(-30 + this.values.incidence)) };
    const S = sub(H, mul(d1, BEAM_LENGTH));
    const faceDir = sub(RIGHT, APEX);
    const nRight = norm({ x: -faceDir.y, y: faceDir.x }); // outward, up-right
    const rays = SPECTRUM.map((entry) => {
      const n = this.indexAt(entry.nm);
      const t1 = refract(d1, nIn, 1 / n);
      if (!t1) return { ...entry, n, tir: true, dev: 0 };
      const hit = intersectRaySegment(H, t1, APEX, RIGHT);
      if (!hit || hit.s <= 0 || hit.u < 0 || hit.u > 1) return { ...entry, n, tir: true, dev: 0 };
      const E = add(H, mul(t1, hit.s));
      const t2 = refract(t1, mul(nRight, -1), n);
      if (!t2 || t2.x <= 0.02) return { ...entry, n, E, tir: true, dev: 0 };
      const sy = E.y + (t2.y * (SCREEN_X - E.x)) / t2.x;
      const dev = Math.abs(deg(Math.atan2(cross(d1, t2), dot(d1, t2))));
      return { ...entry, n, E, t1, t2, sy, dev, tir: false };
    });
    return { H, S, d1, rays };
  }

  syncBodies() {
    const { rays } = this.trace();
    const red = rays[rays.length - 1];
    const violet = rays[0];
    const nMean = this.indexAt(589);
    this.bodies = [];
    this.metrics = {
      nRed: red.n,
      nViolet: violet.n,
      devRed: red.dev,
      devViolet: violet.dev,
      spread: violet.dev - red.dev
    };
    this.telemetry = [
      { label: 'Refractive index n_red', value: red.n.toFixed(4), unit: '', color: '#ef4444' },
      { label: 'Refractive index n_violet', value: violet.n.toFixed(4), unit: '', color: '#8b5cf6' },
      { label: 'Deviation δ_red', value: red.dev.toFixed(2), unit: '°', color: '#ef4444' },
      { label: 'Deviation δ_violet', value: violet.dev.toFixed(2), unit: '°', color: '#8b5cf6' },
      { label: 'Angular spread', value: (violet.dev - red.dev).toFixed(2), unit: '°', color: '#f59e0b' },
      { label: 'Apex angle A', value: String(APEX_ANGLE), unit: '°' },
      { label: 'Critical angle', value: deg(Math.asin(Math.min(1, 1 / nMean))).toFixed(1), unit: '°' },
      { label: 'Material', value: MATERIALS[this.values.material].label, unit: '', color: MATERIALS[this.values.material].color }
    ];
    this.plotSeries = [
      { key: 'devRed', label: 'δ red (°)', color: '#ef4444' },
      { key: 'devViolet', label: 'δ violet (°)', color: '#8b5cf6' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    return { xMin: -7.6, xMax: 6.5, yMin: -3.4, yMax: 4.9 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const { H, S, d1, rays } = this.trace();
    const mat = MATERIALS[this.values.material];
    const A = mapper.toScreen(APEX.x, APEX.y);
    const B = mapper.toScreen(LEFT.x, LEFT.y);
    const C = mapper.toScreen(RIGHT.x, RIGHT.y);
    const Hs = mapper.toScreen(H.x, H.y);
    const Ss = mapper.toScreen(S.x, S.y);
    const screenTop = mapper.toScreen(SCREEN_X, 4.6);
    const screenBot = mapper.toScreen(SCREEN_X, -2.8);

    ctx.save();
    // screen
    ctx.fillStyle = palette.isDark ? 'rgba(30,41,59,0.5)' : 'rgba(226,232,240,0.7)';
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(screenTop.x - 5, screenTop.y, 10, screenBot.y - screenTop.y);
    ctx.fill();
    ctx.stroke();

    // prism body
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.lineTo(C.x, C.y);
    ctx.closePath();
    const grad = ctx.createLinearGradient(B.x, A.y, C.x, B.y);
    grad.addColorStop(0, 'rgba(125,211,252,0.18)');
    grad.addColorStop(1, 'rgba(196,181,253,0.14)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = mat.color;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // incident white beam
    ctx.strokeStyle = palette.isDark ? '#f8fafc' : '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(Ss.x, Ss.y);
    ctx.lineTo(Hs.x, Hs.y);
    ctx.stroke();
    // arrow on the beam
    const mid = { x: (Ss.x + Hs.x) / 2, y: (Ss.y + Hs.y) / 2 };
    const ang = Math.atan2(Hs.y - Ss.y, Hs.x - Ss.x);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.moveTo(mid.x + Math.cos(ang) * 8, mid.y + Math.sin(ang) * 8);
    ctx.lineTo(mid.x - Math.cos(ang - 0.5) * 8, mid.y - Math.sin(ang - 0.5) * 8);
    ctx.lineTo(mid.x - Math.cos(ang + 0.5) * 8, mid.y - Math.sin(ang + 0.5) * 8);
    ctx.closePath();
    ctx.fill();

    // lamp
    ctx.fillStyle = 'rgba(250,204,21,0.22)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Ss.x, Ss.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.muted;
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('white light', Ss.x, Ss.y - 18);

    // refracted fans
    rays.forEach((r) => {
      if (!r.E) return;
      const E = mapper.toScreen(r.E.x, r.E.y);
      if (!r.tir) {
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(Hs.x, Hs.y);
        ctx.lineTo(E.x, E.y);
        ctx.lineTo(screenTop.x - 5, mapper.toScreen(SCREEN_X, r.sy).y);
        ctx.stroke();
        // spectrum band on the screen
        const band = mapper.toScreen(SCREEN_X, r.sy);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(band.x - 5, band.y);
        ctx.lineTo(band.x + 5, band.y);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(239,68,68,0.6)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(Hs.x, Hs.y);
        ctx.lineTo(E.x, E.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    // entry / angle annotations
    const nrm = mapper.toScreen(H.x - 1.1, H.y + 0.62);
    ctx.strokeStyle = 'rgba(148,163,184,0.65)';
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Hs.x, Hs.y);
    ctx.lineTo(nrm.x, nrm.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${this.values.incidence}°`, Ss.x + 26, Ss.y - 6);
    ctx.fillStyle = mat.color;
    ctx.textAlign = 'center';
    ctx.fillText(mat.label, A.x, A.y - 14);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 11px Inter, sans-serif';
    ctx.fillText('60°', A.x, A.y + 20);

    // headline
    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('n(λ) falls with wavelength → violet bends most', mapper.toScreen(-7.5, 4.45).x, mapper.toScreen(0, 4.45).y);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(
      `i₁ = ${this.values.incidence}°   ·   n(660 nm) = ${this.indexAt(660).toFixed(3)}   ·   n(405 nm) = ${this.indexAt(405).toFixed(3)}`,
      mapper.toScreen(-7.5, 3.92).x,
      mapper.toScreen(0, 3.92).y
    );

    const d = d1;
    ctx.fillStyle = palette.muted;
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText(
      `beam direction ${deg(Math.atan2(d.y, d.x)).toFixed(0)}°  ·  screen at x = ${SCREEN_X} m`,
      mapper.toScreen(-7.5, -2.95).x,
      mapper.toScreen(0, -2.95).y
    );
    ctx.restore();
  }

  getHandles() {
    const { H, S } = this.trace();
    return [
      { id: 'angle', x: S.x, y: S.y, r: 10, label: 'rotate beam', color: '#facc15' },
      { id: 'entry', x: H.x, y: H.y, r: 8, label: 'entry point', color: '#f59e0b' }
    ];
  }

  dragHandle(id, point) {
    if (id === 'angle') {
      const H = this.entryPoint();
      const dx = H.x - point.x;
      const dy = H.y - point.y;
      if (Math.hypot(dx, dy) < 0.4) return true;
      const d = norm({ x: dx, y: dy });
      const nIn = norm({ x: LEFT.y - APEX.y, y: -(LEFT.x - APEX.x) });
      const inc = deg(Math.acos(Math.max(-1, Math.min(1, -dot(d, nIn)))));
      this.values.incidence = Math.round(Math.max(35, Math.min(65, inc)));
    } else if (id === 'entry') {
      const slope = sub(LEFT, APEX);
      const t = ((point.x - APEX.x) * slope.x + (point.y - APEX.y) * slope.y) / (slope.x ** 2 + slope.y ** 2);
      this.values.entry = Math.max(0.2, Math.min(0.72, t));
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

export default PrismSim;
