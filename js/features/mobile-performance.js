/**
 * OmniBoard PWA — Task 10 Feature Plugin:
 * Mobile & Touch Performance Optimizer, Fast-Path Overlay Inking & Unified 2-Finger Gesture Engine
 * (`js/features/mobile-performance.js`)
 *
 * Key Optimizations:
 *  1. Zero-Redraw Fast-Path Inking:
 *     - While drawing with Pen, Highlighter, Laser, Arrows, or Shapes, bypasses full Fabric.js
 *       `canvas.requestRenderAll()` and `GridRenderer.render()` on `pointermove`, updating ONLY
 *       `#overlay-canvas` at 60-120Hz.
 *  2. Hardware Stylus / Touch Lookahead (`getPredictedEvents()`):
 *     - Renders a smooth 1-2 point predictive ink tip on `#overlay-canvas` to eliminate touch latency.
 *  3. Simultaneous 2-Finger Pinch-Zoom + Two-Finger Pan + Palm/Multi-Touch Stroke Cancellation:
 *     - Immediately cancels any accidental 1-finger stroke when a 2nd finger touches the screen.
 *     - Smoothly pans and zooms the board simultaneously in a single rAF-throttled matrix update.
 *  4. Adaptive Mobile DPR Cap & Viewport Frustum Culling:
 *     - Caps `devicePixelRatio` to 1.5x on phones (1.75x on tablets) to save up to 75% GPU fill-rate.
 *     - Temporarily enables bitmap caching and hides off-screen objects during active pan/pinch gestures.
 *  5. Mobile GPU Compositor Mode & Touch Ergonomics:
 *     - Replaces expensive `backdrop-filter: blur()` shaders with solid GPU-accelerated layers on mobile.
 *     - Enlarges touch corner handles (`touchCornerSize: 34`) and adds a "📱 Mobile Boost" toggle.
 */

import { store } from '../core/state.js';
import { MIN_ZOOM, MAX_ZOOM } from '../canvas/board-manager.js';

const MOBILE_PERF_STORAGE_KEY = 'omniboard_mobile_perf_mode_v1';

export function detectMobileOrTouchDevice() {
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const hasTouchPoints = Number(navigator.maxTouchPoints) > 0;
  const isSmallScreen = window.innerWidth <= 1024;
  return Boolean(hasCoarsePointer || (hasTouchPoints && isSmallScreen));
}

function injectMobilePerformanceStyles() {
  const existing = document.getElementById('omniboard-mobile-perf-styles');
  if (existing) existing.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-mobile-perf-styles';
  style.textContent = `
    /* Prevent iOS Safari / Android Chrome rubber-band bounce, pull-to-refresh & double-tap zoom */
    html, body, #app-body, #workspace-container, #canvas-wrapper {
      overscroll-behavior: none !important;
      -webkit-overflow-scrolling: touch;
      touch-action: none !important;
    }

    /* GPU layer promotion for the 3 canvas layers */
    #grid-canvas,
    #board-canvas,
    .upper-canvas,
    #overlay-canvas {
      will-change: transform;
      transform: translateZ(0);
      backface-visibility: hidden;
    }

    /* Mobile GPU Boost Mode: Disable expensive multi-pass backdrop-filter blurs over live 60fps canvas */
    body.mobile-perf-boost .debug-hud,
    body.mobile-perf-boost .minimap-panel,
    body.mobile-perf-boost .context-menu,
    body.mobile-perf-boost .tool-options-bar,
    body.mobile-perf-boost .main-dock,
    body.mobile-perf-boost .equation-pad-modal,
    body.mobile-perf-boost .omni-appearance-popover,
    body.mobile-perf-boost .omni-more-tools-tray,
    body.mobile-perf-boost .omni-select-mode-pillbar,
    body.mobile-perf-boost .zoom-options-floating-bar {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      background: rgba(30, 32, 38, 0.98) !important;
      box-shadow: 0 10px 24px rgba(0, 0, 0, 0.55) !important;
    }

    /* Touch-friendly minimum hit targets and compact mobile layout */
    @media (pointer: coarse), (max-width: 920px) {
      .top-pill-btn {
        height: 34px;
        padding: 0 11px;
        font-size: 11.5px;
      }
      .dock-tool-btn {
        min-width: 48px;
        height: 48px;
      }
      .dock-sq-btn {
        width: 32px;
        height: 34px;
      }
      .ink-swatch {
        width: 28px;
        height: 28px;
      }
      .omni-select-mode-pillbar {
        bottom: 74px;
      }
    }

    /* Floating 2-Finger Gesture HUD Pill */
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
    this.gridRenderer = omniApp.boardManager.gridRenderer;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.isTouchDevice = detectMobileOrTouchDevice();
    this.perfBoostEnabled = this.loadInitialBoostSetting();

    // Fast-path overlay rendering state
    this.overlayRafId = null;
    this.predictedPoints = [];

    // Unified 2-finger pinch + pan state
    this.activeTouches = new Map(); // pointerId -> { x, y, pointerType }
    this.isTwoFingerGesture = false;
    this.prevPinchDist = null;
    this.prevMidpoint = null;
    this.gestureRafId = null;
    this.pendingVpt = null;
    this.isViewportInteracting = false;
    this.interactionEndTimer = null;

    injectMobilePerformanceStyles();
    this.createGestureIndicator();
    this.patchAdaptiveCanvasDpr();
    this.patchFastPathOverlayInking();
    this.installUnifiedTwoFingerGestureEngine();
    this.injectUIControls();
    this.applyMobilePerfBoostState(this.perfBoostEnabled, false);
    this.applyResponsiveMobileDefaults();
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

  /**
   * 1. Adaptive DPR Capping:
   *    Caps devicePixelRatio on mobile/tablet touch screens when Perf Boost is active
   *    so 3x DPR phones don't have to composite 9x pixels across 4 full-screen canvases.
   */
  getEffectiveDpr() {
    const rawDpr = window.devicePixelRatio || 1;
    if (!this.perfBoostEnabled) {
      return Math.min(rawDpr, 2.5);
    }
    const isPhoneViewport = Math.min(window.innerWidth, window.innerHeight) <= 540;
    const cap = isPhoneViewport ? 1.35 : 1.65;
    return Math.min(rawDpr, cap);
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

      if (window.fabric) {
        window.fabric.devicePixelRatio = effectiveDpr;
      }

      bm.canvas.setDimensions({ width: w, height: h });

      // Cap GridRenderer DPR to 1.25x on mobile boost
      bm.gridRenderer.width = w;
      bm.gridRenderer.height = h;
      bm.gridRenderer.dpr = Math.min(effectiveDpr, 1.25);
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

  /**
   * 2. Zero-Redraw Fast-Path Live Inking & Predictive Stylus Lookahead:
   *    - During active Pen, Highlighter, Laser, Arrows, or Shapes drawing, `canvas.requestRenderAll()`
   *      is redirected to a lightweight `scheduleOverlayOnlyRender()` so Fabric.js never re-renders
   *      the main board or procedural grid until the stroke is committed on `pointerup`.
   */
  patchFastPathOverlayInking() {
    const bm = this.boardManager;
    const ink = this.inkEngine;
    const fabricCanvas = this.canvas;
    if (!bm || !ink || !fabricCanvas) return;

    const origRequestRenderAll = fabricCanvas.requestRenderAll.bind(fabricCanvas);
    this.origRequestRenderAll = origRequestRenderAll;

    // Capture predicted pointer events on pointermove for zero-latency ink tip extension
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!ink.isDrawing || ink.activePointerId !== e.pointerId) {
          this.predictedPoints = [];
          return;
        }
        const tool = store.getState().activeTool;
        if (tool !== 'pen' && tool !== 'highlighter' && tool !== 'laser') {
          this.predictedPoints = [];
          return;
        }
        if (typeof e.getPredictedEvents === 'function') {
          const predicted = e.getPredictedEvents();
          if (predicted && predicted.length > 0) {
            this.predictedPoints = predicted.slice(0, 2).map((pe) => {
              const pt = ink.clientToWorld(pe.clientX, pe.clientY);
              return {
                x: pt.x,
                y: pt.y,
                pressure: ink.points[ink.points.length - 1]?.pressure ?? 0.5
              };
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
        const vpt = fabricCanvas.viewportTransform || [1, 0, 0, 1, 0, 0];

        // Temporarily append predicted lookahead points while painting the live stroke
        const hasPredicted =
          ink.isDrawing &&
          this.predictedPoints.length > 0 &&
          ink.points.length >= 2;

        if (hasPredicted) {
          ink.points.push(...this.predictedPoints);
        }

        bm.renderScreenSpaceOverlay(vpt);

        if (hasPredicted) {
          ink.points.splice(ink.points.length - this.predictedPoints.length, this.predictedPoints.length);
        }
      });
    };

    fabricCanvas.requestRenderAll = () => {
      const state = store.getState();
      const tool = state.activeTool;

      // Fast-path: If user is actively drawing a live stroke on the overlay canvas (not erasing),
      // skip redrawing the underlying Fabric objects and background grid!
      const isLiveOverlayOnlyGesture =
        ink.isDrawing &&
        !this.isTwoFingerGesture &&
        (tool === 'pen' ||
          tool === 'highlighter' ||
          tool === 'laser' ||
          tool === 'arrows' ||
          tool === 'shapes');

      if (isLiveOverlayOnlyGesture) {
        scheduleOverlayOnlyRender();
        return fabricCanvas;
      }

      return origRequestRenderAll();
    };
  }

  /**
   * 3. Unified 2-Finger Pinch-Zoom + Simultaneous 2-Finger Pan + Palm/Pinch Stroke Cancellation:
   *    - Disables BoardManager's basic `touchCache` pinch listener so there is zero double-zooming.
   *    - Cancels any accidental 1-finger ink stroke the moment a 2nd finger touches the board.
   *    - Combines 2-finger midpoint translation (pan) and finger distance ratio (zoom) in 1 rAF step.
   */
  installUnifiedTwoFingerGestureEngine() {
    const bm = this.boardManager;
    const ink = this.inkEngine;
    const upperEl = this.canvas.upperCanvasEl;
    if (!upperEl) return;

    const onPointerDownCapture = (e) => {
      if (e.pointerType === 'touch') {
        this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // Keep BoardManager's internal touchCache empty so its legacy pinch handler doesn't conflict
      if (bm.touchCache) {
        bm.touchCache.clear();
        bm.lastPinchDist = null;
      }

      if (this.activeTouches.size >= 2) {
        this.isTwoFingerGesture = true;

        // Immediately cancel any accidental 1-finger stroke or marquee selection!
        if (ink && ink.isDrawing) {
          ink.handlePointerCancel();
        }
        if (bm.isPanning) {
          bm.isPanning = false;
          bm.workspaceEl.classList.remove('cursor-grabbing');
        }
        bm.clearHoldTimer(false);
        this.canvas._groupSelector = null;

        const pts = Array.from(this.activeTouches.values());
        this.prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.prevMidpoint = {
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2
        };

        this.beginViewportFastInteraction();
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onPointerMoveCapture = (e) => {
      if (bm.touchCache && bm.touchCache.size > 0) {
        bm.touchCache.clear();
        bm.lastPinchDist = null;
      }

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
        : [...(this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0])];

      const curZoom = vpt[0] || 1;
      let nextZoom = curZoom;

      if (this.prevPinchDist > 12 && dist > 12) {
        const scaleRatio = dist / this.prevPinchDist;
        nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, curZoom * scaleRatio));
      }

      const rect = bm.boardCanvasEl.getBoundingClientRect();
      const prevLocalMidX = this.prevMidpoint.x - rect.left;
      const prevLocalMidY = this.prevMidpoint.y - rect.top;
      const currLocalMidX = midX - rect.left;
      const currLocalMidY = midY - rect.top;

      // World point under the previous midpoint moves to the new midpoint while scaling by nextZoom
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
          this.updateViewportCulling(targetVpt);
          bm.syncViewportToStore();

          if (this.gestureIndicatorEl) {
            this.gestureIndicatorEl.textContent = `🤏 ${Math.round(targetVpt[0] * 100)}%`;
            this.gestureIndicatorEl.classList.remove('hidden');
          }
        });
      }
    };

    const onPointerUpOrCancel = (e) => {
      if (this.activeTouches.has(e.pointerId)) {
        this.activeTouches.delete(e.pointerId);
      }
      if (this.activeTouches.size < 2) {
        this.prevPinchDist = null;
        this.prevMidpoint = null;
        if (this.isTwoFingerGesture && this.activeTouches.size === 0) {
          this.isTwoFingerGesture = false;
          if (this.gestureIndicatorEl) {
            this.gestureIndicatorEl.classList.add('hidden');
          }
          this.endViewportFastInteraction();
        }
      }
    };

    upperEl.addEventListener('pointerdown', onPointerDownCapture, { capture: true, passive: false });
    window.addEventListener('pointermove', onPointerMoveCapture, { capture: true, passive: false });
    window.addEventListener('pointerup', onPointerUpOrCancel, { capture: true });
    window.addEventListener('pointercancel', onPointerUpOrCancel, { capture: true });
  }

  /**
   * 4. Viewport Frustum Culling & Temporary Bitmap Caching During Pan/Pinch:
   *    - Temporarily caches unselected vector groups and skips rendering off-screen objects
   *      during rapid camera panning/zooming, then restores crisp uncached vectors once settled.
   */
  beginViewportFastInteraction() {
    if (!this.perfBoostEnabled) return;
    if (this.interactionEndTimer) {
      clearTimeout(this.interactionEndTimer);
      this.interactionEndTimer = null;
    }
    if (this.isViewportInteracting) return;
    this.isViewportInteracting = true;

    const activeObj = this.canvas.getActiveObject();
    const objects = this.canvas.getObjects();
    for (let i = 0; i < objects.length; i += 1) {
      const obj = objects[i];
      if (obj !== activeObj && !obj.disappearingInk && obj.type !== 'image') {
        obj.__savedCaching = obj.objectCaching;
        obj.objectCaching = true;
      }
    }
  }

  updateViewportCulling(vpt = this.canvas.viewportTransform) {
    if (!this.perfBoostEnabled || !vpt) return;
    const zoom = vpt[0] || 1;
    const panX = vpt[4] || 0;
    const panY = vpt[5] || 0;
    const margin = 180 / zoom;

    const minWorldX = -panX / zoom - margin;
    const minWorldY = -panY / zoom - margin;
    const maxWorldX = (this.canvas.getWidth() - panX) / zoom + margin;
    const maxWorldY = (this.canvas.getHeight() - panY) / zoom + margin;

    const objects = this.canvas.getObjects();
    for (let i = 0; i < objects.length; i += 1) {
      const obj = objects[i];
      if (obj.disappearingInk || obj.omniType === 'web-embed' || obj.omniType === 'local-video') {
        continue;
      }
      const br = obj.getBoundingRect(false, true);
      const inView =
        br.left + br.width >= minWorldX &&
        br.left <= maxWorldX &&
        br.top + br.height >= minWorldY &&
        br.top <= maxWorldY;

      if (obj.__culledByMobilePerf !== !inView) {
        obj.__culledByMobilePerf = !inView;
        obj.visible = inView;
      }
    }
  }

  endViewportFastInteraction() {
    if (this.interactionEndTimer) clearTimeout(this.interactionEndTimer);
    this.interactionEndTimer = setTimeout(() => {
      this.isViewportInteracting = false;
      const objects = this.canvas.getObjects();
      for (let i = 0; i < objects.length; i += 1) {
        const obj = objects[i];
        if (obj.__culledByMobilePerf) {
          obj.__culledByMobilePerf = false;
          obj.visible = true;
        }
        if (obj.__savedCaching !== undefined) {
          obj.objectCaching = obj.__savedCaching;
          delete obj.__savedCaching;
        }
      }
      if (this.origRequestRenderAll) {
        this.origRequestRenderAll();
      }
    }, 140);
  }

  /**
   * 5. Applies or removes Mobile Performance Boost (DPR cap, GPU blur removal, larger touch handles)
   */
  applyMobilePerfBoostState(enabled, showNotification = true) {
    this.perfBoostEnabled = Boolean(enabled);
    this.saveBoostSetting(this.perfBoostEnabled);

    document.body.classList.toggle('mobile-perf-boost', this.perfBoostEnabled);

    if (window.fabric && window.fabric.Object) {
      window.fabric.Object.prototype.set({
        touchCornerSize: this.perfBoostEnabled ? 34 : 24,
        cornerSize: this.perfBoostEnabled ? 11 : 9
      });
    }

    // Increase streamline smoothing slightly on touch screens for jitter-free finger writing
    if (this.perfBoostEnabled && this.isTouchDevice) {
      store.state.streamline = 0.62;
    }

    this.boardManager.resizeAllCanvases();
    this.syncToggleButtonsUI();

    if (showNotification && this.onToast) {
      this.onToast(
        this.perfBoostEnabled
          ? `📱 Mobile Performance Boost ON (DPR ${this.getEffectiveDpr()}x • Fast-Path Overlay Inking • GPU Blur Off)`
          : '🖥 Desktop Ultra-HiDPI Mode ON (Full Retina DPR & Backdrop Blur Enabled)'
      );
    }
  }

  applyResponsiveMobileDefaults() {
    if (window.innerWidth <= 860) {
      // Auto-collapse radar minimap on compact mobile screens so maximum board space is available
      const minimapMinimizeBtn = document.getElementById('btn-minimap-minimize');
      const minimapBody = document.getElementById('minimap-body');
      if (minimapMinimizeBtn && minimapBody && !minimapBody.classList.contains('hidden')) {
        minimapMinimizeBtn.click();
      }
    }

    // Handle mobile virtual keyboard / orientation visualViewport changes cleanly
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        setTimeout(() => this.boardManager.resizeAllCanvases(), 40);
      });
    }
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.boardManager.resizeAllCanvases(), 120);
    });
  }

  injectUIControls() {
    // 1. Add Mobile Boost toggle chip inside the "Board & Grid" Appearance Popover
    const pop = document.getElementById('omni-appearance-popover');
    if (pop && !document.getElementById('btn-pop-mobile-boost')) {
      const sec = document.createElement('div');
      sec.className = 'omni-pop-section';
      sec.innerHTML = `
        <div class="omni-pop-label-row">
          <span>Touch &amp; Mobile GPU Optimization</span>
          <span id="label-mobile-dpr-readout" style="font-family:var(--font-mono);color:#38bdf8;"></span>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-pop-mobile-boost" class="omni-pop-chip" style="flex:1;">
            📱 Mobile Low-Latency Boost: ON
          </button>
        </div>
      `;
      pop.appendChild(sec);

      document.getElementById('btn-pop-mobile-boost')?.addEventListener('click', () => {
        this.applyMobilePerfBoostState(!this.perfBoostEnabled, true);
      });
    }

    // 2. Add Mobile Boost quick toggle inside "+ More Tools" tray
    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-mobile-boost')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-more-mobile-boost';
      btn.className = 'omni-more-tray-item';
      btn.innerHTML = `
        <span class="omni-more-item-left">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
          <span id="label-more-mobile-boost">Mobile Perf Boost</span>
        </span>
        <span id="badge-more-mobile-boost" class="omni-more-shortcut">ON</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.applyMobilePerfBoostState(!this.perfBoostEnabled, true);
      });
      moreTray.appendChild(btn);
    }

    this.syncToggleButtonsUI();
  }

  syncToggleButtonsUI() {
    const popBtn = document.getElementById('btn-pop-mobile-boost');
    const dprReadout = document.getElementById('label-mobile-dpr-readout');
    const moreBadge = document.getElementById('badge-more-mobile-boost');
    const moreBtn = document.getElementById('btn-more-mobile-boost');

    if (popBtn) {
      popBtn.classList.toggle('active', this.perfBoostEnabled);
      popBtn.textContent = this.perfBoostEnabled
        ? '⚡ Mobile Low-Latency Boost: ON'
        : '🖥 Mobile Low-Latency Boost: OFF';
    }
    if (dprReadout) {
      dprReadout.textContent = `DPR: ${this.getEffectiveDpr()}x`;
    }
    if (moreBadge) {
      moreBadge.textContent = this.perfBoostEnabled ? 'ON' : 'OFF';
      moreBadge.style.color = this.perfBoostEnabled ? '#34d399' : '#94a3b8';
    }
    if (moreBtn) {
      moreBtn.classList.toggle('active', this.perfBoostEnabled);
    }
  }
}

export function initMobilePerformance(omniApp) {
  return new MobilePerformanceFeature(omniApp);
}

export default initMobilePerformance;