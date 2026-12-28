/**
 * OmniBoard PWA — Main Bootstrap, Global Visual QA Error Trap, Plugin Registry & Keyboard Shortcuts (js/main.js)
 * Allowed imports: All core/, canvas/, inking/, ui/, features/ modules
 */
import { store } from './core/state.js';
import { historyManager } from './core/history.js';
import * as utils from './core/utils.js';
import { BoardManager } from './canvas/board-manager.js?v=3.1.63';
import { ToolbarController } from './ui/toolbar.js?v=3.1.67';
import { ContextMenu } from './ui/context-menu.js?v=3.1.60';
import { MinimapRadar } from './ui/minimap.js';
import { DebugHud } from './ui/debug-hud.js';


let debugHudInstance = null;
let toastTimer = null;
let triggerSyntheticErrorTrap = null;

export function showStatusToast(message, durationMs = 2200) {
  const toastEl = document.getElementById('status-toast');
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.add('hidden');
  }, durationMs);
}

function installVisualQAErrorTrap() {
  const bannerEl = document.getElementById('qa-error-banner');
  const detailsEl = document.getElementById('qa-error-details');
  const copyBtn = document.getElementById('btn-copy-error-report');
  const dismissBtn = document.getElementById('btn-dismiss-error-banner');

  const displayErrorTrap = (title, errorObj, extraMeta = {}) => {
    const stack =
      errorObj && errorObj.stack
        ? errorObj.stack
        : typeof errorObj === 'string'
        ? errorObj
        : JSON.stringify(errorObj, null, 2);

    const errorPayload = {
      title,
      message: errorObj?.message || String(errorObj),
      stack,
      meta: extraMeta,
      timestamp: new Date().toISOString(),
      stateSnapshot: store.getState()
    };

    store.setState({ lastErrorReport: errorPayload }, 'qa:error');

    if (bannerEl && detailsEl) {
      detailsEl.textContent = `[${errorPayload.timestamp}] ${title}\n${errorPayload.message}\n\nStack Trace:\n${stack}`;
      bannerEl.classList.remove('hidden');
    }
  };

  triggerSyntheticErrorTrap = () => {
    displayErrorTrap(
      'QA Test Error Trap Verification (Triggered via Test Error Trap button)',
      new Error('Simulated QA Diagnostic Exception — Visual Error Catcher is active and operational.'),
      { source: 'js/ui/debug-hud.js', testVerification: true }
    );
  };

  window.onerror = function (message, source, lineno, colno, error) {
    displayErrorTrap(
      'Uncaught Runtime Error (window.onerror)',
      error || new Error(String(message)),
      { source, lineno, colno }
    );
    return false;
  };

  window.onunhandledrejection = function (event) {
    displayErrorTrap(
      'Unhandled Promise Rejection (window.onunhandledrejection)',
      event.reason || new Error('Unhandled rejection')
    );
  };

  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const report = debugHudInstance
        ? debugHudInstance.buildDiagnosticReport(store.getState().lastErrorReport)
        : {
            error: store.getState().lastErrorReport,
            state: store.getState()
          };
      const text = JSON.stringify(report, null, 2);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
        } catch (_) {
          // Ignore
        }
        document.body.removeChild(ta);
      }
      copyBtn.textContent = 'Error Report Copied!';
      setTimeout(() => {
        copyBtn.textContent = 'Copy Error Report for AI';
      }, 2000);
    });
  }

  if (dismissBtn && bannerEl) {
    dismissBtn.addEventListener('click', () => {
      bannerEl.classList.add('hidden');
    });
  }
}

function registerKeyboardShortcuts(boardManager, toolbar, contextMenu) {
  // Hold-to-laser: pressing and holding L while the Pen is active borrows
  // the Laser temporarily; releasing L (or leaving the window) restores Pen.
  let laserHoldActive = false;
  let toolBeforeLaserHold = null;
  const releaseLaserHold = () => {
    if (!laserHoldActive) return;
    laserHoldActive = false;
    const restore = toolBeforeLaserHold || 'pen';
    toolBeforeLaserHold = null;
    if (store.getState().activeTool === 'laser') {
      store.setState({ activeTool: restore }, 'tool:changed');
    }
  };

  window.addEventListener('keydown', (e) => {
    const mathModal = document.getElementById('latex-math-modal');
    const mathStage = document.getElementById('msword-editor-stage');
    const chemModal = document.getElementById('chem-equation-modal');
    const eqPadModal = document.getElementById('equation-pad-modal');
    const isEquationStudioOpen = Boolean(
      (mathModal && !mathModal.classList.contains('hidden')) ||
        (mathStage && !mathStage.classList.contains('hidden')) ||
        (chemModal && !chemModal.classList.contains('hidden')) ||
        (eqPadModal && !eqPadModal.classList.contains('hidden'))
    );
    if (isEquationStudioOpen) {
      return;
    }

    const ctrlOrMeta = e.ctrlKey || e.metaKey;
    if (ctrlOrMeta && e.key.toLowerCase() === 's') {
      e.preventDefault();
      e.stopPropagation();
      const activeObj = boardManager.canvas.getActiveObject();
      if (activeObj && activeObj.isEditing) {
        activeObj.exitEditing();
        boardManager.canvas.requestRenderAll();
      }
      boardManager.manualSaveNow();
      return;
    }

    const activeCanvasObj = boardManager.canvas.getActiveObject();
    const isEditingText = Boolean(activeCanvasObj && activeCanvasObj.isEditing);
    const tag = (e.target && e.target.tagName) || '';
    const isFormInput =
      tag === 'INPUT' ||
      tag === 'SELECT' ||
      tag === 'TEXTAREA' ||
      tag === 'MATH-FIELD' ||
      Boolean(e.target && e.target.isContentEditable);

    if (isEditingText || isFormInput) {
      if (e.key === 'Escape' && isEditingText) {
        activeCanvasObj.exitEditing();
        boardManager.canvas.requestRenderAll();
      }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      const state = store.getState();
      if (!state.isSpacePanning) {
        store.setState(
          {
            isSpacePanning: true,
            previousToolBeforePan: state.activeTool
          },
          'tool:changed'
        );
      }
      return;
    }

    if ((e.altKey || (e.shiftKey && !e.ctrlKey && !e.metaKey)) && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      boardManager.addNewPage();
      showStatusToast('Created New Page');
      return;
    }

    if (ctrlOrMeta) {
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        e.stopPropagation();
        boardManager.manualSaveNow();
        return;
      }
      if (key === 'i' && e.shiftKey) {
        e.preventDefault();
        boardManager.toggleInvertActiveOrPageSlides();
        return;
      }
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        historyManager.undo(() => boardManager.scheduleThumbnailUpdate());
        return;
      }
      if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        historyManager.redo(() => boardManager.scheduleThumbnailUpdate());
        return;
      }
      if (key === 'c' && !e.shiftKey) {
        if (boardManager.copyActiveSelection()) {
          e.preventDefault();
        }
        return;
      }
      if (key === 'v' && !e.shiftKey) {
        // Do NOT call e.preventDefault() here so the browser always fires the native 'paste' event
        // (allowing external clipboard images to override internal copied strokes).
        boardManager.__pasteEventFired = false;
        window.setTimeout(() => {
          if (
            !boardManager.__pasteEventFired &&
            boardManager.clipboardSerialized &&
            boardManager.clipboardSerialized.length > 0
          ) {
            boardManager.pasteClipboardSelection();
          }
        }, 50);
        return;
      }
      if (key === 'g') {
        e.preventDefault();
        if (e.shiftKey) {
          boardManager.ungroupActiveSelection();
        } else {
          const active = boardManager.canvas.getActiveObject();
          if (active && active.type === 'group' && active.omniType === 'user-group') {
            boardManager.ungroupActiveSelection();
          } else {
            boardManager.groupActiveSelection();
          }
        }
        return;
      }
      if (key === 'n') {
        e.preventDefault();
        boardManager.addNewPage();
        showStatusToast('Created New Page (Ctrl+N)');
        return;
      }
      if (key === 'd') {
        e.preventDefault();
        boardManager.cloneActiveSelection();
        return;
      }
      if (key === '0') {
        e.preventDefault();
        boardManager.setZoomLevel(1.0);
        return;
      }
      if (key === '=' || key === '+') {
        e.preventDefault();
        boardManager.setZoomLevel(boardManager.canvas.getZoom() * 1.2);
        return;
      }
      if (key === '-') {
        e.preventDefault();
        boardManager.setZoomLevel(boardManager.canvas.getZoom() / 1.2);
        return;
      }
      return;
    }

    if (e.altKey) return;

    switch (e.key.toLowerCase()) {
      case 'v':
        e.preventDefault();
        store.setState({ activeTool: 'select' }, 'tool:changed');
        break;
      case 'h':
        e.preventDefault();
        store.setState({ activeTool: 'pan' }, 'tool:changed');
        break;
      case 'z':
        e.preventDefault();
        if (e.shiftKey) {
          if (!boardManager.isShiftZHeld) {
            boardManager.isShiftZHeld = true;
            showStatusToast('Shift+Z Active: Click & drag DOWN on blank canvas to Zoom In, UP to Zoom Out');
          }
          break;
        }
        store.setState({ activeTool: 'zoom' }, 'tool:changed');
        showStatusToast('Switched to Zoom / Magnifier Tool (Z — Click, Alt+Click, or Drag Box)');
        break;
      case 'p':
        e.preventDefault();
        store.setState({ activeTool: 'pen' }, 'tool:changed');
        break;
      case 'm':
        e.preventDefault();
        store.setState({ activeTool: 'highlighter' }, 'tool:changed');
        break;
      case 'l': {
        e.preventDefault();
        const currentTool = store.getState().activeTool;
        if (laserHoldActive) {
          // Ignore auto-repeat while the temporary hold-to-laser is active.
        } else if (currentTool === 'pen') {
          laserHoldActive = true;
          toolBeforeLaserHold = 'pen';
          store.setState({ activeTool: 'laser' }, 'tool:changed');
        } else {
          store.setState({ activeTool: 'laser' }, 'tool:changed');
          if (!e.repeat) showStatusToast('Switched to Disappearing Blinking Laser Ink (L)');
        }
        break;
      }
      case 'e':
        e.preventDefault();
        store.setState({ activeTool: 'eraser' }, 'tool:changed');
        break;
      case 'a':
        e.preventDefault();
        store.setState({ activeTool: 'arrows' }, 'tool:changed');
        showStatusToast('Switched to Lines & Arrows Tool (A)');
        break;
      case 's':
        e.preventDefault();
        store.setState({ activeTool: 'shapes' }, 'tool:changed');
        showStatusToast('Switched to 2D & 3D Shapes (S)');
        break;
      case 'g':
        e.preventDefault();
        store.setState({ activeTool: 'graph' }, 'tool:changed');
        showStatusToast('Switched to Cartesian Graph & Equation Tool (G)');
        break;
      case 't':
        e.preventDefault();
        store.setState({ activeTool: 'text' }, 'tool:changed');
        showStatusToast('Switched to Rich Text Tool (T)');
        break;
      case 'b':
        e.preventDefault();
        store.setState({ activeTool: 'table' }, 'tool:changed');
        showStatusToast('Switched to Interactive Table Tool (B)');
        break;
      case 'o':
        e.preventDefault();
        toolbar.toggleDockOrientation();
        break;
      case 'f9':
        e.preventDefault();
        toolbar.togglePresentationMode();
        break;
      case 'f8':
        e.preventDefault();
        toolbar.openFootageOutput();
        break;
      case 'f7':
        e.preventDefault();
        toolbar.toggleCameraStream();
        break;
      case 'f6': {
        e.preventDefault();
        const physicsFeature = window.__OMNIBOARD__.features?.get('physics-studio');
        if (physicsFeature && typeof physicsFeature.toggle === 'function') {
          physicsFeature.toggle();
        }
        break;
      }
      case 'd':
        e.preventDefault();
        store.setState({ hudVisible: !store.getState().hudVisible }, 'hud:visibility');
        break;
      case 'r':
        e.preventDefault();
        const nextMinimap = !store.getState().minimapVisible;
        store.setState({ minimapVisible: nextMinimap }, 'minimap:visibility');
        showStatusToast(nextMinimap ? 'Radar Minimap ON (R)' : 'Radar Minimap OFF (R)');
        break;
      case 'enter':
        if (boardManager.inkEngine && boardManager.inkEngine.polygonVertices.length >= 2) {
          e.preventDefault();
          boardManager.inkEngine.finishActivePolygon(false);
        }
        break;
      case 'delete':
      case 'backspace':
        e.preventDefault();
        contextMenu.hide();
        boardManager.deleteActiveSelection();
        break;
      case 'escape':
        if (boardManager.inkEngine && boardManager.inkEngine.cancelActivePolygon()) {
          e.preventDefault();
          break;
        }
        {
          const physicsFeature = window.__OMNIBOARD__.features?.get('physics-studio');
          if (physicsFeature && typeof physicsFeature.isOpen === 'function' && physicsFeature.isOpen()) {
            physicsFeature.close();
            e.preventDefault();
            break;
          }
        }
        if (store.getState().footageMode) {
          toolbar.toggleFootageMode(false);
          break;
        }
        if (store.getState().presentationMode && !boardManager.canvas.getActiveObject()) {
          toolbar.togglePresentationMode(false);
          break;
        }
        contextMenu.hide();
        boardManager.canvas.discardActiveObject();
        boardManager.canvas.requestRenderAll();
        boardManager.updateSelectionTelemetry();
        break;
      case 'pageup':
        e.preventDefault();
        boardManager.switchToPage(store.getState().currentPageIndex - 1);
        break;
      case 'pagedown':
        e.preventDefault();
        boardManager.switchToPage(store.getState().currentPageIndex + 1);
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key && e.key.toLowerCase() === 'l') {
      releaseLaserHold();
    }
    if (e.key && e.key.toLowerCase() === 'z') {
      boardManager.isShiftZHeld = false;
      boardManager.shiftZZoomDrag = null;
    }
    if (e.key === 'Shift') {
      boardManager.isShiftZHeld = false;
      boardManager.shiftZZoomDrag = null;
    }
    if (e.code === 'Space') {
      const state = store.getState();
      if (state.isSpacePanning) {
        store.setState(
          {
            isSpacePanning: false,
            activeTool: state.previousToolBeforePan || state.activeTool,
            previousToolBeforePan: null
          },
          'tool:changed'
        );
      }
    }
  });

  window.addEventListener('blur', () => {
    boardManager.isShiftZHeld = false;
    boardManager.shiftZZoomDrag = null;
    releaseLaserHold();
  });
}

function registerServiceWorker() {
  if (
    'serviceWorker' in navigator &&
    (location.protocol === 'https:' || location.hostname === 'localhost')
  ) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('[OmniBoard PWA] Service Worker registration skipped:', err);
    });
  }
}

function runStartupIntegrityCheck(boardManager) {
  const requiredBoardMethods = [
    'openTableCellEditor',
    'closeTableCellEditor',
    'spawnDefaultCartesianGraph',
    'spawnDefaultText',
    'spawnDefaultTable'
  ];
  requiredBoardMethods.forEach((methodName) => {
    if (typeof boardManager[methodName] !== 'function') {
      throw new Error(`[Startup Integrity Check] Missing BoardManager.${methodName}()`);
    }
  });

  const requiredInkMethods = [
    'spawnCartesianGraphAt',
    'finishActivePolygon',
    'cancelActivePolygon'
  ];
  requiredInkMethods.forEach((methodName) => {
    if (typeof boardManager.inkEngine?.[methodName] !== 'function') {
      throw new Error(`[Startup Integrity Check] Missing InkEngine.${methodName}()`);
    }
  });
}

async function bootstrapOmniBoard() {
  installVisualQAErrorTrap();

  const boardCanvasEl = document.getElementById('board-canvas');
  const gridCanvasEl = document.getElementById('grid-canvas');
  const overlayCanvasEl = document.getElementById('overlay-canvas');
  const workspaceEl = document.getElementById('workspace-container');
  const contextMenuEl = document.getElementById('context-menu');
  const minimapPanelEl = document.getElementById('minimap-panel');
  const minimapCanvasEl = document.getElementById('minimap-canvas');
  const hudEl = document.getElementById('debug-hud');

  let contextMenu = null;

  const boardManager = new BoardManager({
    boardCanvasEl,
    gridCanvasEl,
    overlayCanvasEl,
    workspaceEl,
    onContextMenuRequest: (targetObj, clientX, clientY) => {
      if (contextMenu) {
        contextMenu.open(targetObj, clientX, clientY);
      }
    },
    onToast: showStatusToast
  });

  contextMenu = new ContextMenu(contextMenuEl, boardManager);
  const toolbar = new ToolbarController(boardManager, showStatusToast);
  const minimap = new MinimapRadar(minimapPanelEl, minimapCanvasEl, boardManager);
  debugHudInstance = new DebugHud(hudEl, showStatusToast, triggerSyntheticErrorTrap);

  registerKeyboardShortcuts(boardManager, toolbar, contextMenu);
  registerServiceWorker();
  runStartupIntegrityCheck(boardManager);

  const features = new Map();
  window.__OMNIBOARD__ = {
    canvas: boardManager.canvas,
    store,
    historyManager,
    utils,
    boardManager,
    toolbar,
    contextMenu,
    minimap,
    debugHud: debugHudInstance,
    showStatusToast,
    features,
    registerFeature(name, initFn) {
      if (typeof initFn === 'function') {
        const instance = initFn(window.__OMNIBOARD__);
        features.set(name, instance);
        return instance;
      }
      return null;
    },
    async loadFeaturePlugin(name, modulePath) {
      try {
        const mod = await import(modulePath);
        const initFn = mod.default || Object.values(mod).find((v) => typeof v === 'function');
        if (typeof initFn === 'function') {
          const instance = initFn(window.__OMNIBOARD__);
          features.set(name, instance);
          return instance;
        }
      } catch (err) {
        console.warn(`[OmniBoard Plugin Loader] Skipped "${name}" (${modulePath}):`, err.message || err);
      }
      return null;
    }
  };

  // Two-Stage Optimized Plugin Loading:
  // Stage 1 (Sequential): Foundational tools (1-4) and Vector UI (5) which initializes the dock & "+ More" tray.
  // Stage 2 (Concurrent): Extended feature plugins (6-19) load and mount in parallel without waterfall delays.
  const pluginRegistry = [
    ['latex-math-and-fonts', './features/latex-math-and-fonts.js?v=3.1.9'],
    ['zoom-magnifier', './features/zoom-magnifier.js?v=3.1.10'],
    ['web-youtube-embeds', './features/web-youtube-embeds.js?v=3.1.10'],
    ['pdf-import-export', './features/pdf-import-export.js?v=3.1.48'],
    ['vector-ui-and-menus', './features/vector-ui-and-menus.js?v=3.1.55'],
    ['chemical-equations', './features/chemical-equations.js?v=3.1.10'],
    ['local-media-drop', './features/local-media-drop.js?v=3.1.48'],
    ['mindmap-flowchart', './features/mindmap-flowchart.js?v=3.1.9'],
    ['sticky-notes-and-textbar', './features/sticky-notes-and-textbar.js?v=3.1.9'],
    ['model-3d-viewer', './features/model-3d-viewer.js?v=3.1.9'],
    ['geometry-tools', './features/geometry-tools.js?v=3.1.9'],
    ['shortcuts-and-touch-ux', './features/shortcuts-and-touch-ux.js?v=3.1.65'],
    ['scientific-calculator', './features/scientific-calculator.js?v=3.1.50'],
    ['palm-and-stylus-guard', './features/palm-and-stylus-guard.js?v=3.1.9'],
    ['collab-podcast-and-recovery', './features/collab-podcast-and-recovery.js?v=3.1.11'],
    ['stem-formula-vault', './features/stem-formula-vault.js?v=3.1.9'],
    ['atomic-orbital-studio', './features/atomic-orbital-studio.js?v=3.1.9'],
    ['mobile-performance', './features/mobile-performance.js?v=3.1.9'],
    ['theme-and-layout-studio', './features/theme-and-layout-studio.js?v=3.1.9'],
    ['canvas-footage-output', './features/canvas-footage-output.js?v=3.1.67'],
    ['canvas-camera-stream', './features/canvas-camera-stream.js?v=3.2.5'],
    ['physics-studio', './features/physics-studio.js?v=1.0.38']
  ];

  // Stage 1: Load base plugins 1-5 sequentially
  for (const [name, path] of pluginRegistry.slice(0, 5)) {
    await window.__OMNIBOARD__.loadFeaturePlugin(name, path);
  }

  // Stage 2: Concurrently load plugins 6-19 in parallel
  await Promise.all(
    pluginRegistry.slice(5).map(([name, path]) => window.__OMNIBOARD__.loadFeaturePlugin(name, path))
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapOmniBoard);
} else {
  bootstrapOmniBoard();
}