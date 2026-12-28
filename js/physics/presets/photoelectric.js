/**
 * Preset — Photoelectric Effect
 * Light of wavelength λ hits a metal cathode. A photon is absorbed only if
 * E = hc/λ ≥ φ; the surplus leaves as K_max = E − φ. A retarding voltage can
 * stop the fastest electrons, giving the stopping potential V_s = K_max/e.
 */

import { BaseSimulation } from '../core/base-simulation.js?v=1.0.37';

const HC = 1240; // eV·nm
const PLATE_X = -1.7;
const COLLECTOR_X = 3.1;
const PLATE_H = 1.55;
const LAMP_X = -6.4;
const GAP = COLLECTOR_X - PLATE_X;

const METALS = {
  caesium: { label: 'Caesium', phi: 2.14, color: '#facc15' },
  sodium: { label: 'Sodium', phi: 2.28, color: '#fb923c' },
  zinc: { label: 'Zinc', phi: 4.30, color: '#94a3b8' },
  copper: { label: 'Copper', phi: 4.70, color: '#f97316' }
};

export class PhotoelectricSim extends BaseSimulation {
  constructor() {
    super({
      id: 'photoelectric',
      name: 'Photoelectric Effect',
      category: 'Quantum',
      blurb: 'Below threshold nothing happens; above it K_max = hc/λ − φ, and a retarding voltage stops the current.'
    });
    this.defineParams([
      {
        key: 'metal',
        label: 'Cathode metal',
        type: 'select',
        value: 'caesium',
        options: Object.entries(METALS).map(([value, m]) => ({ value, label: `${m.label} (φ = ${m.phi} eV)` }))
      },
      { key: 'lambda', label: 'Wavelength λ', min: 200, max: 700, step: 5, value: 400, unit: 'nm' },
      { key: 'intensity', label: 'Intensity', min: 5, max: 100, step: 5, value: 60, unit: '%' },
      { key: 'V', label: 'Anode voltage', min: -5, max: 5, step: 0.1, value: 0, unit: 'V' }
    ]);
    this.overlays = {
      ...this.overlays,
      trail: false,
      ghosts: false,
      velocity: true,
      acceleration: false,
      netForce: false,
      forces: false
    };
    this.trackedIds = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.photons = [];
    this.electrons = [];
    this.arrivals = [];
    this.emitClock = 0;
    this.syncBodies();
  }

  onParamChange() {
    this.syncBodies();
  }

  energy() {
    const phi = METALS[this.values.metal].phi;
    const e = HC / Math.max(1, this.values.lambda);
    return { e, phi, kMax: e - phi, emits: e > phi + 1e-9 };
  }

  step(dt) {
    this.time += dt;
    const { e, phi, kMax, emits } = this.energy();
    const intensity = this.values.intensity;

    // Photons stream from the lamp to the cathode.
    this.emitClock += dt;
    const interval = 0.035 + (1 - intensity / 100) * 0.28;
    while (this.emitClock >= interval) {
      this.emitClock -= interval;
      this.photons.push({ x: LAMP_X + 0.4, y: (Math.random() - 0.5) * 1.7, life: 0 });
    }

    this.photons.forEach((p) => {
      p.x += 10.5 * dt;
      p.life += dt;
      if (p.x >= PLATE_X && emits && this.electrons.length < 220) {
        const spread = (Math.random() - 0.5) * 2.2;
        this.electrons.push({
          x: PLATE_X + 0.08,
          y: spread,
          vx: 1.15 + 0.62 * Math.sqrt(Math.max(0, kMax)),
          vy: (Math.random() - 0.5) * 0.5,
          ke: Math.max(0, kMax)
        });
        p.x = LAMP_X + 0.4;
        p.y = (Math.random() - 0.5) * 1.7;
        p.life = 0;
      }
    });
    this.photons = this.photons.filter((p) => p.life < 1.4);

    const V = this.values.V;
    this.electrons.forEach((el) => {
      if (V < 0 && el.ke + V <= 0.001) {
        // Kinetic energy is spent before the collector: turn the electron back.
        const stopFrac = Math.max(0.08, Math.min(0.94, el.ke / -V));
        const ax = -(el.vx * el.vx) / (2 * stopFrac * GAP);
        el.vx += ax * dt;
        if (el.vx < 0) el.vx -= 0;
      } else if (V > 0) {
        el.vx += 0.18 * V * dt;
      }
      el.x += el.vx * dt;
      el.y += el.vy * dt;
      if (Math.abs(el.y) > 1.9) el.vy *= -1;
    });

    this.arrivals = this.arrivals.filter((t) => this.time - t < 1.0);
    this.electrons = this.electrons.filter((el) => {
      if (el.x >= COLLECTOR_X) {
        this.arrivals.push(this.time);
        return false;
      }
      return el.x > PLATE_X - 0.8;
    });

    this.syncBodies();
  }

  syncBodies() {
    const { e, phi, kMax, emits } = this.energy();
    const V = this.values.V;
    const current = this.arrivals.length * 0.14;
    const cutoff = emits && kMax + V > 0;
    const vStop = emits ? kMax : 0;

    this.bodies = [
      {
        id: 'lamp',
        x: LAMP_X,
        y: 0,
        radius: 0.4,
        color: '#facc15',
        label: 'lamp',
        noVectors: true,
        render: (ctx, center, k) => {
          const r = Math.max(9, 0.4 * k);
          ctx.save();
          ctx.strokeStyle = '#facc15';
          ctx.fillStyle = 'rgba(250,204,21,0.2)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(center.x - r * 0.4, center.y);
          ctx.lineTo(center.x + r * 0.4, center.y);
          ctx.moveTo(center.x, center.y - r * 0.4);
          ctx.lineTo(center.x, center.y + r * 0.4);
          ctx.stroke();
          ctx.restore();
        }
      },
      {
        id: 'cathode',
        x: PLATE_X,
        y: 0,
        shape: 'rect',
        w: 0.2,
        h: PLATE_H * 2,
        color: METALS[this.values.metal].color,
        label: `${METALS[this.values.metal].label} cathode`,
        noVectors: true
      },
      {
        id: 'anode',
        x: COLLECTOR_X,
        y: 0,
        shape: 'rect',
        w: 0.2,
        h: PLATE_H * 2,
        color: '#38bdf8',
        label: 'anode',
        noVectors: true
      }
    ];

    this.metrics = {
      energy: e,
      phi,
      kMax,
      vStop,
      current,
      cutoff: cutoff ? 1 : 0,
      lambda: this.values.lambda,
      intensity: this.values.intensity
    };
    this.telemetry = [
      { label: 'Photon energy E', value: e.toFixed(2), unit: 'eV', color: '#facc15' },
      { label: 'Work function φ', value: phi.toFixed(2), unit: 'eV', color: '#fb923c' },
      {
        label: 'Max kinetic energy',
        value: emits ? kMax.toFixed(2) : '0.00',
        unit: 'eV',
        color: emits ? '#38bdf8' : '#64748b'
      },
      { label: 'Stopping potential', value: emits ? vStop.toFixed(2) : '—', unit: 'V', color: '#a78bfa' },
      { label: 'Threshold λ', value: (HC / phi).toFixed(0), unit: 'nm' },
      { label: 'Threshold f', value: (phi / 4.1357 * 10).toFixed(2), unit: '×10¹⁴ Hz' },
      { label: 'Photocurrent', value: current.toFixed(2), unit: 'µA', color: cutoff ? '#10b981' : '#ef4444' },
      { label: 'Emission', value: cutoff ? 'ON' : 'BLOCKED', unit: '', color: cutoff ? '#10b981' : '#ef4444' }
    ];
    this.plotSeries = [
      { key: 'current', label: 'photocurrent (µA)', color: '#10b981' },
      { key: 'kMax', label: 'K_max (eV)', color: '#38bdf8' }
    ];
  }

  getFitArea() {
    return true;
  }

  getView() {
    return { xMin: -7.8, xMax: 5.6, yMin: -3.1, yMax: 5.2 };
  }

  drawExtras(ctx, mapper, { palette }) {
    const { e, phi, kMax, emits } = this.energy();
    const V = this.values.V;
    const cathode = mapper.toScreen(PLATE_X, 0);
    const anode = mapper.toScreen(COLLECTOR_X, 0);
    const half = PLATE_H * mapper.k;

    ctx.save();
    // vacuum envelope
    ctx.fillStyle = palette.isDark ? 'rgba(15,23,42,0.4)' : 'rgba(241,245,249,0.72)';
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.28)';
    ctx.lineWidth = 1.4;
    const envX = mapper.toScreen(LAMP_X - 0.9, 0).x;
    const envY = mapper.toScreen(0, 2.05).y;
    const envW = mapper.toScreen(COLLECTOR_X + 0.8, 0).x - envX;
    const envH = mapper.toScreen(0, -2.05).y - envY;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(envX, envY, envW, envH, 14);
    else ctx.rect(envX, envY, envW, envH);
    ctx.fill();
    ctx.stroke();

    // photons
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.8;
    this.photons.forEach((p) => {
      const s = mapper.toScreen(p.x, p.y);
      if (p.x > PLATE_X + 0.2) return;
      const tail = mapper.toScreen(p.x - 0.42, p.y);
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.9, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
    });

    // electrons in flight
    this.electrons.forEach((el) => {
      const s = mapper.toScreen(el.x, el.y);
      ctx.fillStyle = '#38bdf8';
      ctx.shadowColor = 'rgba(56,189,248,0.5)';
      ctx.shadowBlur = palette.outline ? 0 : 8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    // field direction between the plates
    const mid = (cathode.y + anode.y) / 2;
    ctx.strokeStyle = V < 0 ? 'rgba(239,68,68,0.35)' : 'rgba(34,197,94,0.3)';
    ctx.setLineDash([3, 6]);
    ctx.lineWidth = 1;
    for (let y = -half * 0.75; y <= half * 0.75; y += 26) {
      ctx.beginPath();
      ctx.moveTo(cathode.x + 12, mid + y);
      ctx.lineTo(anode.x - 12, mid + y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // energy ladder / readout
    const bx = mapper.toScreen(-7.5, 0).x;
    const by = mapper.toScreen(0, 4.85).y;
    ctx.fillStyle = palette.panel;
    ctx.strokeStyle = emits ? 'rgba(56,189,248,0.55)' : 'rgba(245,158,11,0.55)';
    ctx.lineWidth = 1.3;
    const bw = 318;
    const bh = 96;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8);
    else ctx.rect(bx, by, bw, bh);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.ink;
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`E = hc/λ = ${e.toFixed(2)} eV`, bx + 12, by + 20);
    ctx.font = '800 14px Inter, sans-serif';
    ctx.fillStyle = '#fb923c';
    ctx.fillText(`φ = ${phi.toFixed(2)} eV`, bx + 176, by + 20);
    ctx.fillStyle = emits ? '#38bdf8' : '#f59e0b';
    ctx.font = '800 16px Inter, sans-serif';
    ctx.fillText(
      emits ? `K_max = ${kMax.toFixed(2)} eV` : 'E < φ — no emission',
      bx + 12,
      by + 48
    );
    ctx.fillStyle = palette.muted;
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(
      emits
        ? `V_s = ${kMax.toFixed(2)} V   ·   anode ${V >= 0 ? '+' : ''}${V.toFixed(1)} V`
        : `threshold ${(HC / phi).toFixed(0)} nm   ·   try a shorter wavelength`,
      bx + 12,
      by + 74
    );

    // plate labels
    ctx.fillStyle = palette.muted;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`φ = ${phi.toFixed(2)} eV`, cathode.x, cathode.y + half + 26);
    ctx.fillText(`V = ${V >= 0 ? '+' : ''}${V.toFixed(1)} V`, anode.x, anode.y + half + 26);

    // intensity bar under the lamp
    const lamp = mapper.toScreen(LAMP_X, 0);
    ctx.fillStyle = 'rgba(148,163,184,0.22)';
    ctx.fillRect(lamp.x - 34, lamp.y + 54, 68, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(lamp.x - 34, lamp.y + 54, (68 * this.values.intensity) / 100, 5);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText(`${this.values.intensity}% intensity`, lamp.x, lamp.y + 74);
    ctx.restore();
  }

  getHandles() {
    return [
      {
        id: 'wavelength',
        x: LAMP_X + 0.9,
        y: 2.35 - ((this.values.lambda - 200) / 500) * 2.0,
        r: 8,
        label: `λ = ${this.values.lambda} nm`,
        color: '#facc15'
      },
      {
        id: 'intensity',
        x: LAMP_X + 0.9,
        y: -1.55 + ((this.values.intensity - 5) / 95) * 1.4,
        r: 8,
        label: `${this.values.intensity}%`,
        color: '#fb923c'
      },
      {
        id: 'voltage',
        x: COLLECTOR_X,
        y: 2.3 + (this.values.V / 5) * 0.7,
        r: 8,
        label: `${this.values.V >= 0 ? '+' : ''}${this.values.V.toFixed(1)} V`,
        color: '#38bdf8'
      }
    ];
  }

  dragHandle(id, point) {
    if (id === 'wavelength') {
      const frac = Math.max(0, Math.min(1, (2.35 - point.y) / 2.0));
      this.values.lambda = Math.round((200 + frac * 500) / 5) * 5;
    } else if (id === 'intensity') {
      const frac = Math.max(0, Math.min(1, (point.y + 1.55) / 1.4));
      this.values.intensity = Math.round((5 + frac * 95) / 5) * 5;
    } else if (id === 'voltage') {
      const frac = Math.max(0, Math.min(1, (point.y - 2.3) / 0.7));
      this.values.V = Math.round((-5 + frac * 10) * 10) / 10;
    } else {
      return false;
    }
    this.syncBodies();
    return true;
  }

  captureState() {
    return {
      photons: this.photons.map((p) => ({ ...p })),
      electrons: this.electrons.map((el) => ({ ...el })),
      arrivals: this.arrivals.slice(),
      emitClock: this.emitClock
    };
  }

  restoreState(state) {
    if (!state) return;
    this.photons = (state.photons || []).map((p) => ({ ...p }));
    this.electrons = (state.electrons || []).map((el) => ({ ...el }));
    this.arrivals = (state.arrivals || []).slice();
    this.emitClock = state.emitClock || 0;
  }
}

export default PhotoelectricSim;
