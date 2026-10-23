/**
 * OmniBoard PWA — 100-Step Per-Page Undo/Redo Stack Manager (js/core/history.js)
 * Strictly filters out `disappearingInk: true` objects so temporary laser strokes
 * never pollute Undo/Redo stacks or page thumbnails.
 * Allowed imports: custom-objects.js, state.js
 */

import { store } from './state.js';
import {
  CUSTOM_FABRIC_PROPS,
  applyObjectInteractionState,
  applyThemeContrastToCanvas
} from '../canvas/custom-objects.js';

export const MAX_HISTORY_STEPS = 100;

class HistoryManager {
  constructor() {
    this.canvas = null;
    this.stacks = new Map(); // pageId -> { undo: string[], redo: string[] }
    this.isRestoring = false;
    this.isMuted = false;
  }

  attachCanvas(canvas) {
    this.canvas = canvas;
    const currentPage = store.getCurrentPage();
    if (currentPage) {
      this.ensurePageStack(currentPage.id);
    }
  }

  ensurePageStack(pageId) {
    if (!this.stacks.has(pageId)) {
      this.stacks.set(pageId, {
        undo: [],
        redo: []
      });
    }
    return this.stacks.get(pageId);
  }

  /**
   * Serializes the active Fabric canvas while strictly excluding any `disappearingInk: true` objects.
   */
  serializeCleanCanvas() {
    if (!this.canvas) return null;
    const raw = this.canvas.toObject(CUSTOM_FABRIC_PROPS);
    if (Array.isArray(raw.objects)) {
      raw.objects = raw.objects.filter((obj) => !obj.disappearingInk);
    }
    return JSON.stringify(raw);
  }

  /**
   * Initializes a page's baseline state if its undo stack is empty.
   */
  recordInitialState(pageId) {
    if (!this.canvas || !pageId) return;
    const stack = this.ensurePageStack(pageId);
    const snapshot = this.serializeCleanCanvas();
    if (stack.undo.length === 0 && snapshot) {
      stack.undo.push(snapshot);
      this.emitHistoryChange(pageId);
    }
  }

  /**
   * Pushes a new clean canvas state onto the current page's 100-step undo stack.
   */
  saveState(reason = 'mutation') {
    if (!this.canvas || this.isRestoring || this.isMuted || store.getState().isPageSwitching) {
      return;
    }

    const currentPage = store.getCurrentPage();
    if (!currentPage) return;

    const stack = this.ensurePageStack(currentPage.id);
    const snapshot = this.serializeCleanCanvas();
    if (!snapshot) return;

    // Avoid duplicate consecutive snapshots
    const lastSnapshot = stack.undo[stack.undo.length - 1];
    if (lastSnapshot === snapshot) {
      return;
    }

    stack.undo.push(snapshot);
    if (stack.undo.length > MAX_HISTORY_STEPS) {
      stack.undo.shift();
    }
    stack.redo = [];

    currentPage.fabricJSON = snapshot;
    this.emitHistoryChange(currentPage.id, reason);
  }

  canUndo(pageId = store.getCurrentPage()?.id) {
    if (!pageId) return false;
    const stack = this.ensurePageStack(pageId);
    return stack.undo.length > 1;
  }

  canRedo(pageId = store.getCurrentPage()?.id) {
    if (!pageId) return false;
    const stack = this.ensurePageStack(pageId);
    return stack.redo.length > 0;
  }

  getStackCounts(pageId = store.getCurrentPage()?.id) {
    if (!pageId) return { undo: 0, redo: 0 };
    const stack = this.ensurePageStack(pageId);
    return {
      undo: Math.max(0, stack.undo.length - 1),
      redo: stack.redo.length
    };
  }

  undo(onComplete) {
    const currentPage = store.getCurrentPage();
    if (!this.canvas || !currentPage) return;
    const stack = this.ensurePageStack(currentPage.id);
    if (stack.undo.length <= 1) return;

    const currentSnapshot = stack.undo.pop();
    stack.redo.push(currentSnapshot);
    const targetSnapshot = stack.undo[stack.undo.length - 1];

    this.restoreSnapshot(currentPage, targetSnapshot, onComplete);
  }

  redo(onComplete) {
    const currentPage = store.getCurrentPage();
    if (!this.canvas || !currentPage) return;
    const stack = this.ensurePageStack(currentPage.id);
    if (stack.redo.length === 0) return;

    const nextSnapshot = stack.redo.pop();
    stack.undo.push(nextSnapshot);

    this.restoreSnapshot(currentPage, nextSnapshot, onComplete);
  }

  restoreSnapshot(page, jsonString, onComplete) {
    if (!this.canvas || !jsonString) return;
    this.isRestoring = true;

    const savedVpt = this.canvas.viewportTransform
      ? [...this.canvas.viewportTransform]
      : [1, 0, 0, 1, 0, 0];

    this.canvas.loadFromJSON(jsonString, () => {
      this.canvas.setViewportTransform(savedVpt);
      this.canvas.getObjects().forEach((obj) => {
        applyObjectInteractionState(obj);
      });
      applyThemeContrastToCanvas(this.canvas, store.getState().theme);
      this.canvas.discardActiveObject();
      this.canvas.requestRenderAll();

      page.fabricJSON = jsonString;
      this.isRestoring = false;
      this.emitHistoryChange(page.id, 'restore');
      if (typeof onComplete === 'function') onComplete();
    });
  }

  clonePageStack(sourcePageId, targetPageId, initialSnapshot) {
    const targetStack = this.ensurePageStack(targetPageId);
    const sourceStack = this.stacks.get(sourcePageId);
    if (sourceStack && sourceStack.undo.length > 0) {
      targetStack.undo = [...sourceStack.undo];
      targetStack.redo = [];
    } else if (initialSnapshot) {
      targetStack.undo = [initialSnapshot];
      targetStack.redo = [];
    }
  }

  deletePageStack(pageId) {
    this.stacks.delete(pageId);
  }

  emitHistoryChange(pageId, reason = 'update') {
    const counts = this.getStackCounts(pageId);
    const cleanObjects = this.canvas
      ? this.canvas.getObjects().filter((o) => !o.disappearingInk).length
      : 0;

    store.setState(
      {
        objectCount: cleanObjects
      },
      'history:changed'
    );

    store.emit('history:stack', {
      pageId,
      reason,
      canUndo: this.canUndo(pageId),
      canRedo: this.canRedo(pageId),
      undoCount: counts.undo,
      redoCount: counts.redo
    });
  }
}

export const historyManager = new HistoryManager();
export default historyManager;
