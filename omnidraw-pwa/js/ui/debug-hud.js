/**
 * OmniBoard PWA — Top-Left 2-Column QA Telemetry HUD (js/ui/debug-hud.js)
 * Matches Screenshot 1:
 *  - 2-Column Card Grid: FPS/RENDER, ACTIVE TOOL, ZOOM/PAN, ELASTIC WORLD, PAGE/OBJECTS, UNDO/REDO (MAX 100)
 *  - Wide Cards: SELECTED OBJECT PROPS, 400MS HOLD MENU STATUS
 *  - Action Buttons: "📋 Copy State / Error JSON" & "⚡ Test Error Trap"
 * Allowed imports: state.js, history.js
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';

export class DebugHud {
  constructor(hudEl, onToast, onTriggerTestError) {
    this.hudEl = hudEl;
    this.onToast = onToast;
    this.onTriggerTestError = onTriggerTestError;

    this.fpsEl = document.getElementById('hud-fps');
    this.toolEl = document.getElementById('hud-tool');
    this.viewportEl = document.getElementById('hud-viewport');
    this.worldEl = document.getElementById('hud-world');
    this.objectsEl = document.getElementById('hud-objects');
    this.undoRedoEl = document.getElementById('hud-undo-redo');
    this.selectionEl = document.getElementById('hud-selection');
    this.holdStatusEl = document.getElementById('hud-hold-status');

    this.copyBtn = document.getElementById('btn-hud-copy');
    this.testErrorBtn = document.getElementById('btn-hud-test-error');
    this.minimizeBtn = document.getElementById('btn-hud-minimize');

    this.frameCount = 0;
    this.lastFpsTick = performance.now();

    this.bindEvents();
    this.startFpsLoop();
    this.render();
  }

  bindEvents() {
    if (this.copyBtn) {
      this.copyBtn.addEventListener('click', () => {
        this.copyTelemetryToClipboard();
      });
    }

    if (this.testErrorBtn) {
      this.testErrorBtn.addEventListener('click', () => {
        if (typeof this.onTriggerTestError === 'function') {
          this.onTriggerTestError();
        }
      });
    }

    if (this.minimizeBtn) {
      this.minimizeBtn.addEventListener('click', () => {
        store.setState({ hudVisible: false }, 'hud:visibility');
      });
    }

    store.on('state:changed', () => this.render());
    store.on('hud:visibility', (state) => {
      this.hudEl.classList.toggle('hidden', !state.hudVisible);
      const topBtn = document.getElementById('btn-toggle-hud');
      if (topBtn) topBtn.classList.toggle('active', state.hudVisible);
    });
  }

  startFpsLoop() {
    const tick = (now) => {
      this.frameCount += 1;
      const elapsed = now - this.lastFpsTick;
      if (elapsed >= 500) {
        const fps = Math.min(120, Math.round((this.frameCount * 1000) / elapsed));
        this.frameCount = 0;
        this.lastFpsTick = now;
        if (this.fpsEl) {
          this.fpsEl.textContent = `${fps} FPS`;
        }
        store.state.fps = fps;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  render() {
    const state = store.getState();
    if (!state.hudVisible) return;

    if (this.toolEl) {
      const toolLabel = state.isSpacePanning
        ? `pan (${state.theme})`
        : `${state.activeTool} (${state.theme})`;
      this.toolEl.textContent = toolLabel;
    }

    if (this.viewportEl) {
      const zoomPct = Math.round((state.zoom || 1) * 100);
      this.viewportEl.textContent = `${zoomPct}% (${state.panX}, ${state.panY})`;
    }

    if (this.worldEl) {
      const w = state.worldBounds.maxX - state.worldBounds.minX;
      const h = state.worldBounds.maxY - state.worldBounds.minY;
      this.worldEl.textContent = `${w}x${h}px`;
    }

    if (this.objectsEl) {
      const pCur = state.currentPageIndex + 1;
      const pTot = state.pages.length;
      this.objectsEl.textContent = `P${pCur}/${pTot} (${state.objectCount} objs)`;
    }

    if (this.undoRedoEl) {
      const counts = historyManager.getStackCounts();
      this.undoRedoEl.textContent = `U:${counts.undo} / R:${counts.redo}`;
    }

    if (this.selectionEl) {
      this.selectionEl.textContent = state.selectedSummary || 'None';
    }

    if (this.holdStatusEl) {
      this.holdStatusEl.textContent =
        state.holdMenuStatus || 'Idle (Hold object 400ms or Right-Click)';
    }
  }

  buildDiagnosticReport(extraError = null) {
    const state = store.getState();
    const counts = historyManager.getStackCounts();
    return {
      app: 'OmniBoard PWA',
      phase: 'Phase 1 + Phase 2 (Steps 2.1–2.3) + Phase 3',
      timestamp: new Date().toISOString(),
      theme: state.theme,
      grid: state.grid,
      gridSize: state.gridSize,
      activeTool: state.activeTool,
      penBrushType: state.penBrushType,
      eraserMode: state.eraserMode,
      shapeType: state.shapeType,
      usePressure: state.usePressure,
      viewport: {
        zoom: Number(state.zoom.toFixed(3)),
        panX: state.panX,
        panY: state.panY,
        worldBounds: state.worldBounds
      },
      pages: {
        total: state.pages.length,
        currentPageIndex: state.currentPageIndex
      },
      objects: {
        count: state.objectCount,
        selectedCount: state.selectedCount,
        selectedSummary: state.selectedSummary,
        selectedFlags: state.selectedFlags,
        undoSteps: counts.undo,
        redoSteps: counts.redo
      },
      dock: {
        locked: state.dockLocked,
        hidden: state.dockHidden,
        x: state.dockX,
        y: state.dockY
      },
      error: extraError || state.lastErrorReport || null
    };
  }

  copyTelemetryToClipboard(customPayload = null) {
    const payload = customPayload || this.buildDiagnosticReport();
    const jsonText = JSON.stringify(payload, null, 2);

    const fallbackCopy = (text) => {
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
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(jsonText).catch(() => fallbackCopy(jsonText));
    } else {
      fallbackCopy(jsonText);
    }

    if (this.onToast) {
      this.onToast('📋 QA State / Error JSON copied to clipboard!');
    }
  }
}

export default DebugHud;
