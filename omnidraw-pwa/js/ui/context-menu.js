/**
 * OmniBoard Phase 1 — Note 3 Press-and-Hold (400ms) Floating Object Context Menu (`js/ui/context-menu.js`)
 * Opens strictly when the user holds down on an object for 400ms or Right-Clicks (never on a normal click,
 * keeping Fabric's top rotation handle 100% unobstructed).
 */

import { store } from '../core/state.js';

export class ContextMenuUI {
  constructor(boardManager) {
    this.boardManager = boardManager;

    this.menuEl = document.getElementById('note3-context-menu');
    this.menuSubtitleEl = document.getElementById('ctx-menu-subtitle');
    this.lockIconEl = document.getElementById('ctx-lock-icon');
    this.lockLabelEl = document.getElementById('ctx-lock-label');
    this.clonerLabelEl = document.getElementById('ctx-cloner-label');
    this.clonerStateEl = document.getElementById('ctx-cloner-state');
    this.contrastStateEl = document.getElementById('ctx-contrast-state');

    this.init();
  }

  init() {
    // Wire all context menu action buttons
    this.menuEl.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.getAttribute('data-action');
        this.boardManager.executeContextMenuAction(action);

        const keepOpen =
          action === 'toggle-lock' ||
          action === 'toggle-infinite-cloner' ||
          action === 'toggle-auto-contrast' ||
          action === 'flip-h' ||
          action === 'flip-v';

        if (keepOpen) {
          const active = this.boardManager.canvas.getActiveObject();
          if (active) this.syncMenuToggleStates(active);
        } else {
          this.closeMenu();
        }
      });
    });

    store.subscribe('contextmenu:open', (payload) => {
      this.openMenu(payload);
    });

    store.subscribe('contextmenu:close', () => {
      this.closeMenu();
    });

    store.subscribe('selection:changed', (info) => {
      if (!info) {
        this.closeMenu();
      }
    });
  }

  openMenu({ target, clientX, clientY, trigger = '400ms Hold' }) {
    if (!target) return;

    this.syncMenuToggleStates(target, trigger);
    this.menuEl.classList.remove('hidden');

    const menuWidth = 266;
    const menuHeight = 360;
    const posX = Math.max(16, Math.min(window.innerWidth - menuWidth - 16, clientX + 14));
    const posY = Math.max(60, Math.min(window.innerHeight - menuHeight - 80, clientY - 20));

    this.menuEl.style.left = `${posX}px`;
    this.menuEl.style.top = `${posY}px`;
  }

  syncMenuToggleStates(target, trigger) {
    if (trigger) {
      this.menuSubtitleEl.textContent = trigger;
    }

    const isLocked = Boolean(target.omniLocked);
    this.lockIconEl.textContent = isLocked ? '🔓' : '🔒';
    this.lockLabelEl.textContent = isLocked ? 'Unlock Object' : 'Lock Object';

    const isCloner = Boolean(target.infiniteCloner);
    this.clonerLabelEl.textContent = isCloner ? 'Disable Infinite Cloner' : 'Enable Infinite Cloner';
    this.clonerStateEl.textContent = isCloner ? 'ON' : 'OFF';
    this.clonerStateEl.classList.toggle('on', isCloner);

    const isAutoContrast = target.autoContrast !== false;
    this.contrastStateEl.textContent = isAutoContrast ? 'ON' : 'OFF';
    this.contrastStateEl.classList.toggle('on', isAutoContrast);
  }

  closeMenu() {
    this.menuEl.classList.add('hidden');
  }
}