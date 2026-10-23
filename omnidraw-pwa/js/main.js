/**
 * OmniBoard Phase 1 — Application Entry Point & Global Visual Error Trap (`js/main.js`)
 * 1. Immediately installs global `window.onerror` and `window.onunhandledrejection` handlers
 *    that display a floating red error toast banner with a one-click "Copy Error Report for AI" button.
 * 2. Bootstraps BoardManager, ContextMenuUI, MinimapUI, DebugHudUI, ToolbarUI, keyboard shortcuts,
 *    and Service Worker registration.
 */

import { store } from './core/state.js';
import { BoardManager } from './canvas/board-manager.js';
import { ContextMenuUI } from './ui/context-menu.js';
import { MinimapUI } from './ui/minimap.js';
import { DebugHudUI } from './ui/debug-hud.js';
import { ToolbarUI } from './ui/toolbar.js';

/* ==========================================================================
   1. GLOBAL VISUAL ERROR CATCHING TRAP (NO DEVTOOLS REQUIRED)
   ========================================================================== */
const errorBannerEl = document.getElementById('global-error-banner');
const errorSummaryEl = document.getElementById('error-toast-summary');
const errorStackEl = document.getElementById('error-toast-stack');
const btnCopyErrorEl = document.getElementById('btn-copy-error-report');
const btnDismissErrorEl = document.getElementById('btn-dismiss-error');

let latestErrorPayload = null;

function displayVisualErrorBanner(summary, stackTrace, sourceInfo = '') {
  const errorRecord = {
    timestamp: new Date().toISOString(),
    summary: String(summary),
    source: sourceInfo,
    stack: String(stackTrace || summary),
    appState: {
      activeTool: store.getState().activeTool,
      theme: store.getState().theme,
      grid: store.getState().grid,
      zoom: store.getState().zoom,
      activePageIndex: store.getState().activePageIndex,
      objectCount: store.getState().objectCount
    }
  };

  latestErrorPayload = errorRecord;
  store.logRuntimeError(errorRecord);

  if (errorSummaryEl && errorStackEl && errorBannerEl) {
    errorSummaryEl.textContent = errorRecord.summary;
    errorStackEl.textContent = `${errorRecord.stack}\n\n[Source]: ${errorRecord.source || 'runtime'}`;
    errorBannerEl.classList.remove('hidden');
  }
}

window.onerror = function (message, source, lineno, colno, errorObj) {
  const stack = errorObj && errorObj.stack ? errorObj.stack : `${message} at ${source}:${lineno}:${colno}`;
  displayVisualErrorBanner(message, stack, `${source}:${lineno}:${colno}`);
  return false;
};

window.onunhandledrejection = function (event) {
  const reason = event.reason;
  const summary = reason instanceof Error ? reason.message : String(reason);
  const stack = reason instanceof Error && reason.stack ? reason.stack : summary;
  displayVisualErrorBanner(`Unhandled Promise Rejection: ${summary}`, stack, 'Promise');
};

if (btnDismissErrorEl) {
  btnDismissErrorEl.addEventListener('click', () => {
    errorBannerEl.classList.add('hidden');
  });
}

if (btnCopyErrorEl) {
  btnCopyErrorEl.addEventListener('click', async () => {
    const reportText = JSON.stringify(latestErrorPayload || { errors: store.getState().errors }, null, 2);
    try {
      await navigator.clipboard.writeText(reportText);
      btnCopyErrorEl.textContent = '✅ Copied Error Report!';
      setTimeout(() => {
        btnCopyErrorEl.textContent = '📋 Copy Error Report for AI';
      }, 1800);
    } catch (_) {
      window.prompt('Copy Error Report for AI:', reportText);
    }
  });
}

/* ==========================================================================
   2. NON-ERROR STATUS TOAST HELPER
   ========================================================================== */
const statusToastEl = document.getElementById('status-toast');
let toastTimeout = null;

store.subscribe('toast:show', (message) => {
  if (!statusToastEl) return;
  statusToastEl.textContent = message;
  statusToastEl.classList.remove('hidden');
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    statusToastEl.classList.add('hidden');
  }, 2400);
});

/* ==========================================================================
   3. APPLICATION BOOTSTRAP & KEYBOARD SHORTCUTS
   ========================================================================== */
function bootstrapOmniBoard() {
  try {
    const boardManager = new BoardManager({
      stageEl: document.getElementById('canvas-stage'),
      gridCanvasEl: document.getElementById('grid-background-canvas'),
      fabricCanvasEl: document.getElementById('omniboard-fabric-canvas'),
      holdIndicatorEl: document.getElementById('hold-radial-indicator'),
      holdRingProgressEl: document.getElementById('hold-ring-progress')
    });

    const toolbarUI = new ToolbarUI(boardManager);
    const contextMenuUI = new ContextMenuUI(boardManager);
    const minimapUI = new MinimapUI(boardManager);
    const debugHudUI = new DebugHudUI();

    // Global Keyboard Shortcuts (Undo, Redo, Delete, Duplicate, Spacebar Pan, Tool Switching)
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space' && !boardManager.isSpacePressed) {
        boardManager.isSpacePressed = true;
        boardManager.canvas.defaultCursor = 'grab';
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          toolbarUI.triggerRedo();
        } else {
          toolbarUI.triggerUndo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        toolbarUI.triggerRedo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        boardManager.executeContextMenuAction('clone');
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        const active = boardManager.canvas.getActiveObject();
        if (active && !active.isEditing) {
          e.preventDefault();
          boardManager.executeContextMenuAction('delete');
          contextMenuUI.closeMenu();
        }
        return;
      }

      if (e.key.toLowerCase() === 'v') {
        store.setTool('select');
      } else if (e.key.toLowerCase() === 'h') {
        store.setTool('pan');
      } else if (e.key === 'Escape') {
        contextMenuUI.closeMenu();
        boardManager.canvas.discardActiveObject();
        boardManager.canvas.requestRenderAll();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        boardManager.isSpacePressed = false;
        boardManager.canvas.defaultCursor =
          store.getState().activeTool === 'pan' ? 'grab' : 'default';
      }
    });

    // Expose diagnostic reference on window for quick inspection if needed
    window.__OMNIBOARD__ = {
      store,
      boardManager,
      toolbarUI,
      contextMenuUI,
      minimapUI,
      debugHudUI
    };

    // Register Offline PWA Service Worker
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('[OmniBoard SW] Service worker registration skipped:', err.message);
      });
    }
  } catch (err) {
    displayVisualErrorBanner(err.message || 'Bootstrap Failure', err.stack, 'main.js:bootstrapOmniBoard');
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapOmniBoard);
} else {
  bootstrapOmniBoard();
}