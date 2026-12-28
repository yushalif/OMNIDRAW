/**
 * OmniBoard PWA — Reactive Pub/Sub State Store (js/core/state.js)
 * Leaf Module: Zero imports allowed per AGENTS.md responsibility matrix.
 */

export function isHexColorDark(hex) {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.replace('#', '').trim();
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
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance < 0.52;
}

export const BOARD_THEMES = {
  daylight: {
    id: 'daylight',
    label: 'Daylight White',
    background: '#f8fafc',
    isDark: false,
    gridMajor: 'rgba(15, 23, 42, 0.22)',
    gridMinor: 'rgba(15, 23, 42, 0.10)',
    marginLine: 'rgba(239, 68, 68, 0.48)',
    frameBorder: 'rgba(100, 116, 139, 0.45)'
  },
  pureblack: {
    id: 'pureblack',
    label: 'Pure Black',
    background: '#000000',
    isDark: true,
    gridMajor: 'rgba(248, 250, 252, 0.26)',
    gridMinor: 'rgba(248, 250, 252, 0.12)',
    marginLine: 'rgba(244, 63, 94, 0.55)',
    frameBorder: 'rgba(56, 189, 248, 0.52)'
  },
  chalkboard: {
    id: 'chalkboard',
    label: 'Chalkboard Slate',
    background: '#1e293b',
    isDark: true,
    gridMajor: 'rgba(248, 250, 252, 0.24)',
    gridMinor: 'rgba(248, 250, 252, 0.11)',
    marginLine: 'rgba(244, 63, 94, 0.50)',
    frameBorder: 'rgba(56, 189, 248, 0.48)'
  },
  greenboard: {
    id: 'greenboard',
    label: 'Classroom Green',
    background: '#143628',
    isDark: true,
    gridMajor: 'rgba(240, 253, 244, 0.24)',
    gridMinor: 'rgba(240, 253, 244, 0.11)',
    marginLine: 'rgba(251, 191, 36, 0.48)',
    frameBorder: 'rgba(52, 211, 153, 0.50)'
  },
  blueprint: {
    id: 'blueprint',
    label: 'Engineering Blue',
    background: '#0f294a',
    isDark: true,
    gridMajor: 'rgba(125, 211, 252, 0.28)',
    gridMinor: 'rgba(125, 211, 252, 0.13)',
    marginLine: 'rgba(251, 113, 133, 0.52)',
    frameBorder: 'rgba(56, 189, 248, 0.60)'
  },
  custom: {
    id: 'custom',
    label: 'Custom Color',
    background: '#1e1b4b',
    isDark: true,
    gridMajor: 'rgba(248, 250, 252, 0.24)',
    gridMinor: 'rgba(248, 250, 252, 0.11)',
    marginLine: 'rgba(244, 63, 94, 0.50)',
    frameBorder: 'rgba(56, 189, 248, 0.50)'
  }
};

export const UI_CHROME_THEMES = {
  charcoal: {
    id: 'charcoal',
    label: 'Charcoal Pill',
    bgBar: '#232428',
    bgPanel: 'rgba(43, 45, 49, 0.97)',
    bgPill: '#313338',
    accent: '#2563eb'
  },
  navy: {
    id: 'navy',
    label: 'Midnight Navy',
    bgBar: '#0b1120',
    bgPanel: 'rgba(15, 23, 42, 0.97)',
    bgPill: '#1e293b',
    accent: '#3b82f6'
  },
  slate: {
    id: 'slate',
    label: 'Slate Graphite',
    bgBar: '#18181b',
    bgPanel: 'rgba(24, 24, 27, 0.97)',
    bgPill: '#27272a',
    accent: '#0ea5e9'
  },
  emerald: {
    id: 'emerald',
    label: 'Forest Dark',
    bgBar: '#062019',
    bgPanel: 'rgba(6, 38, 29, 0.97)',
    bgPill: '#0f392b',
    accent: '#10b981'
  },
  custom: {
    id: 'custom',
    label: 'Custom UI',
    bgBar: '#2b2d31',
    bgPanel: 'rgba(43, 45, 49, 0.97)',
    bgPill: '#383a40',
    accent: '#2563eb'
  }
};

export function resolveBoardTheme(themeId, customBgColor = null) {
  if (themeId === 'custom') {
    const bg = customBgColor || BOARD_THEMES.custom.background || '#1e1b4b';
    const dark = isHexColorDark(bg);
    BOARD_THEMES.custom.background = bg;
    BOARD_THEMES.custom.isDark = dark;
    BOARD_THEMES.custom.gridMajor = dark
      ? 'rgba(248, 250, 252, 0.24)'
      : 'rgba(15, 23, 42, 0.22)';
    BOARD_THEMES.custom.gridMinor = dark
      ? 'rgba(248, 250, 252, 0.11)'
      : 'rgba(15, 23, 42, 0.10)';
    BOARD_THEMES.custom.frameBorder = dark
      ? 'rgba(56, 189, 248, 0.45)'
      : 'rgba(100, 116, 139, 0.38)';
    return BOARD_THEMES.custom;
  }
  return BOARD_THEMES[themeId] || BOARD_THEMES.daylight;
}

export const GRID_MODES = ['none', 'square', 'dot', 'ruled', 'isometric', 'music'];

export const PEN_BRUSH_TYPES = ['ballpoint', 'fountain', 'calligraphy'];

export const ARROW_SUBTYPES = [
  { id: 'arrow', label: 'Straight Line' },
  { id: 'curved-arrow', label: 'Curved Arc' },
  { id: 'elbow-arrow', label: 'Elbow Right-Angle' }
];

export const ARROW_HEAD_STYLES = [
  { id: 'none', label: 'None' },
  { id: 'stealth', label: 'Stealth' },
  { id: 'triangle', label: 'Solid' },
  { id: 'open', label: 'Open V' },
  { id: 'circle', label: 'Circle' },
  { id: 'diamond', label: 'Diamond' }
];

export const SHAPES_2D_LIST = [
  { id: 'right-triangle', label: 'Rt. Triangle' },
  { id: 'iso-triangle', label: 'Iso. Triangle' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'circle', label: 'Circle' },
  { id: 'pentagon', label: 'Pentagon' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'polygon', label: 'Polygon / Zigzag' }
];

export const SHAPES_3D_LIST = [
  { id: 'cube', label: '3D Cube' },
  { id: 'cylinder', label: 'Cylinder' },
  { id: 'cone', label: '3D Cone' },
  { id: 'pyramid', label: 'Pyramid' },
  { id: 'sphere', label: 'Sphere' }
];

export const PEN_SWATCHES = [
  { id: 'auto', label: 'Auto-Contrast (◑)', color: 'AUTO', autoContrast: true },
  { id: 'red', label: 'Coral Red', color: '#ef4444', autoContrast: false },
  { id: 'blue', label: 'Royal Blue', color: '#3b82f6', autoContrast: false },
  { id: 'green', label: 'Emerald Green', color: '#10b981', autoContrast: false },
  { id: 'amber', label: 'Amber Gold', color: '#f59e0b', autoContrast: false },
  { id: 'purple', label: 'Lavender Violet', color: '#a855f7', autoContrast: false },
  { id: 'pink', label: 'Rose Pink', color: '#ec4899', autoContrast: false },
  { id: 'cyan', label: 'Sky Cyan', color: '#06b6d4', autoContrast: false }
];

export const HIGHLIGHTER_SWATCHES = [
  { id: 'hl-yellow', label: 'Fluorescent Yellow', color: '#facc15', autoContrast: false },
  { id: 'hl-green', label: 'Fluorescent Green', color: '#4ade80', autoContrast: false },
  { id: 'hl-cyan', label: 'Fluorescent Cyan', color: '#38bdf8', autoContrast: false },
  { id: 'hl-pink', label: 'Fluorescent Pink', color: '#f472b6', autoContrast: false },
  { id: 'hl-orange', label: 'Fluorescent Orange', color: '#fb923c', autoContrast: false },
  { id: 'hl-purple', label: 'Fluorescent Purple', color: '#c084fc', autoContrast: false }
];

export const LASER_SWATCHES = [
  { id: 'laser-red', label: 'Ruby Laser', color: '#ef4444', autoContrast: false },
  { id: 'laser-green', label: 'Emerald Laser', color: '#22c55e', autoContrast: false },
  { id: 'laser-cyan', label: 'Cyan Laser', color: '#38bdf8', autoContrast: false },
  { id: 'laser-amber', label: 'Amber Laser', color: '#f59e0b', autoContrast: false }
];

export const NEUTRAL_DARK_INK = '#1e293b';
export const NEUTRAL_LIGHT_INK = '#f8fafc';

export function resolveAutoContrastColor(themeId, customBgColor = null) {
  const theme = resolveBoardTheme(
    themeId,
    customBgColor || (store ? store.getState().customBgColor : '#1e1b4b')
  );
  return theme.isDark ? NEUTRAL_LIGHT_INK : NEUTRAL_DARK_INK;
}

function createInitialPage(index = 1) {
  return {
    id: `page_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `Page ${index}`,
    theme: 'pureblack',
    customBgColor: '#1e1b4b',
    grid: 'none',
    gridSize: 50,
    gridThickness: 1.8,
    fabricJSON: null,
    thumbnail: null,
    worldBounds: {
      minX: -600,
      minY: -500,
      maxX: 2520,
      maxY: 1580
    },
    viewportTransform: [1, 0, 0, 1, 47, 62]
  };
}

class Store {
  constructor() {
    const firstPage = createInitialPage(1);
    this.state = {
      // Board appearance & Custom Background
      theme: 'pureblack',
      customBgColor: '#1e1b4b',
      grid: 'none',
      gridSize: 50, // 25 | 50 | 100
      gridThickness: 1.8, // 1 | 1.8 | 2.6 | 3.6

      // App UI Chrome Theme
      uiTheme: 'charcoal',
      uiAccentColor: '#2563eb',
      uiChromeColor: '#2b2d31',

      // Active tool & spacebar temporary override
      // 'select' | 'pan' | 'pen' | 'highlighter' | 'laser' | 'eraser' | 'arrows' | 'shapes' | 'graph' | 'text' | 'table'
      activeTool: 'select',
      previousToolBeforePan: null,
      isSpacePanning: false,

      // Stylus Pen & Chisel Marker Configuration
      penBrushType: 'ballpoint', // 'ballpoint' | 'fountain' | 'calligraphy'
      penColor: 'AUTO',
      penAutoContrast: true,
      smartAwarenessInking: true,
      penWidth: 6,
      highlighterColor: '#facc15',
      highlighterWidth: 26,
      highlighterOpacity: 0.42,
      usePressure: true,
      livePressure: 0,
      pointerType: 'mouse',

      // Disappearing Blinking Laser Ink ('laser' / L)
      laserColor: '#ef4444',
      laserWidth: 6,

      // Multi-Mode Eraser ('eraser' / E)
      eraserMode: 'split', // 'stroke' | 'split' | 'lasso' | 'palm'
      eraserSize: 32,

      // Dedicated Lines & Arrows Tool ('arrows' / A)
      arrowType: 'arrow', // 'arrow' | 'curved-arrow' | 'elbow-arrow'
      arrowHeadStyle: 'stealth',
      arrowStartHeadStyle: 'none', // 'none' | 'triangle' | 'stealth' | 'open' | 'circle' | 'diamond'
      arrowEndHeadStyle: 'stealth', // 'none' | 'triangle' | 'stealth' | 'open' | 'circle' | 'diamond'
      lineDashMode: 'solid', // 'solid' | 'dashed' | 'dotted'
      addCurvaturePointMode: false,
      continuousArrowDraw: false, // false = switch to Select/Move after drawing; true = keep drawing lines/arrows
      arrowColor: 'AUTO',
      arrowAutoContrast: true,
      arrowStrokeWidth: 4,

      // Categorized 2D & 3D Shapes Tool ('shapes' / S)
      shapeCategory: '2d', // '2d' | '3d'
      shape2DType: 'rectangle', // 'right-triangle' | 'iso-triangle' | 'rectangle' | 'circle' | 'pentagon' | 'hexagon' | 'polygon'
      shape3DType: 'cube', // 'cube' | 'cylinder' | 'cone' | 'pyramid' | 'sphere'
      shapeFillMode: 'outline', // 'outline' | 'filled'
      shapeFillColor: '#38bdf8',
      fixedStrokeWidth: false,
      continuousShapeDraw: false, // false = switch to Select after drawing; true = keep drawing shapes
      shapeColor: 'AUTO',
      shapeAutoContrast: true,
      shapeStrokeWidth: 4,

      // Section C: Interactive Cartesian x,y Graph & Equation Plotter ('graph' / G)
      graphShowGrid: true,
      graphUnitPx: 32,
      graphDefaultRange: {
        xMin: -10,
        xMax: 10,
        yMin: -10,
        yMax: 10
      },
      equationPadOpen: false,
      activeEquationString: 'x^2 - 4',
      activeEquationColor: '#ef4444',

      // Section D: Magnetic Alignment Snapping Mode (Off by default)
      magneticSnapOn: false,

      // OpenBoard Zero-Dialog Autosave & File Library
      currentFileId: 'file_default_1',
      currentFileTitle: 'Geometry & Mechanics Board',
      currentCourseFolder: 'Root',
      autosaveStatus: 'Saved',
      lastSavedAt: Date.now(),
      libraryModalOpen: false,
      filesList: [],
      foldersList: ['Root'],

      // Viewport & Elastic World Bounds
      zoom: 1,
      panX: 47,
      panY: 62,
      viewportLocked: false,
      showCanvasFrame: true,
      referenceFrame: { width: 1920, height: 1080 },
      worldBounds: { ...firstPage.worldBounds },

      // Multi-page descriptors & Left/Right Sidebar position
      pages: [firstPage],
      currentPageIndex: 0,
      isPageSwitching: false,
      pageDrawerOpen: false,
      sidebarPosition: 'left', // 'left' | 'right'

      // Full-Screen Presentation Mode (Hides all UI while keeping active tool)
      presentationMode: false,

      // Camera Footage Mode (Clean canvas-only feed for OBS: hides chrome, keeps canvas & menus)
      footageMode: false,

      // Moveable, Lockable, Dual-Orientation & Hideable Pill Dock
      dockLocked: true,
      dockHidden: false,
      dockOrientation: 'horizontal', // 'horizontal' | 'vertical'
      dockX: null,
      dockY: null,

      // Selection & UI Telemetry
      selectedCount: 0,
      selectedSummary: 'None',
      selectedFlags: {
        omniLocked: false,
        infiniteCloner: false,
        autoContrast: false,
        fixedStrokeWidth: false
      },
      holdMenuStatus: 'Idle (Hold object 400ms or Right-Click)',
      objectCount: 0,
      fps: 60,
      minimapVisible: false,
      hudVisible: false,
      lastErrorReport: null
    };

    this.listeners = new Map();
  }

  getState() {
    return this.state;
  }

  getCurrentPage() {
    return this.state.pages[this.state.currentPageIndex] || this.state.pages[0];
  }

  setState(patch, topic = 'state:changed') {
    const prevState = { ...this.state };
    Object.assign(this.state, patch);
    this.emit(topic, this.state, prevState);
    if (topic !== 'state:changed') {
      this.emit('state:changed', this.state, prevState);
    }
  }

  on(topic, callback) {
    if (!this.listeners.has(topic)) {
      this.listeners.set(topic, new Set());
    }
    this.listeners.get(topic).add(callback);
    return () => {
      const set = this.listeners.get(topic);
      if (set) set.delete(callback);
    };
  }

  emit(topic, payload, prevPayload) {
    const handlers = this.listeners.get(topic);
    if (!handlers) return;
    handlers.forEach((fn) => {
      try {
        fn(payload, prevPayload);
      } catch (err) {
        console.error(`[OmniBoard State] Listener error on topic "${topic}":`, err);
      }
    });
  }

  createPageDescriptor(index) {
    const currentPage = this.getCurrentPage();
    return {
      ...createInitialPage(index),
      theme: currentPage?.theme || this.state.theme || 'daylight',
      customBgColor: currentPage?.customBgColor || this.state.customBgColor || '#1e1b4b',
      grid: 'none'
    };
  }
}

export const store = new Store();
export default store;