/**
 * OmniBoard Phase 2 (Step 2.1) — Fabric.js v5.3.0 Board Manager (`js/canvas/board-manager.js`)
 * Integrates:
 * - Phase 1 Elastic OpenBoard Canvas, Pan/Zoom, 400ms Hold Menu, Infinite Cloner, Guarded Thumbnails
 * - Phase 2 (Step 2.1) InkEngine (Freehand Pen & Multiply-Blend Chisel Highlighter)
 * - Spacebar / Middle-Click pan pause & resume while in drawing modes
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  registerCustomFabricDefaults,
  generateOmniId,
  applyObjectLockState,
  applyInfiniteClonerState,
  applyThemeAutoContrastToObject,
  hydrateCustomObjectBehaviors,
  createTestShapesBatch
} from './custom-objects.js';
import { GridRenderer } from './grid-renderer.js';
import { InkEngine } from '../inking/ink-engine.js';

const MIN_ZOOM = 0.15;
const MAX_ZOOM = 5.0;
const HOLD_DURATION_MS = 400;
const HOLD_MOVE_TOLERANCE_PX = 7;

export class BoardManager {
  constructor({ stageEl, gridCanvasEl, fabricCanvasEl, holdIndicatorEl, holdRingProgressEl }) {
    this.stageEl = stageEl;
    this.gridRenderer = new GridRenderer(gridCanvasEl);
    this.fabricCanvasEl = fabricCanvasEl;
    this.holdIndicatorEl = holdIndicatorEl;
    this.holdRingProgressEl = holdRingProgressEl;

    this.canvas = null;
    this.inkEngine = null;
    this.laserInk = null;     // Hook for Step 2.2
    this.eraserEngine = null; // Hook for Step 2.3

    this.isPanning = false;
    this.isSpacePressed = false;
    this.lastPanClient = { x: 0, y: 0 };

    this.isGeneratingThumbnail = false;
    this.thumbnailTimer = null;

    // 400ms Press-and-Hold state
    this.holdTimer = null;
    this.holdRaf = null;
    this.holdStartTime = 0;
    this.holdStartScreen = { x: 0, y: 0 };
    this.holdTarget = null;

    // Infinite Cloner drag state
    this.clonerSourceInfo = null;
    this.isDraggingInfiniteCloner = false;

    // Touch pinch/pan state
    this.touchState = {
      active: false,
      initialDistance: 0,
      initialZoom: 1,
      lastCenter: { x: 0, y: 0 }
    };

    this.init();
  }

  init() {
    registerCustomFabricDefaults();

    const rect = this.stageEl.getBoundingClientRect();
    this.gridRenderer.resize(rect.width, rect.height);

    this.canvas = new window.fabric.Canvas(this.fabricCanvasEl, {
      width: rect.width,
      height: rect.height,
      preserveObjectStacking: true,
      stopContextMenu: true,
      fireRightClick: true,
      fireMiddleClick: true,
      selection: true,
      enableRetinaScaling: true
    });

    // Initialize Phase 2.1 Inking Engine
    this.inkEngine = new InkEngine(this);

    store.updateHoldStatus('Idle (Hold object 400ms or Right-Click)');

    const initialPage = store.getActivePage();
    this.canvas.setViewportTransform([...initialPage.viewportTransform]);
    this.gridRenderer.render(this.canvas.viewportTransform);

    this.bindFabricEvents();
    this.bindNativeDOMEvents();
    this.bindStoreEvents();

    // Seed initial page with interactive test shapes
    this.spawnTestShapes({ recordHistory: false, showNotification: false });
    historyManager.initPage(initialPage.id, this.canvas);
    this.scheduleActivePageThumbnail();
    this.syncObjectCount();
  }

  bindFabricEvents() {
    this.canvas.on('after:render', () => {
      if (this.isGeneratingThumbnail) return;
      this.gridRenderer.render(this.canvas.viewportTransform);
      this.drawObjectStatusBadges();
      store.emit('canvas:rendered', {
        vpt: this.canvas.viewportTransform,
        objects: this.canvas.getObjects()
      });
    });

    this.canvas.on('mouse:down', (opt) => this.handleMouseDown(opt));
    this.canvas.on('mouse:move', (opt) => this.handleMouseMove(opt));
    this.canvas.on('mouse:up', (opt) => this.handleMouseUp(opt));
    this.canvas.on('mouse:wheel', (opt) => this.handleMouseWheel(opt));

    this.canvas.on('object:moving', (opt) => this.handleObjectMoving(opt));
    this.canvas.on('object:scaling', () => this.cancelHoldDetection());
    this.canvas.on('object:rotating', () => this.cancelHoldDetection());
    this.canvas.on('object:modified', (opt) => this.handleObjectModified(opt));

    this.canvas.on('selection:created', () => this.handleSelectionChange());
    this.canvas.on('selection:updated', () => this.handleSelectionChange());
    this.canvas.on('selection:cleared', () => this.handleSelectionChange());
  }

  drawObjectStatusBadges() {
    const ctx = this.canvas.contextContainer;
    if (!ctx) return;

    const objects = this.canvas.getObjects();
    for (const obj of objects) {
      if (!obj.omniLocked && !obj.infiniteCloner) continue;

      obj.setCoords();
      const tl = obj.oCoords?.tl;
      const tr = obj.oCoords?.tr;
      if (!tl || !tr) continue;

      const badgeX = tr.x - 4;
      const badgeY = tr.y - 6;
      const badgeText = [obj.omniLocked ? '🔒' : '', obj.infiniteCloner ? '∞' : '']
        .filter(Boolean)
        .join(' ');

      ctx.save();
      ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, sans-serif';
      const textWidth = ctx.measureText(badgeText).width;
      const pillW = textWidth + 10;
      const pillH = 18;

      ctx.fillStyle = obj.omniLocked
        ? 'rgba(245, 158, 11, 0.92)'
        : 'rgba(16, 185, 129, 0.92)';
      ctx.beginPath();
      ctx.roundRect(badgeX - pillW / 2, badgeY - pillH / 2, pillW, pillH, 9);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, badgeX, badgeY + 1);
      ctx.restore();
    }
  }

  bindNativeDOMEvents() {
    window.addEventListener('resize', () => this.handleResize());

    const upperCanvas = this.canvas.upperCanvasEl;
    upperCanvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (store.getState().activeTool !== 'select') return;
      const target = this.canvas.findTarget(e, false);
      if (target) {
        this.canvas.setActiveObject(target);
        this.canvas.renderAll();
        this.handleSelectionChange();
        store.emit('contextmenu:open', {
          target,
          clientX: e.clientX,
          clientY: e.clientY,
          trigger: 'Right-Click'
        });
      }
    });

    upperCanvas.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
    upperCanvas.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
    upperCanvas.addEventListener('touchend', () => this.handleTouchEnd());
  }

  bindStoreEvents() {
    store.subscribe('tool:changed', (tool) => {
      this.applyToolMode(tool);
    });

    store.subscribe('theme:changed', (themeConfig) => {
      this.canvas.getObjects().forEach((obj) => {
        applyThemeAutoContrastToObject(obj, themeConfig.isDark);
      });
      this.canvas.renderAll();
      this.scheduleActivePageThumbnail();
    });

    store.subscribe('grid:changed', () => {
      this.gridRenderer.render(this.canvas.viewportTransform);
      this.scheduleActivePageThumbnail();
    });
  }

  /**
   * Configures canvas interactivity, object selectability, and drawing brushes whenever the tool changes.
   */
  applyToolMode(tool) {
    this.cancelHoldDetection();
    store.emit('contextmenu:close');

    const isSelect = tool === 'select';
    const isPan = tool === 'pan';
    const isPenOrHighlighter = tool === 'pen' || tool === 'highlighter';

    if (!isSelect) {
      this.canvas.discardActiveObject();
      this.handleSelectionChange();
    }

    this.canvas.selection = isSelect;
    this.canvas.forEachObject((obj) => {
      obj.selectable = isSelect;
      obj.evented = isSelect;
    });

    if (isPenOrHighlighter) {
      this.inkEngine.syncBrushWithState();
    } else {
      this.inkEngine.disableDrawingMode();
      if (isPan) {
        this.canvas.defaultCursor = 'grab';
      } else if (tool === 'laser' || tool === 'eraser') {
        this.canvas.defaultCursor = 'crosshair';
      } else {
        this.canvas.defaultCursor = 'default';
      }
    }

    this.canvas.renderAll();
  }

  /**
   * Called by `main.js` when the Spacebar is held or released so users can pan seamlessly
   * even while the Pen or Highlighter tool is active.
   */
  setSpacePanning(isPressed) {
    if (this.isSpacePressed === isPressed) return;
    this.isSpacePressed = isPressed;

    if (isPressed) {
      this.inkEngine.disableDrawingMode();
      this.canvas.selection = false;
      this.canvas.defaultCursor = 'grab';
    } else {
      this.applyToolMode(store.getState().activeTool);
    }
  }

  /**
   * Callback invoked by `InkEngine` whenever a freehand Pen or Highlighter stroke finishes.
   */
  onInkStrokeCreated(pathObj) {
    this.checkAndExpandElasticBounds(pathObj);
    this.syncObjectCount();
    const activePage = store.getActivePage();
    historyManager.recordState(activePage.id, this.canvas);
    this.canvas.renderAll();
    this.scheduleActivePageThumbnail();
  }

  handleResize() {
    if (!this.stageEl || !this.canvas) return;
    const rect = this.stageEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    this.gridRenderer.resize(rect.width, rect.height);
    this.canvas.setDimensions({ width: rect.width, height: rect.height });
    this.canvas.renderAll();
  }

  getClientCoordinates(nativeEvent) {
    if (!nativeEvent) return { x: 0, y: 0 };
    if (nativeEvent.touches && nativeEvent.touches.length > 0) {
      return {
        x: nativeEvent.touches[0].clientX,
        y: nativeEvent.touches[0].clientY
      };
    }
    if (nativeEvent.changedTouches && nativeEvent.changedTouches.length > 0) {
      return {
        x: nativeEvent.changedTouches[0].clientX,
        y: nativeEvent.changedTouches[0].clientY
      };
    }
    return {
      x: nativeEvent.clientX ?? 0,
      y: nativeEvent.clientY ?? 0
    };
  }

  handleMouseDown(opt) {
    const evt = opt.e;
    const clientPos = this.getClientCoordinates(evt);

    store.emit('contextmenu:close');

    const isMiddleClick = evt && (evt.button === 1 || opt.button === 2);
    const isRightClick = evt && (evt.button === 2 || opt.button === 3);

    if (isRightClick) {
      return;
    }

    const activeTool = store.getState().activeTool;

    // Allow Pan tool, Spacebar+Drag, or Middle-Mouse drag in ANY tool mode
    if (activeTool === 'pan' || this.isSpacePressed || isMiddleClick) {
      this.isPanning = true;
      this.inkEngine.disableDrawingMode();
      this.canvas.selection = false;
      this.canvas.defaultCursor = 'grabbing';
      this.lastPanClient = clientPos;
      return;
    }

    // If Pen or Highlighter is active, Fabric's PencilBrush handles drawing natively
    if (activeTool === 'pen' || activeTool === 'highlighter') {
      return;
    }

    // Hooks for Step 2.2 (Laser Ink) and Step 2.3 (Multi-Mode Eraser)
    if (activeTool === 'laser') {
      if (this.laserInk) {
        this.laserInk.onMouseDown(opt);
      } else {
        store.emit('toast:show', '🔦 Laser Ink path animation will activate in Step 2.2!');
      }
      return;
    }

    if (activeTool === 'eraser') {
      if (this.eraserEngine) {
        this.eraserEngine.onMouseDown(opt);
      } else {
        store.emit('toast:show', '🧹 Multi-Mode Eraser engine will activate in Step 2.3!');
      }
      return;
    }

    // Select Mode: Do NOT trigger 400ms hold timer if clicking a resize or rotation handle
    if (opt.transform && opt.transform.corner) {
      this.cancelHoldDetection('Transforming via handle');
      return;
    }

    const target = opt.target;
    if (!target) {
      return;
    }

    if (target.infiniteCloner && !target.omniLocked && target.type !== 'activeSelection') {
      this.clonerSourceInfo = {
        target,
        left: target.left,
        top: target.top,
        angle: target.angle,
        scaleX: target.scaleX,
        scaleY: target.scaleY,
        flipX: target.flipX,
        flipY: target.flipY
      };
      this.isDraggingInfiniteCloner = false;
    } else {
      this.clonerSourceInfo = null;
      this.isDraggingInfiniteCloner = false;
    }

    this.startHoldDetection(target, clientPos);
  }

  handleMouseMove(opt) {
    const evt = opt.e;
    const clientPos = this.getClientCoordinates(evt);

    if (this.isPanning) {
      const dx = clientPos.x - this.lastPanClient.x;
      const dy = clientPos.y - this.lastPanClient.y;
      this.lastPanClient = clientPos;
      this.panByDelta(dx, dy);
      return;
    }

    const activeTool = store.getState().activeTool;
    if (activeTool === 'laser' && this.laserInk) {
      this.laserInk.onMouseMove(opt);
      return;
    }
    if (activeTool === 'eraser' && this.eraserEngine) {
      this.eraserEngine.onMouseMove(opt);
      return;
    }

    if (this.holdTimer) {
      const dist = Math.hypot(
        clientPos.x - this.holdStartScreen.x,
        clientPos.y - this.holdStartScreen.y
      );
      if (dist > HOLD_MOVE_TOLERANCE_PX) {
        this.cancelHoldDetection('Cancelled (Pointer dragged)');
      }
    }
  }

  handleMouseUp(opt) {
    if (this.isPanning) {
      this.isPanning = false;
      this.applyToolMode(store.getState().activeTool);
      this.scheduleActivePageThumbnail();
      return;
    }

    const activeTool = store.getState().activeTool;
    if (activeTool === 'laser' && this.laserInk) {
      this.laserInk.onMouseUp(opt);
      return;
    }
    if (activeTool === 'eraser' && this.eraserEngine) {
      this.eraserEngine.onMouseUp(opt);
      return;
    }

    if (this.holdTimer) {
      this.cancelHoldDetection('Idle (Hold object 400ms or Right-Click)');
    }

    if (this.isDraggingInfiniteCloner && this.clonerSourceInfo) {
      const movedObj = this.clonerSourceInfo.target;
      applyInfiniteClonerState(movedObj, false);
      movedObj.omniId = generateOmniId('clone');
      movedObj.createdAt = Date.now();
      this.checkAndExpandElasticBounds(movedObj);

      const activePage = store.getActivePage();
      historyManager.recordState(activePage.id, this.canvas);
      this.syncObjectCount();
      this.handleSelectionChange();
      this.canvas.renderAll();
      this.scheduleActivePageThumbnail();
      store.emit('toast:show', '∞ Infinite Cloner spawned a new copy!');
    }

    this.clonerSourceInfo = null;
    this.isDraggingInfiniteCloner = false;
  }

  startHoldDetection(target, clientPos) {
    this.cancelHoldDetection();
    this.holdTarget = target;
    this.holdStartScreen = { ...clientPos };
    this.holdStartTime = performance.now();

    store.updateHoldStatus(`Holding... (0 / ${HOLD_DURATION_MS}ms)`);

    if (this.holdIndicatorEl && this.holdRingProgressEl) {
      this.holdIndicatorEl.style.left = `${clientPos.x}px`;
      this.holdIndicatorEl.style.top = `${clientPos.y}px`;
      this.holdIndicatorEl.classList.remove('hidden');
      this.holdRingProgressEl.style.strokeDashoffset = '125.6';
    }

    const animateRing = (now) => {
      if (!this.holdTimer) return;
      const elapsed = Math.min(HOLD_DURATION_MS, now - this.holdStartTime);
      const progress = elapsed / HOLD_DURATION_MS;
      const dashOffset = 125.6 * (1 - progress);
      if (this.holdRingProgressEl) {
        this.holdRingProgressEl.style.strokeDashoffset = `${dashOffset}`;
      }
      store.updateHoldStatus(`Holding... (${Math.round(elapsed)} / ${HOLD_DURATION_MS}ms)`);
      if (elapsed < HOLD_DURATION_MS) {
        this.holdRaf = requestAnimationFrame(animateRing);
      }
    };
    this.holdRaf = requestAnimationFrame(animateRing);

    this.holdTimer = setTimeout(() => {
      this.holdTimer = null;
      if (this.holdRaf) cancelAnimationFrame(this.holdRaf);
      if (this.holdIndicatorEl) this.holdIndicatorEl.classList.add('hidden');

      if (this.holdTarget) {
        this.canvas.setActiveObject(this.holdTarget);
        this.canvas.renderAll();
        this.handleSelectionChange();

        store.updateHoldStatus(`Triggered! (${HOLD_DURATION_MS}ms Hold Menu Open)`);
        store.emit('contextmenu:open', {
          target: this.holdTarget,
          clientX: this.holdStartScreen.x,
          clientY: this.holdStartScreen.y,
          trigger: `${HOLD_DURATION_MS}ms Hold`
        });
      }
    }, HOLD_DURATION_MS);
  }

  cancelHoldDetection(reasonText = 'Idle (Hold object 400ms or Right-Click)') {
    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    if (this.holdRaf) {
      cancelAnimationFrame(this.holdRaf);
      this.holdRaf = null;
    }
    if (this.holdIndicatorEl) {
      this.holdIndicatorEl.classList.add('hidden');
    }
    this.holdTarget = null;
    store.updateHoldStatus(reasonText);
  }

  handleObjectMoving(opt) {
    const obj = opt.target;
    if (!obj) return;

    if (
      this.clonerSourceInfo &&
      this.clonerSourceInfo.target === obj &&
      !this.isDraggingInfiniteCloner
    ) {
      const distMoved = Math.hypot(
        obj.left - this.clonerSourceInfo.left,
        obj.top - this.clonerSourceInfo.top
      );
      if (distMoved > 4) {
        this.isDraggingInfiniteCloner = true;
        const src = this.clonerSourceInfo;

        obj.clone((clonedTemplate) => {
          clonedTemplate.set({
            left: src.left,
            top: src.top,
            angle: src.angle,
            scaleX: src.scaleX,
            scaleY: src.scaleY,
            flipX: src.flipX,
            flipY: src.flipY,
            omniId: generateOmniId('cloner_src'),
            omniType: obj.omniType || 'cloner',
            omniLocked: false,
            infiniteCloner: true,
            autoContrast: obj.autoContrast !== false,
            createdAt: Date.now()
          });
          applyInfiniteClonerState(clonedTemplate, true);
          this.canvas.add(clonedTemplate);
          this.canvas.bringToFront(obj);
          this.canvas.renderAll();
        }, CUSTOM_FABRIC_PROPS);
      }
    }
  }

  handleObjectModified(opt) {
    const obj = opt.target;
    if (obj) {
      this.checkAndExpandElasticBounds(obj);
    }
    const activePage = store.getActivePage();
    historyManager.recordState(activePage.id, this.canvas);
    this.canvas.renderAll();
    this.scheduleActivePageThumbnail();
  }

  checkAndExpandElasticBounds(obj) {
    if (!obj) return;
    const br = obj.getBoundingRect(true, true);
    const wb = { ...store.getState().worldBounds };
    const margin = 220;
    const step = 900;
    let expanded = false;

    if (br.left - margin < wb.minX) {
      wb.minX = Math.floor(br.left - step);
      expanded = true;
    }
    if (br.top - margin < wb.minY) {
      wb.minY = Math.floor(br.top - step);
      expanded = true;
    }
    if (br.left + br.width + margin > wb.maxX) {
      wb.maxX = Math.ceil(br.left + br.width + step);
      expanded = true;
    }
    if (br.top + br.height + margin > wb.maxY) {
      wb.maxY = Math.ceil(br.top + br.height + step);
      expanded = true;
    }

    if (expanded) {
      store.updateWorldBounds(wb);
      this.gridRenderer.render(this.canvas.viewportTransform);
      store.emit('toast:show', '⛶ Elastic Canvas automatically expanded!');
    }
  }

  expandWorldBoundsManually(padding = 600) {
    const wb = { ...store.getState().worldBounds };
    wb.minX -= padding;
    wb.minY -= padding;
    wb.maxX += padding;
    wb.maxY += padding;
    store.updateWorldBounds(wb);
    this.canvas.renderAll();
    store.emit('toast:show', `⛶ Expanded World Bounds to ${wb.maxX - wb.minX}×${wb.maxY - wb.minY}px`);
  }

  handleMouseWheel(opt) {
    const evt = opt.e;
    evt.preventDefault();
    evt.stopPropagation();

    const delta = evt.deltaY;
    let nextZoom = this.canvas.getZoom() * Math.pow(0.999, delta);
    nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));

    const point = new window.fabric.Point(evt.offsetX, evt.offsetY);
    this.zoomToPoint(point, nextZoom);
  }

  zoomToPoint(point, nextZoom) {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
    this.canvas.zoomToPoint(point, clamped);
    const vpt = this.canvas.viewportTransform;
    store.updateViewport(clamped, vpt[4], vpt[5]);
    this.canvas.renderAll();
  }

  zoomByFactor(factor) {
    const center = new window.fabric.Point(this.canvas.getWidth() / 2, this.canvas.getHeight() / 2);
    this.zoomToPoint(center, this.canvas.getZoom() * factor);
  }

  resetZoom100() {
    const center = new window.fabric.Point(this.canvas.getWidth() / 2, this.canvas.getHeight() / 2);
    this.zoomToPoint(center, 1.0);
  }

  fitReferencePageToViewport() {
    const { width: refW, height: refH } = store.getState().referencePageSize;
    const viewW = this.canvas.getWidth();
    const viewH = this.canvas.getHeight();
    const pad = 80;

    const scaleX = (viewW - pad * 2) / refW;
    const scaleY = (viewH - pad * 2) / refH;
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(scaleX, scaleY)));

    const panX = (viewW - refW * nextZoom) / 2;
    const panY = (viewH - refH * nextZoom) / 2;

    this.canvas.setViewportTransform([nextZoom, 0, 0, nextZoom, panX, panY]);
    store.updateViewport(nextZoom, panX, panY);
    this.canvas.renderAll();
  }

  panByDelta(dx, dy) {
    const vpt = this.canvas.viewportTransform;
    vpt[4] += dx;
    vpt[5] += dy;
    this.canvas.setViewportTransform(vpt);
    store.updateViewport(vpt[0], vpt[4], vpt[5]);
    this.canvas.renderAll();
  }

  centerViewportOnWorldPoint(worldX, worldY) {
    const zoom = this.canvas.getZoom();
    const viewW = this.canvas.getWidth();
    const viewH = this.canvas.getHeight();
    const panX = viewW / 2 - worldX * zoom;
    const panY = viewH / 2 - worldY * zoom;

    this.canvas.setViewportTransform([zoom, 0, 0, zoom, panX, panY]);
    store.updateViewport(zoom, panX, panY);
    this.canvas.renderAll();
  }

  handleTouchStart(e) {
    if (e.touches.length === 2) {
      e.preventDefault();
      this.cancelHoldDetection();
      this.inkEngine.disableDrawingMode();
      const [t1, t2] = e.touches;
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const center = {
        x: (t1.clientX + t2.clientX) / 2,
        y: (t1.clientY + t2.clientY) / 2
      };
      this.touchState = {
        active: true,
        initialDistance: Math.max(10, dist),
        initialZoom: this.canvas.getZoom(),
        lastCenter: center
      };
    }
  }

  handleTouchMove(e) {
    if (this.touchState.active && e.touches.length === 2) {
      e.preventDefault();
      const [t1, t2] = e.touches;
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const center = {
        x: (t1.clientX + t2.clientX) / 2,
        y: (t1.clientY + t2.clientY) / 2
      };

      const dx = center.x - this.touchState.lastCenter.x;
      const dy = center.y - this.touchState.lastCenter.y;
      this.touchState.lastCenter = center;

      this.panByDelta(dx, dy);

      const scaleFactor = dist / this.touchState.initialDistance;
      const rect = this.stageEl.getBoundingClientRect();
      const point = new window.fabric.Point(center.x - rect.left, center.y - rect.top);
      this.zoomToPoint(point, this.touchState.initialZoom * scaleFactor);
    }
  }

  handleTouchEnd() {
    if (this.touchState.active) {
      this.touchState.active = false;
      this.applyToolMode(store.getState().activeTool);
    }
  }

  handleSelectionChange() {
    const active = this.canvas.getActiveObject();
    if (!active) {
      store.updateSelectionInfo(null);
      return;
    }

    store.updateSelectionInfo({
      omniId: active.omniId || 'multi_selection',
      type: active.type,
      omniType: active.omniType || active.type,
      omniLocked: Boolean(active.omniLocked),
      infiniteCloner: Boolean(active.infiniteCloner),
      autoContrast: active.autoContrast !== false
    });
  }

  spawnTestShapes({ recordHistory = true, showNotification = true } = {}) {
    // Switch to select mode when spawning test shapes so user can immediately interact with them
    if (store.getState().activeTool !== 'select') {
      store.setTool('select');
    }

    const isDark = store.getThemeConfig().isDark;
    const vpt = this.canvas.viewportTransform;
    const zoom = vpt[0] || 1;
    const centerWorld = {
      x: (this.canvas.getWidth() / 2 - vpt[4]) / zoom,
      y: (this.canvas.getHeight() / 2 - vpt[5]) / zoom
    };

    const shapes = createTestShapesBatch(isDark, centerWorld);
    shapes.forEach((shape) => {
      this.canvas.add(shape);
      this.checkAndExpandElasticBounds(shape);
    });

    this.canvas.setActiveObject(shapes[0]);
    this.canvas.renderAll();
    this.syncObjectCount();
    this.handleSelectionChange();

    if (recordHistory) {
      const activePage = store.getActivePage();
      historyManager.recordState(activePage.id, this.canvas);
      this.scheduleActivePageThumbnail();
    }
    if (showNotification) {
      store.emit('toast:show', '✨ Spawned 5 QA Test Shapes (Hold 400ms on any shape for Note 3 Menu)');
    }
  }

  clearActivePage() {
    this.canvas.discardActiveObject();
    this.canvas.clear();
    const activePage = store.getActivePage();
    historyManager.recordState(activePage.id, this.canvas);
    this.syncObjectCount();
    this.handleSelectionChange();
    this.canvas.renderAll();
    this.scheduleActivePageThumbnail();
    store.emit('toast:show', '🗑️ Cleared active page');
  }

  executeContextMenuAction(action) {
    const active = this.canvas.getActiveObject();
    if (!active) return;

    const activePage = store.getActivePage();

    switch (action) {
      case 'toggle-lock': {
        const nextLock = !active.omniLocked;
        if (active.type === 'activeSelection') {
          active.getObjects().forEach((o) => applyObjectLockState(o, nextLock));
        }
        applyObjectLockState(active, nextLock);
        store.emit('toast:show', nextLock ? '🔒 Object Locked (Hold 400ms to Unlock)' : '🔓 Object Unlocked');
        break;
      }
      case 'clone': {
        active.clone((cloned) => {
          this.canvas.discardActiveObject();
          cloned.set({
            left: active.left + 28,
            top: active.top + 28,
            omniId: generateOmniId('clone'),
            omniLocked: false,
            infiniteCloner: false,
            autoContrast: active.autoContrast !== false,
            createdAt: Date.now()
          });
          if (cloned.type === 'activeSelection') {
            cloned.canvas = this.canvas;
            cloned.forEachObject((obj) => {
              obj.omniId = generateOmniId('clone_item');
              applyObjectLockState(obj, false);
              this.canvas.add(obj);
            });
            cloned.setCoords();
          } else {
            applyObjectLockState(cloned, false);
            this.canvas.add(cloned);
          }
          this.canvas.setActiveObject(cloned);
          this.checkAndExpandElasticBounds(cloned);
          this.canvas.renderAll();
          historyManager.recordState(activePage.id, this.canvas);
          this.syncObjectCount();
          this.handleSelectionChange();
          this.scheduleActivePageThumbnail();
          store.emit('toast:show', '📄 Cloned selection');
        }, CUSTOM_FABRIC_PROPS);
        return;
      }
      case 'toggle-infinite-cloner': {
        const nextCloner = !active.infiniteCloner;
        applyInfiniteClonerState(active, nextCloner);
        store.emit(
          'toast:show',
          nextCloner
            ? '∞ Infinite Cloner ON — Drag object to spawn endless copies!'
            : '∞ Infinite Cloner OFF'
        );
        break;
      }
      case 'toggle-auto-contrast': {
        active.autoContrast = active.autoContrast === false;
        applyThemeAutoContrastToObject(active, store.getThemeConfig().isDark);
        store.emit('toast:show', `◑ Theme Auto-Contrast ${active.autoContrast ? 'ON' : 'OFF'}`);
        break;
      }
      case 'bring-front':
        this.canvas.bringToFront(active);
        break;
      case 'bring-forward':
        this.canvas.bringForward(active);
        break;
      case 'send-backward':
        this.canvas.sendBackwards(active);
        break;
      case 'send-back':
        this.canvas.sendToBack(active);
        break;
      case 'flip-h':
        active.set('flipX', !active.flipX);
        break;
      case 'flip-v':
        active.set('flipY', !active.flipY);
        break;
      case 'delete': {
        if (active.type === 'activeSelection') {
          const targetsToDelete = [...active.getObjects()];
          this.canvas.discardActiveObject();
          targetsToDelete.forEach((obj) => this.canvas.remove(obj));
          store.emit('toast:show', `🗑️ Deleted ${targetsToDelete.length} objects`);
        } else {
          this.canvas.discardActiveObject();
          this.canvas.remove(active);
          store.emit('toast:show', '🗑️ Object deleted');
        }
        break;
      }
      default:
        break;
    }

    this.canvas.renderAll();
    historyManager.recordState(activePage.id, this.canvas);
    this.syncObjectCount();
    this.handleSelectionChange();
    this.scheduleActivePageThumbnail();
  }

  saveCurrentPageSnapshot() {
    const page = store.getActivePage();
    if (!page) return;
    page.fabricJson = historyManager.serializeCanvasClean(this.canvas);
    page.viewportTransform = [...this.canvas.viewportTransform];
    page.worldBounds = { ...store.getState().worldBounds };
    page.theme = store.getState().theme;
    page.grid = store.getState().grid;
    page.gridSize = store.getState().gridSize;
    this.updateActivePageThumbnailNow();
  }

  scheduleActivePageThumbnail() {
    if (this.thumbnailTimer) {
      clearTimeout(this.thumbnailTimer);
    }
    this.thumbnailTimer = setTimeout(() => {
      this.thumbnailTimer = null;
      this.updateActivePageThumbnailNow();
    }, 90);
  }

  updateActivePageThumbnailNow() {
    const page = store.getActivePage();
    if (!page || !this.canvas) return;
    try {
      const savedVpt = [...this.canvas.viewportTransform];
      page.fabricJson = historyManager.serializeCanvasClean(this.canvas);

      this.isGeneratingThumbnail = true;
      page.thumbnailDataUrl = this.canvas.toDataURL({
        format: 'png',
        multiplier: 0.16
      });
      this.isGeneratingThumbnail = false;

      this.canvas.setViewportTransform(savedVpt);
      this.canvas.renderAll();

      store.emit('pages:updated', {
        pages: store.getState().pages,
        activePageIndex: store.getState().activePageIndex
      });
    } catch (err) {
      this.isGeneratingThumbnail = false;
      console.warn('[BoardManager] Thumbnail generation skipped:', err);
    }
  }

  updateActivePageThumbnail() {
    this.scheduleActivePageThumbnail();
  }

  switchToPage(targetIndex) {
    const state = store.getState();
    if (targetIndex < 0 || targetIndex >= state.pages.length) return;
    if (targetIndex === state.activePageIndex) return;

    this.saveCurrentPageSnapshot();
    state.activePageIndex = targetIndex;
    const nextPage = state.pages[targetIndex];

    this.loadPageDescriptorIntoCanvas(nextPage);
  }

  loadPageDescriptorIntoCanvas(page) {
    const state = store.getState();
    state.theme = page.theme || 'daylight';
    state.grid = page.grid || 'square';
    state.gridSize = page.gridSize || 50;
    state.worldBounds = { ...page.worldBounds };

    const vpt = page.viewportTransform || [1, 0, 0, 1, 60, 40];
    this.canvas.setViewportTransform([...vpt]);
    store.updateViewport(vpt[0], vpt[4], vpt[5]);

    const isDark = store.getThemeConfig(state.theme).isDark;

    if (page.fabricJson) {
      this.canvas.loadFromJSON(page.fabricJson, () => {
        this.canvas.getObjects().forEach((obj) => hydrateCustomObjectBehaviors(obj, isDark));
        this.applyToolMode(state.activeTool);
        this.canvas.renderAll();
        historyManager.ensurePageStack(page.id, this.canvas);
        historyManager.emitHistoryUpdate(page.id);
        this.syncObjectCount();
        this.handleSelectionChange();
        this.scheduleActivePageThumbnail();
        store.emit('page:switched', page);
      });
    } else {
      this.canvas.clear();
      this.applyToolMode(state.activeTool);
      historyManager.initPage(page.id, this.canvas);
      this.syncObjectCount();
      this.handleSelectionChange();
      this.canvas.renderAll();
      this.scheduleActivePageThumbnail();
      store.emit('page:switched', page);
    }
  }

  syncObjectCount() {
    const count = this.canvas
      ? this.canvas.getObjects().filter((o) => !o.disappearingInk && !o.excludeFromExport).length
      : 0;
    store.updateObjectCount(count);
  }
}