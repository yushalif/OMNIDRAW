/**
 * OmniBoard PWA — Note 3 Press-and-Hold (400ms) & Right-Click Floating Context Menu (js/ui/context-menu.js)
 * Includes Fixed / Scale Stroke Width toggle per object (`toggle-fixed-width`).
 * Allowed imports: state.js
 */

import { store } from '../core/state.js';
import { VECTOR_ICONS } from './vector-icons.js';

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

    this.bindEvents();
  }

  bindEvents() {
    this.menuEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      this.executeAction(action);
    });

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

  executeAction(action) {
    switch (action) {
      case 'toggle-lock':
        this.boardManager.toggleLockActive();
        this.syncButtonStates();
        break;
      case 'clone':
        this.boardManager.cloneActiveSelection();
        this.hide();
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