/**
 * OmniBoard PWA — Section L Feature Plugin:
 * Pasteable Interactive Website & YouTube Embeds with Draw-Over Mode (js/features/web-youtube-embeds.js)
 *
 * Capabilities:
 *  - Paste any YouTube link or Website URL directly on the board (Ctrl+V) or click the Dock "Web" tool
 *  - Automatically converts YouTube watch/shorts/youtu.be links into interactive embed players
 *  - Creates a movable, resizable Fabric.js frame synchronized with a live DOM <iframe>
 *  - Dual Interaction Toggle on every card:
 *      1. "✏️ Draw Over" (pointer-events pass straight to Fabric.js so you can ink/highlight/annotate over the video/site)
 *      2. "🖱 Browse Web" (interact directly with the YouTube player or scroll/click inside the embedded website)
 *  - Persists across Undo/Redo, Multi-Page switching, and .omniboard.json exports
 */
import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

export function isWebEmbedObject(obj) {
  if (!obj) return false;
  return obj.omniType === 'web-embed' || Boolean(obj.embedMeta);
}

function ensureEmbedPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('embedMeta')) {
    CUSTOM_FABRIC_PROPS.push('embedMeta');
  }
}

/**
 * Parses and normalizes raw pasted URLs into embed-friendly URLs (YouTube, Vimeo, Desmos, etc.)
 */
export function parseAndNormalizeEmbedUrl(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  let trimmed = rawInput.trim();

  // Extract URL if user pasted an <iframe src="..."> snippet
  const iframeSrcMatch = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  if (iframeSrcMatch && iframeSrcMatch[1]) {
    trimmed = iframeSrcMatch[1].trim();
  }

  // Add https:// if user typed e.g. "youtube.com/watch?v=..." or "wikipedia.org"
  if (!/^https?:\/\//i.test(trimmed)) {
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(trimmed) || /^www\./i.test(trimmed)) {
      trimmed = `https://${trimmed}`;
    } else {
      return null;
    }
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(trimmed);
  } catch (_) {
    return null;
  }

  const host = parsedUrl.hostname.replace(/^www\./i, '').toLowerCase();
  let embedUrl = parsedUrl.href;
  let kind = 'website';
  let title = host;

  // 1. YouTube (watch?v=, youtu.be/, shorts/, embed/, live/)
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be' ||
    host === 'youtube-nocookie.com'
  ) {
    let videoId = null;
    if (host === 'youtu.be') {
      videoId = parsedUrl.pathname.slice(1).split('/')[0];
    } else if (parsedUrl.pathname.startsWith('/watch')) {
      videoId = parsedUrl.searchParams.get('v');
    } else if (
      parsedUrl.pathname.startsWith('/shorts/') ||
      parsedUrl.pathname.startsWith('/embed/') ||
      parsedUrl.pathname.startsWith('/live/')
    ) {
      const parts = parsedUrl.pathname.split('/').filter(Boolean);
      videoId = parts[1] || null;
    }

    if (videoId) {
      videoId = videoId.replace(/[^a-zA-Z0-9_-]/g, '');
      embedUrl = `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`;
      kind = 'youtube';
      title = `YouTube Video (${videoId})`;
    }
  } else if (host === 'vimeo.com') {
    const vimeoMatch = parsedUrl.pathname.match(/\/(\d+)/);
    if (vimeoMatch && vimeoMatch[1]) {
      embedUrl = `https://player.vimeo.com/video/${vimeoMatch[1]}`;
      kind = 'video';
      title = `Vimeo (${vimeoMatch[1]})`;
    }
  } else {
    title = `${host}${parsedUrl.pathname !== '/' ? parsedUrl.pathname.slice(0, 24) : ''}`;
  }

  return {
    originalUrl: parsedUrl.href,
    embedUrl,
    kind,
    title
  };
}

function injectWebEmbedStyles() {
  if (document.getElementById('omniboard-section-l-styles')) return;
  const style = document.createElement('style');
  style.id = 'omniboard-section-l-styles';
  style.textContent = `
    /* Layering:
     * When a card is in "Draw Over" mode, its iframe sits at z-index: 1 (above #grid-canvas, below #board-canvas)
     * so freehand strokes on #board-canvas render directly on top of the live video/website!
     * When a card is switched to "Browse Web" mode, its wrapper elevates to z-index: 350 with pointer-events: auto.
     */
    #workspace-container .canvas-wrapper {
      z-index: 2;
    }
    .omni-embed-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }
    .omni-embed-layer.layer-under-canvas {
      z-index: 1;
    }
    .omni-embed-layer.layer-interactive-top {
      z-index: 350;
    }
    .omni-embed-dom-card {
      position: absolute;
      left: 0;
      top: 0;
      transform-origin: 0 0;
      border-radius: 12px;
      overflow: hidden;
      background: #0f172a;
      box-shadow: 0 14px 34px rgba(0, 0, 0, 0.38);
      display: flex;
      flex-direction: column;
      pointer-events: none;
    }
    .omni-embed-header {
      height: 34px;
      background: linear-gradient(90deg, #0f172a 0%, #1e293b 100%);
      border-bottom: 1px solid rgba(56, 189, 248, 0.35);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 10px;
      gap: 8px;
      color: #f8fafc;
      font-size: 11.5px;
      font-weight: 700;
      flex-shrink: 0;
    }
    .omni-embed-title-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      overflow: hidden;
    }
    .omni-embed-badge {
      background: rgba(239, 68, 68, 0.22);
      color: #fca5a5;
      border: 1px solid rgba(239, 68, 68, 0.5);
      border-radius: 5px;
      padding: 1px 6px;
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      flex-shrink: 0;
    }
    .omni-embed-badge.badge-web {
      background: rgba(56, 189, 248, 0.2);
      color: #7dd3fc;
      border-color: rgba(56, 189, 248, 0.48);
    }
    .omni-embed-title-text {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: #e2e8f0;
    }
    .omni-embed-iframe-wrap {
      position: relative;
      flex: 1;
      width: 100%;
      background: #ffffff;
    }
    .omni-embed-iframe {
      width: 100%;
      height: 100%;
      border: none;
      display: block;
      background: #ffffff;
    }
    /* Floating HUD Control Pill anchored at the top-right of each embed card (always clickable) */
    .omni-embed-hud-controls {
      position: absolute;
      left: 0;
      top: 0;
      transform-origin: 0 0;
      z-index: 380;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: rgba(15, 23, 42, 0.92);
      border: 1.5px solid rgba(56, 189, 248, 0.55);
      border-radius: 999px;
      padding: 3px 8px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
      pointer-events: auto;
      backdrop-filter: blur(8px);
    }
    .omni-embed-mode-btn {
      background: #2563eb;
      color: #ffffff;
      border: none;
      border-radius: 999px;
      padding: 3px 9px;
      font-size: 10.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      white-space: nowrap;
      transition: all 0.12s ease;
    }
    .omni-embed-mode-btn.mode-browse {
      background: #10b981;
    }
    .omni-embed-mode-btn:hover {
      filter: brightness(1.12);
    }
    .omni-embed-mini-link {
      background: rgba(255, 255, 255, 0.1);
      color: #cbd5e1;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 999px;
      padding: 2px 7px;
      font-size: 10px;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
      white-space: nowrap;
    }
    .omni-embed-mini-link:hover {
      color: #ffffff;
      border-color: #38bdf8;
    }

    /* Embed URL Input Modal */
    .web-embed-modal {
      position: fixed;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: min(540px, 94vw);
      background: var(--bg-panel);
      border: 1.5px solid rgba(56, 189, 248, 0.55);
      border-radius: 18px;
      padding: 16px 18px;
      z-index: 9450;
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.68);
      backdrop-filter: blur(16px);
    }
    .web-embed-input-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .web-embed-url-input {
      flex: 1;
      background: rgba(15, 23, 42, 0.85);
      color: #f8fafc;
      border: 1.5px solid rgba(56, 189, 248, 0.45);
      border-radius: 10px;
      padding: 9px 12px;
      font-family: var(--font-mono);
      font-size: 12.5px;
      outline: none;
      user-select: text;
      -webkit-user-select: text;
    }
    .web-embed-url-input:focus {
      border-color: #38bdf8;
    }
    .web-embed-presets {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Builds the Fabric.js frame object that represents the resizable/movable Web/YouTube card on the board.
 * Its interior is 100% transparent so the synchronized DOM <iframe> underneath shines through while
 * allowing freehand strokes on #board-canvas to be drawn directly over the video/website!
 */
export function buildWebEmbedFabricFrame(rawMeta = {}) {
  const { fabric } = window;
  const width = Math.max(240, Number(rawMeta.width) || 560);
  const height = Math.max(160, Number(rawMeta.height) || 349);
  const headerH = 34;

  // Transparent hit & frame border rect
  const frameRect = new fabric.Rect({
    left: 0,
    top: 0,
    width,
    height,
    rx: 12,
    ry: 12,
    fill: 'rgba(15, 23, 42, 0.01)', // Nearly 100% transparent so iframe shows through, yet selectable in Select mode
    stroke: '#38bdf8',
    strokeWidth: 2.5,
    strokeUniform: true
  });

  // Top drag handle bar visual outline
  const headerBar = new fabric.Rect({
    left: 0,
    top: 0,
    width,
    height: headerH,
    rx: 12,
    ry: 12,
    fill: 'rgba(15, 23, 42, 0.18)',
    stroke: 'rgba(56, 189, 248, 0.45)',
    strokeWidth: 1,
    strokeUniform: true
  });

  const group = new fabric.Group([frameRect, headerBar], {
    left: Number(rawMeta.left) || 360,
    top: Number(rawMeta.top) || 200,
    scaleX: Number(rawMeta.scaleX) || 1,
    scaleY: Number(rawMeta.scaleY) || 1,
    angle: Number(rawMeta.angle) || 0,
    subTargetCheck: false,
    perPixelTargetFind: false
  });

  const embedMeta = {
    embedId: rawMeta.embedId || generateOmniId('embed'),
    originalUrl: rawMeta.originalUrl || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    embedUrl:
      rawMeta.embedUrl ||
      'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&playsinline=1',
    kind: rawMeta.kind || 'youtube',
    title: rawMeta.title || 'Embedded Media',
    width,
    height,
    interactiveMode: Boolean(rawMeta.interactiveMode ?? false) // false = Draw Over, true = Browse Web
  };

  stampOmniMetadata(group, {
    omniId: embedMeta.embedId,
    omniType: 'web-embed',
    autoContrast: false,
    fixedStrokeWidth: true,
    baseStrokeColor: '#38bdf8'
  });
  group.set('embedMeta', embedMeta);
  applyObjectInteractionState(group);

  return group;
}

export class WebYoutubeEmbedsFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.domRecords = new Map(); // omniId -> { cardEl, hudEl, iframeEl, modeBtnEl, currentUrl }

    ensureEmbedPropsRegistered();
    injectWebEmbedStyles();
    this.createEmbedLayersAndModal();
    this.injectDockButton();
    this.bindClipboardPasteEvent();
    this.bindCanvasSyncEvents();
  }

  createEmbedLayersAndModal() {
    // 1. Under-canvas layer (z-index: 1, between #grid-canvas and #board-canvas) for Draw-Over mode
    if (!document.getElementById('omni-embed-layer-under')) {
      const underLayer = document.createElement('div');
      underLayer.id = 'omni-embed-layer-under';
      underLayer.className = 'omni-embed-layer layer-under-canvas';
      const canvasWrapper = document.getElementById('canvas-wrapper');
      if (canvasWrapper && canvasWrapper.parentNode === this.workspaceEl) {
        this.workspaceEl.insertBefore(underLayer, canvasWrapper);
      } else {
        this.workspaceEl.appendChild(underLayer);
      }
      this.underLayerEl = underLayer;
    }

    // 2. Interactive top layer (z-index: 350) for Browse-Web mode & floating mode toggle pills
    if (!document.getElementById('omni-embed-layer-top')) {
      const topLayer = document.createElement('div');
      topLayer.id = 'omni-embed-layer-top';
      topLayer.className = 'omni-embed-layer layer-interactive-top';
      this.workspaceEl.appendChild(topLayer);
      this.topLayerEl = topLayer;
    }

    // 3. Modal for pasting/typing Website or YouTube URLs
    if (!document.getElementById('web-embed-modal')) {
      const modal = document.createElement('div');
      modal.id = 'web-embed-modal';
      modal.className = 'web-embed-modal hidden';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-labelledby', 'web-embed-modal-title');
      modal.innerHTML = `
        <div class="latex-modal-header">
          <div>
            <h3 id="web-embed-modal-title" class="latex-modal-title">
              <span>🌐</span>
              <span>Embed Live Website or YouTube Video</span>
            </h3>
            <p class="latex-modal-subtitle">
              Paste any YouTube URL or website link (or press <b>Ctrl+V</b> anytime directly on the board). Switch between <b>✏️ Draw Over</b> to annotate on top of the video/site and <b>🖱 Browse Web</b> to click/play inside it!
            </p>
          </div>
          <button id="btn-close-web-embed-modal" type="button" class="qa-btn qa-btn-dismiss" title="Close">✕</button>
        </div>

        <div class="web-embed-input-row">
          <input
            id="input-web-embed-url"
            type="url"
            class="web-embed-url-input"
            placeholder="https://www.youtube.com/watch?v=... or https://en.wikipedia.org/..."
            autocomplete="off"
            spellcheck="false"
          />
          <button id="btn-commit-web-embed" type="button" class="top-pill-btn top-pill-blue">
            + Embed on Board
          </button>
        </div>

        <div>
          <div class="latex-section-label" style="margin-bottom:6px;">
            <span>Quick Classroom &amp; STEM Embed Presets</span>
          </div>
          <div class="web-embed-presets">
            <button type="button" class="eq-preset-chip" data-embed-preset="https://www.youtube.com/watch?v=aircAruvnKk">▶ 3Blue1Brown Neural Networks (YouTube)</button>
            <button type="button" class="eq-preset-chip" data-embed-preset="https://en.wikipedia.org/wiki/Fourier_transform">📖 Wikipedia: Fourier Transform</button>
            <button type="button" class="eq-preset-chip" data-embed-preset="https://www.desmos.com/scientific">🧮 Desmos Calculator</button>
            <button type="button" class="eq-preset-chip" data-embed-preset="https://phet.colorado.edu/sims/html/pendulum-lab/latest/pendulum-lab_en.html">🔬 PhET Pendulum Lab Simulation</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      this.modalEl = modal;
      this.urlInputEl = document.getElementById('input-web-embed-url');

      document
        .getElementById('btn-close-web-embed-modal')
        ?.addEventListener('click', () => this.closeModal());

      document
        .getElementById('btn-commit-web-embed')
        ?.addEventListener('click', () => {
          this.spawnEmbedFromInput();
        });

      this.urlInputEl?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.spawnEmbedFromInput();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.closeModal();
        }
      });

      modal.querySelectorAll('[data-embed-preset]').forEach((chip) => {
        chip.addEventListener('click', () => {
          const url = chip.getAttribute('data-embed-preset');
          if (this.urlInputEl) this.urlInputEl.value = url;
          this.spawnEmbedFromUrlString(url);
          this.closeModal();
        });
      });
    }
  }

  injectDockButton() {
    const dockTools = document.querySelector('#main-dock .dock-tools');
    if (!dockTools || document.getElementById('btn-dock-web-embed')) return;

    const webBtn = document.createElement('button');
    webBtn.type = 'button';
    webBtn.id = 'btn-dock-web-embed';
    webBtn.className = 'dock-tool-btn';
    webBtn.setAttribute('data-tool', 'web-embed');
    webBtn.title =
      'Embed Website or YouTube Video (Paste any URL with Ctrl+V on board, or click to open URL dialog)';
    webBtn.innerHTML = `
      <span class="tool-icon">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="2" y1="12" x2="22" y2="12"></line>
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
        </svg>
      </span>
      <span class="tool-name">Web / YT</span>
    `;

    const mathBtn = document.getElementById('btn-dock-latex-math');
    const tableBtn = dockTools.querySelector('[data-tool="table"]');
    const anchor = mathBtn || tableBtn;
    if (anchor && anchor.nextSibling) {
      dockTools.insertBefore(webBtn, anchor.nextSibling);
    } else {
      dockTools.appendChild(webBtn);
    }

    webBtn.addEventListener('click', () => {
      this.openModal();
    });
  }

  openModal() {
    if (!this.modalEl) return;
    this.modalEl.classList.remove('hidden');
    setTimeout(() => {
      if (this.urlInputEl) {
        this.urlInputEl.focus();
        this.urlInputEl.select();
      }
    }, 20);
  }

  closeModal() {
    if (!this.modalEl) return;
    this.modalEl.classList.add('hidden');
  }

  spawnEmbedFromInput() {
    const raw = this.urlInputEl?.value || '';
    const created = this.spawnEmbedFromUrlString(raw);
    if (created) {
      if (this.urlInputEl) this.urlInputEl.value = '';
      this.closeModal();
    } else if (this.onToast) {
      this.onToast('⚠ Please enter a valid https:// website or YouTube URL');
    }
  }

  /**
   * Listens for Ctrl+V / Cmd+V anywhere on the board (when not typing inside an input/text editor)
   * and automatically spawns a resizable Website or YouTube embed card if clipboard text is a URL!
   */
  bindClipboardPasteEvent() {
    window.addEventListener('paste', (e) => {
      const activeCanvasObj = this.canvas.getActiveObject();
      const isEditingText = Boolean(activeCanvasObj && activeCanvasObj.isEditing);
      const tag = (e.target && e.target.tagName) || '';
      const isFormInput =
        tag === 'INPUT' ||
        tag === 'SELECT' ||
        tag === 'TEXTAREA' ||
        tag === 'MATH-FIELD' ||
        Boolean(e.target && e.target.isContentEditable);

      if (isEditingText || isFormInput) return;

      const pastedText = (e.clipboardData || window.clipboardData)?.getData('text/plain') || '';
      const parsed = parseAndNormalizeEmbedUrl(pastedText);
      if (!parsed) return;

      e.preventDefault();
      this.spawnEmbedFromUrlString(pastedText);
    });
  }

  spawnEmbedFromUrlString(rawUrl) {
    const parsed = parseAndNormalizeEmbedUrl(rawUrl);
    if (!parsed) return null;

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const centerWorldX = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const centerWorldY = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    const defaultW = parsed.kind === 'youtube' ? 560 : 640;
    const defaultH = parsed.kind === 'youtube' ? 349 : 434;

    const existingEmbedsCount = this.canvas
      .getObjects()
      .filter((o) => isWebEmbedObject(o)).length;
    const offset = (existingEmbedsCount % 5) * 26;

    const embedGroup = buildWebEmbedFabricFrame({
      embedId: generateOmniId('embed'),
      originalUrl: parsed.originalUrl,
      embedUrl: parsed.embedUrl,
      kind: parsed.kind,
      title: parsed.title,
      width: defaultW,
      height: defaultH,
      left: centerWorldX - defaultW / 2 + offset,
      top: centerWorldY - defaultH / 2 + offset,
      interactiveMode: false // Start in Draw-Over + Move/Scale mode so user can position or draw over immediately
    });

    this.canvas.add(embedGroup);
    // Keep embed frame at the bottom of the object stack so any existing or new ink strokes appear on top of it
    this.canvas.sendToBack(embedGroup);
    this.canvas.setActiveObject(embedGroup);
    store.setState({ activeTool: 'select' }, 'tool:changed');

    this.syncAllEmbedDOMElements();
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(embedGroup);
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState('embed:spawned');
    this.boardManager.scheduleThumbnailUpdate();

    if (this.onToast) {
      this.onToast(
        `🌐 Embedded ${parsed.title} — Drag corners to resize, draw over it, or click "🖱 Browse Web" to interact!`
      );
    }
    return embedGroup;
  }

  ensureDOMRecordForEmbed(fabricObj) {
    const meta = fabricObj.embedMeta;
    const id = fabricObj.omniId || meta.embedId;
    if (this.domRecords.has(id)) {
      return this.domRecords.get(id);
    }

    const cardEl = document.createElement('div');
    cardEl.className = 'omni-embed-dom-card';
    cardEl.setAttribute('data-embed-id', id);

    const badgeClass = meta.kind === 'youtube' ? 'omni-embed-badge' : 'omni-embed-badge badge-web';
    const badgeLabel = meta.kind === 'youtube' ? '▶ YouTube' : '🌐 Web';

    cardEl.innerHTML = `
      <div class="omni-embed-header">
        <div class="omni-embed-title-wrap">
          <span class="${badgeClass}">${badgeLabel}</span>
          <span class="omni-embed-title-text"></span>
        </div>
      </div>
      <div class="omni-embed-iframe-wrap">
        <iframe
          class="omni-embed-iframe"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen
          referrerpolicy="no-referrer-when-downgrade"
        ></iframe>
      </div>
    `;

    const titleTextEl = cardEl.querySelector('.omni-embed-title-text');
    if (titleTextEl) titleTextEl.textContent = meta.title || meta.originalUrl;

    const iframeEl = cardEl.querySelector('.omni-embed-iframe');
    iframeEl.src = meta.embedUrl;

    // Floating control pill (always in topLayerEl so user can toggle Browse vs. Draw Over at any time)
    const hudEl = document.createElement('div');
    hudEl.className = 'omni-embed-hud-controls';
    hudEl.innerHTML = `
      <button type="button" class="omni-embed-mode-btn" title="Switch between Drawing Over this embed vs. Browsing/Playing inside it">
        ✏️ Draw Over
      </button>
      <a class="omni-embed-mini-link" target="_blank" rel="noopener noreferrer" title="Open link in new browser tab">
        ↗ Open
      </a>
    `;

    const modeBtnEl = hudEl.querySelector('.omni-embed-mode-btn');
    const openLinkEl = hudEl.querySelector('.omni-embed-mini-link');
    openLinkEl.href = meta.originalUrl;

    modeBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextInteractive = !fabricObj.embedMeta.interactiveMode;
      fabricObj.embedMeta = {
        ...fabricObj.embedMeta,
        interactiveMode: nextInteractive
      };
      if (nextInteractive) {
        this.canvas.discardActiveObject();
      } else {
        // Send embed frame behind freehand strokes so all annotations remain visible above the site/video
        this.canvas.sendToBack(fabricObj);
      }
      this.syncAllEmbedDOMElements();
      this.canvas.requestRenderAll();
      if (this.onToast) {
        this.onToast(
          nextInteractive
            ? '🖱 Browse Mode ON: Click, play video, or scroll inside the embed (Click "✏️ Draw Over" to annotate)'
            : '✏️ Draw-Over Mode ON: Select pen/marker/shapes to draw over the embed, or drag corners to resize!'
        );
      }
    });

    this.underLayerEl.appendChild(cardEl);
    this.topLayerEl.appendChild(hudEl);

    const record = {
      id,
      cardEl,
      hudEl,
      iframeEl,
      modeBtnEl,
      currentUrl: meta.embedUrl
    };
    this.domRecords.set(id, record);
    return record;
  }

  /**
   * Synchronizes all DOM <iframe> cards and floating HUD controls with the exact
   * world-to-screen transform matrix of their corresponding Fabric.js objects.
   */
  syncAllEmbedDOMElements() {
    if (!this.underLayerEl || !this.topLayerEl) return;

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const panX = vpt[4] || 0;
    const panY = vpt[5] || 0;

    const activeTool = store.getState().activeTool;
    const isDrawingToolActive =
      activeTool === 'pen' ||
      activeTool === 'highlighter' ||
      activeTool === 'laser' ||
      activeTool === 'eraser' ||
      activeTool === 'arrows' ||
      activeTool === 'shapes';

    const liveIds = new Set();
    const objects = this.canvas.getObjects();

    for (let i = 0; i < objects.length; i += 1) {
      const obj = objects[i];
      if (!isWebEmbedObject(obj) || !obj.visible || !obj.embedMeta) continue;

      const meta = obj.embedMeta;
      const id = obj.omniId || meta.embedId;
      liveIds.add(id);

      const rec = this.ensureDOMRecordForEmbed(obj);

      if (rec.currentUrl !== meta.embedUrl) {
        rec.currentUrl = meta.embedUrl;
        rec.iframeEl.src = meta.embedUrl;
      }

      const baseW = Number(meta.width) || obj.width || 560;
      const baseH = Number(meta.height) || obj.height || 349;
      const scaledW = baseW * (obj.scaleX || 1);
      const scaledH = baseH * (obj.scaleY || 1);
      const angle = obj.angle || 0;

      const screenX = (obj.left || 0) * zoom + panX;
      const screenY = (obj.top || 0) * zoom + panY;

      // Apply exact CSS transform so iframe scales and pans smoothly with the board viewport
      Object.assign(rec.cardEl.style, {
        width: `${Math.round(scaledW)}px`,
        height: `${Math.round(scaledH)}px`,
        transform: `translate(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px) scale(${zoom.toFixed(4)}) rotate(${angle.toFixed(2)}deg)`
      });

      // Position the floating Mode Toggle Pill at the top-right of the card's header bar
      const rad = (angle * Math.PI) / 180;
      const hudWorldX = (obj.left || 0) + (scaledW - 14) * Math.cos(rad);
      const hudWorldY = (obj.top || 0) + (scaledW - 14) * Math.sin(rad);
      const hudScreenX = hudWorldX * zoom + panX;
      const hudScreenY = hudWorldY * zoom + panY;

      Object.assign(rec.hudEl.style, {
        transform: `translate(${Math.round(hudScreenX - 155)}px, ${Math.round(hudScreenY + 4)}px)`
      });

      // Determine whether this card should capture mouse/touch clicks ("Browse Web") or pass them to Fabric ("Draw Over")
      const effectiveBrowseMode = Boolean(meta.interactiveMode && !isDrawingToolActive);

      if (effectiveBrowseMode) {
        if (rec.cardEl.parentNode !== this.topLayerEl) {
          this.topLayerEl.insertBefore(rec.cardEl, rec.hudEl);
        }
        rec.cardEl.style.pointerEvents = 'auto';
        rec.iframeEl.style.pointerEvents = 'auto';
        rec.modeBtnEl.classList.add('mode-browse');
        rec.modeBtnEl.textContent = '🖱 Browsing (Click to Draw Over)';
      } else {
        if (rec.cardEl.parentNode !== this.underLayerEl) {
          this.underLayerEl.appendChild(rec.cardEl);
        }
        rec.cardEl.style.pointerEvents = 'none';
        rec.iframeEl.style.pointerEvents = 'none';
        rec.modeBtnEl.classList.remove('mode-browse');
        rec.modeBtnEl.textContent = '✏️ Draw Over (Click to Browse)';
      }
    }

    // Remove DOM elements for any embeds that were deleted or belong to another page
    for (const [id, rec] of this.domRecords.entries()) {
      if (!liveIds.has(id)) {
        rec.cardEl.remove();
        rec.hudEl.remove();
        this.domRecords.delete(id);
      }
    }
  }

  bindCanvasSyncEvents() {
    store.on('canvas:rendered', () => {
      this.syncAllEmbedDOMElements();
    });

    store.on('tool:changed', (state) => {
      const tool = state.activeTool;
      // When switching to any drawing tool, ensure embed frames sit at the back of the canvas stack
      // so newly drawn ink strokes always appear on top of the embedded video/website
      if (
        tool === 'pen' ||
        tool === 'highlighter' ||
        tool === 'laser' ||
        tool === 'arrows' ||
        tool === 'shapes'
      ) {
        const embeds = this.canvas.getObjects().filter((o) => isWebEmbedObject(o));
        embeds.forEach((emb) => this.canvas.sendToBack(emb));
      }
      this.syncAllEmbedDOMElements();
    });

    store.on('page:switched', () => {
      this.syncAllEmbedDOMElements();
    });

    // Double-clicking the header/frame of an embed card in Select mode toggles Browse vs Draw-Over mode
    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (target && isWebEmbedObject(target) && target.embedMeta) {
        target.embedMeta = {
          ...target.embedMeta,
          interactiveMode: !target.embedMeta.interactiveMode
        };
        if (target.embedMeta.interactiveMode) {
          this.canvas.discardActiveObject();
        } else {
          this.canvas.sendToBack(target);
        }
        this.syncAllEmbedDOMElements();
        this.canvas.requestRenderAll();
      }
    });
  }
}

export function initWebYoutubeEmbeds(omniApp) {
  return new WebYoutubeEmbedsFeature(omniApp);
}

export default initWebYoutubeEmbeds;