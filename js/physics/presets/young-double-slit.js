/**
 * Preset — Young's Double Slit
 * Coherent light passes through two narrow slits and forms an interference
 * pattern on a screen. Bright fringes occur where the path difference is a
 * whole number of wavelengths: Δy = λL / d.
 *
 * The top view (laser → slits → screen) and the live fringe pattern are drawn
 * side by side, with physical values in nm / mm / m and millimetre spacing.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const SLIT_X = -2;
const SCREEN_X = 7;
const SCREEN_W = 1.0;
const SCREEN_WORLD_HALF = 4.0;
const PHYS_SCREEN_HALF = 0.02; // 2 cm above/below the centre of the screen
const RAY_LIMIT = 6;

function wavelengthToRgb(nm) {
  let r = 0;
  let g = 0;
  let b = 0;
  const n = Math.max(380, Math.min(780, nm));
  if (n < 440) {
    r = -(n - 440) / 60;
    b = 1;
  } else if (n < 490) {
    g = (n - 440) / 50;
    b = 1;
  } else if (n < 510) {
    g = 1;
    b = -(n - 510) / 20;
  } else if (n < 580) {
    r = (n - 510) / 70;
    g = 1;
  } else if (n < 645) {
    r = 1;
    g = -(n - 645) / 65;
  } else {
    r = 1;
  }
  const gamma = 0.85;
  return {
    r: Math.round(255 * Math.pow(Math.max(0, Math.min(1, r)), gamma)),
    g: Math.round(255 * Math.pow(Math.max(0, Math.min(1, g)), gamma)),
    b: Math.round(255 * Math.pow(Math.max(0, Math.min(1, b)), gamma))
  };
}

export class YoungDoubleSlitSim extends BaseSimulation {
  constructor() {
    super({
      id: 'young-double-slit',
      name: "Young's Double Slit",
      category: 'Optics',
      blurb: 'Two slits create alternating bright and dark fringes — change λ, d or L and watch the spacing Δy = λL/d.'
    });
    this.defineParams([
      { key: 'aperture', label: 'Aperture', type: 'select', value: 'double', options: [
        { value: 'double', label: 'Double slit' },
        { value: 'grating', label: 'Diffraction grating' }
      ] },
      { key: 'lambda', label: 'Wavelength λ', min: 400, max: 700, step: 5, value: 550, unit: 'nm' },
      { key: 'd', label: 'Slit separation d', min: 0.1, max: 1.0, step: 0.01, value: 0.25, unit: 'mm' },
      { key: 'lines', label: 'Grating lines', min: 50, max: 600, step: 5, value: 300, unit: 'lines/mm' },
      { key: 'L', label: 'Screen distance L', min: 0.5, max: 3.0, step: 0.05, value: 1.2, unit: 'm' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: false,
      ghosts: false,
      velocity: false,
      acceleration: false,
      netForce: false,
      forces: false,
      decomposition: false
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

  physics() {
    const lambdaNm = this.values.lambda;
    const lambdaM = lambdaNm * 1e-9;
    const grating = this.values.aperture === 'grating';
    // A grating's line spacing is 1/N; a double slit uses the dialled d.
    const dM = grating ? 1e-3 / this.values.lines : this.values.d * 1e-3;
    const L = this.values.L;
    const fringeM = (lambdaM * L) / dM;
    const sin1 = Math.min(1, lambdaM / dM);
    const theta1 = Math.asin(sin1);
    // On the screen, a principal maximum sits at y = L·tanθ (not the
    // paraxial λL/d limit), so high orders stay honest at wide angles.
    const fringeScreenM = L * Math.tan(theta1);
    // A diffraction grating spreads orders far wider than a double slit, so
    // the schematic screen zooms out until at least the first order fits.
    const physHalf = grating ? Math.max(0.02, Math.min(0.7, 1.35 * fringeScreenM)) : PHYS_SCREEN_HALF;
    const worldPerMetre = SCREEN_WORLD_HALF / physHalf;
    const spacingWorld = fringeScreenM * worldPerMetre;
    const dWorld = 0.55 + ((this.values.d - 0.1) / 0.9) * 1.55;
    const maxOrder = Math.floor(1 / Math.max(1e-9, sin1));
    return { lambdaNm, lambdaM, dM, L, fringeM, fringeScreenM, spacingWorld, theta1, dWorld, grating, maxOrder, physHalf, worldPerMetre };
  }

  step(dt) {
    this.time += dt;
  }

  syncBodies() {
    this.bodies = [];
    const p = this.physics();
    const color = wavelengthToRgb(p.lambdaNm);
    const visibleOrders = Math.floor(SCREEN_WORLD_HALF / Math.max(1e-6, p.spacingWorld));
    const orderCount = Math.min(p.maxOrder, visibleOrders);
    this.metrics = {
      lambda: p.lambdaNm,
      d: p.grating ? p.dM * 1e6 : this.values.d,
      lines: this.values.lines,
      L: p.L,
      spacing: p.fringeScreenM * 1000,
      theta: (p.theta1 * 180) / Math.PI
    };
    this.telemetry = [
      { label: 'Wavelength λ', value: p.lambdaNm.toFixed(0), unit: 'nm', color: `rgb(${color.r},${color.g},${color.b})` },
      p.grating
        ? { label: 'Grating density N', value: this.values.lines.toFixed(0), unit: 'lines/mm', color: '#38bdf8' }
        : { label: 'Slit separation d', value: this.values.d.toFixed(2), unit: 'mm', color: '#38bdf8' },
      { label: 'Screen distance L', value: p.L.toFixed(2), unit: 'm', color: '#0ea5e9' },
      { label: 'Fringe spacing Δy', value: (p.fringeScreenM * 1000).toFixed(2), unit: 'mm', color: '#22c55e' },
      { label: 'Angle to 1st order', value: ((p.theta1 * 180) / Math.PI).toFixed(2), unit: '°' },
      { label: 'Line spacing d', value: (p.dM * 1e6).toFixed(2), unit: 'µm' },
      { label: 'Visible orders (each side)', value: String(orderCount), unit: '' },
      { label: 'Condition', value: 'd sinθ = mλ', unit: '', color: '#8b5cf6' }
    ];
    this.plotSeries = [
      { key: 'spacing', label: 'fringe spacing (mm)', color: '#22c55e' },
      { key: 'theta', label: 'first-order angle (°)', color: '#38bdf8' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -11, xMax: 10, yMin: -6.2, yMax: 6.4 };
  }

  getFitArea() {
    return { live: true };
  }

  drawExtras(ctx, mapper, { palette }) {
    const p = this.physics();
    const color = wavelengthToRgb(p.lambdaNm);
    const rgb = `${color.r},${color.g},${color.b}`;
    const screenTop = mapper.toScreen(SCREEN_X, SCREEN_WORLD_HALF);
    const screenBot = mapper.toScreen(SCREEN_X, -SCREEN_WORLD_HALF);
    const screenRight = mapper.toScreen(SCREEN_X + SCREEN_W, 0);

    ctx.save();
    ctx.lineCap = 'round';

    // ---- optical bench -------------------------------------------------
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.32)' : 'rgba(100,116,139,0.28)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.moveTo(mapper.toScreen(-10.5, 0).x, mapper.toScreen(0, 0).y);
    ctx.lineTo(mapper.toScreen(SCREEN_X, 0).x, mapper.toScreen(0, 0).y);
    ctx.stroke();
    ctx.setLineDash([]);

    // ---- laser ----------------------------------------------------------
    const laser = mapper.toScreen(-9.6, 0);
    ctx.fillStyle = palette.isDark ? '#1e293b' : '#334155';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(laser.x - 26, laser.y - 13, 52, 26, 6);
    else ctx.rect(laser.x - 26, laser.y - 13, 52, 26);
    ctx.fill();
    ctx.fillStyle = `rgba(${rgb},0.95)`;
    ctx.beginPath();
    ctx.arc(laser.x + 24, laser.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${rgb},0.45)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(laser.x + 16, laser.y);
    ctx.lineTo(mapper.toScreen(SLIT_X, 0).x, laser.y);
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = '800 12.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('laser', laser.x, laser.y + 17);

    // ---- barrier: two slits or a multi-line grating ---------------------
    const barrierX = mapper.toScreen(SLIT_X, 0).x;
    const gap = p.dWorld / 2;
    const wallTop = mapper.toScreen(0, SCREEN_WORLD_HALF + 0.4).y;
    const wallBot = mapper.toScreen(0, -SCREEN_WORLD_HALF - 0.4).y;
    ctx.strokeStyle = palette.isDark ? '#cbd5e1' : '#334155';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'butt';
    if (p.grating) {
      // Many fine lines: dashes along the barrier read as a grating.
      ctx.setLineDash([4, 3.4]);
      ctx.beginPath();
      ctx.moveTo(barrierX, wallTop);
      ctx.lineTo(barrierX, wallBot);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const gTop1 = mapper.toScreen(0, gap + 0.18).y;
      const gBot1 = mapper.toScreen(0, gap - 0.18).y;
      const gTop2 = mapper.toScreen(0, -gap + 0.18).y;
      const gBot2 = mapper.toScreen(0, -gap - 0.18).y;
      [[wallTop, gTop1], [gBot1, gTop2], [gBot2, wallBot]].forEach(([y0, y1]) => {
        if (y1 <= y0) return;
        ctx.beginPath();
        ctx.moveTo(barrierX, y0);
        ctx.lineTo(barrierX, y1);
        ctx.stroke();
      });
    }
    ctx.lineCap = 'round';
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(p.grating ? `grating · ${this.values.lines} lines/mm` : 'double slit', barrierX, wallBot + 8);

    // ---- expanding circular wavefronts ---------------------------------
    const wave = Math.max(0.5, p.spacingWorld * 0.9);
    const baseR = (this.time * 0.75) % wave;
    const sources = p.grating ? [0] : [-gap, gap];
    sources.forEach((sy) => {
      const c = mapper.toScreen(SLIT_X, sy);
      for (let k = 0; k < 5; k += 1) {
        const rWorld = baseR + k * wave;
        const r = rWorld * (screenRight.x - barrierX) / (SCREEN_X - SLIT_X);
        if (r < 2) continue;
        ctx.strokeStyle = `rgba(${rgb},${Math.max(0.04, 0.2 - k * 0.032)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(c.x, c.y, r, -Math.PI / 3.2, Math.PI / 3.2);
        ctx.stroke();
      }
    });

    // ---- rays to the bright fringes ------------------------------------
    const maxOrder = Math.min(RAY_LIMIT, Math.max(0, Math.floor(SCREEN_WORLD_HALF / Math.max(1e-6, p.spacingWorld))));
    const sL = mapper.toScreen(SLIT_X, gap);
    const sU = mapper.toScreen(SLIT_X, -gap);
    const sC = mapper.toScreen(SLIT_X, 0);
    const screenLineX = mapper.toScreen(SCREEN_X, 0).x;
    for (let m = -maxOrder; m <= maxOrder; m += 1) {
      const theta = Math.asin(Math.min(1, (m * p.lambdaM) / p.dM));
      const yWorld = p.L * Math.tan(theta) * p.worldPerMetre;
      const y = mapper.toScreen(0, yWorld).y;
      const alpha = m === 0 ? 0.7 : 0.22;
      ctx.strokeStyle = `rgba(${rgb},${alpha})`;
      ctx.lineWidth = m === 0 ? 1.8 : 1.1;
      ctx.beginPath();
      if (p.grating) {
        ctx.moveTo(sC.x, sC.y);
        ctx.lineTo(screenLineX, y);
      } else {
        ctx.moveTo(sL.x, sL.y);
        ctx.lineTo(screenLineX, y);
        ctx.moveTo(sU.x, sU.y);
        ctx.lineTo(screenLineX, y);
      }
      ctx.stroke();
    }

    // ---- screen panel and live intensity pattern -----------------------
    ctx.fillStyle = 'rgba(2,6,23,0.94)';
    ctx.fillRect(screenTop.x, screenTop.y, screenRight.x - screenTop.x, screenBot.y - screenTop.y);
    ctx.strokeStyle = palette.isDark ? 'rgba(226,232,240,0.6)' : 'rgba(15,23,42,0.6)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(screenTop.x, screenTop.y, screenRight.x - screenTop.x, screenBot.y - screenTop.y);

    const rows = 220;
    const rowH = (screenBot.y - screenTop.y) / rows;
    const gratingN = Math.max(8, Math.min(40, Math.round(this.values.lines / 12)));
    for (let i = 0; i < rows; i += 1) {
      const py = screenTop.y + (i + 0.5) * rowH;
      const worldY = SCREEN_WORLD_HALF - ((i + 0.5) / rows) * (2 * SCREEN_WORLD_HALF);
      const physY = worldY / p.worldPerMetre;
      const theta = Math.atan(physY / p.L);
      const delta = (Math.PI * p.dM * Math.sin(theta)) / p.lambdaM;
      let I;
      if (p.grating) {
        // N-slit interference: sharp principal maxima, single-slit envelope.
        const den = gratingN * Math.sin(delta);
        const interference = Math.abs(den) < 1e-9 ? 1 : (Math.sin(gratingN * delta) / den) ** 2;
        const beta = delta * 0.22;
        const envelope = Math.abs(beta) < 1e-9 ? 1 : (Math.sin(beta) / beta) ** 2;
        I = interference * envelope;
      } else {
        I = Math.cos(delta) ** 2;
      }
      if (I < 0.015) continue;
      ctx.fillStyle = `rgba(${rgb},${0.10 + 0.9 * I})`;
      ctx.fillRect(screenTop.x + 1, py - rowH / 2, screenRight.x - screenTop.x - 2, rowH + 0.6);
    }

    // central maximum marker
    const cy = mapper.toScreen(0, 0).y;
    const cm = mapper.toScreen(0, p.spacingWorld).y;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(screenTop.x, cy);
    ctx.lineTo(screenRight.x + 6, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // fringe-spacing dimension (drawn right of the screen, clear of the HUD)
    ctx.strokeStyle = 'rgba(226,232,240,0.75)';
    ctx.lineWidth = 1;
    const dimX = screenRight.x + 14;
    ctx.beginPath();
    ctx.moveTo(dimX, cy);
    ctx.lineTo(dimX, cm);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dimX - 4, cy);
    ctx.lineTo(dimX + 4, cy);
    ctx.moveTo(dimX - 4, cm);
    ctx.lineTo(dimX + 4, cm);
    ctx.stroke();

    // ---- labels ---------------------------------------------------------
    ctx.fillStyle = '#22c55e';
    ctx.font = '800 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Δy = ${(p.fringeM * 1000).toFixed(2)} mm`, (screenTop.x + screenRight.x) / 2, screenTop.y - 9);
    ctx.fillStyle = palette.ink;
    ctx.font = '800 12.5px Inter, sans-serif';
    ctx.fillText('screen', (screenTop.x + screenRight.x) / 2, screenTop.y - 27);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(`${(2 * p.physHalf * 100).toFixed(0)} cm view`, (screenTop.x + screenRight.x) / 2, screenBot.y + 9);

    ctx.fillStyle = palette.ink;
    ctx.font = '800 13px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('top view', mapper.toScreen(-10.5, 4.2).x, mapper.toScreen(0, 4.2).y);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12.5px Inter, sans-serif';
    ctx.fillText('bright where path difference = mλ  ·  dark where it is (m + ½)λ', mapper.toScreen(-10.5, 5.2).x, mapper.toScreen(0, 5.2).y);

    // ---- information plaque --------------------------------------------
    const left = mapper.toScreen(-10.5, 3.15).x;
    const right = mapper.toScreen(-4.0, 0).x;
    const top = mapper.toScreen(0, 3.15).y;
    const bot = mapper.toScreen(0, 1.55).y;
    ctx.fillStyle = palette.panel;
    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(left, top, right - left, bot - top, 8);
    else ctx.rect(left, top, right - left, bot - top);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = `rgba(${rgb},0.45)`;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.ink;
    ctx.font = '800 13px Inter, sans-serif';
    ctx.fillText(`Δy = λL / d = ${(p.fringeM * 1000).toFixed(2)} mm`, left + 10, top + 15);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12.5px Inter, sans-serif';
    ctx.fillText(
      p.grating
        ? `N = ${this.values.lines.toFixed(0)} lines/mm  ·  d = ${(p.dM * 1e6).toFixed(2)} µm  ·  L = ${p.L.toFixed(2)} m`
        : `λ = ${p.lambdaNm.toFixed(0)} nm  ·  d = ${this.values.d.toFixed(2)} mm  ·  L = ${p.L.toFixed(2)} m`,
      left + 10,
      top + 33
    );
    ctx.restore();
  }

  getHandles() {
    const p = this.physics();
    if (p.grating) {
      return [{
        id: 'grating',
        x: SLIT_X,
        y: -2.0 + ((this.values.lines - 50) / 550) * 4.0,
        r: 10,
        label: 'lines/mm',
        color: '#38bdf8'
      }];
    }
    return [{
      id: 'slits',
      x: SLIT_X,
      y: p.dWorld / 2,
      r: 10,
      label: 'slit separation d',
      color: '#38bdf8'
    }];
  }

  dragHandle(id, point) {
    if (id === 'grating') {
      const frac = Math.max(0, Math.min(1, (point.y + 2.0) / 4.0));
      this.values.lines = Math.round((50 + frac * 550) / 5) * 5;
      this.syncBodies();
      return true;
    }
    if (id !== 'slits') return false;
    const dWorld = Math.max(0.55, Math.min(2.1, Math.abs(point.y) * 2));
    this.values.d = Math.round((0.1 + ((dWorld - 0.55) / 1.55) * 0.9) * 100) / 100;
    this.syncBodies();
    return true;
  }

  captureState() {
    return null;
  }

  restoreState() {}
}

export default YoungDoubleSlitSim;
