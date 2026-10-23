/**
 * OmniBoard Phase 1 — Procedural HTML5 Background Grid & Page Frame Renderer (`js/canvas/grid-renderer.js`)
 * Renders 6 procedural grids (`square`, `dot`, `ruled`, `isometric`, `music`, `none`),
 * the 1920x1080 standard reference frame, and the elastic world boundary.
 */

import { store } from '../core/state.js';

export class GridRenderer {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = this.canvas.getContext('2d');
  }

  resize(width, height) {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  render(viewportTransform) {
    if (!this.ctx) return;
    const state = store.getState();
    const theme = store.getThemeConfig(state.theme);
    const gridType = state.grid;
    const baseSpacing = Number(state.gridSize) || 50;

    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width === 0 || height === 0) return;

    const zoom = viewportTransform[0] || 1;
    const panX = viewportTransform[4] || 0;
    const panY = viewportTransform[5] || 0;

    const ctx = this.ctx;
    ctx.save();

    // 1. Fill base background color
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, width, height);

    // Compute visible world coordinate bounds
    const worldLeft = -panX / zoom;
    const worldTop = -panY / zoom;
    const worldRight = (width - panX) / zoom;
    const worldBottom = (height - panY) / zoom;

    // Adaptive LOD step so zoomed-out grids never choke frame rate
    let effectiveStep = baseSpacing;
    if (baseSpacing * zoom < 14) {
      effectiveStep = baseSpacing * 4;
    } else if (baseSpacing * zoom < 24) {
      effectiveStep = baseSpacing * 2;
    }

    // Apply world-to-screen transform for crisp procedural drawing
    ctx.translate(panX, panY);
    ctx.scale(zoom, zoom);

    // 2. Render active procedural grid
    switch (gridType) {
      case 'square':
        this.drawSquareGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, effectiveStep, zoom, theme);
        break;
      case 'dot':
        this.drawDotGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, effectiveStep, zoom, theme);
        break;
      case 'ruled':
        this.drawRuledGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, effectiveStep, zoom, theme);
        break;
      case 'isometric':
        this.drawIsometricGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, effectiveStep, zoom, theme);
        break;
      case 'music':
        this.drawMusicStaffGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, effectiveStep, zoom, theme);
        break;
      case 'none':
      default:
        break;
    }

    // 3. Draw Standard Reference Page Frame (1920 x 1080)
    const refW = state.referencePageSize.width;
    const refH = state.referencePageSize.height;
    ctx.strokeStyle = theme.pageBorder;
    ctx.lineWidth = 1.5 / zoom;
    ctx.setLineDash([8 / zoom, 6 / zoom]);
    ctx.strokeRect(0, 0, refW, refH);

    // Subtle label on top-left of standard 1920x1080 frame
    ctx.setLineDash([]);
    ctx.fillStyle = theme.pageBorder;
    ctx.font = `600 ${Math.max(10, 12 / zoom)}px -apple-system, sans-serif`;
    ctx.fillText('Standard Frame (1920×1080)', 10 / zoom, -8 / zoom);

    // 4. Draw Elastic World Boundary Frame
    const wb = state.worldBounds;
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
    ctx.lineWidth = 2 / zoom;
    ctx.setLineDash([14 / zoom, 8 / zoom]);
    ctx.strokeRect(wb.minX, wb.minY, wb.maxX - wb.minX, wb.maxY - wb.minY);

    ctx.restore();
  }

  drawSquareGrid(ctx, left, top, right, bottom, step, zoom, theme) {
    const startX = Math.floor(left / step) * step;
    const startY = Math.floor(top / step) * step;
    const majorEvery = step * 4;

    // Minor grid lines
    ctx.beginPath();
    ctx.strokeStyle = theme.gridMinor;
    ctx.lineWidth = 1 / zoom;
    for (let x = startX; x <= right; x += step) {
      if (Math.abs(x % majorEvery) > 0.01) {
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
      }
    }
    for (let y = startY; y <= bottom; y += step) {
      if (Math.abs(y % majorEvery) > 0.01) {
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
      }
    }
    ctx.stroke();

    // Major grid lines
    const majorStartX = Math.floor(left / majorEvery) * majorEvery;
    const majorStartY = Math.floor(top / majorEvery) * majorEvery;
    ctx.beginPath();
    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = 1.35 / zoom;
    for (let x = majorStartX; x <= right; x += majorEvery) {
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    for (let y = majorStartY; y <= bottom; y += majorEvery) {
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();
  }

  drawDotGrid(ctx, left, top, right, bottom, step, zoom, theme) {
    const startX = Math.floor(left / step) * step;
    const startY = Math.floor(top / step) * step;
    const dotRadius = Math.max(1.2, 1.8 / zoom);

    ctx.fillStyle = theme.gridMajor;
    ctx.beginPath();
    for (let x = startX; x <= right; x += step) {
      for (let y = startY; y <= bottom; y += step) {
        ctx.moveTo(x + dotRadius, y);
        ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }

  drawRuledGrid(ctx, left, top, right, bottom, step, zoom, theme) {
    const lineStep = step * 0.85;
    const startY = Math.floor(top / lineStep) * lineStep;

    ctx.beginPath();
    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = 1.15 / zoom;
    for (let y = startY; y <= bottom; y += lineStep) {
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();

    // Vertical notebook margin line at x = 140
    ctx.beginPath();
    ctx.strokeStyle = theme.marginLine;
    ctx.lineWidth = 2 / zoom;
    ctx.moveTo(140, top);
    ctx.lineTo(140, bottom);
    ctx.stroke();
  }

  drawIsometricGrid(ctx, left, top, right, bottom, step, zoom, theme) {
    const rowHeight = step * Math.sin(Math.PI / 3); // step * sqrt(3)/2
    const startY = Math.floor(top / rowHeight) * rowHeight;
    const startX = Math.floor(left / step) * step;

    ctx.beginPath();
    ctx.strokeStyle = theme.gridMinor;
    ctx.lineWidth = 1 / zoom;

    // Horizontal lines
    for (let y = startY; y <= bottom; y += rowHeight) {
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }

    // 60-degree & 120-degree diagonals
    const diagSpan = (bottom - top) / Math.tan(Math.PI / 3);
    const minDiagX = startX - Math.ceil(diagSpan / step) * step;
    const maxDiagX = right + Math.ceil(diagSpan / step) * step;

    for (let x = minDiagX; x <= maxDiagX; x += step) {
      ctx.moveTo(x, top);
      ctx.lineTo(x + diagSpan, bottom);

      ctx.moveTo(x, top);
      ctx.lineTo(x - diagSpan, bottom);
    }
    ctx.stroke();
  }

  drawMusicStaffGrid(ctx, left, top, right, bottom, step, zoom, theme) {
    const lineGap = Math.max(10, step * 0.28);
    const staffBlockHeight = lineGap * 4 + lineGap * 5.5;
    const startY = Math.floor(top / staffBlockHeight) * staffBlockHeight;

    ctx.beginPath();
    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = 1.2 / zoom;

    for (let baseY = startY; baseY <= bottom; baseY += staffBlockHeight) {
      for (let lineIdx = 0; lineIdx < 5; lineIdx++) {
        const y = baseY + lineIdx * lineGap;
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
      }
    }
    ctx.stroke();
  }
}