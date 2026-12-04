/**
 * OmniBoard PWA — Custom Fabric.js Properties, Anchor-Controlled Lines, Categorized Shapes, Cartesian Graph & Table Builders (js/canvas/custom-objects.js)
 * Allowed imports: state.js
 */

import {
  store,
  BOARD_THEMES,
  NEUTRAL_DARK_INK,
  NEUTRAL_LIGHT_INK,
  resolveAutoContrastColor
} from '../core/state.js';
import { hexToRgba, dist } from '../core/utils.js';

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
  'perPixelTargetFind',
  'centerlinePoints',
  'baseStrokeWidth',
  'fixedStrokeWidth',
  'arrowHeadStyle',
  'arrowStartHeadStyle',
  'arrowEndHeadStyle',
  'lineDashMode',
  'curvePoints',
  'fillMode',
  'shapeMeta',
  'graphMeta',
  'tableMeta',
  'omniInverted',
  'model3DMeta',
  'atomicStudioMeta',
  'webEmbedMeta',
  'chemFormulaMeta',
  'latexMathMeta',
  'calcMeta',
  'stemVaultMeta',
  'mindmapMeta',
  'smartAwarenessInking'
];

export function generateOmniId(prefix = 'omni') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function isArrowObject(obj) {
  if (!obj) return false;
  const t = obj.omniType || '';
  const st = obj.shapeMeta?.shapeType || '';
  return (
    t === 'shape-straight-line' ||
    t === 'shape-arrow' ||
    t === 'shape-curved-arrow' ||
    t === 'shape-elbow-arrow' ||
    st === 'straight-line' ||
    st === 'arrow' ||
    st === 'curved-arrow' ||
    st === 'elbow-arrow'
  );
}

export function isGraphObject(obj) {
  if (!obj) return false;
  return obj.omniType === 'cartesian-graph' || Boolean(obj.graphMeta);
}

export function isTableObject(obj) {
  if (!obj) return false;
  return obj.omniType === 'interactive-table' || Boolean(obj.tableMeta);
}

export function isBoardImageObject(obj) {
  if (!obj) return false;
  if (obj.omniType === 'latex-math' || Boolean(obj.mathMeta)) return false;
  return (
    obj.type === 'image' ||
    obj.omniType === 'local-image' ||
    obj.omniType === 'pdf-slide' ||
    Boolean(obj.pdfSlideMeta) ||
    Boolean(obj.mediaMeta && obj.mediaMeta.kind === 'image')
  );
}

export function parseColorLuminance(colorStr) {
  if (!colorStr || typeof colorStr !== 'string') return 128;
  const s = colorStr.trim().toLowerCase();
  if (s === '#fff' || s === '#ffffff' || s === 'white') return 255;
  if (s === '#000' || s === '#000000' || s === 'black') return 0;
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }
  }
  const match = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (match) {
    const r = parseInt(match[1], 10);
    const g = parseInt(match[2], 10);
    const b = parseInt(match[3], 10);
    return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return 128;
}

/* ---------------------------------------------------------------------------
 * Flat-surface awareness (shared by the live ink engine and the Path renderer)
 * Opaque filled shapes act as "paper" under auto-contrast ink, exactly like images do.
 * ------------------------------------------------------------------------- */
const FLAT_SKIP_TYPES = new Set(['text', 'i-text', 'textbox', 'path', 'line', 'image', 'activeSelection']);
const FLAT_SKIP_OMNI = new Set(['ink', 'highlighter', 'laser']);
let flatColorProbe = null;
const flatColorCache = new Map();

/** Parses any CSS colour into [r, g, b, a(0-1)], or null for none / transparent / gradients. */
export function parseFillRgba(color) {
  if (!color || typeof color !== 'string') return null;
  if (flatColorCache.has(color)) return flatColorCache.get(color);
  let out = null;
  const norm = color.trim().toLowerCase();
  if (norm && norm !== 'transparent' && norm !== 'none' && !norm.startsWith('url(')) {
    try {
      if (!flatColorProbe) {
        const c = document.createElement('canvas');
        c.width = 1;
        c.height = 1;
        flatColorProbe = c.getContext('2d', { willReadFrequently: true });
      }
      flatColorProbe.clearRect(0, 0, 1, 1);
      flatColorProbe.fillStyle = '#010203';
      flatColorProbe.fillStyle = norm;
      flatColorProbe.fillRect(0, 0, 1, 1);
      const d = flatColorProbe.getImageData(0, 0, 1, 1).data;
      out = [d[0], d[1], d[2], d[3] / 255];
    } catch (_) {
      out = null;
    }
  }
  flatColorCache.set(color, out);
  return out;
}

/** Approximate luminance (0-255) of the board background currently behind everything. */
export function getBoardBackdropLuminance() {
  try {
    const st = store.getState();
    if (st.theme === 'custom' && st.customBgColor) return parseColorLuminance(st.customBgColor);
    const th = BOARD_THEMES[st.theme] || BOARD_THEMES.daylight;
    return th && th.background ? parseColorLuminance(th.background) : th && th.isDark ? 15 : 245;
  } catch (_) {
    return 245;
  }
}

function flatLocalOutline(o) {
  const w = o.width || 0;
  const h = o.height || 0;
  if (o.type === 'ellipse' || o.type === 'circle') {
    const rx = o.rx || o.radius || w / 2;
    const ry = o.ry || o.radius || h / 2;
    const pts = [];
    for (let i = 0; i < 40; i += 1) {
      const a = (i / 40) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
    }
    return pts;
  }
  if (o.type === 'triangle') {
    return [
      { x: -w / 2, y: h / 2 },
      { x: 0, y: -h / 2 },
      { x: w / 2, y: h / 2 }
    ];
  }
  if (o.type === 'polygon' && Array.isArray(o.points) && o.points.length >= 3) {
    const off = o.pathOffset || { x: 0, y: 0 };
    return o.points.map((p) => ({ x: p.x - off.x, y: p.y - off.y }));
  }
  return [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: w / 2, y: h / 2 },
    { x: -w / 2, y: h / 2 }
  ];
}

/**
 * Collects every opaque, flat-filled shape inside `obj` (recursing into groups) as
 * { poly: [{x,y}] in world space, lum: effective luminance 0-255 as seen on the board }.
 * Translucent fills are blended with the board backdrop, so a 65% light-grey card reads as mid-grey.
 */
export function collectFlatShapeSurfaces(obj, out = [], boardLum = getBoardBackdropLuminance()) {
  const { fabric } = window;
  if (!fabric || !obj || obj.visible === false || obj.disappearingInk) return out;
  if (FLAT_SKIP_OMNI.has(obj.omniType)) return out;
  if (obj.type === 'group' && typeof obj.getObjects === 'function') {
    obj.getObjects().forEach((child) => collectFlatShapeSurfaces(child, out, boardLum));
    return out;
  }
  if (FLAT_SKIP_TYPES.has(obj.type) || isBoardImageObject(obj)) return out;
  const rgba = parseFillRgba(obj.fill);
  if (!rgba) return out;
  const alpha = rgba[3] * (typeof obj.opacity === 'number' ? obj.opacity : 1);
  if (alpha < 0.35) return out;
  const lum = alpha * (0.299 * rgba[0] + 0.587 * rgba[1] + 0.114 * rgba[2]) + (1 - alpha) * boardLum;
  try {
    const m = obj.calcTransformMatrix();
    const poly = flatLocalOutline(obj).map((pt) => fabric.util.transformPoint(new fabric.Point(pt.x, pt.y), m));
    out.push({ poly, lum, obj });
  } catch (_) {
    /* object not laid out yet */
  }
  return out;
}

export function pointInFlatPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function getImageAverageLuminance(imgObj) {
  if (!imgObj) return 240;
  if (typeof imgObj.__omniAvgLum === 'number') {
    return imgObj.omniInverted ? 255 - imgObj.__omniAvgLum : imgObj.__omniAvgLum;
  }
  if (imgObj.__omniLuminanceGrid && typeof imgObj.__omniLuminanceGrid.__avgLum === 'number') {
    const avg = imgObj.__omniLuminanceGrid.__avgLum;
    return imgObj.omniInverted ? 255 - avg : avg;
  }
  const elem =
    imgObj._element ||
    (typeof imgObj.getElement === 'function' ? imgObj.getElement() : null);
  if (!elem) return imgObj.omniInverted ? 15 : 240;
  try {
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 32;
    offCanvas.height = 32;
    const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
    offCtx.drawImage(elem, 0, 0, 32, 32);
    const imgData = offCtx.getImageData(0, 0, 32, 32).data;
    const totalPixels = 32 * 32;
    let sumLum = 0;
    for (let i = 0; i < totalPixels; i += 1) {
      const r = imgData[i * 4];
      const g = imgData[i * 4 + 1];
      const b = imgData[i * 4 + 2];
      const a = imgData[i * 4 + 3];
      sumLum += a < 25 ? 128 : Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }
    const avg = Math.round(sumLum / totalPixels);
    imgObj.__omniAvgLum = avg;
    if (imgObj.__omniLuminanceGrid && typeof imgObj.__omniLuminanceGrid.__avgLum !== 'number') {
      imgObj.__omniLuminanceGrid.__avgLum = avg;
    }
    return imgObj.omniInverted ? 255 - avg : avg;
  } catch (_) {
    return imgObj.omniInverted ? 15 : 240;
  }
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

  if (fabric.Image && !fabric.Image.prototype.__omniInvertPatched) {
    const origImageRender = fabric.Image.prototype._render;
    fabric.Image.prototype._render = function (ctx) {
      if (this.omniInverted) {
        ctx.save();
        ctx.filter = 'invert(1) hue-rotate(180deg) contrast(0.96)';
        origImageRender.call(this, ctx);
        ctx.restore();
      } else {
        origImageRender.call(this, ctx);
      }
    };
    fabric.Image.prototype.__omniInvertPatched = true;
  }

  if (fabric.Path && !fabric.Path.prototype.__omniAwarenessPatched) {
    const origPathRender = fabric.Path.prototype._render;
    fabric.Path.prototype._render = function (ctx) {
      origPathRender.call(this, ctx);

      if (!this.smartAwarenessInking || !this.canvas || this.__isRenderingInversion) {
        return;
      }

      // Keep the contrast live even while the stroke is selected, dragged or transformed,
      // so the ink never "pops off" mid-edit. Only strokes rendered through a group /
      // multi-selection are skipped because their coordinates are relative to the group.
      const canvas = this.canvas;
      if (this.group) {
        return;
      }

      // Inversion only applies to auto-contrast / neutral ink (black/white), NEVER to colored inks (red, blue, yellow, etc.)
      const baseColor = this.stroke || this.fill;
      if (!isNeutralInk(baseColor)) {
        return;
      }

      const allObjects = canvas.getObjects();
      if (!allObjects || allObjects.length === 0) return;

      const myIndex = allObjects.indexOf(this);
      if (myIndex < 0) return;

      // Only objects being dragged/transformed need fresh coordinates; everything else
      // can reuse its cached aCoords, keeping the per-frame cost low.
      const liveTarget = canvas._currentTransform && canvas._currentTransform.target;
      const liveGeometry = (o) => Boolean(o) && (
        o === liveTarget || o.isMoving || (o.group && o.group === liveTarget)
      );

      // Use fresh world coordinates (absolute=true) so zoom, pan and live drags never
      // distort the intersection checks or the inverted repaint.
      const pathBBox = this.getBoundingRect(true, liveGeometry(this));
      if (!pathBBox || isNaN(pathBBox.left)) return;

      const baseLum = parseColorLuminance(baseColor);
      const baseIsLight = baseLum > 128;
      const boardLum = getBoardBackdropLuminance();
      const pathMatrix = this.calcTransformMatrix();
      const invPathMatrix = fabric.util.invertTransform(pathMatrix);
      let painted = false;

      for (let i = 0; i < myIndex; i += 1) {
        const obj = allObjects[i];
        if (!obj || obj === this || !obj.visible || obj.opacity === 0) continue;

        // Everything beneath the stroke that behaves like "paper": pixel images AND opaque filled shapes
        const imgBBox = obj.getBoundingRect(true, liveGeometry(obj));
        if (!imgBBox || isNaN(imgBBox.left)) continue;
        if (
          pathBBox.left > imgBBox.left + imgBBox.width ||
          pathBBox.left + pathBBox.width < imgBBox.left ||
          pathBBox.top > imgBBox.top + imgBBox.height ||
          pathBBox.top + pathBBox.height < imgBBox.top
        ) {
          continue;
        }

        const surfaces = [];
        if (isBoardImageObject(obj)) {
          const coords = typeof obj.getCoords === 'function' ? obj.getCoords(true, liveGeometry(obj)) : null;
          if (coords && coords.length >= 4) {
            surfaces.push({ poly: coords, lum: getImageAverageLuminance(obj) });
          }
        } else {
          collectFlatShapeSurfaces(obj, surfaces, boardLum);
        }

        for (let s = 0; s < surfaces.length; s += 1) {
          const surf = surfaces[s];
          // light paper needs dark ink, dark paper needs light ink
          const needLight = surf.lum <= 128;
          // surfaces are visited bottom-to-top, so once something was repainted a later surface must repaint too
          if (!painted && needLight === baseIsLight) continue;
          painted = true;
          const invColor = needLight ? '#ffffff' : '#000000';

          const local = surf.poly.map((pt) => fabric.util.transformPoint(new fabric.Point(pt.x, pt.y), invPathMatrix));
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(local[0].x, local[0].y);
          for (let k = 1; k < local.length; k += 1) ctx.lineTo(local[k].x, local[k].y);
          ctx.closePath();
          ctx.clip();

          const savedFill = this.fill;
          const savedStroke = this.stroke;
          const savedShadow = this.shadow;
          const hasFill = Boolean(savedFill && savedFill !== 'none');
          const hasStroke = Boolean(savedStroke && savedStroke !== 'none');

          if (hasFill) this.fill = invColor;
          if (hasStroke) this.stroke = invColor;
          if (savedShadow) this.shadow = null;

          this.__isRenderingInversion = true;
          try {
            origPathRender.call(this, ctx);
          } finally {
            this.__isRenderingInversion = false;
            this.fill = savedFill;
            this.stroke = savedStroke;
            if (savedShadow) this.shadow = savedShadow;
            ctx.restore();
          }
        }
      }
    };
    fabric.Path.prototype.__omniAwarenessPatched = true;
  }

  if (fabric.Canvas && !fabric.Canvas.prototype.__omniTargetingPatched) {
    const origCheckTarget = fabric.Canvas.prototype._checkTarget;
    fabric.Canvas.prototype._checkTarget = function (pointer, obj, globalPointer) {
      try {
        if (!obj || !obj.visible || !obj.evented) return false;

        // If obj is the active object (or member of current activeSelection):
        // Clicking/touching anywhere inside its bounding box allows moving it without per-pixel transparency rejection
        const activeObj = this._activeObject;
        if (
          activeObj &&
          (obj === activeObj ||
            (activeObj.type === 'activeSelection' && Array.isArray(activeObj._objects) && activeObj._objects.includes(obj)))
        ) {
          const pt = obj.group && typeof obj.calcTransformMatrix === 'function'
            ? fabric.util.transformPoint(pointer, fabric.util.invertTransform(obj.calcTransformMatrix()))
            : pointer;
          if (typeof obj.containsPoint === 'function' && obj.containsPoint(pt)) {
            return true;
          }
        }

        return origCheckTarget ? origCheckTarget.call(this, pointer, obj, globalPointer) : false;
      } catch (_) {
        return false;
      }
    };

    const origIsClickForGroup = fabric.Canvas.prototype._isClickForGroup;
    fabric.Canvas.prototype._isClickForGroup = function (e, target) {
      const isCtrlHeld = Boolean(
        e?.ctrlKey ||
        e?.metaKey ||
        window.__OMNIBOARD__?.isCtrlHeld ||
        window.__OMNIBOARD__?.boardManager?.isCtrlHeld
      );
      // If user holds Ctrl in select mode over an active selection, do NOT deselect member items!
      // This allows holding Ctrl while clicking/touching & dragging any selection to clone/duplicate it cleanly!
      if (isCtrlHeld && !e?.shiftKey && this._activeObject) {
        return false;
      }
      return origIsClickForGroup
        ? origIsClickForGroup.call(this, e, target)
        : Boolean(e?.shiftKey || e?.ctrlKey || e?.metaKey);
    };

    fabric.Canvas.prototype.__omniTargetingPatched = true;
  }

  // Small Object Move Guard: When an object or stroke is small (< 60px),
  // clicking inside its body should MOVE the stroke, never accidentally trigger corner resize!
  if (fabric.Object && !fabric.Object.prototype.__omniSmallMoveGuardPatched) {
    const origFindTargetCorner = fabric.Object.prototype._findTargetCorner;
    fabric.Object.prototype._findTargetCorner = function (pointer, forTouch) {
      if (!pointer) return false;
      const w = (this.width || 0) * (this.scaleX || 1);
      const h = (this.height || 0) * (this.scaleY || 1);
      if (w < 60 || h < 60) {
        const br = typeof this.getBoundingRect === 'function' ? this.getBoundingRect(true, true) : null;
        if (br) {
          const centerX = br.left + br.width / 2;
          const centerY = br.top + br.height / 2;
          const safeInnerX = Math.max(5, br.width * 0.38);
          const safeInnerY = Math.max(5, br.height * 0.38);
          if (
            Math.abs(pointer.x - centerX) <= safeInnerX &&
            Math.abs(pointer.y - centerY) <= safeInnerY
          ) {
            return false;
          }
        }
      }
      return origFindTargetCorner ? origFindTargetCorner.call(this, pointer, forTouch) : false;
    };
    fabric.Object.prototype.__omniSmallMoveGuardPatched = true;
  }

  fabric.Object.prototype.set({
    objectCaching: false,
    noScaleCache: true,
    statefullCache: false,
    transparentCorners: false,
    cornerColor: '#2563eb',
    cornerStrokeColor: '#ffffff',
    borderColor: '#2563eb',
    cornerSize: 6,
    touchCornerSize: 8,
    padding: 6,
    borderScaleFactor: 1.5,
    rotatingPointOffset: 24
  });

  if (fabric.ActiveSelection) {
    fabric.ActiveSelection.prototype.set({
      cornerColor: '#2563eb',
      cornerStrokeColor: '#ffffff',
      borderColor: '#2563eb',
      cornerSize: 6,
      touchCornerSize: 8,
      padding: 6,
      borderScaleFactor: 1.5,
      rotatingPointOffset: 24,
      transparentCorners: false
    });
  }
}

export function stampOmniMetadata(obj, options = {}) {
  if (!obj) return obj;
  const themeId = store.getState().theme;
  const customBg = store.getState().customBgColor;
  const contrastInk = resolveAutoContrastColor(themeId, customBg);
  const isDark = contrastInk === NEUTRAL_LIGHT_INK;

  const omniId = options.omniId || obj.omniId || generateOmniId(options.omniType || 'obj');
  const omniType = options.omniType || obj.omniType || obj.type || 'object';
  const brushType = options.brushType !== undefined ? options.brushType : (obj.brushType || null);
  const omniLocked = Boolean(options.omniLocked ?? obj.omniLocked ?? false);
  const infiniteCloner = Boolean(options.infiniteCloner ?? obj.infiniteCloner ?? false);
  const isPdfSlide = omniType === 'pdf-slide' || Boolean(obj.pdfSlideMeta);
  const autoContrast = Boolean(
    options.autoContrast ?? obj.autoContrast ?? (isPdfSlide ? true : false)
  );
  if (isPdfSlide && autoContrast) {
    obj.set('omniInverted', isDark);
  }
  const smartAwarenessInking = Boolean(
    options.smartAwarenessInking ?? obj.smartAwarenessInking ?? false
  );
  const disappearingInk = Boolean(options.disappearingInk ?? obj.disappearingInk ?? false);
  const createdAt = options.createdAt || obj.createdAt || Date.now();
  const perPixelTargetFind = Boolean(
    options.perPixelTargetFind ?? obj.perPixelTargetFind ?? false
  );
  const isInkOrGroup =
    omniType === 'ink' ||
    omniType === 'highlighter' ||
    omniType === 'user-group';
  const defaultFixed = isInkOrGroup ? false : true;

  const fixedStrokeWidth =
    options.fixedStrokeWidth !== undefined
      ? Boolean(options.fixedStrokeWidth)
      : obj.fixedStrokeWidth !== undefined
      ? Boolean(obj.fixedStrokeWidth)
      : defaultFixed;
  const arrowHeadStyle =
    options.arrowHeadStyle || obj.arrowHeadStyle || store.getState().arrowEndHeadStyle || 'stealth';
  const arrowStartHeadStyle =
    options.arrowStartHeadStyle || obj.arrowStartHeadStyle || store.getState().arrowStartHeadStyle || 'none';
  const arrowEndHeadStyle =
    options.arrowEndHeadStyle || obj.arrowEndHeadStyle || store.getState().arrowEndHeadStyle || 'stealth';
  const lineDashMode =
    options.lineDashMode || obj.lineDashMode || store.getState().lineDashMode || 'solid';
  const curvePoints =
    options.curvePoints !== undefined ? options.curvePoints : obj.curvePoints || [];
  const fillMode =
    options.fillMode || obj.fillMode || store.getState().shapeFillMode || 'outline';
  const centerlinePoints =
    options.centerlinePoints !== undefined
      ? options.centerlinePoints
      : obj.centerlinePoints || null;
  const baseStrokeWidth =
    options.baseStrokeWidth !== undefined
      ? options.baseStrokeWidth
      : obj.baseStrokeWidth !== undefined
      ? obj.baseStrokeWidth
      : obj.strokeWidth || 4;
  const shapeMeta =
    options.shapeMeta !== undefined ? options.shapeMeta : obj.shapeMeta || null;
  const graphMeta =
    options.graphMeta !== undefined ? options.graphMeta : obj.graphMeta || null;
  const tableMeta =
    options.tableMeta !== undefined ? options.tableMeta : obj.tableMeta || null;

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
    } else {
      if (obj.stroke && isNeutralInk(obj.stroke)) {
        obj.set('stroke', neutral);
      }
      if (
        typeof obj.fill === 'string' &&
        obj.fill !== 'transparent' &&
        obj.fill !== 'none' &&
        (isNeutralInk(obj.fill) || isNeutralInk(baseFillColor))
      ) {
        obj.set('fill', neutral);
      }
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
    perPixelTargetFind,
    centerlinePoints,
    baseStrokeWidth,
    fixedStrokeWidth,
    arrowHeadStyle,
    arrowStartHeadStyle,
    arrowEndHeadStyle,
    lineDashMode,
    curvePoints,
    fillMode,
    shapeMeta,
    graphMeta,
    tableMeta,
    smartAwarenessInking,
    strokeUniform: fixedStrokeWidth
  });

  if (obj.type === 'group' && typeof obj.getObjects === 'function') {
    obj.getObjects().forEach((child) => {
      child.set('strokeUniform', fixedStrokeWidth);
    });
  }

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
  const isArrow = isArrowObject(obj);
  const themeId = store.getState().theme;
  const customBg = store.getState().customBgColor;
  const contrastInk = resolveAutoContrastColor(themeId, customBg);
  const isDark = contrastInk === NEUTRAL_LIGHT_INK;

  if (obj.omniType === 'highlighter') {
    obj.globalCompositeOperation = isDark ? 'screen' : 'multiply';
  }

  if (isArrow) {
    obj.set({
      lockMovementX: isLocked,
      lockMovementY: isLocked,
      lockRotation: true,
      lockScalingX: true,
      lockScalingY: true,
      lockSkewingX: true,
      lockSkewingY: true,
      hasControls: false,
      hasBorders: false,
      perPixelTargetFind: true,
      targetFindTolerance: 10
    });
    return;
  }

  if (isGraphObject(obj)) {
    if (isLocked) {
      obj.__omniAllowSelect = false;
      obj.set({
        lockMovementX: true,
        lockMovementY: true,
        lockRotation: true,
        lockScalingX: true,
        lockScalingY: true,
        lockSkewingX: true,
        lockSkewingY: true,
        hasControls: false,
        hasBorders: false,
        selectable: false,
        evented: false,
        borderColor: '#f59e0b',
        borderDashArray: [6, 4]
      });
    } else {
      const allowSelect = Boolean(obj.__omniAllowSelect);
      obj.set({
        lockMovementX: !allowSelect,
        lockMovementY: !allowSelect,
        lockRotation: true,
        lockScalingX: true,
        lockScalingY: true,
        lockSkewingX: true,
        lockSkewingY: true,
        hasControls: allowSelect,
        hasBorders: allowSelect,
        selectable: allowSelect,
        evented: allowSelect,
        borderColor: '#3b82f6',
        borderDashArray: null,
        perPixelTargetFind: false
      });
    }
    return;
  }

  if (isTableObject(obj)) {
    obj.set({
      lockMovementX: isLocked,
      lockMovementY: isLocked,
      lockRotation: true,
      lockScalingX: true,
      lockScalingY: true,
      lockSkewingX: true,
      lockSkewingY: true,
      hasControls: true,
      hasBorders: true,
      borderColor: isLocked ? '#f59e0b' : '#3b82f6',
      borderDashArray: isLocked ? [6, 4] : null,
      perPixelTargetFind: false
    });
    return;
  }

  if (isBoardImageObject(obj)) {
    if (isLocked) {
      obj.__omniAllowSelect = false;
      obj.set({
        lockMovementX: true,
        lockMovementY: true,
        lockRotation: true,
        lockScalingX: true,
        lockScalingY: true,
        lockSkewingX: true,
        lockSkewingY: true,
        hasControls: false,
        hasBorders: false,
        selectable: false,
        evented: false,
        borderColor: '#f59e0b',
        borderDashArray: [6, 4]
      });
    } else {
      const allowSelect = Boolean(obj.__omniAllowSelect);
      obj.set({
        lockMovementX: false,
        lockMovementY: false,
        lockRotation: false,
        lockScalingX: false,
        lockScalingY: false,
        lockSkewingX: false,
        lockSkewingY: false,
        hasControls: true,
        hasBorders: true,
        selectable: allowSelect,
        evented: allowSelect,
        borderColor: isCloner ? '#10b981' : '#2563eb',
        borderDashArray: isCloner ? [5, 3] : null
      });
    }
    return;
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
      hasBorders: true,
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
      hasBorders: true,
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
      hasBorders: true,
      borderColor: '#2563eb',
      borderDashArray: null
    });
  }

  // Adaptive Corner Sizes: If the stroke or object is small, make control points smaller and hide midpoint crowding handles
  if (!isLocked) {
    const objW = (obj.width || 0) * (obj.scaleX || 1);
    const objH = (obj.height || 0) * (obj.scaleY || 1);
    if (objW < 55 || objH < 55) {
      obj.set({
        cornerSize: 5,
        touchCornerSize: 7,
        padding: 7
      });
      if (typeof obj.setControlsVisibility === 'function') {
        obj.setControlsVisibility({
          ml: false,
          mr: false,
          mt: false,
          mb: false,
          tl: true,
          tr: true,
          bl: true,
          br: true,
          mtr: true
        });
      }
    } else {
      obj.set({
        cornerSize: 6,
        touchCornerSize: 8,
        padding: 6
      });
      if (typeof obj.setControlsVisibility === 'function') {
        obj.setControlsVisibility({
          ml: true,
          mr: true,
          mt: true,
          mb: true,
          tl: true,
          tr: true,
          bl: true,
          br: true,
          mtr: true
        });
      }
    }
  }

  if (isTextObject(obj)) {
    obj.editable = !isLocked;
  }
}

export function applyThemeContrastToCanvas(canvas, themeId) {
  if (!canvas) return;
  const customBg = store.getState().customBgColor;
  const targetNeutral = resolveAutoContrastColor(themeId, customBg);
  const isDark = targetNeutral === NEUTRAL_LIGHT_INK;

  const inspectAndInvert = (obj, forceParentAutoContrast = false) => {
    if (!obj) return;
    if (obj.globalCompositeOperation === 'difference') {
      obj.set('globalCompositeOperation', 'source-over');
      obj.dirty = true;
    }
    const effectiveAuto = Boolean(obj.autoContrast || forceParentAutoContrast);

    if (obj.type === 'group' && typeof obj.getObjects === 'function') {
      obj.getObjects().forEach((child) => inspectAndInvert(child, effectiveAuto));
      obj.dirty = true;
      return;
    }

    if (obj.omniType === 'highlighter') {
      obj.set('globalCompositeOperation', isDark ? 'screen' : 'multiply');
    }

    if (obj.omniType === 'pdf-slide' || Boolean(obj.pdfSlideMeta)) {
      if (obj.autoContrast === undefined) {
        obj.set('autoContrast', true);
      }
      if (obj.autoContrast || forceParentAutoContrast) {
        obj.set('omniInverted', isDark);
        obj.dirty = true;
      }
      return;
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

  const objects = [...canvas.getObjects()];
  objects.forEach((o) => {
    if (isGraphObject(o) && o.graphMeta) {
      rebuildCartesianGraph(canvas, o, o.graphMeta, false);
    } else {
      inspectAndInvert(o, false);
    }
  });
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
        const clonedMeta = item.shapeMeta
          ? {
              ...item.shapeMeta,
              x1: item.shapeMeta.x1 + offset,
              y1: item.shapeMeta.y1 + offset,
              x2: item.shapeMeta.x2 + offset,
              y2: item.shapeMeta.y2 + offset,
              cx: item.shapeMeta.cx !== undefined ? item.shapeMeta.cx + offset : undefined,
              cy: item.shapeMeta.cy !== undefined ? item.shapeMeta.cy + offset : undefined,
              curvePoints: Array.isArray(item.shapeMeta.curvePoints)
                ? item.shapeMeta.curvePoints.map((pt) => ({
                    x: pt.x + offset,
                    y: pt.y + offset
                  }))
                : []
            }
          : null;

        const clonedGraphMeta = item.graphMeta
          ? {
              ...JSON.parse(JSON.stringify(item.graphMeta)),
              ox: item.graphMeta.ox + offset,
              oy: item.graphMeta.oy + offset
            }
          : null;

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
          perPixelTargetFind: item.perPixelTargetFind,
          centerlinePoints: item.centerlinePoints,
          baseStrokeWidth: item.baseStrokeWidth,
          fixedStrokeWidth: item.fixedStrokeWidth,
          arrowHeadStyle: item.arrowHeadStyle,
          arrowStartHeadStyle: item.arrowStartHeadStyle,
          arrowEndHeadStyle: item.arrowEndHeadStyle,
          lineDashMode: item.lineDashMode,
          curvePoints: item.curvePoints,
          fillMode: item.fillMode,
          shapeMeta: clonedMeta,
          graphMeta: clonedGraphMeta,
          tableMeta: item.tableMeta ? JSON.parse(JSON.stringify(item.tableMeta)) : null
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
    const clonedMeta = targetObj.shapeMeta
      ? {
          ...targetObj.shapeMeta,
          x1: targetObj.shapeMeta.x1 + offset,
          y1: targetObj.shapeMeta.y1 + offset,
          x2: targetObj.shapeMeta.x2 + offset,
          y2: targetObj.shapeMeta.y2 + offset,
          cx: targetObj.shapeMeta.cx !== undefined ? targetObj.shapeMeta.cx + offset : undefined,
          cy: targetObj.shapeMeta.cy !== undefined ? targetObj.shapeMeta.cy + offset : undefined,
          curvePoints: Array.isArray(targetObj.shapeMeta.curvePoints)
            ? targetObj.shapeMeta.curvePoints.map((pt) => ({
                x: pt.x + offset,
                y: pt.y + offset
              }))
            : []
        }
      : null;

    const clonedGraphMeta = targetObj.graphMeta
      ? {
          ...JSON.parse(JSON.stringify(targetObj.graphMeta)),
          ox: targetObj.graphMeta.ox + offset,
          oy: targetObj.graphMeta.oy + offset
        }
      : null;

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
      perPixelTargetFind: targetObj.perPixelTargetFind,
      centerlinePoints: targetObj.centerlinePoints,
      baseStrokeWidth: targetObj.baseStrokeWidth,
      fixedStrokeWidth: targetObj.fixedStrokeWidth,
      arrowHeadStyle: targetObj.arrowHeadStyle,
      arrowStartHeadStyle: targetObj.arrowStartHeadStyle,
      arrowEndHeadStyle: targetObj.arrowEndHeadStyle,
      lineDashMode: targetObj.lineDashMode,
      curvePoints: targetObj.curvePoints,
      fillMode: targetObj.fillMode,
      shapeMeta: clonedMeta,
      graphMeta: clonedGraphMeta,
      tableMeta: targetObj.tableMeta ? JSON.parse(JSON.stringify(targetObj.tableMeta)) : null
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

export function seedDemoObjects(canvas) {
  if (!canvas || !window.fabric) return;
  const { fabric } = window;
  const themeId = store.getState().theme;
  const customBg = store.getState().customBgColor;
  const contrastInk = resolveAutoContrastColor(themeId, customBg);

  // 1. Auto-Contrast Stroke Card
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

  // 2. Green 5-Pointed Star Infinite Cloner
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

  // 3. Locked Peach Card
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
  const lockedText = new fabric.Text('LOCKED SHAPE\nHold 400ms to Unlock', {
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

  // 4. Right-Angled Classroom Geometry Triangle
  const rightTriangle = new fabric.Polygon(
    [
      { x: 0, y: 0 },
      { x: 0, y: 128 },
      { x: 180, y: 128 }
    ],
    {
      left: 185,
      top: 370,
      fill: 'rgba(56, 189, 248, 0.15)',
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

  // 5. Yellow Sticky Instruction Note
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

function buildArrowHeadPrimitive(tipX, tipY, angle, headStyle, strokeColor, strokeWidth) {
  const { fabric } = window;
  if (!headStyle || headStyle === 'none') {
    return {
      headObj: null,
      shaftEndX: tipX,
      shaftEndY: tipY
    };
  }

  const headLen = Math.max(15, strokeWidth * 3.8);
  const headWing = headLen * 0.56;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const nx = -sinA;
  const ny = cosA;

  const baseX = tipX - cosA * headLen;
  const baseY = tipY - sinA * headLen;
  const leftX = baseX + nx * headWing;
  const leftY = baseY + ny * headWing;
  const rightX = baseX - nx * headWing;
  const rightY = baseY - ny * headWing;

  if (headStyle === 'open') {
    const openSvg = `M ${leftX.toFixed(2)} ${leftY.toFixed(2)} L ${tipX.toFixed(2)} ${tipY.toFixed(2)} L ${rightX.toFixed(2)} ${rightY.toFixed(2)}`;
    const headObj = new fabric.Path(openSvg, {
      fill: 'transparent',
      stroke: strokeColor,
      strokeWidth,
      strokeLineCap: 'round',
      strokeLineJoin: 'round'
    });
    return {
      headObj,
      shaftEndX: tipX - cosA * (strokeWidth * 0.35),
      shaftEndY: tipY - sinA * (strokeWidth * 0.35)
    };
  }

  if (headStyle === 'circle') {
    const r = Math.max(6, strokeWidth * 1.65);
    const cx = tipX - cosA * r;
    const cy = tipY - sinA * r;
    const circleSvg = `M ${(cx - r).toFixed(2)} ${cy.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(cx + r).toFixed(2)} ${cy.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(cx - r).toFixed(2)} ${cy.toFixed(2)} Z`;
    const headObj = new fabric.Path(circleSvg, {
      fill: strokeColor,
      stroke: null,
      strokeWidth: 0
    });
    return {
      headObj,
      shaftEndX: cx,
      shaftEndY: cy
    };
  }

  if (headStyle === 'diamond') {
    const midX = tipX - cosA * (headLen * 0.52);
    const midY = tipY - sinA * (headLen * 0.52);
    const dWing = headLen * 0.42;
    const diamondSvg = [
      `M ${tipX.toFixed(2)} ${tipY.toFixed(2)}`,
      `L ${(midX + nx * dWing).toFixed(2)} ${(midY + ny * dWing).toFixed(2)}`,
      `L ${baseX.toFixed(2)} ${baseY.toFixed(2)}`,
      `L ${(midX - nx * dWing).toFixed(2)} ${(midY - ny * dWing).toFixed(2)}`,
      'Z'
    ].join(' ');
    const headObj = new fabric.Path(diamondSvg, {
      fill: strokeColor,
      stroke: null,
      strokeWidth: 0
    });
    return {
      headObj,
      shaftEndX: midX,
      shaftEndY: midY
    };
  }

  if (headStyle === 'stealth') {
    const notchX = tipX - cosA * (headLen * 0.72);
    const notchY = tipY - sinA * (headLen * 0.72);
    const stealthSvg = [
      `M ${tipX.toFixed(2)} ${tipY.toFixed(2)}`,
      `L ${leftX.toFixed(2)} ${leftY.toFixed(2)}`,
      `L ${notchX.toFixed(2)} ${notchY.toFixed(2)}`,
      `L ${rightX.toFixed(2)} ${rightY.toFixed(2)}`,
      'Z'
    ].join(' ');
    const headObj = new fabric.Path(stealthSvg, {
      fill: strokeColor,
      stroke: null,
      strokeWidth: 0
    });
    return {
      headObj,
      shaftEndX: notchX + cosA * (headLen * 0.15),
      shaftEndY: notchY + sinA * (headLen * 0.15)
    };
  }

  const triSvg = [
    `M ${tipX.toFixed(2)} ${tipY.toFixed(2)}`,
    `L ${leftX.toFixed(2)} ${leftY.toFixed(2)}`,
    `L ${rightX.toFixed(2)} ${rightY.toFixed(2)}`,
    'Z'
  ].join(' ');
  const headObj = new fabric.Path(triSvg, {
    fill: strokeColor,
    stroke: null,
    strokeWidth: 0
  });
  return {
    headObj,
    shaftEndX: baseX + cosA * (headLen * 0.22),
    shaftEndY: baseY + sinA * (headLen * 0.22)
  };
}

export function computeQuadraticControlPointFromMidpoint(x1, y1, x2, y2, midX, midY) {
  return {
    qcx: 2 * midX - 0.5 * (x1 + x2),
    qcy: 2 * midY - 0.5 * (y1 + y2)
  };
}

export function resolveLineDashArray(lineDashMode, strokeWidth = 4) {
  const sw = Math.max(2, strokeWidth);
  if (lineDashMode === 'dashed') {
    return [sw * 2.6, sw * 1.7];
  }
  if (lineDashMode === 'dotted') {
    return [sw * 0.6, sw * 1.9];
  }
  return null;
}

export function buildMultiPointCurveSVG(allPts) {
  if (!allPts || allPts.length < 2) return '';
  if (allPts.length === 2) {
    return `M ${allPts[0].x.toFixed(2)} ${allPts[0].y.toFixed(2)} L ${allPts[1].x.toFixed(2)} ${allPts[1].y.toFixed(2)}`;
  }
  if (allPts.length === 3) {
    const { qcx, qcy } = computeQuadraticControlPointFromMidpoint(
      allPts[0].x,
      allPts[0].y,
      allPts[2].x,
      allPts[2].y,
      allPts[1].x,
      allPts[1].y
    );
    return `M ${allPts[0].x.toFixed(2)} ${allPts[0].y.toFixed(2)} Q ${qcx.toFixed(2)} ${qcy.toFixed(2)} ${allPts[2].x.toFixed(2)} ${allPts[2].y.toFixed(2)}`;
  }

  const cmds = [`M ${allPts[0].x.toFixed(2)} ${allPts[0].y.toFixed(2)}`];
  for (let i = 0; i < allPts.length - 1; i += 1) {
    const p0 = i === 0 ? allPts[0] : allPts[i - 1];
    const p1 = allPts[i];
    const p2 = allPts[i + 1];
    const p3 = i + 2 < allPts.length ? allPts[i + 2] : p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    cmds.push(
      `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
    );
  }
  return cmds.join(' ');
}

export function hexToRgbaTint(hex, alpha = 0.24) {
  return hexToRgba(hex, alpha, `rgba(56, 189, 248, ${alpha})`);
}

export function buildPhase3ShapeGroup(
  shapeType,
  x1,
  y1,
  x2,
  y2,
  strokeColor,
  strokeWidth,
  autoContrast,
  arrowHeadStyle = store.getState().arrowEndHeadStyle || 'stealth',
  fixedStrokeWidth = store.getState().fixedStrokeWidth ?? true,
  customMidPoint = null,
  baseDistOverride = null,
  fillMode = store.getState().shapeFillMode || 'outline',
  fillColor = store.getState().shapeFillColor || '#38bdf8',
  lineOptions = null
) {
  const { fabric } = window;
  const state = store.getState();
  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const w = Math.max(24, Math.abs(x2 - x1));
  const h = Math.max(24, Math.abs(y2 - y1));
  const resolvedFill =
    fillMode === 'filled' ? hexToRgbaTint(fillColor, 0.28) : 'transparent';

  const isPureStraight = shapeType === 'straight-line';

  const startHeadStyle = isPureStraight
    ? 'none'
    : lineOptions?.startHeadStyle !== undefined
    ? lineOptions.startHeadStyle
    : arrowHeadStyle === 'double'
    ? 'triangle'
    : state.arrowStartHeadStyle || 'none';

  const endHeadStyle = isPureStraight
    ? 'none'
    : lineOptions?.endHeadStyle !== undefined
    ? lineOptions.endHeadStyle
    : state.arrowEndHeadStyle !== undefined
    ? state.arrowEndHeadStyle
    : arrowHeadStyle || 'stealth';

  const lineDashMode =
    lineOptions?.lineDashMode !== undefined
      ? lineOptions.lineDashMode
      : state.lineDashMode || 'solid';

  const curvePoints = isPureStraight
    ? []
    : Array.isArray(lineOptions?.curvePoints)
    ? lineOptions.curvePoints.map((p) => ({ x: Number(p.x), y: Number(p.y) }))
    : [];

  const dist = Math.max(24, Math.hypot(x2 - x1, y2 - y1));
  const baseDist = baseDistOverride || dist;

  let effectiveStrokeWidth = strokeWidth;
  if (
    !fixedStrokeWidth &&
    (shapeType === 'straight-line' ||
      shapeType === 'arrow' ||
      shapeType === 'curved-arrow' ||
      shapeType === 'elbow-arrow')
  ) {
    const ratio = Math.max(0.5, Math.min(4.0, dist / Math.max(60, baseDist)));
    effectiveStrokeWidth = Math.max(1.5, strokeWidth * ratio);
  }

  const dashArray = resolveLineDashArray(lineDashMode, effectiveStrokeWidth);
  const lineCapStyle = lineDashMode === 'dotted' ? 'round' : 'butt';

  let items = [];
  let savedMidX = (x1 + x2) / 2;
  let savedMidY = (y1 + y2) / 2;

  if (shapeType === 'straight-line' || shapeType === 'arrow') {
    const safeX2 = Math.hypot(x2 - x1, y2 - y1) < 8 ? x1 + 90 : x2;
    const safeY2 = Math.hypot(x2 - x1, y2 - y1) < 8 ? y1 : y2;

    let endAngle = Math.atan2(safeY2 - y1, safeX2 - x1);
    let startAngle = endAngle + Math.PI;

    if (curvePoints.length === 1) {
      const { qcx, qcy } = computeQuadraticControlPointFromMidpoint(
        x1,
        y1,
        safeX2,
        safeY2,
        curvePoints[0].x,
        curvePoints[0].y
      );
      endAngle = Math.atan2(safeY2 - qcy, safeX2 - qcx);
      startAngle = Math.atan2(y1 - qcy, x1 - qcx);
    } else if (curvePoints.length > 1) {
      const lastCp = curvePoints[curvePoints.length - 1];
      const firstCp = curvePoints[0];
      endAngle = Math.atan2(safeY2 - lastCp.y, safeX2 - lastCp.x);
      startAngle = Math.atan2(y1 - firstCp.y, x1 - firstCp.x);
    }

    let shaftStartX = x1;
    let shaftStartY = y1;
    let startHeadObj = null;
    if (startHeadStyle && startHeadStyle !== 'none') {
      const startHead = buildArrowHeadPrimitive(
        x1,
        y1,
        startAngle,
        startHeadStyle,
        strokeColor,
        effectiveStrokeWidth
      );
      shaftStartX = startHead.shaftEndX;
      shaftStartY = startHead.shaftEndY;
      startHeadObj = startHead.headObj;
    }

    let shaftEndX = safeX2;
    let shaftEndY = safeY2;
    let endHeadObj = null;
    if (endHeadStyle && endHeadStyle !== 'none') {
      const endHead = buildArrowHeadPrimitive(
        safeX2,
        safeY2,
        endAngle,
        endHeadStyle,
        strokeColor,
        effectiveStrokeWidth
      );
      shaftEndX = endHead.shaftEndX;
      shaftEndY = endHead.shaftEndY;
      endHeadObj = endHead.headObj;
    }

    const splinePts = [
      { x: shaftStartX, y: shaftStartY },
      ...curvePoints,
      { x: shaftEndX, y: shaftEndY }
    ];
    const shaftSvg = buildMultiPointCurveSVG(splinePts);

    const shaft = new fabric.Path(shaftSvg, {
      fill: 'transparent',
      stroke: strokeColor,
      strokeWidth: effectiveStrokeWidth,
      strokeDashArray: dashArray,
      strokeLineCap: lineCapStyle,
      strokeLineJoin: 'round',
      strokeUniform: fixedStrokeWidth
    });

    savedMidX = (x1 + safeX2) / 2;
    savedMidY = (y1 + safeY2) / 2;
    items = [shaft];
    if (startHeadObj) items.push(startHeadObj);
    if (endHeadObj) items.push(endHeadObj);
  } else if (shapeType === 'curved-arrow') {
    if (customMidPoint && typeof customMidPoint.cx === 'number') {
      savedMidX = customMidPoint.cx;
      savedMidY = customMidPoint.cy;
    } else {
      const chordAngle = Math.atan2(y2 - y1, x2 - x1);
      const perpX = -Math.sin(chordAngle);
      const perpY = Math.cos(chordAngle);
      savedMidX = (x1 + x2) / 2 - perpX * (dist * 0.22);
      savedMidY = (y1 + y2) / 2 - perpY * (dist * 0.22);
    }

    const { qcx, qcy } = computeQuadraticControlPointFromMidpoint(
      x1,
      y1,
      x2,
      y2,
      savedMidX,
      savedMidY
    );

    const endAngle = Math.atan2(y2 - qcy, x2 - qcx);
    const startAngle = Math.atan2(y1 - qcy, x1 - qcx);

    let startX = x1;
    let startY = y1;
    let startHeadObj = null;
    if (startHeadStyle && startHeadStyle !== 'none') {
      const startHead = buildArrowHeadPrimitive(
        x1,
        y1,
        startAngle,
        startHeadStyle,
        strokeColor,
        effectiveStrokeWidth
      );
      startX = startHead.shaftEndX;
      startY = startHead.shaftEndY;
      startHeadObj = startHead.headObj;
    }

    let endX = x2;
    let endY = y2;
    let endHeadObj = null;
    if (endHeadStyle && endHeadStyle !== 'none') {
      const endHead = buildArrowHeadPrimitive(
        x2,
        y2,
        endAngle,
        endHeadStyle,
        strokeColor,
        effectiveStrokeWidth
      );
      endX = endHead.shaftEndX;
      endY = endHead.shaftEndY;
      endHeadObj = endHead.headObj;
    }

    const curveSvg = `M ${startX.toFixed(2)} ${startY.toFixed(2)} Q ${qcx.toFixed(2)} ${qcy.toFixed(2)} ${endX.toFixed(2)} ${endY.toFixed(2)}`;
    const curve = new fabric.Path(curveSvg, {
      fill: 'transparent',
      stroke: strokeColor,
      strokeWidth: effectiveStrokeWidth,
      strokeDashArray: dashArray,
      strokeLineCap: lineCapStyle,
      strokeUniform: fixedStrokeWidth
    });

    items = [curve];
    if (startHeadObj) items.push(startHeadObj);
    if (endHeadObj) items.push(endHeadObj);
  } else if (shapeType === 'elbow-arrow') {
    const midX =
      customMidPoint && typeof customMidPoint.cx === 'number'
        ? customMidPoint.cx
        : (x1 + x2) / 2;
    savedMidX = midX;
    savedMidY = (y1 + y2) / 2;

    const endDir = x2 >= midX ? 0 : Math.PI;
    const startDir = x1 <= midX ? Math.PI : 0;

    let startX = x1;
    let startY = y1;
    let startHeadObj = null;
    if (startHeadStyle && startHeadStyle !== 'none') {
      const startHead = buildArrowHeadPrimitive(
        x1,
        y1,
        startDir,
        startHeadStyle,
        strokeColor,
        effectiveStrokeWidth
      );
      startX = startHead.shaftEndX;
      startY = startHead.shaftEndY;
      startHeadObj = startHead.headObj;
    }

    let endX = x2;
    let endY = y2;
    let endHeadObj = null;
    if (endHeadStyle && endHeadStyle !== 'none') {
      const endHead = buildArrowHeadPrimitive(
        x2,
        y2,
        endDir,
        endHeadStyle,
        strokeColor,
        effectiveStrokeWidth
      );
      endX = endHead.shaftEndX;
      endY = endHead.shaftEndY;
      endHeadObj = endHead.headObj;
    }

    const elbowSvg = `M ${startX.toFixed(2)} ${startY.toFixed(2)} L ${midX.toFixed(2)} ${startY.toFixed(2)} L ${midX.toFixed(2)} ${y2.toFixed(2)} L ${endX.toFixed(2)} ${endY.toFixed(2)}`;
    const elbow = new fabric.Path(elbowSvg, {
      fill: 'transparent',
      stroke: strokeColor,
      strokeWidth: effectiveStrokeWidth,
      strokeDashArray: dashArray,
      strokeLineCap: lineCapStyle,
      strokeLineJoin: 'round',
      strokeUniform: fixedStrokeWidth
    });

    items = [elbow];
    if (startHeadObj) items.push(startHeadObj);
    if (endHeadObj) items.push(endHeadObj);
  } else if (shapeType === 'right-triangle') {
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
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeUniform: fixedStrokeWidth
      }),
      new fabric.Path(rAngleSvg, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth * 0.65),
        strokeUniform: fixedStrokeWidth
      }),
      new fabric.Path(arcSvg, {
        fill: 'transparent',
        stroke: '#f59e0b',
        strokeWidth: Math.max(1.5, strokeWidth * 0.65),
        strokeUniform: fixedStrokeWidth
      })
    ];
  } else if (shapeType === 'iso-triangle') {
    const isoSvg = `M ${minX + w / 2} ${minY} L ${minX + w} ${minY + h} L ${minX} ${minY + h} Z`;
    const altSvg = `M ${minX + w / 2} ${minY} L ${minX + w / 2} ${minY + h}`;
    items = [
      new fabric.Path(altSvg, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth * 0.65),
        strokeDashArray: [5, 5],
        opacity: 0.6,
        strokeUniform: fixedStrokeWidth
      }),
      new fabric.Path(isoSvg, {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeUniform: fixedStrokeWidth
      })
    ];
  } else if (shapeType === 'rectangle') {
    const rectSvg = `M ${minX} ${minY} L ${minX + w} ${minY} L ${minX + w} ${minY + h} L ${minX} ${minY + h} Z`;
    items = [
      new fabric.Path(rectSvg, {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeUniform: fixedStrokeWidth
      })
    ];
  } else if (shapeType === 'circle') {
    const rx = w / 2;
    const ry = h / 2;
    const cx = minX + rx;
    const cy = minY + ry;
    const ellSvg = `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    items = [
      new fabric.Path(ellSvg, {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeUniform: fixedStrokeWidth
      })
    ];
  } else if (shapeType === 'pentagon' || shapeType === 'hexagon') {
    const sides = shapeType === 'pentagon' ? 5 : 6;
    const cx = minX + w / 2;
    const cy = minY + h / 2;
    const rx = w / 2;
    const ry = h / 2;
    const polyCmds = [];
    for (let i = 0; i < sides; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / sides;
      const px = cx + Math.cos(a) * rx;
      const py = cy + Math.sin(a) * ry;
      polyCmds.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(2)} ${py.toFixed(2)}`);
    }
    polyCmds.push('Z');
    items = [
      new fabric.Path(polyCmds.join(' '), {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeUniform: fixedStrokeWidth
      })
    ];
  } else if (shapeType === 'cube') {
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
        opacity: 0.65,
        strokeUniform: fixedStrokeWidth
      }),
      new fabric.Path(solidSvg, {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeUniform: fixedStrokeWidth
      })
    ];
  } else if (shapeType === 'cylinder') {
    const rx = w / 2;
    const ry = Math.min(26, h * 0.18);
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
        opacity: 0.65,
        strokeUniform: fixedStrokeWidth
      }),
      new fabric.Path(`${topEllipse} ${sidesAndFrontBottom}`, {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeUniform: fixedStrokeWidth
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
        opacity: 0.65,
        strokeUniform: fixedStrokeWidth
      }),
      new fabric.Path(solidCone, {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeUniform: fixedStrokeWidth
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
        opacity: 0.65,
        strokeUniform: fixedStrokeWidth
      }),
      new fabric.Path(solidPyr, {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeUniform: fixedStrokeWidth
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
        opacity: 0.65,
        strokeUniform: fixedStrokeWidth
      }),
      new fabric.Path(`${outerCircle} ${frontEquator}`, {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeUniform: fixedStrokeWidth
      })
    ];
  }

  const isArrow =
    shapeType === 'straight-line' ||
    shapeType === 'arrow' ||
    shapeType === 'curved-arrow' ||
    shapeType === 'elbow-arrow';

  items.forEach((child) => {
    stampOmniMetadata(child, {
      omniType: `shape-${shapeType}`,
      autoContrast,
      fixedStrokeWidth,
      arrowHeadStyle: endHeadStyle,
      baseStrokeWidth: strokeWidth,
      baseStrokeColor: autoContrast ? NEUTRAL_DARK_INK : strokeColor
    });
  });

  const group = new fabric.Group(items, {
    perPixelTargetFind: isArrow,
    hasBorders: !isArrow,
    hasControls: !isArrow
  });

  stampOmniMetadata(group, {
    omniType: `shape-${shapeType}`,
    autoContrast,
    fixedStrokeWidth,
    arrowHeadStyle: endHeadStyle,
    baseStrokeWidth: strokeWidth,
    baseStrokeColor: autoContrast ? NEUTRAL_DARK_INK : strokeColor,
    baseFillColor: fillMode === 'filled' ? fillColor : null,
    perPixelTargetFind: isArrow,
    shapeMeta: {
      shapeType,
      x1,
      y1,
      x2,
      y2,
      cx: savedMidX,
      cy: savedMidY,
      curvePoints,
      startHeadStyle,
      endHeadStyle,
      lineDashMode,
      baseDist,
      strokeWidth,
      arrowHeadStyle: endHeadStyle,
      fillMode,
      fillColor,
      initLeft: group.left,
      initTop: group.top
    }
  });
  group.set({
    fillMode,
    arrowStartHeadStyle: startHeadStyle,
    arrowEndHeadStyle: endHeadStyle,
    lineDashMode,
    curvePoints
  });

  return group;
}

export function buildCustomPolygonOrZigzag(
  vertices,
  isClosed,
  strokeColor,
  strokeWidth,
  autoContrast,
  fixedStrokeWidth = true,
  fillMode = 'outline',
  fillColor = '#38bdf8'
) {
  const { fabric } = window;
  if (!fabric || !Array.isArray(vertices) || vertices.length < 2) return null;

  const cleanPts = vertices.map((p) => ({ x: Number(p.x), y: Number(p.y) }));
  const resolvedFill =
    isClosed && fillMode === 'filled' ? hexToRgbaTint(fillColor, 0.28) : 'transparent';

  const polyObj = isClosed
    ? new fabric.Polygon(cleanPts, {
        fill: resolvedFill,
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeLineCap: 'round',
        strokeUniform: fixedStrokeWidth,
        perPixelTargetFind: fillMode !== 'filled'
      })
    : new fabric.Polyline(cleanPts, {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeLineCap: 'round',
        strokeUniform: fixedStrokeWidth,
        perPixelTargetFind: true
      });

  stampOmniMetadata(polyObj, {
    omniType: isClosed ? 'shape-polygon' : 'shape-zigzag',
    autoContrast,
    fixedStrokeWidth,
    baseStrokeWidth: strokeWidth,
    baseStrokeColor: autoContrast ? NEUTRAL_DARK_INK : strokeColor,
    baseFillColor: isClosed && fillMode === 'filled' ? fillColor : null,
    perPixelTargetFind: !isClosed || fillMode !== 'filled'
  });
  polyObj.set('fillMode', fillMode);

  return polyObj;
}

export function rebuildArrowFromAnchors(canvas, arrowObj, nextAnchors) {
  if (!canvas || !arrowObj || !arrowObj.shapeMeta) return arrowObj;
  const meta = arrowObj.shapeMeta;
  const targetShapeType = nextAnchors.shapeType || meta.shapeType;
  const x1 = nextAnchors.x1 !== undefined ? nextAnchors.x1 : meta.x1;
  const y1 = nextAnchors.y1 !== undefined ? nextAnchors.y1 : meta.y1;
  const x2 = nextAnchors.x2 !== undefined ? nextAnchors.x2 : meta.x2;
  const y2 = nextAnchors.y2 !== undefined ? nextAnchors.y2 : meta.y2;
  const cx = nextAnchors.cx !== undefined ? nextAnchors.cx : meta.cx;
  const cy = nextAnchors.cy !== undefined ? nextAnchors.cy : meta.cy;
  const curvePoints = Array.isArray(nextAnchors.curvePoints)
    ? nextAnchors.curvePoints
    : Array.isArray(meta.curvePoints)
    ? meta.curvePoints
    : [];
  const startHeadStyle =
    nextAnchors.startHeadStyle !== undefined
      ? nextAnchors.startHeadStyle
      : meta.startHeadStyle || arrowObj.arrowStartHeadStyle || 'none';
  const endHeadStyle =
    nextAnchors.endHeadStyle !== undefined
      ? nextAnchors.endHeadStyle
      : meta.endHeadStyle || arrowObj.arrowEndHeadStyle || arrowObj.arrowHeadStyle || 'stealth';
  const lineDashMode =
    nextAnchors.lineDashMode !== undefined
      ? nextAnchors.lineDashMode
      : meta.lineDashMode || arrowObj.lineDashMode || 'solid';

  const themeId = store.getState().theme;
  const customBg = store.getState().customBgColor;
  const strokeColor = arrowObj.autoContrast
    ? resolveAutoContrastColor(themeId, customBg)
    : arrowObj.baseStrokeColor || '#1e293b';

  const rebuilt = buildPhase3ShapeGroup(
    targetShapeType,
    x1,
    y1,
    x2,
    y2,
    strokeColor,
    arrowObj.baseStrokeWidth || meta.strokeWidth || 4,
    arrowObj.autoContrast,
    endHeadStyle,
    arrowObj.fixedStrokeWidth !== false,
    { cx, cy },
    meta.baseDist || Math.hypot(x2 - x1, y2 - y1),
    meta.fillMode || 'outline',
    meta.fillColor || '#38bdf8',
    {
      startHeadStyle,
      endHeadStyle,
      lineDashMode,
      curvePoints
    }
  );

  rebuilt.set({
    omniId: arrowObj.omniId,
    omniLocked: arrowObj.omniLocked,
    infiniteCloner: arrowObj.infiniteCloner
  });
  applyObjectInteractionState(rebuilt);

  const idx = canvas.getObjects().indexOf(arrowObj);
  canvas.remove(arrowObj);
  if (idx >= 0) {
    canvas.insertAt(rebuilt, idx, false);
  } else {
    canvas.add(rebuilt);
  }
  canvas.setActiveObject(rebuilt);
  return rebuilt;
}

export function rebakeScaledShapeGroup(canvas, groupObj) {
  if (!canvas || !groupObj || !groupObj.shapeMeta || isArrowObject(groupObj)) {
    return groupObj;
  }
  const meta = groupObj.shapeMeta;

  if (!groupObj.fixedStrokeWidth) {
    return groupObj;
  }

  const scaleX = groupObj.scaleX || 1;
  const scaleY = groupObj.scaleY || 1;
  if (Math.abs(scaleX - 1) < 0.01 && Math.abs(scaleY - 1) < 0.01) {
    return groupObj;
  }

  const left = groupObj.left || 0;
  const top = groupObj.top || 0;
  const angle = groupObj.angle || 0;
  const flipX = Boolean(groupObj.flipX);
  const flipY = Boolean(groupObj.flipY);

  const origMinX = Math.min(meta.x1, meta.x2);
  const origMinY = Math.min(meta.y1, meta.y2);
  const newX1 = left + (meta.x1 - origMinX) * scaleX;
  const newY1 = top + (meta.y1 - origMinY) * scaleY;
  const newX2 = left + (meta.x2 - origMinX) * scaleX;
  const newY2 = top + (meta.y2 - origMinY) * scaleY;

  const themeId = store.getState().theme;
  const customBg = store.getState().customBgColor;
  const strokeColor = groupObj.autoContrast
    ? resolveAutoContrastColor(themeId, customBg)
    : groupObj.baseStrokeColor || '#1e293b';

  const rebuilt = buildPhase3ShapeGroup(
    meta.shapeType,
    newX1,
    newY1,
    newX2,
    newY2,
    strokeColor,
    groupObj.baseStrokeWidth || meta.strokeWidth || 4,
    groupObj.autoContrast,
    groupObj.arrowHeadStyle || meta.arrowHeadStyle || 'stealth',
    true,
    null,
    null,
    meta.fillMode || groupObj.fillMode || 'outline',
    meta.fillColor || '#38bdf8'
  );

  rebuilt.set({
    omniId: groupObj.omniId,
    omniLocked: groupObj.omniLocked,
    infiniteCloner: groupObj.infiniteCloner,
    angle,
    flipX,
    flipY
  });
  applyObjectInteractionState(rebuilt);

  const idx = canvas.getObjects().indexOf(groupObj);
  canvas.remove(groupObj);
  if (idx >= 0) {
    canvas.insertAt(rebuilt, idx, false);
  } else {
    canvas.add(rebuilt);
  }
  canvas.setActiveObject(rebuilt);
  canvas.requestRenderAll();
  return rebuilt;
}

let mathFormulaEvaluatorHook = null;

export function registerMathEvaluatorHook(fn) {
  mathFormulaEvaluatorHook = fn;
}

export function getGraphAxisEndpointsWorld(meta) {
  const ox = Number(meta.ox) || 760;
  const oy = Number(meta.oy) || 480;
  const unitPx = Math.max(16, Number(meta.unitPx) || 32);
  const xMin = Math.min(-1, Math.round(Number(meta.xMin) ?? -10));
  const xMax = Math.max(1, Math.round(Number(meta.xMax) ?? 10));
  const yMin = Math.min(-1, Math.round(Number(meta.yMin) ?? -10));
  const yMax = Math.max(1, Math.round(Number(meta.yMax) ?? 10));
  const extPad = 20;

  return {
    ox,
    oy,
    unitPx,
    xMin,
    xMax,
    yMin,
    yMax,
    leftX: ox + xMin * unitPx - extPad,
    rightX: ox + xMax * unitPx + extPad,
    topY: oy - yMax * unitPx - extPad,
    bottomY: oy - yMin * unitPx + extPad
  };
}

export function buildCartesianGraphGroup(rawMeta = {}) {
  const { fabric } = window;
  const state = store.getState();
  const axisColor = resolveAutoContrastColor(state.theme, state.customBgColor);
  const isDarkTheme = axisColor === NEUTRAL_LIGHT_INK;

  const bounds = getGraphAxisEndpointsWorld(rawMeta);
  const { ox, oy, unitPx, xMin, xMax, yMin, yMax, leftX, rightX, topY, bottomY } = bounds;
  const showGrid =
    rawMeta.showGrid !== undefined ? Boolean(rawMeta.showGrid) : state.graphShowGrid;
  const equations = Array.isArray(rawMeta.equations) ? rawMeta.equations : [];

  const gridMajorColor = isDarkTheme
    ? 'rgba(148, 163, 184, 0.22)'
    : 'rgba(71, 85, 105, 0.18)';
  const gridMinorColor = isDarkTheme
    ? 'rgba(148, 163, 184, 0.09)'
    : 'rgba(71, 85, 105, 0.08)';

  const items = [];

  if (showGrid) {
    const minorCmds = [];
    const majorCmds = [];
    const minGridX = ox + xMin * unitPx;
    const maxGridX = ox + xMax * unitPx;
    const minGridY = oy - yMax * unitPx;
    const maxGridY = oy - yMin * unitPx;

    // Standard 5x5 grid squares:
    // If unitPx >= 28, add 5 subdivisions per integer unit (step 0.2) so each unit is a 5x5 grid!
    // If unitPx < 28, integer lines with every 5th line as major line (5x5 units per major block).
    const subDivs = unitPx >= 28 ? 5 : 1;
    const totalStepX = Math.round((xMax - xMin) * subDivs);
    const totalStepY = Math.round((yMax - yMin) * subDivs);

    for (let i = 0; i <= totalStepX; i += 1) {
      const u = xMin + i / subDivs;
      if (Math.abs(u) < 1e-5) continue;
      const gx = (ox + u * unitPx).toFixed(2);
      const isMajor = subDivs > 1 ? Math.abs(Math.round(u) - u) < 1e-4 : Math.round(u) % 5 === 0;
      const targetArr = isMajor ? majorCmds : minorCmds;
      targetArr.push(`M ${gx} ${minGridY.toFixed(2)} L ${gx} ${maxGridY.toFixed(2)}`);
    }

    for (let j = 0; j <= totalStepY; j += 1) {
      const v = yMin + j / subDivs;
      if (Math.abs(v) < 1e-5) continue;
      const gy = (oy - v * unitPx).toFixed(2);
      const isMajor = subDivs > 1 ? Math.abs(Math.round(v) - v) < 1e-4 : Math.round(v) % 5 === 0;
      const targetArr = isMajor ? majorCmds : minorCmds;
      targetArr.push(`M ${minGridX.toFixed(2)} ${gy} L ${maxGridX.toFixed(2)} ${gy}`);
    }

    if (minorCmds.length > 0) {
      items.push(
        new fabric.Path(minorCmds.join(' '), {
          fill: 'transparent',
          stroke: gridMinorColor,
          strokeWidth: 1,
          selectable: false,
          evented: false
        })
      );
    }
    if (majorCmds.length > 0) {
      items.push(
        new fabric.Path(majorCmds.join(' '), {
          fill: 'transparent',
          stroke: gridMajorColor,
          strokeWidth: 1.35,
          selectable: false,
          evented: false
        })
      );
    }
  }

  const axisWidth = 2.4;
  const posXHead = buildArrowHeadPrimitive(rightX, oy, 0, 'stealth', axisColor, axisWidth);
  const negXHead = buildArrowHeadPrimitive(leftX, oy, Math.PI, 'stealth', axisColor, axisWidth);
  const posYHead = buildArrowHeadPrimitive(ox, topY, -Math.PI / 2, 'stealth', axisColor, axisWidth);
  const negYHead = buildArrowHeadPrimitive(ox, bottomY, Math.PI / 2, 'stealth', axisColor, axisWidth);

  const axesSvg = [
    `M ${negXHead.shaftEndX.toFixed(2)} ${oy.toFixed(2)} L ${posXHead.shaftEndX.toFixed(2)} ${oy.toFixed(2)}`,
    `M ${ox.toFixed(2)} ${negYHead.shaftEndY.toFixed(2)} L ${ox.toFixed(2)} ${posYHead.shaftEndY.toFixed(2)}`
  ].join(' ');

  const tickCmds = [];
  const tickHalf = 4.5;
  const maxSpan = Math.max(xMax - xMin, yMax - yMin);
  const labelStep = maxSpan > 48 ? 5 : maxSpan > 26 ? 2 : 1;

  for (let u = xMin; u <= xMax; u += 1) {
    if (u === 0) continue;
    const tx = ox + u * unitPx;
    tickCmds.push(
      `M ${tx.toFixed(2)} ${(oy - tickHalf).toFixed(2)} L ${tx.toFixed(2)} ${(oy + tickHalf).toFixed(2)}`
    );
    if (u % labelStep === 0) {
      items.push(
        new fabric.Text(String(u), {
          left: tx,
          top: oy + 14,
          fontFamily: 'JetBrains Mono, Inter, monospace',
          fontSize: 11,
          fontWeight: '700',
          fill: axisColor,
          originX: 'center',
          originY: 'center'
        })
      );
    }
  }

  for (let v = yMin; v <= yMax; v += 1) {
    if (v === 0) continue;
    const ty = oy - v * unitPx;
    tickCmds.push(
      `M ${(ox - tickHalf).toFixed(2)} ${ty.toFixed(2)} L ${(ox + tickHalf).toFixed(2)} ${ty.toFixed(2)}`
    );
    if (v % labelStep === 0) {
      items.push(
        new fabric.Text(String(v), {
          left: ox - 16,
          top: ty,
          fontFamily: 'JetBrains Mono, Inter, monospace',
          fontSize: 11,
          fontWeight: '700',
          fill: axisColor,
          originX: 'right',
          originY: 'center'
        })
      );
    }
  }

  items.push(
    new fabric.Text('0', {
      left: ox - 10,
      top: oy + 13,
      fontFamily: 'JetBrains Mono, Inter, monospace',
      fontSize: 11,
      fontWeight: '700',
      fill: axisColor,
      originX: 'center',
      originY: 'center'
    }),
    new fabric.Text('x', {
      left: rightX + 12,
      top: oy - 10,
      fontFamily: 'Inter, sans-serif',
      fontSize: 13,
      fontStyle: 'italic',
      fontWeight: '800',
      fill: axisColor,
      originX: 'center',
      originY: 'center'
    }),
    new fabric.Text('−x', {
      left: leftX - 14,
      top: oy - 10,
      fontFamily: 'Inter, sans-serif',
      fontSize: 12,
      fontStyle: 'italic',
      fontWeight: '700',
      fill: axisColor,
      originX: 'center',
      originY: 'center'
    }),
    new fabric.Text('y', {
      left: ox + 14,
      top: topY - 8,
      fontFamily: 'Inter, sans-serif',
      fontSize: 13,
      fontStyle: 'italic',
      fontWeight: '800',
      fill: axisColor,
      originX: 'center',
      originY: 'center'
    }),
    new fabric.Text('−y', {
      left: ox + 16,
      top: bottomY + 8,
      fontFamily: 'Inter, sans-serif',
      fontSize: 12,
      fontStyle: 'italic',
      fontWeight: '700',
      fill: axisColor,
      originX: 'center',
      originY: 'center'
    })
  );

  const axesPath = new fabric.Path(`${axesSvg} ${tickCmds.join(' ')}`, {
    fill: 'transparent',
    stroke: axisColor,
    strokeWidth: axisWidth,
    strokeLineCap: 'round'
  });

  items.push(axesPath, posXHead.headObj, negXHead.headObj, posYHead.headObj, negYHead.headObj);

  if (equations.length > 0) {
    equations.forEach((eqItem, eqIdx) => {
      if (!eqItem || !eqItem.expr) return;
      const curveColor = eqItem.color || '#ef4444';
      const parsed = parseAndCompileEquation(eqItem.expr);
      if (!parsed) return;

      if (parsed.type === 'point') {
        // GeoGebra-style plotted coordinate point with halo ring, inner dot, and label
        const px = ox + parsed.x * unitPx;
        const py = oy - parsed.y * unitPx;
        items.push(
          new fabric.Circle({
            left: px,
            top: py,
            radius: 6.5,
            originX: 'center',
            originY: 'center',
            fill: isDarkTheme ? '#0f172a' : '#ffffff',
            stroke: curveColor,
            strokeWidth: 2,
            selectable: false,
            evented: false
          }),
          new fabric.Circle({
            left: px,
            top: py,
            radius: 4,
            originX: 'center',
            originY: 'center',
            fill: curveColor,
            selectable: false,
            evented: false
          }),
          new fabric.Text(parsed.displayName, {
            left: px + 9,
            top: py - 9,
            fontFamily: 'JetBrains Mono, Inter, monospace',
            fontSize: 12,
            fontWeight: '800',
            fill: curveColor,
            originX: 'left',
            originY: 'bottom',
            selectable: false,
            evented: false
          })
        );
      } else if (parsed.type === 'vertical') {
        // Vertical line x = c
        const vx = ox + parsed.x * unitPx;
        const minGy = oy - yMax * unitPx;
        const maxGy = oy - yMin * unitPx;
        items.push(
          new fabric.Path(`M ${vx.toFixed(2)} ${maxGy.toFixed(2)} L ${vx.toFixed(2)} ${minGy.toFixed(2)}`, {
            fill: 'transparent',
            stroke: curveColor,
            strokeWidth: 2.8,
            strokeLineCap: 'round',
            selectable: false,
            evented: false
          }),
          new fabric.Text(`x = ${parsed.x}`, {
            left: vx + 6,
            top: minGy + 14 + eqIdx * 14,
            fontFamily: 'JetBrains Mono, Inter, monospace',
            fontSize: 12,
            fontWeight: '800',
            fill: curveColor,
            originX: 'left',
            originY: 'center',
            selectable: false,
            evented: false
          })
        );
      } else if (parsed.type === 'circle') {
        // Circle / Ellipse
        const cx = ox + parsed.h * unitPx;
        const cy = oy - parsed.k * unitPx;
        const cr = parsed.r * unitPx;
        items.push(
          new fabric.Circle({
            left: cx,
            top: cy,
            radius: cr,
            originX: 'center',
            originY: 'center',
            fill: 'transparent',
            stroke: curveColor,
            strokeWidth: 2.8,
            selectable: false,
            evented: false
          }),
          new fabric.Text(parsed.displayName, {
            left: ox + (xMax - 0.4) * unitPx,
            top: oy - (yMax - 0.6 - eqIdx * 1.1) * unitPx,
            fontFamily: 'JetBrains Mono, Inter, monospace',
            fontSize: 12.5,
            fontWeight: '800',
            fill: curveColor,
            originX: 'right',
            originY: 'center',
            selectable: false,
            evented: false
          })
        );
      } else if (parsed.type === 'polar') {
        // Polar curve r = f(theta)
        const polarCmds = [];
        const maxTheta = Math.PI * 4;
        const dTheta = 0.02;
        for (let th = 0; th <= maxTheta + 1e-6; th += dTheta) {
          let rVal;
          try {
            rVal = parsed.evalFn(th);
          } catch (_) {
            rVal = NaN;
          }
          if (typeof rVal === 'number' && Number.isFinite(rVal)) {
            const xVal = rVal * Math.cos(th);
            const yVal = rVal * Math.sin(th);
            if (xVal >= xMin - 1 && xVal <= xMax + 1 && yVal >= yMin - 1 && yVal <= yMax + 1) {
              const px = (ox + xVal * unitPx).toFixed(2);
              const py = (oy - yVal * unitPx).toFixed(2);
              polarCmds.push(`${polarCmds.length === 0 ? 'M' : 'L'} ${px} ${py}`);
            }
          }
        }
        if (polarCmds.length > 1) {
          items.push(
            new fabric.Path(polarCmds.join(' '), {
              fill: 'transparent',
              stroke: curveColor,
              strokeWidth: 2.8,
              strokeLineCap: 'round',
              strokeLineJoin: 'round',
              selectable: false,
              evented: false
            }),
            new fabric.Text(parsed.displayName, {
              left: ox + (xMax - 0.4) * unitPx,
              top: oy - (yMax - 0.6 - eqIdx * 1.1) * unitPx,
              fontFamily: 'JetBrains Mono, Inter, monospace',
              fontSize: 12.5,
              fontWeight: '800',
              fill: curveColor,
              originX: 'right',
              originY: 'center',
              selectable: false,
              evented: false
            })
          );
        }
      } else if (parsed.type === 'x_of_y') {
        // Function of y: x = g(y)
        const stepY = 0.04;
        const subPaths = [];
        let currentCmds = [];
        let prevXVal = null;
        const maxJumpX = (xMax - xMin) * 0.85;

        for (let yVal = yMin; yVal <= yMax + 1e-6; yVal += stepY) {
          let xVal;
          try {
            xVal = parsed.evalFn(yVal);
          } catch (_) {
            xVal = NaN;
          }
          if (
            typeof xVal === 'number' &&
            Number.isFinite(xVal) &&
            xVal >= xMin - 0.65 &&
            xVal <= xMax + 0.65
          ) {
            if (prevXVal !== null && Math.abs(xVal - prevXVal) > maxJumpX) {
              if (currentCmds.length > 1) subPaths.push(currentCmds.join(' '));
              currentCmds = [];
            }
            const px = (ox + xVal * unitPx).toFixed(2);
            const py = (oy - yVal * unitPx).toFixed(2);
            currentCmds.push(`${currentCmds.length === 0 ? 'M' : 'L'} ${px} ${py}`);
            prevXVal = xVal;
          } else {
            if (currentCmds.length > 1) subPaths.push(currentCmds.join(' '));
            currentCmds = [];
            prevXVal = null;
          }
        }
        if (currentCmds.length > 1) subPaths.push(currentCmds.join(' '));
        if (subPaths.length > 0) {
          items.push(
            new fabric.Path(subPaths.join(' '), {
              fill: 'transparent',
              stroke: curveColor,
              strokeWidth: 2.8,
              strokeLineCap: 'round',
              strokeLineJoin: 'round',
              selectable: false,
              evented: false
            }),
            new fabric.Text(parsed.displayName, {
              left: ox + (xMax - 0.4) * unitPx,
              top: oy - (yMax - 0.6 - eqIdx * 1.1) * unitPx,
              fontFamily: 'JetBrains Mono, Inter, monospace',
              fontSize: 12.5,
              fontWeight: '800',
              fill: curveColor,
              originX: 'right',
              originY: 'center',
              selectable: false,
              evented: false
            })
          );
        }
      } else {
        // Function of x: y = f(x)
        const stepX = 0.04;
        const subPaths = [];
        let currentCmds = [];
        let prevYVal = null;
        const maxJumpY = (yMax - yMin) * 0.85;

        for (let xVal = xMin; xVal <= xMax + 1e-6; xVal += stepX) {
          let yVal;
          try {
            yVal = parsed.evalFn(xVal);
          } catch (_) {
            yVal = NaN;
          }
          if (
            typeof yVal === 'number' &&
            Number.isFinite(yVal) &&
            yVal >= yMin - 0.65 &&
            yVal <= yMax + 0.65
          ) {
            if (prevYVal !== null && Math.abs(yVal - prevYVal) > maxJumpY) {
              if (currentCmds.length > 1) {
                subPaths.push(currentCmds.join(' '));
              }
              currentCmds = [];
            }
            const px = (ox + xVal * unitPx).toFixed(2);
            const py = (oy - yVal * unitPx).toFixed(2);
            currentCmds.push(`${currentCmds.length === 0 ? 'M' : 'L'} ${px} ${py}`);
            prevYVal = yVal;
          } else {
            if (currentCmds.length > 1) {
              subPaths.push(currentCmds.join(' '));
            }
            currentCmds = [];
            prevYVal = null;
          }
        }
        if (currentCmds.length > 1) {
          subPaths.push(currentCmds.join(' '));
        }

        if (subPaths.length > 0) {
          items.push(
            new fabric.Path(subPaths.join(' '), {
              fill: 'transparent',
              stroke: curveColor,
              strokeWidth: 2.8,
              strokeLineCap: 'round',
              strokeLineJoin: 'round',
              selectable: false,
              evented: false
            }),
            new fabric.Text(parsed.displayName, {
              left: ox + (xMax - 0.4) * unitPx,
              top: oy - (yMax - 0.6 - eqIdx * 1.1) * unitPx,
              fontFamily: 'JetBrains Mono, Inter, monospace',
              fontSize: 12.5,
              fontWeight: '800',
              fill: curveColor,
              originX: 'right',
              originY: 'center',
              selectable: false,
              evented: false
            })
          );
        }
      }
    });
  }

  const group = new fabric.Group(items, {
    hasControls: false,
    hasBorders: true,
    lockRotation: true,
    lockScalingX: true,
    lockScalingY: true
  });

  const normalizedMeta = {
    ox,
    oy,
    unitPx,
    xMin,
    xMax,
    yMin,
    yMax,
    showGrid,
    equations,
    initLeft: group.left,
    initTop: group.top
  };

  stampOmniMetadata(group, {
    omniType: 'cartesian-graph',
    autoContrast: true,
    fixedStrokeWidth: true,
    baseStrokeColor: NEUTRAL_DARK_INK,
    graphMeta: normalizedMeta
  });

  return group;
}

export function rebuildCartesianGraph(
  canvas,
  graphObj,
  nextMetaPatch = {},
  keepActive = true
) {
  if (!canvas || !graphObj || !graphObj.graphMeta) return graphObj;
  const mergedMeta = {
    ...graphObj.graphMeta,
    ...nextMetaPatch
  };

  const rebuilt = buildCartesianGraphGroup(mergedMeta);
  rebuilt.set({
    omniId: graphObj.omniId,
    omniLocked: graphObj.omniLocked,
    infiniteCloner: graphObj.infiniteCloner
  });
  applyObjectInteractionState(rebuilt);

  const idx = canvas.getObjects().indexOf(graphObj);
  canvas.remove(graphObj);
  if (idx >= 0) {
    canvas.insertAt(rebuilt, idx, false);
  } else {
    canvas.add(rebuilt);
  }
  if (keepActive) {
    canvas.setActiveObject(rebuilt);
  }
  return rebuilt;
}

export function buildInteractiveTableGroup(rawMeta = {}) {
  const { fabric } = window;
  const state = store.getState();
  const contrastInk = resolveAutoContrastColor(state.theme, state.customBgColor);
  const isDarkTheme = contrastInk === NEUTRAL_LIGHT_INK;

  const rows = Math.max(1, Number(rawMeta.rows) || 3);
  const cols = Math.max(1, Number(rawMeta.cols) || 3);
  const cellWidth = Math.max(70, Number(rawMeta.cellWidth) || 130);
  const cellHeight = Math.max(32, Number(rawMeta.cellHeight) || 42);
  const fontSize = Math.max(10, Number(rawMeta.fontSize) || 15);
  const fontWeight = rawMeta.fontWeight || 'normal';
  const fontStyle = rawMeta.fontStyle || 'normal';
  const textAlign = rawMeta.textAlign || 'left';
  const autoContrast = rawMeta.autoContrast !== undefined ? Boolean(rawMeta.autoContrast) : true;
  const textColor = autoContrast ? contrastInk : rawMeta.textColor || contrastInk;

  const totalCells = rows * cols;
  const cellsData = Array.from({ length: totalCells }, (_, i) =>
    Array.isArray(rawMeta.cellsData) && typeof rawMeta.cellsData[i] === 'string'
      ? rawMeta.cellsData[i]
      : ''
  );

  const tableWidth = cols * cellWidth;
  const tableHeight = rows * cellHeight;
  const items = [];

  const borderStroke = isDarkTheme
    ? 'rgba(148, 163, 184, 0.48)'
    : 'rgba(71, 85, 105, 0.42)';

  // 1. Render individual cell rectangles with clean grid borders
  for (let r = 0; r < rows; r += 1) {
    const rowBgColor =
      r === 0
        ? isDarkTheme
          ? 'rgba(30, 41, 59, 0.78)'
          : 'rgba(226, 232, 240, 0.75)'
        : r % 2 === 0
        ? isDarkTheme
          ? 'rgba(15, 23, 42, 0.55)'
          : 'rgba(248, 250, 252, 0.72)'
        : isDarkTheme
        ? 'rgba(30, 41, 59, 0.35)'
        : 'rgba(255, 255, 255, 0.85)';

    for (let c = 0; c < cols; c += 1) {
      items.push(
        new fabric.Rect({
          left: c * cellWidth,
          top: r * cellHeight,
          width: cellWidth,
          height: cellHeight,
          fill: rowBgColor,
          stroke: borderStroke,
          strokeWidth: 1.25,
          strokeUniform: true
        })
      );
    }
  }

  // 2. Render only non-empty user-entered cell text (starts 100% blank)
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      const textVal = cellsData[idx];
      if (!textVal || !textVal.trim()) continue;

      let textLeft = c * cellWidth + 10;
      let originX = 'left';
      if (textAlign === 'center') {
        textLeft = c * cellWidth + cellWidth / 2;
        originX = 'center';
      } else if (textAlign === 'right') {
        textLeft = (c + 1) * cellWidth - 10;
        originX = 'right';
      }

      items.push(
        new fabric.Text(textVal, {
          left: textLeft,
          top: r * cellHeight + cellHeight / 2,
          fontFamily: 'Inter, sans-serif',
          fontSize,
          fontWeight: r === 0 && fontWeight === 'normal' ? '600' : fontWeight,
          fontStyle,
          fill: textColor,
          originX,
          originY: 'center'
        })
      );
    }
  }

  const group = new fabric.Group(items, {
    hasControls: true,
    hasBorders: true,
    lockRotation: true,
    subTargetCheck: false
  });

  const tableMeta = {
    rows,
    cols,
    cellWidth,
    cellHeight,
    fontSize,
    fontWeight,
    fontStyle,
    textAlign,
    autoContrast,
    textColor,
    cellsData,
    initLeft: group.left,
    initTop: group.top
  };

  stampOmniMetadata(group, {
    omniType: 'interactive-table',
    autoContrast,
    fixedStrokeWidth: true,
    baseStrokeColor: textColor,
    baseFillColor: textColor,
    tableMeta
  });

  return group;
}

export function compileExpressionToJS(rawExpr, varNames = ['x']) {
  if (!rawExpr || typeof rawExpr !== 'string') return null;

  let expr = rawExpr
    .trim()
    .replace(/₀/g, '0')
    .replace(/₁/g, '1')
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/₄/g, '4')
    .replace(/₅/g, '5')
    .replace(/₆/g, '6')
    .replace(/₇/g, '7')
    .replace(/₈/g, '8')
    .replace(/₉/g, '9')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁴/g, '^4')
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/θ/g, 'theta')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([a-zA-Z0-9.]+)/g, 'sqrt($1)')
    .replace(/∛\s*\(/g, 'cbrt(')
    .replace(/∛\s*([a-zA-Z0-9.]+)/g, 'cbrt($1)')
    .replace(/\blog_\{?\s*([a-zA-Z0-9.]+)\s*\}?\s*\(/gi, 'log($1, ')
    .replace(/\blog([0-9.]+)\s*\(/gi, 'log($1, ');

  if (!expr) return null;

  // Insert implicit multiplication before functions and variables
  expr = expr
    .replace(/(\d)\s*([a-zA-Z_])/g, '$1*$2')
    .replace(/(\))\s*(\()/g, '$1*$2')
    .replace(/(\))\s*([a-zA-Z_])/g, '$1*$2')
    .replace(/(\d)\s*(\()/g, '$1*$2')
    .replace(/\b([xyte])\s*(\()/gi, '$1*$2')
    .replace(/\b([xyte])\s+([xyte])\b/gi, '$1*$2');

  expr = expr.replace(/\^/g, '**');

  const fnMap = {
    asin: 'Math.asin',
    acos: 'Math.acos',
    atan: 'Math.atan',
    sinh: 'Math.sinh',
    cosh: 'Math.cosh',
    tanh: 'Math.tanh',
    sqrt: 'Math.sqrt',
    cbrt: 'Math.cbrt',
    sin: 'Math.sin',
    cos: 'Math.cos',
    tan: 'Math.tan',
    sec: '(v=>1/Math.cos(v))',
    csc: '(v=>1/Math.sin(v))',
    cot: '(v=>1/Math.tan(v))',
    abs: 'Math.abs',
    log: '__omniLog',
    ln: 'Math.log',
    exp: 'Math.exp',
    pi: 'Math.PI',
    e: 'Math.E',
    theta: varNames[0] || 'theta'
  };

  Object.keys(fnMap).forEach((word) => {
    const reg = new RegExp(`\\b${word}\\b`, 'gi');
    expr = expr.replace(reg, fnMap[word]);
  });

  try {
    // eslint-disable-next-line no-new-func
    const fn = new Function(
      ...varNames,
      `"use strict";
       const __omniLog = (a, b) => (b === undefined ? Math.log10(a) : Math.log(b) / Math.log(a));
       return (${expr});`
    );
    fn(1);
    return fn;
  } catch (_) {
    return null;
  }
}

export function parseAndCompileEquation(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // 1. Point: (x, y) or A = (x, y) or A(x, y)
  const ptMatch = trimmed.match(
    /^(?:([a-zA-Z][a-zA-Z0-9_]*)\s*=\s*)?(?:\(([-+]?[0-9]*\.?[0-9]+)\s*,\s*([-+]?[0-9]*\.?[0-9]+)\)|([a-zA-Z][a-zA-Z0-9_]*)\s*\(\s*([-+]?[0-9]*\.?[0-9]+)\s*,\s*([-+]?[0-9]*\.?[0-9]+)\s*\))$/
  );
  if (ptMatch) {
    const label = ptMatch[1] || ptMatch[4] || '';
    const xVal = parseFloat(ptMatch[2] !== undefined ? ptMatch[2] : ptMatch[5]);
    const yVal = parseFloat(ptMatch[3] !== undefined ? ptMatch[3] : ptMatch[6]);
    if (Number.isFinite(xVal) && Number.isFinite(yVal)) {
      return {
        type: 'point',
        x: xVal,
        y: yVal,
        label,
        displayName: label ? `${label}(${xVal}, ${yVal})` : `(${xVal}, ${yVal})`,
        raw: trimmed
      };
    }
  }

  // 2. Circle: x^2 + y^2 = R^2 or (x-h)^2 + (y-k)^2 = R^2
  const circleMatch = trimmed.match(
    /^(?:\(?\s*x\s*(?:([+-])\s*([0-9.]+))?\s*\)?\s*\^?\s*2\s*\+\s*\(?\s*y\s*(?:([+-])\s*([0-9.]+))?\s*\)?\s*\^?\s*2\s*=\s*([0-9.]+)(?:\s*\^?\s*2)?)$/i
  );
  if (circleMatch) {
    const hSign = circleMatch[1] === '+' ? -1 : 1;
    const hVal = circleMatch[2] ? hSign * parseFloat(circleMatch[2]) : 0;
    const kSign = circleMatch[3] === '+' ? -1 : 1;
    const kVal = circleMatch[4] ? kSign * parseFloat(circleMatch[4]) : 0;
    const rRaw = parseFloat(circleMatch[5]);
    const rVal = trimmed.includes('^2') && !circleMatch[5].includes('^') ? Math.sqrt(rRaw) : rRaw;
    if (Number.isFinite(rVal) && rVal > 0) {
      return {
        type: 'circle',
        h: hVal,
        k: kVal,
        r: rVal,
        displayName: trimmed,
        raw: trimmed
      };
    }
  }

  // 3. Polar: r = f(theta) or r = f(θ)
  const polarMatch = trimmed.match(/^r\s*=\s*(.+)$/i);
  if (polarMatch) {
    const polarExpr = polarMatch[1];
    const evalFn = compileExpressionToJS(polarExpr, ['theta']);
    if (evalFn) {
      return {
        type: 'polar',
        evalFn,
        displayName: trimmed,
        raw: trimmed
      };
    }
  }

  // 4. Vertical line: x = constant (e.g. x = 3, x = -2.5)
  const vertMatch = trimmed.match(/^x\s*=\s*([-+]?[0-9]*\.?[0-9]+)$/i);
  if (vertMatch) {
    const xConst = parseFloat(vertMatch[1]);
    if (Number.isFinite(xConst)) {
      return {
        type: 'vertical',
        x: xConst,
        displayName: `x = ${xConst}`,
        raw: trimmed
      };
    }
  }

  // 5. Function of y: x = g(y) or g(y) = ...
  const xOfYMatch = trimmed.match(/^(?:x\s*=\s*|g\s*\(\s*y\s*\)\s*=\s*)(.+)$/i);
  if (xOfYMatch) {
    const yExpr = xOfYMatch[1];
    const evalFn = compileExpressionToJS(yExpr, ['y']);
    if (evalFn) {
      return {
        type: 'x_of_y',
        evalFn,
        displayName: `x = ${yExpr.trim()}`,
        raw: trimmed
      };
    }
  }

  // 6. Function of x: y = f(x), f(x) = ..., or pure expression (e.g. x^2 - 4)
  const xExpr = trimmed
    .replace(/^y\s*=\s*/i, '')
    .replace(/^f\s*\(\s*x\s*\)\s*=\s*/i, '');
  const evalFn = compileExpressionToJS(xExpr, ['x']);
  if (evalFn) {
    return {
      type: 'y_of_x',
      evalFn,
      displayName: trimmed.toLowerCase().startsWith('y') ? trimmed : `y = ${xExpr.trim()}`,
      raw: trimmed
    };
  }

  return null;
}

export function compileMathEquation(rawExpr) {
  const parsed = parseAndCompileEquation(rawExpr);
  if (!parsed) return null;
  if (parsed.type === 'y_of_x') return parsed.evalFn;
  return (x) => {
    if (parsed.type === 'point') return parsed.y;
    if (parsed.type === 'vertical') return 0;
    if (parsed.evalFn) return parsed.evalFn(x);
    return 0;
  };
}

registerMathEvaluatorHook(compileMathEquation);
