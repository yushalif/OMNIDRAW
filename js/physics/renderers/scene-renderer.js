/**
 * OmniBoard Physics Lab — Whiteboard Scene Renderer (js/physics/renderers/scene-renderer.js)
 *
 * Draws the simulation *onto OmniBoard's own overlay canvas*, in screen space derived
 * from the live Fabric viewport transform. This is what makes simulated bodies stay
 * glued to pan/zoom, sit under freehand annotations, and appear in the OBS camera feed.
 *
 * Nothing here uses Matter's debug renderer — shapes, vectors, ghosts, trails and
 * labels are drawn in OmniBoard's clean teaching aesthetic.
 *
 * Two render modes are supported:
 *   • color   — the regular teaching palette
 *   • outline — every colour is folded to white with luminance-preserving fills,
 *               so hard-coded preset colours become a clean white-on-black blueprint.
 */

const VECTOR_COLORS = {
  velocity: '#0ea5e9',
  acceleration: '#f59e0b',
  netForce: '#ef4444',
  gravity: '#8b5cf6',
  normal: '#10b981',
  friction: '#f97316',
  tension: '#eab308',
  drag: '#64748b',
  lorentz: '#ec4899',
  buoyancy: '#22d3ee',
  applied: '#2563eb',
  centripetal: '#14b8a6'
};

const VECTOR_LABELS = {
  velocity: 'v',
  acceleration: 'a',
  netForce: 'Fnet',
  gravity: 'mg',
  normal: 'N',
  friction: 'f',
  tension: 'T',
  drag: 'Fd',
  lorentz: 'Fb',
  buoyancy: 'Fb',
  applied: 'Fapp',
  centripetal: 'Fc'
};

const FORCE_KEYS = ['gravity', 'normal', 'friction', 'tension', 'drag', 'lorentz', 'buoyancy', 'applied'];
const MAX_ARROW_PX = 230;

function withAlpha(hex, alpha) {
  if (typeof hex !== 'string' || hex[0] !== '#') return `rgba(14, 165, 233, ${alpha})`;
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return `rgba(14, 165, 233, ${alpha})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/* ------------------------------------------------------------------ *
 * Outline render mode
 * ------------------------------------------------------------------ */

function parseColor(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim().toLowerCase();
  if (!s || s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };

  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    if ([r, g, b].some((n) => Number.isNaN(n))) return null;
    return { r, g, b, a };
  }

  const rgba = s.match(/^rgba?\(([^)]+)\)$/);
  if (rgba) {
    const parts = rgba[1].split(/[,/\s]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const channel = (p) => (p.endsWith('%') ? (parseFloat(p) / 100) * 255 : parseFloat(p));
    const r = channel(parts[0]);
    const g = channel(parts[1]);
    const b = channel(parts[2]);
    const a = parts.length > 3 ? parseFloat(parts[3]) : 1;
    if ([r, g, b, a].some((n) => Number.isNaN(n))) return null;
    return { r, g, b, a };
  }

  const hsl = s.match(/^hsla?\(([^)]+)\)$/);
  if (hsl) {
    const parts = hsl[1].split(/[,/\s]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const hp = parts[0].replace('deg', '');
    const h = ((parseFloat(hp) % 360) + 360) % 360;
    const sat = parseFloat(parts[1]) / 100;
    const light = parseFloat(parts[2]) / 100;
    const a = parts.length > 3 ? parseFloat(parts[3]) : 1;
    if ([h, sat, light, a].some((n) => Number.isNaN(n))) return null;
    const c = (1 - Math.abs(2 * light - 1)) * sat;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = light - c / 2;
    let rr = 0;
    let gg = 0;
    let bb = 0;
    if (h < 60) [rr, gg, bb] = [c, x, 0];
    else if (h < 120) [rr, gg, bb] = [x, c, 0];
    else if (h < 180) [rr, gg, bb] = [0, c, x];
    else if (h < 240) [rr, gg, bb] = [0, x, c];
    else if (h < 300) [rr, gg, bb] = [x, 0, c];
    else [rr, gg, bb] = [c, 0, x];
    return { r: (rr + m) * 255, g: (gg + m) * 255, b: (bb + m) * 255, a };
  }
  return null;
}

function luminanceOf(color) {
  return Math.max(0, Math.min(1, (0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b) / 255));
}

function outlineFill(value) {
  const c = parseColor(value);
  if (!c) return value;
  const lum = luminanceOf(c);
  const alpha = Math.max(0.02, Math.min(1, lum * c.a * 0.85));
  return `rgba(255,255,255,${alpha.toFixed(3)})`;
}

function outlineStroke(value) {
  const c = parseColor(value);
  if (!c) return value;
  if (c.a <= 0.001) return 'rgba(255,255,255,0)';
  const lum = luminanceOf(c);
  const alpha = Math.max(0.18, Math.min(1, (0.34 + 0.66 * lum) * c.a));
  return `rgba(255,255,255,${alpha.toFixed(3)})`;
}

function createOutlineCtx(target) {
  return new Proxy(target, {
    get(t, prop) {
      const value = Reflect.get(t, prop);
      if (typeof value !== 'function') return value;

      if (prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createConicGradient') {
        return (...args) => {
          const grad = t[prop](...args);
          try {
            const original = grad.addColorStop.bind(grad);
            grad.addColorStop = (offset, color) => original(offset, outlineFill(color));
          } catch (_) {}
          return grad;
        };
      }
      if (prop === 'fillText') {
        return (...args) => {
          const prev = t.fillStyle;
          t.fillStyle = 'rgba(255,255,255,0.96)';
          const out = t.fillText(...args);
          t.fillStyle = prev;
          return out;
        };
      }
      if (prop === 'strokeText') {
        return (...args) => {
          const prev = t.strokeStyle;
          t.strokeStyle = 'rgba(255,255,255,0.96)';
          const out = t.strokeText(...args);
          t.strokeStyle = prev;
          return out;
        };
      }
      return value.bind(t);
    },
    set(t, prop, value) {
      if (prop === 'fillStyle') {
        t.fillStyle = outlineFill(value);
        return true;
      }
      if (prop === 'strokeStyle') {
        t.strokeStyle = outlineStroke(value);
        return true;
      }
      if (prop === 'shadowColor') {
        t.shadowColor = 'rgba(255,255,255,0.45)';
        return true;
      }
      t[prop] = value;
      return true;
    }
  });
}

export class SceneRenderer {
  draw(ctx, { sim, engine, mapper, theme, bounds, mode, hoverHandleId, dragHandleId }) {
    if (!ctx || !sim || !mapper) return;
    this._bounds = bounds || { w: ctx.canvas.width, h: ctx.canvas.height };
    this._outline = mode === 'outline';
    if (this._outline) ctx = createOutlineCtx(ctx);

    const flags = engine.overlayFlags;
    const isDark = this._outline ? true : Boolean(theme && theme.isDark);
    const palette = {
      isDark,
      outline: this._outline,
      ink: this._outline ? '#ffffff' : theme && theme.isDark ? '#e2e8f0' : '#0f172a',
      muted: this._outline ? 'rgba(255,255,255,0.72)' : theme && theme.isDark ? '#94a3b8' : '#64748b',
      panel: this._outline ? 'rgba(0,0,0,0.72)' : theme && theme.isDark ? 'rgba(15,23,42,0.82)' : 'rgba(255,255,255,0.86)'
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const context = {
      mapper,
      palette,
      flags,
      sim,
      engine,
      time: sim.time,
      history: engine.historyView(),
      cursor: engine.cursor,
      mode: this._outline ? 'outline' : 'color'
    };

    if (flags.grid) {
      try {
        this.drawGrid(ctx, sim, mapper, palette);
      } catch (err) {
        console.warn('[Physics] grid overlay failed:', err);
      }
    }

    try {
      sim.drawExtras(ctx, mapper, context);
    } catch (err) {
      console.warn('[Physics] preset drawExtras failed:', err);
    }

    if (flags.trail) this.drawTrails(ctx, sim, context);
    if (flags.ghosts) this.drawGhosts(ctx, sim, context);

    sim.bodies.forEach((body) => this.drawBody(ctx, body, mapper, palette));

    if (flags.velocity || flags.acceleration || flags.netForce || flags.forces) {
      this.drawVectors(ctx, sim, mapper, palette, flags);
    }

    this.drawMarkers(ctx, sim, mapper, palette);
    this.drawBodyLabels(ctx, sim, mapper, palette);
    this.drawHandles(ctx, sim, mapper, palette, hoverHandleId, dragHandleId);

    ctx.restore();
  }

  drawBody(ctx, body, mapper, palette) {
    if (!body || body.hidden) return;
    const center = mapper.toScreen(body.x, body.y);
    const k = mapper.k;

    ctx.save();
    if (typeof body.render === 'function') {
      body.render(ctx, center, k, palette);
      ctx.restore();
      return;
    }

    const color = body.color || '#0ea5e9';
    const stroke = body.stroke || color;

    if (body.shape === 'rect' || body.shape === 'block') {
      const w = Math.max(2, (body.w || 0.6) * k);
      const h = Math.max(2, (body.h || 0.4) * k);
      ctx.translate(center.x, center.y);
      if (body.angle) ctx.rotate(-body.angle);
      ctx.shadowColor = withAlpha(color, palette.isDark ? 0.5 : 0.32);
      ctx.shadowBlur = palette.outline ? 0 : 12;
      ctx.fillStyle = withAlpha(color, 0.2);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = body.lineWidth || 2.4;
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();

      // subtle inner highlight for the whiteboard look
      ctx.strokeStyle = withAlpha('#ffffff', 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.rect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (body.shape === 'point') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(center.x, center.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // circle (default)
    const r = Math.max(3.5, (body.radius || 0.25) * k);
    ctx.shadowColor = withAlpha(color, palette.isDark ? 0.55 : 0.35);
    ctx.shadowBlur = palette.outline ? 0 : 14;
    const glow = ctx.createRadialGradient(center.x, center.y, r * 0.1, center.x, center.y, r);
    glow.addColorStop(0, withAlpha(color, 0.42));
    glow.addColorStop(1, withAlpha(color, 0.12));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = body.lineWidth || 2.4;
    ctx.stroke();

    ctx.fillStyle = withAlpha(color, 0.85);
    ctx.beginPath();
    ctx.arc(center.x, center.y, Math.max(1.2, r * 0.16), 0, Math.PI * 2);
    ctx.fill();

    if (body.charge) {
      ctx.fillStyle = palette.isDark ? '#f8fafc' : '#0f172a';
      ctx.font = `800 ${Math.max(12, Math.min(20, r * 0.9))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(body.charge, center.x, center.y + 0.5);
    }
    ctx.restore();
  }

  drawBodyLabels(ctx, sim, mapper, palette) {
    sim.bodies.forEach((body) => {
      if (!body || body.hidden || !body.label) return;
      const c = mapper.toScreen(body.x, body.y);
      const rpx = Math.max(6, (body.radius || 0.3) * mapper.k);
      const y = c.y - rpx - 15;
      this.drawTag(ctx, body.label, c.x, y, body.color || '#0ea5e9', palette);
    });
  }

  drawVectors(ctx, sim, mapper, palette, flags) {
    const k = mapper.k;
    const anchors = sim.bodies.filter((b) => b && !b.hidden && !b.noVectors);

    const addVector = (body, key, vec, scale, color) => {
      if (!vec) return;
      const mag = Math.hypot(vec.x || 0, vec.y || 0);
      if (!Number.isFinite(mag) || mag < 1e-6) return;
      const base = mapper.toScreen(body.x, body.y);
      let px = mag * scale * k;
      px = Math.min(px, MAX_ARROW_PX);
      const ux = vec.x / mag;
      const uy = vec.y / mag;
      const tip = { x: base.x + ux * px, y: base.y - uy * px };
      this.drawArrow(ctx, base, tip, color, key === 'netForce' ? 3.2 : 2.6);
      if (flags.decomposition) {
        const cx = { x: tip.x, y: base.y };
        const cy = { x: base.x, y: tip.y };
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = withAlpha(color, 0.6);
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(cx.x, cx.y);
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(cy.x, cy.y);
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(cx.x, cy.y);
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(cy.x, base.y);
        ctx.stroke();
        ctx.restore();
      }
      const label = VECTOR_LABELS[key] || key;
      this.drawTag(ctx, label, tip.x + ux * 10, tip.y - uy * 10, color, palette, true);
    };

    anchors.forEach((body) => {
      if (flags.velocity && body.vel) {
        addVector(body, 'velocity', body.vel, sim.vectorScale.v, VECTOR_COLORS.velocity);
      }
      if (flags.acceleration && body.acc) {
        addVector(body, 'acceleration', body.acc, sim.vectorScale.a, VECTOR_COLORS.acceleration);
      }
      if (flags.netForce && body.netForce) {
        addVector(body, 'netForce', body.netForce, sim.vectorScale.F, VECTOR_COLORS.netForce);
      }
      if (flags.forces && body.forces) {
        FORCE_KEYS.forEach((key) => {
          const vec = body.forces[key];
          if (vec) addVector(body, key, vec, sim.vectorScale.F, VECTOR_COLORS[key] || '#64748b');
        });
      }
    });
  }

  drawArrow(ctx, from, to, color, width = 2.2) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const L = Math.hypot(dx, dy);
    if (L < 1.5) return;
    const ux = dx / L;
    const uy = dy / L;
    const head = Math.min(13, Math.max(8, L * 0.24));

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x - ux * head * 0.7, to.y - uy * head * 0.7);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - ux * head - uy * head * 0.42, to.y - uy * head + ux * head * 0.42);
    ctx.lineTo(to.x - ux * head + uy * head * 0.42, to.y - uy * head - ux * head * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawTag(ctx, text, x, y, color, palette, small = false, align = 'center') {
    const safeText = String(text);
    const font = `${small ? 700 : 800} ${small ? 12.5 : 13.5}px Inter, sans-serif`;
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(safeText).width + (small ? 11 : 13);
    const h = small ? 19 : 21;
    const bw = this._bounds ? this._bounds.w : ctx.canvas.width;
    const bh = this._bounds ? this._bounds.h : ctx.canvas.height;
    const anchorX = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    const bx = Math.max(3, Math.min(bw - w - 3, anchorX));
    const by = Math.max(3, Math.min(bh - h - 3, y - h / 2));
    ctx.fillStyle = palette.panel;
    ctx.strokeStyle = withAlpha(color, 0.55);
    ctx.lineWidth = 1;
    this.roundRect(ctx, bx, by, w, h, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(safeText, bx + w / 2, by + h / 2 + 0.6);
    ctx.restore();
  }

  drawHandles(ctx, sim, mapper, palette, hoverId, dragId) {
    if (!sim || typeof sim.getHandles !== 'function') return;
    let handles = [];
    try {
      handles = sim.getHandles() || [];
    } catch (_) {
      return;
    }
    if (!handles.length) return;

    handles.forEach((handle) => {
      if (!handle || !Number.isFinite(handle.x) || !Number.isFinite(handle.y)) return;
      const p = mapper.toScreen(handle.x, handle.y);
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
      const active = handle.id === dragId;
      const hover = handle.id === hoverId;
      const accent = palette.outline ? '#ffffff' : handle.color || '#38bdf8';
      const base = palette.outline ? 'rgba(255,255,255,0.72)' : palette.isDark ? 'rgba(226,232,240,0.72)' : 'rgba(15,23,42,0.6)';
      const radius = (active ? 10.5 : hover ? 9.5 : 9) + (Number(handle.r) || 0);

      ctx.save();
      // soft halo so the ring reads over dense field art
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius + 4, 0, Math.PI * 2);
      ctx.fillStyle = palette.outline ? 'rgba(0,0,0,0.55)' : palette.isDark ? 'rgba(2,6,23,0.32)' : 'rgba(255,255,255,0.5)';
      ctx.fill();

      ctx.globalAlpha = active || hover ? 1 : 0.86;
      ctx.strokeStyle = active || hover ? accent : base;
      ctx.lineWidth = active ? 2.6 : hover ? 2.2 : 1.8;
      if (!active && !hover) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // centre grip
      ctx.fillStyle = active || hover ? accent : base;
      ctx.beginPath();
      ctx.arc(p.x, p.y, active ? 3.4 : 2.5, 0, Math.PI * 2);
      ctx.fill();

      // four tick marks make the grip unmistakably draggable
      if (!active && !hover) {
        ctx.strokeStyle = base;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => {
          ctx.moveTo(p.x + dx * (radius + 1), p.y + dy * (radius + 1));
          ctx.lineTo(p.x + dx * (radius + 4.5), p.y + dy * (radius + 4.5));
        });
        ctx.stroke();
      }

      if (active || hover) {
        const label = handle.label || handle.id;
        // Sit the tag to the right of the grip: body labels already live directly
        // above their body, so centring the two collides on small objects.
        this.drawTag(ctx, label, p.x + radius + 11, p.y, accent, palette, true, 'left');
      }
      ctx.restore();
    });
  }

  drawGrid(ctx, sim, mapper, palette) {
    const view = sim.getView ? sim.getView() : { xMin: -10, xMax: 10, yMin: -5, yMax: 5 };
    const widthPx = Math.max(80, (view.xMax - view.xMin) * mapper.k);
    const heightPx = Math.max(80, (view.yMax - view.yMin) * mapper.k);
    const targetPx = 72;
    const span = Math.max(0.5, Math.min((widthPx / targetPx) * 0.5, (heightPx / targetPx) * 0.5) * 2);
    const raw = (view.xMax - view.xMin) / Math.max(1, Math.round(widthPx / targetPx));
    const pow = Math.pow(10, Math.floor(Math.log10(Math.max(1e-6, raw))));
    const mult = raw / pow;
    const step = (mult < 2 ? 1 : mult < 5 ? 2 : 5) * pow;

    const a = mapper.toScreen(view.xMin, view.yMin);
    const b = mapper.toScreen(view.xMax, view.yMax);
    const left = Math.min(a.x, b.x);
    const right = Math.max(a.x, b.x);
    const top = Math.min(a.y, b.y);
    const bottom = Math.max(a.y, b.y);

    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = palette.isDark ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.14)';
    ctx.beginPath();
    const x0 = Math.ceil(view.xMin / step) * step;
    for (let x = x0; x <= view.xMax + 1e-9; x += step) {
      const p = mapper.toScreen(x, 0);
      ctx.moveTo(p.x, top);
      ctx.lineTo(p.x, bottom);
    }
    const y0 = Math.ceil(view.yMin / step) * step;
    for (let y = y0; y <= view.yMax + 1e-9; y += step) {
      const p = mapper.toScreen(0, y);
      ctx.moveTo(left, p.y);
      ctx.lineTo(right, p.y);
    }
    ctx.stroke();

    // axes a touch stronger than the grid
    ctx.strokeStyle = palette.isDark ? 'rgba(226,232,240,0.32)' : 'rgba(51,65,85,0.28)';
    ctx.lineWidth = 1.3;
    const origin = mapper.toScreen(0, 0);
    ctx.beginPath();
    if (origin.y >= top && origin.y <= bottom) {
      ctx.moveTo(left, origin.y);
      ctx.lineTo(right, origin.y);
    }
    if (origin.x >= left && origin.x <= right) {
      ctx.moveTo(origin.x, top);
      ctx.lineTo(origin.x, bottom);
    }
    ctx.stroke();

    // scale bar, tucked just inside the lower-left of the world view
    const barPx = step * mapper.k;
    if (barPx > 18) {
      const bx = left + 18;
      const by = bottom - 18;
      ctx.strokeStyle = palette.isDark ? 'rgba(226,232,240,0.75)' : 'rgba(30,41,59,0.7)';
      ctx.fillStyle = palette.isDark ? 'rgba(226,232,240,0.92)' : 'rgba(30,41,59,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + barPx, by);
      ctx.moveTo(bx, by - 5);
      ctx.lineTo(bx, by + 5);
      ctx.moveTo(bx + barPx, by - 5);
      ctx.lineTo(bx + barPx, by + 5);
      ctx.stroke();
      ctx.font = '700 11.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      const unit = step >= 1 ? `${Number(step.toFixed(2))} m` : `${Number((step * 100).toFixed(1))} cm`;
      ctx.fillText(unit, bx, by - 8);
    }
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  drawTrails(ctx, sim, context) {
    const tracked = this.trackedBodies(sim);
    if (!tracked.length) return;
    const history = context.history;
    if (!history || history.length < 3) return;

    tracked.forEach((id) => {
      let color = '#0ea5e9';
      const live = sim.bodies.find((b) => b.id === id);
      if (live && live.color) color = live.color;

      ctx.save();
      ctx.setLineDash([2, 5]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = withAlpha(color, 0.58);
      ctx.beginPath();
      let started = false;
      history.forEach((snap, i) => {
        if (i % 2 !== 0) return;
        const b = snap.bodies && snap.bodies.find((x) => x.id === id);
        if (!b) {
          started = false;
          return;
        }
        const p = context.mapper.toScreen(b.x, b.y);
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      });
      ctx.stroke();
      ctx.restore();
    });
  }

  drawGhosts(ctx, sim, context) {
    const tracked = this.trackedBodies(sim);
    if (!tracked.length) return;
    const history = context.history;
    if (!history || history.length < 2) return;

    const ghostDt = sim.ghostDt || 0.3;
    const ticksPerGhost = Math.max(1, Math.round(ghostDt * 60));
    const samples = [];
    for (let i = 0; i < history.length; i += ticksPerGhost) samples.push(i);
    if (samples[samples.length - 1] !== history.length - 1) samples.push(history.length - 1);
    const recent = samples.slice(-16);

    tracked.forEach((id) => {
      let color = '#0ea5e9';
      let radius = 0.25;
      const live = sim.bodies.find((b) => b.id === id);
      if (live) {
        color = live.color || color;
        radius = live.radius || radius;
      }
      recent.forEach((idx, n) => {
        const snap = history[idx];
        const b = snap.bodies && snap.bodies.find((x) => x.id === id);
        if (!b) return;
        const p = context.mapper.toScreen(b.x, b.y);
        const r = Math.max(2.5, radius * context.mapper.k);
        const alpha = 0.1 + 0.18 * (n / recent.length);
        ctx.save();
        ctx.fillStyle = withAlpha(color, alpha);
        ctx.strokeStyle = withAlpha(color, alpha + 0.18);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (n === recent.length - 1) {
          ctx.fillStyle = withAlpha(color, 0.85);
          ctx.font = '600 11.5px Inter, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`t=${snap.t.toFixed(2)}s`, p.x + r + 3, p.y - r);
        }
        ctx.restore();
      });
    });
  }

  trackedBodies(sim) {
    if (sim.trackedIds && sim.trackedIds.length) return sim.trackedIds;
    return sim.bodies.filter((b) => b.track).map((b) => b.id);
  }

  drawMarkers(ctx, sim, mapper, palette) {
    const markers = sim.getMarkers ? sim.getMarkers() : [];
    markers.forEach((m) => {
      if (!m || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
      const p = mapper.toScreen(m.x, m.y);
      const color = m.color || '#0f766e';
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = withAlpha(color, 0.14);
      ctx.lineWidth = 1.4;
      ctx.setLineDash(m.dashed === false ? [] : [3, 3]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(p.x - 10, p.y);
      ctx.lineTo(p.x + 10, p.y);
      ctx.moveTo(p.x, p.y - 10);
      ctx.lineTo(p.x, p.y + 10);
      ctx.stroke();
      if (m.label) this.drawTag(ctx, m.label, p.x, p.y - 18, color, palette, true);
      ctx.restore();
    });
  }
}
