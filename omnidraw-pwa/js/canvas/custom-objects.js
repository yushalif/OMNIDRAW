/**
 * OmniBoard Phase 1 — Custom Fabric.js v5.3.0 Properties & Helpers (`js/canvas/custom-objects.js`)
 * Registers custom properties (`omniId`, `omniType`, `omniLocked`, `infiniteCloner`,
 * `autoContrast`, `baseStrokeColor`, `baseFillColor`, `disappearingInk`, `createdAt`)
 * and implements Lock state styling, Infinite Cloner states, Auto-Contrast stroke inversion,
 * and the "Spawn Test Shapes" factory.
 */

export const CUSTOM_FABRIC_PROPS = [
  'omniId',
  'omniType',
  'omniLocked',
  'infiniteCloner',
  'autoContrast',
  'baseStrokeColor',
  'baseFillColor',
  'disappearingInk',
  'createdAt'
];

export function generateOmniId(prefix = 'obj') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

/**
 * Configures global Fabric.js v5.3.0 object defaults and patches `toObject`
 * so custom properties are always preserved across Undo/Redo, cloning, and JSON export.
 */
export function registerCustomFabricDefaults() {
  const fabric = window.fabric;
  if (!fabric) {
    throw new Error('Fabric.js v5.3.0 failed to load on window.fabric.');
  }

  fabric.Object.prototype.transparentCorners = false;
  fabric.Object.prototype.cornerColor = '#2563eb';
  fabric.Object.prototype.cornerStrokeColor = '#ffffff';
  fabric.Object.prototype.borderColor = '#3b82f6';
  fabric.Object.prototype.cornerSize = 10;
  fabric.Object.prototype.cornerStyle = 'circle';
  fabric.Object.prototype.padding = 6;
  fabric.Object.prototype.borderScaleFactor = 2;

  // Ensure custom properties are always serialized even when toJSON() or clone() is called without args
  if (!fabric.Object.prototype.__omniPatchedToObject) {
    const originalToObject = fabric.Object.prototype.toObject;
    fabric.Object.prototype.toObject = function (propertiesToInclude = []) {
      const mergedProps = Array.from(new Set([...CUSTOM_FABRIC_PROPS, ...propertiesToInclude]));
      return originalToObject.call(this, mergedProps);
    };
    fabric.Object.prototype.__omniPatchedToObject = true;
  }
}

/**
 * Applies or removes Note 3 Object Lock (`omniLocked`) on a Fabric object.
 * Locked objects cannot be dragged, scaled, or rotated, and show an amber dashed border,
 * but can still be targeted via 400ms Press-and-Hold or Right-Click to unlock.
 */
export function applyObjectLockState(fabricObj, isLocked) {
  if (!fabricObj) return;
  const locked = Boolean(isLocked);
  fabricObj.set({
    omniLocked: locked,
    lockMovementX: locked,
    lockMovementY: locked,
    lockScalingX: locked,
    lockScalingY: locked,
    lockRotation: locked,
    lockSkewingX: locked,
    lockSkewingY: locked,
    hasControls: !locked,
    borderColor: locked ? '#f59e0b' : '#3b82f6',
    borderDashArray: locked ? [6, 4] : null,
    hoverCursor: locked ? 'not-allowed' : 'move'
  });
  fabricObj.setCoords();
}

/**
 * Applies or removes Note 3 Infinite Cloner (`infiniteCloner`) on a Fabric object.
 */
export function applyInfiniteClonerState(fabricObj, isCloner) {
  if (!fabricObj) return;
  const enabled = Boolean(isCloner);
  if (enabled && fabricObj.omniLocked) {
    applyObjectLockState(fabricObj, false);
  }
  fabricObj.set({
    infiniteCloner: enabled,
    borderColor: enabled ? '#10b981' : (fabricObj.omniLocked ? '#f59e0b' : '#3b82f6')
  });
  fabricObj.setCoords();
}

/**
 * Neutral dark/light colors eligible for automatic contrast inversion across themes.
 */
const LIGHT_NEUTRALS = new Set(['#ffffff', '#f8fafc', '#f1f5f9', '#e2e8f0', 'white']);
const DARK_NEUTRALS = new Set(['#000000', '#0f172a', '#1e293b', '#334155', 'black']);

function invertNeutralColorForTheme(colorStr, isDarkTheme) {
  if (!colorStr || typeof colorStr !== 'string') return colorStr;
  const normalized = colorStr.trim().toLowerCase();
  if (isDarkTheme && DARK_NEUTRALS.has(normalized)) {
    return '#f8fafc';
  }
  if (!isDarkTheme && LIGHT_NEUTRALS.has(normalized)) {
    return '#1e293b';
  }
  return colorStr;
}

/**
 * Recursively applies Auto-Contrast stroke/text inversion to an object or group
 * when switching between light (`daylight`, `sepia`) and dark (`chalkboard`, `greenboard`, `blueprint`) themes.
 */
export function applyThemeAutoContrastToObject(fabricObj, isDarkTheme) {
  if (!fabricObj || fabricObj.autoContrast === false) return;

  if (fabricObj.type === 'group' && Array.isArray(fabricObj._objects)) {
    fabricObj._objects.forEach((child) => applyThemeAutoContrastToObject(child, isDarkTheme));
    fabricObj.dirty = true;
    return;
  }

  if (fabricObj.stroke) {
    const newStroke = invertNeutralColorForTheme(fabricObj.stroke, isDarkTheme);
    if (newStroke !== fabricObj.stroke) {
      fabricObj.set('stroke', newStroke);
    }
  }

  const isTextObject =
    fabricObj.type === 'i-text' ||
    fabricObj.type === 'text' ||
    fabricObj.type === 'textbox';

  if (isTextObject && fabricObj.fill) {
    const newFill = invertNeutralColorForTheme(fabricObj.fill, isDarkTheme);
    if (newFill !== fabricObj.fill) {
      fabricObj.set('fill', newFill);
    }
  }

  fabricObj.dirty = true;
}

/**
 * Restores custom runtime behaviors (`omniLocked`, `infiniteCloner`) after deserializing from JSON.
 */
export function hydrateCustomObjectBehaviors(fabricObj, isDarkTheme) {
  if (!fabricObj) return;
  if (!fabricObj.omniId) {
    fabricObj.omniId = generateOmniId();
  }
  if (typeof fabricObj.autoContrast === 'undefined') {
    fabricObj.autoContrast = true;
  }
  if (fabricObj.omniLocked) {
    applyObjectLockState(fabricObj, true);
  }
  if (fabricObj.infiniteCloner) {
    applyInfiniteClonerState(fabricObj, true);
  }
  applyThemeAutoContrastToObject(fabricObj, isDarkTheme);
}

/**
 * Creates a curated batch of interactive test shapes for Phase 1 QA testing:
 * 1. Auto-Contrast Chalk/Ink Diagram Box (Tests Theme Auto-Contrast Inversion + Hold Menu)
 * 2. Pre-enabled Infinite Cloner Star Stamp (Tests Note 3 Infinite Cloner Dragging)
 * 3. Geometric Triangle (Tests Flip H/V, Layering, Clone)
 * 4. Classroom Sticky Note Card (Tests 400ms Hold Menu & Multi-Page Undo/Redo)
 * 5. Pre-Locked Reference Badge (Tests 400ms Hold-to-Unlock on Locked Objects)
 */
export function createTestShapesBatch(isDarkTheme, centerPoint = { x: 640, y: 380 }) {
  const fabric = window.fabric;
  const neutralStroke = isDarkTheme ? '#f8fafc' : '#1e293b';
  const jitterX = Math.round((Math.random() - 0.5) * 90);
  const jitterY = Math.round((Math.random() - 0.5) * 70);
  const cx = centerPoint.x + jitterX;
  const cy = centerPoint.y + jitterY;

  // 1. Auto-Contrast Chalk/Ink Callout Group
  const calloutRect = new fabric.Rect({
    width: 250,
    height: 120,
    rx: 12,
    ry: 12,
    fill: 'rgba(59, 130, 246, 0.12)',
    stroke: neutralStroke,
    strokeWidth: 3,
    originX: 'center',
    originY: 'center',
    autoContrast: true
  });
  const calloutTitle = new fabric.Text('Auto-Contrast Stroke Card\n(Switch Theme to Test!)', {
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'sans-serif',
    fill: neutralStroke,
    textAlign: 'center',
    originX: 'center',
    originY: 'center',
    autoContrast: true
  });
  const calloutGroup = new fabric.Group([calloutRect, calloutTitle], {
    left: cx - 320,
    top: cy - 150,
    omniId: generateOmniId('callout'),
    omniType: 'test-callout',
    omniLocked: false,
    infiniteCloner: false,
    autoContrast: true,
    createdAt: Date.now()
  });

  // 2. Infinite Cloner Star Stamp (Pre-enabled Infinite Cloner!)
  const starPoints = [];
  const outerR = 52;
  const innerR = 24;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    starPoints.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  }
  const starPoly = new fabric.Polygon(starPoints, {
    fill: '#10b981',
    stroke: neutralStroke,
    strokeWidth: 3,
    originX: 'center',
    originY: 'center',
    autoContrast: true
  });
  const starLabel = new fabric.Text('∞ DRAG ME\n(Cloner)', {
    fontSize: 12,
    fontWeight: 'bold',
    fontFamily: 'sans-serif',
    fill: '#ffffff',
    textAlign: 'center',
    originX: 'center',
    originY: 'center',
    autoContrast: false
  });
  const clonerStamp = new fabric.Group([starPoly, starLabel], {
    left: cx + 10,
    top: cy - 155,
    omniId: generateOmniId('cloner'),
    omniType: 'infinite-stamp',
    omniLocked: false,
    infiniteCloner: true,
    autoContrast: true,
    createdAt: Date.now()
  });
  applyInfiniteClonerState(clonerStamp, true);

  // 3. Asymmetric Right Triangle (Great for testing Flip Horizontal / Flip Vertical)
  const rightTrianglePoints = [
    { x: 0, y: 0 },
    { x: 0, y: 130 },
    { x: 180, y: 130 }
  ];
  const rightTriangle = new fabric.Polygon(rightTrianglePoints, {
    left: cx - 300,
    top: cy + 30,
    fill: 'rgba(245, 158, 11, 0.28)',
    stroke: neutralStroke,
    strokeWidth: 3.5,
    omniId: generateOmniId('tri'),
    omniType: 'test-triangle',
    omniLocked: false,
    infiniteCloner: false,
    autoContrast: true,
    createdAt: Date.now()
  });

  // 4. Sticky Note Card
  const stickyBg = new fabric.Rect({
    width: 210,
    height: 135,
    rx: 8,
    ry: 8,
    fill: '#fef08a',
    stroke: '#ca8a04',
    strokeWidth: 2,
    originX: 'center',
    originY: 'center',
    autoContrast: false
  });
  const stickyText = new fabric.Text('Hold 400ms on any\nshape (or Right-Click)\nfor Note 3 Menu!', {
    fontSize: 15,
    fontWeight: 'bold',
    fontFamily: 'sans-serif',
    fill: '#1e293b',
    textAlign: 'center',
    originX: 'center',
    originY: 'center',
    autoContrast: false
  });
  const stickyCard = new fabric.Group([stickyBg, stickyText], {
    left: cx - 40,
    top: cy + 25,
    omniId: generateOmniId('sticky'),
    omniType: 'sticky-note',
    omniLocked: false,
    infiniteCloner: false,
    autoContrast: false,
    createdAt: Date.now()
  });

  // 5. Pre-Locked Reference Badge (Tests unlocking via 400ms Press-and-Hold)
  const lockedRect = new fabric.Rect({
    width: 195,
    height: 110,
    rx: 10,
    ry: 10,
    fill: 'rgba(239, 68, 68, 0.16)',
    stroke: '#f59e0b',
    strokeWidth: 2.5,
    originX: 'center',
    originY: 'center',
    autoContrast: false
  });
  const lockedLabel = new fabric.Text('🔒 LOCKED SHAPE\nHold 400ms to Unlock', {
    fontSize: 14,
    fontWeight: 'bold',
    fontFamily: 'sans-serif',
    fill: neutralStroke,
    textAlign: 'center',
    originX: 'center',
    originY: 'center',
    autoContrast: true
  });
  const lockedSample = new fabric.Group([lockedRect, lockedLabel], {
    left: cx + 195,
    top: cy - 60,
    omniId: generateOmniId('locked'),
    omniType: 'locked-sample',
    omniLocked: true,
    infiniteCloner: false,
    autoContrast: true,
    createdAt: Date.now()
  });
  applyObjectLockState(lockedSample, true);

  return [calloutGroup, clonerStamp, rightTriangle, stickyCard, lockedSample];
}