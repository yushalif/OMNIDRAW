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

    this.quickbarEl = null;
    this.buildQuickbar();

    this.bindEvents();
  }

  /**
   * Thin vertical quick-action sidebar that appears at the top-right of any selection.
   * It mirrors the Note 3 menu actions but stays visible by default while an object is selected.
   */
  buildQuickbar() {
    if (document.getElementById('omni-selection-quickbar')) {
      this.quickbarEl = document.getElementById('omni-selection-quickbar');
      return;
    }
    const bar = document.createElement('div');
    bar.id = 'omni-selection-quickbar';
    bar.className = 'selection-quickbar hidden';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Selection Actions');
    bar.innerHTML = `
      <button type="button" class="quickbar-close" data-quick-action="dismiss" title="Dismiss selection toolbar">${VECTOR_ICONS.cross}</button>
      <button type="button" data-quick-action="toggle-lock" title="Lock / Unlock">${VECTOR_ICONS.lock}</button>
      <button type="button" data-quick-action="toggle-autocontrast" title="Auto-Contrast Ink">◑</button>
      <button type="button" data-quick-action="toggle-fixed-width" title="Stroke Width: Scales on Resize">${VECTOR_ICONS.ruler}</button>
      <span class="quickbar-sep"></span>
      <button type="button" data-quick-action="bring-forward" title="Bring Forward">${VECTOR_ICONS.bringForward}</button>
      <button type="button" data-quick-action="send-backward" title="Send Backward">${VECTOR_ICONS.sendBackward}</button>
      <button type="button" data-quick-action="flip-h" title="Flip Horizontal">${VECTOR_ICONS.flipH}</button>
      <span class="quickbar-sep"></span>
      <button type="button" data-quick-action="copy" title="Copy / Duplicate">${VECTOR_ICONS.clipboard}</button>
      <button type="button" data-quick-action="palette" title="Color Palette">${VECTOR_ICONS.palette}</button>
      <span class="quickbar-sep"></span>
      <button type="button" class="quickbar-danger" data-quick-action="delete" title="Delete">${VECTOR_ICONS.trash}</button>
    `;
    document.body.appendChild(bar);
    this.quickbarEl = bar;
  }

  bindEvents() {
    if (this.quickbarEl) {
      this.quickbarEl.addEventListener('pointerdown', (e) => e.stopPropagation());
      this.quickbarEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-quick-action]');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        const action = btn.getAttribute('data-quick-action');
        if (action === 'dismiss') {
          this.hideQuickbar();
          return;
        }
        if (action === 'palette') {
          this.openMenuFromQuickbar();
          return;
        }
        this.executeAction(action);
        this.syncQuickbarState();
      });
    }

    const canvas = this.boardManager?.canvas;
    if (canvas) {
      const refresh = () => {
        if (this.menuEl.classList.contains('hidden')) this.scheduleQuickbarUpdate();
      };
      ['object:moving', 'object:scaling', 'object:rotating', 'selection:created', 'selection:updated', 'selection:cleared', 'after:render'].forEach(
        (evt) => canvas.on(evt, refresh)
      );
      canvas.on('text:editing:entered', () => this.hideQuickbar());
      canvas.on('text:editing:exited', () => this.showQuickbar());
    }
    window.addEventListener('resize', () => this.scheduleQuickbarUpdate());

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
        this.hideQuickbar();
      } else {
        if (!this.menuEl.classList.contains('hidden')) {
          this.syncButtonStates();
        }
        this.showQuickbar();
      }
    });

    store.on('state:changed', (state) => {
      if (state.presentationMode || state.footageMode) this.hideQuickbar();
    });
  }

  open(targetObj, clientX, clientY) {
    if (!targetObj) return;
    this.hideQuickbar();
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
    const active = this.boardManager?.canvas?.getActiveObject();
    if (active && !active.isEditing) this.showQuickbar();
  }

  showQuickbar() {
    if (!this.quickbarEl) return;
    const active = this.boardManager?.canvas?.getActiveObject();
    if (
      !active ||
      active.isEditing ||
      store.getState().presentationMode ||
      store.getState().footageMode
    ) {
      this.hideQuickbar();
      return;
    }
    this.syncQuickbarState();
    this.quickbarEl.classList.remove('hidden');
    this.updateQuickbarPosition();
  }

  hideQuickbar() {
    if (this.quickbarEl) this.quickbarEl.classList.add('hidden');
  }

  scheduleQuickbarUpdate() {
    if (!this.quickbarEl || this.quickbarEl.classList.contains('hidden')) return;
    if (this._quickbarRaf) return;
    this._quickbarRaf = window.requestAnimationFrame(() => {
      this._quickbarRaf = null;
      this.updateQuickbarPosition();
      this.syncQuickbarState();
    });
  }

  /**
   * Docks the thin sidebar just outside the selection's top-right corner.
   * Flips to the left side when there is no room on the right.
   */
  updateQuickbarPosition() {
    const canvas = this.boardManager?.canvas;
    const bar = this.quickbarEl;
    if (!canvas || !bar || bar.classList.contains('hidden')) return;
    const active = canvas.getActiveObject();
    if (!active) {
      this.hideQuickbar();
      return;
    }

    const br = active.getBoundingRect(true, true);
    const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const canvasRect = canvas.getElement().getBoundingClientRect();
    const leftPx = canvasRect.left + br.left * zoom + vpt[4];
    const rightPx = canvasRect.left + (br.left + br.width) * zoom + vpt[4];
    const topPx = canvasRect.top + br.top * zoom + vpt[5];

    const barW = bar.offsetWidth || 42;
    const barH = bar.offsetHeight || 360;
    const gap = 12;

    let left = rightPx + gap;
    if (left + barW > window.innerWidth - 8) {
      left = leftPx - barW - gap;
    }
    left = Math.max(8, Math.min(left, window.innerWidth - barW - 8));
    const top = Math.max(64, Math.min(topPx, window.innerHeight - barH - 10));

    bar.style.left = `${Math.round(left)}px`;
    bar.style.top = `${Math.round(top)}px`;
  }

  syncQuickbarState() {
    const bar = this.quickbarEl;
    if (!bar) return;
    const { omniLocked, autoContrast, fixedStrokeWidth } = store.getState().selectedFlags;

    const lockBtn = bar.querySelector('[data-quick-action="toggle-lock"]');
    if (lockBtn) {
      lockBtn.classList.toggle('active', Boolean(omniLocked));
      lockBtn.innerHTML = omniLocked ? VECTOR_ICONS.unlock : VECTOR_ICONS.lock;
      lockBtn.title = omniLocked ? 'Unlock' : 'Lock';
    }

    const contrastBtn = bar.querySelector('[data-quick-action="toggle-autocontrast"]');
    if (contrastBtn) contrastBtn.classList.toggle('active', Boolean(autoContrast));

    const fixedBtn = bar.querySelector('[data-quick-action="toggle-fixed-width"]');
    if (fixedBtn) {
      fixedBtn.classList.toggle('active', Boolean(fixedStrokeWidth));
      fixedBtn.title = fixedStrokeWidth
        ? 'Stroke Width: Scales on Resize'
        : 'Stroke Width: Fixed (No Scale)';
    }
  }

  openMenuFromQuickbar() {
    const active = this.boardManager?.canvas?.getActiveObject();
    if (!active) return;
    const rect = this.quickbarEl ? this.quickbarEl.getBoundingClientRect() : null;
    const x = rect ? rect.left - 266 : Math.max(12, window.innerWidth / 2 - 128);
    const y = rect ? rect.top : 90;
    this.open(active, x, y);
    this.togglePalette(true);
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

    this.syncQuickbarState();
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