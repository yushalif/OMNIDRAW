/**
 * OmniBoard Phase 2 — Per-Page Undo/Redo History Engine (`js/core/history.js`)
 * Maintains 100 isolated undo/redo steps per page ID and automatically strips transient
 * objects (`disappearingInk === true`) so temporary laser ink never pollutes history.
 */

import { CUSTOM_FABRIC_PROPS, hydrateCustomObjectBehaviors } from '../canvas/custom-objects.js';
import { store } from './state.js';

const MAX_HISTORY_STEPS = 100;

class HistoryManager {
  constructor() {
    this.pageStacks = new Map();
    this.isRestoring = false;
  }

  /**
   * Serializes the Fabric canvas while excluding any `disappearingInk` objects.
   */
  serializeCanvasClean(canvas) {
    const rawJson = canvas.toJSON(CUSTOM_FABRIC_PROPS);
    if (Array.isArray(rawJson.objects)) {
      rawJson.objects = rawJson.objects.filter(
        (obj) => !obj.disappearingInk && !obj.excludeFromExport
      );
    }
    return JSON.stringify(rawJson);
  }

  ensurePageStack(pageId, canvas) {
    if (!this.pageStacks.has(pageId)) {
      const initialSnapshot = canvas
        ? this.serializeCanvasClean(canvas)
        : JSON.stringify({ version: '5.3.0', objects: [] });
      this.pageStacks.set(pageId, {
        undoStack: [],
        redoStack: [],
        currentSnapshot: initialSnapshot
      });
    }
    return this.pageStacks.get(pageId);
  }

  initPage(pageId, canvas) {
    const snapshot = this.serializeCanvasClean(canvas);
    this.pageStacks.set(pageId, {
      undoStack: [],
      redoStack: [],
      currentSnapshot: snapshot
    });
    this.emitHistoryUpdate(pageId);
  }

  recordState(pageId, canvas) {
    if (this.isRestoring || !pageId || !canvas) return;
    const stack = this.ensurePageStack(pageId, canvas);
    const nextSnapshot = this.serializeCanvasClean(canvas);

    if (nextSnapshot === stack.currentSnapshot) {
      return;
    }

    stack.undoStack.push(stack.currentSnapshot);
    if (stack.undoStack.length > MAX_HISTORY_STEPS) {
      stack.undoStack.shift();
    }
    stack.currentSnapshot = nextSnapshot;
    stack.redoStack = [];

    this.emitHistoryUpdate(pageId);
  }

  canUndo(pageId) {
    const stack = this.pageStacks.get(pageId);
    return Boolean(stack && stack.undoStack.length > 0);
  }

  canRedo(pageId) {
    const stack = this.pageStacks.get(pageId);
    return Boolean(stack && stack.redoStack.length > 0);
  }

  getStackCounts(pageId) {
    const stack = this.pageStacks.get(pageId);
    if (!stack) return { undo: 0, redo: 0 };
    return {
      undo: stack.undoStack.length,
      redo: stack.redoStack.length
    };
  }

  undo(pageId, canvas, onComplete) {
    if (!this.canUndo(pageId) || this.isRestoring) return;
    const stack = this.pageStacks.get(pageId);
    const previousSnapshot = stack.undoStack.pop();
    stack.redoStack.push(stack.currentSnapshot);
    stack.currentSnapshot = previousSnapshot;

    this.restoreSnapshotToCanvas(pageId, canvas, previousSnapshot, onComplete);
  }

  redo(pageId, canvas, onComplete) {
    if (!this.canRedo(pageId) || this.isRestoring) return;
    const stack = this.pageStacks.get(pageId);
    const nextSnapshot = stack.redoStack.pop();
    stack.undoStack.push(stack.currentSnapshot);
    stack.currentSnapshot = nextSnapshot;

    this.restoreSnapshotToCanvas(pageId, canvas, nextSnapshot, onComplete);
  }

  restoreSnapshotToCanvas(pageId, canvas, snapshotString, onComplete) {
    this.isRestoring = true;
    const isDarkTheme = store.getThemeConfig().isDark;

    canvas.loadFromJSON(snapshotString, () => {
      canvas.getObjects().forEach((obj) => {
        hydrateCustomObjectBehaviors(obj, isDarkTheme);
      });
      canvas.discardActiveObject();
      canvas.renderAll();
      this.isRestoring = false;
      this.emitHistoryUpdate(pageId);
      if (typeof onComplete === 'function') {
        onComplete();
      }
    });
  }

  clonePageHistory(sourcePageId, targetPageId, currentSnapshot) {
    const source = this.pageStacks.get(sourcePageId);
    this.pageStacks.set(targetPageId, {
      undoStack: source ? [...source.undoStack] : [],
      redoStack: [],
      currentSnapshot:
        currentSnapshot ||
        (source ? source.currentSnapshot : JSON.stringify({ version: '5.3.0', objects: [] }))
    });
  }

  deletePageHistory(pageId) {
    this.pageStacks.delete(pageId);
  }

  emitHistoryUpdate(pageId) {
    const counts = this.getStackCounts(pageId);
    store.emit('history:changed', {
      pageId,
      canUndo: this.canUndo(pageId),
      canRedo: this.canRedo(pageId),
      ...counts
    });
  }
}

export const historyManager = new HistoryManager();