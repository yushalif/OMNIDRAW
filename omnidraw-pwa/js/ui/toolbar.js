/**
 * OmniBoard Phase 2 — Top Bar, Multi-Page Sidebar Drawer, Moveable/Hideable Bottom Dock & Tool Options Bar (`js/ui/toolbar.js`)
 * Implements:
 * - 3 Pen Brush Types ('ballpoint', 'fountain', 'calligraphy') + clicking Pen button again to cycle brushes
 * - XP-Pen Deco V2 Pressure Sensitivity ON/OFF Toggle + Live Stylus Pressure Meter bar
 * - Moveable, Lockable (locked by default), and Hideable Bottom Dock + Tool Options Bar
 * - Multi-page drawer and 100-step Undo/Redo controls
 */

import {
  store,
  createBlankPageDescriptor,
  PEN_BRUSH_TYPES,
  PEN_PALETTE,
  HIGHLIGHTER_PALETTE,
  LASER_PALETTE
} from '../core/state.js';
import { historyManager } from '../core/history.js';

export class ToolbarUI {
  constructor(boardManager) {
    this.boardManager = boardManager;

    // Top Utility Bar elements
    this.btnTogglePagesDrawer = document.getElementById('btn-toggle-pages-drawer');
    this.topPageIndicator = document.getElementById('top-page-indicator');
    this.selectTheme = document.getElementById('select-theme');
    this.selectGrid = document.getElementById('select-grid');
    this.selectGridSize = document.getElementById('select-grid-size');
    this.btnExpandWorld = document.getElementById('btn-expand-world');
    this.btnSpawnTestShapes = document.getElementById('btn-spawn-test-shapes');
    this.btnClearPage = document.getElementById('btn-clear-page');

    // Left Multi-Page Sidebar Drawer elements
    this.sidebarDrawer = document.getElementById('pages-sidebar-drawer');
    this.drawerPageCount = document.getElementById('drawer-page-count');
    this.btnAddPage = document.getElementById('btn-add-page');
    this.thumbnailListEl = document.getElementById('pages-thumbnail-list');

    // Floating Tool Options Bar elements
    this.toolOptionsBar = document.getElementById('tool-options-bar');
    this.toolOptModeTitle = document.getElementById('tool-opt-mode-title');
    this.optPenBrushes = document.getElementById('opt-pen-brushes');
    this.optPenDivider = document.getElementById('opt-pen-divider');
    this.brushTypePills = document.querySelectorAll('.brush-type-pill[data-brush-type]');
    this.btnTogglePressure = document.getElementById('btn-toggle-pressure');
    this.pressureToggleLabel = document.getElementById('pressure-toggle-label');
    this.pressureMeterFill = document.getElementById('pressure-meter-fill');

    this.optColorGroup = document.getElementById('opt-color-group');
    this.optSwatchList = document.getElementById('opt-swatch-list');
    this.inputCustomInkColor = document.getElementById('input-custom-ink-color');
    this.optEraserModes = document.getElementById('opt-eraser-modes');
    this.eraserModePills = document.querySelectorAll('.eraser-mode-pill[data-eraser-mode]');
    this.optSizeLabel = document.getElementById('opt-size-label');
    this.sliderStrokeWidth = document.getElementById('slider-stroke-width');
    this.labelStrokeWidth = document.getElementById('label-stroke-width');
    this.strokeSizePreview = document.getElementById('stroke-size-preview');

    // Bottom Dock & Move/Lock/Hide elements
    this.bottomDock = document.getElementById('bottom-dock');
    this.btnDockDragHandle = document.getElementById('btn-dock-drag-handle');
    this.btnDockLock = document.getElementById('btn-dock-lock');
    this.btnDockResetPos = document.getElementById('btn-dock-reset-pos');
    this.btnDockHide = document.getElementById('btn-dock-hide');
    this.btnRestoreDock = document.getElementById('btn-restore-dock');

    this.dockToolBtns = document.querySelectorAll('.dock-tool-btn[data-tool]');
    this.dockPenIcon = document.getElementById('dock-pen-icon');
    this.dockPenLabel = document.getElementById('dock-pen-label');
    this.btnDockSpawn = document.getElementById('btn-dock-spawn');
    this.btnUndo = document.getElementById('btn-undo');
    this.btnRedo = document.getElementById('btn-redo');
    this.btnZoomOut = document.getElementById('btn-zoom-out');
    this.btnZoomReset = document.getElementById('btn-zoom-reset');
    this.btnZoomIn = document.getElementById('btn-zoom-in');
    this.btnZoomFit = document.getElementById('btn-zoom-fit');
    this.btnPrevPage = document.getElementById('btn-prev-page');
    this.btnNextPage = document.getElementById('btn-next-page');
    this.dockPageLabel = document.getElementById('dock-page-label');

    // Drag state for unlocked Bottom Dock
    this.isDraggingDock = false;
    this.dockDragOffset = { x: 0, y: 0 };

    this.init();
  }

  init() {
    this.btnTogglePagesDrawer.addEventListener('click', () => {
      this.sidebarDrawer.classList.toggle('open');
      setTimeout(() => this.boardManager.handleResize(), 240);
    });

    this.selectTheme.addEventListener('change', (e) => {
      store.setTheme(e.target.value);
      store.emit('toast:show', `🎨 Theme: ${store.getThemeConfig(e.target.value).name} (Auto-Contrast applied)`);
    });

    this.selectGrid.addEventListener('change', (e) => {
      store.setGrid(e.target.value);
    });

    this.selectGridSize.addEventListener('change', (e) => {
      store.setGridSize(Number(e.target.value));
    });

    this.btnExpandWorld.addEventListener('click', () => {
      this.boardManager.expandWorldBoundsManually(600);
    });

    this.btnSpawnTestShapes.addEventListener('click', () => {
      this.boardManager.spawnTestShapes({ recordHistory: true, showNotification: true });
    });

    this.btnDockSpawn.addEventListener('click', () => {
      this.boardManager.spawnTestShapes({ recordHistory: true, showNotification: true });
    });

    this.btnClearPage.addEventListener('click', () => {
      this.boardManager.clearActivePage();
    });

    // Bottom Dock Tool Mode buttons (clicking Pen while already in Pen mode cycles the 3 brushes!)
    this.dockToolBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tool = btn.getAttribute('data-tool');
        if (tool === 'pen' && store.getState().activeTool === 'pen') {
          const nextBrush = store.cyclePenBrushType();
          store.emit('toast:show', `${nextBrush.icon} Cycled Pen Brush: ${nextBrush.label}`);
        } else {
          store.setTool(tool);
        }
      });
    });

    // 3 Brush Type selector buttons inside Tool Options Bar
    this.brushTypePills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const brushId = pill.getAttribute('data-brush-type');
        store.updateInkSettings({ penBrushType: brushId });
        const brushMeta = PEN_BRUSH_TYPES.find((b) => b.id === brushId);
        if (brushMeta) {
          store.emit('toast:show', `${brushMeta.icon} ${brushMeta.desc}`);
        }
      });
    });

    // XP-Pen Pressure Sensitivity ON/OFF Toggle button
    this.btnTogglePressure.addEventListener('click', () => {
      const nextState = !store.getState().inkSettings.pressureEnabled;
      store.updateInkSettings({ pressureEnabled: nextState });
      store.emit(
        'toast:show',
        nextState
          ? '⚡ Stylus Pressure Sensitivity: ON (XP-Pen Deco V2 Ready)'
          : '⚡ Stylus Pressure Sensitivity: OFF (Uniform Width)'
      );
    });

    // Custom Color Input
    this.inputCustomInkColor.addEventListener('input', (e) => {
      const hex = e.target.value;
      const tool = store.getState().activeTool;
      if (tool === 'pen') store.updateInkSettings({ penColor: hex });
      else if (tool === 'highlighter') store.updateInkSettings({ highlighterColor: hex });
      else if (tool === 'laser') store.updateInkSettings({ laserColor: hex });
    });

    // Eraser Sub-Mode Pills
    this.eraserModePills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const mode = pill.getAttribute('data-eraser-mode');
        store.updateInkSettings({ eraserMode: mode });
      });
    });

    // Stroke Width / Eraser Size Slider
    this.sliderStrokeWidth.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      const tool = store.getState().activeTool;
      if (tool === 'pen') store.updateInkSettings({ penWidth: val });
      else if (tool === 'highlighter') store.updateInkSettings({ highlighterWidth: val });
      else if (tool === 'laser') store.updateInkSettings({ laserWidth: val });
      else if (tool === 'eraser') store.updateInkSettings({ eraserSize: val });
    });

    // Undo / Redo
    this.btnUndo.addEventListener('click', () => this.triggerUndo());
    this.btnRedo.addEventListener('click', () => this.triggerRedo());

    // Zoom Controls
    this.btnZoomIn.addEventListener('click', () => this.boardManager.zoomByFactor(1.2));
    this.btnZoomOut.addEventListener('click', () => this.boardManager.zoomByFactor(1 / 1.2));
    this.btnZoomReset.addEventListener('click', () => this.boardManager.resetZoom100());
    this.btnZoomFit.addEventListener('click', () => this.boardManager.fitReferencePageToViewport());

    // Multi-Page Actions
    this.btnAddPage.addEventListener('click', () => this.addNewPage());
    this.btnPrevPage.addEventListener('click', () => {
      const idx = store.getState().activePageIndex;
      if (idx > 0) {
        this.boardManager.switchToPage(idx - 1);
      }
    });
    this.btnNextPage.addEventListener('click', () => {
      const s = store.getState();
      if (s.activePageIndex < s.pages.length - 1) {
        this.boardManager.switchToPage(s.activePageIndex + 1);
      } else {
        this.addNewPage();
      }
    });

    // Setup Moveable, Lockable & Hideable Dock Controls
    this.initDockPositionAndHideControls();

    // Subscribe to Store updates
    store.subscribe('tool:changed', (tool) => {
      this.dockToolBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-tool') === tool);
      });
      this.renderToolOptionsBar();
    });

    store.subscribe('ink:changed', () => {
      this.renderToolOptionsBar();
    });

    store.subscribe('stylus:pressure', ({ pointerType, pressure }) => {
      if (this.pressureMeterFill) {
        const pct = Math.round(pressure * 100);
        this.pressureMeterFill.style.width = `${pct}%`;
        this.btnTogglePressure.title = `XP-Pen / Stylus Pressure (${pointerType}): ${pct}% — Click to toggle ON/OFF`;
      }
    });

    store.subscribe('theme:changed', () => {
      this.renderToolOptionsBar();
    });

    store.subscribe('viewport:changed', ({ zoom }) => {
      this.btnZoomReset.textContent = `${Math.round(zoom * 100)}%`;
    });

    store.subscribe('history:changed', ({ pageId, canUndo, canRedo }) => {
      const activePage = store.getActivePage();
      if (activePage && activePage.id === pageId) {
        this.btnUndo.disabled = !canUndo;
        this.btnRedo.disabled = !canRedo;
      }
    });

    store.subscribe('pages:updated', () => {
      this.renderPageSidebar();
    });

    store.subscribe('page:switched', (page) => {
      this.selectTheme.value = page.theme || 'daylight';
      this.selectGrid.value = page.grid || 'square';
      this.selectGridSize.value = String(page.gridSize || 50);
      this.renderPageSidebar();
    });

    this.renderToolOptionsBar();
    this.renderPageSidebar();
  }

  /**
   * Wires up locking/unlocking, dragging, resetting to default position, and hiding/showing the Bottom Dock.
   */
  initDockPositionAndHideControls() {
    // 1. Lock / Unlock toggle button
    this.btnDockLock.addEventListener('click', () => {
      const dock = store.getState().dockState;
      const nextLocked = !dock.locked;
      store.updateDockState({ locked: nextLocked });
      this.syncDockPositionDOM();
      store.emit(
        'toast:show',
        nextLocked
          ? '🔒 Toolbar position locked'
          : '🔓 Toolbar unlocked — Drag the ⠿ handle to move it anywhere!'
      );
    });

    // 2. Reset to original default bottom-center position and lock
    this.btnDockResetPos.addEventListener('click', () => {
      store.updateDockState({ locked: true, x: null, y: null });
      this.syncDockPositionDOM();
      store.emit('toast:show', '⌖ Toolbar snapped back to default position and locked');
    });

    // 3. Hide Toolbar button
    this.btnDockHide.addEventListener('click', () => {
      store.updateDockState({ hidden: true });
      this.syncDockPositionDOM();
      store.emit('toast:show', '▼ Toolbar hidden — Click "▲ Show Toolbar" at the bottom edge to restore');
    });

    // 4. Restore Toolbar pill
    this.btnRestoreDock.addEventListener('click', () => {
      store.updateDockState({ hidden: false });
      this.syncDockPositionDOM();
    });

    // 5. Dragging via the `⠿` handle when unlocked
    this.btnDockDragHandle.addEventListener('pointerdown', (e) => {
      const dock = store.getState().dockState;
      if (dock.locked) {
        store.emit('toast:show', '🔒 Toolbar is locked in its default position. Click 🔒 to unlock & move.');
        return;
      }
      e.preventDefault();
      this.isDraggingDock = true;
      this.btnDockDragHandle.setPointerCapture(e.pointerId);

      const rect = this.bottomDock.getBoundingClientRect();
      this.dockDragOffset = {
        x: e.clientX - (rect.left + rect.width / 2),
        y: e.clientY - rect.top
      };
    });

    this.btnDockDragHandle.addEventListener('pointermove', (e) => {
      if (!this.isDraggingDock) return;
      const dockRect = this.bottomDock.getBoundingClientRect();
      const halfW = dockRect.width / 2;

      const minX = halfW + 10;
      const maxX = window.innerWidth - halfW - 10;
      const minY = 64;
      const maxY = window.innerHeight - dockRect.height - 8;

      const centerX = Math.max(minX, Math.min(maxX, e.clientX - this.dockDragOffset.x));
      const topY = Math.max(minY, Math.min(maxY, e.clientY - this.dockDragOffset.y));

      store.updateDockState({ x: Math.round(centerX), y: Math.round(topY) });
      this.syncDockPositionDOM();
    });

    this.btnDockDragHandle.addEventListener('pointerup', (e) => {
      if (!this.isDraggingDock) return;
      this.isDraggingDock = false;
      try {
        this.btnDockDragHandle.releasePointerCapture(e.pointerId);
      } catch (_) {
        // Ignore
      }
    });
  }

  /**
   * Synchronizes the DOM coordinates and visibility of `#bottom-dock` and `#tool-options-bar`.
   */
  syncDockPositionDOM() {
    const { locked, hidden, x, y } = store.getState().dockState;
    const tool = store.getState().activeTool;
    const isInkingOrEraser =
      tool === 'pen' || tool === 'highlighter' || tool === 'laser' || tool === 'eraser';

    // Handle Hidden State
    this.bottomDock.classList.toggle('hidden', hidden);
    this.btnRestoreDock.classList.toggle('hidden', !hidden);
    if (hidden) {
      this.toolOptionsBar.classList.add('hidden');
      return;
    } else if (isInkingOrEraser) {
      this.toolOptionsBar.classList.remove('hidden');
    }

    // Handle Lock / Unlock visual state
    this.bottomDock.classList.toggle('locked', locked);
    this.btnDockLock.textContent = locked ? '🔒' : '🔓';
    this.btnDockLock.classList.toggle('locked', locked);
    this.btnDockLock.classList.toggle('unlocked', !locked);

    const hasCustomPos = x !== null && y !== null;
    this.btnDockResetPos.classList.toggle('hidden', !hasCustomPos && locked);

    if (hasCustomPos) {
      this.bottomDock.style.left = `${x}px`;
      this.bottomDock.style.top = `${y}px`;
      this.bottomDock.style.bottom = 'auto';
      this.bottomDock.style.transform = 'translateX(-50%)';

      // Position the Tool Options Bar right above (or below if near the top of the screen) the moved dock
      const optionsY = y > 130 ? y - 58 : y + 66;
      this.toolOptionsBar.style.left = `${x}px`;
      this.toolOptionsBar.style.top = `${optionsY}px`;
      this.toolOptionsBar.style.bottom = 'auto';
      this.toolOptionsBar.style.transform = 'translateX(-50%)';
    } else {
      // Original locked default bottom-center position
      this.bottomDock.style.left = '50%';
      this.bottomDock.style.top = 'auto';
      this.bottomDock.style.bottom = '14px';
      this.bottomDock.style.transform = 'translateX(-50%)';

      this.toolOptionsBar.style.left = '50%';
      this.toolOptionsBar.style.top = 'auto';
      this.toolOptionsBar.style.bottom = '76px';
      this.toolOptionsBar.style.transform = 'translateX(-50%)';
    }
  }

  /**
   * Renders the Floating Tool Options Bar above the dock when an inking or erasing tool is active.
   */
  renderToolOptionsBar() {
    const state = store.getState();
    const tool = state.activeTool;
    const ink = state.inkSettings;

    // Update the Pen button icon & label on the dock to reflect the active brush type
    const currentBrush = PEN_BRUSH_TYPES.find((b) => b.id === ink.penBrushType) || PEN_BRUSH_TYPES[1];
    if (this.dockPenIcon && this.dockPenLabel) {
      this.dockPenIcon.textContent = currentBrush.icon;
      this.dockPenLabel.textContent = currentBrush.label;
    }

    const showBar =
      !state.dockState.hidden &&
      (tool === 'pen' || tool === 'highlighter' || tool === 'laser' || tool === 'eraser');
    this.toolOptionsBar.classList.toggle('hidden', !showBar);
    if (!showBar) return;

    const isPen = tool === 'pen';
    const isEraser = tool === 'eraser';

    this.optPenBrushes.classList.toggle('hidden', !isPen);
    this.optPenDivider.classList.toggle('hidden', !isPen);
    this.optColorGroup.classList.toggle('hidden', isEraser);
    this.optEraserModes.classList.toggle('hidden', !isEraser);

    // Sync 3 Brush Type pills & Pressure Sensitivity toggle
    if (isPen) {
      this.brushTypePills.forEach((pill) => {
        pill.classList.toggle('active', pill.getAttribute('data-brush-type') === ink.penBrushType);
      });
      const pressureOn = ink.pressureEnabled !== false;
      this.btnTogglePressure.classList.toggle('active', pressureOn);
      this.pressureToggleLabel.textContent = pressureOn ? '⚡ Pressure: ON' : '⚡ Pressure: OFF';
    }

    let activeColor = ink.penColor;
    let activeWidth = ink.penWidth;
    let minW = 1;
    let maxW = 36;
    let palette = PEN_PALETTE;

    if (tool === 'pen') {
      this.toolOptModeTitle.textContent = `${currentBrush.icon} ${currentBrush.label}`;
      this.optSizeLabel.textContent = 'Size';
      activeColor = ink.penColor;
      activeWidth = ink.penWidth;
      minW = 1;
      maxW = 36;
      palette = PEN_PALETTE;
    } else if (tool === 'highlighter') {
      this.toolOptModeTitle.textContent = '🖍️ Chisel Marker';
      this.optSizeLabel.textContent = 'Chisel Width';
      activeColor = ink.highlighterColor;
      activeWidth = ink.highlighterWidth;
      minW = 12;
      maxW = 60;
      palette = HIGHLIGHTER_PALETTE;
    } else if (tool === 'laser') {
      this.toolOptModeTitle.textContent = '🔦 Laser Ink';
      this.optSizeLabel.textContent = 'Beam Width';
      activeColor = ink.laserColor;
      activeWidth = ink.laserWidth;
      minW = 3;
      maxW = 20;
      palette = LASER_PALETTE;
    } else if (tool === 'eraser') {
      this.toolOptModeTitle.textContent = '🧹 Multi-Eraser';
      this.optSizeLabel.textContent = 'Eraser Size';
      activeWidth = ink.eraserSize;
      minW = 10;
      maxW = 80;
    }

    // Populate Swatches
    if (!isEraser) {
      this.optSwatchList.innerHTML = '';
      palette.forEach((swatch) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isSelected = swatch.hex.toLowerCase() === activeColor.toLowerCase();
        btn.className = `ink-swatch-btn ${isSelected ? 'active' : ''} ${
          swatch.isAutoContrast ? 'auto-contrast-swatch' : ''
        }`;
        btn.style.backgroundColor = swatch.hex;
        btn.title = swatch.label;
        if (swatch.isAutoContrast) {
          btn.textContent = '◑';
        }
        btn.addEventListener('click', () => {
          if (tool === 'pen') store.updateInkSettings({ penColor: swatch.hex });
          else if (tool === 'highlighter') store.updateInkSettings({ highlighterColor: swatch.hex });
          else if (tool === 'laser') store.updateInkSettings({ laserColor: swatch.hex });
        });
        this.optSwatchList.appendChild(btn);
      });
    } else {
      this.eraserModePills.forEach((pill) => {
        pill.classList.toggle('active', pill.getAttribute('data-eraser-mode') === ink.eraserMode);
      });
    }

    // Update Slider & Live Nib Preview
    this.sliderStrokeWidth.min = String(minW);
    this.sliderStrokeWidth.max = String(maxW);
    this.sliderStrokeWidth.value = String(activeWidth);
    this.labelStrokeWidth.textContent = `${activeWidth}px`;

    const previewPx = Math.max(4, Math.min(26, activeWidth));
    if (tool === 'highlighter') {
      this.strokeSizePreview.style.width = `${previewPx}px`;
      this.strokeSizePreview.style.height = `${Math.max(6, previewPx * 0.6)}px`;
      this.strokeSizePreview.style.borderRadius = '2px';
      this.strokeSizePreview.style.transform = 'none';
    } else if (tool === 'pen' && ink.penBrushType === 'calligraphy') {
      this.strokeSizePreview.style.width = `${previewPx}px`;
      this.strokeSizePreview.style.height = `${Math.max(3, previewPx * 0.35)}px`;
      this.strokeSizePreview.style.borderRadius = '2px';
      this.strokeSizePreview.style.transform = 'rotate(-45deg)';
    } else {
      this.strokeSizePreview.style.width = `${previewPx}px`;
      this.strokeSizePreview.style.height = `${previewPx}px`;
      this.strokeSizePreview.style.borderRadius = '50%';
      this.strokeSizePreview.style.transform = 'none';
    }

    if (isEraser) {
      this.strokeSizePreview.style.backgroundColor = '#f87171';
    } else if (tool === 'pen' && activeColor.toLowerCase() === '#1e293b') {
      this.strokeSizePreview.style.backgroundColor = store.getThemeConfig().isDark ? '#f8fafc' : '#1e293b';
    } else {
      this.strokeSizePreview.style.backgroundColor = activeColor;
    }

    this.syncDockPositionDOM();
  }

  triggerUndo() {
    const activePage = store.getActivePage();
    if (!activePage) return;
    historyManager.undo(activePage.id, this.boardManager.canvas, () => {
      this.boardManager.applyToolMode(store.getState().activeTool);
      this.boardManager.syncObjectCount();
      this.boardManager.handleSelectionChange();
      this.boardManager.updateActivePageThumbnail();
    });
  }

  triggerRedo() {
    const activePage = store.getActivePage();
    if (!activePage) return;
    historyManager.redo(activePage.id, this.boardManager.canvas, () => {
      this.boardManager.applyToolMode(store.getState().activeTool);
      this.boardManager.syncObjectCount();
      this.boardManager.handleSelectionChange();
      this.boardManager.updateActivePageThumbnail();
    });
  }

  addNewPage() {
    this.boardManager.saveCurrentPageSnapshot();
    const s = store.getState();
    const newPage = createBlankPageDescriptor(
      s.pages.length + 1,
      s.theme,
      s.grid,
      s.gridSize
    );
    s.pages.push(newPage);
    s.activePageIndex = s.pages.length - 1;
    this.boardManager.loadPageDescriptorIntoCanvas(newPage);
    store.emit('toast:show', `📑 Created Page ${s.pages.length}`);
  }

  duplicatePage(index) {
    this.boardManager.saveCurrentPageSnapshot();
    const s = store.getState();
    const srcPage = s.pages[index];
    if (!srcPage) return;

    const clonedPage = {
      ...srcPage,
      id: `page_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: `${srcPage.title} (Copy)`,
      worldBounds: { ...srcPage.worldBounds },
      viewportTransform: [...srcPage.viewportTransform]
    };

    s.pages.splice(index + 1, 0, clonedPage);
    historyManager.clonePageHistory(srcPage.id, clonedPage.id, clonedPage.fabricJson);
    this.relabelPages();
    this.boardManager.switchToPage(index + 1);
    store.emit('toast:show', `📑 Duplicated Page ${index + 1}`);
  }

  movePage(index, direction) {
    const s = store.getState();
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= s.pages.length) return;

    this.boardManager.saveCurrentPageSnapshot();
    const activePageId = store.getActivePage().id;

    const [moved] = s.pages.splice(index, 1);
    s.pages.splice(targetIndex, 0, moved);

    s.activePageIndex = s.pages.findIndex((p) => p.id === activePageId);
    this.relabelPages();
    this.renderPageSidebar();
  }

  deletePage(index) {
    const s = store.getState();
    if (s.pages.length <= 1) {
      store.emit('toast:show', '⚠️ Cannot delete the only page in the session.');
      return;
    }

    const removedPage = s.pages[index];
    historyManager.deletePageHistory(removedPage.id);
    s.pages.splice(index, 1);

    this.relabelPages();
    const nextIdx = Math.min(index, s.pages.length - 1);
    s.activePageIndex = nextIdx;
    this.boardManager.loadPageDescriptorIntoCanvas(s.pages[nextIdx]);
    store.emit('toast:show', `🗑️ Deleted Page ${index + 1}`);
  }

  relabelPages() {
    store.getState().pages.forEach((p, idx) => {
      p.title = `Page ${idx + 1}`;
    });
  }

  renderPageSidebar() {
    const s = store.getState();
    const total = s.pages.length;
    const current = s.activePageIndex + 1;

    this.topPageIndicator.textContent = `${current} / ${total}`;
    this.dockPageLabel.textContent = `Page ${current} / ${total}`;
    this.drawerPageCount.textContent = String(total);
    this.btnPrevPage.disabled = s.activePageIndex === 0;

    this.thumbnailListEl.innerHTML = '';

    s.pages.forEach((page, idx) => {
      const card = document.createElement('div');
      card.className = `page-thumb-card ${idx === s.activePageIndex ? 'active' : ''}`;

      const themeCfg = store.getThemeConfig(page.theme);
      const previewHtml = page.thumbnailDataUrl
        ? `<img src="${page.thumbnailDataUrl}" alt="Page ${idx + 1} preview" />`
        : `<span style="color:#64748b;font-size:11px;">Blank Page</span>`;

      card.innerHTML = `
        <div class="page-thumb-preview" style="background:${themeCfg.background}">
          ${previewHtml}
        </div>
        <div class="page-thumb-meta">
          <span>${idx + 1}. ${page.title}</span>
          <div class="page-thumb-actions">
            <button type="button" class="thumb-mini-btn" data-act="up" title="Move Page Up" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="thumb-mini-btn" data-act="down" title="Move Page Down" ${idx === total - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="thumb-mini-btn" data-act="dup" title="Duplicate Page">⧉</button>
            <button type="button" class="thumb-mini-btn" data-act="del" title="Delete Page" ${total <= 1 ? 'disabled' : ''}>✕</button>
          </div>
        </div>
      `;

      card.addEventListener('click', (e) => {
        const actionBtn = e.target.closest('[data-act]');
        if (actionBtn) {
          e.stopPropagation();
          const act = actionBtn.getAttribute('data-act');
          if (act === 'up') this.movePage(idx, -1);
          if (act === 'down') this.movePage(idx, 1);
          if (act === 'dup') this.duplicatePage(idx);
          if (act === 'del') this.deletePage(idx);
          return;
        }
        this.boardManager.switchToPage(idx);
      });

      this.thumbnailListEl.appendChild(card);
    });
  }
}