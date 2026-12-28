/**
 * OmniBoard PWA — Section L + Auto-Dismissing Surgical Vector Lasso Selection & Screen Upgrade:
 * 1. Borderless, Zero-Reload YouTube & Website Embeds with Draw-Over Mode & Saved Bookmarks
 * 2. Auto-Dismissing Vector Freehand Lasso Selection Mode (Box vs Lasso)
 *    - Opens ONLY when clicking the Select dock button (or pressing V) and immediately disappears
 *      as soon as you touch or click the board!
 * (`js/features/web-youtube-embeds.js`)
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  isPointInPolygon,
  segmentsIntersect,
  segmentIntersectsPolygon,
  getViewportCenterWorld
} from '../core/utils.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  isBoardImageObject,
  generateOmniId
} from '../canvas/custom-objects.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';

const BOOKMARKS_STORAGE_KEY = 'omniboard_saved_web_bookmarks_v1';

const DEFAULT_BOOKMARKS = [
  {
    id: 'bm_3b1b_nn',
    title: '3Blue1Brown: Neural Networks',
    url: 'https://www.youtube.com/watch?v=aircAruvnKk'
  },
  {
    id: 'bm_desmos',
    title: 'Desmos Graphing Calculator',
    url: 'https://www.desmos.com/calculator'
  },
  {
    id: 'bm_phet',
    title: 'PhET Circuit Construction',
    url: 'https://phet.colorado.edu/sims/html/circuit-construction-kit-dc/latest/circuit-construction-kit-dc_en.html'
  },
  {
    id: 'bm_wiki_chem',
    title: 'Wikipedia: Aromaticity & Benzene',
    url: 'https://en.m.wikipedia.org/wiki/Aromaticity'
  }
];

export function isWebEmbedObject(obj) {
  if (!obj) return false;
  return obj.omniType === 'web-embed' || Boolean(obj.webEmbedMeta);
}

function ensureWebEmbedPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('webEmbedMeta')) {
    CUSTOM_FABRIC_PROPS.push('webEmbedMeta');
  }
}

export function normalizeEmbedUrl(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  let urlStr = rawInput.trim();
  if (!urlStr) return null;

  if (!/^https?:\/\//i.test(urlStr)) {
    if (/^(www\.|youtube\.com|youtu\.be|en\.wikipedia\.org|desmos\.com|phet\.colorado\.edu)/i.test(urlStr)) {
      urlStr = `https://${urlStr}`;
    } else {
      return null;
    }
  }

  let parsed;
  try {
    parsed = new URL(urlStr);
  } catch (_) {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
    let videoId = null;
    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0];
    } else if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v');
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0];
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0];
    }

    if (videoId && /^[a-zA-Z0-9_-]{6,15}$/.test(videoId)) {
      const validOrigin =
        window.location.origin &&
        window.location.origin !== 'null' &&
        window.location.protocol.startsWith('http')
          ? window.location.origin
          : null;
      const originParam = validOrigin ? `&origin=${encodeURIComponent(validOrigin)}` : '';
      return {
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1&enablejsapi=1${originParam}`,
        originalUrl: urlStr,
        title: `YouTube Video (${videoId})`,
        kind: 'youtube',
        videoId
      };
    }
  }

  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(parsed.pathname)) {
    return {
      embedUrl: parsed.href,
      originalUrl: parsed.href,
      title: parsed.pathname.split('/').pop() || 'Direct Video',
      kind: 'direct-video',
      videoId: null
    };
  }

  return {
    embedUrl: parsed.href,
    originalUrl: parsed.href,
    title: parsed.hostname.replace(/^www\./i, ''),
    kind: 'website',
    videoId: null
  };
}

function pointInPolygon(x, y, polygon) {
  return isPointInPolygon({ x, y }, polygon);
}

function injectWebEmbedAndLassoStyles() {
  const old = document.getElementById('omniboard-section-l-styles');
  if (old) old.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-section-l-styles';
  style.textContent = `
    .omni-web-embed-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 1;
      overflow: hidden;
    }
    .omni-web-card {
      position: absolute;
      left: 0;
      top: 0;
      background: #0f172a;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
      pointer-events: none;
      transform-origin: top left;
      display: flex;
      flex-direction: column;
    }
    .omni-web-card.browsing-active {
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.65), 0 0 0 1.5px rgba(56, 189, 248, 0.45);
    }
    .omni-web-card-header {
      height: 34px;
      min-height: 34px;
      background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.14);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 8px 0 10px;
      user-select: none;
      -webkit-user-select: none;
      cursor: grab;
      pointer-events: auto !important;
      z-index: 25;
      gap: 8px;
      border-radius: 11px 11px 0 0;
    }
    .omni-web-card-header:active {
      cursor: grabbing;
    }
    .omni-web-header-left {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
      flex: 1;
    }
    .omni-web-drag-handle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #94a3b8;
      font-size: 14px;
      cursor: grab;
      letter-spacing: -1px;
      line-height: 1;
    }
    .omni-web-favicon {
      font-size: 13px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .omni-web-card-title {
      font-size: 11.5px;
      font-weight: 700;
      color: #f1f5f9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .omni-web-header-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
      pointer-events: auto !important;
    }
    .omni-web-btn-header {
      background: rgba(51, 65, 85, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #e2e8f0;
      border-radius: 6px;
      padding: 2px 7px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 3px;
      height: 22px;
      transition: all 0.12s ease;
    }
    .omni-web-btn-header:hover {
      background: rgba(71, 85, 105, 0.95);
      color: #ffffff;
      border-color: rgba(56, 189, 248, 0.5);
    }
    .omni-web-btn-header.danger:hover {
      background: #ef4444;
      border-color: #ef4444;
      color: #ffffff;
    }
    .omni-web-btn-header.mode-browse {
      background: #10b981;
      color: #ffffff;
      border-color: #10b981;
    }
    .omni-web-btn-header.mode-draw {
      background: #2563eb;
      color: #ffffff;
      border-color: #2563eb;
    }
    .omni-web-body {
      position: relative;
      flex: 1;
      width: 100%;
      height: calc(100% - 34px);
      background: #000000;
      overflow: hidden;
      border-radius: 0 0 11px 11px;
    }
    .omni-web-card.browsing-active .omni-web-body {
      pointer-events: auto !important;
    }
    .omni-web-card:not(.browsing-active) .omni-web-body {
      pointer-events: none !important;
    }
    .omni-web-card iframe,
    .omni-web-card video {
      width: 100%;
      height: 100%;
      border: none;
      display: block;
      background: #000000;
    }
    .omni-web-drag-shield {
      position: absolute;
      inset: 0;
      z-index: 60;
      display: none;
      background: rgba(0, 0, 0, 0.01);
      cursor: inherit;
      pointer-events: auto !important;
    }
    .omni-web-window-frame {
      position: absolute;
      left: 0;
      top: 0;
      pointer-events: none;
      border-radius: 12px;
      box-sizing: border-box;
      z-index: 20;
    }
    .omni-web-resize-handle {
      position: absolute;
      z-index: 70;
      pointer-events: auto !important;
      touch-action: none;
    }
    .omni-web-resize-handle.handle-n {
      top: -6px; left: 10px; right: 10px; height: 12px; cursor: ns-resize;
    }
    .omni-web-resize-handle.handle-s {
      bottom: -6px; left: 10px; right: 10px; height: 12px; cursor: ns-resize;
    }
    .omni-web-resize-handle.handle-w {
      left: -6px; top: 10px; bottom: 10px; width: 12px; cursor: ew-resize;
    }
    .omni-web-resize-handle.handle-e {
      right: -6px; top: 10px; bottom: 10px; width: 12px; cursor: ew-resize;
    }
    .omni-web-resize-handle.handle-nw {
      top: -7px; left: -7px; width: 18px; height: 18px; cursor: nwse-resize;
    }
    .omni-web-resize-handle.handle-ne {
      top: -7px; right: -7px; width: 18px; height: 18px; cursor: nesw-resize;
    }
    .omni-web-resize-handle.handle-sw {
      bottom: -7px; left: -7px; width: 18px; height: 18px; cursor: nesw-resize;
    }
    .omni-web-resize-handle.handle-se {
      bottom: -7px; right: -7px; width: 22px; height: 22px; cursor: nwse-resize;
    }
    .omni-web-corner-grip {
      position: absolute;
      right: 4px;
      bottom: 4px;
      width: 20px;
      height: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: nwse-resize;
      pointer-events: auto !important;
      z-index: 75;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 5px;
      transition: background 0.12s ease;
      touch-action: none;
    }
    .omni-web-corner-grip:hover {
      background: rgba(56, 189, 248, 0.45);
      border-color: #38bdf8;
    }
    .omni-web-hud-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 18;
      overflow: hidden;
    }
    .omni-web-floating-bar {
      position: absolute;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 999px;
      padding: 4px 8px;
      pointer-events: auto !important;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(10px);
      z-index: 80;
    }
    .omni-web-pill-btn {
      border: none;
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      color: #f8fafc;
      background: rgba(51, 65, 85, 0.85);
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      transition: all 0.12s ease;
    }
    .omni-web-pill-btn:hover {
      background: rgba(71, 85, 105, 0.95);
    }
    .omni-web-pill-btn.mode-draw {
      background: #2563eb;
      color: #ffffff;
    }
    .omni-web-pill-btn.mode-browse {
      background: #10b981;
      color: #ffffff;
    }
    .omni-web-pill-btn.danger:hover {
      background: #ef4444;
      color: #ffffff;
    }
    #workspace-container.web-browse-pass-through #canvas-wrapper,
    #workspace-container.web-browse-pass-through .canvas-container,
    #workspace-container.web-browse-pass-through .upper-canvas,
    #workspace-container.web-browse-pass-through .lower-canvas {
      pointer-events: none !important;
    }
    .omni-web-modal {
      position: fixed;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: min(600px, 95vw);
      max-height: 85vh;
      background: var(--bg-panel);
      border: 1.5px solid rgba(56, 189, 248, 0.5);
      border-radius: 18px;
      padding: 16px 18px;
      z-index: 9420;
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.68);
      backdrop-filter: blur(16px);
      overflow-y: auto;
    }
    .omni-web-input-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .omni-web-url-input {
      flex: 1;
      background: rgba(15, 23, 42, 0.85);
      color: #f8fafc;
      border: 1px solid rgba(148, 163, 184, 0.38);
      border-radius: 10px;
      padding: 8px 12px;
      font-size: 12.5px;
      outline: none;
      user-select: text;
      -webkit-user-select: text;
    }
    .omni-web-url-input:focus {
      border-color: #38bdf8;
    }
    .omni-bookmarks-section {
      background: rgba(15, 23, 42, 0.55);
      border: 1px solid var(--border-subtle);
      border-radius: 12px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .omni-bookmarks-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 800;
      color: #fde047;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .omni-bookmark-save-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .omni-bookmarks-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 6px;
      max-height: 170px;
      overflow-y: auto;
    }
    .omni-bookmark-card {
      background: var(--bg-pill);
      border: 1px solid var(--border-subtle);
      border-radius: 9px;
      padding: 6px 9px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      cursor: pointer;
      transition: all 0.12s ease;
    }
    .omni-bookmark-card:hover {
      border-color: #38bdf8;
      background: rgba(56, 189, 248, 0.14);
    }
    .omni-bookmark-info {
      display: flex;
      flex-direction: column;
      min-width: 0;
      flex: 1;
    }
    .omni-bookmark-title {
      font-size: 11.5px;
      font-weight: 700;
      color: #f8fafc;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .omni-bookmark-url {
      font-family: var(--font-mono);
      font-size: 9.5px;
      color: var(--text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .omni-bookmark-del {
      background: transparent;
      color: #94a3b8;
      border: none;
      border-radius: 5px;
      padding: 2px 6px;
      font-size: 11px;
      cursor: pointer;
    }
    .omni-bookmark-del:hover {
      background: rgba(239, 68, 68, 0.25);
      color: #fca5a5;
    }
    .omni-select-mode-pillbar {
      position: fixed;
      left: 50%;
      bottom: 78px;
      transform: translateX(-50%);
      background: var(--bg-panel);
      border: 1px solid var(--border-subtle);
      border-radius: 999px;
      padding: 5px 10px;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: center;
      gap: 6px;
      z-index: 602;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
      max-width: 95vw;
    }
  `;
  document.head.appendChild(style);
}

export class WebYoutubeEmbedsFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.embedDomMap = new Map();
    this.bookmarks = this.loadBookmarksFromStorage();

    this.selectionSubMode = 'box'; // 'box' | 'lasso'
    this.lassoHitRule = 'enclose'; // 'enclose' (>= 58% inside) | 'touch' (any intersection)
    // Starts hidden so the board is clean on launch; opens when Select dock button is clicked,
    // and disappears the moment the user touches/clicks the board.
    this.selectBarDismissed = true;

    this.isLassoDrawing = false;
    this.lassoPointerId = null;
    this.lassoPointsWorld = [];
    this.lassoPointsScreen = [];
    this.lassoPreviewMatched = [];
    this.lassoRafId = null;

    ensureWebEmbedPropsRegistered();
    injectWebEmbedAndLassoStyles();
    this.ensureOverlayContainers();
    this.injectDockButtonAndModal();
    this.injectSelectModeBarAndUpgradeClearScreen();
    this.bindPasteAndCanvasEvents();
    this.bindLassoAndSelectAllEvents();

    setTimeout(() => this.purgeLegacyGhostEmbedShapes(), 120);
  }

  purgeLegacyGhostEmbedShapes() {
    const objs = [...this.canvas.getObjects()];
    let removedAny = false;

    objs.forEach((obj) => {
      if (
        (obj.omniType === 'web-embed' && (obj.type === 'group' || !obj.webEmbedMeta?.embedUrl)) ||
        (obj.type === 'group' &&
          !obj.shapeMeta &&
          !obj.graphMeta &&
          !obj.tableMeta &&
          !obj.chemMeta &&
          typeof obj.getObjects === 'function' &&
          obj.getObjects().length === 2 &&
          obj.getObjects()[0]?.type === 'rect' &&
          obj.getObjects()[0]?.rx === 14)
      ) {
        this.canvas.remove(obj);
        removedAny = true;
      }
    });

    if (removedAny) {
      this.canvas.requestRenderAll();
      historyManager.saveState('web-embed:purged-legacy-ghost');
      this.boardManager.scheduleThumbnailUpdate();
    }
  }

  loadBookmarksFromStorage() {
    try {
      const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      if (!raw) return [...DEFAULT_BOOKMARKS];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_BOOKMARKS];
    } catch (_) {
      return [...DEFAULT_BOOKMARKS];
    }
  }

  saveBookmarksToStorage() {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(this.bookmarks));
    } catch (_) {
      // Ignore quota
    }
  }

  ensureOverlayContainers() {
    if (!this.workspaceEl) return;

    let embedLayer = document.getElementById('omni-web-embed-layer');
    if (!embedLayer) {
      embedLayer = document.createElement('div');
      embedLayer.id = 'omni-web-embed-layer';
      embedLayer.className = 'omni-web-embed-layer';
      const gridCanvas = document.getElementById('grid-canvas');
      if (gridCanvas && gridCanvas.nextSibling) {
        this.workspaceEl.insertBefore(embedLayer, gridCanvas.nextSibling);
      } else {
        this.workspaceEl.appendChild(embedLayer);
      }
    }
    this.embedLayerEl = embedLayer;

    let hudLayer = document.getElementById('omni-web-hud-layer');
    if (!hudLayer) {
      hudLayer = document.createElement('div');
      hudLayer.id = 'omni-web-hud-layer';
      hudLayer.className = 'omni-web-hud-layer';
      this.workspaceEl.appendChild(hudLayer);
    }
    this.hudLayerEl = hudLayer;
  }

  injectDockButtonAndModal() {
    const dockTools = document.querySelector('#main-dock .dock-tools');
    if (dockTools && !document.getElementById('btn-dock-web-embed')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-dock-web-embed';
      btn.className = 'dock-tool-btn';
      btn.setAttribute('data-tool', 'web-embed');
      btn.title = 'Embed Interactive YouTube Video or Website + Saved Bookmarks (Ctrl+V any link)';
      btn.innerHTML = `
        <span class="tool-icon">${VECTOR_ICONS.media}</span>
        <span class="tool-name">Web / YT</span>
      `;
      dockTools.appendChild(btn);
      btn.addEventListener('click', () => {
        this.openWebModal();
      });
    }

    const oldModal = document.getElementById('omni-web-modal');
    if (oldModal) oldModal.remove();

    const modal = document.createElement('div');
    modal.id = 'omni-web-modal';
    modal.className = 'omni-web-modal hidden';
    modal.setAttribute('role', 'dialog');
    modal.innerHTML = `
      <div class="latex-modal-header">
        <div>
          <h3 class="latex-modal-title" style="display:inline-flex;align-items:center;gap:6px;">${VECTOR_ICONS.media}<span>Embed YouTube Video or Live Website &amp; Bookmarks</span></h3>
          <p class="latex-modal-subtitle">
            Paste any YouTube URL or website link below (or press <b>Ctrl+V</b> anytime on the board). Videos never reset when toggling between <b>Draw Over</b> and <b>Browse</b>!
          </p>
        </div>
        <button id="btn-close-web-modal" type="button" class="qa-btn qa-btn-dismiss">✕</button>
      </div>

      <div class="omni-web-input-row">
        <input
          id="input-web-embed-url"
          type="url"
          class="omni-web-url-input"
          value="https://www.youtube.com/watch?v=aircAruvnKk"
          placeholder="https://www.youtube.com/watch?v=... or https://..."
          autocomplete="off"
        />
        <button id="btn-spawn-web-embed" type="button" class="top-pill-btn top-pill-blue">
          + Embed on Board
        </button>
      </div>

      <div class="omni-bookmarks-section">
        <div class="omni-bookmarks-header">
          <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.spark}<span>Saved Classroom Bookmarks (Click any bookmark to spawn on board)</span></span>
          <span id="badge-bookmarks-count" style="color:var(--text-secondary);font-size:10px;"></span>
        </div>
        <div class="omni-bookmark-save-row">
          <input
            id="input-bookmark-title"
            type="text"
            class="omni-web-url-input"
            style="padding:6px 10px;font-size:11.5px;"
            placeholder="Bookmark Name (e.g. Organic Chemistry Playlist, PhET Sim...)"
          />
          <button id="btn-save-web-bookmark" type="button" class="top-pill-btn" style="height:32px;display:inline-flex;align-items:center;gap:4px;">
            ${VECTOR_ICONS.saved}<span>Save Current Link</span>
          </button>
        </div>
        <div id="omni-bookmarks-grid" class="omni-bookmarks-grid"></div>
      </div>
    `;

    document.body.appendChild(modal);
    this.modalEl = modal;
    this.urlInputEl = document.getElementById('input-web-embed-url');
    this.bmTitleInputEl = document.getElementById('input-bookmark-title');
    this.bmGridEl = document.getElementById('omni-bookmarks-grid');
    this.bmCountEl = document.getElementById('badge-bookmarks-count');

    document.getElementById('btn-close-web-modal')?.addEventListener('click', () => {
      this.modalEl.classList.add('hidden');
    });

    document.getElementById('btn-spawn-web-embed')?.addEventListener('click', () => {
      const raw = this.urlInputEl?.value || '';
      if (this.spawnWebEmbedFromUrl(raw)) {
        this.modalEl.classList.add('hidden');
      }
    });

    this.urlInputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (this.spawnWebEmbedFromUrl(this.urlInputEl.value)) {
          this.modalEl.classList.add('hidden');
        }
      }
    });

    document.getElementById('btn-save-web-bookmark')?.addEventListener('click', () => {
      this.saveCurrentUrlAsBookmark();
    });

    this.renderBookmarksGrid();
  }

  saveCurrentUrlAsBookmark() {
    const rawUrl = (this.urlInputEl?.value || '').trim();
    const info = normalizeEmbedUrl(rawUrl);
    if (!info) {
      if (this.onToast) this.onToast('Enter a valid URL above before saving a bookmark');
      return;
    }
    const customTitle = (this.bmTitleInputEl?.value || '').trim() || info.title;
    const newBm = {
      id: `bm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: customTitle,
      url: info.originalUrl
    };
    this.bookmarks.unshift(newBm);
    this.saveBookmarksToStorage();
    if (this.bmTitleInputEl) this.bmTitleInputEl.value = '';
    this.renderBookmarksGrid();
    if (this.onToast) this.onToast(`Saved Bookmark: ${customTitle}`);
  }

  renderBookmarksGrid() {
    if (!this.bmGridEl) return;
    this.bmGridEl.innerHTML = '';
    if (this.bmCountEl) {
      this.bmCountEl.textContent = `${this.bookmarks.length} saved`;
    }

    this.bookmarks.forEach((bm) => {
      const card = document.createElement('div');
      card.className = 'omni-bookmark-card';
      card.title = `Click to embed: ${bm.url}`;
      card.innerHTML = `
        <div class="omni-bookmark-info">
          <span class="omni-bookmark-title">${bm.title}</span>
          <span class="omni-bookmark-url">${bm.url}</span>
        </div>
        <button type="button" class="omni-bookmark-del" title="Remove Bookmark">✕</button>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('.omni-bookmark-del')) return;
        if (this.urlInputEl) this.urlInputEl.value = bm.url;
        if (this.spawnWebEmbedFromUrl(bm.url)) {
          this.modalEl.classList.add('hidden');
        }
      });

      card.querySelector('.omni-bookmark-del')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.bookmarks = this.bookmarks.filter((item) => item.id !== bm.id);
        this.saveBookmarksToStorage();
        this.renderBookmarksGrid();
      });

      this.bmGridEl.appendChild(card);
    });
  }

  openWebModal() {
    if (!this.modalEl) return;
    this.renderBookmarksGrid();
    this.modalEl.classList.remove('hidden');
    setTimeout(() => {
      this.urlInputEl?.focus();
      this.urlInputEl?.select();
    }, 25);
  }

  spawnWebEmbedFromUrl(rawUrl, worldX = null, worldY = null) {
    const info = normalizeEmbedUrl(rawUrl);
    if (!info) {
      if (this.onToast) this.onToast('Please enter a valid YouTube or https:// website URL');
      return false;
    }

    const { fabric } = window;
    const isVideo = info.kind === 'youtube' || info.kind === 'direct-video';
    const w = isVideo ? 960 : 1000;
    const h = isVideo ? 540 : 640;
    const center = getViewportCenterWorld(this.canvas);
    const cx =
      typeof worldX === 'number'
        ? Math.round(worldX)
        : Math.round(center.x - w / 2);
    const cy =
      typeof worldY === 'number'
        ? Math.round(worldY)
        : Math.round(center.y - h / 2);

    const omniId = generateOmniId('web-embed');

    const proxyRect = new fabric.Rect({
      left: cx,
      top: cy,
      width: w,
      height: h,
      fill: 'transparent',
      stroke: 'transparent',
      strokeWidth: 0,
      opacity: 0,
      hasBorders: true,
      borderColor: '#38bdf8',
      borderDashArray: [4, 4],
      cornerColor: '#38bdf8',
      cornerStrokeColor: '#0f172a',
      cornerSize: 10,
      transparentCorners: false,
      lockRotation: true,
      perPixelTargetFind: false
    });

    stampOmniMetadata(proxyRect, {
      omniId,
      omniType: 'web-embed',
      autoContrast: false
    });

    proxyRect.set({
      opacity: 0,
      hasBorders: true,
      borderColor: '#38bdf8',
      borderDashArray: [4, 4],
      cornerColor: '#38bdf8',
      cornerStrokeColor: '#0f172a',
      cornerSize: 10,
      stroke: 'transparent',
      fill: 'transparent',
      strokeWidth: 0,
      webEmbedMeta: {
        embedUrl: info.embedUrl,
        originalUrl: info.originalUrl,
        title: info.title,
        kind: info.kind,
        videoId: info.videoId,
        width: w,
        height: h
      }
    });

    this.canvas.add(proxyRect);
    this.canvas.sendToBack(proxyRect);
    this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();

    this.ensureDomCardMounted(proxyRect, true);

    historyManager.saveState('web-embed:spawned');
    this.boardManager.scheduleThumbnailUpdate();

    if (this.onToast) {
      this.onToast(
        `Embedded ${info.title} — Drag header to move, drag corners to resize, or click 🗖 to maximize!`
      );
    }
    return true;
  }

  ensureDomCardMounted(proxyObj, initialBrowseMode = false) {
    if (!proxyObj || !proxyObj.webEmbedMeta?.embedUrl) return;
    this.ensureOverlayContainers();

    const omniId = proxyObj.omniId;
    const meta = proxyObj.webEmbedMeta;

    proxyObj.set({
      opacity: 0,
      fill: 'transparent',
      stroke: 'transparent',
      strokeWidth: 0,
      hasBorders: true,
      borderColor: '#38bdf8',
      borderDashArray: [4, 4],
      cornerColor: '#38bdf8',
      cornerStrokeColor: '#0f172a',
      cornerSize: 10,
      lockRotation: true
    });

    let entry = this.embedDomMap.get(omniId);
    if (!entry) {
      // Security Guard: Only allow valid https:// URLs in synced embeds (blocks javascript:, data:, file:)
      let parsedSafeUrl = null;
      try {
        const u = new URL(String(meta.embedUrl || ''));
        if (u.protocol === 'https:') {
          parsedSafeUrl = u.href;
        }
      } catch (_) {}
      if (!parsedSafeUrl) return;

      const isDirectVideo = meta.kind === 'direct-video';
      const isYoutube =
        meta.kind === 'youtube' || /youtube(-nocookie)?\.com\/embed\//i.test(parsedSafeUrl);
      const isVideo = isYoutube || isDirectVideo;

      // 1. Content Card in embedLayer (behind canvas for Draw-Over mode)
      const cardEl = document.createElement('div');
      cardEl.className = 'omni-web-card';
      cardEl.dataset.omniId = omniId;

      const cardTopSpacer = document.createElement('div');
      cardTopSpacer.style.cssText = 'height:34px;min-height:34px;background:#0f172a;width:100%;';
      cardEl.appendChild(cardTopSpacer);

      const bodyEl = document.createElement('div');
      bodyEl.className = 'omni-web-body';

      const dragShieldEl = document.createElement('div');
      dragShieldEl.className = 'omni-web-drag-shield';
      bodyEl.appendChild(dragShieldEl);

      let iframeEl = null;
      let videoEl = null;

      if (isDirectVideo) {
        videoEl = document.createElement('video');
        videoEl.src = parsedSafeUrl;
        videoEl.controls = true;
        videoEl.playsInline = true;
        videoEl.style.width = '100%';
        videoEl.style.height = '100%';
        videoEl.style.objectFit = 'contain';
        bodyEl.appendChild(videoEl);
      } else {
        iframeEl = document.createElement('iframe');
        let srcUrl = parsedSafeUrl;
        if (isYoutube) {
          try {
            const u = new URL(srcUrl);
            const validOrigin =
              window.location.origin &&
              window.location.origin !== 'null' &&
              window.location.protocol.startsWith('http')
                ? window.location.origin
                : null;
            if (validOrigin) {
              u.searchParams.set('origin', validOrigin);
            } else {
              u.searchParams.delete('origin');
            }
            if (!u.searchParams.has('enablejsapi')) {
              u.searchParams.set('enablejsapi', '1');
            }
            if (u.hostname === 'www.youtube-nocookie.com' || u.hostname === 'youtube-nocookie.com') {
              u.hostname = 'www.youtube.com';
            }
            srcUrl = u.href;
          } catch (_) {}
          iframeEl.referrerPolicy = 'strict-origin-when-cross-origin';
        } else {
          iframeEl.setAttribute(
            'sandbox',
            'allow-scripts allow-same-origin allow-presentation allow-popups'
          );
          iframeEl.referrerPolicy = 'strict-origin-when-cross-origin';
        }
        iframeEl.src = srcUrl;
        iframeEl.allow =
          'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
        iframeEl.allowFullscreen = true;
        bodyEl.appendChild(iframeEl);
      }
      cardEl.appendChild(bodyEl);
      this.embedLayerEl.appendChild(cardEl);

      // 2. Interactive Window Frame in hudLayer (above canvas for smooth dragging and resizing in all modes)
      const frameEl = document.createElement('div');
      frameEl.className = 'omni-web-window-frame';
      frameEl.dataset.omniId = omniId;

      const frameShieldEl = document.createElement('div');
      frameShieldEl.className = 'omni-web-drag-shield';
      frameEl.appendChild(frameShieldEl);

      const headerEl = document.createElement('div');
      headerEl.className = 'omni-web-card-header';
      headerEl.innerHTML = `
        <div class="omni-web-header-left">
          <span class="omni-web-drag-handle" title="Drag header to move window">⠿</span>
          <span class="omni-web-favicon">${isYoutube ? '▶' : (isDirectVideo ? '🎬' : '🌐')}</span>
          <span class="omni-web-card-title">${meta.title || 'Embed'}</span>
        </div>
        <div class="omni-web-header-actions">
          <button type="button" class="omni-web-btn-header btn-header-mode" title="Toggle Draw Over / Browse"></button>
          <button type="button" class="omni-web-btn-header btn-header-size" title="Cycle preset sizes (Standard, Large, Widescreen, Compact)">⛶ Size</button>
          <button type="button" class="omni-web-btn-header btn-header-max" title="Maximize / Restore window">🗖</button>
          <button type="button" class="omni-web-btn-header btn-header-ext" title="Open in new browser tab">↗</button>
          <button type="button" class="omni-web-btn-header btn-header-close danger" title="Close window">✕</button>
        </div>
      `;
      frameEl.appendChild(headerEl);

      // 8-way resize handles
      ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach((dir) => {
        const h = document.createElement('div');
        h.className = `omni-web-resize-handle handle-${dir}`;
        h.dataset.dir = dir;
        frameEl.appendChild(h);
      });

      // Bottom-right corner grip icon
      const cornerGripEl = document.createElement('div');
      cornerGripEl.className = 'omni-web-corner-grip';
      cornerGripEl.dataset.dir = 'se';
      cornerGripEl.title = 'Drag to resize window';
      cornerGripEl.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M13 1v12H1" stroke="rgba(255,255,255,0.7)" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M13 6v7H6" stroke="rgba(255,255,255,0.5)" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M13 11v2h-2" stroke="rgba(255,255,255,0.3)" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      `;
      frameEl.appendChild(cornerGripEl);
      this.hudLayerEl.appendChild(frameEl);

      // 3. Floating HUD Bar in hudLayer
      const showMediaBtns = isYoutube || isDirectVideo;
      const hudBarEl = document.createElement('div');
      hudBarEl.className = 'omni-web-floating-bar';
      hudBarEl.innerHTML = `
        ${
          showMediaBtns
            ? `<button type="button" class="omni-web-pill-btn btn-media-playpause" title="Synced Play / Pause across all devices">⏯</button>
               <button type="button" class="omni-web-pill-btn btn-media-back10" title="Synced Rewind 10s">-10s</button>
               <button type="button" class="omni-web-pill-btn btn-media-fwd10" title="Synced Forward 10s">+10s</button>`
            : ''
        }
        <button type="button" class="omni-web-pill-btn btn-toggle-mode"></button>
        <button type="button" class="omni-web-pill-btn btn-cycle-size" title="Cycle preset sizes (Standard, Large, Widescreen, Compact)" style="display:inline-flex;align-items:center;gap:3px;">⛶<span>Size</span></button>
        <button type="button" class="omni-web-pill-btn btn-toggle-maximize" title="Maximize / Restore window" style="display:inline-flex;align-items:center;gap:3px;"><span class="icon-max">🗖</span><span class="label-max">Maximize</span></button>
        <button type="button" class="omni-web-pill-btn btn-select-frame" title="Select frame in Canvas" style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.move}<span>Move</span></button>
        <button type="button" class="omni-web-pill-btn btn-bookmark-this" title="Save this link to Bookmarks" style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.spark}<span>Bookmark</span></button>
        <button type="button" class="omni-web-pill-btn btn-open-ext" title="Open link in new browser tab">↗</button>
        <button type="button" class="omni-web-pill-btn danger btn-delete-embed" title="Remove Embed">✕</button>
      `;
      this.hudLayerEl.appendChild(hudBarEl);

      entry = {
        omniId,
        cardEl,
        frameEl,
        headerEl,
        dragShieldEl,
        frameShieldEl,
        hudBarEl,
        modeBtnEl: hudBarEl.querySelector('.btn-toggle-mode'),
        headerModeBtnEl: headerEl.querySelector('.btn-header-mode'),
        headerMaxBtnEl: headerEl.querySelector('.btn-header-max'),
        hudMaxBtnEl: hudBarEl.querySelector('.btn-toggle-maximize'),
        iframeEl,
        videoEl,
        isYoutube,
        isDirectVideo,
        ytPlaying: false,
        ytCurrentTime: 0,
        suppressSyncUntil: 0,
        browseMode: Boolean(initialBrowseMode) && !document.body.classList.contains('omni-student-laser-locked'),
        isMaximized: false,
        preMaximizedRect: null
      };
      this.embedDomMap.set(omniId, entry);

      // Header Drag-to-Move Controller
      const startHeaderDrag = (e) => {
        if (e.target.closest('button')) return;
        if (document.body.classList.contains('omni-student-laser-locked')) return;
        e.preventDefault();
        e.stopPropagation();

        const startScreenX = e.clientX;
        const startScreenY = e.clientY;
        const startLeft = proxyObj.left || 0;
        const startTop = proxyObj.top || 0;

        entry.dragShieldEl.style.display = 'block';
        entry.frameShieldEl.style.display = 'block';
        document.body.style.cursor = 'grabbing';

        const onPointerMove = (me) => {
          const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
          const zoom = vpt[0] || 1;
          const dx = (me.clientX - startScreenX) / zoom;
          const dy = (me.clientY - startScreenY) / zoom;

          proxyObj.left = Math.round(startLeft + dx);
          proxyObj.top = Math.round(startTop + dy);
          proxyObj.setCoords();
          this.syncSingleCardTransform(proxyObj, entry);
        };

        const onPointerUp = () => {
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          entry.dragShieldEl.style.display = 'none';
          entry.frameShieldEl.style.display = 'none';
          document.body.style.cursor = '';
          historyManager.saveState('web-embed:moved');
          this.boardManager.scheduleThumbnailUpdate();
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
      };
      headerEl.addEventListener('pointerdown', startHeaderDrag);

      // 8-Way & Corner Grip Drag-to-Resize Controller
      const startHandleResize = (e, dir) => {
        if (document.body.classList.contains('omni-student-laser-locked')) return;
        e.preventDefault();
        e.stopPropagation();

        const isVideo = isYoutube || isDirectVideo;
        const startScreenX = e.clientX;
        const startScreenY = e.clientY;
        const startLeft = proxyObj.left || 0;
        const startTop = proxyObj.top || 0;
        const startW = (proxyObj.width || (isVideo ? 960 : 1000)) * (proxyObj.scaleX || 1);
        const startH = (proxyObj.height || (isVideo ? 540 : 640)) * (proxyObj.scaleY || 1);

        const minW = isVideo ? 320 : 360;
        const minH = isVideo ? 180 : 220;

        entry.dragShieldEl.style.display = 'block';
        entry.frameShieldEl.style.display = 'block';

        const onPointerMove = (me) => {
          const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
          const zoom = vpt[0] || 1;
          const dx = (me.clientX - startScreenX) / zoom;
          const dy = (me.clientY - startScreenY) / zoom;

          let newLeft = startLeft;
          let newTop = startTop;
          let newW = startW;
          let newH = startH;

          if (dir.includes('e')) {
            newW = Math.max(minW, startW + dx);
          } else if (dir.includes('w')) {
            const prospectW = startW - dx;
            if (prospectW >= minW) {
              newW = prospectW;
              newLeft = startLeft + dx;
            } else {
              newW = minW;
              newLeft = startLeft + (startW - minW);
            }
          }

          if (dir.includes('s')) {
            newH = Math.max(minH, startH + dy);
          } else if (dir.includes('n')) {
            const prospectH = startH - dy;
            if (prospectH >= minH) {
              newH = prospectH;
              newTop = startTop + dy;
            } else {
              newH = minH;
              newTop = startTop + (startH - minH);
            }
          }

          proxyObj.set({
            left: Math.round(newLeft),
            top: Math.round(newTop),
            width: Math.round(newW),
            height: Math.round(newH),
            scaleX: 1,
            scaleY: 1
          });
          proxyObj.setCoords();
          this.syncSingleCardTransform(proxyObj, entry);
        };

        const onPointerUp = () => {
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          entry.dragShieldEl.style.display = 'none';
          entry.frameShieldEl.style.display = 'none';
          entry.isMaximized = false;
          this.updateMaximizeButtonIcons(entry, false);
          historyManager.saveState('web-embed:resized');
          this.boardManager.scheduleThumbnailUpdate();
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
      };

      frameEl.querySelectorAll('.omni-web-resize-handle, .omni-web-corner-grip').forEach((el) => {
        el.addEventListener('pointerdown', (e) => startHandleResize(e, el.dataset.dir || 'se'));
      });

      // Register YouTube IFrame API listener
      if (isYoutube && iframeEl) {
        const registerYtBridge = () => {
          try {
            iframeEl.contentWindow?.postMessage(
              JSON.stringify({ event: 'listening', id: omniId, channel: 'widget' }),
              '*'
            );
            iframeEl.contentWindow?.postMessage(
              JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'], id: omniId, channel: 'widget' }),
              '*'
            );
          } catch (_) {}
        };
        iframeEl.addEventListener('load', () => {
          registerYtBridge();
          setTimeout(registerYtBridge, 600);
        });
      }

      // Bind HTML5 <video> native playback sync events
      if (isDirectVideo && videoEl) {
        const emitDirectVideoSync = (action) => {
          if (performance.now() < entry.suppressSyncUntil) return;
          if (document.body.classList.contains('omni-student-laser-locked')) return;
          this.emitPlaybackSyncEvent(omniId, action, videoEl.currentTime || 0);
        };
        videoEl.addEventListener('play', () => emitDirectVideoSync('play'));
        videoEl.addEventListener('pause', () => emitDirectVideoSync('pause'));
        videoEl.addEventListener('seeked', () => emitDirectVideoSync(videoEl.paused ? 'pause' : 'play'));
      }

      // Synced HUD Transport Buttons (Play/Pause, -10s, +10s)
      hudBarEl.querySelector('.btn-media-playpause')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (document.body.classList.contains('omni-student-laser-locked')) return;
        const nextAction = entry.isDirectVideo
          ? entry.videoEl?.paused
            ? 'play'
            : 'pause'
          : entry.ytPlaying
          ? 'pause'
          : 'play';
        const curT = entry.isDirectVideo ? entry.videoEl?.currentTime || 0 : entry.ytCurrentTime || 0;
        this.applyLocalOrRemotePlaybackCommand(entry, nextAction, curT, false);
        this.emitPlaybackSyncEvent(omniId, nextAction, curT);
      });

      hudBarEl.querySelector('.btn-media-back10')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (document.body.classList.contains('omni-student-laser-locked')) return;
        const curT = entry.isDirectVideo ? entry.videoEl?.currentTime || 0 : entry.ytCurrentTime || 0;
        const targetT = Math.max(0, curT - 10);
        const act = entry.isDirectVideo
          ? entry.videoEl?.paused ? 'pause' : 'play'
          : entry.ytPlaying ? 'play' : 'pause';
        this.applyLocalOrRemotePlaybackCommand(entry, act, targetT, true);
        this.emitPlaybackSyncEvent(omniId, act, targetT);
      });

      hudBarEl.querySelector('.btn-media-fwd10')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (document.body.classList.contains('omni-student-laser-locked')) return;
        const curT = entry.isDirectVideo ? entry.videoEl?.currentTime || 0 : entry.ytCurrentTime || 0;
        const targetT = curT + 10;
        const act = entry.isDirectVideo
          ? entry.videoEl?.paused ? 'pause' : 'play'
          : entry.ytPlaying ? 'play' : 'pause';
        this.applyLocalOrRemotePlaybackCommand(entry, act, targetT, true);
        this.emitPlaybackSyncEvent(omniId, act, targetT);
      });

      // Mode toggles
      const handleToggleMode = (e) => {
        e.stopPropagation();
        if (document.body.classList.contains('omni-student-laser-locked')) {
          if (this.onToast) this.onToast('Teacher locked video controls in Laser-Only Mode.');
          return;
        }
        this.setCardBrowseMode(omniId, !entry.browseMode);
      };
      entry.modeBtnEl?.addEventListener('click', handleToggleMode);
      entry.headerModeBtnEl?.addEventListener('click', handleToggleMode);

      // Size preset buttons
      const handleCycleSize = (e) => {
        e.stopPropagation();
        if (document.body.classList.contains('omni-student-laser-locked')) return;
        this.cycleSizePreset(omniId);
      };
      hudBarEl.querySelector('.btn-cycle-size')?.addEventListener('click', handleCycleSize);
      headerEl.querySelector('.btn-header-size')?.addEventListener('click', handleCycleSize);

      // Maximize buttons
      const handleToggleMaximize = (e) => {
        e.stopPropagation();
        if (document.body.classList.contains('omni-student-laser-locked')) return;
        this.toggleMaximize(omniId);
      };
      hudBarEl.querySelector('.btn-toggle-maximize')?.addEventListener('click', handleToggleMaximize);
      headerEl.querySelector('.btn-header-max')?.addEventListener('click', handleToggleMaximize);

      // Canvas Select / Move button
      hudBarEl.querySelector('.btn-select-frame')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (document.body.classList.contains('omni-student-laser-locked')) return;
        this.setCardBrowseMode(omniId, false);
        store.setState({ activeTool: 'select' }, 'tool:changed');
        const target = this.canvas.getObjects().find((o) => o.omniId === omniId);
        if (target) {
          this.canvas.setActiveObject(target);
          this.canvas.requestRenderAll();
        }
      });

      // Bookmark button
      hudBarEl.querySelector('.btn-bookmark-this')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const exists = this.bookmarks.some((b) => b.url === meta.originalUrl);
        if (!exists) {
          this.bookmarks.unshift({
            id: `bm_${Date.now()}`,
            title: meta.title,
            url: meta.originalUrl
          });
          this.saveBookmarksToStorage();
        }
        if (this.onToast) this.onToast(`Bookmarked: ${meta.title}`);
      });

      // External link buttons
      const handleOpenExt = (e) => {
        e.stopPropagation();
        window.open(meta.originalUrl || meta.embedUrl, '_blank', 'noopener,noreferrer');
      };
      hudBarEl.querySelector('.btn-open-ext')?.addEventListener('click', handleOpenExt);
      headerEl.querySelector('.btn-header-ext')?.addEventListener('click', handleOpenExt);

      // Delete buttons
      const handleDelete = (e) => {
        e.stopPropagation();
        if (document.body.classList.contains('omni-student-laser-locked')) return;
        this.removeEmbedById(omniId, true);
      };
      hudBarEl.querySelector('.btn-delete-embed')?.addEventListener('click', handleDelete);
      headerEl.querySelector('.btn-header-close')?.addEventListener('click', handleDelete);

      this.setCardBrowseMode(omniId, entry.browseMode, false);
    }

    this.syncSingleCardTransform(proxyObj, entry);
  }

  cycleSizePreset(omniId) {
    const entry = this.embedDomMap.get(omniId);
    if (!entry) return;
    const proxyObj = this.canvas.getObjects().find((o) => o.omniId === omniId);
    if (!proxyObj) return;

    const isVideo = entry.isYoutube || entry.isDirectVideo;
    const presets = isVideo
      ? [
          { label: 'Standard (960×540)', w: 960, h: 540 },
          { label: '720p HD (1280×720)', w: 1280, h: 720 },
          { label: '1080p FHD (1920×1080)', w: 1920, h: 1080 },
          { label: 'Compact (640×360)', w: 640, h: 360 }
        ]
      : [
          { label: 'Standard (1000×640)', w: 1000, h: 640 },
          { label: 'Large (1280×820)', w: 1280, h: 820 },
          { label: 'Widescreen (1560×960)', w: 1560, h: 960 },
          { label: 'Compact (760×480)', w: 760, h: 480 }
        ];

    const currentW = (proxyObj.width || (isVideo ? 960 : 1000)) * (proxyObj.scaleX || 1);
    const currentH = (proxyObj.height || (isVideo ? 540 : 640)) * (proxyObj.scaleY || 1);
    const curCenterX = (proxyObj.left || 0) + currentW / 2;
    const curCenterY = (proxyObj.top || 0) + currentH / 2;

    let curIndex = presets.findIndex((p) => Math.abs(p.w - currentW) < 40 && Math.abs(p.h - currentH) < 40);
    const nextIndex = (curIndex + 1) % presets.length;
    const target = presets[nextIndex];

    proxyObj.set({
      left: Math.round(curCenterX - target.w / 2),
      top: Math.round(curCenterY - target.h / 2),
      width: target.w,
      height: target.h,
      scaleX: 1,
      scaleY: 1
    });
    proxyObj.setCoords();
    entry.isMaximized = false;
    this.updateMaximizeButtonIcons(entry, false);
    this.syncSingleCardTransform(proxyObj, entry);
    historyManager.saveState('web-embed:resized-preset');
    this.boardManager.scheduleThumbnailUpdate();
    if (this.onToast) this.onToast(`Window resized: ${target.label}`);
  }

  toggleMaximize(omniId) {
    const entry = this.embedDomMap.get(omniId);
    if (!entry) return;
    const proxyObj = this.canvas.getObjects().find((o) => o.omniId === omniId);
    if (!proxyObj) return;

    if (entry.isMaximized && entry.preMaximizedRect) {
      proxyObj.set({
        left: entry.preMaximizedRect.left,
        top: entry.preMaximizedRect.top,
        width: entry.preMaximizedRect.width,
        height: entry.preMaximizedRect.height,
        scaleX: entry.preMaximizedRect.scaleX || 1,
        scaleY: entry.preMaximizedRect.scaleY || 1
      });
      proxyObj.setCoords();
      entry.isMaximized = false;
      entry.preMaximizedRect = null;
      this.updateMaximizeButtonIcons(entry, false);
      this.syncSingleCardTransform(proxyObj, entry);
      historyManager.saveState('web-embed:restored');
      this.boardManager.scheduleThumbnailUpdate();
      if (this.onToast) this.onToast('Restored window size');
    } else {
      entry.preMaximizedRect = {
        left: proxyObj.left,
        top: proxyObj.top,
        width: proxyObj.width,
        height: proxyObj.height,
        scaleX: proxyObj.scaleX || 1,
        scaleY: proxyObj.scaleY || 1
      };

      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
      const zoom = vpt[0] || 1;
      const panX = vpt[4] || 0;
      const panY = vpt[5] || 0;

      const viewW = this.workspaceEl?.clientWidth || window.innerWidth;
      const viewH = this.workspaceEl?.clientHeight || window.innerHeight;

      const screenTargetW = Math.max(480, viewW * 0.94);
      const screenTargetH = Math.max(320, (viewH - 64) * 0.90);
      const screenTargetLeft = (viewW - screenTargetW) / 2;
      const screenTargetTop = 50 + (viewH - 64 - screenTargetH) / 2;

      const targetWorldLeft = (screenTargetLeft - panX) / zoom;
      const targetWorldTop = (screenTargetTop - panY) / zoom;
      const targetWorldW = screenTargetW / zoom;
      const targetWorldH = screenTargetH / zoom;

      proxyObj.set({
        left: Math.round(targetWorldLeft),
        top: Math.round(targetWorldTop),
        width: Math.round(targetWorldW),
        height: Math.round(targetWorldH),
        scaleX: 1,
        scaleY: 1
      });
      proxyObj.setCoords();
      entry.isMaximized = true;
      this.updateMaximizeButtonIcons(entry, true);
      this.syncSingleCardTransform(proxyObj, entry);
      historyManager.saveState('web-embed:maximized');
      this.boardManager.scheduleThumbnailUpdate();
      if (this.onToast) this.onToast('Maximized window (click 🗗 to restore)');
    }
  }

  updateMaximizeButtonIcons(entry, isMax) {
    if (!entry) return;
    const maxIcon = isMax ? '🗗' : '🗖';
    const maxText = isMax ? 'Restore' : 'Maximize';
    if (entry.headerMaxBtnEl) {
      entry.headerMaxBtnEl.innerHTML = maxIcon;
      entry.headerMaxBtnEl.title = isMax ? 'Restore to original size' : 'Maximize to fill screen';
    }
    if (entry.hudMaxBtnEl) {
      entry.hudMaxBtnEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;"><span>${maxIcon}</span><span>${maxText}</span></span>`;
      entry.hudMaxBtnEl.title = isMax ? 'Restore to original size' : 'Maximize to fill screen';
    }
  }

  syncSingleCardTransform(proxyObj, entry) {
    if (!proxyObj || !entry) return;
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const panX = vpt[4] || 0;
    const panY = vpt[5] || 0;

    const isVideo = entry.isYoutube || entry.isDirectVideo;
    const worldW = (proxyObj.width || (isVideo ? 960 : 1000)) * (proxyObj.scaleX || 1);
    const worldH = (proxyObj.height || (isVideo ? 540 : 640)) * (proxyObj.scaleY || 1);
    const screenLeft = (proxyObj.left || 0) * zoom + panX;
    const screenTop = (proxyObj.top || 0) * zoom + panY;
    const screenW = Math.max(240, worldW * zoom);
    const screenH = Math.max(160, worldH * zoom);

    if (entry.cardEl) {
      Object.assign(entry.cardEl.style, {
        left: `${screenLeft.toFixed(1)}px`,
        top: `${screenTop.toFixed(1)}px`,
        width: `${screenW.toFixed(1)}px`,
        height: `${screenH.toFixed(1)}px`
      });
    }

    if (entry.frameEl) {
      Object.assign(entry.frameEl.style, {
        left: `${screenLeft.toFixed(1)}px`,
        top: `${screenTop.toFixed(1)}px`,
        width: `${screenW.toFixed(1)}px`,
        height: `${screenH.toFixed(1)}px`
      });
    }

    if (entry.hudBarEl) {
      const hudW = entry.hudBarEl.offsetWidth || 380;
      const barLeft = Math.max(8, screenLeft + screenW - hudW - 8);
      const barTop = screenTop + screenH - 38;
      Object.assign(entry.hudBarEl.style, {
        left: `${barLeft.toFixed(1)}px`,
        top: `${barTop.toFixed(1)}px`
      });
    }
  }

  setCardBrowseMode(omniId, browseMode, showNotification = true) {
    const entry = this.embedDomMap.get(omniId);
    if (!entry) return;
    if (document.body.classList.contains('omni-student-laser-locked')) {
      browseMode = false;
    }

    entry.browseMode = Boolean(browseMode);
    entry.cardEl.classList.toggle('browsing-active', entry.browseMode);
    if (entry.frameEl) {
      entry.frameEl.classList.toggle('browsing-active', entry.browseMode);
    }

    const isVideo = entry.isYoutube || entry.isDirectVideo;
    const browseLabel = isVideo ? 'Browsing Video (Click to Draw Over)' : 'Interactive Web (Click to Draw Over)';
    const drawLabel = isVideo ? 'Draw Over (Click to Browse Video)' : 'Draw Over (Click to Interact)';

    if (entry.browseMode) {
      if (entry.modeBtnEl) {
        entry.modeBtnEl.className = 'omni-web-pill-btn mode-browse';
        entry.modeBtnEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.cursor}<span>${browseLabel}</span></span>`;
      }
      if (entry.headerModeBtnEl) {
        entry.headerModeBtnEl.className = 'omni-web-btn-header mode-browse';
        entry.headerModeBtnEl.innerHTML = `${VECTOR_ICONS.cursor}<span>Browse</span>`;
        entry.headerModeBtnEl.title = 'In Browse Mode: Click to switch to Draw Over mode';
      }
      this.canvas.discardActiveObject();
      this.canvas.requestRenderAll();
    } else {
      if (entry.modeBtnEl) {
        entry.modeBtnEl.className = 'omni-web-pill-btn mode-draw';
        entry.modeBtnEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.ballpoint}<span>${drawLabel}</span></span>`;
      }
      if (entry.headerModeBtnEl) {
        entry.headerModeBtnEl.className = 'omni-web-btn-header mode-draw';
        entry.headerModeBtnEl.innerHTML = `${VECTOR_ICONS.ballpoint}<span>Draw Over</span>`;
        entry.headerModeBtnEl.title = 'In Draw Over Mode: Click to switch to Browse / Interact mode';
      }
    }

    const anyBrowsing = Array.from(this.embedDomMap.values()).some((item) => item.browseMode);
    this.workspaceEl.classList.toggle('web-browse-pass-through', anyBrowsing);

    if (showNotification && this.onToast) {
      this.onToast(
        entry.browseMode
          ? (isVideo ? 'Browse Mode — Play, scrub, or pause video.' : 'Interactive Mode — Scroll and click on website.')
          : 'Draw-Over Mode — Sketch with Pen, Marker, or Shapes right over the embed!'
      );
    }
  }

  removeEmbedById(omniId, recordHistory = true) {
    const entry = this.embedDomMap.get(omniId);
    if (entry) {
      entry.cardEl?.remove();
      entry.frameEl?.remove();
      entry.hudBarEl?.remove();
      this.embedDomMap.delete(omniId);
    }
    const target = this.canvas.getObjects().find((o) => o.omniId === omniId);
    if (target) {
      this.canvas.remove(target);
      this.canvas.requestRenderAll();
    }
    const anyBrowsing = Array.from(this.embedDomMap.values()).some((item) => item.browseMode);
    this.workspaceEl.classList.toggle('web-browse-pass-through', anyBrowsing);

    if (recordHistory) {
      historyManager.saveState('web-embed:removed');
      this.boardManager.scheduleThumbnailUpdate();
    }
  }

  reconcileAllDomCardsWithCanvas() {
    const objects = this.canvas.getObjects();
    const activeIds = new Set();

    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (isWebEmbedObject(obj)) {
        if (obj.type === 'group' || !obj.webEmbedMeta?.embedUrl) {
          this.canvas.remove(obj);
          continue;
        }
        if (obj.visible) {
          activeIds.add(obj.omniId);
          this.ensureDomCardMounted(obj, false);
        }
      }
    }

    Array.from(this.embedDomMap.keys()).forEach((id) => {
      if (!activeIds.has(id)) {
        const entry = this.embedDomMap.get(id);
        if (entry) {
          entry.cardEl?.remove();
          entry.frameEl?.remove();
          entry.hudBarEl?.remove();
        }
        this.embedDomMap.delete(id);
      }
    });

    const anyBrowsing = Array.from(this.embedDomMap.values()).some((item) => item.browseMode);
    this.workspaceEl.classList.toggle('web-browse-pass-through', anyBrowsing);
  }

  bindPasteAndCanvasEvents() {
    this.canvas.on('after:render', () => {
      this.reconcileAllDomCardsWithCanvas();
      if (this.isLassoDrawing && this.lassoPointsScreen.length > 1) {
        this.drawLassoOverlay();
      }
    });

    this.canvas.on('object:moving', (e) => {
      if (isWebEmbedObject(e.target)) {
        const entry = this.embedDomMap.get(e.target.omniId);
        if (entry) this.syncSingleCardTransform(e.target, entry);
      }
    });

    this.canvas.on('object:scaling', (e) => {
      if (isWebEmbedObject(e.target)) {
        const entry = this.embedDomMap.get(e.target.omniId);
        if (entry) this.syncSingleCardTransform(e.target, entry);
      }
    });

    this.canvas.on('object:modified', (e) => {
      if (isWebEmbedObject(e.target)) {
        const entry = this.embedDomMap.get(e.target.omniId);
        if (entry) {
          if (e.target.scaleX !== 1 || e.target.scaleY !== 1) {
            e.target.set({
              width: Math.round(e.target.width * e.target.scaleX),
              height: Math.round(e.target.height * e.target.scaleY),
              scaleX: 1,
              scaleY: 1
            });
            e.target.setCoords();
          }
          this.syncSingleCardTransform(e.target, entry);
          this.boardManager.scheduleThumbnailUpdate();
        }
      }
    });

    store.on('page:switched', () => {
      this.selectBarDismissed = true;
      this.syncSelectModeBarVisibility();
      setTimeout(() => this.purgeLegacyGhostEmbedShapes(), 50);
    });

    store.on('tool:changed', (state) => {
      if (state.activeTool !== 'web-embed') {
        this.embedDomMap.forEach((entry, id) => {
          if (entry.browseMode) {
            this.setCardBrowseMode(id, false, false);
          }
        });
      }
      if (state.activeTool !== 'select') {
        this.selectBarDismissed = true;
      }
      this.syncSelectModeBarVisibility();
    });

    window.addEventListener('paste', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'MATH-FIELD' ||
        e.target?.isContentEditable
      ) {
        return;
      }
      const text = e.clipboardData?.getData('text/plain')?.trim();
      if (!text) return;
      const info = normalizeEmbedUrl(text);
      if (info) {
        e.preventDefault();
        this.spawnWebEmbedFromUrl(text);
      }
    });

    // Listen to YouTube IFrame API postMessage state changes (Play = 1, Pause = 2, CurrentTime)
    window.addEventListener('message', (e) => {
      if (!e.data || typeof e.data !== 'string') return;
      try {
        const data = JSON.parse(e.data);
        let matchedEntry = null;
        for (const entry of this.embedDomMap.values()) {
          if (
            (data.id && data.id === entry.omniId) ||
            (entry.iframeEl && entry.iframeEl.contentWindow === e.source)
          ) {
            matchedEntry = entry;
            break;
          }
        }
        if (!matchedEntry || !matchedEntry.isYoutube) return;

        const info = data.info;
        if (!info || typeof info !== 'object') return;

        const prevTime = matchedEntry.ytCurrentTime || 0;
        if (typeof info.currentTime === 'number') {
          matchedEntry.ytCurrentTime = info.currentTime;
        }

        if (
          performance.now() < matchedEntry.suppressSyncUntil ||
          document.body.classList.contains('omni-student-laser-locked')
        ) {
          return;
        }

        if (typeof info.playerState === 'number') {
          if (info.playerState === 1) {
            matchedEntry.ytPlaying = true;
            this.emitPlaybackSyncEvent(
              matchedEntry.omniId,
              'play',
              matchedEntry.ytCurrentTime
            );
          } else if (info.playerState === 2) {
            matchedEntry.ytPlaying = false;
            this.emitPlaybackSyncEvent(
              matchedEntry.omniId,
              'pause',
              matchedEntry.ytCurrentTime
            );
          }
        } else if (
          typeof info.currentTime === 'number' &&
          Math.abs(info.currentTime - prevTime) > 2.2
        ) {
          // User scrubbed the YouTube timeline bar directly
          this.emitPlaybackSyncEvent(
            matchedEntry.omniId,
            matchedEntry.ytPlaying ? 'play' : 'pause',
            info.currentTime
          );
        }
      } catch (_) {}
    });
  }

  injectSelectModeBarAndUpgradeClearScreen() {
    const clearBtn = document.getElementById('btn-clear-page');
    if (clearBtn) {
      const labelSpan = clearBtn.querySelector('span:last-child');
      if (labelSpan) labelSpan.textContent = 'Clear Screen';
      clearBtn.title = 'Clear everything on the current screen (Ink, Shapes, Embeds & Media)';
    }

    const origClearPage = this.boardManager.clearCurrentPage.bind(this.boardManager);
    this.boardManager.clearCurrentPage = () => {
      this.embedDomMap.forEach((entry) => {
        entry.cardEl?.remove();
        entry.frameEl?.remove();
        entry.hudBarEl?.remove();
      });
      this.embedDomMap.clear();
      this.workspaceEl.classList.remove('web-browse-pass-through');
      document
        .querySelectorAll('.omni-local-video-card, .omni-live-camera-card, .omni-video-transport-bar')
        .forEach((el) => el.remove());
      origClearPage();
      if (this.onToast) this.onToast('Cleared Whole Screen (Press Ctrl+Z to Undo)');
    };

    const oldBar = document.getElementById('omni-select-mode-pillbar');
    if (oldBar) oldBar.remove();

    const bar = document.createElement('div');
    bar.id = 'omni-select-mode-pillbar';
    bar.className = 'omni-select-mode-pillbar hidden';
    bar.innerHTML = `
      <div class="segmented-pill-group">
        <button type="button" class="seg-pill-btn active" data-sel-mode="box" title="Standard Rectangular Marquee Selection" style="display:inline-flex;align-items:center;gap:4px;">
          ${VECTOR_ICONS.outline}<span>Box Select</span>
        </button>
        <button type="button" class="seg-pill-btn" data-sel-mode="lasso" title="Draw a freehand loop to select objects" style="display:inline-flex;align-items:center;gap:4px;">
          ${VECTOR_ICONS.lasso}<span>Lasso Select</span>
        </button>
      </div>
      <div id="lasso-rule-group" class="segmented-pill-group hidden" title="Lasso Precision Rule: Enclose (>=58% inside loop) vs Touch (any crossing)">
        <button type="button" class="seg-pill-btn active" data-lasso-rule="enclose" title="Enclose Mode: Only selects objects predominantly inside your loop" style="display:inline-flex;align-items:center;gap:4px;">
          ${VECTOR_ICONS.fit}<span>Enclose</span>
        </button>
        <button type="button" class="seg-pill-btn" data-lasso-rule="touch" title="Touch Mode: Selects any object touched or crossed by your loop" style="display:inline-flex;align-items:center;gap:4px;">
          ${VECTOR_ICONS.bolt}<span>Touch</span>
        </button>
      </div>
      <button type="button" id="btn-pill-select-all" class="eraser-mode-btn" title="Select all unlocked objects on screen (Ctrl+Shift+A)" style="display:inline-flex;align-items:center;gap:4px;">
        ${VECTOR_ICONS.clipboard}<span>Select All</span>
      </button>
    `;
    document.body.appendChild(bar);
    this.selectModeBarEl = bar;
    this.lassoRuleGroupEl = document.getElementById('lasso-rule-group');

    // Handled via toolbar.cycleSelectMode() on repeated Select dock clicks or 'V' key presses

    // Dismiss the pillbar immediately as soon as the user touches/clicks the board canvas
    this.workspaceEl.addEventListener(
      'pointerdown',
      (e) => {
        if (
          e.target.closest('#omni-select-mode-pillbar') ||
          e.target.closest('#bottom-dock-container')
        ) {
          return;
        }
        if (!this.selectBarDismissed) {
          this.selectBarDismissed = true;
          this.syncSelectModeBarVisibility();
        }
      },
      { capture: true, passive: true }
    );

    bar.querySelectorAll('[data-sel-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosenMode = btn.getAttribute('data-sel-mode');
        this.setSelectionSubMode(chosenMode);
        // If user chose Box Select, auto-dismiss the popup immediately so the board is clear
        if (chosenMode === 'box') {
          this.selectBarDismissed = true;
          this.syncSelectModeBarVisibility();
        }
      });
    });

    bar.querySelectorAll('[data-lasso-rule]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.lassoHitRule = btn.getAttribute('data-lasso-rule') || 'enclose';
        bar.querySelectorAll('[data-lasso-rule]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        // Auto-hide after picking the lasso rule so the user has full screen space
        this.selectBarDismissed = true;
        this.syncSelectModeBarVisibility();
        if (this.onToast) {
          this.onToast(
            this.lassoHitRule === 'enclose'
              ? 'Lasso Rule: Enclose (Only selects objects inside your loop)'
              : 'Lasso Rule: Touch (Selects any object crossed by your loop)'
          );
        }
      });
    });

    document.getElementById('btn-pill-select-all')?.addEventListener('click', () => {
      this.selectBarDismissed = true;
      this.syncSelectModeBarVisibility();
      this.selectAllObjectsOnScreen();
    });

    this.syncSelectModeBarVisibility();
  }

  cycleSelectionSubMode() {
    const nextMode = this.selectionSubMode === 'box' ? 'lasso' : 'box';
    this.selectBarDismissed = false;
    this.setSelectionSubMode(nextMode);
    this.syncSelectModeBarVisibility();

    const selectLabelEl = document.querySelector('.dock-tool-btn[data-tool="select"] .tool-name');
    if (selectLabelEl) {
      selectLabelEl.textContent = nextMode === 'lasso' ? 'Lasso' : 'Select';
    }
  }

  setSelectionSubMode(mode) {
    this.selectionSubMode = mode === 'lasso' ? 'lasso' : 'box';
    const selectLabelEl = document.querySelector('.dock-tool-btn[data-tool="select"] .tool-name');
    if (selectLabelEl) {
      selectLabelEl.textContent = this.selectionSubMode === 'lasso' ? 'Lasso' : 'Select';
    }
    if (this.selectModeBarEl) {
      this.selectModeBarEl.querySelectorAll('[data-sel-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-sel-mode') === this.selectionSubMode);
      });
    }
    if (this.lassoRuleGroupEl) {
      this.lassoRuleGroupEl.classList.toggle('hidden', this.selectionSubMode !== 'lasso');
    }
    if (store.getState().activeTool === 'select' && !this.canvas.__omniPhysicsActive) {
      this.canvas.selection = this.selectionSubMode === 'box';
      this.canvas.perPixelTargetFind = this.selectionSubMode === 'lasso';
    }
    if (this.onToast) {
      this.onToast(
        this.selectionSubMode === 'lasso'
          ? 'Surgical Vector Lasso Active — Circle objects to select!'
          : 'Rectangular Box Selection Active'
      );
    }
  }

  syncSelectModeBarVisibility() {
    if (!this.selectModeBarEl) return;
    const state = store.getState();
    const show =
      state.activeTool === 'select' &&
      !this.selectBarDismissed &&
      !state.presentationMode &&
      !state.dockHidden;
    this.selectModeBarEl.classList.toggle('hidden', !show);
    if (this.lassoRuleGroupEl) {
      this.lassoRuleGroupEl.classList.toggle('hidden', this.selectionSubMode !== 'lasso');
    }
    if (state.activeTool === 'select' && !this.canvas.__omniPhysicsActive) {
      this.canvas.selection = this.selectionSubMode === 'box';
      this.canvas.perPixelTargetFind = this.selectionSubMode === 'lasso';
    }
  }

  selectAllObjectsOnScreen() {
    const { fabric } = window;
    if (this.canvas && this.canvas.__omniPhysicsActive) return;
    store.setState({ activeTool: 'select' }, 'tool:changed');

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const viewLeft = -vpt[4] / zoom;
    const viewTop = -vpt[5] / zoom;
    const viewRight = (this.canvas.getWidth() - vpt[4]) / zoom;
    const viewBottom = (this.canvas.getHeight() - vpt[5]) / zoom;

    const selectableObjs = this.canvas.getObjects().filter((o) => {
      if (
        !o.visible ||
        o.disappearingInk ||
        o.omniLocked ||
        o.omniType === 'pdf-slide' ||
        Boolean(o.pdfSlideMeta) ||
        isWebEmbedObject(o)
      ) {
        return false;
      }
      o.setCoords();
      const br = o.getBoundingRect(false, true);
      if (isBoardImageObject(o)) {
        // Only include unlocked board images in Ctrl+A if the entire image is visible inside the screen viewport
        return (
          br.left >= viewLeft &&
          br.top >= viewTop &&
          br.left + br.width <= viewRight &&
          br.top + br.height <= viewBottom
        );
      }
      return (
        br.left + br.width >= viewLeft &&
        br.left <= viewRight &&
        br.top + br.height >= viewTop &&
        br.top <= viewBottom
      );
    });

    if (selectableObjs.length === 0) {
      if (this.onToast) this.onToast('ℹ️ No unlocked objects on screen to select');
      return;
    }

    selectableObjs.forEach((o) => {
      if (isBoardImageObject(o)) {
        o.__omniAllowSelect = true;
        applyObjectInteractionState(o);
      }
    });

    this.canvas.discardActiveObject();
    if (selectableObjs.length === 1) {
      this.canvas.setActiveObject(selectableObjs[0]);
    } else {
      const activeSel = new fabric.ActiveSelection(selectableObjs, {
        canvas: this.canvas
      });
      this.canvas.setActiveObject(activeSel);
    }
    this.canvas.requestRenderAll();
    this.boardManager.updateSelectionTelemetry();
    if (this.onToast) {
      this.onToast(`Selected ${selectableObjs.length} Unlocked Object(s) on Screen (Ctrl+A)`);
    }
  }

  doesSelectionLassoCaptureObject(poly, lassoBBox, obj) {
    if (obj.omniLocked) return false;
    const inkEngine = this.boardManager.inkEngine;
    obj.setCoords();
    const br = inkEngine
      ? inkEngine.getObjectWorldBBox(obj)
      : obj.getBoundingRect(false, true);

    if (
      br.left + br.width < lassoBBox.minX ||
      br.left > lassoBBox.maxX ||
      br.top + br.height < lassoBBox.minY ||
      br.top > lassoBBox.maxY
    ) {
      return false;
    }

    // Pasted/dropped images are ignored by Lasso unless the lasso boundary completely covers all 4 corners!
    if (isBoardImageObject(obj)) {
      const imgCorners = [
        { x: br.left, y: br.top },
        { x: br.left + br.width, y: br.top },
        { x: br.left + br.width, y: br.top + br.height },
        { x: br.left, y: br.top + br.height }
      ];
      return imgCorners.every((c) => pointInPolygon(c.x, c.y, poly));
    }

    const worldPts =
      inkEngine && typeof inkEngine.getWorldCenterlineForStroke === 'function'
        ? inkEngine.getWorldCenterlineForStroke(obj)
        : null;

    if (worldPts && worldPts.length > 0) {
      let insideCount = 0;
      let sumX = 0;
      let sumY = 0;

      for (let i = 0; i < worldPts.length; i += 1) {
        const pt = worldPts[i];
        sumX += pt.x;
        sumY += pt.y;
        if (pointInPolygon(pt.x, pt.y, poly)) {
          insideCount += 1;
        }
      }

      const ratio = insideCount / worldPts.length;
      const centroidX = sumX / worldPts.length;
      const centroidY = sumY / worldPts.length;
      const centroidInside = pointInPolygon(centroidX, centroidY, poly);

      if (this.lassoHitRule === 'enclose') {
        if (ratio >= 0.58 || (centroidInside && ratio >= 0.35)) {
          return true;
        }
        return false;
      }

      if (insideCount > 0) return true;
      for (let i = 0; i < worldPts.length - 1; i += 1) {
        if (
          segmentIntersectsPolygon(
            worldPts[i].x,
            worldPts[i].y,
            worldPts[i + 1].x,
            worldPts[i + 1].y,
            poly
          )
        ) {
          return true;
        }
      }
      return false;
    }

    const corners = [
      { x: br.left, y: br.top },
      { x: br.left + br.width, y: br.top },
      { x: br.left + br.width, y: br.top + br.height },
      { x: br.left, y: br.top + br.height }
    ];
    const centerPt = { x: br.left + br.width * 0.5, y: br.top + br.height * 0.5 };
    const centerIn = pointInPolygon(centerPt.x, centerPt.y, poly);
    const cornersIn = corners.filter((c) => pointInPolygon(c.x, c.y, poly)).length;

    if (this.lassoHitRule === 'enclose') {
      return (centerIn && cornersIn >= 2) || cornersIn >= 3;
    }
    if (centerIn || cornersIn > 0) return true;
    for (let i = 0; i < corners.length; i += 1) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      if (segmentIntersectsPolygon(a.x, a.y, b.x, b.y, poly)) return true;
    }
    return false;
  }

  computeCurrentLassoMatches() {
    const poly = this.lassoPointsWorld;
    if (poly.length < 3) return [];

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i];
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const lassoBBox = { minX, minY, maxX, maxY };

    return this.canvas.getObjects().filter((obj) => {
      if (!obj.visible || obj.disappearingInk || obj.omniLocked || isWebEmbedObject(obj)) {
        return false;
      }
      return this.doesSelectionLassoCaptureObject(poly, lassoBBox, obj);
    });
  }

  scheduleLassoOverlayRender() {
    if (this.lassoRafId) return;
    this.lassoRafId = requestAnimationFrame(() => {
      this.lassoRafId = null;
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      this.lassoPreviewMatched = this.computeCurrentLassoMatches();
      this.boardManager.renderScreenSpaceOverlay(vpt);
      if (this.isLassoDrawing && this.lassoPointsScreen.length > 1) {
        this.drawLassoOverlay(vpt);
      }
    });
  }

  bindLassoAndSelectAllEvents() {
    window.addEventListener(
      'keydown',
      (e) => {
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
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
          e.preventDefault();
          e.stopPropagation();
          this.selectAllObjectsOnScreen();
        }
      },
      true
    );

    const upperEl = this.canvas.upperCanvasEl;

    upperEl.addEventListener(
      'pointerdown',
      (e) => {
        const state = store.getState();
        if (
          state.activeTool !== 'select' ||
          this.selectionSubMode !== 'lasso' ||
          state.isSpacePanning ||
          (e.button !== 0 && e.pointerType === 'mouse')
        ) {
          return;
        }

        const activeObj = this.canvas.getActiveObject();
        if (activeObj) {
          const pointer = this.canvas.getPointer(e, true);
          const corner =
            activeObj._findTargetCorner &&
            activeObj._findTargetCorner(pointer, e.pointerType === 'touch');
          if (corner || activeObj.containsPoint(new window.fabric.Point(pointer.x, pointer.y))) {
            return;
          }
        }

        e.stopPropagation();
        this.boardManager.clearHoldTimer(false);
        this.selectBarDismissed = true;
        this.syncSelectModeBarVisibility();

        this.isLassoDrawing = true;
        this.lassoPointerId = e.pointerId;
        this.lassoPreviewMatched = [];
        this.canvas.selection = false;
        this.canvas._groupSelector = null;

        if (!e.shiftKey && activeObj) {
          this.canvas.discardActiveObject();
          this.canvas.requestRenderAll();
        }

        const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
        const zoom = vpt[0] || 1;
        const wx = (sx - vpt[4]) / zoom;
        const wy = (sy - vpt[5]) / zoom;

        this.lassoPointsScreen = [{ x: sx, y: sy }];
        this.lassoPointsWorld = [{ x: wx, y: wy }];
        this.scheduleLassoOverlayRender();
      },
      { capture: true }
    );

    window.addEventListener('pointermove', (e) => {
      if (!this.isLassoDrawing) return;
      if (this.lassoPointerId !== null && e.pointerId !== this.lassoPointerId) return;

      const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const last = this.lassoPointsScreen[this.lassoPointsScreen.length - 1];
      if (last && Math.hypot(sx - last.x, sy - last.y) < 3) return;

      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const zoom = vpt[0] || 1;
      const wx = (sx - vpt[4]) / zoom;
      const wy = (sy - vpt[5]) / zoom;

      this.lassoPointsScreen.push({ x: sx, y: sy });
      this.lassoPointsWorld.push({ x: wx, y: wy });
      this.scheduleLassoOverlayRender();
    });

    const finishLasso = (e) => {
      if (!this.isLassoDrawing) return;
      if (
        this.lassoPointerId !== null &&
        e &&
        e.pointerId !== undefined &&
        e.pointerId !== this.lassoPointerId
      ) {
        return;
      }
      this.isLassoDrawing = false;
      this.lassoPointerId = null;

      const matched = this.computeCurrentLassoMatches();
      const singleTapScreenDist =
        this.lassoPointsScreen.length <= 3 ? 0 : this.lassoPointsScreen.length;

      this.lassoPointsScreen = [];
      this.lassoPointsWorld = [];
      this.lassoPreviewMatched = [];

      const { fabric } = window;
      if (matched.length > 0) {
        matched.forEach((o) => {
          if (isBoardImageObject(o)) {
            o.__omniAllowSelect = true;
            applyObjectInteractionState(o);
          }
        });
        this.canvas.discardActiveObject();
        if (matched.length === 1) {
          this.canvas.setActiveObject(matched[0]);
        } else {
          const sel = new fabric.ActiveSelection(matched, { canvas: this.canvas });
          this.canvas.setActiveObject(sel);
        }
        this.boardManager.updateSelectionTelemetry();
        if (this.onToast) {
          this.onToast(`Lasso Selected ${matched.length} Object(s)`);
        }
      } else if (singleTapScreenDist === 0 && e) {
        const target = this.canvas.findTarget(e, false);
        if (target && !target.omniLocked && !isWebEmbedObject(target)) {
          this.canvas.setActiveObject(target);
          this.boardManager.updateSelectionTelemetry();
        }
      }

      this.canvas.requestRenderAll();
    };

    window.addEventListener('pointerup', finishLasso);
    window.addEventListener('pointercancel', finishLasso);
  }

  drawLassoOverlay(vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0]) {
    const ctx = this.boardManager.overlayCtx;
    if (!ctx || this.lassoPointsScreen.length < 2) return;
    const dpr = this.boardManager.overlayDpr || 1;
    const zoom = vpt[0] || 1;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.lassoPreviewMatched && this.lassoPreviewMatched.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#10b981';
      ctx.fillStyle = 'rgba(16, 185, 129, 0.10)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      this.lassoPreviewMatched.forEach((obj) => {
        const br = obj.getBoundingRect(false, true);
        const sx = br.left * zoom + vpt[4] - 4;
        const sy = br.top * zoom + vpt[5] - 4;
        const sw = br.width * zoom + 8;
        const sh = br.height * zoom + 8;
        ctx.fillRect(sx, sy, sw, sh);
        ctx.strokeRect(sx, sy, sw, sh);
      });
      ctx.restore();
    }

    ctx.beginPath();
    ctx.moveTo(this.lassoPointsScreen[0].x, this.lassoPointsScreen[0].y);
    for (let i = 1; i < this.lassoPointsScreen.length - 1; i += 1) {
      const curr = this.lassoPointsScreen[i];
      const next = this.lassoPointsScreen[i + 1];
      ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
    }
    const last = this.lassoPointsScreen[this.lassoPointsScreen.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.closePath();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#38bdf8';
    ctx.setLineDash([6, 4]);
    ctx.stroke();

    const count = this.lassoPreviewMatched ? this.lassoPreviewMatched.length : 0;
    if (count > 0) {
      ctx.setLineDash([]);
      const badgeText = `${count} selected`;
      ctx.font = '700 11px Inter, sans-serif';
      const tw = ctx.measureText(badgeText).width + 14;
      const bx = last.x + 12;
      const by = last.y - 24;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(bx, by, tw, 20, 10);
      } else {
        ctx.rect(bx, by, tw, 20);
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx + tw / 2, by + 10.5);
    }

    ctx.restore();
  }
}

export function initWebYoutubeEmbeds(omniApp) {
  return new WebYoutubeEmbedsFeature(omniApp);
}

export default initWebYoutubeEmbeds;