/**
 * OmniBoard PWA — Module 1 (Parts 2, 3 & 4) + Teacher Laser-Only Student Lock & Live 3D Viewport Sync
 * (`js/features/collab-podcast-and-recovery.js`)
 *
 * Features:
 *  1. Teacher Restriction Toggle ("Lock Students to Laser-Only"):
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
import { arrayBufferToBase64, base64ToArrayBuffer, loadScript } from '../core/utils.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';

const P2P_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;
const PODCAST_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`;
const SHIELD_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;

const PEERJS_CDN_URL = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';

function ensurePeerJSLoaded() {
  if (window.Peer) return Promise.resolve(true);
  return loadScript(PEERJS_CDN_URL);
}

export function getWebRTCConfiguration() {
  const base = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:global.stun.twilio.com:3478' },
      { urls: 'stun:turn.matrix.org:3478' }
    ],
    iceCandidatePoolSize: 10,
    iceTransportPolicy: 'all',
    sdpSemantics: 'unified-plan'
  };

  try {
    const raw = localStorage.getItem('omni_custom_ice_turn');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        base.iceServers = [...base.iceServers, ...parsed];
      } else if (parsed && typeof parsed === 'object' && parsed.urls) {
        base.iceServers.push(parsed);
      }
    }
  } catch (_) {}

  return base;
}

function generateRoomCode() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i += 1) {
    part1 += chars[Math.floor(Math.random() * chars.length)];
    part2 += chars[Math.floor(Math.random() * chars.length)];
  }
  return `omni-${part1}-${part2}`;
}

function escapePeerHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractRoomIdFromInput(raw) {
  const str = String(raw || '').trim();
  if (!str) return '';
  try {
    if (str.includes('omniroom=') || str.includes('room=')) {
      const url = new URL(str, window.location.origin);
      const q = url.searchParams.get('omniroom') || url.searchParams.get('room');
      if (q) return q.trim();
    }
  } catch (_) {
    const match = str.match(/[?&#](?:omniroom|room)=([a-zA-Z0-9_-]+)/);
    if (match) return match[1];
  }
  const codeMatch = str.match(/omni-[a-zA-Z0-9]+-[a-zA-Z0-9]+/i);
  if (codeMatch) return codeMatch[0];
  return str.replace(/[^a-zA-Z0-9_-]/g, '');
}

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
    body.omni-student-laser-locked .omni-3d-card .omni-3d-clip-bar,
    body.omni-student-laser-locked .omni-web-card,
    body.omni-student-laser-locked .omni-web-card.browsing-active,
    body.omni-student-laser-locked .omni-web-floating-bar,
    body.omni-student-laser-locked .omni-video-transport-bar {
      pointer-events: none !important;
    }
    body.omni-student-laser-locked .omni-web-floating-bar,
    body.omni-student-laser-locked .omni-video-transport-bar {
      opacity: 0.35 !important;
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

    /* Remote Peer Cursor Indicator (Hardware-Accelerated on GPU) */
    .omni-remote-peer-cursor {
      position: fixed;
      left: 0;
      top: 0;
      z-index: 840;
      pointer-events: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      will-change: transform;
      transform: translate3d(-9999px, -9999px, 0);
      transition: transform 0.04s linear;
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

    /* Chunk 3: Discord-Style Tabbed Voice & Ephemeral Text Chat Dock */
    .omni-comms-dock {
      position: fixed;
      right: 16px;
      bottom: 84px;
      width: 315px;
      height: 390px;
      z-index: 890;
      background: rgba(15, 23, 42, 0.96);
      border: 1.5px solid #334155;
      border-radius: 16px;
      box-shadow: 0 22px 50px rgba(0, 0, 0, 0.68);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      backdrop-filter: blur(14px);
      font-family: Inter, system-ui, sans-serif;
    }
    .omni-comms-dock.hidden {
      display: none !important;
    }

    .omni-comms-top-tabs {
      display: flex;
      align-items: center;
      background: #090d16;
      border-bottom: 1px solid #334155;
      padding: 4px 6px 0;
      gap: 4px;
      cursor: grab;
      user-select: none;
    }
    .omni-comms-tab-btn {
      flex: 1;
      background: transparent;
      color: #94a3b8;
      border: none;
      border-bottom: 2.5px solid transparent;
      padding: 7px 6px;
      font-size: 11.5px;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition: all 0.12s ease;
    }
    .omni-comms-tab-btn:hover {
      color: #f8fafc;
    }
    .omni-comms-tab-btn.active {
      color: #38bdf8;
      border-bottom-color: #38bdf8;
      background: rgba(56, 189, 248, 0.08);
      border-radius: 8px 8px 0 0;
    }
    .omni-comms-min-btn {
      background: transparent;
      color: #94a3b8;
      border: none;
      border-radius: 6px;
      width: 26px;
      height: 26px;
      font-size: 13px;
      font-weight: 800;
      cursor: pointer;
    }
    .omni-comms-min-btn:hover {
      background: #1e293b;
      color: #ffffff;
    }

    .omni-comms-panel {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-height: 0;
      padding: 10px;
      gap: 8px;
    }
    .omni-comms-panel.hidden {
      display: none !important;
    }

    /* Voice Chat Roster & Speaking Rings */
    .omni-voice-roster {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .omni-voice-user-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: rgba(30, 41, 59, 0.72);
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 6px 10px;
      transition: border-color 0.1s ease, box-shadow 0.1s ease;
    }
    .omni-voice-user-row.speaking-active {
      border-color: #22c55e;
      box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.35);
      background: rgba(20, 83, 45, 0.32);
    }
    .omni-voice-avatar {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: #1e293b;
      border: 2px solid #475569;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 800;
      color: #f8fafc;
    }
    .omni-voice-user-row.speaking-active .omni-voice-avatar {
      border-color: #22c55e;
      box-shadow: 0 0 10px #22c55e;
    }
    .omni-ping-pill {
      font-family: var(--font-mono, monospace);
      font-size: 10px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid #334155;
    }
    .omni-ping-good { color: #34d399; }
    .omni-ping-med  { color: #fbbf24; }
    .omni-ping-high { color: #f87171; }

    .omni-voice-controls-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding-top: 6px;
      border-top: 1px solid #334155;
    }

    /* Ephemeral Text Chat Messages & Input */
    .omni-chat-messages {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-right: 2px;
    }
    .omni-chat-msg {
      background: rgba(30, 41, 59, 0.75);
      border: 1px solid rgba(148, 163, 184, 0.18);
      border-radius: 10px;
      padding: 6px 9px;
      font-size: 11.5px;
      line-height: 1.38;
      color: #f8fafc;
      word-break: break-word;
    }
    .omni-chat-msg.self {
      background: rgba(37, 99, 235, 0.24);
      border-color: rgba(59, 130, 246, 0.45);
      align-self: flex-end;
      max-width: 92%;
    }
    .omni-chat-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 9.5px;
      font-weight: 800;
      color: #93c5fd;
      margin-bottom: 2px;
    }
    .omni-chat-input-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding-top: 4px;
      border-top: 1px solid #334155;
    }
    .omni-chat-input {
      flex: 1;
      background: #090d16;
      color: #f8fafc;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 6px 9px;
      font-size: 11.5px;
      outline: none;
      user-select: text !important;
      -webkit-user-select: text !important;
    }
    .omni-chat-input:focus {
      border-color: #38bdf8;
    }

    /* Floating Restore Pill when Comms Dock is Hidden */
    .omni-comms-restore-pill {
      position: fixed;
      right: 16px;
      bottom: 84px;
      z-index: 889;
      background: rgba(15, 23, 42, 0.95);
      color: #f8fafc;
      border: 1.5px solid #38bdf8;
      border-radius: 999px;
      padding: 6px 14px;
      font-size: 11.5px;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
    }
    .omni-comms-restore-pill.hidden {
      display: none !important;
    }
    .omni-unread-badge {
      background: #ef4444;
      color: #ffffff;
      font-size: 10px;
      font-weight: 900;
      padding: 1px 6px;
      border-radius: 999px;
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

    // Part 2: Watch2Gether Room, Password, Display Name & Ephemeral P2P State
    this.rtcPeer = null;
    this.dataChannel = null;
    this.peerInstance = null;
    this.peerConnections = new Map(); // peerId -> { conn, name, role, authenticated, pingMs }
    this.roomId = null;
    this.roomPassword = '';
    this.localUserName = `Guest-${Math.floor(1000 + Math.random() * 9000)}`;
    this.localBroadcast = null;
    this.sessionActive = false;
    this.preSessionStudentBackup = null;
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
    // Chunk 3: Serverless Voice Chat, Ephemeral Text Chat & Live RTT Ping State
    this.activeCommsTab = 'voice'; // 'voice' | 'chat'
    this.commsDockMinimized = false;
    this.inVoiceChannel = false;
    this.voiceMuted = false;
    this.voiceDeafened = false;
    this.localSpeaking = false;
    this.localPingMs = null;
    this.localVoiceStream = null;
    this.voiceAudioCtx = null;
    this.voiceAnalyserRaf = null;
    this.mediaCalls = new Map(); // peerId -> PeerJS MediaConnection
    this.remoteAudioEls = new Map(); // peerId -> HTMLMediaElement (<video> for speaker, <audio> for earpiece)
    this.remoteStreams = new Map(); // peerId -> MediaStream
    this.audioOutputMode = 'speaker'; // 'speaker' (loudspeaker) or 'earpiece'
    this.chatMessages = []; // Ephemeral array wiped on session end
    this.unreadChatCount = 0;
    this.pingIntervalId = null;

    this.buildCommsDockUI();
    this.startPingHeartbeatLoop();
    this.bindP2PCanvasAnd3DSyncHooks();
    this.installGlobalErrorAndStorageQuotaBoundary();
    this.checkUrlForInviteLinkOnBoot();
  }

  injectUIControls() {
    const topCollabBtn = document.getElementById('btn-top-live-collab');
    if (topCollabBtn && !topCollabBtn.__boundP2P) {
      topCollabBtn.__boundP2P = true;
      topCollabBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openP2PModal();
      });
      this.topCollabBtnEl = topCollabBtn;
    }

    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-podcast-rec')) {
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
      moreTray.appendChild(podBtn);
    }

    const prefFeatBody =
      document.getElementById('omni-pref-features-body') ||
      document.getElementById('omni-more-tools-tray');
    if (prefFeatBody && !document.getElementById('btn-more-emergency-backup')) {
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
        document.getElementById('omni-hamburger-dropdown')?.classList.add('hidden');
        document.getElementById('omni-more-tools-tray')?.classList.add('hidden');
        this.downloadEmergencyBoardSnapshot('manual-safe-backup');
      });
      prefFeatBody.appendChild(recovBtn);
    }
  }

  buildStudentLaserLockBanner() {
    document.getElementById('omni-student-lock-banner')?.remove();
    const banner = document.createElement('div');
    banner.id = 'omni-student-lock-banner';
    banner.className = 'omni-student-lock-banner hidden';
    banner.innerHTML = `
      <span style="display:inline-flex;align-items:center;gap:6px;">${VECTOR_ICONS.lock}<span>View-Only Classroom Mode: Teacher restricted board to <strong>Laser Pointer (L)</strong> &amp; <strong>Pan (H)</strong></span></span>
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
      const webEmbeds = this.app.features?.get('web-youtube-embeds');
      if (webEmbeds?.embedDomMap) {
        webEmbeds.embedDomMap.forEach((_, id) => webEmbeds.setCardBrowseMode(id, false, false));
      }
      store.setState({ activeTool: 'laser' }, 'tool:changed');
      this.onToast?.('Teacher enabled Laser-Only Mode — Host controls video playback; use Laser to point!');
    } else {
      this.onToast?.('Teacher unlocked full board editing!');
    }
  }

  buildP2PCollabModal() {
    document.getElementById('omni-p2p-collab-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'omni-p2p-collab-modal';
    modal.className = 'omni-m1-modal-backdrop hidden';

    modal.innerHTML = `
      <div class="omni-m1-card" role="dialog" aria-label="Watch2Gether Live Room & Invite Link">
        <div class="omni-m1-header">
          <div class="omni-m1-title">${P2P_SVG}<span>Watch2Gether Live Classroom Room</span></div>
          <button type="button" class="omni-m1-btn" data-p2p-close>✕</button>
        </div>

        <!-- Status & Host Action Bar -->
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;background:rgba(15,23,42,0.65);border:1px solid #334155;border-radius:10px;padding:8px 12px;font-size:12px;">
          <span>Status: <strong id="omni-p2p-status-text" style="color:#38bdf8;">Disconnected</strong></span>
          <div style="display:inline-flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="omni-m1-btn" id="btn-p2p-toggle-student-lock" title="Prevent students from writing or moving objects; only allow them to point with the Laser tool!">
              <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.unlock}<span>Students: Can Edit</span></span>
            </button>
            <button type="button" class="omni-m1-btn primary" id="btn-p2p-push-full"><span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.upload}<span>Sync Board &amp; 3D Now</span></span></button>
            <button type="button" class="omni-m1-btn danger hidden" id="btn-p2p-end-session" title="Permanently close the live session (wipes temporary slides on Student devices)">
              ⏹ End Session
            </button>
          </div>
        </div>

        <!-- Participant Display Name Bar -->
        <div style="display:flex;align-items:center;gap:8px;background:rgba(30,41,59,0.55);border:1px solid rgba(148,163,184,0.22);border-radius:10px;padding:8px 12px;">
          <label for="p2p-user-display-name" style="font-size:12px;font-weight:800;color:#e2e8f0;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.user}<span>Your Display Name:</span></label>
          <input
            type="text"
            id="p2p-user-display-name"
            class="omni-m1-textarea"
            style="min-height:32px;height:32px;flex:1;font-size:12.5px;font-weight:700;color:#f8fafc;"
            value="${this.localUserName}"
            placeholder="Enter your name (e.g. Teacher, Arsalan, Guest-1234)..."
          />
        </div>

        <!-- Connected Room Participants Strip -->
        <div id="p2p-participants-strip" class="hidden" style="background:rgba(15,23,42,0.55);border:1px solid #334155;border-radius:10px;padding:8px 12px;display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:11px;font-weight:800;color:#94a3b8;text-transform:uppercase;">Connected in Room</div>
          <div id="p2p-participants-list" style="display:flex;flex-wrap:wrap;gap:6px;"></div>
        </div>

        <!-- 1. Create Room & Share Invite Link (Host / Teacher) -->
        <div id="p2p-host-section" style="border:1px solid rgba(148,163,184,0.22);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:12px;font-weight:800;color:#fbbf24;">1. Create a Room (Host / Teacher)</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input
              type="password"
              id="p2p-host-password"
              class="omni-m1-textarea"
              style="min-height:34px;height:34px;flex:1;color:#f8fafc;"
              placeholder="Optional Room Password (leave blank for open link)"
            />
            <button type="button" class="omni-m1-btn primary" id="btn-p2p-create-host"><span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.bolt}<span>Create Room &amp; Link</span></span></button>
          </div>
          <div id="p2p-host-code-display-row" class="hidden" style="display:flex;align-items:center;justify-content:space-between;background:rgba(251,191,36,0.12);border:1px solid rgba(251,191,36,0.3);border-radius:10px;padding:8px 12px;">
            <div style="display:flex;flex-direction:column;gap:2px;">
              <span style="font-size:10px;color:#fde68a;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;">Room Code (for phone/tablet app)</span>
              <code id="p2p-host-code-badge" style="font-size:16px;font-weight:900;letter-spacing:1px;color:#fbbf24;font-family:monospace;user-select:all;">omni-xxxx-xxxx</code>
            </div>
            <div style="display:inline-flex;gap:6px;align-items:center;">
              <button type="button" class="omni-m1-btn" id="btn-p2p-copy-code" style="background:#d97706;color:#ffffff;border-color:#f59e0b;font-weight:700;" title="Copy only the 8-character Room Code">
                <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.clipboard}<span>Copy Code</span></span>
              </button>
              <button type="button" class="omni-m1-btn" id="btn-p2p-toggle-qr" style="background:#334155;color:#f8fafc;border-color:#475569;font-weight:700;" title="Show QR Code for Phone/Tablet Camera">
                <span>📱 QR</span>
              </button>
            </div>
          </div>
          <div id="p2p-qr-container" class="hidden" style="display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(15,23,42,0.9);border:1px dashed #475569;border-radius:12px;padding:12px;gap:8px;">
            <div style="font-size:11px;font-weight:700;color:#94a3b8;">Scan with your phone camera to join:</div>
            <img id="p2p-qr-image" src="" alt="Room QR Code" style="width:160px;height:160px;border-radius:8px;background:#ffffff;padding:6px;display:block;" />
            <div style="font-size:10px;color:#64748b;text-align:center;">Instant 1-tap join for phone or tablet</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <input
              type="text"
              id="p2p-invite-link-out"
              class="omni-m1-textarea"
              style="min-height:34px;height:34px;flex:1;"
              readonly
              placeholder="Click 'Create Room & Link' to generate a shareable Watch2Gether link..."
            />
            <button type="button" class="omni-m1-btn success" id="btn-p2p-copy-host"><span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.link}<span>Copy Link</span></span></button>
          </div>
        </div>

        <!-- 2. Join Room via Invite Link & Password (Student / Guest Lobby) -->
        <div id="p2p-guest-section" style="border:1px solid rgba(52,211,153,0.3);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:12px;font-weight:800;color:#34d399;">2. Join a Room (Student / Guest Lobby)</div>
          <div style="display:flex;gap:6px;align-items:center;">
            <input
              type="text"
              id="p2p-guest-room-in"
              class="omni-m1-textarea"
              style="min-height:36px;height:36px;flex:1;color:#38bdf8;font-family:monospace;font-weight:600;"
              placeholder="Paste Room Code (e.g. omni-xxxx-xxxx) or Link..."
            />
            <button type="button" class="omni-m1-btn" id="btn-p2p-paste-guest" style="background:#0284c7;color:#ffffff;border-color:#38bdf8;white-space:nowrap;padding:0 12px;height:36px;font-weight:700;" title="Paste Code from Clipboard">
              <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.clipboard}<span>Paste</span></span>
            </button>
            <button type="button" class="omni-m1-btn" id="btn-p2p-clear-guest" style="min-width:32px;padding:0 8px;height:36px;" title="Clear input">
              ✕
            </button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input
              type="password"
              id="p2p-guest-password-in"
              class="omni-m1-textarea"
              style="min-height:34px;height:34px;flex:1;color:#f8fafc;"
              placeholder="Enter Room Password (if required by Teacher)..."
            />
            <button type="button" class="omni-m1-btn success" id="btn-p2p-join-room"><span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.rocket}<span>Join Room</span></span></button>
          </div>
        </div>

        <!-- Mobile 4G/5G TURN Relay Settings (Bypasses Carrier Symmetric CGNAT) -->
        <details style="background:rgba(15,23,42,0.85);border:1px solid #334155;border-radius:10px;padding:8px 12px;font-size:11.5px;color:#cbd5e1;">
          <summary style="cursor:pointer;font-weight:700;color:#38bdf8;user-select:none;display:inline-flex;align-items:center;gap:6px;">
            <span>⚙️ Mobile 4G/5G TURN Relay Settings</span>
            <span id="omni-turn-active-pill" style="display:none;background:#10b981;color:#ffffff;font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:999px;">ACTIVE</span>
          </summary>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
            <p style="margin:0;color:#94a3b8;font-size:11px;line-height:1.4;">
              Mobile data carriers (e.g. Teletalk, Jio, AT&amp;T) use <strong>Symmetric CGNAT</strong> firewalls that block direct P2P connections. A free TURN relay server bypasses this without any backend or database.
            </p>
            <div style="display:flex;flex-direction:column;gap:4px;">
              <label for="p2p-metered-api-in" style="font-size:10.5px;font-weight:700;color:#e2e8f0;">Option A: Metered.ca Free API URL (20 GB/month free, no card required)</label>
              <div style="display:flex;gap:6px;">
                <input
                  type="text"
                  id="p2p-metered-api-in"
                  class="omni-m1-textarea"
                  style="min-height:30px;height:30px;flex:1;font-size:11px;"
                  placeholder="https://<appname>.metered.live/api/v1/turn/credentials?apiKey=<KEY>"
                />
                <button type="button" class="omni-m1-btn primary" id="btn-p2p-fetch-turn" style="height:30px;padding:0 10px;font-size:11px;white-space:nowrap;">Fetch &amp; Save</button>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:4px;">
              <label for="p2p-custom-turn-url" style="font-size:10.5px;font-weight:700;color:#e2e8f0;">Option B: Manual TURN Server / CoTURN (urls | user | cred)</label>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <input
                  type="text"
                  id="p2p-custom-turn-url"
                  class="omni-m1-textarea"
                  style="min-height:30px;height:30px;flex:2;min-width:140px;font-size:11px;"
                  placeholder="turn:domain.com:3478"
                />
                <input
                  type="text"
                  id="p2p-custom-turn-user"
                  class="omni-m1-textarea"
                  style="min-height:30px;height:30px;flex:1;min-width:90px;font-size:11px;"
                  placeholder="Username"
                />
                <input
                  type="password"
                  id="p2p-custom-turn-pass"
                  class="omni-m1-textarea"
                  style="min-height:30px;height:30px;flex:1;min-width:90px;font-size:11px;"
                  placeholder="Password"
                />
                <button type="button" class="omni-m1-btn success" id="btn-p2p-save-turn" style="height:30px;padding:0 10px;font-size:11px;white-space:nowrap;">Save</button>
                <button type="button" class="omni-m1-btn danger" id="btn-p2p-clear-turn" style="height:30px;padding:0 10px;font-size:11px;white-space:nowrap;">Clear</button>
              </div>
            </div>
            <div id="p2p-turn-status-note" style="font-size:10.5px;color:#a7f3d0;"></div>
          </div>
        </details>

        <!-- Zero-Backend Network & Mobile Data Guidance -->
        <div style="background:rgba(30,41,59,0.55);border:1px solid rgba(148,163,184,0.18);border-radius:10px;padding:8px 12px;font-size:11px;color:#cbd5e1;line-height:1.45;">
          <strong style="color:#38bdf8;display:inline-flex;align-items:center;gap:4px;">📶 100% Serverless P2P (No Database Needed):</strong>
          <ul style="margin:4px 0 0 16px;padding:0;">
            <li><strong>Peer-to-Peer:</strong> Drawings &amp; audio flow directly browser-to-browser via WebRTC.</li>
            <li><strong>Mobile 4G/5G Data:</strong> If hosting on PC via <code>localhost</code>, your phone cannot open "localhost". Use a free tunnel (<code>npx localtunnel --port 5500</code>) or static deployment (GitHub Pages/Netlify) so your phone can load the page.</li>
            <li><strong>Same Wi-Fi Network:</strong> Open <code>http://&lt;PC-LAN-IP&gt;:5500</code> on your phone.</li>
          </ul>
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

    modal.querySelector('#btn-p2p-toggle-qr')?.addEventListener('click', () => {
      const qrBox = modal.querySelector('#p2p-qr-container');
      const qrImg = modal.querySelector('#p2p-qr-image');
      const outEl = modal.querySelector('#p2p-invite-link-out');
      if (!qrBox || !qrImg) return;
      const isHidden = qrBox.classList.contains('hidden');
      if (isHidden) {
        const link = outEl?.value || `${window.location.origin}${window.location.pathname}?omniroom=${this.roomId || ''}`;
        qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(link)}`;
        qrBox.classList.remove('hidden');
      } else {
        qrBox.classList.add('hidden');
      }
    });

    // Mobile 4G/5G TURN Relay UI Handlers
    const updateTurnStatusDisplay = () => {
      const activePill = modal.querySelector('#omni-turn-active-pill');
      const note = modal.querySelector('#p2p-turn-status-note');
      const saved = localStorage.getItem('omni_custom_ice_turn');
      if (saved) {
        if (activePill) activePill.style.display = 'inline-block';
        if (note) note.textContent = '✓ Active: Custom TURN relay is enabled for 4G/5G mobile connections.';
      } else {
        if (activePill) activePill.style.display = 'none';
        if (note) note.textContent = '';
      }
    };
    this.updateTurnStatusDisplay = updateTurnStatusDisplay;
    updateTurnStatusDisplay();

    modal.querySelector('#btn-p2p-fetch-turn')?.addEventListener('click', async () => {
      const apiIn = modal.querySelector('#p2p-metered-api-in');
      const url = (apiIn?.value || '').trim();
      if (!url) {
        this.onToast?.('Please enter your Metered API URL.');
        return;
      }
      try {
        this.onToast?.('Fetching TURN credentials...');
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data) && !data.iceServers) throw new Error('Invalid format');
        const list = Array.isArray(data) ? data : data.iceServers;
        localStorage.setItem('omni_custom_ice_turn', JSON.stringify(list));
        updateTurnStatusDisplay();
        this.onToast?.('✓ Metered TURN credentials saved! Mobile 4G/5G connections active.');
      } catch (err) {
        this.onToast?.(`Failed to fetch TURN credentials: ${err.message}`);
      }
    });

    modal.querySelector('#btn-p2p-save-turn')?.addEventListener('click', () => {
      const urlIn = modal.querySelector('#p2p-custom-turn-url');
      const userIn = modal.querySelector('#p2p-custom-turn-user');
      const passIn = modal.querySelector('#p2p-custom-turn-pass');
      const urlVal = (urlIn?.value || '').trim();
      const userVal = (userIn?.value || '').trim();
      const passVal = (passIn?.value || '').trim();

      if (!urlVal || !userVal || !passVal) {
        this.onToast?.('Please fill out TURN URL, Username, and Password.');
        return;
      }

      const cleanUrl = urlVal.startsWith('turn:') || urlVal.startsWith('turns:') ? urlVal : `turn:${urlVal}`;
      const config = [
        { urls: cleanUrl, username: userVal, credential: passVal },
        { urls: `${cleanUrl}?transport=tcp`, username: userVal, credential: passVal }
      ];
      localStorage.setItem('omni_custom_ice_turn', JSON.stringify(config));
      updateTurnStatusDisplay();
      this.onToast?.('✓ Custom TURN server saved for mobile 4G/5G connections!');
    });

    modal.querySelector('#btn-p2p-clear-turn')?.addEventListener('click', () => {
      localStorage.removeItem('omni_custom_ice_turn');
      const apiIn = modal.querySelector('#p2p-metered-api-in');
      const urlIn = modal.querySelector('#p2p-custom-turn-url');
      const userIn = modal.querySelector('#p2p-custom-turn-user');
      const passIn = modal.querySelector('#p2p-custom-turn-pass');
      if (apiIn) apiIn.value = '';
      if (urlIn) urlIn.value = '';
      if (userIn) userIn.value = '';
      if (passIn) passIn.value = '';
      updateTurnStatusDisplay();
      this.onToast?.('Cleared custom TURN relay settings.');
    });

    const nameInp = modal.querySelector('#p2p-user-display-name');
    nameInp?.addEventListener('input', (e) => {
      this.localUserName = e.target.value.trim() || this.localUserName;
    });

    const lockBtn = modal.querySelector('#btn-p2p-toggle-student-lock');
    lockBtn?.addEventListener('click', () => {
      if (this.peerRole === 'guest') {
        this.onToast?.('ℹ️ Only the Teacher (Host) can change classroom permissions.');
        return;
      }
      this.restrictStudentsToLaser = !this.restrictStudentsToLaser;
      lockBtn.classList.toggle('warning-lock', this.restrictStudentsToLaser);
      lockBtn.innerHTML = this.restrictStudentsToLaser
        ? `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.lock}<span>Students: Laser-Only</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.unlock}<span>Students: Can Edit</span></span>`;

      this.sendPeerPayload({
        type: 'collab:permissions',
        laserOnly: this.restrictStudentsToLaser,
        fromRole: 'host'
      });

      this.onToast?.(
        this.restrictStudentsToLaser
          ? 'Students restricted to Laser Pointer & Pan only!'
          : 'Students allowed to write and edit on the board.'
      );
    });

    modal.querySelector('#btn-p2p-create-host')?.addEventListener('click', () => {
      this.createWatch2GetherRoom();
    });

    modal.querySelector('#btn-p2p-copy-code')?.addEventListener('click', () => {
      const code = this.roomId || modal.querySelector('#p2p-host-code-badge')?.textContent;
      if (code && code !== 'omni-xxxx-xxxx') {
        navigator.clipboard?.writeText(code).then(() => {
          this.onToast?.(`Copied Room Code (${code}) to Clipboard!`);
        }).catch(() => {
          this.onToast?.(`Room Code: ${code}`);
        });
      } else {
        this.onToast?.('Create a Room first to generate a code.');
      }
    });

    modal.querySelector('#btn-p2p-copy-host')?.addEventListener('click', () => {
      const val = modal.querySelector('#p2p-invite-link-out')?.value;
      if (val) {
        navigator.clipboard?.writeText(val);
        this.onToast?.('Copied Room Invite Link to Clipboard!');
      }
    });

    modal.querySelector('#btn-p2p-paste-guest')?.addEventListener('click', async () => {
      const roomInp = modal.querySelector('#p2p-guest-room-in');
      try {
        if (navigator.clipboard?.readText) {
          const text = await navigator.clipboard.readText();
          if (text) {
            const parsed = extractRoomIdFromInput(text);
            const finalVal = parsed || text.trim();
            if (roomInp) {
              roomInp.value = finalVal;
              roomInp.focus();
            }
            this.onToast?.(`Pasted Code: ${finalVal}`);
            return;
          }
        }
      } catch (_) {}
      roomInp?.focus();
      this.onToast?.('Tap & hold the text box to paste your code!');
    });

    modal.querySelector('#btn-p2p-clear-guest')?.addEventListener('click', () => {
      const roomInp = modal.querySelector('#p2p-guest-room-in');
      if (roomInp) {
        roomInp.value = '';
        roomInp.focus();
      }
    });

    modal.querySelector('#p2p-guest-room-in')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const pwdInp = modal.querySelector('#p2p-guest-password-in');
        if (pwdInp && !pwdInp.value) {
          pwdInp.focus();
        } else {
          modal.querySelector('#btn-p2p-join-room')?.click();
        }
      }
    });

    modal.querySelector('#btn-p2p-join-room')?.addEventListener('click', () => {
      const rawRoom = modal.querySelector('#p2p-guest-room-in')?.value || '';
      const pwd = modal.querySelector('#p2p-guest-password-in')?.value || '';
      this.joinWatch2GetherRoom(rawRoom, pwd);
    });

    modal.querySelector('#p2p-guest-password-in')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        modal.querySelector('#btn-p2p-join-room')?.click();
      }
    });

    modal.querySelector('#btn-p2p-push-full')?.addEventListener('click', () => {
      this.broadcastFullBoardState();
      this.onToast?.('Synced full board & 3D viewports to peers!');
    });

    modal.querySelector('#btn-p2p-end-session')?.addEventListener('click', () => {
      this.endSessionPermanently(true, 'Session ended by user');
    });

    const topBarRight = document.querySelector('#top-bar .top-bar-right');
    if (topBarRight && !document.getElementById('btn-top-end-session')) {
      const topEndBtn = document.createElement('button');
      topEndBtn.type = 'button';
      topEndBtn.id = 'btn-top-end-session';
      topEndBtn.className = 'top-pill-btn hidden';
      topEndBtn.style.background = '#dc2626';
      topEndBtn.style.borderColor = '#f87171';
      topEndBtn.style.color = '#ffffff';
      topEndBtn.title = 'End Live P2P Session Now (Student slides will be cleared unless exported as PDF)';
      topEndBtn.innerHTML = `<span>⏹</span><span>End Session</span>`;
      topEndBtn.addEventListener('click', () => {
        this.endSessionPermanently(true, 'Session ended');
      });
      topBarRight.insertBefore(topEndBtn, topBarRight.firstChild);
      this.topEndSessionBtn = topEndBtn;
    }
  }

  openP2PModal() {
    this.p2pModalEl?.classList.remove('hidden');
    this.updateTurnStatusDisplay?.();
    if (this.roomId) {
      const codeRow = this.p2pModalEl?.querySelector('#p2p-host-code-display-row');
      const codeBadge = this.p2pModalEl?.querySelector('#p2p-host-code-badge');
      if (codeRow && (this.peerRole === 'host' || this.sessionActive)) {
        codeRow.classList.remove('hidden');
      }
      if (codeBadge) codeBadge.textContent = this.roomId;
    }
  }

  checkUrlForInviteLinkOnBoot() {
    try {
      const params = new URLSearchParams(window.location.search);
      let invitedRoom = params.get('omniroom') || params.get('room');
      if (!invitedRoom && window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''));
        invitedRoom = hashParams.get('omniroom') || hashParams.get('room');
      }
      if (!invitedRoom) return;

      // Immediately strip ?omniroom=... from the browser URL bar so reloading the tab later will NEVER auto-rejoin!
      const cleanUrl = window.location.origin + window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);

      const roomInp = this.p2pModalEl?.querySelector('#p2p-guest-room-in');
      if (roomInp) roomInp.value = invitedRoom.trim();

      this.openP2PModal();
      setTimeout(() => {
        const nameInp = this.p2pModalEl?.querySelector('#p2p-user-display-name');
        nameInp?.focus();
        nameInp?.select();
      }, 60);
      this.onToast?.(`Invite Code detected (${invitedRoom}) — Enter your Display Name to join!`);
    } catch (_) {}
  }

  getParticipantsList() {
    const list = [
      {
        peerId: this.peerInstance?.id || 'local',
        name: this.localUserName,
        role: this.peerRole,
        pingMs: this.localPingMs,
        inVoice: this.inVoiceChannel,
        voiceMuted: this.voiceMuted,
        speaking: this.localSpeaking
      }
    ];
    this.peerConnections.forEach((entry, pid) => {
      if (entry.authenticated) {
        list.push({
          peerId: pid,
          name: entry.name || 'Student',
          role: entry.role || 'guest',
          pingMs: entry.pingMs ?? null,
          inVoice: Boolean(entry.inVoice),
          voiceMuted: Boolean(entry.voiceMuted),
          speaking: Boolean(entry.speaking)
        });
      }
    });
    return list;
  }

  renderParticipantsStrip(customList = null) {
    if (customList) {
      this.latestRosterList = customList;
    }
    const list = customList || this.latestRosterList || this.getParticipantsList();
    this.renderVoiceRosterUI(list);

    const stripEl = this.p2pModalEl?.querySelector('#p2p-participants-strip');
    const listEl = this.p2pModalEl?.querySelector('#p2p-participants-list');
    if (!stripEl || !listEl) return;

    if (!this.sessionActive && !this.peerInstance) {
      stripEl.classList.add('hidden');
      return;
    }

    stripEl.classList.remove('hidden');
    listEl.innerHTML = list
      .map((p) => {
        const isHost = p.role === 'host';
        const badgeBg = isHost ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)';
        const badgeBorder = isHost ? '#f59e0b' : '#10b981';
        const icon = isHost ? VECTOR_ICONS.crown : VECTOR_ICONS.student;
        const pingTxt = typeof p.pingMs === 'number' ? ` • ${p.pingMs}ms` : '';
        return `
          <span style="display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:${badgeBg};border:1px solid ${badgeBorder};font-size:11px;font-weight:700;color:#f8fafc;">
            <span style="display:inline-flex;align-items:center;">${icon}</span>
            <span>${p.name}${pingTxt}</span>
          </span>
        `;
      })
      .join('');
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

    const hasRoomOrConn = Boolean(isConnected || this.peerInstance || this.rtcPeer);
    const modalEndBtn = this.p2pModalEl?.querySelector('#btn-p2p-end-session');
    modalEndBtn?.classList.toggle('hidden', !hasRoomOrConn);
    this.topEndSessionBtn?.classList.toggle('hidden', !hasRoomOrConn);
    this.renderParticipantsStrip();
  }

  enterStudentZeroSaveSandbox() {
    if (this.boardManager.isEphemeralStudentSession) return;
    const st = store.getState();
    this.preSessionStudentBackup = {
      currentFileId: st.currentFileId,
      currentFileTitle: st.currentFileTitle,
      currentCourseFolder: st.currentCourseFolder,
      currentPageIndex: st.currentPageIndex,
      pages: JSON.parse(JSON.stringify(st.pages || []))
    };
    this.boardManager.isEphemeralStudentSession = true;
    if (this.boardManager.thumbTimer) {
      clearTimeout(this.boardManager.thumbTimer);
      this.boardManager.thumbTimer = null;
    }
    store.setState(
      { autosaveStatus: 'Temp Session (Export PDF to Save)' },
      'autosave:status'
    );
  }

  wipeStudentTemporarySessionBoard() {
    if (!this.boardManager.isEphemeralStudentSession) return;
    this.boardManager.isEphemeralStudentSession = false;

    if (this.app.model3DViewer?.instances) {
      Array.from(this.app.model3DViewer.instances.keys()).forEach((id) => {
        this.app.model3DViewer.destroyInstance(id, false);
      });
    }

    const backup = this.preSessionStudentBackup;
    this.preSessionStudentBackup = null;

    if (backup && Array.isArray(backup.pages) && backup.pages.length > 0) {
      store.setState(
        {
          currentFileId: backup.currentFileId,
          currentFileTitle: backup.currentFileTitle,
          currentCourseFolder: backup.currentCourseFolder,
          pages: backup.pages,
          currentPageIndex: backup.currentPageIndex || 0,
          autosaveStatus: 'Saved'
        },
        'pages:updated'
      );
      this.boardManager.switchToPage(backup.currentPageIndex || 0, true);
    } else {
      const freshPage = store.createPageDescriptor(1);
      store.setState(
        {
          pages: [freshPage],
          currentPageIndex: 0,
          autosaveStatus: 'Saved'
        },
        'pages:updated'
      );
      this.boardManager.switchToPage(0, true);
    }
  }

  endSessionPermanently(notifyPeer = true, reason = 'Session ended') {
    const wasStudent = this.peerRole === 'guest';
    const wasActive =
      this.sessionActive || Boolean(this.peerInstance) || Boolean(this.rtcPeer);

    if (notifyPeer) {
      this.sendPeerPayload({ type: 'session:ended', reason });
    }

    this.sessionActive = false;
    this.roomId = null;
    this.roomPassword = '';
    this.latestRosterList = null;
    this.incomingBinaryChunks.clear();
    this.teardownVoiceAndEphemeralChat();

    this.peerConnections.forEach((entry) => {
      try {
        entry.conn.close();
      } catch (_) {}
    });
    this.peerConnections.clear();

    if (this.peerInstance) {
      try {
        this.peerInstance.destroy();
      } catch (_) {}
      this.peerInstance = null;
    }

    if (this.dataChannel) {
      try {
        this.dataChannel.close();
      } catch (_) {}
      this.dataChannel = null;
    }
    if (this.rtcPeer) {
      try {
        this.rtcPeer.close();
      } catch (_) {}
      this.rtcPeer = null;
    }

    if (this.activeJoinTimeoutTimer) {
      clearTimeout(this.activeJoinTimeoutTimer);
      this.activeJoinTimeoutTimer = null;
    }

    this.remoteCursorEl?.classList.add('hidden');
    this.applyStudentLaserLockState(false);

    const linkOut = this.p2pModalEl?.querySelector('#p2p-invite-link-out');
    if (linkOut) linkOut.value = '';
    const codeRow = this.p2pModalEl?.querySelector('#p2p-host-code-display-row');
    const codeBadge = this.p2pModalEl?.querySelector('#p2p-host-code-badge');
    if (codeRow) codeRow.classList.add('hidden');
    if (codeBadge) codeBadge.textContent = 'omni-xxxx-xxxx';
    const qrBox = this.p2pModalEl?.querySelector('#p2p-qr-container');
    if (qrBox) qrBox.classList.add('hidden');

    // Ensure URL bar has no leftover ?omniroom= or ?room= parameter
    if (window.location.search.includes('omniroom=') || window.location.search.includes('room=')) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    if (wasStudent) {
      this.wipeStudentTemporarySessionBoard();
    }

    this.updateP2PStatusUI('Disconnected (Session Closed)', false);
    if (wasActive) {
      this.onToast?.(
        wasStudent
          ? `⏹ ${reason} — Temporary session slides were deleted.`
          : `⏹ Live Session Ended Permanently.`
      );
    }
  }

  async createWatch2GetherRoom() {
    try {
      this.endSessionPermanently(false);
      const nameInput = this.p2pModalEl?.querySelector('#p2p-user-display-name');
      if (nameInput && nameInput.value.trim()) {
        this.localUserName = nameInput.value.trim();
      } else if (this.localUserName.startsWith('Guest-')) {
        this.localUserName = 'Teacher (Host)';
        if (nameInput) nameInput.value = this.localUserName;
      }

      const pwdInput = this.p2pModalEl?.querySelector('#p2p-host-password');
      this.roomPassword = (pwdInput?.value || '').trim();
      this.peerRole = 'host';
      this.boardManager.isEphemeralStudentSession = false;
      this.applyStudentLaserLockState(false);

      this.updateP2PStatusUI('Creating Room...', false);
      await ensurePeerJSLoaded();

      const roomCode = generateRoomCode();
      this.roomId = roomCode;

      const peer = new window.Peer(roomCode, {
        debug: 1,
        config: getWebRTCConfiguration(),
        pingInterval: 5000
      });
      this.peerInstance = peer;

      // Keep signaling connection permanently alive with auto-reconnect
      peer.on('disconnected', () => {
        console.warn('[OmniCollab] Host disconnected from signaling server, auto-reconnecting...');
        if (peer && !peer.destroyed) {
          try {
            peer.reconnect();
          } catch (_) {}
        }
      });

      peer.on('open', (id) => {
        const inviteUrl = `${window.location.origin}${window.location.pathname}?omniroom=${encodeURIComponent(id)}`;
        const outEl = this.p2pModalEl?.querySelector('#p2p-invite-link-out');
        if (outEl) outEl.value = inviteUrl;
        const codeRow = this.p2pModalEl?.querySelector('#p2p-host-code-display-row');
        const codeBadge = this.p2pModalEl?.querySelector('#p2p-host-code-badge');
        if (codeRow) codeRow.classList.remove('hidden');
        if (codeBadge) codeBadge.textContent = id;
        const qrImg = this.p2pModalEl?.querySelector('#p2p-qr-image');
        if (qrImg) {
          qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(inviteUrl)}`;
        }
        navigator.clipboard?.writeText(inviteUrl).catch(() => {});
        this.updateP2PStatusUI(
          `Room Live (${id})${this.roomPassword ? ' (Password Set)' : ''}`,
          true
        );
        this.onToast?.(`Room Live! Share Code (${id}) or link with students.`);
      });

      this.bindPeerVoiceCallHandler(peer);
      this.showCommsDockWhenActive();

      peer.on('connection', (conn) => {
        this.handleIncomingHostConnection(conn);
      });

      peer.on('error', (err) => {
        this.onToast?.(`Room Error: ${err.type || err.message}`);
      });
    } catch (err) {
      this.onToast?.(`Could not create room: ${err.message}`);
    }
  }

  handleIncomingHostConnection(conn) {
    const peerId = conn.peer;
    this.peerConnections.set(peerId, {
      conn,
      name: 'Connecting...',
      role: 'guest',
      authenticated: false
    });

    conn.on('data', (raw) => {
      try {
        // Security Guard 1: Drop oversized payloads (>2.5 MB) to prevent memory DoS attacks
        if (typeof raw === 'string' && raw.length > 2500000) {
          return;
        }
        const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!msg || typeof msg !== 'object') return;
        const entry = this.peerConnections.get(peerId);
        if (!entry) return;

        // 1. Verify Student Join Request & Room Password
        if (msg.type === 'room:join-request') {
          if (this.roomPassword && String(msg.password || '') !== this.roomPassword) {
            conn.send(
              JSON.stringify({
                type: 'room:join-rejected',
                reason: 'Incorrect Room Password!'
              })
            );
            setTimeout(() => {
              try {
                conn.close();
              } catch (_) {}
              this.peerConnections.delete(peerId);
            }, 250);
            return;
          }

          entry.authenticated = true;
          entry.name = escapePeerHtml(String(msg.name || 'Student').trim().slice(0, 28)) || 'Student';
          this.sessionActive = true;

          const roster = this.getParticipantsList();
          conn.send(
            JSON.stringify({
              type: 'room:join-accepted',
              hostName: this.localUserName,
              laserOnly: this.restrictStudentsToLaser,
              participants: roster
            })
          );

          this.sendPeerPayload({
            type: 'room:roster',
            participants: roster
          });

          this.updateP2PStatusUI(
            `Room Live (${this.peerConnections.size} Student${this.peerConnections.size === 1 ? '' : 's'})`,
            true
          );
          this.onToast?.(`${entry.name} joined the room!`);
          this.broadcastFullBoardState();
          return;
        }

        if (!entry.authenticated) return;

        // Security Guard 2: Force senderName & fromRole to the Host's verified record so a student cannot impersonate the Teacher
        msg.senderName = entry.name;
        msg.fromRole = 'guest';

        // Security Guard 3: Block guests from spoofing Host-only control or full-board-wipe packets
        if (
          msg.type === 'collab:permissions' ||
          msg.type === 'room:roster' ||
          msg.type === 'session:ended' ||
          msg.type === 'board:full-sync'
        ) {
          return;
        }

        // Security Guard 4: Strictly enforce Laser-Only Mode on the Host before accepting or relaying any board edits
        if (this.restrictStudentsToLaser) {
          const allowedInLaserLock =
            msg.type === 'cursor:move' ||
            msg.type === 'laser:stroke' ||
            (msg.type === 'ink:live-frame' && msg.tool === 'laser') ||
            msg.type === 'collab:chat' ||
            msg.type === 'collab:ping' ||
            msg.type === 'collab:pong' ||
            msg.type === 'collab:ping-report' ||
            msg.type === 'collab:voice-state';
          if (!allowedInLaserLock) {
            return;
          }
        }

        // Handle per-connection Ping/Pong & Voice State on Host
        if (msg.type === 'collab:ping') {
          try {
            conn.send(JSON.stringify({ type: 'collab:pong', t0: msg.t0 }));
          } catch (_) {}
          return;
        }
        if (msg.type === 'collab:pong' && typeof msg.t0 === 'number') {
          entry.pingMs = Math.max(1, Math.round(performance.now() - msg.t0));
          this.localPingMs = entry.pingMs;
          this.sendPeerPayload({
            type: 'room:roster',
            participants: this.getParticipantsList()
          });
          this.renderParticipantsStrip();
          return;
        }
        if (msg.type === 'collab:ping-report' && typeof msg.pingMs === 'number') {
          entry.pingMs = msg.pingMs;
          this.localPingMs = msg.pingMs;
          this.sendPeerPayload({
            type: 'room:roster',
            participants: this.getParticipantsList()
          });
          this.renderParticipantsStrip();
          return;
        }
        if (msg.type === 'collab:voice-state') {
          entry.inVoice = Boolean(msg.inVoice);
          entry.voiceMuted = Boolean(msg.voiceMuted);
          entry.speaking = Boolean(msg.speaking);
          this.sendPeerPayload({
            type: 'room:roster',
            participants: this.getParticipantsList()
          });
          this.renderParticipantsStrip();
          return;
        }

        // Relay verified & sanitized student events to all other students in the room
        const safeRelayJson = JSON.stringify(msg);
        this.peerConnections.forEach((other, otherId) => {
          if (otherId !== peerId && other.authenticated && other.conn?.open) {
            try {
              other.conn.send(safeRelayJson);
            } catch (_) {}
          }
        });

        this.handleIncomingPeerPayload(msg);
      } catch (_) {}
    });

    const handleDisconnect = () => {
      const entry = this.peerConnections.get(peerId);
      this.peerConnections.delete(peerId);
      if (entry?.authenticated) {
        this.onToast?.(`${entry.name} left the room.`);
        this.sendPeerPayload({
          type: 'room:roster',
          participants: this.getParticipantsList()
        });
      }
      this.updateP2PStatusUI(
        `Room Live (${this.peerConnections.size} Student${this.peerConnections.size === 1 ? '' : 's'})`,
        true
      );
    };

    conn.on('close', handleDisconnect);
    conn.on('error', handleDisconnect);
  }

  async joinWatch2GetherRoom(rawRoomInput, enteredPassword = '') {
    const targetRoomId = extractRoomIdFromInput(rawRoomInput);
    if (!targetRoomId) {
      this.onToast?.('Paste a valid Invite Link or Room Code first.');
      return;
    }

    try {
      this.endSessionPermanently(false);
      const nameInput = this.p2pModalEl?.querySelector('#p2p-user-display-name');
      if (nameInput && nameInput.value.trim()) {
        this.localUserName = nameInput.value.trim();
      }

      this.peerRole = 'guest';
      this.roomId = targetRoomId;
      this.updateP2PStatusUI('Step 1/3: Connecting to signaling network...', false);

      await ensurePeerJSLoaded();

      const peer = new window.Peer({
        debug: 1,
        config: getWebRTCConfiguration(),
        pingInterval: 5000
      });
      this.peerInstance = peer;
      this.bindPeerVoiceCallHandler(peer);

      let connectionResolved = false;
      const joinTimeoutTimer = setTimeout(() => {
        if (!connectionResolved && this.peerRole === 'guest' && !this.sessionActive) {
          this.onToast?.(`⏱ Connection timed out connecting to "${targetRoomId}". Verify that the Host is active and the room code is correct.`);
          this.endSessionPermanently(false, 'Connection timed out');
        }
      }, 15000);
      this.activeJoinTimeoutTimer = joinTimeoutTimer;

      peer.on('disconnected', () => {
        if (peer && !peer.destroyed && !connectionResolved) {
          try {
            peer.reconnect();
          } catch (_) {}
        }
      });

      peer.on('open', () => {
        this.updateP2PStatusUI(`Step 2/3: Contacting Host (${targetRoomId})...`, false);
        const conn = peer.connect(targetRoomId, { reliable: true });
        this.dataChannel = conn;

        conn.on('open', () => {
          this.updateP2PStatusUI('Step 3/3: Authenticating with Host...', false);
          conn.send(
            JSON.stringify({
              type: 'room:join-request',
              name: this.localUserName,
              password: String(enteredPassword || '').trim()
            })
          );
        });

        conn.on('error', (err) => {
          console.error('[OmniCollab] Guest connection error:', err);
          if (!connectionResolved) {
            clearTimeout(joinTimeoutTimer);
            this.onToast?.(`P2P Connection Error: ${err?.message || err?.type || 'Handshake failed'}`);
            this.endSessionPermanently(false, 'Connection error');
          }
        });

        conn.on('data', (raw) => {
          try {
            const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (msg.type === 'room:join-rejected') {
              connectionResolved = true;
              clearTimeout(joinTimeoutTimer);
              this.onToast?.(msg.reason || 'Join rejected by Host.');
              this.endSessionPermanently(false, msg.reason || 'Join rejected');
              return;
            }
            if (msg.type === 'room:join-accepted') {
              connectionResolved = true;
              clearTimeout(joinTimeoutTimer);
              this.sessionActive = true;
              this.enterStudentZeroSaveSandbox();
              this.peerConnections.set(targetRoomId, {
                conn,
                name: msg.hostName || 'Teacher',
                role: 'host',
                authenticated: true
              });
              this.applyStudentLaserLockState(Boolean(msg.laserOnly));
              this.updateP2PStatusUI(`Connected to ${msg.hostName || 'Teacher'}`, true);
              this.renderParticipantsStrip(msg.participants);
              this.showCommsDockWhenActive();
              this.p2pModalEl?.classList.add('hidden');
              this.onToast?.(
                `Joined ${msg.hostName || 'Teacher'}'s Room as "${this.localUserName}"! (Slides are temporary unless exported to PDF)`
              );
              return;
            }
            if (msg.type === 'room:roster' && Array.isArray(msg.participants)) {
              this.renderParticipantsStrip(msg.participants);
              return;
            }
            this.handleIncomingPeerPayload(msg);
          } catch (_) {}
        });

        conn.on('close', () => {
          if (this.sessionActive) {
            this.endSessionPermanently(false, 'Host closed the room');
          }
        });
      });

      peer.on('error', (err) => {
        clearTimeout(joinTimeoutTimer);
        let errorMsg = `Could not join room "${targetRoomId}": `;
        if (err.type === 'peer-unavailable') {
          errorMsg = `Room "${targetRoomId}" was not found or Host is offline. Verify room code!`;
        } else if (err.type === 'network') {
          errorMsg = 'Network error: could not reach signaling network. Check your internet connection.';
        } else if (err.type === 'server-error') {
          errorMsg = 'Signaling server busy. Please wait a moment and try again.';
        } else {
          errorMsg += err.type || err.message;
        }
        this.onToast?.(errorMsg);
        this.endSessionPermanently(false, 'Room unavailable');
      });
    } catch (err) {
      this.onToast?.(`Join Error: ${err.message}`);
    }
  }

  sendPeerPayload(payload) {
    const enriched = {
      ...payload,
      senderName: this.localUserName
    };
    const json = JSON.stringify(enriched);

    // Send to all authenticated PeerJS connections (Host -> all Students, or Student -> Host)
    this.peerConnections.forEach((entry) => {
      if (entry.authenticated && entry.conn && entry.conn.open) {
        try {
          entry.conn.send(json);
        } catch (_) {}
      }
    });

    // Fallback if Student's primary connection is stored in this.dataChannel
    if (
      this.peerRole === 'guest' &&
      this.dataChannel &&
      this.dataChannel.open &&
      this.sessionActive
    ) {
      const alreadySent = Array.from(this.peerConnections.values()).some(
        (e) => e.conn === this.dataChannel
      );
      if (!alreadySent) {
        try {
          this.dataChannel.send(json);
        } catch (_) {}
      }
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

    // Also sync any open Ruler, Protractor, or Compass on the board
    const geomTools =
      this.app.geometryTools || this.app.features?.get('geometry-tools');
    geomTools?.emitGeometryLiveState(true);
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

    // 0. Permanent Session Termination Signal from Peer
    if (msg.type === 'session:ended') {
      this.endSessionPermanently(false, msg.reason || 'Peer ended the session');
      return;
    }

    // 0A. Ping / Pong Latency Measurement on Student Side
    if (msg.type === 'collab:ping') {
      this.sendPeerPayload({ type: 'collab:pong', t0: msg.t0 });
      return;
    }
    if (msg.type === 'collab:pong' && typeof msg.t0 === 'number') {
      const rtt = Math.max(1, Math.round(performance.now() - msg.t0));
      this.localPingMs = rtt;
      this.sendPeerPayload({ type: 'collab:ping-report', pingMs: rtt });
      this.renderParticipantsStrip();
      return;
    }

    // 0B. Ephemeral Text Chat Message
    if (msg.type === 'collab:chat' && msg.text) {
      this.appendChatMessageToUI({
        sender: msg.senderName || 'Peer',
        role: msg.fromRole || 'guest',
        text: msg.text,
        time: msg.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSelf: false
      });
      return;
    }

    // 0C. Voice Activity / Mute State Update
    if (msg.type === 'collab:voice-state') {
      if (this.peerRole === 'host') {
        this.renderParticipantsStrip();
      }
      return;
    }

    // 1. Classroom Laser-Only Restriction Toggle from Teacher
    if (msg.type === 'collab:permissions') {
      if (this.peerRole === 'guest' || !this.dataChannel) {
        this.applyStudentLaserLockState(Boolean(msg.laserOnly));
      }
      return;
    }

    // 2. Remote Peer Cursor (Hardware-Accelerated via translate3d)
    if (msg.type === 'peer:cursor') {
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const zoom = vpt[0] || 1;
      const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
      const sx = Math.round(rect.left + (msg.wx * zoom + vpt[4]));
      const sy = Math.round(rect.top + (msg.wy * zoom + vpt[5]));
      if (this.remoteCursorEl) {
        this.remoteCursorEl.classList.remove('hidden');
        this.remoteCursorEl.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
        const lbl = this.remoteCursorEl.querySelector('#omni-remote-peer-label');
        if (lbl) {
          lbl.textContent =
            msg.senderName || (msg.role === 'host' ? 'Teacher' : 'Student');
        }
      }
      return;
    }

    // 2B. Real-Time Wet-Ink, Shape, Arrow & Eraser Live Frame (Draws BEFORE pen is lifted!)
    if (msg.type === 'ink:live-frame') {
      if (
        this.peerRole === 'host' &&
        this.restrictStudentsToLaser &&
        msg.fromRole === 'guest' &&
        msg.tool !== 'laser'
      ) {
        return;
      }
      this.inkEngine?.applyRemoteLiveInkFrame(msg);
      return;
    }

    // 2C. Live Geometry Instruments Mirroring (Ruler, Protractor & Compass)
    if (msg.type === 'geom:live-state' && msg.state) {
      if (this.peerRole === 'host' && this.restrictStudentsToLaser && msg.fromRole === 'guest') {
        return;
      }
      const geomTools =
        this.app.geometryTools || this.app.features?.get('geometry-tools');
      geomTools?.applyRemoteGeometryLiveState(msg.state);
      return;
    }

    // 2D. Live On-Canvas LaTeX Math Preview while typing
    if (msg.type === 'math:live-state' && msg.state) {
      if (this.peerRole === 'host' && this.restrictStudentsToLaser && msg.fromRole === 'guest') {
        return;
      }
      this.renderRemoteLiveMathPreview(msg.state, msg.senderName || 'Teacher');
      return;
    }

    // 2E. Live Chemical Formula & MolDraw 2D Studio Preview while typing/drawing
    if (msg.type === 'chem:live-state' && msg.state) {
      if (this.peerRole === 'host' && this.restrictStudentsToLaser && msg.fromRole === 'guest') {
        return;
      }
      this.renderRemoteLiveChemPreview(msg.state, msg.senderName || 'Teacher');
      return;
    }

    // 2F. Live Casio fx-CG50 Calculator Window & LCD Mirroring
    if (msg.type === 'calc:live-state' && msg.state) {
      if (this.peerRole === 'host' && this.restrictStudentsToLaser && msg.fromRole === 'guest') {
        return;
      }
      const calcFeat =
        this.app.scientificCalculator ||
        this.app.features?.get('scientific-calculator');
      calcFeat?.applyRemoteCalculatorState(msg.state);
      return;
    }

    // 2G. Live 3D Atomic & Orbital Dissection Studio Mirroring
    if (msg.type === 'atom:live-state' && msg.state) {
      if (this.peerRole === 'host' && this.restrictStudentsToLaser && msg.fromRole === 'guest') {
        return;
      }
      const atomFeat =
        this.app.atomicStudio ||
        this.app.features?.get('atomic-orbital-studio');
      atomFeat?.applyRemoteAtomStudioState(msg.state);
      return;
    }

    // 3. Live Disappearing Laser Pointer Stroke (Allowed from both Teacher & Laser-Locked Students!)
    if (msg.type === 'laser:stroke' && msg.objData) {
      this.renderRemoteLaserStroke(msg.objData);
      return;
    }

    // 3B. Synchronized YouTube & Video Playback (Host-locked when Student Laser-Only mode is on)
    if (msg.type === 'media:playback-sync' && msg.omniId) {
      if (this.peerRole === 'host' && this.restrictStudentsToLaser && msg.fromRole === 'guest') {
        return;
      }
      const webEmbeds = this.app.features?.get('web-youtube-embeds');
      if (webEmbeds && typeof webEmbeds.applyRemotePlaybackSync === 'function') {
        webEmbeds.applyRemotePlaybackSync(msg);
      }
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
    if (!this.sessionActive) return false;
    for (const entry of this.peerConnections.values()) {
      if (entry.authenticated && entry.conn && entry.conn.open) return true;
    }
    return Boolean(
      this.dataChannel && (this.dataChannel.open || this.dataChannel.readyState === 'open')
    );
  }

  /* ============================================================================
   * CHUNK 3: DISCORD-STYLE VOICE CHAT, EPHEMERAL TEXT CHAT & LIVE PING ENGINE
   * ============================================================================ */

  buildCommsDockUI() {
    document.getElementById('omni-comms-dock')?.remove();
    document.getElementById('omni-comms-restore-pill')?.remove();
    document.getElementById('omni-voice-audio-container')?.remove();

    const audioBucket = document.createElement('div');
    audioBucket.id = 'omni-voice-audio-container';
    audioBucket.style.cssText =
      'position:fixed;width:1px;height:1px;opacity:0.001;pointer-events:none;left:-9999px;top:-9999px;overflow:hidden;';
    document.body.appendChild(audioBucket);
    this.audioBucketEl = audioBucket;

    const dock = document.createElement('div');
    dock.id = 'omni-comms-dock';
    dock.className = 'omni-comms-dock hidden';
    dock.innerHTML = `
      <div class="omni-comms-top-tabs" id="omni-comms-drag-handle">
        <button type="button" class="omni-comms-tab-btn active" data-comms-tab="voice">
          <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.volume}<span>Voice Chat</span></span>
        </button>
        <button type="button" class="omni-comms-tab-btn" data-comms-tab="chat">
          <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.message}<span>Text Chat</span></span>
          <span id="omni-chat-tab-badge" class="omni-unread-badge hidden">0</span>
        </button>
        <button type="button" class="omni-comms-min-btn" id="btn-comms-minimize" title="Hide Voice &amp; Chat Window">−</button>
      </div>

      <!-- TAB 1: Serverless Discord-Style Voice Chat & Live Ping -->
      <div class="omni-comms-panel" data-comms-panel="voice">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:10.5px;font-weight:800;color:#94a3b8;text-transform:uppercase;">
          <span>Room Participants &amp; Ping</span>
          <span id="omni-local-ping-readout" style="color:#34d399;font-family:var(--font-mono,monospace);">Ping: -- ms</span>
        </div>
        <div id="omni-voice-roster" class="omni-voice-roster"></div>
        <div class="omni-voice-controls-bar">
          <button type="button" class="omni-m1-btn success" id="btn-voice-join" style="flex:1;justify-content:center;">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.mic}<span>Join Voice</span></span>
          </button>
          <button type="button" class="omni-m1-btn hidden" id="btn-voice-mute" title="Mute / Unmute Microphone">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.mic}<span>Mic ON</span></span>
          </button>
          <button type="button" class="omni-m1-btn hidden" id="btn-voice-deafen" title="Deafen / Undeafen Incoming Audio">
            <span style="display:inline-flex;align-items:center;">${VECTOR_ICONS.headphones}</span>
          </button>
          <button type="button" class="omni-m1-btn hidden" id="btn-voice-speaker" title="Toggle Loudspeaker / Phone Earpiece">
            <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.volume}<span>Speaker</span></span>
          </button>
        </div>
      </div>

      <!-- TAB 2: Ephemeral Session Text Chat (Auto-Deletes on Session End) -->
      <div class="omni-comms-panel hidden" data-comms-panel="chat">
        <div style="font-size:10px;color:#94a3b8;text-align:center;border-bottom:1px solid rgba(148,163,184,0.15);padding-bottom:4px;display:flex;align-items:center;justify-content:center;gap:4px;">
          ${VECTOR_ICONS.lock}<span>Ephemeral Room Chat — Messages disappear when session ends</span>
        </div>
        <div id="omni-chat-messages" class="omni-chat-messages"></div>
        <div class="omni-chat-input-row">
          <input
            type="text"
            id="omni-chat-input"
            class="omni-chat-input"
            placeholder="Message room (Enter to send)..."
            autocomplete="off"
          />
          <button type="button" class="omni-m1-btn primary" id="btn-chat-send" style="padding:6px 10px;">➤</button>
        </div>
      </div>
    `;
    document.body.appendChild(dock);
    this.commsDockEl = dock;

    const pill = document.createElement('button');
    pill.type = 'button';
    pill.id = 'omni-comms-restore-pill';
    pill.className = 'omni-comms-restore-pill hidden';
    pill.innerHTML = `
      <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.volume}<span>Voice &amp; Chat</span></span>
      <span id="omni-pill-unread-badge" class="omni-unread-badge hidden">0</span>
    `;
    document.body.appendChild(pill);
    this.commsRestorePillEl = pill;

    ['pointerdown', 'mousedown', 'click', 'dblclick', 'wheel', 'keydown'].forEach((ev) => {
      dock.addEventListener(ev, (e) => e.stopPropagation());
    });

    dock.querySelectorAll('[data-comms-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.switchCommsTab(btn.getAttribute('data-comms-tab'));
      });
    });

    dock.querySelector('#btn-comms-minimize')?.addEventListener('click', () => {
      this.commsDockMinimized = true;
      dock.classList.add('hidden');
      pill.classList.remove('hidden');
    });

    pill.addEventListener('click', () => {
      this.commsDockMinimized = false;
      pill.classList.add('hidden');
      dock.classList.remove('hidden');
      if (this.activeCommsTab === 'chat') {
        this.clearUnreadChatCount();
      }
    });

    dock.querySelector('#btn-voice-join')?.addEventListener('click', () => {
      this.toggleJoinVoiceChannel();
    });
    dock.querySelector('#btn-voice-mute')?.addEventListener('click', () => {
      this.toggleVoiceMute();
    });
    dock.querySelector('#btn-voice-deafen')?.addEventListener('click', () => {
      this.toggleVoiceDeafen();
    });
    dock.querySelector('#btn-voice-speaker')?.addEventListener('click', () => {
      this.toggleAudioOutputMode();
    });

    const chatInp = dock.querySelector('#omni-chat-input');
    const sendBtn = dock.querySelector('#btn-chat-send');
    sendBtn?.addEventListener('click', () => this.sendEphemeralChatMessage());
    chatInp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.sendEphemeralChatMessage();
      }
    });
  }

  showCommsDockWhenActive() {
    if (this.commsDockMinimized) {
      this.commsRestorePillEl?.classList.remove('hidden');
    } else {
      this.commsDockEl?.classList.remove('hidden');
    }
    this.renderParticipantsStrip();
  }

  switchCommsTab(tabId) {
    this.activeCommsTab = tabId === 'chat' ? 'chat' : 'voice';
    this.commsDockEl?.querySelectorAll('[data-comms-tab]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-comms-tab') === this.activeCommsTab);
    });
    this.commsDockEl?.querySelectorAll('[data-comms-panel]').forEach((p) => {
      p.classList.toggle('hidden', p.getAttribute('data-comms-panel') !== this.activeCommsTab);
    });
    if (this.activeCommsTab === 'chat') {
      this.clearUnreadChatCount();
      setTimeout(() => {
        this.commsDockEl?.querySelector('#omni-chat-input')?.focus();
      }, 20);
    }
  }

  clearUnreadChatCount() {
    this.unreadChatCount = 0;
    document.getElementById('omni-chat-tab-badge')?.classList.add('hidden');
    document.getElementById('omni-pill-unread-badge')?.classList.add('hidden');
  }

  sendEphemeralChatMessage() {
    const inp = this.commsDockEl?.querySelector('#omni-chat-input');
    if (!inp) return;
    const text = inp.value.trim();
    if (!text) return;
    inp.value = '';

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.appendChatMessageToUI({
      sender: this.localUserName,
      role: this.peerRole,
      text,
      time,
      isSelf: true
    });

    this.sendPeerPayload({
      type: 'collab:chat',
      fromRole: this.peerRole,
      text,
      time
    });
  }

  appendChatMessageToUI(msgObj) {
    this.chatMessages.push(msgObj);
    const listEl = this.commsDockEl?.querySelector('#omni-chat-messages');
    if (!listEl) return;

    const div = document.createElement('div');
    div.className = `omni-chat-msg ${msgObj.isSelf ? 'self' : ''}`;

    const meta = document.createElement('div');
    meta.className = 'omni-chat-meta';
    const roleIcon = msgObj.role === 'host' ? VECTOR_ICONS.crown : VECTOR_ICONS.student;
    const nameSpan = document.createElement('span');
    nameSpan.style.display = 'inline-flex';
    nameSpan.style.alignItems = 'center';
    nameSpan.style.gap = '4px';
    nameSpan.innerHTML = `${roleIcon}<span>${escapePeerHtml(msgObj.sender)}</span>`;
    const timeSpan = document.createElement('span');
    timeSpan.style.color = '#94a3b8';
    timeSpan.textContent = msgObj.time || '';
    meta.append(nameSpan, timeSpan);

    const body = document.createElement('div');
    body.textContent = msgObj.text;

    div.append(meta, body);
    listEl.appendChild(div);
    listEl.scrollTop = listEl.scrollHeight;

    if (!msgObj.isSelf && (this.activeCommsTab !== 'chat' || this.commsDockMinimized)) {
      this.unreadChatCount += 1;
      const tabBadge = document.getElementById('omni-chat-tab-badge');
      const pillBadge = document.getElementById('omni-pill-unread-badge');
      if (tabBadge) {
        tabBadge.textContent = String(this.unreadChatCount);
        tabBadge.classList.remove('hidden');
      }
      if (pillBadge) {
        pillBadge.textContent = String(this.unreadChatCount);
        pillBadge.classList.remove('hidden');
      }
    }
  }

  renderVoiceRosterUI(participants = []) {
    const rosterEl = this.commsDockEl?.querySelector('#omni-voice-roster');
    if (!rosterEl) return;

    const pingReadout = document.getElementById('omni-local-ping-readout');
    if (pingReadout) {
      pingReadout.textContent =
        typeof this.localPingMs === 'number' ? `Ping: ${this.localPingMs} ms` : 'Ping: -- ms';
    }

    rosterEl.innerHTML = participants
      .map((p) => {
        const initials = String(p.name || 'U')
          .trim()
          .slice(0, 2)
          .toUpperCase();
        const isSpeaking = Boolean(p.inVoice && p.speaking && !p.voiceMuted);
        const pingVal = typeof p.pingMs === 'number' ? p.pingMs : null;
        const pingClass =
          pingVal === null
            ? 'omni-ping-good'
            : pingVal < 80
            ? 'omni-ping-good'
            : pingVal < 180
            ? 'omni-ping-med'
            : 'omni-ping-high';
        const pingText = pingVal !== null ? `${pingVal} ms` : 'LIVE';
        const micStatus = !p.inVoice
          ? 'Not in voice'
          : p.voiceMuted
          ? 'Muted'
          : isSpeaking
          ? 'Speaking'
          : 'Connected';
        const roleIcon = p.role === 'host' ? VECTOR_ICONS.crown : VECTOR_ICONS.student;

        return `
          <div class="omni-voice-user-row ${isSpeaking ? 'speaking-active' : ''}">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span class="omni-voice-avatar">${initials}</span>
              <div style="display:flex;flex-direction:column;min-width:0;">
                <span style="font-size:11.5px;font-weight:800;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:inline-flex;align-items:center;gap:4px;">
                  ${roleIcon}<span>${p.name}</span>
                </span>
                <span style="font-size:9.5px;font-weight:700;color:${isSpeaking ? '#4ade80' : '#94a3b8'};">
                  ${micStatus}
                </span>
              </div>
            </div>
            <span class="omni-ping-pill ${pingClass}">${pingText}</span>
          </div>
        `;
      })
      .join('');
  }

  isPeerAuthenticatedForVoice(remotePeerId) {
    if (!remotePeerId || !this.sessionActive) return false;
    if (this.peerRole === 'host') {
      const entry = this.peerConnections.get(remotePeerId);
      return Boolean(entry && entry.authenticated);
    }
    if (remotePeerId === this.roomId) return true;
    if (Array.isArray(this.latestRosterList)) {
      return this.latestRosterList.some((p) => p.peerId === remotePeerId);
    }
    return false;
  }

  bindPeerVoiceCallHandler(peer) {
    if (!peer) return;
    peer.on('call', (call) => {
      // Security Guard: Reject voice calls from peers who haven't passed the Room Password check!
      if (!this.isPeerAuthenticatedForVoice(call.peer)) {
        try {
          call.close();
        } catch (_) {}
        return;
      }
      try {
        if (this.localVoiceStream) {
          call.answer(this.localVoiceStream);
        } else {
          call.answer();
        }
      } catch (_) {}
      this.attachMediaCallEvents(call);
    });
  }

  attachMediaCallEvents(call) {
    if (!call) return;
    const remotePeerId = call.peer;
    this.mediaCalls.set(remotePeerId, call);

    call.on('stream', (remoteStream) => {
      this.playRemoteVoiceStream(remotePeerId, remoteStream);
      this.syncVoiceButtonsUI();
    });

    const cleanup = () => {
      const mediaEl = this.remoteAudioEls.get(remotePeerId);
      if (mediaEl) {
        mediaEl.srcObject = null;
        mediaEl.remove();
        this.remoteAudioEls.delete(remotePeerId);
      }
      this.remoteStreams.delete(remotePeerId);
      this.mediaCalls.delete(remotePeerId);
      this.syncVoiceButtonsUI();
    };
    call.on('close', cleanup);
    call.on('error', cleanup);
  }

  playRemoteVoiceStream(remotePeerId, remoteStream) {
    if (!remoteStream) return;
    this.remoteStreams.set(remotePeerId, remoteStream);

    let mediaEl = this.remoteAudioEls.get(remotePeerId);
    const useVideoTag = this.audioOutputMode === 'speaker';
    const currentTag = mediaEl?.tagName?.toLowerCase();

    // Android Chrome VoIP routing fix: <video playsinline> forces output to phone's main
    // loudspeaker (STREAM_MUSIC), whereas <audio> routes to telephone earpiece (MODE_IN_COMMUNICATION).
    if (mediaEl && ((useVideoTag && currentTag !== 'video') || (!useVideoTag && currentTag !== 'audio'))) {
      mediaEl.srcObject = null;
      mediaEl.remove();
      mediaEl = null;
    }

    if (!mediaEl) {
      if (useVideoTag) {
        mediaEl = document.createElement('video');
        mediaEl.playsInline = true;
        mediaEl.setAttribute('playsinline', '');
        mediaEl.setAttribute('webkit-playsinline', '');
      } else {
        mediaEl = document.createElement('audio');
        mediaEl.playsInline = true;
      }
      mediaEl.autoplay = true;
      mediaEl.style.cssText =
        'position:fixed;width:1px;height:1px;opacity:0.001;pointer-events:none;left:-9999px;top:-9999px;';
      this.audioBucketEl?.appendChild(mediaEl);
      this.remoteAudioEls.set(remotePeerId, mediaEl);
    }

    mediaEl.srcObject = remoteStream;
    mediaEl.muted = Boolean(this.voiceDeafened);

    // Apply device sinkId if supported
    this.applyPreferredSinkId(mediaEl, this.audioOutputMode);

    const playPromise = mediaEl.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        // Autoplay may need user gesture on mobile; retry on next touch/key
        const unlockAudio = () => {
          mediaEl.play().catch(() => {});
          window.removeEventListener('pointerdown', unlockAudio);
          window.removeEventListener('keydown', unlockAudio);
        };
        window.addEventListener('pointerdown', unlockAudio, { once: true });
        window.addEventListener('keydown', unlockAudio, { once: true });
      });
    }
  }

  async applyPreferredSinkId(mediaEl, mode) {
    if (!mediaEl || typeof mediaEl.setSinkId !== 'function') return;
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioOutputs = devices.filter((d) => d.kind === 'audiooutput');
      if (!audioOutputs.length) return;

      if (mode === 'speaker') {
        const speakerDev = audioOutputs.find(
          (d) =>
            d.deviceId === 'speaker' ||
            /speaker|loudspeaker|main|built-in speaker/i.test(d.label)
        );
        if (speakerDev) {
          await mediaEl.setSinkId(speakerDev.deviceId);
          return;
        }
      } else if (mode === 'earpiece') {
        const earpieceDev = audioOutputs.find(
          (d) =>
            d.deviceId === 'earpiece' ||
            /earpiece|handset|receiver|phone/i.test(d.label)
        );
        if (earpieceDev) {
          await mediaEl.setSinkId(earpieceDev.deviceId);
          return;
        }
      }
    } catch (_) {}
  }

  toggleAudioOutputMode() {
    this.audioOutputMode = this.audioOutputMode === 'speaker' ? 'earpiece' : 'speaker';
    const isSpk = this.audioOutputMode === 'speaker';

    const spkBtn = this.commsDockEl?.querySelector('#btn-voice-speaker');
    if (spkBtn) {
      spkBtn.innerHTML = isSpk
        ? `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.volume}<span>Speaker</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.phone}<span>Earpiece</span></span>`;
      spkBtn.className = `omni-m1-btn ${isSpk ? 'primary' : ''}`;
    }

    this.remoteStreams.forEach((stream, peerId) => {
      this.playRemoteVoiceStream(peerId, stream);
    });

    this.onToast?.(isSpk ? 'Output routed to Main Loudspeaker' : 'Output routed to Earpiece');
  }

  async toggleJoinVoiceChannel() {
    if (this.inVoiceChannel) {
      this.leaveVoiceChannel();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });

      this.localVoiceStream = stream;
      this.inVoiceChannel = true;
      this.voiceMuted = false;

      // Call all currently connected peers in the room
      if (this.peerInstance) {
        const targets = new Set();
        this.peerConnections.forEach((_, pid) => targets.add(pid));
        if (this.peerRole === 'guest' && this.roomId) {
          targets.add(this.roomId);
        }
        if (Array.isArray(this.latestRosterList)) {
          this.latestRosterList.forEach((p) => {
            if (p.peerId && p.peerId !== this.peerInstance.id && p.peerId !== 'local') {
              targets.add(p.peerId);
            }
          });
        }
        targets.forEach((pid) => {
          try {
            const call = this.peerInstance.call(pid, stream);
            this.attachMediaCallEvents(call);
          } catch (_) {}
        });
      }

      this.startLocalVoiceActivityDetector(stream);
      this.syncVoiceButtonsUI();
      this.broadcastVoiceState();
      this.onToast?.('Joined Serverless Voice Chat!');
    } catch (err) {
      this.onToast?.(`Microphone access required for Voice Chat: ${err.message}`);
    }
  }

  leaveVoiceChannel() {
    this.inVoiceChannel = false;
    this.voiceMuted = false;
    this.localSpeaking = false;

    if (this.voiceAnalyserRaf) {
      cancelAnimationFrame(this.voiceAnalyserRaf);
      this.voiceAnalyserRaf = null;
    }
    if (this.voiceAudioCtx) {
      try {
        this.voiceAudioCtx.close();
      } catch (_) {}
      this.voiceAudioCtx = null;
    }
    if (this.localVoiceStream) {
      this.localVoiceStream.getTracks().forEach((t) => t.stop());
      this.localVoiceStream = null;
    }
    this.mediaCalls.forEach((call) => {
      try {
        call.close();
      } catch (_) {}
    });
    this.mediaCalls.clear();

    this.syncVoiceButtonsUI();
    this.broadcastVoiceState();
  }

  toggleVoiceMute() {
    if (!this.localVoiceStream) return;
    this.voiceMuted = !this.voiceMuted;
    this.localVoiceStream.getAudioTracks().forEach((t) => {
      t.enabled = !this.voiceMuted;
    });
    if (this.voiceMuted) this.localSpeaking = false;
    this.syncVoiceButtonsUI();
    this.broadcastVoiceState();
  }

  toggleVoiceDeafen() {
    this.voiceDeafened = !this.voiceDeafened;
    this.remoteAudioEls.forEach((audioEl) => {
      audioEl.muted = this.voiceDeafened;
    });
    this.syncVoiceButtonsUI();
  }

  syncVoiceButtonsUI() {
    const joinBtn = this.commsDockEl?.querySelector('#btn-voice-join');
    const muteBtn = this.commsDockEl?.querySelector('#btn-voice-mute');
    const deafBtn = this.commsDockEl?.querySelector('#btn-voice-deafen');

    if (joinBtn) {
      joinBtn.className = `omni-m1-btn ${this.inVoiceChannel ? 'danger' : 'success'}`;
      joinBtn.innerHTML = this.inVoiceChannel
        ? `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.phone}<span>Leave Voice</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.mic}<span>Join Voice</span></span>`;
    }
    if (muteBtn) {
      muteBtn.classList.toggle('hidden', !this.inVoiceChannel);
      muteBtn.className = `omni-m1-btn ${this.voiceMuted ? 'danger' : 'primary'}`;
      muteBtn.innerHTML = this.voiceMuted
        ? `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.micOff}<span>Muted</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.mic}<span>Mic ON</span></span>`;
    }
    if (deafBtn) {
      deafBtn.classList.toggle('hidden', !this.inVoiceChannel);
      deafBtn.className = `omni-m1-btn ${this.voiceDeafened ? 'danger' : ''}`;
      deafBtn.innerHTML = `<span style="display:inline-flex;align-items:center;">${VECTOR_ICONS.headphones}</span>`;
    }
    const spkBtn = this.commsDockEl?.querySelector('#btn-voice-speaker');
    if (spkBtn) {
      spkBtn.classList.toggle('hidden', !this.inVoiceChannel && this.mediaCalls.size === 0);
      const isSpk = this.audioOutputMode === 'speaker';
      spkBtn.className = `omni-m1-btn ${isSpk ? 'primary' : ''}`;
      spkBtn.innerHTML = isSpk
        ? `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.volume}<span>Speaker</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.phone}<span>Earpiece</span></span>`;
    }
  }

  startLocalVoiceActivityDetector(stream) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.voiceAudioCtx = new AudioCtx();
      const src = this.voiceAudioCtx.createMediaStreamSource(stream);
      const analyser = this.voiceAudioCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      let lastBroadcastTime = 0;
      const checkLevel = (now) => {
        if (!this.inVoiceChannel) return;
        this.voiceAnalyserRaf = requestAnimationFrame(checkLevel);
        if (this.voiceMuted) {
          if (this.localSpeaking) {
            this.localSpeaking = false;
            this.broadcastVoiceState();
          }
          return;
        }
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        const speakingNow = avg > 14;
        if (speakingNow !== this.localSpeaking && now - lastBroadcastTime > 160) {
          lastBroadcastTime = now;
          this.localSpeaking = speakingNow;
          this.broadcastVoiceState();
        }
      };
      this.voiceAnalyserRaf = requestAnimationFrame(checkLevel);
    } catch (_) {}
  }

  broadcastVoiceState() {
    if (this.peerRole === 'host') {
      this.sendPeerPayload({
        type: 'room:roster',
        participants: this.getParticipantsList()
      });
    } else {
      this.sendPeerPayload({
        type: 'collab:voice-state',
        inVoice: this.inVoiceChannel,
        voiceMuted: this.voiceMuted,
        speaking: this.localSpeaking
      });
    }
    this.renderParticipantsStrip();
  }

  startPingHeartbeatLoop() {
    if (this.pingIntervalId) clearInterval(this.pingIntervalId);
    this.pingIntervalId = setInterval(() => {
      if (!this.isPeerChannelActive()) return;
      this.sendPeerPayload({
        type: 'collab:ping',
        t0: performance.now()
      });
    }, 2500);
  }

  teardownVoiceAndEphemeralChat() {
    this.leaveVoiceChannel();
    this.remoteAudioEls.forEach((a) => {
      a.srcObject = null;
      a.remove();
    });
    this.remoteAudioEls.clear();
    this.remoteStreams.clear();

    // Permanently wipe all ephemeral text chat messages
    this.chatMessages = [];
    this.clearUnreadChatCount();
    const listEl = this.commsDockEl?.querySelector('#omni-chat-messages');
    if (listEl) listEl.innerHTML = '';

    this.commsDockEl?.classList.add('hidden');
    this.commsRestorePillEl?.classList.add('hidden');
  }

  renderRemoteLiveMathPreview(state, senderName = 'Teacher') {
    let badge = document.getElementById('omni-remote-live-math-box');
    if (!state || !state.visible) {
      badge?.classList.add('hidden');
      return;
    }
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'omni-remote-live-math-box';
      Object.assign(badge.style, {
        position: 'fixed',
        zIndex: '865',
        background: 'rgba(15, 23, 42, 0.92)',
        border: '2px dashed #3b82f6',
        borderRadius: '10px',
        padding: '6px 12px',
        color: '#38bdf8',
        fontFamily: "'STIX Two Text', 'Cambria Math', Georgia, serif",
        pointerEvents: 'none',
        boxShadow: '0 10px 26px rgba(0, 0, 0, 0.5)'
      });
      document.body.appendChild(badge);
    }

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
    const sx = rect.left + ((state.worldPos?.x || 400) * zoom + vpt[4]);
    const sy = rect.top + ((state.worldPos?.y || 260) * zoom + vpt[5]);

    badge.style.left = `${Math.round(sx)}px`;
    badge.style.top = `${Math.round(sy)}px`;
    badge.style.fontSize = `${Math.max(14, Math.round((state.fontSize || 28) * zoom))}px`;
    badge.innerHTML = `
      <div style="font-family:Inter,sans-serif;font-size:10px;font-weight:800;color:#93c5fd;margin-bottom:2px;">
        ∑ ${escapePeerHtml(senderName)} is typing equation...
      </div>
      <div>${escapePeerHtml(state.latex || '...')}</div>
    `;
    badge.classList.remove('hidden');
  }

  renderRemoteLiveChemPreview(state, senderName = 'Teacher') {
    let badge = document.getElementById('omni-remote-live-chem-box');
    if (!state || !state.visible) {
      badge?.classList.add('hidden');
      return;
    }
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'omni-remote-live-chem-box';
      Object.assign(badge.style, {
        position: 'fixed',
        zIndex: '866',
        background: 'rgba(15, 23, 42, 0.94)',
        border: '2px dashed #10b981',
        borderRadius: '12px',
        padding: '8px 14px',
        color: '#f8fafc',
        fontFamily: "'Latin Modern Math', 'STIX Two Text', Georgia, serif",
        pointerEvents: 'none',
        boxShadow: '0 12px 30px rgba(0, 0, 0, 0.55)'
      });
      document.body.appendChild(badge);
    }

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
    const sx = rect.left + ((state.worldPos?.x || 400) * zoom + vpt[4]);
    const sy = rect.top + ((state.worldPos?.y || 260) * zoom + vpt[5]);

    badge.style.left = `${Math.round(sx)}px`;
    badge.style.top = `${Math.round(sy)}px`;

    const safeSender = escapePeerHtml(senderName);
    const safeIupac = escapePeerHtml(state.iupac || 'MolDraw');
    const safeLatex = escapePeerHtml(state.latex || '...');
    const isSafePngDataUrl =
      typeof state.skeletalSnapshot === 'string' &&
      /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(state.skeletalSnapshot);

    if (state.activeTab === 'skeletal' && isSafePngDataUrl) {
      badge.innerHTML = `
        <div style="font-family:Inter,sans-serif;font-size:10px;font-weight:800;color:#34d399;margin-bottom:4px;">
          ${safeSender} is building 2D Structure (${safeIupac})...
        </div>
        <img src="${state.skeletalSnapshot}" style="max-width:280px;border-radius:6px;border:1px solid #334155;display:block;" />
      `;
    } else {
      badge.innerHTML = `
        <div style="font-family:Inter,sans-serif;font-size:10px;font-weight:800;color:#34d399;margin-bottom:2px;">
          ${safeSender} is typing chemical formula...
        </div>
        <div style="font-size:20px;color:#38bdf8;">${safeLatex}</div>
      `;
    }
    badge.classList.remove('hidden');
  }

  bindP2PCanvasAnd3DSyncHooks() {
    // Strictly disable automatic BroadcastChannel sync on page load so sessions NEVER auto-resume after reload/restart.
    this.localBroadcast = null;

    // Permanently close the active session if the Teacher or Student reloads or closes the browser tab
    const teardownOnUnload = () => {
      if (this.sessionActive || this.rtcPeer) {
        this.endSessionPermanently(true, 'Tab reloaded or closed');
      }
    };
    window.addEventListener('pagehide', teardownOnUnload);
    window.addEventListener('beforeunload', teardownOnUnload);

    // Listen for YouTube & Video Playback Sync events from `web-youtube-embeds.js`
    window.addEventListener('omni:media-playback-sync', (ev) => {
      if (this.isApplyingRemoteDelta || this.isLockedAsStudent) return;
      if (!this.isPeerChannelActive()) return;
      const detail = ev.detail;
      if (!detail || !detail.omniId) return;
      this.sendPeerPayload({
        type: 'media:playback-sync',
        fromRole: this.peerRole,
        omniId: detail.omniId,
        action: detail.action,
        currentTime: detail.currentTime
      });
    });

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

    // Stream live wet-ink strokes, shapes, arrows & eraser movements while the pointer is down!
    window.addEventListener('omni:live-ink-frame', (ev) => {
      if (this.isApplyingRemoteDelta) return;
      if (!this.isPeerChannelActive()) return;
      const detail = ev.detail;
      if (!detail) return;
      if (this.isLockedAsStudent && detail.tool !== 'laser') return;

      this.sendPeerPayload({
        type: 'ink:live-frame',
        fromRole: this.peerRole,
        ...detail
      });
    });

    // Stream live Ruler, Protractor & Compass movements and arc sweeps over WebRTC
    window.addEventListener('omni:geom-live-state', (ev) => {
      if (this.isApplyingRemoteDelta || this.isLockedAsStudent) return;
      if (!this.isPeerChannelActive()) return;
      if (!ev.detail) return;
      this.sendPeerPayload({
        type: 'geom:live-state',
        fromRole: this.peerRole,
        state: ev.detail
      });
    });

    // Clear any lingering remote overlay preview as soon as the final Fabric object arrives
    this.canvas.on('object:added', () => {
      if (this.isApplyingRemoteDelta && this.inkEngine?.remoteLiveStrokes?.size > 0) {
        this.inkEngine.remoteLiveStrokes.clear();
        this.inkEngine.scheduleLiveOverlayRepaint();
      }
    });

    // Stream live On-Canvas LaTeX Math, Chemistry Studio, fx-CG50 Calculator & 3D Atomic Studio states!
    const liveToolEvents = [
      ['omni:math-live-state', 'math:live-state'],
      ['omni:chem-live-state', 'chem:live-state'],
      ['omni:calc-live-state', 'calc:live-state'],
      ['omni:atom-live-state', 'atom:live-state']
    ];
    liveToolEvents.forEach(([domEvent, msgType]) => {
      window.addEventListener(domEvent, (ev) => {
        if (this.isApplyingRemoteDelta || this.isLockedAsStudent) return;
        if (!this.isPeerChannelActive() || !ev.detail) return;
        this.sendPeerPayload({
          type: msgType,
          fromRole: this.peerRole,
          state: ev.detail
        });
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
      <button type="button" class="omni-m1-btn primary" id="btn-podcast-start">Start Rec</button>
      <button type="button" class="omni-m1-btn hidden" id="btn-podcast-pause">Pause</button>
      <button type="button" class="omni-m1-btn" id="btn-podcast-mute" title="Mute / Unmute Microphone"><span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.mic}<span>Mic: ON</span></span></button>
      <button type="button" class="omni-m1-btn danger hidden" id="btn-podcast-stop">Stop &amp; Save</button>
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
      this.onToast?.('Podcast Recording Started (60 FPS Canvas + Audio)!');
    } catch (err) {
      this.onToast?.(`Recording Error: ${err.message}`);
    }
  }

  togglePausePodcastRecording() {
    if (!this.mediaRecorder || !this.isRecording) return;
    if (this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause();
      this.isPaused = true;
      this.onToast?.('Podcast Recording Paused');
    } else if (this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume();
      this.isPaused = false;
      this.onToast?.('Podcast Recording Resumed');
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
      muteBtn.innerHTML = this.micMuted
        ? `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.micOff}<span>Mic: Muted</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.mic}<span>Mic: ON</span></span>`;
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
          <button type="button" class="omni-m1-btn success" id="btn-recov-download"><span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.download}<span>Download Emergency .omniboard.json Backup</span></span></button>
          <button type="button" class="omni-m1-btn primary" id="btn-recov-purge-cache">Purge Old Cache &amp; Retry Save</button>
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
    this.onToast?.('Downloaded Emergency .omniboard.json Backup!');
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
      this.onToast?.('Reclaimed storage quota and saved current board safely!');
    } catch (_) {
      this.onToast?.('Storage still full — please click "Download Emergency .omniboard.json Backup".');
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
        // Ignore the legacy 5MB localStorage mirror key because primary storage lives in IndexedDB
        if (key === 'omniboard_files_backup_v3') {
          try {
            localStorage.removeItem('omniboard_files_backup_v3');
          } catch (_) {}
          return undefined;
        }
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