/**
 * Preset — Total Internal Reflection
 * A ray in a denser medium strikes a flat interface. Snell's law bends it away
 * from the normal; past the critical angle θc = sin⁻¹(n₂/n₁) the refracted ray
 * vanishes and all the light is reflected back inside. Fresnel reflectance is
 * shown so students can see the reflected beam brighten near θc.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const RAY_LEN = 6.2;

function screenAngle(dx, dy) {
  return Math.atan2(-dy, dx);
}

function drawArcBetween(ctx, center, radiusPx, a0, a1, color) {
  let delta = a1 - a0;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radiusPx, a0, a0 + delta, delta < 0);
  ctx.stroke();
  return { mid: a0 + delta / 2, delta };
}

function arrowHead(ctx, x, y, ang, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, size * 0.55);
  ctx.lineTo(-size, -size * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export class TotalInternalReflectionSim extends BaseSimulation {
  constructor() {
    super({
      id: 'total-internal-reflection',
      name: 'Total Internal Reflection',
      category: 'Optics',
      blurb: 'Increase the angle past the critical angle and the refracted ray disappears — all light reflects back inside.'
    });
    this.defineParams([
      { key: 'n1', label: 'Incident medium n₁', min: 1.0, max: 2.5, step: 0.01, value: 1.52, unit: '' },
      { key: 'n2', label: 'Outer medium n₂', min: 1.0, max: 2.5, step: 0.01, value: 1.0, unit: '' },
      { key: 'theta', label: 'Angle of incidence θ₁', min: 0, max: 89, step: 1, value: 35, unit: '°' }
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
    const n1 = this.values.n1;
    const n2 = this.values.n2;
    const theta1 = (this.values.theta * Math.PI) / 180;
    const canTIR = n1 > n2 + 1e-6;
    const critical = canTIR ? Math.asin(Math.min(1, n2 / n1)) : null;
    const tir = Boolean(canTIR && theta1 > critical + 1e-6);

    let theta2 = null;
    if (!tir) {
      const s = (n1 * Math.sin(theta1)) / Math.max(1e-6, n2);
      theta2 = Math.asin(Math.max(-1, Math.min(1, s)));
    }

    // Unpolarised Fresnel reflectance.
    let reflectance = 1;
    if (!tir && theta2 !== null) {
      const c1 = Math.cos(theta1);
      const c2 = Math.cos(theta2);
      const rs = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2);
      const rp = (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2);
      reflectance = (rs * rs + rp * rp) / 2;
    }

    return { n1, n2, theta1, theta2, critical, tir, reflectance, canTIR };
  }

  step(dt) {
    this.time += dt;
  }

  syncBodies() {
    this.bodies = [];
    const p = this.physics();
    this.metrics = {
      theta1: (p.theta1 * 180) / Math.PI,
      theta2: p.theta2 === null ? 90 : (p.theta2 * 180) / Math.PI,
      critical: p.critical === null ? 0 : (p.critical * 180) / Math.PI,
      reflectance: p.reflectance
    };
    const status = p.tir ? 'TIR' : 'Refraction';
    this.telemetry = [
      { label: 'Incident index n₁', value: p.n1.toFixed(2), unit: '', color: '#38bdf8' },
      { label: 'Outer index n₂', value: p.n2.toFixed(2), unit: '', color: '#a78bfa' },
      { label: 'Angle of incidence θ₁', value: ((p.theta1 * 180) / Math.PI).toFixed(1), unit: '°', color: '#f59e0b' },
      {
        label: 'Critical angle θc',
        value: p.critical === null ? 'none (n₁ ≤ n₂)' : ((p.critical * 180) / Math.PI).toFixed(1),
        unit: p.critical === null ? '' : '°',
        color: '#f472b6'
      },
      {
        label: 'Refracted angle θ₂',
        value: p.theta2 === null ? '—' : ((p.theta2 * 180) / Math.PI).toFixed(1),
        unit: p.theta2 === null ? '' : '°',
        color: '#22c55e'
      },
      { label: 'Reflectance R', value: (p.reflectance * 100).toFixed(0), unit: '%', color: '#ef4444' },
      { label: 'Status', value: status, unit: '', color: p.tir ? '#f472b6' : '#38bdf8' },
      { label: "Snell's law", value: 'n₁ sinθ₁ = n₂ sinθ₂', unit: '' }
    ];
    this.plotSeries = [
      { key: 'theta1', label: 'incidence angle θ₁ (°)', color: '#f59e0b' },
      { key: 'reflectance', label: 'reflectance R', color: '#ef4444' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -7.8, xMax: 7.8, yMin: -7.0, yMax: 7.0 };
  }

  getFitArea() {
    return { live: true };
  }

  drawExtras(ctx, mapper, { palette }) {
    const p = this.physics();
    const o = mapper.toScreen(0, 0);
    const left = mapper.toScreen(-7.4, 0);
    const right = mapper.toScreen(7.4, 0);
    const s = Math.sin(p.theta1);
    const c = Math.cos(p.theta1);

    ctx.save();
    ctx.lineCap = 'round';

    // ---- media ---------------------------------------------------------
    const upper = mapper.toScreen(0, 7.0).y;
    const lower = mapper.toScreen(0, -7.0).y;
    const gOuter = ctx.createLinearGradient(0, upper, 0, o.y);
    gOuter.addColorStop(0, `rgba(56,189,248,${0.02 + 0.05 * (2.5 - p.n2)})`);
    gOuter.addColorStop(1, 'rgba(56,189,248,0.02)');
    ctx.fillStyle = gOuter;
    ctx.fillRect(left.x, upper, right.x - left.x, o.y - upper);
    const gInner = ctx.createLinearGradient(0, o.y, 0, lower);
    gInner.addColorStop(0, 'rgba(129,140,248,0.04)');
    gInner.addColorStop(1, `rgba(129,140,248,${0.05 + 0.06 * (p.n1 - 1)})`);
    ctx.fillStyle = gInner;
    ctx.fillRect(left.x, o.y, right.x - left.x, lower - o.y);

    // framed block so the coloured media read as a finite glass slab
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.35)' : 'rgba(71,85,105,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const bx0 = mapper.toScreen(-7.4, 6.9);
    const bx1 = mapper.toScreen(7.4, -6.9);
    if (ctx.roundRect) ctx.roundRect(bx0.x, bx0.y, bx1.x - bx0.x, bx1.y - bx0.y, 10);
    else ctx.rect(bx0.x, bx0.y, bx1.x - bx0.x, bx1.y - bx0.y);
    ctx.stroke();

    // interface
    ctx.strokeStyle = palette.isDark ? '#e2e8f0' : '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();

    // normal
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(mapper.toScreen(0, 6.4).x, mapper.toScreen(0, 6.4).y);
    ctx.lineTo(mapper.toScreen(0, -6.4).x, mapper.toScreen(0, -6.4).y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('normal', mapper.toScreen(0, -6.15).x + 8, mapper.toScreen(0, -6.15).y);

    // medium labels
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 13px Inter, sans-serif';
    ctx.fillStyle = '#a78bfa';
    ctx.fillText(`n₂ = ${p.n2.toFixed(2)}`, mapper.toScreen(-7.2, 2.6).x, mapper.toScreen(0, 2.6).y);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`n₁ = ${p.n1.toFixed(2)}`, mapper.toScreen(-7.2, -2.6).x, mapper.toScreen(0, -2.6).y);

    // ---- incident ray --------------------------------------------------
    const inStart = mapper.toScreen(-RAY_LEN * s, -RAY_LEN * c);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(inStart.x, inStart.y);
    ctx.lineTo(o.x, o.y);
    ctx.stroke();
    arrowHead(ctx, (inStart.x + o.x) / 2, (inStart.y + o.y) / 2, Math.atan2(o.y - inStart.y, o.x - inStart.x), 9, '#fbbf24');

    // ---- reflected ray (always present) --------------------------------
    const reflEnd = mapper.toScreen(RAY_LEN * s, -RAY_LEN * c);
    ctx.strokeStyle = p.tir ? '#f472b6' : 'rgba(244,114,182,0.72)';
    ctx.lineWidth = p.tir ? 3.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(o.x, o.y);
    ctx.lineTo(reflEnd.x, reflEnd.y);
    ctx.stroke();
    arrowHead(ctx, (o.x + reflEnd.x) / 2, (o.y + reflEnd.y) / 2, Math.atan2(reflEnd.y - o.y, reflEnd.x - o.x), 8, p.tir ? '#f472b6' : 'rgba(244,114,182,0.72)');

    // ---- refracted ray (absent in TIR) ---------------------------------
    if (!p.tir && p.theta2 !== null) {
      const s2 = Math.sin(p.theta2);
      const c2 = Math.cos(p.theta2);
      const refrEnd = mapper.toScreen(RAY_LEN * s2, RAY_LEN * c2);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(o.x, o.y);
      ctx.lineTo(refrEnd.x, refrEnd.y);
      ctx.stroke();
      arrowHead(ctx, (o.x + refrEnd.x) / 2, (o.y + refrEnd.y) / 2, Math.atan2(refrEnd.y - o.y, refrEnd.x - o.x), 9, '#22c55e');
    }

    // ---- critical-angle direction --------------------------------------
    if (p.critical !== null) {
      const sc = Math.sin(p.critical);
      const cc = Math.cos(p.critical);
      const critEnd = mapper.toScreen(-RAY_LEN * sc * 0.92, -RAY_LEN * cc * 0.92);
      ctx.strokeStyle = 'rgba(244,114,182,0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(o.x, o.y);
      ctx.lineTo(critEnd.x, critEnd.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const lp = mapper.toScreen(-RAY_LEN * sc * 0.98 - 0.1, -RAY_LEN * cc * 0.98);
      ctx.fillStyle = '#f472b6';
      ctx.font = '800 12.5px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`θc = ${((p.critical * 180) / Math.PI).toFixed(1)}°`, lp.x, lp.y);
    }

    // ---- angle arcs and labels -----------------------------------------
    const rPx = 46;
    const down = Math.PI / 2;
    const inBack = screenAngle(-s, -c);
    drawArcBetween(ctx, o, rPx, down, inBack, '#fbbf24');
    const inMid = (down + inBack) / 2;
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 12.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `θ₁ = ${((p.theta1 * 180) / Math.PI).toFixed(0)}°`,
      o.x + Math.cos(inMid) * (rPx + 20),
      o.y + Math.sin(inMid) * (rPx + 20)
    );

    const reflAngle = screenAngle(s, -c);
    drawArcBetween(ctx, o, rPx, down, reflAngle, 'rgba(244,114,182,0.85)');
    if (!p.tir && p.theta2 !== null) {
      const s2 = Math.sin(p.theta2);
      const c2 = Math.cos(p.theta2);
      const up = -Math.PI / 2;
      const outAngle = screenAngle(s2, c2);
      drawArcBetween(ctx, o, rPx, up, outAngle, '#22c55e');
      const mid2 = (up + outAngle) / 2;
      ctx.fillStyle = '#22c55e';
      ctx.fillText(
        `θ₂ = ${((p.theta2 * 180) / Math.PI).toFixed(0)}°`,
        o.x + Math.cos(mid2) * (rPx + 20),
        o.y + Math.sin(mid2) * (rPx + 20)
      );
    }

    // ---- travelling photons --------------------------------------------
    const phase = (this.time * 0.55) % 1;
    for (let k = 0; k < 3; k += 1) {
      const t = (phase + k / 3) % 1;
      const ix = inStart.x + (o.x - inStart.x) * t;
      const iy = inStart.y + (o.y - inStart.y) * t;
      ctx.fillStyle = 'rgba(253,224,71,0.9)';
      ctx.beginPath();
      ctx.arc(ix, iy, 2.6, 0, Math.PI * 2);
      ctx.fill();

      const ox = o.x + (reflEnd.x - o.x) * t;
      const oy = o.y + (reflEnd.y - o.y) * t;
      ctx.fillStyle = p.tir ? 'rgba(244,114,182,0.95)' : 'rgba(244,114,182,0.55)';
      ctx.beginPath();
      ctx.arc(ox, oy, 2.4, 0, Math.PI * 2);
      ctx.fill();

      if (!p.tir && p.theta2 !== null) {
        const s2 = Math.sin(p.theta2);
        const c2 = Math.cos(p.theta2);
        const rx = o.x + (mapper.toScreen(RAY_LEN * s2, RAY_LEN * c2).x - o.x) * t;
        const ry = o.y + (mapper.toScreen(RAY_LEN * s2, RAY_LEN * c2).y - o.y) * t;
        ctx.fillStyle = 'rgba(34,197,94,0.85)';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ---- status plaque --------------------------------------------------
    const leftP = mapper.toScreen(-7.3, 6.35).x;
    const rightP = mapper.toScreen(-0.6, 0).x;
    const topP = mapper.toScreen(0, 6.35).y;
    const botP = mapper.toScreen(0, 3.75).y;
    ctx.fillStyle = palette.panel;
    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(leftP, topP, rightP - leftP, botP - topP, 8);
    else ctx.rect(leftP, topP, rightP - leftP, botP - topP);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = p.tir ? 'rgba(244,114,182,0.65)' : 'rgba(56,189,248,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = p.tir ? '#f472b6' : '#38bdf8';
    ctx.font = '800 13.5px Inter, sans-serif';
    ctx.fillText(p.tir ? 'TOTAL INTERNAL REFLECTION' : 'Refraction at the interface', leftP + 10, topP + 16);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12.5px Inter, sans-serif';
    ctx.fillText(
      p.tir ? 'θ₁ > θc — no light crosses into the outer medium' : 'Part of the light reflects, part refracts',
      leftP + 10,
      topP + 36
    );
    ctx.fillStyle = palette.ink;
    ctx.font = '800 12.5px Inter, sans-serif';
    ctx.fillText(
      `R = ${(p.reflectance * 100).toFixed(0)} % reflected`,
      leftP + 10,
      topP + 58
    );
    ctx.restore();
  }

  getHandles() {
    const p = this.physics();
    const s = Math.sin(p.theta1);
    const c = Math.cos(p.theta1);
    return [{
      id: 'ray',
      x: -RAY_LEN * s,
      y: -RAY_LEN * c,
      r: 10,
      label: 'incident ray',
      color: '#fbbf24'
    }];
  }

  dragHandle(id, point) {
    if (id !== 'ray') return false;
    const deg = (Math.atan2(-point.x, -point.y) * 180) / Math.PI;
    this.values.theta = Math.max(0, Math.min(89, Math.round(Math.abs(deg))));
    this.syncBodies();
    return true;
  }

  captureState() {
    return null;
  }

  restoreState() {}
}

export default TotalInternalReflectionSim;
