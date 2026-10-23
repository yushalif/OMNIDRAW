/**
 * OmniBoard Phase 2 — Application Entry Point & Global Visual Error Trap (`js/main.js`)
 * 1. Installs global `window.onerror` and `window.onunhandledrejection` visual error banner.
 * 2. Bootstraps BoardManager, ToolbarUI, ContextMenuUI, MinimapUI, and DebugHudUI.
 * 3. Binds keyboard shortcuts including:
 *    - `P`: Switches to Pen tool, or cycles through the 3 Brush Types (Ballpoint -> Brush Pen -> Calligraphy) when pressed repeatedly!
 *    - `V` (Select), `H` (Pan), `M` (Highlighter), `L` (Laser), `E` (Eraser), Spacebar Pan pause/resume, 100-step Undo/Redo.
 */

import { store, PEN_BRUSH_TYPES } from './core/state.js';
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

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space' && !boardManager.isSpacePressed) {
        boardManager.setSpacePanning(true);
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

      const key = e.key.toLowerCase();
      if (key === 'v') {
        store.setTool('select');
      } else if (key === 'h') {
        store.setTool('pan');
      } else if (key === 'p' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // Press 'P' to select Pen, or press 'P' repeatedly to cycle through the 3 Brush Types!
        if (store.getState().activeTool !== 'pen') {
          store.setTool('pen');
          const b =
            PEN_BRUSH_TYPES.find((item) => item.id === store.getState().inkSettings.penBrushType) ||
            PEN_BRUSH_TYPES[1];
          store.emit('toast:show', `${b.icon} Pen Active: ${b.label} (Press P again to cycle brushes)`);
        } else {
          const nextBrush = store.cyclePenBrushType();
          store.emit('toast:show', `${nextBrush.icon} Cycled Brush: ${nextBrush.label}`);
        }
      } else if (key === 'm') {
        store.setTool('highlighter');
      } else if (key === 'l') {
        store.setTool('laser');
      } else if (key === 'e') {
        store.setTool('eraser');
      } else if (e.key === 'Escape') {
        contextMenuUI.closeMenu();
        store.setTool('select');
        boardManager.canvas.discardActiveObject();
        boardManager.canvas.renderAll();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        boardManager.setSpacePanning(false);
      }
    });

    window.__OMNIBOARD__ = {
      store,
      boardManager,
      toolbarUI,
      contextMenuUI,
      minimapUI,
      debugHudUI
    };

    if (
      'serviceWorker' in navigator &&
      (location.protocol === 'https:' ||
        location.hostname === 'localhost' ||
        location.hostname === '127.0.0.1')
    ) {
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