/**
 * OmniBoard Phase 2 (Step 2.1) — Top Bar, Multi-Page Sidebar Drawer, Bottom Dock & Tool Options Bar (`js/ui/toolbar.js`)
 * Wires up theme/grid controls, zoom buttons, undo/redo buttons, tool switching,
 * the floating Tool Options Bar (color swatches, width slider, live nib preview, eraser mode selector),
 * and the multi-page drawer.
 */

import {
  store,
  createBlankPageDescriptor,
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
    this.optColorGroup = document.getElementById('opt-color-group');
    this.optSwatchList = document.getElementById('opt-swatch-list');
    this.inputCustomInkColor = document.getElementById('input-custom-ink-color');
    this.optEraserModes = document.getElementById('opt-eraser-modes');
    this.eraserModePills = document.querySelectorAll('.eraser-mode-pill[data-eraser-mode]');
    this.optSizeLabel = document.getElementById('opt-size-label');
    this.sliderStrokeWidth = document.getElementById('slider-stroke-width');
    this.labelStrokeWidth = document.getElementById('label-stroke-width');
    this.strokeSizePreview = document.getElementById('stroke-size-preview');

    // Bottom Dock elements
    this.dockToolBtns = document.querySelectorAll('.dock-tool-btn[data-tool]');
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

    this.init();
  }

  init() {
    // Toggle Left Multi-Page Sidebar Drawer
    this.btnTogglePagesDrawer.addEventListener('click', () => {
      this.sidebarDrawer.classList.toggle('open');
      setTimeout(() => this.boardManager.handleResize(), 240);
    });

    // Theme & Grid selectors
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

    // Expand World & Spawn Test Shapes & Clear Page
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

    // Bottom Dock Tool Mode buttons
    this.dockToolBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tool = btn.getAttribute('data-tool');
        store.setTool(tool);
      });
    });

    // Custom Color Input inside Tool Options Bar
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

    // Per-Page Undo / Redo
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
   * Renders the Floating Tool Options Bar above the dock when an inking or erasing tool is active.
   */
  renderToolOptionsBar() {
    const state = store.getState();
    const tool = state.activeTool;
    const ink = state.inkSettings;

    const showBar = tool === 'pen' || tool === 'highlighter' || tool === 'laser' || tool === 'eraser';
    this.toolOptionsBar.classList.toggle('hidden', !showBar);
    if (!showBar) return;

    const isEraser = tool === 'eraser';
    this.optColorGroup.classList.toggle('hidden', isEraser);
    this.optEraserModes.classList.toggle('hidden', !isEraser);

    let activeColor = ink.penColor;
    let activeWidth = ink.penWidth;
    let minW = 1;
    let maxW = 36;
    let palette = PEN_PALETTE;

    if (tool === 'pen') {
      this.toolOptModeTitle.textContent = '🖊️ Freehand Pen';
      this.optSizeLabel.textContent = 'Thickness';
      activeColor = ink.penColor;
      activeWidth = ink.penWidth;
      minW = 1;
      maxW = 32;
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

    const previewPx = Math.max(4, Math.min(28, activeWidth));
    this.strokeSizePreview.style.width = `${previewPx}px`;
    this.strokeSizePreview.style.height = tool === 'highlighter' ? `${Math.max(6, previewPx * 0.65)}px` : `${previewPx}px`;
    this.strokeSizePreview.style.borderRadius = tool === 'highlighter' ? '2px' : '50%';

    if (isEraser) {
      this.strokeSizePreview.style.backgroundColor = '#f87171';
    } else if (tool === 'pen' && activeColor.toLowerCase() === '#1e293b') {
      this.strokeSizePreview.style.backgroundColor = store.getThemeConfig().isDark ? '#f8fafc' : '#1e293b';
    } else {
      this.strokeSizePreview.style.backgroundColor = activeColor;
    }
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