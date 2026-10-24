/**
 * OmniBoard PWA — Elastic Board Manager & Lifecycle Engine (js/canvas/board-manager.js)
 * Allowed imports: state.js, history.js, custom-objects.js, grid-renderer.js, ink-engine.js
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  configureFabricDefaults,
  stampOmniMetadata,
  applyObjectInteractionState,
  applyThemeContrastToCanvas,
  cloneCanvasObject,
  seedDemoObjects,
  generateOmniId
} from './custom-objects.js';
import { GridRenderer } from './grid-renderer.js';
import { InkEngine } from '../inking/ink-engine.js';

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 5.0;
export const ELASTIC_MARGIN_PX = 220;
export const ELASTIC_EXPAND_STEP_PX = 900;
export const HOLD_DURATION_MS = 400;
export const HOLD_MOVE_TOLERANCE_PX = 8;

export class BoardManager {
  constructor({
    boardCanvasEl,
    gridCanvasEl,
    overlayCanvasEl,
    workspaceEl,
    onContextMenuRequest,
    onToast
  }) {
    this.boardCanvasEl = boardCanvasEl;
    this.gridCanvasEl = gridCanvasEl;
    this.overlayCanvasEl = overlayCanvasEl;
    this.overlayCtx = overlayCanvasEl.getContext('2d');
    this.workspaceEl = workspaceEl;
    this.onContextMenuRequest = onContextMenuRequest;
    this.onToast = onToast;

    configureFabricDefaults();

    this.gridRenderer = new GridRenderer(this.gridCanvasEl);

    const rect = this.workspaceEl.getBoundingClientRect();
    const initW = Math.max(400, rect.width || window.innerWidth - 196);
    const initH = Math.max(300, rect.height || window.innerHeight - 48);

    const { fabric } = window;
    this.canvas = new fabric.Canvas(this.boardCanvasEl, {
      width: initW,
      height: initH,
      selection: true,
      preserveObjectStacking: true,
      stopContextMenu: true,
      fireRightClick: true,
      fireMiddleClick: true,
      enableRetinaScaling: true,
      perPixelTargetFind: false,
      targetFindTolerance: 6
    });

    historyManager.attachCanvas(this.canvas);

    // Hardware Stylus Inking, Laser, Multi-Eraser & Shape Engine
    this.inkEngine = new InkEngine(this.canvas, this.overlayCanvasEl, (createdObj, reason) => {
      if (createdObj) {
        this.checkElasticBoundsForObject(createdObj);
      }
      this.updateSelectionTelemetry();
      historyManager.saveState(reason || 'ink:mutation');
      this.scheduleThumbnailUpdate();
    });

    this.isPanning = false;
    this.lastPanClientX = 0;
    this.lastPanClientY = 0;
    this.touchCache = new Map();
    this.lastPinchDist = null;

    this.holdTimer = null;
    this.holdStartPos = null;
    this.holdTarget = null;

    this.isSpawningCloner = false;
    this.clonerOrigin = null;
    this.thumbTimer = null;

    this.resizeAllCanvases();
    this.bindCanvasEvents();
    this.bindViewportEvents();
    this.bindStoreSubscriptions();

    // Set default viewportTransform [1, 0, 0, 1, 47, 62] matching Screenshot 1
    this.canvas.setViewportTransform([1, 0, 0, 1, 47, 62]);
    this.syncViewportToStore();
    seedDemoObjects(this.canvas);
    historyManager.recordInitialState(store.getCurrentPage().id);
    this.updateSelectionTelemetry();
    this.scheduleThumbnailUpdate();
  }

  resizeAllCanvases() {
    const rect = this.workspaceEl.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(200, Math.floor(rect.height || window.innerHeight - 48));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.setDimensions({ width: w, height: h });
    this.gridRenderer.resize(w, h);

    this.overlayCanvasEl.width = Math.floor(w * dpr);
    this.overlayCanvasEl.height = Math.floor(h * dpr);
    this.overlayCanvasEl.style.width = `${w}px`;
    this.overlayCanvasEl.style.height = `${h}px`;
    this.overlayDpr = dpr;
    this.canvas.requestRenderAll();
  }

  bindStoreSubscriptions() {
    store.on('theme:changed', (state) => {
      document.body.className = `theme-${state.theme}`;
      const currentPage = store.getCurrentPage();
      if (currentPage) currentPage.theme = state.theme;
      applyThemeContrastToCanvas(this.canvas, state.theme);
      this.gridRenderer.render(this.canvas.viewportTransform);
      this.scheduleThumbnailUpdate();
    });

    store.on('grid:changed', (state) => {
      const currentPage = store.getCurrentPage();
      if (currentPage) {
        currentPage.grid = state.grid;
        currentPage.gridSize = state.gridSize;
      }
      this.gridRenderer.render(this.canvas.viewportTransform);
    });

    store.on('tool:changed', (state) => {
      this.applyActiveToolMode(state.activeTool, state.isSpacePanning);
    });

    store.on('drawer:toggled', () => {
      setTimeout(() => this.resizeAllCanvases(), 20);
    });
  }

  applyActiveToolMode(tool, isSpacePanning = false) {
    const effectiveTool = isSpacePanning ? 'pan' : tool;
    this.workspaceEl.classList.remove('cursor-grab', 'cursor-grabbing', 'cursor-crosshair');

    if (effectiveTool === 'pan') {
      this.canvas.selection = false;
      this.canvas.skipTargetFind = true;
      this.canvas.discardActiveObject();
      this.workspaceEl.classList.add('cursor-grab');
    } else if (
      effectiveTool === 'pen' ||
      effectiveTool === 'highlighter' ||
      effectiveTool === 'laser' ||
      effectiveTool === 'eraser' ||
      effectiveTool === 'shapes'
    ) {
      this.canvas.selection = false;
      this.canvas.skipTargetFind = true;
      this.canvas.discardActiveObject();
      this.workspaceEl.classList.add('cursor-crosshair');
    } else {
      this.canvas.selection = true;
      this.canvas.skipTargetFind = false;
    }

    this.updateSelectionTelemetry();
    this.canvas.requestRenderAll();
  }

  bindCanvasEvents() {
    this.canvas.on('after:render', () => {
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      this.gridRenderer.render(vpt);
      this.renderScreenSpaceOverlay(vpt);
      store.emit('canvas:rendered', { viewportTransform: vpt });
    });

    const onSelectionChange = () => this.updateSelectionTelemetry();
    this.canvas.on('selection:created', onSelectionChange);
    this.canvas.on('selection:updated', onSelectionChange);
    this.canvas.on('selection:cleared', onSelectionChange);

    this.canvas.on('mouse:down', (opt) => {
      const evt = opt.e;
      this.clearHoldTimer();

      const state = store.getState();
      if (state.activeTool !== 'select' || state.isSpacePanning) {
        return;
      }

      const target = opt.target;
      if (!target) {
        store.setState(
          { holdMenuStatus: 'Idle (Hold object 400ms or Right-Click)' },
          'hud:hold'
        );
        return;
      }

      if (target.__corner) return;

      if (opt.button === 3 || evt.button === 2) {
        this.canvas.setActiveObject(target);
        this.canvas.requestRenderAll();
        this.updateSelectionTelemetry();
        store.setState(
          { holdMenuStatus: `Opened via Right-Click (${target.omniType || target.type})` },
          'hud:hold'
        );
        if (this.onContextMenuRequest) {
          this.onContextMenuRequest(target, evt.clientX, evt.clientY);
        }
        return;
      }

      if (target.infiniteCloner && !target.omniLocked) {
        this.clonerOrigin = {
          target,
          left: target.left,
          top: target.top,
          spawned: false
        };
      } else {
        this.clonerOrigin = null;
      }

      const startX = evt.clientX ?? (evt.touches && evt.touches[0]?.clientX) ?? 0;
      const startY = evt.clientY ?? (evt.touches && evt.touches[0]?.clientY) ?? 0;
      this.holdStartPos = { x: startX, y: startY };
      this.holdTarget = target;

      store.setState(
        { holdMenuStatus: 'Holding... (400ms timer active)' },
        'hud:hold'
      );

      this.holdTimer = window.setTimeout(() => {
        if (!this.holdTarget) return;
        this.canvas.setActiveObject(this.holdTarget);
        this.canvas.requestRenderAll();
        this.updateSelectionTelemetry();
        store.setState(
          { holdMenuStatus: `Opened via 400ms Hold (${this.holdTarget.omniType || 'obj'})` },
          'hud:hold'
        );
        if (this.onContextMenuRequest) {
          this.onContextMenuRequest(this.holdTarget, this.holdStartPos.x, this.holdStartPos.y);
        }
        this.clearHoldTimer(true);
      }, HOLD_DURATION_MS);
    });

    this.canvas.on('mouse:move', (opt) => {
      if (!this.holdTimer || !this.holdStartPos) return;
      const evt = opt.e;
      const currX = evt.clientX ?? (evt.touches && evt.touches[0]?.clientX) ?? 0;
      const currY = evt.clientY ?? (evt.touches && evt.touches[0]?.clientY) ?? 0;
      const moved = Math.hypot(currX - this.holdStartPos.x, currY - this.holdStartPos.y);
      if (moved > HOLD_MOVE_TOLERANCE_PX) {
        this.clearHoldTimer();
      }
    });

    this.canvas.on('mouse:up', () => {
      this.clearHoldTimer();
      this.clonerOrigin = null;
    });

    // Infinite Cloner Drag-Spawning
    this.canvas.on('object:moving', (opt) => {
      this.clearHoldTimer();
      const target = opt.target;
      if (!target) return;

      if (
        this.clonerOrigin &&
        this.clonerOrigin.target === target &&
        !this.clonerOrigin.spawned &&
        !this.isSpawningCloner
      ) {
        const dx = Math.abs((target.left || 0) - this.clonerOrigin.left);
        const dy = Math.abs((target.top || 0) - this.clonerOrigin.top);

        if (dx > 4 || dy > 4) {
          this.clonerOrigin.spawned = true;
          this.isSpawningCloner = true;
          const origLeft = this.clonerOrigin.left;
          const origTop = this.clonerOrigin.top;

          target.clone((anchoredCopy) => {
            stampOmniMetadata(anchoredCopy, {
              omniId: generateOmniId(target.omniType || 'cloner'),
              omniType: target.omniType,
              brushType: target.brushType,
              omniLocked: false,
              infiniteCloner: true,
              autoContrast: target.autoContrast,
              baseStrokeColor: target.baseStrokeColor,
              baseFillColor: target.baseFillColor,
              disappearingInk: false,
              perPixelTargetFind: target.perPixelTargetFind
            });
            anchoredCopy.set({
              left: origLeft,
              top: origTop,
              evented: true
            });

            target.set({
              omniId: generateOmniId(target.omniType || 'clone'),
              infiniteCloner: false
            });
            applyObjectInteractionState(target);

            this.canvas.add(anchoredCopy);
            this.canvas.sendBackwards(anchoredCopy);
            this.isSpawningCloner = false;
            this.updateSelectionTelemetry();
            this.canvas.requestRenderAll();
          }, CUSTOM_FABRIC_PROPS);
        }
      }
    });

    this.canvas.on('object:modified', (opt) => {
      if (opt.target) {
        this.checkElasticBoundsForObject(opt.target);
      }
      historyManager.saveState('object:modified');
      this.scheduleThumbnailUpdate();
    });
  }

  clearHoldTimer(keepStatus = false) {
    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
      if (!keepStatus) {
        store.setState(
          { holdMenuStatus: 'Idle (Hold object 400ms or Right-Click)' },
          'hud:hold'
        );
      }
    }
    this.holdStartPos = null;
    this.holdTarget = null;
  }

  renderScreenSpaceOverlay(vpt) {
    const ctx = this.overlayCtx;
    if (!ctx) return;

    const dpr = this.overlayDpr || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.overlayCanvasEl.width / dpr, this.overlayCanvasEl.height / dpr);

    // 1. Render live stylus stroke, laser core, eraser cursor, or shape preview
    this.inkEngine.renderLiveStroke(ctx, vpt);

    // 2. Render screen-space status badges (🔒 and ∞) matching Screenshot 1
    const objects = this.canvas.getObjects();
    for (let i = 0; i < objects.length; i += 1) {
      const obj = objects[i];
      if (!obj.visible || obj.disappearingInk || (!obj.omniLocked && !obj.infiniteCloner)) {
        continue;
      }

      const br = obj.getBoundingRect(true, true);
      const badgeX = br.left + br.width - 6;
      const badgeY = br.top - 6;

      if (obj.omniLocked) {
        this.drawScreenBadge(ctx, badgeX, badgeY, '🔒', '#f59e0b', '#ffffff');
      } else if (obj.infiniteCloner) {
        this.drawScreenBadge(ctx, badgeX, badgeY, '∞', '#10b981', '#ffffff');
      }
    }

    ctx.restore();
  }

  drawScreenBadge(ctx, x, y, symbol, bgColor, textColor) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = '700 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, x, y + 0.5);
    ctx.restore();
  }

  checkElasticBoundsForObject(obj) {
    if (!obj || obj.disappearingInk) return;

    const state = store.getState();
    const wb = { ...state.worldBounds };
    let expanded = false;

    obj.setCoords();
    const rect = obj.getBoundingRect(false, true);

    if (rect.left - wb.minX < ELASTIC_MARGIN_PX) {
      wb.minX -= ELASTIC_EXPAND_STEP_PX;
      expanded = true;
    }
    if (rect.top - wb.minY < ELASTIC_MARGIN_PX) {
      wb.minY -= ELASTIC_EXPAND_STEP_PX;
      expanded = true;
    }
    if (wb.maxX - (rect.left + rect.width) < ELASTIC_MARGIN_PX) {
      wb.maxX += ELASTIC_EXPAND_STEP_PX;
      expanded = true;
    }
    if (wb.maxY - (rect.top + rect.height) < ELASTIC_MARGIN_PX) {
      wb.maxY += ELASTIC_EXPAND_STEP_PX;
      expanded = true;
    }

    if (expanded) {
      const currentPage = store.getCurrentPage();
      if (currentPage) {
        currentPage.worldBounds = { ...wb };
      }
      store.setState({ worldBounds: wb }, 'world:expanded');
      this.gridRenderer.render(this.canvas.viewportTransform);
      if (this.onToast) {
        this.onToast(
          `Elastic Canvas Expanded (${wb.maxX - wb.minX}×${wb.maxY - wb.minY}px)`
        );
      }
    }
  }

  expandCanvasManually() {
    const state = store.getState();
    const wb = {
      minX: state.worldBounds.minX,
      minY: state.worldBounds.minY,
      maxX: state.worldBounds.maxX + ELASTIC_EXPAND_STEP_PX,
      maxY: state.worldBounds.maxY + ELASTIC_EXPAND_STEP_PX
    };
    const currentPage = store.getCurrentPage();
    if (currentPage) {
      currentPage.worldBounds = { ...wb };
    }
    store.setState({ worldBounds: wb }, 'world:expanded');
    this.gridRenderer.render(this.canvas.viewportTransform);
    if (this.onToast) {
      this.onToast(
        `Canvas Expanded to ${wb.maxX - wb.minX}×${wb.maxY - wb.minY}px`
      );
    }
  }

  bindViewportEvents() {
    window.addEventListener('resize', () => {
      this.resizeAllCanvases();
    });

    this.workspaceEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    this.workspaceEl.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const delta = e.deltaY;
        let zoom = this.canvas.getZoom();
        zoom *= Math.pow(0.9985, delta);
        zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));

        const rect = this.boardCanvasEl.getBoundingClientRect();
        const point = new window.fabric.Point(e.clientX - rect.left, e.clientY - rect.top);
        this.canvas.zoomToPoint(point, zoom);
        this.syncViewportToStore();
      },
      { passive: false }
    );

    const upperEl = this.canvas.upperCanvasEl;

    upperEl.addEventListener('pointerdown', (e) => {
      this.touchCache.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.touchCache.size === 2) {
        const pts = Array.from(this.touchCache.values());
        this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        return;
      }

      const state = store.getState();
      const isMiddleClick = e.button === 1;
      const shouldPan =
        state.activeTool === 'pan' || state.isSpacePanning || isMiddleClick;

      if (shouldPan) {
        this.isPanning = true;
        this.lastPanClientX = e.clientX;
        this.lastPanClientY = e.clientY;
        this.workspaceEl.classList.add('cursor-grabbing');
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (this.touchCache.has(e.pointerId)) {
        this.touchCache.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.touchCache.size === 2) {
        const pts = Array.from(this.touchCache.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;

        if (this.lastPinchDist && dist > 10) {
          const scaleFactor = dist / this.lastPinchDist;
          const nextZoom = Math.max(
            MIN_ZOOM,
            Math.min(MAX_ZOOM, this.canvas.getZoom() * scaleFactor)
          );
          const rect = this.boardCanvasEl.getBoundingClientRect();
          this.canvas.zoomToPoint(
            new window.fabric.Point(midX - rect.left, midY - rect.top),
            nextZoom
          );
          this.syncViewportToStore();
        }
        this.lastPinchDist = dist;
        return;
      }

      if (!this.isPanning) return;
      const dx = e.clientX - this.lastPanClientX;
      const dy = e.clientY - this.lastPanClientY;
      this.lastPanClientX = e.clientX;
      this.lastPanClientY = e.clientY;

      const vpt = this.canvas.viewportTransform;
      vpt[4] += dx;
      vpt[5] += dy;
      this.canvas.setViewportTransform(vpt);
      this.syncViewportToStore();
    });

    const endPanOrTouch = (e) => {
      this.touchCache.delete(e.pointerId);
      if (this.touchCache.size < 2) {
        this.lastPinchDist = null;
      }
      if (this.isPanning) {
        this.isPanning = false;
        this.workspaceEl.classList.remove('cursor-grabbing');
      }
    };

    window.addEventListener('pointerup', endPanOrTouch);
    window.addEventListener('pointercancel', endPanOrTouch);
  }

  syncViewportToStore() {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const currentPage = store.getCurrentPage();
    if (currentPage) {
      currentPage.viewportTransform = [...vpt];
    }
    store.setState(
      {
        zoom: vpt[0],
        panX: Math.round(vpt[4]),
        panY: Math.round(vpt[5])
      },
      'viewport:changed'
    );
    this.canvas.requestRenderAll();
  }

  setZoomLevel(targetZoom) {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
    const center = new window.fabric.Point(this.canvas.getWidth() / 2, this.canvas.getHeight() / 2);
    this.canvas.zoomToPoint(center, clamped);
    this.syncViewportToStore();
  }

  fitReferenceFrame(animate = false) {
    const w = this.canvas.getWidth();
    const h = this.canvas.getHeight();
    const refW = 1920;
    const refH = 1080;
    const pad = 48;

    const scaleX = (w - pad * 2) / refW;
    const scaleY = (h - pad * 2) / refH;
    const zoom = Math.max(MIN_ZOOM, Math.min(1.0, Math.min(scaleX, scaleY)));

    const panX = (w - refW * zoom) / 2;
    const panY = (h - refH * zoom) / 2;

    this.canvas.setViewportTransform([zoom, 0, 0, zoom, panX, panY]);
    this.syncViewportToStore();
    if (animate && this.onToast) {
      this.onToast('Centered 1920×1080 Standard Frame');
    }
  }

  panWorldCenterTo(worldX, worldY) {
    const zoom = this.canvas.getZoom();
    const w = this.canvas.getWidth();
    const h = this.canvas.getHeight();
    const panX = w / 2 - worldX * zoom;
    const panY = h / 2 - worldY * zoom;
    this.canvas.setViewportTransform([zoom, 0, 0, zoom, panX, panY]);
    this.syncViewportToStore();
  }

  updateSelectionTelemetry() {
    const active = this.canvas.getActiveObject();
    const cleanCount = this.canvas.getObjects().filter((o) => !o.disappearingInk).length;

    if (!active) {
      store.setState(
        {
          selectedCount: 0,
          selectedSummary: 'None',
          selectedFlags: {
            omniLocked: false,
            infiniteCloner: false,
            autoContrast: false
          },
          objectCount: cleanCount
        },
        'selection:changed'
      );
      return;
    }

    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const omniLocked = items.every((i) => Boolean(i.omniLocked));
    const infiniteCloner = items.every((i) => Boolean(i.infiniteCloner));
    const autoContrast = items.every((i) => Boolean(i.autoContrast));

    const labelType =
      items.length > 1
        ? `${items.length} objects`
        : items[0].omniType || items[0].type || 'object';

    const flagTokens = [];
    flagTokens.push(omniLocked ? '🔒LOCKED' : '🔓open');
    if (infiniteCloner) flagTokens.push('∞CLONER');
    if (autoContrast) flagTokens.push('◑AUTO');

    store.setState(
      {
        selectedCount: items.length,
        selectedSummary: `${labelType} [${flagTokens.join(' ')}]`,
        selectedFlags: {
          omniLocked,
          infiniteCloner,
          autoContrast
        },
        objectCount: cleanCount
      },
      'selection:changed'
    );
  }

  deleteActiveSelection() {
    const active = this.canvas.getActiveObject();
    if (!active) return false;

    const targets = active.type === 'activeSelection' ? [...active.getObjects()] : [active];
    const unlockedTargets = targets.filter((obj) => !obj.omniLocked);
    if (unlockedTargets.length === 0) {
      if (this.onToast) this.onToast('Object is locked (🔒). Hold 400ms to unlock first.');
      return false;
    }

    this.canvas.discardActiveObject();
    unlockedTargets.forEach((obj) => {
      this.canvas.remove(obj);
    });
    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('object:deleted');
    this.scheduleThumbnailUpdate();
    return true;
  }

  cloneActiveSelection() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    cloneCanvasObject(this.canvas, active, 28, () => {
      this.updateSelectionTelemetry();
      historyManager.saveState('object:cloned');
      this.scheduleThumbnailUpdate();
    });
  }

  toggleLockActive() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const nextLocked = !items.every((i) => Boolean(i.omniLocked));

    items.forEach((obj) => {
      obj.set('omniLocked', nextLocked);
      if (nextLocked) {
        obj.set('infiniteCloner', false);
      }
      applyObjectInteractionState(obj);
    });

    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('object:lock-toggled');
  }

  toggleInfiniteClonerActive() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const nextCloner = !items.every((i) => Boolean(i.infiniteCloner));

    items.forEach((obj) => {
      obj.set('infiniteCloner', nextCloner);
      if (nextCloner) {
        obj.set('omniLocked', false);
      }
      applyObjectInteractionState(obj);
    });

    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('object:cloner-toggled');
  }

  toggleAutoContrastActive() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const nextContrast = !items.every((i) => Boolean(i.autoContrast));

    items.forEach((obj) => {
      obj.set('autoContrast', nextContrast);
    });

    applyThemeContrastToCanvas(this.canvas, store.getState().theme);
    this.updateSelectionTelemetry();
    historyManager.saveState('object:contrast-toggled');
  }

  reorderActiveLayer(direction) {
    const active = this.canvas.getActiveObject();
    if (!active) return;

    if (direction === 'bring-front') {
      this.canvas.bringToFront(active);
    } else if (direction === 'bring-forward') {
      this.canvas.bringForward(active);
    } else if (direction === 'send-backward') {
      this.canvas.sendBackwards(active);
    } else if (direction === 'send-back') {
      this.canvas.sendToBack(active);
    }

    this.canvas.requestRenderAll();
    historyManager.saveState(`layer:${direction}`);
    this.scheduleThumbnailUpdate();
  }

  flipActive(axis) {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    if (axis === 'h') {
      active.set('flipX', !active.flipX);
    } else if (axis === 'v') {
      active.set('flipY', !active.flipY);
    }
    this.canvas.requestRenderAll();
    historyManager.saveState(`flip:${axis}`);
    this.scheduleThumbnailUpdate();
  }

  spawnTestShapes() {
    store.setState({ activeTool: 'select' }, 'tool:changed');
    seedDemoObjects(this.canvas);
    this.updateSelectionTelemetry();
    historyManager.saveState('seed:test-shapes');
    this.scheduleThumbnailUpdate();
    if (this.onToast) {
      this.onToast('✨ Spawned 5 Interactive QA Test Shapes');
    }
  }

  clearCurrentPage() {
    this.canvas.discardActiveObject();
    this.canvas.clear();
    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('page:cleared');
    this.scheduleThumbnailUpdate();
  }

  scheduleThumbnailUpdate() {
    if (this.thumbTimer) clearTimeout(this.thumbTimer);
    this.thumbTimer = window.setTimeout(() => {
      this.captureCurrentPageSnapshot();
    }, 160);
  }

  captureCurrentPageSnapshot() {
    const currentPage = store.getCurrentPage();
    if (!currentPage || store.getState().isPageSwitching) return;

    currentPage.fabricJSON = historyManager.serializeCleanCanvas();
    currentPage.worldBounds = { ...store.getState().worldBounds };
    currentPage.viewportTransform = [...(this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0])];

    try {
      const dataUrl = this.canvas.toDataURL({
        format: 'png',
        multiplier: 0.16,
        enableRetinaScaling: false
      });
      currentPage.thumbnail = dataUrl;
      store.emit('pages:updated', store.getState().pages);
    } catch (_) {
      // Ignore tainted canvas edge cases
    }
  }

  switchToPage(targetIndex) {
    const state = store.getState();
    if (
      targetIndex < 0 ||
      targetIndex >= state.pages.length ||
      targetIndex === state.currentPageIndex
    ) {
      return;
    }

    this.captureCurrentPageSnapshot();
    store.setState({ isPageSwitching: true, currentPageIndex: targetIndex }, 'page:switching');

    const targetPage = state.pages[targetIndex];
    const finishSwitch = () => {
      const vpt = targetPage.viewportTransform || [1, 0, 0, 1, 47, 62];
      const pageTheme = targetPage.theme || state.theme;
      const pageGrid = targetPage.grid || state.grid;
      const pageGridSize = targetPage.gridSize || state.gridSize;

      document.body.className = `theme-${pageTheme}`;
      this.canvas.setViewportTransform(vpt);
      this.canvas.getObjects().forEach((obj) => applyObjectInteractionState(obj));
      applyThemeContrastToCanvas(this.canvas, pageTheme);
      this.canvas.discardActiveObject();

      store.setState(
        {
          isPageSwitching: false,
          theme: pageTheme,
          grid: pageGrid,
          gridSize: pageGridSize,
          worldBounds: { ...targetPage.worldBounds },
          zoom: vpt[0],
          panX: Math.round(vpt[4]),
          panY: Math.round(vpt[5])
        },
        'page:switched'
      );

      historyManager.ensurePageStack(targetPage.id);
      historyManager.recordInitialState(targetPage.id);
      this.updateSelectionTelemetry();
      this.canvas.requestRenderAll();
      this.scheduleThumbnailUpdate();
    };

    if (targetPage.fabricJSON) {
      this.canvas.loadFromJSON(targetPage.fabricJSON, finishSwitch);
    } else {
      this.canvas.clear();
      finishSwitch();
    }
  }

  addNewPage() {
    this.captureCurrentPageSnapshot();
    const state = store.getState();
    const newPage = store.createPageDescriptor(state.pages.length + 1);
    const updatedPages = [...state.pages, newPage];
    store.setState({ pages: updatedPages }, 'pages:updated');
    this.switchToPage(updatedPages.length - 1);
  }

  duplicatePage(index = store.getState().currentPageIndex) {
    this.captureCurrentPageSnapshot();
    const state = store.getState();
    const sourcePage = state.pages[index];
    if (!sourcePage) return;

    const dupPage = store.createPageDescriptor(state.pages.length + 1);
    dupPage.name = `${sourcePage.name} (Copy)`;
    dupPage.theme = sourcePage.theme;
    dupPage.grid = sourcePage.grid;
    dupPage.gridSize = sourcePage.gridSize;
    dupPage.fabricJSON = sourcePage.fabricJSON;
    dupPage.thumbnail = sourcePage.thumbnail;
    dupPage.worldBounds = { ...sourcePage.worldBounds };
    dupPage.viewportTransform = [...(sourcePage.viewportTransform || [1, 0, 0, 1, 47, 62])];

    historyManager.clonePageStack(sourcePage.id, dupPage.id, dupPage.fabricJSON);

    const updatedPages = [...state.pages];
    updatedPages.splice(index + 1, 0, dupPage);
    store.setState({ pages: updatedPages }, 'pages:updated');
    this.switchToPage(index + 1);
  }

  movePage(index, direction) {
    const state = store.getState();
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= state.pages.length) return;

    const updatedPages = [...state.pages];
    const [moved] = updatedPages.splice(index, 1);
    updatedPages.splice(targetIndex, 0, moved);

    let nextCurrent = state.currentPageIndex;
    if (state.currentPageIndex === index) {
      nextCurrent = targetIndex;
    } else if (index < state.currentPageIndex && targetIndex >= state.currentPageIndex) {
      nextCurrent -= 1;
    } else if (index > state.currentPageIndex && targetIndex <= state.currentPageIndex) {
      nextCurrent += 1;
    }

    store.setState(
      {
        pages: updatedPages,
        currentPageIndex: nextCurrent
      },
      'pages:updated'
    );
  }

  deletePage(index) {
    const state = store.getState();
    if (state.pages.length <= 1) {
      this.clearCurrentPage();
      return;
    }

    const pageToDelete = state.pages[index];
    if (pageToDelete) {
      historyManager.deletePageStack(pageToDelete.id);
    }

    const updatedPages = state.pages.filter((_, idx) => idx !== index);
    const nextIndex = Math.min(state.currentPageIndex, updatedPages.length - 1);

    store.setState(
      {
        pages: updatedPages,
        currentPageIndex: -1
      },
      'pages:updated'
    );
    this.switchToPage(nextIndex);
  }
}

export default BoardManager;
