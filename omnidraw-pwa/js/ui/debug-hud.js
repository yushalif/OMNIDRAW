/**
 * OmniBoard Phase 1 — Top-Left QA Telemetry HUD (`js/ui/debug-hud.js`)
 * Displays real-time FPS, Active Tool, Zoom/Pan, Elastic World Bounds, Page & Object count,
 * Undo/Redo depth, Selected Object custom properties, 300ms Hold Menu status, and one-click
 * "Copy State / Error JSON" & "Test Error Trap" buttons.
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';

export class DebugHudUI {
  constructor() {
    this.hudEl = document.getElementById('qa-debug-hud');
    this.hudBodyEl = document.getElementById('hud-body');
    this.btnMinimizeEl = document.getElementById('btn-minimize-hud');
    this.btnToggleHudTopEl = document.getElementById('btn-toggle-qa-hud');

    this.fpsEl = document.getElementById('hud-fps');
    this.toolEl = document.getElementById('hud-tool');
    this.zoomPanEl = document.getElementById('hud-zoom-pan');
    this.worldBoundsEl = document.getElementById('hud-world-bounds');
    this.pageObjectsEl = document.getElementById('hud-page-objects');
    this.historyEl = document.getElementById('hud-history');
    this.selectionEl = document.getElementById('hud-selection');
    this.holdStatusEl = document.getElementById('hud-hold-status');

    this.btnCopyStateEl = document.getElementById('btn-hud-copy-state');
    this.btnTestErrorEl = document.getElementById('btn-hud-test-error');

    this.isCollapsed = false;
    this.frameCount = 0;
    this.lastFpsCheck = performance.now();

    this.init();
  }

  init() {
    this.btnMinimizeEl.addEventListener('click', () => {
      this.isCollapsed = !this.isCollapsed;
      this.hudBodyEl.classList.toggle('hidden', this.isCollapsed);
      this.btnMinimizeEl.textContent = this.isCollapsed ? '+' : '−';
    });

    this.btnToggleHudTopEl.addEventListener('click', () => {
      this.hudEl.classList.toggle('hidden');
    });

    this.btnCopyStateEl.addEventListener('click', () => {
      this.copyDiagnosticReportToClipboard();
    });

    this.btnTestErrorEl.addEventListener('click', () => {
      // Deliberately throw an unhandled error inside a timer so window.onerror catches and displays it
      setTimeout(() => {
        throw new Error(
          '[QA Telemetry Test] Simulated runtime exception to verify the Visual Error Toast Banner!'
        );
      }, 10);
    });

    store.subscribe('state:changed', () => this.renderMetrics());
    store.subscribe('viewport:changed', () => this.renderMetrics());
    store.subscribe('history:changed', () => this.renderMetrics());
    store.subscribe('hold:changed', () => this.renderMetrics());

    this.startFpsLoop();
    this.renderMetrics();
  }

  startFpsLoop() {
    const tick = (now) => {
      this.frameCount++;
      if (now - this.lastFpsCheck >= 1000) {
        const fps = Math.min(144, Math.round((this.frameCount * 1000) / (now - this.lastFpsCheck)));
        store.getState().fps = fps;
        if (this.fpsEl) {
          this.fpsEl.textContent = `${fps} FPS`;
        }
        this.frameCount = 0;
        this.lastFpsCheck = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  renderMetrics() {
    const s = store.getState();
    const activePage = store.getActivePage();
    const historyCounts = activePage ? historyManager.getStackCounts(activePage.id) : { undo: 0, redo: 0 };

    this.toolEl.textContent = `${s.activeTool} (${s.theme})`;
    this.zoomPanEl.textContent = `${Math.round(s.zoom * 100)}% (${s.pan.x}, ${s.pan.y})`;

    const ww = s.worldBounds.maxX - s.worldBounds.minX;
    const wh = s.worldBounds.maxY - s.worldBounds.minY;
    this.worldBoundsEl.textContent = `${ww}×${wh}px`;

    this.pageObjectsEl.textContent = `P${s.activePageIndex + 1}/${s.pages.length} (${s.objectCount} objs)`;
    this.historyEl.textContent = `U:${historyCounts.undo} / R:${historyCounts.redo}`;

    if (s.selectedObjectInfo) {
      const info = s.selectedObjectInfo;
      const flags = [
        info.omniLocked ? '🔒LOCKED' : '🔓open',
        info.infiniteCloner ? '∞CLONER' : '',
        info.autoContrast ? '◑AUTO' : ''
      ].filter(Boolean).join(' ');
      this.selectionEl.textContent = `${info.omniType} [${flags}]`;
    } else {
      this.selectionEl.textContent = 'None (Click or Hold 300ms on shape)';
    }

    this.holdStatusEl.textContent = s.holdStatus;
  }

  async copyDiagnosticReportToClipboard() {
    const s = store.getState();
    const activePage = store.getActivePage();
    const report = {
      timestamp: new Date().toISOString(),
      app: 'OmniBoard PWA — Phase 1',
      activeTool: s.activeTool,
      theme: s.theme,
      grid: s.grid,
      gridSize: s.gridSize,
      zoom: Number(s.zoom.toFixed(3)),
      pan: s.pan,
      worldBounds: s.worldBounds,
      activePageIndex: s.activePageIndex,
      totalPages: s.pages.length,
      objectCount: s.objectCount,
      history: activePage ? historyManager.getStackCounts(activePage.id) : null,
      selectedObject: s.selectedObjectInfo,
      recentErrors: s.errors
    };

    const jsonString = JSON.stringify(report, null, 2);
    try {
      await navigator.clipboard.writeText(jsonString);
      store.emit('toast:show', '📋 Copied QA Telemetry & Error Report JSON to clipboard!');
    } catch (_) {
      window.prompt('Copy QA Telemetry Report JSON:', jsonString);
    }
  }
}