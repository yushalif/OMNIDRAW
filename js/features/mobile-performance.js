/**
 * OmniBoard PWA — Hardened Mobile Performance Optimizer (`js/features/mobile-performance.js`)
 * Fixes mobile browser frame drops by enabling strict viewport culling, DPR capping,
 * and fast-path overlay rendering.
 */
import { store } from '../core/state.js';
import { MIN_ZOOM, MAX_ZOOM } from '../canvas/board-manager.js';

const MOBILE_PERF_STORAGE_KEY = 'omniboard_mobile_perf_mode_v3';

export function detectMobileOrTouchDevice() {
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const hasTouchPoints = Number(navigator.maxTouchPoints) > 0;
  const isSmallScreen = window.innerWidth <= 1024;
  return Boolean(hasCoarsePointer || (hasTouchPoints && isSmallScreen));
}

function injectMobilePerformanceStyles() {
  document.getElementById('omniboard-mobile-perf-styles')?.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-mobile-perf-styles';
  style.textContent = `
    html, body, #app-body, #workspace-container, #canvas-wrapper {
      overscroll-behavior: none !important;
      -webkit-overflow-scrolling: touch;
      touch-action: none !important;
    }

    #grid-canvas, #board-canvas, .upper-canvas, #overlay-canvas {
      will-change: transform;
      transform: translateZ(0);
      backface-visibility: hidden;
    }

    /* Strip all backdrop-filter blurs when mobile boost is active to ensure steady 60 FPS */
    body.mobile-perf-boost .debug-hud,
    body.mobile-perf-boost .minimap-panel,
    body.mobile-perf-boost .context-menu,
    body.mobile-perf-boost .tool-options-bar,
    body.mobile-perf-boost .main-dock,
    body.mobile-perf-boost .equation-pad-modal,
    body.mobile-perf-boost .msword-math-modal,
    body.mobile-perf-boost .chem-ribbon-modal,
    body.mobile-perf-boost .omni-appearance-popover,
    body.mobile-perf-boost .omni-more-tools-tray,
    body.mobile-perf-boost .omni-select-mode-pillbar,
    body.mobile-perf-boost .zoom-options-floating-bar {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      background: rgba(24, 24, 27, 0.98) !important;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.5) !important;
    }

    .omni-touch-gesture-indicator {
      position: fixed;
      top: 58px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 23, 42, 0.92);
      color: #38bdf8;
      border: 1px solid rgba(56, 189, 248, 0.5);
      border-radius: 999px;
      padding: 4px 12px;
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      z-index: 910;
      pointer-events: none;
    }
  `;
  document.head.appendChild(style);
}

export class MobilePerformanceFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.inkEngine = omniApp.boardManager.inkEngine;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.isTouchDevice = detectMobileOrTouchDevice();
    this.perfBoostEnabled = this.loadInitialBoostSetting();

    this.overlayRafId = null;
    this.predictedPoints = [];

    this.activeTouches = new Map();
    this.isTwoFingerGesture = false;
    this.prevPinchDist = null;
    this.prevMidpoint = null;
    this.gestureRafId = null;
    this.pendingVpt = null;

    injectMobilePerformanceStyles();
    this.createGestureIndicator();
    this.patchAdaptiveCanvasDpr();
    this.patchFastPathOverlayInking();
    this.installUnifiedTwoFingerGestureEngine();
    this.injectUIControls();
    this.applyMobilePerfBoostState(this.perfBoostEnabled, false);
    this.setupViewportFrustumCullingLoop();
  }

  loadInitialBoostSetting() {
    try {
      const saved = localStorage.getItem(MOBILE_PERF_STORAGE_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch (_) {}
    return this.isTouchDevice;
  }

  saveBoostSetting(val) {
    try {
      localStorage.setItem(MOBILE_PERF_STORAGE_KEY, String(Boolean(val)));
    } catch (_) {}
  }

  createGestureIndicator() {
    let el = document.getElementById('omni-touch-gesture-indicator');
    if (!el) {
      el = document.createElement('div');
      el.id = 'omni-touch-gesture-indicator';
      el.className = 'omni-touch-gesture-indicator hidden';
      document.body.appendChild(el);
    }
    this.gestureIndicatorEl = el;
  }

  getEffectiveDpr() {
    const rawDpr = window.devicePixelRatio || 1;
    if (!this.perfBoostEnabled) return Math.min(rawDpr, 1.5);
    return Math.min(rawDpr, 1.25);
  }

  patchAdaptiveCanvasDpr() {
    const bm = this.boardManager;
    const origResizeAll = bm.resizeAllCanvases.bind(bm);

    bm.resizeAllCanvases = () => {
      if (!this.perfBoostEnabled) {
        origResizeAll();
        return;
      }

      const rect = bm.workspaceEl.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width || window.innerWidth));
      const h = Math.max(200, Math.floor(rect.height || window.innerHeight - 48));
      const effectiveDpr = this.getEffectiveDpr();

      if (window.fabric) window.fabric.devicePixelRatio = effectiveDpr;

      bm.canvas.setDimensions({ width: w, height: h });

      bm.gridRenderer.width = w;
      bm.gridRenderer.height = h;
      bm.gridRenderer.dpr = Math.min(effectiveDpr, 1.0);
      bm.gridRenderer.canvas.width = Math.floor(w * bm.gridRenderer.dpr);
      bm.gridRenderer.canvas.height = Math.floor(h * bm.gridRenderer.dpr);
      bm.gridRenderer.canvas.style.width = `${w}px`;
      bm.gridRenderer.canvas.style.height = `${h}px`;
      bm.gridRenderer.render(bm.canvas.viewportTransform);

      bm.overlayCanvasEl.width = Math.floor(w * effectiveDpr);
      bm.overlayCanvasEl.height = Math.floor(h * effectiveDpr);
      bm.overlayCanvasEl.style.width = `${w}px`;
      bm.overlayCanvasEl.style.height = `${h}px`;
      bm.overlayDpr = effectiveDpr;

      bm.canvas.requestRenderAll();
    };
  }

  patchFastPathOverlayInking() {
    const bm = this.boardManager;
    const ink = this.inkEngine;
    const fabricCanvas = this.canvas;
    if (!bm || !ink || !fabricCanvas) return;

    const origRequestRenderAll = fabricCanvas.requestRenderAll.bind(fabricCanvas);

    window.addEventListener(
      'pointermove',
      (e) => {
        if (!ink.isDrawing || ink.activePointerId !== e.pointerId) {
          this.predictedPoints = [];
          return;
        }
        const tool = store.getState().activeTool;
        if (!['pen', 'highlighter', 'laser'].includes(tool)) {
          this.predictedPoints = [];
          return;
        }
        if (typeof e.getPredictedEvents === 'function') {
          const predicted = e.getPredictedEvents();
          if (predicted && predicted.length > 0) {
            this.predictedPoints = predicted.slice(0, 2).map((pe) => {
              const pt = ink.clientToWorld(pe.clientX, pe.clientY);
              return { x: pt.x, y: pt.y, pressure: 0.5 };
            });
            return;
          }
        }
        this.predictedPoints = [];
      },
      { passive: true, capture: true }
    );

    const scheduleOverlayOnlyRender = () => {
      if (this.overlayRafId) return;
      this.overlayRafId = requestAnimationFrame(() => {
        this.overlayRafId = null;
        const vpt = fabricCanvas.viewportTransform || [1, 0, 0, 1, 47, 62];
        const hasPredicted =
          ink.isDrawing && this.predictedPoints.length > 0 && ink.points.length >= 2;

        if (hasPredicted) ink.points.push(...this.predictedPoints);
        bm.renderScreenSpaceOverlay(vpt);
        if (hasPredicted) {
          ink.points.splice(ink.points.length - this.predictedPoints.length, this.predictedPoints.length);
        }
      });
    };

    fabricCanvas.requestRenderAll = () => {
      const tool = store.getState().activeTool;
      const isLiveDrawing =
        ink.isDrawing &&
        !this.isTwoFingerGesture &&
        ['pen', 'highlighter', 'laser', 'arrows', 'shapes'].includes(tool);

      if (isLiveDrawing) {
        scheduleOverlayOnlyRender();
        return fabricCanvas;
      }
      return origRequestRenderAll();
    };
  }

  setupViewportFrustumCullingLoop() {
    let lastCullTick = 0;
    this.canvas.on('after:render', () => {
      if (!this.perfBoostEnabled) return;
      const now = performance.now();
      if (now - lastCullTick < 180) return;
      lastCullTick = now;

      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
      const zoom = vpt[0] || 1;
      const panX = vpt[4] || 0;
      const panY = vpt[5] || 0;
      const pad = 350 / zoom;

      const minX = -panX / zoom - pad;
      const minY = -panY / zoom - pad;
      const maxX = (this.canvas.getWidth() - panX) / zoom + pad;
      const maxY = (this.canvas.getHeight() - panY) / zoom + pad;

      const activeObj = this.canvas.getActiveObject();
      const objects = this.canvas.getObjects();

      objects.forEach((obj) => {
        if (
          obj === activeObj ||
          obj.disappearingInk ||
          obj.omniType === 'web-embed' ||
          obj.omniType === 'local-video' ||
          obj.omniType === 'atomic-live-3d' ||
          obj.omniType === 'model-3d'
        ) {
          return;
        }
        // Ultra-fast AABB bounding check without triggering expensive synchronous setCoords() recalculations
        const objLeft = obj.left ?? 0;
        const objTop = obj.top ?? 0;
        const objW = (obj.width ?? 0) * (obj.scaleX ?? 1);
        const objH = (obj.height ?? 0) * (obj.scaleY ?? 1);
        const inView =
          objLeft + objW >= minX &&
          objLeft <= maxX &&
          objTop + objH >= minY &&
          objTop <= maxY;

        if (obj.visible !== inView) {
          obj.visible = inView;
          obj.dirty = true;
        }
      });
    });
  }

  installUnifiedTwoFingerGestureEngine() {
    const bm = this.boardManager;
    const ink = this.inkEngine;
    const upperEl = this.canvas.upperCanvasEl;
    if (!upperEl) return;

    const onPointerDownCapture = (e) => {
      if (store.getState().viewportLocked) {
        this.activeTouches.clear();
        return;
      }
      if (e.pointerType === 'touch') {
        this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (bm.touchCache) {
        bm.touchCache.clear();
        bm.lastPinchDist = null;
      }

      if (this.activeTouches.size >= 2) {
        this.isTwoFingerGesture = true;
        if (ink && ink.isDrawing) ink.handlePointerCancel();
        if (bm.isPanning) {
          bm.isPanning = false;
          bm.workspaceEl.classList.remove('cursor-grabbing');
        }
        bm.clearHoldTimer(false);

        const pts = Array.from(this.activeTouches.values());
        this.prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.prevMidpoint = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };

        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onPointerMoveCapture = (e) => {
      if (!this.activeTouches.has(e.pointerId)) return;
      this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activeTouches.size < 2) return;

      e.preventDefault();
      e.stopPropagation();

      const pts = Array.from(this.activeTouches.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      if (!this.prevMidpoint || !this.prevPinchDist) {
        this.prevPinchDist = dist;
        this.prevMidpoint = { x: midX, y: midY };
        return;
      }

      const vpt = this.pendingVpt
        ? [...this.pendingVpt]
        : [...(this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62])];

      const curZoom = vpt[0] || 1;
      let nextZoom = curZoom;

      if (this.prevPinchDist > 10 && dist > 10) {
        const scaleRatio = dist / this.prevPinchDist;
        nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, curZoom * scaleRatio));
      }

      const rect = bm.boardCanvasEl.getBoundingClientRect();
      const prevLocalMidX = this.prevMidpoint.x - rect.left;
      const prevLocalMidY = this.prevMidpoint.y - rect.top;
      const currLocalMidX = midX - rect.left;
      const currLocalMidY = midY - rect.top;

      const worldX = (prevLocalMidX - vpt[4]) / curZoom;
      const worldY = (prevLocalMidY - vpt[5]) / curZoom;

      const nextPanX = currLocalMidX - worldX * nextZoom;
      const nextPanY = currLocalMidY - worldY * nextZoom;

      this.pendingVpt = [nextZoom, 0, 0, nextZoom, nextPanX, nextPanY];
      this.prevPinchDist = dist;
      this.prevMidpoint = { x: midX, y: midY };

      if (!this.gestureRafId) {
        this.gestureRafId = requestAnimationFrame(() => {
          this.gestureRafId = null;
          if (!this.pendingVpt) return;
          const targetVpt = this.pendingVpt;
          this.pendingVpt = null;

          this.canvas.setViewportTransform(targetVpt);
          bm.syncViewportToStore();

          if (this.gestureIndicatorEl) {
            this.gestureIndicatorEl.textContent = `${Math.round(targetVpt[0] * 100)}%`;
            this.gestureIndicatorEl.classList.remove('hidden');
          }
        });
      }
    };

    const onPointerUpOrCancel = (e) => {
      if (this.activeTouches.has(e.pointerId)) this.activeTouches.delete(e.pointerId);
      if (this.activeTouches.size < 2) {
        this.prevPinchDist = null;
        this.prevMidpoint = null;
        if (this.isTwoFingerGesture && this.activeTouches.size === 0) {
          this.isTwoFingerGesture = false;
          if (this.gestureIndicatorEl) this.gestureIndicatorEl.classList.add('hidden');
          this.canvas.requestRenderAll();
        }
      }
    };

    upperEl.addEventListener('pointerdown', onPointerDownCapture, { capture: true, passive: false });
    window.addEventListener('pointermove', onPointerMoveCapture, { capture: true, passive: false });
    window.addEventListener('pointerup', onPointerUpOrCancel, { capture: true });
    window.addEventListener('pointercancel', onPointerUpOrCancel, { capture: true });
  }

  applyMobilePerfBoostState(enabled, showNotification = true) {
    this.perfBoostEnabled = Boolean(enabled);
    this.saveBoostSetting(this.perfBoostEnabled);
    document.body.classList.toggle('mobile-perf-boost', this.perfBoostEnabled);

    if (window.fabric && window.fabric.Object) {
      window.fabric.Object.prototype.set({
        touchCornerSize: this.perfBoostEnabled ? 36 : 24,
        cornerSize: this.perfBoostEnabled ? 12 : 9
      });
    }

    this.boardManager.resizeAllCanvases();
    if (showNotification && this.onToast) {
      this.onToast(
        this.perfBoostEnabled
          ? 'Mobile Performance Boost ON (Frustum Culling & DPR 1.25x Active)'
          : 'Desktop Mode ON'
      );
    }
  }

  injectUIControls() {
    const moreTray =
      document.getElementById('omni-pref-features-body') ||
      document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-mobile-boost')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-more-mobile-boost';
      btn.className = 'omni-more-tray-item';
      btn.innerHTML = `
        <span class="omni-more-item-left">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
          <span>Mobile Perf Boost</span>
        </span>
        <span id="badge-more-mobile-boost" class="omni-more-shortcut">ON</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.applyMobilePerfBoostState(!this.perfBoostEnabled, true);
        const badge = document.getElementById('badge-more-mobile-boost');
        if (badge) {
          badge.textContent = this.perfBoostEnabled ? 'ON' : 'OFF';
          badge.style.color = this.perfBoostEnabled ? '#34d399' : '#94a3b8';
        }
      });
      moreTray.appendChild(btn);
    }
  }
}

export function initMobilePerformance(omniApp) {
  return new MobilePerformanceFeature(omniApp);
}

export default initMobilePerformance;