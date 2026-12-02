/**
 * OmniBoard PWA — Procedural HTML5 2D Background Grid Renderer (js/canvas/grid-renderer.js)
 * Renders 6 procedural grids ('none', 'square', 'dot', 'ruled', 'isometric', 'music')
 * with selectable Grid Size (25px, 50px Std, 100px), 1920x1080 reference frame, and elastic world bounds.
 * Allowed imports: state.js
 */

import { store, resolveBoardTheme } from '../core/state.js';

export class GridRenderer {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = this.canvas.getContext('2d');
    this.width = window.innerWidth;
    this.height = window.innerHeight - 48;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.resize();
  }

  resize(width = window.innerWidth, height = window.innerHeight - 48) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.render();
  }

  render(viewportTransform = null) {
    const ctx = this.ctx;
    if (!ctx) return;

    const state = store.getState();
    const theme = resolveBoardTheme(state.theme, state.customBgColor);
    const gridMode = state.grid || 'none';
    const baseSize = Number(state.gridSize) || 50;
    const thickness = Number(state.gridThickness) || 1.8;
    const zoom = viewportTransform ? viewportTransform[0] : state.zoom || 1;
    const panX = viewportTransform ? viewportTransform[4] : state.panX || 0;
    const panY = viewportTransform ? viewportTransform[5] : state.panY || 0;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Fill solid theme background
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, this.width, this.height);

    // Compute visible world rectangle
    const worldLeft = -panX / zoom;
    const worldTop = -panY / zoom;
    const worldRight = (this.width - panX) / zoom;
    const worldBottom = (this.height - panY) / zoom;

    // Apply viewportTransform in 2D context
    ctx.translate(panX, panY);
    ctx.scale(zoom, zoom);

    // Adaptive LOD step multiplier for low zoom levels
    let lodFactor = 1;
    if (zoom < 0.28) {
      lodFactor = 4;
    } else if (zoom < 0.55) {
      lodFactor = 2;
    }

    const step = baseSize * lodFactor;

    if (gridMode === 'square') {
      this.drawSquareGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    } else if (gridMode === 'dot') {
      this.drawDotGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    } else if (gridMode === 'ruled') {
      this.drawRuledGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    } else if (gridMode === 'isometric') {
      this.drawIsometricGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    } else if (gridMode === 'music') {
      this.drawMusicGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    }

    this.drawBoundaries(ctx, state, zoom, theme);

    ctx.restore();
  }

  drawSquareGrid(ctx, left, top, right, bottom, zoom, minorStep, theme, thickness = 1.8) {
    const invZoom = 1 / zoom;

    const startIdxX = Math.floor(left / minorStep);
    const endIdxX = Math.ceil(right / minorStep);
    const startIdxY = Math.floor(top / minorStep);
    const endIdxY = Math.ceil(bottom / minorStep);

    ctx.lineWidth = Math.max(0.75, thickness * 0.72) * invZoom;

    // Minor lines (non-multiples of 5 -> 5x5 grid squares)
    ctx.beginPath();
    ctx.strokeStyle = theme.gridMinor;
    for (let i = startIdxX; i <= endIdxX; i++) {
      if (i % 5 !== 0) {
        const x = i * minorStep;
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
      }
    }
    for (let j = startIdxY; j <= endIdxY; j++) {
      if (j % 5 !== 0) {
        const y = j * minorStep;
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
      }
    }
    ctx.stroke();

    // Major lines (multiples of 5 -> true 5x5 major blocks)
    ctx.beginPath();
    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = Math.max(1.1, thickness * 1.15) * invZoom;
    for (let i = startIdxX; i <= endIdxX; i++) {
      if (i % 5 === 0) {
        const x = i * minorStep;
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
      }
    }
    for (let j = startIdxY; j <= endIdxY; j++) {
      if (j % 5 === 0) {
        const y = j * minorStep;
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
      }
    }
    ctx.stroke();
  }

  drawDotGrid(ctx, left, top, right, bottom, zoom, step, theme, thickness = 1.8) {
    const startX = Math.floor(left / step) * step;
    const endX = Math.ceil(right / step) * step;
    const startY = Math.floor(top / step) * step;
    const endY = Math.ceil(bottom / step) * step;
    const radius = Math.max((1.0 + thickness * 0.55) / zoom, 1.1);

    ctx.fillStyle = theme.gridMajor;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += step) {
      for (let y = startY; y <= endY; y += step) {
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }

  drawRuledGrid(ctx, left, top, right, bottom, zoom, step, theme, thickness = 1.8) {
    const lineSpacing = Math.max(20, step * 0.8);
    const startY = Math.floor(top / lineSpacing) * lineSpacing;
    const endY = Math.ceil(bottom / lineSpacing) * lineSpacing;
    const invZoom = 1 / zoom;

    ctx.beginPath();
    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = Math.max(1.0, thickness) * invZoom;
    for (let y = startY; y <= endY; y += lineSpacing) {
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.strokeStyle = theme.marginLine;
    ctx.lineWidth = Math.max(1.6, thickness * 1.35) * invZoom;
    ctx.moveTo(140, top);
    ctx.lineTo(140, bottom);
    ctx.stroke();
  }

  drawIsometricGrid(ctx, left, top, right, bottom, zoom, spacing, theme, thickness = 1.8) {
    const invZoom = 1 / zoom;
    const tan30 = Math.tan(Math.PI / 6);

    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = Math.max(0.9, thickness * 0.85) * invZoom;

    const startX = Math.floor(left / spacing) * spacing;
    const endX = Math.ceil(right / spacing) * spacing;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += spacing) {
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }

    const widthSpan = right - left;
    const dy = widthSpan * tan30;
    const diagStepY = spacing * tan30 * 2;
    const startY = Math.floor((top - dy) / diagStepY) * diagStepY;
    const endY = Math.ceil((bottom + dy) / diagStepY) * diagStepY;

    for (let y = startY; y <= endY; y += diagStepY) {
      ctx.moveTo(left, y);
      ctx.lineTo(right, y + dy);
      ctx.moveTo(left, y);
      ctx.lineTo(right, y - dy);
    }
    ctx.stroke();
  }

  drawMusicGrid(ctx, left, top, right, bottom, zoom, step, theme, thickness = 1.8) {
    const lineGap = Math.max(10, step * 0.28);
    const staffBlock = lineGap * 11;
    const startBlock = Math.floor(top / staffBlock) * staffBlock;
    const endBlock = Math.ceil(bottom / staffBlock) * staffBlock;
    const invZoom = 1 / zoom;

    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = Math.max(1.0, thickness * 0.95) * invZoom;
    ctx.beginPath();

    for (let base = startBlock; base <= endBlock; base += staffBlock) {
      const offsetTop = base + lineGap * 3;
      for (let i = 0; i < 5; i += 1) {
        const y = offsetTop + i * lineGap;
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
      }
    }
    ctx.stroke();
  }

  drawBoundaries(ctx, state, zoom, theme) {
    if (!state.showCanvasFrame) return;
    
    const invZoom = 1 / zoom;
    const refW = state.referenceFrame.width;
    const refH = state.referenceFrame.height;
    const wb = state.worldBounds;

    // Elastic World Bounds
    ctx.save();
    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = 1.2 * invZoom;
    ctx.setLineDash([8 * invZoom, 6 * invZoom]);
    ctx.strokeRect(wb.minX, wb.minY, wb.maxX - wb.minX, wb.maxY - wb.minY);
    ctx.restore();

    // Standard 1920x1080 Reference Frame
    ctx.save();
    ctx.strokeStyle = theme.frameBorder;
    ctx.lineWidth = 1.5 * invZoom;
    ctx.setLineDash([7 * invZoom, 6 * invZoom]);
    ctx.strokeRect(0, 0, refW, refH);
    ctx.restore();
  }
}

export default GridRenderer;