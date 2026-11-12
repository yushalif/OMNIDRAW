/**
 * OmniBoard PWA — Seamless STEM Sticky Notes & Rich-Text Options Bar
 * (`js/features/sticky-notes-and-textbar.js`)
 *
 * Fixes:
 *  1. Removes the Sticky Note button from the primary bottom dock (kept exclusively in the "+ More" tray).
 *  2. Fixes the Sticky Note selection boundary gap: constrains internal text wrapping strictly inside
 *     [cardW - 32, cardH - 32] with centered origin so the yellow sticky note fills 100% of its blue
 *     selection boundary with zero overhang.
 *  3. Fixes double-layer text while typing: hides the internal Fabric text child while the transparent
 *     on-canvas <textarea> editor is active, and commits automatically on click-outside or Escape.
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

export const STICKY_PALETTE = [
  { name: 'Post-It Yellow', bg: '#fef08a', border: '#eab308', text: '#1e293b' },
  { name: 'Sky Blue', bg: '#bae6fd', border: '#0284c7', text: '#0f172a' },
  { name: 'Mint Green', bg: '#bbf7d0', border: '#16a34a', text: '#0f172a' },
  { name: 'Rose Pink', bg: '#fecdd3', border: '#e11d48', text: '#1e293b' },
  { name: 'Lavender', bg: '#e9d5ff', border: '#9333ea', text: '#1e293b' },
  { name: 'Peach Amber', bg: '#fed7aa', border: '#ea580c', text: '#1e293b' },
  { name: 'Slate Dark', bg: '#1e293b', border: '#38bdf8', text: '#f8fafc' },
  { name: 'Pure White', bg: '#ffffff', border: '#94a3b8', text: '#0f172a' }
];

const STICKY_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z"/><path d="M15 3v6h6"/></svg>`;

function ensureStickyPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('stickyMeta')) {
    CUSTOM_FABRIC_PROPS.push('stickyMeta');
  }
  if (!CUSTOM_FABRIC_PROPS.includes('attachedStickyId')) {
    CUSTOM_FABRIC_PROPS.push('attachedStickyId');
  }
}

export function isStickyNoteObject(obj) {
  if (!obj) return false;
  return obj.omniType === 'sticky-note' || Boolean(obj.stickyMeta);
}

/**
 * Word-wraps text cleanly so no line ever exceeds `maxWidthPx` (prevents Fabric.Text from
 * expanding the Group's bounding box beyond the sticky note card!).
 */
function wrapTextToWidth(rawText, maxWidthPx, fontSize = 18, fontFamily = 'Inter, sans-serif') {
  const text = String(rawText || '');
  if (!text) return '';
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = `600 ${fontSize}px ${fontFamily}`;

  const paragraphs = text.split('\n');
  const wrappedLines = [];

  paragraphs.forEach((para) => {
    if (!para.trim()) {
      wrappedLines.push('');
      return;
    }
    const words = para.split(/\s+/);
    let currentLine = words[0] || '';

    for (let i = 1; i < words.length; i += 1) {
      const word = words[i];
      const testLine = `${currentLine} ${word}`;
      if (ctx.measureText(testLine).width <= maxWidthPx) {
        currentLine = testLine;
      } else {
        wrappedLines.push(currentLine);
        currentLine = word;
      }
    }
    wrappedLines.push(currentLine);
  });

  return wrappedLines.join('\n');
}

export function buildStickyNoteGroup(rawMeta = {}) {
  const { fabric } = window;
  const width = Math.max(180, Number(rawMeta.width) || 260);
  const height = Math.max(140, Number(rawMeta.height) || 210);
  const shapeVariant = rawMeta.shapeVariant || 'note'; // 'note' | 'card' | 'round' | 'sharp' | 'pill'
  const bgColor = rawMeta.bgColor || '#fef08a';
  const borderColor = rawMeta.borderColor || '#eab308';
  const textColor = rawMeta.textColor || '#1e293b';
  const tag = rawMeta.tag || '';
  const fontSize = Number(rawMeta.fontSize) || 18;
  const rawText =
    typeof rawMeta.text === 'string' ? rawMeta.text : '';

  const halfW = width / 2;
  const halfH = height / 2;
  const fold = shapeVariant === 'note' ? 24 : 0;

  const items = [];

  // 1. Main Card Body centered at (0, 0) so Group bounds match [width, height] 100% with zero gap!
  if (shapeVariant === 'note') {
    const bodySvg = [
      `M ${-halfW} ${-halfH}`,
      `L ${halfW - fold} ${-halfH}`,
      `L ${halfW} ${-halfH + fold}`,
      `L ${halfW} ${halfH}`,
      `L ${-halfW} ${halfH}`,
      'Z'
    ].join(' ');
    const foldSvg = [
      `M ${halfW - fold} ${-halfH}`,
      `L ${halfW - fold} ${-halfH + fold}`,
      `L ${halfW} ${-halfH + fold}`,
      'Z'
    ].join(' ');

    items.push(
      new fabric.Path(bodySvg, {
        fill: bgColor,
        stroke: borderColor,
        strokeWidth: 2,
        strokeLineJoin: 'round',
        originX: 'center',
        originY: 'center',
        left: 0,
        top: 0,
        strokeUniform: true
      }),
      new fabric.Path(foldSvg, {
        fill: borderColor,
        stroke: borderColor,
        strokeWidth: 1,
        strokeLineJoin: 'round',
        originX: 'center',
        originY: 'center',
        left: halfW - fold / 2,
        top: -halfH + fold / 2,
        opacity: 0.55,
        strokeUniform: true
      })
    );
  } else {
    const rx =
      shapeVariant === 'pill'
        ? Math.min(width, height) * 0.25
        : shapeVariant === 'round'
        ? 22
        : shapeVariant === 'card'
        ? 10
        : 0;
    items.push(
      new fabric.Rect({
        width,
        height,
        rx,
        ry: rx,
        fill: bgColor,
        stroke: borderColor,
        strokeWidth: 2,
        originX: 'center',
        originY: 'center',
        left: 0,
        top: 0,
        strokeUniform: true
      })
    );
  }

  // 2. Optional Subject Tag Badge at Top-Left
  let textTopOffset = -halfH + 18;
  if (tag && tag !== 'none') {
    const badgeW = Math.max(54, tag.length * 8 + 16);
    const badgeH = 20;
    const bx = -halfW + 14 + badgeW / 2;
    const by = -halfH + 14 + badgeH / 2;
    items.push(
      new fabric.Rect({
        width: badgeW,
        height: badgeH,
        rx: 5,
        ry: 5,
        fill: borderColor,
        originX: 'center',
        originY: 'center',
        left: bx,
        top: by
      }),
      new fabric.Text(tag.toUpperCase(), {
        fontFamily: 'Inter, sans-serif',
        fontSize: 10,
        fontWeight: '800',
        fill: '#ffffff',
        originX: 'center',
        originY: 'center',
        left: bx,
        top: by + 0.5
      })
    );
    textTopOffset = -halfH + 42;
  }

  // 3. Wrapped Note Text strictly bounded inside the card so it NEVER creates a bounding-box gap!
  const isPlaceholder = !rawText.trim();
  const displayStr = isPlaceholder ? 'Click or double-click\nto type note...' : rawText;
  const wrappedStr = wrapTextToWidth(displayStr, width - 34, fontSize);

  const textObj = new fabric.Text(wrappedStr, {
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize,
    fontWeight: isPlaceholder ? '500' : '600',
    fill: textColor,
    opacity: isPlaceholder ? 0.45 : 1.0,
    lineHeight: 1.28,
    textAlign: 'left',
    originX: 'left',
    originY: 'top',
    left: -halfW + 16,
    top: textTopOffset
  });
  textObj.isStickyTextChild = true;
  items.push(textObj);

  const group = new fabric.Group(items, {
    left: typeof rawMeta.left === 'number' ? rawMeta.left : 460,
    top: typeof rawMeta.top === 'number' ? rawMeta.top : 260,
    subTargetCheck: false,
    objectCaching: false
  });

  const normalizedMeta = {
    width,
    height,
    shapeVariant,
    bgColor,
    borderColor,
    textColor,
    tag,
    fontSize,
    text: rawText
  };

  stampOmniMetadata(group, {
    omniId: rawMeta.omniId || generateOmniId('sticky'),
    omniType: 'sticky-note',
    autoContrast: false,
    fixedStrokeWidth: true
  });

  group.set('stickyMeta', normalizedMeta);
  applyObjectInteractionState(group);
  return group;
}

function injectStickyNoteStyles() {
  document.getElementById('omniboard-sticky-note-styles')?.remove();
  const style = document.createElement('style');
  style.id = 'omniboard-sticky-note-styles';
  style.textContent = `
    .omni-sticky-options-bar {
      position: fixed;
      top: 56px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 610;
      background: var(--bg-panel);
      border: 1.5px solid var(--border-subtle);
      border-radius: 14px;
      padding: 6px 10px;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      box-shadow: 0 14px 34px rgba(0, 0, 0, 0.52);
      backdrop-filter: blur(14px);
    }

    .omni-sticky-options-bar.hidden {
      display: none !important;
    }

    .omni-sticky-swatch {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.5);
      cursor: pointer;
      transition: transform 0.1s ease;
    }

    .omni-sticky-swatch:hover,
    .omni-sticky-swatch.active {
      transform: scale(1.18);
      border-color: #38bdf8;
    }

    /* Seamless Single-Layer On-Canvas Sticky Note Textarea */
    .omni-sticky-live-textarea {
      position: fixed;
      z-index: 860;
      background: transparent;
      border: none;
      outline: none;
      resize: none;
      margin: 0;
      padding: 0;
      font-family: Inter, system-ui, sans-serif;
      font-weight: 600;
      line-height: 1.28;
      overflow: hidden;
      box-sizing: border-box;
      user-select: text !important;
      -webkit-user-select: text !important;
    }

    .omni-sticky-live-textarea.hidden {
      display: none !important;
    }
  `;
  document.head.appendChild(style);
}

export class StickyNotesAndTextBarFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.activeEditingSticky = null;
    this.textareaEl = null;

    ensureStickyPropsRegistered();
    injectStickyNoteStyles();
    this.removeDockStickyButtonAndKeepInMoreTray();
    this.buildStickyTopContextBar();
    this.buildSeamlessOnCanvasTextarea();
    this.bindStickyCanvasEvents();
  }

  /**
   * Removes any Sticky Note button from the main bottom toolbar so the dock stays compact,
   * while ensuring "STEM Sticky Note Card (Alt+S)" stays in the "+ More" tray!
   */
  removeDockStickyButtonAndKeepInMoreTray() {
    document
      .querySelectorAll(
        '#main-dock [data-tool="sticky"], #main-dock #btn-dock-sticky, #main-dock [title*="Sticky"]'
      )
      .forEach((btn) => btn.remove());

    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-sticky-note')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-more-sticky-note';
      btn.className = 'omni-more-tray-item';
      btn.innerHTML = `
        <span class="omni-more-item-left">${STICKY_SVG}<span>STEM Sticky Note</span></span>
        <span class="omni-more-shortcut">Alt+S</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.spawnStickyNoteAtCenter();
      });
      moreTray.insertBefore(btn, moreTray.firstChild.nextSibling);
    }
  }

  buildStickyTopContextBar() {
    document.getElementById('omni-sticky-options-bar')?.remove();
    const bar = document.createElement('div');
    bar.id = 'omni-sticky-options-bar';
    bar.className = 'omni-sticky-options-bar hidden';

    const swatchesHtml = STICKY_PALETTE.map(
      (p, i) =>
        `<button type="button" class="omni-sticky-swatch" data-sticky-pal="${i}" style="background:${p.bg};border-color:${p.border};" title="${p.name}"></button>`
    ).join('');

    bar.innerHTML = `
      <div class="segmented-pill-group">
        <button type="button" class="seg-pill-btn active" data-sticky-shape="note" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.note}<span>Note</span></button>
        <button type="button" class="seg-pill-btn" data-sticky-shape="card" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.card}<span>Card</span></button>
        <button type="button" class="seg-pill-btn" data-sticky-shape="round">Round</button>
        <button type="button" class="seg-pill-btn" data-sticky-shape="sharp">Sharp</button>
      </div>
      <div style="display:inline-flex;align-items:center;gap:4px;">${swatchesHtml}</div>
      <div class="segmented-pill-group">
        <button type="button" class="seg-pill-btn active" data-sticky-tag="">No Tag</button>
        <button type="button" class="seg-pill-btn" data-sticky-tag="Math">Math</button>
        <button type="button" class="seg-pill-btn" data-sticky-tag="Physics">Physics</button>
        <button type="button" class="seg-pill-btn" data-sticky-tag="Chemistry">Chem</button>
        <button type="button" class="seg-pill-btn" data-sticky-tag="Question">Q&amp;A</button>
      </div>
      <button type="button" class="seg-pill-btn" id="btn-sticky-edit-text">T Edit Text</button>
    `;

    document.body.appendChild(bar);
    this.stickyBarEl = bar;

    bar.querySelectorAll('[data-sticky-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shapeVariant = btn.getAttribute('data-sticky-shape');
        this.mutateSelectedSticky({ shapeVariant });
      });
    });

    bar.querySelectorAll('[data-sticky-pal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pal = STICKY_PALETTE[Number(btn.getAttribute('data-sticky-pal'))];
        if (pal) {
          this.mutateSelectedSticky({
            bgColor: pal.bg,
            borderColor: pal.border,
            textColor: pal.text
          });
        }
      });
    });

    bar.querySelectorAll('[data-sticky-tag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.getAttribute('data-sticky-tag');
        this.mutateSelectedSticky({ tag });
      });
    });

    bar.querySelector('#btn-sticky-edit-text')?.addEventListener('click', () => {
      const active = this.canvas.getActiveObject();
      if (active && isStickyNoteObject(active)) {
        this.openSeamlessStickyEditor(active);
      }
    });
  }

  buildSeamlessOnCanvasTextarea() {
    document.getElementById('omni-sticky-live-textarea')?.remove();
    const ta = document.createElement('textarea');
    ta.id = 'omni-sticky-live-textarea';
    ta.className = 'omni-sticky-live-textarea hidden';
    ta.placeholder = 'Type note here...';
    ta.spellcheck = false;
    document.body.appendChild(ta);
    this.textareaEl = ta;

    ['pointerdown', 'mousedown', 'click', 'dblclick', 'keydown', 'keyup'].forEach((ev) => {
      ta.addEventListener(ev, (e) => e.stopPropagation());
    });

    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        this.closeSeamlessStickyEditor(true);
      }
    });

    window.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.activeEditingSticky || this.textareaEl.classList.contains('hidden')) return;
        if (
          e.target === this.textareaEl ||
          this.stickyBarEl?.contains(e.target)
        ) {
          return;
        }
        this.closeSeamlessStickyEditor(true);
      },
      true
    );
  }

  findTextChildInSticky(stickyGroup) {
    if (!stickyGroup || typeof stickyGroup.getObjects !== 'function') return null;
    const objs = stickyGroup.getObjects();
    return (
      objs.find((o) => o.isStickyTextChild) ||
      objs[objs.length - 1] ||
      null
    );
  }

  /**
   * Opens the single-layer transparent <textarea> directly over the Sticky Note card
   * while hiding the internal Fabric.Text child so there is NEVER a double text layer!
   */
  openSeamlessStickyEditor(stickyObj) {
    if (!stickyObj || !isStickyNoteObject(stickyObj) || stickyObj.omniLocked) return;
    if (this.activeEditingSticky && this.activeEditingSticky !== stickyObj) {
      this.closeSeamlessStickyEditor(true);
    }

    this.activeEditingSticky = stickyObj;
    const textChild = this.findTextChildInSticky(stickyObj);
    if (textChild) {
      textChild.set('visible', false);
      stickyObj.dirty = true;
      this.canvas.requestRenderAll();
    }

    this.textareaEl.value = stickyObj.stickyMeta?.text || '';
    this.textareaEl.classList.remove('hidden');
    this.syncTextareaPosition();

    requestAnimationFrame(() => {
      this.textareaEl.focus();
      const len = this.textareaEl.value.length;
      this.textareaEl.setSelectionRange(len, len);
    });
  }

  syncTextareaPosition() {
    const stickyObj = this.activeEditingSticky;
    if (!stickyObj || !this.textareaEl || this.textareaEl.classList.contains('hidden')) return;

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();

    stickyObj.setCoords();
    const worldBr = stickyObj.getBoundingRect(true, true);
    const meta = stickyObj.stickyMeta || {};
    const hasTag = Boolean(meta.tag && meta.tag !== 'none');

    const padLeftWorld = 16 * (stickyObj.scaleX || 1);
    const padTopWorld = (hasTag ? 42 : 18) * (stickyObj.scaleY || 1);
    const screenLeft = rect.left + ((worldBr.left + padLeftWorld) * zoom + vpt[4]);
    const screenTop = rect.top + ((worldBr.top + padTopWorld) * zoom + vpt[5]);
    const screenW = Math.max(80, (worldBr.width - padLeftWorld * 2) * zoom);
    const screenH = Math.max(50, (worldBr.height - padTopWorld - 14) * zoom);

    const fontSizeScreen = Math.max(
      12,
      Math.round((meta.fontSize || 18) * (stickyObj.scaleY || 1) * zoom)
    );

    Object.assign(this.textareaEl.style, {
      left: `${Math.round(screenLeft)}px`,
      top: `${Math.round(screenTop)}px`,
      width: `${Math.round(screenW)}px`,
      height: `${Math.round(screenH)}px`,
      fontSize: `${fontSizeScreen}px`,
      color: meta.textColor || '#1e293b'
    });
  }

  closeSeamlessStickyEditor(commit = true) {
    const stickyObj = this.activeEditingSticky;
    if (!stickyObj) return;
    this.activeEditingSticky = null;

    const newText = this.textareaEl.value;
    this.textareaEl.classList.add('hidden');

    if (!this.canvas.getObjects().includes(stickyObj)) return;

    if (commit) {
      this.rebuildStickyInPlace(stickyObj, { text: newText });
    } else {
      const textChild = this.findTextChildInSticky(stickyObj);
      if (textChild) {
        textChild.set('visible', true);
        stickyObj.dirty = true;
        this.canvas.requestRenderAll();
      }
    }
  }

  rebuildStickyInPlace(stickyObj, patch = {}) {
    if (!stickyObj || !stickyObj.stickyMeta) return null;

    // Bake any resize scaleX/scaleY directly into width/height so the note card stays crisp and 1:1 with its boundary!
    const currentW = Math.round((stickyObj.stickyMeta.width || 260) * (stickyObj.scaleX || 1));
    const currentH = Math.round((stickyObj.stickyMeta.height || 210) * (stickyObj.scaleY || 1));

    const nextMeta = {
      ...stickyObj.stickyMeta,
      width: currentW,
      height: currentH,
      ...patch,
      left: stickyObj.left,
      top: stickyObj.top,
      omniId: stickyObj.omniId
    };

    const rebuilt = buildStickyNoteGroup(nextMeta);
    rebuilt.set({
      left: stickyObj.left,
      top: stickyObj.top,
      angle: stickyObj.angle || 0,
      omniLocked: Boolean(stickyObj.omniLocked),
      infiniteCloner: Boolean(stickyObj.infiniteCloner)
    });
    rebuilt.setCoords();
    applyObjectInteractionState(rebuilt);

    const idx = this.canvas.getObjects().indexOf(stickyObj);
    this.canvas.remove(stickyObj);
    if (idx >= 0) {
      this.canvas.insertAt(rebuilt, idx, false);
    } else {
      this.canvas.add(rebuilt);
    }
    this.canvas.setActiveObject(rebuilt);
    this.canvas.requestRenderAll();
    historyManager.saveState('sticky:updated');
    this.boardManager.scheduleThumbnailUpdate();
    return rebuilt;
  }

  mutateSelectedSticky(patch) {
    const active = this.canvas.getActiveObject();
    if (!active || !isStickyNoteObject(active)) return;
    const wasEditing = this.activeEditingSticky === active;
    if (wasEditing) {
      patch.text = this.textareaEl.value;
      this.activeEditingSticky = null;
      this.textareaEl.classList.add('hidden');
    }
    const rebuilt = this.rebuildStickyInPlace(active, patch);
    if (wasEditing && rebuilt) {
      this.openSeamlessStickyEditor(rebuilt);
    }
    this.syncStickyBarUI();
  }

  spawnStickyNoteAtCenter(worldCoords = null) {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const cx =
      worldCoords && typeof worldCoords.x === 'number'
        ? Math.round(worldCoords.x)
        : Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom - 130);
    const cy =
      worldCoords && typeof worldCoords.y === 'number'
        ? Math.round(worldCoords.y)
        : Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom - 105);

    const note = buildStickyNoteGroup({
      left: cx,
      top: cy,
      width: 260,
      height: 210,
      text: ''
    });

    this.canvas.add(note);
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.setActiveObject(note);
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(note);
    historyManager.saveState('sticky:spawned');
    this.boardManager.scheduleThumbnailUpdate();

    // Immediately open the seamless single-layer editor so the user can start typing right away!
    this.openSeamlessStickyEditor(note);
    return note;
  }

  syncStickyBarUI() {
    const active = this.canvas.getActiveObject();
    const isSticky = Boolean(active && isStickyNoteObject(active));
    this.stickyBarEl?.classList.toggle('hidden', !isSticky);
    if (!isSticky || !active.stickyMeta) return;

    const meta = active.stickyMeta;
    this.stickyBarEl.querySelectorAll('[data-sticky-shape]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-sticky-shape') === meta.shapeVariant);
    });
    this.stickyBarEl.querySelectorAll('[data-sticky-tag]').forEach((b) => {
      b.classList.toggle('active', (b.getAttribute('data-sticky-tag') || '') === (meta.tag || ''));
    });
  }

  bindStickyCanvasEvents() {
    this.canvas.on('after:render', () => {
      if (this.activeEditingSticky) {
        this.syncTextareaPosition();
      }
    });

    this.canvas.on('selection:created', () => this.syncStickyBarUI());
    this.canvas.on('selection:updated', () => this.syncStickyBarUI());
    this.canvas.on('selection:cleared', () => {
      if (this.activeEditingSticky) {
        this.closeSeamlessStickyEditor(true);
      }
      this.syncStickyBarUI();
    });

    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (target && isStickyNoteObject(target) && !target.omniLocked) {
        this.openSeamlessStickyEditor(target);
      }
    });

    // When a user resizes a Sticky Note with its corner handles, rebake its card geometry so text re-wraps and fills the box!
    this.canvas.on('object:modified', (opt) => {
      const target = opt.target;
      if (
        target &&
        isStickyNoteObject(target) &&
        (Math.abs((target.scaleX || 1) - 1) > 0.01 ||
          Math.abs((target.scaleY || 1) - 1) > 0.01)
      ) {
        this.rebuildStickyInPlace(target, {});
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        this.spawnStickyNoteAtCenter();
      }
    });
  }
}

export function initStickyNotesAndTextBar(omniApp) {
  return new StickyNotesAndTextBarFeature(omniApp);
}

export default initStickyNotesAndTextBar;