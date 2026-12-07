/**
 * OmniBoard PWA — Note 3 Press-and-Hold (400ms) & Right-Click Floating Context Menu (js/ui/context-menu.js)
 * Includes Fixed / Scale Stroke Width toggle per object (`toggle-fixed-width`).
 * Allowed imports: state.js
 */

import { store } from '../core/state.js';
import { VECTOR_ICONS } from './vector-icons.js';

const AUTO_SWATCH_COLOR = '#1e293b';

export class ContextMenu {
  constructor(menuEl, boardManager) {
    this.menuEl = menuEl;
    this.boardManager = boardManager;
    this.titleEl = document.getElementById('context-menu-title');
    this.badgesEl = document.getElementById('context-menu-badges');
    this.lockBtn = document.getElementById('ctx-btn-lock');
    this.clonerBtn = document.getElementById('ctx-btn-cloner');
    this.contrastBtn = document.getElementById('ctx-btn-contrast');
    this.fixedWidthBtn = document.getElementById('ctx-btn-fixed-width');
    this.groupBtn = document.getElementById('ctx-btn-group');
    this.groupLabelEl = document.getElementById('ctx-label-group');
    this.paletteBtn = document.getElementById('ctx-btn-palette');
    this.paletteTray = document.getElementById('ctx-palette-tray');
    this.customColorInput = document.getElementById('ctx-custom-color');

    this.bindEvents();
  }

  bindEvents() {
    this.menuEl.addEventListener('click', (e) => {
      const swatch = e.target.closest('.ctx-swatch[data-ctx-color]');
      if (swatch) {
        e.preventDefault();
        e.stopPropagation();
        this.applyPaletteColor(swatch.getAttribute('data-ctx-color'), swatch.dataset.ctxAuto === 'true');
        return;
      }
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      this.executeAction(action);
    });

    if (this.customColorInput) {
      this.customColorInput.addEventListener('input', (e) => {
        this.applyPaletteColor(e.target.value, false, false);
      });
      this.customColorInput.addEventListener('change', (e) => {
        this.applyPaletteColor(e.target.value, false, true);
      });
    }

    window.addEventListener('pointerdown', (e) => {
      if (!this.menuEl.classList.contains('hidden') && !this.menuEl.contains(e.target)) {
        this.hide();
      }
    });

    store.on('selection:changed', (state) => {
      if (state.selectedCount === 0) {
        this.hide();
      } else if (!this.menuEl.classList.contains('hidden')) {
        this.syncButtonStates();
      }
    });
  }

  open(targetObj, clientX, clientY) {
    if (!targetObj) return;
    this.togglePalette(false);
    this.syncButtonStates();
    this.menuEl.classList.remove('hidden');

    const menuWidth = 256;
    const menuHeight = 290;
    const pad = 12;

    let left = clientX + 14;
    let top = clientY - 20;

    if (left + menuWidth > window.innerWidth - pad) {
      left = clientX - menuWidth - 14;
    }
    if (top + menuHeight > window.innerHeight - pad) {
      top = window.innerHeight - menuHeight - pad;
    }
    left = Math.max(pad, left);
    top = Math.max(60, top);

    this.menuEl.style.left = `${left}px`;
    this.menuEl.style.top = `${top}px`;
  }

  hide() {
    this.menuEl.classList.add('hidden');
    this.togglePalette(false);
  }

  syncButtonStates() {
    const state = store.getState();
    const { omniLocked, infiniteCloner, autoContrast, fixedStrokeWidth } = state.selectedFlags;

    if (this.titleEl) {
      this.titleEl.textContent =
        state.selectedCount > 1
          ? `${state.selectedCount} Objects Selected`
          : 'Note 3 Object Menu';
    }

    const badges = [];
    if (omniLocked) badges.push(`<span title="Locked">${VECTOR_ICONS.lock}</span>`);
    if (infiniteCloner) badges.push(`<span title="Cloner">${VECTOR_ICONS.link}</span>`);
    if (autoContrast) badges.push(`<span title="Auto Contrast">${VECTOR_ICONS.palette}</span>`);
    if (this.badgesEl) {
      this.badgesEl.innerHTML = badges.join(' ');
    }

    this.syncPaletteState();

    if (this.lockBtn) {
      this.lockBtn.classList.toggle('active', omniLocked);
      const iconEl = this.lockBtn.querySelector('.ctx-icon');
      if (iconEl) iconEl.innerHTML = omniLocked ? VECTOR_ICONS.unlock : VECTOR_ICONS.lock;
      this.lockBtn.querySelector('.ctx-label').textContent = omniLocked ? 'Unlock' : 'Lock';
    }

    if (this.clonerBtn) {
      this.clonerBtn.classList.toggle('active', infiniteCloner);
    }

    if (this.contrastBtn) {
      this.contrastBtn.classList.toggle('active', autoContrast);
    }

    if (this.fixedWidthBtn) {
      this.fixedWidthBtn.classList.toggle('active', fixedStrokeWidth);
      this.fixedWidthBtn.querySelector('.ctx-label').textContent = fixedStrokeWidth
        ? 'Stroke Width: Fixed (No Scale)'
        : 'Stroke Width: Scales on Resize';
    }

    if (this.groupBtn && this.groupLabelEl) {
      const activeObj = this.boardManager.canvas.getActiveObject();
      const canGroup = Boolean(activeObj && activeObj.type === 'activeSelection');
      const canUngroup = Boolean(
        activeObj &&
          activeObj.type === 'group' &&
          (activeObj.omniType === 'user-group' ||
            (!activeObj.tableMeta &&
              !activeObj.graphMeta &&
              !activeObj.shapeMeta &&
              !activeObj.mindmapMeta &&
              !activeObj.chemMeta))
      );
      this.groupBtn.classList.toggle('hidden', !canGroup && !canUngroup);
      this.groupLabelEl.textContent = canUngroup
        ? 'Ungroup Items (Ctrl+Shift+G)'
        : 'Group Selection (Ctrl+G)';
    }
  }

  getActiveSelectionColor() {
    const canvas = this.boardManager?.canvas;
    const active = canvas?.getActiveObject();
    if (!active) return { color: null, auto: false };

    const findLeaf = (obj) => {
      if (!obj) return null;
      if (obj.type === 'activeSelection' && typeof obj.getObjects === 'function') {
        const kids = obj.getObjects();
        for (let i = 0; i < kids.length; i += 1) {
          const found = findLeaf(kids[i]);
          if (found) return found;
        }
        return null;
      }
      return obj;
    };

    const leaf = findLeaf(active);
    if (!leaf) return { color: null, auto: false };

    const auto = Boolean(leaf.autoContrast);
    let color = leaf.baseStrokeColor || leaf.baseFillColor || null;
    if (!color) {
      if (leaf.type === 'i-text' || leaf.type === 'textbox') {
        color = typeof leaf.fill === 'string' ? leaf.fill : null;
      } else if (typeof leaf.stroke === 'string' && leaf.stroke !== 'none') {
        color = leaf.stroke;
      } else if (typeof leaf.fill === 'string' && leaf.fill !== 'none') {
        color = leaf.fill;
      }
    }
    return { color, auto };
  }

  syncPaletteState() {
    if (!this.paletteTray || this.paletteTray.classList.contains('hidden')) return;
    const { color, auto } = this.getActiveSelectionColor();
    const normalized = String(color || '').toLowerCase();

    this.paletteTray.querySelectorAll('.ctx-swatch[data-ctx-color]').forEach((swatch) => {
      const isAuto = swatch.dataset.ctxAuto === 'true';
      const swatchColor = String(swatch.getAttribute('data-ctx-color')).toLowerCase();
      const isActive = isAuto
        ? auto
        : !auto && Boolean(normalized) && swatchColor === normalized;
      swatch.classList.toggle('active', isActive);
    });

    if (this.customColorInput) {
      const hex = /^#[0-9a-f]{6}$/i.test(color || '') ? color : AUTO_SWATCH_COLOR;
      this.customColorInput.value = hex;
    }
  }

  applyPaletteColor(rawColor, isAuto = false, saveHistory = true) {
    if (!this.boardManager?.recolorActiveSelection) return;
    const color = isAuto ? null : rawColor;
    const changed = this.boardManager.recolorActiveSelection(color, Boolean(isAuto), saveHistory);
    if (changed) this.syncPaletteState();
  }

  togglePalette(force) {
    if (!this.paletteTray || !this.paletteBtn) return;
    const shouldShow =
      typeof force === 'boolean' ? force : this.paletteTray.classList.contains('hidden');
    this.paletteTray.classList.toggle('hidden', !shouldShow);
    this.paletteBtn.classList.toggle('active', shouldShow);
    if (shouldShow) {
      this.syncPaletteState();
      // Keep the expanded menu inside the viewport when opened near the bottom edge.
      const rect = this.menuEl.getBoundingClientRect();
      const pad = 12;
      if (rect.bottom > window.innerHeight - pad) {
        this.menuEl.style.top = `${Math.max(60, window.innerHeight - rect.height - pad)}px`;
      }
    }
  }

  executeAction(action) {
    switch (action) {
      case 'toggle-lock':
        this.boardManager.toggleLockActive();
        this.syncButtonStates();
        break;
      case 'clone':
      case 'copy':
        this.boardManager.cloneActiveSelection();
        this.hide();
        break;
      case 'toggle-palette':
        this.togglePalette();
        break;
      case 'toggle-cloner':
        this.boardManager.toggleInfiniteClonerActive();
        this.syncButtonStates();
        break;
      case 'toggle-autocontrast':
        this.boardManager.toggleAutoContrastActive();
        this.boardManager.toggleInvertActiveOrPageSlides();
        this.syncButtonStates();
        break;
      case 'toggle-fixed-width':
        this.boardManager.toggleFixedStrokeWidthActive();
        this.syncButtonStates();
        break;
      case 'toggle-group': {
        const active = this.boardManager.canvas.getActiveObject();
        if (active && active.type === 'activeSelection') {
          this.boardManager.groupActiveSelection();
        } else if (active && active.type === 'group') {
          this.boardManager.ungroupActiveSelection();
        }
        this.hide();
        break;
      }
      case 'bring-front':
      case 'bring-forward':
      case 'send-backward':
      case 'send-back':
        this.boardManager.reorderActiveLayer(action);
        break;
      case 'flip-h':
        this.boardManager.flipActive('h');
        break;
      case 'flip-v':
        this.boardManager.flipActive('v');
        break;
      case 'delete':
        this.boardManager.deleteActiveSelection();
        this.hide();
        break;
      default:
        break;
    }
  }
}

export default ContextMenu;