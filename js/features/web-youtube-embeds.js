/**
 * OmniBoard PWA — Section L + Selection & Screen Upgrade:
 * 1. Borderless, Zero-Reload YouTube & Website Embeds with Draw-Over Mode & ★ Saved Bookmarks
 *    (Fixes YouTube resetting on Draw-Over toggle & removes distracting frame/selection borders)
 * 2. Freehand Lasso Selection Mode (⬚ Box vs ➰ Lasso) + Ctrl+Shift+A Select All + Clear Whole Screen
 * (`js/features/web-youtube-embeds.js`)
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

const BOOKMARKS_STORAGE_KEY = 'omniboard_saved_web_bookmarks_v1';

const DEFAULT_BOOKMARKS = [
  {
    id: 'bm_3b1b_nn',
    title: '🎬 3Blue1Brown: Neural Networks',
    url: 'https://www.youtube.com/watch?v=aircAruvnKk'
  },
  {
    id: 'bm_desmos',
    title: '📈 Desmos Graphing Calculator',
    url: 'https://www.desmos.com/calculator'
  },
  {
    id: 'bm_phet',
    title: '⚛️ PhET Circuit Construction',
    url: 'https://phet.colorado.edu/sims/html/circuit-construction-kit-dc/latest/circuit-construction-kit-dc_en.html'
  },
  {
    id: 'bm_wiki_chem',
    title: '🧪 Wikipedia: Aromaticity & Benzene',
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

  // Convert standard YouTube Watch / Shorts / Share links to clean nocookie embed URLs with JS API enabled
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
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
      return {
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
        originalUrl: urlStr,
        title: `YouTube Video (${videoId})`,
        kind: 'youtube',
        videoId
      };
    }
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
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function injectWebEmbedAndLassoStyles() {
  if (document.getElementById('omniboard-section-l-styles')) {
    document.getElementById('omniboard-section-l-styles').remove();
  }
  const style = document.createElement('style');
  style.id = 'omniboard-section-l-styles';
  style.textContent = `
    /* Persistent Under-Canvas Iframe Layer (z-index: 1 sits above #grid-canvas and below #board-canvas) */
    .omni-web-embed-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 1;
      overflow: hidden;
    }

    /* Borderless, Distraction-Free Video/Web Card */
    .omni-web-card {
      position: absolute;
      left: 0;
      top: 0;
      background: #000000;
      border: none !important;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.32);
      pointer-events: none;
      transform-origin: top left;
    }
    .omni-web-card.browsing-active {
      pointer-events: auto !important;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.5);
    }
    .omni-web-card iframe {
      width: 100%;
      height: 100%;
      border: none;
      display: block;
      background: #000000;
    }

    /* Top-Z Floating Pill Controls Layer (Always clickable above #overlay-canvas) */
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
      background: rgba(15, 23, 42, 0.86);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 999px;
      padding: 4px 7px;
      pointer-events: auto;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(8px);
      transition: opacity 0.16s ease;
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

    /* When any embed card is in Browse Web mode, let clicks pass through Fabric canvas into the iframe */
    #workspace-container.web-browse-pass-through #canvas-wrapper,
    #workspace-container.web-browse-pass-through .canvas-container,
    #workspace-container.web-browse-pass-through .upper-canvas,
    #workspace-container.web-browse-pass-through .lower-canvas {
      pointer-events: none !important;
    }

    /* Web / YouTube Embed & Saved Bookmarks Modal */
    .omni-web-modal {
      position: fixed;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: min(620px, 95vw);
      max-height: 86vh;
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
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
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

    /* Floating Select Mode Bar (Box Select vs Freehand Lasso Select + Select All) */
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
      gap: 6px;
      z-index: 602;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(12px);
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

    // Persistent DOM maps keyed by omniId so iframes are NEVER recreated/reloaded on mode switch
    this.embedDomMap = new Map(); // omniId -> { cardEl, hudBarEl, modeBtnEl, iframeEl, browseMode }
    this.bookmarks = this.loadBookmarksFromStorage();

    // Freehand Lasso Selection state
    this.selectionSubMode = 'box'; // 'box' | 'lasso'
    this.isLassoDrawing = false;
    this.lassoPointsWorld = [];
    this.lassoPointsScreen = [];

    ensureWebEmbedPropsRegistered();
    injectWebEmbedAndLassoStyles();
    this.ensureOverlayContainers();
    this.injectDockButtonAndModal();
    this.injectSelectModeBarAndUpgradeClearScreen();
    this.bindPasteAndCanvasEvents();
    this.bindLassoAndSelectAllEvents();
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
      // Ignore storage quota errors
    }
  }

  ensureOverlayContainers() {
    if (!this.workspaceEl) return;

    // 1. Iframe layer placed right after #grid-canvas (z-index: 1) so Fabric ink (#canvas-wrapper z-index: 2) draws right over videos!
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

    // 2. Floating pill controls layer at z-index: 18 so toggle buttons are always clickable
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
        <span class="tool-icon">🌐</span>
        <span class="tool-name">Web / YT</span>
      `;
      dockTools.appendChild(btn);
      btn.addEventListener('click', () => {
        this.openWebModal();
      });
    }

    if (document.getElementById('omni-web-modal')) {
      document.getElementById('omni-web-modal').remove();
    }

    const modal = document.createElement('div');
    modal.id = 'omni-web-modal';
    modal.className = 'omni-web-modal hidden';
    modal.setAttribute('role', 'dialog');
    modal.innerHTML = `
      <div class="latex-modal-header">
        <div>
          <h3 class="latex-modal-title">🌐 Embed YouTube Video or Live Website &amp; Bookmarks</h3>
          <p class="latex-modal-subtitle">
            Paste any YouTube URL or website link below (or press <b>Ctrl+V</b> anytime on the board). Videos never reset when toggling between <b>✏️ Draw Over</b> and <b>🖱 Browse</b>!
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

      <!-- ★ Saved Bookmarks Section -->
      <div class="omni-bookmarks-section">
        <div class="omni-bookmarks-header">
          <span>★ Saved Classroom Bookmarks (Click any bookmark to spawn on board)</span>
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
          <button id="btn-save-web-bookmark" type="button" class="top-pill-btn" style="height:32px;">
            ★ Save Current Link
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
      if (this.onToast) this.onToast('⚠️ Enter a valid URL above before saving a bookmark');
      return;
    }
    const customTitle = (this.bmTitleInputEl?.value || '').trim() || info.title;
    const newBm = {
      id: `bm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: customTitle.startsWith('★') ? customTitle : `★ ${customTitle}`,
      url: info.originalUrl
    };
    this.bookmarks.unshift(newBm);
    this.saveBookmarksToStorage();
    if (this.bmTitleInputEl) this.bmTitleInputEl.value = '';
    this.renderBookmarksGrid();
    if (this.onToast) this.onToast(`★ Saved Bookmark: ${customTitle}`);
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
      if (this.onToast) this.onToast('⚠️ Please enter a valid YouTube or https:// website URL');
      return false;
    }

    const { fabric } = window;
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const w = 640;
    const h = 360;
    const cx =
      typeof worldX === 'number'
        ? Math.round(worldX)
        : Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom - w / 2);
    const cy =
      typeof worldY === 'number'
        ? Math.round(worldY)
        : Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom - h / 2);

    const omniId = generateOmniId('web-embed');

    // Invisible/borderless Fabric proxy Rect: no distracting blue box line (`hasBorders: false`), only clean corner grips when selected
    const proxyRect = new fabric.Rect({
      left: cx,
      top: cy,
      width: w,
      height: h,
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
      hasBorders: false,
      cornerColor: '#38bdf8',
      cornerStrokeColor: '#0f172a',
      cornerSize: 9,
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
      hasBorders: false,
      stroke: 'transparent',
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

    // Mount DOM card in Browse Mode initially so user can click Play on YouTube right away
    this.ensureDomCardMounted(proxyRect, true);

    historyManager.saveState('web-embed:spawned');
    this.boardManager.scheduleThumbnailUpdate();

    if (this.onToast) {
      this.onToast(
        `🎬 Embedded ${info.title} — Click Play, then click "✏️ Draw Over" to annotate without resetting!`
      );
    }
    return true;
  }

  ensureDomCardMounted(proxyObj, initialBrowseMode = false) {
    if (!proxyObj || !proxyObj.webEmbedMeta) return;
    this.ensureOverlayContainers();

    const omniId = proxyObj.omniId;
    const meta = proxyObj.webEmbedMeta;

    // Enforce borderless proxy styling even after Undo/Redo or JSON reload
    proxyObj.set({
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
      hasBorders: false,
      lockRotation: true
    });

    let entry = this.embedDomMap.get(omniId);
    if (!entry) {
      const cardEl = document.createElement('div');
      cardEl.className = 'omni-web-card';
      cardEl.dataset.omniId = omniId;

      const iframeEl = document.createElement('iframe');
      iframeEl.src = meta.embedUrl;
      iframeEl.allow =
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
      iframeEl.allowFullscreen = true;
      cardEl.appendChild(iframeEl);
      this.embedLayerEl.appendChild(cardEl);

      // Floating pill control bar in top HUD layer (never reparents the iframe!)
      const hudBarEl = document.createElement('div');
      hudBarEl.className = 'omni-web-floating-bar';
      hudBarEl.innerHTML = `
        <button type="button" class="omni-web-pill-btn btn-toggle-mode"></button>
        <button type="button" class="omni-web-pill-btn btn-select-frame" title="Select frame to move or resize corners">✥ Move</button>
        <button type="button" class="omni-web-pill-btn btn-bookmark-this" title="Save this link to ★ Bookmarks">★</button>
        <button type="button" class="omni-web-pill-btn btn-open-ext" title="Open link in new browser tab">↗</button>
        <button type="button" class="omni-web-pill-btn danger btn-delete-embed" title="Remove Embed">✕</button>
      `;
      this.hudLayerEl.appendChild(hudBarEl);

      const modeBtnEl = hudBarEl.querySelector('.btn-toggle-mode');

      entry = {
        cardEl,
        hudBarEl,
        modeBtnEl,
        iframeEl,
        browseMode: Boolean(initialBrowseMode)
      };
      this.embedDomMap.set(omniId, entry);

      modeBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setCardBrowseMode(omniId, !entry.browseMode);
      });

      hudBarEl.querySelector('.btn-select-frame').addEventListener('click', (e) => {
        e.stopPropagation();
        this.setCardBrowseMode(omniId, false);
        store.setState({ activeTool: 'select' }, 'tool:changed');
        const target = this.canvas.getObjects().find((o) => o.omniId === omniId);
        if (target) {
          this.canvas.setActiveObject(target);
          this.canvas.requestRenderAll();
        }
      });

      hudBarEl.querySelector('.btn-bookmark-this').addEventListener('click', (e) => {
        e.stopPropagation();
        const exists = this.bookmarks.some((b) => b.url === meta.originalUrl);
        if (!exists) {
          this.bookmarks.unshift({
            id: `bm_${Date.now()}`,
            title: `★ ${meta.title}`,
            url: meta.originalUrl
          });
          this.saveBookmarksToStorage();
        }
        if (this.onToast) this.onToast(`★ Bookmarked: ${meta.title}`);
      });

      hudBarEl.querySelector('.btn-open-ext').addEventListener('click', (e) => {
        e.stopPropagation();
        window.open(meta.originalUrl || meta.embedUrl, '_blank', 'noopener,noreferrer');
      });

      hudBarEl.querySelector('.btn-delete-embed').addEventListener('click', (e) => {
        e.stopPropagation();
        this.removeEmbedById(omniId, true);
      });

      this.setCardBrowseMode(omniId, entry.browseMode, false);
    }

    this.syncSingleCardTransform(proxyObj, entry);
  }

  /**
   * Switches between Draw-Over Mode and Browse Web Mode solely via CSS pointer-events
   * WITHOUT touching or reparenting the <iframe> so YouTube videos never reload or reset!
   */
  setCardBrowseMode(omniId, browseMode, showNotification = true) {
    const entry = this.embedDomMap.get(omniId);
    if (!entry) return;

    entry.browseMode = Boolean(browseMode);
    entry.cardEl.classList.toggle('browsing-active', entry.browseMode);

    if (entry.browseMode) {
      entry.modeBtnEl.className = 'omni-web-pill-btn mode-browse';
      entry.modeBtnEl.textContent = '🖱 Browsing Video (Click to Draw Over)';
      this.canvas.discardActiveObject();
      this.canvas.requestRenderAll();
    } else {
      entry.modeBtnEl.className = 'omni-web-pill-btn mode-draw';
      entry.modeBtnEl.textContent = '✏️ Draw Over (Click to Browse)';
    }

    const anyBrowsing = Array.from(this.embedDomMap.values()).some((item) => item.browseMode);
    this.workspaceEl.classList.toggle('web-browse-pass-through', anyBrowsing);

    if (showNotification && this.onToast) {
      this.onToast(
        entry.browseMode
          ? '🖱 Browse Mode — Click Play/Pause or scrub video (annotations stay visible!)'
          : '✏️ Draw-Over Mode — Sketch with Pen, Marker, Laser, or Arrows right over the video!'
      );
    }
  }

  removeEmbedById(omniId, recordHistory = true) {
    const entry = this.embedDomMap.get(omniId);
    if (entry) {
      entry.cardEl.remove();
      entry.hudBarEl.remove();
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

  syncSingleCardTransform(proxyObj, entry) {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const panX = vpt[4] || 0;
    const panY = vpt[5] || 0;

    const worldW = (proxyObj.width || 640) * (proxyObj.scaleX || 1);
    const worldH = (proxyObj.height || 360) * (proxyObj.scaleY || 1);
    const screenLeft = (proxyObj.left || 0) * zoom + panX;
    const screenTop = (proxyObj.top || 0) * zoom + panY;
    const screenW = Math.max(160, worldW * zoom);
    const screenH = Math.max(90, worldH * zoom);

    Object.assign(entry.cardEl.style, {
      left: `${screenLeft.toFixed(1)}px`,
      top: `${screenTop.toFixed(1)}px`,
      width: `${screenW.toFixed(1)}px`,
      height: `${screenH.toFixed(1)}px`
    });

    // Position the compact floating control pill at the bottom-right corner of the video
    Object.assign(entry.hudBarEl.style, {
      left: `${Math.max(8, screenLeft + screenW - entry.hudBarEl.offsetWidth - 8).toFixed(1)}px`,
      top: `${(screenTop + screenH - 36).toFixed(1)}px`
    });
  }

  reconcileAllDomCardsWithCanvas() {
    const objects = this.canvas.getObjects();
    const activeIds = new Set();

    objects.forEach((obj) => {
      if (isWebEmbedObject(obj) && obj.visible) {
        activeIds.add(obj.omniId);
        this.ensureDomCardMounted(obj, false);
      }
    });

    // Remove DOM cards that belong to another page or were deleted via Undo/Clear
    Array.from(this.embedDomMap.keys()).forEach((id) => {
      if (!activeIds.has(id)) {
        const entry = this.embedDomMap.get(id);
        if (entry) {
          entry.cardEl.remove();
          entry.hudBarEl.remove();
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

    // Automatically switch any browsing video to Draw-Over mode when user selects an inking/drawing tool
    store.on('tool:changed', (state) => {
      if (state.activeTool !== 'web-embed') {
        this.embedDomMap.forEach((entry, id) => {
          if (entry.browseMode) {
            this.setCardBrowseMode(id, false, false);
          }
        });
      }
      this.syncSelectModeBarVisibility();
    });

    // Global Ctrl+V URL paste handler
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
  }

  /**
   * ============================================================================
   * Freehand Lasso Selection (➰ Lasso), Ctrl+Shift+A Select All & Clear Screen
   * ============================================================================
   */
  injectSelectModeBarAndUpgradeClearScreen() {
    // 1. Upgrade Top-Bar Clear Screen button (#btn-clear-page)
    const clearBtn = document.getElementById('btn-clear-page');
    if (clearBtn) {
      const labelSpan = clearBtn.querySelector('span:last-child');
      if (labelSpan) labelSpan.textContent = 'Clear Screen';
      clearBtn.title = 'Clear everything on the current screen (Ink, Shapes, Embeds & Media)';
    }

    // Wrap boardManager.clearCurrentPage so it also removes any active DOM embeds/media on the screen
    const origClearPage = this.boardManager.clearCurrentPage.bind(this.boardManager);
    this.boardManager.clearCurrentPage = () => {
      this.embedDomMap.forEach((entry) => {
        entry.cardEl.remove();
        entry.hudBarEl.remove();
      });
      this.embedDomMap.clear();
      this.workspaceEl.classList.remove('web-browse-pass-through');
      document.querySelectorAll('.media-card-wrapper').forEach((el) => el.remove());
      origClearPage();
      if (this.onToast) this.onToast('🗑 Cleared Whole Screen (Press Ctrl+Z to Undo)');
    };

    // 2. Inject Floating Select Sub-Mode Bar (Box Select vs Freehand Lasso Select + Select All)
    if (document.getElementById('omni-select-mode-pillbar')) return;
    const bar = document.createElement('div');
    bar.id = 'omni-select-mode-pillbar';
    bar.className = 'omni-select-mode-pillbar';
    bar.innerHTML = `
      <div class="segmented-pill-group">
        <button type="button" class="seg-pill-btn active" data-sel-mode="box" title="Standard Rectangular Marquee Selection">
          ⬚ Box Select
        </button>
        <button type="button" class="seg-pill-btn" data-sel-mode="lasso" title="Draw a freehand loop around objects to select them">
          ➰ Lasso Select
        </button>
      </div>
      <button type="button" id="btn-pill-select-all" class="eraser-mode-btn" title="Select all unlocked objects on screen (Ctrl+Shift+A)">
        ☑️ Select All (Ctrl+Shift+A)
      </button>
    `;
    document.body.appendChild(bar);
    this.selectModeBarEl = bar;

    bar.querySelectorAll('[data-sel-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setSelectionSubMode(btn.getAttribute('data-sel-mode'));
      });
    });

    document.getElementById('btn-pill-select-all')?.addEventListener('click', () => {
      this.selectAllObjectsOnScreen();
    });

    this.syncSelectModeBarVisibility();
  }

  setSelectionSubMode(mode) {
    this.selectionSubMode = mode === 'lasso' ? 'lasso' : 'box';
    if (this.selectModeBarEl) {
      this.selectModeBarEl.querySelectorAll('[data-sel-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-sel-mode') === this.selectionSubMode);
      });
    }
    if (store.getState().activeTool === 'select') {
      this.canvas.selection = this.selectionSubMode === 'box';
    }
    if (this.onToast) {
      this.onToast(
        this.selectionSubMode === 'lasso'
          ? '➰ Freehand Lasso Selection Active — Draw a loop around objects to select!'
          : '⬚ Rectangular Box Selection Active'
      );
    }
  }

  syncSelectModeBarVisibility() {
    if (!this.selectModeBarEl) return;
    const state = store.getState();
    const show = state.activeTool === 'select' && !state.presentationMode && !state.dockHidden;
    this.selectModeBarEl.classList.toggle('hidden', !show);
    if (state.activeTool === 'select') {
      this.canvas.selection = this.selectionSubMode === 'box';
    }
  }

  selectAllObjectsOnScreen() {
    const { fabric } = window;
    store.setState({ activeTool: 'select' }, 'tool:changed');
    const selectableObjs = this.canvas
      .getObjects()
      .filter((o) => o.visible && !o.disappearingInk && !o.omniLocked);

    if (selectableObjs.length === 0) {
      if (this.onToast) this.onToast('ℹ️ No unlocked objects on screen to select');
      return;
    }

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
      this.onToast(`☑️ Selected All ${selectableObjs.length} Object(s) on Screen (Ctrl+Shift+A)`);
    }
  }

  bindLassoAndSelectAllEvents() {
    // Ctrl + Shift + A global shortcut to select everything on screen
    window.addEventListener(
      'keydown',
      (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'MATH-FIELD' ||
          e.target?.isContentEditable
        ) {
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
          e.preventDefault();
          e.stopPropagation();
          this.selectAllObjectsOnScreen();
        }
      },
      true
    );

    const upperEl = this.canvas.upperCanvasEl;
    upperEl.addEventListener('pointerdown', (e) => {
      const state = store.getState();
      if (
        state.activeTool !== 'select' ||
        this.selectionSubMode !== 'lasso' ||
        state.isSpacePanning ||
        e.button !== 0
      ) {
        return;
      }

      // If user clicked directly on an already-selected object handle/body to drag it, let Fabric move it
      const target = this.canvas.findTarget(e, false);
      if (target) return;

      this.isLassoDrawing = true;
      this.canvas.selection = false;
      this.canvas.discardActiveObject();

      const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const zoom = vpt[0] || 1;
      const wx = (sx - vpt[4]) / zoom;
      const wy = (sy - vpt[5]) / zoom;

      this.lassoPointsScreen = [{ x: sx, y: sy }];
      this.lassoPointsWorld = [{ x: wx, y: wy }];
      this.canvas.requestRenderAll();
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isLassoDrawing) return;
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
      this.canvas.requestRenderAll();
    });

    window.addEventListener('pointerup', () => {
      if (!this.isLassoDrawing) return;
      this.isLassoDrawing = false;

      const poly = this.lassoPointsWorld;
      this.lassoPointsScreen = [];
      this.lassoPointsWorld = [];

      if (poly.length >= 3) {
        const { fabric } = window;
        const matched = this.canvas.getObjects().filter((obj) => {
          if (!obj.visible || obj.disappearingInk || obj.omniLocked) return false;
          obj.setCoords();
          const br = obj.getBoundingRect(false, true);
          const cx = br.left + br.width / 2;
          const cy = br.top + br.height / 2;
          // Match if object center or any corner is inside the freehand lasso loop
          return (
            pointInPolygon(cx, cy, poly) ||
            pointInPolygon(br.left, br.top, poly) ||
            pointInPolygon(br.left + br.width, br.top, poly) ||
            pointInPolygon(br.left, br.top + br.height, poly) ||
            pointInPolygon(br.left + br.width, br.top + br.height, poly)
          );
        });

        if (matched.length === 1) {
          this.canvas.setActiveObject(matched[0]);
        } else if (matched.length > 1) {
          const sel = new fabric.ActiveSelection(matched, { canvas: this.canvas });
          this.canvas.setActiveObject(sel);
        }
        this.boardManager.updateSelectionTelemetry();
        if (matched.length > 0 && this.onToast) {
          this.onToast(`➰ Lasso Selected ${matched.length} Object(s)`);
        }
      }
      this.canvas.requestRenderAll();
    });
  }

  drawLassoOverlay() {
    const ctx = this.boardManager.overlayCtx;
    if (!ctx || this.lassoPointsScreen.length < 2) return;
    const dpr = this.boardManager.overlayDpr || 1;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.moveTo(this.lassoPointsScreen[0].x, this.lassoPointsScreen[0].y);
    for (let i = 1; i < this.lassoPointsScreen.length; i += 1) {
      ctx.lineTo(this.lassoPointsScreen[i].x, this.lassoPointsScreen[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#38bdf8';
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  }
}

export function initWebYoutubeEmbeds(omniApp) {
  return new WebYoutubeEmbedsFeature(omniApp);
}

export default initWebYoutubeEmbeds;