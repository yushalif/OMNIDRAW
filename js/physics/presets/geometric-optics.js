/**
 * Preset — Geometric Optics: Lenses & Mirrors
 * A thin converging/diverging lens (or a spherical mirror) forms a real or
 * virtual image. Principal rays, the thin-lens/mirror equation and the
 * magnification are drawn on the optical axis so students can see why the
 * image flips, shrinks or jumps to the same side as the object.
 *
 * All distances are schematic metres. The imaging maths is exact.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const RAY_TOP = 4.1;

function extendFrom(origin, dir, xLimit, yLimit = RAY_TOP) {
  const len = Math.hypot(dir.x, dir.y) || 1;
  const ux = dir.x / len;
  const uy = dir.y / len;
  let t = 42;
  if (Math.abs(ux) > 1e-6) {
    const tx = (xLimit - origin.x) / ux;
    if (tx > 0) t = Math.min(t, tx);
  }
  if (Math.abs(uy) > 1e-6) {
    const ty = ((uy > 0 ? yLimit : -yLimit) - origin.y) / uy;
    if (ty > 0) t = Math.min(t, ty);
  }
  return { x: origin.x + ux * t, y: origin.y + uy * t };
}

export class GeometricOpticsSim extends BaseSimulation {
  constructor() {
    super({
      id: 'geometric-optics',
      name: 'Geometric Optics: Lenses & Mirrors',
      category: 'Optics',
      blurb: 'Move the object and change the focal length to see real or virtual images and the principal rays.'
    });
    this.defineParams([
      { key: 'mode', label: 'Optical element', type: 'select', value: 'lens', options: [
        { value: 'lens', label: 'Thin lens' },
        { value: 'mirror', label: 'Spherical mirror' }
      ] },
      { key: 'f', label: 'Focal length f', min: -9, max: 9, step: 0.5, value: 6, unit: 'm' },
      { key: 'u', label: 'Object distance u', min: 2, max: 15, step: 0.25, value: 10, unit: 'm' },
      { key: 'h', label: 'Object height h', min: 0.6, max: 3, step: 0.1, value: 1.8, unit: 'm' }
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

  optics() {
    const f = this.values.f;
    const u = this.values.u;
    const h = this.values.h;
    const denom = u - f;
    const atInfinity = Math.abs(denom) < 1e-4;
    const v = atInfinity ? Infinity : (f * u) / denom;
    const m = atInfinity ? Infinity : -v / u;
    const imageHeight = atInfinity ? Infinity : m * h;
    const real = Number.isFinite(v) && v > 0;
    const imageX = Number.isFinite(v) ? (this.values.mode === 'lens' ? v : -v) : Infinity;
    return { f, u, h, v, m, imageHeight, imageX, atInfinity, real };
  }

  step(dt) {
    this.time += dt;
  }

  syncBodies() {
    this.bodies = [];
    const o = this.optics();
    const kind = o.atInfinity
      ? 'Image at infinity (parallel rays)'
      : `${o.real ? 'Real' : 'Virtual'}, ${o.m < 0 ? 'inverted' : 'upright'}`;

    this.metrics = {
      f: o.f,
      u: o.u,
      v: Number.isFinite(o.v) ? o.v : 0,
      m: Number.isFinite(o.m) ? o.m : 0,
      hi: Number.isFinite(o.imageHeight) ? o.imageHeight : 0
    };

    const vText = Number.isFinite(o.v) ? `${o.v.toFixed(2)} m` : '∞';
    const mText = Number.isFinite(o.m) ? `${o.m.toFixed(2)}×` : '—';
    this.telemetry = [
      { label: 'Element', value: this.values.mode === 'lens' ? 'Thin lens' : 'Mirror', unit: '' },
      { label: 'Focal length f', value: o.f.toFixed(2), unit: 'm', color: '#38bdf8' },
      { label: 'Object distance u', value: o.u.toFixed(2), unit: 'm', color: '#f59e0b' },
      { label: 'Image distance v', value: vText, unit: '', color: '#10b981' },
      { label: 'Magnification m', value: mText, unit: '', color: '#8b5cf6' },
      { label: 'Image height', value: Number.isFinite(o.imageHeight) ? o.imageHeight.toFixed(2) : '∞', unit: 'm' },
      { label: 'Image type', value: kind, unit: '', color: o.real ? '#22c55e' : '#f472b6' },
      { label: 'Equation', value: '1/f = 1/u + 1/v', unit: '' }
    ];
    this.plotSeries = [
      { key: 'v', label: 'image distance v (m)', color: '#10b981' },
      { key: 'm', label: 'magnification m', color: '#8b5cf6' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    const o = this.optics();
    const fAbs = Math.abs(o.f);
    let xMin = Math.min(-o.u, -fAbs);
    let xMax = Math.max(0, fAbs);
    if (Number.isFinite(o.imageX)) {
      xMin = Math.min(xMin, o.imageX);
      xMax = Math.max(xMax, o.imageX);
    }
    xMin -= 2.2;
    xMax += 2.6;
    const minW = 13;
    if (xMax - xMin < minW) {
      const pad = (minW - (xMax - xMin)) / 2;
      xMin -= pad;
      xMax += pad;
    }
    return { xMin, xMax, yMin: -4.6, yMax: 6.4 };
  }

  getFitArea() {
    return { live: true };
  }

  drawExtras(ctx, mapper, { palette }) {
    const o = this.optics();
    const lensMode = this.values.mode === 'lens';
    const view = this.getView();
    const axisL = mapper.toScreen(view.xMin + 0.2, 0);
    const axisR = mapper.toScreen(view.xMax - 0.2, 0);
    const elementTop = mapper.toScreen(0, 3.1);
    const elementBot = mapper.toScreen(0, -3.1);
    const limits = { left: view.xMin + 0.1, right: view.xMax - 0.1, top: 4.1, bottom: -4.1 };

    ctx.save();
    ctx.lineCap = 'round';

    // optical axis
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.42)' : 'rgba(100,116,139,0.35)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(axisL.x, axisL.y);
    ctx.lineTo(axisR.x, axisR.y);
    ctx.stroke();
    ctx.setLineDash([]);

    this.drawElement(ctx, mapper, palette, lensMode);
    this.drawFocalPoints(ctx, mapper, palette, o, lensMode);
    this.drawRays(ctx, mapper, palette, o, lensMode, limits);
    this.drawObjectAndImage(ctx, mapper, palette, o, lensMode);

    // element type label under the optic
    ctx.fillStyle = palette.ink;
    ctx.font = '800 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const typeLabel = lensMode
      ? (o.f >= 0 ? 'Converging lens' : 'Diverging lens')
      : (o.f >= 0 ? 'Concave mirror' : 'Convex mirror');
    ctx.fillText(typeLabel, elementTop.x, elementBot.y + 10);
    ctx.restore();
  }

  drawElement(ctx, mapper, palette, lensMode) {
    const top = mapper.toScreen(0, 3.0);
    const bot = mapper.toScreen(0, -3.0);
    const cx = top.x;
    const cy = (top.y + bot.y) / 2;
    const half = Math.abs(bot.y - top.y) / 2;
    const f = this.values.f;

    if (lensMode) {
      const bulge = Math.max(6, half * 0.13) * (f >= 0 ? 1 : -1);
      ctx.beginPath();
      ctx.moveTo(cx, top.y);
      ctx.quadraticCurveTo(cx + bulge, cy, cx, bot.y);
      ctx.quadraticCurveTo(cx - bulge, cy, cx, top.y);
      ctx.closePath();
      const grad = ctx.createLinearGradient(cx - Math.abs(bulge) - 4, 0, cx + Math.abs(bulge) + 4, 0);
      grad.addColorStop(0, 'rgba(56,189,248,0.20)');
      grad.addColorStop(0.5, 'rgba(125,211,252,0.34)');
      grad.addColorStop(1, 'rgba(56,189,248,0.20)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // optical centre tick
      ctx.strokeStyle = 'rgba(226,232,240,0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx + 5, cy);
      ctx.stroke();
    } else {
      // curved mirror, reflective face toward the object (left)
      const bow = Math.max(10, half * 0.28) * (f >= 0 ? 1 : -1);
      ctx.beginPath();
      ctx.moveTo(cx, top.y);
      ctx.quadraticCurveTo(cx - bow, cy, cx, bot.y);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.stroke();
      // silvered back
      ctx.beginPath();
      ctx.moveTo(cx + 4, top.y);
      ctx.quadraticCurveTo(cx - bow + 4, cy, cx + 4, bot.y);
      ctx.strokeStyle = 'rgba(148,163,184,0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // hatching behind the mirror
      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1.1;
      for (let y = top.y + 6; y < bot.y - 2; y += 11) {
        ctx.beginPath();
        ctx.moveTo(cx + 3, y);
        ctx.lineTo(cx + 11, y + 6);
        ctx.stroke();
      }
    }
  }

  drawFocalPoints(ctx, mapper, palette, o, lensMode) {
    const f = o.f;
    const points = lensMode
      ? [{ x: -f, label: 'F', color: '#f59e0b' }, { x: f, label: "F′", color: '#f59e0b' }]
      : [{ x: -f, label: 'F', color: '#f59e0b' }, { x: -2 * f, label: 'C', color: '#94a3b8' }];
    ctx.font = '800 12.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    points.forEach((p) => {
      if (!Number.isFinite(p.x) || Math.abs(p.x) > 15) return;
      const s = mapper.toScreen(p.x, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(p.label, s.x, s.y + 8);
    });
  }

  /** Draw one incident ray and its outgoing (or reflected) continuation. */
  drawRay(ctx, mapper, palette, from, bendPoint, dirIn, reflDir, virtualExtension, imageX, imageTip, color, limits) {
    const p0 = mapper.toScreen(from.x, from.y);
    const p1 = mapper.toScreen(bendPoint.x, bendPoint.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.9;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();

    // outgoing ray: always a real, solid ray
    const dirOut = reflDir || dirIn;
    const end = extendFrom(bendPoint, dirOut, reflDir ? limits.left : limits.right, limits.top);
    const p2 = mapper.toScreen(end.x, end.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.9;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    // dashed backward extension to a virtual image
    if (virtualExtension && Number.isFinite(imageX) && imageTip) {
      const t = mapper.toScreen(imageTip.x, imageTip.y);
      ctx.strokeStyle = 'rgba(244,114,182,0.55)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  drawRays(ctx, mapper, palette, o, lensMode, limits) {
    const u = o.u;
    const h = o.h;
    const tip = { x: -u, y: h };
    const color = palette.isDark ? 'rgba(253,224,71,0.92)' : 'rgba(217,119,6,0.92)';
    const imageTip = Number.isFinite(o.imageX) ? { x: o.imageX, y: o.imageHeight } : null;
    const outgoingPositive = lensMode; // lens rays leave to the right; mirror rays to the left

    if (o.atInfinity || !imageTip) {
      // object at the focal point: emergent rays are parallel to the axis
      const parallel = { x: outgoingPositive ? 1 : -1, y: 0 };
      this.drawRay(ctx, mapper, palette, tip, { x: 0, y: h }, parallel, parallel, false, Infinity, null, color, limits);
      const throughCentre = lensMode
        ? { x: o.u, y: -o.h }
        : { x: -o.u, y: -o.h };
      this.drawRay(ctx, mapper, palette, tip, { x: 0, y: 0 }, throughCentre, throughCentre, false, Infinity, null, color, limits);
      return;
    }

    const onOutgoing = outgoingPositive ? o.imageX > 0 : o.imageX < 0;
    const virtualExtension = !onOutgoing;

    // Ray 1 — parallel to axis, then through the focal point / image tip.
    let dir1 = { x: imageTip.x - 0, y: imageTip.y - h };
    if (!onOutgoing) dir1 = { x: -dir1.x, y: -dir1.y };
    this.drawRay(ctx, mapper, palette, tip, { x: 0, y: h }, dir1, dir1, virtualExtension, o.imageX, imageTip, color, limits);

    // Ray 2 — through the optical centre / vertex.
    if (lensMode) {
      const dir2 = { x: 1, y: -h / u };
      this.drawRay(ctx, mapper, palette, tip, { x: 0, y: 0 }, dir2, dir2, virtualExtension, o.imageX, imageTip, color, limits);
    } else {
      const refl = { x: -u, y: -h };
      this.drawRay(ctx, mapper, palette, tip, { x: 0, y: 0 }, refl, refl, virtualExtension, o.imageX, imageTip, color, limits);
    }

    // Ray 3 — through the near focal point, emerging parallel.
    const nearF = lensMode ? { x: -o.f, y: 0 } : { x: -o.f, y: 0 };
    if (Math.abs(-u - nearF.x) > 0.05) {
      const dirIn = { x: nearF.x + u, y: -h };
      const lensPoint = this.intersectWithElement(tip, dirIn);
      if (lensPoint && Math.abs(lensPoint.y) <= 3.0) {
        const dir3 = lensMode ? { x: 1, y: 0 } : { x: -1, y: 0 };
        this.drawRay(ctx, mapper, palette, tip, lensPoint, dir3, dir3, virtualExtension, o.imageX, imageTip, 'rgba(148,197,253,0.55)', limits);
      }
    }
  }

  intersectWithElement(from, dir) {
    const len = Math.hypot(dir.x, dir.y) || 1;
    const ux = dir.x / len;
    const uy = dir.y / len;
    if (Math.abs(ux) < 1e-6) return null;
    const t = (0 - from.x) / ux;
    if (t <= 0) return null;
    return { x: 0, y: from.y + uy * t };
  }

  drawObjectAndImage(ctx, mapper, palette, o, lensMode) {
    const u = o.u;
    const h = o.h;
    const base = mapper.toScreen(-u, 0);
    const tip = mapper.toScreen(-u, h);

    // object arrow
    ctx.strokeStyle = '#f59e0b';
    ctx.fillStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x - 5, tip.y + 11);
    ctx.lineTo(tip.x + 5, tip.y + 11);
    ctx.closePath();
    ctx.fill();
    ctx.font = '800 12.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Object', base.x, tip.y - 7);

    if (o.atInfinity || !Number.isFinite(o.imageX)) return;

    const ibase = mapper.toScreen(o.imageX, 0);
    const itip = mapper.toScreen(o.imageX, o.imageHeight);
    const imageColor = o.real ? '#22c55e' : '#f472b6';
    ctx.strokeStyle = imageColor;
    ctx.fillStyle = imageColor;
    ctx.lineWidth = 2.6;
    ctx.setLineDash(o.real ? [] : [6, 5]);
    ctx.beginPath();
    ctx.moveTo(ibase.x, ibase.y);
    ctx.lineTo(itip.x, itip.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrowhead points away from the axis in the sign of the image height
    const dir = Math.sign(o.imageHeight) || 1;
    ctx.beginPath();
    ctx.moveTo(itip.x, itip.y);
    ctx.lineTo(itip.x - 5, itip.y + 11 * dir);
    ctx.lineTo(itip.x + 5, itip.y + 11 * dir);
    ctx.closePath();
    ctx.fill();
    ctx.font = '800 12.5px Inter, sans-serif';
    ctx.textBaseline = dir > 0 ? 'bottom' : 'top';
    ctx.fillText(o.real ? 'Real image' : 'Virtual image', itip.x, itip.y - 8 * dir);
  }

  getHandles() {
    const o = this.optics();
    return [
      { id: 'object', x: -o.u, y: o.h, r: 9, label: 'object tip', color: '#f59e0b' },
      { id: 'focus', x: -o.f, y: 0, r: 8, label: 'focus / centre', color: '#38bdf8' }
    ];
  }

  dragHandle(id, point) {
    if (id === 'object') {
      this.values.u = Math.max(2, Math.min(15, Math.round(-point.x * 4) / 4));
      this.values.h = Math.max(0.6, Math.min(3, Math.round(point.y * 10) / 10));
      this.syncBodies();
      return true;
    }
    if (id === 'focus') {
      this.values.f = Math.max(-9, Math.min(9, Math.round(-point.x * 2) / 2));
      this.syncBodies();
      return true;
    }
    return false;
  }

  captureState() {
    return null;
  }

  restoreState() {}
}

export default GeometricOpticsSim;
