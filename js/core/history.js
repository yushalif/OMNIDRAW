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

export const MAX_HISTORY_STEPS = 40;

class HistoryManager {
  constructor() {
    this.canvas = null;
    this.stacks = new Map(); // pageId -> { undo: string[], redo: string[] }
    this.isRestoring = false;
    this.isMuted = false;
    this.assetPool = new Map(); // assetKey -> dataUrl (shared pool preventing duplicate multi-MB base64 strings)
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
   * Registers a large base64 image data URL into the asset pool and returns a lightweight token.
   */
  registerAsset(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string' || dataUrl.length < 500) {
      return null;
    }
    let hash = 0;
    const len = dataUrl.length;
    const sample =
      dataUrl.slice(0, 80) +
      dataUrl.slice(Math.floor(len / 2), Math.floor(len / 2) + 80) +
      dataUrl.slice(-80);
    for (let i = 0; i < sample.length; i += 1) {
      hash = (hash << 5) - hash + sample.charCodeAt(i);
      hash |= 0;
    }
    const assetKey = `img_${len}_${Math.abs(hash).toString(36)}`;
    if (!this.assetPool.has(assetKey)) {
      this.assetPool.set(assetKey, dataUrl);
    }
    return assetKey;
  }

  tokenizeAssets(obj) {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj.objects)) {
      obj.objects.forEach((child) => this.tokenizeAssets(child));
    }
    if (
      (obj.type === 'image' || obj.omniType === 'pdf-slide') &&
      typeof obj.src === 'string' &&
      obj.src.startsWith('data:')
    ) {
      const key = this.registerAsset(obj.src);
      if (key) {
        obj.src = `__asset:${key}`;
      }
    }
  }

  detokenizeAssets(obj) {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj.objects)) {
      obj.objects.forEach((child) => this.detokenizeAssets(child));
    }
    if (
      (obj.type === 'image' || obj.omniType === 'pdf-slide') &&
      typeof obj.src === 'string' &&
      obj.src.startsWith('__asset:')
    ) {
      const key = obj.src.slice(8);
      const originalSrc = this.assetPool.get(key);
      if (originalSrc) {
        obj.src = originalSrc;
      }
    }
  }

  /**
   * Serializes the active Fabric canvas while strictly excluding any `disappearingInk: true` objects.
   * When `forHistory` is true, heavy base64 image strings are tokenized to save hundreds of MBs in memory.
   */
  serializeCleanCanvas(forHistory = false) {
    if (!this.canvas) return null;
    const raw = this.canvas.toObject(CUSTOM_FABRIC_PROPS);
    if (Array.isArray(raw.objects)) {
      raw.objects = raw.objects.filter((obj) => !obj.disappearingInk);
    }
    if (forHistory) {
      this.tokenizeAssets(raw);
    }
    return JSON.stringify(raw);
  }

  /**
   * Initializes a page's baseline state if its undo stack is empty.
   */
  recordInitialState(pageId) {
    if (!this.canvas || !pageId) return;
    const stack = this.ensurePageStack(pageId);
    const snapshot = this.serializeCleanCanvas(true);
    if (stack.undo.length === 0 && snapshot) {
      stack.undo.push(snapshot);
      this.emitHistoryChange(pageId);
    }
  }

  /**
   * Pushes a new clean canvas state onto the current page's 40-step undo stack.
   */
  saveState(reason = 'mutation') {
    if (!this.canvas || this.isRestoring || this.isMuted || store.getState().isPageSwitching) {
      return;
    }

    const currentPage = store.getCurrentPage();
    if (!currentPage) return;

    const stack = this.ensurePageStack(currentPage.id);
    const historySnapshot = this.serializeCleanCanvas(true);
    if (!historySnapshot) return;

    // Avoid duplicate consecutive snapshots
    const lastSnapshot = stack.undo[stack.undo.length - 1];
    if (lastSnapshot === historySnapshot) {
      return;
    }

    stack.undo.push(historySnapshot);
    if (stack.undo.length > MAX_HISTORY_STEPS) {
      stack.undo.shift();
    }
    stack.redo = [];

    // Persist lightweight tokenized fabricJSON on page descriptor to prevent multi-hundred-MB memory leaks
    currentPage.fabricJSON = historySnapshot;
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
    store.setState({ isRestoringHistory: true }, 'history:restoring');

    let payload = jsonString;
    if (jsonString.includes('__asset:')) {
      try {
        const parsed = JSON.parse(jsonString);
        this.detokenizeAssets(parsed);
        payload = JSON.stringify(parsed);
      } catch (_) {
        payload = jsonString;
      }
    }

    const savedVpt = this.canvas.viewportTransform
      ? [...this.canvas.viewportTransform]
      : [1, 0, 0, 1, 0, 0];

    this.canvas.loadFromJSON(payload, () => {
      this.canvas.setViewportTransform(savedVpt);
      this.canvas.getObjects().forEach((obj) => {
        applyObjectInteractionState(obj);
      });
      applyThemeContrastToCanvas(this.canvas, store.getState().theme);
      this.canvas.discardActiveObject();
      this.canvas.requestRenderAll();

      page.fabricJSON = this.serializeCleanCanvas(false);
      this.isRestoring = false;
      store.setState({ isRestoringHistory: false }, 'history:restored');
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