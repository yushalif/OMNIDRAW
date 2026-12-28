/**
 * Sim Lab v2 — River Crossing (js/physics/v2/sims/river-crossing.js)
 *
 * Sign conventions
 *  - x grows downstream (right), y grows across the river (up), in metres.
 *  - The boat starts at (0, 0) on the near bank; the far bank is y = W.
 *  - θ is the helm angle: positive = aimed upstream (toward −x).
 *  - v_b is the boat's speed relative to still water; v_c is the current (+x).
 *
 * Model
 *  - Zero acceleration:
 *        v_x = v_c − v_b·sin θ,     v_y = v_b·cos θ
 *  - The crossing ends the moment y reaches W, at the closed-form time
 *    T = W / v_y, landing at x = D = v_x·T. Each step advances the exact
 *    straight-line solution and the last step is shortened to land on T.
 *  - The same closed forms drive the readouts, the drift bracket and the
 *    landing flag, so the picture and the numbers cannot disagree.
 *
 * Layout
 *  - Water band between the banks y = 0 and y = W; downstream is to the
 *    right (streaks and the blue current arrow point that way).
 *  - Handles: the aim ring on the tip of the boat's heading arrow (sets θ,
 *    ±60°) and the ring at the top of the width gauge (sets W, 10–24 m).
 *  - Velocity fan from the boat: v_b (green, the helm), v_c (blue, the
 *    current) and the resultant v (amber, along the wake).
 *  - The view frames the start, landing point, vector reach and helm lever,
 *    and widens the river to the stage's aspect so it never becomes a strip.
 */

import { drawArrow, drawPill, formatNumber } from '../sim-runtime.js?v=1.0.36';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const DEG = Math.PI / 180;

const VB_MIN = 1;
const VB_MAX = 6;
const VC_MIN = 0;
const VC_MAX = 3;
const THETA_MAX = 60;
const W_MIN = 10;
const W_MAX = 24;
const AIM_LEN = 3.2; // metres of heading arrow; its tip is the aim handle
const GAUGE_PX = 44; // distance of the width gauge from the left canvas edge
const BEADS = 8; // equal-time wake markers along the path
const ZERO = 1e-9;

const FONT_PILL = '700 11.5px Inter, system-ui, sans-serif';
const FONT_SMALL = '700 11px Inter, system-ui, sans-serif';
const FONT_MUTED = '600 11px Inter, system-ui, sans-serif';

function niceStep(span, target) {
  const raw = span / Math.max(1, target);
  const power = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))));
  const norm = raw / power;
  const multiplier = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return multiplier * power;
}

/** Signed 3 s.f. value with a true minus sign ("+8", "−5.8"). */
function signed(value, digits = 3) {
  return `${value < 0 ? '−' : '+'}${formatNumber(Math.abs(value), digits)}`;
}

/** 3 s.f. number with a true minus sign for prose and equations. */
function fnum(value, digits = 3) {
  return formatNumber(value, digits).replace('-', '−');
}

function pillWidth(ctx, text, font, padX = 8) {
  ctx.save();
  ctx.font = font;
  const width = ctx.measureText(text).width + padX * 2;
  ctx.restore();
  return width;
}

/**
 * Pill placed by its screen rectangle: stays inside the canvas and, with
 * avoidHud, steps below the top-right status/hint stack instead of hiding
 * under it.
 */
function drawSmartPill(g, text, x, y, align = 'center', options = {}) {
  const { palette } = g;
  const {
    font = FONT_PILL,
    height = 18,
    color = palette.fg,
    padX = 8,
    avoidHud = false
  } = options;
  const width = pillWidth(g.ctx, text, font, padX);
  let left;
  if (align === 'left') left = x;
  else if (align === 'right') left = x - width;
  else left = x - width / 2;
  left = clamp(left, 6, Math.max(6, g.w - 6 - width));
  let cy = clamp(y, height / 2 + 4, g.h - height / 2 - 4);
  if (avoidHud && left + width > g.w - 212 && cy - height / 2 < 62) {
    cy = Math.min(g.h - height / 2 - 4, 62 + height / 2);
  }
  drawPill(g.ctx, palette, left, cy, text, { align: 'left', color, font, height, padX });
  return { left, cy, width, height };
}

/** Pill beside a point: to its right when there is room, else to its left. */
function drawSidePill(g, text, x, y, options = {}) {
  const { font = FONT_PILL, height = 18, color = g.palette.fg, gap = 22 } = options;
  const width = pillWidth(g.ctx, text, font);
  const right = x + gap + width <= g.w - 6;
  return drawSmartPill(g, text, right ? x + gap : x - gap, y, right ? 'left' : 'right', {
    color,
    font,
    height
  });
}

export function createRiverCrossingSim() {
  return {
    id: 'river-crossing',
    title: 'River Crossing',
    category: 'Kinematics',
    hint: 'Drag the boat’s aim ring or the width ring on the far bank, then press Play.',

    params: [
      { key: 'vb', label: 'Boat speed (still water)', unit: 'm/s', min: VB_MIN, max: VB_MAX, step: 0.1, default: 4 },
      { key: 'vc', label: 'Current speed', unit: 'm/s', min: VC_MIN, max: VC_MAX, step: 0.1, default: 2 },
      { key: 'theta', label: 'Aim angle (upstream +)', unit: '°', min: -THETA_MAX, max: THETA_MAX, step: 1, default: 0 },
      { key: 'W', label: 'River width', unit: 'm', min: W_MIN, max: W_MAX, step: 0.5, default: 16 }
    ],

    overlays: [
      { key: 'vectors', label: 'Velocity vectors', default: true },
      { key: 'trail', label: 'Path & wake', default: true },
      { key: 'markers', label: 'Target, drift & landing', default: true },
      { key: 'flow', label: 'Current streaks', default: true }
    ],

    presets: [
      { name: 'Aimed straight across', values: { vb: 4, vc: 2, theta: 0, W: 16 } },
      { name: 'Land straight across', values: { vb: 4, vc: 2, theta: 30, W: 16 } },
      { name: 'Current faster than boat', values: { vb: 2, vc: 3, theta: 60, W: 16 } },
      { name: 'Beyond the helm', values: { vb: 2.2, vc: 2, theta: 60, W: 16 } },
      { name: 'Aim downstream', values: { vb: 4, vc: 1.5, theta: -45, W: 16 } },
      { name: 'No current', values: { vb: 4, vc: 0, theta: 20, W: 16 } }
    ],

    graph: {
      window: 10,
      series: [
        { key: 'x', label: 'drift x', unit: 'm', color: 'accent2' },
        { key: 'y', label: 'across y', unit: 'm', color: 'accent' },
        { key: 'v', label: 'speed', unit: 'm/s', color: 'good' }
      ]
    },

    init() {
      this.values = {
        vb: 4,
        vc: 2,
        theta: 0,
        W: 16,
        vectors: true,
        trail: true,
        markers: true,
        flow: true
      };
      this._aspect = 1.1;
      this._view = { xMin: -10, xMax: 20, yMin: -3, yMax: 20 };
      this._gaugeX = -8;
      this._beadX = new Float64Array(BEADS + 1);
      this._beadY = new Float64Array(BEADS + 1);
      this._beadT = new Float64Array(BEADS + 1);
      this.reset();
    },

    /**
     * Exact initial state. `keepView` leaves the frame untouched so a handle
     * being dragged stays glued to the pointer until the runtime refits it
     * on release.
     */
    reset(keepView = false) {
      const { vb, vc, theta, W } = this.values;
      const th = theta * DEG;

      let vx = vc - vb * Math.sin(th);
      if (Math.abs(vx) < ZERO) vx = 0;
      const vy = vb * Math.cos(th);
      const T = W / vy;
      const drift = vx * T;

      this.vx = vx;
      this.vy = vy;
      this.T = T;
      this.drift = drift;
      this.speed = Math.hypot(vx, vy);

      this.x = 0;
      this.y = 0;
      this.t = 0;
      this.finished = false;
      this._flow = 0;

      // Equal-time beads: precomputed so draw() never allocates.
      for (let i = 0; i <= BEADS; i += 1) {
        const time = (T * i) / BEADS;
        this._beadT[i] = time;
        this._beadX[i] = vx * time;
        this._beadY[i] = vy * time;
      }

      if (!keepView) this.getView();
    },

    onParamChange() {
      return true;
    },

    /* -------------------------------------------------------------- *
     * Physics
     * -------------------------------------------------------------- */

    step(dt) {
      if (this.finished) return;
      const remain = this.T - this.t;
      const h = Math.min(dt, Math.max(0, remain));
      if (h > 0) {
        this.x += this.vx * h;
        this.y += this.vy * h;
        this.t += h;
        this._flow += h;
      }
      if (this.t >= this.T - ZERO) {
        this.t = this.T;
        this.x = this.drift;
        this.y = this.values.W;
        this.finished = true;
      }
    },

    isFinished() {
      return this.finished;
    },

    /* -------------------------------------------------------------- *
     * Data
     * -------------------------------------------------------------- */

    readouts() {
      const { vb, vc, W } = this.values;
      const zeroAim = vc <= vb && vc > 1e-9 ? Math.asin(clamp(vc / vb, -1, 1)) / DEG : NaN;

      const equations = [
        `v_x = v_c − v_b·sin θ = ${fnum(this.vx, 3)} m/s`,
        `v_y = v_b·cos θ = ${fnum(this.vy, 3)} m/s`,
        `T = W / v_y = ${fnum(this.T, 3)} s  ·  drift = v_x·T = ${fnum(this.drift, 3)} m`
      ];
      if (vc <= 1e-9) {
        equations.push('v_c = 0 → the boat travels along its aim');
      } else if (vc > vb + ZERO) {
        equations.push('v_c > v_b → the current always wins: no direct landing');
      } else {
        const over = zeroAim > THETA_MAX + 1e-9;
        equations.push(
          `zero-drift aim = asin(v_c / v_b) = ${fnum(zeroAim, 3)}°${over ? ' (beyond the ±60° helm limit)' : ' upstream'}`
        );
      }

      return {
        values: [
          { key: 't', label: 'Time', value: this.t, unit: 's' },
          { key: 'x', label: 'Downstream position x', value: this.x, unit: 'm' },
          { key: 'y', label: 'Across position y', value: this.y, unit: 'm' },
          { key: 'v', label: 'Resultant speed', value: this.speed, unit: 'm/s' },
          { key: 'vy', label: 'Across speed v_y', value: this.vy, unit: 'm/s' },
          { key: 'vx', label: 'Downstream speed v_x', value: this.vx, unit: 'm/s' },
          { key: 'T', label: 'Crossing time T', value: this.T, unit: 's' },
          { key: 'd', label: 'Drift on landing', value: this.drift, unit: 'm' },
          { key: 'aim', label: 'Zero-drift aim θ*', value: zeroAim, unit: '°' }
        ],
        equations,
        series: { x: this.x, y: this.y, v: this.speed }
      };
    },

    /** Fit both banks, the landing drift, the vector fan and the helm lever. */
    getView() {
      const { vb, vc, theta, W } = this.values;
      const bank = clamp(W * 0.16, 2, 4);
      const yMin = -bank * 1.15;
      const yMax = W + Math.max(3.4, bank * 1.25);

      // Horizontal reach: start, landing, vectors and helm lever (start + landing).
      const hx = -AIM_LEN * Math.sin(theta * DEG);
      const reach = (AIM_LEN / vb) * Math.max(Math.abs(this.vx), Math.abs(hx), vc, 0.6);
      const curX = (AIM_LEN / vb) * vc;
      let lo = Math.min(0, this.drift, hx, this.drift + hx, this.vx >= 0 ? 0 : -reach, this.drift + (this.vx >= 0 ? reach : -reach), hx + curX, this.drift + hx + curX);
      let hi = Math.max(0, this.drift, hx, this.drift + hx, this.vx >= 0 ? reach : 0, this.drift + (this.vx >= 0 ? reach : 0), hx + curX, this.drift + hx + curX);
      const span = Math.max(1, hi - lo);
      const pad = Math.max(1.8, span * 0.06);
      let xMin = lo - pad;
      let xMax = hi + pad;

      // Never squeeze the river into a strip on a wide or tall stage.
      const ySpan = yMax - yMin;
      const aspect = clamp(this._aspect || 1.1, 0.6, 3.2);
      const minW = ySpan * aspect;
      if (xMax - xMin < minW) {
        const center = (xMin + xMax) / 2;
        xMin = center - minW / 2;
        xMax = center + minW / 2;
      }

      this._view = { xMin, xMax, yMin, yMax };
      return this._view;
    },

    getHandles() {
      const th = this.values.theta * DEG;
      return [
        {
          id: 'aim',
          x: this.x - Math.sin(th) * AIM_LEN,
          y: this.y + Math.cos(th) * AIM_LEN,
          r: 18
        },
        { id: 'width', x: this._gaugeX, y: this.values.W, r: 18 }
      ];
    },

    dragHandle(id, point) {
      if (!point) return false;

      if (id === 'aim') {
        const dx = point.x - this.x;
        const dy = point.y - this.y;
        if (Math.hypot(dx, dy) < 0.25) return false;
        const next = clamp(Math.round(Math.atan2(-dx, dy) / DEG), -THETA_MAX, THETA_MAX);
        if (Math.abs(next - this.values.theta) < 1e-9) return false;
        this.values.theta = next;
        // Frame stays put under the pointer; the runtime refits on release.
        this.reset(true);
        return true;
      }

      if (id === 'width') {
        const next = clamp(Math.round(point.y * 2) / 2, W_MIN, W_MAX);
        if (Math.abs(next - this.values.W) < 1e-9) return false;
        this.values.W = next;
        this.reset(true);
        return true;
      }

      return false;
    },

    /* -------------------------------------------------------------- *
     * Rendering
     * -------------------------------------------------------------- */

    draw(g) {
      this._aspect = g.w / Math.max(1, g.h);
      const W = this.values.W;
      const nearY = g.sy(0);
      const farY = g.sy(W);
      // The width gauge hugs the left canvas edge; it stays put during a drag
      // because the frame is frozen until the pointer is released.
      this._gaugeX = g.wx(GAUGE_PX);

      this._drawBanks(g, nearY, farY);
      if (this.values.flow && this.values.vc > 0.05) this._drawFlow(g, nearY, farY);
      this._drawRuler(g, nearY);
      if (this.values.markers) this._drawTarget(g, nearY, farY);
      if (this.values.trail) this._drawTrail(g);
      if (this.values.markers) this._drawLanding(g, farY);
      this._drawGauge(g, nearY, farY);

      const boat = this._drawBoat(g);
      this._drawVectors(g, boat);
      this._drawStatus(g);
    },

    _drawBanks(g, nearY, farY) {
      const { ctx, palette } = g;
      const water = palette.isDark ? 'rgba(14, 116, 144, 0.2)' : 'rgba(14, 165, 233, 0.12)';
      const land = palette.isDark ? 'rgba(146, 122, 74, 0.2)' : 'rgba(120, 92, 40, 0.16)';
      const edge = palette.isDark ? 'rgba(56, 189, 248, 0.62)' : 'rgba(2, 132, 199, 0.55)';

      ctx.save();
      ctx.fillStyle = water;
      ctx.fillRect(0, farY, g.w, Math.max(0, nearY - farY));
      ctx.fillStyle = land;
      ctx.fillRect(0, nearY, g.w, Math.max(0, g.h - nearY));
      ctx.fillRect(0, 0, g.w, Math.max(0, farY));

      ctx.strokeStyle = edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, nearY);
      ctx.lineTo(g.w, nearY);
      ctx.moveTo(0, farY);
      ctx.lineTo(g.w, farY);
      ctx.stroke();
      ctx.restore();
    },

    /** Light chevrons drifting downstream at a speed that grows with v_c. */
    _drawFlow(g, nearY, farY) {
      const { ctx, palette } = g;
      const vc = this.values.vc;
      const top = farY + 9;
      const bottom = nearY - 9;
      if (bottom - top < 22) return;

      const rows = Math.max(1, Math.round((bottom - top) / 34));
      const spacing = 104;
      const phase = (this._flow * (20 + 26 * vc)) % spacing;
      const len = 15 + vc * 5;
      const color = palette.isDark ? 'rgba(56, 189, 248, 0.34)' : 'rgba(2, 132, 199, 0.3)';

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let r = 0; r < rows; r += 1) {
        const band = rows === 1 ? (top + bottom) / 2 : top + ((r + 0.5) / rows) * (bottom - top);
        const shift = (r % 2) * spacing * 0.5;
        for (let x = -spacing + ((phase + shift) % spacing); x < g.w + spacing; x += spacing) {
          ctx.beginPath();
          ctx.moveTo(x - len * 0.5, band - 3.2);
          ctx.lineTo(x + len * 0.5, band);
          ctx.lineTo(x - len * 0.5, band + 3.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    /** Downstream distance ruler along the near bank. */
    _drawRuler(g, nearY) {
      const { ctx, palette } = g;
      const x0 = g.wx(0);
      const x1 = g.wx(g.w);
      const step = niceStep(x1 - x0, 8);
      const labelY = nearY + 16;
      if (labelY > g.h - 8) return;

      ctx.save();
      ctx.font = FONT_MUTED;
      ctx.fillStyle = palette.muted;
      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let x = Math.ceil(x0 / step) * step; x <= x1 + 1e-9; x += step) {
        const px = g.sx(x);
        if (px < 26 || px > g.w - 26) continue;
        ctx.beginPath();
        ctx.moveTo(px, nearY + 2);
        ctx.lineTo(px, nearY + 7);
        ctx.stroke();
        ctx.fillText(`${formatNumber(x, 3)} m`, px, labelY);
      }
      ctx.restore();
    },

    /** The straight-across route: dashed guide and target ring on the far bank. */
    _drawTarget(g, nearY, farY) {
      const { ctx, palette } = g;
      const x0 = g.sx(0);
      ctx.save();
      ctx.strokeStyle = palette.good;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(x0, nearY);
      ctx.lineTo(x0, farY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x0, farY, 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },

    _drawTrail(g) {
      const { ctx, palette } = g;
      const sx0 = g.sx(0);
      const sy0 = g.sy(0);
      const ex = g.sx(this.drift);
      const ey = g.sy(this.values.W);

      // Whole route as a faint dashed guide.
      ctx.save();
      ctx.strokeStyle = palette.accent2;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();

      // Travelled part, exact and straight.
      if (this.t > 1e-6) {
        ctx.save();
        ctx.strokeStyle = palette.accent2;
        ctx.globalAlpha = 0.9;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(g.sx(this.x), g.sy(this.y));
        ctx.stroke();
        ctx.restore();
      }

      // Equal-time beads: knock-outs on the wake, faint dots ahead of the boat.
      ctx.save();
      for (let i = 1; i <= BEADS; i += 1) {
        const px = g.sx(this._beadX[i]);
        const py = g.sy(this._beadY[i]);
        const passed = this._beadT[i] <= this.t + 1e-9;
        if (passed) {
          ctx.fillStyle = palette.bg;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.arc(px, py, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = palette.accent2;
          ctx.globalAlpha = 0.4;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    /** Landing flag, drift bracket and the "landed" pill. */
    _drawLanding(g, farY) {
      const { ctx, palette } = g;
      const x0 = g.sx(0);
      const dx = g.sx(this.drift);

      ctx.save();
      ctx.fillStyle = palette.accent2;
      ctx.beginPath();
      ctx.moveTo(dx - 5, farY - 11);
      ctx.lineTo(dx + 5, farY - 11);
      ctx.lineTo(dx, farY - 2);
      ctx.closePath();
      ctx.fill();
      if (this.finished) {
        ctx.strokeStyle = palette.accent2;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(dx, farY, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.32;
        ctx.beginPath();
        ctx.arc(dx, farY, 19, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Drift bracket between the target ring (x = 0) and the landing point.
      if (Math.abs(dx - x0) >= 26) {
        const by = Math.max(34, farY - 24);
        ctx.save();
        ctx.strokeStyle = palette.accent2;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, by - 5);
        ctx.lineTo(x0, by + 5);
        ctx.stroke();
        ctx.restore();
        drawArrow(ctx, x0, by, dx, by, palette.accent2, 2, 8);
        drawSmartPill(g, `drift ${signed(this.drift)} m`, (x0 + dx) / 2, Math.max(14, by - 17), 'center', {
          color: palette.accent2,
          font: FONT_PILL,
          height: 18,
          avoidHud: true
        });
      }

      if (this.finished) {
        const text = Math.abs(this.drift) < 0.05 ? 'landed on target' : 'landed';
        drawSidePill(g, text, dx, farY + 20, {
          color: palette.good,
          font: FONT_PILL,
          height: 18,
          gap: 22
        });
      }
    },

    /** Vertical width gauge at the left edge; its far-bank ring is a handle. */
    _drawGauge(g, nearY, farY) {
      const { ctx, palette } = g;
      const gx = g.sx(this._gaugeX);
      const color = palette.violet;

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, nearY - 18);
      ctx.lineTo(gx, farY + 18);
      ctx.stroke();
      ctx.restore();
      drawArrow(ctx, gx, nearY - 18, gx, nearY - 1, color, 2, 7);
      drawArrow(ctx, gx, farY + 18, gx, farY + 1, color, 2, 7);

      const text = `W = ${formatNumber(this.values.W, 3)} m`;
      const width = pillWidth(ctx, text, FONT_PILL);
      let left = gx + 12;
      if (left + width > g.w - 6) left = Math.max(6, gx - 12 - width);
      drawSmartPill(g, text, left, (nearY + farY) / 2, 'left', {
        color,
        font: FONT_PILL,
        height: 18
      });

      this._ring(ctx, palette, gx, farY, 9, color);
    },

    _drawBoat(g) {
      const { ctx, palette } = g;
      const px = g.sx(this.x);
      const py = g.sy(this.y);
      const s = clamp(g.scale * 0.72, 9, 19);
      const th = this.values.theta * DEG;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-th);

      // Hull, bow toward local −y.
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.3);
      ctx.quadraticCurveTo(s * 0.66, -s * 0.4, s * 0.54, s * 0.5);
      ctx.lineTo(s * 0.38, s * 0.82);
      ctx.lineTo(-s * 0.38, s * 0.82);
      ctx.lineTo(-s * 0.54, s * 0.5);
      ctx.quadraticCurveTo(-s * 0.66, -s * 0.4, 0, -s * 1.3);
      ctx.closePath();
      ctx.fillStyle = palette.accent2;
      ctx.fill();
      ctx.strokeStyle = palette.bg;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Deck stripe and cockpit.
      ctx.fillStyle = palette.bg;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.26, s * 0.26, s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.36, s * 0.2, s * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      return { px, py };
    },

    /** Helm arrow + aim ring always; current, resultant and labels as overlay. */
    _drawVectors(g, boat) {
      const { ctx, palette } = g;
      const { px, py } = boat;
      const { vb, vc } = this.values;
      const th = this.values.theta * DEG;
      const scale = g.scale;
      const headLen = AIM_LEN * scale;
      const ux = -Math.sin(th);
      const uy = -Math.cos(th); // screen direction of the helm (world up is −y)
      const tipX = px + ux * headLen;
      const tipY = py + uy * headLen;
      const curLen = vc > 0 ? headLen * (vc / vb) : 0;
      const showVectors = Boolean(this.values.vectors);
      const hasCurrent = vc > 0.01;
      const speed = this.speed;
      const resX = px + (headLen * this.vx) / vb;
      const resY = py - (headLen * this.vy) / vb;

      if (showVectors && hasCurrent) {
        // Resultant first so the helm arrow and rings stay legible on top.
        drawArrow(ctx, px, py, resX, resY, palette.accent2, 2.8, 10);
        if (curLen > 1.5) drawArrow(ctx, px, py, px + curLen, py, palette.accent, 2.4, 9);
      }
      // Helm arrow (always): its tip is the aim handle.
      drawArrow(ctx, px, py, tipX, tipY, palette.good, 2.4, 9);
      this._ring(ctx, palette, tipX, tipY, 9, palette.good);

      if (!showVectors || this.finished) return;

      const font = FONT_SMALL;
      // v_b: on the quiet (left) side of the helm arrow at its midpoint.
      const nx = uy;
      const ny = -ux;
      drawSmartPill(
        g,
        `v_b = ${formatNumber(vb, 3)} m/s`,
        px + ux * headLen * 0.5 + nx * 20,
        py + uy * headLen * 0.5 + ny * 20,
        nx < 0 ? 'right' : 'left',
        { color: palette.good, font, height: 17, avoidHud: true }
      );

      // v_c: under the blue current arrow, shifted clear of the aim ring.
      if (hasCurrent && curLen > 24) {
        drawSmartPill(g, `v_c = ${formatNumber(vc, 3)} m/s`, px + Math.max(curLen / 2, 54), py + 19, 'center', {
          color: palette.accent,
          font,
          height: 17,
          avoidHud: true
        });
      }

      // v: just past the resultant tip, along the resultant direction.
      if (hasCurrent) {
        const rx = this.vx / speed;
        const ry = -this.vy / speed;
        let x = resX + rx * 14;
        let y = resY + ry * 14;
        let align = rx >= 0 ? 'left' : 'right';
        if (Math.abs(rx) < 0.12) {
          // Nearly straight across: park the pill to the right of the tip.
          x = resX + 12;
          y = resY;
          align = 'left';
        }
        drawSmartPill(g, `v = ${formatNumber(speed, 3)} m/s`, x, y, align, {
          color: palette.accent2,
          font,
          height: 17,
          avoidHud: true
        });
      }
    },

    _ring(ctx, palette, x, y, r, color) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },

    _drawStatus(g) {
      const { ctx, palette } = g;
      const landed = this.finished;
      const phase = landed ? 'Landed' : this.t < 1e-9 ? 'Ready' : 'Crossing';
      const text = landed
        ? `Landed · T = ${formatNumber(this.T, 3)} s`
        : `${phase} · t = ${formatNumber(this.t, 3)} s`;
      drawPill(ctx, palette, g.w - 10, 16, text, {
        align: 'right',
        color: landed ? palette.good : palette.fg,
        font: '700 12px Inter, system-ui, sans-serif',
        height: 22
      });
      if (this.t < 1e-9 && !landed) {
        drawPill(ctx, palette, g.w - 10, 44, 'drag the aim or width ring · Play to cross', {
          align: 'right',
          color: palette.muted,
          font: '600 11.5px Inter, system-ui, sans-serif',
          height: 20
        });
      }
    },

    destroy() {
      this._beadX = null;
      this._beadY = null;
      this._beadT = null;
    }
  };
}

export default createRiverCrossingSim;
