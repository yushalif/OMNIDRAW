/**
 * OmniBoard PWA — Custom Fabric.js Properties, Screenshot Test Shapes & Phase 3 2D/3D Builders (js/canvas/custom-objects.js)
 * Allowed imports: state.js
 */

import {
  store,
  BOARD_THEMES,
  NEUTRAL_DARK_INK,
  NEUTRAL_LIGHT_INK,
  resolveAutoContrastColor
} from '../core/state.js';

export const CUSTOM_FABRIC_PROPS = [
  'omniId',
  'omniType',
  'brushType',
  'omniLocked',
  'infiniteCloner',
  'autoContrast',
  'baseStrokeColor',
  'baseFillColor',
  'disappearingInk',
  'createdAt',
  'perPixelTargetFind'
];

export function generateOmniId(prefix = 'omni') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function configureFabricDefaults() {
  if (!window.fabric) {
    throw new Error('Fabric.js v5.3.0 failed to load on window.fabric.');
  }

  const { fabric } = window;

  const originalToObject = fabric.Object.prototype.toObject;
  fabric.Object.prototype.toObject = function (additionalProperties = []) {
    const mergedProps = Array.from(
      new Set([...CUSTOM_FABRIC_PROPS, ...additionalProperties])
    );
    return originalToObject.call(this, mergedProps);
  };

  fabric.Object.prototype.set({
    transparentCorners: false,
    cornerColor: '#2563eb',
    cornerStrokeColor: '#ffffff',
    borderColor: '#2563eb',
    cornerSize: 9,
    touchCornerSize: 22,
    padding: 5,
    borderScaleFactor: 1.75,
    rotatingPointOffset: 28
  });
}

export function stampOmniMetadata(obj, options = {}) {
  if (!obj) return obj;
  const themeId = store.getState().theme;
  const isDark = (BOARD_THEMES[themeId] || BOARD_THEMES.daylight).isDark;

  const omniId = options.omniId || obj.omniId || generateOmniId(options.omniType || 'obj');
  const omniType = options.omniType || obj.omniType || obj.type || 'object';
  const brushType = options.brushType !== undefined ? options.brushType : (obj.brushType || null);
  const omniLocked = Boolean(options.omniLocked ?? obj.omniLocked ?? false);
  const infiniteCloner = Boolean(options.infiniteCloner ?? obj.infiniteCloner ?? false);
  const autoContrast = Boolean(options.autoContrast ?? obj.autoContrast ?? false);
  const disappearingInk = Boolean(options.disappearingInk ?? obj.disappearingInk ?? false);
  const createdAt = options.createdAt || obj.createdAt || Date.now();
  const perPixelTargetFind = Boolean(
    options.perPixelTargetFind ?? obj.perPixelTargetFind ?? false
  );

  let baseStrokeColor =
    options.baseStrokeColor !== undefined
      ? options.baseStrokeColor
      : obj.baseStrokeColor !== undefined
      ? obj.baseStrokeColor
      : obj.stroke || null;

  let baseFillColor =
    options.baseFillColor !== undefined
      ? options.baseFillColor
      : obj.baseFillColor !== undefined
      ? obj.baseFillColor
      : typeof obj.fill === 'string'
      ? obj.fill
      : null;

  if (autoContrast) {
    const neutral = isDark ? NEUTRAL_LIGHT_INK : NEUTRAL_DARK_INK;
    if (!baseStrokeColor || isNeutralInk(baseStrokeColor)) {
      baseStrokeColor = NEUTRAL_DARK_INK;
    }
    if (isTextObject(obj) && (!baseFillColor || isNeutralInk(baseFillColor))) {
      baseFillColor = NEUTRAL_DARK_INK;
      obj.set('fill', neutral);
    } else if (obj.stroke && isNeutralInk(obj.stroke)) {
      obj.set('stroke', neutral);
    }
  }

  obj.set({
    omniId,
    omniType,
    brushType,
    omniLocked,
    infiniteCloner,
    autoContrast,
    baseStrokeColor,
    baseFillColor,
    disappearingInk,
    createdAt,
    perPixelTargetFind
  });

  applyObjectInteractionState(obj);
  return obj;
}

export function isNeutralInk(color) {
  if (!color || typeof color !== 'string') return false;
  const normalized = color.trim().toLowerCase();
  return (
    normalized === '#1e293b' ||
    normalized === '#f8fafc' ||
    normalized === '#0f172a' ||
    normalized === '#ffffff' ||
    normalized === '#000000' ||
    normalized === 'rgb(30, 41, 59)' ||
    normalized === 'rgb(248, 250, 252)'
  );
}

export function isTextObject(obj) {
  if (!obj) return false;
  return obj.type === 'i-text' || obj.type === 'textbox' || obj.type === 'text';
}

export function applyObjectInteractionState(obj) {
  if (!obj) return;

  const isLocked = Boolean(obj.omniLocked);
  const isCloner = Boolean(obj.infiniteCloner);
  const themeId = store.getState().theme;
  const isDark = (BOARD_THEMES[themeId] || BOARD_THEMES.daylight).isDark;

  if (obj.omniType === 'highlighter') {
    obj.globalCompositeOperation = isDark ? 'screen' : 'multiply';
  }

  if (isLocked) {
    obj.set({
      lockMovementX: true,
      lockMovementY: true,
      lockRotation: true,
      lockScalingX: true,
      lockScalingY: true,
      lockSkewingX: true,
      lockSkewingY: true,
      hasControls: false,
      borderColor: '#f59e0b',
      borderDashArray: [6, 4]
    });
  } else if (isCloner) {
    obj.set({
      lockMovementX: false,
      lockMovementY: false,
      lockRotation: false,
      lockScalingX: false,
      lockScalingY: false,
      lockSkewingX: false,
      lockSkewingY: false,
      hasControls: true,
      borderColor: '#10b981',
      borderDashArray: [5, 3]
    });
  } else {
    obj.set({
      lockMovementX: false,
      lockMovementY: false,
      lockRotation: false,
      lockScalingX: false,
      lockScalingY: false,
      lockSkewingX: false,
      lockSkewingY: false,
      hasControls: true,
      borderColor: '#2563eb',
      borderDashArray: null
    });
  }

  if (isTextObject(obj)) {
    obj.editable = !isLocked;
  }
}

export function applyThemeContrastToCanvas(canvas, themeId) {
  if (!canvas) return;
  const targetNeutral = resolveAutoContrastColor(themeId);
  const isDark = (BOARD_THEMES[themeId] || BOARD_THEMES.daylight).isDark;

  const inspectAndInvert = (obj, forceParentAutoContrast = false) => {
    if (!obj) return;
    const effectiveAuto = Boolean(obj.autoContrast || forceParentAutoContrast);

    if (obj.type === 'group' && typeof obj.getObjects === 'function') {
      obj.getObjects().forEach((child) => inspectAndInvert(child, effectiveAuto));
      obj.dirty = true;
      return;
    }

    if (obj.omniType === 'highlighter') {
      obj.set('globalCompositeOperation', isDark ? 'screen' : 'multiply');
    }

    if (!effectiveAuto) return;

    if (isTextObject(obj)) {
      if (isNeutralInk(obj.fill) || isNeutralInk(obj.baseFillColor) || !obj.baseFillColor) {
        obj.set('fill', targetNeutral);
      }
    } else {
      if (obj.stroke && (isNeutralInk(obj.stroke) || isNeutralInk(obj.baseStrokeColor))) {
        obj.set('stroke', targetNeutral);
      }
      if (
        typeof obj.fill === 'string' &&
        obj.fill !== 'transparent' &&
        (isNeutralInk(obj.fill) || isNeutralInk(obj.baseFillColor))
      ) {
        obj.set('fill', targetNeutral);
      }
    }
    obj.dirty = true;
  };

  canvas.getObjects().forEach((o) => inspectAndInvert(o, false));
  canvas.requestRenderAll();
}

export function cloneCanvasObject(canvas, targetObj, offset = 28, onComplete = null) {
  if (!canvas || !targetObj) return;
  const { fabric } = window;

  if (targetObj.type === 'activeSelection') {
    const activeObjects = targetObj.getObjects();
    canvas.discardActiveObject();
    const clonedItems = [];
    let remaining = activeObjects.length;

    activeObjects.forEach((item) => {
      item.clone((cloned) => {
        stampOmniMetadata(cloned, {
          omniId: generateOmniId(item.omniType || 'clone'),
          omniType: item.omniType,
          brushType: item.brushType,
          omniLocked: false,
          infiniteCloner: false,
          autoContrast: item.autoContrast,
          baseStrokeColor: item.baseStrokeColor,
          baseFillColor: item.baseFillColor,
          disappearingInk: false,
          perPixelTargetFind: item.perPixelTargetFind
        });
        cloned.set({
          left: (item.left || 0) + offset,
          top: (item.top || 0) + offset,
          evented: true
        });
        canvas.add(cloned);
        clonedItems.push(cloned);
        remaining -= 1;
        if (remaining === 0) {
          const sel = new fabric.ActiveSelection(clonedItems, { canvas });
          canvas.setActiveObject(sel);
          canvas.requestRenderAll();
          if (onComplete) onComplete(clonedItems);
        }
      }, CUSTOM_FABRIC_PROPS);
    });
    return;
  }

  targetObj.clone((cloned) => {
    stampOmniMetadata(cloned, {
      omniId: generateOmniId(targetObj.omniType || 'clone'),
      omniType: targetObj.omniType,
      brushType: targetObj.brushType,
      omniLocked: false,
      infiniteCloner: false,
      autoContrast: targetObj.autoContrast,
      baseStrokeColor: targetObj.baseStrokeColor,
      baseFillColor: targetObj.baseFillColor,
      disappearingInk: false,
      perPixelTargetFind: targetObj.perPixelTargetFind
    });
    cloned.set({
      left: (targetObj.left || 0) + offset,
      top: (targetObj.top || 0) + offset,
      evented: true
    });
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    canvas.requestRenderAll();
    if (onComplete) onComplete(cloned);
  }, CUSTOM_FABRIC_PROPS);
}

/**
 * Creates a 5-pointed star polygon point array.
 */
function createStarPoints(outerR = 62, innerR = 27, spikes = 5) {
  const pts = [];
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  for (let i = 0; i < spikes; i += 1) {
    pts.push({ x: Math.cos(rot) * outerR, y: Math.sin(rot) * outerR });
    rot += step;
    pts.push({ x: Math.cos(rot) * innerR, y: Math.sin(rot) * innerR });
    rot += step;
  }
  return pts;
}

/**
 * Seeds the exact 5 interactive test shapes shown in Screenshot 1 (`image_d869fe.png`):
 * 1. Auto-Contrast Stroke Card (`test-callout`) — selected by default
 * 2. Green 5-Pointed Star (`∞ DRAG ME (Cloner)`) with `infiniteCloner: true`
 * 3. Locked Peach Card (`🔒 LOCKED SHAPE Hold 400ms to Unlock`) with `omniLocked: true`
 * 4. Right-Angled Triangle (`#fde68a` warm fill, auto-contrast dark border)
 * 5. Yellow Sticky Card (`Hold 400ms on any shape (or Right-Click) for Note 3 Menu!`)
 */
export function seedDemoObjects(canvas) {
  if (!canvas || !window.fabric) return;
  const { fabric } = window;
  const themeId = store.getState().theme;
  const contrastInk = resolveAutoContrastColor(themeId);

  // 1. Auto-Contrast Stroke Card (Top-Left in Screenshot 1)
  const cardBg = new fabric.Rect({
    width: 245,
    height: 112,
    rx: 12,
    ry: 12,
    fill: 'rgba(226, 232, 240, 0.65)',
    stroke: contrastInk,
    strokeWidth: 2.5,
    originX: 'center',
    originY: 'center'
  });
  const cardText = new fabric.Text('Auto-Contrast Stroke Card\n(Switch Theme to Test!)', {
    fontFamily: 'Inter, sans-serif',
    fontSize: 14,
    fontWeight: '700',
    fill: contrastInk,
    textAlign: 'center',
    originX: 'center',
    originY: 'center'
  });
  stampOmniMetadata(cardBg, { autoContrast: true, baseStrokeColor: NEUTRAL_DARK_INK });
  stampOmniMetadata(cardText, { autoContrast: true, baseFillColor: NEUTRAL_DARK_INK });

  const autoContrastCard = new fabric.Group([cardBg, cardText], {
    left: 165,
    top: 195
  });
  stampOmniMetadata(autoContrastCard, {
    omniType: 'test-callout',
    autoContrast: true,
    baseStrokeColor: NEUTRAL_DARK_INK,
    baseFillColor: NEUTRAL_DARK_INK
  });

  // 2. Green 5-Pointed Star Infinite Cloner ("∞ DRAG ME (Cloner)")
  const starPoly = new fabric.Polygon(createStarPoints(62, 28, 5), {
    fill: '#10b981',
    stroke: contrastInk,
    strokeWidth: 2.2,
    originX: 'center',
    originY: 'center'
  });
  const starLabel = new fabric.Text('∞ DRAG ME\n(Cloner)', {
    fontFamily: 'Inter, sans-serif',
    fontSize: 10.5,
    fontWeight: '800',
    fill: '#ffffff',
    textAlign: 'center',
    originX: 'center',
    originY: 'center'
  });
  const clonerStar = new fabric.Group([starPoly, starLabel], {
    left: 480,
    top: 165
  });
  stampOmniMetadata(clonerStar, {
    omniType: 'test-cloner',
    infiniteCloner: true,
    autoContrast: true,
    baseStrokeColor: NEUTRAL_DARK_INK,
    baseFillColor: '#10b981'
  });

  // 3. Locked Peach Card ("🔒 LOCKED SHAPE / Hold 400ms to Unlock")
  const lockedBg = new fabric.Rect({
    width: 196,
    height: 104,
    rx: 12,
    ry: 12,
    fill: '#ffedd5',
    stroke: '#fb923c',
    strokeWidth: 2.2,
    originX: 'center',
    originY: 'center'
  });
  const lockedText = new fabric.Text('🔒 LOCKED SHAPE\nHold 400ms to Unlock', {
    fontFamily: 'Inter, sans-serif',
    fontSize: 12.5,
    fontWeight: '700',
    fill: '#1e293b',
    textAlign: 'center',
    originX: 'center',
    originY: 'center'
  });
  const lockedCard = new fabric.Group([lockedBg, lockedText], {
    left: 695,
    top: 278
  });
  stampOmniMetadata(lockedCard, {
    omniType: 'test-locked',
    omniLocked: true,
    autoContrast: false,
    baseStrokeColor: '#fb923c',
    baseFillColor: '#ffedd5'
  });

  // 4. Right-Angled Classroom Geometry Triangle (Bottom-Left)
  const rightTriangle = new fabric.Polygon(
    [
      { x: 0, y: 0 },
      { x: 0, y: 128 },
      { x: 180, y: 128 }
    ],
    {
      left: 185,
      top: 370,
      fill: '#fde68a',
      stroke: contrastInk,
      strokeWidth: 2.8
    }
  );
  stampOmniMetadata(rightTriangle, {
    omniType: 'test-triangle',
    autoContrast: true,
    baseStrokeColor: NEUTRAL_DARK_INK,
    baseFillColor: '#fde68a'
  });

  // 5. Yellow Sticky Instruction Note (Bottom-Center)
  const stickyBg = new fabric.Rect({
    width: 212,
    height: 128,
    rx: 10,
    ry: 10,
    fill: '#fef08a',
    stroke: '#ca8a04',
    strokeWidth: 1.8,
    originX: 'center',
    originY: 'center'
  });
  const stickyText = new fabric.Text(
    'Hold 400ms on any\nshape (or Right-Click)\nfor Note 3 Menu!',
    {
      fontFamily: 'Inter, sans-serif',
      fontSize: 13,
      fontWeight: '700',
      fill: '#1e293b',
      textAlign: 'center',
      originX: 'center',
      originY: 'center'
    }
  );
  const stickyNote = new fabric.Group([stickyBg, stickyText], {
    left: 445,
    top: 366
  });
  stampOmniMetadata(stickyNote, {
    omniType: 'test-sticky',
    autoContrast: false,
    baseStrokeColor: '#ca8a04',
    baseFillColor: '#fef08a'
  });

  canvas.add(autoContrastCard, clonerStar, lockedCard, rightTriangle, stickyNote);
  canvas.setActiveObject(autoContrastCard);
  canvas.requestRenderAll();
}

/**
 * ============================================================================
 * Phase 3: Note 3 Classroom Connectors, Polygons & 3D Geometric Solids Builders
 * ============================================================================
 */
export function buildPhase3ShapeGroup(shapeType, x1, y1, x2, y2, strokeColor, strokeWidth, autoContrast) {
  const { fabric } = window;
  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const w = Math.max(36, Math.abs(x2 - x1));
  const h = Math.max(36, Math.abs(y2 - y1));

  let items = [];

  if (shapeType === 'arrow') {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const angle = Math.atan2(dy, dx);
    const headLen = Math.max(14, strokeWidth * 3.5);
    const line = new fabric.Line([x1, y1, x2, y2], {
      stroke: strokeColor,
      strokeWidth,
      strokeLineCap: 'round'
    });
    const headPts = [
      { x: x2, y: y2 },
      {
        x: x2 - headLen * Math.cos(angle - Math.PI / 6),
        y: y2 - headLen * Math.sin(angle - Math.PI / 6)
      },
      {
        x: x2 - headLen * Math.cos(angle + Math.PI / 6),
        y: y2 - headLen * Math.sin(angle + Math.PI / 6)
      }
    ];
    const head = new fabric.Polygon(headPts, {
      fill: strokeColor,
      stroke: strokeColor,
      strokeWidth: 1
    });
    items = [line, head];
  } else if (shapeType === 'curved-arrow') {
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * 0.28;
    const curveSvg = `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`;
    const curve = new fabric.Path(curveSvg, {
      fill: 'transparent',
      stroke: strokeColor,
      strokeWidth,
      strokeLineCap: 'round'
    });
    const angle = Math.atan2(y2 - midY, x2 - midX);
    const headLen = Math.max(14, strokeWidth * 3.5);
    const head = new fabric.Polygon(
      [
        { x: x2, y: y2 },
        {
          x: x2 - headLen * Math.cos(angle - Math.PI / 6),
          y: y2 - headLen * Math.sin(angle - Math.PI / 6)
        },
        {
          x: x2 - headLen * Math.cos(angle + Math.PI / 6),
          y: y2 - headLen * Math.sin(angle + Math.PI / 6)
        }
      ],
      { fill: strokeColor, stroke: strokeColor, strokeWidth: 1 }
    );
    items = [curve, head];
  } else if (shapeType === 'elbow-arrow') {
    const midX = (x1 + x2) / 2;
    const elbowSvg = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    const elbow = new fabric.Path(elbowSvg, {
      fill: 'transparent',
      stroke: strokeColor,
      strokeWidth,
      strokeDashArray: [8, 5],
      strokeLineCap: 'round',
      strokeLineJoin: 'round'
    });
    const dir = x2 >= midX ? 0 : Math.PI;
    const headLen = Math.max(14, strokeWidth * 3.5);
    const head = new fabric.Polygon(
      [
        { x: x2, y: y2 },
        {
          x: x2 - headLen * Math.cos(dir - Math.PI / 6),
          y: y2 - headLen * Math.sin(dir - Math.PI / 6)
        },
        {
          x: x2 - headLen * Math.cos(dir + Math.PI / 6),
          y: y2 - headLen * Math.sin(dir + Math.PI / 6)
        }
      ],
      { fill: strokeColor, stroke: strokeColor, strokeWidth: 1 }
    );
    items = [elbow, head];
  } else if (shapeType === 'right-triangle') {
    // 2D Right Triangle with automatic right-angle square marker & vertex arc marker
    const sq = Math.min(20, w * 0.18, h * 0.18);
    const triSvg = `M ${minX} ${minY} L ${minX} ${minY + h} L ${minX + w} ${minY + h} Z`;
    const rAngleSvg = `M ${minX} ${minY + h - sq} L ${minX + sq} ${minY + h - sq} L ${minX + sq} ${minY + h}`;
    const arcR = Math.min(26, w * 0.22);
    const hypAngle = Math.atan2(-h, -w);
    const arcX = minX + w + arcR * Math.cos(hypAngle);
    const arcY = minY + h + arcR * Math.sin(hypAngle);
    const arcSvg = `M ${minX + w - arcR} ${minY + h} A ${arcR} ${arcR} 0 0 1 ${arcX.toFixed(1)} ${arcY.toFixed(1)}`;

    items = [
      new fabric.Path(triSvg, {
        fill: 'rgba(56, 189, 248, 0.10)',
        stroke: strokeColor,
        strokeWidth
      }),
      new fabric.Path(rAngleSvg, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth * 0.65)
      }),
      new fabric.Path(arcSvg, {
        fill: 'transparent',
        stroke: '#f59e0b',
        strokeWidth: Math.max(1.5, strokeWidth * 0.65)
      })
    ];
  } else if (shapeType === 'cube') {
    // 3D Cube with solid visible edges and dashed hidden back-edges
    const dx = w * 0.28;
    const dy = h * 0.28;
    const fw = w - dx;
    const fh = h - dy;
    const fx = minX;
    const fy = minY + dy;
    const bx = minX + dx;
    const by = minY;

    const solidSvg = [
      `M ${fx} ${fy} L ${fx + fw} ${fy} L ${fx + fw} ${fy + fh} L ${fx} ${fy + fh} Z`,
      `M ${fx} ${fy} L ${bx} ${by} L ${bx + fw} ${by} L ${fx + fw} ${fy}`,
      `M ${bx + fw} ${by} L ${bx + fw} ${by + fh} L ${fx + fw} ${fy + fh}`
    ].join(' ');

    const dashedSvg = [
      `M ${bx} ${by} L ${bx} ${by + fh}`,
      `M ${bx} ${by + fh} L ${bx + fw} ${by + fh}`,
      `M ${bx} ${by + fh} L ${fx} ${fy + fh}`
    ].join(' ');

    items = [
      new fabric.Path(dashedSvg, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth * 0.7),
        strokeDashArray: [6, 5],
        opacity: 0.65
      }),
      new fabric.Path(solidSvg, {
        fill: 'rgba(56, 189, 248, 0.08)',
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round'
      })
    ];
  } else if (shapeType === 'cylinder') {
    const rx = w / 2;
    const ry = Math.min(26, h * 0.18);
    const cx = minX + rx;
    const topY = minY + ry;
    const botY = minY + h - ry;

    const topEllipse = `M ${minX} ${topY} A ${rx} ${ry} 0 1 0 ${minX + w} ${topY} A ${rx} ${ry} 0 1 0 ${minX} ${topY}`;
    const sidesAndFrontBottom = `M ${minX} ${topY} L ${minX} ${botY} A ${rx} ${ry} 0 0 0 ${minX + w} ${botY} L ${minX + w} ${topY}`;
    const hiddenBottomArc = `M ${minX} ${botY} A ${rx} ${ry} 0 0 1 ${minX + w} ${botY}`;

    items = [
      new fabric.Path(hiddenBottomArc, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth * 0.7),
        strokeDashArray: [6, 5],
        opacity: 0.65
      }),
      new fabric.Path(`${topEllipse} ${sidesAndFrontBottom}`, {
        fill: 'rgba(16, 185, 129, 0.08)',
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round'
      })
    ];
  } else if (shapeType === 'cone') {
    const rx = w / 2;
    const ry = Math.min(26, h * 0.18);
    const apexX = minX + rx;
    const apexY = minY;
    const botY = minY + h - ry;

    const solidCone = `M ${apexX} ${apexY} L ${minX} ${botY} A ${rx} ${ry} 0 0 0 ${minX + w} ${botY} Z`;
    const hiddenArc = `M ${minX} ${botY} A ${rx} ${ry} 0 0 1 ${minX + w} ${botY} M ${apexX} ${apexY} L ${apexX} ${botY}`;

    items = [
      new fabric.Path(hiddenArc, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth * 0.7),
        strokeDashArray: [6, 5],
        opacity: 0.65
      }),
      new fabric.Path(solidCone, {
        fill: 'rgba(245, 158, 11, 0.08)',
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round'
      })
    ];
  } else if (shapeType === 'pyramid') {
    const apexX = minX + w * 0.48;
    const apexY = minY;
    const blX = minX;
    const blY = minY + h;
    const brX = minX + w * 0.76;
    const brY = minY + h;
    const trX = minX + w;
    const trY = minY + h * 0.74;
    const tlX = minX + w * 0.24;
    const tlY = minY + h * 0.74;

    const solidPyr = [
      `M ${apexX} ${apexY} L ${blX} ${blY} L ${brX} ${brY} Z`,
      `M ${apexX} ${apexY} L ${brX} ${brY} L ${trX} ${trY} Z`
    ].join(' ');

    const dashedPyr = [
      `M ${blX} ${blY} L ${tlX} ${tlY} L ${trX} ${trY}`,
      `M ${apexX} ${apexY} L ${tlX} ${tlY}`
    ].join(' ');

    items = [
      new fabric.Path(dashedPyr, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth * 0.7),
        strokeDashArray: [6, 5],
        opacity: 0.65
      }),
      new fabric.Path(solidPyr, {
        fill: 'rgba(168, 85, 247, 0.08)',
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round'
      })
    ];
  } else if (shapeType === 'sphere') {
    const r = Math.min(w, h) / 2;
    const cx = minX + r;
    const cy = minY + r;
    const ry = r * 0.32;

    const outerCircle = `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy}`;
    const frontEquator = `M ${cx - r} ${cy} A ${r} ${ry} 0 0 0 ${cx + r} ${cy}`;
    const backEquator = `M ${cx - r} ${cy} A ${r} ${ry} 0 0 1 ${cx + r} ${cy}`;

    items = [
      new fabric.Path(backEquator, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth * 0.7),
        strokeDashArray: [6, 5],
        opacity: 0.65
      }),
      new fabric.Path(`${outerCircle} ${frontEquator}`, {
        fill: 'rgba(59, 130, 246, 0.08)',
        stroke: strokeColor,
        strokeWidth
      })
    ];
  }

  items.forEach((child) => {
    stampOmniMetadata(child, {
      omniType: `shape-${shapeType}`,
      autoContrast,
      baseStrokeColor: autoContrast ? NEUTRAL_DARK_INK : strokeColor
    });
  });

  const group = new fabric.Group(items, {
    perPixelTargetFind: false
  });

  stampOmniMetadata(group, {
    omniType: `shape-${shapeType}`,
    autoContrast,
    baseStrokeColor: autoContrast ? NEUTRAL_DARK_INK : strokeColor,
    baseFillColor: autoContrast ? NEUTRAL_DARK_INK : strokeColor
  });

  return group;
}
