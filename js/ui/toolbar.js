/**
 * OmniBoard PWA — Master Classroom Toolbar & Auto-Dismissing Submenu Controller (js/ui/toolbar.js)
 * Allowed imports: state.js, history.js, custom-objects.js
 */

import {
  store,
  UI_CHROME_THEMES,
  PEN_SWATCHES,
  HIGHLIGHTER_SWATCHES,
  LASER_SWATCHES,
  PEN_BRUSH_TYPES,
  resolveBoardTheme,
  resolveAutoContrastColor
} from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  isArrowObject,
  isGraphObject,
  isTableObject,
  compileMathEquation,
  parseAndCompileEquation,
  rebuildCartesianGraph,
  rebuildArrowFromAnchors,
  buildInteractiveTableGroup
} from '../canvas/custom-objects.js';
import { VECTOR_ICONS } from './vector-icons.js';

const DEFAULT_STROKE_KEY = 'omniboard.defaultStrokeSizes.v1';

const TOOLBAR_SVGS = {
  ...VECTOR_ICONS,
  ballpoint: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>`,
  fountain: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/></svg>`,
  calligraphy: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/></svg>`,
  highlighter: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>`,
  laser: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/></svg>`,
  eraser: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>`,
  arrows: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="19" x2="19" y2="5"/><polyline points="10 5 19 5 19 14"/></svg>`,
  shapes: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><circle cx="17.5" cy="6.5" r="3.5"/><polygon points="6.5 14 10 21 3 21"/><path d="M14 14h7v7h-7z"/></svg>`,
  graph: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="12" y1="3" x2="12" y2="21"/><polyline points="19 10 21 12 19 14"/><polyline points="10 5 12 3 14 5"/><path d="M4 16c4 0 4-8 8-8s4 8 8 8"/></svg>`,
  table: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>`,
  text: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>`,
  bolt: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  lock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  unlock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`,
  ruler: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/></svg>`,
  plusNode: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  magnet: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/></svg>`,
  saveCheck: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
  orient: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`
};

const BRUSH_META = {
  ballpoint: { icon: TOOLBAR_SVGS.ballpoint, label: 'Ballpoint' },
  fountain: { icon: TOOLBAR_SVGS.fountain, label: 'Brush Pen' },
  calligraphy: { icon: TOOLBAR_SVGS.calligraphy, label: 'Calligraphy' }
};

const ERASER_MODES = ['stroke', 'split', 'lasso', 'palm'];
const ERASER_META = {
  stroke: { icon: TOOLBAR_SVGS.eraser, label: 'Whole Stroke', shortLabel: 'Stroke' },
  split: { icon: TOOLBAR_SVGS.eraser, label: 'Point Split', shortLabel: 'Split' },
  lasso: { icon: TOOLBAR_SVGS.eraser, label: 'Lasso Loop', shortLabel: 'Lasso' },
  palm: { icon: TOOLBAR_SVGS.eraser, label: 'Palm Wipe', shortLabel: 'Palm' }
};

export class ToolbarController {
  constructor(boardManager, onToast) {
    this.boardManager = boardManager;
    this.onToast = onToast;

    // Popover auto-dismiss state: starts dismissed so the board is unobstructed on launch,
    // opens when a dock tool button is clicked, and auto-hides as soon as the user touches the board.
    this.popoverDismissed = true;

    // Top Bar elements
    this.togglePagesBtn = document.getElementById('btn-toggle-pages');
    this.badgePageRatio = document.getElementById('badge-page-ratio');
    this.openLibraryBtn = document.getElementById('btn-open-library');
    this.labelActiveFile = document.getElementById('label-active-file');
    this.badgeAutosave = document.getElementById('badge-autosave');
    this.themeSelect = document.getElementById('select-theme');
    this.customBgColorInput = document.getElementById('input-custom-bg-color');
    this.uiThemeSelect = document.getElementById('select-ui-theme');
    this.uiAccentColorInput = document.getElementById('input-ui-accent-color');
    this.uiChromeColorInput = document.getElementById('input-ui-chrome-color');
    this.gridSelect = document.getElementById('select-grid');
    this.gridSizeSelect = document.getElementById('select-grid-size');
    this.gridThicknessSelect = document.getElementById('select-grid-thickness');
    this.expandCanvasBtn = document.getElementById('btn-expand-canvas');
    this.presentationModeBtn = document.getElementById('btn-presentation-mode');
    this.exitPresentationBtn = document.getElementById('btn-exit-presentation');
    this.footageModeBtn = document.getElementById('btn-footage-mode');
    this.cameraStreamBtn = document.getElementById('btn-camera-stream');
    this.exitFootageBtn = document.getElementById('btn-exit-footage');
    this._footagePillTimer = null;
    this._footagePillHover = false;
    this._footageEnteredFullscreen = false;
    this.seedDemoBtn = document.getElementById('btn-seed-demo');
    this.clearPageBtn = document.getElementById('btn-clear-page');
    this.toggleHudBtn = document.getElementById('btn-toggle-hud');
    this.magneticSnapBtn = document.getElementById('btn-toggle-magnetic-snap');
    this.canvasLockBtn = document.getElementById('btn-toggle-canvas-lock');
    this.canvasFrameBtn = document.getElementById('btn-toggle-canvas-frame');

    // Phase 4 File Library Modal elements
    this.libraryModal = document.getElementById('library-modal');
    this.closeLibraryBtn = document.getElementById('btn-close-library');
    this.exportSessionBtn = document.getElementById('btn-export-session');
    this.importSessionInput = document.getElementById('input-import-session');
    this.libExportPdfBtn = document.getElementById('btn-lib-export-pdf');
    this.libImportPdfBtn = document.getElementById('btn-lib-import-pdf');
    this.librarySessionList = document.getElementById('library-session-list');

    // Section C Equation Plotter Modal elements
    this.equationPadModal = document.getElementById('equation-pad-modal');
    this.closeEquationPadBtn = document.getElementById('btn-close-equation-pad');
    this.equationExprInput = document.getElementById('input-equation-expr');
    this.equationColorInput = document.getElementById('input-equation-color');
    this.plotEquationBtn = document.getElementById('btn-plot-equation');
    this.clearAllEquationsBtn = document.getElementById('btn-clear-all-equations');
    this.equationActiveListEl = document.getElementById('equation-active-list');

    // Document Pages Sidebar elements
    this.appBodyEl = document.getElementById('app-body');
    this.pageDrawer = document.getElementById('page-drawer');
    this.sidebarSideBtn = document.getElementById('btn-sidebar-side');
    this.sidebarPageCount = document.getElementById('sidebar-page-count');
    this.drawerAddPageBtn = document.getElementById('btn-drawer-add-page');
    this.pageListEl = document.getElementById('page-list');

    // Contextual Tool Options Popover elements
    this.dockContainer = document.getElementById('bottom-dock-container');
    this.toolOptionsBar = document.getElementById('tool-options-bar');
    this.optionsRowTop = document.getElementById('options-row-top');
    this.optionsModeBadge = document.getElementById('options-mode-badge');
    this.penBrushGroup = document.getElementById('pen-brush-group');
    this.pressureToggleBtn = document.getElementById('btn-toggle-pressure');
    this.pressurePillLabel = document.getElementById('pressure-pill-label');
    this.pressureMeterFill = document.getElementById('pressure-meter-fill');
    this.penZoomScaleBtn = document.getElementById('btn-toggle-pen-zoom-scale');
    this.smartInkingBtn = document.getElementById('btn-toggle-smart-inking');
    this.smartInkingLabel = document.getElementById('smart-inking-pill-label');

    this.eraserModeGroup = document.getElementById('eraser-mode-group');
    this.arrowsTypeGroup = document.getElementById('arrows-type-group');
    this.arrowStartSelect = document.getElementById('select-arrow-start');
    this.arrowEndSelect = document.getElementById('select-arrow-end');
    this.addCurvePointBtn = document.getElementById('btn-add-curve-point');
    this.continuousArrowBtn = document.getElementById('btn-toggle-continuous-arrow');

    this.shapeModeGroup = document.getElementById('shape-mode-group');
    this.shapes2DPalette = document.getElementById('shapes-2d-palette');
    this.shapes3DPalette = document.getElementById('shapes-3d-palette');
    this.shapeFillColorInput = document.getElementById('input-shape-fill-color');
    this.continuousShapeBtn = document.getElementById('btn-toggle-continuous-shape');
    this.finishPolygonBtn = document.getElementById('btn-finish-polygon');

    this.graphModeGroup = document.getElementById('graph-mode-group');
    this.spawnGraphBtn = document.getElementById('btn-spawn-graph');
    this.graphGridToggleBtn = document.getElementById('btn-graph-grid-toggle');
    this.resetGraphAxesBtn = document.getElementById('btn-reset-graph-axes');
    this.openEquationPadBtn = document.getElementById('btn-open-equation-pad');

    this.textTableBar = document.getElementById('text-table-options-bar');
    this.fontSizeSlider = document.getElementById('input-text-font-size');
    this.fontSizeLabel = document.getElementById('label-text-font-size');
    this.textBoldBtn = document.getElementById('btn-text-bold');
    this.textItalicBtn = document.getElementById('btn-text-italic');
    this.tableBuilderGroup = document.getElementById('table-builder-group');
    this.tableAddRowBtn = document.getElementById('btn-table-add-row');
    this.tableDelRowBtn = document.getElementById('btn-table-del-row');
    this.tableAddColBtn = document.getElementById('btn-table-add-col');
    this.tableDelColBtn = document.getElementById('btn-table-del-col');

    this.fixedWidthToggleBtn = document.getElementById('btn-toggle-fixed-width');

    this.swatchesDividerLeft = document.getElementById('swatches-divider-left');
    this.swatchesSection = document.getElementById('swatches-section');
    this.swatchListEl = document.getElementById('ink-swatch-list');
    this.customColorInput = document.getElementById('input-custom-color');
    this.customColorBtn = document.getElementById('custom-color-btn');

    this.sliderDivider = document.getElementById('slider-divider');
    this.sliderSection = document.getElementById('slider-section');
    this.sliderTitleLabel = document.getElementById('label-slider-title');
    this.strokeWidthSlider = document.getElementById('input-stroke-width');
    this.strokeWidthLabel = document.getElementById('label-stroke-width');
    this.strokePreviewIndicator = document.getElementById('stroke-preview-indicator');
    this.strokeMinusBtn = document.getElementById('btn-stroke-minus');
    this.strokePlusBtn = document.getElementById('btn-stroke-plus');
    this.strokeDefaultBtn = document.getElementById('btn-stroke-default');
    this.savedStrokeDefaults = this.readSavedStrokeDefaults();

    // Bottom Dock elements
    this.dockDragBtn = document.getElementById('btn-dock-drag');
    this.dockLockBtn = document.getElementById('btn-dock-lock');
    this.dockOrientationBtn = document.getElementById('btn-dock-orientation');
    this.dockHideBtn = document.getElementById('btn-dock-hide');
    this.dockPenIcon = document.getElementById('dock-pen-icon');
    this.dockPenLabel = document.getElementById('dock-pen-label');
    this.dockTestShapesBtn = document.getElementById('btn-dock-test-shapes');
    this.undoBtn = document.getElementById('btn-undo');
    this.redoBtn = document.getElementById('btn-redo');

    this.zoomOutBtn = document.getElementById('btn-zoom-out');
    this.zoomResetBtn = document.getElementById('btn-zoom-reset');
    this.zoomInBtn = document.getElementById('btn-zoom-in');
    this.zoomFitBtn = document.getElementById('btn-zoom-fit');

    this.prevPageBtn = document.getElementById('btn-prev-page');
    this.dockPageLabel = document.getElementById('dock-page-label');
    this.nextPageBtn = document.getElementById('btn-next-page');
    this.addPageBtn = document.getElementById('btn-add-page');
    this.showToolbarPill = document.getElementById('btn-show-toolbar');

    this.isDraggingDock = false;
    this.dockDragOffsetX = 0;
    this.dockDragOffsetY = 0;

    this.bindTopBarEvents();
    this.bindLibraryModalEvents();
    this.bindEquationPadEvents();
    this.bindDockEvents();
    this.bindDockDragEvents();
    this.bindBoardAutoDismissEvents();
    this.bindStoreListeners();
    window.addEventListener('resize', () => this.scheduleOptionsBarFit());

    this.pageDrawer.classList.toggle('hidden', !store.getState().pageDrawerOpen);
    this.togglePagesBtn.classList.toggle('active', Boolean(store.getState().pageDrawerOpen));
    if (this.toggleHudBtn) {
      this.toggleHudBtn.classList.toggle('active', Boolean(store.getState().hudVisible));
    }

    this.applySavedStrokeDefaults();
    this.lastSeenFileId = store.getState().currentFileId;
    this.syncToolbarUI();
    this.renderPageDrawer();
    setTimeout(() => this.boardManager.resizeAllCanvases(), 20);
  }

  readSavedStrokeDefaults() {
    try {
      const raw = localStorage.getItem(DEFAULT_STROKE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const pick = (value) => (Number.isFinite(Number(value)) ? Number(value) : null);
      return {
        penWidth: pick(parsed.penWidth),
        shapeStrokeWidth: pick(parsed.shapeStrokeWidth),
        arrowStrokeWidth: pick(parsed.arrowStrokeWidth)
      };
    } catch (err) {
      return null;
    }
  }

  /** Applies the saved default stroke sizes to freshly loaded documents. */
  applySavedStrokeDefaults() {
    const saved = this.savedStrokeDefaults;
    if (!saved) return;
    const patch = {};
    if (Number.isFinite(saved.penWidth)) patch.penWidth = saved.penWidth;
    if (Number.isFinite(saved.shapeStrokeWidth)) patch.shapeStrokeWidth = saved.shapeStrokeWidth;
    if (Number.isFinite(saved.arrowStrokeWidth)) patch.arrowStrokeWidth = saved.arrowStrokeWidth;
    if (Object.keys(patch).length > 0) {
      store.setState(patch, 'ink:config');
    }
  }

  /** Central stroke-width setter used by the slider and the +/− fine-tune buttons. */
  setStrokeWidthValue(rawValue) {
    const min = Number(this.strokeWidthSlider.min) || 1;
    const max = Number(this.strokeWidthSlider.max) || 48;
    const val = Math.max(min, Math.min(max, Math.round(Number(rawValue) || min)));
    const tool = store.getState().activeTool;
    if (tool === 'highlighter') {
      store.setState({ highlighterWidth: val }, 'ink:config');
    } else if (tool === 'laser') {
      store.setState({ laserWidth: val }, 'ink:config');
    } else if (tool === 'eraser') {
      store.setState({ eraserSize: val }, 'ink:config');
    } else if (tool === 'arrows') {
      store.setState({ arrowStrokeWidth: val }, 'ink:config');
    } else if (tool === 'shapes') {
      store.setState({ shapeStrokeWidth: val }, 'ink:config');
    } else {
      store.setState({ penWidth: val }, 'ink:config');
    }
    this.strokeWidthSlider.value = String(val);
    this.syncToolbarUI();
    return val;
  }

  nudgeStrokeWidth(delta) {
    return this.setStrokeWidthValue(Number(this.strokeWidthSlider.value) + delta);
  }

  saveCurrentStrokeAsDefault() {
    const state = store.getState();
    const defaults = {
      penWidth: state.penWidth,
      shapeStrokeWidth: state.shapeStrokeWidth,
      arrowStrokeWidth: state.arrowStrokeWidth
    };
    try {
      localStorage.setItem(DEFAULT_STROKE_KEY, JSON.stringify(defaults));
    } catch (err) {
      // Storage may be unavailable (private mode); defaults still apply for this session.
    }
    this.savedStrokeDefaults = defaults;
    this.syncToolbarUI();
    if (this.onToast) {
      this.onToast(
        `Default stroke size saved: ${Number(this.strokeWidthSlider.value)}px — applied to new documents`
      );
    }
  }

  /**
   * Re-applies the saved default sizes when a brand-new (blank) document is created,
   * so the chosen "default size" is what new documents start with.
   */
  maybeApplyDefaultsForNewFile() {
    const state = store.getState();
    const fileId = state.currentFileId;
    if (!fileId || fileId === this.lastSeenFileId) return;
    this.lastSeenFileId = fileId;
    if (!Array.isArray(state.pages) || state.pages.length !== 1) return;
    let isBlank = true;
    const json = state.pages[0]?.fabricJSON;
    if (json) {
      try {
        isBlank = !((JSON.parse(json) || {}).objects || []).length;
      } catch (err) {
        isBlank = false;
      }
    }
    if (isBlank) this.applySavedStrokeDefaults();
  }

  isCurrentStrokeMatchingDefault() {
    const saved = this.savedStrokeDefaults;
    if (!saved) return false;
    const tool = store.getState().activeTool;
    const val = Number(this.strokeWidthSlider.value);
    if (tool === 'shapes') return saved.shapeStrokeWidth === val;
    if (tool === 'arrows') return saved.arrowStrokeWidth === val;
    if (tool === 'highlighter' || tool === 'laser' || tool === 'eraser') return false;
    return saved.penWidth === val;
  }

  /**
   * Immediately hides all floating tool pop-up bars above the dock as soon as the user
   * starts interacting with the board canvas.
   */
  dismissAllToolPopovers() {
    this.popoverDismissed = true;
    if (this.toolOptionsBar) {
      this.toolOptionsBar.classList.add('hidden');
    }
    const selectBar = document.getElementById('omni-select-mode-pillbar');
    if (selectBar) {
      selectBar.classList.add('hidden');
    }
    const zoomBar = document.getElementById('zoom-tool-options-bar');
    if (zoomBar) {
      zoomBar.classList.add('hidden');
    }
    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray) {
      moreTray.classList.add('hidden');
    }
    const appPop = document.getElementById('omni-appearance-popover');
    if (appPop) {
      appPop.classList.add('hidden');
    }
  }

  bindBoardAutoDismissEvents() {
    const workspaceEl = this.boardManager.workspaceEl;
    if (!workspaceEl) return;

    // Capture-phase pointerdown on the workspace: if the user touches/clicks the board canvas
    // (outside the dock, popovers, or menus), immediately dismiss all floating pop-up bars!
    workspaceEl.addEventListener(
      'pointerdown',
      (e) => {
        if (
          e.target.closest('#bottom-dock-container') ||
          e.target.closest('#omni-select-mode-pillbar') ||
          e.target.closest('#zoom-tool-options-bar') ||
          e.target.closest('#tool-options-bar') ||
          e.target.closest('#context-menu') ||
          e.target.closest('#debug-hud') ||
          e.target.closest('#minimap-panel') ||
          e.target.closest('.omni-web-floating-bar') ||
          e.target.closest('.omni-video-transport-bar')
        ) {
          return;
        }
        this.dismissAllToolPopovers();
      },
      { capture: true, passive: true }
    );

    // If user selects a Rich Text, Interactive Table, or Cartesian Graph on the board,
    // surface its contextual formatting bar; hide it again as soon as they drag/move it.
    const canvas = this.boardManager.canvas;
    const onSelectContextualObj = () => {
      const active = canvas.getActiveObject();
      if (!active) return;
      const isTextOrTableOrGraph =
        active.type === 'i-text' ||
        active.type === 'textbox' ||
        isTableObject(active) ||
        isGraphObject(active);
      const hasInkSelection = this.selectionHasInk(active);
      if (isTextOrTableOrGraph || hasInkSelection) {
        this.popoverDismissed = false;
        this.syncToolbarUI();
      }
    };

    canvas.on('selection:created', onSelectContextualObj);
    canvas.on('selection:updated', onSelectContextualObj);
    canvas.on('object:moving', () => {
      if (!this.popoverDismissed) {
        this.dismissAllToolPopovers();
      }
    });
  }

  bindTopBarEvents() {
    this.togglePagesBtn.addEventListener('click', () => {
      const nextOpen = !store.getState().pageDrawerOpen;
      store.setState({ pageDrawerOpen: nextOpen }, 'drawer:toggled');
      this.pageDrawer.classList.toggle('hidden', !nextOpen);
      this.togglePagesBtn.classList.toggle('active', nextOpen);
      if (this.boardManager) {
        this.boardManager.resizeAllCanvases();
      }
    });

    this.themeSelect.addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === 'custom') {
        resolveBoardTheme('custom', store.getState().customBgColor);
      }
      store.setState({ theme: val }, 'theme:changed');
    });

    if (this.customBgColorInput) {
      this.customBgColorInput.addEventListener('input', (e) => {
        const pickedBg = e.target.value;
        resolveBoardTheme('custom', pickedBg);
        store.setState({ theme: 'custom', customBgColor: pickedBg }, 'theme:changed');
      });
    }

    if (this.uiThemeSelect) {
      this.uiThemeSelect.addEventListener('change', (e) => {
        const uiThemeId = e.target.value;
        const preset = UI_CHROME_THEMES[uiThemeId] || UI_CHROME_THEMES.charcoal;
        store.setState(
          {
            uiTheme: uiThemeId,
            uiAccentColor: preset.accent,
            uiChromeColor: preset.bgBar
          },
          'ui:theme'
        );
        this.applyUiChromeTheme();
      });
    }

    if (this.uiAccentColorInput) {
      this.uiAccentColorInput.addEventListener('input', (e) => {
        store.setState({ uiAccentColor: e.target.value }, 'ui:theme');
        this.applyUiChromeTheme();
      });
    }

    if (this.uiChromeColorInput) {
      this.uiChromeColorInput.addEventListener('input', (e) => {
        store.setState(
          { uiTheme: 'custom', uiChromeColor: e.target.value },
          'ui:theme'
        );
        this.applyUiChromeTheme();
      });
    }

    this.gridSelect.addEventListener('change', (e) => {
      store.setState({ grid: e.target.value }, 'grid:changed');
    });

    this.gridSizeSelect.addEventListener('change', (e) => {
      store.setState({ gridSize: Number(e.target.value) }, 'grid:changed');
    });

    if (this.gridThicknessSelect) {
      this.gridThicknessSelect.addEventListener('change', (e) => {
        store.setState({ gridThickness: Number(e.target.value) }, 'grid:changed');
      });
    }

    this.expandCanvasBtn.addEventListener('click', () => {
      this.boardManager.expandCanvasManually();
    });

    this.seedDemoBtn.addEventListener('click', () => {
      this.boardManager.spawnTestShapes();
    });

    this.clearPageBtn.addEventListener('click', () => {
      this.boardManager.clearCurrentPage();
      if (this.onToast) this.onToast('Cleared current page');
    });

    this.toggleHudBtn.addEventListener('click', () => {
      const next = !store.getState().hudVisible;
      store.setState({ hudVisible: next }, 'hud:visibility');
      this.toggleHudBtn.classList.toggle('active', next);
    });

    this.drawerAddPageBtn.addEventListener('click', () => {
      this.boardManager.addNewPage();
      if (this.onToast) this.onToast('Added new page');
    });

    if (this.sidebarSideBtn) {
      this.sidebarSideBtn.addEventListener('click', () => {
        const nextSide = store.getState().sidebarPosition === 'left' ? 'right' : 'left';
        store.setState({ sidebarPosition: nextSide }, 'drawer:toggled');
        if (this.onToast) {
          this.onToast(
            nextSide === 'right'
              ? '⇥ Pages Sidebar moved to Right'
              : '⇤ Pages Sidebar moved to Left'
          );
        }
      });
    }

    if (this.presentationModeBtn) {
      this.presentationModeBtn.addEventListener('click', () => {
        this.togglePresentationMode(true);
      });
    }

    if (this.exitPresentationBtn) {
      this.exitPresentationBtn.addEventListener('click', () => {
        this.togglePresentationMode(false);
      });
    }

    if (this.footageModeBtn) {
      this.footageModeBtn.addEventListener('click', () => {
        this.openFootageOutput();
      });
    }

    if (this.cameraStreamBtn) {
      this.cameraStreamBtn.addEventListener('click', () => {
        this.toggleCameraStream();
      });
    }

    if (this.exitFootageBtn) {
      this.exitFootageBtn.addEventListener('click', () => {
        this.toggleFootageMode(false);
      });
    }

    this.bindFootageExitHotspot();
  }

  togglePresentationMode(forceState = null) {
    const next =
      typeof forceState === 'boolean' ? forceState : !store.getState().presentationMode;
    if (next && store.getState().footageMode) {
      this.toggleFootageMode(false);
    }
    store.setState({ presentationMode: next }, 'presentation:changed');
    document.body.classList.toggle('presentation-mode', next);
    if (this.exitPresentationBtn) {
      this.exitPresentationBtn.classList.toggle('hidden', !next);
    }
    setTimeout(() => this.boardManager.resizeAllCanvases(), 25);
    if (this.onToast) {
      const activeTool = store.getState().activeTool;
      this.onToast(
        next
          ? `Presentation Mode ON (Active tool: ${activeTool} — Press F9 or Esc to exit)`
          : 'Exited Presentation Mode'
      );
    }
  }

  /**
   * Opens the dedicated live-canvas footage window (for OBS Window Capture).
   * The main window keeps all tools and menus fully usable. When the browser
   * blocks the pop-up, fall back to the in-window clean-canvas view.
   */
  openFootageOutput() {
    if (store.getState().footageMode) {
      this.toggleFootageMode(false);
      return;
    }

    const feature = window.__OMNIBOARD__ && window.__OMNIBOARD__.features
      ? window.__OMNIBOARD__.features.get('canvas-footage-output')
      : null;

    const opened = feature && typeof feature.open === 'function' ? feature.open() : false;
    if (!opened) {
      this.toggleFootageMode(true);
    }
  }

  /**
   * Toggles the local MJPEG camera feed. While on, the board is republished at
   * /live.mjpg so OBS can use it as a Media Source — no Window Capture needed,
   * and it keeps streaming even when the OmniBoard window is minimized.
   */
  toggleCameraStream() {
    const feature = window.__OMNIBOARD__ && window.__OMNIBOARD__.features
      ? window.__OMNIBOARD__.features.get('canvas-camera-stream')
      : null;

    if (!feature || typeof feature.toggle !== 'function') {
      if (this.onToast) this.onToast('Camera stream module is still loading — try again in a moment');
      return;
    }

    feature.toggle();
    this.syncCameraStreamButton();
  }

  syncCameraStreamButton() {
    if (!this.cameraStreamBtn) return;
    const feature = window.__OMNIBOARD__ && window.__OMNIBOARD__.features
      ? window.__OMNIBOARD__.features.get('canvas-camera-stream')
      : null;
    const streaming = Boolean(feature && typeof feature.isStreaming === 'function' && feature.isStreaming());
    const available = !(feature && feature.supported === false);
    this.cameraStreamBtn.classList.toggle('hidden', !available);
    this.cameraStreamBtn.classList.toggle('active', streaming);
    this.cameraStreamBtn.title = !available
      ? 'Live camera streaming requires the OmniBoard local server (python serve.py)'
      : streaming
        ? 'Camera stream is LIVE at /live.mjpg — click (or F7) to stop'
        : 'Stream the canvas as a local network camera (MJPEG) for OBS Media Source — works minimized, no Window Capture — F7';
  }

  /**
   * Fallback clean-canvas view, used only if the footage window cannot open.
   * Hides every non-canvas UI element so an OBS capture is still clean.
   * Context menus, palettes and tool popovers stay usable.
   */
  toggleFootageMode(forceState = null) {
    const next =
      typeof forceState === 'boolean' ? forceState : !store.getState().footageMode;

    // Presentation mode and footage mode both hide the chrome; keep them exclusive.
    if (next && store.getState().presentationMode) {
      store.setState({ presentationMode: false }, 'presentation:changed');
      document.body.classList.remove('presentation-mode');
      if (this.exitPresentationBtn) this.exitPresentationBtn.classList.add('hidden');
    }

    store.setState({ footageMode: next }, 'footage:changed');
    document.body.classList.toggle('footage-mode', next);
    if (this.footageModeBtn) this.footageModeBtn.classList.toggle('active', next);

    if (this.exitFootageBtn) {
      this.exitFootageBtn.classList.toggle('hidden', !next);
      if (next) {
        // Show the exit handle just long enough to orient the presenter, then
        // fade it out of the captured frame. It reappears near the top-right.
        this.showFootageExitPill(true);
        this.scheduleFootagePillHide(2800);
      } else {
        this.showFootageExitPill(false);
      }
    }

    if (next) {
      this.tryEnterFootageFullscreen();
    } else if (this._footageEnteredFullscreen && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      this._footageEnteredFullscreen = false;
      if (this.onToast) this.onToast('Exited Camera Footage Mode');
    }

    const resize = () => this.boardManager.resizeAllCanvases();
    setTimeout(resize, 25);
    setTimeout(resize, 260);
  }

  tryEnterFootageFullscreen() {
    if (document.fullscreenElement) return;
    if (!document.documentElement.requestFullscreen) return;
    this._footageEnteredFullscreen = true;
    document.documentElement
      .requestFullscreen()
      .then(() => {
        // If the presenter left footage mode before the request resolved,
        // do not leave the browser stuck in fullscreen.
        if (!store.getState().footageMode && document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      })
      .catch(() => {
        this._footageEnteredFullscreen = false;
      });
  }

  showFootageExitPill(visible) {
    if (!this.exitFootageBtn) return;
    if (visible) {
      this.exitFootageBtn.classList.remove('hidden');
      this.exitFootageBtn.classList.add('visible');
    } else {
      this.exitFootageBtn.classList.remove('visible');
      // Hard-hide immediately so the escape hatch can never linger in a capture,
      // even if CSS transitions are throttled in a background/occluded window.
      this.exitFootageBtn.classList.add('hidden');
    }
  }

  scheduleFootagePillHide(delayMs = 1200) {
    if (!this.exitFootageBtn) return;
    if (this._footagePillTimer) clearTimeout(this._footagePillTimer);
    this._footagePillTimer = window.setTimeout(() => {
      this._footagePillTimer = null;
      if (!this._footagePillHover) this.showFootageExitPill(false);
    }, delayMs);
  }

  bindFootageExitHotspot() {
    if (this.exitFootageBtn) {
      this.exitFootageBtn.addEventListener('pointerenter', () => {
        this._footagePillHover = true;
        this.showFootageExitPill(true);
      });
      this.exitFootageBtn.addEventListener('pointerleave', () => {
        this._footagePillHover = false;
        this.scheduleFootagePillHide(900);
      });
    }

    window.addEventListener(
      'pointermove',
      (e) => {
        if (!store.getState().footageMode || !this.exitFootageBtn) return;
        const nearTopRight =
          e.clientX >= window.innerWidth - 180 && e.clientY <= 112;
        if (nearTopRight) {
          this.showFootageExitPill(true);
          if (this._footagePillTimer) {
            clearTimeout(this._footagePillTimer);
            this._footagePillTimer = null;
          }
        } else if (
          !this._footagePillHover &&
          !this._footagePillTimer &&
          this.exitFootageBtn.classList.contains('visible')
        ) {
          this.scheduleFootagePillHide(900);
        }
      },
      { passive: true }
    );

    window.addEventListener('fullscreenchange', () => {
      setTimeout(() => this.boardManager.resizeAllCanvases(), 80);
    });
  }


  bindLibraryModalEvents() {
    if (this.openLibraryBtn) {
      this.openLibraryBtn.addEventListener('click', async () => {
        await this.boardManager.persistFileDelta();
        this.renderLibraryModal();
        this.libraryModal.classList.remove('hidden');
      });
    }

    if (this.closeLibraryBtn) {
      this.closeLibraryBtn.addEventListener('click', () => {
        this.libraryModal.classList.add('hidden');
      });
    }

    if (this.exportSessionBtn) {
      this.exportSessionBtn.addEventListener('click', () => {
        this.boardManager.exportCurrentFileJSON();
      });
    }

    if (this.importSessionInput) {
      this.importSessionInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) {
          this.boardManager.importFileJSON(file);
          e.target.value = '';
          this.libraryModal.classList.add('hidden');
        }
      });
    }

    if (this.libExportPdfBtn) {
      this.libExportPdfBtn.addEventListener('click', () => {
        const pdfFeature = window.__OMNIBOARD__?.features?.get('pdf-import-export');
        if (pdfFeature && typeof pdfFeature.exportBoardToUniformPdf === 'function') {
          pdfFeature.exportBoardToUniformPdf();
        }
        this.libraryModal.classList.add('hidden');
      });
    }

    if (this.libImportPdfBtn) {
      this.libImportPdfBtn.addEventListener('click', () => {
        const pdfFeature = window.__OMNIBOARD__?.features?.get('pdf-import-export');
        if (pdfFeature && typeof pdfFeature.importPdfDocument === 'function') {
          // Trigger the hidden file input
          if (pdfFeature.pdfFileInput) {
            pdfFeature.pdfFileInput.click();
          }
        }
        this.libraryModal.classList.add('hidden');
      });
    }
  }

  getFolderPath(courseFolder) {
    if (!courseFolder) return ['Root'];
    return courseFolder.split('/').map(f => f.trim()).filter(f => f);
  }

  getParentFolder(courseFolder) {
    const parts = this.getFolderPath(courseFolder);
    if (parts.length <= 1) return null;
    return parts.slice(0, -1).join(' / ');
  }

  getFolderDisplayName(courseFolder) {
    const parts = this.getFolderPath(courseFolder);
    return parts[parts.length - 1] || 'Root';
  }

  buildFolderTree(files) {
    const state = store.getState();
    const foldersList = state.foldersList || ['Root'];
    
    const root = { name: 'Root', folders: new Map(), files: [] };
    const folderNodes = new Map();
    folderNodes.set('Root', root);

    // First, create folder nodes from foldersList (for empty folders)
    foldersList.forEach(folderPath => {
      const parts = this.getFolderPath(folderPath);
      let currentNode = root;
      let currentPath = 'Root';

      for (let i = 1; i < parts.length; i++) {
        const part = parts[i];
        const newPath = currentPath + ' / ' + part;
        if (!currentNode.folders.has(part)) {
          const newNode = { name: part, folders: new Map(), files: [], path: newPath };
          currentNode.folders.set(part, newNode);
          folderNodes.set(newPath, newNode);
        }
        currentNode = currentNode.folders.get(part);
        currentPath = newPath;
      }
    });

    // Then add files to their respective folders
    files.forEach(fileRec => {
      const folderPath = fileRec.courseFolder || 'Root';
      const parts = this.getFolderPath(folderPath);
      let currentNode = root;
      let currentPath = 'Root';

      for (let i = 1; i < parts.length; i++) {
        const part = parts[i];
        const newPath = currentPath + ' / ' + part;
        if (!currentNode.folders.has(part)) {
          const newNode = { name: part, folders: new Map(), files: [], path: newPath };
          currentNode.folders.set(part, newNode);
          folderNodes.set(newPath, newNode);
        }
        currentNode = currentNode.folders.get(part);
        currentPath = newPath;
      }
      currentNode.files.push(fileRec);
    });

    return { root, folderNodes };
  }

  renderLibraryModal() {
    console.log('[renderLibraryModal] START - currentLibraryPath:', this.currentLibraryPath);
    if (!this.librarySessionList) return;

    if (!this.currentLibraryPath) {
      this.currentLibraryPath = 'Root';
    }

    const state = store.getState();
    const files = state.filesList || [];
    const listToRender = files.length > 0 ? files : [{
      id: state.currentFileId,
      title: state.currentFileTitle,
      courseFolder: state.currentCourseFolder || 'Root',
      pages: state.pages,
      updatedAt: Date.now()
    }];

    const { root, folderNodes } = this.buildFolderTree(listToRender);
    const currentNode = folderNodes.get(this.currentLibraryPath) || root;

    const folderSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;
    const fileDocSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
    const penSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>`;
    const newFileSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`;
    const deleteSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;
    const backSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>`;
    const forwardSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><polyline points="12 5 19 12 12 19"/></svg>`;

    // Navigation history - initialize if needed
    if (!this.libraryNavHistory || this.libraryNavHistory.length === 0) {
      const parts = this.getFolderPath(this.currentLibraryPath || 'Root');
      const newHistory = ['Root'];
      for (let i = 1; i < parts.length; i++) {
        newHistory.push(parts.slice(0, i + 1).join(' / '));
      }
      this.libraryNavHistory = newHistory;
      this.libraryNavIndex = newHistory.length - 1;
    }

    this.librarySessionList.innerHTML = '';

    // Address bar
    const addressBar = document.createElement('div');
    addressBar.className = 'library-address-bar';

    // Back button
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'library-address-btn';
    backBtn.innerHTML = backSvg;
    backBtn.title = 'Go back';
    backBtn.disabled = this.libraryNavIndex <= 0;
    backBtn.addEventListener('click', () => {
      if (this.libraryNavIndex > 0) {
        this.libraryNavIndex--;
        this.currentLibraryPath = this.libraryNavHistory[this.libraryNavIndex];
        this.renderLibraryModal();
      }
    });
    addressBar.appendChild(backBtn);

    // Forward button
    const forwardBtn = document.createElement('button');
    forwardBtn.type = 'button';
    forwardBtn.className = 'library-address-btn';
    forwardBtn.innerHTML = forwardSvg;
    forwardBtn.title = 'Go forward';
    forwardBtn.disabled = this.libraryNavIndex >= this.libraryNavHistory.length - 1;
    forwardBtn.addEventListener('click', () => {
      if (this.libraryNavIndex < this.libraryNavHistory.length - 1) {
        this.libraryNavIndex++;
        this.currentLibraryPath = this.libraryNavHistory[this.libraryNavIndex];
        this.renderLibraryModal();
      }
    });
    addressBar.appendChild(forwardBtn);

    // Address path
    const addressPath = document.createElement('div');
    addressPath.className = 'library-address-path';

    const parts = this.getFolderPath(this.currentLibraryPath);
    let accumulatedPath = '';

    parts.forEach((part, idx) => {
      if (idx === 0) {
        // Root
        const rootBtn = document.createElement('button');
        rootBtn.type = 'button';
        rootBtn.className = 'library-address-segment';
        rootBtn.textContent = part;
        rootBtn.title = 'Go to root folder';
        rootBtn.style.pointerEvents = 'auto';
        rootBtn.addEventListener('click', (e) => {
          console.log('[address bar] Root clicked, currentLibraryPath:', this.currentLibraryPath, 'stack:', new Error().stack);
          e.stopPropagation();
          this.navigateToFolder('Root');
        });
        addressPath.appendChild(rootBtn);
        accumulatedPath = part;
        return;
      }
      accumulatedPath += ' / ' + part;

      // Separator
      const sep = document.createElement('span');
      sep.className = 'library-address-separator';
      sep.textContent = '/';
      addressPath.appendChild(sep);

      // Folder segment button
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'library-address-segment';
      btn.textContent = part;
      btn.title = `Go to ${accumulatedPath}`;
      btn.style.pointerEvents = 'auto';
      btn.addEventListener('click', (e) => {
        console.log('[address bar] Segment clicked:', part, 'accumulatedPath:', accumulatedPath, 'currentLibraryPath:', this.currentLibraryPath, 'stack:', new Error().stack);
        e.stopPropagation();
        this.navigateToFolder(accumulatedPath);
      });
      addressPath.appendChild(btn);
    });

    addressBar.appendChild(addressPath);

    // New File button
    const newFileBtn = document.createElement('button');
    newFileBtn.type = 'button';
    newFileBtn.className = 'library-new-file-btn-inline';
    newFileBtn.innerHTML = `${newFileSvg}<span>New File</span>`;
    newFileBtn.addEventListener('click', async () => {
      await this.boardManager.createNewFile('', this.currentLibraryPath);
      this.renderLibraryModal();
      this.libraryModal.classList.add('hidden');
    });
    addressBar.appendChild(newFileBtn);

    this.librarySessionList.appendChild(addressBar);

    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'library-content-wrapper';

    const foldersGrid = document.createElement('div');
    foldersGrid.className = 'library-folders-grid';

    currentNode.folders.forEach((folderNode, folderName) => {
      const folderCard = document.createElement('div');
      folderCard.className = 'library-folder-card';
      folderCard.title = `Open folder: ${folderNode.path}`;

      const iconWrap = document.createElement('div');
      iconWrap.className = 'library-folder-card-icon';
      iconWrap.innerHTML = folderSvg;

      const nameEl = document.createElement('div');
      nameEl.className = 'library-folder-card-name';
      nameEl.textContent = folderName;

      const countEl = document.createElement('div');
      countEl.className = 'library-folder-card-count';
      const totalFiles = this.countFilesInFolder(folderNode);
      countEl.textContent = `${totalFiles} ${totalFiles === 1 ? 'file' : 'files'}`;

      folderCard.append(iconWrap, nameEl, countEl);

      folderCard.addEventListener('click', () => {
        this.navigateToFolder(folderNode.path);
      });

      folderCard.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.showFolderContextMenu(folderNode, e.clientX, e.clientY);
      });

      // Drag and drop: folder as drop target
      folderCard.addEventListener('dragover', (e) => {
        e.preventDefault();
        folderCard.classList.add('drag-over');
      });
      folderCard.addEventListener('dragleave', () => {
        folderCard.classList.remove('drag-over');
      });
      folderCard.addEventListener('drop', async (e) => {
        e.preventDefault();
        folderCard.classList.remove('drag-over');
        const fileId = e.dataTransfer.getData('text/plain');
        if (fileId) {
          await this.moveFileToFolder(fileId, folderNode.path);
          this.renderLibraryModal();
        }
      });

      foldersGrid.appendChild(folderCard);
    });

    contentWrapper.appendChild(foldersGrid);

    const filesGrid = document.createElement('div');
    filesGrid.className = 'library-files-grid';

    currentNode.files.forEach(fileRec => {
      const card = document.createElement('div');
      card.className = `library-file-card ${fileRec.id === state.currentFileId ? 'active' : ''}`;
      card.draggable = true;
      card.dataset.fileId = fileRec.id;

      const iconWrap = document.createElement('div');
      iconWrap.className = 'library-file-card-icon';
      iconWrap.innerHTML = fileDocSvg;

      const infoEl = document.createElement('div');
      infoEl.className = 'library-file-card-info';

      const titleEl = document.createElement('div');
      titleEl.className = 'library-file-card-title';
      titleEl.textContent = fileRec.title || 'Untitled File';

      const renameFileBtn = document.createElement('button');
      renameFileBtn.type = 'button';
      renameFileBtn.className = 'library-file-rename-btn';
      renameFileBtn.title = 'Rename File';
      renameFileBtn.innerHTML = penSvg;
      renameFileBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.inlineRename(titleEl, fileRec.title || 'Untitled File', async (nextFileTitle) => {
          await this.boardManager.renameFileInDB(fileRec.id, nextFileTitle);
        });
      });

      titleEl.appendChild(renameFileBtn);

      const metaEl = document.createElement('div');
      metaEl.className = 'library-file-card-meta';
      const pageCount = Array.isArray(fileRec.pages) ? fileRec.pages.length : 1;
      const timeStr = new Date(fileRec.updatedAt || Date.now()).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      });
      metaEl.innerHTML = `<span>${pageCount} Page(s)</span><span>${timeStr}</span>`;

      infoEl.append(titleEl, metaEl);

      const actionsEl = document.createElement('div');
      actionsEl.className = 'library-file-card-actions';

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'library-file-action-btn';
      openBtn.title = 'Open File';
      openBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`;
      openBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await this.boardManager.loadFileFromDB(fileRec.id);
        this.libraryModal.classList.add('hidden');
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'library-file-action-btn danger';
      delBtn.title = 'Delete File';
      delBtn.innerHTML = deleteSvg;
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        // Replace with inline confirmation
        const cardEl = delBtn.closest('.library-file-card');
        if (!cardEl) return;
        cardEl.innerHTML = '';
        cardEl.style.minHeight = '120px';
        cardEl.style.display = 'flex';
        cardEl.style.flexDirection = 'column';
        cardEl.style.alignItems = 'center';
        cardEl.style.justifyContent = 'center';
        cardEl.style.padding = '20px';
        cardEl.style.textAlign = 'center';

        const iconWrap = document.createElement('div');
        iconWrap.innerHTML = `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
        iconWrap.style.marginBottom = '12px';

        const title = document.createElement('div');
        title.textContent = 'Delete File';
        title.style.fontSize = '16px';
        title.style.fontWeight = '700';
        title.style.color = '#f8fafc';
        title.style.marginBottom = '6px';

        const msg = document.createElement('div');
        msg.textContent = `Delete "${fileRec.title || 'Untitled File'}"?`;
        msg.style.fontSize = '13px';
        msg.style.color = '#94a3b8';
        msg.style.marginBottom = '16px';

        const btnContainer = document.createElement('div');
        btnContainer.style.display = 'flex';
        btnContainer.style.gap = '8px';
        btnContainer.style.justifyContent = 'center';

        const noBtn = document.createElement('button');
        noBtn.className = 'library-context-menu-item';
        noBtn.style.flex = '1';
        noBtn.style.maxWidth = '100px';
        noBtn.style.padding = '10px 16px';
        noBtn.style.fontSize = '13px';
        noBtn.style.fontWeight = '600';
        noBtn.textContent = 'Cancel';
        noBtn.addEventListener('click', () => {
          this.renderLibraryModal();
        });

        const yesBtn = document.createElement('button');
        yesBtn.className = 'library-context-menu-item danger';
        yesBtn.style.flex = '1';
        yesBtn.style.maxWidth = '100px';
        yesBtn.style.padding = '10px 16px';
        yesBtn.style.fontSize = '13px';
        yesBtn.style.fontWeight = '600';
        yesBtn.style.background = '#ef4444';
        yesBtn.style.borderColor = '#ef4444';
        yesBtn.textContent = 'Delete';
        yesBtn.addEventListener('click', async () => {
          await this.boardManager.deleteFileFromDB(fileRec.id);
          this.renderLibraryModal();
        });

        btnContainer.append(noBtn, yesBtn);
        cardEl.append(iconWrap, title, msg, btnContainer);
      });

      actionsEl.append(openBtn, delBtn);
      card.append(iconWrap, infoEl, actionsEl);

      card.addEventListener('click', async () => {
        await this.boardManager.loadFileFromDB(fileRec.id);
        this.libraryModal.classList.add('hidden');
      });

      // Drag and drop: file as drag source
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', fileRec.id);
        e.dataTransfer.effectAllowed = 'move';
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
      });

      filesGrid.appendChild(card);
    });

    contentWrapper.appendChild(filesGrid);
    this.librarySessionList.appendChild(contentWrapper);

    const newFolderSection = document.createElement('div');
    newFolderSection.className = 'library-new-file-section';

    const newFolderBtn = document.createElement('button');
    newFolderBtn.type = 'button';
    newFolderBtn.className = 'library-new-file-btn';
    newFolderBtn.style.borderColor = 'rgba(16, 185, 129, 0.4)';
    newFolderBtn.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(5, 150, 105, 0.05))';
    const newFolderBtnSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><path d="M12 5v14"/><path d="M5 12h14"/></svg>`;
    newFolderBtn.innerHTML = `${newFolderBtnSvg}<span>New Folder</span>`;
    newFolderBtn.addEventListener('click', () => {
      if (newFolderSection.querySelector('.library-new-folder-input')) return;
      newFolderBtn.classList.add('hidden');
      
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'library-new-folder-input';
      input.placeholder = 'Folder name...';
      input.style.marginLeft = '8px';
      input.style.padding = '8px 12px';
      input.style.borderRadius = '8px';
      input.style.border = '1px solid rgba(16, 185, 129, 0.5)';
      input.style.background = '#1e293b';
      input.style.color = '#f8fafc';
      input.style.fontSize = '12.5px';
      input.style.fontWeight = '700';
      input.style.outline = 'none';
      input.style.width = '200px';
      
      let finished = false;
      const finish = async (save) => {
        if (finished) return;
        finished = true;
        if (input.parentNode && input.isConnected) {
          input.parentNode.removeChild(input);
        }
        newFolderBtn.classList.remove('hidden');
        if (save) {
          const folderName = input.value.trim();
          if (folderName) {
            await this.boardManager.createFolder(folderName, this.currentLibraryPath);
            this.renderLibraryModal();
          }
        }
      };
      
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(false);
        }
      });
      input.addEventListener('blur', () => finish(true));
      
      newFolderSection.appendChild(input);
      input.focus();
    });

    newFolderSection.appendChild(newFolderBtn);
    this.librarySessionList.appendChild(newFolderSection);
  }

  countFilesInFolder(node) {
    let count = node.files.length;
    node.folders.forEach(child => {
      count += this.countFilesInFolder(child);
    });
    return count;
  }

  inlineRename(labelEl, currentValue, onCommit) {
    if (labelEl.querySelector('input')) return;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'library-inline-rename-input';
    input.value = currentValue;

    const originalText = labelEl.textContent;
    labelEl.textContent = '';
    labelEl.appendChild(input);

    let finished = false;
    const finish = async (save) => {
      if (finished) return;
      finished = true;
      const nextVal = input.value.trim();
      if (save && nextVal && nextVal !== currentValue) {
        await onCommit(nextVal);
        this.renderLibraryModal();
      } else {
        // Check if labelEl is still in the document before modifying
        if (labelEl.isConnected) {
          labelEl.textContent = originalText;
        }
      }
    };

    input.addEventListener('click', (ev) => ev.stopPropagation());
    input.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') {
        ev.preventDefault();
        finish(true);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(true));

    input.focus();
    input.select();
  }

  showFolderContextMenu(folderNode, clientX, clientY) {
    const existing = document.querySelector('.library-context-menu');
    if (existing) existing.remove();

    const menu = document.createElement('div');
    menu.className = 'library-context-menu';
    menu.style.left = `${clientX}px`;
    menu.style.top = `${clientY}px`;

    const newFolderBtn = document.createElement('button');
    newFolderBtn.className = 'library-context-menu-item';
    newFolderBtn.innerHTML = `${this.getSvgIcon('newFolder')}<span>New Folder Here</span>`;
    newFolderBtn.addEventListener('click', () => {
      if (menu.querySelector('.library-new-folder-input')) return;
      newFolderBtn.classList.add('hidden');
      
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'library-new-folder-input';
      input.placeholder = 'Folder name...';
      input.style.width = '100%';
      input.style.padding = '8px 12px';
      input.style.borderRadius = '4px';
      input.style.border = '1px solid rgba(16, 185, 129, 0.5)';
      input.style.background = '#1e293b';
      input.style.color = '#f8fafc';
      input.style.fontSize = '12px';
      input.style.fontWeight = '700';
      input.style.outline = 'none';
      input.style.boxSizing = 'border-box';
      input.style.marginBottom = '4px';
      
      let finished = false;
      const finish = async (save) => {
        if (finished) return;
        finished = true;
        if (input.parentNode && input.isConnected) {
          input.parentNode.removeChild(input);
        }
        newFolderBtn.classList.remove('hidden');
        if (save) {
          const folderName = input.value.trim();
          if (folderName) {
            await this.boardManager.createFolder(folderName, folderNode.path);
            this.renderLibraryModal();
          }
        }
        menu.remove();
      };
      
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(false);
        }
      });
      input.addEventListener('blur', () => finish(true));
      
      menu.insertBefore(input, newFolderBtn);
      input.focus();
    });

    const renameBtn = document.createElement('button');
    renameBtn.className = 'library-context-menu-item';
    renameBtn.innerHTML = `${this.getSvgIcon('pen')}<span>Rename Folder</span>`;
    renameBtn.addEventListener('click', () => {
      const nameEl = document.querySelector(`.library-folder-card[title="Open folder: ${folderNode.path}"] .library-folder-card-name`);
      if (nameEl) this.inlineRename(nameEl, folderNode.name, async (nextName) => {
        await this.boardManager.renameFolderInDB(folderNode.path, nextName);
      });
      menu.remove();
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'library-context-menu-item danger';
    deleteBtn.innerHTML = `${this.getSvgIcon('delete')}<span>Delete Folder</span>`;
    deleteBtn.addEventListener('click', () => {
      // Replace menu with confirmation dialog
      menu.innerHTML = '';
      menu.style.minWidth = '280px';
      menu.style.padding = '12px';
      menu.style.textAlign = 'center';

      const iconWrap = document.createElement('div');
      iconWrap.innerHTML = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
      iconWrap.style.marginBottom = '12px';

      const title = document.createElement('div');
      title.textContent = 'Delete Folder';
      title.style.fontSize = '16px';
      title.style.fontWeight = '700';
      title.style.color = '#f8fafc';
      title.style.marginBottom = '6px';

      const msg = document.createElement('div');
      msg.textContent = `Delete "${folderNode.name}" and all its contents? This cannot be undone.`;
      msg.style.fontSize = '13px';
      msg.style.color = '#94a3b8';
      msg.style.marginBottom = '16px';
      msg.style.lineHeight = '1.4';

      const btnContainer = document.createElement('div');
      btnContainer.style.display = 'flex';
      btnContainer.style.gap = '8px';
      btnContainer.style.justifyContent = 'center';

      const noBtn = document.createElement('button');
      noBtn.className = 'library-context-menu-item';
      noBtn.style.flex = '1';
      noBtn.style.maxWidth = '100px';
      noBtn.style.padding = '10px 16px';
      noBtn.style.fontSize = '13px';
      noBtn.style.fontWeight = '600';
      noBtn.textContent = 'Cancel';
      noBtn.addEventListener('click', () => {
        menu.remove();
      });

      const yesBtn = document.createElement('button');
      yesBtn.className = 'library-context-menu-item danger';
      yesBtn.style.flex = '1';
      yesBtn.style.maxWidth = '100px';
      yesBtn.style.padding = '10px 16px';
      yesBtn.style.fontSize = '13px';
      yesBtn.style.fontWeight = '600';
      yesBtn.style.background = '#ef4444';
      yesBtn.style.borderColor = '#ef4444';
      yesBtn.textContent = 'Delete';
      yesBtn.addEventListener('click', async () => {
        await this.deleteFolderRecursive(folderNode.path);
        this.currentLibraryPath = this.getParentFolder(folderNode.path) || 'Root';
        this.renderLibraryModal();
        menu.remove();
      });

      btnContainer.append(noBtn, yesBtn);
      menu.append(iconWrap, title, msg, btnContainer);
    });

    menu.append(newFolderBtn, renameBtn, deleteBtn);
    document.body.appendChild(menu);

    const closeMenu = (e) => {
      if (!menu.contains(e.target)) {
        menu.remove();
        document.removeEventListener('click', closeMenu);
      }
    };
    setTimeout(() => document.addEventListener('click', closeMenu), 0);
  }

  async deleteFolderRecursive(folderPath) {
    const state = store.getState();
    const files = state.filesList || [];
    const toDelete = files.filter(f => {
      const fPath = f.courseFolder || 'Root';
      return fPath === folderPath || fPath.startsWith(folderPath + ' / ');
    });
    for (const file of toDelete) {
      await this.boardManager.deleteFileFromDB(file.id);
    }
    
    // Remove folder and its subfolders from foldersList
    const foldersList = state.foldersList || ['Root'];
    const updatedFolders = foldersList.filter(f => 
      f !== folderPath && !f.startsWith(folderPath + ' / ')
    );
    store.setState({ foldersList: updatedFolders }, 'library:updated');
    this.boardManager.writeLocalStorageFolders(updatedFolders);
  }

  navigateToFolder(targetPath) {
    const currentPath = this.currentLibraryPath;
    if (currentPath === targetPath) return;

    // Build history from target path (like browser URL bar)
    const targetParts = this.getFolderPath(targetPath);
    const newHistory = ['Root'];
    for (let i = 1; i < targetParts.length; i++) {
      newHistory.push(targetParts.slice(0, i + 1).join(' / '));
    }

    this.currentLibraryPath = targetPath;
    this.libraryNavHistory = newHistory;
    this.libraryNavIndex = newHistory.length - 1;

    this.renderLibraryModal();
  }

  async moveFileToFolder(fileId, targetFolderPath) {
    const all = await this.boardManager.refreshFilesList();
    const target = all.find(f => f.id === fileId);
    if (target) {
      target.courseFolder = targetFolderPath;
      target.updatedAt = Date.now();
      if (this.boardManager.db) {
        await this.boardManager.db.files.put(target);
      }
      this.boardManager.writeLocalStorageFiles(all);
      await this.boardManager.refreshFilesList();
      if (this.onToast) {
        this.onToast(`Moved file to "${targetFolderPath}"`);
      }
    }
  }

  getSvgIcon(name) {
    const icons = {
      pen: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>`,
      delete: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
      newFolder: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><path d="M12 5v14"/><path d="M5 12h14"/></svg>`,
    };
    return icons[name] || '';
  }

  bindEquationPadEvents() {
    if (!this.equationPadModal) return;

    if (this.closeEquationPadBtn) {
      this.closeEquationPadBtn.addEventListener('click', () => {
        this.toggleEquationPadModal(false);
      });
    }

    if (this.plotEquationBtn) {
      this.plotEquationBtn.addEventListener('click', () => {
        this.plotEquationOnActiveGraph();
      });
    }

    if (this.equationExprInput) {
      this.equationExprInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.plotEquationOnActiveGraph();
        }
      });
    }

    this.equationPadModal.querySelectorAll('[data-eq-preset]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const expr = chip.getAttribute('data-eq-preset');
        if (this.equationExprInput) {
          this.equationExprInput.value = expr;
        }
        this.plotEquationOnActiveGraph(expr);
      });
    });

    this.equationPadModal.querySelectorAll('[data-eq-key]').forEach((keyBtn) => {
      keyBtn.addEventListener('click', () => {
        if (!this.equationExprInput) return;
        const token = keyBtn.getAttribute('data-eq-key');
        const input = this.equationExprInput;
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? input.value.length;

        if (token === 'log_b') {
          const snippet = 'log_2(x)';
          input.value = input.value.slice(0, start) + snippet + input.value.slice(end);
          input.focus();
          // Select the base '2' so typing immediately replaces the base with any number!
          input.setSelectionRange(start + 4, start + 5);
          return;
        }

        input.value = input.value.slice(0, start) + token + input.value.slice(end);
        input.focus();
        const nextPos = start + token.length;
        input.setSelectionRange(nextPos, nextPos);
      });
    });

    this.equationPadModal.querySelectorAll('[data-eq-action]').forEach((actBtn) => {
      actBtn.addEventListener('click', () => {
        if (!this.equationExprInput) return;
        const action = actBtn.getAttribute('data-eq-action');
        if (action === 'clear') {
          this.equationExprInput.value = '';
          this.equationExprInput.focus();
        } else if (action === 'backspace') {
          const val = this.equationExprInput.value;
          this.equationExprInput.value = val.slice(0, -1);
          this.equationExprInput.focus();
        }
      });
    });

    if (this.clearAllEquationsBtn) {
      this.clearAllEquationsBtn.addEventListener('click', () => {
        const targetGraph = this.boardManager.getActiveOrLatestGraph();
        if (targetGraph && targetGraph.graphMeta) {
          rebuildCartesianGraph(this.boardManager.canvas, targetGraph, {
            equations: []
          });
          this.boardManager.canvas.requestRenderAll();
          historyManager.saveState('graph:equations-cleared');
          this.renderActiveEquationsList();
          if (this.onToast) this.onToast('Cleared plotted curves from graph');
        }
      });
    }
  }

  toggleEquationPadModal(forceOpen = null) {
    if (!this.equationPadModal) return;
    const nextOpen =
      typeof forceOpen === 'boolean'
        ? forceOpen
        : this.equationPadModal.classList.contains('hidden');
    store.setState({ equationPadOpen: nextOpen }, 'equation:pad');
    this.equationPadModal.classList.toggle('hidden', !nextOpen);
    if (nextOpen) {
      this.renderActiveEquationsList();
      if (this.equationExprInput) {
        this.equationExprInput.focus();
      }
    }
  }

  plotEquationOnActiveGraph(overrideExpr = null) {
    const rawExpr = (
      overrideExpr !== null ? overrideExpr : this.equationExprInput?.value || ''
    ).trim();
    if (!rawExpr) return;

    const parsed = parseAndCompileEquation(rawExpr);
    if (!parsed) {
      if (this.onToast) {
        this.onToast(`Invalid input "${rawExpr}". Try e.g. y = x^2 - 4, (2, 3), A = (-1, 4), x = 3, r = 2cos(θ)`);
      }
      return;
    }

    let targetGraph = this.boardManager.getActiveOrLatestGraph();
    if (!targetGraph) {
      targetGraph = this.boardManager.spawnDefaultCartesianGraph();
    }

    const curveColor = this.equationColorInput?.value || '#ef4444';
    const existingEquations = Array.isArray(targetGraph.graphMeta?.equations)
      ? [...targetGraph.graphMeta.equations]
      : [];

    existingEquations.push({
      id: `eq_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      expr: rawExpr,
      type: parsed.type,
      displayName: parsed.displayName,
      color: curveColor
    });

    const palette = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#a855f7', '#ec4899'];
    const nextColor = palette[existingEquations.length % palette.length];
    if (this.equationColorInput) {
      this.equationColorInput.value = nextColor;
    }

    rebuildCartesianGraph(this.boardManager.canvas, targetGraph, {
      equations: existingEquations
    });
    this.boardManager.canvas.requestRenderAll();
    historyManager.saveState(`graph:plotted-${rawExpr}`);
    this.boardManager.scheduleThumbnailUpdate();
    this.renderActiveEquationsList();

    if (this.onToast) {
      const typeLabel = parsed.type === 'point' ? 'Point' : 'Equation';
      this.onToast(`Plotted ${typeLabel} "${parsed.displayName}" on Cartesian Graph`);
    }
  }

  renderActiveEquationsList() {
    if (!this.equationActiveListEl) return;
    this.equationActiveListEl.innerHTML = '';

    const targetGraph = this.boardManager.getActiveOrLatestGraph();
    const equations = targetGraph?.graphMeta?.equations || [];

    if (equations.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.style.fontSize = '11px';
      emptyEl.style.color = '#94a3b8';
      emptyEl.textContent = 'No curves or points plotted yet. Enter an equation or (x,y) point above and click + Plot.';
      this.equationActiveListEl.appendChild(emptyEl);
      return;
    }

    equations.forEach((eq, idx) => {
      const row = document.createElement('div');
      row.className = 'equation-item-pill';

      const labelWrap = document.createElement('span');
      labelWrap.className = 'equation-item-label';
      labelWrap.style.color = eq.color || '#ef4444';

      const parsed = parseAndCompileEquation(eq.expr);
      const displayStr = eq.displayName || parsed?.displayName || eq.expr;
      const isPoint = eq.type === 'point' || parsed?.type === 'point';
      const typeBadge = isPoint ? '●' : 'ƒ';

      labelWrap.innerHTML = `<span class="equation-color-dot" style="background:${eq.color || '#ef4444'}"></span><span style="font-size:10px;opacity:0.75;margin-right:3px;">${typeBadge}</span><span>${displayStr}</span>`;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'page-mini-btn';
      delBtn.title = isPoint ? 'Remove Point' : 'Remove Curve';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => {
        const currentGraph = this.boardManager.getActiveOrLatestGraph();
        if (!currentGraph || !currentGraph.graphMeta) return;
        const nextEqs = currentGraph.graphMeta.equations.filter((_, i) => i !== idx);
        rebuildCartesianGraph(this.boardManager.canvas, currentGraph, {
          equations: nextEqs
        });
        this.boardManager.canvas.requestRenderAll();
        historyManager.saveState('graph:equation-removed');
        this.renderActiveEquationsList();
      });

      row.append(labelWrap, delBtn);
      this.equationActiveListEl.appendChild(row);
    });
  }

  bindDockEvents() {
    document.querySelectorAll('.dock-tool-btn[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const requestedTool = btn.getAttribute('data-tool');
        const state = store.getState();

        if (requestedTool === state.activeTool) {
          if (requestedTool === 'select') {
            const webEmbedFeature = window.__OMNIBOARD__?.features?.get('web-youtube-embeds');
            if (webEmbedFeature) {
              webEmbedFeature.selectBarDismissed = !webEmbedFeature.selectBarDismissed;
              webEmbedFeature.syncSelectModeBarVisibility();
            }
          } else {
            this.popoverDismissed = !this.popoverDismissed;
            this.syncToolbarUI();
          }
          return;
        }

        this.popoverDismissed = false;
        store.setState({ activeTool: requestedTool }, 'tool:changed');
        if (requestedTool === 'select') {
          const webEmbedFeature = window.__OMNIBOARD__?.features?.get('web-youtube-embeds');
          if (webEmbedFeature) {
            webEmbedFeature.selectBarDismissed = false;
            webEmbedFeature.syncSelectModeBarVisibility();
          }
        }
      });
    });

    document.querySelectorAll('.seg-pill-btn[data-brush]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const brush = btn.getAttribute('data-brush');
        this.popoverDismissed = false;
        store.setState({ penBrushType: brush, activeTool: 'pen' }, 'tool:changed');
      });
    });

    document.querySelectorAll('.eraser-mode-btn[data-eraser]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-eraser');
        this.popoverDismissed = false;
        store.setState({ eraserMode: mode, activeTool: 'eraser' }, 'tool:changed');
      });
    });

    document.querySelectorAll('.seg-pill-btn[data-arrow-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const arrowType = btn.getAttribute('data-arrow-type');
        this.popoverDismissed = false;
        store.setState(
          { arrowType, addCurvaturePointMode: false, activeTool: 'arrows' },
          'tool:changed'
        );
      });
    });

    const applyLineStyleToSelectedArrow = (patch) => {
      const active = this.boardManager.canvas.getActiveObject();
      if (active && isArrowObject(active) && active.shapeMeta) {
        rebuildArrowFromAnchors(this.boardManager.canvas, active, {
          ...active.shapeMeta,
          ...patch
        });
        this.boardManager.canvas.requestRenderAll();
        historyManager.saveState('line:style-updated');
      }
    };

    if (this.arrowStartSelect) {
      this.arrowStartSelect.addEventListener('change', (e) => {
        const arrowStartHeadStyle = e.target.value;
        store.setState({ arrowStartHeadStyle }, 'ink:config');
        applyLineStyleToSelectedArrow({ startHeadStyle: arrowStartHeadStyle });
        this.syncToolbarUI();
      });
    }

    if (this.arrowEndSelect) {
      this.arrowEndSelect.addEventListener('change', (e) => {
        const arrowEndHeadStyle = e.target.value;
        store.setState(
          { arrowEndHeadStyle, arrowHeadStyle: arrowEndHeadStyle },
          'ink:config'
        );
        applyLineStyleToSelectedArrow({ endHeadStyle: arrowEndHeadStyle });
        this.syncToolbarUI();
      });
    }

    document.querySelectorAll('.seg-pill-btn[data-line-dash]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lineDashMode = btn.getAttribute('data-line-dash');
        store.setState({ lineDashMode }, 'ink:config');
        applyLineStyleToSelectedArrow({ lineDashMode });
        this.syncToolbarUI();
      });
    });

    if (this.addCurvePointBtn) {
      this.addCurvePointBtn.addEventListener('click', () => {
        const nextMode = !store.getState().addCurvaturePointMode;
        store.setState({ addCurvaturePointMode: nextMode }, 'tool:changed');
        if (this.onToast) {
          this.onToast(
            nextMode
              ? 'Add Curvature Point ON: Hover over any drawn line & click to insert draggable curve nodes!'
              : 'Add Curvature Point OFF: Draw new lines'
          );
        }
        this.syncToolbarUI();
      });
    }

    if (this.continuousArrowBtn) {
      this.continuousArrowBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextCont = !store.getState().continuousArrowDraw;
        store.setState({ continuousArrowDraw: nextCont }, 'ink:config');
        this.syncToolbarUI();
        if (this.onToast) {
          this.onToast(
            nextCont
              ? 'Keep Drawing ON: Stay in Arrows/Lines tool to draw multiple lines & arrows in a row'
              : 'Select After Draw ON: Automatically switch to Select/Move tool after drawing a line/arrow'
          );
        }
      });
    }

    document.querySelectorAll('.seg-pill-btn[data-shape-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shapeCategory = btn.getAttribute('data-shape-cat');
        this.popoverDismissed = false;
        store.setState({ shapeCategory, activeTool: 'shapes' }, 'tool:changed');
      });
    });

    document.querySelectorAll('.eraser-mode-btn[data-shape-2d]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shape2DType = btn.getAttribute('data-shape-2d');
        this.popoverDismissed = false;
        store.setState(
          { shapeCategory: '2d', shape2DType, activeTool: 'shapes' },
          'tool:changed'
        );
      });
    });

    document.querySelectorAll('.eraser-mode-btn[data-shape-3d]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shape3DType = btn.getAttribute('data-shape-3d');
        this.popoverDismissed = false;
        store.setState(
          { shapeCategory: '3d', shape3DType, activeTool: 'shapes' },
          'tool:changed'
        );
      });
    });

    document.querySelectorAll('.seg-pill-btn[data-shape-fill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shapeFillMode = btn.getAttribute('data-shape-fill');
        store.setState({ shapeFillMode }, 'ink:config');
        this.syncToolbarUI();
      });
    });

    if (this.shapeFillColorInput) {
      this.shapeFillColorInput.addEventListener('input', (e) => {
        store.setState(
          { shapeFillMode: 'filled', shapeFillColor: e.target.value },
          'ink:config'
        );
        this.syncToolbarUI();
      });
    }

    if (this.continuousShapeBtn) {
      this.continuousShapeBtn.addEventListener('click', () => {
        const nextCont = !store.getState().continuousShapeDraw;
        store.setState({ continuousShapeDraw: nextCont }, 'ink:config');
        this.syncToolbarUI();
        if (this.onToast) {
          this.onToast(
            nextCont
              ? 'Keep Drawing ON: Stay in Shapes tool to draw multiple shapes in a row'
              : 'Select After Draw ON: Automatically switch to Select/Move after drawing a shape'
          );
        }
      });
    }

    if (this.finishPolygonBtn) {
      this.finishPolygonBtn.addEventListener('click', () => {
        this.boardManager.inkEngine.finishActivePolygon(false);
      });
    }

    if (this.spawnGraphBtn) {
      this.spawnGraphBtn.addEventListener('click', () => {
        this.boardManager.spawnDefaultCartesianGraph();
        this.dismissAllToolPopovers();
      });
    }

    if (this.graphGridToggleBtn) {
      this.graphGridToggleBtn.addEventListener('click', () => {
        const targetGraph = this.boardManager.getActiveOrLatestGraph();
        if (targetGraph && targetGraph.graphMeta) {
          const nextGrid = !targetGraph.graphMeta.showGrid;
          store.setState({ graphShowGrid: nextGrid }, 'ink:config');
          rebuildCartesianGraph(this.boardManager.canvas, targetGraph, {
            showGrid: nextGrid
          });
          this.boardManager.canvas.requestRenderAll();
          historyManager.saveState('graph:grid-toggled');
        } else {
          const nextGrid = !store.getState().graphShowGrid;
          store.setState({ graphShowGrid: nextGrid }, 'ink:config');
        }
        this.syncToolbarUI();
      });
    }

    document.querySelectorAll('.seg-pill-btn[data-axis-ext]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const branch = btn.getAttribute('data-axis-ext');
        let targetGraph = this.boardManager.getActiveOrLatestGraph();
        if (!targetGraph) {
          targetGraph = this.boardManager.spawnDefaultCartesianGraph();
        }
        if (targetGraph && targetGraph.graphMeta) {
          const meta = { ...targetGraph.graphMeta };
          if (branch === 'xMax') meta.xMax = Math.min(60, meta.xMax + 2);
          if (branch === 'xMin') meta.xMin = Math.max(-60, meta.xMin - 2);
          if (branch === 'yMax') meta.yMax = Math.min(60, meta.yMax + 2);
          if (branch === 'yMin') meta.yMin = Math.max(-60, meta.yMin - 2);
          rebuildCartesianGraph(this.boardManager.canvas, targetGraph, meta);
          this.boardManager.canvas.requestRenderAll();
          historyManager.saveState(`graph:ext-${branch}`);
        }
      });
    });

    if (this.resetGraphAxesBtn) {
      this.resetGraphAxesBtn.addEventListener('click', () => {
        const targetGraph = this.boardManager.getActiveOrLatestGraph();
        if (targetGraph && targetGraph.graphMeta) {
          rebuildCartesianGraph(this.boardManager.canvas, targetGraph, {
            xMin: -10,
            xMax: 10,
            yMin: -10,
            yMax: 10
          });
          this.boardManager.canvas.requestRenderAll();
          historyManager.saveState('graph:axes-reset');
        }
      });
    }

    if (this.openEquationPadBtn) {
      this.openEquationPadBtn.addEventListener('click', () => {
        const nextOpen = !store.getState().equationPadOpen;
        store.setState({ equationPadOpen: nextOpen }, 'equation:pad');
        if (typeof this.toggleEquationPadModal === 'function') {
          this.toggleEquationPadModal(nextOpen);
        }
      });
    }

    const rebuildSelectedTableWithPatch = (patch) => {
      const active = this.boardManager.canvas.getActiveObject();
      if (active && isTableObject(active) && active.tableMeta) {
        const nextMeta = { ...active.tableMeta, ...patch };
        const rebuilt = buildInteractiveTableGroup(nextMeta);
        rebuilt.set({
          left: active.left,
          top: active.top,
          scaleX: active.scaleX,
          scaleY: active.scaleY,
          omniId: active.omniId,
          omniLocked: active.omniLocked,
          infiniteCloner: active.infiniteCloner
        });
        const idx = this.boardManager.canvas.getObjects().indexOf(active);
        this.boardManager.canvas.remove(active);
        this.boardManager.canvas.insertAt(rebuilt, idx, false);
        this.boardManager.canvas.setActiveObject(rebuilt);
        this.boardManager.canvas.requestRenderAll();
        historyManager.saveState('table:style-modified');
      }
    };

    if (this.fontSizeSlider) {
      this.fontSizeSlider.addEventListener('input', (e) => {
        const sz = Number(e.target.value);
        if (this.fontSizeLabel) this.fontSizeLabel.textContent = `${sz}px`;
        const active = this.boardManager.canvas.getActiveObject();
        if (active && (active.type === 'i-text' || active.type === 'textbox')) {
          active.set('fontSize', sz);
          this.boardManager.canvas.requestRenderAll();
          historyManager.saveState('text:fontsize');
        } else if (active && isTableObject(active)) {
          rebuildSelectedTableWithPatch({ fontSize: sz });
        }
      });
    }

    if (this.textBoldBtn) {
      this.textBoldBtn.addEventListener('click', () => {
        const active = this.boardManager.canvas.getActiveObject();
        if (active && (active.type === 'i-text' || active.type === 'textbox')) {
          const nextWeight =
            active.fontWeight === 'bold' || active.fontWeight === '700' || active.fontWeight === 700
              ? 'normal'
              : 'bold';
          active.set('fontWeight', nextWeight);
          this.textBoldBtn.classList.toggle('active', nextWeight === 'bold');
          this.boardManager.canvas.requestRenderAll();
          historyManager.saveState('text:bold');
        } else if (active && isTableObject(active) && active.tableMeta) {
          const nextWeight = active.tableMeta.fontWeight === 'bold' ? 'normal' : 'bold';
          this.textBoldBtn.classList.toggle('active', nextWeight === 'bold');
          rebuildSelectedTableWithPatch({ fontWeight: nextWeight });
        }
      });
    }

    if (this.textItalicBtn) {
      this.textItalicBtn.addEventListener('click', () => {
        const active = this.boardManager.canvas.getActiveObject();
        if (active && (active.type === 'i-text' || active.type === 'textbox')) {
          const nextStyle = active.fontStyle === 'italic' ? 'normal' : 'italic';
          active.set('fontStyle', nextStyle);
          this.textItalicBtn.classList.toggle('active', nextStyle === 'italic');
          this.boardManager.canvas.requestRenderAll();
          historyManager.saveState('text:italic');
        } else if (active && isTableObject(active) && active.tableMeta) {
          const nextStyle = active.tableMeta.fontStyle === 'italic' ? 'normal' : 'italic';
          this.textItalicBtn.classList.toggle('active', nextStyle === 'italic');
          rebuildSelectedTableWithPatch({ fontStyle: nextStyle });
        }
      });
    }

    document.querySelectorAll('.seg-pill-btn[data-text-align]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const align = btn.getAttribute('data-text-align');
        document.querySelectorAll('.seg-pill-btn[data-text-align]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        const active = this.boardManager.canvas.getActiveObject();
        if (active && (active.type === 'i-text' || active.type === 'textbox')) {
          active.set('textAlign', align);
          this.boardManager.canvas.requestRenderAll();
          historyManager.saveState('text:align');
        } else if (active && isTableObject(active)) {
          rebuildSelectedTableWithPatch({ textAlign: align });
        }
      });
    });

    const modifyActiveTable = (fn) => {
      const active = this.boardManager.canvas.getActiveObject();
      if (active && isTableObject(active) && active.tableMeta) {
        const meta = { ...active.tableMeta };
        fn(meta);
        const rebuilt = buildInteractiveTableGroup(meta);
        rebuilt.set({
          left: active.left,
          top: active.top,
          omniId: active.omniId
        });
        const idx = this.boardManager.canvas.getObjects().indexOf(active);
        this.boardManager.canvas.remove(active);
        this.boardManager.canvas.insertAt(rebuilt, idx, false);
        this.boardManager.canvas.setActiveObject(rebuilt);
        this.boardManager.canvas.requestRenderAll();
        historyManager.saveState('table:modified');
      }
    };

    if (this.tableAddRowBtn) {
      this.tableAddRowBtn.addEventListener('click', () => {
        modifyActiveTable((m) => {
          m.rows += 1;
          m.cellsData = [...m.cellsData, ...Array(m.cols).fill('')];
        });
      });
    }
    if (this.tableDelRowBtn) {
      this.tableDelRowBtn.addEventListener('click', () => {
        modifyActiveTable((m) => {
          if (m.rows > 1) {
            m.rows -= 1;
            m.cellsData = m.cellsData.slice(0, m.rows * m.cols);
          }
        });
      });
    }
    if (this.tableAddColBtn) {
      this.tableAddColBtn.addEventListener('click', () => {
        modifyActiveTable((m) => {
          m.cols += 1;
          const nextData = [];
          for (let r = 0; r < m.rows; r += 1) {
            const oldRow = m.cellsData.slice(r * (m.cols - 1), (r + 1) * (m.cols - 1));
            nextData.push(...oldRow, '');
          }
          m.cellsData = nextData;
        });
      });
    }
    if (this.tableDelColBtn) {
      this.tableDelColBtn.addEventListener('click', () => {
        modifyActiveTable((m) => {
          if (m.cols > 1) {
            m.cols -= 1;
            const nextData = [];
            for (let r = 0; r < m.rows; r += 1) {
              const oldRow = m.cellsData.slice(r * (m.cols + 1), r * (m.cols + 1) + m.cols);
              nextData.push(...oldRow);
            }
            m.cellsData = nextData;
          }
        });
      });
    }

    if (this.magneticSnapBtn) {
      const isSnapOn = Boolean(store.getState().magneticSnapOn);
      this.magneticSnapBtn.classList.toggle('active', isSnapOn);
      this.magneticSnapBtn.innerHTML = `<span>${TOOLBAR_SVGS.magnet}</span><span>Snap: ${isSnapOn ? 'ON' : 'OFF'}</span>`;

      this.magneticSnapBtn.addEventListener('click', () => {
        const nextSnap = !Boolean(store.getState().magneticSnapOn);
        store.setState({ magneticSnapOn: nextSnap }, 'snap:toggled');
        this.magneticSnapBtn.classList.toggle('active', nextSnap);
        this.magneticSnapBtn.innerHTML = `<span>${TOOLBAR_SVGS.magnet}</span><span>Snap: ${nextSnap ? 'ON' : 'OFF'}</span>`;
        if (this.onToast) {
          this.onToast(nextSnap ? 'Magnetic Snapping & Smart Guides: ON' : 'Magnetic Snapping: OFF');
        }
      });
    }

    if (this.canvasLockBtn) {
      this.canvasLockBtn.addEventListener('click', () => {
        const nextLocked = !store.getState().viewportLocked;
        store.setState({ viewportLocked: nextLocked }, 'viewport:lock');
        this.canvasLockBtn.classList.toggle('active', nextLocked);
        this.canvasLockBtn.innerHTML = `<span>${nextLocked ? TOOLBAR_SVGS.lock : TOOLBAR_SVGS.unlock}</span><span>${nextLocked ? 'Canvas: Locked' : 'Canvas: Unlocked'}</span>`;
        if (this.onToast) {
          this.onToast(
            nextLocked
              ? 'Canvas View Locked (Panning & Zooming Disabled)'
              : 'Canvas View Unlocked (Panning & Zooming Enabled)'
          );
        }
      });
    }

    if (this.canvasFrameBtn) {
      this.canvasFrameBtn.addEventListener('click', () => {
        const nextShow = !store.getState().showCanvasFrame;
        store.setState({ showCanvasFrame: nextShow }, 'viewport:frame');
        this.canvasFrameBtn.classList.toggle('active', nextShow);
        this.canvasFrameBtn.innerHTML = `<span>${TOOLBAR_SVGS.rectShape}</span><span>Frame: ${nextShow ? 'ON' : 'OFF'}</span>`;
        if (this.onToast) {
          this.onToast(nextShow ? 'Canvas Reference Frame: ON' : 'Canvas Reference Frame: OFF');
        }
        this.boardManager.gridRenderer.render(this.boardManager.canvas.viewportTransform);
      });
    }

    if (this.fixedWidthToggleBtn) {
      this.fixedWidthToggleBtn.addEventListener('click', () => {
        const nextFixed = !store.getState().fixedStrokeWidth;
        store.setState({ fixedStrokeWidth: nextFixed }, 'ink:config');
        if (this.boardManager.canvas.getActiveObject()) {
          this.boardManager.toggleFixedStrokeWidthActive();
        } else if (this.onToast) {
          this.onToast(
            nextFixed
              ? 'Fixed Width ON: Arrow & shape stroke width stays constant when extended'
              : 'Scale Width ON: Arrow & shape stroke width scales thicker/thinner when extended'
          );
        }
        this.syncToolbarUI();
      });
    }

    this.customColorInput.addEventListener('input', (e) => {
      const picked = e.target.value;
      const tool = store.getState().activeTool;
      if (tool === 'highlighter') {
        store.setState({ highlighterColor: picked }, 'ink:config');
      } else if (tool === 'laser') {
        store.setState({ laserColor: picked }, 'ink:config');
      } else if (tool === 'arrows') {
        store.setState({ arrowColor: picked, arrowAutoContrast: false }, 'ink:config');
      } else if (tool === 'shapes') {
        store.setState({ shapeColor: picked, shapeAutoContrast: false }, 'ink:config');
      } else {
        store.setState({ penColor: picked, penAutoContrast: false }, 'ink:config');
      }
      if (this.applyColorToSelectedInk(picked, false, false)) {
        if (this._inkColorHistoryTimer) clearTimeout(this._inkColorHistoryTimer);
        this._inkColorHistoryTimer = setTimeout(() => {
          historyManager.saveState('ink:color');
          this._inkColorHistoryTimer = null;
        }, 350);
      }
      this.syncToolbarUI();
    });

    if (this.customColorBtn && this.customColorInput) {
      const triggerPicker = () => {
        this.customColorInput.click();
      };
      this.customColorBtn.addEventListener('click', triggerPicker);
      this.customColorBtn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
          e.preventDefault();
          triggerPicker();
        }
      }, { passive: false });
      this.customColorBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerPicker();
        }
      });
    }

    this.strokeWidthSlider.addEventListener('input', (e) => {
      this.setStrokeWidthValue(e.target.value);
    });

    if (this.strokeMinusBtn) {
      this.strokeMinusBtn.addEventListener('click', () => this.nudgeStrokeWidth(-1));
    }
    if (this.strokePlusBtn) {
      this.strokePlusBtn.addEventListener('click', () => this.nudgeStrokeWidth(1));
    }
    if (this.strokeDefaultBtn) {
      this.strokeDefaultBtn.addEventListener('click', () => this.saveCurrentStrokeAsDefault());
    }

    this.pressureToggleBtn.addEventListener('click', () => {
      const next = !store.getState().usePressure;
      store.setState({ usePressure: next }, 'ink:config');
      if (this.onToast) {
        this.onToast(`Hardware Stylus Pressure: ${next ? 'ON' : 'OFF'}`);
      }
    });

    if (this.penZoomScaleBtn) {
      this.penZoomScaleBtn.addEventListener('click', () => {
        const next = !store.getState().penZoomScaling;
        store.setState({ penZoomScaling: next }, 'ink:config');
        this.penZoomScaleBtn.classList.toggle('active', next);
        this.penZoomScaleBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${next ? TOOLBAR_SVGS.expand : TOOLBAR_SVGS.ruler}<span>${next ? 'Scale with Zoom' : 'Constant Size'}</span></span>`;
        if (this.onToast) {
          this.onToast(
            next
              ? 'Pen width scales proportionally with zoom'
              : 'Pen width stays constant on screen regardless of zoom'
          );
        }
      });
    }

    if (this.smartInkingBtn) {
      this.smartInkingBtn.addEventListener('click', () => {
        const next = !store.getState().smartAwarenessInking;
        store.setState({ smartAwarenessInking: next }, 'ink:config');
        this.smartInkingBtn.classList.toggle('active', next);
        if (this.smartInkingLabel) {
          this.smartInkingLabel.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${TOOLBAR_SVGS.brain}<span>Smart Inking: ${next ? 'ON' : 'OFF'}</span></span>`;
        }
        if (this.onToast) {
          this.onToast(
            next
              ? 'Smart Inking ON: Ink auto-contrasts on images & board'
              : 'Smart Inking OFF: Constant ink color everywhere'
          );
        }
      });
    }

    this.dockTestShapesBtn.addEventListener('click', () => {
      this.boardManager.spawnTestShapes();
    });

    this.undoBtn.addEventListener('click', () => {
      historyManager.undo(() => this.boardManager.scheduleThumbnailUpdate());
    });
    this.redoBtn.addEventListener('click', () => {
      historyManager.redo(() => this.boardManager.scheduleThumbnailUpdate());
    });

    this.zoomOutBtn.addEventListener('click', () => {
      this.boardManager.setZoomLevel(store.getState().zoom / 1.2);
    });
    this.zoomInBtn.addEventListener('click', () => {
      this.boardManager.setZoomLevel(store.getState().zoom * 1.2);
    });
    this.zoomResetBtn.addEventListener('click', () => {
      this.boardManager.setZoomLevel(1.0);
    });
    this.zoomFitBtn.addEventListener('click', () => {
      this.boardManager.fitReferenceFrame(true);
    });

    this.prevPageBtn.addEventListener('click', () => {
      const idx = store.getState().currentPageIndex;
      if (idx > 0) this.boardManager.switchToPage(idx - 1);
    });
    this.nextPageBtn.addEventListener('click', () => {
      const state = store.getState();
      if (state.currentPageIndex < state.pages.length - 1) {
        this.boardManager.switchToPage(state.currentPageIndex + 1);
      }
    });
    if (this.addPageBtn) {
      this.addPageBtn.addEventListener('click', () => {
        this.boardManager.addNewPage();
        if (this.onToast) this.onToast('Added new page');
      });
    }

    this.dockLockBtn.addEventListener('click', (e) => {
      if (e.shiftKey) {
        this.resetDockPosition();
        return;
      }
      const nextLocked = !store.getState().dockLocked;
      store.setState({ dockLocked: nextLocked }, 'dock:changed');
      if (this.onToast) {
        this.onToast(
          nextLocked
            ? 'Toolbar Locked'
            : 'Toolbar Unlocked — Drag via handle (Double-click lock to reset)'
        );
      }
    });

    this.dockLockBtn.addEventListener('dblclick', () => {
      this.resetDockPosition();
    });

    if (this.dockOrientationBtn) {
      this.dockOrientationBtn.addEventListener('click', () => {
        this.toggleDockOrientation();
      });
    }

    this.dockHideBtn.addEventListener('click', () => {
      store.setState({ dockHidden: true }, 'dock:changed');
    });

    this.showToolbarPill.addEventListener('click', () => {
      store.setState({ dockHidden: false }, 'dock:changed');
    });
  }

  toggleDockOrientation() {
    const nextOrient =
      store.getState().dockOrientation === 'horizontal' ? 'vertical' : 'horizontal';
    this.dockContainer.classList.remove('custom-pos');
    this.dockContainer.style.left = '';
    this.dockContainer.style.top = '';
    this.dockContainer.style.bottom = '';
    store.setState(
      { dockOrientation: nextOrient, dockX: null, dockY: null },
      'dock:changed'
    );
    if (this.onToast) {
      this.onToast(
        nextOrient === 'vertical'
          ? 'Switched Toolbar to Longitudinal (Portrait) Mode'
          : 'Switched Toolbar to Horizontal Mode'
      );
    }
  }

  bindDockDragEvents() {
    this.dockDragBtn.addEventListener('pointerdown', (e) => {
      if (store.getState().dockLocked) {
        if (this.onToast) {
          this.onToast('Toolbar is locked. Click lock icon to unlock dragging.');
        }
        return;
      }
      e.preventDefault();
      const rect = this.dockContainer.getBoundingClientRect();
      this.isDraggingDock = true;
      this.dockDragOffsetX = e.clientX - rect.left;
      this.dockDragOffsetY = e.clientY - rect.top;
      this.dockContainer.classList.add('custom-pos');
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isDraggingDock) return;
      const rect = this.dockContainer.getBoundingClientRect();
      const pad = 8;
      let nextX = e.clientX - this.dockDragOffsetX;
      let nextY = e.clientY - this.dockDragOffsetY;

      nextX = Math.max(pad, Math.min(window.innerWidth - rect.width - pad, nextX));
      nextY = Math.max(54, Math.min(window.innerHeight - rect.height - pad, nextY));

      this.dockContainer.style.left = `${nextX}px`;
      this.dockContainer.style.top = `${nextY}px`;
      this.dockContainer.style.bottom = 'auto';
      store.setState({ dockX: Math.round(nextX), dockY: Math.round(nextY) }, 'dock:moved');

      const tray = document.getElementById('omni-more-tools-tray');
      if (tray && !tray.classList.contains('hidden')) {
        window.dispatchEvent(new Event('resize'));
      }
    });

    window.addEventListener('pointerup', () => {
      this.isDraggingDock = false;
    });
  }

  resetDockPosition() {
    this.dockContainer.classList.remove('custom-pos');
    this.dockContainer.style.left = '';
    this.dockContainer.style.top = '';
    this.dockContainer.style.bottom = '';
    store.setState({ dockLocked: true, dockX: null, dockY: null }, 'dock:changed');
    if (this.onToast) {
      this.onToast('⌖ Toolbar snapped to default dock position & locked');
    }
  }

  cyclePenBrushType() {
    const state = store.getState();
    this.popoverDismissed = false;
    if (state.activeTool !== 'pen') {
      store.setState({ activeTool: 'pen' }, 'tool:changed');
      return;
    }
    const currentIdx = PEN_BRUSH_TYPES.indexOf(state.penBrushType);
    const nextBrush = PEN_BRUSH_TYPES[(currentIdx + 1) % PEN_BRUSH_TYPES.length];
    store.setState({ penBrushType: nextBrush, activeTool: 'pen' }, 'tool:changed');
    const meta = BRUSH_META[nextBrush];
    if (this.onToast && meta) {
      this.onToast(`${meta.icon} Switched Pen to ${meta.label}`);
    }
  }

  cycleEraserMode() {
    const state = store.getState();
    this.popoverDismissed = false;
    if (state.activeTool !== 'eraser') {
      store.setState({ activeTool: 'eraser' }, 'tool:changed');
      const curMeta = ERASER_META[state.eraserMode] || ERASER_META.stroke;
      if (this.onToast) {
        this.onToast(`${curMeta.icon} Eraser Active: ${curMeta.label} (Press E to cycle)`);
      }
      return;
    }
    const currentIdx = ERASER_MODES.indexOf(state.eraserMode || 'stroke');
    const nextMode = ERASER_MODES[(currentIdx + 1) % ERASER_MODES.length];
    store.setState({ eraserMode: nextMode, activeTool: 'eraser' }, 'tool:changed');
    const meta = ERASER_META[nextMode];
    const eraserLabelEl = document.querySelector('.dock-tool-btn[data-tool="eraser"] .tool-name');
    if (eraserLabelEl && meta) {
      eraserLabelEl.textContent = meta.shortLabel;
    }
    if (this.onToast && meta) {
      this.onToast(`${meta.icon} Switched Eraser to ${meta.label}`);
    }
  }

  cycleSelectMode() {
    const state = store.getState();
    const webEmbedFeature = window.__OMNIBOARD__?.features?.get('web-youtube-embeds');
    if (state.activeTool !== 'select') {
      store.setState({ activeTool: 'select' }, 'tool:changed');
      if (webEmbedFeature) {
        webEmbedFeature.selectBarDismissed = false;
        webEmbedFeature.syncSelectModeBarVisibility();
      }
      return;
    }
    if (webEmbedFeature && typeof webEmbedFeature.cycleSelectionSubMode === 'function') {
      webEmbedFeature.cycleSelectionSubMode();
    }
  }

  /**
   * True when the object is a freehand pen/highlighter stroke (or an ink group),
   * as opposed to a shape, arrow, graph, table, mindmap node or other composite object.
   */
  isInkStrokeObject(obj) {
    if (!obj) return false;
    const omni = String(obj.omniType || '');
    if (obj.shapeMeta || omni.startsWith('shape-') || omni.startsWith('test-')) return false;
    if (omni === 'ink' || omni === 'highlighter') return true;
    if (obj.type === 'path') {
      return Boolean(
        obj.centerlinePoints ||
        obj.baseStrokeColor ||
        obj.autoContrast !== undefined
      );
    }
    if (obj.type === 'group' && typeof obj.getObjects === 'function') {
      if (omni !== 'user-group' && omni !== 'ink') return false;
      return obj.getObjects().some((child) => this.isInkStrokeObject(child));
    }
    return false;
  }

  findFirstInkLeaf(obj) {
    if (!obj) return null;
    if (obj.type === 'group' && typeof obj.getObjects === 'function') {
      const children = obj.getObjects();
      for (let i = 0; i < children.length; i += 1) {
        const found = this.findFirstInkLeaf(children[i]);
        if (found) return found;
      }
      return null;
    }
    return this.isInkStrokeObject(obj) ? obj : null;
  }

  selectionHasInk(active) {
    if (!active) return false;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    return items.some((item) => this.isInkStrokeObject(item));
  }

  recolorInkObject(obj, color, isAuto, force = false) {
    if (!obj) return false;

    if (obj.type === 'group' && typeof obj.getObjects === 'function') {
      const omni = String(obj.omniType || '');
      if (omni !== 'ink' && omni !== 'user-group') return false;
      let groupChanged = false;
      obj.getObjects().forEach((child) => {
        if (this.recolorInkObject(child, color, isAuto, true)) groupChanged = true;
      });
      if (groupChanged) {
        obj.set({
          autoContrast: Boolean(isAuto),
          baseStrokeColor: isAuto ? '#1e293b' : color
        });
        obj.dirty = true;
      }
      return groupChanged;
    }

    if (!force && !this.isInkStrokeObject(obj)) return false;
    if (force && obj.type !== 'path' && obj.omniType !== 'ink' && obj.omniType !== 'highlighter') {
      return false;
    }

    const hasFill =
      typeof obj.fill === 'string' && obj.fill !== 'transparent' && obj.fill !== 'none';
    const updates = {
      autoContrast: Boolean(isAuto),
      baseStrokeColor: isAuto ? '#1e293b' : color,
      baseFillColor: isAuto ? '#1e293b' : color
    };
    if (obj.stroke || !hasFill) updates.stroke = color;
    if (hasFill) updates.fill = color;
    obj.set(updates);
    obj.dirty = true;
    return true;
  }

  applyColorToSelectedInk(rawColor, isAuto = false, saveHistory = true) {
    const canvas = this.boardManager?.canvas;
    if (!canvas) return false;
    const active = canvas.getActiveObject();
    if (!active) return false;
    const stateNow = store.getState();
    const color = isAuto
      ? resolveAutoContrastColor(stateNow.theme, stateNow.customBgColor)
      : rawColor;
    if (!color) return false;

    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    let changed = false;
    items.forEach((item) => {
      if (this.recolorInkObject(item, color, isAuto)) changed = true;
    });

    if (changed) {
      canvas.requestRenderAll();
      if (saveHistory) historyManager.saveState('ink:color');
    }
    return changed;
  }

  renderSwatches() {
    const state = store.getState();
    const tool = state.activeTool;

    let swatches = PEN_SWATCHES;
    if (tool === 'highlighter') {
      swatches = HIGHLIGHTER_SWATCHES;
    } else if (tool === 'laser') {
      swatches = LASER_SWATCHES;
    }

    let currentColor = state.penColor;
    let currentAutoContrast = state.penAutoContrast;
    if (tool === 'highlighter') {
      currentColor = state.highlighterColor;
    } else if (tool === 'laser') {
      currentColor = state.laserColor;
    } else if (tool === 'arrows') {
      currentColor = state.arrowColor;
      currentAutoContrast = state.arrowAutoContrast;
    } else if (tool === 'shapes') {
      currentColor = state.shapeColor;
      currentAutoContrast = state.shapeAutoContrast;
    }

    // When one or more ink strokes are selected, mirror the selection's color in the palette.
    const activeSel = this.boardManager.canvas.getActiveObject();
    const sampleInk = this.selectionHasInk(activeSel) ? this.findFirstInkLeaf(activeSel) : null;
    if (sampleInk) {
      const sampleColor =
        sampleInk.baseStrokeColor ||
        (typeof sampleInk.stroke === 'string' ? sampleInk.stroke : null) ||
        (typeof sampleInk.fill === 'string' ? sampleInk.fill : null) ||
        state.penColor;
      currentColor = sampleColor;
      currentAutoContrast = Boolean(sampleInk.autoContrast);
    }

    const isCustomColor = !currentAutoContrast && currentColor !== 'AUTO' &&
      !swatches.some(sw => !sw.autoContrast && sw.color.toLowerCase() === currentColor.toLowerCase());

    this.swatchListEl.innerHTML = '';
    swatches.forEach((sw) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ink-swatch';
      btn.title = sw.label;

      if (sw.autoContrast) {
        btn.classList.add('ink-swatch-autocontrast');
        btn.textContent = '◑';
      } else {
        btn.style.backgroundColor = sw.color;
      }

      let isActive = false;
      if (tool === 'highlighter') {
        isActive = state.highlighterColor.toLowerCase() === sw.color.toLowerCase();
      } else if (tool === 'laser') {
        isActive = state.laserColor.toLowerCase() === sw.color.toLowerCase();
      } else if (tool === 'arrows') {
        isActive = sw.autoContrast
          ? state.arrowAutoContrast
          : !state.arrowAutoContrast && state.arrowColor.toLowerCase() === sw.color.toLowerCase();
      } else if (tool === 'shapes') {
        isActive = sw.autoContrast
          ? state.shapeAutoContrast
          : !state.shapeAutoContrast && state.shapeColor.toLowerCase() === sw.color.toLowerCase();
      } else {
        isActive = sw.autoContrast
          ? currentAutoContrast
          : !currentAutoContrast && String(currentColor).toLowerCase() === sw.color.toLowerCase();
      }

      if (isActive) {
        btn.classList.add('active');
      }

      btn.addEventListener('click', () => {
        if (tool === 'highlighter') {
          store.setState({ highlighterColor: sw.color }, 'ink:config');
        } else if (tool === 'laser') {
          store.setState({ laserColor: sw.color }, 'ink:config');
        } else if (tool === 'arrows') {
          if (sw.autoContrast) {
            store.setState({ arrowColor: 'AUTO', arrowAutoContrast: true }, 'ink:config');
          } else {
            store.setState({ arrowColor: sw.color, arrowAutoContrast: false }, 'ink:config');
          }
        } else if (tool === 'shapes') {
          if (sw.autoContrast) {
            store.setState({ shapeColor: 'AUTO', shapeAutoContrast: true }, 'ink:config');
          } else {
            store.setState({ shapeColor: sw.color, shapeAutoContrast: false }, 'ink:config');
          }
        } else {
          if (sw.autoContrast) {
            store.setState({ penColor: 'AUTO', penAutoContrast: true }, 'ink:config');
          } else {
            store.setState({ penColor: sw.color, penAutoContrast: false }, 'ink:config');
          }
          const activeObj = this.boardManager.canvas.getActiveObject();
          const stateNow = store.getState();
          const resolvedCol = sw.autoContrast
            ? resolveAutoContrastColor(stateNow.theme, stateNow.customBgColor)
            : sw.color;
          if (this.applyColorToSelectedInk(sw.autoContrast ? null : sw.color, Boolean(sw.autoContrast))) {
            // Selected ink strokes were recolored from the palette.
          } else if (activeObj && (activeObj.type === 'i-text' || activeObj.type === 'textbox')) {
            activeObj.set({
              fill: resolvedCol,
              autoContrast: Boolean(sw.autoContrast),
              baseFillColor: sw.autoContrast ? '#1e293b' : sw.color
            });
            this.boardManager.canvas.requestRenderAll();
            historyManager.saveState('text:color');
          } else if (activeObj && isTableObject(activeObj) && activeObj.tableMeta) {
            const nextMeta = {
              ...activeObj.tableMeta,
              autoContrast: Boolean(sw.autoContrast),
              textColor: resolvedCol
            };
            const rebuilt = buildInteractiveTableGroup(nextMeta);
            rebuilt.set({
              left: activeObj.left,
              top: activeObj.top,
              scaleX: activeObj.scaleX,
              scaleY: activeObj.scaleY,
              omniId: activeObj.omniId
            });
            const idx = this.boardManager.canvas.getObjects().indexOf(activeObj);
            this.boardManager.canvas.remove(activeObj);
            this.boardManager.canvas.insertAt(rebuilt, idx, false);
            this.boardManager.canvas.setActiveObject(rebuilt);
            this.boardManager.canvas.requestRenderAll();
            historyManager.saveState('table:color');
          }
        }
        this.syncToolbarUI();
      });

      this.swatchListEl.appendChild(btn);
    });

    if (isCustomColor) {
      const customBtn = document.createElement('button');
      customBtn.type = 'button';
      customBtn.className = 'ink-swatch active';
      customBtn.title = `Custom: ${currentColor}`;
      customBtn.style.backgroundColor = currentColor;
      customBtn.style.borderColor = '#ffffff';
      customBtn.style.boxShadow = '0 0 0 2px var(--accent-blue)';
      customBtn.style.transform = 'scale(1.12)';
      this.swatchListEl.appendChild(customBtn);
    }
  }

  bindStoreListeners() {
    store.on('tool:changed', (state, prevState) => {
      if (state.isSpacePanning) return;
      if (prevState && state.activeTool !== prevState.activeTool) {
        // If switching to an active drawing/creation tool (via shortcut or dock), show its options popover;
        // if automatically returning to 'select' after spawning an object, keep popovers dismissed unless a Graph/Text/Table is selected.
        if (state.activeTool !== 'select' && state.activeTool !== 'pan') {
          this.popoverDismissed = false;
        } else {
          this.popoverDismissed = true;
        }
      }
      this.syncToolbarUI();
    });
    store.on('state:changed', () => {
      this.maybeApplyDefaultsForNewFile();
      this.syncToolbarUI();
    });
    store.on('autosave:status', (state) => {
      if (this.badgeAutosave) {
        this.badgeAutosave.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${TOOLBAR_SVGS.saveCheck}<span>${state.autosaveStatus}</span></span>`;
      }
      if (this.labelActiveFile) {
        this.labelActiveFile.textContent = `Files (${state.currentFileTitle})`;
      }
    });
    store.on('ink:pressure', (state) => {
      const pct = Math.max(8, Math.round((state.livePressure || 0) * 100));
      if (this.pressureMeterFill) {
        this.pressureMeterFill.style.width = `${pct}%`;
      }
    });
    store.on('history:stack', (info) => {
      this.undoBtn.disabled = !info.canUndo;
      this.redoBtn.disabled = !info.canRedo;
    });
    store.on('pages:updated', () => {
      this.renderPageDrawer();
    });
    store.on('page:switched', () => {
      this.dismissAllToolPopovers();
      this.renderPageDrawer();
    });
    store.on('polygon:vertices', (count) => {
      if (this.finishPolygonBtn) {
        this.finishPolygonBtn.classList.toggle('hidden', count < 2);
      }
    });
  }

  applyUiChromeTheme() {
    const state = store.getState();
    const preset = UI_CHROME_THEMES[state.uiTheme] || UI_CHROME_THEMES.charcoal;
    const bgBar = state.uiTheme === 'custom' ? state.uiChromeColor : preset.bgBar;
    const bgPanel =
      state.uiTheme === 'custom' ? `${state.uiChromeColor}f7` : preset.bgPanel;
    const bgPill = state.uiTheme === 'custom' ? state.uiChromeColor : preset.bgPill;
    const accent = state.uiAccentColor || preset.accent;

    const root = document.documentElement;
    root.style.setProperty('--bg-navy-bar', bgBar);
    root.style.setProperty('--bg-panel', bgPanel);
    root.style.setProperty('--bg-pill', bgPill);
    root.style.setProperty('--accent-blue', accent);
  }

  syncToolbarUI() {
    const state = store.getState();
    this.applyUiChromeTheme();

    if (this.themeSelect.value !== state.theme) {
      this.themeSelect.value = state.theme;
    }
    if (this.customBgColorInput) {
      this.customBgColorInput.classList.toggle('hidden', state.theme !== 'custom');
      if (this.customBgColorInput.value !== state.customBgColor) {
        this.customBgColorInput.value = state.customBgColor;
      }
    }
    if (this.uiThemeSelect && this.uiThemeSelect.value !== state.uiTheme) {
      this.uiThemeSelect.value = state.uiTheme;
    }
    if (this.uiAccentColorInput && this.uiAccentColorInput.value !== state.uiAccentColor) {
      this.uiAccentColorInput.value = state.uiAccentColor;
    }
    if (this.uiChromeColorInput) {
      this.uiChromeColorInput.classList.toggle('hidden', state.uiTheme !== 'custom');
      if (this.uiChromeColorInput.value !== state.uiChromeColor) {
        this.uiChromeColorInput.value = state.uiChromeColor;
      }
    }
    if (this.customColorInput) {
      const tool = state.activeTool;
      let currentColor = state.penColor;
      if (tool === 'highlighter') currentColor = state.highlighterColor;
      else if (tool === 'laser') currentColor = state.laserColor;
      else if (tool === 'arrows') currentColor = state.arrowColor;
      else if (tool === 'shapes') currentColor = state.shapeColor;
      const activeForColor = this.boardManager?.canvas?.getActiveObject();
      const sampleInk = this.selectionHasInk(activeForColor)
        ? this.findFirstInkLeaf(activeForColor)
        : null;
      if (sampleInk && sampleInk.baseStrokeColor) {
        currentColor = sampleInk.baseStrokeColor;
      }
      if (this.customColorInput.value !== currentColor) {
        this.customColorInput.value = currentColor;
      }
      if (this.customColorBtn) {
        this.customColorBtn.style.backgroundColor = currentColor;
      }
    }
    if (this.gridSelect.value !== state.grid) {
      this.gridSelect.value = state.grid;
    }
    if (this.gridSizeSelect.value !== String(state.gridSize)) {
      this.gridSizeSelect.value = String(state.gridSize);
    }
    if (
      this.gridThicknessSelect &&
      this.gridThicknessSelect.value !== String(state.gridThickness || 1.8)
    ) {
      this.gridThicknessSelect.value = String(state.gridThickness || 1.8);
    }

    if (this.labelActiveFile) {
      this.labelActiveFile.textContent = `Files (${state.currentFileTitle})`;
    }

    const pCur = state.currentPageIndex + 1;
    const pTot = state.pages.length;
    if (this.badgePageRatio) this.badgePageRatio.textContent = `${pCur} / ${pTot}`;
    if (this.sidebarPageCount) this.sidebarPageCount.textContent = String(pTot);
    if (this.dockPageLabel) this.dockPageLabel.textContent = `Page ${pCur} / ${pTot}`;
    this.prevPageBtn.disabled = state.currentPageIndex <= 0;
    this.nextPageBtn.disabled = state.currentPageIndex >= state.pages.length - 1;

    this.zoomResetBtn.textContent = `${Math.round((state.zoom || 1) * 100)}%`;

    const effectiveTool = state.isSpacePanning ? 'pan' : state.activeTool;
    document.querySelectorAll('.dock-tool-btn[data-tool]').forEach((btn) => {
      const t = btn.getAttribute('data-tool');
      btn.classList.toggle('active', t === effectiveTool);
    });

    const brushMeta = BRUSH_META[state.penBrushType] || BRUSH_META.ballpoint;
    if (this.dockPenIcon) this.dockPenIcon.innerHTML = brushMeta.icon;
    if (this.dockPenLabel) this.dockPenLabel.textContent = brushMeta.label;

    const tool = state.activeTool;
    const activeCanvasObj = this.boardManager.canvas.getActiveObject();
    const isGraphSelected = Boolean(activeCanvasObj && isGraphObject(activeCanvasObj));
    const isGraphMode = tool === 'graph' || (tool === 'select' && isGraphSelected);
    const isTextSelected = Boolean(
      activeCanvasObj && (activeCanvasObj.type === 'i-text' || activeCanvasObj.type === 'textbox')
    );
    const isTableSelected = Boolean(activeCanvasObj && isTableObject(activeCanvasObj));
    const isInkSelectedMode =
      tool === 'select' && Boolean(activeCanvasObj && this.selectionHasInk(activeCanvasObj));
    const isTextOrTableMode =
      tool === 'text' ||
      tool === 'table' ||
      (tool === 'select' && (isTextSelected || isTableSelected));

    const canHavePopover =
      tool === 'pen' ||
      tool === 'highlighter' ||
      tool === 'laser' ||
      tool === 'eraser' ||
      tool === 'arrows' ||
      tool === 'shapes' ||
      isGraphMode ||
      isTextOrTableMode ||
      isInkSelectedMode;

    // Respect `this.popoverDismissed` so the popover stays hidden once the user touches the board!
    const showPopover = canHavePopover && !this.popoverDismissed;

    this.toolOptionsBar.classList.toggle('hidden', !showPopover);

    if (showPopover) {
      const isPen = tool === 'pen';
      const isHighlighter = tool === 'highlighter';
      const isLaser = tool === 'laser';
      const isEraser = tool === 'eraser';
      const isArrows = tool === 'arrows';
      const isShapes = tool === 'shapes';

      if (isPen) {
        this.optionsModeBadge.innerHTML = `<span>${brushMeta.icon}</span><span>${brushMeta.label}</span>`;
      } else if (isHighlighter) {
        this.optionsModeBadge.innerHTML = `<span>${TOOLBAR_SVGS.highlighter}</span><span>Chisel Marker</span>`;
      } else if (isLaser) {
        this.optionsModeBadge.innerHTML = `<span>${TOOLBAR_SVGS.laser}</span><span>Laser Ink</span>`;
      } else if (isEraser) {
        this.optionsModeBadge.innerHTML = `<span>${TOOLBAR_SVGS.eraser}</span><span>Multi-Eraser</span>`;
      } else if (isArrows) {
        this.optionsModeBadge.innerHTML = `<span>${TOOLBAR_SVGS.arrows}</span><span>Lines &amp; Arrows</span>`;
      } else if (isShapes) {
        this.optionsModeBadge.innerHTML = `<span>${TOOLBAR_SVGS.shapes}</span><span>2D / 3D Shapes</span>`;
      } else if (isInkSelectedMode) {
        const inkCount =
          activeCanvasObj && activeCanvasObj.type === 'activeSelection'
            ? activeCanvasObj.getObjects().length
            : 1;
        this.optionsModeBadge.innerHTML = `<span>${TOOLBAR_SVGS.ballpoint}</span><span>${
          inkCount > 1 ? `${inkCount} Ink Strokes` : 'Ink Stroke'
        }</span>`;
      } else if (isGraphMode) {
        this.optionsModeBadge.innerHTML = `<span>${TOOLBAR_SVGS.graph}</span><span>Cartesian Axes</span>`;
      } else if (isTextOrTableMode) {
        this.optionsModeBadge.innerHTML =
          isTableSelected || tool === 'table'
            ? `<span>${TOOLBAR_SVGS.table}</span><span>Interactive Table</span>`
            : `<span>${TOOLBAR_SVGS.text}</span><span>Rich Text</span>`;
      }

      this.penBrushGroup.classList.toggle('hidden', !isPen);
      this.pressureToggleBtn.classList.toggle('hidden', !isPen);
      if (this.penZoomScaleBtn) {
        this.penZoomScaleBtn.classList.toggle('hidden', isInkSelectedMode);
      }
      if (this.smartInkingBtn) {
        this.smartInkingBtn.classList.toggle('hidden', isInkSelectedMode);
      }
      this.eraserModeGroup.classList.toggle('hidden', !isEraser);
      if (this.arrowsTypeGroup) {
        this.arrowsTypeGroup.classList.toggle('hidden', !isArrows);
      }
      this.shapeModeGroup.classList.toggle('hidden', !isShapes);
      if (this.graphModeGroup) {
        this.graphModeGroup.classList.toggle('hidden', !isGraphMode);
      }
      if (this.textTableBar) {
        this.textTableBar.classList.toggle('hidden', !isTextOrTableMode);
      }
      if (this.tableBuilderGroup) {
        this.tableBuilderGroup.classList.toggle('hidden', !(tool === 'table' || isTableSelected));
      }
      if (this.fixedWidthToggleBtn) {
        this.fixedWidthToggleBtn.classList.toggle('hidden', !(isArrows || isShapes));
      }
      if (this.sliderDivider) {
        this.sliderDivider.classList.toggle(
          'hidden',
          isGraphMode || isTextOrTableMode || isInkSelectedMode
        );
      }
      if (this.sliderSection) {
        this.sliderSection.classList.toggle(
          'hidden',
          isGraphMode || isTextOrTableMode || isInkSelectedMode
        );
      }

      if (isShapes && this.shapes2DPalette && this.shapes3DPalette) {
        const is3D = state.shapeCategory === '3d';
        this.shapes2DPalette.classList.toggle('hidden', is3D);
        this.shapes3DPalette.classList.toggle('hidden', !is3D);
      }

      this.swatchesDividerLeft.classList.toggle(
        'hidden',
        isEraser || isHighlighter || isLaser || isGraphMode
      );
      this.swatchesSection.classList.toggle('hidden', isEraser || isGraphMode);

      if (isTextOrTableMode && activeCanvasObj) {
        const curSize = isTableSelected
          ? activeCanvasObj.tableMeta?.fontSize || 15
          : activeCanvasObj.fontSize || 28;
        if (this.fontSizeSlider) this.fontSizeSlider.value = String(curSize);
        if (this.fontSizeLabel) this.fontSizeLabel.textContent = `${curSize}px`;
        if (this.textBoldBtn) {
          const isBold = isTableSelected
            ? activeCanvasObj.tableMeta?.fontWeight === 'bold'
            : activeCanvasObj.fontWeight === 'bold' || activeCanvasObj.fontWeight === 700;
          this.textBoldBtn.classList.toggle('active', Boolean(isBold));
        }
        if (this.textItalicBtn) {
          const isItalic = isTableSelected
            ? activeCanvasObj.tableMeta?.fontStyle === 'italic'
            : activeCanvasObj.fontStyle === 'italic';
          this.textItalicBtn.classList.toggle('active', Boolean(isItalic));
        }
        const curAlign = isTableSelected
          ? activeCanvasObj.tableMeta?.textAlign || 'left'
          : activeCanvasObj.textAlign || 'left';
        document.querySelectorAll('.seg-pill-btn[data-text-align]').forEach((b) => {
          b.classList.toggle('active', b.getAttribute('data-text-align') === curAlign);
        });
      }

      if (isGraphMode && this.graphGridToggleBtn) {
        const targetG = this.boardManager.getActiveOrLatestGraph();
        const gridOn = targetG?.graphMeta
          ? Boolean(targetG.graphMeta.showGrid)
          : Boolean(state.graphShowGrid);
        this.graphGridToggleBtn.classList.toggle('active', gridOn);
        this.graphGridToggleBtn.innerHTML = `${TOOLBAR_SVGS.table}<span>Graph Grid: ${gridOn ? 'ON' : 'OFF'}</span>`;
      }

      document.querySelectorAll('.seg-pill-btn[data-brush]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-brush') === state.penBrushType);
      });
      document.querySelectorAll('.eraser-mode-btn[data-eraser]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-eraser') === state.eraserMode);
      });
      document.querySelectorAll('.seg-pill-btn[data-arrow-type]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-arrow-type') === state.arrowType);
      });
      if (this.arrowStartSelect && this.arrowStartSelect.value !== state.arrowStartHeadStyle) {
        this.arrowStartSelect.value = state.arrowStartHeadStyle;
      }
      if (this.arrowEndSelect && this.arrowEndSelect.value !== state.arrowEndHeadStyle) {
        this.arrowEndSelect.value = state.arrowEndHeadStyle;
      }
      document.querySelectorAll('.seg-pill-btn[data-line-dash]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-line-dash') === state.lineDashMode);
      });
      if (this.addCurvePointBtn) {
        const isCurveOn = Boolean(state.addCurvaturePointMode);
        this.addCurvePointBtn.classList.toggle('active', isCurveOn);
        if (this.addCurvePointBtn.dataset.uiState !== String(isCurveOn)) {
          this.addCurvePointBtn.dataset.uiState = String(isCurveOn);
          this.addCurvePointBtn.innerHTML = `${TOOLBAR_SVGS.plusNode}<span>${
            isCurveOn ? 'Curve Point: ON' : 'Add Curve Point'
          }</span>`;
        }
      }
      if (this.continuousArrowBtn) {
        const isContArrow = Boolean(state.continuousArrowDraw);
        this.continuousArrowBtn.classList.toggle('active', isContArrow);
        if (this.continuousArrowBtn.dataset.uiState !== String(isContArrow)) {
          this.continuousArrowBtn.dataset.uiState = String(isContArrow);
          this.continuousArrowBtn.innerHTML = isContArrow
            ? `${TOOLBAR_SVGS.arrows}<span>Keep Drawing</span>`
            : `${TOOLBAR_SVGS.cursor}<span>Select After Draw</span>`;
        }
      }
      document.querySelectorAll('.seg-pill-btn[data-shape-cat]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-shape-cat') === state.shapeCategory);
      });
      document.querySelectorAll('.eraser-mode-btn[data-shape-2d]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-shape-2d') === state.shape2DType);
      });
      document.querySelectorAll('.eraser-mode-btn[data-shape-3d]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-shape-3d') === state.shape3DType);
      });
      document.querySelectorAll('.seg-pill-btn[data-shape-fill]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-shape-fill') === state.shapeFillMode);
      });
      if (this.shapeFillColorInput) {
        this.shapeFillColorInput.classList.toggle(
          'hidden',
          !(isShapes && state.shapeFillMode === 'filled')
        );
        if (this.shapeFillColorInput.value !== state.shapeFillColor) {
          this.shapeFillColorInput.value = state.shapeFillColor;
        }
      }
      if (this.continuousShapeBtn) {
        const isCont = Boolean(state.continuousShapeDraw);
        this.continuousShapeBtn.classList.toggle('active', isCont);
        if (this.continuousShapeBtn.dataset.uiState !== String(isCont)) {
          this.continuousShapeBtn.dataset.uiState = String(isCont);
          this.continuousShapeBtn.innerHTML = isCont
            ? `${TOOLBAR_SVGS.shapes}<span>Keep Drawing</span>`
            : `${TOOLBAR_SVGS.cursor}<span>Select After Draw</span>`;
        }
      }
      if (this.finishPolygonBtn) {
        const polyPts = this.boardManager.inkEngine?.polygonVertices?.length || 0;
        this.finishPolygonBtn.classList.toggle('hidden', !(isShapes && polyPts >= 2));
      }

      if (this.fixedWidthToggleBtn) {
        const isFixedW = Boolean(state.fixedStrokeWidth);
        this.fixedWidthToggleBtn.classList.toggle('active', isFixedW);
        if (this.fixedWidthToggleBtn.dataset.uiState !== String(isFixedW)) {
          this.fixedWidthToggleBtn.dataset.uiState = String(isFixedW);
          this.fixedWidthToggleBtn.innerHTML = isFixedW
            ? `${TOOLBAR_SVGS.lock}<span>Fixed Width</span>`
            : `${TOOLBAR_SVGS.ruler}<span>Scale Width</span>`;
        }
      }

      this.pressureToggleBtn.classList.toggle('active', state.usePressure);
      if (this.pressurePillLabel) {
        const isPressOn = Boolean(state.usePressure);
        if (this.pressurePillLabel.dataset.uiState !== String(isPressOn)) {
          this.pressurePillLabel.dataset.uiState = String(isPressOn);
          this.pressurePillLabel.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${TOOLBAR_SVGS.bolt}<span>Pressure: ${
            isPressOn ? 'ON' : 'OFF'
          }</span></span>`;
        }
      }
      if (this.penZoomScaleBtn) {
        const isZoomScale = Boolean(state.penZoomScaling);
        this.penZoomScaleBtn.classList.toggle('active', isZoomScale);
        if (this.penZoomScaleBtn.dataset.uiState !== String(isZoomScale)) {
          this.penZoomScaleBtn.dataset.uiState = String(isZoomScale);
          this.penZoomScaleBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${isZoomScale ? TOOLBAR_SVGS.expand : TOOLBAR_SVGS.ruler}<span>${isZoomScale ? 'Scale with Zoom' : 'Constant Size'}</span></span>`;
        }
      }
      if (this.smartInkingBtn) {
        const isSmart = Boolean(state.smartAwarenessInking);
        this.smartInkingBtn.classList.toggle('active', isSmart);
        if (this.smartInkingLabel && this.smartInkingLabel.dataset.uiState !== String(isSmart)) {
          this.smartInkingLabel.dataset.uiState = String(isSmart);
          this.smartInkingLabel.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${TOOLBAR_SVGS.brain}<span>Smart Inking: ${isSmart ? 'ON' : 'OFF'}</span></span>`;
        }
      }

      let widthVal = state.penWidth;
      let sliderTitle = 'Size';
      let previewColor = state.penAutoContrast
        ? resolveAutoContrastColor(state.theme, state.customBgColor)
        : state.penColor;

      if (isHighlighter) {
        widthVal = state.highlighterWidth;
        sliderTitle = 'Chisel Width';
        previewColor = state.highlighterColor;
        this.strokeWidthSlider.min = '8';
        this.strokeWidthSlider.max = '64';
      } else if (isLaser) {
        widthVal = state.laserWidth;
        sliderTitle = 'Beam Width';
        previewColor = state.laserColor;
        this.strokeWidthSlider.min = '2';
        this.strokeWidthSlider.max = '24';
      } else if (isEraser) {
        widthVal = state.eraserSize;
        sliderTitle = 'Eraser Size';
        previewColor = '#f87171';
        this.strokeWidthSlider.min = '8';
        this.strokeWidthSlider.max = '80';
      } else if (isArrows) {
        widthVal = state.arrowStrokeWidth;
        sliderTitle = 'Thickness';
        previewColor = state.arrowAutoContrast
          ? resolveAutoContrastColor(state.theme, state.customBgColor)
          : state.arrowColor;
        this.strokeWidthSlider.min = '2';
        this.strokeWidthSlider.max = '16';
      } else if (isShapes) {
        widthVal = state.shapeStrokeWidth;
        sliderTitle = 'Stroke';
        previewColor = state.shapeAutoContrast
          ? resolveAutoContrastColor(state.theme, state.customBgColor)
          : state.shapeColor;
        this.strokeWidthSlider.min = '2';
        this.strokeWidthSlider.max = '16';
      } else {
        this.strokeWidthSlider.min = '1';
        this.strokeWidthSlider.max = '48';
      }

      this.sliderTitleLabel.textContent = sliderTitle;
      this.strokeWidthSlider.value = String(widthVal);
      this.strokeWidthLabel.textContent = `${widthVal}px`;
      if (this.strokeDefaultBtn) {
        this.strokeDefaultBtn.classList.toggle('active', this.isCurrentStrokeMatchingDefault());
      }

      if (this.strokePreviewIndicator) {
        if (isHighlighter) {
          this.strokePreviewIndicator.style.width = '22px';
          this.strokePreviewIndicator.style.height = `${Math.min(22, Math.max(6, widthVal * 0.55))}px`;
          this.strokePreviewIndicator.style.borderRadius = '3px';
          this.strokePreviewIndicator.style.background = previewColor;
          this.strokePreviewIndicator.style.boxShadow = 'none';
        } else if (isLaser) {
          const d = Math.min(18, Math.max(5, widthVal));
          this.strokePreviewIndicator.style.width = `${d}px`;
          this.strokePreviewIndicator.style.height = `${d}px`;
          this.strokePreviewIndicator.style.borderRadius = '50%';
          this.strokePreviewIndicator.style.background = previewColor;
          this.strokePreviewIndicator.style.boxShadow = `0 0 8px ${previewColor}`;
        } else if (isEraser) {
          const d = Math.min(24, Math.max(8, widthVal * 0.55));
          this.strokePreviewIndicator.style.width = `${d}px`;
          this.strokePreviewIndicator.style.height = `${d}px`;
          this.strokePreviewIndicator.style.borderRadius = '50%';
          this.strokePreviewIndicator.style.background = '#f87171';
          this.strokePreviewIndicator.style.boxShadow = 'none';
        } else {
          const d = Math.min(22, Math.max(3, widthVal));
          this.strokePreviewIndicator.style.width = `${d}px`;
          this.strokePreviewIndicator.style.height = `${d}px`;
          this.strokePreviewIndicator.style.borderRadius = '50%';
          this.strokePreviewIndicator.style.background = previewColor;
          this.strokePreviewIndicator.style.boxShadow = 'none';
        }
      }

      if (!isEraser && !isGraphMode) {
        this.renderSwatches();
      }

      if (state.dockOrientation === 'vertical' && this.toolOptionsBar) {
        requestAnimationFrame(() => {
          const rect = this.toolOptionsBar.getBoundingClientRect();
          const winH = window.innerHeight;
          if (rect.bottom > winH - 14) {
            const diff = rect.bottom - (winH - 14);
            this.toolOptionsBar.style.transform = `translateY(calc(-50% - ${diff}px))`;
          } else if (rect.top < 54) {
            const diff = 54 - rect.top;
            this.toolOptionsBar.style.transform = `translateY(calc(-50% + ${diff}px))`;
          } else {
            this.toolOptionsBar.style.transform = 'translateY(-50%)';
          }
        });
      } else if (this.toolOptionsBar) {
        this.toolOptionsBar.style.transform = '';
      }
    }

    if (this.appBodyEl) {
      this.appBodyEl.classList.toggle('sidebar-right', state.sidebarPosition === 'right');
    }

    const isVert = state.dockOrientation === 'vertical';
    this.dockContainer.classList.toggle('dock-vertical', isVert);
    if (this.dockOrientationBtn) {
      this.dockOrientationBtn.innerHTML = TOOLBAR_SVGS.orient;
      this.dockOrientationBtn.classList.toggle('active', isVert);
    }

    this.dockLockBtn.innerHTML = state.dockLocked ? TOOLBAR_SVGS.lock : TOOLBAR_SVGS.unlock;
    this.dockLockBtn.classList.toggle('locked', state.dockLocked);
    this.dockDragBtn.classList.toggle('unlocked', !state.dockLocked);
    this.dockContainer.classList.toggle('hidden', state.dockHidden);
    this.showToolbarPill.classList.toggle('hidden', !state.dockHidden);

    this.undoBtn.disabled = !historyManager.canUndo();
    this.redoBtn.disabled = !historyManager.canRedo();

    this.scheduleOptionsBarFit();
  }

  /**
   * A wrapping flex row reports the width of ALL its children as its max-content
   * size, which is why the options card used to stay wide with big empty sides.
   * This measures the real packing of the visible controls and sets the card
   * width to the widest actually-used row.
   */
  fitToolOptionsBarWidth() {
    const bar = this.toolOptionsBar;
    const row = this.optionsRowTop;
    if (!bar || !row) return;
    if (bar.classList.contains('hidden')) return;
    if (this.dockContainer && this.dockContainer.classList.contains('dock-vertical')) {
      bar.style.width = '';
      return;
    }

    const rowStyle = getComputedStyle(row);
    const gap = parseFloat(rowStyle.columnGap) || parseFloat(rowStyle.gap) || 5;
    const barStyle = getComputedStyle(bar);
    const padX =
      (parseFloat(barStyle.paddingLeft) || 0) + (parseFloat(barStyle.paddingRight) || 0);
    const maxWidth = Math.min(window.innerWidth * 0.96, 1380);
    const available = Math.max(120, maxWidth - padX);

    const items = [...row.children].filter((el) => {
      if (el.classList.contains('hidden')) return false;
      if (getComputedStyle(el).display === 'none') return false;
      return el.getBoundingClientRect().width > 0;
    });

    let used = 0;
    let widest = 0;
    items.forEach((el) => {
      const w = el.getBoundingClientRect().width;
      if (used > 0 && used + gap + w > available) {
        widest = Math.max(widest, used);
        used = w;
      } else {
        used += (used > 0 ? gap : 0) + w;
      }
    });
    widest = Math.max(widest, used);
    if (widest <= 0) {
      bar.style.width = '';
      return;
    }
    // A few px of slack absorbs sub-pixel rounding, otherwise a row that fits by
    // 0.6px can still wrap and leave a short row centred inside a wide card.
    bar.style.width = `${Math.min(maxWidth, Math.ceil(widest + padX + 6))}px`;
  }

  scheduleOptionsBarFit() {
    // Measure synchronously: reading a rect forces layout, and relying on rAF
    // makes the card keep a stale width when the tab is throttled/occluded.
    this.fitToolOptionsBarWidth();
  }

  renderPageDrawer() {
    if (!this.pageListEl) return;
    const state = store.getState();
    this.pageListEl.innerHTML = '';

    state.pages.forEach((page, idx) => {
      const card = document.createElement('div');
      card.className = `page-card ${idx === state.currentPageIndex ? 'active' : ''}`;

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'page-thumb-wrap';
      const pageThemeObj = resolveBoardTheme(page.theme, page.customBgColor);
      thumbWrap.style.backgroundColor = pageThemeObj.background;
      thumbWrap.style.color = pageThemeObj.isDark ? '#94a3b8' : '#475569';
      if (page.thumbnail) {
        const img = document.createElement('img');
        img.src = page.thumbnail;
        img.alt = page.name || `Page ${idx + 1}`;
        img.className = 'page-thumb-img';
        thumbWrap.appendChild(img);
      } else {
        thumbWrap.textContent = page.name || `Page ${idx + 1}`;
      }

      const footer = document.createElement('div');
      footer.className = 'page-card-footer';

      const title = document.createElement('span');
      title.className = 'page-card-title';
      title.textContent = `${idx + 1}. ${page.name}`;

      const actions = document.createElement('div');
      actions.className = 'page-card-actions';

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'page-mini-btn';
      upBtn.title = 'Move Page Up';
      upBtn.textContent = '↑';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.boardManager.movePage(idx, -1);
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'page-mini-btn';
      downBtn.title = 'Move Page Down';
      downBtn.textContent = '↓';
      downBtn.disabled = idx === state.pages.length - 1;
      downBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.boardManager.movePage(idx, 1);
      });

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'page-mini-btn';
      dupBtn.title = 'Duplicate Page';
      dupBtn.textContent = '⧉';
      dupBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.boardManager.duplicatePage(idx);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'page-mini-btn';
      delBtn.title = 'Delete Page';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.boardManager.deletePage(idx);
      });

      actions.append(upBtn, downBtn, dupBtn, delBtn);
      footer.append(title, actions);
      card.append(thumbWrap, footer);

      card.addEventListener('click', () => {
        this.boardManager.switchToPage(idx);
      });

      this.pageListEl.appendChild(card);
    });

    const activeCard = this.pageListEl.querySelector('.page-card.active');
    if (activeCard && typeof activeCard.scrollIntoView === 'function') {
      activeCard.scrollIntoView({ block: 'nearest' });
    }
  }
}

export default ToolbarController;