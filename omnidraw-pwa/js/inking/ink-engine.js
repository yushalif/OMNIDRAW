/**
 * OmniBoard PWA — Phase 2 (Step 2.1): Inking & Erasing Engine
 * Implements:
 * 1. High-Precision Freehand Pen (with automatic theme-aware `autoContrast: true` for neutral dark/light ink)
 * 2. Multiply-Blend Chisel Highlighter (`ChiselHighlighterBrush` with square/bevel nib & `globalCompositeOperation: 'multiply'`)
 * 3. Baseline Laser Ink & Eraser sweep handlers (ready for Step 2.2 & Step 2.3 expansion)
 */

import { store, THEMES, TOOL_MODES, INK_PALETTES } from '../core/state.js';
import {
  CUSTOM_FABRIC_PROPS,
  generateOmniId,
  isNeutralContrastColor
} from '../canvas/custom-objects.js';

/**
 * Convert a 6-digit hex color string to rgba(r, g, b, alpha)
 */
export function hexToRgba(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') return `rgba(250, 204, 21, ${alpha})`;
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length !== 6) return hex;
  const num = parseInt(cleaned, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Define custom Fabric.js v5.3.0 ChiselHighlighterBrush
 * Renders live upper-canvas stroke with `globalCompositeOperation = 'multiply'`
 * and produces a finalized `fabric.Path` with chisel square caps, bevel joins, and multiply blending.
 */
function createChiselHighlighterBrush(fabricCanvas) {
  const brush = new window.fabric.PencilBrush(fabricCanvas);
  brush.decimate = 0.5;
  brush.strokeLineCap = 'square';
  brush.strokeLineJoin = 'bevel';

  // Override live upper-canvas brush styling to apply multiply blending & chisel cap while drawing
  const originalSetBrushStyles = brush._setBrushStyles.bind(brush);
  brush._setBrushStyles = function (ctx) {
    originalSetBrushStyles(ctx);
    const hlSettings = store.getState().ink.highlighter;
    ctx.strokeStyle = hexToRgba(hlSettings.color, hlSettings.opacity);
    ctx.lineWidth = hlSettings.width;
    ctx.lineCap = hlSettings.chisel ? 'square' : 'round';
    ctx.lineJoin = hlSettings.chisel ? 'bevel' : 'round';
    ctx.globalCompositeOperation = 'multiply';
  };

  return brush;
}

class InkEngine {
  constructor() {
    this.canvas = null;
    this.boardManager = null;
    this.penBrush = null;
    this.highlighterBrush = null;
    this.laserBrush = null;

    // Step 2.1 baseline eraser pointer tracking (expanded in Step 2.3)
    this.isErasing = false;
    this.erasedDuringSweep = false;

    this._onPathCreated = this._onPathCreated.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
  }

  /**
   * Initialize the Inking Engine on the active Fabric.js v5.3.0 canvas instance
   */
  init(fabricCanvas, boardManager) {
    this.canvas = fabricCanvas;
    this.boardManager = boardManager;

    this.penBrush = new window.fabric.PencilBrush(this.canvas);
    this.penBrush.decimate = 0.4;
    this.penBrush.strokeLineCap = 'round';
    this.penBrush.strokeLineJoin = 'round';

    this.highlighterBrush = createChiselHighlighterBrush(this.canvas);

    this.laserBrush = new window.fabric.PencilBrush(this.canvas);
    this.laserBrush.decimate = 0.35;
    this.laserBrush.strokeLineCap = 'round';
    this.laserBrush.strokeLineJoin = 'round';

    // Bind Fabric events
    this.canvas.on('path:created', this._onPathCreated);
    this.canvas.on('mouse:down', this._onMouseDown);
    this.canvas.on('mouse:move', this._onMouseMove);
    this.canvas.on('mouse:up', this._onMouseUp);

    // Subscribe to state changes for tool, ink parameters, and theme
    store.subscribe('tool', () => this.syncCanvasMode());
    store.subscribe('ink', () => this.syncBrushParameters());
    store.subscribe('theme', () => this.syncBrushParameters());

    this.syncBrushParameters();
    this.syncCanvasMode();
  }

  /**
   * Synchronize Fabric's `isDrawingMode` and `freeDrawingBrush` with the current tool
   * Respects temporary Pan overrides (Spacebar / Middle-Click) managed by BoardManager.
   */
  syncCanvasMode(forcePanOverride = false) {
    if (!this.canvas) return;

    if (forcePanOverride) {
      this.canvas.isDrawingMode = false;
      this.canvas.selection = false;
      this.canvas.defaultCursor = 'grab';
      return;
    }

    const { activeTool } = store.getState();

    switch (activeTool) {
      case TOOL_MODES.PEN:
        this.syncBrushParameters();
        this.canvas.freeDrawingBrush = this.penBrush;
        this.canvas.isDrawingMode = true;
        this.canvas.selection = false;
        this.canvas.defaultCursor = 'crosshair';
        this.canvas.discardActiveObject();
        this.canvas.requestRenderAll();
        break;

      case TOOL_MODES.HIGHLIGHTER:
        this.syncBrushParameters();
        this.canvas.freeDrawingBrush = this.highlighterBrush;
        this.canvas.isDrawingMode = true;
        this.canvas.selection = false;
        this.canvas.defaultCursor = 'crosshair';
        this.canvas.discardActiveObject();
        this.canvas.requestRenderAll();
        break;

      case TOOL_MODES.LASER:
        this.syncBrushParameters();
        this.canvas.freeDrawingBrush = this.laserBrush;
        this.canvas.isDrawingMode = true;
        this.canvas.selection = false;
        this.canvas.defaultCursor = 'crosshair';
        this.canvas.discardActiveObject();
        this.canvas.requestRenderAll();
        break;

      case TOOL_MODES.ERASER:
        this.canvas.isDrawingMode = false;
        this.canvas.selection = false;
        this.canvas.defaultCursor = 'cell';
        this.canvas.discardActiveObject();
        this._setObjectsSelectable(false);
        this.canvas.requestRenderAll();
        break;

      case TOOL_MODES.PAN:
        this.canvas.isDrawingMode = false;
        this.canvas.selection = false;
        this.canvas.defaultCursor = 'grab';
        this._setObjectsSelectable(false);
        this.canvas.requestRenderAll();
        break;

      case TOOL_MODES.SELECT:
      default:
        this.canvas.isDrawingMode = false;
        this.canvas.selection = true;
        this.canvas.defaultCursor = 'default';
        this._setObjectsSelectable(true);
        this.canvas.requestRenderAll();
        break;
    }
  }

  /**
   * Enable or disable object target selection when switching between Select and Pan/Eraser modes
   */
  _setObjectsSelectable(selectable) {
    if (!this.canvas) return;
    this.canvas.forEachObject((obj) => {
      if (obj.disappearingInk) {
        obj.selectable = false;
        obj.evented = false;
        return;
      }
      obj.selectable = selectable;
      obj.evented = true;
    });
  }

  /**
   * Push updated color, width, opacity, and theme-contrast parameters to the Fabric brushes
   */
  syncBrushParameters() {
    if (!this.canvas || !this.penBrush || !this.highlighterBrush || !this.laserBrush) {
      return;
    }

    const state = store.getState();
    const themeObj = THEMES[state.theme] || THEMES.daylight;
    const { pen, highlighter, laser } = state.ink;

    // 1. Configure Freehand Pen Brush
    let activePenColor = pen.color;
    if (pen.swatchId === 'neutral' || isNeutralContrastColor(pen.color)) {
      activePenColor = themeObj.defaultStroke;
    }
    this.penBrush.color = activePenColor;
    this.penBrush.width = Number(pen.width) || 4;
    this.penBrush.decimate = Number(pen.smoothing) || 0.4;

    // 2. Configure Multiply-Blend Chisel Highlighter Brush
    this.highlighterBrush.color = hexToRgba(highlighter.color, highlighter.opacity);
    this.highlighterBrush.width = Number(highlighter.width) || 28;
    this.highlighterBrush.strokeLineCap = highlighter.chisel ? 'square' : 'round';
    this.highlighterBrush.strokeLineJoin = highlighter.chisel ? 'bevel' : 'round';

    // 3. Configure Laser Ink Brush
    this.laserBrush.color = laser.color || '#ff2a54';
    this.laserBrush.width = Number(laser.width) || 6;
    this.laserBrush.shadow = new window.fabric.Shadow({
      color: laser.color || '#ff2a54',
      blur: 14,
      offsetX: 0,
      offsetY: 0
    });
  }

  /**
   * Handle `path:created` from Fabric.js freehand drawing modes
   * Stamps all required `CUSTOM_FABRIC_PROPS` and applies tool-specific rendering properties.
   */
  _onPathCreated(opt) {
    const path = opt?.path;
    if (!path || !this.canvas) return;

    const state = store.getState();
    const { activeTool, theme, ink } = state;
    const themeObj = THEMES[theme] || THEMES.daylight;

    // Common OmniBoard metadata properties (AGENTS.md Section 3)
    path.set({
      omniId: generateOmniId('stroke'),
      omniLocked: false,
      infiniteCloner: false,
      baseFillColor: null,
      createdAt: Date.now(),
      perPixelTargetFind: true,
      targetFindTolerance: 6
    });

    if (activeTool === TOOL_MODES.PEN) {
      const isNeutral =
        ink.pen.swatchId === 'neutral' || isNeutralContrastColor(ink.pen.color);
      const shouldAutoContrast = Boolean(ink.pen.autoContrast && isNeutral);
      const strokeColor = shouldAutoContrast ? themeObj.defaultStroke : ink.pen.color;

      path.set({
        omniType: 'pen-stroke',
        autoContrast: shouldAutoContrast,
        baseStrokeColor: shouldAutoContrast ? '#1e293b' : ink.pen.color,
        disappearingInk: false,
        stroke: strokeColor,
        strokeWidth: Number(ink.pen.width) || 4,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        fill: null,
        globalCompositeOperation: 'source-over'
      });

      store.updateTelemetry({
        objectCount: this.canvas.getObjects().length,
        lastAction: `Pen Stroke (${path.strokeWidth}px)`
      });
    } else if (activeTool === TOOL_MODES.HIGHLIGHTER) {
      const rgbaStroke = hexToRgba(ink.highlighter.color, ink.highlighter.opacity);

      path.set({
        omniType: 'highlighter-stroke',
        autoContrast: false,
        baseStrokeColor: rgbaStroke,
        disappearingInk: false,
        stroke: rgbaStroke,
        strokeWidth: Number(ink.highlighter.width) || 28,
        strokeLineCap: ink.highlighter.chisel ? 'square' : 'round',
        strokeLineJoin: ink.highlighter.chisel ? 'bevel' : 'round',
        fill: null,
        globalCompositeOperation: 'multiply'
      });

      store.updateTelemetry({
        objectCount: this.canvas.getObjects().length,
        lastAction: `Chisel Highlighter (${path.strokeWidth}px, multiply)`
      });
    } else if (activeTool === TOOL_MODES.LASER) {
      // Baseline disappearing laser behavior (expanded in Step 2.2)
      path.set({
        omniType: 'laser-stroke',
        autoContrast: false,
        baseStrokeColor: ink.laser.color,
        disappearingInk: true,
        selectable: false,
        evented: false,
        stroke: ink.laser.color,
        strokeWidth: Number(ink.laser.width) || 6,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        fill: null,
        shadow: new window.fabric.Shadow({
          color: ink.laser.color,
          blur: 16,
          offsetX: 0,
          offsetY: 0
        })
      });

      this._animateLaserPath(path, ink.laser);
      return; // Never record disappearingInk in History or expand world bounds
    }

    path.setCoords();
    this.canvas.requestRenderAll();

    // Notify BoardManager to check elastic world expansion & record Undo history
    if (this.boardManager) {
      this.boardManager.checkElasticBoundsForObject(path);
      this.boardManager.commitHistorySnapshot('Ink Stroke Created');
    }
  }

  /**
   * Temporary Laser Ink pulse & 500ms fade animation (Step 2.2 preview support)
   */
  _animateLaserPath(path, laserConfig) {
    if (!this.canvas || !path) return;
    let pulse = 0;
    const totalPulses = laserConfig.pulseCount || 3;

    const pulseInterval = setInterval(() => {
      if (!this.canvas || !this.canvas.getObjects().includes(path)) {
        clearInterval(pulseInterval);
        return;
      }
      pulse += 1;
      path.set('opacity', pulse % 2 === 1 ? 0.35 : 1.0);
      this.canvas.requestRenderAll();

      if (pulse >= totalPulses * 2) {
        clearInterval(pulseInterval);
        const startTime = performance.now();
        const duration = laserConfig.fadeDuration || 500;

        const fadeStep = (now) => {
          const progress = Math.min(1, (now - startTime) / duration);
          path.set('opacity', 1 - progress);
          this.canvas.requestRenderAll();
          if (progress < 1) {
            requestAnimationFrame(fadeStep);
          } else {
            this.canvas.remove(path);
            this.canvas.requestRenderAll();
          }
        };
        requestAnimationFrame(fadeStep);
      }
    }, 110);
  }

  // --- Baseline Eraser Sweep Support (Step 2.1 Foundation for Step 2.3) ---

  _onMouseDown(opt) {
    const { activeTool } = store.getState();
    if (activeTool !== TOOL_MODES.ERASER) return;
    if (this.boardManager && this.boardManager.isPanning) return;

    this.isErasing = true;
    this.erasedDuringSweep = false;
    this._eraseAtPointer(opt);
  }

  _onMouseMove(opt) {
    if (!this.isErasing) return;
    const { activeTool } = store.getState();
    if (activeTool !== TOOL_MODES.ERASER) return;

    this._eraseAtPointer(opt);
  }

  _onMouseUp() {
    if (!this.isErasing) return;
    this.isErasing = false;

    if (this.erasedDuringSweep && this.boardManager) {
      this.boardManager.commitHistorySnapshot('Erased Objects');
      store.updateTelemetry({
        objectCount: this.canvas.getObjects().length,
        lastAction: 'Eraser Sweep Completed'
      });
    }
    this.erasedDuringSweep = false;
  }

  _eraseAtPointer(opt) {
    if (!this.canvas) return;
    const pointer = this.canvas.getPointer(opt.e);
    const eraserSettings = store.getState().ink.eraser;
    const radius =
      (eraserSettings.mode === 'palm' ? eraserSettings.size * 2.2 : eraserSettings.size) /
      (this.canvas.getZoom() || 1);

    const objects = this.canvas.getObjects().slice();
    for (let i = objects.length - 1; i >= 0; i--) {
      const obj = objects[i];
      if (obj.omniLocked || obj.disappearingInk) continue;

      const bound = obj.getBoundingRect(true, true);
      const closestX = Math.max(bound.left, Math.min(pointer.x, bound.left + bound.width));
      const closestY = Math.max(bound.top, Math.min(pointer.y, bound.top + bound.height));
      const dx = pointer.x - closestX;
      const dy = pointer.y - closestY;

      if (dx * dx + dy * dy <= radius * radius) {
        this.canvas.remove(obj);
        this.erasedDuringSweep = true;
      }
    }

    if (this.erasedDuringSweep) {
      this.canvas.requestRenderAll();
    }
  }
}

export const inkEngine = new InkEngine();
export default inkEngine;