/**
 * OmniBoard PWA — Elastic Board Manager, Interactive Arrow Anchor Controller & File Persistence Engine (js/canvas/board-manager.js)
 * Allowed imports: state.js, history.js, custom-objects.js, grid-renderer.js, ink-engine.js
 */
import { store, resolveAutoContrastColor, NEUTRAL_DARK_INK, NEUTRAL_LIGHT_INK } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  configureFabricDefaults,
  stampOmniMetadata,
  applyObjectInteractionState,
  applyThemeContrastToCanvas,
  cloneCanvasObject,
  seedDemoObjects,
  generateOmniId,
  isArrowObject,
  isGraphObject,
  isTableObject,
  isBoardImageObject,
  getGraphAxisEndpointsWorld,
  buildCartesianGraphGroup,
  buildInteractiveTableGroup,
  rebuildCartesianGraph,
  rebuildArrowFromAnchors,
  rebakeScaledShapeGroup
} from './custom-objects.js';
import { GridRenderer } from './grid-renderer.js';
import { InkEngine } from '../inking/ink-engine.js';

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 5.0;
export const ELASTIC_MARGIN_PX = 220;
export const ELASTIC_EXPAND_STEP_PX = 900;
export const HOLD_DURATION_MS = 400;
export const HOLD_MOVE_TOLERANCE_PX = 8;

const LOCAL_STORAGE_BACKUP_KEY = 'omniboard_files_backup_v3';

export class BoardManager {
  constructor({
    boardCanvasEl,
    gridCanvasEl,
    overlayCanvasEl,
    workspaceEl,
    onContextMenuRequest,
    onToast
  }) {
    this.boardCanvasEl = boardCanvasEl;
    this.gridCanvasEl = gridCanvasEl;
    this.overlayCanvasEl = overlayCanvasEl;
    this.overlayCtx = overlayCanvasEl.getContext('2d');
    this.workspaceEl = workspaceEl;
    this.onContextMenuRequest = onContextMenuRequest;
    this.onToast = onToast;

    configureFabricDefaults();

    this.gridRenderer = new GridRenderer(this.gridCanvasEl);

    const rect = this.workspaceEl.getBoundingClientRect();
    const initW = Math.max(400, rect.width || window.innerWidth - 196);
    const initH = Math.max(300, rect.height || window.innerHeight - 48);

    const { fabric } = window;
    this.canvas = new fabric.Canvas(this.boardCanvasEl, {
      width: initW,
      height: initH,
      selection: true,
      preserveObjectStacking: true,
      stopContextMenu: true,
      fireRightClick: true,
      fireMiddleClick: true,
      enableRetinaScaling: true,
      perPixelTargetFind: false,
      targetFindTolerance: 6
    });

    historyManager.attachCanvas(this.canvas);

    this.inkEngine = new InkEngine(this.canvas, this.overlayCanvasEl, (createdObj, reason) => {
      if (createdObj) {
        this.checkElasticBoundsForObject(createdObj);
      }
      this.updateSelectionTelemetry();
      historyManager.saveState(reason || 'ink:mutation');
      this.scheduleThumbnailUpdate();
    });

    this.isPanning = false;
    this.lastPanClientX = 0;
    this.lastPanClientY = 0;
    this.touchCache = new Map();
    this.lastPinchDist = null;

    this.holdTimer = null;
    this.holdStartPos = null;
    this.holdTarget = null;

    this.isSpawningCloner = false;
    this.clonerOrigin = null;
    this.thumbTimer = null;

    // Interactive Arrow Anchor dragging state ('tail' | 'head' | 'curve' | 'curvePoint:idx' | null)
    this.activeArrowAnchor = null;
    this.activeArrowObject = null;
    this.activeMagneticSnapPoint = null;
    this.arrowMoveStartLeft = null;
    this.arrowMoveStartTop = null;
    this.hoverLineCurveCandidate = null; // { arrowObj, x, y, insertIndex }

    // Section C: Interactive Cartesian Graph Axis Handle state ('xMax' | 'xMin' | 'yMax' | 'yMin')
    this.activeGraphAxisHandle = null;
    this.activeGraphObject = null;
    this.graphAxisWasDragged = false;
    this.graphMoveStartLeft = null;
    this.graphMoveStartTop = null;

    // Section D: Magnetic Alignment Snapping Smart Guides & Inline Table Cell Editor
    this.activeMagneticGuides = [];
    this.activeTableEditorEl = null;
    this.activeTableEditingTarget = null;
    this.activeTableEditingCell = null;

    // Guard flag to prevent thumbnail export from corrupting GridRenderer viewportTransform
    this.isExportingThumbnail = false;

    // Phase 4: Dexie.js IndexedDB + localStorage mirror
    this.db = null;

    this.handleWindowResize = this.resizeAllCanvases.bind(this);
    this.resizeAllCanvases();
    this.bindCanvasEvents();
    this.bindViewportEvents();
    this.bindStoreSubscriptions();
    this.bootstrapFilesStorage();
  }

  async bootstrapFilesStorage() {
    if (window.Dexie) {
      try {
        this.db = new window.Dexie('OmniBoardFilesDB');
        this.db.version(1).stores({
          files: 'id, title, courseFolder, updatedAt'
        });
      } catch (err) {
        console.warn('[OmniBoard Files] IndexedDB unavailable, using localStorage mirror:', err);
      }
    }

    const restored = await this.tryRestoreMostRecentFile();
    if (!restored) {
      this.canvas.setViewportTransform([1, 0, 0, 1, 47, 62]);
      this.syncViewportToStore();
      historyManager.recordInitialState(store.getCurrentPage().id);
      this.updateSelectionTelemetry();
      this.captureCurrentPageSnapshot(true);
      await this.persistFileDelta();
    }
  }

  readLocalStorageFiles() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_BACKUP_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  writeLocalStorageFiles(filesArray) {
    try {
      // When Dexie IndexedDB (this.db) is active, it stores 100% of the board data locally (up to GBs).
      // Never mirror payloads > 3.5 MB into the 5 MB localStorage bucket, and clear any old bloated backup key.
      const serialized = JSON.stringify(filesArray);
      if (this.db && serialized.length > 3500000) {
        localStorage.removeItem(LOCAL_STORAGE_BACKUP_KEY);
        return;
      }
      localStorage.setItem(LOCAL_STORAGE_BACKUP_KEY, serialized);
    } catch (_) {
      // IndexedDB is primary storage; ignore 5MB localStorage mirror limit
    }
  }

  writeLocalStorageFolders(foldersArray) {
    try {
      const serialized = JSON.stringify(foldersArray);
      localStorage.setItem(LOCAL_STORAGE_BACKUP_KEY + '_folders', serialized);
    } catch (_) {
    }
  }

  readLocalStorageFolders() {
    try {
      const data = localStorage.getItem(LOCAL_STORAGE_BACKUP_KEY + '_folders');
      return data ? JSON.parse(data) : ['Root'];
    } catch (_) {
      return ['Root'];
    }
  }

  async tryRestoreMostRecentFile() {
    try {
      let allFiles = [];
      if (this.db) {
        allFiles = await this.db.files.orderBy('updatedAt').reverse().toArray();
      }
      if (!allFiles || allFiles.length === 0) {
        allFiles = this.readLocalStorageFiles();
      }
      
      // Load folders from localStorage
      let foldersList = this.readLocalStorageFolders();
      store.setState({ foldersList }, 'library:updated');
      
      if (allFiles && allFiles.length > 0) {
        store.setState({ filesList: allFiles }, 'library:updated');
        const latest = allFiles[0];
        if (latest && Array.isArray(latest.pages) && latest.pages.length > 0) {
          await this.applyLoadedFileRecord(latest, false);
          return true;
        }
      }
    } catch (err) {
      console.warn('[OmniBoard Files] Auto-restore skipped:', err);
    }
    return false;
  }

  async persistFileDelta() {
    if (this.isEphemeralStudentSession) {
      store.setState(
        { autosaveStatus: 'Temp Session (Export PDF to Save)' },
        'autosave:status'
      );
      return;
    }
    const state = store.getState();
    if (state.isPageSwitching) return;
    const currentPage = store.getCurrentPage();
    store.setState({ autosaveStatus: 'Saving...' }, 'autosave:status');

    const record = {
      id: state.currentFileId,
      title: state.currentFileTitle,
      courseFolder: state.currentCourseFolder,
      theme: state.theme,
      customBgColor: state.customBgColor,
      grid: state.grid,
      gridSize: state.gridSize,
      currentPageIndex: state.currentPageIndex,
      pages: JSON.parse(JSON.stringify(state.pages)),
      updatedAt: Date.now()
    };

    try {
      if (this.db) {
        await this.db.files.put(record);
      }
    } catch (err) {
      console.warn('[OmniBoard Files] Dexie put warning:', err);
    }

    await this.refreshFilesList(record);

    store.setState(
      { autosaveStatus: 'Saved', lastSavedAt: record.updatedAt },
      'autosave:status'
    );
  }

  async refreshFilesList(upsertedRecord = null) {
    let all = [];
    try {
      if (this.db) {
        all = await this.db.files.orderBy('updatedAt').reverse().toArray();
      }
    } catch (_) {
      // Fallback to localStorage
    }
    if (!all || all.length === 0) {
      all = this.readLocalStorageFiles();
    }
    if (upsertedRecord) {
      const idx = all.findIndex((f) => f.id === upsertedRecord.id);
      if (idx >= 0) {
        all[idx] = upsertedRecord;
      } else {
        all.unshift(upsertedRecord);
      }
      all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
    this.writeLocalStorageFiles(all);
    store.setState({ filesList: all }, 'library:updated');
    
    // Build foldersList from files' courseFolder paths
    const foldersSet = new Set(['Root']);
    all.forEach(f => {
      const path = f.courseFolder || 'Root';
      foldersSet.add(path);
      // Add parent paths
      const parts = path.split(' / ');
      let current = '';
      for (let i = 0; i < parts.length; i++) {
        current = parts.slice(0, i + 1).join(' / ');
        foldersSet.add(current);
      }
    });
    const foldersList = Array.from(foldersSet);
    this.writeLocalStorageFolders(foldersList);
    store.setState({ foldersList }, 'library:updated');
    
    return all;
  }

  async applyLoadedFileRecord(rec, showToast = true) {
    if (!rec || !Array.isArray(rec.pages) || rec.pages.length === 0) return;

    const normalizedPages = rec.pages.map((p, idx) => {
      const rawTheme = p.theme || rec.theme || 'daylight';
      return {
        id: p.id || `page_${Date.now()}_${idx}`,
        name: p.name || `Page ${idx + 1}`,
        theme: rawTheme === 'sepia' ? 'pureblack' : rawTheme,
        customBgColor: p.customBgColor || rec.customBgColor || '#1e1b4b',
        grid: p.grid || rec.grid || 'square',
        gridSize: Number(p.gridSize || rec.gridSize || 50),
        fabricJSON:
          typeof p.fabricJSON === 'object' && p.fabricJSON !== null
            ? JSON.stringify(p.fabricJSON)
            : p.fabricJSON || null,
        thumbnail: p.thumbnail || null,
        worldBounds: p.worldBounds || { minX: -600, minY: -500, maxX: 2520, maxY: 1580 },
        viewportTransform: Array.isArray(p.viewportTransform)
          ? p.viewportTransform
          : [1, 0, 0, 1, 47, 62]
      };
    });

    const targetPageIdx = Math.max(
      0,
      Math.min(Number(rec.currentPageIndex) || 0, normalizedPages.length - 1)
    );

    store.setState(
      {
        currentFileId: rec.id || rec.fileId || rec.sessionId || `file_${Date.now()}`,
        currentFileTitle: rec.title || 'Untitled File',
        currentCourseFolder: rec.courseFolder || 'Root',
        pages: normalizedPages,
        currentPageIndex: targetPageIdx
      },
      'pages:updated'
    );

    this.switchToPage(targetPageIdx, true);
    if (showToast && this.onToast) {
      this.onToast(`Opened File: ${store.getState().currentFileTitle}`);
    }
  }

  async loadFileFromDB(fileId) {
    const all = await this.refreshFilesList();
    const match = all.find((f) => f.id === fileId);
    if (match) {
      await this.applyLoadedFileRecord(match, true);
    }
  }

  async createNewFile(title, courseFolder) {
    this.captureCurrentPageSnapshot();
    await this.persistFileDelta();

    const firstPage = store.createPageDescriptor(1);
    const newId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanTitle =
      title ||
      `Board File ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    store.setState(
      {
        currentFileId: newId,
        currentFileTitle: cleanTitle,
        currentCourseFolder: courseFolder || 'Root',
        pages: [firstPage],
        currentPageIndex: 0
      },
      'pages:updated'
    );

    this.switchToPage(0, true);
    await this.persistFileDelta();
    if (this.onToast) {
      this.onToast(`Created New File: ${cleanTitle}`);
    }
  }

async createFolder(folderName, parentFolder) {
    const newFolderPath = parentFolder
      ? `${parentFolder} / ${folderName}`
      : folderName;
    
    // Add folder to foldersList in state
    const state = store.getState();
    const foldersList = state.foldersList || ['Root'];
    if (!foldersList.includes(newFolderPath)) {
      foldersList.push(newFolderPath);
      store.setState({ foldersList }, 'library:updated');
    }
    
    // Persist folders to localStorage
    this.writeLocalStorageFolders(foldersList);
    
    // Also ensure parent folders exist in the list
    const parentParts = newFolderPath.split(' / ');
    let currentPath = '';
    for (let i = 0; i < parentParts.length; i++) {
      currentPath = parentParts.slice(0, i + 1).join(' / ');
      if (!foldersList.includes(currentPath)) {
        foldersList.push(currentPath);
      }
    }
    this.writeLocalStorageFolders(foldersList);
    
    if (this.onToast) {
      this.onToast(`Created Folder: ${newFolderPath}`);
    }
    return newFolderPath;
  }

  async deleteFileFromDB(fileId) {
    let all = await this.refreshFilesList();
    if (all.length <= 1) {
      this.clearCurrentPage();
      if (this.onToast) this.onToast('Cleared current file');
      return;
    }
    try {
      if (this.db) {
        await this.db.files.delete(fileId);
      }
    } catch (_) {
      // Ignore
    }
    all = all.filter((f) => f.id !== fileId);
    this.writeLocalStorageFiles(all);
    store.setState({ filesList: all }, 'library:updated');

    if (store.getState().currentFileId === fileId && all.length > 0) {
      await this.applyLoadedFileRecord(all[0], true);
    }
  }

  async renameFileInDB(fileId, newTitle) {
    const cleanTitle = String(newTitle || '').trim();
    if (!fileId || !cleanTitle) return false;

    const all = await this.refreshFilesList();
    const target = all.find((f) => f.id === fileId);
    if (!target) return false;

    target.title = cleanTitle;
    target.updatedAt = Date.now();

    try {
      if (this.db) {
        await this.db.files.put(target);
      }
    } catch (_) {
      // Ignore Dexie error
    }

    this.writeLocalStorageFiles(all);

    const state = store.getState();
    if (state.currentFileId === fileId) {
      store.setState(
        { currentFileTitle: cleanTitle, filesList: all },
        'autosave:status'
      );
    } else {
      store.setState({ filesList: all }, 'library:updated');
    }

    if (this.onToast) {
      this.onToast(`Renamed file to "${cleanTitle}"`);
    }
    return true;
  }

  async renameFolderInDB(oldFolderName, newFolderName) {
    const cleanOld = String(oldFolderName || '').trim() || 'Root';
    const cleanNew = String(newFolderName || '').trim();
    if (!cleanNew || cleanNew === cleanOld) return false;

    const all = await this.refreshFilesList();
    const updatedRecords = [];

    all.forEach((fileRec) => {
      const folder = (fileRec.courseFolder || 'Root').trim();
      if (folder === cleanOld) {
        fileRec.courseFolder = cleanNew;
        updatedRecords.push(fileRec);
      }
    });

    if (this.db && updatedRecords.length > 0) {
      try {
        await Promise.all(updatedRecords.map((rec) => this.db.files.put(rec)));
      } catch (_) {
        // Ignore Dexie error
      }
    }

    this.writeLocalStorageFiles(all);

    const state = store.getState();
    const patch = { filesList: all };
    if ((state.currentCourseFolder || 'Root').trim() === cleanOld) {
      patch.currentCourseFolder = cleanNew;
    }
    
    // Update foldersList
    const foldersList = state.foldersList || ['Root'];
    const updatedFolders = foldersList.map(f => {
      if (f === cleanOld) return cleanNew;
      if (f.startsWith(cleanOld + ' / ')) return cleanNew + f.slice(cleanOld.length);
      return f;
    });
    // Deduplicate
    const uniqueFolders = Array.from(new Set(updatedFolders));
    this.writeLocalStorageFolders(uniqueFolders);
    patch.foldersList = uniqueFolders;
    
    store.setState(patch, 'library:updated');

    if (this.onToast) {
      this.onToast(`Renamed folder "${cleanOld}" to "${cleanNew}"`);
    }
    return true;
  }

  exportCurrentFileJSON() {
    const currentPage = store.getCurrentPage();
    if (currentPage) {
      currentPage.fabricJSON = historyManager.serializeCleanCanvas();
      currentPage.worldBounds = { ...store.getState().worldBounds };
      currentPage.viewportTransform = [...(this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62])];
    }

    const state = store.getState();
    const payload = {
      app: 'OmniBoard PWA',
      version: '3.2',
      fileId: state.currentFileId,
      title: state.currentFileTitle,
      courseFolder: state.currentCourseFolder,
      theme: state.theme,
      customBgColor: state.customBgColor,
      grid: state.grid,
      gridSize: state.gridSize,
      currentPageIndex: state.currentPageIndex,
      exportedAt: new Date().toISOString(),
      pages: state.pages.map((p) => ({
        ...p,
        fabricJSON:
          typeof p.fabricJSON === 'string' ? JSON.parse(p.fabricJSON) : p.fabricJSON
      }))
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.currentFileTitle.replace(/[^a-z0-9_-]+/gi, '_')}.omniboard.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    if (this.onToast) this.onToast('⬇ Exported .omniboard.json file');
  }

  importFileJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsed = JSON.parse(String(e.target.result));
        let pagesToLoad = parsed.pages;

        if (!Array.isArray(pagesToLoad) && Array.isArray(parsed.objects)) {
          pagesToLoad = [
            {
              id: `page_${Date.now()}_1`,
              name: 'Page 1',
              theme: parsed.theme === 'sepia' ? 'pureblack' : parsed.theme || 'daylight',
              customBgColor: '#1e1b4b',
              grid: parsed.grid || 'square',
              gridSize: 50,
              fabricJSON: JSON.stringify(parsed),
              worldBounds: { minX: -600, minY: -500, maxX: 2520, maxY: 1580 },
              viewportTransform: [1, 0, 0, 1, 47, 62]
            }
          ];
        }

        if (!Array.isArray(pagesToLoad) || pagesToLoad.length === 0) {
          throw new Error('JSON file does not contain valid OmniBoard pages.');
        }

        const record = {
          id: parsed.fileId || parsed.sessionId || `file_${Date.now()}`,
          title: parsed.title || file.name.replace(/\.omniboard\.json$|\.json$/i, ''),
          courseFolder: parsed.courseFolder || 'Imported Files',
          theme:
            parsed.theme === 'sepia'
              ? 'pureblack'
              : parsed.theme || pagesToLoad[0].theme || 'daylight',
          customBgColor: parsed.customBgColor || '#1e1b4b',
          grid: parsed.grid || pagesToLoad[0].grid || 'square',
          gridSize: Number(parsed.gridSize || pagesToLoad[0].gridSize || 50),
          currentPageIndex: Number(parsed.currentPageIndex) || 0,
          pages: pagesToLoad,
          updatedAt: Date.now()
        };

        await this.applyLoadedFileRecord(record, false);
        await this.persistFileDelta();
        if (this.onToast) {
          this.onToast(`Imported File: ${record.title} (${pagesToLoad.length} page(s))`);
        }
      } catch (err) {
        if (this.onToast) this.onToast(`Import failed: ${err.message}`);
      }
    };
    reader.readAsText(file);
  }

  resizeAllCanvases() {
    const rect = this.workspaceEl.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(200, Math.floor(rect.height || window.innerHeight - 48));
    const isMobileScreen =
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
      window.innerWidth <= 1024 ||
      Number(navigator.maxTouchPoints) > 0;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobileScreen ? 1.5 : 2.0);
    if (window.fabric) {
      window.fabric.devicePixelRatio = dpr;
    }

    this.canvas.setDimensions({ width: w, height: h });
    this.gridRenderer.resize(w, h);

    this.overlayCanvasEl.width = Math.floor(w * dpr);
    this.overlayCanvasEl.height = Math.floor(h * dpr);
    this.overlayCanvasEl.style.width = `${w}px`;
    this.overlayCanvasEl.style.height = `${h}px`;
    this.overlayDpr = dpr;

    this.canvas.requestRenderAll();
  }

  bindStoreSubscriptions() {
    store.on('theme:changed', (state) => {
      document.body.className = `theme-${state.theme}`;
      if (state.theme === 'custom') {
        document.documentElement.style.setProperty('--bg-board', state.customBgColor);
      } else {
        document.documentElement.style.removeProperty('--bg-board');
      }
      const currentPage = store.getCurrentPage();
      if (currentPage) {
        currentPage.theme = state.theme;
        currentPage.customBgColor = state.customBgColor;
      }
      applyThemeContrastToCanvas(this.canvas, state.theme);
      this.gridRenderer.render(this.canvas.viewportTransform);
      this.scheduleThumbnailUpdate();
    });

    store.on('grid:changed', (state) => {
      const currentPage = store.getCurrentPage();
      if (currentPage) {
        currentPage.grid = state.grid;
        currentPage.gridSize = state.gridSize;
        currentPage.gridThickness = state.gridThickness;
      }
      this.gridRenderer.render(this.canvas.viewportTransform);
      this.scheduleThumbnailUpdate();
    });

    store.on('tool:changed', (state) => {
      this.applyActiveToolMode(state.activeTool, state.isSpacePanning);
    });

    store.on('drawer:toggled', () => {
      this.resizeAllCanvases();
      setTimeout(() => this.resizeAllCanvases(), 50);
      setTimeout(() => this.resizeAllCanvases(), 260);
    });
  }

  /**
   * Inline Table Cell Editor (Fixes BUG-01: openTableCellEditor & closeTableCellEditor)
   */
  openTableCellEditor(tableObj, row, col) {
    this.closeTableCellEditor(true);
    if (!tableObj || !isTableObject(tableObj) || !tableObj.tableMeta || tableObj.omniLocked) {
      return;
    }

    const meta = tableObj.tableMeta;
    const totalCols = Math.max(1, meta.cols || 3);
    const totalRows = Math.max(1, meta.rows || 3);
    const safeRow = Math.max(0, Math.min(totalRows - 1, row));
    const safeCol = Math.max(0, Math.min(totalCols - 1, col));
    const cellIdx = safeRow * totalCols + safeCol;

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const scaleX = tableObj.scaleX || 1;
    const scaleY = tableObj.scaleY || 1;

    const cellWorldLeft = (tableObj.left || 0) + safeCol * meta.cellWidth * scaleX;
    const cellWorldTop = (tableObj.top || 0) + safeRow * meta.cellHeight * scaleY;
    const cellScreenLeft = cellWorldLeft * zoom + vpt[4];
    const cellScreenTop = cellWorldTop * zoom + vpt[5];
    const cellScreenW = meta.cellWidth * scaleX * zoom;
    const cellScreenH = meta.cellHeight * scaleY * zoom;

    const state = store.getState();
    const contrastColor = resolveAutoContrastColor(state.theme, state.customBgColor);

    const inputEl = document.createElement('input');
    inputEl.type = 'text';
    inputEl.className = 'omni-table-cell-input';
    inputEl.value =
      Array.isArray(meta.cellsData) && typeof meta.cellsData[cellIdx] === 'string'
        ? meta.cellsData[cellIdx]
        : '';

    Object.assign(inputEl.style, {
      position: 'absolute',
      left: `${Math.round(cellScreenLeft)}px`,
      top: `${Math.round(cellScreenTop)}px`,
      width: `${Math.max(40, Math.round(cellScreenW))}px`,
      height: `${Math.max(24, Math.round(cellScreenH))}px`,
      fontSize: `${Math.max(11, Math.round((meta.fontSize || 15) * zoom))}px`,
      fontFamily: meta.fontFamily || 'Inter, sans-serif',
      fontWeight: meta.fontWeight || (safeRow === 0 ? '600' : 'normal'),
      fontStyle: meta.fontStyle || 'normal',
      textAlign: meta.textAlign || 'left',
      color: meta.autoContrast ? contrastColor : meta.textColor || contrastColor,
      background: 'rgba(15, 23, 42, 0.85)',
      border: '2px solid #38bdf8',
      borderRadius: '4px',
      zIndex: '850',
      boxSizing: 'border-box',
      padding: '2px 8px'
    });

    this.activeTableEditorEl = inputEl;
    this.activeTableEditingTarget = tableObj;
    this.activeTableEditingCell = { row: safeRow, col: safeCol, index: cellIdx };

    inputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        this.closeTableCellEditor(true);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const nextIdx = e.shiftKey
          ? Math.max(0, cellIdx - 1)
          : (cellIdx + 1) % (totalRows * totalCols);
        const nextR = Math.floor(nextIdx / totalCols);
        const nextC = nextIdx % totalCols;
        const updatedTable = this.closeTableCellEditor(true) || tableObj;
        this.openTableCellEditor(updatedTable, nextR, nextC);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.closeTableCellEditor(false);
      }
    });

    inputEl.addEventListener('blur', () => {
      this.closeTableCellEditor(true);
    });

    this.workspaceEl.appendChild(inputEl);
    setTimeout(() => {
      inputEl.focus();
      inputEl.select();
    }, 10);
  }

  closeTableCellEditor(commit = true) {
    if (!this.activeTableEditorEl) return null;

    const inputEl = this.activeTableEditorEl;
    const targetTable = this.activeTableEditingTarget;
    const cellInfo = this.activeTableEditingCell;

    this.activeTableEditorEl = null;
    this.activeTableEditingTarget = null;
    this.activeTableEditingCell = null;

    const newValue = inputEl.value;
    if (inputEl.parentNode) {
      inputEl.parentNode.removeChild(inputEl);
    }

    if (
      commit &&
      targetTable &&
      targetTable.tableMeta &&
      cellInfo &&
      this.canvas.getObjects().includes(targetTable)
    ) {
      const meta = { ...targetTable.tableMeta };
      const totalCells = meta.rows * meta.cols;
      const cellsData = Array.from({ length: totalCells }, (_, i) =>
        Array.isArray(meta.cellsData) && typeof meta.cellsData[i] === 'string'
          ? meta.cellsData[i]
          : ''
      );
      if (cellsData[cellInfo.index] !== newValue) {
        cellsData[cellInfo.index] = newValue;
        meta.cellsData = cellsData;
        const rebuilt = buildInteractiveTableGroup(meta);
        rebuilt.set({
          left: targetTable.left,
          top: targetTable.top,
          scaleX: targetTable.scaleX,
          scaleY: targetTable.scaleY,
          omniId: targetTable.omniId,
          omniLocked: targetTable.omniLocked,
          infiniteCloner: targetTable.infiniteCloner
        });
        rebuilt.setCoords();

        const idx = this.canvas.getObjects().indexOf(targetTable);
        this.canvas.remove(targetTable);
        if (idx >= 0) {
          this.canvas.insertAt(rebuilt, idx, false);
        } else {
          this.canvas.add(rebuilt);
        }
        this.canvas.setActiveObject(rebuilt);
        this.canvas.requestRenderAll();
        historyManager.saveState('table:cell-edited');
        this.scheduleThumbnailUpdate();
        return rebuilt;
      }
    }
    return targetTable;
  }

  applyActiveToolMode(tool, isSpacePanning = false) {
    const effectiveTool = isSpacePanning ? 'pan' : tool;
    this.workspaceEl.classList.remove('cursor-grab', 'cursor-grabbing', 'cursor-crosshair');

    // Clear any residual Fabric drag-selection marquee so it can never stick to the cursor
    this.canvas._groupSelector = null;
    this.closeTableCellEditor();

    if (effectiveTool === 'pan') {
      this.canvas.selection = false;
      this.canvas.skipTargetFind = true;
      this.canvas.discardActiveObject();
      this.workspaceEl.classList.add('cursor-grab');
    } else if (
      effectiveTool === 'pen' ||
      effectiveTool === 'highlighter' ||
      effectiveTool === 'laser' ||
      effectiveTool === 'eraser' ||
      (effectiveTool === 'arrows' && !store.getState().addCurvaturePointMode) ||
      effectiveTool === 'shapes'
    ) {
      this.canvas.selection = false;
      this.canvas.skipTargetFind = true;
      this.canvas.discardActiveObject();
      this.workspaceEl.classList.add('cursor-crosshair');
    } else if (effectiveTool === 'text' || effectiveTool === 'table') {
      // Allow clicking existing objects without starting a marquee selection box
      this.canvas.selection = false;
      this.canvas.skipTargetFind = false;
      this.workspaceEl.classList.add('cursor-crosshair');
    } else {
      this.canvas.selection = true;
      this.canvas.skipTargetFind = false;
    }

    if (this.canvas.__omniPhysicsActive) {
      // The Physics Motion Lab owns the canvas while it is open: never let a
      // board selection marquee or object selection appear over the simulation.
      this.canvas.selection = false;
      this.canvas.skipTargetFind = true;
      this.canvas.discardActiveObject();
    }
    if (typeof this.syncBoardImagesSelectability === 'function') {
      this.syncBoardImagesSelectability();
    }
    this.updateSelectionTelemetry();
    this.canvas.requestRenderAll();
  }

  syncArrowMetaWithPosition(arrowObj) {
    if (!arrowObj || !arrowObj.shapeMeta) return;
    const meta = arrowObj.shapeMeta;
    const curLeft = arrowObj.left || 0;
    const curTop = arrowObj.top || 0;
    const sx = arrowObj.scaleX || 1;
    const sy = arrowObj.scaleY || 1;

    if (typeof meta.initLeft !== 'number' || typeof meta.initTop !== 'number') {
      meta.initLeft = curLeft;
      meta.initTop = curTop;
      return;
    }

    const needsScale = Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001;
    const dx = curLeft - meta.initLeft;
    const dy = curTop - meta.initTop;

    if (needsScale) {
      meta.x1 = curLeft + (meta.x1 - meta.initLeft) * sx;
      meta.y1 = curTop + (meta.y1 - meta.initTop) * sy;
      meta.x2 = curLeft + (meta.x2 - meta.initLeft) * sx;
      meta.y2 = curTop + (meta.y2 - meta.initTop) * sy;
      if (typeof meta.cx === 'number') {
        meta.cx = curLeft + (meta.cx - meta.initLeft) * sx;
        meta.cy = curTop + (meta.cy - meta.initTop) * sy;
      }
      if (Array.isArray(meta.curvePoints)) {
        meta.curvePoints = meta.curvePoints.map((pt) => ({
          x: curLeft + (pt.x - meta.initLeft) * sx,
          y: curTop + (pt.y - meta.initTop) * sy
        }));
      }
      meta.initLeft = curLeft;
      meta.initTop = curTop;
      arrowObj.scaleX = 1;
      arrowObj.scaleY = 1;
      return rebuildArrowFromAnchors(this.canvas, arrowObj, meta);
    }

    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
      meta.x1 += dx;
      meta.y1 += dy;
      meta.x2 += dx;
      meta.y2 += dy;
      if (typeof meta.cx === 'number') meta.cx += dx;
      if (typeof meta.cy === 'number') meta.cy += dy;
      if (Array.isArray(meta.curvePoints)) {
        meta.curvePoints = meta.curvePoints.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
      }
      meta.initLeft = curLeft;
      meta.initTop = curTop;
    }
  }

  findMagneticArrowEndpoint(worldX, worldY, excludeArrowObj = null) {
    const zoom = this.canvas.getZoom() || 1;
    const snapRadius = 22 / zoom;
    let best = null;
    const objects = this.canvas.getObjects();

    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (!obj || obj === excludeArrowObj || !obj.visible || !isArrowObject(obj) || !obj.shapeMeta) {
        continue;
      }
      this.syncArrowMetaWithPosition(obj);
      const m = obj.shapeMeta;
      const candidates = [
        { x: m.x1, y: m.y1, anchor: 'tail' },
        { x: m.x2, y: m.y2, anchor: 'head' }
      ];
      for (let c = 0; c < candidates.length; c += 1) {
        const pt = candidates[c];
        if (typeof pt.x !== 'number' || typeof pt.y !== 'number') continue;
        const d = Math.hypot(worldX - pt.x, worldY - pt.y);
        if (d <= snapRadius && (!best || d < best.dist)) {
          best = {
            x: pt.x,
            y: pt.y,
            anchor: pt.anchor,
            targetObj: obj,
            dist: d
          };
        }
      }
    }
    return best;
  }

  applyArrowAnchorDrag(wx, wy, shiftKey = false) {
    if (!this.activeArrowAnchor || !this.activeArrowObject) return;
    const meta = { ...this.activeArrowObject.shapeMeta };
    const oldDx = meta.x2 - meta.x1;
    const oldDy = meta.y2 - meta.y1;

    if (this.activeArrowAnchor === 'head') {
      if (shiftKey) {
        const angle = Math.atan2(wy - meta.y1, wx - meta.x1);
        const snap = Math.round(angle / (Math.PI / 12)) * (Math.PI / 12);
        const d = Math.hypot(wx - meta.x1, wy - meta.y1);
        wx = meta.x1 + Math.cos(snap) * d;
        wy = meta.y1 + Math.sin(snap) * d;
      }
      const magSnap = this.findMagneticArrowEndpoint(wx, wy, this.activeArrowObject);
      if (magSnap) {
        wx = magSnap.x;
        wy = magSnap.y;
        this.activeMagneticSnapPoint = { x: magSnap.x, y: magSnap.y };
      } else {
        this.activeMagneticSnapPoint = null;
      }

      const newDx = wx - meta.x1;
      const newDy = wy - meta.y1;
      if (meta.shapeType === 'curved-arrow' && Math.hypot(oldDx, oldDy) > 8) {
        const oldAngle = Math.atan2(oldDy, oldDx);
        const newAngle = Math.atan2(newDy, newDx);
        const scaleRatio = Math.hypot(newDx, newDy) / Math.hypot(oldDx, oldDy);
        const relX = meta.cx - meta.x1;
        const relY = meta.cy - meta.y1;
        const rot = newAngle - oldAngle;
        meta.cx = meta.x1 + (relX * Math.cos(rot) - relY * Math.sin(rot)) * scaleRatio;
        meta.cy = meta.y1 + (relX * Math.sin(rot) + relY * Math.cos(rot)) * scaleRatio;
      } else {
        const oldMidX = (meta.x1 + meta.x2) / 2;
        const oldMidY = (meta.y1 + meta.y2) / 2;
        const offsetCx = (typeof meta.cx === 'number' ? meta.cx : oldMidX) - oldMidX;
        const offsetCy = (typeof meta.cy === 'number' ? meta.cy : oldMidY) - oldMidY;
        meta.cx = (meta.x1 + wx) / 2 + offsetCx;
        meta.cy = (meta.y1 + wy) / 2 + offsetCy;
      }
      meta.x2 = wx;
      meta.y2 = wy;
    } else if (this.activeArrowAnchor === 'tail') {
      if (shiftKey) {
        const angle = Math.atan2(wy - meta.y2, wx - meta.x2);
        const snap = Math.round(angle / (Math.PI / 12)) * (Math.PI / 12);
        const d = Math.hypot(wx - meta.x2, wy - meta.y2);
        wx = meta.x2 + Math.cos(snap) * d;
        wy = meta.y2 + Math.sin(snap) * d;
      }
      const magSnap = this.findMagneticArrowEndpoint(wx, wy, this.activeArrowObject);
      if (magSnap) {
        wx = magSnap.x;
        wy = magSnap.y;
        this.activeMagneticSnapPoint = { x: magSnap.x, y: magSnap.y };
      } else {
        this.activeMagneticSnapPoint = null;
      }

      const newDx = meta.x2 - wx;
      const newDy = meta.y2 - wy;
      if (meta.shapeType === 'curved-arrow' && Math.hypot(oldDx, oldDy) > 8) {
        const oldAngle = Math.atan2(oldDy, oldDx);
        const newAngle = Math.atan2(newDy, newDx);
        const scaleRatio = Math.hypot(newDx, newDy) / Math.hypot(oldDx, oldDy);
        const relX = meta.cx - meta.x2;
        const relY = meta.cy - meta.y2;
        const rot = newAngle - oldAngle;
        meta.cx = meta.x2 + (relX * Math.cos(rot) - relY * Math.sin(rot)) * scaleRatio;
        meta.cy = meta.y2 + (relX * Math.sin(rot) + relY * Math.cos(rot)) * scaleRatio;
      } else {
        const oldMidX = (meta.x1 + meta.x2) / 2;
        const oldMidY = (meta.y1 + meta.y2) / 2;
        const offsetCx = (typeof meta.cx === 'number' ? meta.cx : oldMidX) - oldMidX;
        const offsetCy = (typeof meta.cy === 'number' ? meta.cy : oldMidY) - oldMidY;
        meta.cx = (wx + meta.x2) / 2 + offsetCx;
        meta.cy = (wy + meta.y2) / 2 + offsetCy;
      }
      meta.x1 = wx;
      meta.y1 = wy;
    } else if (this.activeArrowAnchor === 'curve') {
      this.activeMagneticSnapPoint = null;
      if (meta.shapeType === 'arrow') {
        meta.shapeType = 'curved-arrow';
      }
      meta.cx = wx;
      meta.cy = wy;
    } else if (this.activeArrowAnchor.startsWith('curvePoint:')) {
      this.activeMagneticSnapPoint = null;
      const cpIdx = Number(this.activeArrowAnchor.split(':')[1]);
      const nextCurvePts = Array.isArray(meta.curvePoints) ? [...meta.curvePoints] : [];
      if (nextCurvePts[cpIdx]) {
        nextCurvePts[cpIdx] = { x: wx, y: wy };
        meta.curvePoints = nextCurvePts;
      }
    }

    this.activeArrowObject = rebuildArrowFromAnchors(
      this.canvas,
      this.activeArrowObject,
      meta
    );
    this.canvas.requestRenderAll();
  }

  hitTestArrowAnchor(arrowObj, clientX, clientY) {
    if (!arrowObj || !isArrowObject(arrowObj) || arrowObj.omniLocked || !arrowObj.shapeMeta) {
      return null;
    }
    this.syncArrowMetaWithPosition(arrowObj);
    const rect = this.boardCanvasEl.getBoundingClientRect();
    const screenX = clientX - rect.left;
    const screenY = clientY - rect.top;
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const worldX = (screenX - vpt[4]) / zoom;
    const worldY = (screenY - vpt[5]) / zoom;

    const meta = arrowObj.shapeMeta;
    const hitRadius = 16 / zoom;

    if (Array.isArray(meta.curvePoints)) {
      for (let i = 0; i < meta.curvePoints.length; i += 1) {
        const cp = meta.curvePoints[i];
        if (Math.hypot(worldX - cp.x, worldY - cp.y) <= hitRadius) {
          return `curvePoint:${i}`;
        }
      }
    }
    if (Math.hypot(worldX - meta.x2, worldY - meta.y2) <= hitRadius) {
      return 'head';
    }
    if (Math.hypot(worldX - meta.x1, worldY - meta.y1) <= hitRadius) {
      return 'tail';
    }

    // Dedicated straight-line only exposes its 2 endpoints (tail and head)
    if (meta.shapeType === 'straight-line') {
      return null;
    }

    const midX = typeof meta.cx === 'number' ? meta.cx : (meta.x1 + meta.x2) / 2;
    const midY = typeof meta.cy === 'number' ? meta.cy : (meta.y1 + meta.y2) / 2;
    if (
      (!Array.isArray(meta.curvePoints) || meta.curvePoints.length === 0) &&
      Math.hypot(worldX - midX, worldY - midY) <= hitRadius
    ) {
      return 'curve';
    }
    return null;
  }

  findArrowAndAnchorNearClient(clientX, clientY) {
    const active = this.canvas.getActiveObject();
    if (active && isArrowObject(active) && !active.omniLocked) {
      const hit = this.hitTestArrowAnchor(active, clientX, clientY);
      if (hit) return { arrowObj: active, anchor: hit };
    }

    const objects = this.canvas.getObjects();
    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (!obj || !obj.visible || obj.omniLocked || !isArrowObject(obj)) continue;
      const hit = this.hitTestArrowAnchor(obj, clientX, clientY);
      if (hit) return { arrowObj: obj, anchor: hit };
    }

    const closest = this.findClosestLinePointForCurvature(clientX, clientY);
    if (closest && closest.arrowObj) {
      return { arrowObj: closest.arrowObj, anchor: null };
    }
    return null;
  }

  findClosestLinePointForCurvature(clientX, clientY) {
    const rect = this.boardCanvasEl.getBoundingClientRect();
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const wx = (clientX - rect.left - vpt[4]) / zoom;
    const wy = (clientY - rect.top - vpt[5]) / zoom;
    const maxDist = 18 / zoom;

    let best = null;
    const objects = this.canvas.getObjects();
    for (let i = objects.length - 1; i >= 0; i -= 1) {
      const obj = objects[i];
      if (!isArrowObject(obj) || obj.omniLocked || !obj.shapeMeta) continue;
      this.syncArrowMetaWithPosition(obj);
      const meta = obj.shapeMeta;
      const chain = [
        { x: meta.x1, y: meta.y1 },
        ...(Array.isArray(meta.curvePoints) ? meta.curvePoints : []),
        { x: meta.x2, y: meta.y2 }
      ];

      const nearExistingNode = chain.some(
        (pt) => Math.hypot(wx - pt.x, wy - pt.y) <= 13 / zoom
      );
      if (nearExistingNode) continue;

      for (let s = 0; s < chain.length - 1; s += 1) {
        const a = chain[s];
        const b = chain[s + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1) continue;
        let t = ((wx - a.x) * dx + (wy - a.y) * dy) / lenSq;
        t = Math.max(0.08, Math.min(0.92, t));
        const projX = a.x + t * dx;
        const projY = a.y + t * dy;
        const d = Math.hypot(wx - projX, wy - projY);
        if (d <= maxDist && (!best || d < best.dist)) {
          best = {
            arrowObj: obj,
            x: projX,
            y: projY,
            insertIndex: s,
            dist: d
          };
        }
      }
    }
    return best;
  }

  hitTestGraphAxisHandle(graphObj, clientX, clientY) {
    if (!graphObj || !isGraphObject(graphObj) || graphObj.omniLocked || !graphObj.graphMeta) {
      return null;
    }
    const rect = this.boardCanvasEl.getBoundingClientRect();
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const wx = (clientX - rect.left - vpt[4]) / zoom;
    const wy = (clientY - rect.top - vpt[5]) / zoom;
    const pts = getGraphAxisEndpointsWorld(graphObj.graphMeta);
    const hitRadius = 16 / zoom;

    if (Math.hypot(wx - pts.rightX, wy - pts.oy) <= hitRadius) return 'xMax';
    if (Math.hypot(wx - pts.leftX, wy - pts.oy) <= hitRadius) return 'xMin';
    if (Math.hypot(wx - pts.ox, wy - pts.topY) <= hitRadius) return 'yMax';
    if (Math.hypot(wx - pts.ox, wy - pts.bottomY) <= hitRadius) return 'yMin';
    return null;
  }

  spawnDefaultCartesianGraph(worldX = null, worldY = null) {
    const state = store.getState();
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const centerWorldX =
      typeof worldX === 'number'
        ? Math.round(worldX)
        : Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const centerWorldY =
      typeof worldY === 'number'
        ? Math.round(worldY)
        : Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);
    const range = state.graphDefaultRange || { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };

    const graphObj = buildCartesianGraphGroup({
      ox: centerWorldX,
      oy: centerWorldY,
      unitPx: state.graphUnitPx || 32,
      xMin: range.xMin,
      xMax: range.xMax,
      yMin: range.yMin,
      yMax: range.yMax,
      showGrid: state.graphShowGrid,
      equations: []
    });

    graphObj.__omniAllowSelect = true;
    applyObjectInteractionState(graphObj);
    this.canvas.add(graphObj);
    this.canvas.setActiveObject(graphObj);
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.requestRenderAll();
    this.checkElasticBoundsForObject(graphObj);
    this.updateSelectionTelemetry();
    historyManager.saveState('graph:spawned');
    this.scheduleThumbnailUpdate();

    if (this.onToast) {
      this.onToast('Spawned Cartesian Axes — Click or drag +X, −X, +Y, −Y arrows to extend!');
    }
    return graphObj;
  }

  spawnDefaultText(worldX = null, worldY = null) {
    const { fabric } = window;
    const state = store.getState();
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const cx =
      typeof worldX === 'number'
        ? Math.round(worldX)
        : Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const cy =
      typeof worldY === 'number'
        ? Math.round(worldY)
        : Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    const textObj = new fabric.IText('Type something...', {
      left: typeof worldX === 'number' ? cx : cx - 100,
      top: typeof worldY === 'number' ? cy - 14 : cy - 20,
      fontFamily: 'Inter, sans-serif',
      fontSize: 24,
      fontWeight: '600',
      fill: resolveAutoContrastColor(state.theme, state.customBgColor),
      editable: true
    });

    stampOmniMetadata(textObj, {
      omniType: 'rich-text',
      autoContrast: true,
      baseStrokeColor: resolveAutoContrastColor(state.theme, state.customBgColor)
    });

    this.canvas.add(textObj);
    this.canvas.setActiveObject(textObj);
    store.setState({ activeTool: 'select' }, 'tool:changed');
    textObj.enterEditing();
    textObj.selectAll();
    this.canvas.requestRenderAll();
    historyManager.saveState('text:spawned');
    if (this.onToast) this.onToast('T Spawned Rich Text Box');
    return textObj;
  }

  spawnDefaultTable(worldX = null, worldY = null) {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const cx =
      typeof worldX === 'number'
        ? Math.round(worldX)
        : Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const cy =
      typeof worldY === 'number'
        ? Math.round(worldY)
        : Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    const tableObj = buildInteractiveTableGroup({
      rows: 3,
      cols: 3,
      cellWidth: 120,
      cellHeight: 40
    });
    tableObj.set({
      left: typeof worldX === 'number' ? cx : cx - 180,
      top: typeof worldY === 'number' ? cy : cy - 60
    });
    tableObj.setCoords();

    this.canvas.add(tableObj);
    this.canvas.setActiveObject(tableObj);
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.requestRenderAll();
    historyManager.saveState('table:spawned');
    if (this.onToast) this.onToast('⊞ Spawned Interactive Table (3×3) — Double-click any cell to edit');
    return tableObj;
  }

  getActiveOrLatestGraph() {
    const active = this.canvas.getActiveObject();
    if (active && isGraphObject(active)) return active;
    const objs = this.canvas.getObjects();
    for (let i = objs.length - 1; i >= 0; i -= 1) {
      if (isGraphObject(objs[i])) return objs[i];
    }
    return null;
  }

  bindCanvasEvents() {
    this.canvas.on('after:render', () => {
      if (this.isExportingThumbnail) return;
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      this.gridRenderer.render(vpt);
      this.renderScreenSpaceOverlay(vpt);
      store.emit('canvas:rendered', { viewportTransform: vpt });
    });

    this.isShiftSelectHeld = false;
    const syncBoardImagesSelectability = (forceShift = this.isShiftSelectHeld) => {
      const active = this.canvas.getActiveObject();
      const selectedSet = new Set(
        active ? (active.type === 'activeSelection' ? active.getObjects() : [active]) : []
      );
      let anyChanged = false;
      this.canvas.getObjects().forEach((obj) => {
        if (isBoardImageObject(obj) || isGraphObject(obj)) {
          const isGraphTool = store.getState()?.activeTool === 'graph';
          const shouldAllow = Boolean(
            (forceShift || (isGraphObject(obj) && isGraphTool) || selectedSet.has(obj)) &&
              !obj.omniLocked
          );
          if (Boolean(obj.__omniAllowSelect) !== shouldAllow) {
            obj.__omniAllowSelect = shouldAllow;
            applyObjectInteractionState(obj);
            anyChanged = true;
          }
        }
      });
      if (anyChanged) {
        this.canvas.requestRenderAll();
      }
    };
    this.syncBoardImagesSelectability = syncBoardImagesSelectability;

    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Shift' && !this.isShiftSelectHeld) {
          this.isShiftSelectHeld = true;
          syncBoardImagesSelectability(true);
        }
        if (e.key === 'Control' || e.key === 'Meta' || e.ctrlKey || e.metaKey) {
          this.isCtrlHeld = true;
          if (window.__OMNIBOARD__) window.__OMNIBOARD__.isCtrlHeld = true;
        }
      },
      { capture: true }
    );
    window.addEventListener(
      'keyup',
      (e) => {
        if (e.key === 'Shift' && this.isShiftSelectHeld) {
          this.isShiftSelectHeld = false;
          syncBoardImagesSelectability(false);
        }
        if (e.key === 'Control' || e.key === 'Meta' || (!e.ctrlKey && !e.metaKey)) {
          this.isCtrlHeld = false;
          if (window.__OMNIBOARD__) window.__OMNIBOARD__.isCtrlHeld = false;
        }
      },
      { capture: true }
    );
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.ctrlKey || e.metaKey) {
          this.isCtrlHeld = true;
          if (window.__OMNIBOARD__) window.__OMNIBOARD__.isCtrlHeld = true;
        }
      },
      { capture: true }
    );
    window.addEventListener(
      'pointermove',
      (e) => {
        if (typeof e.ctrlKey === 'boolean') {
          const held = Boolean(e.ctrlKey || e.metaKey);
          this.isCtrlHeld = held;
          if (window.__OMNIBOARD__) window.__OMNIBOARD__.isCtrlHeld = held;
        }
      },
      { capture: true, passive: true }
    );
    window.addEventListener('blur', () => {
      if (this.isShiftSelectHeld) {
        this.isShiftSelectHeld = false;
        syncBoardImagesSelectability(false);
      }
      if (!this.clonerOrigin) {
        this.isCtrlHeld = false;
        if (window.__OMNIBOARD__) window.__OMNIBOARD__.isCtrlHeld = false;
      }
    });

    // Drag-and-Drop PDF & Image Import directly onto the workspace
    this.workspaceEl.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    this.workspaceEl.addEventListener('drop', async (e) => {
      const files = e.dataTransfer?.files;
      if (!files || files.length === 0) return;
      // Always clear the "drop files" overlay, even if this handler swallows the event.
      window.__OMNIBOARD__?.features?.get('local-media-drop')?.hideDropOverlay?.();
      for (const file of files) {
        const isPdf =
          file.type === 'application/pdf' ||
          (file.name && file.name.toLowerCase().endsWith('.pdf'));
        if (isPdf) {
          e.preventDefault();
          // Mark the event instead of stopping propagation so the window-level drop
          // engine can still clean up its overlay without importing the file twice.
          e.__omniPdfHandled = true;
          const pdfFeature =
            window.__OMNIBOARD__?.features?.get('pdf-import-export') ||
            window.__OMNIBOARD__?.features?.get('pdf-engine');
          if (pdfFeature && typeof pdfFeature.importPdfDocument === 'function') {
            await pdfFeature.importPdfDocument(file);
          } else if (pdfFeature && typeof pdfFeature.importPDFFile === 'function') {
            await pdfFeature.importPDFFile(file);
          } else if (typeof this.importVectorPDF === 'function') {
            await this.importVectorPDF(file);
          } else {
            const pdfInput =
              document.getElementById('input-import-pdf-file') ||
              document.getElementById('input-hidden-pdf-import');
            if (pdfInput) {
              const dt = new DataTransfer();
              dt.items.add(file);
              pdfInput.files = dt.files;
              pdfInput.dispatchEvent(new Event('change'));
            }
          }
        }
      }
    });

    const onSelectionChange = () => {
      syncBoardImagesSelectability();
      this.healSelectedStrokesContrast();
      this.updateSelectionTelemetry();
    };
    this.canvas.on('selection:created', onSelectionChange);
    this.canvas.on('selection:updated', onSelectionChange);
    this.canvas.on('selection:cleared', () => {
      this.canvas.getObjects().forEach((obj) => {
        if (isArrowObject(obj)) this.syncArrowMetaWithPosition(obj);
      });
      onSelectionChange();
    });

    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (target && isTableObject(target) && target.tableMeta && !target.omniLocked) {
        const evt = opt.e;
        const pt = this.inkEngine.clientToWorld(evt.clientX, evt.clientY);
        const meta = target.tableMeta;
        const scaleX = target.scaleX || 1;
        const scaleY = target.scaleY || 1;
        const relX = (pt.x - (target.left || 0)) / scaleX;
        const relY = (pt.y - (target.top || 0)) / scaleY;
        const col = Math.max(0, Math.min(meta.cols - 1, Math.floor(relX / meta.cellWidth)));
        const row = Math.max(0, Math.min(meta.rows - 1, Math.floor(relY / meta.cellHeight)));
        this.openTableCellEditor(target, row, col);
      }
    });

    this.canvas.on('mouse:down', (opt) => {
      const evt = opt.e;
      this.clearHoldTimer();

      const state = store.getState();
      const canInteractWithLines =
        state.activeTool === 'select' ||
        state.activeTool === 'arrows' ||
        state.activeTool === 'graph' ||
        state.activeTool === 'text' ||
        state.activeTool === 'table';
      if (!canInteractWithLines || state.isSpacePanning) {
        return;
      }

      this.closeTableCellEditor();

      if (state.activeTool === 'text' && evt.button === 0) {
        if (opt.target && (opt.target.type === 'i-text' || opt.target.type === 'textbox')) {
          this.canvas.setActiveObject(opt.target);
          store.setState({ activeTool: 'select' }, 'tool:changed');
          opt.target.enterEditing();
          this.canvas.requestRenderAll();
          return;
        }
        const pt = this.inkEngine.clientToWorld(evt.clientX, evt.clientY);
        this.spawnDefaultText(pt.x, pt.y);
        return;
      }

      if (state.activeTool === 'table' && evt.button === 0) {
        const pt = this.inkEngine.clientToWorld(evt.clientX, evt.clientY);
        this.spawnDefaultTable(pt.x, pt.y);
        return;
      }

      const activeOrTargetGraph =
        (this.canvas.getActiveObject() && isGraphObject(this.canvas.getActiveObject())
          ? this.canvas.getActiveObject()
          : null) || (opt.target && isGraphObject(opt.target) ? opt.target : null);

      if (activeOrTargetGraph && evt.button === 0) {
        const hitAxis = this.hitTestGraphAxisHandle(
          activeOrTargetGraph,
          evt.clientX,
          evt.clientY
        );
        if (hitAxis) {
          this.canvas.setActiveObject(activeOrTargetGraph);
          this.activeGraphAxisHandle = hitAxis;
          this.activeGraphObject = activeOrTargetGraph;
          this.graphAxisWasDragged = false;
          this.canvas.selection = false;
          return;
        }
        if (opt.target && isGraphObject(opt.target)) {
          this.graphMoveStartLeft = opt.target.left;
          this.graphMoveStartTop = opt.target.top;
          if (state.activeTool === 'graph') {
            store.setState({ activeTool: 'select' }, 'tool:changed');
          }
        }
      }

      // Task 23: Auto-detect and grab any line/curve anchor on the board (even before selecting the line!)
      if (evt.button === 0 && (state.activeTool === 'select' || state.activeTool === 'arrows')) {
        const nearHit = this.findArrowAndAnchorNearClient(evt.clientX, evt.clientY);
        if (nearHit && nearHit.anchor && nearHit.arrowObj) {
          const targetArrow = nearHit.arrowObj;
          const hitAnchor = nearHit.anchor;
          this.canvas.setActiveObject(targetArrow);
          if (evt.shiftKey && hitAnchor.startsWith('curvePoint:')) {
            const removeIdx = Number(hitAnchor.split(':')[1]);
            const nextPts = [...(targetArrow.shapeMeta.curvePoints || [])];
            nextPts.splice(removeIdx, 1);
            rebuildArrowFromAnchors(this.canvas, targetArrow, {
              ...targetArrow.shapeMeta,
              curvePoints: nextPts
            });
            this.canvas.requestRenderAll();
            historyManager.saveState('arrow:curve-point-removed');
            return;
          }
          this.activeArrowAnchor = hitAnchor;
          this.activeArrowObject = targetArrow;
          this.canvas.selection = false;
          this.canvas.requestRenderAll();
          return;
        }
      }

      if (state.activeTool === 'arrows' && !state.addCurvaturePointMode) {
        return;
      }

      if ((state.addCurvaturePointMode || evt.altKey) && evt.button === 0) {
        const candidate =
          this.hoverLineCurveCandidate ||
          this.findClosestLinePointForCurvature(evt.clientX, evt.clientY);
        if (candidate && candidate.arrowObj) {
          const targetArrow = candidate.arrowObj;
          const meta = { ...targetArrow.shapeMeta };
          if (meta.shapeType !== 'arrow') {
            meta.shapeType = 'arrow';
          }
          const nextCurvePts = Array.isArray(meta.curvePoints)
            ? [...meta.curvePoints]
            : [];
          nextCurvePts.splice(candidate.insertIndex, 0, {
            x: candidate.x,
            y: candidate.y
          });
          meta.curvePoints = nextCurvePts;
          const rebuilt = rebuildArrowFromAnchors(this.canvas, targetArrow, meta);
          this.activeArrowObject = rebuilt;
          this.activeArrowAnchor = `curvePoint:${candidate.insertIndex}`;
          this.hoverLineCurveCandidate = null;
          this.canvas.selection = false;
          this.canvas.requestRenderAll();
          if (this.onToast) {
            this.onToast('Curvature Point Added — Drag to bend line (Shift+Click node to remove)');
          }
          return;
        }
      }

      let target = opt.target;
      const currentActive = this.canvas.getActiveObject();
      const pointer = this.canvas.getPointer(evt);

      const clientX =
        evt.clientX ??
        evt.touches?.[0]?.clientX ??
        evt.changedTouches?.[0]?.clientX ??
        0;
      const clientY =
        evt.clientY ??
        evt.touches?.[0]?.clientY ??
        evt.changedTouches?.[0]?.clientY ??
        0;

      const isSecondaryPress =
        opt.button === 3 ||
        evt.button === 2 ||
        (typeof evt.buttons === 'number' && (evt.buttons & 2) !== 0);
      const isPrimaryPress =
        !isSecondaryPress &&
        (evt.button === 0 ||
          evt.button === undefined ||
          evt.buttons === 1 ||
          evt.pointerType === 'pen' ||
          Boolean(evt.touches?.length));

      // Check if clicking near/inside an unselected stroke or object while holding Ctrl:
      const isCtrlHeldNow = Boolean(
        evt.ctrlKey ||
        evt.metaKey ||
        this.isCtrlHeld ||
        window.__OMNIBOARD__?.isCtrlHeld ||
        window.__OMNIBOARD__?.boardManager?.isCtrlHeld
      );

      // If Fabric didn't resolve a target, check if clicking inside the currently active object or selection:
      if (!target && currentActive && state.activeTool === 'select') {
        const ptWorld = this.inkEngine.clientToWorld(clientX, clientY);
        const wbr = currentActive.getBoundingRect ? currentActive.getBoundingRect(true, true) : null;
        const isInside =
          wbr &&
          ptWorld.x >= wbr.left - 4 &&
          ptWorld.x <= wbr.left + wbr.width + 4 &&
          ptWorld.y >= wbr.top - 4 &&
          ptWorld.y <= wbr.top + wbr.height + 4;

        if (isInside) {
          target = currentActive;
          this.canvas.setActiveObject(currentActive);
        } else if (!evt.shiftKey && !evt.ctrlKey && !evt.metaKey && !isCtrlHeldNow) {
          // Clicked outside active selection without modifier keys — discard active selection
          this.canvas.discardActiveObject();
          this.canvas.requestRenderAll();
        }
      }

      if (
        state.activeTool === 'select' &&
        isPrimaryPress &&
        !target &&
        !isCtrlHeldNow &&
        !this.canvas.__omniPhysicsActive
      ) {
        this.canvas.selection = true;
        this.marqueeStartWorld = this.inkEngine.clientToWorld(clientX, clientY);
        this.marqueeEndWorld = this.marqueeStartWorld;
      } else {
        this.marqueeStartWorld = null;
        this.marqueeEndWorld = null;
      }

      // Allow Shift+Click, Right-Click, or 400ms Press-and-Hold to target an unselected board image under the cursor!
      if (!target && state.activeTool === 'select') {
        const pt = this.inkEngine.clientToWorld(clientX, clientY);
        const objs = this.canvas.getObjects();
        for (let i = objs.length - 1; i >= 0; i -= 1) {
          const cand = objs[i];
          if (!cand || !cand.visible || !isBoardImageObject(cand)) continue;
          cand.setCoords();
          const br = cand.getBoundingRect(true, true);
          if (
            pt.x >= br.left &&
            pt.x <= br.left + br.width &&
            pt.y >= br.top &&
            pt.y <= br.top + br.height
          ) {
            if (evt.shiftKey && isPrimaryPress && !cand.omniLocked) {
              cand.__omniAllowSelect = true;
              applyObjectInteractionState(cand);
              target = cand;
              this.canvas.setActiveObject(cand);
              this.canvas.requestRenderAll();
              this.updateSelectionTelemetry();
              break;
            }
            if (isSecondaryPress) {
              if (!cand.omniLocked) {
                cand.__omniAllowSelect = true;
                applyObjectInteractionState(cand);
              }
              this.canvas.setActiveObject(cand);
              this.canvas.requestRenderAll();
              this.updateSelectionTelemetry();
              if (this.onContextMenuRequest) {
                this.onContextMenuRequest(cand, clientX, clientY);
              }
              return;
            }
            // Start 400ms hold timer on the image (only activates if cursor does not drag a selection box!)
            this.holdStartPos = { x: clientX, y: clientY };
            this.holdTarget = cand;
            this.holdTimer = window.setTimeout(() => {
              if (!this.holdTarget) return;
              this.marqueeStartWorld = null;
              this.marqueeEndWorld = null;
              if (this.canvas._groupSelector) {
                this.canvas._groupSelector = null;
              }
              if (!this.holdTarget.omniLocked) {
                this.holdTarget.__omniAllowSelect = true;
                applyObjectInteractionState(this.holdTarget);
              }
              this.canvas.setActiveObject(this.holdTarget);
              this.canvas.requestRenderAll();
              this.updateSelectionTelemetry();
              if (this.onContextMenuRequest) {
                this.onContextMenuRequest(this.holdTarget, this.holdStartPos.x, this.holdStartPos.y);
              }
              this.clearHoldTimer(true);
            }, HOLD_DURATION_MS);
            break;
          }
        }
      }

      if (!target) {
        store.setState(
          { holdMenuStatus: 'Idle (Hold object 400ms or Right-Click)' },
          'hud:hold'
        );
        return;
      }

      if (isArrowObject(target) && isPrimaryPress) {
        const hitAnchor = this.hitTestArrowAnchor(target, clientX, clientY);
        if (hitAnchor) {
          this.canvas.setActiveObject(target);
          this.activeArrowAnchor = hitAnchor;
          this.activeArrowObject = target;
          this.canvas.selection = false;
          return;
        }
        this.arrowMoveStartLeft = target.left;
        this.arrowMoveStartTop = target.top;
      }

      if (target.__corner) return;

      if (isSecondaryPress) {
        this.canvas.setActiveObject(target);
        this.canvas.requestRenderAll();
        this.updateSelectionTelemetry();
        store.setState(
          { holdMenuStatus: `Opened via Right-Click (${target.omniType || target.type})` },
          'hud:hold'
        );
        if (this.onContextMenuRequest) {
          this.onContextMenuRequest(target, clientX, clientY);
        }
        return;
      }

      const isCtrlCloneDrag = Boolean(
        state.activeTool === 'select' &&
          isCtrlHeldNow &&
          isPrimaryPress &&
          !target.omniLocked
      );

      if (isCtrlCloneDrag) {
        const curActive = this.canvas.getActiveObject();
        if (curActive && !curActive.omniLocked) {
          target = curActive;
        } else {
          this.canvas.setActiveObject(target);
        }
      }

      const movingTarget = this.canvas.getActiveObject() || target;
      if (movingTarget && !movingTarget.omniLocked && (movingTarget.infiniteCloner || isCtrlCloneDrag)) {
        this.clonerOrigin = {
          target: movingTarget,
          rawTarget: target,
          left: movingTarget.left || 0,
          top: movingTarget.top || 0,
          isCtrlDrag: isCtrlCloneDrag,
          spawned: false
        };

        // Guarantee Fabric's drag transform pipeline is immediately primed so stylus/pen/mouse motion drags the target
        if (!this.canvas._currentTransform && typeof this.canvas._setupCurrentTransform === 'function') {
          this.canvas._setupCurrentTransform(evt, movingTarget, true);
        } else if (this.canvas._currentTransform) {
          this.canvas._currentTransform.target = movingTarget;
        }
      } else {
        this.clonerOrigin = null;
      }

      this.holdStartPos = { x: clientX, y: clientY };
      this.holdTarget = target;

      store.setState(
        { holdMenuStatus: 'Holding... (400ms timer active)' },
        'hud:hold'
      );

      this.holdTimer = window.setTimeout(() => {
        if (!this.holdTarget) return;
        this.canvas.setActiveObject(this.holdTarget);
        this.canvas.requestRenderAll();
        this.updateSelectionTelemetry();
        store.setState(
          { holdMenuStatus: `Opened via 400ms Hold (${this.holdTarget.omniType || 'obj'})` },
          'hud:hold'
        );
        if (this.onContextMenuRequest) {
          this.onContextMenuRequest(this.holdTarget, this.holdStartPos.x, this.holdStartPos.y);
        }
        this.clearHoldTimer(true);
      }, HOLD_DURATION_MS);
    });

    this.canvas.on('mouse:move', (opt) => {
      const evt = opt.e;

      if (this.activeGraphAxisHandle && this.activeGraphObject) {
        const rect = this.boardCanvasEl.getBoundingClientRect();
        const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
        const zoom = vpt[0] || 1;
        const wx = (evt.clientX - rect.left - vpt[4]) / zoom;
        const wy = (evt.clientY - rect.top - vpt[5]) / zoom;
        const meta = { ...this.activeGraphObject.graphMeta };
        const unitPx = Math.max(16, meta.unitPx || 32);

        if (this.activeGraphAxisHandle === 'xMax') {
          const nextMax = Math.max(2, Math.min(60, Math.round((wx - meta.ox) / unitPx)));
          if (nextMax !== meta.xMax) {
            meta.xMax = nextMax;
            this.graphAxisWasDragged = true;
          }
        } else if (this.activeGraphAxisHandle === 'xMin') {
          const nextMin = Math.min(-2, Math.max(-60, Math.round((wx - meta.ox) / unitPx)));
          if (nextMin !== meta.xMin) {
            meta.xMin = nextMin;
            this.graphAxisWasDragged = true;
          }
        } else if (this.activeGraphAxisHandle === 'yMax') {
          const nextMax = Math.max(2, Math.min(60, Math.round((meta.oy - wy) / unitPx)));
          if (nextMax !== meta.yMax) {
            meta.yMax = nextMax;
            this.graphAxisWasDragged = true;
          }
        } else if (this.activeGraphAxisHandle === 'yMin') {
          const nextMin = Math.min(-2, Math.max(-60, Math.round((meta.oy - wy) / unitPx)));
          if (nextMin !== meta.yMin) {
            meta.yMin = nextMin;
            this.graphAxisWasDragged = true;
          }
        }

        if (this.graphAxisWasDragged) {
          this.activeGraphObject = rebuildCartesianGraph(
            this.canvas,
            this.activeGraphObject,
            meta
          );
          this.canvas.requestRenderAll();
        }
        return;
      }

      if (this.activeArrowAnchor && this.activeArrowObject) {
        const rect = this.boardCanvasEl.getBoundingClientRect();
        const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
        const zoom = vpt[0] || 1;
        const wx = (evt.clientX - rect.left - vpt[4]) / zoom;
        const wy = (evt.clientY - rect.top - vpt[5]) / zoom;
        this.applyArrowAnchorDrag(wx, wy, Boolean(evt.shiftKey));
        return;
      }

      const st = store.getState();
      // Task 23: Auto-detect hovering near any line/curve or its anchors in 'select' or 'arrows' mode
      if ((st.activeTool === 'select' || st.activeTool === 'arrows') && evt.buttons === 0) {
        const hoverHit = this.findArrowAndAnchorNearClient(evt.clientX, evt.clientY);
        const nextHoverArrow = hoverHit?.arrowObj || null;
        const nextHoverAnchor = hoverHit?.anchor || null;
        if (
          nextHoverArrow !== this.hoveredArrowObject ||
          nextHoverAnchor !== this.hoveredArrowAnchorName
        ) {
          this.hoveredArrowObject = nextHoverArrow;
          this.hoveredArrowAnchorName = nextHoverAnchor;
          if (this.canvas.upperCanvasEl) {
            this.canvas.upperCanvasEl.style.cursor = nextHoverAnchor ? 'pointer' : '';
          }
          this.canvas.requestRenderAll();
        }
      } else if (this.hoveredArrowObject) {
        this.hoveredArrowObject = null;
        this.hoveredArrowAnchorName = null;
      }

      if (st.addCurvaturePointMode || evt.altKey) {
        const cand = this.findClosestLinePointForCurvature(evt.clientX, evt.clientY);
        if (cand !== this.hoverLineCurveCandidate) {
          this.hoverLineCurveCandidate = cand;
          this.canvas.requestRenderAll();
        }
      } else if (this.hoverLineCurveCandidate) {
        this.hoverLineCurveCandidate = null;
        this.canvas.requestRenderAll();
      }

      if (this.marqueeStartWorld && st.activeTool === 'select' && (evt.buttons === 1 || !evt.buttons)) {
        this.marqueeEndWorld = this.inkEngine.clientToWorld(evt.clientX, evt.clientY);
        this.renderScreenSpaceOverlay(this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0]);
      }

      if (!this.holdTimer || !this.holdStartPos) return;
      const currX = evt.clientX ?? (evt.touches && evt.touches[0]?.clientX) ?? 0;
      const currY = evt.clientY ?? (evt.touches && evt.touches[0]?.clientY) ?? 0;
      const moved = Math.hypot(currX - this.holdStartPos.x, currY - this.holdStartPos.y);
      if (moved > HOLD_MOVE_TOLERANCE_PX) {
        this.clearHoldTimer();
      }
    });

    this.canvas.on('mouse:up', (opt) => {
      const evt = opt?.e;
      if (this.activeGraphAxisHandle && this.activeGraphObject) {
        let modifiedGraph = this.activeGraphObject;
        if (!this.graphAxisWasDragged && modifiedGraph.graphMeta) {
          const meta = { ...modifiedGraph.graphMeta };
          if (this.activeGraphAxisHandle === 'xMax') meta.xMax = Math.min(60, meta.xMax + 2);
          if (this.activeGraphAxisHandle === 'xMin') meta.xMin = Math.max(-60, meta.xMin - 2);
          if (this.activeGraphAxisHandle === 'yMax') meta.yMax = Math.min(60, meta.yMax + 2);
          if (this.activeGraphAxisHandle === 'yMin') meta.yMin = Math.max(-60, meta.yMin - 2);
          modifiedGraph = rebuildCartesianGraph(this.canvas, modifiedGraph, meta);
          this.canvas.requestRenderAll();
        }
        this.activeGraphAxisHandle = null;
        this.activeGraphObject = null;
        this.graphAxisWasDragged = false;
        if (store.getState().activeTool === 'select' && !this.canvas.__omniPhysicsActive) {
          this.canvas.selection = true;
        }
        this.checkElasticBoundsForObject(modifiedGraph);
        this.updateSelectionTelemetry();
        historyManager.saveState('graph:axis-extended');
        this.scheduleThumbnailUpdate();
      }

      if (this.activeArrowAnchor && this.activeArrowObject) {
        const modifiedArrow = this.activeArrowObject;
        this.activeArrowAnchor = null;
        this.activeArrowObject = null;
        this.activeMagneticSnapPoint = null;
        if (store.getState().activeTool === 'select' && !this.canvas.__omniPhysicsActive) {
          this.canvas.selection = true;
        }
        this.checkElasticBoundsForObject(modifiedArrow);
        this.updateSelectionTelemetry();
        historyManager.saveState('arrow:anchor-modified');
        this.scheduleThumbnailUpdate();
        this.canvas.requestRenderAll();
      }
      if (this.marqueeStartWorld && store.getState().activeTool === 'select' && !this.canvas.__omniPhysicsActive) {
        const isShiftMarquee = Boolean((evt && evt.shiftKey) || this.isShiftSelectHeld);
        const endPt =
          evt && typeof evt.clientX === 'number'
            ? this.inkEngine.clientToWorld(evt.clientX, evt.clientY)
            : this.marqueeEndWorld || this.inkEngine.cursorWorldPos;
        if (endPt) {
          const boxLeft = Math.min(this.marqueeStartWorld.x, endPt.x);
          const boxRight = Math.max(this.marqueeStartWorld.x, endPt.x);
          const boxTop = Math.min(this.marqueeStartWorld.y, endPt.y);
          const boxBottom = Math.max(this.marqueeStartWorld.y, endPt.y);

          if (boxRight - boxLeft > 6 && boxBottom - boxTop > 6) {
            const { fabric } = window;
            const enclosedItems = this.canvas.getObjects().filter((obj) => {
              if (!obj || !obj.visible || obj.omniLocked) {
                return false;
              }
              // Cartesian graphs must remain Shift-only selectable (user requirement)
              if (isGraphObject(obj) && !isShiftMarquee) {
                return false;
              }
              // Large unselected board images should only be selected if shift is held
              if (isBoardImageObject(obj) && !obj.__omniAllowSelect && !isShiftMarquee) {
                return false;
              }
              obj.setCoords();
              const br = obj.getBoundingRect(true, true);
              // AABB intersection check: any stroke, shape, or object touched or crossed by the marquee box is captured!
              return !(
                br.left > boxRight ||
                br.left + br.width < boxLeft ||
                br.top > boxBottom ||
                br.top + br.height < boxTop
              );
            });

            if (enclosedItems.length > 0) {
              enclosedItems.forEach((item) => {
                if (isBoardImageObject(item)) {
                  item.__omniAllowSelect = true;
                }
                applyObjectInteractionState(item);
              });
              this.canvas.discardActiveObject();
              if (enclosedItems.length === 1) {
                this.canvas.setActiveObject(enclosedItems[0]);
              } else {
                const sel = new fabric.ActiveSelection(enclosedItems, { canvas: this.canvas });
                applyObjectInteractionState(sel);
                this.canvas.setActiveObject(sel);
              }
              this.updateSelectionTelemetry();
            }
          }
        }
        this.marqueeStartWorld = null;
        this.marqueeEndWorld = null;
        this.renderScreenSpaceOverlay(this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0]);
      }

      if (this.canvas._groupSelector) {
        this.canvas._groupSelector = null;
        this.canvas.requestRenderAll();
      }
      this.activeMagneticGuides = [];
      this.clearHoldTimer();
      this.clonerOrigin = null;
    });

    this.canvas.on('object:moving', (opt) => {
      this.clearHoldTimer();
      const target = opt.target;
      if (!target) return;
      this.healSelectedStrokesContrast();

      if (target.type === 'activeSelection' && typeof target.getObjects === 'function') {
        const dx = (target.left || 0) - (target._lastLeft ?? target.left);
        const dy = (target.top || 0) - (target._lastTop ?? target.top);
        target._lastLeft = target.left;
        target._lastTop = target.top;
        if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) {
          target.getObjects().forEach((child) => {
            if (isArrowObject(child) && child.shapeMeta) {
              if (typeof child.shapeMeta.initLeft === 'number') {
                child.shapeMeta.x1 += dx;
                child.shapeMeta.y1 += dy;
                child.shapeMeta.x2 += dx;
                child.shapeMeta.y2 += dy;
                if (typeof child.shapeMeta.cx === 'number') child.shapeMeta.cx += dx;
                if (typeof child.shapeMeta.cy === 'number') child.shapeMeta.cy += dy;
                if (Array.isArray(child.shapeMeta.curvePoints)) {
                  child.shapeMeta.curvePoints = child.shapeMeta.curvePoints.map((pt) => ({
                    x: pt.x + dx,
                    y: pt.y + dy
                  }));
                }
                child.shapeMeta.initLeft += dx;
                child.shapeMeta.initTop += dy;
              }
            }
          });
        }
      } else if (isArrowObject(target) && target.shapeMeta) {
        this.syncArrowMetaWithPosition(target);
      }

      if (isGraphObject(target) && target.graphMeta) {
        const initL =
          typeof target.graphMeta.initLeft === 'number'
            ? target.graphMeta.initLeft
            : this.graphMoveStartLeft ?? target.left;
        const initT =
          typeof target.graphMeta.initTop === 'number'
            ? target.graphMeta.initTop
            : this.graphMoveStartTop ?? target.top;
        const dx = (target.left || 0) - initL;
        const dy = (target.top || 0) - initT;

        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
          target.graphMeta = {
            ...target.graphMeta,
            ox: target.graphMeta.ox + dx,
            oy: target.graphMeta.oy + dy,
            initLeft: target.left,
            initTop: target.top
          };
          this.graphMoveStartLeft = target.left;
          this.graphMoveStartTop = target.top;
        }
      }

      this.activeMagneticGuides = [];
      const magneticSnapOn = Boolean(store.getState().magneticSnapOn);
      if (magneticSnapOn && target) {
        target.setCoords();
        const tBr = target.getBoundingRect(false, true);
        const tCenterX = tBr.left + tBr.width / 2;
        const tCenterY = tBr.top + tBr.height / 2;
        const snapThreshold = 7;

        const objects = this.canvas.getObjects();
        for (let i = 0; i < objects.length; i += 1) {
          const other = objects[i];
          if (other === target || !other.visible || other.disappearingInk) continue;
          other.setCoords();
          const oBr = other.getBoundingRect(false, true);
          const oCenterX = oBr.left + oBr.width / 2;
          const oCenterY = oBr.top + oBr.height / 2;

          if (Math.abs(tCenterX - oCenterX) <= snapThreshold) {
            target.set('left', target.left + (oCenterX - tCenterX));
            this.activeMagneticGuides.push({
              x1: oCenterX,
              y1: Math.min(tBr.top, oBr.top) - 20,
              x2: oCenterX,
              y2: Math.max(tBr.top + tBr.height, oBr.top + oBr.height) + 20,
              color: '#0ea5e9'
            });
            break;
          }
          if (Math.abs(tCenterY - oCenterY) <= snapThreshold) {
            target.set('top', target.top + (oCenterY - tCenterY));
            this.activeMagneticGuides.push({
              x1: Math.min(tBr.left, oBr.left) - 20,
              y1: oCenterY,
              x2: Math.max(tBr.left + tBr.width, oBr.left + oBr.width) + 20,
              y2: oCenterY,
              color: '#ec4899'
            });
            break;
          }
        }
      }

      if (
        this.clonerOrigin &&
        (this.clonerOrigin.target === target || this.clonerOrigin.rawTarget === target) &&
        !this.clonerOrigin.spawned &&
        !this.isSpawningCloner
      ) {
        const deltaX = (target.left || 0) - this.clonerOrigin.left;
        const deltaY = (target.top || 0) - this.clonerOrigin.top;
        if (Math.hypot(deltaX, deltaY) > 3) {
          this.clonerOrigin.spawned = true;
          this.isSpawningCloner = true;

          const isCtrlDrag = Boolean(this.clonerOrigin.isCtrlDrag);
          const origGroupLeft = this.clonerOrigin.left;
          const origGroupTop = this.clonerOrigin.top;

          if (target.type === 'activeSelection') {
            const { fabric } = window;
            const children = target.getObjects().filter((it) => !it.omniLocked);
            let remaining = children.length;
            if (remaining === 0) {
              this.isSpawningCloner = false;
            }
            children.forEach((child) => {
              const matrix = child.calcTransformMatrix();
              const dec = fabric.util.qrDecompose(matrix);
              const center = new fabric.Point(dec.translateX - deltaX, dec.translateY - deltaY);
              const preDragPos = child.translateToOriginPoint(
                center,
                child.originX || 'left',
                child.originY || 'top'
              );

              child.clone((copyObj) => {
                delete copyObj.group;
                copyObj.group = null;
                if (copyObj.type === 'path') {
                  copyObj.objectCaching = false;
                  copyObj.statefullCache = false;
                  copyObj.noScaleCache = true;
                }
                stampOmniMetadata(copyObj, {
                  omniId: generateOmniId(child.omniType || 'clone'),
                  omniType: child.omniType,
                  brushType: child.brushType,
                  omniLocked: false,
                  infiniteCloner: child.infiniteCloner,
                  autoContrast: child.autoContrast,
                  baseStrokeColor: child.baseStrokeColor,
                  baseFillColor: child.baseFillColor,
                  disappearingInk: false,
                  perPixelTargetFind: child.perPixelTargetFind,
                  fixedStrokeWidth: child.fixedStrokeWidth,
                  arrowHeadStyle: child.arrowHeadStyle,
                  shapeMeta: child.shapeMeta ? JSON.parse(JSON.stringify(child.shapeMeta)) : null,
                  graphMeta: child.graphMeta ? JSON.parse(JSON.stringify(child.graphMeta)) : null,
                  tableMeta: child.tableMeta ? JSON.parse(JSON.stringify(child.tableMeta)) : null
                });
                copyObj.set({
                  left: preDragPos.x,
                  top: preDragPos.y,
                  scaleX: dec.scaleX,
                  scaleY: dec.scaleY,
                  angle: dec.angle,
                  originX: child.originX || 'left',
                  originY: child.originY || 'top'
                });
                if (copyObj.shapeMeta && typeof copyObj.shapeMeta.x1 === 'number') {
                  copyObj.shapeMeta.x1 -= deltaX;
                  copyObj.shapeMeta.y1 -= deltaY;
                  copyObj.shapeMeta.x2 -= deltaX;
                  copyObj.shapeMeta.y2 -= deltaY;
                  if (typeof copyObj.shapeMeta.cx === 'number') {
                    copyObj.shapeMeta.cx -= deltaX;
                    copyObj.shapeMeta.cy -= deltaY;
                  }
                  copyObj.shapeMeta.initLeft = copyObj.left;
                  copyObj.shapeMeta.initTop = copyObj.top;
                }
                copyObj.setCoords();
                applyObjectInteractionState(copyObj);
                this.canvas.add(copyObj);
                this.canvas.sendBackwards(copyObj);

                remaining -= 1;
                if (remaining <= 0) {
                  this.isSpawningCloner = false;
                  this.canvas.requestRenderAll();
                  if (this.onToast && isCtrlDrag) {
                    this.onToast(`Cloned ${children.length} item(s) via Ctrl+Drag`);
                  }
                }
              }, CUSTOM_FABRIC_PROPS);
            });
          } else {
            target.clone((anchoredCopy) => {
              delete anchoredCopy.group;
              anchoredCopy.group = null;
              if (anchoredCopy.type === 'path') {
                anchoredCopy.objectCaching = false;
                anchoredCopy.statefullCache = false;
                anchoredCopy.noScaleCache = true;
              }
              stampOmniMetadata(anchoredCopy, {
                omniId: generateOmniId(target.omniType || 'cloner'),
                omniType: target.omniType,
                brushType: target.brushType,
                omniLocked: false,
                infiniteCloner: isCtrlDrag ? Boolean(target.infiniteCloner) : true,
                autoContrast: target.autoContrast,
                baseStrokeColor: target.baseStrokeColor,
                baseFillColor: target.baseFillColor,
                disappearingInk: false,
                perPixelTargetFind: target.perPixelTargetFind,
                fixedStrokeWidth: target.fixedStrokeWidth,
                arrowHeadStyle: target.arrowHeadStyle,
                shapeMeta: target.shapeMeta ? JSON.parse(JSON.stringify(target.shapeMeta)) : null,
                graphMeta: target.graphMeta ? JSON.parse(JSON.stringify(target.graphMeta)) : null,
                tableMeta: target.tableMeta ? JSON.parse(JSON.stringify(target.tableMeta)) : null
              });
              anchoredCopy.set({
                left: origGroupLeft,
                top: origGroupTop,
                originX: target.originX,
                originY: target.originY
              });
              if (anchoredCopy.shapeMeta && typeof anchoredCopy.shapeMeta.x1 === 'number') {
                anchoredCopy.shapeMeta.x1 -= deltaX;
                anchoredCopy.shapeMeta.y1 -= deltaY;
                anchoredCopy.shapeMeta.x2 -= deltaX;
                anchoredCopy.shapeMeta.y2 -= deltaY;
                if (typeof anchoredCopy.shapeMeta.cx === 'number') {
                  anchoredCopy.shapeMeta.cx -= deltaX;
                  anchoredCopy.shapeMeta.cy -= deltaY;
                }
                anchoredCopy.shapeMeta.initLeft = origGroupLeft;
                anchoredCopy.shapeMeta.initTop = origGroupTop;
              }
              anchoredCopy.setCoords();

              if (!isCtrlDrag) {
                target.set({
                  omniId: generateOmniId(target.omniType || 'clone'),
                  infiniteCloner: false
                });
              } else {
                target.set({
                  omniId: generateOmniId(target.omniType || 'clone')
                });
              }
              applyObjectInteractionState(anchoredCopy);
              applyObjectInteractionState(target);

              this.canvas.add(anchoredCopy);
              this.canvas.sendBackwards(anchoredCopy);
              this.isSpawningCloner = false;
              this.updateSelectionTelemetry();
              this.canvas.requestRenderAll();
              if (this.onToast && isCtrlDrag) {
                this.onToast('Cloned item via Ctrl+Drag');
              }
            }, CUSTOM_FABRIC_PROPS);
          }
        }
      }
    });

    this.canvas.on('object:modified', (opt) => {
      let target = opt.target;
      if (target) {
        if (target.type === 'activeSelection' && typeof target.getObjects === 'function') {
          target.getObjects().forEach((child) => {
            if (isArrowObject(child)) this.syncArrowMetaWithPosition(child);
          });
        } else if (isArrowObject(target)) {
          this.syncArrowMetaWithPosition(target);
        }
      }
      if (target && target.shapeMeta && target.fixedStrokeWidth && !isArrowObject(target)) {
        target = rebakeScaledShapeGroup(this.canvas, target);
      }
      if (target) {
        this.checkElasticBoundsForObject(target);
      }
      this.activeMagneticGuides = [];
      this.updateSelectionTelemetry();
      historyManager.saveState('object:modified');
      this.scheduleThumbnailUpdate();
    });
  }

  clearHoldTimer(keepStatus = false) {
    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
      if (!keepStatus) {
        store.setState(
          { holdMenuStatus: 'Idle (Hold object 400ms or Right-Click)' },
          'hud:hold'
        );
      }
    }
    this.holdStartPos = null;
    this.holdTarget = null;
  }

  renderScreenSpaceOverlay(vpt) {
    const ctx = this.overlayCtx;
    if (!ctx) return;

    const dpr = this.overlayDpr || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.overlayCanvasEl.width / dpr, this.overlayCanvasEl.height / dpr);

    this.inkEngine.renderLiveStroke(ctx, vpt);

    const activeObj = this.canvas.getActiveObject();
    const arrowToHighlight =
      activeObj && isArrowObject(activeObj) && activeObj.shapeMeta && !activeObj.omniLocked
        ? activeObj
        : this.hoveredArrowObject &&
          this.hoveredArrowObject.shapeMeta &&
          !this.hoveredArrowObject.omniLocked
        ? this.hoveredArrowObject
        : null;
    if (arrowToHighlight) {
      this.syncArrowMetaWithPosition(arrowToHighlight);
      this.drawArrowAnchorsOverlay(ctx, arrowToHighlight.shapeMeta, vpt);
    }
    if (this.activeMagneticSnapPoint) {
      const zoom = vpt[0] || 1;
      const sx = this.activeMagneticSnapPoint.x * zoom + vpt[4];
      const sy = this.activeMagneticSnapPoint.y * zoom + vpt[5];
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, 13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#10b981';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.restore();
    }
    if (activeObj && isGraphObject(activeObj) && activeObj.graphMeta && !activeObj.omniLocked) {
      this.drawGraphAxisHandlesOverlay(ctx, activeObj.graphMeta, vpt);
    }

    // Minimalist Whitish '✕' Delete Button Anchored to the Right of the Top-Right Selection Corner.
    // Arrows are skipped: their head anchor lives at (or very near) that corner, so a click meant
    // for the endpoint could land on the ✕ and silently delete the arrow. The thin selection
    // quickbar already exposes Delete for arrows.
    this.activeDeleteBtnScreenPos = null;
    if (
      activeObj &&
      !activeObj.isEditing &&
      !isArrowObject(activeObj) &&
      !store.getState().footageMode
    ) {
      const selItems =
        activeObj.type === 'activeSelection' ? activeObj.getObjects() : [activeObj];
      const hasUnlocked = selItems.some((item) => !item.omniLocked);
      if (hasUnlocked) {
        activeObj.setCoords();
        const zoom = vpt[0] || 1;
        let topRightWorldX = (activeObj.left || 0) + (activeObj.width || 0) * (activeObj.scaleX || 1);
        let topRightWorldY = activeObj.top || 0;

        if (activeObj.aCoords && activeObj.aCoords.tl && activeObj.aCoords.br) {
          const xs = [
            activeObj.aCoords.tl.x,
            activeObj.aCoords.tr.x,
            activeObj.aCoords.br.x,
            activeObj.aCoords.bl.x
          ];
          const ys = [
            activeObj.aCoords.tl.y,
            activeObj.aCoords.tr.y,
            activeObj.aCoords.br.y,
            activeObj.aCoords.bl.y
          ];
          topRightWorldX = Math.max(...xs);
          topRightWorldY = Math.min(...ys);
        }

        const cornerScreenX = topRightWorldX * zoom + vpt[4];
        const cornerScreenY = topRightWorldY * zoom + vpt[5];

        const btnX = Math.max(
          20,
          Math.min(this.canvas.getWidth() - 16, cornerScreenX + 18)
        );
        const btnY = Math.max(
          16,
          Math.min(this.canvas.getHeight() - 20, cornerScreenY + 2)
        );
        const btnR = 9.5;
        this.activeDeleteBtnScreenPos = { x: btnX, y: btnY, r: btnR };

        ctx.save();
        ctx.beginPath();
        ctx.arc(btnX, btnY, btnR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(24, 24, 27, 0.72)';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.48)';
        ctx.stroke();

        ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        const d = 3.2;
        ctx.beginPath();
        ctx.moveTo(btnX - d, btnY - d);
        ctx.lineTo(btnX + d, btnY + d);
        ctx.moveTo(btnX + d, btnY - d);
        ctx.lineTo(btnX - d, btnY + d);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (Array.isArray(this.activeMagneticGuides) && this.activeMagneticGuides.length > 0) {
      const zoom = vpt[0] || 1;
      const toScreen = (wx, wy) => ({
        x: wx * zoom + vpt[4],
        y: wy * zoom + vpt[5]
      });
      ctx.save();
      this.activeMagneticGuides.forEach((g) => {
        const p1 = toScreen(g.x1, g.y1);
        const p2 = toScreen(g.x2, g.y2);
        ctx.beginPath();
        ctx.strokeStyle = g.color || '#0ea5e9';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      });
      ctx.restore();
    }

    if (this.hoverLineCurveCandidate) {
      const zoom = vpt[0] || 1;
      const hx = this.hoverLineCurveCandidate.x * zoom + vpt[4];
      const hy = this.hoverLineCurveCandidate.y * zoom + vpt[5];
      ctx.save();
      ctx.beginPath();
      ctx.arc(hx, hy, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', hx, hy + 0.5);
      ctx.restore();
    }

    const objects = this.canvas.getObjects();
    for (let i = 0; i < objects.length; i += 1) {
      const obj = objects[i];
      if (!obj.visible || obj.disappearingInk || (!obj.omniLocked && !obj.infiniteCloner)) {
        continue;
      }
      const br = obj.getBoundingRect(true, true);
      const badgeX = br.left + br.width - 6;
      const badgeY = br.top - 6;

      if (obj.omniLocked) {
        this.drawScreenBadge(ctx, badgeX, badgeY, 'lock', '#f59e0b', '#ffffff');
      } else if (obj.infiniteCloner) {
        this.drawScreenBadge(ctx, badgeX, badgeY, 'infinity', '#10b981', '#ffffff');
      }
    }

    if (!this.canvas.__omniPhysicsActive && this.marqueeStartWorld && this.marqueeEndWorld) {
      const zoom = vpt[0] || 1;
      const x1 = this.marqueeStartWorld.x * zoom + vpt[4];
      const y1 = this.marqueeStartWorld.y * zoom + vpt[5];
      const x2 = this.marqueeEndWorld.x * zoom + vpt[4];
      const y2 = this.marqueeEndWorld.y * zoom + vpt[5];
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      const w = maxX - minX;
      const h = maxY - minY;

      if (w > 2 || h > 2) {
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.fillRect(minX, minY, w, h);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(minX, minY, w, h);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  drawArrowAnchorsOverlay(ctx, meta, vpt) {
    const zoom = vpt[0] || 1;
    const toScreen = (wx, wy) => ({
      x: wx * zoom + vpt[4],
      y: wy * zoom + vpt[5]
    });

    const tailPt = toScreen(meta.x1, meta.y1);
    const headPt = toScreen(meta.x2, meta.y2);

    ctx.save();

    if (
      meta.shapeType !== 'straight-line' &&
      (!Array.isArray(meta.curvePoints) || meta.curvePoints.length === 0)
    ) {
      const midWx = typeof meta.cx === 'number' ? meta.cx : (meta.x1 + meta.x2) / 2;
      const midWy = typeof meta.cy === 'number' ? meta.cy : (meta.y1 + meta.y2) / 2;
      const curvePt = toScreen(midWx, midWy);
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.moveTo(tailPt.x, tailPt.y);
      ctx.lineTo(curvePt.x, curvePt.y);
      ctx.lineTo(headPt.x, headPt.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const isHoveringCurve = this.hoveredArrowAnchorName === 'curve';
      ctx.beginPath();
      ctx.arc(curvePt.x, curvePt.y, isHoveringCurve ? 9.5 : 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    if (Array.isArray(meta.curvePoints) && meta.curvePoints.length > 0) {
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.moveTo(tailPt.x, tailPt.y);
      meta.curvePoints.forEach((cp) => {
        const sp = toScreen(cp.x, cp.y);
        ctx.lineTo(sp.x, sp.y);
      });
      ctx.lineTo(headPt.x, headPt.y);
      ctx.stroke();
      ctx.setLineDash([]);

      meta.curvePoints.forEach((cp) => {
        const sp = toScreen(cp.x, cp.y);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      });
    }

    ctx.beginPath();
    ctx.arc(tailPt.x, tailPt.y, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#2563eb';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(headPt.x, headPt.y, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = '#2563eb';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.restore();
  }

  drawGraphAxisHandlesOverlay(ctx, graphMeta, vpt) {
    const zoom = vpt[0] || 1;
    const toScreen = (wx, wy) => ({
      x: wx * zoom + vpt[4],
      y: wy * zoom + vpt[5]
    });
    const pts = getGraphAxisEndpointsWorld(graphMeta);
    const handles = [
      { pt: toScreen(pts.rightX, pts.oy), label: '+' },
      { pt: toScreen(pts.leftX, pts.oy), label: '+' },
      { pt: toScreen(pts.ox, pts.topY), label: '+' },
      { pt: toScreen(pts.ox, pts.bottomY), label: '+' }
    ];

    ctx.save();
    handles.forEach((h) => {
      ctx.beginPath();
      ctx.arc(h.pt.x, h.pt.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#0ea5e9';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(h.label, h.pt.x, h.pt.y + 0.5);
    });
    ctx.restore();
  }

  drawScreenBadge(ctx, x, y, symbol, bgColor, textColor) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.strokeStyle = textColor;
    ctx.fillStyle = textColor;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (symbol === 'lock') {
      // Crisp vector padlock
      ctx.strokeRect(x - 3.5, y - 0.5, 7, 5);
      ctx.beginPath();
      ctx.arc(x, y - 0.5, 2.3, Math.PI, 0, false);
      ctx.stroke();
    } else {
      // Crisp vector infinity symbol
      ctx.beginPath();
      ctx.arc(x - 2.6, y, 2.1, 0, Math.PI * 2);
      ctx.moveTo(x + 4.7, y);
      ctx.arc(x + 2.6, y, 2.1, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  checkElasticBoundsForObject(obj) {
    if (!obj || obj.disappearingInk) return;
    const state = store.getState();
    const wb = { ...state.worldBounds };
    let expanded = false;

    obj.setCoords();
    const rect = obj.getBoundingRect(false, true);

    if (rect.left - wb.minX < ELASTIC_MARGIN_PX) {
      wb.minX -= ELASTIC_EXPAND_STEP_PX;
      expanded = true;
    }
    if (rect.top - wb.minY < ELASTIC_MARGIN_PX) {
      wb.minY -= ELASTIC_EXPAND_STEP_PX;
      expanded = true;
    }
    if (wb.maxX - (rect.left + rect.width) < ELASTIC_MARGIN_PX) {
      wb.maxX += ELASTIC_EXPAND_STEP_PX;
      expanded = true;
    }
    if (wb.maxY - (rect.top + rect.height) < ELASTIC_MARGIN_PX) {
      wb.maxY += ELASTIC_EXPAND_STEP_PX;
      expanded = true;
    }

    if (expanded) {
      const currentPage = store.getCurrentPage();
      if (currentPage) {
        currentPage.worldBounds = { ...wb };
      }
      store.setState({ worldBounds: wb }, 'world:expanded');
      this.gridRenderer.render(this.canvas.viewportTransform);
      if (this.onToast) {
        this.onToast(
          `Elastic Canvas Expanded (${wb.maxX - wb.minX}×${wb.maxY - wb.minY}px)`
        );
      }
    }
  }

  expandCanvasManually() {
    const state = store.getState();
    const wb = {
      minX: state.worldBounds.minX,
      minY: state.worldBounds.minY,
      maxX: state.worldBounds.maxX + ELASTIC_EXPAND_STEP_PX,
      maxY: state.worldBounds.maxY + ELASTIC_EXPAND_STEP_PX
    };
    const currentPage = store.getCurrentPage();
    if (currentPage) {
      currentPage.worldBounds = { ...wb };
    }
    store.setState({ worldBounds: wb }, 'world:expanded');
    this.gridRenderer.render(this.canvas.viewportTransform);
    if (this.onToast) {
      this.onToast(
        `Canvas Expanded to ${wb.maxX - wb.minX}×${wb.maxY - wb.minY}px`
      );
    }
  }

  bindViewportEvents() {
    window.addEventListener('resize', () => {
      this.resizeAllCanvases();
    });

    if (typeof ResizeObserver === 'function' && this.workspaceEl) {
      this.workspaceResizeObserver = new ResizeObserver(() => {
        this.resizeAllCanvases();
      });
      this.workspaceResizeObserver.observe(this.workspaceEl);
    }

    this.workspaceEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    this.workspaceEl.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (store.getState().viewportLocked) return;
        this.closeTableCellEditor();
        const delta = e.deltaY;
        let zoom = this.canvas.getZoom();
        zoom *= Math.pow(0.9985, delta);
        zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));

        const rect = this.boardCanvasEl.getBoundingClientRect();
        const point = new window.fabric.Point(e.clientX - rect.left, e.clientY - rect.top);
        this.canvas.zoomToPoint(point, zoom);
        this.syncViewportToStore();
      },
      { passive: false }
    );

    const upperEl = this.canvas.upperCanvasEl;

    // Capture-phase click/tap handler for:
    //  1. One-click '✕' Selection Delete Button
    //  2. Task 27: Capture-phase Line/Curve Anchor Dragging (prevents Fabric's _currentTransform from fighting the anchor!)
    //  3. Task 26: Shift+Z + Click-Drag on blank canvas to Zoom In (downward) / Zoom Out (upward)
    upperEl.addEventListener(
      'pointerdown',
      (e) => {
        if (
          this.activeDeleteBtnScreenPos &&
          (e.button === 0 || e.pointerType !== 'mouse')
        ) {
          // Never let the floating ✕ steal a press that is aimed at an arrow
          // endpoint/curve anchor (they can overlap for up-right arrows).
          const anchorUnderPress = this.findArrowAndAnchorNearClient(e.clientX, e.clientY);
          if (anchorUnderPress && anchorUnderPress.anchor) {
            // fall through to the anchor-drag handler below
          } else {
            const rect = this.boardCanvasEl.getBoundingClientRect();
            const sx = e.clientX - rect.left;
            const sy = e.clientY - rect.top;
            const { x, y, r } = this.activeDeleteBtnScreenPos;
            if (Math.hypot(sx - x, sy - y) <= r + 5) {
              e.preventDefault();
              e.stopPropagation();
              this.activeDeleteBtnScreenPos = null;
              this.deleteActiveSelection();
              return;
            }
          }
        }

        const curState = store.getState();
        if (
          e.button === 0 &&
          !this.isShiftZHeld &&
          !curState.isSpacePanning &&
          (curState.activeTool === 'select' || curState.activeTool === 'arrows')
        ) {
          const nearHit = this.findArrowAndAnchorNearClient(e.clientX, e.clientY);
          const allowAnchorDrag =
            nearHit &&
            nearHit.anchor &&
            nearHit.arrowObj &&
            (curState.activeTool === 'select' ||
              nearHit.anchor === 'curve' ||
              nearHit.anchor.startsWith('curvePoint:'));
          if (allowAnchorDrag) {
            e.preventDefault();
            e.stopPropagation();
            const targetArrow = nearHit.arrowObj;
            const hitAnchor = nearHit.anchor;
            this.canvas._currentTransform = null;
            this.canvas.setActiveObject(targetArrow);

            if (e.shiftKey && hitAnchor.startsWith('curvePoint:')) {
              const removeIdx = Number(hitAnchor.split(':')[1]);
              const nextPts = [...(targetArrow.shapeMeta.curvePoints || [])];
              nextPts.splice(removeIdx, 1);
              rebuildArrowFromAnchors(this.canvas, targetArrow, {
                ...targetArrow.shapeMeta,
                curvePoints: nextPts
              });
              this.canvas.requestRenderAll();
              historyManager.saveState('arrow:curve-point-removed');
              return;
            }

            this.activeArrowAnchor = hitAnchor;
            this.activeArrowObject = targetArrow;
            this.canvas.selection = false;
            try {
              upperEl.setPointerCapture(e.pointerId);
            } catch (_) {}

            const onWinMove = (moveEvt) => {
              if (!this.activeArrowAnchor || !this.activeArrowObject) return;
              const rect = this.boardCanvasEl.getBoundingClientRect();
              const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
              const zoom = vpt[0] || 1;
              const wx = (moveEvt.clientX - rect.left - vpt[4]) / zoom;
              const wy = (moveEvt.clientY - rect.top - vpt[5]) / zoom;
              this.applyArrowAnchorDrag(wx, wy, Boolean(moveEvt.shiftKey));
            };

            const onWinUp = () => {
              window.removeEventListener('pointermove', onWinMove);
              window.removeEventListener('pointerup', onWinUp);
              try {
                upperEl.releasePointerCapture(e.pointerId);
              } catch (_) {}
              if (this.activeArrowObject) {
                this.checkElasticBoundsForObject(this.activeArrowObject);
                this.updateSelectionTelemetry();
                historyManager.saveState(`arrow:anchor-${this.activeArrowAnchor}`);
                this.scheduleThumbnailUpdate();
              }
              this.activeArrowAnchor = null;
              this.activeArrowObject = null;
              this.activeMagneticSnapPoint = null;
              if (store.getState().activeTool === 'select' && !this.canvas.__omniPhysicsActive) {
                this.canvas.selection = true;
              }
              this.canvas.requestRenderAll();
            };

            window.addEventListener('pointermove', onWinMove);
            window.addEventListener('pointerup', onWinUp);
            return;
          }
        }

        if (this.isShiftZHeld && e.shiftKey && e.button === 0) {
          if (store.getState().viewportLocked) {
            if (this.onToast) {
              this.onToast('Canvas View is locked — unlock in Top Bar to zoom');
            }
            return;
          }
          const hitObj = this.canvas.findTarget(e, false);
          if (!hitObj) {
            e.preventDefault();
            e.stopPropagation();
            const rect = this.boardCanvasEl.getBoundingClientRect();
            this.shiftZZoomDrag = {
              pointerId: e.pointerId,
              startClientY: e.clientY,
              startZoom: this.canvas.getZoom() || 1,
              anchorPoint: new window.fabric.Point(
                e.clientX - rect.left,
                e.clientY - rect.top
              )
            };
            try {
              upperEl.setPointerCapture(e.pointerId);
            } catch (_) {}
            return;
          }
        }
      },
      { capture: true }
    );

    upperEl.addEventListener('pointerdown', (e) => {
      const state = store.getState();
      if (state.viewportLocked) return;

      this.touchCache.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.touchCache.size === 2) {
        if (
          document.body.classList.contains('mobile-perf-boost') ||
          this.app?.features?.get('mobile-performance')?.isTwoFingerGesture
        ) {
          return;
        }
        const pts = Array.from(this.touchCache.values());
        this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        return;
      }

      const isMiddleClick = e.button === 1;
      const shouldPan =
        state.activeTool === 'pan' || state.isSpacePanning || isMiddleClick;

      if (shouldPan) {
        this.isPanning = true;
        this.lastPanClientX = e.clientX;
        this.lastPanClientY = e.clientY;
        this.workspaceEl.classList.add('cursor-grabbing');
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (store.getState().viewportLocked) {
        this.isPanning = false;
        this.shiftZZoomDrag = null;
        return;
      }

      if (this.shiftZZoomDrag && e.pointerId === this.shiftZZoomDrag.pointerId) {
        e.preventDefault();
        const dy = e.clientY - this.shiftZZoomDrag.startClientY;
        // Moving cursor downward (dy > 0) zooms IN; moving cursor upward (dy < 0) zooms OUT
        const zoomFactor = Math.pow(1.0065, dy);
        const nextZoom = Math.max(
          MIN_ZOOM,
          Math.min(MAX_ZOOM, this.shiftZZoomDrag.startZoom * zoomFactor)
        );
        this.canvas.zoomToPoint(this.shiftZZoomDrag.anchorPoint, nextZoom);
        this.syncViewportToStoreThrottled();
        return;
      }

      if (this.touchCache.has(e.pointerId)) {
        this.touchCache.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.touchCache.size === 2) {
        if (
          document.body.classList.contains('mobile-perf-boost') ||
          this.app?.features?.get('mobile-performance')?.isTwoFingerGesture
        ) {
          return;
        }
        const pts = Array.from(this.touchCache.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;

        if (this.lastPinchDist && dist > 10) {
          const scaleFactor = dist / this.lastPinchDist;
          const nextZoom = Math.max(
            MIN_ZOOM,
            Math.min(MAX_ZOOM, this.canvas.getZoom() * scaleFactor)
          );
          const rect = this.boardCanvasEl.getBoundingClientRect();
          this.canvas.zoomToPoint(
            new window.fabric.Point(midX - rect.left, midY - rect.top),
            nextZoom
          );
          this.syncViewportToStoreThrottled();
        }
        this.lastPinchDist = dist;
        return;
      }

      if (!this.isPanning) return;
      const dx = e.clientX - this.lastPanClientX;
      const dy = e.clientY - this.lastPanClientY;
      this.lastPanClientX = e.clientX;
      this.lastPanClientY = e.clientY;

      const vpt = this.canvas.viewportTransform;
      vpt[4] += dx;
      vpt[5] += dy;
      this.canvas.setViewportTransform(vpt);
      this.syncViewportToStoreThrottled();
    });

    const endPanOrTouch = (e) => {
      if (this._syncVptRafId) {
        cancelAnimationFrame(this._syncVptRafId);
        this._syncVptRafId = null;
      }
      this.syncViewportToStore();
      if (this.shiftZZoomDrag && e.pointerId === this.shiftZZoomDrag.pointerId) {
        try {
          upperEl.releasePointerCapture(e.pointerId);
        } catch (_) {}
        this.shiftZZoomDrag = null;
      }
      this.touchCache.delete(e.pointerId);
      if (this.touchCache.size < 2) {
        this.lastPinchDist = null;
      }
      if (this.isPanning) {
        this.isPanning = false;
        this.workspaceEl.classList.remove('cursor-grabbing');
      }
    };

    window.addEventListener('pointerup', endPanOrTouch);
    window.addEventListener('pointercancel', endPanOrTouch);
  }

  syncViewportToStoreThrottled() {
    if (this._syncVptRafId) return;
    this._syncVptRafId = requestAnimationFrame(() => {
      this._syncVptRafId = null;
      this.syncViewportToStore();
    });
  }

  syncViewportToStore() {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const currentPage = store.getCurrentPage();
    if (currentPage) {
      currentPage.viewportTransform = [...vpt];
    }
    store.setState(
      {
        zoom: vpt[0],
        panX: Math.round(vpt[4]),
        panY: Math.round(vpt[5])
      },
      'viewport:changed'
    );
    this.canvas.requestRenderAll();
  }

  setZoomLevel(targetZoom) {
    if (store.getState().viewportLocked) {
      if (this.onToast) this.onToast('Canvas View is locked — unlock in Top Bar to zoom');
      return;
    }
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetZoom));
    const center = new window.fabric.Point(this.canvas.getWidth() / 2, this.canvas.getHeight() / 2);
    this.canvas.zoomToPoint(center, clamped);
    this.syncViewportToStore();
  }

  fitReferenceFrame(animate = false) {
    if (store.getState().viewportLocked) {
      if (animate && this.onToast) {
        this.onToast('Canvas View is locked — unlock in Top Bar to move/zoom');
      }
      return;
    }
    const w = this.canvas.getWidth();
    const h = this.canvas.getHeight();
    const refW = 1920;
    const refH = 1080;
    const pad = 48;
    const scaleX = (w - pad * 2) / refW;
    const scaleY = (h - pad * 2) / refH;
    const zoom = Math.max(MIN_ZOOM, Math.min(1.0, Math.min(scaleX, scaleY)));
    const panX = (w - refW * zoom) / 2;
    const panY = (h - refH * zoom) / 2;

    this.canvas.setViewportTransform([zoom, 0, 0, zoom, panX, panY]);
    this.syncViewportToStore();
    if (animate && this.onToast) {
      this.onToast('Centered 1920×1080 Standard Frame');
    }
  }

  panWorldCenterTo(worldX, worldY) {
    if (store.getState().viewportLocked) return;
    const zoom = this.canvas.getZoom();
    const w = this.canvas.getWidth();
    const h = this.canvas.getHeight();
    const panX = w / 2 - worldX * zoom;
    const panY = h / 2 - worldY * zoom;
    this.canvas.setViewportTransform([zoom, 0, 0, zoom, panX, panY]);
    this.syncViewportToStore();
  }

  healSelectedStrokesContrast() {
    if (!this.canvas) return;
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const state = store.getState();
    const targetNeutral = resolveAutoContrastColor(state.theme, state.customBgColor);
    const isDark = targetNeutral === NEUTRAL_LIGHT_INK;
    if (!isDark) return;

    const items =
      active.type === 'activeSelection' && typeof active.getObjects === 'function'
        ? active.getObjects()
        : [active];

    let mutated = false;
    items.forEach((item) => {
      if (!item) return;
      const isInk =
        item.omniType === 'ink' ||
        item.omniType === 'highlighter' ||
        item.smartAwarenessInking ||
        item.type === 'path';

      if (!isInk) return;

      if (item.autoContrast !== false) {
        if (item.stroke && (item.stroke === '#000000' || item.stroke === '#1e293b' || item.stroke === 'black')) {
          item.set('stroke', targetNeutral);
          mutated = true;
        }
        if (typeof item.fill === 'string' && (item.fill === '#000000' || item.fill === '#1e293b' || item.fill === 'black')) {
          item.set('fill', targetNeutral);
          mutated = true;
        }
      }
    });

    if (mutated) {
      this.canvas.requestRenderAll();
    }
  }

  updateSelectionTelemetry() {
    const active = this.canvas.getActiveObject();
    const cleanCount = this.canvas.getObjects().filter((o) => !o.disappearingInk).length;

    if (!active) {
      store.setState(
        {
          selectedCount: 0,
          selectedSummary: 'None',
          selectedFlags: {
            omniLocked: false,
            infiniteCloner: false,
            autoContrast: false,
            fixedStrokeWidth: true
          },
          objectCount: cleanCount
        },
        'selection:changed'
      );
      return;
    }

    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const omniLocked = items.every((i) => Boolean(i.omniLocked));
    const infiniteCloner = items.every((i) => Boolean(i.infiniteCloner));
    const autoContrast = items.every((i) => Boolean(i.autoContrast));
    const fixedStrokeWidth = items.every((i) => Boolean(i.fixedStrokeWidth));

    const labelType =
      items.length > 1
        ? `${items.length} objects`
        : items[0].omniType || items[0].type || 'object';

    const flagTokens = [];
    flagTokens.push(omniLocked ? 'LOCKED' : 'open');
    if (infiniteCloner) flagTokens.push('CLONER');
    if (autoContrast) flagTokens.push('AUTO');
    flagTokens.push(fixedStrokeWidth ? 'FixedW' : 'ScaleW');

    store.setState(
      {
        selectedCount: items.length,
        selectedSummary: `${labelType} [${flagTokens.join(' ')}]`,
        selectedFlags: {
          omniLocked,
          infiniteCloner,
          autoContrast,
          fixedStrokeWidth
        },
        objectCount: cleanCount
      },
      'selection:changed'
    );
  }

  deleteActiveSelection() {
    const active = this.canvas.getActiveObject();
    if (!active) return false;

    const targets = active.type === 'activeSelection' ? [...active.getObjects()] : [active];
    const unlockedTargets = targets.filter((obj) => !obj.omniLocked);

    if (unlockedTargets.length === 0) {
      if (this.onToast) this.onToast('Object is locked. Hold 400ms to unlock first.');
      return false;
    }

    this.canvas.discardActiveObject();
    unlockedTargets.forEach((obj) => {
      this.canvas.remove(obj);
    });
    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('object:deleted');
    this.scheduleThumbnailUpdate();
    return true;
  }

  cloneActiveSelection() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    cloneCanvasObject(this.canvas, active, 28, () => {
      this.updateSelectionTelemetry();
      historyManager.saveState('object:cloned');
      this.scheduleThumbnailUpdate();
    });
  }

  toggleLockActive() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const nextLocked = !items.every((i) => Boolean(i.omniLocked));

    items.forEach((obj) => {
      obj.set('omniLocked', nextLocked);
      if (nextLocked) {
        obj.set('infiniteCloner', false);
      }
      applyObjectInteractionState(obj);
    });

    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('object:lock-toggled');
  }

  toggleInfiniteClonerActive() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const nextCloner = !items.every((i) => Boolean(i.infiniteCloner));

    items.forEach((obj) => {
      obj.set('infiniteCloner', nextCloner);
      if (nextCloner) {
        obj.set('omniLocked', false);
      }
      applyObjectInteractionState(obj);
    });

    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('object:cloner-toggled');
  }

  toggleAutoContrastActive() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const nextContrast = !items.every((i) => Boolean(i.autoContrast));

    items.forEach((obj) => {
      obj.set('autoContrast', nextContrast);
    });

    applyThemeContrastToCanvas(this.canvas, store.getState().theme);
    this.updateSelectionTelemetry();
    historyManager.saveState('object:contrast-toggled');
  }

  /**
   * Recolors the active selection (ink strokes, text, tables, arrows, shapes and groups)
   * from the Note 3-style selection palette. Skips graphs, images, PDF slides and formulas.
   */
  recolorActiveSelection(rawColor, isAuto = false, saveHistory = true) {
    const active = this.canvas.getActiveObject();
    if (!active) return false;

    const stateNow = store.getState();
    const color = isAuto
      ? resolveAutoContrastColor(stateNow.theme, stateNow.customBgColor)
      : rawColor;
    if (!color) return false;

    const baseColor = isAuto ? NEUTRAL_DARK_INK : color;
    const isMulti = active.type === 'activeSelection';
    const items = isMulti ? active.getObjects() : [active];

    const skipTypes = new Set([
      'cartesian-graph',
      'interactive-table',
      'local-image',
      'pdf-slide',
      'latex-math',
      'chemical-equation'
    ]);

    const recolorLeaf = (obj) => {
      if (!obj) return false;
      const omni = String(obj.omniType || '');
      if (skipTypes.has(omni) || isGraphObject(obj) || obj.type === 'image') return false;

      if (obj.type === 'group' && typeof obj.getObjects === 'function') {
        let any = false;
        obj.getObjects().forEach((child) => {
          if (recolorLeaf(child)) any = true;
        });
        if (any) {
          obj.set({
            autoContrast: Boolean(isAuto),
            baseStrokeColor: baseColor,
            baseFillColor: baseColor
          });
          obj.dirty = true;
        }
        return any;
      }

      if (obj.type === 'i-text' || obj.type === 'textbox') {
        obj.set({
          fill: color,
          baseFillColor: baseColor,
          autoContrast: Boolean(isAuto)
        });
        obj.dirty = true;
        return true;
      }

      const hasFill =
        typeof obj.fill === 'string' && obj.fill !== 'transparent' && obj.fill !== 'none';
      const hasStroke =
        typeof obj.stroke === 'string' && obj.stroke !== 'transparent' && obj.stroke !== 'none';
      if (!hasFill && !hasStroke) return false;

      const updates = {
        autoContrast: Boolean(isAuto),
        baseStrokeColor: baseColor,
        baseFillColor: baseColor
      };
      if (hasStroke) updates.stroke = color;
      if (hasFill) updates.fill = color;
      obj.set(updates);
      obj.dirty = true;
      return true;
    };

    let changed = false;

    items.forEach((obj) => {
      if (!obj) return;

      if (isTableObject(obj) && obj.tableMeta) {
        // Rebuilding a table inside a multi-selection would break the group, so skip it there.
        if (isMulti) return;
        const rebuilt = buildInteractiveTableGroup({
          ...obj.tableMeta,
          autoContrast: Boolean(isAuto),
          textColor: color
        });
        rebuilt.set({
          left: obj.left,
          top: obj.top,
          scaleX: obj.scaleX,
          scaleY: obj.scaleY,
          angle: obj.angle || 0,
          flipX: Boolean(obj.flipX),
          flipY: Boolean(obj.flipY),
          omniId: obj.omniId
        });
        const idx = this.canvas.getObjects().indexOf(obj);
        this.canvas.remove(obj);
        this.canvas.insertAt(rebuilt, idx, false);
        this.canvas.setActiveObject(rebuilt);
        changed = true;
        return;
      }

      if (recolorLeaf(obj)) changed = true;
    });

    if (changed) {
      this.canvas.requestRenderAll();
      this.updateSelectionTelemetry();
      if (saveHistory) historyManager.saveState('selection:color');
    }
    return changed;
  }

  toggleFixedStrokeWidthActive() {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const items = active.type === 'activeSelection' ? active.getObjects() : [active];
    const nextFixed = !items.every((i) => Boolean(i.fixedStrokeWidth));

    items.forEach((obj) => {
      obj.set({
        fixedStrokeWidth: nextFixed,
        strokeUniform: nextFixed
      });
      if (obj.type === 'group' && typeof obj.getObjects === 'function') {
        obj.getObjects().forEach((child) => {
          child.set('strokeUniform', nextFixed);
        });
      }
      if (isArrowObject(obj) && obj.shapeMeta) {
        rebuildArrowFromAnchors(this.canvas, obj, obj.shapeMeta);
      }
    });

    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('object:fixed-width-toggled');
    if (this.onToast) {
      this.onToast(
        nextFixed
          ? 'Fixed Width ON (Arrow/Shape thickness stays fixed when extended)'
          : 'Scale Width ON (Arrow/Shape thickness scales proportionally when extended)'
      );
    }
  }

  reorderActiveLayer(direction) {
    const active = this.canvas.getActiveObject();
    if (!active) return;

    if (direction === 'bring-front') {
      this.canvas.bringToFront(active);
    } else if (direction === 'bring-forward') {
      this.canvas.bringForward(active);
    } else if (direction === 'send-backward') {
      this.canvas.sendBackwards(active);
    } else if (direction === 'send-back') {
      this.canvas.sendToBack(active);
    }

    this.canvas.requestRenderAll();
    historyManager.saveState(`layer:${direction}`);
    this.scheduleThumbnailUpdate();
  }

  flipActive(axis) {
    const active = this.canvas.getActiveObject();
    if (!active) return;

    if (axis === 'h') {
      active.set('flipX', !active.flipX);
    } else if (axis === 'v') {
      active.set('flipY', !active.flipY);
    }

    this.canvas.requestRenderAll();
    historyManager.saveState(`flip:${axis}`);
    this.scheduleThumbnailUpdate();
  }

  spawnTestShapes() {
    store.setState({ activeTool: 'select' }, 'tool:changed');
    seedDemoObjects(this.canvas);
    this.updateSelectionTelemetry();
    historyManager.saveState('seed:test-shapes');
    this.scheduleThumbnailUpdate();
    if (this.onToast) {
      this.onToast('Spawned 5 Interactive QA Test Shapes');
    }
  }

  copyActiveSelection() {
    const active = this.canvas.getActiveObject();
    if (!active) return false;
    const { fabric } = window;
    this.pasteGeneration = 0;

    active.setCoords();
    const selBounds = active.getBoundingRect(false, true);
    this.clipboardSelectionBounds = selBounds;

    const isMulti = active.type === 'activeSelection';
    const items = isMulti ? active.getObjects() : [active];

    this.clipboardSerialized = items.map((obj) => {
      const serialized = obj.toObject(CUSTOM_FABRIC_PROPS);
      if (isMulti) {
        // Convert group-relative ActiveSelection coordinates back into true World coordinates!
        const matrix = obj.calcTransformMatrix();
        const decomposed = fabric.util.qrDecompose(matrix);
        const center = new fabric.Point(decomposed.translateX, decomposed.translateY);
        const pos = obj.translateToOriginPoint(
          center,
          obj.originX || 'left',
          obj.originY || 'top'
        );
        serialized.left = pos.x;
        serialized.top = pos.y;
        serialized.scaleX = decomposed.scaleX;
        serialized.scaleY = decomposed.scaleY;
        serialized.angle = decomposed.angle;
      }
      return serialized;
    });

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText('__OMNIBOARD_CLIPBOARD__').catch(() => {});
    }
    if (this.onToast) {
      this.onToast(`Copied ${items.length} item(s) to clipboard (Ctrl+C)`);
    }
    return true;
  }

  pasteClipboardSelection() {
    if (!this.clipboardSerialized || this.clipboardSerialized.length === 0) return false;
    const { fabric } = window;
    this.pasteGeneration = (this.pasteGeneration || 0) + 1;

    // Place pasted items right next to the original selection (24px gap) so they are close by without overlapping!
    const baseW = this.clipboardSelectionBounds?.width || 80;
    const stepX = Math.max(36, Math.min(340, Math.round(baseW + 24)));
    const offsetX = stepX * this.pasteGeneration;
    const offsetY = 12 * this.pasteGeneration;

    fabric.util.enlivenObjects(this.clipboardSerialized, (enlivened) => {
      if (!enlivened || enlivened.length === 0) return;
      this.canvas.discardActiveObject();
      const pastedObjs = [];

      enlivened.forEach((cloned) => {
        cloned.set({
          left: (cloned.left || 0) + offsetX,
          top: (cloned.top || 0) + offsetY,
          omniId: generateOmniId(cloned.omniType || 'clone'),
          infiniteCloner: false,
          omniLocked: false
        });
        if (cloned.shapeMeta && typeof cloned.shapeMeta.x1 === 'number') {
          cloned.shapeMeta = {
            ...cloned.shapeMeta,
            x1: cloned.shapeMeta.x1 + offsetX,
            y1: cloned.shapeMeta.y1 + offsetY,
            x2: cloned.shapeMeta.x2 + offsetX,
            y2: cloned.shapeMeta.y2 + offsetY,
            cx: typeof cloned.shapeMeta.cx === 'number' ? cloned.shapeMeta.cx + offsetX : undefined,
            cy: typeof cloned.shapeMeta.cy === 'number' ? cloned.shapeMeta.cy + offsetY : undefined,
            curvePoints: Array.isArray(cloned.shapeMeta.curvePoints)
              ? cloned.shapeMeta.curvePoints.map((pt) => ({
                  x: pt.x + offsetX,
                  y: pt.y + offsetY
                }))
              : []
          };
        }
        if (cloned.graphMeta && typeof cloned.graphMeta.ox === 'number') {
          cloned.graphMeta = {
            ...cloned.graphMeta,
            ox: cloned.graphMeta.ox + offsetX,
            oy: cloned.graphMeta.oy + offsetY
          };
        }
        cloned.setCoords();
        applyObjectInteractionState(cloned);
        this.canvas.add(cloned);
        this.checkElasticBoundsForObject(cloned);
        pastedObjs.push(cloned);
      });

      if (pastedObjs.length === 1) {
        this.canvas.setActiveObject(pastedObjs[0]);
      } else if (pastedObjs.length > 1) {
        const sel = new fabric.ActiveSelection(pastedObjs, { canvas: this.canvas });
        this.canvas.setActiveObject(sel);
      }

      store.setState({ activeTool: 'select' }, 'tool:changed');
      this.canvas.requestRenderAll();
      this.updateSelectionTelemetry();
      historyManager.saveState('object:pasted');
      this.scheduleThumbnailUpdate();
      if (this.onToast) {
        this.onToast(`Pasted ${pastedObjs.length} item(s) beside original (Ctrl+V)`);
      }
    });
    return true;
  }

  duplicateActiveSelection() {
    if (this.copyActiveSelection()) {
      this.pasteClipboardSelection();
    }
  }

  groupActiveSelection() {
    const active = this.canvas.getActiveObject();
    if (!active || active.type !== 'activeSelection') {
      if (this.onToast) this.onToast('ℹ️ Select 2 or more objects first to group them (Ctrl+G)');
      return null;
    }
    const count = active.getObjects().length;
    const group = active.toGroup();
    stampOmniMetadata(group, {
      omniId: generateOmniId('user-group'),
      omniType: 'user-group',
      autoContrast: false,
      omniLocked: false,
      infiniteCloner: false,
      fixedStrokeWidth: false
    });
    group.set({ subTargetCheck: false, objectCaching: true, strokeUniform: false });
    if (typeof group.getObjects === 'function') {
      group.getObjects().forEach((child) => {
        child.set('strokeUniform', false);
        child.fixedStrokeWidth = false;
      });
    }
    applyObjectInteractionState(group);
    this.canvas.setActiveObject(group);
    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('object:grouped');
    this.scheduleThumbnailUpdate();
    if (this.onToast) {
      this.onToast(`Grouped ${count} objects into 1 unit (Ctrl+Shift+G to Ungroup)`);
    }
    return group;
  }

  ungroupActiveSelection() {
    const active = this.canvas.getActiveObject();
    if (!active || active.type !== 'group') return false;
    if (
      active.tableMeta ||
      active.graphMeta ||
      active.shapeMeta ||
      active.mindmapMeta ||
      active.chemMeta ||
      (active.omniType && active.omniType !== 'user-group' && active.omniType !== 'group')
    ) {
      if (this.onToast) this.onToast('Only user-created groups can be ungrouped');
      return false;
    }
    const items = active.getObjects();
    const activeSel = active.toActiveSelection();
    items.forEach((item) => {
      if (!item.omniId) item.omniId = generateOmniId(item.type || 'item');
      applyObjectInteractionState(item);
    });
    this.canvas.requestRenderAll();
    this.updateSelectionTelemetry();
    historyManager.saveState('object:ungrouped');
    this.scheduleThumbnailUpdate();
    if (this.onToast) {
      this.onToast(`Ungrouped into ${items.length} individual objects`);
    }
    return activeSel;
  }

  clearCurrentPage() {
    this.closeTableCellEditor(false);
    this.canvas.discardActiveObject();

    // Cleanly destroy all live 3D atom viewports and 3D models before clearing canvas
    window.__OMNIBOARD__?.features?.get?.('atomic-orbital-studio')?.destroyAllLiveAtomInstances?.();
    window.__OMNIBOARD__?.features?.get?.('model-3d-viewer')?.destroyAllInstances?.();
    document.querySelectorAll('.omni-live-atom-card, .omni-3d-card').forEach((el) => el.remove());
    document.body.classList.remove('omni-has-live-3d');
    const container = this.boardCanvasEl?.closest('.canvas-container');
    if (container) {
      container.style.backgroundColor = 'transparent';
      container.style.background = 'transparent';
    }

    this.canvas.clear();
    this.canvas.requestRenderAll();
    this.gridRenderer?.render?.();
    this.updateSelectionTelemetry();
    historyManager.saveState('page:cleared');
    this.scheduleThumbnailUpdate();
  }

  scheduleThumbnailUpdate() {
    store.setState({ autosaveStatus: 'Unsaved (2m)' }, 'autosave:status');

    // Debounce thumbnail capture & fabricJSON serialization to 2000ms after stroke/edit completion
    if (this.fastThumbTimer) clearTimeout(this.fastThumbTimer);
    this.fastThumbTimer = window.setTimeout(() => {
      this.captureCurrentPageSnapshot(true);
    }, 2000);

    // Batch heavy IndexedDB persistence to exactly 2 minutes (120,000ms)
    if (this.thumbTimer) clearTimeout(this.thumbTimer);
    this.thumbTimer = window.setTimeout(() => {
      this.captureCurrentPageSnapshot(true);
      this.persistFileDelta();
    }, 120000);
  }

  async manualSaveNow() {
    if (this.thumbTimer) {
      clearTimeout(this.thumbTimer);
      this.thumbTimer = null;
    }
    this.captureCurrentPageSnapshot(true);
    await this.persistFileDelta();
    if (this.onToast) {
      this.onToast('Saved File & Slides (Ctrl+S)');
    }
  }

  toggleInvertActiveOrPageSlides() {
    const active = this.canvas.getActiveObject();
    const allTargets = active
      ? active.type === 'activeSelection'
        ? active.getObjects()
        : [active]
      : this.canvas.getObjects();

    const imageTargets = allTargets.filter(
      (o) => o && (o.type === 'image' || o.omniType === 'pdf-slide')
    );

    if (imageTargets.length === 0) {
      if (this.onToast) {
        this.onToast('Select or import a PDF Slide / Book Page / Image to invert its colors');
      }
      return;
    }

    const nextInverted = !imageTargets.every((img) => Boolean(img.omniInverted));
    imageTargets.forEach((img) => {
      img.set('omniInverted', nextInverted);
      img.dirty = true;
    });

    this.canvas.requestRenderAll();
    historyManager.saveState('slide:invert-toggled');
    this.scheduleThumbnailUpdate();

    if (this.onToast) {
      this.onToast(
        nextInverted
          ? 'Inverted Book / Slide Colors for Dark Mode (Ctrl+Shift+I)'
          : 'Restored Original Book / Slide Colors'
      );
    }
  }

  captureCurrentPageSnapshot(includeThumbnail = false) {
    const currentPage = store.getCurrentPage();
    if (!currentPage || store.getState().isPageSwitching) return;

    currentPage.fabricJSON = historyManager.serializeCleanCanvas();
    currentPage.worldBounds = { ...store.getState().worldBounds };
    currentPage.viewportTransform = [...(this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62])];

    if (!includeThumbnail) {
      store.emit('pages:updated', store.getState().pages);
      return;
    }

    try {
      if (!this.cachedThumbCanvas) {
        this.cachedThumbCanvas = document.createElement('canvas');
        this.cachedThumbCanvas.width = 288;
        this.cachedThumbCanvas.height = 162;
      }
      const thumbCanvas = this.cachedThumbCanvas;
      const tCtx = thumbCanvas.getContext('2d');

      // 1. Draw the exact background color & grid from #grid-canvas
      if (this.gridCanvasEl && this.gridCanvasEl.width > 0) {
        tCtx.drawImage(this.gridCanvasEl, 0, 0, thumbCanvas.width, thumbCanvas.height);
      } else {
        tCtx.fillStyle = getComputedStyle(this.workspaceEl).backgroundColor || '#000000';
        tCtx.fillRect(0, 0, thumbCanvas.width, thumbCanvas.height);
      }

      // 2. Composite the committed strokes & objects from Fabric's lowerCanvasEl on top
      const boardSource = this.canvas.lowerCanvasEl || this.boardCanvasEl;
      if (boardSource && boardSource.width > 0) {
        tCtx.drawImage(boardSource, 0, 0, thumbCanvas.width, thumbCanvas.height);
      }

      currentPage.thumbnail = thumbCanvas.toDataURL('image/jpeg', 0.78);
      store.emit('pages:updated', store.getState().pages);
    } catch (_) {
      // Ignore thumbnail canvas errors
    }
  }

  switchToPage(targetIndex, forceReload = false) {
    const state = store.getState();
    if (targetIndex < 0 || targetIndex >= state.pages.length) {
      return;
    }
    if (!forceReload && targetIndex === state.currentPageIndex) {
      return;
    }

    this.closeTableCellEditor(true);
    this.hoveredArrowObject = null;
    this.hoveredArrowAnchorName = null;
    this.activeArrowObject = null;
    this.activeArrowAnchor = null;
    this.activeMagneticSnapPoint = null;
    this.hoverLineCurveCandidate = null;
    this.activeDeleteBtnScreenPos = null;

    if (!forceReload) {
      this.captureCurrentPageSnapshot(true);
    }

    document.querySelectorAll('.omni-live-atom-card, .omni-3d-card').forEach((el) => el.remove());
    store.setState({ isPageSwitching: true, currentPageIndex: targetIndex }, 'page:switching');

    const targetPage = state.pages[targetIndex];

    const finishSwitch = () => {
      const vpt = targetPage.viewportTransform || [1, 0, 0, 1, 47, 62];
      const pageTheme =
        targetPage.theme === 'sepia' ? 'pureblack' : targetPage.theme || state.theme;
      const pageCustomBg = targetPage.customBgColor || state.customBgColor || '#1e1b4b';
      const pageGrid = targetPage.grid || state.grid;
      const pageGridSize = targetPage.gridSize || state.gridSize;
      const pageGridThickness = Number(targetPage.gridThickness || state.gridThickness || 1.8);

      document.body.className = `theme-${pageTheme}`;
      if (pageTheme === 'custom') {
        document.documentElement.style.setProperty('--bg-board', pageCustomBg);
      } else {
        document.documentElement.style.removeProperty('--bg-board');
      }
      store.state.customBgColor = pageCustomBg;

      const container = this.boardCanvasEl?.closest('.canvas-container');
      if (container) {
        container.style.backgroundColor = 'transparent';
        container.style.background = 'transparent';
      }

      this.canvas.setViewportTransform(vpt);
      this.canvas.getObjects().forEach((obj) => applyObjectInteractionState(obj));
      applyThemeContrastToCanvas(this.canvas, pageTheme);
      this.canvas.discardActiveObject();

      store.setState(
        {
          isPageSwitching: false,
          theme: pageTheme,
          customBgColor: pageCustomBg,
          grid: pageGrid,
          gridSize: pageGridSize,
          gridThickness: pageGridThickness,
          worldBounds: {
            ...(targetPage.worldBounds || { minX: -600, minY: -500, maxX: 2520, maxY: 1580 })
          },
          zoom: vpt[0],
          panX: Math.round(vpt[4]),
          panY: Math.round(vpt[5])
        },
        'page:switched'
      );

      historyManager.ensurePageStack(targetPage.id);
      historyManager.recordInitialState(targetPage.id);
      this.updateSelectionTelemetry();
      this.canvas.requestRenderAll();
      this.renderScreenSpaceOverlay(vpt);
      this.gridRenderer?.render?.();
    };

    if (targetPage.fabricJSON) {
      const jsonPayload =
        typeof targetPage.fabricJSON === 'object'
          ? JSON.stringify(targetPage.fabricJSON)
          : targetPage.fabricJSON;
      this.canvas.loadFromJSON(jsonPayload, finishSwitch);
    } else {
      this.canvas.clear();
      finishSwitch();
    }
  }

  addNewPage(afterIndex = null) {
    this.captureCurrentPageSnapshot();
    const state = store.getState();
    const baseIdx =
      typeof afterIndex === 'number' && !Number.isNaN(afterIndex)
        ? afterIndex
        : (state.currentPageIndex ?? 0);
    const insertIdx = Math.max(0, Math.min(state.pages.length, baseIdx + 1));
    const newPage = store.createPageDescriptor(state.pages.length + 1);
    const updatedPages = [...state.pages];
    updatedPages.splice(insertIdx, 0, newPage);
    store.setState({ pages: updatedPages }, 'pages:updated');
    this.switchToPage(insertIdx, true);
  }

  duplicatePage(index = store.getState().currentPageIndex) {
    this.captureCurrentPageSnapshot();
    const state = store.getState();
    const sourcePage = state.pages[index];
    if (!sourcePage) return;

    const dupPage = store.createPageDescriptor(state.pages.length + 1);
    dupPage.name = `${sourcePage.name} (Copy)`;
    dupPage.theme = sourcePage.theme;
    dupPage.customBgColor = sourcePage.customBgColor;
    dupPage.grid = sourcePage.grid;
    dupPage.gridSize = sourcePage.gridSize;
    dupPage.fabricJSON = sourcePage.fabricJSON;
    dupPage.thumbnail = sourcePage.thumbnail;
    dupPage.worldBounds = { ...sourcePage.worldBounds };
    dupPage.viewportTransform = [...(sourcePage.viewportTransform || [1, 0, 0, 1, 47, 62])];

    historyManager.clonePageStack(sourcePage.id, dupPage.id, dupPage.fabricJSON);

    const updatedPages = [...state.pages];
    updatedPages.splice(index + 1, 0, dupPage);
    store.setState({ pages: updatedPages }, 'pages:updated');
    this.switchToPage(index + 1, true);
  }

  movePage(index, direction) {
    const state = store.getState();
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= state.pages.length) return;

    const updatedPages = [...state.pages];
    const [moved] = updatedPages.splice(index, 1);
    updatedPages.splice(targetIndex, 0, moved);

    let nextCurrent = state.currentPageIndex;
    if (state.currentPageIndex === index) {
      nextCurrent = targetIndex;
    } else if (index < state.currentPageIndex && targetIndex >= state.currentPageIndex) {
      nextCurrent -= 1;
    } else if (index > state.currentPageIndex && targetIndex <= state.currentPageIndex) {
      nextCurrent += 1;
    }

    store.setState(
      {
        pages: updatedPages,
        currentPageIndex: nextCurrent
      },
      'pages:updated'
    );
    this.persistFileDelta();
  }

  deletePage(index) {
    const state = store.getState();
    if (state.pages.length <= 1) {
      this.clearCurrentPage();
      return;
    }

    const pageToDelete = state.pages[index];
    if (pageToDelete) {
      historyManager.deletePageStack(pageToDelete.id);
    }

    const updatedPages = state.pages.filter((_, idx) => idx !== index);
    const nextIndex = Math.min(state.currentPageIndex, updatedPages.length - 1);

    store.setState(
      {
        pages: updatedPages,
        currentPageIndex: nextIndex
      },
      'pages:updated'
    );
    this.switchToPage(nextIndex, true);
  }
}

export default BoardManager;