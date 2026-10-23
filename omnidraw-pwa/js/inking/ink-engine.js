/**
 * OmniBoard Phase 2 (Step 2.1) — Freehand Pen & Chisel Highlighter Engine (`js/inking/ink-engine.js`)
 * Implements:
 * - High-precision Freehand Pen with decimation smoothing and Auto-Contrast neutral ink support
 * - Multiply-blend Chisel Highlighter (`strokeLineCap: 'square'`, `strokeLineJoin: 'bevel'`)
 */

import { store } from '../core/state.js';
import { generateOmniId } from '../canvas/custom-objects.js';

const NEUTRAL_INK_HEX = '#1e293b';

/**
 * Converts a 6-digit hex color and alpha (0..1) into an `rgba(r, g, b, a)` string
 * so live `contextTop` brush previews render with accurate translucency.
 */
export function hexToRgba(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') return `rgba(30, 41, 59, ${alpha})`;
  const cleaned = hex.replace('#', '').trim();
  const fullHex =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const num = parseInt(fullHex, 16);
  if (Number.isNaN(num)) return hex;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export class InkEngine {
  constructor(boardManager) {
    this.boardManager = boardManager;
    this.canvas = boardManager.canvas;
    this.pencilBrush = null;

    this.init();
  }

  init() {
    const fabric = window.fabric;
    this.pencilBrush = new fabric.PencilBrush(this.canvas);
    this.pencilBrush.decimate = 1.6;

    // Intercept finished freehand paths created by PencilBrush
    this.canvas.on('path:created', (opt) => {
      this.handlePathCreated(opt);
    });

    // Re-sync brush whenever ink settings or board theme changes
    store.subscribe('ink:changed', () => {
      this.syncBrushWithState();
    });

    store.subscribe('theme:changed', () => {
      this.syncBrushWithState();
    });
  }

  /**
   * Resolves the effective stroke color for the Pen tool.
   * If the user selected the Auto-Contrast swatch (`#1e293b`), it writes in white chalk (`#f8fafc`)
   * on dark themes and deep slate (`#1e293b`) on light themes.
   */
  getEffectivePenColor(rawHex) {
    const isDarkTheme = store.getThemeConfig().isDark;
    const normalized = (rawHex || '').trim().toLowerCase();
    if (normalized === NEUTRAL_INK_HEX || normalized === '#f8fafc' || normalized === '#000000') {
      return isDarkTheme ? '#f8fafc' : '#1e293b';
    }
    return rawHex;
  }

  isNeutralAutoContrastColor(rawHex) {
    const normalized = (rawHex || '').trim().toLowerCase();
    return normalized === NEUTRAL_INK_HEX || normalized === '#f8fafc' || normalized === '#000000';
  }

  /**
   * Synchronizes `canvas.isDrawingMode` and `canvas.freeDrawingBrush` with the current tool and `inkSettings`.
   */
  syncBrushWithState() {
    if (!this.canvas) return;
    const state = store.getState();
    const tool = state.activeTool;
    const ink = state.inkSettings;

    // Pause freehand drawing if user is holding Spacebar to pan
    if (this.boardManager.isSpacePressed || this.boardManager.isPanning) {
      this.canvas.isDrawingMode = false;
      return;
    }

    if (tool === 'pen') {
      this.canvas.isDrawingMode = true;
      this.canvas.freeDrawingBrush = this.pencilBrush;

      const effectiveColor = this.getEffectivePenColor(ink.penColor);
      this.pencilBrush.color = effectiveColor;
      this.pencilBrush.width = Number(ink.penWidth) || 4;
      this.pencilBrush.decimate = Number(ink.penSmoothing) || 1.6;
      this.pencilBrush.strokeLineCap = 'round';
      this.pencilBrush.strokeLineJoin = 'round';
      this.canvas.freeDrawingCursor = 'crosshair';
    } else if (tool === 'highlighter') {
      this.canvas.isDrawingMode = true;
      this.canvas.freeDrawingBrush = this.pencilBrush;

      const rgbaPreview = hexToRgba(ink.highlighterColor, ink.highlighterOpacity || 0.42);
      this.pencilBrush.color = rgbaPreview;
      this.pencilBrush.width = Number(ink.highlighterWidth) || 26;
      this.pencilBrush.decimate = 2.2;
      this.pencilBrush.strokeLineCap = 'square';
      this.pencilBrush.strokeLineJoin = 'bevel';
      this.canvas.freeDrawingCursor = 'crosshair';
    } else {
      this.canvas.isDrawingMode = false;
    }
  }

  disableDrawingMode() {
    if (this.canvas) {
      this.canvas.isDrawingMode = false;
    }
  }

  /**
   * Styles and tags newly drawn Pen or Chisel Highlighter paths upon `path:created`.
   */
  handlePathCreated(opt) {
    const path = opt.path;
    if (!path) return;

    const state = store.getState();
    const tool = state.activeTool;
    const ink = state.inkSettings;
    const isDarkTheme = store.getThemeConfig().isDark;

    if (tool === 'highlighter') {
      const solidHex = ink.highlighterColor || '#facc15';
      const opacity = Number(ink.highlighterOpacity) || 0.42;

      path.set({
        omniId: generateOmniId('hl'),
        omniType: 'highlighter-stroke',
        omniLocked: false,
        infiniteCloner: false,
        autoContrast: false,
        baseStrokeColor: solidHex,
        baseFillColor: null,
        disappearingInk: false,
        createdAt: Date.now(),
        stroke: solidHex,
        opacity,
        strokeLineCap: 'square',
        strokeLineJoin: 'bevel',
        globalCompositeOperation: isDarkTheme ? 'source-over' : 'multiply',
        selectable: false,
        evented: false,
        perPixelTargetFind: true
      });
    } else {
      // Standard Freehand Pen Stroke
      const isAutoContrast = this.isNeutralAutoContrastColor(ink.penColor);
      const effectiveStroke = this.getEffectivePenColor(ink.penColor);

      path.set({
        omniId: generateOmniId('pen'),
        omniType: 'pen-stroke',
        omniLocked: false,
        infiniteCloner: false,
        autoContrast: isAutoContrast,
        baseStrokeColor: ink.penColor,
        baseFillColor: null,
        disappearingInk: false,
        createdAt: Date.now(),
        stroke: effectiveStroke,
        opacity: 1.0,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        globalCompositeOperation: 'source-over',
        selectable: false,
        evented: false,
        perPixelTargetFind: true
      });
    }

    path.setCoords();
    this.boardManager.onInkStrokeCreated(path);
  }
}