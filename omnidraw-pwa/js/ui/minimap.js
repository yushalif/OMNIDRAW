/**
 * OmniBoard Phase 1 — Interactive Bottom-Right Viewport Radar Minimap (`js/ui/minimap.js`)
 * Renders the elastic world boundary, standard 1920x1080 page frame, live object bounding boxes,
 * and the current camera viewport rectangle. Supports click-and-drag radar navigation.
 */

import { store } from '../core/state.js';

export class MinimapUI {
  constructor(boardManager) {
    this.boardManager = boardManager;
    this.canvas = document.getElementById('minimap-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.bodyEl = document.getElementById('minimap-body');
    this.coordsEl = document.getElementById('minimap-coords');
    this.btnFitEl = document.getElementById('btn-minimap-fit');
    this.btnToggleEl = document.getElementById('btn-minimap-toggle');

    this.isDraggingRadar = false;
    this.isCollapsed = false;

    this.init();
  }

  init() {
    this.btnFitEl.addEventListener('click', () => {
      this.boardManager.fitReferencePageToViewport();
    });

    this.btnToggleEl.addEventListener('click', () => {
      this.isCollapsed = !this.isCollapsed;
      this.bodyEl.classList.toggle('hidden', this.isCollapsed);
      this.btnToggleEl.textContent = this.isCollapsed ? '+' : '−';
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.isDraggingRadar = true;
      this.canvas.setPointerCapture(e.pointerId);
      this.navigateFromMinimapEvent(e);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDraggingRadar) return;
      this.navigateFromMinimapEvent(e);
    });

    this.canvas.addEventListener('pointerup', (e) => {
      this.isDraggingRadar = false;
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch (_) {
        // Ignore if not captured
      }
    });

    store.subscribe('canvas:rendered', () => {
      this.render();
    });

    store.subscribe('world:changed', () => {
      this.render();
    });

    this.render();
  }

  getRadarTransform() {
    const wb = store.getState().worldBounds;
    const worldW = Math.max(1000, wb.maxX - wb.minX);
    const worldH = Math.max(800, wb.maxY - wb.minY);

    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const pad = 8;

    const scale = Math.min((cw - pad * 2) / worldW, (ch - pad * 2) / worldH);
    const offsetX = (cw - worldW * scale) / 2 - wb.minX * scale;
    const offsetY = (ch - worldH * scale) / 2 - wb.minY * scale;

    return { scale, offsetX, offsetY, wb };
  }

  navigateFromMinimapEvent(e) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const { scale, offsetX, offsetY } = this.getRadarTransform();

    const worldX = (mx - offsetX) / scale;
    const worldY = (my - offsetY) / scale;

    this.boardManager.centerViewportOnWorldPoint(worldX, worldY);
    this.coordsEl.textContent = `Center: (${Math.round(worldX)}, ${Math.round(worldY)})`;
  }

  render() {
    if (this.isCollapsed || !this.ctx || !this.boardManager.canvas) return;

    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const state = store.getState();
    const theme = store.getThemeConfig(state.theme);

    ctx.clearRect(0, 0, cw, ch);

    const { scale, offsetX, offsetY, wb } = this.getRadarTransform();

    // 1. Draw Elastic World Area
    const wx = wb.minX * scale + offsetX;
    const wy = wb.minY * scale + offsetY;
    const ww = (wb.maxX - wb.minX) * scale;
    const wh = (wb.maxY - wb.minY) * scale;

    ctx.fillStyle = theme.background;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(wx, wy, ww, wh);

    // 2. Draw Standard 1920x1080 Reference Frame
    const rx = offsetX;
    const ry = offsetY;
    const rw = state.referencePageSize.width * scale;
    const rh = state.referencePageSize.height * scale;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.setLineDash([]);

    // 3. Draw Canvas Objects
    const objects = this.boardManager.canvas.getObjects();
    for (const obj of objects) {
      const br = obj.getBoundingRect(true, true);
      const ox = br.left * scale + offsetX;
      const oy = br.top * scale + offsetY;
      const ow = Math.max(3, br.width * scale);
      const oh = Math.max(3, br.height * scale);

      ctx.fillStyle = obj.omniLocked
        ? '#f59e0b'
        : obj.infiniteCloner
        ? '#10b981'
        : '#3b82f6';
      ctx.fillRect(ox, oy, ow, oh);
    }

    // 4. Draw Current Camera Viewport Rectangle
    const vpt = this.boardManager.canvas.viewportTransform;
    const zoom = vpt[0] || 1;
    const viewWorldLeft = -vpt[4] / zoom;
    const viewWorldTop = -vpt[5] / zoom;
    const viewWorldW = this.boardManager.canvas.getWidth() / zoom;
    const viewWorldH = this.boardManager.canvas.getHeight() / zoom;

    const vx = viewWorldLeft * scale + offsetX;
    const vy = viewWorldTop * scale + offsetY;
    const vw = viewWorldW * scale;
    const vh = viewWorldH * scale;

    ctx.fillStyle = 'rgba(59, 130, 246, 0.18)';
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(vx, vy, vw, vh);
  }
}