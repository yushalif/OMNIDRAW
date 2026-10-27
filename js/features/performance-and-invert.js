/**
 * OmniBoard PWA — Section P Feature Plugin:
 * 1. 5-Minute Batch Autosave Timer (300,000ms) — Eliminates the 180ms per-stroke save/thumbnail lag loop
 * 2. Manual Save Shortcut (Ctrl + Shift + S) + Top-Bar "Save Now" Pill Button
 * 3. Instant Zero-Lag Page Switching (In-memory JSON swap without synchronous toDataURL() or IndexedDB writes)
 * 4. Uncapped Native Display Refresh Rate (100Hz / 120Hz / 144Hz / 240Hz+ support) & Throttled Minimap / Mobile DPR
 * 5. Book / PDF Slide / Image Dark-Mode Color Inversion (Per-object via Context Menu + Page-wide via Board & Grid menu)
 */
import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import { CUSTOM_FABRIC_PROPS } from '../canvas/custom-objects.js';

export const AUTOSAVE_INTERVAL_MS = 5 * 60 * 1000; // 5 Minutes (300,000ms)
const MINIMAP_THROTTLE_MS = 160; // ~6 FPS background radar update instead of blocking every render frame

function ensureInvertPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('omniInverted')) {
    CUSTOM_FABRIC_PROPS.push('omniInverted');
  }
}

export function isImageOrSlideObject(obj) {
  if (!obj) return false;
  return (
    obj.type === 'image' ||
    obj.omniType === 'pdf-slide' ||
    Boolean(obj.pdfSlideMeta)
  );
}

function injectPerformanceAndInvertStyles() {
  if (document.getElementById('omniboard-section-p-styles')) return;
  const style = document.createElement('style');
  style.id = 'omniboard-section-p-styles';
  style.textContent = `
    .pill-save-badge.unsaved {
      background: rgba(245, 158, 11, 0.22) !important;
      color: #fbbf24 !important;
      border: 1px solid rgba(245, 158, 11, 0.45);
    }
    .pill-save-badge.saving {
      background: rgba(56, 189, 248, 0.22) !important;
      color: #38bdf8 !important;
    }
    .top-save-now-btn {
      background: rgba(16, 185, 129, 0.18);
      color: #34d399;
      border: 1px solid rgba(16, 185, 129, 0.48);
    }
    .top-save-now-btn:hover {
      background: rgba(16, 185, 129, 0.32);
      color: #ffffff;
    }
  `;
  document.head.appendChild(style);
}

export class PerformanceAndInvertFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.minimap = omniApp.minimap;
    this.debugHud = omniApp.debugHud;
    this.onToast = omniApp.showStatusToast;

    this.hasUnsavedChanges = false;
    this.autosaveTimerId = null;
    this.nextAutosaveTimestamp = Date.now() + AUTOSAVE_INTERVAL_MS;
    this.invertSlidesOnCurrentPage = false;

    // preserve original methods so manual save & 5-min timer can invoke them explicitly
    this.origPersistFileDelta = this.boardManager.persistFileDelta.bind(this.boardManager);
    this.origCapturePageSnapshot = this.boardManager.captureCurrentPageSnapshot.bind(this.boardManager);

    ensureInvertPropsRegistered();
    injectPerformanceAndInvertStyles();

    this.applyHighRefreshAndMobileOptimizations();
    this.installFiveMinuteAutosaveArchitecture();
    this.injectManualSaveButtonAndShortcut();
    this.injectBookAndSlideInversionControls();
    this.bindCanvasInversionRenderer();
  }

  /**
   * ============================================================================
   * 1. High-Refresh Rate (100Hz–240Hz+) & Mobile Touch / Minimap Optimizations
   * ============================================================================
   */
  applyHighRefreshAndMobileOptimizations() {
    // A. Adaptive DPR cap on mobile / coarse touch devices to prevent GPU fill-rate lag
    const isMobileOrCoarse =
      window.innerWidth <= 960 ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    if (isMobileOrCoarse) {
      window.fabric.devicePixelRatio = Math.min(window.devicePixelRatio || 1, 1.35);
      this.boardManager.resizeAllCanvases();
    }

    // B. Throttle MinimapRadar.render() so it never blocks active freehand drawing or 144Hz panning
    if (this.minimap && typeof this.minimap.render === 'function') {
      const origMinimapRender = this.minimap.render.bind(this.minimap);
      let lastMinimapRenderTime = 0;
      let minimapPendingTimer = null;

      this.minimap.render = () => {
        // Never redraw minimap in the middle of a live pen stroke or pinch/pan gesture
        if (this.boardManager.inkEngine?.isDrawing || this.boardManager.isPanning) {
          return;
        }
        const now = performance.now();
        if (now - lastMinimapRenderTime >= MINIMAP_THROTTLE_MS) {
          lastMinimapRenderTime = now;
          origMinimapRender();
        } else if (!minimapPendingTimer) {
          minimapPendingTimer = window.setTimeout(() => {
            minimapPendingTimer = null;
            lastMinimapRenderTime = performance.now();
            origMinimapRender();
          }, MINIMAP_THROTTLE_MS);
        }
      };
    }

    // C. Uncap DebugHud FPS counter so 100Hz / 120Hz / 144Hz / 240Hz monitors show true native refresh rate
    if (this.debugHud && this.debugHud.fpsEl) {
      let frames = 0;
      let lastTick = performance.now();
      const uncappedFpsLoop = (now) => {
        frames += 1;
        const elapsed = now - lastTick;
        if (elapsed >= 450) {
          const trueFps = Math.round((frames * 1000) / elapsed);
          frames = 0;
          lastTick = now;
          if (this.debugHud.fpsEl) {
            this.debugHud.fpsEl.textContent = `${trueFps} FPS`;
          }
          store.state.fps = trueFps;
        }
        requestAnimationFrame(uncappedFpsLoop);
      };
      requestAnimationFrame(uncappedFpsLoop);
    }
  }

  /**
   * ============================================================================
   * 2. 5-Minute Batch Autosave Engine & Instant Zero-Lag Page Switching
   * ============================================================================
   */
  installFiveMinuteAutosaveArchitecture() {
    // Clear any pending 180ms timer from the old architecture
    if (this.boardManager.thumbTimer) {
      clearTimeout(this.boardManager.thumbTimer);
      this.boardManager.thumbTimer = null;
    }

    // Replace captureCurrentPageSnapshot with a fast in-memory JSON update (NO synchronous toDataURL() during page switches!)
    this.boardManager.captureCurrentPageSnapshot = (forceGenerateThumbnail = false) => {
      const currentPage = store.getCurrentPage();
      if (!currentPage || store.getState().isPageSwitching) return;

      currentPage.fabricJSON = historyManager.serializeCleanCanvas();
      currentPage.worldBounds = { ...store.getState().worldBounds };
      currentPage.viewportTransform = [
        ...(this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62])
      ];

      if (forceGenerateThumbnail) {
        this.generateLightweightThumbnailNow(currentPage);
      } else {
        store.emit('pages:updated', store.getState().pages);
      }
    };

    // Replace scheduleThumbnailUpdate so strokes/edits NEVER trigger immediate disk writes or toDataURL()
    this.boardManager.scheduleThumbnailUpdate = () => {
      this.markBoardDirty();
    };

    // Guard persistFileDelta so internal callers during page/move operations only mark dirty unless explicitly forced
    this.boardManager.persistFileDelta = async (forceNow = false) => {
      if (!forceNow) {
        this.markBoardDirty();
        return;
      }
      await this.executeFullSaveNow(false);
    };

    // Start the 5-minute (300,000ms) periodic autosave loop
    this.startFiveMinuteAutosaveTimer();

    // Flush unsaved changes to localStorage backup if the user closes or reloads the browser tab
    window.addEventListener('beforeunload', () => {
      if (this.hasUnsavedChanges) {
        const currentPage = store.getCurrentPage();
        if (currentPage && this.canvas) {
          currentPage.fabricJSON = historyManager.serializeCleanCanvas();
        }
        const state = store.getState();
        const record = {
          id: state.currentFileId,
          title: state.currentFileTitle,
          courseFolder: state.currentCourseFolder,
          theme: state.theme,
          customBgColor: state.customBgColor,
          grid: state.grid,
          gridSize: state.gridSize,
          currentPageIndex: state.currentPageIndex,
          pages: state.pages,
          updatedAt: Date.now()
        };
        const all = this.boardManager.readLocalStorageFiles();
        const idx = all.findIndex((f) => f.id === record.id);
        if (idx >= 0) all[idx] = record;
        else all.unshift(record);
        this.boardManager.writeLocalStorageFiles(all);
      }
    });
  }

  startFiveMinuteAutosaveTimer() {
    if (this.autosaveTimerId) clearInterval(this.autosaveTimerId);
    this.nextAutosaveTimestamp = Date.now() + AUTOSAVE_INTERVAL_MS;

    this.autosaveTimerId = window.setInterval(() => {
      this.nextAutosaveTimestamp = Date.now() + AUTOSAVE_INTERVAL_MS;
      if (this.hasUnsavedChanges) {
        this.executeFullSaveNow(true);
      }
    }, AUTOSAVE_INTERVAL_MS);
  }

  markBoardDirty() {
    const currentPage = store.getCurrentPage();
    if (currentPage && this.canvas && !store.getState().isPageSwitching) {
      currentPage.fabricJSON = historyManager.serializeCleanCanvas();
    }
    this.hasUnsavedChanges = true;
    this.updateAutosaveBadgeUI('unsaved');
  }

  updateAutosaveBadgeUI(mode = 'saved') {
    const badge = document.getElementById('badge-autosave');
    if (!badge) return;
    badge.classList.remove('unsaved', 'saving');

    if (mode === 'unsaved') {
      badge.classList.add('unsaved');
      badge.textContent = '● Unsaved (5m)';
      badge.title = 'Changes held in fast memory — Autosaves every 5 mins, or press Ctrl+Shift+S to save now';
    } else if (mode === 'saving') {
      badge.classList.add('saving');
      badge.textContent = '↻ Saving...';
    } else {
      badge.textContent = '✓ Saved';
      badge.title = 'All changes saved to IndexedDB & LocalStorage';
    }
  }

  generateLightweightThumbnailNow(pageObj) {
    if (!pageObj || !this.canvas) return;
    const savedVpt = this.canvas.viewportTransform
      ? [...this.canvas.viewportTransform]
      : [1, 0, 0, 1, 47, 62];
    try {
      this.boardManager.isExportingThumbnail = true;
      const dataUrl = this.canvas.toDataURL({
        format: 'jpeg',
        quality: 0.65,
        multiplier: 0.12,
        enableRetinaScaling: false
      });
      this.boardManager.isExportingThumbnail = false;
      this.canvas.setViewportTransform(savedVpt);
      pageObj.thumbnail = dataUrl;
      store.emit('pages:updated', store.getState().pages);
    } catch (_) {
      this.boardManager.isExportingThumbnail = false;
      this.canvas.setViewportTransform(savedVpt);
    }
  }

  async executeFullSaveNow(isAutoFiveMin = false) {
    this.updateAutosaveBadgeUI('saving');

    const currentPage = store.getCurrentPage();
    if (currentPage) {
      this.generateLightweightThumbnailNow(currentPage);
    }

    await this.origPersistFileDelta();
    this.hasUnsavedChanges = false;
    this.nextAutosaveTimestamp = Date.now() + AUTOSAVE_INTERVAL_MS;
    this.updateAutosaveBadgeUI('saved');

    if (this.onToast) {
      this.onToast(
        isAutoFiveMin
          ? '💾 5-Minute Autosave Completed'
          : '💾 File & Thumbnails Saved (Ctrl+Shift+S)'
      );
    }
  }

  /**
   * ============================================================================
   * 3. Manual Save Button & Ctrl + Shift + S Keyboard Shortcut
   * ============================================================================
   */
  injectManualSaveButtonAndShortcut() {
    const topBarLeft = document.querySelector('#top-bar .top-bar-left');
    const libraryBtn = document.getElementById('btn-open-library');

    if (topBarLeft && !document.getElementById('btn-top-manual-save')) {
      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.id = 'btn-top-manual-save';
      saveBtn.className = 'top-pill-btn top-save-now-btn';
      saveBtn.title = 'Save File & Update Page Thumbnails Now (Ctrl + Shift + S)';
      saveBtn.innerHTML = `
        <span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="display:block;">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
            <polyline points="17 21 17 13 7 13 7 21"></polyline>
            <polyline points="7 3 7 8 15 8"></polyline>
          </svg>
        </span>
        <span>Save</span>
      `;
      saveBtn.addEventListener('click', () => {
        this.executeFullSaveNow(false);
      });

      if (libraryBtn && libraryBtn.nextSibling) {
        topBarLeft.insertBefore(saveBtn, libraryBtn.nextSibling);
      } else {
        topBarLeft.appendChild(saveBtn);
      }
    }

    // Bind Ctrl + Shift + S (and Cmd + Shift + S) for immediate manual save
    window.addEventListener(
      'keydown',
      (e) => {
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
          e.preventDefault();
          e.stopPropagation();
          this.executeFullSaveNow(false);
        }
      },
      true
    );
  }

  /**
   * ============================================================================
   * 4. Book / PDF Slide / Image Dark-Mode Color Inversion
   *    Allows inverting bright white imported PDF slides, book pages, or images
   *    either per-object (via 400ms Hold Context Menu) or for all slides on the page!
   * ============================================================================
   */
  injectBookAndSlideInversionControls() {
    // A. Inject "Invert Slide / Image Colors" button into the 400ms Hold / Right-Click Context Menu
    const ctxGrid = document.querySelector('#context-menu .context-menu-grid');
    if (ctxGrid && !document.getElementById('ctx-btn-invert-image')) {
      const invertBtn = document.createElement('button');
      invertBtn.type = 'button';
      invertBtn.id = 'ctx-btn-invert-image';
      invertBtn.className = 'ctx-btn';
      invertBtn.style.gridColumn = 'span 2';
      invertBtn.title = 'Invert colors of selected PDF Slide, Book Page, or Image for comfortable Dark-Mode reading';
      invertBtn.innerHTML = `
        <span class="ctx-icon">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 0 0 20z" fill="currentColor"/></svg>
        </span>
        <span class="ctx-label">Invert Book / Slide Colors (Dark Mode)</span>
      `;
      ctxGrid.appendChild(invertBtn);

      invertBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleInversionOnActiveSelection();
      });
      this.ctxInvertBtn = invertBtn;
    }

    // B. Inject "Invert Imported PDF / Book Slides on Page" toggle inside the consolidated "Board & Grid" popover
    const appearancePopover = document.getElementById('omni-appearance-popover');
    if (appearancePopover && !document.getElementById('btn-pop-invert-all-slides')) {
      const sec = document.createElement('div');
      sec.className = 'omni-pop-section';
      sec.style.borderTop = '1px solid var(--border-subtle)';
      sec.style.paddingTop = '8px';
      sec.innerHTML = `
        <div class="omni-pop-label-row">
          <span>Imported Books / PDF Slides Comfort</span>
        </div>
        <button type="button" id="btn-pop-invert-all-slides" class="omni-pop-chip" style="width:100%;padding:8px 12px;">
          <span>◐ Invert All PDF Slides &amp; Images on Page (Dark Mode)</span>
        </button>
      `;
      appearancePopover.appendChild(sec);

      const popBtn = document.getElementById('btn-pop-invert-all-slides');
      popBtn?.addEventListener('click', () => {
        this.toggleInversionOnAllPageSlides();
      });
      this.popInvertAllBtn = popBtn;
    }
  }

  toggleInversionOnActiveSelection() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const imageItems = items.filter((obj) => isImageOrSlideObject(obj));

    if (imageItems.length === 0) {
      if (this.onToast) {
        this.onToast('ℹ️ Select an imported PDF Slide, Book Page, or Image to invert its colors');
      }
      return;
    }

    const nextInverted = !imageItems.every((i) => Boolean(i.omniInverted));
    imageItems.forEach((imgObj) => {
      this.applyInversionStateToFabricImage(imgObj, nextInverted);
    });

    this.canvas.requestRenderAll();
    historyManager.saveState('image:invert-toggled');
    this.markBoardDirty();

    if (this.onToast) {
      this.onToast(
        nextInverted
          ? '◐ Inverted Book / Slide Colors for Dark Mode'
          : '☀ Restored Original Book / Slide Colors'
      );
    }
  }

  toggleInversionOnAllPageSlides() {
    const allImages = this.canvas
      .getObjects()
      .filter((obj) => isImageOrSlideObject(obj));

    if (allImages.length === 0) {
      if (this.onToast) {
        this.onToast('ℹ️ No imported PDF Slides or Images on this page yet');
      }
      return;
    }

    const nextInverted = !allImages.every((i) => Boolean(i.omniInverted));
    allImages.forEach((imgObj) => {
      this.applyInversionStateToFabricImage(imgObj, nextInverted);
    });

    if (this.popInvertAllBtn) {
      this.popInvertAllBtn.classList.toggle('active', nextInverted);
    }

    this.canvas.requestRenderAll();
    historyManager.saveState('page:slides-inverted');
    this.markBoardDirty();

    if (this.onToast) {
      this.onToast(
        nextInverted
          ? `◐ Inverted ${allImages.length} Slide(s)/Image(s) on this page`
          : `☀ Restored original colors on ${allImages.length} Slide(s)/Image(s)`
      );
    }
  }

  /**
   * Hooks into Fabric.Image._render so any image/PDF slide with `omniInverted: true`
   * renders with hardware-accelerated 2D canvas filter `invert(1) hue-rotate(180deg)`
   * (inverts white paper to dark slate while preserving diagram hue colors!).
   */
  applyInversionStateToFabricImage(imgObj, isInverted) {
    if (!imgObj) return;
    imgObj.set('omniInverted', Boolean(isInverted));
    imgObj.dirty = true;
  }

  bindCanvasInversionRenderer() {
    const { fabric } = window;
    if (!fabric || !fabric.Image || fabric.Image.prototype.__omniInvertPatched) return;

    const origImageRender = fabric.Image.prototype._render;
    fabric.Image.prototype._render = function (ctx) {
      if (this.omniInverted) {
        ctx.save();
        ctx.filter = 'invert(1) hue-rotate(180deg) contrast(0.96)';
        origImageRender.call(this, ctx);
        ctx.restore();
      } else {
        origImageRender.call(this, ctx);
      }
    };
    fabric.Image.prototype.__omniInvertPatched = true;

    // Sync Context Menu button state when selecting an image/slide
    store.on('selection:changed', () => {
      if (!this.ctxInvertBtn) return;
      const active = this.canvas.getActiveObject();
      if (!active) return;
      const items = active.type === 'activeSelection' ? active.getObjects() : [active];
      const imageItems = items.filter((o) => isImageOrSlideObject(o));
      const allInv = imageItems.length > 0 && imageItems.every((i) => Boolean(i.omniInverted));
      this.ctxInvertBtn.classList.toggle('active', allInv);
    });
  }
}

export function initPerformanceAndInvert(omniApp) {
  return new PerformanceAndInvertFeature(omniApp);
}

export default initPerformanceAndInvert;