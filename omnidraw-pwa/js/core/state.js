/**
 * OmniBoard Phase 1 — Reactive Application State Store (`js/core/state.js`)
 * Manages active page, tool mode, zoom, pan, 5 background themes, 6 procedural grids,
 * elastic world boundaries, active selection metadata, and runtime error logs.
 */

export const THEMES = {
  daylight: {
    id: 'daylight',
    name: 'Daylight White',
    isDark: false,
    background: '#ffffff',
    outsideCanvas: '#f1f5f9',
    gridMajor: 'rgba(100, 116, 139, 0.24)',
    gridMinor: 'rgba(148, 163, 184, 0.13)',
    marginLine: 'rgba(239, 68, 68, 0.45)',
    pageBorder: '#94a3b8',
    defaultStroke: '#1e293b'
  },
  sepia: {
    id: 'sepia',
    name: 'Eye-Care Sepia',
    isDark: false,
    background: '#f8f1e5',
    outsideCanvas: '#efe4d2',
    gridMajor: 'rgba(120, 95, 65, 0.25)',
    gridMinor: 'rgba(145, 118, 86, 0.14)',
    marginLine: 'rgba(217, 119, 6, 0.45)',
    pageBorder: '#b89f7d',
    defaultStroke: '#1e293b'
  },
  chalkboard: {
    id: 'chalkboard',
    name: 'Slate Chalkboard',
    isDark: true,
    background: '#181c20',
    outsideCanvas: '#101316',
    gridMajor: 'rgba(226, 232, 240, 0.20)',
    gridMinor: 'rgba(226, 232, 240, 0.09)',
    marginLine: 'rgba(248, 113, 113, 0.45)',
    pageBorder: '#475569',
    defaultStroke: '#f8fafc'
  },
  greenboard: {
    id: 'greenboard',
    name: 'Classroom Greenboard',
    isDark: true,
    background: '#133326',
    outsideCanvas: '#0c231a',
    gridMajor: 'rgba(209, 250, 229, 0.22)',
    gridMinor: 'rgba(209, 250, 229, 0.10)',
    marginLine: 'rgba(252, 211, 77, 0.45)',
    pageBorder: '#2d6a4f',
    defaultStroke: '#f8fafc'
  },
  blueprint: {
    id: 'blueprint',
    name: 'Engineering Blueprint',
    isDark: true,
    background: '#0d254c',
    outsideCanvas: '#081936',
    gridMajor: 'rgba(125, 211, 252, 0.28)',
    gridMinor: 'rgba(125, 211, 252, 0.12)',
    marginLine: 'rgba(251, 146, 60, 0.5)',
    pageBorder: '#38bdf8',
    defaultStroke: '#f8fafc'
  }
};

export const GRIDS = {
  square: { id: 'square', name: 'Square Grid' },
  dot: { id: 'dot', name: 'Dot Matrix' },
  ruled: { id: 'ruled', name: 'Ruled Notebook' },
  isometric: { id: 'isometric', name: 'Isometric 3D' },
  music: { id: 'music', name: 'Music Staff' },
  none: { id: 'none', name: 'Blank Canvas' }
};

export function createBlankPageDescriptor(index = 1, theme = 'daylight', grid = 'square', gridSize = 50) {
  return {
    id: `page_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: `Page ${index}`,
    theme,
    grid,
    gridSize,
    fabricJson: null,
    thumbnailDataUrl: null,
    worldBounds: {
      minX: -600,
      minY: -400,
      maxX: 2520,
      maxY: 1680
    },
    viewportTransform: [1, 0, 0, 1, 60, 40]
  };
}

class StateStore {
  constructor() {
    const initialPage = createBlankPageDescriptor(1, 'daylight', 'square', 50);

    this.state = {
      activeTool: 'select', // 'select' | 'pan'
      theme: 'daylight',
      grid: 'square',
      gridSize: 50,
      zoom: 1,
      pan: { x: 60, y: 40 },
      referencePageSize: { width: 1920, height: 1080 },
      worldBounds: { ...initialPage.worldBounds },
      pages: [initialPage],
      activePageIndex: 0,
      objectCount: 0,
      selectedObjectInfo: null,
      holdStatus: 'Idle (Hold object 300ms or Right-Click)',
      fps: 60,
      sidebarOpen: true,
      qaHudVisible: true,
      errors: []
    };

    this.listeners = new Map();
  }

  getState() {
    return this.state;
  }

  getActivePage() {
    return this.state.pages[this.state.activePageIndex] || this.state.pages[0];
  }

  getThemeConfig(themeId = this.state.theme) {
    return THEMES[themeId] || THEMES.daylight;
  }

  subscribe(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  emit(event, payload) {
    if (this.listeners.has(event)) {
      for (const cb of this.listeners.get(event)) {
        try {
          cb(payload, this.state);
        } catch (err) {
          console.error(`[StateStore] Listener error on "${event}":`, err);
        }
      }
    }
    if (event !== 'telemetry:tick' && this.listeners.has('state:changed')) {
      for (const cb of this.listeners.get('state:changed')) {
        cb({ event, payload }, this.state);
      }
    }
  }

  setTool(tool) {
    if (this.state.activeTool === tool) return;
    this.state.activeTool = tool;
    this.emit('tool:changed', tool);
  }

  setTheme(themeId) {
    if (!THEMES[themeId]) return;
    this.state.theme = themeId;
    const activePage = this.getActivePage();
    if (activePage) activePage.theme = themeId;
    this.emit('theme:changed', THEMES[themeId]);
  }

  setGrid(gridId) {
    if (!GRIDS[gridId]) return;
    this.state.grid = gridId;
    const activePage = this.getActivePage();
    if (activePage) activePage.grid = gridId;
    this.emit('grid:changed', { grid: gridId, gridSize: this.state.gridSize });
  }

  setGridSize(size) {
    const numericSize = Number(size) || 50;
    this.state.gridSize = numericSize;
    const activePage = this.getActivePage();
    if (activePage) activePage.gridSize = numericSize;
    this.emit('grid:changed', { grid: this.state.grid, gridSize: numericSize });
  }

  updateViewport(zoom, panX, panY) {
    this.state.zoom = zoom;
    this.state.pan = { x: Math.round(panX), y: Math.round(panY) };
    const activePage = this.getActivePage();
    if (activePage) {
      activePage.viewportTransform = [zoom, 0, 0, zoom, panX, panY];
    }
    this.emit('viewport:changed', { zoom, panX, panY });
  }

  updateWorldBounds(bounds) {
    this.state.worldBounds = { ...bounds };
    const activePage = this.getActivePage();
    if (activePage) {
      activePage.worldBounds = { ...bounds };
    }
    this.emit('world:changed', this.state.worldBounds);
  }

  updateSelectionInfo(info) {
    this.state.selectedObjectInfo = info;
    this.emit('selection:changed', info);
  }

  updateHoldStatus(statusText) {
    this.state.holdStatus = statusText;
    this.emit('hold:changed', statusText);
  }

  updateObjectCount(count) {
    this.state.objectCount = count;
    this.emit('objects:count', count);
  }

  logRuntimeError(errorRecord) {
    this.state.errors.unshift(errorRecord);
    if (this.state.errors.length > 20) {
      this.state.errors.pop();
    }
    this.emit('error:logged', errorRecord);
  }
}

export const store = new StateStore();