/**
 * OmniBoard PWA — Module 1 (Parts 2, 3 & 4) + Teacher Laser-Only Student Lock & Live 3D Viewport Sync
 * (`js/features/collab-podcast-and-recovery.js`)
 *
 * Features:
 *  1. Teacher Restriction Toggle ("🔒 Lock Students to Laser-Only"):
 *     - Host can toggle student permissions at any time during a live session.
 *     - When locked, students cannot write, erase, spawn shapes, or move objects — their toolbar is
 *       locked to the disappearing Laser Pointer (`L`) and Hand Pan (`H`), and their laser strokes
 *       stream live to the Teacher's screen!
 *  2. Live 3D Viewport Synchronization:
 *     - Automatically mounts the 3D WebGL stage on the Student's screen when a 3D viewport is on the board.
 *     - Streams 30fps 3D camera orbit coordinates, Parametric Shape Knobs, z=f(x,y) 3D Equation Surfaces,
 *       Face/Edge labels, 3D Vectors, Cross-Section Slice Planes, and chunked .GLB binary meshes!
 *  3. Browser-Native "Podcast Mode" 60fps Screencaster + Global Error / Quota Recovery Modal.
 */

import { store } from '../core/state.js';
import { CUSTOM_FABRIC_PROPS, applyObjectInteractionState } from '../canvas/custom-objects.js';

const P2P_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;
const PODCAST_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`;
const SHIELD_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;

function encodeSignalToken(obj) {
  try {
    return btoa(unescape(encodeURIComponent(JSON.stringify(obj))));
  } catch (_) {
    return '';
  }
}

function decodeSignalToken(str) {
  try {
    return JSON.parse(decodeURIComponent(escape(atob(str.trim()))));
  } catch (_) {
    return null;
  }
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function formatDurationMMSS(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function injectCollabPodcastRecoveryStyles() {
  document.getElementById('omniboard-m1-suite-styles')?.remove();
  const style = document.createElement('style');
  style.id = 'omniboard-m1-suite-styles';
  style.textContent = `
    .omni-m1-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9700;
      background: rgba(2, 6, 23, 0.76);
      display: flex;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(8px);
      font-family: Inter, system-ui, sans-serif;
    }
    .omni-m1-modal-backdrop.hidden {
      display: none !important;
    }

    .omni-m1-card {
      width: min(640px, 94vw);
      max-height: 90vh;
      overflow-y: auto;
      background: var(--bg-panel, #0f172a);
      color: var(--text-primary, #f8fafc);
      border: 1.5px solid var(--border-subtle, #334155);
      border-radius: 18px;
      padding: 18px 20px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .omni-m1-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(148, 163, 184, 0.2);
      padding-bottom: 10px;
    }

    .omni-m1-title {
      font-size: 15px;
      font-weight: 800;
      display: flex;
      align-items: center;
      gap: 8px;
      color: #38bdf8;
    }

    .omni-m1-textarea {
      width: 100%;
      min-height: 62px;
      background: #090d16;
      color: #38bdf8;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 8px;
      font-family: var(--font-mono, monospace);
      font-size: 11px;
      resize: vertical;
      box-sizing: border-box;
      user-select: text !important;
      -webkit-user-select: text !important;
    }

    .omni-m1-btn-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .omni-m1-btn {
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #475569;
      border-radius: 8px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.12s ease;
    }
    .omni-m1-btn:hover {
      border-color: #38bdf8;
      background: #334155;
    }
    .omni-m1-btn.primary {
      background: #2563eb;
      border-color: #60a5fa;
      color: #ffffff;
    }
    .omni-m1-btn.danger {
      background: #dc2626;
      border-color: #f87171;
      color: #ffffff;
    }
    .omni-m1-btn.success {
      background: #059669;
      border-color: #34d399;
      color: #ffffff;
    }
    .omni-m1-btn.warning-lock {
      background: #d97706;
      border-color: #fbbf24;
      color: #ffffff;
    }

    /* Student Laser-Only Restriction Banner & Dock Lockout */
    .omni-student-lock-banner {
      position: fixed;
      top: 54px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 915;
      background: rgba(180, 83, 9, 0.95);
      color: #ffffff;
      border: 1.5px solid #fde047;
      border-radius: 999px;
      padding: 5px 16px;
      font-size: 11.5px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
      pointer-events: none;
    }
    .omni-student-lock-banner.hidden {
      display: none !important;
    }

    body.omni-student-laser-locked #main-dock .dock-tool-btn:not([data-tool="laser"]):not([data-tool="pan"]),
    body.omni-student-laser-locked #btn-dock-dedicated-line,
    body.omni-student-laser-locked #btn-dock-more-tools,
    body.omni-student-laser-locked #btn-clear-board,
    body.omni-student-laser-locked #btn-import-pdf {
      opacity: 0.25 !important;
      pointer-events: none !important;
      filter: grayscale(1);
    }

    body.omni-student-laser-locked .omni-3d-card .omni-3d-header,
    body.omni-student-laser-locked .omni-3d-card .omni-3d-spatial-bar,
    body.omni-student-laser-locked .omni-3d-card .omni-3d-shape-drawer,
    body.omni-student-laser-locked .omni-3d-card .omni-3d-vector-drawer,
    body.omni-student-laser-locked .omni-3d-card .omni-3d-clip-bar {
      pointer-events: none !important;
    }

    /* Floating Podcast Mode Recording Studio Bar */
    .omni-podcast-bar {
      position: fixed;
      top: 56px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 920;
      background: rgba(15, 23, 42, 0.94);
      border: 1.5px solid #ef4444;
      border-radius: 999px;
      padding: 6px 14px;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: #f8fafc;
      font-size: 12px;
      font-weight: 800;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(12px);
    }
    .omni-podcast-bar.hidden {
      display: none !important;
    }

    .omni-rec-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #ef4444;
      box-shadow: 0 0 10px #ef4444;
      animation: omniRecBlink 1s infinite alternate;
    }
    .omni-rec-dot.paused {
      background: #f59e0b;
      box-shadow: none;
      animation: none;
    }

    @keyframes omniRecBlink {
      from { opacity: 1; transform: scale(1); }
      to { opacity: 0.35; transform: scale(0.85); }
    }

    .omni-mic-meter {
      width: 54px;
      height: 7px;
      background: #1e293b;
      border-radius: 999px;
      overflow: hidden;
      border: 1px solid #334155;
    }
    .omni-mic-meter-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #10b981 0%, #f59e0b 75%, #ef4444 100%);
      transition: width 0.06s linear;
    }

    /* Remote Peer Cursor Indicator */
    .omni-remote-peer-cursor {
      position: fixed;
      z-index: 840;
      pointer-events: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      transform: translate(-4px, -4px);
      transition: left 0.04s linear, top 0.04s linear;
    }
    .omni-remote-peer-cursor.hidden {
      display: none !important;
    }
    .omni-remote-peer-badge {
      background: #ec4899;
      color: #ffffff;
      font-size: 9.5px;
      font-weight: 800;
      padding: 1px 6px;
      border-radius: 999px;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.45);
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);
}

export class CollabPodcastAndRecoveryFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.inkEngine = omniApp.boardManager.inkEngine;
    this.onToast = omniApp.showStatusToast;

    // Part 2: P2P WebRTC + Role & Student Restriction State
    this.rtcPeer = null;
    this.dataChannel = null;
    this.localBroadcast = null;
    this.isApplyingRemoteDelta = false;
    this.p2pStatus = 'Disconnected';
    this.peerRole = 'host'; // 'host' (Teacher) | 'guest' (Student)
    this.restrictStudentsToLaser = false;
    this.isLockedAsStudent = false;
    this.incomingBinaryChunks = new Map();

    // Part 3: Podcast Screencasting State
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRecording = false;
    this.isPaused = false;
    this.micMuted = false;
    this.recElapsedSec = 0;
    this.recTimerId = null;
    this.compositeCanvas = null;
    this.compositeRafId = null;
    this.audioCtx = null;
    this.micStream = null;
    this.micGainNode = null;

    // Part 4: Error Boundary & Storage Quota Recovery State
    this.lastSafeSnapshot = null;
    this.errorRecoveryOpen = false;

    injectCollabPodcastRecoveryStyles();
    this.injectUIControls();
    this.buildP2PCollabModal();
    this.buildStudentLaserLockBanner();
    this.buildPodcastStudioBar();
    this.buildErrorRecoveryModal();
    this.bindP2PCanvasAnd3DSyncHooks();
    this.installGlobalErrorAndStorageQuotaBoundary();
  }

  injectUIControls() {
    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-p2p-collab')) {
      const header = document.createElement('div');
      header.className = 'omni-more-tray-header';
      header.textContent = 'Collab, Podcast & Recovery';
      moreTray.appendChild(header);

      const p2pBtn = document.createElement('button');
      p2pBtn.type = 'button';
      p2pBtn.id = 'btn-more-p2p-collab';
      p2pBtn.className = 'omni-more-tray-item';
      p2pBtn.innerHTML = `
        <span class="omni-more-item-left">${P2P_SVG}<span>P2P Live Collab (WebRTC)</span></span>
        <span class="omni-more-shortcut" data-p2p-pill>P2P</span>
      `;
      p2pBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.openP2PModal();
      });

      const podBtn = document.createElement('button');
      podBtn.type = 'button';
      podBtn.id = 'btn-more-podcast-rec';
      podBtn.className = 'omni-more-tray-item';
      podBtn.innerHTML = `
        <span class="omni-more-item-left">${PODCAST_SVG}<span>Podcast Screen Recorder</span></span>
        <span class="omni-more-shortcut">REC</span>
      `;
      podBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.togglePodcastStudioBar();
      });

      const recovBtn = document.createElement('button');
      recovBtn.type = 'button';
      recovBtn.id = 'btn-more-emergency-backup';
      recovBtn.className = 'omni-more-tray-item';
      recovBtn.innerHTML = `
        <span class="omni-more-item-left">${SHIELD_SVG}<span>Emergency JSON Backup</span></span>
        <span class="omni-more-shortcut">SAFE</span>
      `;
      recovBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.downloadEmergencyBoardSnapshot('manual-safe-backup');
      });

      moreTray.append(p2pBtn, podBtn, recovBtn);
    }
  }

  buildStudentLaserLockBanner() {
    document.getElementById('omni-student-lock-banner')?.remove();
    const banner = document.createElement('div');
    banner.id = 'omni-student-lock-banner';
    banner.className = 'omni-student-lock-banner hidden';
    banner.innerHTML = `
      <span>🔒 View-Only Classroom Mode: Teacher restricted board to <strong>Laser Pointer (L)</strong> &amp; <strong>Pan (H)</strong></span>
    `;
    document.body.appendChild(banner);
    this.studentLockBannerEl = banner;

    // Enforce Laser/Pan tool whenever Student Lock is active
    store.on('tool:changed', (st) => {
      if (
        this.isLockedAsStudent &&
        st.activeTool !== 'laser' &&
        st.activeTool !== 'pan'
      ) {
        store.setState({ activeTool: 'laser' }, 'tool:changed');
      }
    });
  }

  applyStudentLaserLockState(locked) {
    this.isLockedAsStudent = Boolean(locked);
    document.body.classList.toggle('omni-student-laser-locked', this.isLockedAsStudent);
    this.studentLockBannerEl?.classList.toggle('hidden', !this.isLockedAsStudent);

    if (this.isLockedAsStudent) {
      this.canvas.discardActiveObject();
      this.canvas.selection = false;
      store.setState({ activeTool: 'laser' }, 'tool:changed');
      this.onToast?.('🔒 Teacher enabled Laser-Only Mode — Use the Laser tool to point things out!');
    } else {
      this.onToast?.('🔓 Teacher unlocked full board editing!');
    }
  }

  buildP2PCollabModal() {
    document.getElementById('omni-p2p-collab-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'omni-p2p-collab-modal';
    modal.className = 'omni-m1-modal-backdrop hidden';

    modal.innerHTML = `
      <div class="omni-m1-card" role="dialog" aria-label="P2P WebRTC Collaboration">
        <div class="omni-m1-header">
          <div class="omni-m1-title">${P2P_SVG}<span>Serverless P2P Live Board &amp; 3D Collaboration</span></div>
          <button type="button" class="omni-m1-btn" data-p2p-close>✕</button>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;background:rgba(15,23,42,0.65);border:1px solid #334155;border-radius:10px;padding:8px 12px;font-size:12px;">
          <span>Status: <strong id="omni-p2p-status-text" style="color:#38bdf8;">Disconnected</strong></span>
          <div style="display:inline-flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="omni-m1-btn" id="btn-p2p-toggle-student-lock" title="Prevent students from writing or moving objects; only allow them to point with the Laser tool!">
              🔓 Students: Can Edit
            </button>
            <button type="button" class="omni-m1-btn primary" id="btn-p2p-push-full">📤 Sync Board &amp; 3D Now</button>
          </div>
        </div>

        <!-- Step 1: Host (Teacher / Presenter) -->
        <div style="border:1px solid rgba(148,163,184,0.2);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:12px;font-weight:800;color:#fbbf24;">1. Host Session (Teacher / Presenter)</div>
          <div class="omni-m1-btn-row">
            <button type="button" class="omni-m1-btn primary" id="btn-p2p-create-host">⚡ Generate Host Invite Code</button>
            <button type="button" class="omni-m1-btn" id="btn-p2p-copy-host">📋 Copy Invite Code</button>
          </div>
          <textarea id="p2p-host-offer-out" class="omni-m1-textarea" readonly placeholder="Click 'Generate Host Invite Code' and send this token to your student..."></textarea>
          <div style="display:flex;gap:6px;align-items:center;">
            <input type="text" id="p2p-host-answer-in" class="omni-m1-textarea" style="min-height:34px;height:34px;" placeholder="Paste Student's Reply Code here and click Connect..." />
            <button type="button" class="omni-m1-btn success" id="btn-p2p-accept-answer">🔗 Connect</button>
          </div>
        </div>

        <!-- Step 2: Guest (Student) -->
        <div style="border:1px solid rgba(148,163,184,0.2);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:12px;font-weight:800;color:#34d399;">2. Join Session (Student / Guest)</div>
          <textarea id="p2p-guest-offer-in" class="omni-m1-textarea" placeholder="Paste the Teacher's Host Invite Code here..."></textarea>
          <div class="omni-m1-btn-row">
            <button type="button" class="omni-m1-btn primary" id="btn-p2p-create-answer">🔑 Generate Join Reply Code</button>
            <button type="button" class="omni-m1-btn" id="btn-p2p-copy-answer">📋 Copy Reply Code</button>
          </div>
          <textarea id="p2p-guest-answer-out" class="omni-m1-textarea" readonly placeholder="Copy this Reply Code and send it back to the Teacher..."></textarea>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    this.p2pModalEl = modal;

    document.getElementById('omni-remote-peer-cursor')?.remove();
    const cursorEl = document.createElement('div');
    cursorEl.id = 'omni-remote-peer-cursor';
    cursorEl.className = 'omni-remote-peer-cursor hidden';
    cursorEl.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="#ec4899" stroke="#ffffff" stroke-width="2"><polygon points="3 3 10 21 13 13 21 10 3 3"/></svg>
      <span class="omni-remote-peer-badge" id="omni-remote-peer-label">Peer</span>
    `;
    document.body.appendChild(cursorEl);
    this.remoteCursorEl = cursorEl;

    modal.querySelector('[data-p2p-close]')?.addEventListener('click', () => {
      modal.classList.add('hidden');
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    // Teacher Restriction Toggle: Lock Students to Laser-Only!
    const lockBtn = modal.querySelector('#btn-p2p-toggle-student-lock');
    lockBtn?.addEventListener('click', () => {
      if (this.peerRole === 'guest') {
        this.onToast?.('ℹ️ Only the Teacher (Host) can change classroom permissions.');
        return;
      }
      this.restrictStudentsToLaser = !this.restrictStudentsToLaser;
      lockBtn.classList.toggle('warning-lock', this.restrictStudentsToLaser);
      lockBtn.textContent = this.restrictStudentsToLaser
        ? '🔒 Students: Laser-Only'
        : '🔓 Students: Can Edit';

      this.sendPeerPayload({
        type: 'collab:permissions',
        laserOnly: this.restrictStudentsToLaser,
        fromRole: 'host'
      });

      this.onToast?.(
        this.restrictStudentsToLaser
          ? '🔒 Students restricted to Laser Pointer & Pan only!'
          : '🔓 Students allowed to write and edit on the board.'
      );
    });

    modal.querySelector('#btn-p2p-create-host')?.addEventListener('click', () => {
      this.createHostOfferToken();
    });
    modal.querySelector('#btn-p2p-copy-host')?.addEventListener('click', () => {
      const val = modal.querySelector('#p2p-host-offer-out').value;
      if (val) {
        navigator.clipboard?.writeText(val);
        this.onToast?.('📋 Copied Host Invite Code!');
      }
    });
    modal.querySelector('#btn-p2p-accept-answer')?.addEventListener('click', () => {
      const raw = modal.querySelector('#p2p-host-answer-in').value;
      this.acceptGuestAnswerToken(raw);
    });

    modal.querySelector('#btn-p2p-create-answer')?.addEventListener('click', () => {
      const raw = modal.querySelector('#p2p-guest-offer-in').value;
      this.createGuestAnswerToken(raw);
    });
    modal.querySelector('#btn-p2p-copy-answer')?.addEventListener('click', () => {
      const val = modal.querySelector('#p2p-guest-answer-out').value;
      if (val) {
        navigator.clipboard?.writeText(val);
        this.onToast?.('📋 Copied Student Reply Code!');
      }
    });
    modal.querySelector('#btn-p2p-push-full')?.addEventListener('click', () => {
      this.broadcastFullBoardState();
      this.onToast?.('📤 Synced full board & 3D viewports to peers!');
    });
  }

  openP2PModal() {
    this.p2pModalEl?.classList.remove('hidden');
  }

  updateP2PStatusUI(statusText, isConnected = false) {
    this.p2pStatus = statusText;
    const el = this.p2pModalEl?.querySelector('#omni-p2p-status-text');
    if (el) {
      el.textContent = `${statusText} (${this.peerRole === 'host' ? 'Teacher/Host' : 'Student/Guest'})`;
      el.style.color = isConnected ? '#34d399' : '#38bdf8';
    }
    const pill = document.querySelector('[data-p2p-pill]');
    if (pill) pill.textContent = isConnected ? 'LIVE' : 'P2P';
  }

  initRTCPeerConnection() {
    if (this.rtcPeer) {
      try {
        this.rtcPeer.close();
      } catch (_) {}
    }
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    this.rtcPeer = pc;
    return pc;
  }

  waitForIceGatheringComplete(pc, timeoutMs = 2800) {
    return new Promise((resolve) => {
      if (pc.iceGatheringState === 'complete') {
        resolve();
        return;
      }
      const timer = setTimeout(() => resolve(), timeoutMs);
      pc.addEventListener('icegatheringstatechange', () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(timer);
          resolve();
        }
      });
    });
  }

  async createHostOfferToken() {
    this.peerRole = 'host';
    this.applyStudentLaserLockState(false);

    const pc = this.initRTCPeerConnection();
    const dc = pc.createDataChannel('omniboard-p2p-sync', { ordered: true });
    this.setupDataChannelEvents(dc);

    this.updateP2PStatusUI('Gathering ICE Candidates...');
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this.waitForIceGatheringComplete(pc);

    const token = encodeSignalToken(pc.localDescription);
    const outEl = this.p2pModalEl?.querySelector('#p2p-host-offer-out');
    if (outEl) outEl.value = token;
    this.updateP2PStatusUI('Waiting for Student Reply Code...');
    this.onToast?.('⚡ Host Invite Code Ready!');
  }

  async createGuestAnswerToken(rawOfferToken) {
    const offerDesc = decodeSignalToken(rawOfferToken);
    if (!offerDesc || offerDesc.type !== 'offer') {
      this.onToast?.('⚠️ Invalid Host Invite Code');
      return;
    }

    this.peerRole = 'guest';
    const pc = this.initRTCPeerConnection();
    pc.addEventListener('datachannel', (ev) => {
      this.setupDataChannelEvents(ev.channel);
    });

    this.updateP2PStatusUI('Generating Join Reply Code...');
    await pc.setRemoteDescription(new RTCSessionDescription(offerDesc));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await this.waitForIceGatheringComplete(pc);

    const token = encodeSignalToken(pc.localDescription);
    const outEl = this.p2pModalEl?.querySelector('#p2p-guest-answer-out');
    if (outEl) outEl.value = token;
    this.updateP2PStatusUI('Reply Code Ready — Send to Teacher!');
    this.onToast?.('🔑 Reply Code generated! Copy and send it to the Teacher.');
  }

  async acceptGuestAnswerToken(rawAnswerToken) {
    const ansDesc = decodeSignalToken(rawAnswerToken);
    if (!ansDesc || ansDesc.type !== 'answer' || !this.rtcPeer) {
      this.onToast?.('⚠️ Invalid Student Reply Code');
      return;
    }
    await this.rtcPeer.setRemoteDescription(new RTCSessionDescription(ansDesc));
    this.updateP2PStatusUI('Connecting P2P DataChannel...', true);
  }

  setupDataChannelEvents(dc) {
    this.dataChannel = dc;
    dc.onopen = () => {
      this.updateP2PStatusUI('🟢 Connected', true);
      this.onToast?.('🟢 WebRTC P2P Connected! Board & 3D Viewport sync is active.');
      if (this.peerRole === 'host') {
        this.sendPeerPayload({
          type: 'collab:permissions',
          laserOnly: this.restrictStudentsToLaser,
          fromRole: 'host'
        });
        this.broadcastFullBoardState();
      }
    };
    dc.onclose = () => {
      this.updateP2PStatusUI('Disconnected', false);
      this.remoteCursorEl?.classList.add('hidden');
      if (this.peerRole === 'guest') {
        this.applyStudentLaserLockState(false);
      }
    };
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        this.handleIncomingPeerPayload(msg);
      } catch (_) {}
    };
  }

  sendPeerPayload(payload) {
    const json = JSON.stringify(payload);
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      try {
        this.dataChannel.send(json);
      } catch (_) {}
    }
    if (this.localBroadcast) {
      try {
        this.localBroadcast.postMessage(payload);
      } catch (_) {}
    }
  }

  /**
   * Streams a 3D binary .glb/.obj/.stl ArrayBuffer in 48KB chunks over WebRTC DataChannel
   */
  broadcast3DBinaryMeshInChunks(omniId, fileName, ext, arrayBuffer) {
    if (!arrayBuffer) return;
    const b64 = arrayBufferToBase64(arrayBuffer);
    const chunkLen = 48000;
    const total = Math.ceil(b64.length / chunkLen);
    for (let i = 0; i < total; i += 1) {
      this.sendPeerPayload({
        type: '3d:binary-chunk',
        omniId,
        fileName,
        ext,
        idx: i,
        total,
        chunk: b64.slice(i * chunkLen, (i + 1) * chunkLen)
      });
    }
  }

  broadcastFullBoardState() {
    if (this.isApplyingRemoteDelta) return;

    // Stamp latest 3D states onto all active 3D proxy groups before serializing the board
    const viewer3D = this.app.model3DViewer;
    if (viewer3D && viewer3D.instances) {
      viewer3D.instances.forEach((inst) => {
        viewer3D.broadcast3DInstanceState(inst, 'full', false);
      });
    }

    const canvasJSON = this.canvas.toJSON(CUSTOM_FABRIC_PROPS);
    const st = store.getState();
    this.sendPeerPayload({
      type: 'board:full-sync',
      pageIndex: st.currentPageIndex,
      boardTheme: st.boardTheme,
      laserOnly: this.restrictStudentsToLaser,
      canvasJSON
    });

    // Also stream any active 3D states (including imported .glb binary buffers)
    if (viewer3D && viewer3D.instances) {
      viewer3D.instances.forEach((inst) => {
        if (inst.sourceData?.arrayBuffer) {
          this.broadcast3DBinaryMeshInChunks(
            inst.omniId,
            inst.sourceData.fileName,
            inst.sourceData.ext,
            inst.sourceData.arrayBuffer
          );
        }
        viewer3D.broadcast3DInstanceState(inst, 'full', false);
      });
    }
  }

  renderRemoteLaserStroke(objData) {
    if (!objData || !window.fabric) return;
    this.isApplyingRemoteDelta = true;
    window.fabric.util.enlivenObjects([objData], (enlivened) => {
      const pathObj = enlivened?.[0];
      if (pathObj) {
        pathObj.set({
          selectable: false,
          evented: false,
          disappearingInk: true
        });
        this.canvas.add(pathObj);
        this.canvas.requestRenderAll();

        // Blink and fade out after 1.6s just like local Laser Pointer strokes!
        let ticks = 0;
        const blinkTimer = setInterval(() => {
          ticks += 1;
          pathObj.set('opacity', ticks % 2 === 0 ? 0.95 : 0.35);
          this.canvas.requestRenderAll();
          if (ticks >= 7) {
            clearInterval(blinkTimer);
            this.canvas.remove(pathObj);
            this.canvas.requestRenderAll();
          }
        }, 220);
      }
      this.isApplyingRemoteDelta = false;
    });
  }

  async handleIncomingPeerPayload(msg) {
    if (!msg || typeof msg !== 'object') return;

    // 1. Classroom Laser-Only Restriction Toggle from Teacher
    if (msg.type === 'collab:permissions') {
      if (this.peerRole === 'guest' || !this.dataChannel) {
        this.applyStudentLaserLockState(Boolean(msg.laserOnly));
      }
      return;
    }

    // 2. Remote Peer Cursor
    if (msg.type === 'peer:cursor') {
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const zoom = vpt[0] || 1;
      const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
      const sx = rect.left + (msg.wx * zoom + vpt[4]);
      const sy = rect.top + (msg.wy * zoom + vpt[5]);
      if (this.remoteCursorEl) {
        this.remoteCursorEl.classList.remove('hidden');
        this.remoteCursorEl.style.left = `${Math.round(sx)}px`;
        this.remoteCursorEl.style.top = `${Math.round(sy)}px`;
        const lbl = this.remoteCursorEl.querySelector('#omni-remote-peer-label');
        if (lbl) lbl.textContent = msg.role === 'host' ? 'Teacher' : 'Student';
      }
      return;
    }

    // 3. Live Disappearing Laser Pointer Stroke (Allowed from both Teacher & Laser-Locked Students!)
    if (msg.type === 'laser:stroke' && msg.objData) {
      this.renderRemoteLaserStroke(msg.objData);
      return;
    }

    // 4. Live 3D Viewport Sync (Camera Orbit, Shape Knobs, 3D Equations, Vectors, Slice & Binary .GLB)
    if (msg.type === '3d:sync' && msg.state) {
      if (this.peerRole === 'host' && this.restrictStudentsToLaser && msg.fromRole === 'guest') {
        return;
      }
      const viewer3D = this.app.model3DViewer;
      if (viewer3D) {
        await viewer3D.applyRemote3DState(msg.state);
      }
      return;
    }

    if (msg.type === '3d:binary-chunk') {
      let entry = this.incomingBinaryChunks.get(msg.omniId);
      if (!entry || entry.total !== msg.total) {
        entry = {
          chunks: new Array(msg.total).fill(''),
          received: 0,
          total: msg.total,
          fileName: msg.fileName,
          ext: msg.ext
        };
        this.incomingBinaryChunks.set(msg.omniId, entry);
      }
      if (!entry.chunks[msg.idx]) {
        entry.chunks[msg.idx] = msg.chunk;
        entry.received += 1;
      }
      if (entry.received >= entry.total) {
        this.incomingBinaryChunks.delete(msg.omniId);
        const fullB64 = entry.chunks.join('');
        const buffer = base64ToArrayBuffer(fullB64);
        const viewer3D = this.app.model3DViewer;
        if (viewer3D) {
          await viewer3D.applyRemote3DState({
            omniId: msg.omniId,
            fileName: entry.fileName,
            ext: entry.ext,
            arrayBuffer: buffer,
            kind: 'binary'
          });
        }
      }
      return;
    }

    // If Host has restricted students to Laser-Only, ignore any non-laser board mutations coming from a Guest
    if (this.peerRole === 'host' && this.restrictStudentsToLaser && msg.fromRole === 'guest') {
      return;
    }

    // 5. Full Board Sync (Auto-mounts any 3D Viewports on the Student's screen!)
    if (msg.type === 'board:full-sync' && msg.canvasJSON) {
      if (typeof msg.laserOnly === 'boolean' && this.peerRole === 'guest') {
        this.applyStudentLaserLockState(msg.laserOnly);
      }
      this.isApplyingRemoteDelta = true;
      if (msg.boardTheme && msg.boardTheme !== store.getState().boardTheme) {
        this.boardManager.applyBoardTheme(msg.boardTheme);
      }
      this.canvas.loadFromJSON(msg.canvasJSON, async () => {
        const viewer3D = this.app.model3DViewer;
        for (const o of this.canvas.getObjects()) {
          applyObjectInteractionState(o);
          if (o.omniType === 'model-3d' && o.omniId && viewer3D) {
            const meta = o.model3DMeta || {};
            await viewer3D.mountWebGLStageForProxy(o, {
              fileName: meta.title || '3D Vector & Shape Studio',
              emptySpaceOnly: true
            });
            if (meta.liveState) {
              await viewer3D.applyRemote3DState(meta.liveState);
            }
          }
        }
        this.canvas.requestRenderAll();
        this.isApplyingRemoteDelta = false;
      });
      return;
    }

    // 6. Incremental Object Upsert (Also auto-mounts 3D Viewport if a `model-3d` group is spawned!)
    if (msg.type === 'obj:upsert' && msg.objData) {
      this.isApplyingRemoteDelta = true;
      const existing = this.canvas
        .getObjects()
        .find((o) => o.omniId && o.omniId === msg.omniId);
      if (existing) {
        this.canvas.remove(existing);
      }
      window.fabric.util.enlivenObjects([msg.objData], async (enlivened) => {
        const newObj = enlivened?.[0];
        if (newObj) {
          applyObjectInteractionState(newObj);
          this.canvas.add(newObj);
          this.canvas.requestRenderAll();

          if (newObj.omniType === 'model-3d' && newObj.omniId && this.app.model3DViewer) {
            const meta = newObj.model3DMeta || {};
            await this.app.model3DViewer.mountWebGLStageForProxy(newObj, {
              fileName: meta.title || '3D Vector & Shape Studio',
              emptySpaceOnly: true
            });
            if (meta.liveState) {
              await this.app.model3DViewer.applyRemote3DState(meta.liveState);
            }
          }
        }
        this.isApplyingRemoteDelta = false;
      });
      return;
    }

    if (msg.type === 'obj:remove' && msg.omniId) {
      this.isApplyingRemoteDelta = true;
      const existing = this.canvas
        .getObjects()
        .find((o) => o.omniId && o.omniId === msg.omniId);
      if (existing) {
        this.canvas.remove(existing);
        this.canvas.requestRenderAll();
      }
      this.isApplyingRemoteDelta = false;
    }
  }

  isPeerChannelActive() {
    return (
      (this.dataChannel && this.dataChannel.readyState === 'open') ||
      Boolean(this.localBroadcast)
    );
  }

  bindP2PCanvasAnd3DSyncHooks() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.localBroadcast = new BroadcastChannel('omniboard_p2p_local_channel');
      this.localBroadcast.onmessage = (ev) => {
        if (this.dataChannel?.readyState === 'open') return;
        this.handleIncomingPeerPayload(ev.data);
      };
    }

    // Listen for live 3D Viewport state changes from `model-3d-viewer.js`
    window.addEventListener('omni:3d-state-changed', (ev) => {
      if (this.isApplyingRemoteDelta || this.isLockedAsStudent) return;
      if (!this.isPeerChannelActive()) return;
      const detail = ev.detail;
      if (!detail) return;

      if (detail.arrayBuffer) {
        this.broadcast3DBinaryMeshInChunks(
          detail.omniId,
          detail.fileName,
          detail.ext,
          detail.arrayBuffer
        );
      }

      const { arrayBuffer, ...cleanState } = detail;
      this.sendPeerPayload({
        type: '3d:sync',
        fromRole: this.peerRole,
        state: cleanState
      });
    });

    const broadcastObjectUpsert = (obj) => {
      if (this.isApplyingRemoteDelta || !obj) return;
      if (!this.isPeerChannelActive()) return;

      // If it's a temporary Laser Pointer stroke, always allow broadcasting it (even when Student is locked to Laser-Only!)
      if (obj.disappearingInk) {
        const objData = obj.toObject(CUSTOM_FABRIC_PROPS);
        this.sendPeerPayload({
          type: 'laser:stroke',
          fromRole: this.peerRole,
          objData
        });
        return;
      }

      // Block non-laser object broadcasts if Student is locked
      if (this.isLockedAsStudent) return;

      const objData = obj.toObject(CUSTOM_FABRIC_PROPS);
      this.sendPeerPayload({
        type: 'obj:upsert',
        fromRole: this.peerRole,
        omniId: obj.omniId,
        objData
      });
    };

    this.canvas.on('object:added', (opt) => broadcastObjectUpsert(opt.target));
    this.canvas.on('object:modified', (opt) => broadcastObjectUpsert(opt.target));
    this.canvas.on('object:removed', (opt) => {
      if (
        this.isApplyingRemoteDelta ||
        this.isLockedAsStudent ||
        !opt.target?.omniId ||
        opt.target?.disappearingInk
      ) {
        return;
      }
      if (!this.isPeerChannelActive()) return;
      this.sendPeerPayload({
        type: 'obj:remove',
        fromRole: this.peerRole,
        omniId: opt.target.omniId
      });
    });

    // Throttled 30fps remote cursor broadcast
    let lastCursorSent = 0;
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!this.isPeerChannelActive()) return;
        const now = performance.now();
        if (now - lastCursorSent < 34) return;
        lastCursorSent = now;
        const worldPt = this.inkEngine.clientToWorld(e.clientX, e.clientY);
        this.sendPeerPayload({
          type: 'peer:cursor',
          role: this.peerRole,
          wx: Math.round(worldPt.x),
          wy: Math.round(worldPt.y)
        });
      },
      { passive: true }
    );
  }

  /* ============================================================================
   * PART 3: BROWSER-NATIVE "PODCAST MODE" (60 FPS SCREENCASTING + WEB AUDIO API)
   * ============================================================================ */

  buildPodcastStudioBar() {
    document.getElementById('omni-podcast-studio-bar')?.remove();
    const bar = document.createElement('div');
    bar.id = 'omni-podcast-studio-bar';
    bar.className = 'omni-podcast-bar hidden';

    bar.innerHTML = `
      <span class="omni-rec-dot paused" id="podcast-rec-dot"></span>
      <span id="podcast-timer-text" style="font-family:var(--font-mono);min-width:44px;">00:00</span>
      <div class="omni-mic-meter" title="Microphone Input Level">
        <div class="omni-mic-meter-fill" id="podcast-mic-fill"></div>
      </div>
      <button type="button" class="omni-m1-btn primary" id="btn-podcast-start">⏺ Start Rec</button>
      <button type="button" class="omni-m1-btn hidden" id="btn-podcast-pause">⏸ Pause</button>
      <button type="button" class="omni-m1-btn" id="btn-podcast-mute" title="Mute / Unmute Microphone">🎤 Mic: ON</button>
      <button type="button" class="omni-m1-btn danger hidden" id="btn-podcast-stop">⏹ Stop &amp; Save</button>
      <button type="button" class="omni-m1-btn" id="btn-podcast-close" title="Hide Podcast Bar">✕</button>
    `;

    document.body.appendChild(bar);
    this.podcastBarEl = bar;

    bar.querySelector('#btn-podcast-start')?.addEventListener('click', () => {
      this.startPodcastRecording();
    });
    bar.querySelector('#btn-podcast-pause')?.addEventListener('click', () => {
      this.togglePausePodcastRecording();
    });
    bar.querySelector('#btn-podcast-mute')?.addEventListener('click', () => {
      this.togglePodcastMicrophoneMute();
    });
    bar.querySelector('#btn-podcast-stop')?.addEventListener('click', () => {
      this.stopAndDownloadPodcastRecording();
    });
    bar.querySelector('#btn-podcast-close')?.addEventListener('click', () => {
      if (this.isRecording) {
        this.onToast?.('ℹ️ Stop the recording first before closing Podcast Mode.');
        return;
      }
      bar.classList.add('hidden');
    });
  }

  togglePodcastStudioBar() {
    this.podcastBarEl?.classList.toggle('hidden');
  }

  async startPodcastRecording() {
    if (this.isRecording) return;

    try {
      const mainCanvasEl = this.boardManager.boardCanvasEl;
      const overlayCanvasEl = this.boardManager.overlayCanvasEl;
      const w = mainCanvasEl.width || 1920;
      const h = mainCanvasEl.height || 1080;

      const compCanvas = document.createElement('canvas');
      compCanvas.width = w;
      compCanvas.height = h;
      const compCtx = compCanvas.getContext('2d');
      this.compositeCanvas = compCanvas;

      const renderCompositeFrame = () => {
        if (!this.isRecording) return;
        this.compositeRafId = requestAnimationFrame(renderCompositeFrame);
        if (this.isPaused) return;

        const wsStyle = getComputedStyle(this.boardManager.workspaceEl);
        compCtx.fillStyle = wsStyle.backgroundColor || '#090d16';
        compCtx.fillRect(0, 0, w, h);
        compCtx.drawImage(mainCanvasEl, 0, 0, w, h);
        if (overlayCanvasEl) {
          compCtx.drawImage(overlayCanvasEl, 0, 0, w, h);
        }
      };

      const videoStream = compCanvas.captureStream(60);
      const combinedTracks = [...videoStream.getVideoTracks()];

      try {
        this.micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          },
          video: false
        });
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.audioCtx = new AudioCtx();
        const source = this.audioCtx.createMediaStreamSource(this.micStream);
        this.micGainNode = this.audioCtx.createGain();
        this.micGainNode.gain.value = this.micMuted ? 0 : 1;

        const analyser = this.audioCtx.createAnalyser();
        analyser.fftSize = 256;
        const dataArr = new Uint8Array(analyser.frequencyBinCount);

        const dest = this.audioCtx.createMediaStreamDestination();
        source.connect(this.micGainNode);
        this.micGainNode.connect(analyser);
        this.micGainNode.connect(dest);

        combinedTracks.push(...dest.stream.getAudioTracks());

        const updateMicMeter = () => {
          if (!this.isRecording) return;
          requestAnimationFrame(updateMicMeter);
          analyser.getByteFrequencyData(dataArr);
          const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
          const pct = this.micMuted ? 0 : Math.min(100, Math.round((avg / 128) * 100));
          const fillEl = this.podcastBarEl?.querySelector('#podcast-mic-fill');
          if (fillEl) fillEl.style.width = `${pct}%`;
        };
        updateMicMeter();
      } catch (_) {
        this.onToast?.('ℹ️ Microphone unavailable — recording 60fps board video without audio.');
      }

      const mixedStream = new MediaStream(combinedTracks);
      const mimeTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4'
      ];
      const chosenMime = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

      this.recordedChunks = [];
      this.mediaRecorder = chosenMime
        ? new MediaRecorder(mixedStream, {
            mimeType: chosenMime,
            videoBitsPerSecond: 6000000
          })
        : new MediaRecorder(mixedStream);

      this.mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        this.exportRecordedVideoBlob(chosenMime);
      };

      this.isRecording = true;
      this.isPaused = false;
      this.recElapsedSec = 0;
      this.mediaRecorder.start(500);
      renderCompositeFrame();

      this.recTimerId = setInterval(() => {
        if (!this.isPaused) {
          this.recElapsedSec += 1;
          const timerEl = this.podcastBarEl?.querySelector('#podcast-timer-text');
          if (timerEl) timerEl.textContent = formatDurationMMSS(this.recElapsedSec);
        }
      }, 1000);

      this.syncPodcastButtonsUI();
      this.onToast?.('🔴 Podcast Recording Started (60 FPS Canvas + Audio)!');
    } catch (err) {
      this.onToast?.(`⚠️ Recording Error: ${err.message}`);
    }
  }

  togglePausePodcastRecording() {
    if (!this.mediaRecorder || !this.isRecording) return;
    if (this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause();
      this.isPaused = true;
      this.onToast?.('⏸ Podcast Recording Paused');
    } else if (this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume();
      this.isPaused = false;
      this.onToast?.('▶️ Podcast Recording Resumed');
    }
    this.syncPodcastButtonsUI();
  }

  togglePodcastMicrophoneMute() {
    this.micMuted = !this.micMuted;
    if (this.micGainNode) {
      this.micGainNode.gain.value = this.micMuted ? 0 : 1;
    }
    const muteBtn = this.podcastBarEl?.querySelector('#btn-podcast-mute');
    if (muteBtn) {
      muteBtn.textContent = this.micMuted ? '🔇 Mic: Muted' : '🎤 Mic: ON';
    }
  }

  stopAndDownloadPodcastRecording() {
    if (!this.isRecording) return;
    this.isRecording = false;
    this.isPaused = false;
    if (this.recTimerId) {
      clearInterval(this.recTimerId);
      this.recTimerId = null;
    }
    if (this.compositeRafId) {
      cancelAnimationFrame(this.compositeRafId);
      this.compositeRafId = null;
    }
    try {
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }
      this.micStream?.getTracks().forEach((t) => t.stop());
      this.audioCtx?.close();
    } catch (_) {}
    this.syncPodcastButtonsUI();
  }

  exportRecordedVideoBlob(mimeType = 'video/webm') {
    if (this.recordedChunks.length === 0) return;
    const isMp4 = mimeType.includes('mp4');
    const ext = isMp4 ? 'mp4' : 'webm';
    const blob = new Blob(this.recordedChunks, { type: mimeType || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniBoard-Lecture-${stamp}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.recordedChunks = [];
    this.onToast?.(`⬇️ Saved Lecture Video: OmniBoard-Lecture-${stamp}.${ext}`);
  }

  syncPodcastButtonsUI() {
    const bar = this.podcastBarEl;
    if (!bar) return;
    bar.querySelector('#podcast-rec-dot')?.classList.toggle('paused', !this.isRecording || this.isPaused);
    bar.querySelector('#btn-podcast-start')?.classList.toggle('hidden', this.isRecording);
    bar.querySelector('#btn-podcast-pause')?.classList.toggle('hidden', !this.isRecording);
    bar.querySelector('#btn-podcast-stop')?.classList.toggle('hidden', !this.isRecording);
    const pauseBtn = bar.querySelector('#btn-podcast-pause');
    if (pauseBtn) {
      pauseBtn.textContent = this.isPaused ? '▶️ Resume' : '⏸ Pause';
    }
  }

  /* ============================================================================
   * PART 4: ROBUST ERROR BOUNDARIES, QUOTA TRAP & EMERGENCY RECOVERY MODAL
   * ============================================================================ */

  buildErrorRecoveryModal() {
    document.getElementById('omni-error-recovery-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'omni-error-recovery-modal';
    modal.className = 'omni-m1-modal-backdrop hidden';

    modal.innerHTML = `
      <div class="omni-m1-card" role="alertdialog" aria-label="Emergency Board Recovery">
        <div class="omni-m1-header">
          <div class="omni-m1-title" style="color:#f87171;">${SHIELD_SVG}<span>OmniBoard Safe-State Recovery &amp; Storage Guard</span></div>
          <button type="button" class="omni-m1-btn" data-recov-close>✕</button>
        </div>

        <p style="margin:0;font-size:12.5px;color:#cbd5e1;line-height:1.5;">
          An unexpected storage quota limit or runtime exception was intercepted. Your active board state has been frozen into a safe in-memory snapshot so no work is lost.
        </p>

        <pre id="omni-recov-error-detail" style="margin:0;padding:10px;background:#090d16;color:#fca5a5;border:1px solid #7f1d1d;border-radius:8px;font-family:var(--font-mono);font-size:11px;overflow-x:auto;max-height:110px;"></pre>

        <div class="omni-m1-btn-row">
          <button type="button" class="omni-m1-btn success" id="btn-recov-download">⬇️ Download Emergency .omniboard.json Backup</button>
          <button type="button" class="omni-m1-btn primary" id="btn-recov-purge-cache">🧹 Purge Old Cache &amp; Retry Save</button>
          <button type="button" class="omni-m1-btn" data-recov-close>Continue Working</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    this.recoveryModalEl = modal;

    modal.querySelectorAll('[data-recov-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.errorRecoveryOpen = false;
        modal.classList.add('hidden');
      });
    });

    modal.querySelector('#btn-recov-download')?.addEventListener('click', () => {
      this.downloadEmergencyBoardSnapshot('crash-recovery');
    });

    modal.querySelector('#btn-recov-purge-cache')?.addEventListener('click', async () => {
      await this.purgeNonEssentialCacheAndRetrySave();
    });
  }

  captureSafeBoardSnapshot() {
    try {
      const st = store.getState();
      this.lastSafeSnapshot = {
        app: 'OmniBoard PWA Emergency Backup',
        version: '1.0',
        capturedAt: new Date().toISOString(),
        activeFileId: st.activeFileId,
        activeFileName: st.activeFileName,
        currentPageIndex: st.currentPageIndex,
        boardTheme: st.boardTheme,
        gridMode: st.gridMode,
        pages: st.pages,
        activeCanvasJSON: this.canvas.toJSON(CUSTOM_FABRIC_PROPS)
      };
      return this.lastSafeSnapshot;
    } catch (_) {
      return this.lastSafeSnapshot;
    }
  }

  downloadEmergencyBoardSnapshot(reasonTag = 'emergency') {
    const snap = this.captureSafeBoardSnapshot();
    if (!snap) return;
    const blob = new Blob([JSON.stringify(snap, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniBoard-${reasonTag}-${stamp}.omniboard.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.onToast?.('🛡️ Downloaded Emergency .omniboard.json Backup!');
  }

  triggerRecoveryModal(errorTitle, errorDetail) {
    this.captureSafeBoardSnapshot();
    if (this.errorRecoveryOpen) return;
    this.errorRecoveryOpen = true;
    const detailEl = this.recoveryModalEl?.querySelector('#omni-recov-error-detail');
    if (detailEl) {
      detailEl.textContent = `${errorTitle}\n${errorDetail || ''}`;
    }
    this.recoveryModalEl?.classList.remove('hidden');
  }

  async purgeNonEssentialCacheAndRetrySave() {
    try {
      const st = store.getState();
      const slimPages = (st.pages || []).map((p, idx) => ({
        ...p,
        thumbnailDataUrl: idx === st.currentPageIndex ? p.thumbnailDataUrl : null
      }));
      store.setState({ pages: slimPages }, 'pages:updated');
      await this.boardManager.persistFileDelta?.();
      this.errorRecoveryOpen = false;
      this.recoveryModalEl?.classList.add('hidden');
      this.onToast?.('🧹 Reclaimed storage quota and saved current board safely!');
    } catch (_) {
      this.onToast?.('⚠️ Storage still full — please click "Download Emergency .omniboard.json Backup".');
    }
  }

  installGlobalErrorAndStorageQuotaBoundary() {
    this.canvas.on('object:modified', () => this.captureSafeBoardSnapshot());

    const origSetItem = Storage.prototype.setItem;
    const self = this;
    Storage.prototype.setItem = function patchedSetItem(key, value) {
      try {
        return origSetItem.call(this, key, value);
      } catch (err) {
        if (
          err &&
          (err.name === 'QuotaExceededError' ||
            err.code === 22 ||
            String(err.message).toLowerCase().includes('quota'))
        ) {
          self.triggerRecoveryModal(
            'Storage Quota Exceeded (LocalStorage / IndexedDB Full)',
            `Failed while writing key "${key}" (${Math.round(String(value).length / 1024)} KB).`
          );
          return undefined;
        }
        throw err;
      }
    };

    window.addEventListener('unhandledrejection', (ev) => {
      const reason = ev.reason;
      const msg = reason?.message || String(reason || '');
      if (
        reason?.name === 'QuotaExceededError' ||
        msg.toLowerCase().includes('quota') ||
        msg.toLowerCase().includes('indexeddb')
      ) {
        ev.preventDefault();
        this.triggerRecoveryModal('Database Quota / Persistence Exception', msg);
      }
    });

    window.addEventListener('error', (ev) => {
      const msg = ev.message || '';
      if (msg.includes('ResizeObserver')) return;
      if (
        msg.toLowerCase().includes('quota') ||
        msg.toLowerCase().includes('out of memory') ||
        msg.toLowerCase().includes('maximum call stack')
      ) {
        this.triggerRecoveryModal('Critical Runtime Exception Intercepted', msg);
      }
    });
  }
}

export function initCollabPodcastAndRecovery(omniApp) {
  return new CollabPodcastAndRecoveryFeature(omniApp);
}

export default initCollabPodcastAndRecovery;