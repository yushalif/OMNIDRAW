/**
 * OmniBoard PWA — Sections G & H Feature Plugin:
 *  - Section G: Multi-Page PDF Document Import (pdf.js v3.11.174) as Locked Background Slides
 *  - Section H: Uniform-Dimension 1920×1080 Multi-Page PDF Export (jsPDF v2.5.1)
 *
 * Allowed imports: ../core/state.js, ../core/history.js, ../canvas/custom-objects.js, ../canvas/grid-renderer.js
 */
import { store, resolveBoardTheme } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  applyThemeContrastToCanvas,
  generateOmniId
} from '../canvas/custom-objects.js';
import { GridRenderer } from '../canvas/grid-renderer.js';

const PDFJS_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const JSPDF_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

const EXPORT_WIDTH = 1920;
const EXPORT_HEIGHT = 1080;
const EXPORT_RETINA_MULTIPLIER = 2; // 3840x2160 high-DPI composite

function ensurePdfPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('pdfSlideMeta')) {
    CUSTOM_FABRIC_PROPS.push('pdfSlideMeta');
  }
}

function loadScriptOnce(id, src) {
  return new Promise((resolve) => {
    const existing = document.getElementById(id);
    if (existing) {
      if (existing.getAttribute('data-loaded') === 'true') {
        resolve(true);
      } else {
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
      }
      return;
    }
    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      script.setAttribute('data-loaded', 'true');
      resolve(true);
    };
    script.onerror = () => {
      console.warn(`[OmniBoard PDF] Failed to load CDN script: ${src}`);
      resolve(false);
    };
    document.head.appendChild(script);
  });
}

function injectPdfPluginStyles() {
  if (document.getElementById('omniboard-pdf-plugin-styles')) return;
  const style = document.createElement('style');
  style.id = 'omniboard-pdf-plugin-styles';
  style.textContent = `
    .pdf-progress-modal {
      position: fixed;
      inset: 0;
      background: rgba(2, 6, 23, 0.78);
      z-index: 9850;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      backdrop-filter: blur(8px);
    }
    .pdf-progress-card {
      width: min(440px, 92vw);
      background: var(--bg-panel);
      border: 1.5px solid rgba(56, 189, 248, 0.55);
      border-radius: 16px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.68);
    }
    .pdf-progress-title {
      font-size: 14.5px;
      font-weight: 800;
      color: #38bdf8;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .pdf-progress-status {
      font-size: 12px;
      color: var(--text-primary);
      font-weight: 600;
    }
    .pdf-progress-track {
      width: 100%;
      height: 9px;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(56, 189, 248, 0.35);
      border-radius: 999px;
      overflow: hidden;
    }
    .pdf-progress-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #2563eb 0%, #38bdf8 100%);
      transition: width 0.15s ease;
    }
    .pdf-top-btn-group {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
  `;
  document.head.appendChild(style);
}

export class PdfImportExportFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.toolbar = omniApp.toolbar;
    this.onToast = omniApp.showStatusToast;
    this.isBusy = false;

    ensurePdfPropsRegistered();
    injectPdfPluginStyles();
    this.createHiddenFileInputAndModal();
    this.injectUIButtons();
  }

  async ensurePdfJsLoaded() {
    if (!window.pdfjsLib) {
      await loadScriptOnce('omni-pdfjs-cdn', PDFJS_CDN_URL);
    }
    if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
    }
    return Boolean(window.pdfjsLib);
  }

  async ensureJsPdfLoaded() {
    if (!window.jspdf) {
      await loadScriptOnce('omni-jspdf-cdn', JSPDF_CDN_URL);
    }
    return Boolean(window.jspdf && window.jspdf.jsPDF);
  }

  createHiddenFileInputAndModal() {
    if (!document.getElementById('input-import-pdf-file')) {
      const fileInput = document.createElement('input');
      fileInput.id = 'input-import-pdf-file';
      fileInput.type = 'file';
      fileInput.accept = '.pdf,application/pdf';
      fileInput.className = 'hidden';
      document.body.appendChild(fileInput);
      this.pdfFileInput = fileInput;

      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (file) {
          await this.importPdfDocument(file);
        }
      });
    } else {
      this.pdfFileInput = document.getElementById('input-import-pdf-file');
    }

    if (!document.getElementById('pdf-progress-modal')) {
      const modal = document.createElement('div');
      modal.id = 'pdf-progress-modal';
      modal.className = 'pdf-progress-modal hidden';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-live', 'polite');
      modal.innerHTML = `
        <div class="pdf-progress-card">
          <div id="pdf-progress-title" class="pdf-progress-title">📄 Processing PDF Document...</div>
          <div id="pdf-progress-status" class="pdf-progress-status">Preparing...</div>
          <div class="pdf-progress-track">
            <div id="pdf-progress-fill" class="pdf-progress-fill"></div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      this.progressModalEl = modal;
      this.progressTitleEl = document.getElementById('pdf-progress-title');
      this.progressStatusEl = document.getElementById('pdf-progress-status');
      this.progressFillEl = document.getElementById('pdf-progress-fill');
    }
  }

  showProgress(title, statusText, percent = 0) {
    if (!this.progressModalEl) return;
    this.progressModalEl.classList.remove('hidden');
    if (this.progressTitleEl) this.progressTitleEl.textContent = title;
    if (this.progressStatusEl) this.progressStatusEl.textContent = statusText;
    if (this.progressFillEl) {
      this.progressFillEl.style.width = `${Math.max(4, Math.min(100, Math.round(percent)))}%`;
    }
  }

  hideProgress() {
    if (!this.progressModalEl) return;
    this.progressModalEl.classList.add('hidden');
  }

  injectUIButtons() {
    // 1. Inject "📄 Import PDF" & "📥 Export PDF" buttons in the Top Bar (Left cluster, right after Files button)
    const topBarLeft = document.querySelector('#top-bar .top-bar-left');
    if (topBarLeft && !document.getElementById('btn-top-import-pdf')) {
      const importBtn = document.createElement('button');
      importBtn.id = 'btn-top-import-pdf';
      importBtn.type = 'button';
      importBtn.className = 'top-pill-btn';
      importBtn.title = 'Import Multi-Page PDF Document as Locked Background Slides (Section G)';
      importBtn.innerHTML = `<span>📄</span><span>Import PDF</span>`;
      importBtn.addEventListener('click', () => {
        if (this.pdfFileInput && !this.isBusy) {
          this.pdfFileInput.click();
        }
      });

      const exportBtn = document.createElement('button');
      exportBtn.id = 'btn-top-export-pdf';
      exportBtn.type = 'button';
      exportBtn.className = 'top-pill-btn top-pill-blue';
      exportBtn.title = 'Export All Board Pages as Uniform 1920×1080 Landscape PDF (Section H)';
      exportBtn.innerHTML = `<span>📥</span><span>Export PDF</span>`;
      exportBtn.addEventListener('click', () => {
        if (!this.isBusy) {
          this.exportBoardToUniformPdf();
        }
      });

      const libraryBtn = document.getElementById('btn-open-library');
      if (libraryBtn && libraryBtn.nextSibling) {
        topBarLeft.insertBefore(exportBtn, libraryBtn.nextSibling);
        topBarLeft.insertBefore(importBtn, exportBtn);
      } else {
        topBarLeft.append(importBtn, exportBtn);
      }
    }

    // 2. Also inject "📄 Import PDF" & "📥 Export PDF" inside the File Library Modal (#library-modal)
    const libraryExportGroup = document.querySelector('#library-modal .library-export-group');
    if (libraryExportGroup && !document.getElementById('btn-lib-import-pdf')) {
      const libImportBtn = document.createElement('button');
      libImportBtn.id = 'btn-lib-import-pdf';
      libImportBtn.type = 'button';
      libImportBtn.className = 'top-pill-btn';
      libImportBtn.title = 'Import local .pdf document across board pages';
      libImportBtn.innerHTML = `<span>📄 Import PDF</span>`;
      libImportBtn.addEventListener('click', () => {
        const libModal = document.getElementById('library-modal');
        if (libModal) libModal.classList.add('hidden');
        if (this.pdfFileInput && !this.isBusy) {
          this.pdfFileInput.click();
        }
      });

      const libExportBtn = document.createElement('button');
      libExportBtn.id = 'btn-lib-export-pdf';
      libExportBtn.type = 'button';
      libExportBtn.className = 'top-pill-btn top-pill-blue';
      libExportBtn.title = 'Download all board pages as a 1920×1080 PDF file';
      libExportBtn.innerHTML = `<span>📥 Export PDF (1080p)</span>`;
      libExportBtn.addEventListener('click', () => {
        const libModal = document.getElementById('library-modal');
        if (libModal) libModal.classList.add('hidden');
        if (!this.isBusy) {
          this.exportBoardToUniformPdf();
        }
      });

      libraryExportGroup.prepend(libImportBtn, libExportBtn);
    }
  }

  /**
   * ============================================================================
   * SECTION G: Multi-Page PDF Document Import (pdf.js)
   * ============================================================================
   */
  async importPdfDocument(file) {
    if (!file || this.isBusy) return;
    this.isBusy = true;

    try {
      this.showProgress('📄 Importing PDF Document...', 'Loading PDF.js engine...', 5);
      const loaded = await this.ensurePdfJsLoaded();
      if (!loaded || !window.pdfjsLib) {
        throw new Error('Mozilla PDF.js library could not be loaded.');
      }

      // Save current page state before importing
      this.boardManager.captureCurrentPageSnapshot();

      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer });
      const pdfDoc = await loadingTask.promise;
      const numPages = pdfDoc.numPages;

      if (!numPages || numPages < 1) {
        throw new Error('The selected PDF file contains 0 pages.');
      }

      const state = store.getState();
      const updatedPages = [...state.pages];

      // Determine whether the current page is empty (or only has initial demo shapes) so Page 1 of the PDF can use it
      const currentObjects = this.canvas.getObjects().filter((o) => !o.disappearingInk);
      const isCurrentPageOnlyDemo =
        currentObjects.length === 0 ||
        currentObjects.every((o) => String(o.omniType || '').startsWith('test-'));

      let firstImportedPageIndex = updatedPages.length;
      if (isCurrentPageOnlyDemo) {
        firstImportedPageIndex = state.currentPageIndex;
      }

      const cleanDocName = file.name.replace(/\.pdf$/i, '').slice(0, 28);

      for (let pageNum = 1; pageNum <= numPages; pageNum += 1) {
        const pct = Math.round(((pageNum - 1) / numPages) * 88) + 8;
        this.showProgress(
          `📄 Importing "${cleanDocName}"`,
          `Rendering Slide ${pageNum} of ${numPages} at High-DPI...`,
          pct
        );

        const pdfPage = await pdfDoc.getPage(pageNum);
        // Render at 2.0x scale for crisp equations and small textbook typography
        const baseViewport = pdfPage.getViewport({ scale: 1.0 });
        const targetRenderScale = Math.min(
          2.6,
          Math.max(1.6, Math.max(EXPORT_WIDTH / baseViewport.width, EXPORT_HEIGHT / baseViewport.height) * 1.35)
        );
        const renderViewport = pdfPage.getViewport({ scale: targetRenderScale });

        const offCanvas = document.createElement('canvas');
        offCanvas.width = Math.floor(renderViewport.width);
        offCanvas.height = Math.floor(renderViewport.height);
        const offCtx = offCanvas.getContext('2d');

        // Fill white slide paper backing so transparent PDFs remain readable on dark board themes
        offCtx.fillStyle = '#ffffff';
        offCtx.fillRect(0, 0, offCanvas.width, offCanvas.height);

        await pdfPage.render({
          canvasContext: offCtx,
          viewport: renderViewport
        }).promise;

        const slideDataUrl = offCanvas.toDataURL('image/jpeg', 0.92);

        // Fit slide neatly inside the 1920×1080 Standard Reference Frame with a 24px margin
        const pad = 24;
        const maxW = EXPORT_WIDTH - pad * 2;
        const maxH = EXPORT_HEIGHT - pad * 2;
        const fitScale = Math.min(maxW / offCanvas.width, maxH / offCanvas.height);
        const placedW = offCanvas.width * fitScale;
        const placedH = offCanvas.height * fitScale;
        const placedLeft = Math.round((EXPORT_WIDTH - placedW) / 2);
        const placedTop = Math.round((EXPORT_HEIGHT - placedH) / 2);

        const slideFabricJsonObj = await this.buildPagePayloadWithPdfSlide({
          slideDataUrl,
          imgWidth: offCanvas.width,
          imgHeight: offCanvas.height,
          left: placedLeft,
          top: placedTop,
          scaleX: Number(fitScale.toFixed(5)),
          scaleY: Number(fitScale.toFixed(5)),
          pageNum,
          totalSlides: numPages,
          docName: cleanDocName
        });

        // Generate thumbnail for the sidebar
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = 307;
        thumbCanvas.height = 173;
        const tCtx = thumbCanvas.getContext('2d');
        tCtx.fillStyle = '#f8fafc';
        tCtx.fillRect(0, 0, thumbCanvas.width, thumbCanvas.height);
        const tScale = Math.min(
          thumbCanvas.width / EXPORT_WIDTH,
          thumbCanvas.height / EXPORT_HEIGHT
        );
        tCtx.drawImage(
          offCanvas,
          placedLeft * tScale,
          placedTop * tScale,
          placedW * tScale,
          placedH * tScale
        );
        const thumbDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.75);

        const targetIdx =
          pageNum === 1 && isCurrentPageOnlyDemo
            ? firstImportedPageIndex
            : updatedPages.length;

        const pageDesc =
          pageNum === 1 && isCurrentPageOnlyDemo
            ? { ...updatedPages[firstImportedPageIndex] }
            : store.createPageDescriptor(targetIdx + 1);

        pageDesc.name = `Slide ${pageNum} (${cleanDocName.slice(0, 12)})`;
        pageDesc.fabricJSON = JSON.stringify(slideFabricJsonObj);
        pageDesc.thumbnail = thumbDataUrl;
        pageDesc.worldBounds = { minX: -600, minY: -500, maxX: 2520, maxY: 1580 };

        if (pageNum === 1 && isCurrentPageOnlyDemo) {
          historyManager.deletePageStack(pageDesc.id);
          updatedPages[firstImportedPageIndex] = pageDesc;
        } else {
          updatedPages.push(pageDesc);
        }
      }

      this.showProgress('📄 Finalizing Slides...', 'Loading imported slides onto board...', 98);

      store.setState(
        {
          pages: updatedPages
        },
        'pages:updated'
      );

      this.boardManager.switchToPage(firstImportedPageIndex, true);
      setTimeout(() => {
        this.boardManager.fitReferenceFrame(false);
      }, 60);

      await this.boardManager.persistFileDelta();

      if (this.onToast) {
        this.onToast(
          `📄 Imported ${numPages} PDF Slide(s) — Locked as background so you can draw & erase freely on top!`
        );
      }
    } catch (err) {
      console.error('[OmniBoard PDF Import Error]:', err);
      if (this.onToast) {
        this.onToast(`⚠ PDF Import failed: ${err.message || err}`);
      }
    } finally {
      this.hideProgress();
      this.isBusy = false;
    }
  }

  buildPagePayloadWithPdfSlide({
    slideDataUrl,
    imgWidth,
    imgHeight,
    left,
    top,
    scaleX,
    scaleY,
    pageNum,
    totalSlides,
    docName
  }) {
    return new Promise((resolve) => {
      const { fabric } = window;
      fabric.Image.fromURL(slideDataUrl, (imgObj) => {
        imgObj.set({
          left,
          top,
          width: imgWidth,
          height: imgHeight,
          scaleX,
          scaleY,
          originX: 'left',
          originY: 'top'
        });

        stampOmniMetadata(imgObj, {
          omniId: generateOmniId('pdf_slide'),
          omniType: 'pdf-slide',
          omniLocked: true, // Locked so eraser & accidental drags ignore the slide (can unlock via 400ms Hold Menu)
          infiniteCloner: false,
          autoContrast: false
        });

        imgObj.set('pdfSlideMeta', {
          docName,
          pageNum,
          totalSlides
        });

        applyObjectInteractionState(imgObj);

        const serializedObj = imgObj.toObject(CUSTOM_FABRIC_PROPS);
        resolve({
          version: '5.3.0',
          objects: [serializedObj]
        });
      });
    });
  }

  /**
   * ============================================================================
   * SECTION H: Uniform-Dimension (1920×1080) Multi-Page PDF Export (jsPDF)
   * ============================================================================
   */
  async exportBoardToUniformPdf() {
    if (this.isBusy) return;
    this.isBusy = true;

    // Save current page's live state and viewport before iterating pages
    this.boardManager.closeTableCellEditor?.(true);
    this.boardManager.captureCurrentPageSnapshot();

    const state = store.getState();
    const pages = state.pages || [];
    if (pages.length === 0) {
      this.isBusy = false;
      return;
    }

    const savedPageIndex = state.currentPageIndex;
    const savedVpt = this.canvas.viewportTransform
      ? [...this.canvas.viewportTransform]
      : [1, 0, 0, 1, 47, 62];
    const savedWidth = this.canvas.getWidth();
    const savedHeight = this.canvas.getHeight();
    const savedTheme = state.theme;
    const savedCustomBg = state.customBgColor;
    const savedGrid = state.grid;
    const savedGridSize = state.gridSize;
    const savedGridThickness = state.gridThickness;

    try {
      this.showProgress('📥 Exporting 1920×1080 PDF...', 'Loading jsPDF engine...', 5);
      const loaded = await this.ensureJsPdfLoaded();
      if (!loaded || !window.jspdf?.jsPDF) {
        throw new Error('jsPDF library could not be loaded.');
      }

      const { jsPDF } = window.jspdf;
      // Uniform 1920×1080 (16:9 Full HD) landscape PDF
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [EXPORT_WIDTH, EXPORT_HEIGHT],
        hotfixes: ['px_scaling'],
        compress: true
      });

      // Offscreen high-DPI compositor canvas (3840×2160)
      const compCanvas = document.createElement('canvas');
      compCanvas.width = EXPORT_WIDTH * EXPORT_RETINA_MULTIPLIER;
      compCanvas.height = EXPORT_HEIGHT * EXPORT_RETINA_MULTIPLIER;
      const compCtx = compCanvas.getContext('2d');

      // Offscreen procedural grid canvas (1920×1080)
      const offGridCanvas = document.createElement('canvas');
      const offGridRenderer = new GridRenderer(offGridCanvas);
      offGridRenderer.dpr = EXPORT_RETINA_MULTIPLIER;
      offGridRenderer.resize(EXPORT_WIDTH, EXPORT_HEIGHT);

      // Mute normal canvas after:render side-effects during batch export
      this.boardManager.isExportingThumbnail = true;
      store.state.isPageSwitching = true;

      for (let i = 0; i < pages.length; i += 1) {
        const p = pages[i];
        const pct = Math.round(((i + 0.2) / pages.length) * 88) + 8;
        this.showProgress(
          '📥 Exporting Uniform 1920×1080 PDF...',
          `Compositing Page ${i + 1} of ${pages.length} (${p.name || `Page ${i + 1}`})...`,
          pct
        );

        await this.loadPageIntoCanvasForExport(p);

        const pageThemeId = p.theme === 'sepia' ? 'pureblack' : p.theme || savedTheme;
        const pageCustomBg = p.customBgColor || savedCustomBg || '#1e1b4b';
        const pageGrid = p.grid || savedGrid || 'square';
        const pageGridSize = Number(p.gridSize || savedGridSize || 50);
        const pageGridThickness = Number(p.gridThickness || savedGridThickness || 1.8);

        store.state.theme = pageThemeId;
        store.state.customBgColor = pageCustomBg;
        store.state.grid = pageGrid;
        store.state.gridSize = pageGridSize;
        store.state.gridThickness = pageGridThickness;

        applyThemeContrastToCanvas(this.canvas, pageThemeId);

        // Compute optimal framing: defaults to exact 1920×1080 [0,0 -> 1920,1080],
        // or expands smoothly if the user drew outside the 1920×1080 frame so zero ink is ever clipped!
        const exportVpt = this.computeUniformExportViewportTransform();

        // 1. Render Theme Background + Procedural Grid at exportVpt (without dashed elastic boundary lines)
        this.renderCleanBackgroundAndGrid(
          offGridRenderer,
          exportVpt,
          pageThemeId,
          pageCustomBg,
          pageGrid,
          pageGridSize,
          pageGridThickness
        );

        // 2. Render Fabric.js Vector Ink, Shapes, Graphs, Tables, LaTeX Math & PDF Slides at 1920×1080 (2x Retina)
        this.canvas.discardActiveObject();
        this.canvas.setDimensions({ width: EXPORT_WIDTH, height: EXPORT_HEIGHT });
        this.canvas.setViewportTransform(exportVpt);
        this.canvas.renderAll();

        const fabricLayerDataUrl = this.canvas.toDataURL({
          format: 'png',
          multiplier: EXPORT_RETINA_MULTIPLIER,
          enableRetinaScaling: false
        });

        const fabricImg = await this.loadImageFromUrl(fabricLayerDataUrl);

        // 3. Composite Background/Grid + Fabric Layer onto the 3840×2160 master canvas
        compCtx.clearRect(0, 0, compCanvas.width, compCanvas.height);
        compCtx.drawImage(offGridCanvas, 0, 0, compCanvas.width, compCanvas.height);
        compCtx.drawImage(fabricImg, 0, 0, compCanvas.width, compCanvas.height);

        const finalPageJpeg = compCanvas.toDataURL('image/jpeg', 0.94);

        if (i > 0) {
          pdf.addPage([EXPORT_WIDTH, EXPORT_HEIGHT], 'landscape');
        }
        pdf.addImage(finalPageJpeg, 'JPEG', 0, 0, EXPORT_WIDTH, EXPORT_HEIGHT, undefined, 'FAST');
      }

      this.showProgress('📥 Saving PDF File...', 'Generating download...', 98);

      const cleanTitle = (state.currentFileTitle || 'OmniBoard_Notes')
        .replace(/[^a-z0-9_-]+/gi, '_')
        .replace(/^_+|_+$/g, '');
      pdf.save(`${cleanTitle || 'OmniBoard'}_1080p.pdf`);

      if (this.onToast) {
        this.onToast(`📥 Exported ${pages.length} Page(s) to Uniform 1920×1080 PDF!`);
      }
    } catch (err) {
      console.error('[OmniBoard PDF Export Error]:', err);
      if (this.onToast) {
        this.onToast(`⚠ PDF Export failed: ${err.message || err}`);
      }
    } finally {
      // Restore exact live board state, dimensions, and active page
      store.state.theme = savedTheme;
      store.state.customBgColor = savedCustomBg;
      store.state.grid = savedGrid;
      store.state.gridSize = savedGridSize;
      store.state.gridThickness = savedGridThickness;
      store.state.isPageSwitching = false;
      this.boardManager.isExportingThumbnail = false;

      this.canvas.setDimensions({ width: savedWidth, height: savedHeight });
      this.boardManager.switchToPage(savedPageIndex, true);
      this.canvas.setViewportTransform(savedVpt);
      this.boardManager.syncViewportToStore();

      this.hideProgress();
      this.isBusy = false;
    }
  }

  loadPageIntoCanvasForExport(pageDesc) {
    return new Promise((resolve) => {
      if (!pageDesc || !pageDesc.fabricJSON) {
        this.canvas.clear();
        resolve();
        return;
      }
      const jsonPayload =
        typeof pageDesc.fabricJSON === 'object'
          ? JSON.stringify(pageDesc.fabricJSON)
          : pageDesc.fabricJSON;
      this.canvas.loadFromJSON(jsonPayload, () => {
        this.canvas.getObjects().forEach((obj) => applyObjectInteractionState(obj));
        resolve();
      });
    });
  }

  /**
   * Computes a viewportTransform for a 1920×1080 export frame:
   * - If all objects lie within the standard [0, 0, 1920, 1080] frame, returns identity [1, 0, 0, 1, 0, 0].
   * - If the user expanded the canvas and drew outside [0, 0, 1920, 1080], smoothly scales and centers
   *   the union bounding box into 1920×1080 so zero notes are ever cut off.
   */
  computeUniformExportViewportTransform() {
    const objs = this.canvas.getObjects().filter((o) => o.visible && !o.disappearingInk);
    if (objs.length === 0) {
      return [1, 0, 0, 1, 0, 0];
    }

    // Reset viewportTransform temporarily so getBoundingRect(true, true) returns pure world coordinates
    this.canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);

    let minX = 0;
    let minY = 0;
    let maxX = EXPORT_WIDTH;
    let maxY = EXPORT_HEIGHT;

    objs.forEach((obj) => {
      obj.setCoords();
      const br = obj.getBoundingRect(true, true);
      if (br.left < minX) minX = br.left;
      if (br.top < minY) minY = br.top;
      if (br.left + br.width > maxX) maxX = br.left + br.width;
      if (br.top + br.height > maxY) maxY = br.top + br.height;
    });

    const spanW = maxX - minX;
    const spanH = maxY - minY;

    // If everything fits inside the standard 1920x1080 frame (within 4px tolerance), use 1:1 identity
    if (minX >= -4 && minY >= -4 && maxX <= EXPORT_WIDTH + 4 && maxY <= EXPORT_HEIGHT + 4) {
      return [1, 0, 0, 1, 0, 0];
    }

    const pad = 36;
    const scaleX = (EXPORT_WIDTH - pad * 2) / spanW;
    const scaleY = (EXPORT_HEIGHT - pad * 2) / spanH;
    const zoom = Math.min(1.0, Math.min(scaleX, scaleY));
    const centerX = minX + spanW / 2;
    const centerY = minY + spanH / 2;
    const panX = EXPORT_WIDTH / 2 - centerX * zoom;
    const panY = EXPORT_HEIGHT / 2 - centerY * zoom;

    return [zoom, 0, 0, zoom, panX, panY];
  }

  renderCleanBackgroundAndGrid(
    gridRenderer,
    vpt,
    themeId,
    customBgColor,
    gridMode,
    gridSize,
    gridThickness
  ) {
    const ctx = gridRenderer.ctx;
    const theme = resolveBoardTheme(themeId, customBgColor);
    const zoom = vpt[0] || 1;
    const panX = vpt[4] || 0;
    const panY = vpt[5] || 0;
    const dpr = gridRenderer.dpr || EXPORT_RETINA_MULTIPLIER;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);

    const worldLeft = -panX / zoom;
    const worldTop = -panY / zoom;
    const worldRight = (EXPORT_WIDTH - panX) / zoom;
    const worldBottom = (EXPORT_HEIGHT - panY) / zoom;

    ctx.translate(panX, panY);
    ctx.scale(zoom, zoom);

    const step = Number(gridSize) || 50;
    const thickness = Number(gridThickness) || 1.8;

    if (gridMode === 'square') {
      gridRenderer.drawSquareGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    } else if (gridMode === 'dot') {
      gridRenderer.drawDotGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    } else if (gridMode === 'ruled') {
      gridRenderer.drawRuledGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    } else if (gridMode === 'isometric') {
      gridRenderer.drawIsometricGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    } else if (gridMode === 'music') {
      gridRenderer.drawMusicGrid(ctx, worldLeft, worldTop, worldRight, worldBottom, zoom, step, theme, thickness);
    }

    ctx.restore();
  }

  loadImageFromUrl(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = url;
    });
  }
}

export function initPdfImportExport(omniApp) {
  return new PdfImportExportFeature(omniApp);
}

export default initPdfImportExport;