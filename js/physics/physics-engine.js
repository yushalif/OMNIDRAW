/**
 * OmniBoard Physics Lab — Simulation & Playback Engine (js/physics/physics-engine.js)
 *
 * Fixed 1/60 s loop, RK4/parametric presets, Matter.js bridge, timeline recording,
 * scrubbing, and canvas overlay rendering bound to OmniBoard's pan/zoom transform.
 */

import { store } from '../core/state.js';
import { StateRecorder } from './core/recorder.js?v=1.0.37';
import { DEFAULT_OVERLAYS } from './core/base-simulation.js?v=1.0.37';
import { FIXED_DT } from './core/integrators.js?v=1.0.37';
import { SceneRenderer } from './renderers/scene-renderer.js?v=1.0.37';
import { LAB_REGISTRY, getLabEntry, getDefaultLabId, ensurePresetDependencies } from './lab-registry.js?v=1.0.38';
import { V2SimHost } from './v2/sim-host.js?v=1.0.36';

const MAX_RECORDED_STEPS = 4200; // ~70 s at 60 Hz

export class PhysicsEngine {
  constructor(app) {
    this.app = app;
    this.store = store;
    this.boardManager = app.boardManager;
    this.canvas = app.boardManager.canvas;

    this.active = false;
    this.playing = false;
    this.speed = 1;
    this.sim = null;
    this.v2 = null;
    this.presetId = getDefaultLabId();

    this.recorder = new StateRecorder(MAX_RECORDED_STEPS);
    this.cursor = 0;
    this._view = [];
    this.historyView = () => this._view;

    this.overlayFlags = { ...DEFAULT_OVERLAYS };
    this.renderer = new SceneRenderer();

    this.ppm = 60;
    this.anchor = { x: 0, y: 0 };

    this.onFrame = null;
    this.onState = null;
    this.onAutoPause = null;

    this._raf = 0;
    this._lastNow = 0;
    this._acc = 0;
    this._frameCounter = 0;

    // Direct-manipulation state: handles are preselected points in world space.
    this.renderMode = 'color';
    try {
      const saved = window.localStorage.getItem('omni-physics-render-mode');
      if (saved === 'outline' || saved === 'color') this.renderMode = saved;
    } catch (_) {}
    this.hoverHandleId = null;
    this.dragHandleId = null;
    this.dragWasPlaying = false;
    this._interactionBound = false;
    this._interactionHandlers = null;
    this._prevCanvasSelection = true;
    this._savedCanvasSelection = null;
    this._savedSkipTargetFind = null;
    this._lastHandleEmit = 0;

    this._unsub = store.on('canvas:rendered', (payload) => {
      if (!this.active || !this.sim) return;
      this.draw(payload && payload.viewportTransform);
    });
  }

  async activate() {
    if (this.active) return this.sim;
    this.active = true;
    this._lockBoardSelection();
    try {
      await this.selectPreset(this.presetId, { fit: true, silent: true });
    } catch (err) {
      this.active = false;
      this._restoreBoardSelection();
      throw err;
    }
    this._startLoop();
    this.attachInteraction();
    this._emitState();
    return this.sim;
  }

  /** Hide the board's selection marquee/bounding box while the lab owns the canvas. */
  _lockBoardSelection() {
    if (!this.canvas) return;
    if (this._savedCanvasSelection === null) {
      this._savedCanvasSelection = this.canvas.selection !== false;
      this._savedSkipTargetFind = Boolean(this.canvas.skipTargetFind);
    }
    if (
      typeof this.canvas.getActiveObject === 'function' &&
      this.canvas.getActiveObject() &&
      typeof this.canvas.discardActiveObject === 'function'
    ) {
      this.canvas.discardActiveObject();
    }
    this.canvas.selection = false;
    this.canvas.skipTargetFind = true;
    this.canvas.__omniPhysicsActive = true;
    if (this.boardManager) {
      this.boardManager.marqueeStartWorld = null;
      this.boardManager.marqueeEndWorld = null;
    }
    if (typeof this.canvas.requestRenderAll === 'function') this.canvas.requestRenderAll();
  }

  _restoreBoardSelection() {
    if (!this.canvas) return;
    if (this._savedCanvasSelection !== null) this.canvas.selection = this._savedCanvasSelection;
    if (this._savedSkipTargetFind !== null) this.canvas.skipTargetFind = this._savedSkipTargetFind;
    this._savedCanvasSelection = null;
    this._savedSkipTargetFind = null;
    this.canvas.__omniPhysicsActive = false;
    if (this.boardManager) {
      this.boardManager.marqueeStartWorld = null;
      this.boardManager.marqueeEndWorld = null;
    }
    if (typeof this.canvas.requestRenderAll === 'function') this.canvas.requestRenderAll();
  }

  deactivate() {
    this.active = false;
    this.playing = false;
    this._acc = 0;
    this.detachInteraction();
    this._destroyV2();
    this._restoreBoardSelection();
    // Re-apply the current board tool's selection policy: the tool may have
    // changed while the lab held the canvas locked.
    try {
      const boardState = this.store?.getState ? this.store.getState() : null;
      if (boardState && this.boardManager?.applyActiveToolMode) {
        this.boardManager.applyActiveToolMode(boardState.activeTool, boardState.isSpacePanning);
      }
    } catch (_) {}
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
    this._emitState();
    // Force one board repaint so the overlay canvas is cleared of the last frame.
    if (this.canvas && typeof this.canvas.requestRenderAll === 'function') {
      this.canvas.requestRenderAll();
    }
  }

  dispose() {
    this.deactivate();
    if (this._unsub) this._unsub();
    this._unsub = null;
  }

  _destroyV2() {
    if (!this.v2) return;
    const host = this.v2;
    this.v2 = null;
    try {
      host.destroy();
    } catch (err) {
      console.warn('[Physics] v2 host teardown failed', err);
    }
  }

  isV2() {
    return Boolean(this.v2);
  }

  async selectPreset(id, { fit = true, silent = false } = {}) {
    const entry = getLabEntry(id);
    if (!entry) return false;

    this._destroyV2();
    this.presetId = id;
    this.playing = false;
    this._acc = 0;
    this.dragHandleId = null;
    this.hoverHandleId = null;
    if (this.canvas) {
      if (this.active) this._lockBoardSelection();
      else this.canvas.skipTargetFind = false;
      this._setCursor('default');
    }

    if (entry.v2) {
      const sim = entry.create();
      const host = new V2SimHost({ sim, engine: this });
      this.v2 = host;
      this.sim = host.facade;
      this.overlayFlags = { ...DEFAULT_OVERLAYS };
      this.recorder.clear();
      this.cursor = 0;
      this._view = [];
      if (fit) host.fit();
      if (!silent) this._emitState();
      // Paint once synchronously so the stage appears with the panel instead
      // of waiting for Fabric's next animation frame.
      if (this.active) this.draw();
      this.drawNow();
      return true;
    }

    await ensurePresetDependencies(entry);

    this.sim = entry.create();
    this.sim.reset();
    this.overlayFlags = { ...DEFAULT_OVERLAYS, ...(this.sim.overlays || {}) };
    this.recorder.clear();
    this.cursor = 0;
    const snap = this.sim.getSnapshot();
    this.recorder.push(snap);
    this._view = [snap];
    if (fit) this.fitView();
    if (!silent) this._emitState();
    this.drawNow();
    return true;
  }

  resetRun({ fit = false } = {}) {
    if (!this.sim) return;
    if (this.v2) {
      this.dragHandleId = null;
      this.hoverHandleId = null;
      if (this.canvas) this.canvas.skipTargetFind = false;
      this.v2.reset();
      this._emitState();
      return;
    }
    this.playing = false;
    this._acc = 0;
    this.dragHandleId = null;
    this.hoverHandleId = null;
    if (this.canvas) this.canvas.skipTargetFind = false;
    this.sim.reset();
    this.recorder.clear();
    this.cursor = 0;
    const snap = this.sim.getSnapshot();
    this.recorder.push(snap);
    this._view = [snap];
    if (fit) this.fitView();
    this._emitState();
    this.drawNow();
  }

  /**
   * Apply a dial change *in place*: pause, let the preset rebuild its live state,
   * replace the snapshot at the current timeline cursor (dropping any scrubbed
   * future) and resume only if the run was already playing. The simulation is
   * never reset, so the clock and the current motion continue from here.
   */
  setParam(key, value, { fit = false } = {}) {
    if (!this.sim) return;
    if (this.v2) {
      this.v2.setParam(key, value);
      if (fit) this.v2.fit();
      this._emitState();
      return;
    }
    const wasPlaying = this.playing;
    const resumeTime = this.sim.time;
    this.playing = false;
    this._acc = 0;

    this.sim.setParam(key, value);

    // Presets may rebuild internal state (particle counts, release points). Keep
    // the run clock continuous unless the preset explicitly advanced it.
    if (Number.isFinite(resumeTime)) this.sim.time = resumeTime;
    this.sim.syncBodies();
    this._replaceSnapshotAtCursor();

    if (fit) this.fitView();
    this._emitState();
    this.drawNow();
    if (wasPlaying) this.play();
  }

  /**
   * Truncate any scrubbed future and store the preset's live state at the
   * current timeline cursor. Shared by dial changes and canvas drags so both
   * gestures continue the run from exactly where the student is looking.
   */
  _replaceSnapshotAtCursor() {
    if (!this.sim) return;
    if (this.cursor < 0 || this.cursor > this.recorder.lastIndex) {
      this.cursor = this.recorder.lastIndex;
    }
    if (this.recorder.lastIndex >= 0) {
      this.recorder.truncate(this.cursor);
      const snap = this.sim.getSnapshot();
      this.recorder.snapshots[this.cursor] = snap;
      this._view = this.recorder.snapshots.slice();
    } else {
      const snap = this.sim.getSnapshot();
      this.recorder.push(snap);
      this.cursor = this.recorder.lastIndex;
      this._view = [snap];
    }
  }

  setRenderMode(mode) {
    const next = mode === 'outline' ? 'outline' : 'color';
    if (next === this.renderMode) return this.renderMode;
    this.renderMode = next;
    try {
      window.localStorage.setItem('omni-physics-render-mode', next);
    } catch (_) {}
    this.drawNow();
    this._emitState();
    return this.renderMode;
  }

  toggleRenderMode() {
    return this.setRenderMode(this.renderMode === 'outline' ? 'color' : 'outline');
  }

  /* ------------------------------------------------------------------ *
   * Direct manipulation of simulated bodies on the whiteboard canvas.
   * Presets expose `getHandles()` (world points) and `dragHandle(id, pt)`
   * (state mutation). The engine owns hit-testing, pause/resume, hover
   * highlighting and timeline bookkeeping.
   * ------------------------------------------------------------------ */

  attachInteraction() {
    if (this._interactionBound || !this.canvas || typeof this.canvas.on !== 'function') return;
    const onDown = (evt) => this._onPointerDown(evt);
    const onMove = (evt) => this._onPointerMove(evt);
    const onUp = (evt) => this._onPointerUp(evt);
    const onOut = () => {
      if (this.v2) this.v2.onPointerLeave();
      else this._setHover(null);
    };
    this.canvas.on('mouse:down', onDown);
    this.canvas.on('mouse:move', onMove);
    this.canvas.on('mouse:up', onUp);
    this.canvas.on('mouse:out', onOut);
    this._interactionHandlers = { onDown, onMove, onUp, onOut };
    this._interactionBound = true;
  }

  detachInteraction() {
    if (!this._interactionBound || !this.canvas || typeof this.canvas.off !== 'function') return;
    const h = this._interactionHandlers;
    if (h) {
      this.canvas.off('mouse:down', h.onDown);
      this.canvas.off('mouse:move', h.onMove);
      this.canvas.off('mouse:up', h.onUp);
      this.canvas.off('mouse:out', h.onOut);
    }
    this._interactionHandlers = null;
    this._interactionBound = false;
    this.dragHandleId = null;
    this.hoverHandleId = null;
    const hadSavedSelection = this._savedCanvasSelection !== null;
    this._restoreBoardSelection();
    if (!hadSavedSelection) {
      this.canvas.skipTargetFind = false;
      this.canvas.selection = this._prevCanvasSelection;
    }
    this._setCursor('default');
  }

  _setCursor(kind) {
    const el = this.canvas && (this.canvas.upperCanvasEl || this.canvas.lowerCanvasEl);
    const value = kind === 'grab' ? 'grab' : kind === 'grabbing' ? 'grabbing' : 'default';
    if (this.canvas) this.canvas.defaultCursor = value;
    if (el) el.style.cursor = value;
  }

  _pointerWorld(evt) {
    if (!this.sim || !this.canvas) return null;
    const native = evt && evt.e ? evt.e : evt;
    if (!native) return null;
    const scene = this.canvas.getPointer(native);
    if (!scene || !Number.isFinite(scene.x) || !Number.isFinite(scene.y)) return null;
    return {
      x: (scene.x - this.anchor.x) / this.ppm,
      y: (this.anchor.y - scene.y) / this.ppm
    };
  }

  _screenFromWorld(point) {
    return this.mapper().toScreen(point.x, point.y);
  }

  /** Nearest draggable handle within a forgiving screen-space radius. */
  findHandleAt(evt, radius = 17) {
    if (!this.sim || typeof this.sim.getHandles !== 'function') return null;
    const world = this._pointerWorld(evt);
    if (!world) return null;
    const handles = this.sim.getHandles() || [];
    if (!handles.length) return null;
    const pointerScreen = this._screenFromWorld(world);
    let best = null;
    let bestDist = Infinity;
    handles.forEach((handle) => {
      if (!handle || !Number.isFinite(handle.x) || !Number.isFinite(handle.y)) return;
      const p = this._screenFromWorld(handle);
      const d = Math.hypot(p.x - pointerScreen.x, p.y - pointerScreen.y);
      const reach = radius + (Number(handle.r) || 0);
      if (d <= reach && d < bestDist) {
        best = handle;
        bestDist = d;
      }
    });
    return best;
  }

  _setHover(id) {
    if (this.hoverHandleId === id) return;
    this.hoverHandleId = id;
    this._setCursor(id ? 'grab' : 'default');
    this.drawNow();
  }

  _onPointerDown(evt) {
    if (!this.active || !this.sim) return;
    if (this.v2) {
      this.v2.onPointerDown(evt);
      return;
    }
    const native = evt && evt.e;
    if (native && typeof native.button === 'number' && native.button !== 0) return;
    const handle = this.findHandleAt(evt);
    if (!handle) return;

    this.dragWasPlaying = this.playing;
    this.playing = false;
    this._acc = 0;
    this.dragHandleId = handle.id;
    this._prevCanvasSelection = this.canvas.selection !== false;
    this.canvas.selection = false;
    this.canvas.skipTargetFind = true;
    this._setCursor('grabbing');

    if (native && typeof native.preventDefault === 'function') native.preventDefault();

    const world = this._pointerWorld(evt);
    if (world) this._applyHandleDrag(handle.id, world, true);
    this._emitState();
  }

  _onPointerMove(evt) {
    if (!this.active || !this.sim) return;
    if (this.v2) {
      this.v2.onPointerMove(evt);
      return;
    }
    if (this.dragHandleId) {
      const native = evt && evt.e;
      if (native && typeof native.preventDefault === 'function') native.preventDefault();
      const world = this._pointerWorld(evt);
      if (world) this._applyHandleDrag(this.dragHandleId, world, false);
      return;
    }
    const handle = this.findHandleAt(evt);
    this._setHover(handle ? handle.id : null);
  }

  _onPointerUp(evt) {
    if (!this.active || !this.sim) return;
    if (this.v2) {
      this.v2.onPointerUp(evt);
      return;
    }
    if (!this.dragHandleId) return;
    const wasPlaying = this.dragWasPlaying;
    this.dragHandleId = null;
    this.dragWasPlaying = false;
    this.canvas.skipTargetFind = false;
    this.canvas.selection = this._prevCanvasSelection;
    this._setCursor(this.hoverHandleId ? 'grab' : 'default');
    this._emitState();
    this.drawNow();
    if (wasPlaying) this.play();
  }

  _applyHandleDrag(id, world, initial) {
    const changed = this.sim.dragHandle(id, world, initial);
    if (changed === false) return;
    this.sim.syncBodies();
    this._replaceSnapshotAtCursor();
    this.paramsDirty = true;
    const now = performance.now();
    if (initial || now - this._lastHandleEmit > 70) {
      this._lastHandleEmit = now;
      this._emitState();
      this.paramsDirty = false;
    }
    this.drawNow();
  }

  setOverlay(key, enabled) {
    if (this.v2) {
      this.v2.setOverlay(key, enabled);
      this._emitState();
      return;
    }
    if (!(key in this.overlayFlags)) return;
    this.overlayFlags[key] = Boolean(enabled);
    this.drawNow();
    this._emitState();
  }

  applyPreset(values) {
    if (!this.v2 || !values) return;
    this.v2.applyValues(values);
    this._emitState();
  }

  setSpeed(speed) {
    // v2 simulations cap speed at 2× inside SimRuntime; keep the engine's
    // reported speed in sync with what the run actually uses.
    const max = this.v2 ? 2 : 4;
    const next = Math.max(0.1, Math.min(max, Number(speed) || 1));
    this.speed = next;
    if (this.v2) this.v2.setSpeed(next);
    this._emitState();
  }

  play() {
    if (!this.sim) return;
    if (this.v2) {
      this.v2.play();
      this._emitState();
      return;
    }
    if (this.playing) return;
    if (this.cursor < this.recorder.lastIndex) {
      // Resuming from a scrubbed position: drop the future timeline.
      this.recorder.truncate(this.cursor);
      this._view = this.recorder.snapshots.slice();
    }
    this.playing = true;
    this._acc = 0;
    this._lastNow = performance.now();
    this._emitState();
  }

  pause() {
    if (this.v2) {
      this.v2.pause();
      this._emitState();
      return;
    }
    if (!this.playing) return;
    this.playing = false;
    this._acc = 0;
    this._emitState();
  }

  togglePlay() {
    if (this.playing) this.pause();
    else this.play();
  }

  stepForward() {
    if (!this.sim) return;
    if (this.v2) {
      this.v2.stepForward();
      this._emitState();
      return;
    }
    this.playing = false;
    this._acc = 0;
    if (this.cursor < this.recorder.lastIndex) {
      this.seek(this.cursor + 1);
      return;
    }
    if (this.sim.isFinished()) {
      this._emitState();
      return;
    }
    this._stepSim();
    this._emitState();
    this.drawNow();
  }

  stepBackward() {
    if (!this.sim) return;
    if (this.v2) {
      this.v2.stepBackward();
      this._emitState();
      return;
    }
    this.playing = false;
    this._acc = 0;
    if (this.cursor > 0) this.seek(this.cursor - 1);
    else this._emitState();
  }

  seek(index) {
    if (!this.sim) return;
    if (this.v2) {
      this.v2.seek(index);
      this._emitState();
      return;
    }
    this.playing = false;
    this._acc = 0;
    const next = Math.max(0, Math.min(this.recorder.lastIndex, Math.round(index)));
    this.cursor = next;
    const snap = this.recorder.at(next);
    if (snap) {
      try {
        this.sim.applySnapshot(snap);
      } catch (err) {
        console.warn('[Physics] Could not restore snapshot:', err);
      }
    }
    this._view = this.recorder.snapshots.slice(0, next + 1);
    this._emitState();
    this.drawNow();
  }

  /**
   * Fit the live 1920×1080 reference frame into the board area that is not
   * covered by the lab panel, telemetry HUD or a vertical toolbar dock.
   * The v2 stage and all legacy presets are anchored to that world frame, so
   * the simulation sits *inside* the reference frame instead of floating over
   * a freely moving canvas.
   */
  fitReferenceFrameToFreeArea() {
    if (!this.canvas) return false;
    const state = this.store?.getState ? this.store.getState() : {};
    if (state.viewportLocked) return false;
    const w = this.canvas.getWidth();
    const h = this.canvas.getHeight();
    if (!w || !h) return false;
    const free = this.freeArea(w, h);
    const ref = state.referenceFrame || { width: 1920, height: 1080 };
    const refW = Math.max(1, Number(ref.width) || 1920);
    const refH = Math.max(1, Number(ref.height) || 1080);
    const pad = 2;
    const zoom = Math.max(
      0.05,
      Math.min(1, (free.w - pad * 2) / refW, (free.h - pad * 2) / refH)
    );
    const panX = free.left + (free.w - refW * zoom) / 2;
    const panY = free.top + (free.h - refH * zoom) / 2;
    this.canvas.setViewportTransform([zoom, 0, 0, zoom, panX, panY]);
    if (typeof this.boardManager?.syncViewportToStore === 'function') {
      this.boardManager.syncViewportToStore();
    } else if (typeof this.canvas.requestRenderAll === 'function') {
      this.canvas.requestRenderAll();
    }
    return true;
  }

  fitView() {
    if (!this.sim) return;
    if (this.v2) {
      this.v2.fit();
      return;
    }
    const view = this.sim.getView();
    const w = this.canvas.getWidth();
    const h = this.canvas.getHeight();
    const width = Math.max(0.5, view.xMax - view.xMin);
    const height = Math.max(0.5, view.yMax - view.yMin);
    // Every legacy preset fits inside the live free area (the reference frame)
    // so nothing sits under the telemetry HUD or the control panel.
    const live = this.freeArea(w, h);
    const usableW = Math.max(240, live.w * 0.94);
    const usableH = Math.max(150, live.h * 0.94);
    const screenCx = (live.left + live.right) / 2;
    const screenCy = (live.top + live.bottom) / 2;
    const k = Math.min(usableW / width, usableH / height);

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const z = vpt[0] || 1;
    const cx = (view.xMin + view.xMax) / 2;
    const cy = (view.yMin + view.yMax) / 2;

    this.ppm = Math.max(1e-4, k / z);
    this.anchor = {
      x: (screenCx - vpt[4]) / z - cx * this.ppm,
      y: (screenCy - vpt[5]) / z + cy * this.ppm
    };
  }

  /** Canvas-space rectangle left free by the lab panel, HUD and vertical dock. */
  freeArea(w, h) {
    const pad = 12;
    if (typeof document === 'undefined') {
      return { left: pad, top: pad + 6, right: w - pad, bottom: h - pad, w: w - pad * 2, h: h - pad * 2 - 6 };
    }
    const el = this.boardManager?.canvas;
    const baseEl = el && (el.upperCanvasEl || el.lowerCanvasEl);
    const base = baseEl ? baseEl.getBoundingClientRect() : { left: 0, top: 0 };
    const panel = document.getElementById('omni-physics-panel');
    const hud = document.getElementById('omni-physics-hud');
    const panelOpen = Boolean(panel && !panel.classList.contains('hidden'));
    const hudOpen = Boolean(hud && !hud.classList.contains('hidden'));

    let left = pad;
    let top = pad + 6;
    let right = w - pad;
    let bottom = h - pad;

    // Reserve a vertical toolbar dock parked on the left edge.
    const dock = document.getElementById('main-dock');
    if (dock) {
      const dr = dock.getBoundingClientRect();
      const dLeft = dr.left - base.left;
      const dRight = dr.right - base.left;
      const isVerticalDock =
        Boolean(dock.closest('#bottom-dock-container.dock-vertical')) || dr.height > dr.width * 1.4;
      if (isVerticalDock && dr.width > 0 && dr.height > 0 && dLeft < w * 0.25 && dRight < w * 0.4) {
        left = Math.max(left, dRight + pad);
      }
    }

    if (hudOpen) {
      const hr = hud.getBoundingClientRect();
      const hudLeft = hr.left - base.left;
      if (hudLeft > left + 220 && hudLeft < w) right = Math.min(right, hudLeft - pad);
    }
    if (panelOpen) {
      const pr = panel.getBoundingClientRect();
      const panelTop = pr.top - base.top;
      if (panelTop > top + 160 && panelTop < h) bottom = Math.min(bottom, panelTop - pad);
    }

    return { left, top, right, bottom, w: Math.max(120, right - left), h: Math.max(80, bottom - top) };
  }

  mapper(vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0]) {
    const z = vpt[0] || 1;
    const k = this.ppm * z;
    const ax = this.anchor.x;
    const ay = this.anchor.y;
    const tx = vpt[4];
    const ty = vpt[5];
    return {
      k,
      ppm: this.ppm,
      toScreen(x, y) {
        return {
          x: (ax + x * this.ppm) * z + tx,
          y: (ay - y * this.ppm) * z + ty
        };
      }
    };
  }

  theme() {
    const themeId = (this.store.getState && this.store.getState().theme) || 'daylight';
    const isDark = themeId !== 'daylight';
    return { id: themeId, isDark };
  }

  draw(viewportTransform) {
    const ctx = this.boardManager.overlayCtx;
    if (!ctx || !this.sim) return;
    const dpr = this.boardManager.overlayDpr || window.devicePixelRatio || 1;
    const vpt = viewportTransform || this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const w = this.canvas.getWidth();
    const h = this.canvas.getHeight();

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.v2) {
      this.v2.drawOverlay(ctx, dpr, w, h, vpt);
    } else {
      this.renderer.draw(ctx, {
        sim: this.sim,
        engine: this,
        mapper: this.mapper(vpt),
        theme: this.theme(),
        bounds: { w, h },
        mode: this.renderMode,
        hoverHandleId: this.hoverHandleId,
        dragHandleId: this.dragHandleId
      });
    }
    ctx.restore();
  }

  drawNow() {
    if (!this.active) return;
    if (this.canvas && typeof this.canvas.requestRenderAll === 'function') {
      this.canvas.requestRenderAll();
    }
  }

  _startLoop() {
    if (this._raf) return;
    this._lastNow = performance.now();
    const tick = (now) => {
      if (!this.active) {
        this._raf = 0;
        return;
      }
      const dt = Math.max(0, Math.min(0.1, (now - this._lastNow) / 1000));
      this._lastNow = now;

      if (this.playing && !this.v2) {
        this._acc += dt * this.speed;
        let guard = 0;
        while (this._acc >= FIXED_DT && guard < 16) {
          this._stepSim();
          this._acc -= FIXED_DT;
          guard += 1;
          if (!this.playing) break;
        }
        if (this.playing) this.canvas.requestRenderAll();
      }
      this._frameCounter += 1;
      if (this.onFrame) {
        try {
          this.onFrame(this);
        } catch (_) {}
      }
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  _stepSim() {
    if (!this.sim) return;
    this.sim.step(FIXED_DT);
    const snap = this.sim.getSnapshot();
    const stored = this.recorder.push(snap);
    if (!stored) {
      this.pause();
      if (this.onAutoPause) this.onAutoPause('cap');
      return;
    }
    this.cursor = this.recorder.lastIndex;
    this._view.push(snap);
    if (this.sim.isFinished()) {
      this.pause();
      if (this.onAutoPause) this.onAutoPause('finished');
    }
  }

  _emitState() {
    if (this.onState) {
      try {
        this.onState(this);
      } catch (_) {}
    }
  }

  /** Runtime state events from an embedded v2 simulation. */
  _onV2State(state) {
    if (!state) return;
    this.playing = Boolean(state.playing);
    this.cursor = state.cursor || 0;
    this._emitState();
    if (state.type === 'cap' && this.onAutoPause) this.onAutoPause('cap');
    else if (state.type === 'finish' && this.onAutoPause) this.onAutoPause('finished');
  }

  getPresets() {
    return LAB_REGISTRY;
  }

  getPresetEntry() {
    return getLabEntry(this.presetId);
  }

  getTime() {
    if (this.v2) return this.v2.time;
    return this.sim ? this.sim.time : 0;
  }

  getCursor() {
    return this.v2 ? this.v2.cursor : this.cursor;
  }

  getTimelineSteps() {
    if (this.v2) return this.v2.steps;
    return this.recorder ? this.recorder.lastIndex : 0;
  }

  getTimelineDuration() {
    if (this.v2) return this.v2.duration();
    return this.recorder ? this.recorder.duration() : 0;
  }

  /** [{ t, v }] points for the HUD plot tab of `key`. */
  getPlotHistory(key) {
    if (this.v2) return this.v2.getPlotHistory(key);
    const out = [];
    (this._view || []).forEach((snap) => {
      const value = snap && snap.metrics ? snap.metrics[key] : undefined;
      if (Number.isFinite(value)) out.push({ t: snap.t, v: value });
    });
    return out;
  }

  getStatus() {
    return {
      active: this.active,
      playing: this.playing,
      speed: this.speed,
      presetId: this.presetId,
      cursor: this.getCursor(),
      steps: this.getTimelineSteps(),
      time: this.getTime(),
      duration: this.getTimelineDuration(),
      overlays: this.v2 ? { ...(this.sim.overlays || {}) } : { ...this.overlayFlags },
      renderMode: this.renderMode,
      finished: this.sim ? this.sim.isFinished() : false
    };
  }
}
