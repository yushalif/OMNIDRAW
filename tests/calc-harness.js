/* OmniBoard calculator test harness (browser side).
 * Loads the real ScientificCalculatorFeature, mounts it in a real DOM and drives
 * it exclusively through on-screen key clicks (button[data-act].click()), which
 * is the same path a mouse/touch/stylus tap takes: click -> dispatchCalculatorAction
 * -> input tokens -> evaluate -> renderOSDisplay. It then reads the rendered LCD DOM.
 */
import { ScientificCalculatorFeature } from '../js/features/scientific-calculator.js';
import { MODULES, MODELS } from './calc-cases.js';

const normText = (s) => String(s == null ? '' : s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const normNum = (s) => normText(s).replace(/−/g, '-');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Real browser input dispatch through the Node CDP bridge (installed by run-calc-tests.mjs). */
const cdpPending = new Map();
let cdpSeq = 1;
window.__calcCdpReply = (id, err, result) => {
  const p = cdpPending.get(id);
  if (!p) return;
  cdpPending.delete(id);
  if (err) p.reject(new Error(String(err)));
  else p.resolve(result);
};
function cdpCall(method, params = {}) {
  if (typeof window.__calcCdpCall !== 'function') {
    return Promise.reject(new Error('CDP bridge is not installed (run through tests/run-calc-tests.mjs)'));
  }
  const id = cdpSeq++;
  return new Promise((resolve, reject) => {
    cdpPending.set(id, { resolve, reject });
    try {
      window.__calcCdpCall(JSON.stringify({ id, method, params }));
    } catch (err) {
      cdpPending.delete(id);
      reject(err);
    }
  });
}

async function dispatchPointerToElement(el, kind, label) {
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  if (!hit || !(el === hit || el.contains(hit))) {
    throw new Error(`Pointer target "${label}" is not hittable at (${x.toFixed(1)}, ${y.toFixed(1)}): ${hit ? `${hit.tagName}.${hit.className}` : 'null'}`);
  }
  if (kind === 'mouse' || kind === 'pen') {
    const pointerType = kind;
    await cdpCall('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0, pointerType });
    await cdpCall('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1, pointerType });
    await cdpCall('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, pointerType });
  } else if (kind === 'touch') {
    await cdpCall('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    try {
      const point = { x, y, radiusX: 4, radiusY: 4, force: 1, id: 1 };
      await cdpCall('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await sleep(20);
      await cdpCall('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdpCall('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
  } else {
    throw new Error(`Unknown pointer kind "${kind}"`);
  }
  await sleep(60);
  return { x, y };
}

async function dispatchPointerTap(calc, kind, token) {
  return dispatchPointerToElement(resolveButton(calc, token), kind, token);
}

const TOP_ALIASES = {
  EXE: 'exe',
  '=': 'exe',
  DEL: 'del',
  AC: 'ac',
  SHIFT: 'shift',
  ALPHA: 'alpha',
  UP: 'dpad:up',
  DOWN: 'dpad:down',
  LEFT: 'dpad:left',
  RIGHT: 'dpad:right',
  F1: 'fkey:1',
  F2: 'fkey:2',
  F3: 'fkey:3',
  F4: 'fkey:4',
  F5: 'fkey:5',
  F6: 'fkey:6',
  STO: 'sto-mode'
};

let current = null;

function makeStubApp() {
  const canvas = {
    getPointer: () => null,
    add() {},
    remove() {},
    requestRenderAll() {},
    getObjects: () => [],
    getActiveObject: () => null
  };
  const toasts = [];
  const stamped = [];
  const features = new Map();
  features.set('latex-math', {
    openMathModal() {},
    setEditorLatexValue(v) { this.latex = v; },
    commitMathToBoard() { stamped.push(this.latex || ''); }
  });
  return {
    __toasts: toasts,
    __stamped: stamped,
    boardManager: {
      canvas,
      zoom: 1,
      viewportTransform: [1, 0, 0, 1, 0, 0],
      addObject() {},
      syncViewportToStore() {}
    },
    showStatusToast(msg) {
      toasts.push(String(msg == null ? '' : msg));
    },
    features
  };
}

function mount(model, setup = {}) {
  if (current) {
    current.visible = false;
    try { current.winEl?.remove(); } catch (_) {}
  }
  const isSimple = model === 'simple' || setup.mode === 'simple';
  try {
    localStorage.setItem('omniboard_calc_model', isSimple ? 'fx-991ex' : model);
    localStorage.setItem('omniboard_calc_mode', isSimple ? 'simple' : 'scientific');
  } catch (_) {}
  const app = makeStubApp();
  const calc = new ScientificCalculatorFeature(app);
  calc.__app = app;
  calc.__toasts = app.__toasts;
  current = calc;
  calc.visible = true;
  calc.winEl?.classList.remove('hidden');
  if (setup.angleUnit && typeof calc.toggleAngleUnit === 'function') {
    let guard = 0;
    while (calc.angleUnit !== setup.angleUnit && guard++ < 4) calc.toggleAngleUnit();
  }
  calc.renderOSDisplay();
  return calc;
}

function mountPersisted() {
  if (current) {
    current.visible = false;
    try { current.winEl?.remove(); } catch (_) {}
  }
  const app = makeStubApp();
  const calc = new ScientificCalculatorFeature(app);
  calc.__app = app;
  calc.__toasts = app.__toasts;
  current = calc;
  calc.visible = true;
  calc.winEl?.classList.remove('hidden');
  calc.renderOSDisplay();
  return calc;
}

function keyButtons(calc) {
  return Array.from(calc.winEl.querySelectorAll('button[data-act]'));
}

function keyInfo(calc) {
  return keyButtons(calc).map((btn, i) => {
    const cell = btn.closest('.cw-key-cell, .cg-key-cell');
    const sEl = cell ? cell.querySelector('.cw-leg-s, .cg-leg-s') : null;
    const aEl = cell ? cell.querySelector('.cw-leg-a, .cg-leg-a') : null;
    const cb = cell ? cell.getBoundingClientRect() : btn.getBoundingClientRect();
    return {
      i,
      act: btn.getAttribute('data-act'),
      shift: btn.getAttribute('data-shift'),
      alpha: btn.getAttribute('data-alpha'),
      main: normText(btn.textContent),
      shiftLabel: normText(sEl ? sEl.textContent : ''),
      alphaLabel: normText(aEl ? aEl.textContent : ''),
      cls: btn.className,
      cellCls: cell ? cell.className : '',
      rect: { x: Math.round(cb.x), y: Math.round(cb.y), w: Math.round(cb.width), h: Math.round(cb.height) }
    };
  });
}

function resolveButton(calc, token) {
  const clean = String(token == null ? '' : token).trim();
  const btns = keyButtons(calc);
  if (clean.startsWith('act:')) {
    const act = clean.slice(4);
    const b = btns.find((x) => x.getAttribute('data-act') === act);
    if (!b) throw new Error(`No key with data-act="${act}" in ${calc.activeModel}`);
    return b;
  }
  if (clean.startsWith('label:')) {
    const lbl = normText(clean.slice(6));
    const b = btns.find((x) => normText(x.textContent) === lbl);
    if (!b) throw new Error(`No key labelled "${lbl}" in ${calc.activeModel}`);
    return b;
  }
  const alias = TOP_ALIASES[clean];
  if (alias) {
    const b = btns.find((x) => x.getAttribute('data-act') === alias);
    if (!b) throw new Error(`No key for "${clean}" (act ${alias}) in ${calc.activeModel}`);
    return b;
  }
  // Common label spellings: "-" means the subtraction key, not (−).
  const lbl = normText(clean === '-' ? '−' : clean === '*' ? '×' : clean === '/' ? '÷' : clean);
  const byLabel = btns.filter((x) => normText(x.textContent) === lbl);
  if (byLabel.length === 1) return byLabel[0];
  if (byLabel.length > 1) {
    // Prefer the unambiguous main-grid key (the one whose data-act is not a duplicate alias).
    const withAct = byLabel.find((x) => x.getAttribute('data-act')?.startsWith('ins:'));
    return withAct || byLabel[0];
  }
  // Last resort: token is a raw data-act value.
  const byAct = btns.find((x) => x.getAttribute('data-act') === clean);
  if (byAct) return byAct;
  throw new Error(`Unresolved key "${clean}" in ${calc.activeModel}`);
}

async function press(calc, token) {
  const btn = resolveButton(calc, token);
  btn.click();
  await Promise.resolve();
  return btn;
}

function liveRoot(calc) {
  if (!calc.winEl || calc.calcMode === 'simple') return null;
  return calc.activeModel === 'fx-991ex'
    ? calc.winEl.querySelector('.cw-lcd-expr')
    : calc.winEl.querySelector('.cg-active-input-line');
}

function mathNodeText(node) {
  if (node.nodeType === 3) return node.nodeValue || '';
  if (node.nodeType !== 1) return '';
  const el = node;
  const tag = el.tagName;
  if (tag === 'SVG' || tag === 'svg') return '';
  if (el.classList.contains('cw-cursor') || el.classList.contains('cg-cursor-box')) return '';
  if (el.matches('.cg-frac, .cw-res-frac, .cw-math-frac')) {
    const numEl = el.querySelector(':scope > .cg-num, :scope > .cw-num');
    const denEl = el.querySelector(':scope > .cg-den, :scope > .cw-den');
    const num = numEl ? mathChildren(numEl) : '';
    const den = denEl ? mathChildren(denEl) : '';
    const wrap = (s) => (/[+\-−×÷/\s]/.test(s) ? `(${s})` : s);
    return `${wrap(num) || '□'}/${wrap(den) || '□'}`;
  }
  if (el.matches('.cw-res-mixed')) {
    const wholeEl = el.querySelector(':scope > .cw-res-whole');
    const whole = wholeEl ? mathChildren(wholeEl) : '';
    let rest = '';
    el.childNodes.forEach((ch) => {
      if (ch !== wholeEl) rest += mathNodeText(ch);
    });
    return `${whole} ${rest}`.trim();
  }
  if (el.classList.contains('cw-tpl')) {
    const kind = el.getAttribute('data-tpl-kind') || (
      el.classList.contains('cw-tpl-logbase') ? 'logbase' :
      el.classList.contains('cw-tpl-integral') ? 'integral' :
      el.classList.contains('cw-tpl-deriv') ? 'deriv' :
      el.classList.contains('cw-tpl-sum') ? 'sum' : ''
    );
    const part = (p) => {
      const f = el.querySelector(`.cw-tpl-field.cw-tpl-${p}`) || el.querySelector(`.cw-tpl-${p}`);
      if (!f) return '□';
      const s = normText(mathChildren(f));
      return s || '□';
    };
    if (kind === 'logbase') return `log[${part('base')}](${part('arg')})`;
    if (kind === 'integral') return `∫_${part('lower')}^${part('upper')}(${part('body')})dx`;
    if (kind === 'deriv') return `d/dx(${part('body')})|x=${part('at')}`;
    return `Σ_${part('lower')}^${part('upper')}(${part('body')})`;
  }
  if (el.matches('.cg-sqrt, .cw-math-rad, .cw-rad-input')) {
    let body = null;
    if (el.matches('.cw-rad-input')) body = el.querySelector(':scope > .cw-rad-body');
    else body = el.querySelector('.cg-rad, .cw-rad-line');
    const inner = body ? mathChildren(body) : '';
    if (!inner) return '√';
    return /^[0-9A-Za-zπe.]+$/.test(inner) ? `√${inner}` : `√(${inner})`;
  }
  if (tag === 'SUP') return `^(${mathChildren(el)})`;
  if (el.classList.contains('cw-sup-box')) return `^(${mathChildren(el)})`;
  if (tag === 'SUB') return `_${mathChildren(el)}`;
  if (tag === 'BR') return ' ';
  return mathChildren(el);
}

function mathChildren(el) {
  let out = '';
  el.childNodes.forEach((ch) => {
    let piece = mathNodeText(ch);
    if (
      ch.nodeType === 1 &&
      ch.matches &&
      ch.matches('.cg-frac') &&
      /\d$/.test(out) &&
      /^\d/.test(piece)
    ) {
      piece = ` ${piece}`;
    }
    out += piece;
  });
  return out;
}

function mathText(el) {
  if (!el) return '';
  return normText(mathChildren(el));
}

function display(calc) {
  const win = calc.winEl;
  if (calc.calcMode === 'simple') {
    const disp = win.querySelector('#simple-calc-display, .sc-display, #sc-display');
    return {
      model: 'simple',
      exprText: normText(disp?.textContent),
      exprMath: normText(disp?.textContent),
      resultText: normText(disp?.textContent),
      resultMath: normText(disp?.textContent),
      resultNorm: normNum(disp?.textContent),
      html: disp ? disp.innerHTML : '',
      bodyText: normText(win.textContent)
    };
  }
  if (calc.activeModel === 'fx-991ex') {
    const body = win.querySelector('#cw-lcd-body');
    const top = win.querySelector('#cw-lcd-topbar');
    const exprEl = body?.querySelector('.cw-lcd-expr') || null;
    const resEl = body?.querySelector('.cw-lcd-result') || null;
    const indicators = {};
    top?.querySelectorAll('.cw-ind').forEach((el) => {
      indicators[normText(el.textContent)] = el.classList.contains('active');
    });
    return {
      model: 'fx-991ex',
      exprText: normText(exprEl?.textContent),
      exprMath: mathText(exprEl),
      exprHtml: exprEl?.innerHTML || '',
      resultText: normText(resEl?.textContent),
      resultMath: mathText(resEl),
      resultNorm: normNum(resEl?.textContent),
      resultHtml: resEl?.innerHTML || '',
      bodyText: normText(body?.textContent),
      bodyHtml: body?.innerHTML || '',
      indicators,
      angleIndicator: normText(win.querySelector('#cw-ind-angle')?.textContent),
      shiftIndicator: Boolean(win.querySelector('#cw-ind-shift')?.classList.contains('active')),
      alphaIndicator: Boolean(win.querySelector('#cw-ind-alpha')?.classList.contains('active')),
      topAngleButton: normText(win.querySelector('[data-top-act="deg-rad"]')?.textContent)
    };
  }
  const vp = win.querySelector('#cg-os-viewport');
  const resEls = vp ? vp.querySelectorAll('.cg-hist-entry .cg-hist-res') : [];
  const resEl = resEls.length ? resEls[resEls.length - 1] : null;
  const inputEl = vp?.querySelector('.cg-active-input-line') || null;
  const status = {};
  ['shift', 'alpha', 'io', 'angle', 'disp', 'frac', 'cplx', 'mem'].forEach((k) => {
    const el = win.querySelector(`#cg-stat-${k}`);
    status[k] = {
      text: normText(el?.textContent),
      hidden: Boolean(el?.classList.contains('hidden'))
    };
  });
  const softkeys = Array.from(win.querySelectorAll('#cg-softkey-bar .cg-softkey-tab')).map((el) => normText(el.textContent));
  return {
    model: 'fx-cg50',
    exprText: normText(inputEl?.textContent),
    exprMath: mathText(inputEl),
    exprHtml: inputEl?.innerHTML || '',
    resultText: normText(resEl?.textContent),
    resultMath: mathText(resEl),
    resultNorm: normNum(resEl?.textContent),
    resultHtml: resEl?.innerHTML || '',
    bodyText: normText(vp?.textContent),
    bodyHtml: vp?.innerHTML || '',
    status,
    angleIndicator: status.angle.text,
    shiftIndicator: !status.shift.hidden,
    alphaIndicator: !status.alpha.hidden,
    topAngleButton: normText(win.querySelector('[data-top-act="deg-rad"]')?.textContent),
    softkeys,
    appName: normText(win.querySelector('#cg-stat-appname')?.textContent),
    mainMenuHidden: Boolean(win.querySelector('#cg-main-menu')?.classList.contains('hidden')),
    setupOpen: Boolean(calc.setupOpen)
  };
}

function state(calc) {
  const last = calc.historyEntries && calc.historyEntries.length
    ? calc.historyEntries[calc.historyEntries.length - 1]
    : null;
  return {
    model: calc.activeModel,
    calcMode: calc.calcMode,
    input: calc.currentInput,
    tokens: calc.calcInputState ? JSON.parse(JSON.stringify(calc.calcInputState)) : null,
    angleUnit: calc.angleUnit,
    setupAngle: calc.setupSettings?.angle,
    fracDisplayMode: calc.fracDisplayMode,
    setupFracResult: calc.setupSettings?.fracResult,
    shiftActive: calc.shiftActive,
    alphaActive: calc.alphaActive,
    stoPending: calc.stoPending,
    activeAppId: calc.activeAppId,
    visible: Boolean(calc.visible),
    fracMode: calc.fracDisplayMode,
    runMatView: calc.runMatView || null,
    matVctMode: calc.matVctMode || null,
    runMatSubbar: calc.runMatSubbar || null,
    insertMode: Boolean(calc.insertMode),
    clipboard: calc.calcClipboard || calc.clipboard || '',
    menuOpen: calc.menuOpen,
    menuCursorIdx: calc.menuCursorIdx,
    setupOpen: calc.setupOpen,
    setupCursorIdx: calc.setupCursorIdx,
    setupSettings: calc.setupSettings ? JSON.parse(JSON.stringify(calc.setupSettings)) : null,
    selectedMatKey: calc.selectedMatKey || null,
    statSubView: calc.statSubView || null,
    statBarMode: calc.statBarMode || null,
    statPlotType: calc.statPlotType || null,
    graphSubView: calc.graphSubView || null,
    graphBarMode: calc.graphBarMode || null,
    gSolvType: calc.gSolvState?.type || null,
    vWin: calc.vWin ? JSON.parse(JSON.stringify(calc.vWin)) : null,
    optnMenu: calc.optnMenu || null,
    varsMenu: calc.varsMenu || null,
    catalogOpen: Boolean(calc.catalogOpen),
    qrOpen: Boolean(calc.qrOpen),
    recallOpen: Boolean(calc.recallOpen),
    resetOpen: Boolean(calc.resetOpen),
    cwConstOpen: Boolean(calc.cwConstState && calc.cwConstState.open),
    cwResultCleared: Boolean(calc.cwResultCleared),
    engShift: calc.engShift || 0,
    historyLength: (calc.historyEntries || []).length,
    lastEntry: last ? JSON.parse(JSON.stringify(last)) : null,
    ansValue: calc.ansValue,
    lastNumericResult: calc.lastNumericResult,
    vars: calc.vars ? { A: calc.vars.A, B: calc.vars.B, C: calc.vars.C, M: calc.vars.M } : null,
    historyIndex: calc.cwHistoryIndex,
    toasts: (calc.__toasts || []).slice(),
    stamped: (calc.__app?.__stamped || []).slice()
  };
}

function roundRect(r) {
  return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, top: Math.round(r.top * 10) / 10, bottom: Math.round(r.bottom * 10) / 10, left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10 };
}

function templateInfo(calc) {
  const win = calc.winEl;
  if (!win || calc.calcMode === 'simple') return [];
  const root = calc.activeModel === 'fx-991ex'
    ? win.querySelector('.cw-lcd-expr')
    : win.querySelector('.cg-active-input-line');
  if (!root) return [];
  return Array.from(root.querySelectorAll('.cw-tpl')).map((el) => {
    const cs = getComputedStyle(el.querySelector('.cw-tpl-field'));
    return {
      kind: el.getAttribute('data-tpl-kind') || '',
      math: mathText(el),
      text: normText(el.textContent),
      rect: roundRect(el.getBoundingClientRect()),
      cls: el.className,
      fields: Array.from(el.querySelectorAll('.cw-tpl-field')).map((f) => {
        const fcs = getComputedStyle(f);
        return {
          part: f.getAttribute('data-tpl-part'),
          math: normText(mathChildren(f)),
          text: normText(f.textContent),
          placeholder: Boolean(f.querySelector('.cw-tpl-ph')),
          active: f.classList.contains('active'),
          hasCursor: Boolean(f.querySelector('.cw-cursor, .cg-cursor-box')),
          rect: roundRect(f.getBoundingClientRect()),
          fontSize: parseFloat(fcs.fontSize) || 0,
          borderStyle: fcs.borderTopStyle
        };
      }),
      _sampleFontSize: parseFloat(cs.fontSize) || 0
    };
  });
}

function makeCtx(calc, model) {
  const ctx = {
    model,
    calc,
    win: calc.winEl,
    display: () => display(calc),
    state: () => state(calc),
    keyInfo: () => keyInfo(calc),
    toasts: () => (calc.__toasts || []).slice(),
    press: (token) => press(calc, token),
    pressIndex: async (i) => {
      const btns = keyButtons(calc);
      if (!btns[i]) throw new Error(`No key button at index ${i} in ${calc.activeModel}`);
      btns[i].click();
      await Promise.resolve();
      return btns[i];
    },
    keyButtons: () => keyButtons(calc),
    tap: (kind, token) => dispatchPointerTap(calc, kind, token),
    tapEl: async (kind, selector) => {
      const el = typeof selector === 'string' ? calc.winEl.querySelector(selector) : selector;
      if (!el) throw new Error(`No element for pointer selector "${selector}"`);
      return dispatchPointerToElement(el, kind, String(selector));
    },
    cdp: cdpCall,
    remount: (modelName, setup = {}) => makeCtx(mount(modelName, setup), modelName),
    reloadPersisted: () => makeCtx(mountPersisted(), model),
    snapshot: () => snapshot(calc),
    fresh: (setup = {}) => makeCtx(mount(model, setup), model),
    keys: async (list) => {
      for (const token of list) await press(calc, token);
    },
    top: async (act) => {
      const el = calc.winEl.querySelector(`[data-top-act="${act}"]`);
      if (!el) throw new Error(`No top button data-top-act="${act}"`);
      el.click();
      await Promise.resolve();
    },
    click: async (selector) => {
      const el = calc.winEl.querySelector(selector);
      if (!el) throw new Error(`No element for selector "${selector}"`);
      el.click();
      await Promise.resolve();
    },
    wait: sleep,
    normText,
    normNum,
    mathText,
    templates: () => templateInfo(calc),
    live: (selector) => liveRoot(calc)?.querySelector(selector) || null,
    liveAll: (selector) => Array.from(liveRoot(calc)?.querySelectorAll(selector) || []),
    dom: (selector) => calc.winEl.querySelector(selector),
    qa: (selector) => Array.from(calc.winEl.querySelectorAll(selector)),
    rect: (selector) => {
      const el = typeof selector === 'string' ? calc.winEl.querySelector(selector) : selector;
      return el ? roundRect(el.getBoundingClientRect()) : null;
    },
    winRect: () => roundRect(calc.winEl.getBoundingClientRect()),
    visible: (selector) => {
      const el = calc.winEl.querySelector(selector);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
    },
    overflow: (selector) => {
      const el = calc.winEl.querySelector(selector);
      if (!el) return null;
      return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight };
    }
  };
  return ctx;
}

function summarizeExpectation(tag, ok, expected, actual) {
  return { name: tag, ok: Boolean(ok), expected, actual };
}

async function runCase(calc, model, caseDef) {
  if (caseDef.todo) return { status: 'TODO', detail: '' };
  if (caseDef.modelOnly && caseDef.modelOnly !== model) return { status: 'SKIP', detail: '' };
  const setup = typeof caseDef.setup === 'function' ? caseDef.setup(model) : (caseDef.setup || {});
  if (setup.mode === 'simple') {
    // handled by caller via mount override
  }
  const c = mount(model, setup);
  const ctx = makeCtx(c, model);
  try {
    if (typeof caseDef.run === 'function') {
      let res = await caseDef.run(ctx, model);
      if (res === undefined || res === null || res === true) {
        return { status: 'PASS', detail: '' };
      }
      if (res === false) return { status: 'FAIL', detail: 'run() returned false' };
      if (typeof res === 'object' && res.status) {
        return { status: res.status, detail: res.note || res.detail || '' };
      }
      let checks = [];
      if (Array.isArray(res)) checks = res;
      else if (typeof res === 'object') checks = [res];
      const failed = checks.filter((x) => !x.ok);
      if (!failed.length) return { status: 'PASS', detail: '' };
      return {
        status: 'FAIL',
        detail: failed
          .map((f) => `${f.name || 'check'}: expected ${JSON.stringify(f.expected)} got ${JSON.stringify(f.actual)}`)
          .join(' | ')
      };
    }
    // Declarative form: keys + expect(ctx, display, state)
    const keyList = typeof caseDef.keys === 'function' ? caseDef.keys(model) : (caseDef.keys || []);
    await ctx.keys(keyList);
    if (typeof caseDef.expect === 'function') {
      const res = await caseDef.expect(ctx, model);
      if (res === true || res === undefined) return { status: 'PASS', detail: '' };
      if (res === false) return { status: 'FAIL', detail: 'expect() returned false' };
      let checks = Array.isArray(res) ? res : [res];
      if (typeof res === 'object' && !Array.isArray(res) && 'ok' in res) checks = [res];
      const failed = checks.filter((x) => x && !x.ok);
      if (!failed.length) return { status: 'PASS', detail: '' };
      return {
        status: 'FAIL',
        detail: failed
          .map((f) => `${f.name || 'check'}: expected ${JSON.stringify(f.expected)} got ${JSON.stringify(f.actual)}`)
          .join(' | ')
      };
    }
    return { status: 'TODO', detail: 'no expectation defined' };
  } catch (err) {
    return { status: 'FAIL', detail: `threw: ${err && err.message ? err.message : String(err)}` };
  }
}

async function runModule(moduleId, models = MODELS, opts = {}) {
  const mod = MODULES[moduleId];
  if (!mod) throw new Error(`Unknown module "${moduleId}"`);
  const skipIds = new Set(opts.skipIds || []);
  const out = { module: moduleId, title: mod.title, models: {}, cases: {} };
  for (const model of models) {
    out.models[model] = { pass: 0, fail: 0, todo: 0, pending: 0, query: 0, skip: 0, failures: [], pendingList: [], queries: [] };
  }
  for (const caseDef of mod.cases) {
    if (skipIds.has(caseDef.id)) {
      out.cases[caseDef.id] = { external: true };
      continue;
    }
    out.cases[caseDef.id] = {};
    for (const model of models) {
      const r = await runCase(current, model, caseDef);
      const bucket = out.models[model];
      out.cases[caseDef.id][model] = r;
      if (r.status === 'PASS') bucket.pass += 1;
      else if (r.status === 'FAIL') {
        bucket.fail += 1;
        bucket.failures.push({ id: caseDef.id, title: caseDef.title, detail: r.detail });
      } else if (r.status === 'TODO') bucket.todo += 1;
      else if (r.status === 'PENDING') {
        bucket.pending += 1;
        bucket.pendingList.push({ id: caseDef.id, title: caseDef.title, detail: r.detail });
      } else if (r.status === 'QUERY') {
        bucket.query += 1;
        bucket.queries.push({ id: caseDef.id, title: caseDef.title, detail: r.detail });
      } else if (r.status === 'SKIP') bucket.skip += 1;
    }
  }
  return out;
}

async function smoke(showKeys = false) {
  const out = {};
  for (const model of MODELS) {
    const c = mount(model, {});
    const ctx = makeCtx(c, model);
    await ctx.keys(['2', '+', '3', 'EXE']);
    const d = display(c);
    out[model] = {
      expr: d.exprMath,
      result: d.resultMath,
      resultText: d.resultText,
      keys: keyButtons(c).length,
      angle: d.angleIndicator,
      history: state(c).historyLength
    };
    if (showKeys) {
      const fresh = mount(model, {});
      out[model].keyInfo = keyInfo(fresh);
    }
  }
  return out;
}

async function offlineSmoke(model) {
  const c = mount(model, {});
  const ctx = makeCtx(c, model);
  await ctx.keys(['2', '+', '3', 'EXE']);
  const d = display(c);
  const st = state(c);
  return {
    ok: d.resultNorm === '5' && st.model === model && keyButtons(c).length === 50 && st.historyLength === 2,
    model: st.model,
    result: d.resultNorm,
    keys: keyButtons(c).length,
    history: st.historyLength,
    href: location.href,
    controlled: Boolean(navigator.serviceWorker && navigator.serviceWorker.controller)
  };
}

function snapshot(calc) {
  const d = display(calc);
  const s = state(calc);
  return JSON.stringify({
    s: {
      input: s.input,
      tokens: s.tokens,
      shift: s.shiftActive,
      alpha: s.alphaActive,
      visible: s.visible,
      fracMode: s.fracMode,
      sto: s.stoPending,
      menu: s.menuOpen,
      setup: s.setupOpen,
      optn: s.optnMenu,
      vars: s.varsMenu,
      catalog: s.catalogOpen,
      qr: s.qrOpen,
      recall: s.recallOpen,
      reset: s.resetOpen,
      cwConst: s.cwConstOpen,
      cwCleared: s.cwResultCleared,
      eng: s.engShift,
      app: s.activeAppId,
      hist: s.historyLength,
      last: s.lastEntry,
      ans: s.ansValue,
      varsStore: s.vars,
      histIdx: s.historyIndex,
      toasts: s.toasts,
      stamped: s.stamped,
      runMatView: s.runMatView,
      matVctMode: s.matVctMode,
      insertMode: s.insertMode,
      clipboard: s.clipboard
    },
    d: {
      exprHtml: d.exprHtml || '',
      exprText: d.exprText || '',
      resultText: d.resultText || '',
      resultHtml: d.resultHtml || '',
      bodyHtml: d.bodyHtml || '',
      bodyText: d.bodyText || '',
      mainMenuHidden: d.mainMenuHidden,
      softkeys: d.softkeys || null,
      indicators: d.indicators || null,
      status: d.status || null,
      shiftIndicator: d.shiftIndicator,
      alphaIndicator: d.alphaIndicator
    }
  });
}

async function diagKeys() {
  const out = {};
  for (const model of MODELS) {
    // Normal key response: seed 12, then click the key, compare snapshots.
    const c0 = mount(model, {});
    const infos = keyInfo(c0);
    const normal = [];
    for (const info of infos) {
      const c = mount(model, {});
      const ctx = makeCtx(c, model);
      await ctx.keys(['1', '2']);
      const before = snapshot(c);
      keyButtons(c)[info.i].click();
      await Promise.resolve();
      const after = snapshot(c);
      normal.push({ i: info.i, act: info.act, main: info.main, changed: before !== after });
    }
    // SHIFT effects with a prior result.
    const shifted = [];
    for (const info of infos) {
      if (!info.shift || info.shift === info.act) continue;
      const c = mount(model, {});
      const ctx = makeCtx(c, model);
      await ctx.keys(['2', '+', '3', 'EXE']);
      const before = snapshot(c);
      await ctx.keys(['SHIFT']);
      keyButtons(c)[info.i].click();
      await Promise.resolve();
      const s = state(c);
      const after = snapshot(c);
      shifted.push({
        i: info.i, main: info.main, label: info.shiftLabel, target: info.shift,
        changed: before !== after, input: s.input, hist: s.historyLength, app: s.activeAppId,
        flags: { menu: s.menuOpen, setup: s.setupOpen, optn: s.optnMenu, vars: s.varsMenu, catalog: s.catalogOpen, qr: s.qrOpen, recall: s.recallOpen, reset: s.resetOpen, cwConst: s.cwConstOpen, sto: s.stoPending },
        body: (display(c).bodyText || '').slice(0, 140)
      });
    }
    // ALPHA effects.
    const alpha = [];
    for (const info of infos) {
      if (!info.alpha || info.alpha === info.act) continue;
      const c = mount(model, {});
      const ctx = makeCtx(c, model);
      await ctx.keys(['2', '+', '3', 'EXE']);
      const before = snapshot(c);
      await ctx.keys(['ALPHA']);
      keyButtons(c)[info.i].click();
      await Promise.resolve();
      const s = state(c);
      const after = snapshot(c);
      alpha.push({
        i: info.i, main: info.main, label: info.alphaLabel, target: info.alpha,
        changed: before !== after, input: s.input, hist: s.historyLength, app: s.activeAppId,
        body: (display(c).bodyText || '').slice(0, 100)
      });
    }
    out[model] = { normal, shifted, alpha };
  }
  return out;
}

window.CalcHarness = {
  ready: true,
  MODULES,
  MODELS,
  mount,
  display,
  state,
  press,
  resolveButton,
  keyButtons,
  keyInfo,
  mathText,
  runModule,
  smoke,
  offlineSmoke,
  diagKeys
};
