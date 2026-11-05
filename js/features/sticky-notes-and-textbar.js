/**
 * OmniBoard PWA — Task 6 Feature Plugin:
 * Resizable Multi-Shape Sticky Notes, STEM Question Cards & Floating Text Formatting Bar
 * (`js/features/sticky-notes-and-textbar.js`)
 *
 * Capabilities:
 *  1. Extendable & Shape-Customizable Sticky Notes:
 *     - Freely drag any side or corner handle to extend width/height without distorting borders or text.
 *     - 5 Vector Shapes: Folded Note, Rounded Card, STEM Header Card, Sharp Box, and Pill Capsule.
 *     - 8 Curated Swatches + Custom Color Picker + Subject Badges (MATH, PHYSICS, CHEMISTRY, QUESTION).
 *  2. Smart STEM Container Engine:
 *     - Place or spawn LaTeX Math Equations, Chemical Equations/Structures, Physics Arrows/Diagrams,
 *       Ink Strokes, or Text inside a Sticky Note — they automatically pin to the note and move,
 *       duplicate, and delete together with it!
 *     - Dragging an item outside the sticky note's boundary automatically unpins it.
 *     - Direct "+ π Math", "+ H₂O Chem", "+ Text", and "Fit Content" buttons on the floating toolbar.
 *  3. Floating Rich-Text Formatting Bar:
 *     - Appears whenever a Rich Text box or Sticky Note is selected, with vector SVG controls.
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId,
  isTextObject
} from '../canvas/custom-objects.js';

export const STICKY_SHAPES = [
  { id: 'note', label: 'Folded Note' },
  { id: 'banner', label: 'STEM Question Card' },
  { id: 'rounded', label: 'Rounded Card' },
  { id: 'rect', label: 'Sharp Box' },
  { id: 'capsule', label: 'Capsule' }
];

export const STICKY_SWATCHES = [
  { id: 'yellow', label: 'Warm Yellow', fill: '#fef08a', stroke: '#eab308', text: '#1e293b', accent: '#ca8a04' },
  { id: 'sky', label: 'Sky Blue', fill: '#bae6fd', stroke: '#0284c7', text: '#0f172a', accent: '#0369a1' },
  { id: 'emerald', label: 'Mint Green', fill: '#bbf7d0', stroke: '#16a34a', text: '#064e3b', accent: '#15803d' },
  { id: 'rose', label: 'Rose Pink', fill: '#fecdd3', stroke: '#e11d48', text: '#4c0519', accent: '#be123c' },
  { id: 'violet', label: 'Lavender', fill: '#e9d5ff', stroke: '#9333ea', text: '#2e1065', accent: '#7e22ce' },
  { id: 'amber', label: 'Peach Amber', fill: '#fed7aa', stroke: '#ea580c', text: '#431407', accent: '#c2410c' },
  { id: 'slate', label: 'Dark Slate', fill: '#1e293b', stroke: '#38bdf8', text: '#f8fafc', accent: '#0284c7' },
  { id: 'white', label: 'Clean White', fill: '#ffffff', stroke: '#64748b', text: '#0f172a', accent: '#334155' }
];

export const STICKY_BADGES = [
  { id: 'none', label: 'No Tag' },
  { id: 'MATHEMATICS', label: 'Math' },
  { id: 'PHYSICS', label: 'Physics' },
  { id: 'CHEMISTRY', label: 'Chemistry' },
  { id: 'QUESTION', label: 'Question' }
];

const SVGS = {
  sticky: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z"/><path d="M15 3v6h6"/></svg>`,
  shapeNote: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9Z"/><polyline points="15 3 15 9 21 9"/></svg>`,
  shapeBanner: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="3" y1="9" x2="21" y2="9"/></svg>`,
  shapeRounded: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="4"/></svg>`,
  shapeRect: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16"/></svg>`,
  shapeCapsule: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="7"/></svg>`,
  math: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 4H6l6 8-6 8h12"/></svg>`,
  chem: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/></svg>`,
  text: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>`,
  pin: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>`,
  fit: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
  palette: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><circle cx="12" cy="15" r="1" fill="currentColor"/></svg>`
};

export function isStickyNoteObject(obj) {
  if (!obj) return false;
  return obj.omniType === 'sticky-note' || Boolean(obj.stickyMeta);
}

function ensureStickyPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('stickyMeta')) {
    CUSTOM_FABRIC_PROPS.push('stickyMeta');
  }
  if (!CUSTOM_FABRIC_PROPS.includes('attachedStickyId')) {
    CUSTOM_FABRIC_PROPS.push('attachedStickyId');
  }
}

function isDarkHex(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return false;
  const clean = hex.slice(1);
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(num)) return false;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.48;
}

function darkenOrLightenHex(hex, amount = -25) {
  if (!hex || !hex.startsWith('#')) return '#eab308';
  const clean = hex.slice(1);
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(num)) return '#eab308';
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((num >> 16) & 255) + amount);
  const g = clamp(((num >> 8) & 255) + amount);
  const b = clamp((num & 255) + amount);
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Builds a customizable Sticky Note / STEM Question Container (`fabric.Group`)
 */
export function buildStickyNoteGroup(rawMeta = {}) {
  const { fabric } = window;
  const width = Math.max(160, Math.round(Number(rawMeta.width) || 320));
  const height = Math.max(120, Math.round(Number(rawMeta.height) || 220));
  const hw = width / 2;
  const hh = height / 2;

  const shape = rawMeta.shape || 'note'; // 'note' | 'banner' | 'rounded' | 'rect' | 'capsule'
  const fillColor = rawMeta.fillColor || '#fef08a';
  const strokeColor = rawMeta.strokeColor || darkenOrLightenHex(fillColor, -40);
  const darkFill = isDarkHex(fillColor);
  const textColor = rawMeta.textColor || (darkFill ? '#f8fafc' : '#1e293b');
  const accentColor = rawMeta.accentColor || darkenOrLightenHex(fillColor, darkFill ? 45 : -32);
  const badgeTag = rawMeta.badgeTag || 'none';
  const text = typeof rawMeta.text === 'string' ? rawMeta.text : '';
  const fontSize = Math.max(12, Number(rawMeta.fontSize) || 18);
  const fontWeight = rawMeta.fontWeight || '600';
  const fontStyle = rawMeta.fontStyle || 'normal';
  const textAlign = rawMeta.textAlign || 'left';
  const fillOpacity = Number(rawMeta.fillOpacity ?? 0.96);

  const items = [];
  const shadow = new fabric.Shadow({
    color: 'rgba(15, 23, 42, 0.24)',
    blur: 16,
    offsetX: 0,
    offsetY: 6
  });

  if (shape === 'note') {
    const fold = Math.min(28, Math.round(Math.min(width, height) * 0.14));
    const bodySvg = [
      `M ${-hw} ${-hh}`,
      `L ${hw - fold} ${-hh}`,
      `L ${hw} ${-hh + fold}`,
      `L ${hw} ${hh}`,
      `L ${-hw} ${hh}`,
      'Z'
    ].join(' ');
    const flapSvg = [
      `M ${hw - fold} ${-hh}`,
      `L ${hw - fold} ${-hh + fold}`,
      `L ${hw} ${-hh + fold}`,
      'Z'
    ].join(' ');

    items.push(
      new fabric.Path(bodySvg, {
        fill: fillColor,
        stroke: strokeColor,
        strokeWidth: 2,
        opacity: fillOpacity,
        shadow,
        strokeUniform: true,
        originX: 'center',
        originY: 'center'
      }),
      new fabric.Path(flapSvg, {
        fill: accentColor,
        stroke: strokeColor,
        strokeWidth: 1.6,
        strokeLineJoin: 'round',
        strokeUniform: true
      })
    );
  } else if (shape === 'banner') {
    const headerH = 34;
    items.push(
      new fabric.Rect({
        left: 0,
        top: 0,
        width,
        height,
        rx: 12,
        ry: 12,
        fill: fillColor,
        stroke: strokeColor,
        strokeWidth: 2,
        opacity: fillOpacity,
        shadow,
        strokeUniform: true,
        originX: 'center',
        originY: 'center'
      }),
      new fabric.Rect({
        left: 0,
        top: -hh + headerH / 2,
        width,
        height: headerH,
        rx: 10,
        ry: 10,
        fill: accentColor,
        stroke: strokeColor,
        strokeWidth: 1.5,
        strokeUniform: true,
        originX: 'center',
        originY: 'center'
      })
    );
  } else if (shape === 'capsule') {
    const r = Math.min(42, Math.floor(Math.min(width, height) * 0.35));
    items.push(
      new fabric.Rect({
        left: 0,
        top: 0,
        width,
        height,
        rx: r,
        ry: r,
        fill: fillColor,
        stroke: strokeColor,
        strokeWidth: 2.2,
        opacity: fillOpacity,
        shadow,
        strokeUniform: true,
        originX: 'center',
        originY: 'center'
      })
    );
  } else if (shape === 'rounded') {
    items.push(
      new fabric.Rect({
        left: 0,
        top: 0,
        width,
        height,
        rx: 14,
        ry: 14,
        fill: fillColor,
        stroke: strokeColor,
        strokeWidth: 2,
        opacity: fillOpacity,
        shadow,
        strokeUniform: true,
        originX: 'center',
        originY: 'center'
      })
    );
  } else {
    items.push(
      new fabric.Rect({
        left: 0,
        top: 0,
        width,
        height,
        rx: 0,
        ry: 0,
        fill: fillColor,
        stroke: strokeColor,
        strokeWidth: 2,
        opacity: fillOpacity,
        shadow,
        strokeUniform: true,
        originX: 'center',
        originY: 'center'
      })
    );
  }

  let textTopOffset = -hh + 16;
  if (badgeTag && badgeTag !== 'none') {
    const tagY = shape === 'banner' ? -hh + 17 : -hh + 18;
    const tagColor = shape === 'banner' ? '#ffffff' : accentColor;
    items.push(
      new fabric.Text(badgeTag, {
        left: -hw + 16,
        top: tagY,
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 11,
        fontWeight: '800',
        fill: tagColor,
        originX: 'left',
        originY: 'center'
      })
    );
    textTopOffset = -hh + 42;
  } else if (shape === 'banner') {
    textTopOffset = -hh + 42;
  }

  if (text && text.trim()) {
    const padX = 18;
    let textLeft = -hw + padX;
    let originX = 'left';
    if (textAlign === 'center') {
      textLeft = 0;
      originX = 'center';
    } else if (textAlign === 'right') {
      textLeft = hw - padX;
      originX = 'right';
    }

    items.push(
      new fabric.Text(text, {
        left: textLeft,
        top: textTopOffset,
        fontFamily: rawMeta.fontFamily || "'Latin Modern Math', Inter, sans-serif",
        fontSize,
        fontWeight,
        fontStyle,
        fill: textColor,
        textAlign,
        lineHeight: 1.28,
        originX,
        originY: 'top'
      })
    );
  }

  const group = new fabric.Group(items, {
    left: Number(rawMeta.left ?? 340),
    top: Number(rawMeta.top ?? 220),
    subTargetCheck: false,
    lockRotation: false,
    hasControls: true,
    hasBorders: true,
    borderColor: '#2563eb',
    cornerColor: '#2563eb',
    cornerSize: 9,
    objectCaching: false
  });

  const stickyId = rawMeta.stickyId || rawMeta.omniId || generateOmniId('sticky');
  const stickyMeta = {
    stickyId,
    width,
    height,
    shape,
    fillColor,
    strokeColor,
    textColor,
    accentColor,
    fillOpacity,
    badgeTag,
    text,
    fontFamily: rawMeta.fontFamily || "'Latin Modern Math', Inter, sans-serif",
    fontSize,
    fontWeight,
    fontStyle,
    textAlign
  };

  stampOmniMetadata(group, {
    omniId: stickyId,
    omniType: 'sticky-note',
    autoContrast: false,
    fixedStrokeWidth: true,
    baseStrokeColor: strokeColor,
    baseFillColor: fillColor
  });

  group.set({
    stickyMeta,
    objectCaching: false
  });
  applyObjectInteractionState(group);
  return group;
}

function injectStickyNotesStyles() {
  document.getElementById('omniboard-sticky-notes-styles')?.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-sticky-notes-styles';
  style.textContent = `
    .omni-sticky-floating-bar {
      position: fixed;
      z-index: 892;
      background: var(--bg-panel);
      color: var(--text-primary);
      border: 1.5px solid var(--border-subtle);
      border-radius: 14px;
      padding: 6px 10px;
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      box-shadow: 0 14px 34px rgba(0, 0, 0, 0.48);
      max-width: min(95vw, 960px);
    }

    .omni-sticky-btn {
      background: var(--bg-pill);
      color: var(--text-secondary);
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      height: 28px;
      padding: 0 8px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      white-space: nowrap;
      transition: all 0.12s ease;
    }

    .omni-sticky-btn:hover {
      color: var(--text-primary);
      border-color: rgba(56, 189, 248, 0.55);
    }

    .omni-sticky-btn.active {
      background: var(--accent-blue);
      border-color: var(--accent-blue);
      color: #ffffff;
    }

    .omni-sticky-swatch {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.28);
      cursor: pointer;
      transition: transform 0.12s ease;
    }

    .omni-sticky-swatch:hover {
      transform: scale(1.14);
    }

    .omni-sticky-swatch.active {
      border-color: #ffffff;
      box-shadow: 0 0 0 2px var(--accent-blue);
      transform: scale(1.16);
    }

    .omni-sticky-divider {
      width: 1px;
      height: 20px;
      background: var(--border-subtle);
      margin: 0 2px;
    }

    .omni-sticky-inline-textarea {
      position: fixed;
      z-index: 935;
      background: rgba(15, 23, 42, 0.92);
      color: #f8fafc;
      border: 2px solid #38bdf8;
      border-radius: 10px;
      padding: 10px 12px;
      font-family: 'Latin Modern Math', Inter, sans-serif;
      resize: both;
      outline: none;
      box-shadow: 0 14px 32px rgba(0, 0, 0, 0.45);
      user-select: text !important;
      -webkit-user-select: text !important;
    }
  `;
  document.head.appendChild(style);
}

export class StickyNotesAndTextbarFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.activeInlineEditorEl = null;
    this.activeInlineSticky = null;
    this.stickyMoveStartPos = null;
    this.pendingTargetStickyForPlugin = null;

    ensureStickyPropsRegistered();
    injectStickyNotesStyles();
    this.injectDockAndTrayButtons();
    this.injectFloatingStickyAndTextBar();
    this.bindStickyContainerAndCanvasEvents();
  }

  injectDockAndTrayButtons() {
    document.getElementById('btn-dock-sticky-note')?.remove();
    document.getElementById('btn-more-sticky-note')?.remove();

    const dockTools = document.querySelector('#main-dock .dock-tools');
    if (dockTools) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-dock-sticky-note';
      btn.className = 'dock-tool-btn';
      btn.setAttribute('data-tool', 'sticky');
      btn.title = 'Spawn Extendable STEM Sticky Note / Question Card (Alt+S)';
      btn.innerHTML = `
        <span class="tool-icon">${SVGS.sticky}</span>
        <span class="tool-name">Sticky</span>
      `;

      const textBtn = dockTools.querySelector('[data-tool="text"]');
      if (textBtn && textBtn.nextSibling) {
        dockTools.insertBefore(btn, textBtn.nextSibling);
      } else {
        dockTools.appendChild(btn);
      }

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.spawnStickyNoteOnBoard();
      });
    }

    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray) {
      const trayBtn = document.createElement('button');
      trayBtn.type = 'button';
      trayBtn.id = 'btn-more-sticky-note';
      trayBtn.className = 'omni-more-tray-item';
      trayBtn.innerHTML = `
        <span class="omni-more-item-left">
          ${SVGS.sticky}
          <span>STEM Sticky Note Card</span>
        </span>
        <span class="omni-more-shortcut">Alt+S</span>
      `;
      trayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.spawnStickyNoteOnBoard();
      });
      moreTray.insertBefore(trayBtn, moreTray.firstChild.nextSibling);
    }

    window.addEventListener('keydown', (e) => {
      const activeObj = this.canvas.getActiveObject();
      if (activeObj && activeObj.isEditing) return;
      const tag = (e.target && e.target.tagName) || '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'MATH-FIELD' ||
        e.target?.isContentEditable
      ) {
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        this.spawnStickyNoteOnBoard();
      }
    });
  }

  injectFloatingStickyAndTextBar() {
    document.getElementById('omni-sticky-floating-bar')?.remove();

    const bar = document.createElement('div');
    bar.id = 'omni-sticky-floating-bar';
    bar.className = 'omni-sticky-floating-bar hidden';

    const swatchesHtml = STICKY_SWATCHES.map(
      (sw) =>
        `<button type="button" class="omni-sticky-swatch" data-sticky-swatch="${sw.id}" title="${sw.label}" style="background:${sw.fill};border-color:${sw.stroke};"></button>`
    ).join('');

    const badgesHtml = STICKY_BADGES.map(
      (b) =>
        `<button type="button" class="omni-sticky-btn" data-sticky-badge="${b.id}">${b.label}</button>`
    ).join('');

    bar.innerHTML = `
      <!-- 1. Sticky Shape Switcher -->
      <div id="sticky-shapes-section" style="display:inline-flex;align-items:center;gap:4px;">
        <button type="button" class="omni-sticky-btn" data-sticky-shape="note" title="Folded Sticky Note">${SVGS.shapeNote}<span>Note</span></button>
        <button type="button" class="omni-sticky-btn" data-sticky-shape="banner" title="STEM Question Card with Header">${SVGS.shapeBanner}<span>Card</span></button>
        <button type="button" class="omni-sticky-btn" data-sticky-shape="rounded" title="Rounded Box">${SVGS.shapeRounded}<span>Round</span></button>
        <button type="button" class="omni-sticky-btn" data-sticky-shape="rect" title="Sharp Box">${SVGS.shapeRect}<span>Sharp</span></button>
        <button type="button" class="omni-sticky-btn" data-sticky-shape="capsule" title="Pill Capsule">${SVGS.shapeCapsule}<span>Pill</span></button>
      </div>

      <div class="omni-sticky-divider" id="sticky-div-1"></div>

      <!-- 2. Color Swatches + Custom Color Picker -->
      <div id="sticky-colors-section" style="display:inline-flex;align-items:center;gap:5px;">
        ${swatchesHtml}
        <label class="omni-sticky-btn" title="Pick Custom Sticky Note Color" style="padding:0 6px;position:relative;overflow:hidden;">
          ${SVGS.palette}
          <input id="input-sticky-custom-color" type="color" value="#fef08a" style="position:absolute;inset:0;opacity:0;cursor:pointer;" />
        </label>
      </div>

      <div class="omni-sticky-divider" id="sticky-div-2"></div>

      <!-- 3. Subject Header Tag Presets (Math / Physics / Chemistry / Question) -->
      <div id="sticky-badges-section" style="display:inline-flex;align-items:center;gap:4px;">
        ${badgesHtml}
      </div>

      <div class="omni-sticky-divider" id="sticky-div-3"></div>

      <!-- 4. STEM Content Quick-Inserters & Container Controls -->
      <div id="sticky-stem-actions" style="display:inline-flex;align-items:center;gap:5px;">
        <button type="button" id="btn-sticky-edit-text" class="omni-sticky-btn" title="Edit Sticky Note Header / Question Text (Double-Click Note)">
          ${SVGS.text}<span>Edit Text</span>
        </button>
        <button type="button" id="btn-sticky-add-math" class="omni-sticky-btn" title="Insert Vector Math Equation Inside This Sticky Note">
          ${SVGS.math}<span>+ Math</span>
        </button>
        <button type="button" id="btn-sticky-add-chem" class="omni-sticky-btn" title="Insert Chemical Equation or Structure Inside This Sticky Note">
          ${SVGS.chem}<span>+ Chem</span>
        </button>
        <button type="button" id="btn-sticky-fit-items" class="omni-sticky-btn" title="Auto-Resize Sticky Note to Fit All Pinned Math, Chemistry &amp; Physics Items">
          ${SVGS.fit}<span>Fit Items</span>
        </button>
        <span id="badge-sticky-pinned-count" style="font-size:10.5px;font-weight:700;color:#38bdf8;padding:0 4px;"></span>
      </div>
    `;

    document.body.appendChild(bar);
    this.floatingBarEl = bar;

    bar.querySelectorAll('[data-sticky-shape]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shape = btn.getAttribute('data-sticky-shape');
        this.updateActiveStickyMeta({ shape });
      });
    });

    bar.querySelectorAll('[data-sticky-swatch]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const swId = btn.getAttribute('data-sticky-swatch');
        const sw = STICKY_SWATCHES.find((s) => s.id === swId);
        if (sw) {
          this.updateActiveStickyMeta({
            fillColor: sw.fill,
            strokeColor: sw.stroke,
            textColor: sw.text,
            accentColor: sw.accent
          });
        }
      });
    });

    const customColInput = document.getElementById('input-sticky-custom-color');
    customColInput?.addEventListener('input', (e) => {
      const picked = e.target.value;
      const dark = isDarkHex(picked);
      this.updateActiveStickyMeta({
        fillColor: picked,
        strokeColor: darkenOrLightenHex(picked, dark ? 40 : -38),
        textColor: dark ? '#f8fafc' : '#0f172a',
        accentColor: darkenOrLightenHex(picked, dark ? 55 : -28)
      });
    });

    bar.querySelectorAll('[data-sticky-badge]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const badgeTag = btn.getAttribute('data-sticky-badge');
        this.updateActiveStickyMeta({
          badgeTag,
          shape:
            badgeTag !== 'none' &&
            this.canvas.getActiveObject()?.stickyMeta?.shape === 'note'
              ? 'banner'
              : this.canvas.getActiveObject()?.stickyMeta?.shape || 'banner'
        });
      });
    });

    document.getElementById('btn-sticky-edit-text')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (active && isStickyNoteObject(active)) {
        this.openInlineStickyTextEditor(active);
      }
    });

    document.getElementById('btn-sticky-add-math')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (!active || !isStickyNoteObject(active)) return;
      this.pendingTargetStickyForPlugin = active;
      const mathPlugin = this.app.features?.get('latex-math-and-fonts');
      if (mathPlugin && typeof mathPlugin.openMathModal === 'function') {
        mathPlugin.openMathModal(null);
      }
    });

    document.getElementById('btn-sticky-add-chem')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (!active || !isStickyNoteObject(active)) return;
      this.pendingTargetStickyForPlugin = active;
      const chemPlugin = this.app.features?.get('chemical-equations');
      if (chemPlugin && typeof chemPlugin.openChemModal === 'function') {
        chemPlugin.openChemModal(null);
      }
    });

    document.getElementById('btn-sticky-fit-items')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (active && isStickyNoteObject(active)) {
        this.fitStickyNoteToPinnedChildren(active);
      }
    });
  }

  spawnStickyNoteOnBoard(customMeta = {}) {
    this.closeInlineStickyTextEditor(true);

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const centerWorldX = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const centerWorldY = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    const defaultW = customMeta.width || 340;
    const defaultH = customMeta.height || 230;

    const stickyGroup = buildStickyNoteGroup({
      left: centerWorldX - Math.round(defaultW / 2),
      top: centerWorldY - Math.round(defaultH / 2),
      width: defaultW,
      height: defaultH,
      shape: customMeta.shape || 'note',
      badgeTag: customMeta.badgeTag || 'none',
      text: customMeta.text || 'Double-click to type question...\nDrop Math, Chem or Physics diagrams here!',
      ...customMeta
    });

    this.canvas.add(stickyGroup);
    this.pinOverlappingObjectsToSticky(stickyGroup);
    this.ensureStickyZOrderBehindChildren(stickyGroup);

    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.setActiveObject(stickyGroup);
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(stickyGroup);
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState('sticky:spawned');
    this.boardManager.scheduleThumbnailUpdate();
    this.syncFloatingBarPosition();

    if (this.onToast) {
      this.onToast(
        'Spawned Extendable Sticky Note — Drag handles to resize, or place Math/Chem/Physics items on it!'
      );
    }
    return stickyGroup;
  }

  /**
   * Returns all objects currently pinned to `stickyObj` (or lying inside its bounds)
   */
  getPinnedChildrenForSticky(stickyObj) {
    if (!stickyObj || !isStickyNoteObject(stickyObj)) return [];
    const stickyId = stickyObj.stickyMeta?.stickyId || stickyObj.omniId;
    return this.canvas.getObjects().filter((obj) => {
      if (
        !obj ||
        obj === stickyObj ||
        obj.disappearingInk ||
        isStickyNoteObject(obj) ||
        obj.omniType === 'pdf-slide' ||
        obj.omniType === 'web-embed' ||
        obj.omniType === 'local-video' ||
        obj.omniType === 'live-camera'
      ) {
        return false;
      }
      return obj.attachedStickyId === stickyId;
    });
  }

  /**
   * Automatically links any unlocked object whose center is inside `stickyObj`'s bounding box
   */
  pinOverlappingObjectsToSticky(stickyObj) {
    if (!stickyObj || !isStickyNoteObject(stickyObj)) return [];
    const stickyId = stickyObj.stickyMeta?.stickyId || stickyObj.omniId;
    stickyObj.setCoords();
    const sBr = stickyObj.getBoundingRect(false, true);

    const pinned = [];
    this.canvas.getObjects().forEach((obj) => {
      if (
        !obj ||
        obj === stickyObj ||
        !obj.visible ||
        obj.disappearingInk ||
        obj.omniLocked ||
        isStickyNoteObject(obj) ||
        obj.omniType === 'pdf-slide' ||
        obj.omniType === 'web-embed' ||
        obj.omniType === 'local-video' ||
        obj.omniType === 'live-camera'
      ) {
        return;
      }
      obj.setCoords();
      const oBr = obj.getBoundingRect(false, true);
      const cx = oBr.left + oBr.width / 2;
      const cy = oBr.top + oBr.height / 2;

      const isInside =
        cx >= sBr.left &&
        cx <= sBr.left + sBr.width &&
        cy >= sBr.top &&
        cy <= sBr.top + sBr.height;

      if (isInside) {
        obj.set('attachedStickyId', stickyId);
        pinned.push(obj);
      } else if (obj.attachedStickyId === stickyId) {
        obj.set('attachedStickyId', null);
      }
    });

    this.ensureStickyZOrderBehindChildren(stickyObj);
    return pinned;
  }

  /**
   * Ensures the Sticky Note stays underneath its pinned Math, Chemistry, and Physics items
   * so equations and diagrams are never hidden behind the sticky note background!
   */
  ensureStickyZOrderBehindChildren(stickyObj) {
    if (!stickyObj || !isStickyNoteObject(stickyObj)) return;
    const children = this.getPinnedChildrenForSticky(stickyObj);
    if (children.length === 0) return;

    const all = this.canvas.getObjects();
    const stickyIdx = all.indexOf(stickyObj);
    const minChildIdx = Math.min(...children.map((c) => all.indexOf(c)).filter((idx) => idx >= 0));

    if (stickyIdx > minChildIdx && minChildIdx >= 0) {
      this.canvas.moveTo(stickyObj, minChildIdx);
    }
  }

  /**
   * Re-bakes a Sticky Note when resized or styled so its borders, folded flap, header banner,
   * and text never stretch or distort!
   */
  rebuildStickyNoteInPlace(stickyObj, metaPatch = {}) {
    if (!stickyObj || !isStickyNoteObject(stickyObj)) return stickyObj;

    const scaleX = stickyObj.scaleX || 1;
    const scaleY = stickyObj.scaleY || 1;
    const baseW = stickyObj.stickyMeta?.width || stickyObj.width || 320;
    const baseH = stickyObj.stickyMeta?.height || stickyObj.height || 220;

    const nextWidth =
      metaPatch.width !== undefined
        ? metaPatch.width
        : Math.max(160, Math.round(baseW * scaleX));
    const nextHeight =
      metaPatch.height !== undefined
        ? metaPatch.height
        : Math.max(110, Math.round(baseH * scaleY));

    const nextMeta = {
      ...stickyObj.stickyMeta,
      ...metaPatch,
      left: stickyObj.left,
      top: stickyObj.top,
      width: nextWidth,
      height: nextHeight
    };

    const rebuilt = buildStickyNoteGroup(nextMeta);
    rebuilt.set({
      omniId: stickyObj.omniId,
      omniLocked: stickyObj.omniLocked,
      infiniteCloner: stickyObj.infiniteCloner,
      angle: stickyObj.angle || 0
    });
    applyObjectInteractionState(rebuilt);

    const idx = this.canvas.getObjects().indexOf(stickyObj);
    this.canvas.remove(stickyObj);
    if (idx >= 0) {
      this.canvas.insertAt(rebuilt, idx, false);
    } else {
      this.canvas.add(rebuilt);
    }

    this.pinOverlappingObjectsToSticky(rebuilt);
    this.canvas.setActiveObject(rebuilt);
    this.canvas.requestRenderAll();
    return rebuilt;
  }

  updateActiveStickyMeta(metaPatch = {}) {
    const active = this.canvas.getActiveObject();
    if (!active || !isStickyNoteObject(active)) return;
    this.rebuildStickyNoteInPlace(active, metaPatch);
    historyManager.saveState('sticky:styled');
    this.boardManager.scheduleThumbnailUpdate();
    this.syncFloatingBarPosition();
  }

  /**
   * Expands or shrinks the Sticky Note to snugly frame all pinned Math, Chemistry & Physics objects
   */
  fitStickyNoteToPinnedChildren(stickyObj) {
    if (!stickyObj || !isStickyNoteObject(stickyObj)) return;
    this.pinOverlappingObjectsToSticky(stickyObj);
    const children = this.getPinnedChildrenForSticky(stickyObj);
    if (children.length === 0) {
      if (this.onToast) {
        this.onToast('Place Math, Chemistry, or Physics items on the Sticky Note first to fit them');
      }
      return;
    }

    stickyObj.setCoords();
    const sBr = stickyObj.getBoundingRect(false, true);
    let minX = sBr.left;
    let minY = sBr.top;
    let maxX = sBr.left + 220;
    let maxY = sBr.top + 140;

    children.forEach((ch) => {
      ch.setCoords();
      const br = ch.getBoundingRect(false, true);
      minX = Math.min(minX, br.left - 24);
      minY = Math.min(minY, br.top - 48);
      maxX = Math.max(maxX, br.left + br.width + 24);
      maxY = Math.max(maxY, br.top + br.height + 24);
    });

    stickyObj.set({ left: Math.round(minX), top: Math.round(minY), scaleX: 1, scaleY: 1 });
    this.rebuildStickyNoteInPlace(stickyObj, {
      width: Math.max(220, Math.round(maxX - minX)),
      height: Math.max(150, Math.round(maxY - minY))
    });
    historyManager.saveState('sticky:fitted');
    this.boardManager.scheduleThumbnailUpdate();
    this.syncFloatingBarPosition();
  }

  openInlineStickyTextEditor(stickyObj) {
    this.closeInlineStickyTextEditor(true);
    if (!stickyObj || !isStickyNoteObject(stickyObj) || stickyObj.omniLocked) return;

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();

    const meta = stickyObj.stickyMeta || {};
    const topPad = meta.badgeTag && meta.badgeTag !== 'none' ? 38 : meta.shape === 'banner' ? 38 : 14;
    const worldLeft = (stickyObj.left || 0) + 12;
    const worldTop = (stickyObj.top || 0) + topPad;
    const worldW = Math.max(140, (meta.width || 320) - 24);
    const worldH = Math.max(70, (meta.height || 220) - topPad - 14);

    const screenLeft = rect.left + (worldLeft * zoom + vpt[4]);
    const screenTop = rect.top + (worldTop * zoom + vpt[5]);
    const screenW = Math.max(160, Math.round(worldW * zoom));
    const screenH = Math.max(80, Math.round(worldH * zoom));

    const ta = document.createElement('textarea');
    ta.className = 'omni-sticky-inline-textarea';
    ta.value = meta.text || '';
    ta.placeholder = 'Type Math, Physics, or Chemistry question prompt here...';

    Object.assign(ta.style, {
      left: `${Math.round(screenLeft)}px`,
      top: `${Math.round(screenTop)}px`,
      width: `${screenW}px`,
      height: `${screenH}px`,
      fontSize: `${Math.max(13, Math.round((meta.fontSize || 18) * zoom))}px`,
      background: meta.fillColor || '#fef08a',
      color: meta.textColor || '#1e293b',
      borderColor: meta.strokeColor || '#eab308'
    });

    this.activeInlineEditorEl = ta;
    this.activeInlineSticky = stickyObj;

    ta.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        this.closeInlineStickyTextEditor(true);
      }
    });

    ta.addEventListener('blur', () => {
      this.closeInlineStickyTextEditor(true);
    });

    document.body.appendChild(ta);
    setTimeout(() => {
      ta.focus();
      ta.select();
    }, 15);
  }

  closeInlineStickyTextEditor(commit = true) {
    if (!this.activeInlineEditorEl) return;
    const ta = this.activeInlineEditorEl;
    const targetSticky = this.activeInlineSticky;
    this.activeInlineEditorEl = null;
    this.activeInlineSticky = null;

    const newText = ta.value;
    ta.remove();

    if (
      commit &&
      targetSticky &&
      isStickyNoteObject(targetSticky) &&
      this.canvas.getObjects().includes(targetSticky)
    ) {
      if ((targetSticky.stickyMeta?.text || '') !== newText) {
        this.rebuildStickyNoteInPlace(targetSticky, { text: newText });
        historyManager.saveState('sticky:text-edited');
        this.boardManager.scheduleThumbnailUpdate();
        this.syncFloatingBarPosition();
      }
    }
  }

  syncFloatingBarPosition() {
    if (!this.floatingBarEl) return;
    const state = store.getState();
    const active = this.canvas.getActiveObject();

    if (!active || state.presentationMode || !isStickyNoteObject(active)) {
      this.floatingBarEl.classList.add('hidden');
      return;
    }

    const meta = active.stickyMeta || {};
    this.floatingBarEl.querySelectorAll('[data-sticky-shape]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-sticky-shape') === (meta.shape || 'note'));
    });
    this.floatingBarEl.querySelectorAll('[data-sticky-swatch]').forEach((b) => {
      const sw = STICKY_SWATCHES.find((s) => s.id === b.getAttribute('data-sticky-swatch'));
      b.classList.toggle(
        'active',
        Boolean(sw && sw.fill.toLowerCase() === String(meta.fillColor || '').toLowerCase())
      );
    });
    this.floatingBarEl.querySelectorAll('[data-sticky-badge]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-sticky-badge') === (meta.badgeTag || 'none'));
    });

    const pinnedCount = this.getPinnedChildrenForSticky(active).length;
    const countBadge = document.getElementById('badge-sticky-pinned-count');
    if (countBadge) {
      countBadge.textContent = pinnedCount > 0 ? `${pinnedCount} pinned` : '';
    }

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();

    active.setCoords();
    const br = active.getBoundingRect(false, true);
    const centerScreenX = rect.left + ((br.left + br.width / 2) * zoom + vpt[4]);
    const topScreenY = rect.top + (br.top * zoom + vpt[5]);

    this.floatingBarEl.classList.remove('hidden');
    const barW = this.floatingBarEl.offsetWidth || 680;
    const barH = this.floatingBarEl.offsetHeight || 42;

    const left = Math.max(10, Math.min(window.innerWidth - barW - 10, centerScreenX - barW / 2));
    const top = Math.max(54, topScreenY - barH - 14);

    this.floatingBarEl.style.left = `${Math.round(left)}px`;
    this.floatingBarEl.style.top = `${Math.round(top)}px`;
  }

  bindStickyContainerAndCanvasEvents() {
    this.canvas.on('selection:created', () => this.syncFloatingBarPosition());
    this.canvas.on('selection:updated', () => this.syncFloatingBarPosition());
    this.canvas.on('selection:cleared', () => {
      this.closeInlineStickyTextEditor(true);
      this.syncFloatingBarPosition();
    });

    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (target && isStickyNoteObject(target) && !target.omniLocked) {
        this.openInlineStickyTextEditor(target);
      }
    });

    // Record starting position of Sticky Note before dragging so pinned children move 1:1
    this.canvas.on('mouse:down', (opt) => {
      const target = opt.target;
      if (target && isStickyNoteObject(target) && !target.omniLocked) {
        this.pinOverlappingObjectsToSticky(target);
        this.stickyMoveStartPos = {
          sticky: target,
          left: target.left || 0,
          top: target.top || 0
        };
      } else {
        this.stickyMoveStartPos = null;
      }
    });

    // Move all pinned Math, Chemistry & Physics objects in real time with the Sticky Note!
    this.canvas.on('object:moving', (opt) => {
      const target = opt.target;
      if (!target) return;

      if (isStickyNoteObject(target)) {
        const prevLeft =
          this.stickyMoveStartPos && this.stickyMoveStartPos.sticky === target
            ? this.stickyMoveStartPos.left
            : target.left || 0;
        const prevTop =
          this.stickyMoveStartPos && this.stickyMoveStartPos.sticky === target
            ? this.stickyMoveStartPos.top
            : target.top || 0;

        const dx = (target.left || 0) - prevLeft;
        const dy = (target.top || 0) - prevTop;

        this.stickyMoveStartPos = {
          sticky: target,
          left: target.left || 0,
          top: target.top || 0
        };

        if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) {
          const children = this.getPinnedChildrenForSticky(target);
          children.forEach((ch) => {
            ch.set({
              left: (ch.left || 0) + dx,
              top: (ch.top || 0) + dy
            });
            if (ch.shapeMeta && typeof ch.shapeMeta.x1 === 'number') {
              ch.shapeMeta = {
                ...ch.shapeMeta,
                x1: ch.shapeMeta.x1 + dx,
                y1: ch.shapeMeta.y1 + dy,
                x2: ch.shapeMeta.x2 + dx,
                y2: ch.shapeMeta.y2 + dy,
                cx: typeof ch.shapeMeta.cx === 'number' ? ch.shapeMeta.cx + dx : undefined,
                cy: typeof ch.shapeMeta.cy === 'number' ? ch.shapeMeta.cy + dy : undefined,
                curvePoints: Array.isArray(ch.shapeMeta.curvePoints)
                  ? ch.shapeMeta.curvePoints.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }))
                  : [],
                initLeft: ch.left,
                initTop: ch.top
              };
            }
            if (ch.graphMeta && typeof ch.graphMeta.ox === 'number') {
              ch.graphMeta = {
                ...ch.graphMeta,
                ox: ch.graphMeta.ox + dx,
                oy: ch.graphMeta.oy + dy,
                initLeft: ch.left,
                initTop: ch.top
              };
            }
            ch.setCoords();
          });
        }
        this.syncFloatingBarPosition();
      }
    });

    // When a Sticky Note is resized via handles, re-bake its exact width/height so it never stretches!
    // When any Math/Chem/Physics object is moved onto or off a Sticky Note, update its pinning automatically!
    this.canvas.on('object:modified', (opt) => {
      const target = opt.target;
      if (!target) return;

      if (isStickyNoteObject(target)) {
        const sx = target.scaleX || 1;
        const sy = target.scaleY || 1;
        if (Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01) {
          this.rebuildStickyNoteInPlace(target);
        } else {
          this.pinOverlappingObjectsToSticky(target);
        }
        this.syncFloatingBarPosition();
        return;
      }

      // Check if the modified object was dropped onto (or dragged out of) any Sticky Note on the board
      const stickies = this.canvas.getObjects().filter(isStickyNoteObject);
      stickies.forEach((st) => this.pinOverlappingObjectsToSticky(st));
      this.syncFloatingBarPosition();
    });

    // When a new Math Equation, Chemical Equation, Shape, or Ink Stroke is added to the board:
    //  - If spawned from a Sticky Note's "+ Math" or "+ Chem" button, center it inside that Sticky Note
    //    and auto-expand the Sticky Note if the equation is larger!
    //  - Otherwise, if drawn/placed inside any Sticky Note, pin it automatically!
    this.canvas.on('object:added', (opt) => {
      const added = opt.target;
      if (!added || isStickyNoteObject(added) || added.disappearingInk) return;

      if (
        this.pendingTargetStickyForPlugin &&
        this.canvas.getObjects().includes(this.pendingTargetStickyForPlugin) &&
        (added.omniType === 'latex-math' ||
          added.omniType === 'chemical-equation' ||
          added.omniType === 'skeletal-structure' ||
          added.omniType === 'organic-ring-structure')
      ) {
        const targetSticky = this.pendingTargetStickyForPlugin;
        this.pendingTargetStickyForPlugin = null;

        targetSticky.setCoords();
        added.setCoords();
        const sBr = targetSticky.getBoundingRect(false, true);
        const aBr = added.getBoundingRect(false, true);

        const targetLeft = Math.round(sBr.left + (sBr.width - aBr.width) / 2);
        const targetTop = Math.round(sBr.top + Math.max(54, (sBr.height - aBr.height) / 2));

        added.set({
          left: targetLeft,
          top: targetTop,
          attachedStickyId: targetSticky.stickyMeta?.stickyId || targetSticky.omniId
        });
        added.setCoords();

        // Auto-expand the Sticky Note if the newly inserted equation is wider or taller than the note
        const neededW = Math.max(sBr.width, Math.round(aBr.width + 44));
        const neededH = Math.max(sBr.height, Math.round(aBr.height + 84));
        if (neededW > sBr.width || neededH > sBr.height) {
          this.rebuildStickyNoteInPlace(targetSticky, {
            width: neededW,
            height: neededH
          });
        } else {
          this.ensureStickyZOrderBehindChildren(targetSticky);
        }
        return;
      }

      const stickies = this.canvas.getObjects().filter(isStickyNoteObject);
      stickies.forEach((st) => this.pinOverlappingObjectsToSticky(st));
    });

    this.canvas.on('after:render', () => {
      this.syncFloatingBarPosition();
    });
  }
}

export function initStickyNotesAndTextbar(omniApp) {
  return new StickyNotesAndTextbarFeature(omniApp);
}

export default initStickyNotesAndTextbar;