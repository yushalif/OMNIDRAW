/* OmniBoard calculator test cases.
 *
 * Case schema (executed by tests/calc-harness.js through real on-screen key clicks):
 *   {
 *     id: 'M2.1',
 *     title: '2+3×4=14',
 *     todo: true,                         // remove when implemented
 *     setup: { angleUnit: 'Rad' },        // optional
 *     modelOnly: 'fx-991ex',              // optional
 *     keys: ['2','+','3','×','4','EXE'],  // array, or (model) => array
 *     expect: (ctx, model) => ({ ok, expected, actual }) | [checks] | boolean,
 *     // OR run: async (ctx, model) => true | false | { status: 'PENDING'|'QUERY'|'PASS'|'FAIL', note }
 *   }
 * Keys are visible main labels ("SHIFT", "ALPHA", "DEL", "AC", "EXE"/"=", "UP", "F1"...);
 * "SHIFT" then a key presses the real SHIFT path (data-shift) just like the on-screen UI.
 * "act:ins:7" presses by data-act; "label:√□" presses by exact visible main label.
 * Statuses per the task: TODO / PASS / FAIL / PENDING / QUERY.
 */

export const MODELS = ['fx-991ex', 'fx-cg50'];

const todo = (id, title, extra = {}) => ({ id, title, todo: true, ...extra });

/* =====================================================================
 * Module 1 (Keys and labels) expectations from real hardware references
 * (fx-991EX US/German keypad photos, fx-CG50 front photo + user manual).
 * ===================================================================== */

const normLabel = (s) =>
  String(s == null ? '' : s)
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/𝑎/g, 'a')
    .replace(/ˣ/g, 'x')
    .replace(/\s+/g, ' ')
    .trim();

const check = (name, ok, expected, actual) => ({ name, ok: Boolean(ok), expected, actual });
const checkEqual = (name, expected, actual) =>
  check(name, JSON.stringify(expected) === JSON.stringify(actual), expected, actual);

function multisetDiff(expected, actual) {
  const count = new Map();
  for (const e of expected) count.set(e, (count.get(e) || 0) + 1);
  const extra = [];
  for (const a of actual) {
    if (count.get(a)) count.set(a, count.get(a) - 1);
    else extra.push(a);
  }
  const missing = [];
  for (const [k, n] of count) for (let i = 0; i < n; i++) missing.push(k);
  return { missing, extra };
}

function checkMultiset(name, expected, actual) {
  const e = expected.map(normLabel);
  const a = actual.map(normLabel);
  const { missing, extra } = multisetDiff(e, a);
  const ok = !missing.length && !extra.length;
  return check(
    name,
    ok,
    ok ? `${e.length} items` : { count: e.length, missing, extra },
    ok ? `${a.length} items` : { count: a.length, missing, extra }
  );
}

const tripleKey = (main, shift, alpha) =>
  [normLabel(main), normLabel(shift), normLabel(alpha)].join(' | ');

function checkTriples(name, expected, actual) {
  const e = expected.map(([m, s, a]) => tripleKey(m, s, a));
  const a = actual.map(([m, s, al]) => tripleKey(m, s, al));
  const { missing, extra } = multisetDiff(e, a);
  const ok = !missing.length && !extra.length;
  return check(
    name,
    ok,
    ok ? `${e.length} legend rows` : { count: e.length, missing, extra },
    ok ? `${a.length} legend rows` : { count: a.length, missing, extra }
  );
}

// Real fx-991EX keypad (50 keys)
const CW_MAIN_991 = [
  'SHIFT', 'ALPHA', '▲', '◀', '▶', '▼', 'MENU', 'ON',
  'OPTN', 'CALC', '∫dx', 'x',
  '■□', '√□', 'x²', 'x■', 'log□□', 'ln',
  '(−)', `° ' "`, 'x⁻¹', 'sin', 'cos', 'tan',
  'STO', 'ENG', '(', ')', 'S⇔D', 'M+',
  '7', '8', '9', 'DEL', 'AC',
  '4', '5', '6', '×', '÷',
  '1', '2', '3', '+', '−',
  '0', '•', '×10x', 'Ans', '='
];

const CW_LEG_991 = [
  ['SHIFT', '', ''], ['ALPHA', '', ''], ['▲', '', ''], ['◀', '', ''], ['▶', '', ''], ['▼', '', ''],
  ['MENU', 'SET UP', ''], ['ON', '', ''],
  ['OPTN', 'QR', ''], ['CALC', 'SOLVE', '='], ['∫dx', 'd/dx', ':'], ['x', 'Σ', ''],
  ['■□', '■ □/□', ''], ['√□', '³√□', ''], ['x²', 'x³', ''], ['x■', '■√□', ''], ['log□□', '10■', ''], ['ln', 'e■', ''],
  ['(−)', 'log', 'A'], [`° ' "`, 'FACT', 'B'], ['x⁻¹', 'x!', 'C'], ['sin', 'sin⁻¹', 'D'], ['cos', 'cos⁻¹', 'E'], ['tan', 'tan⁻¹', 'F'],
  ['STO', 'RECALL', 'z'], ['ENG', '←', 'i'], ['(', 'Abs', ''], [')', ',', 'x'], ['S⇔D', 'a b/c⇔d/c', 'y'], ['M+', 'M−', 'M'],
  ['7', 'CONST', ''], ['8', 'CONV', ''], ['9', 'RESET', ''], ['DEL', 'INS', 'UNDO'], ['AC', 'OFF', ''],
  ['4', 'MATRIX', ''], ['5', 'VECTOR', ''], ['6', '', ''], ['×', 'nPr', ''], ['÷', 'nCr', ''],
  ['1', 'STAT', ''], ['2', 'CMPLX', ''], ['3', 'BASE', ''], ['+', 'Pol', ''], ['−', 'Rec', ''],
  ['0', 'Rnd', ''], ['•', 'Ran#', 'RanInt'], ['×10x', 'π', 'e'], ['Ans', '%', ''], ['=', '', '']
];

// Real fx-CG50 keypad (50 keys)
const CG_MAIN = [
  'F1', 'F2', 'F3', 'F4', 'F5', 'F6',
  'SHIFT', 'OPTN', 'VARS', 'MENU', '▲', '◀', '▶', '▼', 'ALPHA', 'x²', '∧', 'EXIT',
  'X,θ,T', 'log', 'ln', 'sin', 'cos', 'tan', '■□', 'S↔D', '(', ')', ',', '→',
  '7', '8', '9', 'DEL', 'AC/ON',
  '4', '5', '6', '×', '÷',
  '1', '2', '3', '+', '−',
  '0', '•', '×10x', '(−)', 'EXE'
];

const CG_LEG = [
  ['F1', '', ''], ['F2', '', ''], ['F3', '', ''], ['F4', '', ''], ['F5', '', ''], ['F6', '', ''],
  ['SHIFT', '', ''], ['OPTN', '', ''], ['VARS', 'PRGM', ''], ['MENU', 'SET UP', ''],
  ['▲', '', ''], ['◀', '', ''], ['▶', '', ''], ['▼', '', ''],
  ['ALPHA', 'A-LOCK', ''], ['x²', '√', 'r'], ['∧', 'x√', 'θ'], ['EXIT', 'QUIT', ''],
  ['X,θ,T', '∠', 'A'], ['log', '10x', 'B'], ['ln', 'ex', 'C'], ['sin', 'sin⁻¹', 'D'], ['cos', 'cos⁻¹', 'E'], ['tan', 'tan⁻¹', 'F'],
  ['■□', '■ □/□', 'G'], ['S↔D', 'a b/c↔d/c', 'H'], ['(', '³√', 'I'], [')', 'x⁻¹', 'J'], [',', '∫dx', 'K'], ['→', 'd/dx', 'L'],
  ['7', 'CAPTURE', 'M'], ['8', 'CLIP', 'N'], ['9', 'PASTE', 'O'], ['DEL', 'INS', 'UNDO'], ['AC/ON', 'OFF', ''],
  ['4', 'CATALOG', 'P'], ['5', 'FORMAT', 'Q'], ['6', '', 'R'], ['×', '{', 'S'], ['÷', '}', 'T'],
  ['1', 'List', 'U'], ['2', 'Mat', 'V'], ['3', 'x!', 'W'], ['+', '[', 'X'], ['−', ']', 'Y'],
  ['0', 'i', 'Z'], ['•', '=', 'SPACE'], ['×10x', 'π', '”'], ['(−)', 'Ans', ''], ['EXE', '↵', '']
];

// Expected inserted token/display fragment for a legend label (overrides data-* act text).
const LEGEND_EXPECT = {
  log: 'log10(',
  '10■': '10^(',
  '10x': '10^(',
  'e■': 'exp(',
  ex: 'exp(',
  'x!': '!',
  '³√□': 'cbrt(',
  '³√': 'cbrt(',
  Abs: 'abs(',
  'x⁻¹': '^(-1)',
  'Σ': '\\sum{',
  '{': '{',
  '}': '}',
  'π': 'pi',
  e: 'e',
  i: 'i',
  '∠': '∠',
  '=': '=',
  '[': '[',
  ']': ']',
  '%': '%',
  ',': ',',
  'Ran#': 'Ran#',
  RanInt: 'RanInt(',
  Pol: 'pol(',
  Rec: 'rec(',
  nPr: 'nPr(',
  nCr: 'nCr(',
  Rnd: 'round(',
  '√': 'sqrt(',
  'x√': '^(1/',
  '∫dx': '\\int{',
  'd/dx': '\\deriv{',
  'θ': 'θ',
  SPACE: ' ',
  '”': '"'
};

const probeLegendKey = async (ctx, model, info, mode) => {
  const legend = normLabel(mode === 'shift' ? info.shiftLabel : info.alphaLabel);
  const target = mode === 'shift' ? info.shift : info.alpha;
  const main = normLabel(info.main);
  if (!legend) return null;

  // A labelled secondary function that falls back to the main action is junk,
  // except EXE's ↵ return legend which is the same action as EXE.
  if (target === info.act && !(main === 'EXE' && legend === '↵')) {
    return { kind: 'wrong', reason: `${main} ${mode} "${legend}" falls back to main "${info.act}"` };
  }
  if (legend === 'A-LOCK') {
    const c = ctx.fresh();
    await c.keys(['SHIFT']);
    await c.pressIndex(info.i);
    const st = c.state();
    return st.alphaActive
      ? { kind: 'ok' }
      : { kind: 'dead', reason: `${main} SHIFT A-LOCK (alpha lock) not implemented` };
  }

  const c = ctx.fresh();
  let prelude = ['2', '+', '3', 'EXE'];
  if (target === 'exe' && mode === 'shift') prelude = ['2', '+', '3'];
  if (target === 'solve') prelude = ['1', '+', '2'];
  if (target === 'clip' || target === 'paste') prelude = ['1', '2', '+', '3'];
  if (target === 'undo') prelude = ['1', '2', '3', 'DEL'];
  if (target === 'ins-toggle') prelude = ['1', '2'];
  await c.keys(prelude);
  if (target === 'eng-left') await c.keys(['ENG']);
  if (target === 'paste') {
    const cinfo = c.keyInfo().find((k) => normLabel(k.main) === '8');
    if (cinfo) {
      await c.keys(['SHIFT']);
      await c.pressIndex(cinfo.i);
    }
    await c.keys(['AC']);
  }
  const bs = c.state();
  const before = c.snapshot();
  await c.keys([mode === 'shift' ? 'SHIFT' : 'ALPHA']);
  await c.pressIndex(info.i);
  const st = c.state();
  const after = c.snapshot();
  const changed = before !== after;
  const toasts = st.toasts.slice(bs.toasts.length);

  const isToken = target.startsWith('ins:') || target.startsWith('var:');
  if (isToken || Object.prototype.hasOwnProperty.call(LEGEND_EXPECT, legend)) {
    const frag = Object.prototype.hasOwnProperty.call(LEGEND_EXPECT, legend)
      ? LEGEND_EXPECT[legend]
      : target.slice(4);
    const inp = st.input || '';
    let ok = inp.includes(frag);
    if (frag === ' ') ok = inp.includes(' ');
    if (frag === '"') ok = inp.includes('"') || inp.includes('”');
    if (!ok) {
      return {
        kind: changed ? 'wrong' : 'dead',
        reason: `${main} ${mode} "${legend}" expected input containing ${JSON.stringify(frag)}, got ${JSON.stringify(inp)}`
      };
    }
    return { kind: 'ok' };
  }

  if (target.startsWith('app:')) {
    if (model === 'fx-991ex') {
      const expMap = { '1': 'stat', '2': 'cplx', '3': 'base', '4': 'matrix', '5': 'vector' };
      const exp = expMap[main];
      if (exp) {
        return st.activeAppId === exp
          ? { kind: 'ok' }
          : { kind: 'wrong', reason: `${main} SHIFT "${legend}" launched "${st.activeAppId}", expected "${exp}"` };
      }
      return { kind: changed ? 'ok' : 'dead', reason: `${main} SHIFT "${legend}" no response` };
    }
    if (main === 'VARS') {
      return st.activeAppId === 'basen' ? { kind: 'ok' } : { kind: 'wrong', reason: `VARS SHIFT PRGM launched "${st.activeAppId}", expected Program` };
    }
    if (main === '1') {
      return st.activeAppId === 'stat' ? { kind: 'ok' } : { kind: 'wrong', reason: `1 SHIFT List launched "${st.activeAppId}", expected stat list` };
    }
    if (main === '2') {
      const ok = st.activeAppId === 'runmat' && st.runMatView === 'mat-list' && st.matVctMode === 'mat';
      return ok ? { kind: 'ok' } : { kind: 'wrong', reason: `2 SHIFT Mat opened app=${st.activeAppId} view=${st.runMatView}/${st.matVctMode}, expected Matrix editor` };
    }
    return { kind: changed ? 'ok' : 'dead', reason: `${main} SHIFT "${legend}" no response` };
  }

  let ok = null;
  let reason = '';
  switch (target) {
    case 'setup': ok = st.setupOpen; reason = 'SET UP did not open'; break;
    case 'qr': ok = st.qrOpen; reason = 'QR did not open'; break;
    case 'recall': ok = st.recallOpen; reason = 'RECALL did not open'; break;
    case 'reset': ok = st.resetOpen; reason = 'RESET did not open'; break;
    case 'const': ok = st.cwConstOpen; reason = 'CONST did not open'; break;
    case 'catalog': ok = st.catalogOpen; reason = 'CATALOG did not open'; break;
    case 'close': ok = !st.visible; reason = 'OFF did not close calculator'; break;
    case 'menu': ok = st.menuOpen; reason = 'QUIT did not open main menu'; break;
    case 'fact': ok = toasts.some((t) => /FACT/i.test(t)); reason = 'FACT produced no factorization toast'; break;
    case 'solve': ok = st.historyLength > bs.historyLength; reason = 'SOLVE did not evaluate expression'; break;
    case 'eng-left': ok = st.engShift === Math.max(0, bs.engShift - 1) && st.engShift < bs.engShift; reason = 'ENG ← did not decrement engineering exponent'; break;
    case 'm-minus': ok = st.vars.M !== bs.vars.M; reason = 'M− did not change memory M'; break;
    case 'toggle-mixed': ok = st.fracMode !== bs.fracMode; reason = 'S⇔D shift (a b/c⇔d/c) did not toggle fraction mode'; break;
    case 'toggle-sd': ok = JSON.stringify(st.lastEntry) !== JSON.stringify(bs.lastEntry); reason = 'S↔D did not toggle result display mode'; break;
    case 'stamp': ok = st.stamped.length > bs.stamped.length || toasts.some((t) => /Stamped/i.test(t)); reason = 'CAPTURE/Stamp produced no board stamp'; break;
    case 'clip': ok = st.clipboard.includes('12+3') || toasts.some((t) => /clip|copy/i.test(t)); reason = 'CLIP did not copy expression'; break;
    case 'paste': ok = (st.input || '').includes('12+3'); reason = `PASTE did not restore clipboard, input="${st.input}"`; break;
    case 'ins-toggle': ok = st.insertMode !== bs.insertMode; reason = 'INS did not toggle insert mode'; break;
    case 'undo': ok = st.input === '123'; reason = `UNDO did not restore "123", input="${st.input}"`; break;
    default: ok = null; break;
  }
  if (ok === null) {
    if (!changed) return { kind: 'dead', reason: `${main} ${mode} "${legend}" (${target}) gave no observable response` };
    return { kind: 'ok' };
  }
  if (!ok) return { kind: changed ? 'wrong' : 'dead', reason: `${main} ${mode} "${legend}" (${target}): ${reason}` };
  return { kind: 'ok' };
};

async function scanSecondary(ctx, model, mode) {
  const infos = ctx.keyInfo();
  const out = { ok: 0, wrong: [], dead: [] };
  for (const info of infos) {
    const legend = mode === 'shift' ? info.shiftLabel : info.alphaLabel;
    if (!normLabel(legend)) continue;
    const r = await probeLegendKey(ctx, model, info, mode);
    if (!r) continue;
    if (r.kind === 'ok') out.ok += 1;
    else if (r.kind === 'wrong') out.wrong.push(r.reason);
    else out.dead.push(r.reason);
  }
  return out;
}

async function probeNormalKeys(ctx, model) {
  const infos = ctx.keyInfo();
  const dead = [];
  let tested = 0;
  for (let i = 0; i < infos.length; i += 1) {
    const info = infos[i];
    const main = normLabel(info.main);
    const act = info.act;
    // Run-Matrix root has no F5/F6 softkey in this app; softkey behaviour is M10.2.
    if (model === 'fx-cg50' && (main === 'F5' || main === 'F6')) continue;
    const c = ctx.fresh();
    let prelude = ['1', '2', '+', '3'];
    if (['toggle-sd', 'm-plus', 'eng', 'dpad:up', 'dpad:down'].includes(act)) {
      prelude = ['2', '+', '3', 'EXE'];
    }
    if (act === 'exe') prelude = ['2', '+', '3'];
    if (act === 'calc') prelude = ['2', '+', '3'];
    if (act === 'dpad:down') prelude = ['2', '+', '3', 'EXE', 'UP'];
    if (act === 'dpad:right') prelude = ['1', '2', '+', '3', 'LEFT'];
    if (act === 'on' || act === 'ac' || act === 'del') prelude = ['1', '2', '+', '3'];
    await c.keys(prelude);
    const before = c.snapshot();
    await c.pressIndex(i);
    const after = c.snapshot();
    tested += 1;
    if (before === after) dead.push(`${main} (${act})`);
  }
  return { tested, dead };
}

const m1Cases = [
  {
    id: 'M1.1',
    title: '991EX keypad key set and main labels match real fx-991EX',
    modelOnly: 'fx-991ex',
    run: (ctx) => {
      const info = ctx.keyInfo();
      return [checkMultiset('991EX main key labels', CW_MAIN_991, info.map((k) => k.main))];
    }
  },
  {
    id: 'M1.2',
    title: 'CG50 keypad key set and main labels match real fx-CG50',
    modelOnly: 'fx-cg50',
    run: (ctx) => {
      const info = ctx.keyInfo();
      const fcaps = Array.from(ctx.win.querySelectorAll('.cg-fkey-top-lbl')).map((el) => ctx.normText(el.textContent));
      return [
        checkMultiset('CG50 main key labels', CG_MAIN, info.map((k) => k.main)),
        checkMultiset('CG50 F1-F6 top captions', ['Trace', 'Zoom', 'V-Window', 'Sketch', 'G-Solv', 'G↔T'], fcaps)
      ];
    }
  },
  {
    id: 'M1.3',
    title: '991EX SHIFT/ALPHA legends attached to correct keys',
    modelOnly: 'fx-991ex',
    run: (ctx) => {
      const info = ctx.keyInfo();
      return [checkTriples('991EX SHIFT/ALPHA legends', CW_LEG_991, info.map((k) => [k.main, k.shiftLabel, k.alphaLabel]))];
    }
  },
  {
    id: 'M1.4',
    title: 'CG50 SHIFT/ALPHA legends attached to correct keys (incl. eˣ/EXE check)',
    modelOnly: 'fx-cg50',
    run: (ctx) => {
      const info = ctx.keyInfo();
      const lnKey = info.find((k) => normLabel(k.main) === 'ln');
      const exeKey = info.find((k) => normLabel(k.main) === 'EXE');
      return [
        checkTriples('CG50 SHIFT/ALPHA legends', CG_LEG, info.map((k) => [k.main, k.shiftLabel, k.alphaLabel])),
        checkEqual('ln SHIFT legend is eˣ', 'ex', normLabel(lnKey && lnKey.shiftLabel)),
        checkEqual('EXE SHIFT legend is ↵ (not eˣ)', '↵', normLabel(exeKey && exeKey.shiftLabel))
      ];
    }
  },
  {
    id: 'M1.5',
    title: 'Every key responds to a normal press (991EX)',
    modelOnly: 'fx-991ex',
    run: async (ctx, model) => {
      const r = await probeNormalKeys(ctx, model);
      return [check(`991EX normal keys responding (${r.tested} tested)`, r.dead.length === 0, 'no dead keys', r.dead)];
    }
  },
  {
    id: 'M1.6',
    title: 'Every key responds to a normal press (CG50)',
    modelOnly: 'fx-cg50',
    run: async (ctx, model) => {
      const r = await probeNormalKeys(ctx, model);
      return [check(`CG50 normal keys responding (${r.tested} tested)`, r.dead.length === 0, 'no dead keys', r.dead)];
    }
  },
  {
    id: 'M1.7',
    title: 'Every SHIFT function works or is listed PENDING (no junk/silent fail)',
    run: async (ctx, model) => {
      const r = await scanSecondary(ctx, model, 'shift');
      if (r.wrong.length) {
        return { status: 'FAIL', note: `wrong/junk: ${r.wrong.join('; ')}` + (r.dead.length ? ` | silent: ${r.dead.join('; ')}` : '') };
      }
      if (r.dead.length) {
        return { status: 'PENDING', note: `unimplemented SHIFT functions (${r.dead.length}): ${r.dead.join('; ')}` };
      }
      return { status: 'PASS' };
    }
  },
  {
    id: 'M1.8',
    title: 'Every ALPHA function works or is listed PENDING (no junk/silent fail)',
    run: async (ctx, model) => {
      const r = await scanSecondary(ctx, model, 'alpha');
      if (r.wrong.length) {
        return { status: 'FAIL', note: `wrong/junk: ${r.wrong.join('; ')}` + (r.dead.length ? ` | silent: ${r.dead.join('; ')}` : '') };
      }
      if (r.dead.length) {
        return { status: 'PENDING', note: `unimplemented ALPHA functions (${r.dead.length}): ${r.dead.join('; ')}` };
      }
      return { status: 'PASS' };
    }
  },
  {
    id: 'M1.9',
    title: 'SHIFT indicator toggles on/off and cancels ALPHA',
    run: async (ctx) => {
      const checks = [];
      const d0 = ctx.display();
      checks.push(check('initial S/A indicators off', !d0.shiftIndicator && !d0.alphaIndicator, { S: false, A: false }, { S: d0.shiftIndicator, A: d0.alphaIndicator }));
      await ctx.keys(['SHIFT']);
      let d = ctx.display();
      checks.push(check('SHIFT turns S on', d.shiftIndicator === true && d.alphaIndicator === false, { S: true, A: false }, { S: d.shiftIndicator, A: d.alphaIndicator }));
      await ctx.keys(['SHIFT']);
      d = ctx.display();
      checks.push(check('SHIFT again turns S off', d.shiftIndicator === false, false, d.shiftIndicator));
      await ctx.keys(['ALPHA', 'SHIFT']);
      d = ctx.display();
      checks.push(check('SHIFT cancels ALPHA', d.shiftIndicator === true && d.alphaIndicator === false, { S: true, A: false }, { S: d.shiftIndicator, A: d.alphaIndicator }));
      await ctx.keys(['ALPHA']);
      d = ctx.display();
      checks.push(check('ALPHA turns A on and cancels SHIFT', d.alphaIndicator === true && d.shiftIndicator === false, { S: false, A: true }, { S: d.shiftIndicator, A: d.alphaIndicator }));
      await ctx.keys(['ALPHA']); // release A-LOCK (SHIFT was active when ALPHA was pressed)
      await ctx.keys(['ALPHA', '7']);
      d = ctx.display();
      checks.push(check('pressing a key consumes SHIFT/ALPHA', !d.shiftIndicator && !d.alphaIndicator, { S: false, A: false }, { S: d.shiftIndicator, A: d.alphaIndicator }));
      return checks;
    }
  },
  {
    id: 'M1.10',
    title: 'ALPHA indicator toggles on/off and cancels SHIFT',
    run: async (ctx) => {
      const checks = [];
      await ctx.keys(['ALPHA']);
      let d = ctx.display();
      checks.push(check('ALPHA turns A on', d.alphaIndicator === true && d.shiftIndicator === false, { S: false, A: true }, { S: d.shiftIndicator, A: d.alphaIndicator }));
      await ctx.keys(['ALPHA']);
      d = ctx.display();
      checks.push(check('ALPHA again turns A off', d.alphaIndicator === false, false, d.alphaIndicator));
      await ctx.keys(['SHIFT', 'ALPHA']);
      d = ctx.display();
      checks.push(check('ALPHA cancels SHIFT', d.alphaIndicator === true && d.shiftIndicator === false, { S: false, A: true }, { S: d.shiftIndicator, A: d.alphaIndicator }));
      await ctx.keys(['ALPHA']); // release A-LOCK (SHIFT was active when ALPHA was pressed)
      await ctx.keys(['ALPHA', '7']);
      d = ctx.display();
      checks.push(check('pressing a key consumes ALPHA', !d.alphaIndicator && !d.shiftIndicator, { S: false, A: false }, { S: d.shiftIndicator, A: d.alphaIndicator }));
      return checks;
    }
  },
  {
    id: 'M1.11',
    title: 'DEL deletes last token/template part cleanly',
    run: async (ctx, model) => {
      const checks = [];
      await ctx.keys(['1', '2', '+', '3']);
      checks.push(checkEqual('12+3', '12+3', ctx.display().exprMath));
      await ctx.keys(['DEL']);
      checks.push(checkEqual('DEL removes 3', '12+', ctx.display().exprMath));
      await ctx.keys(['DEL']);
      checks.push(checkEqual('DEL removes +', '12', ctx.display().exprMath));
      await ctx.keys(['DEL']);
      checks.push(checkEqual('DEL removes 2', '1', ctx.display().exprMath));

      const c = ctx.fresh();
      await c.keys(['act:frac', '1']);
      const denSel = model === 'fx-cg50' ? '[data-cg-frac-part="den"]' : '[data-cw-frac-part="den"]';
      await c.click(denSel);
      await c.keys(['2']);
      checks.push(checkEqual('fraction 1/2 entered', '1/2', c.display().exprMath));
      await c.keys(['DEL']);
      checks.push(checkEqual('DEL clears denominator digit', '1/□', c.display().exprMath));
      await c.keys(['DEL']);
      const stAfterMove = c.state();
      checks.push(check('DEL on empty denominator moves to numerator', stAfterMove.tokens.cursor.inFrac === true && stAfterMove.tokens.cursor.part === 'num', 'part=num', stAfterMove.tokens.cursor));
      await c.keys(['DEL']);
      checks.push(checkEqual('DEL clears numerator digit', '□/□', c.display().exprMath));
      await c.keys(['DEL']);
      checks.push(checkEqual('DEL removes empty fraction template', '', c.display().exprMath));

      const r = ctx.fresh();
      if (model === 'fx-991ex') await r.keys(['√□', '9']);
      else await r.keys(['SHIFT', 'x²', '9']);
      checks.push(checkEqual('radical √9 entered', '√9', r.display().exprMath));
      await r.keys(['DEL']);
      checks.push(checkEqual('DEL clears radicand digit', '√', r.display().exprMath));
      await r.keys(['DEL']);
      checks.push(checkEqual('DEL removes empty radical template', '', r.display().exprMath));
      return checks;
    }
  },
  {
    id: 'M1.12',
    title: 'AC clears input, pending state, and result/indicators per model',
    run: async (ctx, model) => {
      const checks = [];
      await ctx.keys(['2', '+', '3', 'EXE']);
      checks.push(checkEqual('2+3 result shown', '5', ctx.display().resultNorm));
      await ctx.keys(['ALPHA']);
      checks.push(check('ALPHA indicator on before AC', ctx.display().alphaIndicator === true, true, ctx.display().alphaIndicator));
      await ctx.keys(['AC']);
      let d = ctx.display();
      let s = ctx.state();
      checks.push(check('AC clears ALPHA indicator', d.alphaIndicator === false && d.shiftIndicator === false, { S: false, A: false }, { S: d.shiftIndicator, A: d.alphaIndicator }));
      checks.push(checkEqual('AC clears input line', '', d.exprMath));
      if (model === 'fx-991ex') {
        // fx-991EX: AC clears the live calculation and the displayed result resets to 0.
        checks.push(checkEqual('AC clears displayed result to 0 (991EX)', '0', d.resultNorm));
      } else {
        // fx-CG50 Run-Matrix: AC clears the live input line and indicators, while the
        // previous calculation/result stays visible in the scrollable history above.
        checks.push(checkEqual('AC keeps previous history result visible (CG50)', '5', d.resultNorm));
        const hBefore = s.historyLength;
        await ctx.keys(['6', '+', '1', 'EXE']);
        d = ctx.display();
        checks.push(checkEqual('next calculation starts fresh after AC (CG50)', '7', d.resultNorm));
        checks.push(checkEqual('AC did not delete Run-Matrix history (CG50)', hBefore + 1, ctx.state().historyLength));
      }

      const c = ctx.fresh();
      await c.keys(['STO']);
      await c.keys(['AC']);
      checks.push(check('AC cancels STO prompt', c.state().stoPending === false, false, c.state().stoPending));

      const m = ctx.fresh();
      await m.keys(['1', '+', '2']);
      checks.push(checkEqual('input before AC', '1+2', m.display().exprMath));
      await m.keys(['AC']);
      checks.push(checkEqual('AC while typing clears input', '', m.display().exprMath));

      const p = ctx.fresh();
      await p.keys(['MENU']);
      await p.keys(['AC']);
      checks.push(check('AC closes MENU popup', p.state().menuOpen === false, false, p.state().menuOpen));
      return checks;
    }
  },
  {
    id: 'M1.13',
    title: 'Cursor arrows move within input and history',
    run: async (ctx) => {
      const checks = [];
      const c = ctx.fresh();
      await c.keys(['1', '2', '+', '3', 'LEFT', '9']);
      checks.push(checkEqual('LEFT moves one character left (insert 9 before 3)', '12+93', c.display().exprMath));

      const d = ctx.fresh();
      await d.keys(['1', '2', '3', 'LEFT', 'LEFT', 'RIGHT', '9']);
      checks.push(checkEqual('LEFT LEFT RIGHT places cursor before 3', '1293', d.display().exprMath));

      const h = ctx.fresh();
      await h.keys(['2', '+', '3', 'EXE']);
      await h.keys(['4', '×', '5', 'EXE']);
      await h.keys(['UP']);
      checks.push(checkEqual('UP recalls previous expression (4×5)', '4×5', h.display().exprMath));
      await h.keys(['UP']);
      checks.push(checkEqual('UP again recalls 2+3', '2+3', h.display().exprMath));
      await h.keys(['DOWN']);
      checks.push(checkEqual('DOWN moves to 4×5', '4×5', h.display().exprMath));
      await h.keys(['DOWN']);
      checks.push(checkEqual('DOWN returns to empty live input', '', h.display().exprMath));
      return checks;
    }
  },
  {
    id: 'M1.14',
    title: 'INS toggles insert mode and inserts at cursor',
    run: async (ctx) => {
      const checks = [];
      const c = ctx.fresh();
      await c.keys(['1', '2']);
      await c.keys(['SHIFT', 'DEL']);
      checks.push(check('SHIFT+DEL turns insert mode on', c.state().insertMode === true, true, c.state().insertMode));
      await c.keys(['SHIFT', 'DEL']);
      checks.push(check('SHIFT+DEL again turns insert mode off', c.state().insertMode === false, false, c.state().insertMode));

      const ins = ctx.fresh();
      await ins.keys(['1', '2', 'LEFT']);
      await ins.keys(['SHIFT', 'DEL']);
      await ins.keys(['9']);
      checks.push(checkEqual('insert mode writes 9 between 1 and 2', '192', ins.display().exprMath));
      return checks;
    }
  },
  {
    id: 'M1.15',
    title: 'UNDO restores last edit (ALPHA+DEL)',
    run: async (ctx) => {
      const checks = [];
      const c = ctx.fresh();
      await c.keys(['1', '2', '3']);
      await c.keys(['DEL']);
      checks.push(checkEqual('after DEL input is 12', '12', c.display().exprMath));
      await c.keys(['ALPHA', 'DEL']);
      checks.push(checkEqual('ALPHA+DEL restores 123', '123', c.display().exprMath));
      return checks;
    }
  },
  {
    id: 'M1.16',
    title: 'Unimplemented functions listed PENDING, never silent or junk',
    run: async (ctx, model) => {
      const s = await scanSecondary(ctx, model, 'shift');
      const a = await scanSecondary(ctx, model, 'alpha');
      const wrong = [...s.wrong, ...a.wrong];
      const dead = [...s.dead, ...a.dead];
      if (wrong.length) {
        return { status: 'FAIL', note: `junk/fallback secondary functions: ${wrong.join('; ')}` + (dead.length ? ` | PENDING silent: ${dead.join('; ')}` : '') };
      }
      if (dead.length) {
        return { status: 'PENDING', note: `unimplemented (must be finished before next module): ${dead.join('; ')}` };
      }
      return { status: 'PASS' };
    }
  }
];

const keysList = (model, keys) => (typeof keys === 'function' ? keys(model) : keys);
const runKeys = async (ctx, model, keys, setup = {}) => {
  const c = ctx.fresh(setup);
  await c.keys(keysList(model, keys));
  return c;
};
const dmath = (s) => String(s == null ? '' : s).replace(/−/g, '-').replace(/\s+/g, ' ').trim();
const checkRes = (name, expected, d, field = 'resultNorm') => {
  const actual = field === 'resultMath' ? dmath(d[field]) : d[field];
  const exp = field === 'resultMath' ? dmath(expected) : String(expected);
  return checkEqual(name, exp, actual);
};
// Run a list of { keys, expect, field?, name?, setup?, check?(c,d)->checks[] }
const runList = async (ctx, model, list) => {
  const checks = [];
  for (const item of list) {
    const c = await runKeys(ctx, model, item.keys, item.setup || {});
    const d = c.display();
    if (item.expect !== undefined) {
      checks.push(checkRes(item.name || 'displayed result', item.expect, d, item.field || 'resultNorm'));
    }
    if (item.expectText !== undefined) {
      checks.push(checkEqual(item.name ? `${item.name} (text)` : 'displayed result text', String(item.expectText), d.resultText));
    }
    if (item.fn) checks.push(...(await item.fn(c, d)));
  }
  return checks;
};

const m2Cases = [
  {
    id: 'M2.1',
    title: '2+3×4=14',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['2', '+', '3', '×', '4', 'EXE'], expect: '14' }
    ])
  },
  {
    id: 'M2.2',
    title: '(−3)²=9',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['(', '(−)', '3', ')', 'x²', 'EXE'], expect: '9', expectText: '9' }
    ])
  },
  {
    id: 'M2.3',
    title: '−3²=−9',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['(−)', '3', 'x²', 'EXE'], expect: '-3'.replace('3', '9') }
    ])
  },
  {
    id: 'M2.4',
    title: '6÷2(1+2)=1',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['6', '÷', '2', '(', '1', '+', '2', ')', 'EXE'], expect: '1' }
    ])
  },
  {
    id: 'M2.5',
    title: '7−10=−3',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['7', '−', '1', '0', 'EXE'], expect: '-3', expectText: '−3' }
    ])
  },
  {
    id: 'M2.6',
    title: '0.1+0.2=0.3',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['0', '•', '1', '+', '0', '•', '2', 'EXE'], expect: '0.3', expectText: '0.3' }
    ])
  },
  {
    id: 'M2.7',
    title: '1÷0 → Math ERROR',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['1', '÷', '0', 'EXE'], expect: 'Math ERROR', expectText: 'Math ERROR' }
    ])
  },
  {
    id: 'M2.8',
    title: '2+×3 → Syntax ERROR',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['2', '+', '×', '3', 'EXE'], expect: 'Syntax ERROR', expectText: 'Syntax ERROR' }
    ])
  },
  {
    id: 'M2.9',
    title: 'Negative sign key vs subtraction operator',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['(−)', '5', '+', '3', 'EXE'], expect: '-2', name: '(−)5+3' },
      { keys: ['5', '−', '(−)', '3', 'EXE'], expect: '8', name: '5−(−)3' },
      { keys: ['5', '−', '3', 'EXE'], expect: '2', name: '5−3' },
      { keys: ['(−)', '5', '−', '(−)', '3', 'EXE'], expect: '-2', name: '(−)5−(−)3' }
    ])
  },
  {
    id: 'M2.10',
    title: 'Result numeric display formatting',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['1', '0', '0', '÷', '4', 'EXE'], expect: '25', expectText: '25', name: '100÷4' },
      { keys: ['0', '•', '2', '5', '×', '4', 'EXE'], expect: '1', expectText: '1', name: '0.25×4 no trailing zeros' },
      { keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '×', '1', 'EXE'], expect: '123456789', expectText: '123456789', name: '9-digit integer' },
      { keys: ['3', '−', '5', 'EXE'], expect: '-2', expectText: '−2', name: 'negative result uses minus glyph' },
      { keys: ['0', '−', '0', 'EXE'], expect: '0', expectText: '0', name: '0−0 is zero' }
    ])
  }
];

// Helpers for fraction-template input (real on-screen fraction key + d-pad)
const digits = (s) => String(s).split('');
const FRAC_KEY = 'act:frac';
const fracInput = (num, den) => [FRAC_KEY, ...digits(num), 'RIGHT', ...digits(den)];
const mixedInput = (whole, num, den) => ['SHIFT', FRAC_KEY, ...digits(whole), 'RIGHT', ...digits(num), 'RIGHT', ...digits(den)];

const m3Cases = [
  {
    id: 'M3.1',
    title: '1/4 + 2 3/8 = 21/8 (fraction shown first on CG50)',
    run: (ctx, model) => runList(ctx, model, [
      { keys: [...fracInput('1', '4'), '+', ...mixedInput('2', '3', '8'), 'EXE'], field: 'resultMath', expect: '21/8' }
    ])
  },
  {
    id: 'M3.2',
    title: '1/3 + 1/6 = 1/2',
    run: (ctx, model) => runList(ctx, model, [
      { keys: [...fracInput('1', '3'), '+', ...fracInput('1', '6'), 'EXE'], field: 'resultMath', expect: '1/2' }
    ])
  },
  {
    id: 'M3.3',
    title: '5/6 − 3/4 = 1/12',
    run: (ctx, model) => runList(ctx, model, [
      { keys: [...fracInput('5', '6'), '−', ...fracInput('3', '4'), 'EXE'], field: 'resultMath', expect: '1/12' }
    ])
  },
  {
    id: 'M3.4',
    title: 'S↔D / F↔D toggles 21/8 ↔ 2.625',
    run: async (ctx, model) => {
      const c = await runKeys(ctx, model, [...fracInput('1', '4'), '+', ...mixedInput('2', '3', '8'), 'EXE']);
      const checks = [];
      let d = c.display();
      checks.push(checkRes('initial fraction', '21/8', d, 'resultMath'));
      await c.press('act:toggle-sd');
      d = c.display();
      checks.push(checkEqual('S↔D → decimal (value)', '2.625', d.resultNorm));
      checks.push(checkEqual('S↔D → decimal (math)', '2.625', dmath(d.resultMath)));
      await c.press('act:toggle-sd');
      d = c.display();
      checks.push(checkRes('S↔D again → fraction', '21/8', d, 'resultMath'));
      if (c.win.querySelector('[data-top-act="toggle-sd"]')) {
        await c.top('toggle-sd');
        d = c.display();
        checks.push(checkEqual('F↔D top button → decimal', '2.625', d.resultNorm));
        await c.top('toggle-sd');
        d = c.display();
        checks.push(checkRes('F↔D top button → fraction', '21/8', d, 'resultMath'));
      }
      return checks;
    }
  },
  {
    id: 'M3.5',
    title: 'Mixed ↔ improper fraction conversion (a b/c ↔ d/c)',
    run: async (ctx, model) => {
      const c = await runKeys(ctx, model, [...fracInput('1', '4'), '+', ...mixedInput('2', '3', '8'), 'EXE']);
      const checks = [];
      let d = c.display();
      checks.push(checkRes('starts improper', '21/8', d, 'resultMath'));
      await c.keys(['SHIFT', 'act:toggle-sd']);
      d = c.display();
      checks.push(checkRes('SHIFT+S↔D → mixed 2 5/8', '2 5/8', d, 'resultMath'));
      checks.push(checkEqual('fracDisplayMode is ab/c', 'ab/c', c.state().fracDisplayMode));
      await c.keys(['SHIFT', 'act:toggle-sd']);
      d = c.display();
      checks.push(checkRes('SHIFT+S↔D again → improper', '21/8', d, 'resultMath'));
      checks.push(checkEqual('fracDisplayMode is d/c', 'd/c', c.state().fracDisplayMode));
      return checks;
    }
  },
  {
    id: 'M3.6',
    title: 'S↔D returns to fraction after decimal',
    run: async (ctx, model) => {
      const c = await runKeys(ctx, model, ['0', '•', '5', 'EXE']);
      const checks = [];
      let d = c.display();
      checks.push(checkEqual('0.5 shown as decimal', '0.5', d.resultNorm));
      await c.press('act:toggle-sd');
      d = c.display();
      checks.push(checkRes('S↔D → 1/2', '1/2', d, 'resultMath'));
      await c.press('act:toggle-sd');
      d = c.display();
      checks.push(checkEqual('S↔D again → 0.5', '0.5', d.resultNorm));
      return checks;
    }
  },
  {
    id: 'M3.7',
    title: 'Nested fractions 1/(1/2+1/3) = 6/5',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['1', '÷', '(', ...fracInput('1', '2'), '+', ...fracInput('1', '3'), ')', 'EXE'], field: 'resultMath', expect: '6/5' }
    ])
  },
  {
    id: 'M3.8',
    title: 'Fraction template input with multi-digit parts',
    run: async (ctx, model) => {
      const checks = [];
      const c1 = await runKeys(ctx, model, fracInput('12', '34'));
      let d = c1.display();
      checks.push(checkRes('input shows 12/34', '12/34', d, 'exprMath'));
      await c1.press('EXE');
      d = c1.display();
      checks.push(checkRes('12/34 simplifies to 6/17', '6/17', d, 'resultMath'));
      const c2 = await runKeys(ctx, model, [...mixedInput('12', '3', '4'), 'EXE']);
      d = c2.display();
      checks.push(checkRes('12 3/4 = 51/4', '51/4', d, 'resultMath'));
      return checks;
    }
  },
  {
    id: 'M3.9',
    title: 'Negative fraction result display and sign',
    run: async (ctx, model) => {
      const c = await runKeys(ctx, model, [...fracInput('1', '4'), '−', ...fracInput('3', '8'), 'EXE']);
      const d = c.display();
      const checks = [];
      checks.push(checkRes('1/4 − 3/8 = −1/8', '-1/8', d, 'resultMath'));
      checks.push(check('negative sign rendered before fraction', /−\s*<span class="(cw-res-frac|cg-frac)"/.test(d.resultHtml), '− then stacked fraction', d.resultHtml));
      return checks;
    }
  }
];

// Model-specific keys for roots / reciprocal (CG50 uses SHIFT legends)
const sqrtKeys = (model) => (model === 'fx-991ex' ? ['act:ins:sqrt('] : ['SHIFT', 'x²']);
const cbrtKeys = (model) => (model === 'fx-991ex' ? ['SHIFT', 'act:ins:sqrt('] : ['SHIFT', '(']);
const invKeys = (model) => (model === 'fx-991ex' ? ['act:ins:^(-1)'] : ['SHIFT', ')']);

const m4Cases = [
  {
    id: 'M4.1',
    title: '2^10=1024',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['2', 'act:ins:^', '1', '0', 'EXE'], expect: '1024', expectText: '1024' }
    ])
  },
  {
    id: 'M4.2',
    title: '√8=2√2',
    run: (ctx, model) => runList(ctx, model, [
      { keys: (m) => [...sqrtKeys(m), '8', 'EXE'], field: 'resultMath', expect: '2√2' }
    ])
  },
  {
    id: 'M4.3',
    title: '√2×√8=4',
    run: (ctx, model) => runList(ctx, model, [
      { keys: (m) => [...sqrtKeys(m), '2', '×', ...sqrtKeys(m), '8', 'EXE'], expect: '4', expectText: '4' }
    ])
  },
  {
    id: 'M4.4',
    title: '∛27=3',
    run: (ctx, model) => runList(ctx, model, [
      { keys: (m) => [...cbrtKeys(m), '2', '7', 'EXE'], expect: '3', expectText: '3' }
    ])
  },
  {
    id: 'M4.5',
    title: '5⁻¹=1/5',
    run: (ctx, model) => runList(ctx, model, [
      { keys: (m) => ['5', ...invKeys(m), 'EXE'], field: 'resultMath', expect: '1/5' }
    ])
  },
  {
    id: 'M4.6',
    title: '1.5×10³×2=3000',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['1', '•', '5', '×10x', '3', '×', '2', 'EXE'], expect: '3000', expectText: '3000' }
    ])
  },
  {
    id: 'M4.7',
    title: '√(−1) → Math ERROR (991EX) / Non-Real ERROR (CG50 Real)',
    run: (ctx, model) => runList(ctx, model, [
      {
        keys: (m) => [...sqrtKeys(m), '(−)', '1', 'EXE'],
        expect: model === 'fx-cg50' ? 'Non-Real ERROR' : 'Math ERROR',
        expectText: model === 'fx-cg50' ? 'Non-Real ERROR' : 'Math ERROR'
      }
    ])
  },
  {
    id: 'M4.8',
    title: 'x² key: 3²=9',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['3', 'x²', 'EXE'], expect: '9', expectText: '9' }
    ])
  },
  {
    id: 'M4.9',
    title: 'S↔D toggles surd/fraction result to decimal',
    run: async (ctx, model) => {
      const checks = [];
      let c = await runKeys(ctx, model, [...sqrtKeys(model), '8', 'EXE']);
      let d = c.display();
      checks.push(checkRes('√8 shows 2√2', '2√2', d, 'resultMath'));
      await c.press('act:toggle-sd');
      d = c.display();
      checks.push(checkEqual('S↔D → decimal value', '2.828427125', d.resultNorm));
      await c.press('act:toggle-sd');
      d = c.display();
      checks.push(checkRes('S↔D again → 2√2', '2√2', d, 'resultMath'));
      c = await runKeys(ctx, model, ['5', ...invKeys(model), 'EXE']);
      d = c.display();
      checks.push(checkRes('5⁻¹ shows 1/5', '1/5', d, 'resultMath'));
      await c.press('act:toggle-sd');
      d = c.display();
      checks.push(checkEqual('S↔D → 0.2', '0.2', d.resultNorm));
      await c.press('act:toggle-sd');
      d = c.display();
      checks.push(checkRes('S↔D again → 1/5', '1/5', d, 'resultMath'));
      return checks;
    }
  }
];

// Logs and constants: model-specific on-screen paths
const PI_KEYS = ['SHIFT', '×10x'];
const eConstKeys = (model) => (model === 'fx-991ex' ? ['ALPHA', '×10x'] : ['SHIFT', 'ln', '1', ')']);
const logKeys = (model) => (model === 'fx-991ex' ? ['SHIFT', 'act:ins:-'] : ['act:ins:log10(']);
const logBaseKeys = (model) =>
  model === 'fx-991ex' ? ['act:ins:log(', '2', 'SHIFT', ')', '8', ')'] : ['F4', 'F6'];
const logBaseChangeKeys = (model) => [...logKeys(model), '8', ')', '÷', ...logKeys(model), '2', ')'];

const m5Cases = [
  {
    id: 'M5.1',
    title: 'log(1000)=3',
    run: (ctx, model) => runList(ctx, model, [
      { keys: [...logKeys(model), '1', '0', '0', '0', 'EXE'], expect: '3', expectText: '3' }
    ])
  },
  {
    id: 'M5.2',
    title: 'ln(e²)=2',
    run: (ctx, model) => {
      const keys =
        model === 'fx-991ex'
          ? ['ln', 'ALPHA', '×10x', 'x²', ')', 'EXE']
          : ['ln', 'SHIFT', 'ln', '2', ')', ')', 'EXE'];
      return runList(ctx, model, [{ keys, expect: '2', expectText: '2' }]);
    }
  },
  {
    id: 'M5.3',
    title: 'log base 2 of 8 = 3',
    run: (ctx, model) => runList(ctx, model, [
      { keys: [...logBaseChangeKeys(model), 'EXE'], expect: '3', expectText: '3' }
    ])
  },
  {
    id: 'M5.4',
    title: 'π value and exact display',
    run: async (ctx, model) => {
      const c = await runKeys(ctx, model, [...PI_KEYS, 'EXE']);
      const d = c.display();
      const checks = [];
      checks.push(checkRes('exact π display', 'π', d, 'resultMath'));
      checks.push(check('π rendered as symbol, not raw "pi"', d.bodyText.includes('π') && !/pi/.test(d.resultText), d.resultText));
      checks.push(check('no raw "pi" in result HTML', !/pi\b/.test(d.resultHtml), d.resultHtml));
      checks.push(check('not approximated as fraction 355/113', !/355|113/.test(d.resultText), d.resultText));
      await c.press('act:toggle-sd');
      const dec = c.display();
      checks.push(checkEqual('S↔D → π decimal value', '3.141592654', dec.resultNorm));
      return checks;
    }
  },
  {
    id: 'M5.5',
    title: 'e value and exact display',
    run: async (ctx, model) => {
      const c = await runKeys(ctx, model, [...eConstKeys(model), 'EXE']);
      const d = c.display();
      const checks = [];
      checks.push(checkEqual('e value', '2.718281828', d.resultNorm));
      checks.push(check('no raw "e_const" on screen', !d.bodyText.includes('e_const'), d.resultText));
      return checks;
    }
  },
  {
    id: 'M5.6',
    title: '2π implicit multiplication',
    run: async (ctx, model) => {
      const c = await runKeys(ctx, model, ['2', ...PI_KEYS, 'EXE']);
      const d = c.display();
      const checks = [];
      checks.push(checkRes('2π exact display', '2π', d, 'resultMath'));
      checks.push(checkEqual('2π math value', '2π', d.resultMath));
      await c.press('act:toggle-sd');
      const dec = c.display();
      checks.push(checkEqual('S↔D → 2π decimal value', '6.283185307', dec.resultNorm));
      return checks;
    }
  },
  {
    id: 'M5.7',
    title: 'Log-base template input log₂(8)=3',
    run: async (ctx, model) => {
      const c = await runKeys(ctx, model, logBaseKeys(model));
      const typed = c.display();
      const checks = [];
      checks.push(check('expression accepts base + argument', /log/i.test(typed.exprMath) || /log/i.test(typed.exprText), typed.exprMath + '|' + typed.exprText));
      await c.press('EXE');
      const d = c.display();
      checks.push(checkEqual('log₂(8) = 3 (display)', '3', d.resultNorm));
      checks.push(checkEqual('log₂(8) = 3 (math)', '3', dmath(d.resultMath)));
      checks.push(check('no raw "log(2," syntax in result', !/log\(2,/.test(d.resultText), d.resultText));
      return checks;
    }
  }
];

// Angle unit helpers: drive the on-screen Deg/Rad/Gra control
const setAngleTop = async (c, unit) => {
  let guard = 0;
  while (c.state().angleUnit !== unit && guard++ < 6) await c.top('deg-rad');
};
const angleShown = (model, d) =>
  model === 'fx-991ex'
    ? { btn: d.topAngleButton, ind: d.angleIndicator }
    : { btn: d.topAngleButton, ind: d.status?.angle?.text };

const m6Cases = [
  {
    id: 'M6.1',
    title: 'sin30=1/2',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['sin', '3', '0', 'EXE'], field: 'resultMath', expect: '1/2' }
    ])
  },
  {
    id: 'M6.2',
    title: 'cos60=1/2',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['cos', '6', '0', 'EXE'], field: 'resultMath', expect: '1/2' }
    ])
  },
  {
    id: 'M6.3',
    title: 'tan45=1',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['tan', '4', '5', 'EXE'], expect: '1', expectText: '1' }
    ])
  },
  {
    id: 'M6.4',
    title: 'cos45=√2/2',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['cos', '4', '5', 'EXE'], field: 'resultMath', expect: '√2/2' }
    ])
  },
  {
    id: 'M6.5',
    title: 'sin⁻¹(0.5)=30',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['SHIFT', 'sin', '0', '•', '5', ')', 'EXE'], expect: '30', expectText: '30' }
    ])
  },
  {
    id: 'M6.6',
    title: 'tan90 → Math ERROR',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['tan', '9', '0', 'EXE'], expect: 'Math ERROR', expectText: 'Math ERROR' }
    ])
  },
  {
    id: 'M6.7',
    title: 'Rad: sin(π/6)=1/2',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      await setAngleTop(c, 'Rad');
      const checks = [];
      const d0 = c.display();
      const au = angleShown(model, d0);
      checks.push(checkEqual('angle control shows Rad', 'Rad', au.btn));
      checks.push(checkEqual('status/LCD shows Rad', model === 'fx-991ex' ? 'R' : 'Rad', au.ind));
      await c.keys(['sin', ...PI_KEYS, '÷', '6', ')', 'EXE']);
      const d = c.display();
      checks.push(checkRes('sin(π/6) = 1/2 exact', '1/2', d, 'resultMath'));
      return checks;
    }
  },
  {
    id: 'M6.8',
    title: 'Gra: sin100=1',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      await setAngleTop(c, 'Gra');
      const checks = [];
      const d0 = c.display();
      const au = angleShown(model, d0);
      checks.push(checkEqual('angle control shows Gra', 'Gra', au.btn));
      checks.push(checkEqual('status/LCD shows Gra', model === 'fx-991ex' ? 'G' : 'Gra', au.ind));
      await c.keys(['sin', '1', '0', '0', 'EXE']);
      const d = c.display();
      checks.push(checkEqual('sin(100 grads) = 1', '1', d.resultNorm));
      return checks;
    }
  },
  {
    id: 'M6.9',
    title: 'Deg button and status bar match unit actually used',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      // Deg: sin(90)=1
      let d = c.display();
      let au = angleShown(model, d);
      checks.push(checkEqual('Deg: button', 'Deg', au.btn));
      checks.push(checkEqual('Deg: indicator', model === 'fx-991ex' ? 'D' : 'Deg', au.ind));
      await c.keys(['sin', '9', '0', 'EXE']);
      d = c.display();
      checks.push(checkEqual('Deg: sin90=1', '1', d.resultNorm));
      // One click -> Rad: sin(90) must NOT be 1 (uses radians)
      await c.top('deg-rad');
      d = c.display();
      au = angleShown(model, d);
      checks.push(checkEqual('Rad: button after click', 'Rad', au.btn));
      checks.push(checkEqual('Rad: indicator after click', model === 'fx-991ex' ? 'R' : 'Rad', au.ind));
      await c.keys(['sin', '9', '0', 'EXE']);
      d = c.display();
      checks.push(checkEqual('Rad: sin(90 rad) uses radians', '0.8939966636', d.resultNorm));
      // Next click -> Gra: sin(100)=1
      await c.top('deg-rad');
      d = c.display();
      au = angleShown(model, d);
      checks.push(checkEqual('Gra: button after click', 'Gra', au.btn));
      checks.push(checkEqual('Gra: indicator after click', model === 'fx-991ex' ? 'G' : 'Gra', au.ind));
      await c.keys(['sin', '1', '0', '0', 'EXE']);
      d = c.display();
      checks.push(checkEqual('Gra: sin(100 grads)=1', '1', d.resultNorm));
      // Back to Deg
      await c.top('deg-rad');
      d = c.display();
      au = angleShown(model, d);
      checks.push(checkEqual('Deg: button after full cycle', 'Deg', au.btn));
      checks.push(checkEqual('Deg: indicator after full cycle', model === 'fx-991ex' ? 'D' : 'Deg', au.ind));
      return checks;
    }
  },
  {
    id: 'M6.10',
    title: 'Angle unit changed via SET UP updates status and evaluation',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      if (model === 'fx-cg50') {
        await c.keys(['SHIFT', 'MENU']);
        checks.push(checkEqual('SET UP screen opened', true, c.state().setupOpen));
        await c.keys(['DOWN', 'DOWN', 'DOWN', 'DOWN', 'DOWN', 'DOWN']);
        await c.press('F2'); // Rad option on the Angle row
        await c.press('EXIT');
        checks.push(checkEqual('SET UP closed', false, c.state().setupOpen));
        checks.push(checkEqual('setup Angle = Rad', 'Rad', c.state().setupAngle));
      } else {
        // 991EX has no SET UP screen key; its on-screen angle control is the top-bar Deg/Rad/Gra button.
        await setAngleTop(c, 'Rad');
      }
      const d0 = c.display();
      const au = angleShown(model, d0);
      checks.push(checkEqual('angle unit is Rad', 'Rad', c.state().angleUnit));
      checks.push(checkEqual('status shows Rad', model === 'fx-991ex' ? 'R' : 'Rad', au.ind));
      await c.keys(['sin', ...PI_KEYS, '÷', '6', ')', 'EXE']);
      const d = c.display();
      checks.push(checkRes('evaluation uses Rad: sin(π/6)=1/2', '1/2', d, 'resultMath'));
      return checks;
    }
  }
];

// CG50 catalog selection (open with SHIFT+4, move down N alphabetical rows, EXE to insert)
const CG50_CATALOG = { deriv: 14, integrate: 26, log: 30, nCr: 36, nPr: 37, sum: 48 };
const catalogPick = async (c, name) => {
  await c.keys(['SHIFT', '4']);
  const downs = CG50_CATALOG[name];
  for (let i = 0; i < downs; i += 1) await c.press('DOWN');
  await c.press('EXE');
};

const m7Cases = [
  {
    id: 'M7.1',
    title: '5!=120',
    run: (ctx, model) => {
      const keys = model === 'fx-991ex'
        ? ['5', 'SHIFT', 'act:ins:^(-1)', 'EXE']
        : ['5', 'SHIFT', '3', 'EXE'];
      return runList(ctx, model, [{ keys, expect: '120', expectText: '120' }]);
    }
  },
  {
    id: 'M7.2',
    title: '10C3=120',
    run: async (ctx, model) => {
      const checks = [];
      let c;
      if (model === 'fx-991ex') {
        c = await runKeys(ctx, model, ['1', '0', 'SHIFT', '÷', '3', 'EXE']);
      } else {
        c = ctx.fresh();
        await c.keys(['1', '0']);
        await catalogPick(c, 'nCr');
        await c.keys(['3', 'EXE']);
      }
      const d = c.display();
      checks.push(checkEqual('10 nCr 3 = 120', '120', d.resultNorm));
      checks.push(checkEqual('displayed result text', '120', d.resultText));
      return checks;
    }
  },
  {
    id: 'M7.3',
    title: '10P3=720',
    run: async (ctx, model) => {
      const checks = [];
      let c;
      if (model === 'fx-991ex') {
        c = await runKeys(ctx, model, ['1', '0', 'SHIFT', '×', '3', 'EXE']);
      } else {
        c = ctx.fresh();
        await c.keys(['1', '0']);
        await catalogPick(c, 'nPr');
        await c.keys(['3', 'EXE']);
      }
      const d = c.display();
      checks.push(checkEqual('10 nPr 3 = 720', '720', d.resultNorm));
      checks.push(checkEqual('displayed result text', '720', d.resultText));
      return checks;
    }
  },
  {
    id: 'M7.4',
    title: 'Abs(−7)=7',
    run: (ctx, model) => {
      const keys = model === 'fx-991ex'
        ? ['SHIFT', '(', '(−)', '7', ')', 'EXE']
        : ['F4', 'F1', '(−)', '7', ')', 'EXE'];
      return runList(ctx, model, [{ keys, expect: '7', expectText: '7' }]);
    }
  },
  {
    id: 'M7.5',
    title: 'd/dx(x²) at x=3 → 6',
    run: async (ctx, model) => {
      let c;
      if (model === 'fx-991ex') {
        c = await runKeys(ctx, model, ['SHIFT', 'act:ins:integrate(', 'act:ins:X', 'x²', 'SHIFT', ')', '3', ')', 'EXE']);
      } else {
        c = ctx.fresh();
        await catalogPick(c, 'deriv');
        await c.keys(['act:ins:X', 'x²', ',', '3', ')', 'EXE']);
      }
      const d = c.display();
      return [
        checkEqual('d/dx(X²) at 3 = 6', '6', d.resultNorm),
        checkEqual('displayed result text', '6', d.resultText)
      ];
    }
  },
  {
    id: 'M7.6',
    title: '∫0→1 x² dx = 1/3',
    run: async (ctx, model) => {
      let c;
      if (model === 'fx-991ex') {
        c = await runKeys(ctx, model, ['act:ins:integrate(', 'act:ins:X', 'x²', 'SHIFT', ')', '0', 'SHIFT', ')', '1', ')', 'EXE']);
      } else {
        c = ctx.fresh();
        await catalogPick(c, 'integrate');
        await c.keys(['act:ins:X', 'x²', ',', '0', ',', '1', ')', 'EXE']);
      }
      const d = c.display();
      return [
        checkRes('∫₀¹ x² dx = 1/3', '1/3', d, 'resultMath'),
        check('rendered as stacked fraction', /cg-frac|cw-res-frac/.test(d.resultHtml), true)
      ];
    }
  },
  {
    id: 'M7.7',
    title: 'Σ x for x=1..10 = 55',
    run: async (ctx, model) => {
      let c;
      if (model === 'fx-991ex') {
        c = await runKeys(ctx, model, [
          'SHIFT', 'act:ins:X', 'act:ins:X',
          'SHIFT', ')', '1',
          'SHIFT', ')', '1', '0', ')', 'EXE'
        ]);
      } else {
        c = ctx.fresh();
        await catalogPick(c, 'sum');
        await c.keys(['act:ins:X', ',', '1', ',', '1', '0', ')', 'EXE']);
      }
      const d = c.display();
      return [
        checkEqual('Σ x = 55', '55', d.resultNorm),
        checkEqual('displayed result text', '55', d.resultText)
      ];
    }
  },
  {
    id: 'M7.8',
    title: 'Function templates entered via on-screen keys produce result',
    run: async (ctx, model) => {
      const checks = [];
      let c;
      if (model === 'fx-991ex') {
        c = await runKeys(ctx, model, [
          'act:ins:integrate(', 'act:ins:X', 'x²',
          'SHIFT', ')', '0',
          'SHIFT', ')', '3', ')'
        ]);
      } else {
        c = await runKeys(ctx, model, ['F4', 'F4']);
      }
      const typed = c.state();
      checks.push(check('template insert populated input', String(typed.input || '').length > 0, typed.input));
      await c.press('EXE');
      const d = c.display();
      checks.push(checkEqual('∫₀³ x² dx = 9', '9', d.resultNorm));
      checks.push(checkEqual('displayed result text', '9', d.resultText));
      return checks;
    }
  }
];

const m8Cases = [
  {
    id: 'M8.1',
    title: '5 EXE then Ans×2=10',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      await c.keys(['5', 'EXE']);
      let d = c.display();
      checks.push(checkEqual('5 EXE shows 5', '5', d.resultNorm));
      checks.push(checkEqual('Ans holds 5', 5, c.state().ansValue));
      const ansKeys = model === 'fx-991ex' ? ['Ans'] : ['SHIFT', '(−)'];
      await c.keys([...ansKeys, '×', '2', 'EXE']);
      d = c.display();
      const st = c.state();
      checks.push(checkEqual('Ans×2 = 10', '10', d.resultNorm));
      checks.push(check('last expression is Ans×2', /Ans\s*[×*]\s*2/.test(st.lastEntry?.expr || ''), st.lastEntry?.expr));
      return checks;
    }
  },
  {
    id: 'M8.2',
    title: 'STO 7→A then A+3=10',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const varAKey = model === 'fx-991ex' ? '(−)' : 'X,θ,T';
      await c.keys(['7', 'STO', varAKey]);
      let st = c.state();
      checks.push(checkEqual('A stored 7', 7, st.vars?.A));
      checks.push(checkEqual('STO pending cleared after variable', false, st.stoPending));
      let d = c.display();
      checks.push(checkEqual('store history shows 7', '7', d.resultNorm));
      checks.push(check('history records 7 → A', /7\s*→\s*A/.test(st.lastEntry?.expr || ''), st.lastEntry?.expr));
      await c.keys(['ALPHA', varAKey, '+', '3', 'EXE']);
      d = c.display();
      checks.push(checkEqual('A+3 = 10', '10', d.resultNorm));
      return checks;
    }
  },
  {
    id: 'M8.3',
    title: 'History scrolling up/down',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      await c.keys(['2', '+', '3', 'EXE', '4', '×', '5', 'EXE']);
      const baseLen = c.state().historyLength;
      await c.press('UP');
      let st = c.state();
      let d = c.display();
      const ns = (s) => String(s || '').replace(/\s+/g, '');
      checks.push(checkEqual('UP selects latest (4×5)', baseLen - 1, st.historyIndex));
      checks.push(check('latest expression shown', /^4[×*]5$/.test(ns(d.exprText)), d.exprText));
      if (model === 'fx-991ex') checks.push(checkEqual('latest result shown (20)', '20', d.resultNorm));
      await c.press('UP');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('UP again selects older (2+3)', baseLen - 2, st.historyIndex));
      checks.push(check('older expression shown', ns(d.exprText) === '2+3', d.exprText));
      if (model === 'fx-991ex') checks.push(checkEqual('older result shown (5)', '5', d.resultNorm));
      await c.press('DOWN');
      st = c.state();
      checks.push(checkEqual('DOWN returns to newer entry', baseLen - 1, st.historyIndex));
      await c.press('DOWN');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('DOWN past newest returns to live input', -1, st.historyIndex));
      checks.push(checkEqual('live input line is empty', '', ns(d.exprText)));
      const dLive = c.display();
      checks.push(checkEqual('latest result still shown after leaving history view', '20', dLive.resultNorm));
      return checks;
    }
  },
  {
    id: 'M8.4',
    title: 'Recall history entry and re-evaluate',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const ns = (s) => String(s || '').replace(/\s+/g, '');
      await c.keys(['2', '+', '3', 'EXE', '4', '×', '5', 'EXE']);
      const baseLen = c.state().historyLength;
      await c.press('UP');
      if (model === 'fx-991ex') await c.press('LEFT');
      let st = c.state();
      checks.push(check('recalled expression loaded into input', /^4[×*]5$/.test(ns(st.input)), st.input));
      await c.press('EXE');
      st = c.state();
      let d = c.display();
      checks.push(checkEqual('re-evaluated 4×5 = 20', '20', d.resultNorm));
      checks.push(checkEqual('history gained one entry', baseLen + 1, st.historyLength));
      checks.push(check('new history entry is the re-evaluated expression', /^4[×*]5$/.test(ns(st.lastEntry?.expr)), st.lastEntry?.expr));
      checks.push(checkEqual('history cursor reset after EXE', -1, st.historyIndex));
      // Older entry: three UPs from live state reach the original 2+3
      await c.press('UP');
      await c.press('UP');
      await c.press('UP');
      if (model === 'fx-991ex') await c.press('RIGHT');
      await c.press('EXE');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('recalled older 2+3 = 5', '5', d.resultNorm));
      checks.push(checkEqual('history gained another entry', baseLen + 2, st.historyLength));
      checks.push(check('new history entry is 2+3', ns(st.lastEntry?.expr) === '2+3', st.lastEntry?.expr));
      return checks;
    }
  },
  {
    id: 'M8.5',
    title: 'M+/M− and independent memory indicator',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      if (model === 'fx-991ex') {
        let d = c.display();
        checks.push(checkEqual('M indicator initially off', false, Boolean(d.indicators.M)));
        await c.keys(['5', 'M+']);
        let st = c.state();
        d = c.display();
        checks.push(checkEqual('5 M+ stores 5 in M', 5, st.vars?.M));
        checks.push(checkEqual('M indicator on after M+', true, Boolean(d.indicators.M)));
        await c.keys(['3', 'M+']);
        st = c.state();
        checks.push(checkEqual('3 M+ adds → M=8', 8, st.vars?.M));
        await c.keys(['2', 'SHIFT', 'M+']);
        st = c.state();
        d = c.display();
        checks.push(checkEqual('2 M− subtracts → M=6', 6, st.vars?.M));
        checks.push(checkEqual('M indicator still on after M−', true, Boolean(d.indicators.M)));
        await c.keys(['ALPHA', 'M+', 'EXE']);
        d = c.display();
        checks.push(checkEqual('recall M = 6', '6', d.resultNorm));
      } else {
        // CG50 has no dedicated M+/M− keys: M is the independent-memory variable
        // stored with STO (→) and its nonzero state is shown by the M indicator.
        let d = c.display();
        checks.push(checkEqual('M indicator initially hidden', true, Boolean(d.status?.mem?.hidden)));
        await c.keys(['5', 'EXE', 'STO', 'ALPHA', '7']);
        let st = c.state();
        d = c.display();
        checks.push(checkEqual('STO M stores 5 in M', 5, st.vars?.M));
        checks.push(checkEqual('M indicator shown after storing to M', false, Boolean(d.status?.mem?.hidden)));
        checks.push(checkEqual('M indicator text', 'M', d.status?.mem?.text));
        await c.keys(['ALPHA', '7', '+', '3', 'EXE']);
        d = c.display();
        checks.push(checkEqual('M+3 = 8 using stored memory', '8', d.resultNorm));
      }
      return checks;
    }
  },
  {
    id: 'M8.6',
    title: 'Memory and history behaviour when switching 991EX↔CG50',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const other = model === 'fx-991ex' ? 'fx-cg50' : 'fx-991ex';
      const varAKey = (m) => (m === 'fx-991ex' ? '(−)' : 'X,θ,T');
      // Store 7 to A directly after STO, then compute 2+3 so Ans = 5.
      await c.keys(['7', 'STO', varAKey(model)]);
      await c.keys(['2', '+', '3', 'EXE']);
      let st = c.state();
      checks.push(checkEqual('A stored before switch', 7, st.vars?.A));
      checks.push(checkEqual('history has 3 entries (seed + store + calc)', 3, st.historyLength));
      checks.push(checkEqual('Ans is 5 before switch', 5, st.ansValue));
      await c.click(`[data-switch-model="${other}"]`);
      st = c.state();
      let d = c.display();
      checks.push(checkEqual(`model switched to ${other}`, other, st.model));
      checks.push(checkEqual(`${other} display is active`, other, d.model));
      checks.push(checkEqual(`A survives switch to ${other}`, 7, st.vars?.A));
      checks.push(checkEqual('history preserved after switch', 3, st.historyLength));
      checks.push(checkEqual('Ans preserved after switch', 5, st.ansValue));
      checks.push(checkEqual(`${other} shows last result after switch`, '5', d.resultNorm));
      await c.keys(['ALPHA', varAKey(other)]);
      checks.push(checkEqual(`input after ALPHA A on ${other}`, 'A', c.state().input));
      await c.keys(['+', '3', 'EXE']);
      d = c.display();
      st = c.state();
      checks.push(checkEqual(`A+3 = 10 on ${other}`, '10', d.resultNorm));
      checks.push(checkEqual(`${other} appends to shared history`, 4, st.historyLength));
      await c.click(`[data-switch-model="${model}"]`);
      st = c.state();
      d = c.display();
      checks.push(checkEqual(`model switched back to ${model}`, model, st.model));
      checks.push(checkEqual(`A still 7 on ${model}`, 7, st.vars?.A));
      checks.push(checkEqual(`history still 4 on ${model}`, 4, st.historyLength));
      checks.push(checkEqual(`${model} shows ${other} result 10`, '10', d.resultNorm));
      const ansKeys = model === 'fx-991ex' ? ['Ans'] : ['SHIFT', '(−)'];
      await c.keys([...ansKeys, '×', '2', 'EXE']);
      d = c.display();
      checks.push(checkEqual('Ans kept across switch: Ans×2 = 20', '20', d.resultNorm));
      return checks;
    }
  }
];

/* =====================================================================
 * Module 9 (Display syntax / Natural Textbook templates)
 * ===================================================================== */
const TPL_INSERT = {
  'fx-991ex': {
    logbase: async (c) => c.keys(['act:ins:log(']),
    integral: async (c) => c.keys(['act:ins:integrate(']),
    deriv: async (c) => c.keys(['SHIFT', 'act:ins:integrate(']),
    sum: async (c) => c.keys(['SHIFT', 'act:ins:X'])
  },
  'fx-cg50': {
    logbase: async (c) => catalogPick(c, 'log'),
    integral: async (c) => catalogPick(c, 'integrate'),
    deriv: async (c) => catalogPick(c, 'deriv'),
    sum: async (c) => catalogPick(c, 'sum')
  }
};
const insertEmptyTpl = (c, model, kind) => TPL_INSERT[model][kind](c);
const commaKey = (model) => (model === 'fx-991ex' ? ['SHIFT', ')'] : [',']);
const RAW_SYNTAX_RE = /sqrt\(|\^|integrate\(|deriv\(|sum\(|cbrt\(|\\frac|\\mixed|\\int|\\deriv|\\sum|\\logbase|logbase/i;

function firstTextRect(container, needle) {
  if (!container) return null;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const idx = String(n.nodeValue || '').indexOf(needle);
    if (idx !== -1) {
      const range = document.createRange();
      range.setStart(n, idx);
      range.setEnd(n, idx + 1);
      const r = range.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height };
    }
  }
  return null;
}

function tplCursorInfo(c) {
  const st = c.state();
  const cur = st.tokens?.cursor || {};
  const activeField = c.templates().flatMap((t) => t.fields).find((f) => f.active) || null;
  return {
    inTpl: Boolean(cur.inTpl),
    tplPart: cur.tplPart || activeField?.part || null,
    activePart: activeField?.part || null,
    inFrac: Boolean(cur.inFrac),
    fracPart: cur.part || null,
    inExp: Boolean(cur.inExp),
    inRad: Boolean(cur.inRad),
    index: cur.index
  };
}

const m9Cases = [
  {
    id: 'M9.1',
    title: 'Fraction template renders stacked, no raw text',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      await c.keys(fracInput('1', '2'));
      const d = c.display();
      const checks = [];
      const stack = c.live('.cw-math-frac, .cg-frac');
      const num = stack?.querySelector('.cw-num, .cg-num');
      const den = stack?.querySelector('.cw-den, .cg-den');
      const sr = stack ? ctx.rect(stack) : null;
      const nr = num ? ctx.rect(num) : null;
      const dr = den ? ctx.rect(den) : null;
      checks.push(check('stacked fraction DOM exists', Boolean(stack && num && den), true));
      checks.push(check('numerator sits above denominator',
        Boolean(nr && dr && sr && nr.bottom <= dr.top + 0.8 && sr.h >= nr.h + dr.h - 1),
        'num above den', { nr, dr, sr }));
      const hasBar = Boolean(
        stack?.querySelector('.cw-bar')?.getBoundingClientRect().width > 0 ||
        (num && parseFloat(getComputedStyle(num).borderBottomWidth) > 0)
      );
      checks.push(check('fraction bar is visible', hasBar, true));
      checks.push(checkEqual('math text is 1/2', '1/2', d.exprMath));
      checks.push(check('no raw frac/LaTeX syntax visible', !RAW_SYNTAX_RE.test(d.exprText), false, RAW_SYNTAX_RE.exec(d.exprText)?.[0] || ''));
      return checks;
    }
  },
  {
    id: 'M9.2',
    title: 'Mixed-fraction template renders stacked, no raw text',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      await c.keys(mixedInput('2', '3', '8'));
      const d = c.display();
      const checks = [];
      const stack = c.live('.cw-math-frac, .cg-frac');
      const num = stack?.querySelector('.cw-num, .cg-num');
      const den = stack?.querySelector('.cw-den, .cg-den');
      const wholeEl = c.live('.cw-res-whole') || stack?.previousElementSibling || null;
      const wr = wholeEl ? ctx.rect(wholeEl) : null;
      const sr = stack ? ctx.rect(stack) : null;
      const nr = num ? ctx.rect(num) : null;
      const dr = den ? ctx.rect(den) : null;
      checks.push(check('mixed number DOM exists', Boolean(stack && num && den && wr), true));
      checks.push(check('whole part sits left of stacked fraction', Boolean(wr && sr && wr.right <= sr.left + 1), 'whole left of frac', { wr, sr }));
      checks.push(check('numerator sits above denominator in mixed fraction',
        Boolean(nr && dr && nr.bottom <= dr.top + 0.8), 'num above den', { nr, dr }));
      checks.push(checkEqual('math text is 2 3/8', '2 3/8', d.exprMath));
      checks.push(check('no raw mixed/LaTeX syntax visible', !RAW_SYNTAX_RE.test(d.exprText), false, RAW_SYNTAX_RE.exec(d.exprText)?.[0] || ''));
      return checks;
    }
  },
  {
    id: 'M9.3',
    title: 'Power template renders superscript box',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      await c.keys(['2', 'act:ins:^']);
      let d = c.display();
      let sup = c.dom('.cw-sup-box');
      let sr = sup ? ctx.rect(sup) : null;
      checks.push(check('empty exponent box exists and has size', Boolean(sup && sr.w > 2 && sr.h > 2), 'box with size', sr));
      checks.push(checkEqual('empty exponent box marked active', true, Boolean(sup?.classList.contains('active'))));
      await c.keys(['3']);
      d = c.display();
      sup = c.dom('.cw-sup-box');
      sr = sup ? ctx.rect(sup) : null;
      const rootSel = model === 'fx-991ex' ? '.cw-lcd-expr' : '.cg-active-input-line';
      const baseRect = firstTextRect(c.dom(rootSel), '2');
      const rootSize = parseFloat(getComputedStyle(c.dom(rootSel)).fontSize) || 0;
      const supSize = sup ? parseFloat(getComputedStyle(sup).fontSize) || 0 : 0;
      checks.push(check('exponent is raised above and to the right of base',
        Boolean(sr && baseRect && sr.top < (baseRect.top + baseRect.bottom) / 2 && sr.bottom < baseRect.bottom - 2 && sr.left >= baseRect.right - 1),
        'raised superscript', { sr, baseRect }));
      checks.push(check('exponent text is smaller than base text', supSize > 0 && supSize < rootSize, true, { supSize, rootSize }));
      checks.push(checkEqual('exponent contains typed 3', '3', ctx.normText(sup?.textContent)));
      checks.push(checkEqual('math text is 2^(3)', '2^(3)', d.exprMath));
      checks.push(check('no raw ^ shown', !d.exprText.includes('^') && !RAW_SYNTAX_RE.test(d.exprText), false, d.exprText));
      return checks;
    }
  },
  {
    id: 'M9.4',
    title: 'Root template renders radical box',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      await c.keys([...sqrtKeys(model), '9']);
      const d = c.display();
      const rad = c.dom('.cw-rad-input, .cg-sqrt');
      const body = c.dom('.cw-rad-body, .cg-rad');
      const svg = rad?.querySelector('.cw-rad-sym');
      const rr = rad ? ctx.rect(rad) : null;
      const br = body ? ctx.rect(body) : null;
      const vr = svg ? ctx.rect(svg) : null;
      checks.push(check('radical DOM with drawn symbol exists', Boolean(rad && body && svg && vr && vr.w > 1 && vr.h > 2), 'radical + symbol', { rr, vr }));
      checks.push(check('radicand sits under the radical bar', Boolean(rr && br && br.left >= vr.left + vr.w - 2 && br.right <= rr.right + 1), 'radicand placed right', { br, vr, rr }));
      checks.push(checkEqual('radicand shows typed 9', '9', ctx.normText(body?.textContent)));
      checks.push(checkEqual('math text is √9', '√9', d.exprMath));
      checks.push(check('no raw sqrt( shown', !RAW_SYNTAX_RE.test(d.exprText), false, d.exprText));
      await c.press('EXE');
      const res = c.display();
      checks.push(checkEqual('√9 = 3', '3', res.resultNorm));
      return checks;
    }
  },
  {
    id: 'M9.5',
    title: 'Log-base template renders base box',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      await insertEmptyTpl(c, model, 'logbase');
      await c.keys(['2', ...commaKey(model), '8']);
      const d = c.display();
      const checks = [];
      const tp = c.templates()[0];
      const base = tp?.fields.find((f) => f.part === 'base');
      const arg = tp?.fields.find((f) => f.part === 'arg');
      checks.push(check('log-base template DOM exists', Boolean(tp && tp.kind === 'logbase' && base && arg), true));
      checks.push(checkEqual('base box contains 2', '2', base?.math));
      checks.push(checkEqual('argument box contains 8', '8', arg?.math));
      checks.push(check('base is rendered as a smaller subscript', Boolean(base && arg && base.fontSize < arg.fontSize && base.rect.bottom >= arg.rect.bottom - 1.5 && base.rect.left < arg.rect.left), 'smaller, lower-left base', { base, arg }));
      checks.push(checkEqual('math text is log[2](8)', 'log[2](8)', d.exprMath));
      checks.push(check('no raw logbase/LaTeX syntax visible', !RAW_SYNTAX_RE.test(d.exprText), false, d.exprText));
      await c.press('EXE');
      const res = c.display();
      checks.push(checkEqual('log₂(8) = 3', '3', res.resultNorm));
      return checks;
    }
  },
  {
    id: 'M9.6',
    title: 'Integral template renders bounds boxes',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      if (model === 'fx-cg50') await catalogPick(c, 'integrate');
      else await c.keys(['act:ins:integrate(']);
      await c.keys(['act:ins:X', 'x²', ...commaKey(model), '0', ...commaKey(model), '3', ')']);
      const d = c.display();
      const checks = [];
      const tp = c.templates()[0];
      const lower = tp?.fields.find((f) => f.part === 'lower');
      const upper = tp?.fields.find((f) => f.part === 'upper');
      const body = tp?.fields.find((f) => f.part === 'body');
      const symEl = c.dom('.cw-tpl-bigop-sym');
      const symRect = symEl ? ctx.rect(symEl) : null;
      checks.push(check('integral template DOM exists', Boolean(tp && tp.kind === 'integral' && lower && upper && body), true));
      checks.push(checkEqual('body box contains X²', 'X²', body?.math));
      checks.push(checkEqual('lower bound box contains 0', '0', lower?.math));
      checks.push(checkEqual('upper bound box contains 3', '3', upper?.math));
      checks.push(check('upper bound is stacked above lower bound',
        Boolean(upper && lower && upper.rect.bottom <= lower.rect.top + 0.8 && Math.abs(upper.rect.left - lower.rect.left) < Math.max(upper.rect.w, 20)),
        'upper above lower', { upper: upper?.rect, lower: lower?.rect }));
      checks.push(check('∫ symbol is visible and body is to its right',
        Boolean(symEl && symRect && symRect.w > 2 && body && body.rect.left >= symRect.left && body.rect.left >= symRect.right - 2),
        '∫ left of body', { symRect, body: body?.rect }));
      checks.push(checkEqual('math text is ∫_0^3(X²)dx', '∫_0^3(X²)dx', d.exprMath));
      checks.push(check('no raw integrate/LaTeX syntax visible', !RAW_SYNTAX_RE.test(d.exprText), false, d.exprText));
      await c.press('EXE');
      const res = c.display();
      checks.push(checkEqual('∫₀³ X² dx = 9', '9', res.resultNorm));
      return checks;
    }
  },
  {
    id: 'M9.7',
    title: 'Derivative template renders d/dx template',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      if (model === 'fx-cg50') await catalogPick(c, 'deriv');
      else await c.keys(['SHIFT', 'act:ins:integrate(']);
      await c.keys(['act:ins:X', 'x²', ...commaKey(model), '3', ')']);
      const d = c.display();
      const checks = [];
      const tp = c.templates()[0];
      const body = tp?.fields.find((f) => f.part === 'body');
      const at = tp?.fields.find((f) => f.part === 'at');
      const lbl = c.dom('.cw-tpl-deriv-lbl');
      const lr = lbl ? ctx.rect(lbl) : null;
      checks.push(check('derivative template DOM exists', Boolean(tp && tp.kind === 'deriv' && body && at && lbl), true));
      checks.push(checkEqual('d/dx label shown', 'd/dx', ctx.normText(lbl?.textContent)));
      checks.push(checkEqual('body box contains X²', 'X²', body?.math));
      checks.push(checkEqual('at box contains 3', '3', at?.math));
      checks.push(check('body and evaluation point follow d/dx label',
        Boolean(lr && body && at && body.rect.left >= lr.right - 1 && at.rect.left >= body.rect.right - 1 && at.fontSize < body.fontSize),
        'label → body → |x=at', { lr, body: body?.rect, at: at?.rect, bodyFont: body?.fontSize, atFont: at?.fontSize }));
      checks.push(checkEqual('math text is d/dx(X²)|x=3', 'd/dx(X²)|x=3', d.exprMath));
      checks.push(check('no raw deriv/LaTeX syntax visible', !RAW_SYNTAX_RE.test(d.exprText), false, RAW_SYNTAX_RE.exec(d.exprText)?.[0] || ''));
      await c.press('EXE');
      const res = c.display();
      checks.push(checkEqual('d/dx(X²) at x=3 = 6', '6', res.resultNorm));
      return checks;
    }
  },
  {
    id: 'M9.8',
    title: 'Σ template renders Σ boxes',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      if (model === 'fx-cg50') await catalogPick(c, 'sum');
      else await c.keys(['SHIFT', 'act:ins:X']);
      await c.keys(['act:ins:X', ...commaKey(model), '1', ...commaKey(model), '1', '0', ')']);
      const d = c.display();
      const checks = [];
      const tp = c.templates()[0];
      const lower = tp?.fields.find((f) => f.part === 'lower');
      const upper = tp?.fields.find((f) => f.part === 'upper');
      const body = tp?.fields.find((f) => f.part === 'body');
      const symEl = c.dom('.cw-tpl-bigop-sym');
      const symRect = symEl ? ctx.rect(symEl) : null;
      checks.push(check('Σ template DOM exists', Boolean(tp && tp.kind === 'sum' && lower && upper && body), true));
      checks.push(checkEqual('body box contains X', 'X', body?.math));
      checks.push(checkEqual('lower bound box contains 1', '1', lower?.math));
      checks.push(checkEqual('upper bound box contains 10', '10', upper?.math));
      checks.push(check('upper bound is stacked above lower bound',
        Boolean(upper && lower && upper.rect.bottom <= lower.rect.top + 0.8), 'upper above lower', { upper: upper?.rect, lower: lower?.rect }));
      checks.push(check('Σ symbol is visible and body is to its right',
        Boolean(symEl && symRect && symRect.w > 2 && body && body.rect.left >= symRect.right - 2),
        'Σ left of body', { symRect, body: body?.rect }));
      checks.push(checkEqual('math text is Σ_1^10(X)', 'Σ_1^10(X)', d.exprMath));
      checks.push(check('no raw sum/LaTeX syntax visible', !RAW_SYNTAX_RE.test(d.exprText), false, d.exprText));
      await c.press('EXE');
      const res = c.display();
      checks.push(checkEqual('Σ X for 1..10 = 55', '55', res.resultNorm));
      return checks;
    }
  },
  {
    id: 'M9.9',
    title: 'Cursor moves in and out of every template box',
    run: async (ctx, model) => {
      const checks = [];
      const expectTpl = (name, q, inTpl, part) => {
        const ok = q.inTpl === inTpl && (inTpl ? (q.tplPart === part && (!q.activePart || q.activePart === part)) : true);
        checks.push(check(`${name}: cursor ${inTpl ? 'in ' + part : 'outside template'}`, ok, { inTpl, part }, q));
      };
      // Stacked fraction: num ↔ den ↔ outside
      let c = ctx.fresh();
      await c.keys([FRAC_KEY]);
      let q = tplCursorInfo(c);
      checks.push(check('frac insert starts in numerator', q.inFrac && q.fracPart === 'num', { inFrac: true, part: 'num' }, q));
      await c.keys(['RIGHT']); q = tplCursorInfo(c);
      checks.push(check('frac RIGHT → denominator', q.inFrac && q.fracPart === 'den', { inFrac: true, part: 'den' }, q));
      await c.keys(['RIGHT']); q = tplCursorInfo(c);
      checks.push(check('frac RIGHT exits after fraction', !q.inFrac && q.index === 1, { inFrac: false, index: 1 }, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('frac LEFT re-enters denominator', q.inFrac && q.fracPart === 'den', { inFrac: true, part: 'den' }, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('frac LEFT → numerator', q.inFrac && q.fracPart === 'num', { inFrac: true, part: 'num' }, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('frac LEFT exits before fraction', !q.inFrac && q.index === 0, { inFrac: false, index: 0 }, q));

      // Mixed fraction: whole ↔ num ↔ den ↔ outside
      c = ctx.fresh();
      await c.keys(['SHIFT', FRAC_KEY]);
      q = tplCursorInfo(c);
      checks.push(check('mixed insert starts in whole part', q.inFrac && q.fracPart === 'whole', { inFrac: true, part: 'whole' }, q));
      await c.keys(['RIGHT']); q = tplCursorInfo(c);
      checks.push(check('mixed RIGHT → numerator', q.inFrac && q.fracPart === 'num', { inFrac: true, part: 'num' }, q));
      await c.keys(['RIGHT']); q = tplCursorInfo(c);
      checks.push(check('mixed RIGHT → denominator', q.inFrac && q.fracPart === 'den', { inFrac: true, part: 'den' }, q));
      await c.keys(['RIGHT']); q = tplCursorInfo(c);
      checks.push(check('mixed RIGHT exits after fraction', !q.inFrac && q.index === 1, { inFrac: false, index: 1 }, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('mixed LEFT re-enters denominator', q.inFrac && q.fracPart === 'den', { inFrac: true, part: 'den' }, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('mixed LEFT → numerator', q.inFrac && q.fracPart === 'num', { inFrac: true, part: 'num' }, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('mixed LEFT → whole', q.inFrac && q.fracPart === 'whole', { inFrac: true, part: 'whole' }, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('mixed LEFT exits before fraction', !q.inFrac && q.index === 0, { inFrac: false, index: 0 }, q));

      // Exponent box
      c = ctx.fresh();
      await c.keys(['2', 'act:ins:^']);
      q = tplCursorInfo(c);
      checks.push(check('power insert enters exponent box', q.inExp, true, q));
      await c.keys(['RIGHT']); q = tplCursorInfo(c);
      checks.push(check('power RIGHT exits after exponent', !q.inExp && q.index === 2, { inExp: false, index: 2 }, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('power LEFT re-enters exponent', q.inExp, true, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('power LEFT exits before exponent', !q.inExp && q.index === 1, { inExp: false, index: 1 }, q));

      // Radical box
      c = ctx.fresh();
      await c.keys(sqrtKeys(model));
      q = tplCursorInfo(c);
      checks.push(check('root insert enters radicand box', q.inRad, true, q));
      await c.keys(['RIGHT']); q = tplCursorInfo(c);
      checks.push(check('root RIGHT exits after radical', !q.inRad && q.index === 1, { inRad: false, index: 1 }, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('root LEFT re-enters radicand', q.inRad, true, q));
      await c.keys(['LEFT']); q = tplCursorInfo(c);
      checks.push(check('root LEFT exits before radical', !q.inRad && q.index === 0, { inRad: false, index: 0 }, q));

      // logbase: base ↔ arg ↔ outside
      c = ctx.fresh();
      await insertEmptyTpl(c, model, 'logbase');
      expectTpl('logbase insert', tplCursorInfo(c), true, 'base');
      await c.keys(['RIGHT']); expectTpl('logbase RIGHT', tplCursorInfo(c), true, 'arg');
      await c.keys(['RIGHT']); expectTpl('logbase RIGHT exit', tplCursorInfo(c), false);
      await c.keys(['LEFT']); expectTpl('logbase LEFT re-enter', tplCursorInfo(c), true, 'arg');
      await c.keys(['LEFT']); expectTpl('logbase LEFT', tplCursorInfo(c), true, 'base');
      await c.keys(['LEFT']); expectTpl('logbase LEFT exit', tplCursorInfo(c), false);

      // deriv: body ↔ at ↔ outside
      c = ctx.fresh();
      await insertEmptyTpl(c, model, 'deriv');
      expectTpl('deriv insert', tplCursorInfo(c), true, 'body');
      await c.keys(['RIGHT']); expectTpl('deriv RIGHT', tplCursorInfo(c), true, 'at');
      await c.keys(['RIGHT']); expectTpl('deriv RIGHT exit', tplCursorInfo(c), false);
      await c.keys(['LEFT']); expectTpl('deriv LEFT re-enter', tplCursorInfo(c), true, 'at');
      await c.keys(['LEFT']); expectTpl('deriv LEFT', tplCursorInfo(c), true, 'body');
      await c.keys(['LEFT']); expectTpl('deriv LEFT exit', tplCursorInfo(c), false);

      // integral: visual order lower ↔ upper ↔ body; typing starts in body
      c = ctx.fresh();
      await insertEmptyTpl(c, model, 'integral');
      expectTpl('integral insert (typing starts in body)', tplCursorInfo(c), true, 'body');
      await c.keys(['RIGHT']); expectTpl('integral RIGHT from body exits', tplCursorInfo(c), false);
      await c.keys(['LEFT']); expectTpl('integral LEFT from end re-enters body', tplCursorInfo(c), true, 'body');
      await c.keys(['LEFT']); expectTpl('integral LEFT body → upper', tplCursorInfo(c), true, 'upper');
      await c.keys(['LEFT']); expectTpl('integral LEFT upper → lower', tplCursorInfo(c), true, 'lower');
      await c.keys(['LEFT']); expectTpl('integral LEFT exits before template', tplCursorInfo(c), false);
      await c.keys(['RIGHT']); expectTpl('integral RIGHT re-enters lower', tplCursorInfo(c), true, 'lower');
      await c.keys(['RIGHT']); expectTpl('integral RIGHT lower → upper', tplCursorInfo(c), true, 'upper');
      await c.keys(['RIGHT']); expectTpl('integral RIGHT upper → body', tplCursorInfo(c), true, 'body');
      await c.keys(['RIGHT']); expectTpl('integral RIGHT body exits', tplCursorInfo(c), false);
      c = ctx.fresh();
      await insertEmptyTpl(c, model, 'integral');
      await c.keys(['DOWN']); expectTpl('integral DOWN body → lower', tplCursorInfo(c), true, 'lower');
      await c.keys(['UP']); expectTpl('integral UP lower → upper', tplCursorInfo(c), true, 'upper');
      await c.keys(['DOWN']); expectTpl('integral DOWN upper → lower', tplCursorInfo(c), true, 'lower');

      // sum: same visual order lower ↔ upper ↔ body
      c = ctx.fresh();
      await insertEmptyTpl(c, model, 'sum');
      expectTpl('sum insert (typing starts in body)', tplCursorInfo(c), true, 'body');
      await c.keys(['RIGHT']); expectTpl('sum RIGHT from body exits', tplCursorInfo(c), false);
      await c.keys(['LEFT']); expectTpl('sum LEFT from end re-enters body', tplCursorInfo(c), true, 'body');
      await c.keys(['LEFT']); expectTpl('sum LEFT body → upper', tplCursorInfo(c), true, 'upper');
      await c.keys(['LEFT']); expectTpl('sum LEFT upper → lower', tplCursorInfo(c), true, 'lower');
      await c.keys(['LEFT']); expectTpl('sum LEFT exits before template', tplCursorInfo(c), false);
      await c.keys(['RIGHT']); expectTpl('sum RIGHT re-enters lower', tplCursorInfo(c), true, 'lower');
      await c.keys(['RIGHT']); expectTpl('sum RIGHT lower → upper', tplCursorInfo(c), true, 'upper');
      await c.keys(['RIGHT']); expectTpl('sum RIGHT upper → body', tplCursorInfo(c), true, 'body');
      return checks;
    }
  },
  {
    id: 'M9.10',
    title: 'Empty template boxes show placeholders',
    run: async (ctx, model) => {
      const checks = [];
      const PLACEHOLDER = '□';
      const expectedFieldCount = { logbase: 2, integral: 3, deriv: 2, sum: 3 };
      for (const kind of ['logbase', 'integral', 'deriv', 'sum']) {
        const c = ctx.fresh();
        await insertEmptyTpl(c, model, kind);
        const tp = c.templates()[0];
        checks.push(check(`${kind}: empty template inserted`, Boolean(tp && tp.kind === kind), true));
        checks.push(checkEqual(`${kind}: all boxes present`, expectedFieldCount[kind], tp?.fields.length));
        let allPh = true;
        let allSized = true;
        let activeHasCursor = false;
        for (const f of tp?.fields || []) {
          if (!f.placeholder || f.math !== PLACEHOLDER) allPh = false;
          if (!(f.rect.w > 2 && f.rect.h > 2)) allSized = false;
          if (f.active && f.hasCursor) activeHasCursor = true;
        }
        checks.push(check(`${kind}: every empty box shows □ placeholder`, allPh, '□ in all boxes', tp?.fields.map((f) => ({ part: f.part, math: f.math, ph: f.placeholder }))));
        checks.push(check(`${kind}: boxes have non-zero size`, allSized, true, tp?.fields.map((f) => f.rect)));
        checks.push(check(`${kind}: active box shows the cursor`, activeHasCursor, true, tp?.fields.map((f) => ({ part: f.part, active: f.active, cursor: f.hasCursor }))));
      }
      // Typing replaces placeholder in the active box only.
      let c = ctx.fresh();
      await insertEmptyTpl(c, model, 'logbase');
      await c.keys(['2']);
      let tp = c.templates()[0];
      checks.push(checkEqual('typed base removes its placeholder', { base: '2', basePh: false, argPh: true },
        { base: tp?.fields[0]?.math, basePh: tp?.fields[0]?.placeholder, argPh: tp?.fields[1]?.placeholder }));

      // Fraction boxes
      c = ctx.fresh();
      await c.keys([FRAC_KEY]);
      let boxEls = c.qa('.cw-frac-box, .cg-frac-box');
      checks.push(checkEqual('fraction: two empty boxes', 2, boxEls.length));
      checks.push(check('fraction: empty boxes have size and active box has cursor',
        boxEls.every((el) => { const r = ctx.rect(el); return r.w > 2 && r.h > 2; }) &&
        Boolean(c.dom('.cw-frac-box.active .cw-cursor, .cg-frac-box.active .cg-cursor-box')),
        true, boxEls.map((el) => ctx.rect(el))));

      // Mixed boxes
      c = ctx.fresh();
      await c.keys(['SHIFT', FRAC_KEY]);
      boxEls = c.qa('.cw-frac-box, .cg-frac-box');
      checks.push(checkEqual('mixed: three empty boxes', 3, boxEls.length));
      checks.push(check('mixed: first (whole) box active with cursor',
        Boolean(c.dom('.cw-frac-box.active .cw-cursor, .cg-frac-box.active .cg-cursor-box')), true));

      // Exponent box
      c = ctx.fresh();
      await c.keys(['act:ins:^']);
      const sup = c.dom('.cw-sup-box');
      const sr = sup ? ctx.rect(sup) : null;
      checks.push(check('power: empty superscript box has size and cursor',
        Boolean(sup && sr.w > 2 && sr.h > 2 && sup.classList.contains('active') && sup.querySelector('.cw-cursor, .cg-cursor-box')), true, sr));

      // Radical box
      c = ctx.fresh();
      await c.keys(sqrtKeys(model));
      const radBody = c.dom('.cw-rad-body, .cg-rad');
      const radHasPlaceholder = Boolean(
        radBody?.querySelector('.cw-rad-box') ||
        radBody?.querySelector('.cg-cursor-box')
      );
      const radRect = radBody ? ctx.rect(radBody) : null;
      checks.push(check('root: empty radicand box has size and cursor', Boolean(radHasPlaceholder && radRect && radRect.w > 2 && radRect.h > 2), true, radRect));
      return checks;
    }
  },
  {
    id: 'M9.11',
    title: 'DEL removes template cleanly',
    run: async (ctx, model) => {
      const checks = [];
      // logbase: chars then boxes then whole template
      let c = ctx.fresh();
      await insertEmptyTpl(c, model, 'logbase');
      await c.keys(['2', ...commaKey(model), '8']);
      await c.keys(['DEL']);
      let tp = c.templates()[0];
      checks.push(check('logbase DEL clears argument to □',
        Boolean(tp && tp.fields.find((f) => f.part === 'arg')?.placeholder && tp.fields.find((f) => f.part === 'base')?.math === '2'),
        'arg=□ base=2', tp?.math));
      checks.push(checkEqual('logbase token survives first DEL', 1, c.templates().length));
      await c.keys(['DEL']);
      tp = c.templates()[0];
      checks.push(check('logbase DEL moves back to base box',
        Boolean(tp && tp.fields.find((f) => f.part === 'base')?.active), true, tp?.fields.map((f) => ({ part: f.part, active: f.active, math: f.math }))));
      await c.keys(['DEL']);
      tp = c.templates()[0];
      checks.push(check('logbase DEL clears base to □',
        Boolean(tp && tp.fields.find((f) => f.part === 'base')?.placeholder && tp.fields.find((f) => f.part === 'arg')?.placeholder),
        'log[□](□)', tp?.math));
      await c.keys(['DEL']);
      checks.push(checkEqual('logbase DEL removes empty template', 0, c.templates().length));
      checks.push(checkEqual('logbase empty template leaves input empty', '', c.state().input));
      checks.push(checkEqual('logbase empty template leaves LCD empty', '', c.display().exprMath));

      // integral / deriv / sum: partial fills then repeated DEL removes everything
      const fillSequences = {
        integral: ['act:ins:X', 'x²', ...commaKey(model), '0', ...commaKey(model), '3'],
        deriv: ['act:ins:X', 'x²', ...commaKey(model), '3'],
        sum: ['act:ins:X', ...commaKey(model), '1', ...commaKey(model), '3']
      };
      for (const kind of ['integral', 'deriv', 'sum']) {
        c = ctx.fresh();
        await insertEmptyTpl(c, model, kind);
        await c.keys(fillSequences[kind]);
        await c.keys(['DEL']);
        tp = c.templates()[0];
        const lastPart = kind === 'deriv' ? 'at' : 'upper';
        checks.push(check(`${kind}: first DEL clears last box to placeholder`,
          Boolean(tp && tp.fields.find((f) => f.part === lastPart)?.placeholder && tp.fields.some((f) => !f.placeholder)),
          `${lastPart}=□`, tp?.fields.map((f) => ({ part: f.part, math: f.math, ph: f.placeholder }))));
        checks.push(checkEqual(`${kind}: token survives first DEL`, 1, c.templates().length));
        let guard = 0;
        while (c.state().input !== '' && guard < 30) {
          await c.keys(['DEL']);
          guard += 1;
        }
        const st = c.state();
        const d = c.display();
        checks.push(checkEqual(`${kind}: repeated DEL empties input`, '', st.input));
        checks.push(checkEqual(`${kind}: no token left behind`, 0, st.tokens?.tokens?.length ?? -1));
        checks.push(checkEqual(`${kind}: no template DOM left`, 0, c.templates().length));
        checks.push(checkEqual(`${kind}: LCD input line empty`, '', d.exprMath));
      }

      // fraction DEL cleanup
      c = ctx.fresh();
      await c.keys(fracInput('1', '2'));
      await c.keys(['DEL']);
      checks.push(checkEqual('fraction DEL clears denominator', '1/□', c.display().exprMath));
      await c.keys(['DEL']);
      await c.keys(['DEL']);
      checks.push(checkEqual('fraction DEL clears numerator', '□/□', c.display().exprMath));
      await c.keys(['DEL']);
      checks.push(checkEqual('fraction DEL removes empty fraction', '', c.display().exprMath));
      checks.push(checkEqual('fraction DEL leaves empty input', '', c.state().input));
      return checks;
    }
  },
  {
    id: 'M9.12',
    title: 'Long expressions scroll without breaking layout',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const longExpr = '123456789+123456789+123456789+123456789';
      const beforeWin = c.winRect();
      const keysBefore = c.keyButtons();
      const firstBefore = c.rect(keysBefore[0]);
      const lastBefore = c.rect(keysBefore[keysBefore.length - 1]);
      const bodySel = model === 'fx-991ex' ? '#cw-lcd-body' : '#cg-os-viewport';
      const exprSel = model === 'fx-991ex' ? '.cw-lcd-expr' : '.cg-active-input-line';
      const resEl = model === 'fx-991ex'
        ? c.dom('.cw-lcd-result')
        : c.qa('.cg-hist-entry .cg-hist-res').pop() || null;
      const bodyBefore = c.rect(bodySel);
      await c.keys([...longExpr]);
      const d = c.display();
      const st = c.state();
      const afterWin = c.winRect();
      const keysAfter = c.keyButtons();
      const body = c.rect(bodySel);
      const expr = c.rect(exprSel);
      const res = resEl ? c.rect(resEl) : null;
      const exprEl = c.dom(exprSel);
      checks.push(checkEqual('full long expression is accepted', longExpr, st.input));
      checks.push(check('window is visible with real size', Boolean(afterWin && afterWin.w > 200 && afterWin.h > 400), 'window on screen', afterWin));
      checks.push(check('window geometry unchanged while typing', JSON.stringify(beforeWin) === JSON.stringify(afterWin), beforeWin, afterWin));
      checks.push(check('first key stays in place', JSON.stringify(firstBefore) === JSON.stringify(c.rect(keysAfter[0])), firstBefore, c.rect(keysAfter[0])));
      checks.push(check('last key stays in place', JSON.stringify(lastBefore) === JSON.stringify(c.rect(keysAfter[keysAfter.length - 1])), lastBefore, c.rect(keysAfter[keysAfter.length - 1])));
      checks.push(check('LCD body geometry unchanged', JSON.stringify(bodyBefore) === JSON.stringify(body), bodyBefore, body));
      checks.push(check('LCD body still inside window',
        Boolean(body && afterWin && body.left >= afterWin.left - 1 && body.right <= afterWin.right + 1 && body.top >= afterWin.top - 1 && body.bottom <= afterWin.bottom + 1),
        'body within window', { body, afterWin }));
      checks.push(check('long input wraps/scrolls inside LCD width',
        Boolean(expr && body && exprEl && expr.left >= body.left - 1 && expr.right <= body.right + 1 && exprEl.scrollWidth <= exprEl.clientWidth + 2),
        'no horizontal overflow', { expr, body, overflow: c.overflow(exprSel) }));
      checks.push(check('input stays vertically inside LCD body', Boolean(expr && body && expr.bottom <= body.bottom + 1), 'expr bottom within body', { expr, body }));
      checks.push(checkEqual('long expression text still fully readable in DOM', longExpr, String(d.exprText || '').replace(/\s+/g, '')));

      // Evaluate: the result must fit on screen without pushing anything out of the LCD.
      await c.press('EXE');
      const d2 = c.display();
      const st2 = c.state();
      const resAfter = model === 'fx-991ex'
        ? (c.dom('.cw-lcd-result') ? c.rect(c.dom('.cw-lcd-result')) : null)
        : (() => { const e = c.qa('.cg-hist-entry .cg-hist-res').pop(); return e ? c.rect(e) : null; })();
      const bodyAfter = c.rect(bodySel);
      const winAfter = c.winRect();
      checks.push(checkEqual('long expression evaluates to 493827156', '493827156', d2.resultNorm));
      checks.push(check('result is rendered with non-zero size', Boolean(resAfter && resAfter.w > 10 && resAfter.h > 5), 'visible result rect', resAfter));
      checks.push(check('window stays on screen and unchanged after EXE',
        JSON.stringify(winAfter) === JSON.stringify(afterWin) && Boolean(winAfter && winAfter.w > 200 && winAfter.h > 400),
        'window unchanged', { afterWin, winAfter }));
      checks.push(checkEqual('LCD body geometry unchanged after EXE', JSON.stringify(body), JSON.stringify(bodyAfter)));
      if (model === 'fx-991ex') {
        checks.push(check('result stays inside LCD body', Boolean(resAfter && bodyAfter && resAfter.top >= bodyAfter.top - 1 && resAfter.bottom <= bodyAfter.bottom + 1 && resAfter.left >= bodyAfter.left - 1 && resAfter.right <= bodyAfter.right + 1), 'result within LCD body', { resAfter, bodyAfter }));
      } else {
        const lines = c.dom('#cg-runmat-scroll');
        const vp = c.dom('#cg-os-viewport');
        checks.push(check('result history line stays visible inside viewport', Boolean(resAfter && bodyAfter && resAfter.top >= bodyAfter.top - 1 && resAfter.bottom <= bodyAfter.bottom + 1), 'history result within viewport', { resAfter, bodyAfter }));
        checks.push(check('run-matrix list is scrollable and auto-scrolled to bottom',
          Boolean(lines && vp && ((lines.scrollHeight <= lines.clientHeight + 1) || (lines.scrollTop + lines.clientHeight >= lines.scrollHeight - 2))),
          'auto-scrolled to bottom', { scrollTop: lines?.scrollTop, scrollHeight: lines?.scrollHeight, clientHeight: lines?.clientHeight }));
      }
      checks.push(check('page has no horizontal overflow', document.documentElement.scrollWidth <= window.innerWidth + 1, true, { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
      return checks;
    }
  },
  {
    id: 'M9.13',
    title: 'No raw "sqrt(" or "^" shown on screen',
    run: async (ctx, model) => {
      const checks = [];
      const cases = [
        {
          name: 'fraction',
          run: async (c) => c.keys(fracInput('1', '2'))
        },
        {
          name: 'mixed fraction',
          run: async (c) => c.keys(mixedInput('2', '3', '8'))
        },
        {
          name: 'power',
          run: async (c) => c.keys(['2', 'act:ins:^', '1', '0'])
        },
        {
          name: 'root',
          run: async (c) => c.keys([...sqrtKeys(model), '2'])
        },
        {
          name: 'log base',
          run: async (c) => { await insertEmptyTpl(c, model, 'logbase'); await c.keys(['2', ...commaKey(model), '8']); }
        },
        {
          name: 'integral',
          run: async (c) => {
            if (model === 'fx-cg50') await catalogPick(c, 'integrate');
            else await c.keys(['act:ins:integrate(']);
            await c.keys(['act:ins:X', 'x²', ...commaKey(model), '0', ...commaKey(model), '3', ')']);
          }
        },
        {
          name: 'derivative',
          run: async (c) => {
            if (model === 'fx-cg50') await catalogPick(c, 'deriv');
            else await c.keys(['SHIFT', 'act:ins:integrate(']);
            await c.keys(['act:ins:X', 'x²', ...commaKey(model), '3', ')']);
          }
        },
        {
          name: 'sum',
          run: async (c) => {
            if (model === 'fx-cg50') await catalogPick(c, 'sum');
            else await c.keys(['SHIFT', 'act:ins:X']);
            await c.keys(['act:ins:X', ...commaKey(model), '1', ...commaKey(model), '1', '0', ')']);
          }
        }
      ];
      for (const tc of cases) {
        const c = ctx.fresh();
        await tc.run(c);
        let d = c.display();
        const liveBad = [d.exprText, d.bodyText].find((t) => RAW_SYNTAX_RE.test(t || ''));
        checks.push(check(`${tc.name}: live input has no raw syntax`, !liveBad, false, liveBad ? RAW_SYNTAX_RE.exec(liveBad)?.[0] : ''));
        await c.press('EXE');
        d = c.display();
        const afterBad = [d.exprText, d.resultText, d.bodyText].find((t) => RAW_SYNTAX_RE.test(t || ''));
        checks.push(check(`${tc.name}: after EXE screen has no raw syntax`, !afterBad, false, afterBad ? RAW_SYNTAX_RE.exec(afterBad)?.[0] : ''));
      }
      // Explicit glyph presence checks on representative templates
      let c = ctx.fresh();
      await c.keys([...sqrtKeys(model), '2']);
      checks.push(check('radical glyph √ is shown (drawn radical)', Boolean(c.live('.cw-rad-sym, .cg-sqrt .cw-rad-sym')) && c.display().exprMath.includes('√'), true, { math: c.display().exprMath, dom: Boolean(c.live('.cw-rad-sym, .cg-sqrt .cw-rad-sym')) }));
      c = ctx.fresh();
      if (model === 'fx-cg50') await catalogPick(c, 'integrate'); else await c.keys(['act:ins:integrate(']);
      checks.push(check('integral glyph ∫ is shown', c.display().exprText.includes('∫'), true, c.display().exprText));
      checks.push(check('integral dx label is shown', c.display().exprText.includes('dx'), true, c.display().exprText));
      c = ctx.fresh();
      if (model === 'fx-cg50') await catalogPick(c, 'sum'); else await c.keys(['SHIFT', 'act:ins:X']);
      checks.push(check('summation glyph Σ is shown', c.display().exprText.includes('Σ'), true, c.display().exprText));
      c = ctx.fresh();
      if (model === 'fx-cg50') await catalogPick(c, 'deriv'); else await c.keys(['SHIFT', 'act:ins:integrate(']);
      checks.push(check('derivative d/dx label is shown', c.display().exprText.includes('d/dx'), true, c.display().exprText));
      return checks;
    }
  }
];

export const MODULES = {
  M1: {
    title: 'Keys and labels',
    cases: m1Cases
  },
  M2: {
    title: 'Basic arithmetic',
    cases: m2Cases
  },
  M3: {
    title: 'Fractions and S↔D',
    cases: m3Cases
  },
  M4: {
    title: 'Powers and roots',
    cases: m4Cases
  },
  M5: {
    title: 'Logs and constants',
    cases: m5Cases
  },
  M6: {
    title: 'Trig and angle units',
    cases: m6Cases
  },
  M7: {
    title: 'Other functions',
    cases: m7Cases
  },
  M8: {
    title: 'Memory',
    cases: m8Cases
  },
  M9: {
    title: 'Display syntax',
    cases: m9Cases
  },
  M10: {
    title: 'UI',
    cases: [
      todo('M10.1', 'Model switching 991EX ↔ CG50'),
      todo('M10.2', 'CG50 F1–F6 soft keys follow active app'),
      todo('M10.3', '991EX soft keys / F-key functions in Calculate'),
      todo('M10.4', 'CG50 MAIN MENU opens, navigates and launches apps'),
      todo('M10.5', '991EX MENU opens, navigates and launches apps'),
      todo('M10.6', 'SET UP options take effect (angle, input/output, frac result, display)'),
      todo('M10.7', 'Stamp places rendered expression and result on board'),
      todo('M10.8', 'Close and reopen calculator'),
      todo('M10.9', 'Mouse input on keys'),
      todo('M10.10', 'Touch input on keys'),
      todo('M10.11', 'Stylus/pointer input on keys'),
      todo('M10.12', 'Small phone screen layout (no clipped/overlapping keys)'),
      todo('M10.13', 'Offline after reload (SW caches calculator assets)'),
      todo('M10.14', 'Simple mode still works')
    ]
  }
};
