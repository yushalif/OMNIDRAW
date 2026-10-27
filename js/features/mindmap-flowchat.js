/**
 * OmniBoard PWA — Section O Feature Plugin:
 * Interactive Mind Map & Flowchart Builder (js/features/mindmap-flowchart.js)
 *
 * Capabilities:
 *  - 4 One-Click Visual Templates (matching Miro Mind Map reference):
 *      1. Horizontal Curved Mind Map
 *      2. Top-Down Hierarchy Tree
 *      3. Orthogonal Bracket Flowchart
 *      4. Radial Colorful Concept Map
 *  - Interactive On-Canvas "+" Quick-Branch Handles on any selected Mind Map Node
 *    (Click "+ Right / Bottom / Left / Top" or press Tab for Child Node, Enter for Sibling Node)
 *  - Double-Click any node to edit its text inline (auto-resizes node width/height)
 *  - Live Attached Connectors (Curved Bezier or Orthogonal Elbow) that automatically update
 *    in real time as nodes are dragged around the board
 */
import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

export const MINDMAP_COLORS = [
  { id: 'violet', fill: '#8b5cf6', stroke: '#6d28d9', text: '#ffffff', lightFill: '#ede9fe', lightText: '#4c1d95' },
  { id: 'blue', fill: '#3b82f6', stroke: '#1d4ed8', text: '#ffffff', lightFill: '#dbeafe', lightText: '#1e3a8a' },
  { id: 'emerald', fill: '#10b981', stroke: '#047857', text: '#ffffff', lightFill: '#d1fae5', lightText: '#064e3b' },
  { id: 'amber', fill: '#f59e0b', stroke: '#b45309', text: '#ffffff', lightFill: '#fef3c7', lightText: '#78350f' },
  { id: 'rose', fill: '#f43f5e', stroke: '#be123c', text: '#ffffff', lightFill: '#ffe4e6', lightText: '#881337' },
  { id: 'cyan', fill: '#06b6d4', stroke: '#0e7490', text: '#ffffff', lightFill: '#cffafe', lightText: '#164e63' }
];

export function isMindmapNode(obj) {
  if (!obj) return false;
  return obj.omniType === 'mindmap-node' || Boolean(obj.mindmapMeta);
}

export function isMindmapEdge(obj) {
  if (!obj) return false;
  return obj.omniType === 'mindmap-edge' || Boolean(obj.mindmapEdgeMeta);
}

function ensureMindmapPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('mindmapMeta')) {
    CUSTOM_FABRIC_PROPS.push('mindmapMeta');
  }
  if (!CUSTOM_FABRIC_PROPS.includes('mindmapEdgeMeta')) {
    CUSTOM_FABRIC_PROPS.push('mindmapEdgeMeta');
  }
}

function injectMindmapStyles() {
  if (document.getElementById('omniboard-section-o-styles')) return;
  const style = document.createElement('style');
  style.id = 'omniboard-section-o-styles';
  style.textContent = `
    .mindmap-floating-bar {
      position: absolute;
      bottom: calc(100% + 10px);
      left: 50%;
      transform: translateX(-50%);
      width: max-content;
      max-width: min(95vw, 1080px);
      background: var(--bg-panel);
      border: 1px solid var(--border-subtle);
      border-radius: 22px;
      padding: 8px 14px;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      box-shadow: 0 16px 38px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(14px);
      z-index: 608;
    }
    .bottom-dock-container.dock-vertical .mindmap-floating-bar {
      bottom: auto;
      left: calc(100% + 10px);
      top: 50%;
      transform: translateY(-50%);
      flex-direction: column;
    }
    .mm-color-dot-btn {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.25);
      cursor: pointer;
      transition: transform 0.12s ease, border-color 0.12s ease;
    }
    .mm-color-dot-btn:hover {
      transform: scale(1.14);
    }
    .mm-color-dot-btn.active {
      border-color: #ffffff;
      box-shadow: 0 0 0 2px var(--accent-blue);
      transform: scale(1.15);
    }
    /* On-Canvas "+" Quick-Branch Handles around Selected Mind Map Node */
    .mm-branch-handles-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 410;
      overflow: hidden;
    }
    .mm-branch-plus-btn {
      position: absolute;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #2563eb;
      color: #ffffff;
      border: 2px solid #ffffff;
      font-size: 14px;
      font-weight: 800;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      pointer-events: auto;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.38);
      transform: translate(-50%, -50%);
      transition: transform 0.12s ease, background 0.12s ease;
    }
    .mm-branch-plus-btn:hover {
      background: #0ea5e9;
      transform: translate(-50%, -50%) scale(1.18);
    }
    .mm-inline-node-input {
      position: absolute;
      z-index: 880;
      background: rgba(15, 23, 42, 0.94);
      color: #f8fafc;
      border: 2px solid #38bdf8;
      border-radius: 10px;
      padding: 6px 10px;
      font-family: var(--font-sans);
      font-weight: 700;
      text-align: center;
      outline: none;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
      user-select: text;
      -webkit-user-select: text;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Builds a single Mind Map / Flowchart Node Group (Background Pill/Rect/Diamond + Label)
 */
export function buildMindmapNodeGroup(rawMeta = {}) {
  const { fabric } = window;
  const nodeId = rawMeta.nodeId || generateOmniId('mm_node');
  const text = typeof rawMeta.text === 'string' && rawMeta.text.trim() ? rawMeta.text : 'Concept Node';
  const level = Number(rawMeta.level) || 0;
  const nodeShape = rawMeta.nodeShape || (level === 0 ? 'pill' : 'rounded'); // 'pill' | 'rounded' | 'diamond'
  const paletteId = rawMeta.paletteId || 'violet';
  const palette = MINDMAP_COLORS.find((c) => c.id === paletteId) || MINDMAP_COLORS[0];

  const isRoot = level === 0;
  const fillStyle = isRoot ? palette.fill : palette.lightFill;
  const textColor = isRoot ? palette.text : palette.lightText;
  const strokeColor = palette.stroke;
  const fontSize = isRoot ? 16 : 14;

  const labelObj = new fabric.Text(text, {
    fontFamily: 'Inter, sans-serif',
    fontSize,
    fontWeight: isRoot ? '800' : '700',
    fill: textColor,
    textAlign: 'center',
    originX: 'center',
    originY: 'center'
  });

  const padX = nodeShape === 'diamond' ? 46 : isRoot ? 36 : 26;
  const padY = nodeShape === 'diamond' ? 28 : isRoot ? 20 : 14;
  const width = Math.max(isRoot ? 148 : 118, Math.ceil((labelObj.width || 90) + padX * 2));
  const height = Math.max(isRoot ? 52 : 40, Math.ceil((labelObj.height || 20) + padY * 2));

  let bgShape;
  if (nodeShape === 'diamond') {
    const hw = width / 2;
    const hh = height / 2;
    bgShape = new fabric.Polygon(
      [
        { x: 0, y: -hh },
        { x: hw, y: 0 },
        { x: 0, y: hh },
        { x: -hw, y: 0 }
      ],
      {
        fill: fillStyle,
        stroke: strokeColor,
        strokeWidth: 2.2,
        originX: 'center',
        originY: 'center',
        strokeUniform: true
      }
    );
  } else {
    const rx = nodeShape === 'pill' ? height / 2 : 10;
    bgShape = new fabric.Rect({
      width,
      height,
      rx,
      ry: rx,
      fill: fillStyle,
      stroke: strokeColor,
      strokeWidth: isRoot ? 2.6 : 2,
      originX: 'center',
      originY: 'center',
      strokeUniform: true
    });
  }

  const group = new fabric.Group([bgShape, labelObj], {
    left: Number(rawMeta.left) || 400,
    top: Number(rawMeta.top) || 300,
    subTargetCheck: false,
    lockRotation: true
  });

  const mindmapMeta = {
    nodeId,
    parentId: rawMeta.parentId || null,
    text,
    level,
    nodeShape,
    paletteId,
    connectorStyle: rawMeta.connectorStyle || 'curved', // 'curved' | 'orthogonal'
    layoutDir: rawMeta.layoutDir || 'right', // 'right' | 'left' | 'down' | 'up'
    width,
    height
  };

  stampOmniMetadata(group, {
    omniId: nodeId,
    omniType: 'mindmap-node',
    autoContrast: false,
    fixedStrokeWidth: true,
    baseStrokeColor: strokeColor,
    baseFillColor: fillStyle
  });
  group.set('mindmapMeta', mindmapMeta);
  applyObjectInteractionState(group);

  return group;
}

/**
 * Computes the SVG path connecting two Mind Map nodes (`fromNode` -> `toNode`)
 * using either smooth cubic Bezier curves ('curved') or clean right-angle brackets ('orthogonal').
 */
export function computeConnectorPathBetweenNodes(fromNode, toNode, style = 'curved') {
  fromNode.setCoords();
  toNode.setCoords();

  const fW = (fromNode.width || 130) * (fromNode.scaleX || 1);
  const fH = (fromNode.height || 44) * (fromNode.scaleY || 1);
  const tW = (toNode.width || 120) * (toNode.scaleX || 1);
  const tH = (toNode.height || 40) * (toNode.scaleY || 1);

  const fCx = (fromNode.left || 0) + fW / 2;
  const fCy = (fromNode.top || 0) + fH / 2;
  const tCx = (toNode.left || 0) + tW / 2;
  const tCy = (toNode.top || 0) + tH / 2;

  const dx = tCx - fCx;
  const dy = tCy - fCy;

  let x1 = fCx;
  let y1 = fCy;
  let x2 = tCx;
  let y2 = tCy;
  const isVerticalFlow =
    toNode.mindmapMeta?.layoutDir === 'down' ||
    toNode.mindmapMeta?.layoutDir === 'up' ||
    Math.abs(dy) > Math.abs(dx) * 1.35;

  if (isVerticalFlow) {
    if (dy >= 0) {
      y1 = (fromNode.top || 0) + fH;
      y2 = toNode.top || 0;
    } else {
      y1 = fromNode.top || 0;
      y2 = (toNode.top || 0) + tH;
    }
  } else if (dx >= 0) {
    x1 = (fromNode.left || 0) + fW;
    x2 = toNode.left || 0;
  } else {
    x1 = fromNode.left || 0;
    x2 = (toNode.left || 0) + tW;
  }

  if (style === 'orthogonal') {
    if (isVerticalFlow) {
      const midY = (y1 + y2) / 2;
      return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x1.toFixed(1)} ${midY.toFixed(1)} L ${x2.toFixed(1)} ${midY.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
    const midX = (x1 + x2) / 2;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${midX.toFixed(1)} ${y1.toFixed(1)} L ${midX.toFixed(1)} ${y2.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  // Default: Smooth Miro-style S-curve Bezier
  if (isVerticalFlow) {
    const cDy = (y2 - y1) * 0.52;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + cDy).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - cDy).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  const cDx = (x2 - x1) * 0.52;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + cDx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - cDx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function buildMindmapConnectorEdge(fromNode, toNode, connectorStyle = 'curved') {
  const { fabric } = window;
  const paletteId = toNode.mindmapMeta?.paletteId || fromNode.mindmapMeta?.paletteId || 'violet';
  const palette = MINDMAP_COLORS.find((c) => c.id === paletteId) || MINDMAP_COLORS[0];
  const svgStr = computeConnectorPathBetweenNodes(fromNode, toNode, connectorStyle);

  const edgePath = new fabric.Path(svgStr, {
    fill: 'transparent',
    stroke: palette.fill,
    strokeWidth: 2.8,
    strokeLineCap: 'round',
    strokeLineJoin: 'round',
    selectable: false,
    evented: false,
    perPixelTargetFind: false
  });

  if (edgePath.pathOffset) {
    edgePath.setPositionByOrigin(
      new fabric.Point(edgePath.pathOffset.x, edgePath.pathOffset.y),
      'center',
      'center'
    );
    edgePath.setCoords();
  }

  const edgeMeta = {
    edgeId: generateOmniId('mm_edge'),
    fromNodeId: fromNode.omniId || fromNode.mindmapMeta?.nodeId,
    toNodeId: toNode.omniId || toNode.mindmapMeta?.nodeId,
    connectorStyle,
    strokeColor: palette.fill
  };

  stampOmniMetadata(edgePath, {
    omniId: edgeMeta.edgeId,
    omniType: 'mindmap-edge',
    autoContrast: false,
    fixedStrokeWidth: true,
    baseStrokeColor: palette.fill
  });
  edgePath.set({
    mindmapEdgeMeta: edgeMeta,
    selectable: false,
    evented: false,
    hasControls: false,
    hasBorders: false
  });

  return edgePath;
}

export class MindmapFlowchartFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.activeConnectorStyle = 'curved'; // 'curved' | 'orthogonal'
    this.activeNodeShape = 'rounded'; // 'pill' | 'rounded' | 'diamond'
    this.activePaletteId = 'violet';
    this.activeInlineEditorEl = null;

    ensureMindmapPropsRegistered();
    injectMindmapStyles();
    this.injectMoreTrayAndFloatingBar();
    this.createOnCanvasBranchHandlesLayer();
    this.bindCanvasAndKeyboardEvents();
  }

  injectMoreTrayAndFloatingBar() {
    // 1. Add Mind Map / Flowchart item into the "+ More Tools" tray (or dock if tray isn't present)
    const moreTray = document.getElementById('omni-more-tools-tray');
    const mindmapSvg = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="9" width="6" height="6" rx="1.5"/><rect x="16" y="3" width="6" height="5" rx="1.5"/><rect x="16" y="16" width="6" height="5" rx="1.5"/><path d="M8 12h4"/><path d="M12 5.5v13"/><path d="M12 5.5h4"/><path d="M12 18.5h4"/></svg>`;

    if (moreTray && !document.getElementById('btn-more-mindmap')) {
      const trayBtn = document.createElement('button');
      trayBtn.type = 'button';
      trayBtn.id = 'btn-more-mindmap';
      trayBtn.className = 'omni-more-tray-item';
      trayBtn.setAttribute('data-more-tool', 'mindmap');
      trayBtn.innerHTML = `
        <span class="omni-more-item-left">${mindmapSvg}<span>Mind Map / Flowchart</span></span>
        <span class="omni-more-shortcut">K</span>
      `;
      const divider = moreTray.querySelector('.ctx-divider');
      if (divider) {
        moreTray.insertBefore(trayBtn, divider);
      } else {
        moreTray.appendChild(trayBtn);
      }

      trayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        store.setState({ activeTool: 'mindmap' }, 'tool:changed');
        if (this.onToast) {
          this.onToast('🗺 Mind Map & Flowchart Tool (K) — Click board or pick a template below!');
        }
      });
    }

    // 2. Build the Floating Contextual Mind Map & Flowchart Bar
    const dockContainer = document.getElementById('bottom-dock-container');
    if (dockContainer && !document.getElementById('mindmap-options-bar')) {
      const bar = document.createElement('div');
      bar.id = 'mindmap-options-bar';
      bar.className = 'mindmap-floating-bar hidden';

      const colorDotsHtml = MINDMAP_COLORS.map(
        (c, idx) =>
          `<button type="button" class="mm-color-dot-btn ${idx === 0 ? 'active' : ''}" data-mm-color="${c.id}" style="background:${c.fill}" title="${c.id}"></button>`
      ).join('');

      bar.innerHTML = `
        <div class="options-mode-badge">
          <span>${mindmapSvg}</span>
          <span>Mind Map</span>
        </div>

        <!-- 4 One-Click Visual Templates matching Miro Screenshot -->
        <div class="segmented-pill-group" title="Spawn Complete Mind Map or Flowchart Template">
          <button type="button" class="seg-pill-btn" data-mm-template="horizontal-curved">🌿 Curved Map</button>
          <button type="button" class="seg-pill-btn" data-mm-template="top-down">🏛 Top-Down Tree</button>
          <button type="button" class="seg-pill-btn" data-mm-template="orthogonal-bracket">📐 Bracket Flow</button>
          <button type="button" class="seg-pill-btn" data-mm-template="radial-color">🌈 Radial Map</button>
        </div>

        <div class="options-divider"></div>

        <!-- Connector Line Style: Curved vs Orthogonal -->
        <div class="segmented-pill-group" title="Connector Routing Style">
          <button type="button" class="seg-pill-btn active" data-mm-conn="curved">〰 Curved</button>
          <button type="button" class="seg-pill-btn" data-mm-conn="orthogonal">∟ Orthogonal</button>
        </div>

        <!-- Node Shape: Pill vs Rounded Card vs Decision Diamond -->
        <div class="segmented-pill-group" title="Node Shape">
          <button type="button" class="seg-pill-btn" data-mm-shape="pill">⬭ Pill</button>
          <button type="button" class="seg-pill-btn active" data-mm-shape="rounded">▢ Card</button>
          <button type="button" class="seg-pill-btn" data-mm-shape="diamond">◇ Decision</button>
        </div>

        <div class="options-divider"></div>

        <!-- Node Branch Color Swatches -->
        <div class="swatch-list">${colorDotsHtml}</div>

        <div class="options-divider"></div>

        <!-- Quick Branch Actions -->
        <button type="button" id="btn-mm-add-child" class="eraser-mode-btn" title="Add Child Node to Selected Node (Tab)">+ Child (Tab)</button>
        <button type="button" id="btn-mm-add-sibling" class="eraser-mode-btn" title="Add Sibling Node to Selected Node (Enter)">+ Sibling (Enter)</button>
      `;

      dockContainer.insertBefore(bar, dockContainer.firstChild);
      this.optionsBarEl = bar;

      bar.querySelectorAll('[data-mm-template]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tpl = btn.getAttribute('data-mm-template');
          this.spawnMindmapTemplate(tpl);
        });
      });

      bar.querySelectorAll('[data-mm-conn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activeConnectorStyle = btn.getAttribute('data-mm-conn') || 'curved';
          bar.querySelectorAll('[data-mm-conn]').forEach((b) =>
            b.classList.toggle('active', b === btn)
          );
          this.applyConnectorStyleToSelectionOrAll(this.activeConnectorStyle);
        });
      });

      bar.querySelectorAll('[data-mm-shape]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activeNodeShape = btn.getAttribute('data-mm-shape') || 'rounded';
          bar.querySelectorAll('[data-mm-shape]').forEach((b) =>
            b.classList.toggle('active', b === btn)
          );
          this.updateSelectedNodeStyle({ nodeShape: this.activeNodeShape });
        });
      });

      bar.querySelectorAll('[data-mm-color]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activePaletteId = btn.getAttribute('data-mm-color') || 'violet';
          bar.querySelectorAll('[data-mm-color]').forEach((b) =>
            b.classList.toggle('active', b === btn)
          );
          this.updateSelectedNodeStyle({ paletteId: this.activePaletteId });
        });
      });

      document.getElementById('btn-mm-add-child')?.addEventListener('click', () => {
        const active = this.canvas.getActiveObject();
        if (active && isMindmapNode(active)) {
          this.spawnConnectedChildNode(active, active.mindmapMeta?.layoutDir || 'right');
        } else {
          this.spawnMindmapTemplate('horizontal-curved');
        }
      });

      document.getElementById('btn-mm-add-sibling')?.addEventListener('click', () => {
        const active = this.canvas.getActiveObject();
        if (active && isMindmapNode(active)) {
          this.spawnConnectedSiblingNode(active);
        }
      });
    }
  }

  createOnCanvasBranchHandlesLayer() {
    if (document.getElementById('mm-branch-handles-layer')) return;
    const layer = document.createElement('div');
    layer.id = 'mm-branch-handles-layer';
    layer.className = 'mm-branch-handles-layer hidden';

    const directions = [
      { dir: 'right', title: 'Add Branch Right (Tab)' },
      { dir: 'left', title: 'Add Branch Left' },
      { dir: 'down', title: 'Add Branch Below' },
      { dir: 'up', title: 'Add Branch Above' }
    ];

    directions.forEach(({ dir, title }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mm-branch-plus-btn';
      btn.dataset.branchDir = dir;
      btn.title = title;
      btn.textContent = '+';
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const active = this.canvas.getActiveObject();
        if (active && isMindmapNode(active)) {
          this.spawnConnectedChildNode(active, dir);
        }
      });
      layer.appendChild(btn);
    });

    this.workspaceEl.appendChild(layer);
    this.branchHandlesLayerEl = layer;
  }

  syncFloatingBarAndBranchHandles() {
    const state = store.getState();
    const active = this.canvas.getActiveObject();
    const isNodeSelected = Boolean(active && isMindmapNode(active) && !active.omniLocked);
    const showBar =
      (state.activeTool === 'mindmap' || isNodeSelected) && !state.isSpacePanning;

    if (this.optionsBarEl) {
      this.optionsBarEl.classList.toggle('hidden', !showBar);
      if (showBar && state.activeTool === 'mindmap') {
        const stdBar = document.getElementById('tool-options-bar');
        if (stdBar) stdBar.classList.add('hidden');
      }
    }

    if (!this.branchHandlesLayerEl) return;

    if (!isNodeSelected) {
      this.branchHandlesLayerEl.classList.add('hidden');
      return;
    }

    this.branchHandlesLayerEl.classList.remove('hidden');
    active.setCoords();
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const w = (active.width || 130) * (active.scaleX || 1);
    const h = (active.height || 44) * (active.scaleY || 1);
    const left = active.left || 0;
    const top = active.top || 0;

    const toScreen = (wx, wy) => ({
      x: wx * zoom + vpt[4],
      y: wy * zoom + vpt[5]
    });

    const pad = 18 / zoom;
    const positions = {
      right: toScreen(left + w + pad, top + h / 2),
      left: toScreen(left - pad, top + h / 2),
      down: toScreen(left + w / 2, top + h + pad),
      up: toScreen(left + w / 2, top - pad)
    };

    this.branchHandlesLayerEl.querySelectorAll('[data-branch-dir]').forEach((btn) => {
      const dir = btn.dataset.branchDir;
      const pt = positions[dir];
      if (pt) {
        btn.style.left = `${Math.round(pt.x)}px`;
        btn.style.top = `${Math.round(pt.y)}px`;
      }
    });
  }

  /**
   * Spawns one of the 4 complete Mind Map / Flowchart templates shown in the reference screenshot
   */
  spawnMindmapTemplate(templateType = 'horizontal-curved') {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const cx = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const cy = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    const createdNodes = [];
    const createdEdges = [];

    const addNode = (meta) => {
      const n = buildMindmapNodeGroup(meta);
      createdNodes.push(n);
      this.canvas.add(n);
      return n;
    };

    const linkNodes = (parent, child, style) => {
      const edge = buildMindmapConnectorEdge(parent, child, style);
      createdEdges.push(edge);
      this.canvas.add(edge);
      this.canvas.sendToBack(edge);
    };

    if (templateType === 'top-down') {
      const conn = 'curved';
      const root = addNode({
        text: 'Main Topic',
        level: 0,
        left: cx - 75,
        top: cy - 170,
        paletteId: 'violet',
        nodeShape: 'pill',
        connectorStyle: conn,
        layoutDir: 'down'
      });

      const subLabels = ['Branch A', 'Branch B', 'Branch C', 'Branch D'];
      subLabels.forEach((lbl, i) => {
        const bx = cx - 330 + i * 185;
        const bNode = addNode({
          parentId: root.omniId,
          text: lbl,
          level: 1,
          left: bx,
          top: cy - 30,
          paletteId: 'violet',
          nodeShape: 'rounded',
          connectorStyle: conn,
          layoutDir: 'down'
        });
        linkNodes(root, bNode, conn);

        const leaf = addNode({
          parentId: bNode.omniId,
          text: `Detail ${i + 1}.1`,
          level: 2,
          left: bx,
          top: cy + 85,
          paletteId: 'blue',
          nodeShape: 'rounded',
          connectorStyle: conn,
          layoutDir: 'down'
        });
        linkNodes(bNode, leaf, conn);
      });
    } else if (templateType === 'orthogonal-bracket') {
      const conn = 'orthogonal';
      const root = addNode({
        text: 'System Architecture',
        level: 0,
        left: cx - 280,
        top: cy - 25,
        paletteId: 'blue',
        nodeShape: 'rounded',
        connectorStyle: conn,
        layoutDir: 'right'
      });

      const stages = ['1. Input Layer', '2. Processing', '3. Output API'];
      stages.forEach((lbl, i) => {
        const by = cy - 135 + i * 115;
        const bNode = addNode({
          parentId: root.omniId,
          text: lbl,
          level: 1,
          left: cx - 30,
          top: by,
          paletteId: 'blue',
          nodeShape: 'rounded',
          connectorStyle: conn,
          layoutDir: 'right'
        });
        linkNodes(root, bNode, conn);

        const leaf = addNode({
          parentId: bNode.omniId,
          text: `Module ${i + 1}`,
          level: 2,
          left: cx + 175,
          top: by,
          paletteId: 'cyan',
          nodeShape: 'rounded',
          connectorStyle: conn,
          layoutDir: 'right'
        });
        linkNodes(bNode, leaf, conn);
      });
    } else if (templateType === 'radial-color') {
      const conn = 'curved';
      const root = addNode({
        text: 'Central Concept',
        level: 0,
        left: cx - 80,
        top: cy - 26,
        paletteId: 'violet',
        nodeShape: 'pill',
        connectorStyle: conn,
        layoutDir: 'right'
      });

      const rightBranches = [
        { text: 'Key Idea 1', color: 'blue', dy: -105 },
        { text: 'Key Idea 2', color: 'emerald', dy: 0 },
        { text: 'Key Idea 3', color: 'amber', dy: 105 }
      ];
      rightBranches.forEach((b) => {
        const child = addNode({
          parentId: root.omniId,
          text: b.text,
          level: 1,
          left: cx + 165,
          top: cy + b.dy - 20,
          paletteId: b.color,
          nodeShape: 'pill',
          connectorStyle: conn,
          layoutDir: 'right'
        });
        linkNodes(root, child, conn);
      });

      const leftBranches = [
        { text: 'Context A', color: 'rose', dy: -90 },
        { text: 'Context B', color: 'cyan', dy: 0 },
        { text: 'Context C', color: 'violet', dy: 90 }
      ];
      leftBranches.forEach((b) => {
        const child = addNode({
          parentId: root.omniId,
          text: b.text,
          level: 1,
          left: cx - 295,
          top: cy + b.dy - 20,
          paletteId: b.color,
          nodeShape: 'pill',
          connectorStyle: conn,
          layoutDir: 'left'
        });
        linkNodes(root, child, conn);
      });
    } else {
      // Default: Horizontal Curved Mind Map
      const conn = 'curved';
      const root = addNode({
        text: 'Core Topic',
        level: 0,
        left: cx - 260,
        top: cy - 26,
        paletteId: 'violet',
        nodeShape: 'pill',
        connectorStyle: conn,
        layoutDir: 'right'
      });

      const branches = [
        { text: 'Concept 1', color: 'violet', dy: -110 },
        { text: 'Concept 2', color: 'blue', dy: 0 },
        { text: 'Concept 3', color: 'emerald', dy: 110 }
      ];
      branches.forEach((b, idx) => {
        const child = addNode({
          parentId: root.omniId,
          text: b.text,
          level: 1,
          left: cx - 20,
          top: cy + b.dy - 20,
          paletteId: b.color,
          nodeShape: 'rounded',
          connectorStyle: conn,
          layoutDir: 'right'
        });
        linkNodes(root, child, conn);

        const sub = addNode({
          parentId: child.omniId,
          text: `Sub-point ${idx + 1}.1`,
          level: 2,
          left: cx + 180,
          top: cy + b.dy - 20,
          paletteId: b.color,
          nodeShape: 'rounded',
          connectorStyle: conn,
          layoutDir: 'right'
        });
        linkNodes(child, sub, conn);
      });
    }

    if (createdNodes.length > 0) {
      this.canvas.setActiveObject(createdNodes[0]);
    }
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.requestRenderAll();
    this.syncFloatingBarAndBranchHandles();
    historyManager.saveState(`mindmap:template-${templateType}`);
    this.boardManager.scheduleThumbnailUpdate();

    if (this.onToast) {
      this.onToast(
        '🗺 Spawned Interactive Mind Map — Click "+" handles (or press Tab / Enter) to branch, Double-Click any node to edit text!'
      );
    }
  }

  /**
   * Spawns a connected child node from `parentNode` in the specified direction ('right' | 'left' | 'down' | 'up')
   */
  spawnConnectedChildNode(parentNode, direction = 'right') {
    if (!parentNode || !parentNode.mindmapMeta) return null;
    const pMeta = parentNode.mindmapMeta;
    const pId = parentNode.omniId || pMeta.nodeId;

    // Count existing children in this direction so new children fan out neatly without overlapping
    const existingSiblings = this.canvas
      .getObjects()
      .filter(
        (o) =>
          isMindmapNode(o) &&
          o.mindmapMeta?.parentId === pId &&
          (o.mindmapMeta?.layoutDir || 'right') === direction
      );

    const siblingIdx = existingSiblings.length;
    const fanOffset =
      siblingIdx === 0
        ? 0
        : (siblingIdx % 2 === 1 ? 1 : -1) * Math.ceil(siblingIdx / 2) * 70;

    const pLeft = parentNode.left || 0;
    const pTop = parentNode.top || 0;
    const pW = (parentNode.width || 140) * (parentNode.scaleX || 1);
    const pH = (parentNode.height || 46) * (parentNode.scaleY || 1);

    let newLeft = pLeft + pW + 76;
    let newTop = pTop + fanOffset;

    if (direction === 'left') {
      newLeft = pLeft - 190;
      newTop = pTop + fanOffset;
    } else if (direction === 'down') {
      newLeft = pLeft + fanOffset * 1.8;
      newTop = pTop + pH + 68;
    } else if (direction === 'up') {
      newLeft = pLeft + fanOffset * 1.8;
      newTop = pTop - 110;
    }

    const nextPaletteId =
      pMeta.level === 0
        ? MINDMAP_COLORS[siblingIdx % MINDMAP_COLORS.length].id
        : pMeta.paletteId || this.activePaletteId;

    const connStyle = pMeta.connectorStyle || this.activeConnectorStyle || 'curved';

    const childNode = buildMindmapNodeGroup({
      parentId: pId,
      text: `Branch ${siblingIdx + 1}`,
      level: (pMeta.level || 0) + 1,
      left: Math.round(newLeft),
      top: Math.round(newTop),
      paletteId: nextPaletteId,
      nodeShape: this.activeNodeShape || 'rounded',
      connectorStyle: connStyle,
      layoutDir: direction
    });

    const edge = buildMindmapConnectorEdge(parentNode, childNode, connStyle);

    this.canvas.add(edge, childNode);
    this.canvas.sendToBack(edge);
    this.canvas.setActiveObject(childNode);
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(childNode);
    this.syncFloatingBarAndBranchHandles();
    historyManager.saveState('mindmap:child-added');
    this.boardManager.scheduleThumbnailUpdate();

    return childNode;
  }

  spawnConnectedSiblingNode(nodeObj) {
    if (!nodeObj || !nodeObj.mindmapMeta) return null;
    const parentId = nodeObj.mindmapMeta.parentId;
    if (!parentId) {
      return this.spawnConnectedChildNode(nodeObj, nodeObj.mindmapMeta.layoutDir || 'right');
    }
    const parentNode = this.canvas
      .getObjects()
      .find((o) => isMindmapNode(o) && (o.omniId === parentId || o.mindmapMeta?.nodeId === parentId));
    if (parentNode) {
      return this.spawnConnectedChildNode(
        parentNode,
        nodeObj.mindmapMeta.layoutDir || 'right'
      );
    }
    return this.spawnConnectedChildNode(nodeObj, 'right');
  }

  /**
   * Recomputes all live connectors attached to `movedNode` (or all connectors on canvas)
   */
  refreshConnectorsForNode(targetNode = null) {
    const objects = this.canvas.getObjects();
    const nodesById = new Map();
    objects.forEach((o) => {
      if (isMindmapNode(o)) {
        const id = o.omniId || o.mindmapMeta?.nodeId;
        if (id) nodesById.set(id, o);
      }
    });

    const targetId = targetNode ? targetNode.omniId || targetNode.mindmapMeta?.nodeId : null;
    const edgesToUpdate = objects.filter((o) => {
      if (!isMindmapEdge(o) || !o.mindmapEdgeMeta) return false;
      if (!targetId) return true;
      return (
        o.mindmapEdgeMeta.fromNodeId === targetId ||
        o.mindmapEdgeMeta.toNodeId === targetId
      );
    });

    edgesToUpdate.forEach((oldEdge) => {
      const eMeta = oldEdge.mindmapEdgeMeta;
      const fromNode = nodesById.get(eMeta.fromNodeId);
      const toNode = nodesById.get(eMeta.toNodeId);

      if (!fromNode || !toNode) {
        this.canvas.remove(oldEdge);
        return;
      }

      const newEdge = buildMindmapConnectorEdge(
        fromNode,
        toNode,
        eMeta.connectorStyle || this.activeConnectorStyle
      );
      this.canvas.remove(oldEdge);
      this.canvas.add(newEdge);
      this.canvas.sendToBack(newEdge);
    });
  }

  updateSelectedNodeStyle(patch = {}) {
    const active = this.canvas.getActiveObject();
    if (!active || !isMindmapNode(active) || !active.mindmapMeta) return;

    const nextMeta = {
      ...active.mindmapMeta,
      ...patch,
      left: active.left,
      top: active.top
    };

    const rebuilt = buildMindmapNodeGroup(nextMeta);
    rebuilt.set({
      omniId: active.omniId,
      omniLocked: active.omniLocked
    });

    const idx = this.canvas.getObjects().indexOf(active);
    this.canvas.remove(active);
    if (idx >= 0) {
      this.canvas.insertAt(rebuilt, idx, false);
    } else {
      this.canvas.add(rebuilt);
    }
    this.canvas.setActiveObject(rebuilt);
    this.refreshConnectorsForNode(rebuilt);
    this.canvas.requestRenderAll();
    this.syncFloatingBarAndBranchHandles();
    historyManager.saveState('mindmap:node-styled');
    this.boardManager.scheduleThumbnailUpdate();
  }

  applyConnectorStyleToSelectionOrAll(connectorStyle) {
    const objects = this.canvas.getObjects();
    objects.forEach((o) => {
      if (isMindmapNode(o) && o.mindmapMeta) {
        o.mindmapMeta.connectorStyle = connectorStyle;
      }
      if (isMindmapEdge(o) && o.mindmapEdgeMeta) {
        o.mindmapEdgeMeta.connectorStyle = connectorStyle;
      }
    });
    this.refreshConnectorsForNode(null);
    this.canvas.requestRenderAll();
    historyManager.saveState('mindmap:connector-style');
  }

  openInlineNodeTextEditor(nodeObj) {
    this.closeInlineNodeTextEditor(true);
    if (!nodeObj || !isMindmapNode(nodeObj) || nodeObj.omniLocked || !nodeObj.mindmapMeta) {
      return;
    }

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const w = (nodeObj.width || 130) * (nodeObj.scaleX || 1) * zoom;
    const h = (nodeObj.height || 44) * (nodeObj.scaleY || 1) * zoom;
    const screenLeft = (nodeObj.left || 0) * zoom + vpt[4];
    const screenTop = (nodeObj.top || 0) * zoom + vpt[5];

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'mm-inline-node-input';
    input.value = nodeObj.mindmapMeta.text || '';

    Object.assign(input.style, {
      left: `${Math.round(screenLeft - 10)}px`,
      top: `${Math.round(screenTop)}px`,
      width: `${Math.max(140, Math.round(w + 20))}px`,
      height: `${Math.max(36, Math.round(h))}px`,
      fontSize: `${Math.max(13, Math.round(15 * zoom))}px`
    });

    this.activeInlineEditorEl = input;
    this.activeEditingNode = nodeObj;

    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        this.closeInlineNodeTextEditor(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.closeInlineNodeTextEditor(false);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const updated = this.closeInlineNodeTextEditor(true);
        if (updated) {
          this.spawnConnectedChildNode(updated, updated.mindmapMeta?.layoutDir || 'right');
        }
      }
    });

    input.addEventListener('blur', () => {
      this.closeInlineNodeTextEditor(true);
    });

    this.workspaceEl.appendChild(input);
    setTimeout(() => {
      input.focus();
      input.select();
    }, 10);
  }

  closeInlineNodeTextEditor(commit = true) {
    if (!this.activeInlineEditorEl) return null;
    const input = this.activeInlineEditorEl;
    const nodeObj = this.activeEditingNode;
    this.activeInlineEditorEl = null;
    this.activeEditingNode = null;

    const nextText = input.value.trim();
    if (input.parentNode) input.parentNode.removeChild(input);

    if (
      commit &&
      nodeObj &&
      nodeObj.mindmapMeta &&
      nextText &&
      nextText !== nodeObj.mindmapMeta.text &&
      this.canvas.getObjects().includes(nodeObj)
    ) {
      const nextMeta = {
        ...nodeObj.mindmapMeta,
        text: nextText,
        left: nodeObj.left,
        top: nodeObj.top
      };
      const rebuilt = buildMindmapNodeGroup(nextMeta);
      rebuilt.set({
        omniId: nodeObj.omniId,
        omniLocked: nodeObj.omniLocked
      });

      const idx = this.canvas.getObjects().indexOf(nodeObj);
      this.canvas.remove(nodeObj);
      if (idx >= 0) {
        this.canvas.insertAt(rebuilt, idx, false);
      } else {
        this.canvas.add(rebuilt);
      }
      this.canvas.setActiveObject(rebuilt);
      this.refreshConnectorsForNode(rebuilt);
      this.canvas.requestRenderAll();
      this.syncFloatingBarAndBranchHandles();
      historyManager.saveState('mindmap:text-edited');
      this.boardManager.scheduleThumbnailUpdate();
      return rebuilt;
    }
    return nodeObj;
  }

  bindCanvasAndKeyboardEvents() {
    // 1. Clicking on empty board in Mind Map tool mode spawns a new Root Concept Node
    this.canvas.on('mouse:down', (opt) => {
      const state = store.getState();
      if (state.activeTool !== 'mindmap' || state.isSpacePanning) return;
      if (opt.target && isMindmapNode(opt.target)) {
        this.canvas.setActiveObject(opt.target);
        store.setState({ activeTool: 'select' }, 'tool:changed');
        this.syncFloatingBarAndBranchHandles();
        return;
      }

      const evt = opt.e;
      if (evt.button !== 0) return;
      const pt = this.boardManager.inkEngine.clientToWorld(evt.clientX, evt.clientY);

      const rootNode = buildMindmapNodeGroup({
        text: 'Main Idea',
        level: 0,
        left: Math.round(pt.x - 74),
        top: Math.round(pt.y - 26),
        paletteId: this.activePaletteId,
        nodeShape: 'pill',
        connectorStyle: this.activeConnectorStyle,
        layoutDir: 'right'
      });

      this.canvas.add(rootNode);
      this.canvas.setActiveObject(rootNode);
      store.setState({ activeTool: 'select' }, 'tool:changed');
      this.canvas.requestRenderAll();
      this.syncFloatingBarAndBranchHandles();
      historyManager.saveState('mindmap:root-spawned');
      this.boardManager.scheduleThumbnailUpdate();
    });

    // 2. Live update attached connectors when dragging a Mind Map node
    this.canvas.on('object:moving', (opt) => {
      const target = opt.target;
      if (target && isMindmapNode(target)) {
        this.refreshConnectorsForNode(target);
        this.syncFloatingBarAndBranchHandles();
      }
    });

    this.canvas.on('object:scaling', (opt) => {
      const target = opt.target;
      if (target && isMindmapNode(target)) {
        this.refreshConnectorsForNode(target);
        this.syncFloatingBarAndBranchHandles();
      }
    });

    // 3. Double-clicking any Mind Map node opens inline text editing
    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (target && isMindmapNode(target) && !target.omniLocked) {
        this.openInlineNodeTextEditor(target);
      }
    });

    // 4. Clean up orphan edges if a Mind Map node is deleted
    this.canvas.on('object:removed', (opt) => {
      const target = opt.target;
      if (target && isMindmapNode(target) && !this.isRefreshingEdges) {
        this.isRefreshingEdges = true;
        this.refreshConnectorsForNode(target);
        this.isRefreshingEdges = false;
      }
    });

    store.on('canvas:rendered', () => {
      this.syncFloatingBarAndBranchHandles();
    });

    store.on('selection:changed', () => {
      this.syncFloatingBarAndBranchHandles();
    });

    store.on('tool:changed', () => {
      this.closeInlineNodeTextEditor(true);
      this.syncFloatingBarAndBranchHandles();
    });

    // 5. Keyboard Shortcuts: K to select Mind Map tool, Tab to add Child node, Enter to add Sibling node
    window.addEventListener('keydown', (e) => {
      const activeCanvasObj = this.canvas.getActiveObject();
      const isEditingText = Boolean(
        (activeCanvasObj && activeCanvasObj.isEditing) || this.activeInlineEditorEl
      );
      const tag = (e.target && e.target.tagName) || '';
      const isFormInput =
        tag === 'INPUT' ||
        tag === 'SELECT' ||
        tag === 'TEXTAREA' ||
        tag === 'MATH-FIELD' ||
        Boolean(e.target && e.target.isContentEditable);

      if (isEditingText || isFormInput) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        store.setState({ activeTool: 'mindmap' }, 'tool:changed');
        if (this.onToast) {
          this.onToast('🗺 Switched to Mind Map & Flowchart Tool (K)');
        }
        return;
      }

      if (activeCanvasObj && isMindmapNode(activeCanvasObj) && !activeCanvasObj.omniLocked) {
        if (e.key === 'Tab') {
          e.preventDefault();
          this.spawnConnectedChildNode(
            activeCanvasObj,
            activeCanvasObj.mindmapMeta?.layoutDir || 'right'
          );
        } else if (e.key === 'Enter') {
          e.preventDefault();
          this.spawnConnectedSiblingNode(activeCanvasObj);
        }
      }
    });
  }
}

export function initMindmapFlowchart(omniApp) {
  return new MindmapFlowchartFeature(omniApp);
}

export default initMindmapFlowchart;