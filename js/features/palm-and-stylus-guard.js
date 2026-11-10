/**
 * OmniBoard PWA — Module 1, Part 1: Advanced Touch, Stylus & True Palm Rejection Layer
 * (`js/features/palm-and-stylus-guard.js`)
 *
 * Implements:
 *  1. Unified PointerEvent discrimination (`pen` vs `touch` vs `mouse`).
 *  2. Hardware stylus pressure (`e.pressure`) & tilt capture for variable-width stroke modulation.
 *  3. True Spatial & Temporal Palm Rejection:
 *     - Contact patch geometry filter (`e.width` / `e.height` > 26px or area > 580px²).
 *     - Temporal stylus lockout (blocks all touch contacts while pen is active + 650ms cooldown).
 *     - Spatial exclusion radius around the active stylus tip.
 *  4. Multi-Touch State Machine: simultaneous 2-finger pinch-to-zoom and centroid pan with
 *     automatic 1-finger stray-stroke cancellation.
 */

import { store } from '../core/state.js';
import { MIN_ZOOM, MAX_ZOOM } from '../canvas/board-manager.js';

const PALM_WIDTH_THRESHOLD_PX = 26;
const PALM_AREA_THRESHOLD_PX2 = 580;
const TEMPORAL_PEN_LOCKOUT_MS = 650;
const SPATIAL_PALM_RADIUS_PX = 280;

const STYLUS_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="m2 2 7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>`;

function injectPalmGuardStyles() {
  if (document.getElementById('omniboard-palm-guard-styles')) return;
  const style = document.createElement('style');
  style.id = 'omniboard-palm-guard-styles';
  style.textContent = `
    .omni-stylus-hud-pill {
      position: fixed;
      bottom: 66px;
      left: 16px;
      z-index: 615;
      background: rgba(15, 23, 42, 0.88);
      color: #f8fafc;
      border: 1.5px solid rgba(56, 189, 248, 0.45);
      border-radius: 999px;
      padding: 4px 11px;
      font-family: var(--font-mono);
      font-size: 10.5px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      pointer-events: none;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(8px);
      transition: opacity 0.2s ease, transform 0.2s ease;
    }

    .omni-stylus-hud-pill.hidden {
      opacity: 0;
      transform: translateY(6px);
      display: none !important;
    }

    .omni-stylus-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #10b981;
      box-shadow: 0 0 8px #10b981;
    }

    .omni-stylus-dot.palm-blocked {
      background: #f59e0b;
      box-shadow: 0 0 8px #f59e0b;
    }
  `;
  document.head.appendChild(style);
}

export class PalmAndStylusGuardFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.inkEngine = omniApp.boardManager.inkEngine;
    this.onToast = omniApp.showStatusToast;

    this.palmGuardEnabled = true;
    this.autoSwitchToPenOnStylus = true;
    this.toolBeforeStylus = null;

    // Active Stylus State
    this.activePenPointerId = null;
    this.lastPenEventTime = 0;
    this.lastPenScreenPos = { x: -9999, y: -9999 };
    this.currentStylusPressure = 0.5;
    this.currentStylusTilt = { x: 0, y: 0 };

    // Rejected Palm Pointer IDs & Multi-Touch State Machine
    this.rejectedPalmIds = new Set();
    this.touchPointers = new Map(); // pointerId -> { x, y, startX, startY, time }
    this.isPinchPanGesture = false;
    this.pinchBaselineDist = null;
    this.pinchBaselineZoom = 1;
    this.lastPinchCentroid = null;
    this.rejectedPalmCount = 0;

    injectPalmGuardStyles();
    this.buildStylusTelemetryHUD();
    this.injectMoreMenuToggle();
    this.patchInkEngineForDynamicStylusPressure();
    this.bindUnifiedPointerPipeline();
  }

  buildStylusTelemetryHUD() {
    document.getElementById('omni-stylus-hud-pill')?.remove();
    const pill = document.createElement('div');
    pill.id = 'omni-stylus-hud-pill';
    pill.className = 'omni-stylus-hud-pill hidden';
    pill.innerHTML = `
      <span class="omni-stylus-dot" data-stylus-dot></span>
      <span data-stylus-text>✒️ Stylus Ready • Palm Guard ON</span>
    `;
    document.body.appendChild(pill);
    this.hudPillEl = pill;
    this.hudDotEl = pill.querySelector('[data-stylus-dot]');
    this.hudTextEl = pill.querySelector('[data-stylus-text]');
    this.hudHideTimer = null;
  }

  updateStylusHUD(text, isPalmBlocked = false, autoHideMs = 1800) {
    if (!this.hudPillEl) return;
    this.hudPillEl.classList.remove('hidden');
    if (this.hudTextEl) this.hudTextEl.textContent = text;
    if (this.hudDotEl) {
      this.hudDotEl.classList.toggle('palm-blocked', isPalmBlocked);
    }
    if (this.hudHideTimer) clearTimeout(this.hudHideTimer);
    if (autoHideMs > 0) {
      this.hudHideTimer = setTimeout(() => {
        if (this.activePenPointerId === null && !this.isPinchPanGesture) {
          this.hudPillEl.classList.add('hidden');
        }
      }, autoHideMs);
    }
  }

  injectMoreMenuToggle() {
    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-palm-guard')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-more-palm-guard';
      btn.className = 'omni-more-tray-item active';
      btn.innerHTML = `
        <span class="omni-more-item-left">${STYLUS_SVG}<span>Palm Guard &amp; Stylus</span></span>
        <span class="omni-more-shortcut" data-palm-badge>ON</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.palmGuardEnabled = !this.palmGuardEnabled;
        btn.classList.toggle('active', this.palmGuardEnabled);
        const badge = btn.querySelector('[data-palm-badge]');
        if (badge) badge.textContent = this.palmGuardEnabled ? 'ON' : 'OFF';
        if (this.onToast) {
          this.onToast(
            this.palmGuardEnabled
              ? '✒️ True Palm Rejection & Auto-Stylus Pressure: ON'
              : '🖐️ Palm Rejection: OFF'
          );
        }
      });
      moreTray.appendChild(btn);
    }
  }

  /**
   * Hooks into `inkEngine.resolveActiveInkStyle` so when `pointerType === 'pen'` is drawing,
   * hardware pressure (`0.0`..`1.0`) dynamically modulates stroke width and brush feel.
   */
  patchInkEngineForDynamicStylusPressure() {
    if (!this.inkEngine || this.inkEngine.__omniPressurePatched) return;
    this.inkEngine.__omniPressurePatched = true;

    const origResolveStyle = this.inkEngine.resolveActiveInkStyle.bind(this.inkEngine);
    this.inkEngine.resolveActiveInkStyle = () => {
      const baseStyle = origResolveStyle();
      if (this.activePenPointerId !== null && this.currentStylusPressure > 0) {
        const p = Math.max(0.05, Math.min(1.0, this.currentStylusPressure));
        // Non-linear gamma response curve for natural pen control
        const pressureFactor = 0.35 + 1.15 * Math.pow(p, 0.85);
        return {
          ...baseStyle,
          width: Math.max(1, Number((baseStyle.width * pressureFactor).toFixed(2))),
          stylusPressure: p,
          stylusTiltX: this.currentStylusTilt.x,
          stylusTiltY: this.currentStylusTilt.y
        };
      }
      return baseStyle;
    };
  }

  /**
   * Evaluates whether a `touch` PointerEvent is actually a resting palm or accidental contact
   * while the stylus is active.
   */
  isTouchEventPalmContact(e) {
    if (!this.palmGuardEnabled || e.pointerType !== 'touch') return false;

    const now = performance.now();

    // 1. Temporal Lockout: Pen is currently down OR lifted within the last 650ms
    if (
      this.activePenPointerId !== null ||
      now - this.lastPenEventTime < TEMPORAL_PEN_LOCKOUT_MS
    ) {
      return true;
    }

    // 2. Contact Patch Geometry Filter: large contact width/height or area indicates palm/wrist
    const contactW = Number(e.width) || 0;
    const contactH = Number(e.height) || 0;
    if (
      contactW > PALM_WIDTH_THRESHOLD_PX ||
      contactH > PALM_WIDTH_THRESHOLD_PX ||
      contactW * contactH > PALM_AREA_THRESHOLD_PX2
    ) {
      return true;
    }

    // 3. Spatial Exclusion Zone around recent Stylus Tip
    if (now - this.lastPenEventTime < 1500) {
      const distToPen = Math.hypot(
        e.clientX - this.lastPenScreenPos.x,
        e.clientY - this.lastPenScreenPos.y
      );
      if (distToPen < SPATIAL_PALM_RADIUS_PX) {
        return true;
      }
    }

    return false;
  }

  bindUnifiedPointerPipeline() {
    const upperEl = this.canvas.upperCanvasEl;
    if (!upperEl) return;

    // Ensure browser native touch gestures never hijack the canvas
    upperEl.style.touchAction = 'none';

    // 1. CAPTURE-PHASE POINTERDOWN
    upperEl.addEventListener(
      'pointerdown',
      (e) => {
        // CASE A: Hardware Stylus (`pointerType === 'pen'`)
        if (e.pointerType === 'pen') {
          this.activePenPointerId = e.pointerId;
          this.lastPenEventTime = performance.now();
          this.lastPenScreenPos = { x: e.clientX, y: e.clientY };
          this.currentStylusPressure = e.pressure > 0 ? e.pressure : 0.55;
          this.currentStylusTilt = { x: e.tiltX || 0, y: e.tiltY || 0 };

          // Cancel any in-progress touch gestures immediately when the stylus touches down
          if (this.touchPointers.size > 0) {
            this.touchPointers.clear();
            this.isPinchPanGesture = false;
          }

          // Lock canvas to ink mode if currently on a passive navigation tool ('pan' or 'select')
          const curTool = store.getState().activeTool;
          const isEraserButton = (e.buttons & 32) !== 0 || e.button === 5;
          if (isEraserButton) {
            this.toolBeforeStylus = curTool;
            store.setState({ activeTool: 'eraser' }, 'tool:changed');
          } else if (
            this.autoSwitchToPenOnStylus &&
            (curTool === 'pan' || curTool === 'zoom')
          ) {
            this.toolBeforeStylus = curTool;
            store.setState({ activeTool: 'pen' }, 'tool:changed');
          }

          this.updateStylusHUD(
            `✒️ Stylus Active • Pressure ${(this.currentStylusPressure * 100).toFixed(0)}%`,
            false,
            0
          );
          return;
        }

        // CASE B: Touch Input (`pointerType === 'touch'`)
        if (e.pointerType === 'touch') {
          if (this.isTouchEventPalmContact(e)) {
            this.rejectedPalmIds.add(e.pointerId);
            this.rejectedPalmCount += 1;
            e.preventDefault();
            e.stopPropagation();
            this.updateStylusHUD(
              `🛡️ Palm Rejected (${this.rejectedPalmCount}) • Stylus Priority`,
              true,
              1400
            );
            return;
          }

          this.touchPointers.set(e.pointerId, {
            x: e.clientX,
            y: e.clientY,
            startX: e.clientX,
            startY: e.clientY,
            time: performance.now()
          });

          // Multi-Touch State Machine: 2+ fingers -> enter Pinch-to-Zoom & Pan immediately!
          if (this.touchPointers.size >= 2) {
            e.preventDefault();
            e.stopPropagation();

            // Cancel any nascent 1-finger ink stroke so no stray dot is left behind
            if (this.inkEngine.isDrawing) {
              this.inkEngine.handlePointerCancel();
            }
            this.boardManager.clearHoldTimer?.();

            this.isPinchPanGesture = true;
            const pts = Array.from(this.touchPointers.values());
            this.pinchBaselineDist = Math.hypot(
              pts[1].x - pts[0].x,
              pts[1].y - pts[0].y
            );
            this.pinchBaselineZoom = this.canvas.getZoom() || 1;
            this.lastPinchCentroid = {
              x: (pts[0].x + pts[1].x) * 0.5,
              y: (pts[0].y + pts[1].y) * 0.5
            };

            this.updateStylusHUD('🖐️ 2-Finger Pinch-Zoom & Pan', false, 0);
          }
        }
      },
      { capture: true }
    );

    // 2. CAPTURE-PHASE POINTERMOVE
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'pen' && e.pointerId === this.activePenPointerId) {
          this.lastPenEventTime = performance.now();
          this.lastPenScreenPos = { x: e.clientX, y: e.clientY };
          this.currentStylusPressure = e.pressure > 0 ? e.pressure : 0.55;
          this.currentStylusTilt = { x: e.tiltX || 0, y: e.tiltY || 0 };
          this.updateStylusHUD(
            `✒️ Stylus Active • Pressure ${(this.currentStylusPressure * 100).toFixed(0)}%`,
            false,
            0
          );
          return;
        }

        if (e.pointerType === 'touch') {
          if (this.rejectedPalmIds.has(e.pointerId) || this.isTouchEventPalmContact(e)) {
            this.rejectedPalmIds.add(e.pointerId);
            e.preventDefault();
            e.stopPropagation();
            return;
          }

          if (this.touchPointers.has(e.pointerId)) {
            const rec = this.touchPointers.get(e.pointerId);
            rec.x = e.clientX;
            rec.y = e.clientY;
          }

          if (this.isPinchPanGesture && this.touchPointers.size >= 2) {
            if (store.getState().viewportLocked) return;
            e.preventDefault();
            e.stopPropagation();

            const pts = Array.from(this.touchPointers.values());
            const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            const curCentroid = {
              x: (pts[0].x + pts[1].x) * 0.5,
              y: (pts[0].y + pts[1].y) * 0.5
            };

            if (this.pinchBaselineDist && this.pinchBaselineDist > 14) {
              const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
              const scale = curDist / this.pinchBaselineDist;
              const nextZoom = Math.max(
                MIN_ZOOM,
                Math.min(MAX_ZOOM, this.pinchBaselineZoom * scale)
              );

              const zoomPt = new window.fabric.Point(
                curCentroid.x - rect.left,
                curCentroid.y - rect.top
              );
              this.canvas.zoomToPoint(zoomPt, nextZoom);
            }

            if (this.lastPinchCentroid) {
              const dx = curCentroid.x - this.lastPinchCentroid.x;
              const dy = curCentroid.y - this.lastPinchCentroid.y;
              const vpt = this.canvas.viewportTransform;
              vpt[4] += dx;
              vpt[5] += dy;
              this.canvas.setViewportTransform(vpt);
            }

            this.lastPinchCentroid = curCentroid;
            this.boardManager.syncViewportToStore();
          }
        }
      },
      { capture: true, passive: false }
    );

    // 3. CAPTURE-PHASE POINTERUP / POINTERCANCEL
    const handlePointerEnd = (e) => {
      if (e.pointerType === 'pen' && e.pointerId === this.activePenPointerId) {
        this.activePenPointerId = null;
        this.lastPenEventTime = performance.now();
        this.currentStylusPressure = 0.5;

        if (this.toolBeforeStylus) {
          store.setState({ activeTool: this.toolBeforeStylus }, 'tool:changed');
          this.toolBeforeStylus = null;
        }
        this.updateStylusHUD('✒️ Stylus Lifted • Palm Guard Active', false, 1200);
        return;
      }

      if (e.pointerType === 'touch') {
        if (this.rejectedPalmIds.has(e.pointerId)) {
          this.rejectedPalmIds.delete(e.pointerId);
          e.preventDefault();
          e.stopPropagation();
          return;
        }

        this.touchPointers.delete(e.pointerId);
        if (this.touchPointers.size < 2 && this.isPinchPanGesture) {
          this.isPinchPanGesture = false;
          this.pinchBaselineDist = null;
          this.lastPinchCentroid = null;
          this.updateStylusHUD('🖐️ Zoom: ' + Math.round((this.canvas.getZoom() || 1) * 100) + '%', false, 900);
        }
      }
    };

    window.addEventListener('pointerup', handlePointerEnd, { capture: true });
    window.addEventListener('pointercancel', handlePointerEnd, { capture: true });
  }
}

export function initPalmAndStylusGuard(omniApp) {
  return new PalmAndStylusGuardFeature(omniApp);
}

export default initPalmAndStylusGuard;