/**
 * OmniBoard PWA — Task 4 + Borderless Live Camera Studio (`js/features/local-media-drop.js`)
 *
 * Capabilities:
 *  1. Borderless Live Camera Feed & Source Picker:
 *     - Enumerates all connected video inputs (Webcam, USB/Tethered Phone Camera, Document Cam, OBS Virtual Cam).
 *     - Renders 100% borderless (zero border, zero shadow, zero chrome) in the under-canvas stage (z-index: 1)
 *       so Pen, Highlighter, Laser, Arrows, and Shapes draw directly on top of your live camera feed!
 *     - Floating HUD bar (auto-hides during Presentation Mode) with Live Source Switcher dropdown,
 *       Mirror Flip, Circle/Rect PIP toggle, Freeze/Resume, Snap Frame to Board,
 *       and Move/Resize.
 *  2. Local Drag-and-Drop Video (.mp4, .webm, .ogg, .mov) & Image (.png, .jpg, .webp, .svg, .gif) Player:
 *     - Drag & drop files or paste clipboard images (Ctrl+V) onto the board.
 *     - Simultaneous Draw-Over mode for local videos with transport controls.
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import { getViewportCenterWorld } from '../core/utils.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

export function isLocalVideoObject(obj) {
  if (!obj) return false;
  return (
    obj.omniType === 'local-video' ||
    Boolean(obj.mediaMeta && obj.mediaMeta.kind === 'video')
  );
}

export function isLiveCameraObject(obj) {
  if (!obj) return false;
  return (
    obj.omniType === 'live-camera' ||
    Boolean(obj.mediaMeta && obj.mediaMeta.kind === 'camera')
  );
}

export function isLocalMediaObject(obj) {
  if (!obj) return false;
  return (
    obj.omniType === 'local-video' ||
    obj.omniType === 'local-image' ||
    obj.omniType === 'live-camera' ||
    Boolean(obj.mediaMeta)
  );
}

function ensureMediaPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('mediaMeta')) {
    CUSTOM_FABRIC_PROPS.push('mediaMeta');
  }
}

function formatVideoTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function injectLocalMediaAndCameraStyles() {
  const existing = document.getElementById('omniboard-local-media-styles');
  if (existing) existing.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-local-media-styles';
  style.textContent = `
    /* Under-Canvas Video & Camera Stage (z-index: 1 sits above #grid-canvas and below #board-canvas) */
    .omni-local-video-stage {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 1;
      overflow: hidden;
    }

    /* 100% Borderless Video & Live Camera Surface */
    .omni-local-video-card,
    .omni-live-camera-card {
      position: absolute;
      left: 0;
      top: 0;
      background: transparent !important;
      border: none !important;
      outline: none !important;
      box-shadow: none !important;
      border-radius: 0;
      overflow: hidden;
      pointer-events: none;
      transform-origin: top left;
    }

    .omni-live-camera-card.shape-circle {
      border-radius: 50% !important;
    }

    .omni-local-video-card video,
    .omni-live-camera-card video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      background: transparent !important;
      border: none !important;
      outline: none !important;
      pointer-events: none;
    }

    .omni-local-video-card video {
      object-fit: contain;
    }

    .omni-live-camera-card video.mirrored {
      transform: scaleX(-1);
    }

    /* Top HUD Layer for Floating Video & Camera Controls */
    .omni-local-video-hud-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 19;
      overflow: hidden;
    }

    body.presentation-mode .omni-local-video-hud-layer {
      display: none !important;
    }

    .omni-video-transport-bar {
      position: absolute;
      display: flex;
      align-items: center;
      gap: 6px;
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid rgba(56, 189, 248, 0.38);
      border-radius: 999px;
      padding: 5px 10px;
      pointer-events: auto;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.52);
      max-width: min(94vw, 760px);
      flex-wrap: wrap;
    }

    .omni-vctrl-btn {
      background: rgba(51, 65, 85, 0.88);
      color: #f8fafc;
      border: none;
      border-radius: 999px;
      height: 26px;
      padding: 0 9px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      white-space: nowrap;
      transition: background 0.12s ease;
    }
    .omni-vctrl-btn:hover {
      background: #2563eb;
      color: #ffffff;
    }
    .omni-vctrl-btn.active,
    .omni-vctrl-btn.primary-play {
      background: #2563eb;
      color: #ffffff;
    }
    .omni-vctrl-btn.danger:hover {
      background: #ef4444;
      color: #ffffff;
    }

    .omni-camera-source-select {
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid rgba(56, 189, 248, 0.45);
      border-radius: 999px;
      height: 26px;
      padding: 0 9px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      outline: none;
      max-width: 195px;
    }
    .omni-camera-source-select option {
      background: #0f172a;
      color: #f8fafc;
    }

    .omni-video-scrubber {
      width: 110px;
      accent-color: #38bdf8;
      cursor: pointer;
      height: 5px;
    }
    .omni-video-time {
      font-family: var(--font-mono, monospace);
      font-size: 10px;
      font-weight: 700;
      color: #cbd5e1;
      white-space: nowrap;
    }

    /* Camera Source Picker Modal */
    .omni-camera-modal {
      position: fixed;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: min(460px, 94vw);
      background: var(--bg-panel);
      border: 1.5px solid rgba(56, 189, 248, 0.55);
      border-radius: 16px;
      padding: 16px 18px;
      z-index: 9480;
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
    }

    .omni-drop-overlay-banner {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.82);
      border: 4px dashed #38bdf8;
      z-index: 99995;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      color: #f8fafc;
      font-size: 22px;
      font-weight: 800;
      pointer-events: none !important;
    }

    body.is-dragging-files-active iframe,
    body.is-dragging-files-active .omni-web-card,
    body.is-dragging-files-active .omni-web-drag-shield {
      pointer-events: none !important;
    }
  `;
  document.head.appendChild(style);
}

export class LocalMediaDropFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.videoDomMap = new Map();
    this.runtimeBlobUrlMap = new Map();

    // Live Camera state: omniId -> { cardEl, videoEl, hudBarEl, sourceSelectEl, stream, deviceId, mirrored, shape, frozen, hudHidden }
    this.cameraDomMap = new Map();
    this.availableVideoDevices = [];

    ensureMediaPropsRegistered();
    injectLocalMediaAndCameraStyles();
    this.ensureVideoStageContainers();
    this.initFilePickerAndTrayButtons();
    this.injectCameraSourceModal();
    this.initDragAndDropAndPasteListeners();
    this.bindCanvasLifecycleSync();
  }

  ensureVideoStageContainers() {
    if (!this.workspaceEl) return;

    let videoStage = document.getElementById('omni-local-video-stage');
    if (!videoStage) {
      videoStage = document.createElement('div');
      videoStage.id = 'omni-local-video-stage';
      videoStage.className = 'omni-local-video-stage';
      const gridCanvas = document.getElementById('grid-canvas');
      if (gridCanvas && gridCanvas.nextSibling) {
        this.workspaceEl.insertBefore(videoStage, gridCanvas.nextSibling);
      } else {
        this.workspaceEl.appendChild(videoStage);
      }
    }
    this.videoStageEl = videoStage;

    let videoHud = document.getElementById('omni-local-video-hud-layer');
    if (!videoHud) {
      videoHud = document.createElement('div');
      videoHud.id = 'omni-local-video-hud-layer';
      videoHud.className = 'omni-local-video-hud-layer';
      this.workspaceEl.appendChild(videoHud);
    }
    this.videoHudEl = videoHud;
  }

  initFilePickerAndTrayButtons() {
    let input = document.getElementById('input-local-media-file');
    if (!input) {
      input = document.createElement('input');
      input.id = 'input-local-media-file';
      input.type = 'file';
      input.multiple = true;
      input.accept =
        'video/mp4,video/webm,video/ogg,video/quicktime,image/png,image/jpeg,image/webp,image/svg+xml,image/gif';
      input.className = 'hidden';
      document.body.appendChild(input);
    }
    this.fileInputEl = input;

    input.onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (files.length === 0) return;
      const center = getViewportCenterWorld(this.canvas);
      const centerWorldX = center.x;
      const centerWorldY = center.y;
      await this.handleMediaFilesList(files, centerWorldX, centerWorldY);
    };

    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray) {
      // 1. Local Video / Image button
      if (!document.getElementById('btn-more-local-media')) {
        const mediaBtn = document.createElement('button');
        mediaBtn.type = 'button';
        mediaBtn.id = 'btn-more-local-media';
        mediaBtn.className = 'omni-more-tray-item';
        mediaBtn.innerHTML = `
          <span class="omni-more-item-left">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><polygon points="10 8 16 12 10 16 10 8"/></svg>
            <span>Local Video / Image</span>
          </span>
          <span class="omni-more-shortcut">Drop</span>
        `;
        mediaBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          moreTray.classList.add('hidden');
          this.fileInputEl?.click();
        });
        moreTray.appendChild(mediaBtn);
      }

      // 2. Borderless Live Camera Feed button
      if (!document.getElementById('btn-more-live-camera')) {
        const camBtn = document.createElement('button');
        camBtn.type = 'button';
        camBtn.id = 'btn-more-live-camera';
        camBtn.className = 'omni-more-tray-item';
        camBtn.innerHTML = `
          <span class="omni-more-item-left">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
            <span>Borderless Live Camera</span>
          </span>
          <span class="omni-more-shortcut">Alt+C</span>
        `;
        camBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          moreTray.classList.add('hidden');
          this.openCameraSourceModal();
        });
        moreTray.appendChild(camBtn);
      }
    }

    // Keyboard shortcut: Alt+C opens Live Camera Source Picker
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'MATH-FIELD' || e.target?.isContentEditable) {
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        this.openCameraSourceModal();
      }
    });

    if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
      navigator.mediaDevices.addEventListener('devicechange', () => {
        this.refreshVideoInputDevices();
      });
    }
  }

  /**
   * ============================================================================
   * BORDERLESS LIVE CAMERA & SOURCE PICKER ENGINE
   * ============================================================================
   */
  injectCameraSourceModal() {
    document.getElementById('omni-camera-source-modal')?.remove();

    const modal = document.createElement('div');
    modal.id = 'omni-camera-source-modal';
    modal.className = 'omni-camera-modal hidden';
    modal.setAttribute('role', 'dialog');
    modal.innerHTML = `
      <div class="latex-modal-header">
        <div>
          <h3 class="latex-modal-title" style="display:inline-flex;align-items:center;gap:6px;">${VECTOR_ICONS.camera}<span>Borderless Live Camera &amp; Source Picker</span></h3>
          <p class="latex-modal-subtitle">
            Pick any connected webcam, USB/tethered phone camera, or document camera. Spawns with zero borders so you can draw directly over the live feed!
          </p>
        </div>
        <button id="btn-close-camera-modal" type="button" class="qa-btn qa-btn-dismiss">✕</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:6px;">
        <label style="font-size:11px;font-weight:800;color:#93c5fd;text-transform:uppercase;">
          Select Video Input Source
        </label>
        <div style="display:flex;gap:6px;">
          <select id="select-camera-modal-source" class="omni-web-url-input" style="flex:1;cursor:pointer;">
            <option value="">Default Camera</option>
          </select>
          <button id="btn-refresh-camera-sources" type="button" class="top-pill-btn" title="Refresh Connected Cameras" style="display:inline-flex;align-items:center;gap:4px;">
            ${VECTOR_ICONS.refresh}<span>Refresh</span>
          </button>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <label style="font-size:12px;font-weight:700;color:#e2e8f0;display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
          <input type="checkbox" id="chk-camera-modal-mirror" checked />
          <span>Mirror Horizontally</span>
        </label>
        <div class="segmented-pill-group">
          <button type="button" class="seg-pill-btn active" data-cam-shape="rect">Rectangular</button>
          <button type="button" class="seg-pill-btn" data-cam-shape="circle">Circle PIP</button>
        </div>
      </div>

      <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:6px;border-top:1px solid var(--border-subtle);">
        <button id="btn-cancel-camera-modal" type="button" class="top-pill-btn">Cancel</button>
        <button id="btn-start-live-camera" type="button" class="top-pill-btn top-pill-blue" style="display:inline-flex;align-items:center;gap:4px;">
          ${VECTOR_ICONS.camera}<span>Start Borderless Camera</span>
        </button>
      </div>
    `;

    document.body.appendChild(modal);
    this.cameraModalEl = modal;
    this.cameraModalSelectEl = document.getElementById('select-camera-modal-source');
    this.cameraModalMirrorChk = document.getElementById('chk-camera-modal-mirror');
    this.selectedModalCameraShape = 'rect';

    document.getElementById('btn-close-camera-modal')?.addEventListener('click', () => {
      modal.classList.add('hidden');
    });
    document.getElementById('btn-cancel-camera-modal')?.addEventListener('click', () => {
      modal.classList.add('hidden');
    });
    document.getElementById('btn-refresh-camera-sources')?.addEventListener('click', () => {
      this.refreshVideoInputDevices(true);
    });

    modal.querySelectorAll('[data-cam-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedModalCameraShape = btn.getAttribute('data-cam-shape') || 'rect';
        modal.querySelectorAll('[data-cam-shape]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
      });
    });

    document.getElementById('btn-start-live-camera')?.addEventListener('click', async () => {
      const deviceId = this.cameraModalSelectEl?.value || '';
      const mirrored = Boolean(this.cameraModalMirrorChk?.checked);
      modal.classList.add('hidden');
      await this.spawnLiveCameraOnBoard({
        deviceId,
        mirrored,
        shape: this.selectedModalCameraShape
      });
    });
  }

  async openCameraSourceModal() {
    if (!this.cameraModalEl) return;
    this.cameraModalEl.classList.remove('hidden');
    await this.refreshVideoInputDevices(true);
  }

  async refreshVideoInputDevices(requestPermissionIfBlank = false) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      if (this.onToast) this.onToast('Camera API unavailable in this browser context');
      return [];
    }

    try {
      let devices = await navigator.mediaDevices.enumerateDevices();
      let videoInputs = devices.filter((d) => d.kind === 'videoinput');

      // If browser hides device labels until permission is granted, briefly request video permission
      if (
        requestPermissionIfBlank &&
        (videoInputs.length === 0 || videoInputs.every((d) => !d.label))
      ) {
        try {
          const tempStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
          });
          tempStream.getTracks().forEach((t) => t.stop());
          devices = await navigator.mediaDevices.enumerateDevices();
          videoInputs = devices.filter((d) => d.kind === 'videoinput');
        } catch (_) {
          // User may have declined or camera is busy; continue with available list
        }
      }

      this.availableVideoDevices = videoInputs;

      if (this.cameraModalSelectEl) {
        const prevVal = this.cameraModalSelectEl.value;
        this.cameraModalSelectEl.innerHTML = '';
        if (videoInputs.length === 0) {
          const opt = document.createElement('option');
          opt.value = '';
          opt.textContent = 'Default Camera';
          this.cameraModalSelectEl.appendChild(opt);
        } else {
          videoInputs.forEach((dev, idx) => {
            const opt = document.createElement('option');
            opt.value = dev.deviceId;
            opt.textContent = dev.label || `Camera Source ${idx + 1}`;
            this.cameraModalSelectEl.appendChild(opt);
          });
          if (prevVal && videoInputs.some((d) => d.deviceId === prevVal)) {
            this.cameraModalSelectEl.value = prevVal;
          }
        }
      }

      // Also update any active floating HUD camera dropdowns on the board
      this.cameraDomMap.forEach((entry) => {
        this.populateHudSourceDropdown(entry.sourceSelectEl, entry.deviceId);
      });

      return videoInputs;
    } catch (err) {
      console.warn('[OmniBoard Live Camera] enumerateDevices warning:', err);
      return [];
    }
  }

  populateHudSourceDropdown(selectEl, activeDeviceId = '') {
    if (!selectEl) return;
    selectEl.innerHTML = '';
    if (this.availableVideoDevices.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Default Camera';
      selectEl.appendChild(opt);
      return;
    }
    this.availableVideoDevices.forEach((dev, idx) => {
      const opt = document.createElement('option');
      opt.value = dev.deviceId;
      opt.textContent = dev.label || `Camera ${idx + 1}`;
      selectEl.appendChild(opt);
    });
    if (activeDeviceId && this.availableVideoDevices.some((d) => d.deviceId === activeDeviceId)) {
      selectEl.value = activeDeviceId;
    }
  }

  async openMediaStreamForDevice(deviceId = '') {
    const constraints = {
      audio: false,
      video: deviceId
        ? {
            deviceId: { exact: deviceId },
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          }
        : {
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          }
    };
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (_) {
      // Fallback if 1080p or exact device constraint is rejected
      return await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: deviceId ? { deviceId: { ideal: deviceId } } : true
      });
    }
  }

  async spawnLiveCameraOnBoard({ deviceId = '', mirrored = true, shape = 'rect' } = {}) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (this.onToast) this.onToast('WebRTC getUserMedia is not supported in this browser');
      return null;
    }

    try {
      const stream = await this.openMediaStreamForDevice(deviceId);
      await this.refreshVideoInputDevices(false);

      const videoTrack = stream.getVideoTracks()[0];
      const settings = videoTrack?.getSettings?.() || {};
      const activeDeviceId = settings.deviceId || deviceId || '';

      const rawW = Number(settings.width) || 640;
      const rawH = Number(settings.height) || 360;
      const isCircle = shape === 'circle';
      const w = isCircle ? 320 : 560;
      const h = isCircle ? 320 : Math.round((560 * rawH) / Math.max(1, rawW));

      const center = getViewportCenterWorld(this.canvas);
      const centerWorldX = center.x;
      const centerWorldY = center.y;

      const omniId = generateOmniId('live-camera');
      const { fabric } = window;

      // Invisible, borderless Fabric proxy so the camera feed has ZERO borders on the board
      const proxyRect = new fabric.Rect({
        left: Math.round(centerWorldX - w / 2),
        top: Math.round(centerWorldY - h / 2),
        width: w,
        height: h,
        fill: 'rgba(0, 0, 0, 0.001)',
        stroke: 'transparent',
        strokeWidth: 0,
        opacity: 0.001,
        hasBorders: false,
        cornerColor: '#38bdf8',
        cornerStrokeColor: '#0f172a',
        cornerSize: 10,
        transparentCorners: false,
        lockRotation: true,
        perPixelTargetFind: false
      });

      stampOmniMetadata(proxyRect, {
        omniId,
        omniType: 'live-camera',
        autoContrast: false
      });

      proxyRect.set({
        mediaMeta: {
          kind: 'camera',
          deviceId: activeDeviceId,
          mirrored: Boolean(mirrored),
          shape: isCircle ? 'circle' : 'rect',
          width: w,
          height: h
        },
        fill: 'rgba(0, 0, 0, 0.001)',
        stroke: 'transparent',
        strokeWidth: 0,
        opacity: 0.001,
        hasBorders: false,
        lockRotation: true
      });

      this.canvas.add(proxyRect);
      this.canvas.sendToBack(proxyRect);
      this.canvas.discardActiveObject();
      this.canvas.requestRenderAll();

      this.mountLiveCameraDom(proxyRect, stream);

      this.boardManager.checkElasticBoundsForObject(proxyRect);
      this.boardManager.updateSelectionTelemetry();
      historyManager.saveState('camera:spawned');
      this.boardManager.scheduleThumbnailUpdate();

      if (this.onToast) {
        this.onToast(
          'Borderless Live Camera Active — Switch sources anytime & draw directly over the video!'
        );
      }
      return proxyRect;
    } catch (err) {
      if (this.onToast) {
        this.onToast(`Could not start camera: ${err.message || 'Permission denied'}`);
      }
      return null;
    }
  }

  mountLiveCameraDom(proxyObj, existingStream = null) {
    if (!proxyObj || !isLiveCameraObject(proxyObj)) return;
    this.ensureVideoStageContainers();

    const omniId = proxyObj.omniId;
    const meta = proxyObj.mediaMeta || {};

    proxyObj.set({
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
      opacity: 0.001,
      hasBorders: false,
      lockRotation: true
    });

    let entry = this.cameraDomMap.get(omniId);
    if (!entry) {
      const cardEl = document.createElement('div');
      cardEl.className = `omni-live-camera-card ${meta.shape === 'circle' ? 'shape-circle' : ''}`;
      cardEl.dataset.omniId = omniId;

      const videoEl = document.createElement('video');
      videoEl.autoplay = true;
      videoEl.playsInline = true;
      videoEl.muted = true;
      if (meta.mirrored !== false) {
        videoEl.classList.add('mirrored');
      }
      cardEl.appendChild(videoEl);
      this.videoStageEl.appendChild(cardEl);

      const hudBarEl = document.createElement('div');
      hudBarEl.className = 'omni-video-transport-bar';
      hudBarEl.innerHTML = `
        <select class="omni-camera-source-select" title="Switch Live Camera Input Source"></select>
        <button type="button" class="omni-vctrl-btn btn-cam-mirror ${meta.mirrored !== false ? 'active' : ''}" title="Mirror Camera Horizontally"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.flipH}<span>Mirror</span></span></button>
        <button type="button" class="omni-vctrl-btn btn-cam-shape" title="Toggle Rectangular vs. Circle PIP Mask">${meta.shape === 'circle' ? `<span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.circle}<span>Circle</span></span>` : `<span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.rectangle}<span>Rect</span></span>`}</button>
        <button type="button" class="omni-vctrl-btn btn-cam-freeze" title="Freeze / Resume Live Camera Frame"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.freeze}<span>Freeze</span></span></button>
        <button type="button" class="omni-vctrl-btn btn-cam-snap" title="Capture Current Camera Frame as a Board Image"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.camera}<span>Snap</span></span></button>
        <button type="button" class="omni-vctrl-btn btn-cam-move" title="Select Camera Area to Move or Resize Corners"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.move}<span>Move</span></span></button>
        <button type="button" class="omni-vctrl-btn danger btn-cam-close" title="Turn Off &amp; Remove Camera">✕</button>
      `;
      this.videoHudEl.appendChild(hudBarEl);

      const sourceSelectEl = hudBarEl.querySelector('.omni-camera-source-select');
      const mirrorBtn = hudBarEl.querySelector('.btn-cam-mirror');
      const shapeBtn = hudBarEl.querySelector('.btn-cam-shape');
      const freezeBtn = hudBarEl.querySelector('.btn-cam-freeze');
      const snapBtn = hudBarEl.querySelector('.btn-cam-snap');
      const moveBtn = hudBarEl.querySelector('.btn-cam-move');
      const closeBtn = hudBarEl.querySelector('.btn-cam-close');

      entry = {
        cardEl,
        videoEl,
        hudBarEl,
        sourceSelectEl,
        stream: existingStream,
        deviceId: meta.deviceId || '',
        mirrored: meta.mirrored !== false,
        shape: meta.shape || 'rect',
        frozen: false
      };
      this.cameraDomMap.set(omniId, entry);

      this.populateHudSourceDropdown(sourceSelectEl, entry.deviceId);

      if (existingStream) {
        videoEl.srcObject = existingStream;
        videoEl.play().catch(() => {});
      } else {
        this.switchCameraStreamSource(omniId, entry.deviceId, false);
      }

      // Live Camera Source Switching
      sourceSelectEl.addEventListener('change', async (e) => {
        e.stopPropagation();
        const nextDeviceId = e.target.value;
        await this.switchCameraStreamSource(omniId, nextDeviceId, true);
      });

      mirrorBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        entry.mirrored = !entry.mirrored;
        videoEl.classList.toggle('mirrored', entry.mirrored);
        mirrorBtn.classList.toggle('active', entry.mirrored);
        if (proxyObj.mediaMeta) proxyObj.mediaMeta.mirrored = entry.mirrored;
      });

      shapeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        entry.shape = entry.shape === 'circle' ? 'rect' : 'circle';
        cardEl.classList.toggle('shape-circle', entry.shape === 'circle');
        shapeBtn.innerHTML = entry.shape === 'circle' ? `<span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.circle}<span>Circle</span></span>` : `<span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.rectangle}<span>Rect</span></span>`;
        if (proxyObj.mediaMeta) proxyObj.mediaMeta.shape = entry.shape;
      });

      freezeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        entry.frozen = !entry.frozen;
        if (entry.frozen) {
          videoEl.pause();
          freezeBtn.classList.add('active');
          freezeBtn.textContent = '▶ Resume';
        } else {
          videoEl.play().catch(() => {});
          freezeBtn.classList.remove('active');
          freezeBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.freeze}<span>Freeze</span></span>`;
        }
      });

      snapBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.captureCameraSnapshotToBoard(omniId, proxyObj);
      });

      moveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        store.setState({ activeTool: 'select' }, 'tool:changed');
        const target = this.canvas.getObjects().find((o) => o.omniId === omniId);
        if (target) {
          this.canvas.setActiveObject(target);
          this.canvas.requestRenderAll();
          if (this.onToast) {
            this.onToast('Drag camera feed to move or pull corner handles to resize');
          }
        }
      });

      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.removeLiveCameraById(omniId, true);
      });
    }

    this.syncSingleCameraTransform(proxyObj, entry);
  }

  async switchCameraStreamSource(omniId, newDeviceId, showToast = true) {
    const entry = this.cameraDomMap.get(omniId);
    if (!entry) return;

    try {
      const nextStream = await this.openMediaStreamForDevice(newDeviceId);
      if (entry.stream) {
        entry.stream.getTracks().forEach((t) => t.stop());
      }
      entry.stream = nextStream;
      entry.deviceId = newDeviceId;
      entry.videoEl.srcObject = nextStream;
      await entry.videoEl.play().catch(() => {});

      const targetObj = this.canvas.getObjects().find((o) => o.omniId === omniId);
      if (targetObj && targetObj.mediaMeta) {
        targetObj.mediaMeta.deviceId = newDeviceId;
      }

      await this.refreshVideoInputDevices(false);
      if (showToast && this.onToast) {
        const selectedOpt =
          entry.sourceSelectEl?.options[entry.sourceSelectEl.selectedIndex];
        this.onToast(`Switched to ${selectedOpt?.textContent || 'Camera Source'}`);
      }
    } catch (err) {
      if (showToast && this.onToast) {
        this.onToast(`Could not switch camera source: ${err.message || err}`);
      }
    }
  }

  captureCameraSnapshotToBoard(omniId, proxyObj) {
    const entry = this.cameraDomMap.get(omniId);
    if (!entry || !entry.videoEl.videoWidth) return;

    const vw = entry.videoEl.videoWidth;
    const vh = entry.videoEl.videoHeight;
    const offCanvas = document.createElement('canvas');
    offCanvas.width = vw;
    offCanvas.height = vh;
    const ctx = offCanvas.getContext('2d');

    if (entry.mirrored) {
      ctx.translate(vw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(entry.videoEl, 0, 0, vw, vh);
    const dataUrl = offCanvas.toDataURL('image/png');

    const { fabric } = window;
    fabric.Image.fromURL(dataUrl, (imgObj) => {
      const worldW = (proxyObj.width || 560) * (proxyObj.scaleX || 1);
      const scale = worldW / vw;

      imgObj.set({
        left: (proxyObj.left || 0) + 28,
        top: (proxyObj.top || 0) + 28,
        scaleX: scale,
        scaleY: scale
      });

      stampOmniMetadata(imgObj, {
        omniId: generateOmniId('cam-snap'),
        omniType: 'local-image',
        autoContrast: false
      });

      applyObjectInteractionState(imgObj);
      this.canvas.add(imgObj);
      this.canvas.setActiveObject(imgObj);
      this.canvas.requestRenderAll();
      historyManager.saveState('camera:snapshot');
      this.boardManager.scheduleThumbnailUpdate();

      if (this.onToast) {
        this.onToast('Captured High-Res Camera Frame to Board!');
      }
    });
  }

  syncSingleCameraTransform(proxyObj, entry) {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const panX = vpt[4] || 0;
    const panY = vpt[5] || 0;

    const worldW = (proxyObj.width || 560) * (proxyObj.scaleX || 1);
    const worldH = (proxyObj.height || 315) * (proxyObj.scaleY || 1);
    const screenLeft = (proxyObj.left || 0) * zoom + panX;
    const screenTop = (proxyObj.top || 0) * zoom + panY;
    const screenW = Math.max(120, worldW * zoom);
    const screenH = Math.max(90, worldH * zoom);

    Object.assign(entry.cardEl.style, {
      left: `${screenLeft.toFixed(1)}px`,
      top: `${screenTop.toFixed(1)}px`,
      width: `${screenW.toFixed(1)}px`,
      height: `${screenH.toFixed(1)}px`
    });

    const barW = entry.hudBarEl.offsetWidth || 480;
    const barLeft = screenLeft + (screenW - barW) / 2;
    const barTop = screenTop + screenH + 8;

    Object.assign(entry.hudBarEl.style, {
      left: `${Math.max(8, barLeft).toFixed(1)}px`,
      top: `${barTop.toFixed(1)}px`
    });
  }

  removeLiveCameraById(omniId, saveHistory = true) {
    const entry = this.cameraDomMap.get(omniId);
    if (entry) {
      if (entry.stream) {
        entry.stream.getTracks().forEach((t) => t.stop());
      }
      entry.videoEl.srcObject = null;
      entry.cardEl.remove();
      entry.hudBarEl.remove();
      this.cameraDomMap.delete(omniId);
    }
    const target = this.canvas.getObjects().find((o) => o.omniId === omniId);
    if (target) {
      this.canvas.remove(target);
      this.canvas.requestRenderAll();
    }
    if (saveHistory) {
      historyManager.saveState('camera:removed');
      this.boardManager.scheduleThumbnailUpdate();
    }
  }

  /**
   * ============================================================================
   * LOCAL DRAG-AND-DROP VIDEO & IMAGE ENGINE
   * ============================================================================
   */
  initDragAndDropAndPasteListeners() {
    let banner = document.getElementById('omni-drop-overlay-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'omni-drop-overlay-banner';
      banner.className = 'omni-drop-overlay-banner hidden';
      banner.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:8px;">${VECTOR_ICONS.media}<span>Drop PDF Documents, Videos, or Images Onto OmniBoard</span></span>
        <span style="font-size:13.5px;font-weight:600;color:#93c5fd;">
          PDF slides import cleanly as vector pages • Videos play inline with Draw-Over • Images spawn as movable layers
        </span>
      `;
      document.body.appendChild(banner);
    }

    let lastDragActivity = 0;
    let dragWatchdog = null;

    const hideDropOverlay = () => {
      lastDragActivity = 0;
      document.body.classList.remove('is-dragging-files-active');
      banner.classList.add('hidden');
      if (dragWatchdog) {
        window.clearInterval(dragWatchdog);
        dragWatchdog = null;
      }
    };

    const showDropOverlay = () => {
      lastDragActivity = Date.now();
      document.body.classList.add('is-dragging-files-active');
      banner.classList.remove('hidden');
      // Safety net: `dragover` repeats continuously during a real drag. If it stops
      // (drop landed on an iframe/inner handler that swallowed the event, drag was
      // cancelled, or the pointer left the window), force the overlay away so it can
      // never stay stuck on screen.
      if (!dragWatchdog) {
        dragWatchdog = window.setInterval(() => {
          if (!lastDragActivity || Date.now() - lastDragActivity > 1200) {
            hideDropOverlay();
          }
        }, 250);
      }
    };

    // Exposed so other modules (board drop routing, PDF import) can clear the overlay.
    this.hideDropOverlay = hideDropOverlay;
    this.showDropOverlay = showDropOverlay;

    const dragHasFiles = (e) =>
      Boolean(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'));

    window.addEventListener('dragenter', (e) => {
      if (!dragHasFiles(e)) return;
      e.preventDefault();
      showDropOverlay();
    });

    window.addEventListener('dragover', (e) => {
      if (!dragHasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (banner.classList.contains('hidden')) {
        showDropOverlay();
      } else {
        lastDragActivity = Date.now();
      }
    });

    window.addEventListener('dragleave', (e) => {
      if (!dragHasFiles(e)) return;
      // relatedTarget is null when the pointer leaves the browser window entirely.
      if (!e.relatedTarget) hideDropOverlay();
    });

    window.addEventListener('dragend', hideDropOverlay);

    window.addEventListener('drop', async (e) => {
      hideDropOverlay();

      if (!e.dataTransfer || !e.dataTransfer.files || e.dataTransfer.files.length === 0) {
        return;
      }
      const files = Array.from(e.dataTransfer.files);
      const pdfFiles = files.filter(
        (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
      );
      const mediaFiles = files.filter(
        (f) =>
          f.type.startsWith('video/') ||
          f.type.startsWith('image/') ||
          /\.(mp4|webm|ogg|mov|mkv|png|jpe?g|webp|svg|gif)$/i.test(f.name)
      );

      if (pdfFiles.length > 0 || mediaFiles.length > 0) {
        e.preventDefault();
        e.stopPropagation();
      }

      // Handle PDF drops directly and reliably (unless the board drop router already did)
      if (pdfFiles.length > 0 && !e.__omniPdfHandled) {
        const pdfFeature = this.boardManager?.features?.get('pdf-import-export');
        if (pdfFeature && typeof pdfFeature.importPdfDocument === 'function') {
          for (const pdfFile of pdfFiles) {
            await pdfFeature.importPdfDocument(pdfFile);
          }
        } else {
          const pdfInput = document.getElementById('input-import-pdf-file');
          if (pdfInput) {
            const dt = new DataTransfer();
            pdfFiles.forEach((f) => dt.items.add(f));
            pdfInput.files = dt.files;
            pdfInput.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      }

      // Handle Media drops
      if (mediaFiles.length > 0) {
        const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
        const zoom = vpt[0] || 1;
        const worldX = (sx - vpt[4]) / zoom;
        const worldY = (sy - vpt[5]) / zoom;

        await this.handleMediaFilesList(mediaFiles, worldX, worldY);
      }
    });

    window.addEventListener('paste', async (e) => {
      const activeCanvasObj = this.canvas.getActiveObject();
      if (activeCanvasObj && activeCanvasObj.isEditing) return;
      const tag = (e.target && e.target.tagName) || '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'MATH-FIELD' ||
        e.target?.isContentEditable
      ) {
        return;
      }

      this.boardManager.__pasteEventFired = true;

      const items = Array.from(e.clipboardData?.items || []);
      const directFiles = Array.from(e.clipboardData?.files || []);
      const itemFiles = items
        .filter(
          (item) =>
            item.kind === 'file' &&
            (item.type.startsWith('image/') || item.type.startsWith('video/'))
        )
        .map((item) => item.getAsFile())
        .filter(Boolean);

      const mediaFiles =
        itemFiles.length > 0
          ? itemFiles
          : directFiles.filter(
              (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
            );

      // 1. External Image/Video in OS Clipboard ALWAYS overrides old internal copied strokes!
      if (mediaFiles.length > 0) {
        e.preventDefault();
        this.boardManager.clipboardSerialized = null;
        const center = getViewportCenterWorld(this.canvas);
        const cx = center.x;
        const cy = center.y;
        await this.handleMediaFilesList(mediaFiles, cx, cy);
        return;
      }

      // 2. If no external image/video and not a web embed URL, paste internal OmniBoard strokes!
      const plainText = (e.clipboardData?.getData('text/plain') || '').trim();
      const isExternalUrl = /^https?:\/\//i.test(plainText);
      if (
        !isExternalUrl &&
        this.boardManager.clipboardSerialized &&
        this.boardManager.clipboardSerialized.length > 0
      ) {
        e.preventDefault();
        this.boardManager.pasteClipboardSelection();
      }
    });
  }

  async handleMediaFilesList(files, baseWorldX, baseWorldY) {
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const offset = i * 34;
      const isVideo =
        file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|mkv)$/i.test(file.name);
      const isImage =
        file.type.startsWith('image/') || /\.(png|jpe?g|webp|svg|gif)$/i.test(file.name);

      if (isImage) {
        await this.spawnLocalImageOnCanvas(file, baseWorldX + offset, baseWorldY + offset);
      } else if (isVideo) {
        await this.spawnLocalVideoOnCanvas(file, baseWorldX + offset, baseWorldY + offset);
      }
    }
  }

  spawnLocalImageOnCanvas(file, worldCenterX, worldCenterY) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = String(evt.target?.result || '');
        if (!dataUrl) {
          resolve(null);
          return;
        }
        const { fabric } = window;
        fabric.Image.fromURL(dataUrl, (imgObj) => {
          if (!imgObj || !imgObj.width) {
            if (this.onToast) this.onToast(`Could not decode image: ${file.name}`);
            resolve(null);
            return;
          }

          const maxDim = 620;
          const naturalW = imgObj.width || 400;
          const naturalH = imgObj.height || 300;
          const scale =
            Math.max(naturalW, naturalH) > maxDim
              ? maxDim / Math.max(naturalW, naturalH)
              : 1;

          const placedW = naturalW * scale;
          const placedH = naturalH * scale;
          const omniId = generateOmniId('local-image');

          imgObj.set({
            left: Math.round(worldCenterX - placedW / 2),
            top: Math.round(worldCenterY - placedH / 2),
            scaleX: Number(scale.toFixed(4)),
            scaleY: Number(scale.toFixed(4))
          });

          stampOmniMetadata(imgObj, {
            omniId,
            omniType: 'local-image',
            autoContrast: false
          });

          imgObj.set('mediaMeta', {
            kind: 'image',
            fileName: file.name || 'Dropped Image',
            naturalWidth: naturalW,
            naturalHeight: naturalH
          });

          imgObj.__omniAllowSelect = false;
          applyObjectInteractionState(imgObj);
          this.canvas.add(imgObj);
          this.canvas.requestRenderAll();

          this.boardManager.checkElasticBoundsForObject(imgObj);
          this.boardManager.updateSelectionTelemetry();
          historyManager.saveState('image:dropped');
          this.boardManager.scheduleThumbnailUpdate();

          if (this.onToast) {
            this.onToast(`Inserted Image: ${file.name}`);
          }
          resolve(imgObj);
        });
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  async spawnLocalVideoOnCanvas(file, worldCenterX, worldCenterY) {
    const blobUrl = URL.createObjectURL(file);
    const dims = await this.probeVideoDimensions(blobUrl);
    const maxW = 640;
    const maxH = 380;
    const ratio = Math.min(maxW / dims.width, maxH / dims.height, 1);
    const w = Math.max(280, Math.round(dims.width * ratio));
    const h = Math.max(160, Math.round(dims.height * ratio));

    const omniId = generateOmniId('local-video');
    this.runtimeBlobUrlMap.set(omniId, blobUrl);

    const { fabric } = window;
    const proxyRect = new fabric.Rect({
      left: Math.round(worldCenterX - w / 2),
      top: Math.round(worldCenterY - h / 2),
      width: w,
      height: h,
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
      opacity: 0.001,
      hasBorders: false,
      cornerColor: '#38bdf8',
      cornerStrokeColor: '#0f172a',
      cornerSize: 10,
      transparentCorners: false,
      lockRotation: true,
      perPixelTargetFind: false
    });

    stampOmniMetadata(proxyRect, {
      omniId,
      omniType: 'local-video',
      autoContrast: false
    });

    proxyRect.set({
      mediaMeta: {
        kind: 'video',
        fileName: file.name || 'Local Video.mp4',
        fileType: file.type || 'video/mp4',
        blobUrl,
        width: w,
        height: h
      },
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
      opacity: 0.001,
      hasBorders: false,
      lockRotation: true
    });

    this.canvas.add(proxyRect);
    this.canvas.sendToBack(proxyRect);
    this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();

    this.ensureVideoDomMounted(proxyRect);

    this.boardManager.checkElasticBoundsForObject(proxyRect);
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState('video:dropped');
    this.boardManager.scheduleThumbnailUpdate();

    if (this.onToast) {
      this.onToast(`Loaded Borderless Video "${file.name}"`);
    }
    return proxyRect;
  }

  probeVideoDimensions(blobUrl) {
    return new Promise((resolve) => {
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      tempVideo.muted = true;
      const finish = (vw, vh) => {
        tempVideo.removeAttribute('src');
        resolve({
          width: vw > 0 ? vw : 640,
          height: vh > 0 ? vh : 360
        });
      };
      const timer = setTimeout(() => finish(640, 360), 1200);
      tempVideo.onloadedmetadata = () => {
        clearTimeout(timer);
        finish(tempVideo.videoWidth, tempVideo.videoHeight);
      };
      tempVideo.onerror = () => {
        clearTimeout(timer);
        finish(640, 360);
      };
      tempVideo.src = blobUrl;
    });
  }

  ensureVideoDomMounted(proxyObj) {
    if (!proxyObj || !isLocalVideoObject(proxyObj)) return;
    this.ensureVideoStageContainers();

    const omniId = proxyObj.omniId;
    const meta = proxyObj.mediaMeta || {};
    const srcUrl = this.runtimeBlobUrlMap.get(omniId) || meta.blobUrl;
    if (!srcUrl) return;

    proxyObj.set({
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
      opacity: 0.001,
      hasBorders: false,
      lockRotation: true
    });

    let entry = this.videoDomMap.get(omniId);
    if (!entry) {
      const cardEl = document.createElement('div');
      cardEl.className = 'omni-local-video-card';
      cardEl.dataset.omniId = omniId;

      const videoEl = document.createElement('video');
      videoEl.src = srcUrl;
      videoEl.playsInline = true;
      videoEl.preload = 'auto';
      cardEl.appendChild(videoEl);
      this.videoStageEl.appendChild(cardEl);

      const hudBarEl = document.createElement('div');
      hudBarEl.className = 'omni-video-transport-bar';
      hudBarEl.innerHTML = `
        <button type="button" class="omni-vctrl-btn primary-play btn-v-play" title="Play / Pause Video">▶</button>
        <button type="button" class="omni-vctrl-btn btn-v-back" title="Step Back 5 Seconds">-5s</button>
        <button type="button" class="omni-vctrl-btn btn-v-fwd" title="Step Forward 5 Seconds">+5s</button>
        <input type="range" class="omni-video-scrubber" min="0" max="100" step="0.1" value="0" title="Scrub Video Timeline" />
        <span class="omni-video-time">0:00 / 0:00</span>
        <button type="button" class="omni-vctrl-btn btn-v-speed" title="Cycle Playback Speed">1x</button>
        <button type="button" class="omni-vctrl-btn btn-v-mute" title="Mute / Unmute Audio">${VECTOR_ICONS.volume}</button>
        <button type="button" class="omni-vctrl-btn btn-v-move" title="Select Video Area to Move or Resize Corners"><span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.move}<span>Move</span></span></button>
        <button type="button" class="omni-vctrl-btn danger btn-v-del" title="Remove Video">✕</button>
      `;
      this.videoHudEl.appendChild(hudBarEl);

      const playBtn = hudBarEl.querySelector('.btn-v-play');
      const backBtn = hudBarEl.querySelector('.btn-v-back');
      const fwdBtn = hudBarEl.querySelector('.btn-v-fwd');
      const scrubEl = hudBarEl.querySelector('.omni-video-scrubber');
      const timeEl = hudBarEl.querySelector('.omni-video-time');
      const speedBtn = hudBarEl.querySelector('.btn-v-speed');
      const muteBtn = hudBarEl.querySelector('.btn-v-mute');
      const moveBtn = hudBarEl.querySelector('.btn-v-move');
      const delBtn = hudBarEl.querySelector('.btn-v-del');

      entry = {
        cardEl,
        videoEl,
        hudBarEl,
        playBtn,
        scrubEl,
        timeEl,
        speedBtn,
        muteBtn,
        isScrubbing: false
      };
      this.videoDomMap.set(omniId, entry);

      const updateTimeUI = () => {
        const cur = videoEl.currentTime || 0;
        const dur = videoEl.duration || 0;
        timeEl.textContent = `${formatVideoTime(cur)} / ${formatVideoTime(dur)}`;
        if (!entry.isScrubbing && dur > 0) {
          scrubEl.value = String((cur / dur) * 100);
        }
      };

      videoEl.addEventListener('loadedmetadata', updateTimeUI);
      videoEl.addEventListener('timeupdate', updateTimeUI);
      videoEl.addEventListener('play', () => {
        playBtn.textContent = '⏸';
      });
      videoEl.addEventListener('pause', () => {
        playBtn.textContent = '▶';
      });
      videoEl.addEventListener('ended', () => {
        playBtn.textContent = '▶';
      });

      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (videoEl.paused) {
          videoEl.play().catch(() => {});
        } else {
          videoEl.pause();
        }
      });

      backBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        videoEl.currentTime = Math.max(0, (videoEl.currentTime || 0) - 5);
      });

      fwdBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dur = videoEl.duration || 0;
        videoEl.currentTime =
          dur > 0 ? Math.min(dur, (videoEl.currentTime || 0) + 5) : (videoEl.currentTime || 0) + 5;
      });

      scrubEl.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        entry.isScrubbing = true;
      });
      scrubEl.addEventListener('input', (e) => {
        e.stopPropagation();
        const dur = videoEl.duration || 0;
        if (dur > 0) {
          videoEl.currentTime = (Number(e.target.value) / 100) * dur;
          updateTimeUI();
        }
      });
      scrubEl.addEventListener('pointerup', (e) => {
        e.stopPropagation();
        entry.isScrubbing = false;
      });

      const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
      speedBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const currIdx = speeds.indexOf(videoEl.playbackRate);
        const nextSpeed = speeds[(currIdx + 1) % speeds.length] || 1;
        videoEl.playbackRate = nextSpeed;
        speedBtn.textContent = `${nextSpeed}x`;
      });

      muteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        videoEl.muted = !videoEl.muted;
        muteBtn.innerHTML = videoEl.muted ? VECTOR_ICONS.volumeX : VECTOR_ICONS.volume;
      });

      moveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        store.setState({ activeTool: 'select' }, 'tool:changed');
        const target = this.canvas.getObjects().find((o) => o.omniId === omniId);
        if (target) {
          this.canvas.setActiveObject(target);
          this.canvas.requestRenderAll();
        }
      });

      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.removeVideoById(omniId, true);
      });
    }

    this.syncSingleVideoTransform(proxyObj, entry);
  }

  syncSingleVideoTransform(proxyObj, entry) {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const panX = vpt[4] || 0;
    const panY = vpt[5] || 0;

    const worldW = (proxyObj.width || 640) * (proxyObj.scaleX || 1);
    const worldH = (proxyObj.height || 360) * (proxyObj.scaleY || 1);
    const screenLeft = (proxyObj.left || 0) * zoom + panX;
    const screenTop = (proxyObj.top || 0) * zoom + panY;
    const screenW = Math.max(180, worldW * zoom);
    const screenH = Math.max(100, worldH * zoom);

    Object.assign(entry.cardEl.style, {
      left: `${screenLeft.toFixed(1)}px`,
      top: `${screenTop.toFixed(1)}px`,
      width: `${screenW.toFixed(1)}px`,
      height: `${screenH.toFixed(1)}px`
    });

    const barW = entry.hudBarEl.offsetWidth || 420;
    const barLeft = screenLeft + (screenW - barW) / 2;
    const barTop = screenTop + screenH + 8;

    Object.assign(entry.hudBarEl.style, {
      left: `${Math.max(8, barLeft).toFixed(1)}px`,
      top: `${barTop.toFixed(1)}px`
    });
  }

  removeVideoById(omniId, saveHistory = true) {
    const entry = this.videoDomMap.get(omniId);
    if (entry) {
      entry.videoEl.pause();
      entry.cardEl.remove();
      entry.hudBarEl.remove();
      this.videoDomMap.delete(omniId);
    }
    const target = this.canvas.getObjects().find((o) => o.omniId === omniId);
    if (target) {
      this.canvas.remove(target);
      this.canvas.requestRenderAll();
    }
    if (saveHistory) {
      historyManager.saveState('video:removed');
      this.boardManager.scheduleThumbnailUpdate();
    }
  }

  reconcileAllVideosAndCamerasWithCanvas() {
    const objects = this.canvas.getObjects();
    const activeVideoIds = new Set();
    const activeCameraIds = new Set();

    objects.forEach((obj) => {
      if (isLocalVideoObject(obj) && obj.visible) {
        activeVideoIds.add(obj.omniId);
        this.ensureVideoDomMounted(obj);
      } else if (isLiveCameraObject(obj) && obj.visible) {
        activeCameraIds.add(obj.omniId);
        this.mountLiveCameraDom(obj);
      }
    });

    Array.from(this.videoDomMap.keys()).forEach((id) => {
      if (!activeVideoIds.has(id)) {
        const entry = this.videoDomMap.get(id);
        if (entry) {
          entry.videoEl.pause();
          entry.cardEl.remove();
          entry.hudBarEl.remove();
        }
        this.videoDomMap.delete(id);
      }
    });

    Array.from(this.cameraDomMap.keys()).forEach((id) => {
      if (!activeCameraIds.has(id)) {
        const entry = this.cameraDomMap.get(id);
        if (entry) {
          if (entry.stream) {
            entry.stream.getTracks().forEach((t) => t.stop());
          }
          entry.videoEl.srcObject = null;
          entry.cardEl.remove();
          entry.hudBarEl.remove();
        }
        this.cameraDomMap.delete(id);
      }
    });
  }

  bindCanvasLifecycleSync() {
    this.canvas.on('after:render', () => {
      this.reconcileAllVideosAndCamerasWithCanvas();
    });
  }
}

export function initLocalMediaDrop(omniApp) {
  return new LocalMediaDropFeature(omniApp);
}

export default initLocalMediaDrop;