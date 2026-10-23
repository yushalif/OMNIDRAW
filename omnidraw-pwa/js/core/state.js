/**
 * OmniBoard PWA — Reactive Pub/Sub State Store (js/core/state.js)
 * Leaf Module: Zero imports allowed per AGENTS.md responsibility matrix.
 */

export const BOARD_THEMES = {
  daylight: {
    id: 'daylight',
    label: 'Daylight White',
    background: '#f8fafc',
    isDark: false,
    gridMajor: 'rgba(15, 23, 42, 0.11)',
    gridMinor: 'rgba(15, 23, 42, 0.05)',
    marginLine: 'rgba(239, 68, 68, 0.38)',
    frameBorder: 'rgba(100, 116, 139, 0.35)'
  },
  sepia: {
    id: 'sepia',
    label: 'Sepia Cream',
    background: '#f4ecd8',
    isDark: false,
    gridMajor: 'rgba(67, 40, 24, 0.14)',
    gridMinor: 'rgba(67, 40, 24, 0.06)',
    marginLine: 'rgba(185, 28, 28, 0.34)',
    frameBorder: 'rgba(180, 83, 9, 0.40)'
  },
  chalkboard: {
    id: 'chalkboard',
    label: 'Chalkboard Slate',
    background: '#1e293b',
    isDark: true,
    gridMajor: 'rgba(248, 250, 252, 0.14)',
    gridMinor: 'rgba(248, 250, 252, 0.06)',
    marginLine: 'rgba(244, 63, 94, 0.45)',
    frameBorder: 'rgba(56, 189, 248, 0.42)'
  },
  greenboard: {
    id: 'greenboard',
    label: 'Classroom Green',
    background: '#143628',
    isDark: true,
    gridMajor: 'rgba(240, 253, 244, 0.14)',
    gridMinor: 'rgba(240, 253, 244, 0.06)',
    marginLine: 'rgba(251, 191, 36, 0.42)',
    frameBorder: 'rgba(52, 211, 153, 0.45)'
  },
  blueprint: {
    id: 'blueprint',
    label: 'Engineering Blue',
    background: '#0f294a',
    isDark: true,
    gridMajor: 'rgba(125, 211, 252, 0.18)',
    gridMinor: 'rgba(125, 211, 252, 0.08)',
    marginLine: 'rgba(251, 113, 133, 0.45)',
    frameBorder: 'rgba(56, 189, 248, 0.55)'
  }
};

export const GRID_MODES = ['none', 'square', 'dot', 'ruled', 'isometric', 'music'];

export const PEN_BRUSH_TYPES = ['ballpoint', 'fountain', 'calligraphy'];

// Matches Screenshot 2 & 6 exactly: Auto-Contrast + 7 vibrant swatches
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

// Matches Screenshot 3 exactly: 6 Chisel Marker swatches
export const HIGHLIGHTER_SWATCHES = [
  { id: 'hl-yellow', label: 'Fluorescent Yellow', color: '#facc15', autoContrast: false },
  { id: 'hl-green', label: 'Fluorescent Green', color: '#4ade80', autoContrast: false },
  { id: 'hl-cyan', label: 'Fluorescent Cyan', color: '#38bdf8', autoContrast: false },
  { id: 'hl-pink', label: 'Fluorescent Pink', color: '#f472b6', autoContrast: false },
  { id: 'hl-orange', label: 'Fluorescent Orange', color: '#fb923c', autoContrast: false },
  { id: 'hl-purple', label: 'Fluorescent Purple', color: '#c084fc', autoContrast: false }
];

// Matches Screenshot 4: 4 Laser Ink swatches
export const LASER_SWATCHES = [
  { id: 'laser-red', label: 'Ruby Laser', color: '#ef4444', autoContrast: false },
  { id: 'laser-green', label: 'Emerald Laser', color: '#22c55e', autoContrast: false },
  { id: 'laser-cyan', label: 'Cyan Laser', color: '#38bdf8', autoContrast: false },
  { id: 'laser-amber', label: 'Amber Laser', color: '#f59e0b', autoContrast: false }
];

export const NEUTRAL_DARK_INK = '#1e293b';
export const NEUTRAL_LIGHT_INK = '#f8fafc';

export function resolveAutoContrastColor(themeId) {
  const theme = BOARD_THEMES[themeId] || BOARD_THEMES.daylight;
  return theme.isDark ? NEUTRAL_LIGHT_INK : NEUTRAL_DARK_INK;
}

function createInitialPage(index = 1) {
  return {
    id: `page_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `Page ${index}`,
    theme: 'daylight',
    grid: 'square',
    gridSize: 50,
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
      // Board appearance
      theme: 'daylight',
      grid: 'square',
      gridSize: 50, // 25 | 50 | 100

      // Active tool & spacebar temporary override
      // 'select' | 'pan' | 'pen' | 'highlighter' | 'laser' | 'eraser' | 'shapes'
      activeTool: 'select',
      previousToolBeforePan: null,
      isSpacePanning: false,

      // Phase 2 Step 2.1: Pen & Chisel Marker Configuration
      penBrushType: 'fountain', // 'ballpoint' | 'fountain' | 'calligraphy'
      penColor: 'AUTO',
      penAutoContrast: true,
      penWidth: 6,
      highlighterColor: '#facc15',
      highlighterWidth: 26,
      highlighterOpacity: 0.42,
      usePressure: true,
      livePressure: 0,
      pointerType: 'mouse',

      // Phase 2 Step 2.2: Disappearing Blinking Laser Ink ('laser' / L)
      laserColor: '#ef4444',
      laserWidth: 6,

      // Phase 2 Step 2.3: Multi-Mode Eraser ('eraser' / E)
      eraserMode: 'stroke', // 'stroke' | 'split' | 'lasso' | 'palm'
      eraserSize: 32,

      // Phase 3: Note 3 Shapes & 3D Solids ('shapes' / S)
      shapeType: 'arrow', // 'arrow' | 'curved-arrow' | 'elbow-arrow' | 'right-triangle' | 'cube' | 'cylinder' | 'cone' | 'pyramid' | 'sphere'
      shapeColor: 'AUTO',
      shapeAutoContrast: true,
      shapeStrokeWidth: 4,

      // Viewport & Elastic World Bounds (Matches Screenshot 1: 3120x2080px)
      zoom: 1,
      panX: 47,
      panY: 62,
      referenceFrame: { width: 1920, height: 1080 },
      worldBounds: { ...firstPage.worldBounds },

      // Multi-page descriptors (Left sidebar open by default per Screenshot 1)
      pages: [firstPage],
      currentPageIndex: 0,
      isPageSwitching: false,
      pageDrawerOpen: true,

      // Moveable, Lockable & Hideable Bottom Dock
      dockLocked: true,
      dockHidden: false,
      dockX: null,
      dockY: null,

      // Selection & UI Telemetry
      selectedCount: 0,
      selectedSummary: 'None',
      selectedFlags: {
        omniLocked: false,
        infiniteCloner: false,
        autoContrast: false
      },
      holdMenuStatus: 'Idle (Hold object 400ms or Right-Click)',
      objectCount: 0,
      fps: 60,
      minimapVisible: true,
      hudVisible: true,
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
    return createInitialPage(index);
  }
}

export const store = new Store();
export default store;
