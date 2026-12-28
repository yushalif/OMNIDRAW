/**
 * Preset — Pascal's Law: Hydraulic Press
 * Pressure applied to a confined fluid is transmitted undiminished. A small
 * force on a small piston produces a large force on a large piston — the
 * hydraulic jack / car brake in action. Volume is conserved: A₁d₁ = A₂d₂.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const G = 9.81;

export class PascalHydraulicsSim extends BaseSimulation {
  constructor() {
    super({
      id: 'pascal-hydraulics',
      name: "Pascal's Law: Hydraulic Press",
      category: 'Mechanics',
      blurb: 'Small force, small piston, big force — pressure is transmitted unchanged through the fluid.'
    });
    this.defineParams([
      { key: 'A1', label: 'Small piston area A₁', min: 2, max: 30, step: 1, value: 8, unit: 'cm²' },
      { key: 'A2', label: 'Large piston area A₂', min: 20, max: 200, step: 5, value: 120, unit: 'cm²' },
      { key: 'F1', label: 'Effort on small piston', min: 10, max: 600, step: 10, value: 420, unit: 'N' },
      { key: 'load', label: 'Load mass', min: 20, max: 2000, step: 20, value: 600, unit: 'kg' },
      { key: 'speed', label: 'Pump rate', min: 0, max: 1, step: 0.05, value: 0.4, unit: '' }
    ]);
    this.overlays = { ...this.overlays, velocity: true, acceleration: false, netForce: true, forces: true, trail: false, ghosts: false };
    this.vectorScale = { v: 0.2, a: 0.05, F: 0.00025 };
    this.trackedIds = ['load'];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.s1 = 0; // small piston travel down, metres
    this.s2 = 0; // large piston travel up, metres
    this.flow = 0;
    this.pumping = true;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  areaA1() {
    return this.values.A1 * 1e-4;
  }

  areaA2() {
    return this.values.A2 * 1e-4;
  }

  pressure() {
    return this.values.F1 / this.areaA1();
  }

  outputForce() {
    return this.pressure() * this.areaA2();
  }

  maxLift() {
    return 0.35 * (this.areaA1() / this.areaA2()) * 40; // display metres
  }

  step(dt) {
    this.time += dt;
    const canLift = this.outputForce() >= this.values.load * G;
    const travelMax = 0.5; // small piston can travel 0.5 display metres
    if (this.values.speed > 0 && canLift) {
      const v1 = this.values.speed * 0.14;
      const ds1 = v1 * dt;
      const ds2 = (ds1 * this.areaA1()) / this.areaA2();
      this.s1 = Math.min(travelMax, this.s1 + ds1);
      this.s2 = Math.min(0.5, this.s2 + ds2 * 12); // exaggerate for visibility
      this.flow = v1;
      if (this.s1 >= travelMax) this.pumping = false;
    } else {
      this.flow = 0;
    }
    this.syncBodies();
  }

  syncBodies() {
    const p = this.pressure();
    const F2 = this.outputForce();
    const loadW = this.values.load * G;
    const d2 = (this.s1 * this.areaA1()) / this.areaA2();
    const ma = this.areaA2() / this.areaA1();
    const lifted = this.s2 > 0.001;

    this.bodies = [
      {
        id: 'load',
        shape: 'rect',
        x: 2.4,
        y: 2.0 + this.s2,
        w: 2.6,
        h: 1.4,
        color: '#f59e0b',
        label: `${this.values.load} kg`,
        vel: { x: 0, y: this.flow > 0 ? this.flow * 0.06 : 0 },
        acc: { x: 0, y: 0 },
        netForce: { x: 0, y: F2 - loadW },
        forces: {
          output: { x: 0, y: F2 },
          gravity: { x: 0, y: -loadW }
        }
      }
    ];

    this.metrics = {
      p: p / 1000,
      F2,
      ma,
      s1: this.s1,
      s2: this.s2,
      lift: lifted ? this.s2 : 0,
      loadW
    };
    this.telemetry = [
      { label: 'Pressure in fluid', value: (p / 1000).toFixed(1), unit: 'kPa', color: '#8b5cf6' },
      { label: 'Output force F₂', value: F2.toFixed(0), unit: 'N', color: '#10b981' },
      { label: 'Mechanical advantage', value: ma.toFixed(1), unit: '×', color: '#22d3ee' },
      { label: 'Load weight', value: loadW.toFixed(0), unit: 'N', color: '#ef4444' },
      { label: 'Small piston travel', value: (this.s1 * 100).toFixed(1), unit: 'cm eq.' },
      { label: 'Large piston travel', value: (d2 * 100).toFixed(2), unit: 'cm eq.' },
      { label: 'Volume ratio A₁/A₂', value: (this.areaA1() / this.areaA2()).toFixed(3), unit: '' },
      { label: 'Lifting', value: F2 >= loadW ? (this.s1 >= 0.5 ? 'at full stroke' : 'yes') : 'no — force too small', unit: '', color: F2 >= loadW ? '#10b981' : '#ef4444' }
    ];
    this.plotSeries = [
      { key: 'F2', label: 'output force (N)', color: '#10b981' },
      { key: 'p', label: 'pressure (kPa)', color: '#8b5cf6' }
    ];
  }

  isFinished() {
    return false;
  }

  getView() {
    return { xMin: -5.4, xMax: 5.6, yMin: -2.2, yMax: 7.4 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const leftX = -3.0;
    const rightX = 2.4;
    const baseY = -0.7;
    const smallTopY = 4.2;
    const largeTopY = 3.6;
    const smallR = 0.42;
    const largeR = 1.25;

    const p = this.pressure();
    const F2 = this.outputForce();
    const loadW = this.values.load * G;
    const canLift = F2 >= loadW;

    const baseL = mapper.toScreen(leftX - smallR, baseY);
    const baseR = mapper.toScreen(rightX + largeR, baseY);
    const smallWallL = mapper.toScreen(leftX - smallR, smallTopY);
    const smallWallR = mapper.toScreen(leftX + smallR, smallTopY);
    const largeWallL = mapper.toScreen(rightX - largeR, largeTopY);
    const largeWallR = mapper.toScreen(rightX + largeR, largeTopY);

    ctx.save();
    // fluid body: small column, connecting pipe, large column
    const fluidTopSmall = mapper.toScreen(leftX, 3.3 - this.s1).y;
    const fluidTopLarge = mapper.toScreen(rightX, 1.5 + this.s2).y;
    const floorY = mapper.toScreen(0, baseY).y;

    // connecting pipe
    ctx.fillStyle = 'rgba(56,189,248,0.30)';
    const pipeTop = mapper.toScreen(0, -0.35).y;
    ctx.fillRect(mapper.toScreen(leftX, 0).x, pipeTop, mapper.toScreen(rightX, 0).x - mapper.toScreen(leftX, 0).x, floorY - pipeTop);

    // small fluid column
    ctx.fillRect(mapper.toScreen(leftX - smallR, 0).x, fluidTopSmall, mapper.toScreen(leftX + smallR, 0).x - mapper.toScreen(leftX - smallR, 0).x, floorY - fluidTopSmall);
    // large fluid column
    ctx.fillRect(mapper.toScreen(rightX - largeR, 0).x, fluidTopLarge, mapper.toScreen(rightX + largeR, 0).x - mapper.toScreen(rightX - largeR, 0).x, floorY - fluidTopLarge);

    // cylinder walls
    ctx.strokeStyle = palette.isDark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(smallWallL.x, smallWallL.y);
    ctx.lineTo(smallWallL.x, floorY);
    ctx.lineTo(mapper.toScreen(leftX + smallR, 0).x, floorY);
    ctx.lineTo(smallWallR.x, smallWallR.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(largeWallL.x, largeWallL.y);
    ctx.lineTo(largeWallL.x, floorY);
    ctx.lineTo(mapper.toScreen(rightX + largeR, 0).x, floorY);
    ctx.lineTo(largeWallR.x, largeWallR.y);
    ctx.stroke();

    // small piston
    const spY = mapper.toScreen(0, 3.3 - this.s1).y;
    const spL = mapper.toScreen(leftX - smallR, 0).x;
    const spR = mapper.toScreen(leftX + smallR, 0).x;
    ctx.fillStyle = palette.isDark ? '#64748b' : '#cbd5e1';
    ctx.strokeStyle = palette.isDark ? '#e2e8f0' : '#334155';
    ctx.lineWidth = 2;
    ctx.fillRect(spL, spY - 12, spR - spL, 14);
    ctx.strokeRect(spL, spY - 12, spR - spL, 14);
    // effort arrow
    const effortTop = mapper.toScreen(0, 5.5).y;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mapper.toScreen(leftX, 0).x, effortTop + 20);
    ctx.lineTo(mapper.toScreen(leftX, 0).x, spY - 18);
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(mapper.toScreen(leftX, 0).x, spY - 16);
    ctx.lineTo(mapper.toScreen(leftX, 0).x - 8, spY - 30);
    ctx.lineTo(mapper.toScreen(leftX, 0).x + 8, spY - 30);
    ctx.closePath();
    ctx.fill();
    ctx.font = '800 14px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`F₁ = ${this.values.F1.toFixed(0)} N`, mapper.toScreen(leftX, 0).x + 16, effortTop + 12);

    // large piston
    const lpY = mapper.toScreen(0, 1.5 + this.s2).y;
    const lpL = mapper.toScreen(rightX - largeR, 0).x;
    const lpR = mapper.toScreen(rightX + largeR, 0).x;
    ctx.fillStyle = palette.isDark ? '#64748b' : '#cbd5e1';
    ctx.strokeStyle = palette.isDark ? '#e2e8f0' : '#334155';
    ctx.lineWidth = 2;
    ctx.fillRect(lpL, lpY - 12, lpR - lpL, 14);
    ctx.strokeRect(lpL, lpY - 12, lpR - lpL, 14);

    // load outline (box is drawn by renderer; add lift arrow)
    const loadBase = mapper.toScreen(rightX, 2.0 + this.s2 - 0.7).y;
    if (canLift) {
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lpR + 20, loadBase);
      ctx.lineTo(lpR + 20, loadBase - 40);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lpR + 20, loadBase - 46);
      ctx.lineTo(lpR + 12, loadBase - 30);
      ctx.lineTo(lpR + 28, loadBase - 30);
      ctx.closePath();
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.font = '800 13px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`F₂ = ${F2.toFixed(0)} N`, lpR + 12, loadBase - 58);
    }

    // pressure annotation
    const badgeX = mapper.toScreen(-5.35, 7.25);
    ctx.fillStyle = palette.panel;
    ctx.strokeStyle = 'rgba(139,92,246,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(badgeX.x, badgeX.y, 214, 70, 9);
    else ctx.rect(badgeX.x, badgeX.y, 214, 70);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = '800 14.5px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Pascal\'s law', badgeX.x + 11, badgeX.y + 7);
    ctx.fillStyle = '#8b5cf6';
    ctx.font = '800 13px Inter, sans-serif';
    ctx.fillText(`p = F₁/A₁ = F₂/A₂ = ${(p / 1000).toFixed(1)} kPa`, badgeX.x + 11, badgeX.y + 27);
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.fillText(`F₂ = ${F2.toFixed(0)} N  ·  needs ${loadW.toFixed(0)} N`, badgeX.x + 11, badgeX.y + 47);

    ctx.fillStyle = palette.muted;
    ctx.font = '700 13px Inter, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('A₁', mapper.toScreen(leftX, 0).x - 10, mapper.toScreen(0, 4.75).y);
    ctx.fillText('A₂', mapper.toScreen(rightX, 0).x - 12, mapper.toScreen(0, 4.15).y);
    ctx.restore();
  }

  getHandles() {
    return [{ id: 'piston', x: -3.0, y: 3.3 - this.s1, r: 11, label: 'small piston', color: '#22d3ee' }];
  }

  dragHandle(id, point) {
    if (id !== 'piston') return false;
    this.s1 = Math.max(0, Math.min(0.5, 3.3 - point.y));
    this.s2 = Math.min(0.5, (this.s1 * this.areaA1() * 12) / this.areaA2());
    this.syncBodies();
    return true;
  }

  captureState() {
    return { s1: this.s1, s2: this.s2 };
  }

  restoreState(state) {
    if (!state) return;
    this.s1 = state.s1 || 0;
    this.s2 = state.s2 || 0;
  }
}

export default PascalHydraulicsSim;
