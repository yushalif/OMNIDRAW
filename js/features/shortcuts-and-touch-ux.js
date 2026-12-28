/**
 * OmniBoard PWA — Customizable Keyboard Shortcuts Manager (`!`) & Mobile Touch / Pinch-Zoom / Hold Disambiguator
 * (`js/features/shortcuts-and-touch-ux.js`)
 *
 * Features:
 *  1. Injects the `(!)` Keyboard Shortcuts button in the bottom footer of the Document Pages sidebar.
 *  2. Opens a categorized Keyboard Shortcuts window where users can click any shortcut to rebind it,
 *     with strict conflict detection that blocks duplicate key combinations!
 *  3. Mobile 2-Finger Pinch-to-Zoom + 2-Finger Pan (automatically cancels accidental 1-finger ink start).
 *  4. Mobile Touch Pressure & Hold-Time (400ms) Disambiguation: distinguishes between moving the finger
 *     to draw vs. holding the finger over an object to open the right-click Object Dropdown Menu.
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import { MIN_ZOOM, MAX_ZOOM } from '../canvas/board-manager.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';

const SHORTCUTS_STORAGE_KEY = 'omniboard_custom_shortcuts_v1';

export const DEFAULT_SHORTCUT_DEFINITIONS = [
  // Category 1: Drawing & Classroom Tools
  { id: 'tool:select', category: 'Drawing & Classroom Tools', label: 'Select & Transform Tool', combo: 'V' },
  { id: 'tool:pan', category: 'Drawing & Classroom Tools', label: 'Hand Pan Tool', combo: 'H' },
  { id: 'tool:pen', category: 'Drawing & Classroom Tools', label: 'Stylus Pen (Ballpoint / Brush / Calligraphy)', combo: 'P' },
  { id: 'tool:highlighter', category: 'Drawing & Classroom Tools', label: 'Chisel Marker / Highlighter', combo: 'M' },
  { id: 'tool:laser', category: 'Drawing & Classroom Tools', label: 'Disappearing Blinking Laser Pointer', combo: 'L' },
  { id: 'tool:eraser', category: 'Drawing & Classroom Tools', label: 'Multi-Mode Vector Eraser', combo: 'E' },
  { id: 'tool:arrows', category: 'Drawing & Classroom Tools', label: 'Lines, Arrows & Curves Tool', combo: 'A' },
  { id: 'tool:shapes', category: 'Drawing & Classroom Tools', label: '2D & 3D Geometric Shapes Tool', combo: 'S' },
  { id: 'tool:text', category: 'Drawing & Classroom Tools', label: 'Rich Text Box Tool', combo: 'T' },
  { id: 'tool:table', category: 'Drawing & Classroom Tools', label: 'Interactive Table Tool', combo: 'B' },
  { id: 'tool:graph', category: 'Drawing & Classroom Tools', label: 'Cartesian x,y Graph Tool', combo: 'G' },
  { id: 'action:math-editor', category: 'Drawing & Classroom Tools', label: 'Spawn On-Canvas LaTeX Equation', combo: 'Alt+=' },
  { id: 'action:sticky-note', category: 'Drawing & Classroom Tools', label: 'Spawn STEM Sticky Note Card', combo: 'Alt+S' },

  // Category 2: Selection & Object Editing
  { id: 'action:undo', category: 'Selection & Object Editing', label: 'Undo Last Action', combo: 'Ctrl+Z' },
  { id: 'action:redo', category: 'Selection & Object Editing', label: 'Redo Action', combo: 'Ctrl+Y' },
  { id: 'action:copy', category: 'Selection & Object Editing', label: 'Copy Selected Objects', combo: 'Ctrl+C' },
  { id: 'action:paste', category: 'Selection & Object Editing', label: 'Paste Clipboard Objects', combo: 'Ctrl+V' },
  { id: 'action:clone', category: 'Selection & Object Editing', label: 'Duplicate / Clone Selection', combo: 'Ctrl+D' },
  { id: 'action:group', category: 'Selection & Object Editing', label: 'Group Selected Objects', combo: 'Ctrl+G' },
  { id: 'action:ungroup', category: 'Selection & Object Editing', label: 'Ungroup Selected Group', combo: 'Ctrl+Shift+G' },
  { id: 'action:delete', category: 'Selection & Object Editing', label: 'Delete Selected Objects', combo: 'Delete' },
  { id: 'action:invert-slide', category: 'Selection & Object Editing', label: 'Invert PDF Slide / Image Colors', combo: 'Ctrl+Shift+I' },

  // Category 3: Canvas View & Zoom
  { id: 'tool:zoom', category: 'Canvas View & Zoom', label: 'Magnifier / Zoom Tool', combo: 'Z' },
  { id: 'gesture:shift-z-zoom', category: 'Canvas View & Zoom', label: 'Hold & Drag Blank Canvas to Zoom In/Out', combo: 'Shift+Z' },
  { id: 'action:zoom-reset', category: 'Canvas View & Zoom', label: 'Reset Canvas Zoom to 100%', combo: 'Ctrl+0' },
  { id: 'action:dock-orientation', category: 'Canvas View & Zoom', label: 'Toggle Bottom Dock Horizontal / Portrait', combo: 'O' },
  { id: 'action:toggle-minimap', category: 'Canvas View & Zoom', label: 'Minimize / Restore Radar Minimap', combo: 'R' },
  { id: 'action:toggle-hud', category: 'Canvas View & Zoom', label: 'Toggle QA Telemetry HUD', combo: 'D' },

  // Category 4: File, Pages & Presentation
  { id: 'action:save-now', category: 'File, Pages & Presentation', label: 'Manual Save File & Thumbnails Now', combo: 'Ctrl+S' },
  { id: 'action:presentation', category: 'File, Pages & Presentation', label: 'Toggle Full-Screen Presentation Mode', combo: 'F9' },
  { id: 'action:footage', category: 'File, Pages & Presentation', label: 'Open Live Canvas Footage Window for OBS', combo: 'F8' },
  { id: 'action:camera-stream', category: 'File, Pages & Presentation', label: 'Toggle Local Network Camera Stream (OBS Media Source)', combo: 'F7' },  { id: 'action:prev-page', category: 'File, Pages & Presentation', label: 'Go to Previous Document Page', combo: 'PageUp' },
  { id: 'action:next-page', category: 'File, Pages & Presentation', label: 'Go to Next Document Page', combo: 'PageDown' },

  // Category 5: STEM & Interactive 3D Labs
  { id: 'action:calculator', category: 'STEM & Interactive 3D Labs', label: 'Scientific FX-991EX Calculator', combo: 'Alt+C' },
  { id: 'action:atomic-studio', category: 'STEM & Interactive 3D Labs', label: '3D Atomic & Orbital Studio', combo: 'Alt+A' },
  { id: 'action:chem-equations', category: 'STEM & Interactive 3D Labs', label: 'Chemical Equations & MolDraw Studio', combo: 'Alt+K' },
  { id: 'action:model-3d', category: 'STEM & Interactive 3D Labs', label: '3D Vector & Spatial Model Lab', combo: 'Alt+3' },
  { id: 'action:stem-vault', category: 'STEM & Interactive 3D Labs', label: 'STEM Formula Vault & Dissection Tool', combo: 'Alt+F' },
  { id: 'action:physics-studio', category: 'STEM & Interactive 3D Labs', label: 'Physics Motion & Simulation Lab (vectors, timeline, presets)', combo: 'F6' },
  { id: 'action:mindmap', category: 'STEM & Interactive 3D Labs', label: 'Concept Mindmap & Tree Diagram Studio', combo: 'Alt+M' },
  { id: 'action:geometry-tools', category: 'STEM & Interactive 3D Labs', label: 'Geometry Measurement & Compass Tools', combo: 'Alt+G' },
  { id: 'action:mobile-boost', category: 'STEM & Interactive 3D Labs', label: 'Toggle Mobile Performance Boost', combo: 'Alt+B' },
  { id: 'action:theme-studio', category: 'STEM & Interactive 3D Labs', label: 'Theme Studio & Canvas Backgrounds', combo: 'Alt+T' },
  { id: 'action:p2p-collab', category: 'STEM & Interactive 3D Labs', label: 'P2P Real-Time Collaboration & Voice Call', combo: 'Alt+P' },
  { id: 'action:open-library', category: 'STEM & Interactive 3D Labs', label: 'Open Course & File Library', combo: 'Ctrl+O' }
];

function formatKeyEventToCombo(e) {
  const ignoreKeys = new Set(['Control', 'Shift', 'Alt', 'Meta']);
  if (ignoreKeys.has(e.key)) return null;

  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  let keyName = e.key;
  if (e.code === 'Equal' || keyName === '+' || keyName === '=') keyName = '=';
  else if (e.code === 'Digit0' || keyName === '0') keyName = '0';
  else if (keyName === ' ') keyName = 'Space';
  else if (keyName === 'Backspace') keyName = 'Backspace';
  else if (keyName === 'Delete') keyName = 'Delete';
  else if (keyName.length === 1) keyName = keyName.toUpperCase();

  parts.push(keyName);
  return parts.join('+');
}

function injectShortcutsModalStyles() {
  if (document.getElementById('omniboard-shortcuts-ux-styles')) return;
  const style = document.createElement('style');
  style.id = 'omniboard-shortcuts-ux-styles';
  style.textContent = `
    #page-drawer {
      display: flex;
      flex-direction: column;
      max-height: calc(100vh - 48px);
    }

    #page-list {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto !important;
      overscroll-behavior: contain;
      scroll-behavior: auto;
      padding-right: 4px;
    }

    #page-list > * {
      cursor: grab;
      transition: transform 0.12s ease, box-shadow 0.12s ease, border-color 0.12s ease;
      touch-action: none;
    }

    #page-list > *.omni-page-dragging {
      opacity: 0.45;
      transform: scale(0.97);
      border-color: #38bdf8 !important;
    }

    #page-list > *.omni-drop-above {
      box-shadow: 0 -4px 0 0 #38bdf8 !important;
    }

    #page-list > *.omni-drop-below {
      box-shadow: 0 4px 0 0 #38bdf8 !important;
    }

    .sidebar-footer {
      display: flex !important;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-shrink: 0;
    }

    .omni-shortcuts-info-btn {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: var(--accent-blue);
      color: #ffffff;
      border: 1.5px solid rgba(255, 255, 255, 0.45);
      font-family: var(--font-mono);
      font-size: 13px;
      font-weight: 900;
      cursor: pointer;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 3px 10px rgba(37, 99, 235, 0.4);
      transition: transform 0.12s ease, background 0.12s ease;
    }

    .omni-shortcuts-info-btn:hover {
      transform: scale(1.1);
      background: #1d4ed8;
    }

    .omni-shortcuts-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9600;
      background: rgba(2, 6, 23, 0.72);
      display: flex;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(6px);
    }

    .omni-shortcuts-modal-backdrop.hidden {
      display: none !important;
    }

    .omni-shortcuts-card {
      width: min(820px, 95vw);
      max-height: 86vh;
      background: var(--bg-panel);
      color: var(--text-primary);
      border: 1.5px solid var(--border-subtle);
      border-radius: 18px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.68);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .omni-shortcuts-header {
      padding: 14px 18px;
      background: rgba(15, 23, 42, 0.65);
      border-bottom: 1px solid var(--border-subtle);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .omni-shortcuts-body {
      padding: 14px 18px;
      overflow-y: auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
      gap: 14px;
    }

    .omni-shortcut-cat-box {
      background: rgba(15, 23, 42, 0.42);
      border: 1px solid var(--border-subtle);
      border-radius: 12px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .omni-shortcut-cat-title {
      font-size: 11px;
      font-weight: 800;
      color: #38bdf8;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-bottom: 1px solid rgba(148, 163, 184, 0.18);
      padding-bottom: 4px;
      margin-bottom: 2px;
    }

    .omni-shortcut-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 4px 2px;
      font-size: 12px;
      font-weight: 600;
    }

    .omni-shortcut-key-btn {
      background: var(--bg-pill);
      color: #f8fafc;
      border: 1.5px solid var(--border-subtle);
      border-radius: 7px;
      padding: 3px 10px;
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
      min-width: 74px;
      text-align: center;
      transition: all 0.12s ease;
    }

    .omni-shortcut-key-btn:hover {
      border-color: #38bdf8;
      color: #38bdf8;
    }

    .omni-shortcut-key-btn.listening {
      background: #2563eb;
      border-color: #93c5fd;
      color: #ffffff;
      animation: pulseShortcutBtn 1s infinite alternate;
    }

    .omni-shortcut-key-btn.conflict-error {
      background: #dc2626 !important;
      border-color: #fca5a5 !important;
      color: #ffffff !important;
    }

    @keyframes pulseShortcutBtn {
      from { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.6); }
      to { box-shadow: 0 0 0 6px rgba(59, 130, 246, 0); }
    }
  `;
  document.head.appendChild(style);
}

export class ShortcutsAndTouchUXFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.inkEngine = omniApp.boardManager.inkEngine;
    this.onToast = omniApp.showStatusToast;

    this.shortcuts = this.loadShortcutsFromStorage();
    this.listeningActionId = null;

    injectShortcutsModalStyles();
    this.injectPagesFooterInfoButton();
    this.buildShortcutsModal();
    this.bindCustomKeyboardRouter();
    this.bindMobilePinchZoomAndTouchHoldUX();
    this.bindPagesSidebarScrollAndDragReorder();
  }

  /**
   * 1. Hover-Scroll on Document Pages Sidebar (#page-drawer / #page-list)
   * 2. Touch/Pointer Drag around any Page Card's border to reorder it up/down across any number of pages!
   */
  bindPagesSidebarScrollAndDragReorder() {
    const pageDrawer = document.getElementById('page-drawer');
    const pageList = document.getElementById('page-list');
    if (!pageDrawer || !pageList) return;

    // 1. Smooth mouse-wheel scrolling whenever hovering anywhere inside the Pages sidebar
    pageDrawer.addEventListener(
      'wheel',
      (e) => {
        e.stopPropagation();
        if (pageList.scrollHeight > pageList.clientHeight) {
          e.preventDefault();
          pageList.scrollTop += e.deltaY;
        }
      },
      { passive: false }
    );

    // 2. Pointer/Touch border-drag to move a page above or below any number of pages
    let dragState = null;

    const clearDropIndicators = () => {
      Array.from(pageList.children).forEach((el) => {
        el.classList.remove('omni-page-dragging', 'omni-drop-above', 'omni-drop-below');
      });
    };

    pageList.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      // Ignore clicks directly on the mini action buttons (up, down, duplicate, delete)
      if (e.target.closest('button')) return;

      const cardEl = e.target.closest('#page-list > *');
      if (!cardEl) return;

      const cards = Array.from(pageList.children);
      const fromIndex = cards.indexOf(cardEl);
      if (fromIndex < 0) return;

      dragState = {
        pointerId: e.pointerId,
        cardEl,
        fromIndex,
        targetIndex: fromIndex,
        startY: e.clientY,
        isDragging: false
      };
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;

      const dy = Math.abs(e.clientY - dragState.startY);
      if (!dragState.isDragging) {
        if (dy < 6) return;
        dragState.isDragging = true;
        dragState.cardEl.classList.add('omni-page-dragging');
        try {
          pageList.setPointerCapture(e.pointerId);
        } catch (_) {}
      }

      e.preventDefault();

      // Auto-scroll #page-list when dragging near its top or bottom edge
      const listRect = pageList.getBoundingClientRect();
      const edgeZone = 38;
      if (e.clientY < listRect.top + edgeZone) {
        pageList.scrollTop -= 10;
      } else if (e.clientY > listRect.bottom - edgeZone) {
        pageList.scrollTop += 10;
      }

      const cards = Array.from(pageList.children);
      cards.forEach((c) => c.classList.remove('omni-drop-above', 'omni-drop-below'));

      let hoverIndex = dragState.fromIndex;
      let placeBelow = false;

      for (let i = 0; i < cards.length; i += 1) {
        const c = cards[i];
        const r = c.getBoundingClientRect();
        const midY = r.top + r.height * 0.5;
        if (e.clientY <= midY) {
          hoverIndex = i;
          placeBelow = false;
          break;
        }
        hoverIndex = i;
        placeBelow = true;
      }

      const indicatorCard = cards[hoverIndex];
      if (indicatorCard && indicatorCard !== dragState.cardEl) {
        indicatorCard.classList.add(placeBelow ? 'omni-drop-below' : 'omni-drop-above');
      }

      let computedTarget = placeBelow ? hoverIndex + 1 : hoverIndex;
      if (computedTarget > dragState.fromIndex) {
        computedTarget -= 1;
      }
      dragState.targetIndex = Math.max(0, Math.min(cards.length - 1, computedTarget));
    });

    const finishPageDrag = (e) => {
      if (!dragState || (e.pointerId !== undefined && e.pointerId !== dragState.pointerId)) {
        return;
      }
      const { isDragging, fromIndex, targetIndex } = dragState;
      try {
        pageList.releasePointerCapture(dragState.pointerId);
      } catch (_) {}
      dragState = null;
      clearDropIndicators();

      if (isDragging && fromIndex !== targetIndex) {
        this.reorderPageFromTo(fromIndex, targetIndex);
      }
    };

    window.addEventListener('pointerup', finishPageDrag);
    window.addEventListener('pointercancel', finishPageDrag);
  }

  /**
   * Moves page at `fromIndex` directly to `toIndex` across any number of pages in one step!
   */
  reorderPageFromTo(fromIndex, toIndex) {
    const bm = this.boardManager;
    bm.captureCurrentPageSnapshot(true);

    const state = store.getState();
    const pages = [...state.pages];
    if (
      fromIndex < 0 ||
      fromIndex >= pages.length ||
      toIndex < 0 ||
      toIndex >= pages.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    const activePageId = pages[state.currentPageIndex]?.id;
    const [movedPage] = pages.splice(fromIndex, 1);
    pages.splice(toIndex, 0, movedPage);

    const nextCurrentIndex = Math.max(
      0,
      pages.findIndex((p) => p.id === activePageId)
    );

    store.setState(
      {
        pages,
        currentPageIndex: nextCurrentIndex
      },
      'pages:updated'
    );
    bm.persistFileDelta();

    if (this.onToast) {
      this.onToast(`Moved "${movedPage.name}" to Page slot ${toIndex + 1}`);
    }
  }

  loadShortcutsFromStorage() {
    const map = {};
    DEFAULT_SHORTCUT_DEFINITIONS.forEach((def) => {
      map[def.id] = def.combo;
    });
    try {
      const raw = localStorage.getItem(SHORTCUTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        Object.keys(parsed).forEach((k) => {
          if (map[k] !== undefined && typeof parsed[k] === 'string') {
            map[k] = parsed[k];
          }
        });
      }
    } catch (_) {}
    return map;
  }

  saveShortcutsToStorage() {
    try {
      localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(this.shortcuts));
    } catch (_) {}
  }

  resetAllShortcutsToDefault() {
    DEFAULT_SHORTCUT_DEFINITIONS.forEach((def) => {
      this.shortcuts[def.id] = def.combo;
    });
    this.saveShortcutsToStorage();
    this.renderShortcutCategories();
    if (this.onToast) {
      this.onToast('↺ Reset all keyboard shortcuts to default');
    }
  }

  /**
   * Injects the `(!)` button inside the `.sidebar-footer` of the Document Pages sidebar.
   */
  injectPagesFooterInfoButton() {
    const footer = document.querySelector('#page-drawer .sidebar-footer');
    if (!footer || document.getElementById('btn-pages-shortcuts-info')) return;

    const textSpan = document.createElement('span');
    textSpan.textContent = footer.textContent.trim();
    footer.textContent = '';

    const infoBtn = document.createElement('button');
    infoBtn.type = 'button';
    infoBtn.id = 'btn-pages-shortcuts-info';
    infoBtn.className = 'omni-shortcuts-info-btn';
    infoBtn.title = 'View & Customize All Keyboard Shortcuts (!)';
    infoBtn.textContent = '!';

    infoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openShortcutsModal();
    });

    footer.append(textSpan, infoBtn);
  }

  buildShortcutsModal() {
    document.getElementById('omni-shortcuts-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'omni-shortcuts-modal';
    modal.className = 'omni-shortcuts-modal-backdrop hidden';

    modal.innerHTML = `
      <div class="omni-shortcuts-card" role="dialog" aria-labelledby="omni-shortcuts-title">
        <div class="omni-shortcuts-header">
          <div>
            <h3 id="omni-shortcuts-title" style="margin:0;font-size:15px;font-weight:800;display:inline-flex;align-items:center;gap:6px;">${VECTOR_ICONS.keyboard}<span>OmniBoard Keyboard Shortcuts Manager</span></h3>
            <p style="margin:2px 0 0;font-size:11.5px;color:var(--text-secondary);">Click any shortcut badge and press your desired key combination. Duplicate shortcuts are automatically blocked.</p>
          </div>
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <button type="button" id="btn-reset-shortcuts" class="top-pill-btn">↺ Reset Defaults</button>
            <button type="button" id="btn-close-shortcuts" class="qa-btn qa-btn-dismiss">✕</button>
          </div>
        </div>
        <div id="omni-shortcuts-body" class="omni-shortcuts-body"></div>
      </div>
    `;

    document.body.appendChild(modal);
    this.modalEl = modal;
    this.bodyEl = modal.querySelector('#omni-shortcuts-body');

    modal.querySelector('#btn-close-shortcuts')?.addEventListener('click', () => {
      this.closeShortcutsModal();
    });
    modal.querySelector('#btn-reset-shortcuts')?.addEventListener('click', () => {
      this.resetAllShortcutsToDefault();
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        this.closeShortcutsModal();
      }
    });

    this.renderShortcutCategories();
  }

  renderShortcutCategories() {
    if (!this.bodyEl) return;
    this.bodyEl.innerHTML = '';

    const categories = new Map();
    DEFAULT_SHORTCUT_DEFINITIONS.forEach((def) => {
      if (!categories.has(def.category)) {
        categories.set(def.category, []);
      }
      categories.get(def.category).push(def);
    });

    categories.forEach((items, catName) => {
      const box = document.createElement('div');
      box.className = 'omni-shortcut-cat-box';
      box.innerHTML = `<div class="omni-shortcut-cat-title">${catName}</div>`;

      items.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'omni-shortcut-row';
        const currentCombo = this.shortcuts[item.id] || item.combo;

        const labelEl = document.createElement('span');
        labelEl.textContent = item.label;

        const keyBtn = document.createElement('button');
        keyBtn.type = 'button';
        keyBtn.className = 'omni-shortcut-key-btn';
        keyBtn.dataset.shortcutId = item.id;
        keyBtn.textContent = currentCombo;
        keyBtn.title = 'Click to change shortcut';

        keyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.startListeningForShortcut(item.id, keyBtn);
        });

        row.append(labelEl, keyBtn);
        box.appendChild(row);
      });

      this.bodyEl.appendChild(box);
    });
  }

  startListeningForShortcut(actionId, btnEl) {
    this.bodyEl.querySelectorAll('.omni-shortcut-key-btn').forEach((b) => {
      b.classList.remove('listening', 'conflict-error');
      const id = b.dataset.shortcutId;
      b.textContent = this.shortcuts[id];
    });

    this.listeningActionId = actionId;
    btnEl.classList.add('listening');
    btnEl.textContent = 'Press keys...';
  }

  openShortcutsModal() {
    this.listeningActionId = null;
    this.renderShortcutCategories();
    this.modalEl?.classList.remove('hidden');
  }

  closeShortcutsModal() {
    this.listeningActionId = null;
    this.modalEl?.classList.add('hidden');
  }

  executeActionById(actionId, e) {
    const bm = this.boardManager;
    if (actionId.startsWith('tool:')) {
      const toolName = actionId.split(':')[1];
      store.setState({ activeTool: toolName }, 'tool:changed');
      if (this.onToast) this.onToast(`Switched to ${toolName.toUpperCase()} tool`);
      return true;
    }

    switch (actionId) {
      case 'action:math-editor': {
        const mathPlugin = this.app.features?.get('latex-math');
        if (mathPlugin) mathPlugin.openMathModal(null);
        return true;
      }
      case 'action:sticky-note': {
        const stickyPlugin = this.app.features?.get('sticky-notes-and-textbar');
        if (stickyPlugin) stickyPlugin.spawnStickyNoteAtCenter();
        return true;
      }
      case 'action:undo':
        historyManager.undo();
        return true;
      case 'action:redo':
        historyManager.redo();
        return true;
      case 'action:copy':
        bm.copyActiveSelection();
        return true;
      case 'action:paste':
        bm.pasteClipboardSelection();
        return true;
      case 'action:clone':
        bm.duplicateActiveSelection();
        return true;
      case 'action:group':
        bm.groupActiveSelection();
        return true;
      case 'action:ungroup':
        bm.ungroupActiveSelection();
        return true;
      case 'action:delete':
        bm.deleteActiveSelection();
        return true;
      case 'action:invert-slide':
        bm.toggleInvertActiveOrPageSlides();
        return true;
      case 'gesture:shift-z-zoom':
        if (!bm.isShiftZHeld) {
          bm.isShiftZHeld = true;
          if (this.onToast) {
            this.onToast('Drag DOWN on blank canvas to Zoom In, UP to Zoom Out');
          }
        }
        return true;
      case 'action:zoom-reset':
        bm.setZoomLevel(1.0);
        return true;
      case 'action:dock-orientation':
        document.getElementById('btn-dock-orientation')?.click();
        return true;
      case 'action:toggle-minimap':
        document.getElementById('btn-minimap-minimize')?.click();
        return true;
      case 'action:toggle-hud':
        document.getElementById('btn-toggle-hud')?.click();
        return true;
      case 'action:save-now':
        bm.manualSaveNow();
        return true;
      case 'action:presentation':
        document.getElementById('btn-presentation-mode')?.click();
        return true;
      case 'action:footage':
        window.__OMNIBOARD__?.toolbar?.openFootageOutput?.();
        return true;
      case 'action:camera-stream':
        window.__OMNIBOARD__?.toolbar?.toggleCameraStream?.();
        return true;
      case 'action:physics-studio': {
        const physicsPlugin = this.app.features?.get('physics-studio');
        if (physicsPlugin && typeof physicsPlugin.toggle === 'function') {
          physicsPlugin.toggle();
        }
        return true;
      }
      case 'action:prev-page':
        document.getElementById('btn-prev-page')?.click();
        return true;
      case 'action:next-page':
        document.getElementById('btn-next-page')?.click();
        return true;
      case 'action:calculator': {
        const calcPlugin = this.app.features?.get('scientific-calculator');
        if (calcPlugin && typeof calcPlugin.toggleCalculator === 'function') {
          calcPlugin.toggleCalculator();
        } else {
          document.getElementById('btn-more-calculator')?.click();
        }
        return true;
      }
      case 'action:atomic-studio': {
        const atomPlugin = this.app.features?.get('atomic-orbital-studio');
        if (atomPlugin && typeof atomPlugin.openStudioForElement === 'function') {
          atomPlugin.openStudioForElement(6, 'bohr');
        } else {
          document.getElementById('btn-more-atomic-studio')?.click();
        }
        return true;
      }
      case 'action:chem-equations': {
        const chemPlugin = this.app.features?.get('chemical-equations');
        if (chemPlugin && typeof chemPlugin.openChemModal === 'function') {
          chemPlugin.openChemModal();
        } else {
          document.getElementById('btn-more-chem-eq')?.click();
        }
        return true;
      }
      case 'action:model-3d': {
        const m3d = this.app.features?.get('model-3d-viewer');
        if (m3d && typeof m3d.spawnEmpty3DCoordinateSpace === 'function') {
          m3d.spawnEmpty3DCoordinateSpace();
        } else {
          document.getElementById('btn-more-3d-space')?.click();
        }
        return true;
      }
      case 'action:stem-vault': {
        const vault = this.app.features?.get('stem-formula-vault');
        if (vault && typeof vault.openFormulaVaultModal === 'function') {
          vault.openFormulaVaultModal();
        } else {
          document.getElementById('btn-more-formula-vault')?.click();
        }
        return true;
      }
      case 'action:mindmap': {
        document.getElementById('btn-more-mindmap')?.click();
        return true;
      }
      case 'action:geometry-tools': {
        const geom = this.app.features?.get('geometry-tools');
        if (geom && typeof geom.toggleInstrument === 'function') {
          geom.toggleInstrument('protractor');
        } else {
          document.getElementById('btn-more-geom-kit')?.click();
        }
        return true;
      }
      case 'action:mobile-boost': {
        const mob = this.app.features?.get('mobile-performance');
        if (mob && typeof mob.toggleBoost === 'function') {
          mob.toggleBoost();
        } else {
          const btn = document.getElementById('btn-toggle-mobile-boost') || document.getElementById('btn-more-mobile-boost');
          btn?.click();
        }
        return true;
      }
      case 'action:theme-studio': {
        const theme = this.app.features?.get('theme-and-layout-studio');
        if (theme && typeof theme.openStudioModal === 'function') {
          theme.openStudioModal();
        } else {
          document.getElementById('btn-more-theme-studio')?.click();
        }
        return true;
      }
      case 'action:p2p-collab': {
        const collab = this.app.features?.get('collab-podcast-and-recovery');
        if (collab && typeof collab.openP2PModal === 'function') {
          collab.openP2PModal();
        } else {
          document.getElementById('btn-more-p2p-collab')?.click();
        }
        return true;
      }
      case 'action:open-library': {
        document.getElementById('btn-open-library')?.click();
        return true;
      }
      default:
        return false;
    }
  }

  bindCustomKeyboardRouter() {
    window.addEventListener(
      'keydown',
      (e) => {
        // 1. If the Shortcuts Manager is currently listening for a new keybinding:
        if (this.listeningActionId && !this.modalEl.classList.contains('hidden')) {
          e.preventDefault();
          e.stopPropagation();

          if (e.key === 'Escape') {
            this.listeningActionId = null;
            this.renderShortcutCategories();
            return;
          }

          const newCombo = formatKeyEventToCombo(e);
          if (!newCombo) return;

          // Conflict check: block if another action already uses `newCombo`!
          const conflictingDef = DEFAULT_SHORTCUT_DEFINITIONS.find(
            (def) =>
              def.id !== this.listeningActionId &&
              (this.shortcuts[def.id] || '').toLowerCase() === newCombo.toLowerCase()
          );

          const btnEl = this.bodyEl.querySelector(
            `[data-shortcut-id="${this.listeningActionId}"]`
          );

          if (conflictingDef) {
            if (btnEl) {
              btnEl.classList.remove('listening');
              btnEl.classList.add('conflict-error');
              btnEl.textContent = `${newCombo} (Used!)`;
              setTimeout(() => {
                this.renderShortcutCategories();
              }, 1400);
            }
            if (this.onToast) {
              this.onToast(
                `Blocked: "${newCombo}" is already assigned to "${conflictingDef.label}"!`
              );
            }
            this.listeningActionId = null;
            return;
          }

          // Save the non-conflicting shortcut!
          this.shortcuts[this.listeningActionId] = newCombo;
          this.saveShortcutsToStorage();
          const savedDef = DEFAULT_SHORTCUT_DEFINITIONS.find(
            (d) => d.id === this.listeningActionId
          );
          this.listeningActionId = null;
          this.renderShortcutCategories();
          if (this.onToast && savedDef) {
            this.onToast(`Bound "${savedDef.label}" to [${newCombo}]`);
          }
          return;
        }

        // 2. Ignore shortcuts while typing in any input, textarea, math-field, or Fabric IText
        const tag = (e.target?.tagName || '').toUpperCase();
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          tag === 'MATH-FIELD' ||
          e.target?.isContentEditable ||
          this.canvas.getActiveObject()?.isEditing
        ) {
          return;
        }

        const pressedCombo = formatKeyEventToCombo(e);
        if (!pressedCombo) return;

        // Explicitly intercept Ctrl+S and Ctrl+Shift+S for save across the app
        const lowerPressed = pressedCombo.toLowerCase();
        if (lowerPressed === 'ctrl+s' || lowerPressed === 'ctrl+shift+s') {
          e.preventDefault();
          e.stopPropagation();
          this.executeActionById('action:save-now', e);
          return;
        }

        // Check if `pressedCombo` matches any customized shortcut
        for (let i = 0; i < DEFAULT_SHORTCUT_DEFINITIONS.length; i += 1) {
          const def = DEFAULT_SHORTCUT_DEFINITIONS[i];
          const boundCombo = this.shortcuts[def.id] || def.combo;
          if (boundCombo.toLowerCase() === lowerPressed) {
            // Only intercept if the user customized this key OR if it's a new shortcut
            if (boundCombo !== def.combo || def.id === 'action:save-now') {
              e.preventDefault();
              e.stopPropagation();
              this.executeActionById(def.id, e);
              return;
            }
          }
        }
      },
      true
    );
  }

  /**
   * Mobile 2-Finger Simultaneous Pinch-to-Zoom + Pan AND
   * Touch Finger Pressure / Time (400ms) Object Context Menu Disambiguator
   */
  bindMobilePinchZoomAndTouchHoldUX() {
    const upperEl = this.canvas.upperCanvasEl;
    if (!upperEl) return;

    let touchHoldTimer = null;
    let touchStartInfo = null;

    const clearTouchHold = () => {
      if (touchHoldTimer) {
        clearTimeout(touchHoldTimer);
        touchHoldTimer = null;
      }
      touchStartInfo = null;
    };

    // 1. Multi-Touch Guard: Cancel accidental 1-finger drawing strokes & hold timers when a 2nd finger lands
    // (Unified 2-finger pinch-to-zoom & two-finger pan is handled by mobile-performance.js)
    upperEl.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches && e.touches.length >= 2) {
          clearTouchHold();
          if (this.inkEngine.isDrawing) {
            this.inkEngine.handlePointerCancel();
          }
          this.boardManager.clearHoldTimer();
        }
      },
      { passive: true, capture: true }
    );

    // 2. Touch Pressure & Hold-Time Disambiguation (Drawing vs. Right-Click Object Dropdown Menu across ALL tools)
    upperEl.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType !== 'touch') return;
        clearTouchHold();

        const worldPt = this.inkEngine.clientToWorld(e.clientX, e.clientY);
        const hitObj = this.findAnyBoardObjectAtWorldPoint(worldPt);
        if (!hitObj) return;

        // If touch hardware reports high initial finger pressure/contact size, shorten hold threshold slightly (320ms vs 400ms)
        const touchForce = Number(e.pressure) || 0.5;
        const holdMs = touchForce > 0.72 ? 320 : 400;

        touchStartInfo = {
          pointerId: e.pointerId,
          clientX: e.clientX,
          clientY: e.clientY,
          targetObj: hitObj
        };

        touchHoldTimer = window.setTimeout(() => {
          if (!touchStartInfo) return;
          const { targetObj, clientX, clientY } = touchStartInfo;
          clearTouchHold();

          // Cancel any in-progress ink stroke that started when the finger touched down!
          if (this.inkEngine.isDrawing) {
            this.inkEngine.handlePointerCancel();
          }

          if (!targetObj.omniLocked) {
            targetObj.__omniAllowSelect = true;
          }
          this.canvas.setActiveObject(targetObj);
          this.canvas.requestRenderAll();
          this.boardManager.updateSelectionTelemetry();

          if (typeof this.boardManager.onContextMenuRequest === 'function') {
            this.boardManager.onContextMenuRequest(targetObj, clientX, clientY);
          }
        }, holdMs);
      },
      { capture: true }
    );

    window.addEventListener(
      'pointermove',
      (e) => {
        if (!touchStartInfo || e.pointerId !== touchStartInfo.pointerId) return;
        const movedPx = Math.hypot(
          e.clientX - touchStartInfo.clientX,
          e.clientY - touchStartInfo.clientY
        );
        // If finger moves more than 10px before the hold timer completes, user is drawing/panning!
        if (movedPx > 10) {
          clearTouchHold();
        }
      },
      { passive: true, capture: true }
    );

    window.addEventListener('pointerup', clearTouchHold, { passive: true, capture: true });
    window.addEventListener('pointercancel', clearTouchHold, { passive: true, capture: true });
  }

  findAnyBoardObjectAtWorldPoint(worldPt) {
    const zoom = this.canvas.getZoom() || 1;
    const objects = this.canvas.getObjects();
    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (!obj || !obj.visible || obj.disappearingInk) continue;
      obj.setCoords();
      const br = obj.getBoundingRect(true, true);
      const pad = 10 / zoom;
      if (
        worldPt.x >= br.left - pad &&
        worldPt.x <= br.left + br.width + pad &&
        worldPt.y >= br.top - pad &&
        worldPt.y <= br.top + br.height + pad
      ) {
        if (
          obj.type === 'path' ||
          obj.omniType === 'ink' ||
          obj.omniType === 'highlighter'
        ) {
          if (
            this.inkEngine.doesCapsuleHitObjectPrecise(
              worldPt.x,
              worldPt.y,
              worldPt.x,
              worldPt.y,
              12 / zoom,
              obj
            )
          ) {
            return obj;
          }
        } else {
          return obj;
        }
      }
    }
    return null;
  }
}

export function initShortcutsAndTouchUX(omniApp) {
  return new ShortcutsAndTouchUXFeature(omniApp);
}

export default initShortcutsAndTouchUX;