/**
 * OmniBoard PWA — Section I Feature Plugin (True-Vector SVG & On-Canvas Re-Edit Edition):
 * 1. Rich Text & Interactive Table Font Family Selector (6 Classroom & STEM Fonts)
 * 2. True-Vector Interactive Visual LaTeX Math & Problem Editor (∑ Math)
 *    - Compiles LaTeX into 100% pure vector <svg> paths via MathJax v3 (tex-svg-full, fontCache: 'none')
 *      so equations never pixelate at any zoom level!
 *    - Precision Click-to-Caret placement inside <math-field>
 *    - Floating "✏️ Edit Math Equation" pill above any selected math object on the canvas + Double-Click re-editing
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
  isTableObject,
  buildInteractiveTableGroup,
  generateOmniId
} from '../canvas/custom-objects.js';

export const CLASSROOM_FONTS = [
  { id: 'Inter, system-ui, sans-serif', label: 'Inter / Sans (UI Default)' },
  { id: "'Times New Roman', Georgia, serif", label: 'Times / Academic Serif' },
  { id: "'JetBrains Mono', monospace", label: 'JetBrains Mono (Code)' },
  { id: "'Comic Sans MS', 'Chalkboard SE', cursive", label: 'Comic / Classroom Chalk' },
  { id: "Cambria, 'Palatino Linotype', serif", label: 'Cambria / Math Serif' },
  { id: 'Georgia, serif', label: 'Georgia (Presentation)' }
];

export const LATEX_PRESETS = [
  { label: 'Quadratic Formula', latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
  { label: 'Gaussian Integral', latex: '\\int_{0}^{\\infty} e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}' },
  { label: 'Euler / Summation', latex: '\\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6}' },
  {
    label: '2×2 Matrix',
    latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} \\begin{pmatrix} x \\\\ y \\end{pmatrix} = \\begin{pmatrix} e \\\\ f \\end{pmatrix}'
  },
  { label: 'System of Equations', latex: '\\begin{cases} 2x + 3y = 13 \\\\ x - y = 1 \\end{cases}' },
  { label: 'Limit Definition', latex: "f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}" },
  { label: 'Physics Kinematics', latex: 's = u t + \\frac{1}{2} a t^2, \\quad v^2 = u^2 + 2as' }
];

export const QUICK_MATH_SYMBOLS = [
  { label: 'a/b', insert: '\\frac{#@}{#?}', title: 'Fraction' },
  { label: '√x', insert: '\\sqrt{#0}', title: 'Square Root' },
  { label: 'ⁿ√x', insert: '\\sqrt[#?]{#0}', title: 'Nth Root' },
  { label: 'xⁿ', insert: '^{#?}', title: 'Superscript / Exponent' },
  { label: 'xₙ', insert: '_{#?}', title: 'Subscript' },
  { label: '∫', insert: '\\int_{#?}^{#?}', title: 'Definite Integral' },
  { label: '∑', insert: '\\sum_{n=1}^{\\infty}', title: 'Summation' },
  { label: 'lim', insert: '\\lim_{x \\to 0}', title: 'Limit' },
  { label: '±', insert: '\\pm ', title: 'Plus-Minus' },
  { label: '∞', insert: '\\infty ', title: 'Infinity' },
  { label: 'π', insert: '\\pi ', title: 'Pi' },
  { label: 'θ', insert: '\\theta ', title: 'Theta' },
  { label: 'α', insert: '\\alpha ', title: 'Alpha' },
  { label: 'β', insert: '\\beta ', title: 'Beta' },
  { label: 'Δ', insert: '\\Delta ', title: 'Delta' },
  { label: '≠', insert: '\\neq ', title: 'Not Equal' },
  { label: '≤', insert: '\\leq ', title: 'Less or Equal' },
  { label: '≥', insert: '\\geq ', title: 'Greater or Equal' },
  { label: '→', insert: '\\rightarrow ', title: 'Right Arrow' },
  { label: '⇒', insert: '\\Rightarrow ', title: 'Implies' },
  { label: '[M]', insert: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', title: '2x2 Matrix' },
  { label: '{=', insert: '\\begin{cases} x + y = 1 \\\\ x - y = 0 \\end{cases}', title: 'Cases / System' }
];

export function isLatexMathObject(obj) {
  if (!obj) return false;
  return obj.omniType === 'latex-math' || Boolean(obj.mathMeta);
}

function ensureCustomFabricPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('mathMeta')) {
    CUSTOM_FABRIC_PROPS.push('mathMeta');
  }
  if (!CUSTOM_FABRIC_PROPS.includes('fontFamily')) {
    CUSTOM_FABRIC_PROPS.push('fontFamily');
  }
}

function loadStylesheetOnce(id, href) {
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = href;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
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
      console.warn(`[OmniBoard Section I] CDN script failed to load: ${src}`);
      resolve(false);
    };
    document.head.appendChild(script);
  });
}

export async function ensureMathJaxVectorEngine() {
  if (window.MathJax && typeof window.MathJax.tex2svgPromise === 'function') {
    return true;
  }
  if (!window.MathJax) {
    window.MathJax = {
      tex: {
        inlineMath: [['$', '$'], ['\\(', '\\)']],
        packages: { '[+]': ['ams', 'color', 'mhchem', 'autoload'] }
      },
      svg: {
        fontCache: 'none' // Emits pure standalone <path> vectors without external <defs>
      },
      startup: {
        typeset: false
      }
    };
  }
  await loadScriptOnce(
    'omni-mathjax-svg-js',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg-full.js'
  );
  if (window.MathJax && window.MathJax.startup && window.MathJax.startup.promise) {
    try {
      await window.MathJax.startup.promise;
    } catch (_) {}
  }
  return Boolean(window.MathJax && typeof window.MathJax.tex2svgPromise === 'function');
}

/**
 * Compiles a LaTeX expression (and optional prompt) into a 100% pure Vector SVG data URL
 * so Fabric.js renders mathematical vectors at any zoom level without raster pixelation!
 */
export async function compileLatexToVectorSvgDataUrl({
  latex,
  problemPrompt = '',
  fontSize = 28,
  color = '#1e293b'
}) {
  const hasMathJax = await ensureMathJaxVectorEngine();
  if (hasMathJax && window.MathJax.tex2svgPromise) {
    try {
      const lines = String(latex || '')
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);

      let combinedTex = lines.length > 1
        ? `\\begin{aligned} ${lines.map((l) => `${l}`).join(' \\\\ ')} \\end{aligned}`
        : lines[0] || '';

      if (problemPrompt && problemPrompt.trim()) {
        const cleanPrompt = problemPrompt.trim().replace(/%/g, '\\%');
        combinedTex = `\\begin{array}{l} \\text{${cleanPrompt}} \\\\[6pt] \\displaystyle ${combinedTex} \\end{array}`;
      }

      const wrapper = await window.MathJax.tex2svgPromise(combinedTex, { display: true });
      const svgEl = wrapper.querySelector('svg');
      if (svgEl) {
        const exToPx = Math.max(10, fontSize * 0.52);
        const wEx = parseFloat(svgEl.getAttribute('width') || '10') || 10;
        const hEx = parseFloat(svgEl.getAttribute('height') || '3') || 3;
        const padX = 16;
        const padY = 12;
        const logicalWidth = Math.max(48, Math.ceil(wEx * exToPx) + padX * 2);
        const logicalHeight = Math.max(32, Math.ceil(hEx * exToPx) + padY * 2);

        svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        svgEl.setAttribute('width', `${logicalWidth}`);
        svgEl.setAttribute('height', `${logicalHeight}`);
        svgEl.style.color = color;

        // Replace currentColor with explicit stroke/fill color so standalone SVG image always renders in the exact theme color
        let svgString = new XMLSerializer().serializeToString(svgEl);
        svgString = svgString.replace(/currentColor/g, color);

        const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
        return {
          dataUrl: svgDataUrl,
          isVectorSvg: true,
          logicalWidth,
          logicalHeight
        };
      }
    } catch (err) {
      console.warn('[OmniBoard Vector MathJax] Fallback to KaTeX:', err);
    }
  }
  return null;
}

function injectSectionIStyles() {
  const existing = document.getElementById('omniboard-section-i-styles');
  if (existing) existing.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-section-i-styles';
  style.textContent = `
    .ML__keyboard,
    div.ML__keyboard,
    #mathlive-suggestion-popover {
      z-index: 99995 !important;
    }
    .omni-font-select-wrap {
      background: rgba(0, 0, 0, 0.32);
      border: 1px solid var(--border-subtle);
      border-radius: 10px;
      height: 30px;
      padding: 0 9px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .omni-font-select-label {
      font-size: 11px;
      font-weight: 700;
      color: var(--text-secondary);
    }
    .omni-font-select {
      background: transparent;
      color: #f8fafc;
      border: none;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      outline: none;
      max-width: 170px;
    }
    .omni-font-select option {
      background: #1e1f22;
      color: #f8fafc;
      padding: 4px;
    }
    .latex-math-modal {
      position: fixed;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: min(680px, 95vw);
      max-height: 86vh;
      background: var(--bg-panel);
      border: 1.5px solid rgba(56, 189, 248, 0.55);
      border-radius: 18px;
      padding: 16px 18px;
      z-index: 9400;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.68);
      backdrop-filter: blur(16px);
      overflow-y: auto;
    }
    .latex-modal-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1px solid var(--border-subtle);
      padding-bottom: 10px;
    }
    .latex-modal-title {
      font-size: 15px;
      font-weight: 800;
      color: #38bdf8;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .latex-modal-subtitle {
      font-size: 11px;
      color: var(--text-secondary);
      margin-top: 3px;
      line-height: 1.35;
    }
    .latex-section-label {
      font-size: 10.5px;
      font-weight: 800;
      color: #93c5fd;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .latex-visual-field-wrap {
      background: #0b1120;
      border: 2px solid #38bdf8;
      border-radius: 12px;
      padding: 12px 16px;
      min-height: 78px;
      display: flex;
      align-items: center;
      cursor: text;
      box-shadow: inset 0 2px 12px rgba(0, 0, 0, 0.6);
    }
    .latex-visual-field-wrap math-field {
      width: 100%;
      font-size: 25px;
      color: #f8fafc !important;
      background: transparent !important;
      border: none;
      outline: none;
      cursor: text !important;
      user-select: text !important;
      -webkit-user-select: text !important;
      touch-action: auto !important;
      --hue: 199;
      --caret-color: #38bdf8;
      --text-font-family: 'Cambria', 'Times New Roman', serif;
      --contains-highlight-background-color: rgba(56, 189, 248, 0.16);
      --highlight-background-color: rgba(37, 99, 235, 0.38);
      --selection-background-color: rgba(56, 189, 248, 0.35);
      --selection-color: #ffffff;
      --placeholder-color: #38bdf8;
      --placeholder-opacity: 0.85;
      --smart-fence-color: #93c5fd;
      --smart-fence-opacity: 0.8;
      --latex-color: #38bdf8;
    }
    .latex-raw-textarea {
      width: 100%;
      min-height: 58px;
      max-height: 120px;
      resize: vertical;
      background: rgba(15, 23, 42, 0.82);
      color: #e2e8f0;
      border: 1px solid rgba(148, 163, 184, 0.35);
      border-radius: 10px;
      padding: 8px 11px;
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 1.45;
      outline: none;
      user-select: text;
      -webkit-user-select: text;
    }
    .latex-problem-input {
      width: 100%;
      background: rgba(15, 23, 42, 0.82);
      color: #f8fafc;
      border: 1px solid rgba(148, 163, 184, 0.35);
      border-radius: 10px;
      padding: 7px 11px;
      font-family: var(--font-sans);
      font-size: 12.5px;
      outline: none;
      user-select: text;
      -webkit-user-select: text;
    }
    .latex-symbol-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(46px, 1fr));
      gap: 5px;
    }
    .latex-sym-btn {
      background: var(--bg-pill);
      color: #f8fafc;
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      height: 30px;
      font-family: var(--font-mono);
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.12s ease;
    }
    .latex-sym-btn:hover {
      background: rgba(59, 130, 246, 0.28);
      border-color: #38bdf8;
    }
    .latex-presets-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .latex-footer-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding-top: 8px;
      border-top: 1px solid var(--border-subtle);
    }
    .latex-controls-left, .latex-actions-right {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    /* Floating On-Canvas Edit Pill for Selected Math Equation */
    .omni-math-floating-edit-pill {
      position: fixed;
      z-index: 880;
      background: rgba(15, 23, 42, 0.94);
      border: 1.5px solid #38bdf8;
      border-radius: 999px;
      padding: 4px 10px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(8px);
    }
    #omni-katex-render-stage {
      position: fixed;
      left: -9999px;
      top: -9999px;
      pointer-events: none;
      z-index: -1;
      padding: 14px 20px;
      display: inline-block;
      background: transparent;
    }
  `;
  document.head.appendChild(style);
}

export class LatexMathAndFontsFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.toolbar = omniApp.toolbar;
    this.onToast = omniApp.showStatusToast;

    this.currentFontFamily = CLASSROOM_FONTS[0].id;
    this.editingMathTarget = null;
    this.isSyncingFields = false;

    ensureCustomFabricPropsRegistered();
    injectSectionIStyles();
    this.preloadMathCDNs();
    this.injectFontSelectorUI();
    this.injectDockMathButtonAndModal();
    this.injectFloatingEditPill();
    this.patchDefaultTextAndTableSpawners();
    this.bindCanvasAndThemeEvents();
  }

  async preloadMathCDNs() {
    loadStylesheetOnce(
      'omni-katex-css',
      'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css'
    );
    loadStylesheetOnce(
      'omni-mathlive-css',
      'https://unpkg.com/mathlive@0.101.0/dist/mathlive-static.css'
    );

    await Promise.all([
      ensureMathJaxVectorEngine(),
      loadScriptOnce(
        'omni-katex-js',
        'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js'
      ),
      loadScriptOnce(
        'omni-html2canvas-js',
        'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
      ),
      loadScriptOnce(
        'omni-mathlive-js',
        'https://unpkg.com/mathlive@0.101.0/dist/mathlive.min.js'
      )
    ]);
  }

  injectFontSelectorUI() {
    const textTableBar = document.getElementById('text-table-options-bar');
    if (!textTableBar || document.getElementById('select-text-font-family')) return;

    const wrap = document.createElement('div');
    wrap.className = 'omni-font-select-wrap';
    wrap.title = 'Select Font Family for Rich Text & Interactive Tables';

    const label = document.createElement('span');
    label.className = 'omni-font-select-label';
    label.textContent = 'Font';

    const select = document.createElement('select');
    select.id = 'select-text-font-family';
    select.className = 'omni-font-select';
    select.setAttribute('aria-label', 'Font Family');

    CLASSROOM_FONTS.forEach((f) => {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = f.label;
      opt.style.fontFamily = f.id;
      select.appendChild(opt);
    });

    wrap.append(label, select);
    textTableBar.insertBefore(wrap, textTableBar.firstChild);
    this.fontSelectEl = select;

    select.addEventListener('change', (e) => {
      const chosenFont = e.target.value;
      this.currentFontFamily = chosenFont;
      store.setState({ textFontFamily: chosenFont }, 'ink:config');

      const active = this.canvas.getActiveObject();
      if (!active) return;

      if (active.type === 'i-text' || active.type === 'textbox' || active.type === 'text') {
        active.set('fontFamily', chosenFont);
        active.initDimensions?.();
        active.setCoords();
        this.canvas.requestRenderAll();
        historyManager.saveState('text:fontfamily');
        this.boardManager.scheduleThumbnailUpdate();
        if (this.onToast) this.onToast('🔤 Updated Rich Text Font Family');
      } else if (isTableObject(active) && active.tableMeta) {
        this.applyFontFamilyToTable(active, chosenFont, true);
        if (this.onToast) this.onToast('🔤 Updated Table Font Family');
      }
    });
  }

  applyFontFamilyToTable(tableObj, fontFamily, saveHistory = true) {
    if (!tableObj || !isTableObject(tableObj) || !tableObj.tableMeta) return tableObj;
    const nextMeta = { ...tableObj.tableMeta, fontFamily };
    const rebuilt = buildInteractiveTableGroup(nextMeta);
    this.syncTableGroupFontFamily(rebuilt, fontFamily);
    rebuilt.set({
      left: tableObj.left,
      top: tableObj.top,
      scaleX: tableObj.scaleX,
      scaleY: tableObj.scaleY,
      omniId: tableObj.omniId,
      omniLocked: tableObj.omniLocked,
      infiniteCloner: tableObj.infiniteCloner
    });
    rebuilt.setCoords();
    const idx = this.canvas.getObjects().indexOf(tableObj);
    this.canvas.remove(tableObj);
    if (idx >= 0) {
      this.canvas.insertAt(rebuilt, idx, false);
    } else {
      this.canvas.add(rebuilt);
    }
    this.canvas.setActiveObject(rebuilt);
    this.canvas.requestRenderAll();
    if (saveHistory) {
      historyManager.saveState('table:fontfamily');
      this.boardManager.scheduleThumbnailUpdate();
    }
    return rebuilt;
  }

  syncTableGroupFontFamily(tableGroup, fontFamily) {
    if (!tableGroup) return;
    if (tableGroup.tableMeta) {
      tableGroup.tableMeta.fontFamily = fontFamily;
    }
    if (typeof tableGroup.getObjects === 'function') {
      tableGroup.getObjects().forEach((child) => {
        if (child.type === 'text' || child.type === 'i-text') {
          child.set('fontFamily', fontFamily);
        }
      });
      tableGroup.dirty = true;
    }
  }

  patchDefaultTextAndTableSpawners() {
    const origSpawnText = this.boardManager.spawnDefaultText.bind(this.boardManager);
    this.boardManager.spawnDefaultText = (worldX = null, worldY = null) => {
      const textObj = origSpawnText(worldX, worldY);
      if (textObj && this.currentFontFamily) {
        textObj.set('fontFamily', this.currentFontFamily);
        this.canvas.requestRenderAll();
      }
      return textObj;
    };

    const origSpawnTable = this.boardManager.spawnDefaultTable.bind(this.boardManager);
    this.boardManager.spawnDefaultTable = (worldX = null, worldY = null) => {
      const tableObj = origSpawnTable(worldX, worldY);
      if (tableObj && this.currentFontFamily) {
        this.syncTableGroupFontFamily(tableObj, this.currentFontFamily);
        this.canvas.requestRenderAll();
      }
      return tableObj;
    };

    const origCloseCellEditor = this.boardManager.closeTableCellEditor.bind(this.boardManager);
    this.boardManager.closeTableCellEditor = (commit = true) => {
      const resultTable = origCloseCellEditor(commit);
      if (resultTable && resultTable.tableMeta?.fontFamily) {
        this.syncTableGroupFontFamily(resultTable, resultTable.tableMeta.fontFamily);
        this.canvas.requestRenderAll();
      }
      return resultTable;
    };
  }

  injectFloatingEditPill() {
    const oldPill = document.getElementById('omni-math-floating-edit-pill');
    if (oldPill) oldPill.remove();

    const pill = document.createElement('div');
    pill.id = 'omni-math-floating-edit-pill';
    pill.className = 'omni-math-floating-edit-pill hidden';
    pill.innerHTML = `
      <button type="button" id="btn-floating-edit-math" class="top-pill-btn top-pill-blue" style="height:26px;padding:0 10px;font-size:11px;">
        ✏️ Edit Vector Math Equation
      </button>
    `;
    document.body.appendChild(pill);
    this.floatingEditPillEl = pill;

    document.getElementById('btn-floating-edit-math')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (active && isLatexMathObject(active) && !active.omniLocked) {
        this.openMathModal(active);
      }
    });
  }

  syncFloatingEditPillPosition() {
    if (!this.floatingEditPillEl) return;
    const active = this.canvas.getActiveObject();
    if (!active || !isLatexMathObject(active) || active.omniLocked) {
      this.floatingEditPillEl.classList.add('hidden');
      return;
    }
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
    const br = active.getBoundingRect(true, true);
    const left = rect.left + br.left + br.width / 2 - 85;
    const top = Math.max(54, rect.top + br.top - 38);
    this.floatingEditPillEl.style.left = `${Math.round(left)}px`;
    this.floatingEditPillEl.style.top = `${Math.round(top)}px`;
    this.floatingEditPillEl.classList.remove('hidden');
  }

  injectDockMathButtonAndModal() {
    const dockTools = document.querySelector('#main-dock .dock-tools');
    if (dockTools && !document.getElementById('btn-dock-latex-math')) {
      const mathBtn = document.createElement('button');
      mathBtn.type = 'button';
      mathBtn.id = 'btn-dock-latex-math';
      mathBtn.className = 'dock-tool-btn';
      mathBtn.setAttribute('data-tool', 'math');
      mathBtn.title = 'True-Vector Visual LaTeX Math & Problem Editor (∑ Math)';
      mathBtn.innerHTML = `
        <span class="tool-icon" style="font-weight:800;font-family:serif;">∑</span>
        <span class="tool-name">Math</span>
      `;
      const tableBtn = dockTools.querySelector('[data-tool="table"]');
      if (tableBtn && tableBtn.nextSibling) {
        dockTools.insertBefore(mathBtn, tableBtn.nextSibling);
      } else {
        dockTools.appendChild(mathBtn);
      }
      mathBtn.addEventListener('click', () => {
        this.openMathModal(null);
      });
    }

    if (!document.getElementById('omni-katex-render-stage')) {
      const stage = document.createElement('div');
      stage.id = 'omni-katex-render-stage';
      document.body.appendChild(stage);
    }

    const oldModal = document.getElementById('latex-math-modal');
    if (oldModal) oldModal.remove();

    const modal = document.createElement('div');
    modal.id = 'latex-math-modal';
    modal.className = 'latex-math-modal hidden';
    modal.setAttribute('role', 'dialog');
    modal.innerHTML = `
      <div class="latex-modal-header">
        <div>
          <h3 class="latex-modal-title">
            <span>∑</span>
            <span id="latex-modal-heading-text">True-Vector Visual LaTeX Math Editor</span>
          </h3>
          <p class="latex-modal-subtitle">
            Click directly on any character, numerator, denominator, or exponent below to place your cursor right there. Renders as 100% crisp SVG vectors!
          </p>
        </div>
        <button id="btn-close-latex-modal" type="button" class="qa-btn qa-btn-dismiss">✕</button>
      </div>

      <div>
        <div class="latex-section-label">
          <span>1. Optional Math / Physics Problem Prompt</span>
        </div>
        <input
          id="input-latex-problem-prompt"
          type="text"
          class="latex-problem-input"
          placeholder="e.g. Solve for x in the quadratic equation below:"
          autocomplete="off"
        />
      </div>

      <div>
        <div class="latex-section-label">
          <span>2. Point-and-Click Visual Equation Editor (Click any character to edit)</span>
          <span style="color:#34d399;font-weight:700;">⚡ True SVG Vector Output</span>
        </div>
        <div class="latex-visual-field-wrap" id="latex-visual-field-container">
          <math-field id="omni-mathlive-field" smart-mode="off">x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}</math-field>
        </div>
      </div>

      <div>
        <div class="latex-section-label">
          <span>Quick Math Structures &amp; Symbols</span>
        </div>
        <div id="latex-symbol-grid" class="latex-symbol-grid"></div>
      </div>

      <details style="background:rgba(15,23,42,0.55);border:1px solid var(--border-subtle);border-radius:10px;padding:6px 10px;">
        <summary style="font-size:11px;font-weight:800;color:#93c5fd;cursor:pointer;">
          ▸ Raw LaTeX Source Code &amp; STEM Presets (Click to expand)
        </summary>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:10px;color:var(--text-secondary);">Two-way synced with visual editor</span>
            <button id="btn-clear-latex-code" type="button" class="minimap-btn">Clear</button>
          </div>
          <textarea
            id="textarea-latex-raw"
            class="latex-raw-textarea"
            spellcheck="false"
          >x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}</textarea>
          <div id="latex-presets-list" class="latex-presets-wrap"></div>
        </div>
      </details>

      <div class="latex-footer-row">
        <div class="latex-controls-left">
          <div class="options-slider-wrap">
            <span class="options-slider-title">Vector Scale</span>
            <input id="input-latex-font-size" type="range" min="18" max="64" value="28" class="stroke-slider" />
            <span id="label-latex-font-size" class="stroke-px-readout">28px</span>
          </div>
          <button id="btn-latex-autocontrast" type="button" class="pressure-pill-btn active">
            ⚡ Auto-Contrast: ON
          </button>
          <input id="input-latex-custom-color" type="color" value="#38bdf8" class="top-inline-color-input" />
        </div>
        <div class="latex-actions-right">
          <button id="btn-cancel-latex-modal" type="button" class="top-pill-btn">Cancel</button>
          <button id="btn-commit-latex-board" type="button" class="top-pill-btn top-pill-blue">
            ∑ Insert Vector Equation
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    this.modalEl = modal;
    this.headingTextEl = document.getElementById('latex-modal-heading-text');
    this.problemInputEl = document.getElementById('input-latex-problem-prompt');
    this.mathFieldEl = document.getElementById('omni-mathlive-field');
    this.rawTextareaEl = document.getElementById('textarea-latex-raw');
    this.symbolGridEl = document.getElementById('latex-symbol-grid');
    this.presetsListEl = document.getElementById('latex-presets-list');
    this.mathScaleSliderEl = document.getElementById('input-latex-font-size');
    this.mathScaleLabelEl = document.getElementById('label-latex-font-size');
    this.autoContrastBtnEl = document.getElementById('btn-latex-autocontrast');
    this.customColorInputEl = document.getElementById('input-latex-custom-color');
    this.commitBtnEl = document.getElementById('btn-commit-latex-board');

    this.mathAutoContrast = true;
    this.mathCustomColor = '#38bdf8';

    this.populateSymbolsAndPresets();
    this.bindModalEvents();
  }

  populateSymbolsAndPresets() {
    if (this.symbolGridEl) {
      this.symbolGridEl.innerHTML = '';
      QUICK_MATH_SYMBOLS.forEach((sym) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'latex-sym-btn';
        btn.textContent = sym.label;
        btn.title = sym.title;
        btn.addEventListener('mousedown', (e) => e.preventDefault());
        btn.addEventListener('click', () => {
          this.insertLatexSnippet(sym.insert);
        });
        this.symbolGridEl.appendChild(btn);
      });
    }

    if (this.presetsListEl) {
      this.presetsListEl.innerHTML = '';
      LATEX_PRESETS.forEach((preset) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'eq-preset-chip';
        chip.textContent = preset.label;
        chip.addEventListener('click', () => {
          this.setEditorLatexValue(preset.latex);
        });
        this.presetsListEl.appendChild(chip);
      });
    }
  }

  insertLatexSnippet(snippet) {
    if (this.mathFieldEl && typeof this.mathFieldEl.executeCommand === 'function') {
      this.mathFieldEl.focus();
      this.mathFieldEl.executeCommand(['insert', snippet]);
      this.rawTextareaEl.value = this.mathFieldEl.value || '';
    } else if (this.rawTextareaEl) {
      const clean = snippet.replace(/#\?/g, '').replace(/#@/g, '').replace(/#0/g, '');
      this.rawTextareaEl.value += clean;
      this.setEditorLatexValue(this.rawTextareaEl.value);
    }
  }

  setEditorLatexValue(latexStr) {
    this.isSyncingFields = true;
    if (this.rawTextareaEl) {
      this.rawTextareaEl.value = latexStr;
    }
    if (this.mathFieldEl) {
      try {
        this.mathFieldEl.value = latexStr;
      } catch (_) {
        this.mathFieldEl.textContent = latexStr;
      }
    }
    this.isSyncingFields = false;
  }

  bindModalEvents() {
    document.getElementById('btn-close-latex-modal')?.addEventListener('click', () => this.closeMathModal());
    document.getElementById('btn-cancel-latex-modal')?.addEventListener('click', () => this.closeMathModal());
    document.getElementById('btn-clear-latex-code')?.addEventListener('click', () => {
      this.setEditorLatexValue('');
      this.mathFieldEl?.focus();
    });

    if (this.mathFieldEl) {
      let mathDownCoords = null;
      const placeMathCaret = (cx, cy) => {
        if (typeof this.mathFieldEl.setCaretPoint === 'function') {
          try {
            this.mathFieldEl.setCaretPoint(cx, cy);
          } catch (_) {}
        }
      };

      this.mathFieldEl.addEventListener(
        'pointerdown',
        (e) => {
          e.stopPropagation();
          this.mathFieldEl.smartMode = false;
          this.mathFieldEl.smartFence = false;
          if (this.mathFieldEl.shadowRoot && !this.mathFieldEl.shadowRoot.getElementById('omni-mf-hit-fix')) {
            const s = document.createElement('style');
            s.id = 'omni-mf-hit-fix';
            s.textContent = '* { user-select: text !important; -webkit-user-select: text !important; touch-action: auto !important; cursor: text !important; }';
            this.mathFieldEl.shadowRoot.appendChild(s);
          }
          mathDownCoords = { x: e.clientX, y: e.clientY };
          if (document.activeElement !== this.mathFieldEl) {
            this.mathFieldEl.focus({ preventScroll: true });
          }
          placeMathCaret(e.clientX, e.clientY);
          requestAnimationFrame(() => {
            if (mathDownCoords) placeMathCaret(mathDownCoords.x, mathDownCoords.y);
          });
          setTimeout(() => {
            if (mathDownCoords) placeMathCaret(mathDownCoords.x, mathDownCoords.y);
          }, 20);
        },
        { capture: true }
      );

      this.mathFieldEl.addEventListener('pointerup', (e) => {
        e.stopPropagation();
        if (
          mathDownCoords &&
          Math.hypot(e.clientX - mathDownCoords.x, e.clientY - mathDownCoords.y) < 6
        ) {
          placeMathCaret(e.clientX, e.clientY);
          requestAnimationFrame(() => placeMathCaret(e.clientX, e.clientY));
        }
        mathDownCoords = null;
      });

      this.mathFieldEl.addEventListener('input', () => {
        if (this.isSyncingFields) return;
        this.isSyncingFields = true;
        this.rawTextareaEl.value = this.mathFieldEl.value || '';
        this.isSyncingFields = false;
      });
    }

    if (this.rawTextareaEl) {
      this.rawTextareaEl.addEventListener('input', () => {
        if (this.isSyncingFields) return;
        this.isSyncingFields = true;
        if (this.mathFieldEl) {
          this.mathFieldEl.value = this.rawTextareaEl.value;
        }
        this.isSyncingFields = false;
      });
    }

    this.mathScaleSliderEl?.addEventListener('input', (e) => {
      if (this.mathScaleLabelEl) {
        this.mathScaleLabelEl.textContent = `${e.target.value}px`;
      }
    });

    this.autoContrastBtnEl?.addEventListener('click', () => {
      this.mathAutoContrast = !this.mathAutoContrast;
      this.syncAutoContrastButtonUI();
    });

    this.customColorInputEl?.addEventListener('input', (e) => {
      this.mathCustomColor = e.target.value;
      this.mathAutoContrast = false;
      this.syncAutoContrastButtonUI();
    });

    this.commitBtnEl?.addEventListener('click', () => {
      this.commitMathToBoard();
    });
  }

  syncAutoContrastButtonUI() {
    if (!this.autoContrastBtnEl) return;
    this.autoContrastBtnEl.classList.toggle('active', this.mathAutoContrast);
    this.autoContrastBtnEl.textContent = this.mathAutoContrast
      ? '⚡ Auto-Contrast: ON'
      : '🎨 Custom Color';
  }

  openMathModal(existingMathObj = null) {
    if (!this.modalEl) return;
    this.editingMathTarget = existingMathObj || null;

    if (existingMathObj && existingMathObj.mathMeta) {
      const meta = existingMathObj.mathMeta;
      this.setEditorLatexValue(meta.latex || '');
      if (this.problemInputEl) {
        this.problemInputEl.value = meta.problemPrompt || '';
      }
      const fSize = Number(meta.fontSize) || 28;
      if (this.mathScaleSliderEl) this.mathScaleSliderEl.value = String(fSize);
      if (this.mathScaleLabelEl) this.mathScaleLabelEl.textContent = `${fSize}px`;

      this.mathAutoContrast = existingMathObj.autoContrast !== false;
      if (meta.customColor) {
        this.mathCustomColor = meta.customColor;
        if (this.customColorInputEl) this.customColorInputEl.value = meta.customColor;
      }
      this.syncAutoContrastButtonUI();

      if (this.headingTextEl) {
        this.headingTextEl.textContent = 'Edit Vector Math Equation in Place';
      }
      if (this.commitBtnEl) {
        this.commitBtnEl.textContent = '✓ Update Vector Equation';
      }
    } else {
      this.editingMathTarget = null;
      if (this.headingTextEl) {
        this.headingTextEl.textContent = 'True-Vector Visual LaTeX Math Editor';
      }
      if (this.commitBtnEl) {
        this.commitBtnEl.textContent = '∑ Insert Vector Equation';
      }
    }

    this.modalEl.classList.remove('hidden');
  }

  closeMathModal() {
    if (!this.modalEl) return;
    this.modalEl.classList.add('hidden');
    this.editingMathTarget = null;
  }

  async renderLatexToVectorOrFallback({ latex, problemPrompt, fontSize, color }) {
    // 1. Primary: 100% True Vector SVG via MathJax v3 tex2svgPromise
    const vectorResult = await compileLatexToVectorSvgDataUrl({
      latex,
      problemPrompt,
      fontSize,
      color
    });
    if (vectorResult && vectorResult.dataUrl) {
      return vectorResult;
    }

    // 2. Offline Fallback: High-DPI KaTeX
    const stage = document.getElementById('omni-katex-render-stage');
    stage.innerHTML = '';
    const wrapper = document.createElement('div');
    Object.assign(wrapper.style, {
      display: 'inline-flex',
      flexDirection: 'column',
      gap: '8px',
      color: color || '#1e293b',
      padding: '10px 14px',
      fontSize: `${fontSize}px`
    });
    if (window.katex) {
      try {
        window.katex.render(latex, wrapper, { throwOnError: false, displayMode: true });
      } catch (_) {
        wrapper.textContent = latex;
      }
    } else {
      wrapper.textContent = latex;
    }
    stage.appendChild(wrapper);
    if (window.html2canvas) {
      const c = await window.html2canvas(wrapper, { backgroundColor: null, scale: 3 });
      stage.innerHTML = '';
      return {
        dataUrl: c.toDataURL('image/png'),
        isVectorSvg: false,
        logicalWidth: Math.round(c.width / 3),
        logicalHeight: Math.round(c.height / 3)
      };
    }
    stage.innerHTML = '';
    return null;
  }

  async commitMathToBoard() {
    const rawLatex = (
      (this.mathFieldEl && this.mathFieldEl.value) ||
      (this.rawTextareaEl && this.rawTextareaEl.value) ||
      ''
    ).trim();
    const problemPrompt = (this.problemInputEl?.value || '').trim();

    if (!rawLatex && !problemPrompt) {
      if (this.onToast) this.onToast('⚠️ Please enter a LaTeX equation first');
      return;
    }

    const fontSize = Number(this.mathScaleSliderEl?.value) || 28;
    const state = store.getState();
    const autoContrast = Boolean(this.mathAutoContrast);
    const resolvedColor = autoContrast
      ? resolveAutoContrastColor(state.theme, state.customBgColor)
      : this.mathCustomColor || '#38bdf8';

    if (this.commitBtnEl) {
      this.commitBtnEl.disabled = true;
      this.commitBtnEl.textContent = 'Generating Vector SVG...';
    }

    try {
      const rendered = await this.renderLatexToVectorOrFallback({
        latex: rawLatex,
        problemPrompt,
        fontSize,
        color: resolvedColor
      });

      if (!rendered || !rendered.dataUrl) return;

      const baseScale = rendered.isVectorSvg ? 1 : 1 / 3;
      const mathMeta = {
        latex: rawLatex,
        problemPrompt,
        fontSize,
        autoContrast,
        customColor: this.mathCustomColor,
        baseScale,
        isVectorSvg: Boolean(rendered.isVectorSvg)
      };

      const { fabric } = window;
      const targetToReplace = this.editingMathTarget;

      await new Promise((resolve) => {
        fabric.Image.fromURL(rendered.dataUrl, (imgObj) => {
          imgObj.set({
            objectCaching: false,
            noScaleCache: true
          });

          const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
          const zoom = vpt[0] || 1;
          const centerWorldX = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
          const centerWorldY = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

          if (targetToReplace && this.canvas.getObjects().includes(targetToReplace)) {
            const prevRatio =
              (targetToReplace.scaleX || baseScale) /
              (targetToReplace.mathMeta?.baseScale || baseScale);
            imgObj.set({
              left: targetToReplace.left,
              top: targetToReplace.top,
              angle: targetToReplace.angle || 0,
              scaleX: baseScale * prevRatio,
              scaleY: baseScale * prevRatio
            });
          } else {
            imgObj.set({
              left: centerWorldX - (rendered.logicalWidth || 180) / 2,
              top: centerWorldY - (rendered.logicalHeight || 60) / 2,
              scaleX: baseScale,
              scaleY: baseScale
            });
          }

          stampOmniMetadata(imgObj, {
            omniId: targetToReplace?.omniId || generateOmniId('latex-math'),
            omniType: 'latex-math',
            autoContrast,
            omniLocked: targetToReplace?.omniLocked || false,
            infiniteCloner: targetToReplace?.infiniteCloner || false,
            baseStrokeColor: autoContrast ? NEUTRAL_DARK_INK : this.mathCustomColor,
            baseFillColor: autoContrast ? NEUTRAL_DARK_INK : this.mathCustomColor
          });
          imgObj.set('mathMeta', mathMeta);
          applyObjectInteractionState(imgObj);

          if (targetToReplace && this.canvas.getObjects().includes(targetToReplace)) {
            const idx = this.canvas.getObjects().indexOf(targetToReplace);
            this.canvas.remove(targetToReplace);
            this.canvas.insertAt(imgObj, idx, false);
          } else {
            this.canvas.add(imgObj);
          }

          this.canvas.setActiveObject(imgObj);
          store.setState({ activeTool: 'select' }, 'tool:changed');
          this.canvas.requestRenderAll();
          this.boardManager.checkElasticBoundsForObject(imgObj);
          this.boardManager.updateSelectionTelemetry();
          historyManager.saveState(targetToReplace ? 'math:updated' : 'math:inserted');
          this.boardManager.scheduleThumbnailUpdate();

          this.closeMathModal();
          if (this.onToast) {
            this.onToast(
              targetToReplace
                ? '∑ Updated True-Vector Math Equation'
                : '∑ Inserted True-Vector Math Equation — Click "✏️ Edit" or Double-Click anytime!'
            );
          }
          resolve();
        });
      });
    } finally {
      if (this.commitBtnEl) {
        this.commitBtnEl.disabled = false;
        this.commitBtnEl.textContent = this.editingMathTarget
          ? '✓ Update Vector Equation'
          : '∑ Insert Vector Equation';
      }
    }
  }

  async refreshAllBoardMathContrast() {
    const state = store.getState();
    const targetColor = resolveAutoContrastColor(state.theme, state.customBgColor);
    const mathObjects = this.canvas
      .getObjects()
      .filter((obj) => isLatexMathObject(obj) && obj.autoContrast && obj.mathMeta);

    for (let i = 0; i < mathObjects.length; i += 1) {
      const obj = mathObjects[i];
      const meta = obj.mathMeta;
      const rendered = await this.renderLatexToVectorOrFallback({
        latex: meta.latex,
        problemPrompt: meta.problemPrompt,
        fontSize: meta.fontSize || 28,
        color: targetColor
      });
      if (rendered && rendered.dataUrl) {
        await new Promise((resolve) => {
          obj.setSrc(rendered.dataUrl, () => {
            obj.set({ objectCaching: false, dirty: true });
            resolve();
          });
        });
      }
    }
    this.canvas.requestRenderAll();
  }

  bindCanvasAndThemeEvents() {
    const syncUI = () => {
      this.syncFloatingEditPillPosition();
      if (!this.fontSelectEl) return;
      const active = this.canvas.getActiveObject();
      if (!active) return;
      if (active.type === 'i-text' || active.type === 'textbox' || active.type === 'text') {
        if (active.fontFamily) {
          this.fontSelectEl.value = active.fontFamily;
          this.currentFontFamily = active.fontFamily;
        }
      } else if (isTableObject(active) && active.tableMeta?.fontFamily) {
        this.fontSelectEl.value = active.tableMeta.fontFamily;
        this.currentFontFamily = active.tableMeta.fontFamily;
      }
    };

    this.canvas.on('selection:created', syncUI);
    this.canvas.on('selection:updated', syncUI);
    this.canvas.on('selection:cleared', syncUI);
    this.canvas.on('object:moving', () => this.syncFloatingEditPillPosition());
    this.canvas.on('object:scaling', () => this.syncFloatingEditPillPosition());
    this.canvas.on('after:render', () => this.syncFloatingEditPillPosition());

    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (target && isLatexMathObject(target) && !target.omniLocked) {
        this.openMathModal(target);
      }
    });

    store.on('theme:changed', () => {
      this.refreshAllBoardMathContrast();
    });
  }
}

export function initLatexMathAndFonts(omniApp) {
  return new LatexMathAndFontsFeature(omniApp);
}

export default initLatexMathAndFonts;