/**
 * OmniBoard PWA — Bottom-Right Interactive Radar Minimap (js/ui/minimap.js)
 * Matches Screenshot 1: "🧭 Radar Minimap" with "Center" and "-" buttons and "Drag radar to pan viewport" footer.
 * Allowed imports: state.js
 */

import { store, resolveBoardTheme, resolveAutoContrastColor } from '../core/state.js';

export class MinimapRadar {
  constructor(panelEl, canvasEl, boardManager) {
    this.panelEl = panelEl;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.boardManager = boardManager;
    this.bodyEl = document.getElementById('minimap-body');
    this.centerBtn = document.getElementById('btn-minimap-center');
    this.minimizeBtn = document.getElementById('btn-minimap-minimize');
    this.isDragging = false;
    this.isCollapsed = false;

    this.panelEl.classList.toggle('hidden', !store.getState().minimapVisible);
    this.bindEvents();
    this.render();
  }

  bindEvents() {
    const navigateFromEvent = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const mt = this.computeMapTransform();
      if (!mt) return;

      const worldX = (clickX - mt.offsetX) / mt.scale + mt.minX;
      const worldY = (clickY - mt.offsetY) / mt.scale + mt.minY;
      this.boardManager.panWorldCenterTo(worldX, worldY);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.isDragging = true;
      navigateFromEvent(e);
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      navigateFromEvent(e);
    });

    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });

    if (this.centerBtn) {
      this.centerBtn.addEventListener('click', () => {
        this.boardManager.fitReferenceFrame(true);
      });
    }

    if (this.minimizeBtn) {
      this.minimizeBtn.addEventListener('click', () => {
        this.isCollapsed = !this.isCollapsed;
        if (this.bodyEl) {
          this.bodyEl.classList.toggle('hidden', this.isCollapsed);
        }
        this.minimizeBtn.textContent = this.isCollapsed ? '+' : '−';
      });
    }

    let lastMinimapTick = 0;
    store.on('canvas:rendered', () => {
      if (this.boardManager.inkEngine?.isDrawing || this.boardManager.isPanning) return;
      const now = performance.now();
      if (now - lastMinimapTick < 150) return;
      lastMinimapTick = now;
      this.render();
    });
    store.on('world:expanded', () => this.render());
    store.on('minimap:visibility', (state) => {
      this.panelEl.classList.toggle('hidden', !state.minimapVisible);
      if (state.minimapVisible) this.render();
    });
  }

  computeMapTransform() {
    const wb = store.getState().worldBounds;
    const worldW = Math.max(1920, wb.maxX - wb.minX);
    const worldH = Math.max(1080, wb.maxY - wb.minY);
    const pad = 6;
    const availW = this.canvas.width - pad * 2;
    const availH = this.canvas.height - pad * 2;
    const scale = Math.min(availW / worldW, availH / worldH);

    const offsetX = (this.canvas.width - worldW * scale) / 2;
    const offsetY = (this.canvas.height - worldH * scale) / 2;

    return {
      minX: wb.minX,
      minY: wb.minY,
      worldW,
      worldH,
      scale,
      offsetX,
      offsetY
    };
  }

  render() {
    const state = store.getState();
    if (!state.minimapVisible || this.isCollapsed) return;

    const ctx = this.ctx;
    const theme = resolveBoardTheme(state.theme, state.customBgColor);
    const mt = this.computeMapTransform();

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw world surface with current theme background color
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw 1920x1080 Reference Frame dashed outline
    const refX = mt.offsetX + (0 - mt.minX) * mt.scale;
    const refY = mt.offsetY + (0 - mt.minY) * mt.scale;
    ctx.save();
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(refX, refY, 1920 * mt.scale, 1080 * mt.scale);
    ctx.restore();

    // Draw accurate stroke centerlines and object footprints
    const fabricCanvas = this.boardManager.canvas;
    const objects = fabricCanvas.getObjects();
    const contrastColor = resolveAutoContrastColor(state.theme, state.customBgColor);

    for (let i = 0; i < objects.length; i += 1) {
      const obj = objects[i];
      if (!obj.visible || obj.disappearingInk || obj.omniType === 'web-embed') continue;

      const visColor = obj.autoContrast
        ? contrastColor
        : (obj.stroke && obj.stroke !== 'transparent' ? obj.stroke : null) ||
          (typeof obj.fill === 'string' && obj.fill !== 'transparent' ? obj.fill : null) ||
          '#38bdf8';

      if (Array.isArray(obj.centerlinePoints) && obj.centerlinePoints.length > 1) {
        const matrix = obj.calcTransformMatrix();
        const pOff = obj.pathOffset || { x: 0, y: 0 };
        ctx.save();
        ctx.strokeStyle = visColor;
        ctx.lineWidth = Math.max(1.2, (obj.baseStrokeWidth || obj.strokeWidth || 4) * mt.scale);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const step = Math.max(1, Math.floor(obj.centerlinePoints.length / 40));
        for (let k = 0; k < obj.centerlinePoints.length; k += step) {
          const pt = obj.centerlinePoints[k];
          const lx = pt.x - pOff.x;
          const ly = pt.y - pOff.y;
          const wx = matrix[0] * lx + matrix[2] * ly + matrix[4];
          const wy = matrix[1] * lx + matrix[3] * ly + matrix[5];
          const mx = mt.offsetX + (wx - mt.minX) * mt.scale;
          const my = mt.offsetY + (wy - mt.minY) * mt.scale;
          if (k === 0) ctx.moveTo(mx, my);
          else ctx.lineTo(mx, my);
        }
        ctx.stroke();
        ctx.restore();
      } else {
        const br = obj.getBoundingRect(false, true);
        const ox = mt.offsetX + (br.left - mt.minX) * mt.scale;
        const oy = mt.offsetY + (br.top - mt.minY) * mt.scale;
        const ow = Math.max(3, br.width * mt.scale);
        const oh = Math.max(3, br.height * mt.scale);
        ctx.strokeStyle = visColor;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(ox, oy, ow, oh);
      }
    }
    // Draw live blue viewport radar box
    const vpt = fabricCanvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const viewWorldLeft = -vpt[4] / zoom;
    const viewWorldTop = -vpt[5] / zoom;
    const viewWorldW = fabricCanvas.getWidth() / zoom;
    const viewWorldH = fabricCanvas.getHeight() / zoom;

    const vx = mt.offsetX + (viewWorldLeft - mt.minX) * mt.scale;
    const vy = mt.offsetY + (viewWorldTop - mt.minY) * mt.scale;
    const vw = viewWorldW * mt.scale;
    const vh = viewWorldH * mt.scale;

    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(59, 130, 246, 0.16)';
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeRect(vx, vy, vw, vh);
  }
}

export default MinimapRadar;