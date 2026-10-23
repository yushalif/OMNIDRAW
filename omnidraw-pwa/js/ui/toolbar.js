/**
 * OmniBoard PWA — Top Bar, Left Document Pages Sidebar, Moveable Bottom Dock & Contextual Tool Options Bar (js/ui/toolbar.js)
 * Matches Screenshots 1–6 pixel-for-pixel:
 *  - Screenshot 1: Top bar pills, Left DOCUMENT PAGES sidebar, Bottom Dock with Select/Pan/Brush Pen/Marker/Laser/Eraser/Shapes/Test Shapes
 *  - Screenshot 2: Brush Pen popover (2 rows: Brush Pen badge, Ballpoint/Brush Pen/Calligraphy, Pressure: ON + bar, Swatches + 🎨; Row 2: Size slider + preview box)
 *  - Screenshot 3: Chisel Marker popover (1 row: Chisel Marker badge, 6 marker swatches + 🎨, Chisel Width slider + yellow rectangle preview)
 *  - Screenshot 4: Laser Ink popover (1 row: Laser Ink badge, 4 laser swatches + 🎨, Beam Width slider + red dot preview)
 *  - Screenshot 5: Multi-Eraser popover (1 row: Multi-Eraser badge, Whole Stroke / Point Split / Lasso Loop / Palm Wipe, Eraser Size slider + coral circle preview)
 *  - Screenshot 6: Custom RGB Color Picker (`🎨` `<input type="color">`)
 * Allowed imports: state.js, history.js
 */

import {
  store,
  PEN_SWATCHES,
  HIGHLIGHTER_SWATCHES,
  LASER_SWATCHES,
  PEN_BRUSH_TYPES,
  resolveAutoContrastColor
} from '../core/state.js';
import { historyManager } from '../core/history.js';

const BRUSH_META = {
  ballpoint: { icon: '✒️', label: 'Ballpoint' },
  fountain: { icon: '🖌️', label: 'Brush Pen' },
  calligraphy: { icon: '🖋️', label: 'Calligraphy' }
};

export class ToolbarController {
  constructor(boardManager, onToast) {
    this.boardManager = boardManager;
    this.onToast = onToast;

    // Top Bar elements
    this.togglePagesBtn = document.getElementById('btn-toggle-pages');
    this.badgePageRatio = document.getElementById('badge-page-ratio');
    this.themeSelect = document.getElementById('select-theme');
    this.gridSelect = document.getElementById('select-grid');
    this.gridSizeSelect = document.getElementById('select-grid-size');
    this.expandCanvasBtn = document.getElementById('btn-expand-canvas');
    this.seedDemoBtn = document.getElementById('btn-seed-demo');
    this.clearPageBtn = document.getElementById('btn-clear-page');
    this.toggleHudBtn = document.getElementById('btn-toggle-hud');

    // Left Document Pages Sidebar elements
    this.pageDrawer = document.getElementById('page-drawer');
    this.sidebarPageCount = document.getElementById('sidebar-page-count');
    this.drawerAddPageBtn = document.getElementById('btn-drawer-add-page');
    this.pageListEl = document.getElementById('page-list');

    // Contextual Tool Options Popover elements
    this.dockContainer = document.getElementById('bottom-dock-container');
    this.toolOptionsBar = document.getElementById('tool-options-bar');
    this.optionsModeBadge = document.getElementById('options-mode-badge');
    this.penBrushGroup = document.getElementById('pen-brush-group');
    this.pressureToggleBtn = document.getElementById('btn-toggle-pressure');
    this.pressurePillLabel = document.getElementById('pressure-pill-label');
    this.pressureMeterFill = document.getElementById('pressure-meter-fill');

    this.eraserModeGroup = document.getElementById('eraser-mode-group');
    this.shapeModeGroup = document.getElementById('shape-mode-group');

    this.swatchesDividerLeft = document.getElementById('swatches-divider-left');
    this.swatchesSection = document.getElementById('swatches-section');
    this.swatchListEl = document.getElementById('ink-swatch-list');
    this.customColorInput = document.getElementById('input-custom-color');

    this.sliderDivider = document.getElementById('slider-divider');
    this.sliderSection = document.getElementById('slider-section');
    this.sliderTitleLabel = document.getElementById('label-slider-title');
    this.strokeWidthSlider = document.getElementById('input-stroke-width');
    this.strokeWidthLabel = document.getElementById('label-stroke-width');
    this.strokePreviewIndicator = document.getElementById('stroke-preview-indicator');

    // Bottom Dock elements
    this.dockDragBtn = document.getElementById('btn-dock-drag');
    this.dockLockBtn = document.getElementById('btn-dock-lock');
    this.dockHideBtn = document.getElementById('btn-dock-hide');
    this.dockPenIcon = document.getElementById('dock-pen-icon');
    this.dockPenLabel = document.getElementById('dock-pen-label');
    this.dockTestShapesBtn = document.getElementById('btn-dock-test-shapes');
    this.undoBtn = document.getElementById('btn-undo');
    this.redoBtn = document.getElementById('btn-redo');

    this.zoomOutBtn = document.getElementById('btn-zoom-out');
    this.zoomResetBtn = document.getElementById('btn-zoom-reset');
    this.zoomInBtn = document.getElementById('btn-zoom-in');
    this.zoomFitBtn = document.getElementById('btn-zoom-fit');

    this.prevPageBtn = document.getElementById('btn-prev-page');
    this.dockPageLabel = document.getElementById('dock-page-label');
    this.nextPageBtn = document.getElementById('btn-next-page');
    this.showToolbarPill = document.getElementById('btn-show-toolbar');

    this.isDraggingDock = false;
    this.dockDragOffsetX = 0;
    this.dockDragOffsetY = 0;

    this.bindTopBarEvents();
    this.bindDockEvents();
    this.bindDockDragEvents();
    this.bindStoreListeners();

    this.syncToolbarUI();
    this.renderPageDrawer();
  }

  bindTopBarEvents() {
    this.togglePagesBtn.addEventListener('click', () => {
      const nextOpen = !store.getState().pageDrawerOpen;
      store.setState({ pageDrawerOpen: nextOpen }, 'drawer:toggled');
      this.pageDrawer.classList.toggle('hidden', !nextOpen);
      this.togglePagesBtn.classList.toggle('active', nextOpen);
    });

    this.themeSelect.addEventListener('change', (e) => {
      store.setState({ theme: e.target.value }, 'theme:changed');
    });

    this.gridSelect.addEventListener('change', (e) => {
      store.setState({ grid: e.target.value }, 'grid:changed');
    });

    this.gridSizeSelect.addEventListener('change', (e) => {
      store.setState({ gridSize: Number(e.target.value) }, 'grid:changed');
    });

    this.expandCanvasBtn.addEventListener('click', () => {
      this.boardManager.expandCanvasManually();
    });

    this.seedDemoBtn.addEventListener('click', () => {
      this.boardManager.spawnTestShapes();
    });

    this.clearPageBtn.addEventListener('click', () => {
      this.boardManager.clearCurrentPage();
      if (this.onToast) this.onToast('🗑️ Cleared current page');
    });

    this.toggleHudBtn.addEventListener('click', () => {
      const next = !store.getState().hudVisible;
      store.setState({ hudVisible: next }, 'hud:visibility');
      this.toggleHudBtn.classList.toggle('active', next);
    });

    this.drawerAddPageBtn.addEventListener('click', () => {
      this.boardManager.addNewPage();
      if (this.onToast) this.onToast('📄 Added new page');
    });
  }

  bindDockEvents() {
    // Primary Dock Tool Buttons
    document.querySelectorAll('.dock-tool-btn[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const requestedTool = btn.getAttribute('data-tool');
        const state = store.getState();

        if (requestedTool === 'pen' && state.activeTool === 'pen') {
          this.cyclePenBrushType();
          return;
        }

        store.setState({ activeTool: requestedTool }, 'tool:changed');
      });
    });

    // Pen Subtype Buttons
    document.querySelectorAll('.seg-pill-btn[data-brush]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const brush = btn.getAttribute('data-brush');
        store.setState({ penBrushType: brush, activeTool: 'pen' }, 'tool:changed');
      });
    });

    // Eraser Submode Buttons (Matches Screenshot 5)
    document.querySelectorAll('.eraser-mode-btn[data-eraser]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-eraser');
        store.setState({ eraserMode: mode, activeTool: 'eraser' }, 'tool:changed');
      });
    });

    // Phase 3 Shape Subtype Buttons
    document.querySelectorAll('.eraser-mode-btn[data-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shapeType = btn.getAttribute('data-shape');
        store.setState({ shapeType, activeTool: 'shapes' }, 'tool:changed');
      });
    });

    // Custom Color Picker Input (`🎨` - Matches Screenshot 6)
    this.customColorInput.addEventListener('input', (e) => {
      const picked = e.target.value;
      const tool = store.getState().activeTool;
      if (tool === 'highlighter') {
        store.setState({ highlighterColor: picked }, 'ink:config');
      } else if (tool === 'laser') {
        store.setState({ laserColor: picked }, 'ink:config');
      } else if (tool === 'shapes') {
        store.setState({ shapeColor: picked, shapeAutoContrast: false }, 'ink:config');
      } else {
        store.setState({ penColor: picked, penAutoContrast: false }, 'ink:config');
      }
      this.syncToolbarUI();
    });

    // Size / Width Slider
    this.strokeWidthSlider.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      const tool = store.getState().activeTool;
      if (tool === 'highlighter') {
        store.setState({ highlighterWidth: val }, 'ink:config');
      } else if (tool === 'laser') {
        store.setState({ laserWidth: val }, 'ink:config');
      } else if (tool === 'eraser') {
        store.setState({ eraserSize: val }, 'ink:config');
      } else if (tool === 'shapes') {
        store.setState({ shapeStrokeWidth: val }, 'ink:config');
      } else {
        store.setState({ penWidth: val }, 'ink:config');
      }
      this.syncToolbarUI();
    });

    // Stylus Pressure Toggle Pill
    this.pressureToggleBtn.addEventListener('click', () => {
      const next = !store.getState().usePressure;
      store.setState({ usePressure: next }, 'ink:config');
      if (this.onToast) {
        this.onToast(`⚡ Hardware Stylus Pressure: ${next ? 'ON' : 'OFF'}`);
      }
    });

    // Dock Test Shapes Button
    this.dockTestShapesBtn.addEventListener('click', () => {
      this.boardManager.spawnTestShapes();
    });

    // Undo / Redo
    this.undoBtn.addEventListener('click', () => {
      historyManager.undo(() => this.boardManager.scheduleThumbnailUpdate());
    });
    this.redoBtn.addEventListener('click', () => {
      historyManager.redo(() => this.boardManager.scheduleThumbnailUpdate());
    });

    // Dock Zoom Controls
    this.zoomOutBtn.addEventListener('click', () => {
      this.boardManager.setZoomLevel(store.getState().zoom / 1.2);
    });
    this.zoomInBtn.addEventListener('click', () => {
      this.boardManager.setZoomLevel(store.getState().zoom * 1.2);
    });
    this.zoomResetBtn.addEventListener('click', () => {
      this.boardManager.setZoomLevel(1.0);
    });
    this.zoomFitBtn.addEventListener('click', () => {
      this.boardManager.fitReferenceFrame(true);
    });

    // Dock Page Navigation
    this.prevPageBtn.addEventListener('click', () => {
      const idx = store.getState().currentPageIndex;
      if (idx > 0) this.boardManager.switchToPage(idx - 1);
    });
    this.nextPageBtn.addEventListener('click', () => {
      const state = store.getState();
      if (state.currentPageIndex < state.pages.length - 1) {
        this.boardManager.switchToPage(state.currentPageIndex + 1);
      }
    });

    // Dock Lock / Unlock / Hide
    this.dockLockBtn.addEventListener('click', (e) => {
      if (e.shiftKey) {
        this.resetDockPosition();
        return;
      }
      const nextLocked = !store.getState().dockLocked;
      store.setState({ dockLocked: nextLocked }, 'dock:changed');
      if (this.onToast) {
        this.onToast(
          nextLocked
            ? '🔒 Bottom Toolbar Locked'
            : '🔓 Toolbar Unlocked — Drag via ⠿ handle (Double-click 🔒 to reset)'
        );
      }
    });

    this.dockLockBtn.addEventListener('dblclick', () => {
      this.resetDockPosition();
    });

    this.dockHideBtn.addEventListener('click', () => {
      store.setState({ dockHidden: true }, 'dock:changed');
    });

    this.showToolbarPill.addEventListener('click', () => {
      store.setState({ dockHidden: false }, 'dock:changed');
    });
  }

  bindDockDragEvents() {
    this.dockDragBtn.addEventListener('pointerdown', (e) => {
      if (store.getState().dockLocked) {
        if (this.onToast) {
          this.onToast('🔒 Toolbar is locked. Click 🔒 to unlock dragging.');
        }
        return;
      }
      e.preventDefault();
      const rect = this.dockContainer.getBoundingClientRect();
      this.isDraggingDock = true;
      this.dockDragOffsetX = e.clientX - rect.left;
      this.dockDragOffsetY = e.clientY - rect.top;
      this.dockContainer.classList.add('custom-pos');
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isDraggingDock) return;
      const rect = this.dockContainer.getBoundingClientRect();
      const pad = 8;
      let nextX = e.clientX - this.dockDragOffsetX;
      let nextY = e.clientY - this.dockDragOffsetY;

      nextX = Math.max(pad, Math.min(window.innerWidth - rect.width - pad, nextX));
      nextY = Math.max(54, Math.min(window.innerHeight - rect.height - pad, nextY));

      this.dockContainer.style.left = `${nextX}px`;
      this.dockContainer.style.top = `${nextY}px`;
      this.dockContainer.style.bottom = 'auto';
      store.setState({ dockX: Math.round(nextX), dockY: Math.round(nextY) }, 'dock:moved');
    });

    window.addEventListener('pointerup', () => {
      this.isDraggingDock = false;
    });
  }

  resetDockPosition() {
    this.dockContainer.classList.remove('custom-pos');
    this.dockContainer.style.left = '50%';
    this.dockContainer.style.top = 'auto';
    this.dockContainer.style.bottom = '14px';
    store.setState({ dockLocked: true, dockX: null, dockY: null }, 'dock:changed');
    if (this.onToast) {
      this.onToast('⌖ Toolbar snapped to bottom-center & locked');
    }
  }

  cyclePenBrushType() {
    const state = store.getState();
    if (state.activeTool !== 'pen') {
      store.setState({ activeTool: 'pen' }, 'tool:changed');
      return;
    }
    const currentIdx = PEN_BRUSH_TYPES.indexOf(state.penBrushType);
    const nextBrush = PEN_BRUSH_TYPES[(currentIdx + 1) % PEN_BRUSH_TYPES.length];
    store.setState({ penBrushType: nextBrush, activeTool: 'pen' }, 'tool:changed');
    const meta = BRUSH_META[nextBrush];
    if (this.onToast && meta) {
      this.onToast(`${meta.icon} Switched Pen to ${meta.label}`);
    }
  }

  renderSwatches() {
    const state = store.getState();
    const tool = state.activeTool;

    let swatches = PEN_SWATCHES;
    if (tool === 'highlighter') {
      swatches = HIGHLIGHTER_SWATCHES;
    } else if (tool === 'laser') {
      swatches = LASER_SWATCHES;
    }

    this.swatchListEl.innerHTML = '';
    swatches.forEach((sw) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ink-swatch';
      btn.title = sw.label;

      if (sw.autoContrast) {
        btn.classList.add('ink-swatch-autocontrast');
        btn.textContent = '◑';
      } else {
        btn.style.backgroundColor = sw.color;
      }

      let isActive = false;
      if (tool === 'highlighter') {
        isActive = state.highlighterColor.toLowerCase() === sw.color.toLowerCase();
      } else if (tool === 'laser') {
        isActive = state.laserColor.toLowerCase() === sw.color.toLowerCase();
      } else if (tool === 'shapes') {
        isActive = sw.autoContrast
          ? state.shapeAutoContrast
          : !state.shapeAutoContrast && state.shapeColor.toLowerCase() === sw.color.toLowerCase();
      } else {
        isActive = sw.autoContrast
          ? state.penAutoContrast
          : !state.penAutoContrast && state.penColor.toLowerCase() === sw.color.toLowerCase();
      }

      if (isActive) {
        btn.classList.add('active');
      }

      btn.addEventListener('click', () => {
        if (tool === 'highlighter') {
          store.setState({ highlighterColor: sw.color }, 'ink:config');
        } else if (tool === 'laser') {
          store.setState({ laserColor: sw.color }, 'ink:config');
        } else if (tool === 'shapes') {
          if (sw.autoContrast) {
            store.setState({ shapeColor: 'AUTO', shapeAutoContrast: true }, 'ink:config');
          } else {
            store.setState({ shapeColor: sw.color, shapeAutoContrast: false }, 'ink:config');
          }
        } else if (sw.autoContrast) {
          store.setState({ penColor: 'AUTO', penAutoContrast: true }, 'ink:config');
        } else {
          store.setState({ penColor: sw.color, penAutoContrast: false }, 'ink:config');
        }
        this.syncToolbarUI();
      });

      this.swatchListEl.appendChild(btn);
    });
  }

  bindStoreListeners() {
    store.on('state:changed', () => this.syncToolbarUI());
    store.on('ink:pressure', (state) => {
      const pct = Math.max(8, Math.round((state.livePressure || 0) * 100));
      if (this.pressureMeterFill) {
        this.pressureMeterFill.style.width = `${pct}%`;
      }
    });
    store.on('history:stack', (info) => {
      this.undoBtn.disabled = !info.canUndo;
      this.redoBtn.disabled = !info.canRedo;
    });
    store.on('pages:updated', () => {
      this.renderPageDrawer();
    });
    store.on('page:switched', () => {
      this.renderPageDrawer();
    });
  }

  syncToolbarUI() {
    const state = store.getState();

    // Top bar selects
    if (this.themeSelect.value !== state.theme) {
      this.themeSelect.value = state.theme;
    }
    if (this.gridSelect.value !== state.grid) {
      this.gridSelect.value = state.grid;
    }
    if (this.gridSizeSelect.value !== String(state.gridSize)) {
      this.gridSizeSelect.value = String(state.gridSize);
    }

    // Page indicators in top bar, sidebar & dock
    const pCur = state.currentPageIndex + 1;
    const pTot = state.pages.length;
    if (this.badgePageRatio) this.badgePageRatio.textContent = `${pCur} / ${pTot}`;
    if (this.sidebarPageCount) this.sidebarPageCount.textContent = String(pTot);
    if (this.dockPageLabel) this.dockPageLabel.textContent = `Page ${pCur} / ${pTot}`;
    this.prevPageBtn.disabled = state.currentPageIndex <= 0;
    this.nextPageBtn.disabled = state.currentPageIndex >= state.pages.length - 1;

    // Zoom readout
    this.zoomResetBtn.textContent = `${Math.round((state.zoom || 1) * 100)}%`;

    // Active tool button highlight
    const effectiveTool = state.isSpacePanning ? 'pan' : state.activeTool;
    document.querySelectorAll('.dock-tool-btn[data-tool]').forEach((btn) => {
      const t = btn.getAttribute('data-tool');
      btn.classList.toggle('active', t === effectiveTool);
    });

    // Pen dock button icon & label
    const brushMeta = BRUSH_META[state.penBrushType] || BRUSH_META.fountain;
    if (this.dockPenIcon) this.dockPenIcon.textContent = brushMeta.icon;
    if (this.dockPenLabel) this.dockPenLabel.textContent = brushMeta.label;

    // Contextual Popover Bar visibility (Shown for pen, highlighter, laser, eraser, shapes)
    const tool = state.activeTool;
    const showPopover =
      tool === 'pen' ||
      tool === 'highlighter' ||
      tool === 'laser' ||
      tool === 'eraser' ||
      tool === 'shapes';

    this.toolOptionsBar.classList.toggle('hidden', !showPopover);

    if (showPopover) {
      const isPen = tool === 'pen';
      const isHighlighter = tool === 'highlighter';
      const isLaser = tool === 'laser';
      const isEraser = tool === 'eraser';
      const isShapes = tool === 'shapes';

      // Mode Badge
      if (isPen) {
        this.optionsModeBadge.innerHTML = `<span>${brushMeta.icon}</span><span>${brushMeta.label}</span>`;
      } else if (isHighlighter) {
        this.optionsModeBadge.innerHTML = `<span>🖍️</span><span>Chisel Marker</span>`;
      } else if (isLaser) {
        this.optionsModeBadge.innerHTML = `<span>🔦</span><span>Laser Ink</span>`;
      } else if (isEraser) {
        this.optionsModeBadge.innerHTML = `<span>🧹</span><span>Multi-Eraser</span>`;
      } else if (isShapes) {
        this.optionsModeBadge.innerHTML = `<span>📐</span><span>Note 3 Shapes</span>`;
      }

      // Show/Hide sub-groups
      this.penBrushGroup.classList.toggle('hidden', !isPen);
      this.pressureToggleBtn.classList.toggle('hidden', !isPen);
      this.eraserModeGroup.classList.toggle('hidden', !isEraser);
      this.shapeModeGroup.classList.toggle('hidden', !isShapes);

      // Swatches are hidden only in Eraser mode (Matches Screenshot 5)
      this.swatchesDividerLeft.classList.toggle('hidden', isEraser || isHighlighter || isLaser);
      this.swatchesSection.classList.toggle('hidden', isEraser);

      // Sync segmented buttons
      document.querySelectorAll('.seg-pill-btn[data-brush]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-brush') === state.penBrushType);
      });
      document.querySelectorAll('.eraser-mode-btn[data-eraser]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-eraser') === state.eraserMode);
      });
      document.querySelectorAll('.eraser-mode-btn[data-shape]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-shape') === state.shapeType);
      });

      // Pressure pill
      this.pressureToggleBtn.classList.toggle('active', state.usePressure);
      if (this.pressurePillLabel) {
        this.pressurePillLabel.textContent = `⚡ Pressure: ${state.usePressure ? 'ON' : 'OFF'}`;
      }

      // Slider title, value & preview indicator
      let widthVal = state.penWidth;
      let sliderTitle = 'Size';
      let previewColor = state.penAutoContrast
        ? resolveAutoContrastColor(state.theme)
        : state.penColor;

      if (isHighlighter) {
        widthVal = state.highlighterWidth;
        sliderTitle = 'Chisel Width';
        previewColor = state.highlighterColor;
        this.strokeWidthSlider.min = '8';
        this.strokeWidthSlider.max = '64';
      } else if (isLaser) {
        widthVal = state.laserWidth;
        sliderTitle = 'Beam Width';
        previewColor = state.laserColor;
        this.strokeWidthSlider.min = '2';
        this.strokeWidthSlider.max = '24';
      } else if (isEraser) {
        widthVal = state.eraserSize;
        sliderTitle = 'Eraser Size';
        previewColor = '#f87171';
        this.strokeWidthSlider.min = '8';
        this.strokeWidthSlider.max = '80';
      } else if (isShapes) {
        widthVal = state.shapeStrokeWidth;
        sliderTitle = 'Stroke';
        previewColor = state.shapeAutoContrast
          ? resolveAutoContrastColor(state.theme)
          : state.shapeColor;
        this.strokeWidthSlider.min = '2';
        this.strokeWidthSlider.max = '16';
      } else {
        this.strokeWidthSlider.min = '1';
        this.strokeWidthSlider.max = '48';
      }

      this.sliderTitleLabel.textContent = sliderTitle;
      this.strokeWidthSlider.value = String(widthVal);
      this.strokeWidthLabel.textContent = `${widthVal}px`;

      // Update live preview box indicator (Matches Screenshots 2, 3, 4, 5)
      if (this.strokePreviewIndicator) {
        if (isHighlighter) {
          this.strokePreviewIndicator.style.width = '22px';
          this.strokePreviewIndicator.style.height = `${Math.min(22, Math.max(6, widthVal * 0.55))}px`;
          this.strokePreviewIndicator.style.borderRadius = '3px';
          this.strokePreviewIndicator.style.background = previewColor;
          this.strokePreviewIndicator.style.boxShadow = 'none';
        } else if (isLaser) {
          const d = Math.min(18, Math.max(5, widthVal));
          this.strokePreviewIndicator.style.width = `${d}px`;
          this.strokePreviewIndicator.style.height = `${d}px`;
          this.strokePreviewIndicator.style.borderRadius = '50%';
          this.strokePreviewIndicator.style.background = previewColor;
          this.strokePreviewIndicator.style.boxShadow = `0 0 8px ${previewColor}`;
        } else if (isEraser) {
          const d = Math.min(24, Math.max(8, widthVal * 0.55));
          this.strokePreviewIndicator.style.width = `${d}px`;
          this.strokePreviewIndicator.style.height = `${d}px`;
          this.strokePreviewIndicator.style.borderRadius = '50%';
          this.strokePreviewIndicator.style.background = '#f87171';
          this.strokePreviewIndicator.style.boxShadow = 'none';
        } else {
          const d = Math.min(22, Math.max(3, widthVal));
          this.strokePreviewIndicator.style.width = `${d}px`;
          this.strokePreviewIndicator.style.height = `${d}px`;
          this.strokePreviewIndicator.style.borderRadius = '50%';
          this.strokePreviewIndicator.style.background = previewColor;
          this.strokePreviewIndicator.style.boxShadow = 'none';
        }
      }

      if (!isEraser) {
        this.renderSwatches();
      }
    }

    // Dock Lock & Hide states
    this.dockLockBtn.textContent = state.dockLocked ? '🔒' : '🔓';
    this.dockLockBtn.classList.toggle('locked', state.dockLocked);
    this.dockDragBtn.classList.toggle('unlocked', !state.dockLocked);
    this.dockContainer.classList.toggle('hidden', state.dockHidden);
    this.showToolbarPill.classList.toggle('hidden', !state.dockHidden);

    // Undo / Redo states
    this.undoBtn.disabled = !historyManager.canUndo();
    this.redoBtn.disabled = !historyManager.canRedo();
  }

  renderPageDrawer() {
    if (!this.pageListEl) return;
    const state = store.getState();
    this.pageListEl.innerHTML = '';

    state.pages.forEach((page, idx) => {
      const card = document.createElement('div');
      card.className = `page-card ${idx === state.currentPageIndex ? 'active' : ''}`;

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'page-thumb-wrap';
      if (page.thumbnail) {
        const img = document.createElement('img');
        img.src = page.thumbnail;
        img.alt = `Page ${idx + 1}`;
        img.className = 'page-thumb-img';
        thumbWrap.appendChild(img);
      } else {
        thumbWrap.textContent = `Page ${idx + 1}`;
      }

      const footer = document.createElement('div');
      footer.className = 'page-card-footer';

      const title = document.createElement('span');
      title.className = 'page-card-title';
      title.textContent = `${idx + 1}. ${page.name}`;

      const actions = document.createElement('div');
      actions.className = 'page-card-actions';

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'page-mini-btn';
      upBtn.title = 'Move Page Up';
      upBtn.textContent = '↑';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.boardManager.movePage(idx, -1);
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'page-mini-btn';
      downBtn.title = 'Move Page Down';
      downBtn.textContent = '↓';
      downBtn.disabled = idx === state.pages.length - 1;
      downBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.boardManager.movePage(idx, 1);
      });

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'page-mini-btn';
      dupBtn.title = 'Duplicate Page';
      dupBtn.textContent = '⧉';
      dupBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.boardManager.duplicatePage(idx);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'page-mini-btn';
      delBtn.title = 'Delete Page';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.boardManager.deletePage(idx);
      });

      actions.append(upBtn, downBtn, dupBtn, delBtn);
      footer.append(title, actions);
      card.append(thumbWrap, footer);

      card.addEventListener('click', () => {
        this.boardManager.switchToPage(idx);
      });

      this.pageListEl.appendChild(card);
    });
  }
}

export default ToolbarController;
