/**
 * OmniBoard PWA — Task 4 Feature Plugin (Repaired & Upgraded):
 * Local Drag-and-Drop Video & Image Player with Simultaneous Draw-Over Mode
 * (`js/features/local-media-drop.js`)
 *
 * Capabilities:
 *  - Drag & drop any local video (.mp4, .webm, .ogg, .mov) or image (.png, .jpg, .webp, .svg, .gif)
 *    directly onto the board (also supports pasting clipboard images/screenshots via Ctrl+V)
 *  - Local Images spawn as true, high-DPI Fabric.js Image objects on #board-canvas (supports
 *    scaling, rotation, dark-mode inversion Ctrl+Shift+I, Infinite Cloner, Undo/Redo & PDF export)
 *  - Local Videos mount in a persistent under-canvas HTML5 <video> layer (z-index: 1) with a
 *    borderless Fabric proxy and a floating HUD control bar (Play/Pause, -5s/+5s frame step,
 *    timeline scrubber, speed 0.5x–2x, Mute, Move/Resize, and simultaneous Draw-Over inking)
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

export function isLocalVideoObject(obj) {
  if (!obj) return false;
  return obj.omniType === 'local-video' || Boolean(obj.mediaMeta && obj.mediaMeta.kind === 'video');
}

export function isLocalMediaObject(obj) {
  if (!obj) return false;
  return (
    obj.omniType === 'local-video' ||
    obj.omniType === 'local-image' ||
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

function injectLocalMediaStyles() {
  const existing = document.getElementById('omniboard-local-media-styles');
  if (existing) existing.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-local-media-styles';
  style.textContent = `
    /* Under-Canvas Video Stage (z-index: 1 sits above #grid-canvas and below #board-canvas so ink draws on top) */
    .omni-local-video-stage {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 1;
      overflow: hidden;
    }

    /* Borderless Video Surface */
    .omni-local-video-card {
      position: absolute;
      left: 0;
      top: 0;
      background: #000000;
      border: none !important;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.36);
      pointer-events: none;
      transform-origin: top left;
    }
    .omni-local-video-card.selected-ring {
      box-shadow: 0 0 0 2.5px #38bdf8, 0 12px 32px rgba(0, 0, 0, 0.45);
    }
    .omni-local-video-card video {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
      background: #000000;
      pointer-events: none;
    }

    /* Top HUD Layer for Floating Video Transport Controls (Always interactive even while drawing!) */
    .omni-local-video-hud-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 19;
      overflow: hidden;
    }
    .omni-video-transport-bar {
      position: absolute;
      display: flex;
      align-items: center;
      gap: 6px;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid rgba(56, 189, 248, 0.4);
      border-radius: 999px;
      padding: 5px 10px;
      pointer-events: auto;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.52);
      backdrop-filter: blur(10px);
      max-width: min(92vw, 680px);
    }
    .omni-vctrl-btn {
      background: rgba(51, 65, 85, 0.85);
      color: #f8fafc;
      border: none;
      border-radius: 999px;
      height: 26px;
      padding: 0 8px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      white-space: nowrap;
      transition: background 0.12s ease, transform 0.1s ease;
    }
    .omni-vctrl-btn:hover {
      background: #2563eb;
      color: #ffffff;
    }
    .omni-vctrl-btn.primary-play {
      background: #2563eb;
      color: #ffffff;
      min-width: 30px;
    }
    .omni-vctrl-btn.danger:hover {
      background: #ef4444;
      color: #ffffff;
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

    /* Full-Screen Drag-and-Drop Overlay Banner */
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
      pointer-events: none;
      backdrop-filter: blur(8px);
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

    // Map of active video DOM nodes keyed by Fabric object omniId
    this.videoDomMap = new Map(); // omniId -> { cardEl, videoEl, hudBarEl, playBtn, timeEl, scrubEl, speedBtn, muteBtn, isScrubbing }
    // Map of runtime Blob URLs so videos survive Undo/Redo and page switches within the session
    this.runtimeBlobUrlMap = new Map(); // omniId -> blobUrl

    ensureMediaPropsRegistered();
    injectLocalMediaStyles();
    this.ensureVideoStageContainers();
    this.initFilePickerAndTrayButton();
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

  initFilePickerAndTrayButton() {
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
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
      const zoom = vpt[0] || 1;
      const centerWorldX = (this.canvas.getWidth() / 2 - vpt[4]) / zoom;
      const centerWorldY = (this.canvas.getHeight() / 2 - vpt[5]) / zoom;
      await this.handleMediaFilesList(files, centerWorldX, centerWorldY);
    };

    // Add button inside "+ More Tools" tray
    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-local-media')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-more-local-media';
      btn.className = 'omni-more-tray-item';
      btn.innerHTML = `
        <span class="omni-more-item-left">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><polygon points="10 8 16 12 10 16 10 8"/></svg>
          <span>Local Video / Image</span>
        </span>
        <span class="omni-more-shortcut">Drop</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.fileInputEl?.click();
      });
      moreTray.appendChild(btn);
    }
  }

  initDragAndDropAndPasteListeners() {
    let banner = document.getElementById('omni-drop-overlay-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'omni-drop-overlay-banner';
      banner.className = 'omni-drop-overlay-banner hidden';
      banner.innerHTML = `
        <span>🎬 Drop Local Video or Image Files Onto OmniBoard</span>
        <span style="font-size:13.5px;font-weight:600;color:#93c5fd;">
          Videos play inline with live Draw-Over inking • Images spawn as movable vector-aligned layers
        </span>
      `;
      document.body.appendChild(banner);
    }

    let dragDepth = 0;

    window.addEventListener('dragenter', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) {
        return;
      }
      e.preventDefault();
      dragDepth += 1;
      banner.classList.remove('hidden');
    });

    window.addEventListener('dragover', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) {
        return;
      }
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });

    window.addEventListener('dragleave', (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) {
        return;
      }
      e.preventDefault();
      dragDepth -= 1;
      if (dragDepth <= 0) {
        dragDepth = 0;
        banner.classList.add('hidden');
      }
    });

    window.addEventListener('drop', async (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files || e.dataTransfer.files.length === 0) {
        return;
      }
      const files = Array.from(e.dataTransfer.files);
      // Allow PDF import plugin to handle .pdf drops if needed
      const mediaFiles = files.filter(
        (f) =>
          f.type.startsWith('video/') ||
          f.type.startsWith('image/') ||
          /\.(mp4|webm|ogg|mov|mkv|png|jpe?g|webp|svg|gif)$/i.test(f.name)
      );
      dragDepth = 0;
      banner.classList.add('hidden');

      if (mediaFiles.length === 0) return;
      e.preventDefault();
      e.stopPropagation();

      const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
      const zoom = vpt[0] || 1;
      const worldX = (sx - vpt[4]) / zoom;
      const worldY = (sy - vpt[5]) / zoom;

      await this.handleMediaFilesList(mediaFiles, worldX, worldY);
    });

    // Support Ctrl+V pasting screenshots or copied image files directly onto the board
    window.addEventListener('paste', async (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'MATH-FIELD' ||
        e.target?.isContentEditable
      ) {
        return;
      }
      const items = Array.from(e.clipboardData?.items || []);
      const mediaFiles = items
        .filter((item) => item.kind === 'file' && (item.type.startsWith('image/') || item.type.startsWith('video/')))
        .map((item) => item.getAsFile())
        .filter(Boolean);

      if (mediaFiles.length > 0) {
        e.preventDefault();
        const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
        const zoom = vpt[0] || 1;
        const cx = (this.canvas.getWidth() / 2 - vpt[4]) / zoom;
        const cy = (this.canvas.getHeight() / 2 - vpt[5]) / zoom;
        await this.handleMediaFilesList(mediaFiles, cx, cy);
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

  /**
   * 1. Spawns a dropped/selected local image directly onto the Fabric.js canvas as a native fabric.Image
   */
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
            if (this.onToast) this.onToast(`⚠️ Could not decode image: ${file.name}`);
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

          // Explicitly attach mediaMeta AFTER stampOmniMetadata so it is preserved
          imgObj.set('mediaMeta', {
            kind: 'image',
            fileName: file.name || 'Dropped Image',
            naturalWidth: naturalW,
            naturalHeight: naturalH
          });

          applyObjectInteractionState(imgObj);
          this.canvas.add(imgObj);
          this.canvas.setActiveObject(imgObj);
          store.setState({ activeTool: 'select' }, 'tool:changed');
          this.canvas.requestRenderAll();

          this.boardManager.checkElasticBoundsForObject(imgObj);
          this.boardManager.updateSelectionTelemetry();
          historyManager.saveState('image:dropped');
          this.boardManager.scheduleThumbnailUpdate();

          if (this.onToast) {
            this.onToast(`🖼 Inserted Image: ${file.name} (Draw over it or press Ctrl+Shift+I to invert!)`);
          }
          resolve(imgObj);
        });
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  /**
   * 2. Spawns a dropped/selected local video with an under-canvas HTML5 <video> element
   *    and a borderless Fabric proxy so ink draws directly on top of the playing/paused video!
   */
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

    // Explicitly set mediaMeta AFTER stampOmniMetadata so it is never lost!
    const mediaMeta = {
      kind: 'video',
      fileName: file.name || 'Local Video.mp4',
      fileType: file.type || 'video/mp4',
      blobUrl,
      width: w,
      height: h
    };

    proxyRect.set({
      mediaMeta,
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
      hasBorders: false,
      lockRotation: true
    });

    this.canvas.add(proxyRect);
    this.canvas.sendToBack(proxyRect);
    this.canvas.setActiveObject(proxyRect);
    this.canvas.requestRenderAll();

    this.ensureVideoDomMounted(proxyRect);

    this.boardManager.checkElasticBoundsForObject(proxyRect);
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState('video:dropped');
    this.boardManager.scheduleThumbnailUpdate();

    if (this.onToast) {
      this.onToast(
        `🎬 Loaded Video "${file.name}" — Use bottom bar to Play/Pause/Scrub & draw directly over the video!`
      );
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

    // Keep proxy borderless & transparent so it never shows an empty rectangle box
    proxyObj.set({
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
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
        <button type="button" class="omni-vctrl-btn btn-v-mute" title="Mute / Unmute Audio">🔊</button>
        <button type="button" class="omni-vctrl-btn btn-v-move" title="Select Video Frame to Move or Resize Corners">✥ Move</button>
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
        videoEl.currentTime = dur > 0 ? Math.min(dur, (videoEl.currentTime || 0) + 5) : (videoEl.currentTime || 0) + 5;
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
        muteBtn.textContent = videoEl.muted ? '🔇' : '🔊';
      });

      moveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        store.setState({ activeTool: 'select' }, 'tool:changed');
        const target = this.canvas.getObjects().find((o) => o.omniId === omniId);
        if (target) {
          this.canvas.setActiveObject(target);
          this.canvas.requestRenderAll();
          if (this.onToast) {
            this.onToast('✥ Drag video to move or pull corner handles to resize');
          }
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

    const isSelected = this.canvas.getActiveObject() === proxyObj;
    entry.cardEl.classList.toggle('selected-ring', isSelected);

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

  reconcileAllVideosWithCanvas() {
    const objects = this.canvas.getObjects();
    const activeVideoIds = new Set();

    objects.forEach((obj) => {
      if (isLocalVideoObject(obj) && obj.visible) {
        activeVideoIds.add(obj.omniId);
        this.ensureVideoDomMounted(obj);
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
  }

  bindCanvasLifecycleSync() {
    this.canvas.on('after:render', () => {
      this.reconcileAllVideosWithCanvas();
    });
  }
}

export function initLocalMediaDrop(omniApp) {
  return new LocalMediaDropFeature(omniApp);
}

export default initLocalMediaDrop;