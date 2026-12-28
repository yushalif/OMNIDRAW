/**
 * OmniBoard PWA — Section J Feature Plugin:
 * Dedicated Zoom / Magnifying Glass Tool (js/features/zoom-magnifier.js)
 * Capabilities:
 *  - Dock Tool Button (inserted right after Pan) + Keyboard Shortcut (Z)
 *  - Click anywhere on board to Zoom In (1.35x) centered at cursor
 *  - Alt+Click (or switch submode to "Zoom Out (-)") to Zoom Out centered at cursor
 *  - Drag a rectangular Marquee Box to zoom & fit that exact region into the viewport
 *  - Contextual Zoom Options Bar with In/Out toggle, Marquee hint, Fit Selection, Fit Page, and 50%–300% presets
 */
import { store } from '../core/state.js';
import { MIN_ZOOM, MAX_ZOOM } from '../canvas/board-manager.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';

const ZOOM_STEP_FACTOR = 1.35;
const MARQUEE_MIN_DRAG_PX = 12;

function injectZoomToolStyles() {
  if (document.getElementById('omniboard-section-j-styles')) return;
  const style = document.createElement('style');
  style.id = 'omniboard-section-j-styles';
  style.textContent = `
    .workspace-container.cursor-zoom-in,
    .workspace-container.cursor-zoom-in .upper-canvas {
      cursor: zoom-in !important;
    }
    .workspace-container.cursor-zoom-out,
    .workspace-container.cursor-zoom-out .upper-canvas {
      cursor: zoom-out !important;
    }
    .zoom-marquee-overlay {
      position: absolute;
      border: 2px dashed #38bdf8;
      background: rgba(56, 189, 248, 0.15);
      border-radius: 6px;
      pointer-events: none;
      z-index: 820;
      box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.45);
      display: flex;
      align-items: flex-end;
      justify-content: flex-end;
      padding: 4px 6px;
    }
    .zoom-marquee-badge {
      background: rgba(15, 23, 42, 0.88);
      color: #38bdf8;
      border: 1px solid rgba(56, 189, 248, 0.5);
      border-radius: 4px;
      padding: 2px 6px;
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 700;
      white-space: nowrap;
    }
    .zoom-options-floating-bar {
      position: absolute;
      bottom: calc(100% + 10px);
      left: 50%;
      transform: translateX(-50%);
      width: max-content;
      max-width: min(94vw, 960px);
      background: var(--bg-panel);
      border: 1px solid var(--border-subtle);
      border-radius: 22px;
      padding: 8px 14px;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      box-shadow: 0 16px 38px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(14px);
      z-index: 606;
    }
    .bottom-dock-container.dock-vertical .zoom-options-floating-bar {
      bottom: auto;
      left: calc(100% + 8px);
      top: 50%;
      transform: translateY(-50%);
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      width: 232px;
      max-width: min(232px, calc(100vw - 112px));
      max-height: calc(100vh - 72px);
      overflow-y: auto;
      overflow-x: hidden;
      border-radius: 14px;
      padding: 7px 8px;
      gap: 4px;
    }
    .bottom-dock-container.dock-vertical .zoom-options-floating-bar .options-mode-badge,
    .bottom-dock-container.dock-vertical .zoom-options-floating-bar .zoom-hint-chip {
      display: none;
    }
    .bottom-dock-container.dock-vertical .zoom-options-floating-bar .options-divider {
      flex: 1 1 100%;
      width: 100%;
      height: 1px;
      margin: 1px 0;
    }
    .bottom-dock-container.dock-vertical .zoom-options-floating-bar .segmented-pill-group {
      display: inline-flex;
      flex-wrap: nowrap;
      padding: 2px;
      gap: 2px;
      border-radius: 8px;
    }
    .bottom-dock-container.dock-vertical .zoom-options-floating-bar .seg-pill-btn,
    .bottom-dock-container.dock-vertical .zoom-options-floating-bar .eraser-mode-btn {
      min-height: 26px;
      height: 26px;
      padding: 3px 6px;
      border-radius: 6px;
      font-size: 10px;
      gap: 3px;
      white-space: nowrap;
    }
    .bottom-dock-container.dock-vertical .zoom-options-floating-bar .seg-pill-btn svg,
    .bottom-dock-container.dock-vertical .zoom-options-floating-bar .eraser-mode-btn svg {
      width: 14px;
      height: 14px;
    }
    .zoom-hint-chip {
      font-size: 11px;
      color: var(--text-secondary);
      font-weight: 600;
      padding: 0 4px;
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);
}

export class ZoomMagnifierFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.zoomDirection = 'in'; // 'in' | 'out'
    this.isDraggingMarquee = false;
    this.startScreenX = 0;
    this.startScreenY = 0;
    this.currScreenX = 0;
    this.currScreenY = 0;
    this.lastSelectedObjectsBounds = null;

    injectZoomToolStyles();
    this.injectDockButtonAndOptionsBar();
    this.createMarqueeElement();
    this.bindPointerAndKeyEvents();
    this.bindStoreEvents();
  }

  injectDockButtonAndOptionsBar() {
    const dockTools = document.querySelector('#main-dock .dock-tools');
    if (dockTools && !document.getElementById('btn-dock-zoom-tool')) {
      const zoomBtn = document.createElement('button');
      zoomBtn.type = 'button';
      zoomBtn.id = 'btn-dock-zoom-tool';
      zoomBtn.className = 'dock-tool-btn';
      zoomBtn.setAttribute('data-tool', 'zoom');
      zoomBtn.title =
        'Zoom / Magnifier Tool (Z — Click to Zoom In, Alt+Click to Zoom Out, or Drag Box to Zoom to Region)';
      zoomBtn.innerHTML = `
        <span class="tool-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;">
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            <line x1="11" y1="8" x2="11" y2="14"></line>
            <line x1="8" y1="11" x2="14" y2="11"></line>
          </svg>
        </span>
        <span class="tool-name">Zoom</span>
      `;

      const panBtn = dockTools.querySelector('[data-tool="pan"]');
      if (panBtn && panBtn.nextSibling) {
        dockTools.insertBefore(zoomBtn, panBtn.nextSibling);
      } else {
        dockTools.appendChild(zoomBtn);
      }

      zoomBtn.addEventListener('click', () => {
        store.setState({ activeTool: 'zoom' }, 'tool:changed');
        if (this.onToast) {
          this.onToast('Zoom Tool (Z) — Click to Zoom In, Alt+Click to Zoom Out, or Drag Box');
        }
      });
      this.dockZoomBtn = zoomBtn;
    }

    const dockContainer = document.getElementById('bottom-dock-container');
    if (dockContainer && !document.getElementById('zoom-tool-options-bar')) {
      const bar = document.createElement('div');
      bar.id = 'zoom-tool-options-bar';
      bar.className = 'zoom-options-floating-bar hidden';
      bar.innerHTML = `
        <div class="options-mode-badge">
          <span>${VECTOR_ICONS.cursor}</span>
          <span>Magnifier</span>
        </div>
        <div class="segmented-pill-group" title="Zoom Click Direction">
          <button type="button" class="seg-pill-btn active" data-zoom-dir="in" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.zoomIn}<span>Zoom In</span></button>
          <button type="button" class="seg-pill-btn" data-zoom-dir="out" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.zoomOut}<span>Zoom Out</span></button>
        </div>
        <div class="options-divider"></div>
        <div class="segmented-pill-group" title="Quick Zoom Presets">
          <button type="button" class="seg-pill-btn" data-zoom-preset="0.5">50%</button>
          <button type="button" class="seg-pill-btn" data-zoom-preset="1">100%</button>
          <button type="button" class="seg-pill-btn" data-zoom-preset="1.5">150%</button>
          <button type="button" class="seg-pill-btn" data-zoom-preset="2">200%</button>
          <button type="button" class="seg-pill-btn" data-zoom-preset="3">300%</button>
        </div>
        <button type="button" id="btn-zoom-to-selection" class="eraser-mode-btn" title="Zoom to Fit Selected Object(s) or All Board Objects" style="display:inline-flex;align-items:center;gap:4px;">
          ${VECTOR_ICONS.fit}<span>Fit Content</span>
        </button>
        <button type="button" id="btn-zoom-bar-fit-page" class="eraser-mode-btn" title="Fit 1920×1080 Standard Frame" style="display:inline-flex;align-items:center;gap:4px;">
          ${VECTOR_ICONS.expand}<span>Fit 1080p</span>
        </button>
        <span class="zoom-hint-chip">Tip: Drag box to zoom region • Alt+Click to invert</span>
      `;

      dockContainer.insertBefore(bar, dockContainer.firstChild);
      this.optionsBarEl = bar;

      bar.querySelectorAll('[data-zoom-dir]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.zoomDirection = btn.getAttribute('data-zoom-dir') || 'in';
          this.syncOptionsBarUI();
          this.updateZoomCursor();
        });
      });

      bar.querySelectorAll('[data-zoom-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetZoom = Number(btn.getAttribute('data-zoom-preset')) || 1;
          this.boardManager.setZoomLevel(targetZoom);
          if (this.onToast) {
            this.onToast(`Zoom set to ${Math.round(targetZoom * 100)}%`);
          }
        });
      });

      const fitContentBtn = document.getElementById('btn-zoom-to-selection');
      if (fitContentBtn) {
        fitContentBtn.addEventListener('click', () => {
          this.zoomToFitContentOrSelection();
        });
      }

      const fitPageBtn = document.getElementById('btn-zoom-bar-fit-page');
      if (fitPageBtn) {
        fitPageBtn.addEventListener('click', () => {
          this.boardManager.fitReferenceFrame(true);
        });
      }
    }
  }

  createMarqueeElement() {
    if (document.getElementById('zoom-marquee-overlay')) return;
    const marquee = document.createElement('div');
    marquee.id = 'zoom-marquee-overlay';
    marquee.className = 'zoom-marquee-overlay hidden';
    marquee.innerHTML = `<span id="zoom-marquee-badge" class="zoom-marquee-badge">100%</span>`;
    this.workspaceEl.appendChild(marquee);
    this.marqueeEl = marquee;
    this.marqueeBadgeEl = document.getElementById('zoom-marquee-badge');
  }

  syncOptionsBarUI() {
    if (!this.optionsBarEl) return;
    const state = store.getState();
    const isZoomActive = state.activeTool === 'zoom' && !state.isSpacePanning;

    if (this.dockZoomBtn) {
      this.dockZoomBtn.classList.toggle('active', isZoomActive);
    }

    this.optionsBarEl.classList.toggle('hidden', !isZoomActive);

    if (isZoomActive) {
      // Ensure standard tool-options-bar is hidden when zoom tool is active
      const stdBar = document.getElementById('tool-options-bar');
      if (stdBar) stdBar.classList.add('hidden');
    }

    this.optionsBarEl.querySelectorAll('[data-zoom-dir]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-zoom-dir') === this.zoomDirection);
    });
  }

  updateZoomCursor(altPressed = false) {
    this.workspaceEl.classList.remove('cursor-zoom-in', 'cursor-zoom-out');
    const state = store.getState();
    if (state.activeTool !== 'zoom' || state.isSpacePanning) return;

    const effectiveDir = altPressed
      ? this.zoomDirection === 'in'
        ? 'out'
        : 'in'
      : this.zoomDirection;

    this.workspaceEl.classList.add(
      effectiveDir === 'out' ? 'cursor-zoom-out' : 'cursor-zoom-in'
    );
  }

  bindStoreEvents() {
    // Remember last active object bounds before switching to zoom tool so "Fit Content" can target it
    this.canvas.on('selection:created', () => this.captureActiveSelectionBounds());
    this.canvas.on('selection:updated', () => this.captureActiveSelectionBounds());

    store.on('tool:changed', (state) => {
      const isZoom = state.activeTool === 'zoom' && !state.isSpacePanning;
      if (isZoom) {
        this.canvas.selection = false;
        this.canvas.skipTargetFind = true;
        this.canvas.discardActiveObject();
        this.workspaceEl.classList.remove('cursor-crosshair', 'cursor-grab', 'cursor-grabbing');
      }
      this.syncOptionsBarUI();
      this.updateZoomCursor(false);
    });
  }

  captureActiveSelectionBounds() {
    const active = this.canvas.getActiveObject();
    if (active) {
      active.setCoords();
      this.lastSelectedObjectsBounds = active.getBoundingRect(true, true);
    }
  }

  zoomToFitContentOrSelection() {
    const objs = this.canvas.getObjects().filter((o) => o.visible && !o.disappearingInk);
    if (objs.length === 0) {
      this.boardManager.fitReferenceFrame(true);
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    objs.forEach((obj) => {
      obj.setCoords();
      const br = obj.getBoundingRect(true, true);
      if (br.left < minX) minX = br.left;
      if (br.top < minY) minY = br.top;
      if (br.left + br.width > maxX) maxX = br.left + br.width;
      if (br.top + br.height > maxY) maxY = br.top + br.height;
    });

    const contentW = Math.max(120, maxX - minX);
    const contentH = Math.max(90, maxY - minY);
    const pad = 80;
    const viewW = this.canvas.getWidth();
    const viewH = this.canvas.getHeight();

    const targetZoom = Math.max(
      MIN_ZOOM,
      Math.min(MAX_ZOOM, Math.min((viewW - pad * 2) / contentW, (viewH - pad * 2) / contentH))
    );

    const centerX = minX + contentW / 2;
    const centerY = minY + contentH / 2;
    const panX = viewW / 2 - centerX * targetZoom;
    const panY = viewH / 2 - centerY * targetZoom;

    this.canvas.setViewportTransform([targetZoom, 0, 0, targetZoom, panX, panY]);
    this.boardManager.syncViewportToStore();

    if (this.onToast) {
      this.onToast(`Fitted All Board Content (${Math.round(targetZoom * 100)}%)`);
    }
  }

  bindPointerAndKeyEvents() {
    const upperEl = this.canvas.upperCanvasEl;
    if (!upperEl) return;

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Alt' && store.getState().activeTool === 'zoom') {
        this.updateZoomCursor(true);
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Alt' && store.getState().activeTool === 'zoom') {
        this.updateZoomCursor(false);
      }
    });

    upperEl.addEventListener('pointerdown', (e) => {
      const state = store.getState();
      if (state.activeTool !== 'zoom' || state.isSpacePanning) return;
      if (state.viewportLocked) {
        if (this.onToast) this.onToast('Canvas View is locked — unlock in Top Bar to zoom');
        return;
      }
      if (e.button !== 0 && e.button !== 2) return;

      e.preventDefault();
      e.stopPropagation();

      const rect = upperEl.getBoundingClientRect();
      this.isDraggingMarquee = true;
      this.dragRightClick = e.button === 2;
      this.startScreenX = e.clientX - rect.left;
      this.startScreenY = e.clientY - rect.top;
      this.currScreenX = this.startScreenX;
      this.currScreenY = this.startScreenY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isDraggingMarquee) return;
      const rect = upperEl.getBoundingClientRect();
      this.currScreenX = e.clientX - rect.left;
      this.currScreenY = e.clientY - rect.top;

      const w = Math.abs(this.currScreenX - this.startScreenX);
      const h = Math.abs(this.currScreenY - this.startScreenY);

      if (w >= MARQUEE_MIN_DRAG_PX || h >= MARQUEE_MIN_DRAG_PX) {
        const left = Math.min(this.startScreenX, this.currScreenX);
        const top = Math.min(this.startScreenY, this.currScreenY);
        this.marqueeEl.classList.remove('hidden');
        Object.assign(this.marqueeEl.style, {
          left: `${Math.round(left)}px`,
          top: `${Math.round(top)}px`,
          width: `${Math.round(w)}px`,
          height: `${Math.round(h)}px`
        });

        const curZoom = this.canvas.getZoom() || 1;
        const scalePreview = Math.min(
          MAX_ZOOM,
          Math.max(
            MIN_ZOOM,
            curZoom * Math.min(this.canvas.getWidth() / Math.max(40, w), this.canvas.getHeight() / Math.max(40, h)) * 0.88
          )
        );
        if (this.marqueeBadgeEl) {
          this.marqueeBadgeEl.textContent = `→ ${Math.round(scalePreview * 100)}%`;
        }
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.isDraggingMarquee) return;
      this.isDraggingMarquee = false;
      this.marqueeEl.classList.add('hidden');

      const rect = upperEl.getBoundingClientRect();
      const endX = e.clientX - rect.left;
      const endY = e.clientY - rect.top;

      const boxW = Math.abs(endX - this.startScreenX);
      const boxH = Math.abs(endY - this.startScreenY);

      // 1. Marquee Region Zoom if user dragged a box
      if (boxW >= MARQUEE_MIN_DRAG_PX && boxH >= MARQUEE_MIN_DRAG_PX) {
        const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
        const curZoom = vpt[0] || 1;

        const minScreenX = Math.min(this.startScreenX, endX);
        const minScreenY = Math.min(this.startScreenY, endY);
        const worldLeft = (minScreenX - vpt[4]) / curZoom;
        const worldTop = (minScreenY - vpt[5]) / curZoom;
        const worldW = boxW / curZoom;
        const worldH = boxH / curZoom;

        const viewW = this.canvas.getWidth();
        const viewH = this.canvas.getHeight();
        const padFactor = 0.88;

        const targetZoom = Math.max(
          MIN_ZOOM,
          Math.min(
            MAX_ZOOM,
            Math.min((viewW * padFactor) / worldW, (viewH * padFactor) / worldH)
          )
        );

        const worldCenterX = worldLeft + worldW / 2;
        const worldCenterY = worldTop + worldH / 2;
        const nextPanX = viewW / 2 - worldCenterX * targetZoom;
        const nextPanY = viewH / 2 - worldCenterY * targetZoom;

        this.canvas.setViewportTransform([targetZoom, 0, 0, targetZoom, nextPanX, nextPanY]);
        this.boardManager.syncViewportToStore();
        if (this.onToast) {
          this.onToast(`Zoomed to Region (${Math.round(targetZoom * 100)}%)`);
        }
        return;
      }

      // 2. Point Click Zoom In / Out centered at exact cursor position
      const isInvert = Boolean(e.altKey || this.dragRightClick);
      const effectiveDir = isInvert
        ? this.zoomDirection === 'in'
          ? 'out'
          : 'in'
        : this.zoomDirection;

      const curZoom = this.canvas.getZoom() || 1;
      const rawNext =
        effectiveDir === 'out' ? curZoom / ZOOM_STEP_FACTOR : curZoom * ZOOM_STEP_FACTOR;
      const targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, rawNext));

      const point = new window.fabric.Point(endX, endY);
      this.canvas.zoomToPoint(point, targetZoom);
      this.boardManager.syncViewportToStore();
    });
  }
}

export function initZoomMagnifier(omniApp) {
  return new ZoomMagnifierFeature(omniApp);
}

export default initZoomMagnifier;