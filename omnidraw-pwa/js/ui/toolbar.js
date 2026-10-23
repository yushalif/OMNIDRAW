/**
 * OmniBoard Phase 1 — Top Bar, Multi-Page Sidebar Drawer & Bottom Dock (`js/ui/toolbar.js`)
 * Wires up theme/grid controls, zoom buttons, undo/redo buttons, tool switching,
 * and the multi-page drawer (Add, Duplicate, Reorder Up/Down, Delete, Thumbnail preview).
 */

import { store, createBlankPageDescriptor } from '../core/state.js';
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

    this.renderPageSidebar();
  }

  triggerUndo() {
    const activePage = store.getActivePage();
    if (!activePage) return;
    historyManager.undo(activePage.id, this.boardManager.canvas, () => {
      this.boardManager.syncObjectCount();
      this.boardManager.handleSelectionChange();
      this.boardManager.updateActivePageThumbnail();
    });
  }

  triggerRedo() {
    const activePage = store.getActivePage();
    if (!activePage) return;
    historyManager.redo(activePage.id, this.boardManager.canvas, () => {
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