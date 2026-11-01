/**
 * OmniBoard PWA — Task 1 Rebuild:
 * Miro-Style Interactive Mind Map & Tree Builder (`js/features/mindmap-flowchart.js`)
 *
 * Matches Reference Screenshots:
 *  1. Visual "Templates -> Mind Maps" Drawer with 6 1-Click Layouts:
 *     - Horizontal Curved, Vertical Curved, Horizontal Elbow, Vertical Elbow,
 *       Bilateral Curved (Left & Right), and Bilateral Elbow.
 *  2. Borderless Text Child Nodes ('none') & Capsule Root Nodes ('pill'):
 *     - Colored Bezier curves / orthogonal elbows connect seamlessly into borderless text nodes
 *       with a subtle underline stub when hovered or selected.
 *  3. Interactive Branch Controls:
 *     - Blue '+' button to add child nodes (or press Tab / Enter).
 *     - Colored '⊖' button on parent branch stubs to collapse subtrees into a numbered
 *       pill badge (e.g. '1', '3') showing the hidden descendant count; click badge to expand.
 *  4. Miro-Style Floating Contextual Toolbar:
 *     - Shape Popover: None | Pill | Rounded | Rectangle
 *     - 2x2 Layout & Curve Popover: Horizontal vs. Vertical Tree | Curved vs. Elbow Lines
 *     - 'Auto' Layout Toggle Switch + Branch Color Picker + Font Size Stepper + Bold + Lock
 */

import {
  store,
  resolveAutoContrastColor,
  NEUTRAL_DARK_INK
} from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

export const MIRO_BRANCH_COLORS = [
  '#ec4899', // Rose Pink
  '#3b82f6', // Royal Blue
  '#d946ef', // Magenta Fuchsia
  '#8b5cf6', // Vivid Violet
  '#10b981', // Emerald Green
  '#f59e0b', // Amber Orange
  '#06b6d4', // Cyan
  '#6366f1'  // Indigo Root
];

export function isMindmapNode(obj) {
  if (!obj) return false;
  return obj.omniType === 'mindmap-node' || Boolean(obj.mindmapMeta);
}

export function isMindmapConnector(obj) {
  if (!obj) return false;
  return obj.omniType === 'mindmap-connector' || Boolean(obj.connectorMeta);
}

function ensureMindmapPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('mindmapMeta')) {
    CUSTOM_FABRIC_PROPS.push('mindmapMeta');
  }
  if (!CUSTOM_FABRIC_PROPS.includes('connectorMeta')) {
    CUSTOM_FABRIC_PROPS.push('connectorMeta');
  }
}

function isBoardDark() {
  const state = store.getState();
  return resolveAutoContrastColor(state.theme, state.customBgColor) !== NEUTRAL_DARK_INK;
}

function hexToRgba(hex, alpha = 0.14) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) {
    return `rgba(99, 102, 241, ${alpha})`;
  }
  const clean = hex.slice(1);
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(num)) return `rgba(99, 102, 241, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

/**
 * Aligns a newly created `fabric.Path` to its true world coordinates using `pathOffset`
 * (Prevents Fabric.js from placing paths at (0,0) in the top-left corner).
 */
function alignPathToWorldOrigin(pathObj) {
  const { fabric } = window;
  if (!pathObj || !pathObj.pathOffset) return pathObj;
  pathObj.setPositionByOrigin(
    new fabric.Point(pathObj.pathOffset.x, pathObj.pathOffset.y),
    'center',
    'center'
  );
  pathObj.setCoords();
  return pathObj;
}

/**
 * Builds the background shape primitive inside a Mind Map node (`'none'`, `'pill'`, `'rounded'`, `'rect'`).
 */
function buildMiroNodeFrame(shapeType, w, h, strokeColor, fillTint, isRoot = false) {
  const { fabric } = window;
  const hw = w / 2;
  const hh = h / 2;

  if (shapeType === 'none') {
    // Invisible hit rect so borderless text nodes are easy to click and drag
    return new fabric.Rect({
      width: w,
      height: h,
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
      originX: 'center',
      originY: 'center'
    });
  }

  if (shapeType === 'pill') {
    const r = Math.min(hh, hw);
    const k = r * 0.55228475;
    const xL = -hw + r;
    const xR = hw - r;
    const svg = [
      `M ${xL.toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${xR.toFixed(1)} ${(-hh).toFixed(1)}`,
      `C ${(xR + k).toFixed(1)} ${(-hh).toFixed(1)}, ${hw.toFixed(1)} ${(-r + (r - k)).toFixed(1)}, ${hw.toFixed(1)} 0`,
      `C ${hw.toFixed(1)} ${(r - (r - k)).toFixed(1)}, ${(xR + k).toFixed(1)} ${hh.toFixed(1)}, ${xR.toFixed(1)} ${hh.toFixed(1)}`,
      `L ${xL.toFixed(1)} ${hh.toFixed(1)}`,
      `C ${(xL - k).toFixed(1)} ${hh.toFixed(1)}, ${(-hw).toFixed(1)} ${(r - (r - k)).toFixed(1)}, ${(-hw).toFixed(1)} 0`,
      `C ${(-hw).toFixed(1)} ${(-r + (r - k)).toFixed(1)}, ${(xL - k).toFixed(1)} ${(-hh).toFixed(1)}, ${xL.toFixed(1)} ${(-hh).toFixed(1)}`,
      'Z'
    ].join(' ');
    return new fabric.Path(svg, {
      fill: fillTint,
      stroke: strokeColor,
      strokeWidth: isRoot ? 2.2 : 1.8,
      strokeLineJoin: 'round',
      originX: 'center',
      originY: 'center'
    });
  }

  if (shapeType === 'rounded') {
    const r = Math.min(12, hh * 0.45, hw * 0.45);
    const svg = [
      `M ${(-hw + r).toFixed(1)} ${(-hh).toFixed(1)}`,
      `L ${(hw - r).toFixed(1)} ${(-hh).toFixed(1)}`,
      `Q ${hw.toFixed(1)} ${(-hh).toFixed(1)} ${hw.toFixed(1)} ${(-hh + r).toFixed(1)}`,
      `L ${hw.toFixed(1)} ${(hh - r).toFixed(1)}`,
      `Q ${hw.toFixed(1)} ${hh.toFixed(1)} ${(hw - r).toFixed(1)} ${hh.toFixed(1)}`,
      `L ${(-hw + r).toFixed(1)} ${hh.toFixed(1)}`,
      `Q ${(-hw).toFixed(1)} ${hh.toFixed(1)} ${(-hw).toFixed(1)} ${(hh - r).toFixed(1)}`,
      `L ${(-hw).toFixed(1)} ${(-hh + r).toFixed(1)}`,
      `Q ${(-hw).toFixed(1)} ${(-hh).toFixed(1)} ${(-hw + r).toFixed(1)} ${(-hh).toFixed(1)}`,
      'Z'
    ].join(' ');
    return new fabric.Path(svg, {
      fill: fillTint,
      stroke: strokeColor,
      strokeWidth: isRoot ? 2.2 : 1.8,
      strokeLineJoin: 'round',
      originX: 'center',
      originY: 'center'
    });
  }

  return new fabric.Rect({
    width: w,
    height: h,
    fill: fillTint,
    stroke: strokeColor,
    strokeWidth: isRoot ? 2.2 : 1.8,
    originX: 'center',
    originY: 'center'
  });
}

/**
 * Builds a Miro-style Mind Map Node (`fabric.Group`).
 * Root nodes default to `'pill'` capsule; child nodes default to `'none'` (borderless text).
 */
export function buildMindmapNodeGroup(rawMeta = {}) {
  const { fabric } = window;
  const dark = isBoardDark();

  const nodeId = rawMeta.nodeId || generateOmniId('mmnode');
  const isRoot = Boolean(rawMeta.isRoot);
  const rawText = typeof rawMeta.text === 'string' ? rawMeta.text : '';
  const isPlaceholder = !rawText.trim() || rawText === 'Type something';
  const displayStr = isPlaceholder ? 'Type something' : rawText;

  const shape = rawMeta.shape || (isRoot ? 'pill' : 'none');
  const branchColor = rawMeta.branchColor || (isRoot ? '#818cf8' : '#ec4899');
  const fontSize = Number(rawMeta.fontSize) || 18;
  const fontWeight = rawMeta.fontWeight || 'normal';
  const fontStyle = rawMeta.fontStyle || 'normal';

  const defaultTextColor = isPlaceholder
    ? dark
      ? '#94a3b8'
      : '#9ca3af'
    : dark
    ? '#f8fafc'
    : '#1e293b';

  const textColor = rawMeta.textColor || defaultTextColor;
  const fillTint =
    rawMeta.fillColor ||
    (shape === 'none'
      ? 'transparent'
      : dark
      ? hexToRgba(branchColor, 0.16)
      : '#ffffff');

  const textObj = new fabric.Text(displayStr, {
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize,
    fontWeight,
    fontStyle,
    fill: textColor,
    textAlign: 'center',
    lineHeight: 1.2,
    originX: 'center',
    originY: 'center'
  });

  const padX = shape === 'none' ? 20 : 44;
  const padY = shape === 'none' ? 12 : 26;
  const minW = shape === 'none' ? 110 : 168;
  const minH = shape === 'none' ? 34 : 54;

  const boxW = Math.max(minW, Math.ceil((textObj.width || 96) + padX));
  const boxH = Math.max(minH, Math.ceil((textObj.height || 22) + padY));

  const frameObj = buildMiroNodeFrame(shape, boxW, boxH, branchColor, fillTint, isRoot);

  const cx = Number(rawMeta.cx ?? 640);
  const cy = Number(rawMeta.cy ?? 380);

  const group = new fabric.Group([frameObj, textObj], {
    left: Math.round(cx - boxW / 2),
    top: Math.round(cy - boxH / 2),
    subTargetCheck: false,
    lockRotation: true,
    hasControls: shape !== 'none',
    borderColor: '#6366f1',
    cornerColor: '#6366f1',
    cornerSize: 8,
    objectCaching: true
  });

  const mindmapMeta = {
    nodeId,
    treeId: rawMeta.treeId || nodeId,
    parentId: rawMeta.parentId || null,
    side: rawMeta.side || 'right', // 'right' | 'left' | 'bottom' | 'top'
    orientation: rawMeta.orientation || 'horizontal', // 'horizontal' | 'vertical'
    routing: rawMeta.routing || 'curved', // 'curved' | 'elbow'
    autoLayout: rawMeta.autoLayout !== false,
    collapsed: Boolean(rawMeta.collapsed),
    hiddenByCollapse: Boolean(rawMeta.hiddenByCollapse),
    isRoot,
    text: isPlaceholder ? '' : rawText,
    shape,
    branchColor,
    textColor: rawMeta.textColor || null,
    fillColor: rawMeta.fillColor || null,
    fontSize,
    fontWeight,
    fontStyle,
    width: boxW,
    height: boxH
  };

  stampOmniMetadata(group, {
    omniId: nodeId,
    omniType: 'mindmap-node',
    autoContrast: true,
    fixedStrokeWidth: true,
    baseStrokeColor: branchColor
  });

  group.set({
    mindmapMeta,
    visible: !mindmapMeta.hiddenByCollapse,
    objectCaching: true
  });
  applyObjectInteractionState(group);
  return group;
}

/**
 * Builds a single world-aligned `fabric.Path` connector between `fromNode` and `toNode`
 * matching Miro's smooth S-curves and crisp orthogonal elbows.
 */
export function buildMindmapConnectorPath(fromNode, toNode, rawMeta = {}) {
  const { fabric } = window;
  if (!fromNode || !toNode) return null;

  fromNode.setCoords();
  toNode.setCoords();

  const fLeft = fromNode.left || 0;
  const fTop = fromNode.top || 0;
  const fW = (fromNode.width || 120) * (fromNode.scaleX || 1);
  const fH = (fromNode.height || 40) * (fromNode.scaleY || 1);
  const fCx = fLeft + fW / 2;
  const fCy = fTop + fH / 2;

  const tLeft = toNode.left || 0;
  const tTop = toNode.top || 0;
  const tW = (toNode.width || 120) * (toNode.scaleX || 1);
  const tH = (toNode.height || 40) * (toNode.scaleY || 1);
  const tCx = tLeft + tW / 2;
  const tCy = tTop + tH / 2;

  const orientation =
    rawMeta.orientation ||
    fromNode.mindmapMeta?.orientation ||
    'horizontal';
  const routing =
    rawMeta.routing ||
    toNode.mindmapMeta?.routing ||
    fromNode.mindmapMeta?.routing ||
    'curved';
  const branchColor =
    rawMeta.branchColor ||
    toNode.mindmapMeta?.branchColor ||
    fromNode.mindmapMeta?.branchColor ||
    '#ec4899';

  let x1 = fCx;
  let y1 = fCy;
  let x2 = tCx;
  let y2 = tCy;
  let svg = '';

  if (orientation === 'vertical') {
    const goingDown = tCy >= fCy;
    x1 = fCx;
    y1 = goingDown ? fTop + fH : fTop;
    x2 = tCx;
    y2 = goingDown ? tTop : tTop + tH;

    if (routing === 'elbow') {
      const midY = (y1 + y2) / 2;
      svg = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x1.toFixed(1)} ${midY.toFixed(1)} L ${x2.toFixed(1)} ${midY.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    } else {
      const dy = Math.max(28, Math.abs(y2 - y1) * 0.52) * (goingDown ? 1 : -1);
      svg = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + dy).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - dy).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
  } else {
    const goingRight = tCx >= fCx;
    // Leave a 14px stem stub from the parent port so all sibling curves fan out from a shared stem point (like Miro Image 3!)
    const stemStub = fromNode.mindmapMeta?.isRoot ? (goingRight ? 18 : -18) : 0;
    x1 = goingRight ? fLeft + fW : fLeft;
    y1 = fCy;
    x2 = goingRight ? tLeft - 4 : tLeft + tW + 4;
    y2 = tCy;

    const sx = x1 + stemStub;

    if (routing === 'elbow') {
      const midX = (sx + x2) / 2;
      svg = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${midX.toFixed(1)} ${y1.toFixed(1)} L ${midX.toFixed(1)} ${y2.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    } else {
      const dx = Math.max(32, Math.abs(x2 - sx) * 0.52) * (goingRight ? 1 : -1);
      svg = [
        `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
        stemStub !== 0 ? `L ${sx.toFixed(1)} ${y1.toFixed(1)}` : '',
        `C ${(sx + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`
      ]
        .filter(Boolean)
        .join(' ');
    }
  }

  const connectorId = rawMeta.connectorId || generateOmniId('mmconn');
  const pathObj = new fabric.Path(svg, {
    fill: 'transparent',
    stroke: branchColor,
    strokeWidth: 2.3,
    strokeLineCap: 'round',
    strokeLineJoin: 'round',
    selectable: false,
    evented: false,
    hasControls: false,
    hasBorders: false,
    objectCaching: true
  });

  // CRITICAL FIX: Align the Path's position in world space so it never jumps to (0,0)!
  alignPathToWorldOrigin(pathObj);

  const isVisible = Boolean(fromNode.visible && toNode.visible);
  const connectorMeta = {
    connectorId,
    fromNodeId: fromNode.mindmapMeta?.nodeId || fromNode.omniId,
    toNodeId: toNode.mindmapMeta?.nodeId || toNode.omniId,
    orientation,
    routing,
    branchColor
  };

  stampOmniMetadata(pathObj, {
    omniId: connectorId,
    omniType: 'mindmap-connector',
    autoContrast: false,
    baseStrokeColor: branchColor
  });

  pathObj.set({
    connectorMeta,
    visible: isVisible,
    selectable: false,
    evented: false,
    hasControls: false,
    hasBorders: false,
    objectCaching: true
  });

  return pathObj;
}

function injectMiroMindmapStyles() {
  document.getElementById('omniboard-mindmap-styles')?.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-mindmap-styles';
  style.textContent = `
    /* 1. Miro-Style Templates Drawer Modal (Matches Reference Image 2) */
    .miro-mm-templates-modal {
      position: fixed;
      left: 76px;
      top: 58px;
      width: min(420px, 92vw);
      max-height: calc(100vh - 140px);
      background: #ffffff;
      color: #111827;
      border: 1px solid #e5e7eb;
      border-radius: 18px;
      padding: 20px;
      z-index: 9420;
      display: flex;
      flex-direction: column;
      gap: 14px;
      box-shadow: 0 22px 55px rgba(0, 0, 0, 0.28);
      overflow-y: auto;
      font-family: Inter, system-ui, sans-serif;
    }
    .miro-mm-tpl-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .miro-mm-tpl-crumb {
      font-size: 13px;
      font-weight: 700;
      color: #374151;
    }
    .miro-mm-tpl-hero {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .miro-mm-tpl-title {
      font-size: 22px;
      font-weight: 800;
      color: #111827;
      margin-bottom: 4px;
    }
    .miro-mm-tpl-desc {
      font-size: 12.5px;
      color: #6b7280;
      line-height: 1.4;
    }
    .miro-mm-tpl-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }
    .miro-mm-tpl-card {
      background: #f3f4f6;
      border: 1.5px solid transparent;
      border-radius: 12px;
      height: 108px;
      padding: 10px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      transition: all 0.14s ease;
    }
    .miro-mm-tpl-card:hover {
      background: #eef2ff;
      border-color: #6366f1;
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(99, 102, 241, 0.16);
    }
    .miro-mm-tpl-card svg {
      width: 100%;
      height: 76px;
      display: block;
    }

    /* 2. Miro-Style White Contextual Node Toolbar (Matches Reference Images 4 & 5) */
    .miro-mm-toolbar {
      position: fixed;
      z-index: 895;
      background: #ffffff;
      color: #1f2937;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      padding: 4px 8px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.22);
      font-family: Inter, system-ui, sans-serif;
    }
    .miro-tb-btn {
      background: transparent;
      color: #1f2937;
      border: none;
      border-radius: 8px;
      height: 32px;
      min-width: 32px;
      padding: 0 7px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition: background 0.1s ease;
    }
    .miro-tb-btn:hover,
    .miro-tb-btn.active {
      background: #f3f4f6;
    }
    .miro-tb-divider {
      width: 1px;
      height: 22px;
      background: #e5e7eb;
      margin: 0 2px;
    }

    /* Auto Toggle Switch inside Toolbar (Matches Image 4) */
    .miro-auto-switch-wrap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 0 6px;
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
      color: #374151;
      user-select: none;
    }
    .miro-switch-pill {
      width: 32px;
      height: 18px;
      background: #d1d5db;
      border-radius: 999px;
      position: relative;
      transition: background 0.15s ease;
    }
    .miro-switch-pill.on {
      background: #3b82f6;
    }
    .miro-switch-knob {
      width: 14px;
      height: 14px;
      background: #ffffff;
      border-radius: 50%;
      position: absolute;
      top: 2px;
      left: 2px;
      transition: transform 0.15s ease;
      box-shadow: 0 1px 3px rgba(0,0,0,0.25);
    }
    .miro-switch-pill.on .miro-switch-knob {
      transform: translateX(14px);
    }

    /* Sub-Popovers Below Toolbar (Shape Picker & 2x2 Layout/Curve Picker) */
    .miro-sub-popover {
      position: fixed;
      z-index: 900;
      background: #ffffff;
      color: #1f2937;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      padding: 8px 10px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.22);
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .miro-sub-btn {
      background: transparent;
      color: #374151;
      border: 1.5px solid transparent;
      border-radius: 8px;
      padding: 5px 8px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .miro-sub-btn:hover {
      background: #f3f4f6;
    }
    .miro-sub-btn.active {
      color: #2563eb;
      background: #eff6ff;
      border-color: #93c5fd;
    }

    /* 3. On-Canvas Interactive '+', '⊖' & Numbered Count Badges (Matches Images 3, 6, 7, 8) */
    .miro-mm-overlay-controls {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 875;
    }
    .miro-node-plus-btn {
      position: absolute;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #3b82f6;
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
      transform: translate(-50%, -50%);
      box-shadow: 0 3px 10px rgba(59, 130, 246, 0.45);
      transition: transform 0.12s ease;
    }
    .miro-node-plus-btn:hover {
      transform: translate(-50%, -50%) scale(1.16);
      background: #2563eb;
    }
    .miro-node-plus-btn.secondary {
      background: #cbd5e1;
      color: #ffffff;
      box-shadow: none;
    }
    .miro-node-plus-btn.secondary:hover {
      background: #3b82f6;
    }

    .miro-branch-collapse-btn {
      position: absolute;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #ffffff;
      border: 2px solid #ec4899;
      color: #ec4899;
      font-size: 13px;
      font-weight: 800;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      pointer-events: auto;
      transform: translate(-50%, -50%);
      transition: transform 0.12s ease;
    }
    .miro-branch-collapse-btn:hover {
      transform: translate(-50%, -50%) scale(1.15);
    }

    .miro-branch-count-badge {
      position: absolute;
      min-width: 22px;
      height: 22px;
      padding: 0 6px;
      border-radius: 999px;
      background: #ec4899;
      color: #ffffff;
      font-family: Inter, sans-serif;
      font-size: 11.5px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      pointer-events: auto;
      transform: translate(-50%, -50%);
      box-shadow: 0 3px 8px rgba(0, 0, 0, 0.25);
    }
    .miro-branch-count-badge:hover {
      filter: brightness(1.1);
      transform: translate(-50%, -50%) scale(1.1);
    }

    /* Inline Node Text Input */
    .miro-mm-inline-input {
      position: fixed;
      z-index: 925;
      background: transparent;
      border: none;
      outline: none;
      text-align: center;
      font-family: Inter, system-ui, sans-serif;
      padding: 2px 6px;
      user-select: text !important;
      -webkit-user-select: text !important;
    }
  `;
  document.head.appendChild(style);
}

export class MindmapFlowchartFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.workspaceEl = omniApp.boardManager.workspaceEl;
    this.onToast = omniApp.showStatusToast;

    this.toolbarDismissed = false;
    this.activeSubPopover = null; // 'shape' | 'layout' | 'color' | null
    this.activeEditorEl = null;
    this.activeEditingNode = null;
    this.connectorRafId = null;

    ensureMindmapPropsRegistered();
    injectMiroMindmapStyles();
    this.injectDockAndTrayButtons();
    this.injectTemplatesModal();
    this.injectMiroContextualToolbarAndOverlays();
    this.bindCanvasAndKeyboardEvents();
  }

  injectDockAndTrayButtons() {
    document.getElementById('btn-dock-mindmap')?.remove();
    document.getElementById('btn-more-mindmap')?.remove();

    const dockTools = document.querySelector('#main-dock .dock-tools');
    if (dockTools) {
      const mmBtn = document.createElement('button');
      mmBtn.type = 'button';
      mmBtn.id = 'btn-dock-mindmap';
      mmBtn.className = 'dock-tool-btn';
      mmBtn.setAttribute('data-tool', 'mindmap');
      mmBtn.title = 'Mind Maps & Visual Trees (Alt+M)';
      mmBtn.innerHTML = `
        <span class="tool-icon">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="9" width="7" height="6" rx="3"/><path d="M9 12c4 0 4-6 8-6h5"/><path d="M9 12c4 0 4 6 8 6h5"/><path d="M9 12h13"/></svg>
        </span>
        <span class="tool-name">Mind Map</span>
      `;

      const moreBtn = document.getElementById('btn-dock-more-tools');
      if (moreBtn) {
        mmBtn.classList.add('hidden');
        dockTools.insertBefore(mmBtn, moreBtn);
      } else {
        dockTools.appendChild(mmBtn);
      }

      mmBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleTemplatesModal();
      });
    }

    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray) {
      const trayBtn = document.createElement('button');
      trayBtn.type = 'button';
      trayBtn.id = 'btn-more-mindmap';
      trayBtn.className = 'omni-more-tray-item';
      trayBtn.innerHTML = `
        <span class="omni-more-item-left">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="9" width="7" height="6" rx="3"/><path d="M9 12c4 0 4-6 8-6h5"/><path d="M9 12c4 0 4 6 8 6h5"/><path d="M9 12h13"/></svg>
          <span>Mind Maps &amp; Trees</span>
        </span>
        <span class="omni-more-shortcut">Alt+M</span>
      `;
      trayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.toggleTemplatesModal(true);
      });

      const chemItem = document.getElementById('btn-more-chem-eq');
      if (chemItem && chemItem.nextSibling) {
        moreTray.insertBefore(trayBtn, chemItem.nextSibling);
      } else {
        moreTray.appendChild(trayBtn);
      }
    }
  }

  /**
   * 1. Miro-Style "Templates -> Mind Maps" Picker Modal (`image_01cfc3.png`)
   */
  injectTemplatesModal() {
    document.getElementById('miro-mm-templates-modal')?.remove();

    const modal = document.createElement('div');
    modal.id = 'miro-mm-templates-modal';
    modal.className = 'miro-mm-templates-modal hidden';
    modal.innerHTML = `
      <div class="miro-mm-tpl-top">
        <span class="miro-mm-tpl-crumb">Templates</span>
        <button type="button" id="btn-close-mm-templates" style="background:transparent;border:none;font-size:16px;cursor:pointer;color:#6b7280;">✕</button>
      </div>

      <div class="miro-mm-tpl-hero">
        <div>
          <div class="miro-mm-tpl-title">Mind Maps</div>
          <div class="miro-mm-tpl-desc">Create visual connections between concepts and ideas.</div>
        </div>
        <svg width="96" height="58" viewBox="0 0 96 58" fill="none">
          <rect x="6" y="21" width="26" height="14" rx="7" stroke="#6366f1" stroke-width="2.5"/>
          <path d="M32 28 C48 28, 52 10, 70 10 H88" stroke="#a855f7" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M32 28 C48 28, 52 22, 70 22 H88" stroke="#ec4899" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M32 28 C48 28, 52 34, 70 34 H88" stroke="#6366f1" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M32 28 C48 28, 52 46, 70 46 H88" stroke="#f97316" stroke-width="2.2" stroke-linecap="round"/>
        </svg>
      </div>

      <div class="miro-mm-tpl-grid">
        <!-- 1. Horizontal Curved Tree -->
        <button type="button" class="miro-mm-tpl-card" data-mm-tpl="horiz-curved" title="Horizontal Curved Mind Map">
          <svg viewBox="0 0 140 80" fill="none">
            <rect x="10" y="33" width="28" height="12" rx="6" fill="#818cf8"/>
            <path d="M38 39 C54 39, 56 14, 70 14 M38 39 C54 39, 56 30, 70 30 M38 39 C54 39, 56 48, 70 48 M38 39 C54 39, 56 64, 70 64" stroke="#64748b" stroke-width="1.4"/>
            <rect x="70" y="10" width="22" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="70" y="26" width="22" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="70" y="44" width="22" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="70" y="60" width="22" height="8" rx="4" fill="#c7d2fe"/>
            <path d="M92 14 H106 M92 30 H106 M92 48 H106 M92 64 H106" stroke="#94a3b8" stroke-width="1.3"/>
            <rect x="106" y="10" width="22" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="106" y="26" width="22" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="106" y="44" width="22" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="106" y="60" width="22" height="8" rx="4" fill="#e0e7ff"/>
          </svg>
        </button>

        <!-- 2. Vertical Curved Tree -->
        <button type="button" class="miro-mm-tpl-card" data-mm-tpl="vert-curved" title="Top-Down Vertical Curved Tree">
          <svg viewBox="0 0 140 80" fill="none">
            <rect x="54" y="6" width="32" height="12" rx="6" fill="#818cf8"/>
            <path d="M70 18 C70 28, 22 26, 22 38 M70 18 C70 28, 54 26, 54 38 M70 18 C70 28, 86 26, 86 38 M70 18 C70 28, 118 26, 118 38" stroke="#64748b" stroke-width="1.4"/>
            <rect x="12" y="38" width="20" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="44" y="38" width="20" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="76" y="38" width="20" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="108" y="38" width="20" height="8" rx="4" fill="#c7d2fe"/>
            <path d="M22 46 V60 M54 46 V60 M86 46 V60 M118 46 V60" stroke="#94a3b8" stroke-width="1.3"/>
            <rect x="12" y="60" width="20" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="44" y="60" width="20" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="76" y="60" width="20" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="108" y="60" width="20" height="8" rx="4" fill="#e0e7ff"/>
          </svg>
        </button>

        <!-- 3. Horizontal Orthogonal Elbow Tree -->
        <button type="button" class="miro-mm-tpl-card" data-mm-tpl="horiz-elbow" title="Horizontal Orthogonal Elbow Mind Map">
          <svg viewBox="0 0 140 80" fill="none">
            <rect x="10" y="33" width="28" height="12" rx="6" fill="#818cf8"/>
            <path d="M38 39 H54 V14 H70 M54 30 H70 M54 48 H70 M54 39 V64 H70" stroke="#64748b" stroke-width="1.4"/>
            <rect x="70" y="10" width="22" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="70" y="26" width="22" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="70" y="44" width="22" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="70" y="60" width="22" height="8" rx="4" fill="#c7d2fe"/>
            <path d="M92 14 H106 M92 30 H106 M92 48 H106 M92 64 H106" stroke="#94a3b8" stroke-width="1.3"/>
            <rect x="106" y="10" width="22" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="106" y="26" width="22" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="106" y="44" width="22" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="106" y="60" width="22" height="8" rx="4" fill="#e0e7ff"/>
          </svg>
        </button>

        <!-- 4. Vertical Orthogonal Org Chart -->
        <button type="button" class="miro-mm-tpl-card" data-mm-tpl="vert-elbow" title="Top-Down Orthogonal Elbow Org Chart">
          <svg viewBox="0 0 140 80" fill="none">
            <rect x="54" y="6" width="32" height="12" rx="6" fill="#818cf8"/>
            <path d="M70 18 V28 H22 V38 M54 28 V38 M86 28 V38 M70 28 H118 V38" stroke="#64748b" stroke-width="1.4"/>
            <rect x="12" y="38" width="20" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="44" y="38" width="20" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="76" y="38" width="20" height="8" rx="4" fill="#c7d2fe"/>
            <rect x="108" y="38" width="20" height="8" rx="4" fill="#c7d2fe"/>
            <path d="M22 46 V60 M54 46 V60 M86 46 V60 M118 46 V60" stroke="#94a3b8" stroke-width="1.3"/>
            <rect x="12" y="60" width="20" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="44" y="60" width="20" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="76" y="60" width="20" height="8" rx="4" fill="#e0e7ff"/>
            <rect x="108" y="60" width="20" height="8" rx="4" fill="#e0e7ff"/>
          </svg>
        </button>

        <!-- 5. Bilateral Curved Mind Map (Left & Right) -->
        <button type="button" class="miro-mm-tpl-card" data-mm-tpl="bilateral-curved" title="Bilateral Left &amp; Right Curved Mind Map">
          <svg viewBox="0 0 140 80" fill="none">
            <rect x="54" y="34" width="32" height="12" rx="6" fill="#818cf8"/>
            <path d="M54 40 C42 40, 40 16, 28 16 M54 40 C42 40, 40 40, 28 40 M54 40 C42 40, 40 64, 28 64" stroke="#64748b" stroke-width="1.4"/>
            <path d="M86 40 C98 40, 100 16, 112 16 M86 40 C98 40, 100 40, 112 40 M86 40 C98 40, 100 64, 112 64" stroke="#64748b" stroke-width="1.4"/>
            <rect x="6" y="12" width="22" height="8" rx="4" fill="#f87171"/>
            <rect x="6" y="36" width="22" height="8" rx="4" fill="#f472b6"/>
            <rect x="6" y="60" width="22" height="8" rx="4" fill="#a78bfa"/>
            <rect x="112" y="12" width="22" height="8" rx="4" fill="#fb923c"/>
            <rect x="112" y="36" width="22" height="8" rx="4" fill="#60a5fa"/>
            <rect x="112" y="60" width="22" height="8" rx="4" fill="#4ade80"/>
          </svg>
        </button>

        <!-- 6. Bilateral Orthogonal Elbow Mind Map -->
        <button type="button" class="miro-mm-tpl-card" data-mm-tpl="bilateral-elbow" title="Bilateral Left &amp; Right Orthogonal Mind Map">
          <svg viewBox="0 0 140 80" fill="none">
            <rect x="54" y="34" width="32" height="12" rx="6" fill="#818cf8"/>
            <path d="M54 40 H40 V16 H28 M40 40 H28 M40 40 V64 H28" stroke="#64748b" stroke-width="1.4"/>
            <path d="M86 40 H100 V16 H112 M100 40 H112 M100 40 V64 H112" stroke="#64748b" stroke-width="1.4"/>
            <rect x="6" y="12" width="22" height="8" rx="4" fill="#4ade80"/>
            <rect x="6" y="36" width="22" height="8" rx="4" fill="#60a5fa"/>
            <rect x="6" y="60" width="22" height="8" rx="4" fill="#a78bfa"/>
            <rect x="112" y="12" width="22" height="8" rx="4" fill="#818cf8"/>
            <rect x="112" y="36" width="22" height="8" rx="4" fill="#f472b6"/>
            <rect x="112" y="60" width="22" height="8" rx="4" fill="#fb923c"/>
          </svg>
        </button>
      </div>
    `;

    document.body.appendChild(modal);
    this.templatesModalEl = modal;

    document.getElementById('btn-close-mm-templates')?.addEventListener('click', () => {
      modal.classList.add('hidden');
    });

    modal.querySelectorAll('[data-mm-tpl]').forEach((card) => {
      card.addEventListener('click', () => {
        const tplId = card.getAttribute('data-mm-tpl');
        modal.classList.add('hidden');
        this.spawnMindmapFromTemplate(tplId);
      });
    });
  }

  toggleTemplatesModal(forceOpen = null) {
    if (!this.templatesModalEl) return;
    const nextOpen =
      typeof forceOpen === 'boolean'
        ? forceOpen
        : this.templatesModalEl.classList.contains('hidden');
    this.templatesModalEl.classList.toggle('hidden', !nextOpen);
  }

  /**
   * 2. Miro-Style Floating Contextual Toolbar & On-Canvas '+', '⊖', Badge Overlays
   */
  injectMiroContextualToolbarAndOverlays() {
    document.getElementById('miro-mm-toolbar')?.remove();
    document.getElementById('miro-mm-shape-popover')?.remove();
    document.getElementById('miro-mm-layout-popover')?.remove();
    document.getElementById('miro-mm-color-popover')?.remove();
    document.getElementById('miro-mm-overlay-controls')?.remove();

    const toolbar = document.createElement('div');
    toolbar.id = 'miro-mm-toolbar';
    toolbar.className = 'miro-mm-toolbar hidden';
    toolbar.innerHTML = `
      <!-- Shape Picker Button (Matches Image 4) -->
      <button type="button" id="btn-miro-shape-trigger" class="miro-tb-btn" title="Node Shape (None, Pill, Rounded, Rectangle)">
        <svg width="20" height="14" viewBox="0 0 20 14" fill="none"><rect x="1" y="1" width="18" height="12" rx="6" stroke="currentColor" stroke-width="1.8"/></svg>
      </button>

      <div class="miro-tb-divider"></div>

      <!-- Layout & Curve Style Button (Matches Image 5) -->
      <button type="button" id="btn-miro-layout-trigger" class="miro-tb-btn" title="Tree Orientation &amp; Branch Line Style">
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 10h14"/><path d="M10 10V5c0-1.5 1-2 3-2h4"/><path d="M10 10v5c0 1.5 1 2 3 2h4"/></svg>
      </button>

      <div class="miro-tb-divider"></div>

      <!-- Auto Layout Toggle Switch (Matches Images 4 & 5) -->
      <div id="btn-miro-auto-switch" class="miro-auto-switch-wrap" title="Automatically align and space branches">
        <div id="miro-auto-switch-pill" class="miro-switch-pill on">
          <div class="miro-switch-knob"></div>
        </div>
        <span>Auto</span>
      </div>

      <div class="miro-tb-divider"></div>

      <!-- Branch / Node Color Circle -->
      <button type="button" id="btn-miro-color-trigger" class="miro-tb-btn" title="Branch &amp; Border Color">
        <span id="miro-color-circle-indicator" style="width:18px;height:18px;border-radius:50%;border:2px solid #818cf8;background:rgba(129,140,248,0.2);display:inline-block;"></span>
      </button>

      <div class="miro-tb-divider"></div>

      <!-- Font Size Stepper (24 ^ v) -->
      <div style="display:inline-flex;align-items:center;gap:3px;padding:0 4px;">
        <span id="label-miro-fontsize" style="font-size:13px;font-weight:600;min-width:22px;text-align:center;">18</span>
        <div style="display:flex;flex-direction:column;line-height:0.8;">
          <button type="button" id="btn-miro-font-up" style="background:none;border:none;cursor:pointer;font-size:9px;padding:1px 3px;color:#4b5563;">▲</button>
          <button type="button" id="btn-miro-font-down" style="background:none;border:none;cursor:pointer;font-size:9px;padding:1px 3px;color:#4b5563;">▼</button>
        </div>
      </div>

      <div class="miro-tb-divider"></div>

      <!-- Bold -->
      <button type="button" id="btn-miro-bold" class="miro-tb-btn" title="Bold Text"><b style="font-family:serif;font-size:15px;text-decoration:underline;">B</b></button>

      <!-- Templates Trigger -->
      <button type="button" id="btn-miro-open-templates" class="miro-tb-btn" title="Switch Mind Map Template">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
      </button>

      <!-- Lock -->
      <button type="button" id="btn-miro-lock" class="miro-tb-btn" title="Lock / Unlock Node">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </button>
    `;
    document.body.appendChild(toolbar);
    this.toolbarEl = toolbar;

    // Sub-Popover 1: Shape Selector (None | Pill | Rounded | Rect — Matches Image 4)
    const shapePop = document.createElement('div');
    shapePop.id = 'miro-mm-shape-popover';
    shapePop.className = 'miro-sub-popover hidden';
    shapePop.innerHTML = `
      <button type="button" class="miro-sub-btn" data-miro-shape="none">None</button>
      <button type="button" class="miro-sub-btn" data-miro-shape="pill" title="Pill Capsule">
        <svg width="24" height="14" viewBox="0 0 24 14" fill="none"><rect x="1" y="1" width="22" height="12" rx="6" stroke="currentColor" stroke-width="2"/></svg>
      </button>
      <button type="button" class="miro-sub-btn" data-miro-shape="rounded" title="Rounded Rectangle">
        <svg width="24" height="14" viewBox="0 0 24 14" fill="none"><rect x="1" y="1" width="22" height="12" rx="3" stroke="currentColor" stroke-width="2"/></svg>
      </button>
      <button type="button" class="miro-sub-btn" data-miro-shape="rect" title="Sharp Rectangle">
        <svg width="24" height="14" viewBox="0 0 24 14" fill="none"><rect x="1" y="1" width="22" height="12" stroke="currentColor" stroke-width="2"/></svg>
      </button>
    `;
    document.body.appendChild(shapePop);
    this.shapePopEl = shapePop;

    // Sub-Popover 2: 2x2 Layout & Curve Picker (Matches Image 5)
    const layoutPop = document.createElement('div');
    layoutPop.id = 'miro-mm-layout-popover';
    layoutPop.className = 'miro-sub-popover hidden';
    layoutPop.style.flexDirection = 'column';
    layoutPop.style.gap = '6px';
    layoutPop.innerHTML = `
      <div style="display:flex;gap:8px;">
        <button type="button" class="miro-sub-btn" data-miro-orient="horizontal" title="Horizontal Mind Map">
          <svg width="22" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 10h14"/><path d="M10 10V5c0-1.5 1-2 3-2h4"/><path d="M10 10v5c0 1.5 1 2 3 2h4"/></svg>
        </button>
        <button type="button" class="miro-sub-btn" data-miro-orient="vertical" title="Vertical Org Chart Tree">
          <svg width="22" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14"/><path d="M10 10H5c-1.5 0-2 1-2 3v4"/><path d="M10 10h5c1.5 0 2 1 2 3v4"/></svg>
        </button>
      </div>
      <div style="width:100%;height:1px;background:#e5e7eb;"></div>
      <div style="display:flex;gap:8px;">
        <button type="button" class="miro-sub-btn" data-miro-routing="curved" title="Smooth Curved Branches">
          <svg width="22" height="18" viewBox="0 0 22 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12c4-6 6-6 9 0s5 6 9 0"/></svg>
        </button>
        <button type="button" class="miro-sub-btn" data-miro-routing="elbow" title="Orthogonal Elbow Branches">
          <svg width="22" height="18" viewBox="0 0 22 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 14h9V4h9"/></svg>
        </button>
      </div>
    `;
    document.body.appendChild(layoutPop);
    this.layoutPopEl = layoutPop;

    // Sub-Popover 3: Branch Color Swatches
    const colorPop = document.createElement('div');
    colorPop.id = 'miro-mm-color-popover';
    colorPop.className = 'miro-sub-popover hidden';
    colorPop.innerHTML = MIRO_BRANCH_COLORS.map(
      (hex) =>
        `<button type="button" data-miro-color="${hex}" style="width:22px;height:22px;border-radius:50%;background:${hex};border:2px solid #ffffff;box-shadow:0 0 0 1px #cbd5e1;cursor:pointer;"></button>`
    ).join('');
    document.body.appendChild(colorPop);
    this.colorPopEl = colorPop;

    // On-Canvas Interactive Overlay Container for '+', '⊖', and Numbered Collapse Badges
    const overlayControls = document.createElement('div');
    overlayControls.id = 'miro-mm-overlay-controls';
    overlayControls.className = 'miro-mm-overlay-controls';
    document.body.appendChild(overlayControls);
    this.overlayControlsEl = overlayControls;

    this.bindToolbarEvents();
  }

  bindToolbarEvents() {
    const toggleSubPop = (name, popEl, anchorBtn) => {
      const willOpen = this.activeSubPopover !== name;
      this.closeSubPopovers();
      if (willOpen && popEl && anchorBtn) {
        this.activeSubPopover = name;
        const r = anchorBtn.getBoundingClientRect();
        popEl.style.left = `${Math.max(10, Math.round(r.left))}px`;
        popEl.style.top = `${Math.round(r.bottom + 8)}px`;
        popEl.classList.remove('hidden');
      }
    };

    const shapeBtn = document.getElementById('btn-miro-shape-trigger');
    shapeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSubPop('shape', this.shapePopEl, shapeBtn);
    });

    const layoutBtn = document.getElementById('btn-miro-layout-trigger');
    layoutBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSubPop('layout', this.layoutPopEl, layoutBtn);
    });

    const colorBtn = document.getElementById('btn-miro-color-trigger');
    colorBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSubPop('color', this.colorPopEl, colorBtn);
    });

    this.shapePopEl?.querySelectorAll('[data-miro-shape]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shape = btn.getAttribute('data-miro-shape');
        this.closeSubPopovers();
        this.updateSelectedNodesMeta({ shape });
      });
    });

    this.layoutPopEl?.querySelectorAll('[data-miro-orient]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const orientation = btn.getAttribute('data-miro-orient');
        this.closeSubPopovers();
        this.applyTreeOrientationAndRouting({ orientation });
      });
    });

    this.layoutPopEl?.querySelectorAll('[data-miro-routing]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const routing = btn.getAttribute('data-miro-routing');
        this.closeSubPopovers();
        this.applyTreeOrientationAndRouting({ routing });
      });
    });

    this.colorPopEl?.querySelectorAll('[data-miro-color]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const branchColor = btn.getAttribute('data-miro-color');
        this.closeSubPopovers();
        this.updateSelectedNodesMeta({ branchColor });
      });
    });

    document.getElementById('btn-miro-auto-switch')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (!active || !isMindmapNode(active)) return;
      const nextAuto = !active.mindmapMeta?.autoLayout;
      this.canvas.getObjects().forEach((o) => {
        if (isMindmapNode(o)) o.mindmapMeta.autoLayout = nextAuto;
      });
      if (nextAuto) {
        this.autoLayoutTree();
      }
      this.syncFloatingUI();
    });

    document.getElementById('btn-miro-font-up')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (!active || !isMindmapNode(active)) return;
      const cur = Number(active.mindmapMeta?.fontSize) || 18;
      this.updateSelectedNodesMeta({ fontSize: Math.min(48, cur + 2) });
    });

    document.getElementById('btn-miro-font-down')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (!active || !isMindmapNode(active)) return;
      const cur = Number(active.mindmapMeta?.fontSize) || 18;
      this.updateSelectedNodesMeta({ fontSize: Math.max(12, cur - 2) });
    });

    document.getElementById('btn-miro-bold')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (!active || !isMindmapNode(active)) return;
      const nextWeight = active.mindmapMeta?.fontWeight === 'bold' ? 'normal' : 'bold';
      this.updateSelectedNodesMeta({ fontWeight: nextWeight });
    });

    document.getElementById('btn-miro-open-templates')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleTemplatesModal(true);
    });

    document.getElementById('btn-miro-lock')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.boardManager.toggleLockActive();
      this.syncFloatingUI();
    });
  }

  closeSubPopovers() {
    this.activeSubPopover = null;
    this.shapePopEl?.classList.add('hidden');
    this.layoutPopEl?.classList.add('hidden');
    this.colorPopEl?.classList.add('hidden');
  }

  getNodeById(nodeId) {
    if (!nodeId) return null;
    return this.canvas
      .getObjects()
      .find((o) => isMindmapNode(o) && (o.mindmapMeta?.nodeId === nodeId || o.omniId === nodeId));
  }

  getNodeWorldCenter(nodeObj) {
    const w = (nodeObj.width || 120) * (nodeObj.scaleX || 1);
    const h = (nodeObj.height || 40) * (nodeObj.scaleY || 1);
    return {
      cx: (nodeObj.left || 0) + w / 2,
      cy: (nodeObj.top || 0) + h / 2,
      width: w,
      height: h,
      left: nodeObj.left || 0,
      top: nodeObj.top || 0
    };
  }

  /**
   * Converts a world coordinate `(wx, wy)` directly to fixed viewport screen coordinates `(clientX, clientY)`
   * using `canvas.viewportTransform` — 100% immune to zoom/pan offset bugs!
   */
  worldToClientCoords(wx, wy) {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
    return {
      x: rect.left + (wx * zoom + vpt[4]),
      y: rect.top + (wy * zoom + vpt[5]),
      zoom
    };
  }

  /**
   * Spawns any of the 6 Miro Mind Map templates from `image_01cfc3.png`
   */
  spawnMindmapFromTemplate(tplId = 'horiz-curved') {
    this.closeInlineNodeEditor(true);

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const centerWorldX = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const centerWorldY = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    const isVert = tplId.startsWith('vert-');
    const isBilateral = tplId.startsWith('bilateral-');
    const routing = tplId.endsWith('elbow') ? 'elbow' : 'curved';
    const orientation = isVert ? 'vertical' : 'horizontal';

    const rootCx = isBilateral ? centerWorldX : isVert ? centerWorldX : centerWorldX - 240;
    const rootCy = isVert ? centerWorldY - 160 : centerWorldY;

    const rootNode = buildMindmapNodeGroup({
      text: '',
      shape: 'pill',
      branchColor: '#818cf8',
      isRoot: true,
      orientation,
      routing,
      cx: rootCx,
      cy: rootCy
    });
    const rootId = rootNode.mindmapMeta.nodeId;
    this.canvas.add(rootNode);

    const colors = ['#ec4899', '#3b82f6', '#d946ef', '#8b5cf6'];

    if (isBilateral) {
      const sides = [
        { side: 'left', dx: -220, dy: -80, color: '#ef4444' },
        { side: 'left', dx: -220, dy: 0, color: '#ec4899' },
        { side: 'left', dx: -220, dy: 80, color: '#8b5cf6' },
        { side: 'right', dx: 220, dy: -80, color: '#f97316' },
        { side: 'right', dx: 220, dy: 0, color: '#3b82f6' },
        { side: 'right', dx: 220, dy: 80, color: '#10b981' }
      ];
      sides.forEach((spec) => {
        const cNode = buildMindmapNodeGroup({
          text: '',
          shape: 'none',
          branchColor: spec.color,
          parentId: rootId,
          treeId: rootId,
          side: spec.side,
          orientation: 'horizontal',
          routing,
          cx: rootCx + spec.dx,
          cy: rootCy + spec.dy
        });
        this.canvas.add(cNode);
        const conn = buildMindmapConnectorPath(rootNode, cNode, {
          orientation: 'horizontal',
          routing,
          branchColor: spec.color
        });
        if (conn) {
          this.canvas.add(conn);
          this.canvas.sendToBack(conn);
        }
      });
    } else if (isVert) {
      const xs = [-225, -75, 75, 225];
      xs.forEach((dx, idx) => {
        const bColor = colors[idx % colors.length];
        const l1Node = buildMindmapNodeGroup({
          text: '',
          shape: 'none',
          branchColor: bColor,
          parentId: rootId,
          treeId: rootId,
          side: 'bottom',
          orientation: 'vertical',
          routing,
          cx: rootCx + dx,
          cy: rootCy + 130
        });
        const l2Node = buildMindmapNodeGroup({
          text: '',
          shape: 'none',
          branchColor: bColor,
          parentId: l1Node.mindmapMeta.nodeId,
          treeId: rootId,
          side: 'bottom',
          orientation: 'vertical',
          routing,
          cx: rootCx + dx,
          cy: rootCy + 240
        });
        this.canvas.add(l1Node, l2Node);
        const c1 = buildMindmapConnectorPath(rootNode, l1Node, {
          orientation: 'vertical',
          routing,
          branchColor: bColor
        });
        const c2 = buildMindmapConnectorPath(l1Node, l2Node, {
          orientation: 'vertical',
          routing,
          branchColor: bColor
        });
        if (c1) {
          this.canvas.add(c1);
          this.canvas.sendToBack(c1);
        }
        if (c2) {
          this.canvas.add(c2);
          this.canvas.sendToBack(c2);
        }
      });
    } else {
      // Standard Miro Horizontal Mind Map (`image_01cc3c.png`: Root Pill -> 4 Level-1 + 4 Level-2 borderless nodes)
      const ys = [-105, -35, 35, 105];
      ys.forEach((dy, idx) => {
        const bColor = colors[idx % colors.length];
        const l1Node = buildMindmapNodeGroup({
          text: '',
          shape: 'none',
          branchColor: bColor,
          parentId: rootId,
          treeId: rootId,
          side: 'right',
          orientation: 'horizontal',
          routing,
          cx: rootCx + 240,
          cy: rootCy + dy
        });
        const l2Node = buildMindmapNodeGroup({
          text: '',
          shape: 'none',
          branchColor: bColor,
          parentId: l1Node.mindmapMeta.nodeId,
          treeId: rootId,
          side: 'right',
          orientation: 'horizontal',
          routing,
          cx: rootCx + 460,
          cy: rootCy + dy
        });
        this.canvas.add(l1Node, l2Node);
        const c1 = buildMindmapConnectorPath(rootNode, l1Node, {
          orientation: 'horizontal',
          routing,
          branchColor: bColor
        });
        const c2 = buildMindmapConnectorPath(l1Node, l2Node, {
          orientation: 'horizontal',
          routing,
          branchColor: bColor
        });
        if (c1) {
          this.canvas.add(c1);
          this.canvas.sendToBack(c1);
        }
        if (c2) {
          this.canvas.add(c2);
          this.canvas.sendToBack(c2);
        }
      });
    }

    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.setActiveObject(rootNode);
    this.toolbarDismissed = false;
    this.canvas.requestRenderAll();
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState(`mindmap:template-${tplId}`);
    this.boardManager.scheduleThumbnailUpdate();
    this.syncFloatingUI();
  }

  /**
   * Spawns a connected child node from `parentNode` on `side` ('right' | 'left' | 'bottom')
   */
  spawnConnectedChildNode(parentNode, side = null, openEditor = true) {
    if (!parentNode || !isMindmapNode(parentNode)) return null;
    this.closeInlineNodeEditor(true);

    const pMeta = parentNode.mindmapMeta || {};
    if (pMeta.collapsed) {
      this.toggleCollapseBranch(parentNode, false);
    }

    const pCenter = this.getNodeWorldCenter(parentNode);
    const orientation = pMeta.orientation || 'horizontal';
    const effectiveSide =
      side || (orientation === 'vertical' ? 'bottom' : pMeta.side || 'right');

    const stepX = effectiveSide === 'left' ? -220 : 220;
    const stepY = 70;

    // Count existing direct children on the same side to pick a non-overlapping Y/X slot
    const allNodes = this.canvas.getObjects().filter(isMindmapNode);
    const parentId = pMeta.nodeId || parentNode.omniId;
    const siblings = allNodes.filter(
      (n) => n.mindmapMeta?.parentId === parentId && (n.mindmapMeta?.side || 'right') === effectiveSide
    );

    let targetCx = pCenter.cx + (orientation === 'vertical' ? 0 : stepX);
    let targetCy = pCenter.cy + (orientation === 'vertical' ? 125 : 0);

    if (siblings.length > 0) {
      const lastSib = siblings[siblings.length - 1];
      const lastC = this.getNodeWorldCenter(lastSib);
      if (orientation === 'vertical') {
        targetCx = lastC.cx + 165;
        targetCy = lastC.cy;
      } else {
        targetCx = lastC.cx;
        targetCy = lastC.cy + stepY;
      }
    }

    const branchColor = pMeta.isRoot
      ? MIRO_BRANCH_COLORS[siblings.length % MIRO_BRANCH_COLORS.length]
      : pMeta.branchColor || '#ec4899';

    const newNode = buildMindmapNodeGroup({
      text: '',
      shape: 'none',
      branchColor,
      parentId,
      treeId: pMeta.treeId || parentId,
      side: effectiveSide,
      orientation,
      routing: pMeta.routing || 'curved',
      autoLayout: pMeta.autoLayout !== false,
      cx: targetCx,
      cy: targetCy
    });

    const conn = buildMindmapConnectorPath(parentNode, newNode, {
      orientation,
      routing: pMeta.routing || 'curved',
      branchColor
    });

    this.canvas.add(newNode);
    if (conn) {
      this.canvas.add(conn);
      this.canvas.sendToBack(conn);
    }

    if (pMeta.autoLayout !== false) {
      this.autoLayoutTree(pMeta.treeId);
    } else {
      this.rebuildAllConnectorsOnBoard();
    }

    this.canvas.setActiveObject(newNode);
    this.toolbarDismissed = false;
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(newNode);
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState('mindmap:child-added');
    this.boardManager.scheduleThumbnailUpdate();
    this.syncFloatingUI();

    if (openEditor) {
      setTimeout(() => {
        this.openInlineNodeEditor(newNode);
      }, 25);
    }
    return newNode;
  }

  /**
   * Returns all descendant nodes of `parentNodeId` in the Mind Map tree.
   */
  getDescendantsOfNode(parentNodeId) {
    const allNodes = this.canvas.getObjects().filter(isMindmapNode);
    const descendants = [];
    const queue = [parentNodeId];
    const visited = new Set([parentNodeId]);

    while (queue.length > 0) {
      const currId = queue.shift();
      allNodes.forEach((n) => {
        const nId = n.mindmapMeta?.nodeId || n.omniId;
        if (n.mindmapMeta?.parentId === currId && !visited.has(nId)) {
          visited.add(nId);
          descendants.push(n);
          queue.push(nId);
        }
      });
    }
    return descendants;
  }

  /**
   * Collapses or expands all descendants of `nodeObj` (Matches Reference Images 6 & 8:
   * clicking `⊖` hides descendants and shows the numbered count badge `(1)`).
   */
  toggleCollapseBranch(nodeObj, forceCollapsed = null) {
    if (!nodeObj || !nodeObj.mindmapMeta) return;
    const nodeId = nodeObj.mindmapMeta.nodeId || nodeObj.omniId;
    const nextCollapsed =
      typeof forceCollapsed === 'boolean'
        ? forceCollapsed
        : !nodeObj.mindmapMeta.collapsed;

    nodeObj.mindmapMeta.collapsed = nextCollapsed;

    // Recompute visibility for all nodes in the canvas based on whether any ancestor is collapsed
    const allNodes = this.canvas.getObjects().filter(isMindmapNode);
    const nodeById = new Map();
    allNodes.forEach((n) => nodeById.set(n.mindmapMeta?.nodeId || n.omniId, n));

    allNodes.forEach((n) => {
      let ancestorId = n.mindmapMeta?.parentId;
      let hidden = false;
      let guard = 0;
      while (ancestorId && guard < 30) {
        const anc = nodeById.get(ancestorId);
        if (!anc) break;
        if (anc.mindmapMeta?.collapsed) {
          hidden = true;
          break;
        }
        ancestorId = anc.mindmapMeta?.parentId;
        guard += 1;
      }
      n.mindmapMeta.hiddenByCollapse = hidden;
      n.set('visible', !hidden);
    });

    if (nodeObj.mindmapMeta.autoLayout !== false) {
      this.autoLayoutTree(nodeObj.mindmapMeta.treeId);
    } else {
      this.rebuildAllConnectorsOnBoard();
    }

    this.canvas.setActiveObject(nodeObj);
    this.canvas.requestRenderAll();
    historyManager.saveState('mindmap:collapse-toggled');
    this.boardManager.scheduleThumbnailUpdate();
    this.syncFloatingUI();
  }

  /**
   * Recomputes all Mind Map connectors on the board so they stay attached to node ports at 60 FPS.
   */
  rebuildAllConnectorsOnBoard() {
    const objects = [...this.canvas.getObjects()];
    const nodeMap = new Map();

    objects.forEach((obj) => {
      if (isMindmapNode(obj)) {
        const id = obj.mindmapMeta?.nodeId || obj.omniId;
        nodeMap.set(id, obj);
      }
    });

    objects.forEach((obj) => {
      if (!isMindmapConnector(obj)) return;
      const meta = obj.connectorMeta || {};
      const fromNode = nodeMap.get(meta.fromNodeId);
      const toNode = nodeMap.get(meta.toNodeId);

      if (!fromNode || !toNode) {
        this.canvas.remove(obj);
        return;
      }

      const rebuiltConn = buildMindmapConnectorPath(fromNode, toNode, {
        ...meta,
        orientation: fromNode.mindmapMeta?.orientation || meta.orientation,
        routing: toNode.mindmapMeta?.routing || fromNode.mindmapMeta?.routing || meta.routing,
        branchColor: toNode.mindmapMeta?.branchColor || meta.branchColor
      });

      this.canvas.remove(obj);
      if (rebuiltConn) {
        this.canvas.add(rebuiltConn);
        this.canvas.sendToBack(rebuiltConn);
      }
    });
  }

  applyTreeOrientationAndRouting({ orientation = null, routing = null }) {
    const nodes = this.canvas.getObjects().filter(isMindmapNode);
    nodes.forEach((n) => {
      if (orientation) n.mindmapMeta.orientation = orientation;
      if (routing) n.mindmapMeta.routing = routing;
    });

    if (orientation) {
      this.autoLayoutTree();
    } else {
      this.rebuildAllConnectorsOnBoard();
      this.canvas.requestRenderAll();
    }
    historyManager.saveState('mindmap:layout-updated');
    this.boardManager.scheduleThumbnailUpdate();
    this.syncFloatingUI();
  }

  /**
   * Clean Miro-style hierarchical tree auto-layout (supports Horizontal, Vertical & Bilateral trees).
   */
  autoLayoutTree() {
    const visibleNodes = this.canvas
      .getObjects()
      .filter((o) => isMindmapNode(o) && !o.mindmapMeta?.hiddenByCollapse);
    if (visibleNodes.length < 2) {
      this.rebuildAllConnectorsOnBoard();
      return;
    }

    const rootNode =
      visibleNodes.find((n) => n.mindmapMeta?.isRoot) ||
      visibleNodes.find((n) => !n.mindmapMeta?.parentId) ||
      visibleNodes[0];

    const rootId = rootNode.mindmapMeta?.nodeId || rootNode.omniId;
    const rootCenter = this.getNodeWorldCenter(rootNode);
    const orientation = rootNode.mindmapMeta?.orientation || 'horizontal';

    const childrenMap = new Map();
    visibleNodes.forEach((n) => {
      childrenMap.set(n.mindmapMeta?.nodeId || n.omniId, []);
    });
    visibleNodes.forEach((n) => {
      const pId = n.mindmapMeta?.parentId;
      const nId = n.mindmapMeta?.nodeId || n.omniId;
      if (pId && childrenMap.has(pId) && nId !== pId) {
        childrenMap.get(pId).push(n);
      }
    });

    if (orientation === 'vertical') {
      const gapX = 165;
      const gapY = 115;
      const visited = new Set([rootId]);

      const measureWidth = (nObj) => {
        const nId = nObj.mindmapMeta?.nodeId || nObj.omniId;
        const kids = (childrenMap.get(nId) || []).filter(
          (k) => !visited.has(k.mindmapMeta?.nodeId || k.omniId)
        );
        if (kids.length === 0) return gapX;
        return kids.reduce((sum, k) => sum + measureWidth(k), 0);
      };

      const totalW = measureWidth(rootNode);
      const placeVertical = (nObj, cx, cy) => {
        const nId = nObj.mindmapMeta?.nodeId || nObj.omniId;
        const w = (nObj.width || 120) * (nObj.scaleX || 1);
        const h = (nObj.height || 40) * (nObj.scaleY || 1);
        nObj.set({ left: Math.round(cx - w / 2), top: Math.round(cy - h / 2) });
        nObj.setCoords();

        const kids = childrenMap.get(nId) || [];
        if (kids.length === 0) return;

        const span = kids.reduce((s, k) => s + measureWidth(k), 0);
        let curX = cx - span / 2;
        kids.forEach((kid) => {
          const kw = measureWidth(kid);
          placeVertical(kid, curX + kw / 2, cy + gapY);
          curX += kw;
        });
      };

      placeVertical(rootNode, rootCenter.cx, rootCenter.cy);
    } else {
      // Horizontal layout (supports both right-only and bilateral left+right branches)
      const gapX = 225;
      const gapY = 68;

      const layoutSide = (sideKids, dirSign) => {
        if (sideKids.length === 0) return;

        const measureHeight = (nObj) => {
          const nId = nObj.mindmapMeta?.nodeId || nObj.omniId;
          const kids = childrenMap.get(nId) || [];
          if (kids.length === 0) return gapY;
          return kids.reduce((sum, k) => sum + measureHeight(k), 0);
        };

        const totalH = sideKids.reduce((sum, k) => sum + measureHeight(k), 0);
        let curY = rootCenter.cy - totalH / 2;

        const placeHoriz = (nObj, depth, topSlotY, slotH) => {
          const cy = topSlotY + slotH / 2;
          const cx = rootCenter.cx + dirSign * depth * gapX;
          const w = (nObj.width || 120) * (nObj.scaleX || 1);
          const h = (nObj.height || 40) * (nObj.scaleY || 1);
          nObj.set({ left: Math.round(cx - w / 2), top: Math.round(cy - h / 2) });
          nObj.setCoords();

          const nId = nObj.mindmapMeta?.nodeId || nObj.omniId;
          const kids = childrenMap.get(nId) || [];
          let childTop = topSlotY;
          kids.forEach((kid) => {
            const kh = measureHeight(kid);
            placeHoriz(kid, depth + 1, childTop, kh);
            childTop += kh;
          });
        };

        sideKids.forEach((kid) => {
          const kh = measureHeight(kid);
          placeHoriz(kid, 1, curY, kh);
          curY += kh;
        });
      };

      const rootKids = childrenMap.get(rootId) || [];
      const leftKids = rootKids.filter((k) => k.mindmapMeta?.side === 'left');
      const rightKids = rootKids.filter((k) => k.mindmapMeta?.side !== 'left');

      layoutSide(leftKids, -1);
      layoutSide(rightKids, 1);
    }

    this.rebuildAllConnectorsOnBoard();
    this.canvas.requestRenderAll();
  }

  updateSelectedNodesMeta(metaPatch = {}) {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const targetNodes = items.filter(isMindmapNode);
    if (targetNodes.length === 0) return;

    this.canvas.discardActiveObject();
    const rebuiltNodes = [];

    targetNodes.forEach((node) => {
      const center = this.getNodeWorldCenter(node);
      const nextMeta = {
        ...node.mindmapMeta,
        ...metaPatch,
        cx: center.cx,
        cy: center.cy
      };
      const rebuilt = buildMindmapNodeGroup(nextMeta);
      rebuilt.set({
        omniId: node.omniId,
        omniLocked: node.omniLocked,
        infiniteCloner: node.infiniteCloner
      });
      applyObjectInteractionState(rebuilt);

      const idx = this.canvas.getObjects().indexOf(node);
      this.canvas.remove(node);
      if (idx >= 0) {
        this.canvas.insertAt(rebuilt, idx, false);
      } else {
        this.canvas.add(rebuilt);
      }
      rebuiltNodes.push(rebuilt);

      // If branchColor changed on a parent node, propagate color to its un-customized child connectors
      if (metaPatch.branchColor && !node.mindmapMeta?.isRoot) {
        const desc = this.getDescendantsOfNode(node.mindmapMeta.nodeId);
        desc.forEach((d) => {
          d.mindmapMeta.branchColor = metaPatch.branchColor;
        });
      }
    });

    if (rebuiltNodes.length === 1) {
      this.canvas.setActiveObject(rebuiltNodes[0]);
    } else if (rebuiltNodes.length > 1) {
      const sel = new window.fabric.ActiveSelection(rebuiltNodes, { canvas: this.canvas });
      this.canvas.setActiveObject(sel);
    }

    this.rebuildAllConnectorsOnBoard();
    this.canvas.requestRenderAll();
    historyManager.saveState('mindmap:node-styled');
    this.boardManager.scheduleThumbnailUpdate();
    this.syncFloatingUI();
  }

  openInlineNodeEditor(nodeObj) {
    this.closeInlineNodeEditor(true);
    if (!nodeObj || !isMindmapNode(nodeObj) || nodeObj.omniLocked) return;

    const c = this.getNodeWorldCenter(nodeObj);
    const screenPt = this.worldToClientCoords(c.cx, c.cy);
    const zoom = screenPt.zoom;

    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'miro-mm-inline-input';
    inp.value = nodeObj.mindmapMeta?.text || '';
    inp.placeholder = 'Type something';

    const w = Math.max(130, Math.round(c.width * zoom + 20));
    const h = Math.max(34, Math.round(c.height * zoom + 6));
    const dark = isBoardDark();

    Object.assign(inp.style, {
      left: `${Math.round(screenPt.x - w / 2)}px`,
      top: `${Math.round(screenPt.y - h / 2)}px`,
      width: `${w}px`,
      height: `${h}px`,
      fontSize: `${Math.max(12, Math.round((nodeObj.mindmapMeta?.fontSize || 18) * zoom))}px`,
      fontWeight: nodeObj.mindmapMeta?.fontWeight || 'normal',
      color: dark ? '#f8fafc' : '#111827',
      background: dark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)',
      border: `2px solid ${nodeObj.mindmapMeta?.branchColor || '#6366f1'}`,
      borderRadius: '8px'
    });

    this.activeEditorEl = inp;
    this.activeEditingNode = nodeObj;

    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        this.closeInlineNodeEditor(true);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const updated = this.closeInlineNodeEditor(true) || nodeObj;
        this.spawnConnectedChildNode(updated, null, true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.closeInlineNodeEditor(false);
      }
    });

    inp.addEventListener('blur', () => {
      this.closeInlineNodeEditor(true);
    });

    document.body.appendChild(inp);
    setTimeout(() => {
      inp.focus();
      inp.select();
    }, 15);
  }

  closeInlineNodeEditor(commit = true) {
    if (!this.activeEditorEl) return null;
    const inp = this.activeEditorEl;
    const targetNode = this.activeEditingNode;
    this.activeEditorEl = null;
    this.activeEditingNode = null;

    const nextText = (inp.value || '').trim();
    inp.remove();

    if (
      commit &&
      targetNode &&
      targetNode.mindmapMeta &&
      this.canvas.getObjects().includes(targetNode)
    ) {
      if (targetNode.mindmapMeta.text !== nextText) {
        const center = this.getNodeWorldCenter(targetNode);
        const nextMeta = {
          ...targetNode.mindmapMeta,
          text: nextText,
          cx: center.cx,
          cy: center.cy
        };
        const rebuilt = buildMindmapNodeGroup(nextMeta);
        rebuilt.set({
          omniId: targetNode.omniId,
          omniLocked: targetNode.omniLocked,
          infiniteCloner: targetNode.infiniteCloner
        });
        applyObjectInteractionState(rebuilt);

        const idx = this.canvas.getObjects().indexOf(targetNode);
        this.canvas.remove(targetNode);
        if (idx >= 0) {
          this.canvas.insertAt(rebuilt, idx, false);
        } else {
          this.canvas.add(rebuilt);
        }
        this.canvas.setActiveObject(rebuilt);

        if (nextMeta.autoLayout !== false) {
          this.autoLayoutTree(nextMeta.treeId);
        } else {
          this.rebuildAllConnectorsOnBoard();
        }
        this.canvas.requestRenderAll();
        historyManager.saveState('mindmap:text-edited');
        this.boardManager.scheduleThumbnailUpdate();
        this.syncFloatingUI();
        return rebuilt;
      }
    }
    return targetNode;
  }

  /**
   * Renders the Miro-style floating toolbar, '+', '⊖' collapse buttons, and numbered count badges
   * at exact viewport-transformed coordinates.
   */
  syncFloatingUI() {
    if (!this.toolbarEl || !this.overlayControlsEl) return;
    this.overlayControlsEl.innerHTML = '';

    const state = store.getState();
    if (state.presentationMode) {
      this.toolbarEl.classList.add('hidden');
      this.closeSubPopovers();
      return;
    }

    // 1. Render numbered collapse badges (e.g. '1', '3' in `image_01c81f.png`) for ANY collapsed node on the board
    const allNodes = this.canvas
      .getObjects()
      .filter((o) => isMindmapNode(o) && o.visible && !o.mindmapMeta?.hiddenByCollapse);

    allNodes.forEach((node) => {
      const meta = node.mindmapMeta || {};
      if (meta.collapsed) {
        const descendants = this.getDescendantsOfNode(meta.nodeId || node.omniId);
        if (descendants.length > 0) {
          const c = this.getNodeWorldCenter(node);
          const isLeft = meta.side === 'left';
          const isVert = meta.orientation === 'vertical';
          const badgeWx = isVert ? c.cx : isLeft ? c.left - 24 : c.left + c.width + 24;
          const badgeWy = isVert ? c.top + c.height + 24 : c.cy;
          const sp = this.worldToClientCoords(badgeWx, badgeWy);

          const badge = document.createElement('button');
          badge.type = 'button';
          badge.className = 'miro-branch-count-badge';
          badge.style.background = meta.branchColor || '#ec4899';
          badge.style.left = `${Math.round(sp.x)}px`;
          badge.style.top = `${Math.round(sp.y)}px`;
          badge.title = `Click to expand ${descendants.length} hidden branch node(s)`;
          badge.textContent = String(descendants.length);
          badge.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleCollapseBranch(node, false);
          });
          this.overlayControlsEl.appendChild(badge);
        }
      }
    });

    // 2. If a Mind Map node is selected, show the Miro floating toolbar + '+' and '⊖' controls
    const active = this.canvas.getActiveObject();
    if (!active || this.toolbarDismissed) {
      this.toolbarEl.classList.add('hidden');
      this.closeSubPopovers();
      return;
    }

    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const mmNodes = items.filter(isMindmapNode);
    if (mmNodes.length === 0) {
      this.toolbarEl.classList.add('hidden');
      this.closeSubPopovers();
      return;
    }

    const primary = mmNodes[0];
    const meta = primary.mindmapMeta || {};

    // Sync toolbar state indicators
    const autoPill = document.getElementById('miro-auto-switch-pill');
    if (autoPill) autoPill.classList.toggle('on', meta.autoLayout !== false);

    const colorCircle = document.getElementById('miro-color-circle-indicator');
    if (colorCircle) {
      colorCircle.style.borderColor = meta.branchColor || '#818cf8';
      colorCircle.style.background = hexToRgba(meta.branchColor || '#818cf8', 0.25);
    }

    const fSizeLabel = document.getElementById('label-miro-fontsize');
    if (fSizeLabel) fSizeLabel.textContent = String(meta.fontSize || 18);

    this.shapePopEl?.querySelectorAll('[data-miro-shape]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-miro-shape') === meta.shape);
    });
    this.layoutPopEl?.querySelectorAll('[data-miro-orient]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-miro-orient') === meta.orientation);
    });
    this.layoutPopEl?.querySelectorAll('[data-miro-routing]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-miro-routing') === meta.routing);
    });

    const c = this.getNodeWorldCenter(primary);
    const topCenterScreen = this.worldToClientCoords(c.cx, c.top);

    this.toolbarEl.classList.remove('hidden');
    const tbW = this.toolbarEl.offsetWidth || 380;
    const tbLeft = Math.max(10, Math.min(window.innerWidth - tbW - 10, topCenterScreen.x - tbW / 2));
    const tbTop = Math.max(54, topCenterScreen.y - 54);

    this.toolbarEl.style.left = `${Math.round(tbLeft)}px`;
    this.toolbarEl.style.top = `${Math.round(tbTop)}px`;

    // 3. Render '+' and '⊖' controls around the selected single Mind Map node (Matches Images 3, 6, 7)
    if (mmNodes.length === 1 && !primary.omniLocked) {
      const descendants = this.getDescendantsOfNode(meta.nodeId || primary.omniId);
      const isVert = meta.orientation === 'vertical';
      const isLeft = meta.side === 'left';

      if (meta.isRoot && !isVert) {
        // Root node in Horizontal mode gets a '+' on the Right and a secondary '+' on the Left (like Image 3!)
        const rightPt = this.worldToClientCoords(c.left + c.width + 16, c.cy);
        const leftPt = this.worldToClientCoords(c.left - 16, c.cy);

        const rightPlus = document.createElement('button');
        rightPlus.type = 'button';
        rightPlus.className = 'miro-node-plus-btn';
        rightPlus.style.left = `${Math.round(rightPt.x)}px`;
        rightPlus.style.top = `${Math.round(rightPt.y)}px`;
        rightPlus.textContent = '+';
        rightPlus.title = 'Add Branch to Right (Tab)';
        rightPlus.addEventListener('click', (e) => {
          e.stopPropagation();
          this.spawnConnectedChildNode(primary, 'right', true);
        });

        const leftPlus = document.createElement('button');
        leftPlus.type = 'button';
        leftPlus.className = 'miro-node-plus-btn secondary';
        leftPlus.style.left = `${Math.round(leftPt.x)}px`;
        leftPlus.style.top = `${Math.round(leftPt.y)}px`;
        leftPlus.textContent = '+';
        leftPlus.title = 'Add Branch to Left';
        leftPlus.addEventListener('click', (e) => {
          e.stopPropagation();
          this.spawnConnectedChildNode(primary, 'left', true);
        });

        this.overlayControlsEl.append(rightPlus, leftPlus);
      } else {
        const dirSign = isLeft ? -1 : 1;
        // If node has children and is not collapsed, show '⊖' (collapse) and '+' side by side (like Image 6!)
        if (descendants.length > 0 && !meta.collapsed) {
          const minusWx = isVert ? c.cx - 14 : isLeft ? c.left - 18 : c.left + c.width + 18;
          const minusWy = isVert ? c.top + c.height + 18 : c.cy;
          const minusPt = this.worldToClientCoords(minusWx, minusWy);

          const minusBtn = document.createElement('button');
          minusBtn.type = 'button';
          minusBtn.className = 'miro-branch-collapse-btn';
          minusBtn.style.borderColor = meta.branchColor || '#ec4899';
          minusBtn.style.color = meta.branchColor || '#ec4899';
          minusBtn.style.left = `${Math.round(minusPt.x)}px`;
          minusBtn.style.top = `${Math.round(minusPt.y)}px`;
          minusBtn.textContent = '−';
          minusBtn.title = 'Collapse Branch';
          minusBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleCollapseBranch(primary, true);
          });
          this.overlayControlsEl.appendChild(minusBtn);

          const plusWx = isVert ? c.cx + 14 : minusWx + dirSign * 26;
          const plusWy = minusWy;
          const plusPt = this.worldToClientCoords(plusWx, plusWy);

          const plusBtn = document.createElement('button');
          plusBtn.type = 'button';
          plusBtn.className = 'miro-node-plus-btn';
          plusBtn.style.left = `${Math.round(plusPt.x)}px`;
          plusBtn.style.top = `${Math.round(plusPt.y)}px`;
          plusBtn.textContent = '+';
          plusBtn.title = 'Add Child Node (Tab)';
          plusBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.spawnConnectedChildNode(primary, meta.side || 'right', true);
          });
          this.overlayControlsEl.appendChild(plusBtn);
        } else if (!meta.collapsed) {
          // Leaf node: show blue '+' button on its outgoing side (like Image 7!)
          const plusWx = isVert ? c.cx : isLeft ? c.left - 22 : c.left + c.width + 22;
          const plusWy = isVert ? c.top + c.height + 22 : c.cy;
          const plusPt = this.worldToClientCoords(plusWx, plusWy);

          const plusBtn = document.createElement('button');
          plusBtn.type = 'button';
          plusBtn.className = 'miro-node-plus-btn';
          plusBtn.style.left = `${Math.round(plusPt.x)}px`;
          plusBtn.style.top = `${Math.round(plusPt.y)}px`;
          plusBtn.textContent = '+';
          plusBtn.title = 'Add Child Node (Tab)';
          plusBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.spawnConnectedChildNode(primary, meta.side || 'right', true);
          });
          this.overlayControlsEl.appendChild(plusBtn);
        }
      }
    }
  }

  refreshAllNodesThemeContrast() {
    const nodes = [...this.canvas.getObjects()].filter(isMindmapNode);
    if (nodes.length === 0) return;

    nodes.forEach((node) => {
      const center = this.getNodeWorldCenter(node);
      const rebuilt = buildMindmapNodeGroup({
        ...node.mindmapMeta,
        cx: center.cx,
        cy: center.cy
      });
      rebuilt.set({
        omniId: node.omniId,
        omniLocked: node.omniLocked,
        infiniteCloner: node.infiniteCloner,
        visible: node.visible
      });
      applyObjectInteractionState(rebuilt);
      const idx = this.canvas.getObjects().indexOf(node);
      this.canvas.remove(node);
      if (idx >= 0) {
        this.canvas.insertAt(rebuilt, idx, false);
      } else {
        this.canvas.add(rebuilt);
      }
    });

    this.rebuildAllConnectorsOnBoard();
    this.canvas.requestRenderAll();
  }

  bindCanvasAndKeyboardEvents() {
    const onSelect = () => {
      this.toolbarDismissed = false;
      this.closeSubPopovers();
      this.syncFloatingUI();
    };

    this.canvas.on('selection:created', onSelect);
    this.canvas.on('selection:updated', onSelect);
    this.canvas.on('selection:cleared', () => {
      this.closeInlineNodeEditor(true);
      this.closeSubPopovers();
      this.syncFloatingUI();
    });

    const scheduleLiveConnectorUpdate = (opt) => {
      const target = opt?.target;
      if (!target) return;
      const hasMmNode =
        isMindmapNode(target) ||
        (target.type === 'activeSelection' && target.getObjects().some(isMindmapNode));
      if (!hasMmNode) return;

      this.toolbarDismissed = true;
      this.closeSubPopovers();
      this.syncFloatingUI();

      if (this.connectorRafId) return;
      this.connectorRafId = requestAnimationFrame(() => {
        this.connectorRafId = null;
        this.rebuildAllConnectorsOnBoard();
        this.canvas.requestRenderAll();
      });
    };

    this.canvas.on('object:moving', scheduleLiveConnectorUpdate);
    this.canvas.on('object:scaling', scheduleLiveConnectorUpdate);

    this.canvas.on('object:modified', (opt) => {
      const target = opt?.target;
      if (!target) return;
      const hasMmNode =
        isMindmapNode(target) ||
        (target.type === 'activeSelection' && target.getObjects().some(isMindmapNode));
      if (hasMmNode) {
        this.toolbarDismissed = false;
        this.rebuildAllConnectorsOnBoard();
        this.syncFloatingUI();
        this.canvas.requestRenderAll();
      }
    });

    this.canvas.on('object:removed', (opt) => {
      if (isMindmapNode(opt?.target)) {
        this.rebuildAllConnectorsOnBoard();
        this.syncFloatingUI();
      }
    });

    this.canvas.on('after:render', () => {
      this.syncFloatingUI();
    });

    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (target && isMindmapNode(target) && !target.omniLocked) {
        this.openInlineNodeEditor(target);
      }
    });

    store.on('theme:changed', () => {
      this.refreshAllNodesThemeContrast();
    });

    // Dismiss templates modal or sub-popovers when clicking outside
    window.addEventListener('pointerdown', (e) => {
      if (
        this.templatesModalEl &&
        !this.templatesModalEl.classList.contains('hidden') &&
        !this.templatesModalEl.contains(e.target) &&
        !e.target.closest('#btn-dock-mindmap') &&
        !e.target.closest('#btn-more-mindmap') &&
        !e.target.closest('#btn-miro-open-templates')
      ) {
        this.templatesModalEl.classList.add('hidden');
      }
      if (
        this.activeSubPopover &&
        !e.target.closest('#miro-mm-toolbar') &&
        !e.target.closest('.miro-sub-popover')
      ) {
        this.closeSubPopovers();
      }
    });

    window.addEventListener('keydown', (e) => {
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

      if (e.altKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        this.toggleTemplatesModal();
        return;
      }

      const active = this.canvas.getActiveObject();
      if (active && isMindmapNode(active) && !active.omniLocked) {
        if (e.key === 'Tab') {
          e.preventDefault();
          this.spawnConnectedChildNode(
            active,
            e.shiftKey ? 'left' : active.mindmapMeta?.side || 'right',
            true
          );
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const parentNode = this.getNodeById(active.mindmapMeta?.parentId);
          this.spawnConnectedChildNode(
            parentNode || active,
            active.mindmapMeta?.side || 'right',
            true
          );
        }
      }
    });
  }
}

export function initMindmapFlowchart(omniApp) {
  return new MindmapFlowchartFeature(omniApp);
}

export default initMindmapFlowchart;