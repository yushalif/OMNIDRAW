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
  },
  {
    id: 'M1.17',
    title: 'Cursor moves character by character in plain input and template fields',
    run: async (ctx, model) => {
      const checks = [];
      // Plain multi-digit number: two LEFT presses land between 3 and 4, not at either end.
      const plain = ctx.fresh();
      await plain.keys(['1', '2', '3', '4', '5', 'LEFT', 'LEFT']);
      await plain.keys(['9']);
      checks.push(checkEqual('plain input inserts 9 after two LEFT steps', '123945', plain.display().exprText));

      // Fraction numerator: LEFT steps across digits instead of jumping to the
      // fraction's left edge, and RIGHT steps forward one digit at a time.
      const num = ctx.fresh();
      await num.keys(['act:frac', '1', '2', '3', '4', 'LEFT', 'LEFT']);
      let st = num.state();
      let frac = st.tokens.tokens[0];
      checks.push(check('fraction numerator cursor is between 2 and 3',
        st.tokens.cursor.inFrac === true && st.tokens.cursor.part === 'num' && st.tokens.cursor.offset === 2,
        { inFrac: true, part: 'num', offset: 2 }, st.tokens.cursor));
      let d = num.display();
      checks.push(check('numerator caret renders between 2 and 3',
        /12<span class="(?:cw-cursor|cg-cursor-box)"><\/span>34/.test(d.exprHtml),
        'caret after 12', d.exprHtml));
      await num.keys(['9']);
      st = num.state();
      frac = st.tokens.tokens[0];
      checks.push(checkEqual('typing inside numerator inserts at the caret', '12934', frac.num));
      await num.keys(['LEFT', 'LEFT', 'RIGHT']);
      await num.keys(['7']);
      st = num.state();
      frac = st.tokens.tokens[0];
      checks.push(checkEqual('LEFT RIGHT move one character at a time in numerator', '127934', frac.num));

      // Denominator char-by-char movement.
      const den = ctx.fresh();
      await den.keys(['act:frac', '1', 'RIGHT', '2', '3', '4', '5', 'LEFT', 'LEFT']);
      await den.keys(['9']);
      st = den.state();
      frac = st.tokens.tokens[0];
      checks.push(checkEqual('typing inside denominator inserts at the caret', '23945', frac.den));

      // Exponent box char-by-char movement.
      const exp = ctx.fresh();
      await exp.keys(['2', 'act:ins:^', '3', '4', 'LEFT']);
      await exp.keys(['9']);
      st = exp.state();
      const expTok = st.tokens.tokens.find((t) => t && t.type === 'exp');
      checks.push(checkEqual('typing inside exponent inserts at the caret', '394', expTok?.val));
      return checks;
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
  },
  {
    id: 'M2.11',
    title: 'Plain repeated-digit numbers evaluate without Syntax ERROR',
    run: (ctx, model) => runList(ctx, model, [
      { keys: ['8', '8', '8', '8', '8', '8', '8', 'EXE'], expect: '8888888', expectText: '8888888', name: '7 eights' },
      { keys: ['8', '8', '8', '8', '8', '8', '8', '8', '8', '8', 'EXE'], expect: '8888888888', expectText: '8888888888', name: '10 eights' }
    ])
  },
  {
    id: 'M2.12',
    title: 'Typing a new number clears the previous Syntax ERROR result on 991EX',
    run: async (ctx, model) => {
      const checks = [];
      const c = ctx.fresh();
      await c.keys(['2', '+', '×', '3', 'EXE']);
      let d = c.display();
      checks.push(checkEqual('initial bad expression shows Syntax ERROR', 'Syntax ERROR', d.resultNorm));
      await c.keys(['8', '8', '8', '8', '8', '8', '8']);
      d = c.display();
      checks.push(checkEqual('typed digits are shown in the live expression', '8888888', d.exprText));
      if (model === 'fx-991ex') {
        checks.push(check('old Syntax ERROR is cleared from the result line while typing',
          d.resultNorm !== 'Syntax ERROR',
          'not Syntax ERROR', d.resultNorm));
        checks.push(checkEqual('result line resets to 0 while typing', '0', d.resultNorm));
      }
      await c.press('EXE');
      d = c.display();
      checks.push(checkEqual('new number evaluates normally after the old error', '8888888', d.resultNorm));
      return checks;
    }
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
  },
  {
    id: 'M3.10',
    title: 'Operators in fraction numerator stay above the fraction bar',
    run: async (ctx, model) => {
      const checks = [];
      const liveRootSel = model === 'fx-991ex' ? '.cw-lcd-expr' : '.cg-active-input-line';
      const fracSel = model === 'fx-991ex' ? '.cw-math-frac' : '.cg-frac';
      const numSel = model === 'fx-991ex' ? '.cw-num' : '.cg-num';
      const denSel = model === 'fx-991ex' ? '.cw-den' : '.cg-den';
      const liveFrac = (c) => c.dom(liveRootSel)?.querySelector(fracSel) || null;

      // Fraction, numerator 8×9, then denominator 2 -> (8×9)/2 = 36.
      const c = ctx.fresh();
      await c.keys([FRAC_KEY, '8', '×', '9']);
      let st = c.state();
      let toks = st.tokens?.tokens || [];
      let frac = toks.find((t) => t && t.type === 'frac');
      checks.push(checkEqual('numerator holds 8×9 (internal 8*9)', '8*9', frac?.num));
      checks.push(checkEqual('multiplication did not leave the fraction as a top-level token', 1, toks.length));
      checks.push(checkEqual('denominator stays empty', '', frac?.den));
      let fracEl = liveFrac(c);
      let numEl = fracEl?.querySelector(numSel);
      let mulRect = firstTextRect(numEl, '×');
      let fracRect = fracEl ? ctx.rect(fracEl) : null;
      let numRect = numEl ? ctx.rect(numEl) : null;
      checks.push(check('× is rendered inside the numerator above the fraction bar',
        Boolean(mulRect && fracRect && numRect && mulRect.left >= fracRect.left - 1 && mulRect.right <= fracRect.right + 1 && mulRect.bottom <= numRect.bottom + 1),
        '× within numerator rect', { mulRect, fracRect, numRect }));
      await c.keys(['RIGHT', '2']);
      st = c.state();
      frac = (st.tokens?.tokens || []).find((t) => t && t.type === 'frac');
      checks.push(checkEqual('denominator accepts 2 after RIGHT', '2', frac?.den));
      await c.press('EXE');
      let d = c.display();
      checks.push(checkEqual('(8×9)/2 evaluates to 36', '36', d.resultNorm));

      // Parentheses and multiplication in the numerator: ((8×9))/2 = 36.
      const c2 = ctx.fresh();
      await c2.keys([FRAC_KEY, '(', '8', '×', '9', ')']);
      st = c2.state();
      toks = st.tokens?.tokens || [];
      frac = toks.find((t) => t && t.type === 'frac');
      checks.push(checkEqual('numerator keeps (8×9) with brackets inside (internal (8*9))', '(8*9)', frac?.num));
      checks.push(checkEqual('closing bracket did not leave the fraction', 1, toks.length));
      fracEl = liveFrac(c2);
      numEl = fracEl?.querySelector(numSel);
      checks.push(checkEqual('LCD numerator shows (8×9)', '(8×9)', c2.normText(numEl?.textContent)));
      await c2.keys(['RIGHT', '2', 'EXE']);
      d = c2.display();
      checks.push(checkEqual('(8×9)/2 with parentheses evaluates to 36', '36', d.resultNorm));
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
  },
  {
    id: 'M9.14',
    title: 'Exponent inside fraction numerator/denominator stays with its base',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const liveRootSel = model === 'fx-991ex' ? '.cw-lcd-expr' : '.cg-active-input-line';
      const fracSel = model === 'fx-991ex' ? '.cw-math-frac' : '.cg-frac';
      const numSel = model === 'fx-991ex' ? '.cw-num' : '.cg-num';
      const denSel = model === 'fx-991ex' ? '.cw-den' : '.cg-den';
      const liveFrac = () => c.dom(liveRootSel)?.querySelector(fracSel) || null;
      // Numerator: fraction, type 2, press x^□, type 4 -> 2^4 above the bar.
      await c.keys([FRAC_KEY, '2', 'act:ins:^']);
      let fracEl = liveFrac();
      let numEl = fracEl?.querySelector(numSel);
      let denEl = fracEl?.querySelector(denSel);
      let sup = numEl?.querySelector('.cw-sup-box') || null;
      let sr = sup ? ctx.rect(sup) : null;
      let baseRect = numEl ? firstTextRect(numEl, '2') : null;
      checks.push(check('numerator exponent box is inside the numerator, not left of the fraction',
        Boolean(sup && numEl && !denEl?.querySelector('.cw-sup-box')),
        'sup box inside .cw-num', { sup: Boolean(sup), numText: numEl?.textContent || '' }));
      checks.push(check('numerator exponent box is raised above and to the right of 2',
        Boolean(sr && baseRect && sr.top < (baseRect.top + baseRect.bottom) / 2 && sr.bottom < baseRect.bottom - 1 && sr.left >= baseRect.right - 1),
        'raised superscript right of base 2', { sr, baseRect }));
      await c.keys(['4']);
      fracEl = liveFrac();
      numEl = fracEl?.querySelector(numSel);
      sup = numEl?.querySelector('.cw-sup-box') || null;
      checks.push(checkEqual('numerator exponent contains typed 4', '4', ctx.normText(sup?.textContent)));
      checks.push(checkEqual('fraction numerator text is 2 with superscript 4', '24', ctx.normText(numEl?.textContent)));
      checks.push(check('no raw ^ shown in numerator', !c.display().exprText.includes('^'), false, c.display().exprText));

      // Denominator: move to denominator, type 3, x^□, 4 -> 3^4 below the bar.
      await c.keys(['RIGHT', '3', 'act:ins:^', '4']);
      fracEl = liveFrac();
      numEl = fracEl?.querySelector(numSel);
      denEl = fracEl?.querySelector(denSel);
      let denSup = denEl?.querySelector('.cw-sup-box') || null;
      let dr = denSup ? ctx.rect(denSup) : null;
      let denBase = denEl ? firstTextRect(denEl, '3') : null;
      checks.push(check('denominator exponent box is inside the denominator, numerator keeps its own',
        Boolean(denSup && numEl?.querySelector('.cw-sup-box')),
        'sup box inside both parts', { num: numEl?.textContent || '', den: denEl?.textContent || '' }));
      checks.push(check('denominator exponent box is raised above and to the right of 3',
        Boolean(dr && denBase && dr.top < (denBase.top + denBase.bottom) / 2 && dr.bottom < denBase.bottom - 1 && dr.left >= denBase.right - 1),
        'raised superscript right of base 3', { dr, denBase }));
      checks.push(checkEqual('denominator exponent contains typed 4', '4', ctx.normText(denSup?.textContent)));

      // Evaluate: (2^4)/(3^4) = 16/81.
      await c.press('EXE');
      const d = c.display();
      checks.push(checkEqual('(2^4)/(3^4) evaluates to 16/81', '16/81', d.resultMath));
      checks.push(check('no raw ^ shown after EXE', !String(d.resultText || '').includes('^') && !String(d.exprText || '').includes('^'), false, d.exprText));
      return checks;
    }
  }
];

/* =====================================================================
 * Module 10 (UI: model switching, soft keys, menus, setup, stamp,
 * pointer input, responsive layout, offline, simple mode)
 * ===================================================================== */
function wheelOn(c, selector, deltaY) {
  const el = c.dom(selector);
  if (!el) throw new Error(`No element for wheel selector "${selector}"`);
  el.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
}

const m10Cases = [
  {
    id: 'M10.1',
    title: 'Model switching 991EX ↔ CG50',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const other = model === 'fx-991ex' ? 'fx-cg50' : 'fx-991ex';
      const clsFor = (m) => (m === 'fx-991ex' ? 'model-fx991ex' : 'model-fx-cg50');
      const toastFor = (m) => `Switched to Casio ${m === 'fx-991ex' ? 'fx-991EX ClassWiz' : 'fx-CG50 PRIZM'}`;
      const win = () => c.calc.winEl;
      const activePill = (x) =>
        x.dom('.cw-model-switcher .cw-model-pill.active')?.getAttribute('data-switch-model') || null;

      checks.push(checkEqual('starts with 50 keys', 50, c.keyButtons().length));
      checks.push(checkEqual('active pill is the mounted model', model, activePill(c)));
      checks.push(checkEqual('window has the model class', true, win().classList.contains(clsFor(model))));

      await c.keys(['2', '+', '3', 'EXE']);
      let st = c.state();
      let d = c.display();
      checks.push(checkEqual('initial 2+3 = 5', '5', d.resultNorm));
      checks.push(checkEqual('history has seed + 1 entry', 2, st.historyLength));

      // Switch to the other model by clicking its pill.
      await c.click(`[data-switch-model="${other}"]`);
      st = c.state();
      d = c.display();
      checks.push(checkEqual(`model switched to ${other}`, other, st.model));
      checks.push(checkEqual(`${other} LCD is active`, other, d.model));
      checks.push(checkEqual('window class matches the new model', true,
        win().classList.contains(clsFor(other)) && !win().classList.contains(clsFor(model))));
      checks.push(checkEqual('new model pill is active', other, activePill(c)));
      checks.push(checkEqual('new model has 50 keys', 50, c.keyButtons().length));
      checks.push(checkEqual('switch toast', toastFor(other), st.toasts[st.toasts.length - 1]));
      checks.push(checkEqual('history preserved across switch', 2, st.historyLength));
      checks.push(checkEqual('Ans preserved across switch', 5, st.ansValue));
      checks.push(checkEqual('last result shown after switch', '5', d.resultNorm));

      // The new model computes and appends to the shared history.
      await c.keys(['2', '+', '3', 'EXE']);
      d = c.display();
      st = c.state();
      checks.push(checkEqual(`2+3 = 5 on ${other}`, '5', d.resultNorm));
      checks.push(checkEqual('history grows on the new model', 3, st.historyLength));

      // Switch back to the original model.
      await c.click(`[data-switch-model="${model}"]`);
      st = c.state();
      d = c.display();
      checks.push(checkEqual(`model switched back to ${model}`, model, st.model));
      checks.push(checkEqual('window class matches the original model', true,
        win().classList.contains(clsFor(model)) && !win().classList.contains(clsFor(other))));
      checks.push(checkEqual('original pill active again', model, activePill(c)));
      checks.push(checkEqual('original model has 50 keys', 50, c.keyButtons().length));
      checks.push(checkEqual('switch-back toast', toastFor(model), st.toasts[st.toasts.length - 1]));
      checks.push(checkEqual('history still 3 after switching back', 3, st.historyLength));
      checks.push(checkEqual('shows last result 5 after switching back', '5', d.resultNorm));
      await c.keys(['6', '×', '7', 'EXE']);
      d = c.display();
      checks.push(checkEqual(`6×7 = 42 on ${model} after switching back`, '42', d.resultNorm));

      // Clicking the already-active pill must not rebuild the window or toast.
      const before = { win: win(), toasts: c.state().toasts.length };
      await c.click(`[data-switch-model="${model}"]`);
      checks.push(checkEqual('active pill click keeps the same window', true, win() === before.win));
      checks.push(checkEqual('active pill click adds no toast', before.toasts, c.state().toasts.length));

      // Model choice persists across a remount from localStorage.
      await c.click(`[data-switch-model="${other}"]`);
      const rp = c.reloadPersisted();
      checks.push(checkEqual(`persisted model is ${other}`, other, rp.state().model));
      checks.push(checkEqual('persisted model pill active', other, activePill(rp)));
      checks.push(checkEqual('persisted model has 50 keys', 50, rp.keyButtons().length));
      await rp.keys(['2', '+', '3', 'EXE']);
      checks.push(checkEqual(`persisted ${other} computes 2+3 = 5`, '5', rp.display().resultNorm));
      return checks;
    }
  },
  {
    id: 'M10.2',
    title: 'CG50 F1–F6 soft keys follow active app',
    modelOnly: 'fx-cg50',
    run: async (ctx) => {
      const c = ctx.fresh();
      const checks = [];
      const sk = () => c.display().softkeys;
      const tabs = () => c.qa('#cg-softkey-bar .cg-softkey-tab');
      const ROOT_SK = ['M-OP', 'DEL', 'MAT/VCT', 'MATH', '', ''];

      checks.push(checkEqual('root Run-Matrix soft keys', ROOT_SK, sk()));
      checks.push(checkEqual('6 soft-key tabs rendered', 6, tabs().length));
      checks.push(checkEqual('2 empty soft-key tabs at root', 2, c.qa('#cg-softkey-bar .cg-softkey-tab.empty').length));

      // F4 opens the MATH bar; clicking the 4th soft-key label inserts the prefilled integral.
      await c.keys(['F4']);
      checks.push(checkEqual('F4 shows MATH soft keys', ['Abs', 'd/dx', 'd²/dx²', '∫dx', 'Σ(', 'logab'], sk()));
      await c.click('#cg-softkey-bar .cg-softkey-tab:nth-child(4)');
      let d = c.display();
      checks.push(checkEqual('clicking ∫dx label inserts integral template', '∫_0^3(X²)dx', d.exprMath));
      await c.keys(['EXE']);
      d = c.display();
      checks.push(checkEqual('integral ∫_0^3(X²)dx = 9', '9', d.resultNorm));

      // F5 = Σ(, F6 = logab.
      await c.keys(['F5']);
      d = c.display();
      checks.push(checkEqual('F5 inserts prefilled Σ template', 'Σ_1^10(X)', d.exprMath));
      await c.keys(['EXE']);
      d = c.display();
      checks.push(checkEqual('Σ_1^10(X) = 55', '55', d.resultNorm));

      await c.keys(['F6']);
      d = c.display();
      checks.push(checkEqual('F6 inserts prefilled logab template', 'log[2](8)', d.exprMath));
      await c.keys(['EXE']);
      d = c.display();
      checks.push(checkEqual('log[2](8) = 3', '3', d.resultNorm));

      // EXIT returns to the root bar; clicking the DEL label opens the delete bar.
      await c.keys(['EXIT']);
      checks.push(checkEqual('EXIT from MATH bar returns to root bar', ROOT_SK, sk()));
      await c.click('#cg-softkey-bar .cg-softkey-tab:nth-child(2)');
      checks.push(checkEqual('clicking DEL label shows delete bar', ['DEL-LINE', 'DEL-ALL', '', '', '', ''], sk()));

      // Type 12, F1 clears the current line, F2 opens the Delete All? confirm, F6 cancels.
      await c.keys(['1', '2']);
      d = c.display();
      checks.push(checkEqual('typed 12 shown on input line', '12', d.exprMath));
      await c.keys(['F1']);
      d = c.display();
      checks.push(checkEqual('F1 (DEL-LINE) clears typed input', '', c.state().input));
      checks.push(checkEqual('F1 clears the live input line', '', d.exprMath));
      const histBefore = c.state().historyLength;
      await c.keys(['F2']);
      checks.push(checkEqual('F2 opens the Delete All? dialog', false, c.dom('#cg-confirm-modal').classList.contains('hidden')));
      checks.push(checkEqual('confirm dialog title', 'Delete All?', c.normText(c.dom('#cg-confirm-title').textContent)));
      await c.keys(['F6']);
      checks.push(checkEqual('F6 cancels the dialog', true, c.dom('#cg-confirm-modal').classList.contains('hidden')));
      checks.push(checkEqual('history intact after cancel', histBefore, c.state().historyLength));

      // EXIT back to root; F3 opens MAT/VCT list, F6 toggles matrices ↔ vectors.
      await c.keys(['EXIT']);
      checks.push(checkEqual('EXIT from DEL bar returns to root bar', ROOT_SK, sk()));
      await c.keys(['F3']);
      d = c.display();
      checks.push(checkEqual('F3 opens the matrix list view', 'mat-list', c.state().runMatView));
      checks.push(checkEqual('matrix list soft keys', ['DEL', 'DEL-A', 'DIM', 'EDIT', '', 'M⇔V'], sk()));
      checks.push(check('matrix list shows Mat A', /Mat A/.test(d.bodyText), 'Mat A', d.bodyText.slice(0, 80)));
      await c.keys(['F6']);
      d = c.display();
      checks.push(checkEqual('F6 switches the list to vectors', 'vct', c.state().matVctMode));
      checks.push(check('vector list shows Vct A', /Vct A/.test(d.bodyText), 'Vct A', d.bodyText.slice(0, 80)));
      checks.push(checkEqual('vector list keeps the same soft keys', ['DEL', 'DEL-A', 'DIM', 'EDIT', '', 'M⇔V'], sk()));
      return checks;
    }
  },
  {
    id: 'M10.3',
    title: '991EX OPTN / CALC / result line / template boxes in Calculate',
    modelOnly: 'fx-991ex',
    run: async (ctx) => {
      const c = ctx.fresh();
      const checks = [];

      // 991EX has no CG50 F-key soft-key bar or F1–F6 keys.
      checks.push(checkEqual('no CG50 soft-key bar on 991EX', null, c.dom('#cg-softkey-bar')));
      checks.push(checkEqual('no fkey buttons on 991EX', 0, c.qa('[data-act^="fkey:"]').length));
      checks.push(checkEqual('no F1–F6 main key labels on 991EX', 0, c.keyInfo().filter((k) => /^F[1-6]$/.test(k.main)).length));

      // OPTN opens the Calculate OPTION menu with 3 items.
      await c.keys(['OPTN']);
      checks.push(checkEqual('OPTN opens 3 option items', 3, c.qa('.cw-opt-item').length));
      checks.push(check('OPTN menu title shown', /Calculate OPTION/.test(c.display().bodyText), 'Calculate OPTION', c.display().bodyText.slice(0, 60)));

      // Click item 1 (Hyperbolic): sinh( must appear in input + on the LCD.
      await c.click('[data-cw-act="optn:hyp"]');
      let d = c.display();
      let st = c.state();
      checks.push(checkEqual('clicked Hyperbolic appends sinh( to input', 'sinh(', st.input));
      checks.push(checkEqual('clicked Hyperbolic shows sinh( on LCD', 'sinh(', d.exprText));
      checks.push(checkEqual('option menu closes after click', 0, c.qa('.cw-opt-item').length));
      await c.keys(['0', ')']);
      d = c.display();
      checks.push(checkEqual('live LCD shows sinh(0)', 'sinh(0)', d.exprText));
      await c.keys(['EXE']);
      d = c.display();
      checks.push(checkEqual('sinh(0) = 0', '0', d.resultNorm));

      // OPTN → hardware key 2 inserts ° and closes the menu.
      await c.keys(['sin', '9', '0', 'OPTN']);
      checks.push(checkEqual('OPTN opens again over existing input', 3, c.qa('.cw-opt-item').length));
      await c.keys(['2']);
      d = c.display();
      checks.push(checkEqual('key 2 inserts ° and closes OPTN', 0, c.qa('.cw-opt-item').length));
      checks.push(checkEqual('live LCD shows sin(90°', 'sin(90°', d.exprText));
      await c.keys([')', 'EXE']);
      d = c.display();
      checks.push(checkEqual('sin(90°) = 1', '1', d.resultNorm));

      // Click item 3 (Eng Symbol): k must appear in input + on the LCD.
      await c.keys(['OPTN']);
      await c.click('[data-cw-act="optn:eng"]');
      d = c.display();
      st = c.state();
      checks.push(checkEqual('clicked Eng Symbol appends k to input', 'k', st.input));
      checks.push(checkEqual('clicked Eng Symbol shows k on LCD', 'k', d.exprText));

      // OPTN then AC closes the menu without inserting anything.
      await c.keys(['AC']);
      d = c.display();
      st = c.state();
      checks.push(checkEqual('AC clears input after OPTN pick', '', st.input));
      await c.keys(['OPTN']);
      checks.push(checkEqual('OPTN open before AC', 3, c.qa('.cw-opt-item').length));
      await c.keys(['AC']);
      d = c.display();
      st = c.state();
      checks.push(checkEqual('AC closes OPTN menu', 0, c.qa('.cw-opt-item').length));
      checks.push(checkEqual('AC on OPTN inserts nothing', '', st.input));
      checks.push(checkEqual('AC on OPTN leaves Calc screen', '', d.exprText));

      // CALC evaluates 12×3 = 36, adds history and clears the input.
      const histBefore = c.state().historyLength;
      await c.keys(['1', '2', '×', '3']);
      checks.push(checkEqual('live LCD shows 12×3', '12×3', c.display().exprText));
      await c.keys(['CALC']);
      d = c.display();
      st = c.state();
      checks.push(checkEqual('CALC evaluates 12×3 = 36', '36', d.resultNorm));
      checks.push(checkEqual('CALC adds one history entry', histBefore + 1, st.historyLength));
      checks.push(checkEqual('CALC clears input', '', st.input));
      // CALC with empty input is a no-op.
      await c.keys(['CALC']);
      st = c.state();
      d = c.display();
      checks.push(checkEqual('CALC on empty input does not add history', histBefore + 1, st.historyLength));
      checks.push(checkEqual('CALC on empty input keeps result 36', '36', d.resultNorm));

      // Clicking the result line toggles 1/2 ↔ 0.5.
      await c.keys(['1', '÷', '2', 'EXE']);
      d = c.display();
      checks.push(checkEqual('1÷2 starts as fraction 1/2', '1/2', dmath(d.resultMath)));
      await c.click('.cw-lcd-result[data-cw-res]');
      d = c.display();
      checks.push(checkEqual('click result line → 0.5', '0.5', d.resultNorm));
      await c.click('.cw-lcd-result[data-cw-res]');
      d = c.display();
      checks.push(checkEqual('click result line again → 1/2', '1/2', dmath(d.resultMath)));

      // Clicking a template box moves the active cursor into that box.
      await c.keys(['AC']);
      await c.keys(['act:ins:log(']);
      let tpl = c.templates()[0];
      checks.push(check('logbase template with base/arg boxes exists',
        Boolean(tpl && tpl.kind === 'logbase' && tpl.fields.length === 2), 'logbase template',
        tpl ? { kind: tpl.kind, fields: tpl.fields.map((f) => f.part) } : null));
      checks.push(checkEqual('base box starts active', 'base', tpl?.fields.find((f) => f.active)?.part || null));
      await c.click('.cw-tpl-arg[data-tpl-part="arg"]');
      tpl = c.templates()[0];
      st = c.state();
      checks.push(checkEqual('clicking arg box moves template cursor', 'arg', st.tokens?.cursor?.tplPart || null));
      checks.push(checkEqual('arg box now active', 'arg', tpl?.fields.find((f) => f.active)?.part || null));
      await c.keys(['8']);
      tpl = c.templates()[0];
      const argField = tpl?.fields.find((f) => f.part === 'arg');
      const baseField = tpl?.fields.find((f) => f.part === 'base');
      checks.push(checkEqual('typing after click fills the arg box', '8', argField?.math || ''));
      checks.push(checkEqual('arg box placeholder is gone', false, Boolean(argField?.placeholder)));
      checks.push(checkEqual('base box still shows its placeholder', true, Boolean(baseField?.placeholder)));
      return checks;
    }
  },
  {
    id: 'M10.4',
    title: 'CG50 MAIN MENU opens, navigates and launches apps',
    modelOnly: 'fx-cg50',
    run: async (ctx) => {
      const checks = [];
      const tilesOf = (x) => x.qa('#cg-main-menu .cg-menu-tile');
      const keysOf = (x) => tilesOf(x).map((el) => el.getAttribute('data-menu-app'));
      const activeOf = (x) => x.dom('#cg-main-menu .cg-menu-tile.active')?.getAttribute('data-menu-app') || null;
      const hiddenOf = (x) => x.dom('#cg-main-menu').classList.contains('hidden');
      const railOf = (x, id) => x.dom(id).style.opacity;
      const PAGE1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C'];
      const PAGE2 = ['5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E', 'F', 'G'];

      const c = ctx.fresh();

      // MENU opens the overlay with 12 tiles and the first tile active.
      await c.keys(['MENU']);
      let st = c.state();
      let d = c.display();
      checks.push(checkEqual('MENU opens the main menu', true, st.menuOpen));
      checks.push(checkEqual('main menu overlay is visible', false, hiddenOf(c)));
      checks.push(checkEqual('display reports menu visible', false, d.mainMenuHidden));
      checks.push(checkEqual('12 app tiles shown', 12, tilesOf(c).length));
      checks.push(checkEqual('first page shows apps 1..C', PAGE1, keysOf(c)));
      checks.push(checkEqual('tile 1 is active initially', '1', activeOf(c)));
      checks.push(checkEqual('page-1 rail: up dimmed, down enabled', ['0.25', '1'], [railOf(c, '#cg-rail-up'), railOf(c, '#cg-rail-down')]));

      // D-pad moves the cursor: RIGHT +1, DOWN +4, LEFT −1, UP −4.
      await c.keys(['RIGHT']);
      checks.push(checkEqual('RIGHT moves cursor to 2', [1, '2'], [c.state().menuCursorIdx, activeOf(c)]));
      await c.keys(['DOWN']);
      checks.push(checkEqual('DOWN moves cursor to 6', [5, '6'], [c.state().menuCursorIdx, activeOf(c)]));
      await c.keys(['LEFT']);
      checks.push(checkEqual('LEFT moves cursor to 5', [4, '5'], [c.state().menuCursorIdx, activeOf(c)]));
      await c.keys(['UP']);
      checks.push(checkEqual('UP moves cursor back to 1', [0, '1'], [c.state().menuCursorIdx, activeOf(c)]));

      // Three DOWNs reach row 4 (index 12) and page 2 (apps 5..G).
      await c.keys(['DOWN', 'DOWN', 'DOWN']);
      checks.push(checkEqual('DOWN×3 reaches index 12', [12, 'D'], [c.state().menuCursorIdx, activeOf(c)]));
      checks.push(checkEqual('page 2 shows apps 5..G', PAGE2, keysOf(c)));
      checks.push(checkEqual('page-2 rail: up enabled, down dimmed', ['1', '0.25'], [railOf(c, '#cg-rail-up'), railOf(c, '#cg-rail-down')]));

      // EXE launches the selected app: go to index 1 (Statistics) and run it.
      await c.keys(['UP', 'UP', 'UP', 'RIGHT']); // 12 -> 8 -> 4 -> 0 -> 1
      checks.push(checkEqual('cursor back at index 1', [1, '2'], [c.state().menuCursorIdx, activeOf(c)]));
      await c.keys(['EXE']);
      st = c.state();
      d = c.display();
      checks.push(checkEqual('EXE launches Statistics', 'stat', st.activeAppId));
      checks.push(checkEqual('status bar shows Statistics', 'Statistics', d.appName));
      checks.push(checkEqual('menu closed after launch', false, st.menuOpen));
      checks.push(checkEqual('overlay hidden after launch', true, hiddenOf(c)));

      // MENU reopens from an app; clicking a tile launches Graph.
      await c.keys(['MENU']);
      checks.push(checkEqual('MENU reopens from Statistics', [true, false], [c.state().menuOpen, hiddenOf(c)]));
      await c.click('#cg-main-menu [data-menu-app="5"]');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('tile click launches Graph', 'graph', st.activeAppId));
      checks.push(checkEqual('status bar shows Graph', 'Graph', d.appName));
      checks.push(checkEqual('menu closed after tile click', false, st.menuOpen));
      checks.push(checkEqual('overlay hidden after tile click', true, hiddenOf(c)));

      // A numeric key while the menu is open launches the matching app (3 → eActivity).
      await c.keys(['MENU']);
      checks.push(checkEqual('MENU opens from Graph', true, c.state().menuOpen));
      await c.keys(['3']);
      st = c.state();
      d = c.display();
      checks.push(checkEqual('key 3 launches eActivity', 'cmplx', st.activeAppId));
      checks.push(checkEqual('status bar shows eActivity', 'eActivity', d.appName));
      checks.push(checkEqual('menu closed after key launch', false, st.menuOpen));

      // Rails and wheel navigate the 16-app grid (fresh instance so the cursor starts at 1).
      const c2 = ctx.fresh();
      await c2.keys(['MENU']);
      await c2.keys(['DOWN', 'DOWN', 'DOWN']); // 0 -> 4 -> 8 -> 12
      checks.push(checkEqual('DOWN×3 from index 0 reaches index 12 on page 2', [12, 'D'], [c2.state().menuCursorIdx, activeOf(c2)]));
      checks.push(checkEqual('index 12 shows page 2', PAGE2, keysOf(c2)));
      await c2.click('#cg-rail-up');
      checks.push(checkEqual('rail-up moves cursor up 4 (12→8)', [8, '9'], [c2.state().menuCursorIdx, activeOf(c2)]));
      checks.push(checkEqual('rail-up shows first page', PAGE1, keysOf(c2)));
      await c2.click('#cg-rail-down');
      checks.push(checkEqual('rail-down moves cursor down 4 (8→12)', [12, 'D'], [c2.state().menuCursorIdx, activeOf(c2)]));
      checks.push(checkEqual('rail-down shows second page', PAGE2, keysOf(c2)));
      await c2.click('#cg-menu-page-rail');
      checks.push(checkEqual('page rail click toggles 12→0', [0, '1'], [c2.state().menuCursorIdx, activeOf(c2)]));
      checks.push(checkEqual('page rail click (0) shows first page', PAGE1, keysOf(c2)));
      await c2.click('#cg-menu-page-rail');
      checks.push(checkEqual('page rail click toggles 0→12', [12, 'D'], [c2.state().menuCursorIdx, activeOf(c2)]));
      checks.push(checkEqual('page rail click (12) shows second page', PAGE2, keysOf(c2)));

      wheelOn(c2, '#cg-main-menu', -120); // 12 → 8, page 1
      checks.push(checkEqual('wheel up moves cursor 12→8', [8, '9'], [c2.state().menuCursorIdx, activeOf(c2)]));
      checks.push(checkEqual('wheel up shows first page', PAGE1, keysOf(c2)));
      wheelOn(c2, '#cg-main-menu', 120); // 8 → 12, page 2
      checks.push(checkEqual('wheel down moves cursor 8→12', [12, 'D'], [c2.state().menuCursorIdx, activeOf(c2)]));
      checks.push(checkEqual('wheel down shows second page', PAGE2, keysOf(c2)));
      wheelOn(c2, '#cg-main-menu', 120); // already 12: stays
      checks.push(checkEqual('wheel down at index 12 stays on 12', [12, 'D'], [c2.state().menuCursorIdx, activeOf(c2)]));
      wheelOn(c2, '#cg-main-menu', -120); // 12 → 8
      wheelOn(c2, '#cg-main-menu', -120); // 8 → 4
      checks.push(checkEqual('wheel up twice moves cursor to 4', [4, '5'], [c2.state().menuCursorIdx, activeOf(c2)]));
      wheelOn(c2, '#cg-main-menu', -120); // 4 → 0
      checks.push(checkEqual('wheel up from 4 moves cursor to 0', [0, '1'], [c2.state().menuCursorIdx, activeOf(c2)]));
      checks.push(checkEqual('wheel up at 0 keeps page 1', PAGE1, keysOf(c2)));
      wheelOn(c2, '#cg-main-menu', -120); // 0: stays
      checks.push(checkEqual('wheel up at index 0 does not move', [0, '1'], [c2.state().menuCursorIdx, activeOf(c2)]));
      return checks;
    }
  },
  {
    id: 'M10.5',
    title: '991EX MENU opens, navigates and launches apps',
    modelOnly: 'fx-991ex',
    run: async (ctx) => {
      const c = ctx.fresh();
      const checks = [];
      const keysOf = (x) => x.qa('.cw-menu-tile').map((el) => el.getAttribute('data-cw-menu-key'));
      const activeOf = (x) => x.dom('.cw-menu-tile.selected')?.getAttribute('data-cw-menu-key') || null;
      const titleOf = (x) => x.normText(x.dom('.cw-menu-status-title')?.textContent || '');
      const pageOf = (x) => {
        const m = /\[(\d)\/2\]/.exec(x.normText(x.dom('.cw-menu-status')?.textContent || ''));
        return m ? m[0] : null;
      };
      const btn = (x, act) => x.dom(`.cw-menu-page-btn[data-cw-page-act="${act}"]`);
      const PAGE1 = ['1', '2', '3', '4', '5', '6', '7', '8'];
      const PAGE2 = ['5', '6', '7', '8', '9', 'A', 'B', 'C'];

      await c.keys(['MENU']);
      let st = c.state();
      checks.push(checkEqual('MENU opens on 991EX', true, st.menuOpen));
      checks.push(checkEqual('8 menu tiles on page 1', PAGE1, keysOf(c)));
      checks.push(checkEqual('status title shows 1: Calculate', '1: Calculate', titleOf(c)));
      checks.push(checkEqual('page indicator shows [1/2]', '[1/2]', pageOf(c)));
      checks.push(checkEqual('tile 1 selected', '1', activeOf(c)));
      checks.push(checkEqual('page 1: up disabled, down enabled', [true, false], [btn(c, 'up').disabled, btn(c, 'down').disabled]));

      // RIGHT/DOWN cursor movement.
      await c.keys(['RIGHT']);
      checks.push(checkEqual('RIGHT → idx 1 (2: Complex)', [1, '2', '2: Complex'], [c.state().menuCursorIdx, activeOf(c), titleOf(c)]));
      await c.keys(['DOWN']);
      checks.push(checkEqual('DOWN → idx 5 (6: Statistics)', [5, '6', '6: Statistics'], [c.state().menuCursorIdx, activeOf(c), titleOf(c)]));
      await c.keys(['DOWN']);
      checks.push(checkEqual('DOWN again → idx 9, page 2', [9, 'A', 'A: Equation/Func'], [c.state().menuCursorIdx, activeOf(c), titleOf(c)]));
      checks.push(checkEqual('page 2 tiles are 5..C', PAGE2, keysOf(c)));
      checks.push(checkEqual('page indicator shows [2/2]', '[2/2]', pageOf(c)));
      checks.push(checkEqual('page 2: up enabled, down disabled', [false, true], [btn(c, 'up').disabled, btn(c, 'down').disabled]));

      // Page buttons move the cursor by 4 within bounds.
      await c.click('.cw-menu-page-btn[data-cw-page-act="up"]');
      checks.push(checkEqual('page up button → idx 5, page 1', [5, '6', '[1/2]'], [c.state().menuCursorIdx, activeOf(c), pageOf(c)]));
      checks.push(checkEqual('page up shows tiles 1..8', PAGE1, keysOf(c)));
      await c.click('.cw-menu-page-btn[data-cw-page-act="down"]');
      checks.push(checkEqual('page down button → idx 9, page 2', [9, 'A', '[2/2]'], [c.state().menuCursorIdx, activeOf(c), pageOf(c)]));
      checks.push(checkEqual('page down shows tiles 5..C', PAGE2, keysOf(c)));

      // LEFT wraps from index 0 to index 11 (page 2).
      await c.keys(['DOWN']); // 9 → 1
      checks.push(checkEqual('DOWN wraps 9→1', [1, '2'], [c.state().menuCursorIdx, activeOf(c)]));
      await c.keys(['LEFT']); // 1 → 0
      checks.push(checkEqual('LEFT → idx 0', [0, '1'], [c.state().menuCursorIdx, activeOf(c)]));
      await c.keys(['LEFT']); // 0 → 11
      checks.push(checkEqual('LEFT wraps 0→11 on page 2', [11, 'C', 'C: Ratio', '[2/2]'], [c.state().menuCursorIdx, activeOf(c), titleOf(c), pageOf(c)]));
      checks.push(checkEqual('wrap shows tiles 5..C', PAGE2, keysOf(c)));

      // Mouse wheel on the LCD body: −4 when cursor ≥ 4, +4 when cursor < 8, clamped.
      wheelOn(c, '#cw-lcd-body', -120); // 11 → 7, page 1
      checks.push(checkEqual('wheel up moves cursor 11→7 on page 1', [7, '8', '8: Spreadsheet', '[1/2]'], [c.state().menuCursorIdx, activeOf(c), titleOf(c), pageOf(c)]));
      checks.push(checkEqual('wheel up shows tiles 1..8', PAGE1, keysOf(c)));
      wheelOn(c, '#cw-lcd-body', 120); // 7 → 11, page 2
      checks.push(checkEqual('wheel down moves cursor 7→11 on page 2', [11, 'C', 'C: Ratio', '[2/2]'], [c.state().menuCursorIdx, activeOf(c), titleOf(c), pageOf(c)]));
      checks.push(checkEqual('wheel down shows tiles 5..C', PAGE2, keysOf(c)));
      wheelOn(c, '#cw-lcd-body', 120); // 11: ignored
      checks.push(checkEqual('wheel down at 11 does not move', [11, 'C'], [c.state().menuCursorIdx, activeOf(c)]));
      wheelOn(c, '#cw-lcd-body', -120); // 11 → 7
      wheelOn(c, '#cw-lcd-body', -120); // 7 → 3, page 1
      checks.push(checkEqual('wheel up twice moves cursor to 3 on page 1', [3, '4', '4: Matrix', '[1/2]'], [c.state().menuCursorIdx, activeOf(c), titleOf(c), pageOf(c)]));
      wheelOn(c, '#cw-lcd-body', -120); // 3: ignored
      checks.push(checkEqual('wheel up at 3 does not move', [3, '4'], [c.state().menuCursorIdx, activeOf(c)]));

      // EXE launches the selected app: move to idx 1 and run Complex.
      await c.keys(['LEFT', 'LEFT']); // 3 → 2 → 1
      checks.push(checkEqual('cursor at idx 1 before EXE', [1, '2', '2: Complex'], [c.state().menuCursorIdx, activeOf(c), titleOf(c)]));
      await c.keys(['EXE']);
      st = c.state();
      checks.push(checkEqual('EXE launches Complex', 'cplx', st.activeAppId));
      checks.push(checkEqual('Complex launch toast', 'ClassWiz Mode: Complex', st.toasts[st.toasts.length - 1]));
      checks.push(checkEqual('menu closed after EXE launch', false, st.menuOpen));
      checks.push(checkEqual('menu tiles gone after launch', 0, c.qa('.cw-menu-tile').length));

      // Clicking a tile launches that app: key 6 (Statistics).
      const toastsBefore = c.state().toasts.length;
      await c.keys(['MENU']);
      checks.push(checkEqual('MENU reopens from Complex', true, c.state().menuOpen));
      await c.click('.cw-menu-tile[data-cw-menu-key="6"]');
      st = c.state();
      checks.push(checkEqual('tile click launches Statistics', ['stat', 5], [st.activeAppId, st.menuCursorIdx]));
      checks.push(checkEqual('Statistics launch toast', 'ClassWiz Mode: Statistics', st.toasts[st.toasts.length - 1]));
      checks.push(checkEqual('one toast added by tile launch', toastsBefore + 1, st.toasts.length));
      checks.push(checkEqual('menu closed after tile click', false, st.menuOpen));

      // Pressing digit key 1 while MENU is open launches Calculate.
      await c.keys(['MENU']);
      checks.push(checkEqual('MENU reopens from Statistics', true, c.state().menuOpen));
      await c.keys(['1']);
      st = c.state();
      checks.push(checkEqual('digit 1 launches Calculate', 'runmat', st.activeAppId));
      checks.push(checkEqual('Calculate launch toast', 'ClassWiz Mode: Calculate', st.toasts[st.toasts.length - 1]));
      checks.push(checkEqual('menu closed after digit launch', false, st.menuOpen));

      // Calculate mode still computes normally after the menu launches.
      await c.keys(['2', '+', '3', 'EXE']);
      checks.push(checkEqual('Calculate still computes 2+3 = 5', '5', c.display().resultNorm));
      return checks;
    }
  },
  {
    id: 'M10.6',
    title: 'SET UP options take effect (angle, input/output, frac result, display)',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];

      if (model === 'fx-cg50') {
        const sk = () => c.display().softkeys;
        const row = (i) => `.cg-setup-row[data-setup-idx="${i}"]`;
        const activeRow = () => c.dom('.cg-setup-row.active')?.getAttribute('data-setup-idx') || null;
        const statusOf = (k) => c.display().status[k].text;

        // SHIFT+MENU opens the CG50 SET UP screen with all 19 rows.
        await c.keys(['SHIFT', 'MENU']);
        let st = c.state();
        let d = c.display();
        checks.push(checkEqual('SHIFT+MENU opens SET UP', true, st.setupOpen));
        checks.push(checkEqual('display reports SET UP open', true, d.setupOpen));
        checks.push(checkEqual('status bar title shows SET UP', 'SET UP', d.appName));
        checks.push(checkEqual('19 SET UP rows rendered', 19, c.qa('.cg-setup-row').length));
        checks.push(checkEqual('first row selected', '0', activeRow()));
        checks.push(checkEqual('row 0 offers Math / Line soft keys', ['Math', 'Line', '', '', '', ''], sk()));

        // Input/Output: F2 selects Line, F1 restores Math.
        await c.keys(['F2']);
        checks.push(checkEqual('F2 sets Input/Output to Line', 'Line', c.state().setupSettings.inputOutput));
        checks.push(checkEqual('status bar shows Line', 'Line', statusOf('io')));
        checks.push(check('row 0 shows Line', /Line/.test(c.normText(c.dom(row(0)).textContent)), 'Line', c.normText(c.dom(row(0)).textContent)));
        await c.keys(['F1']);
        checks.push(checkEqual('F1 restores Input/Output Math', 'Math', c.state().setupSettings.inputOutput));
        checks.push(checkEqual('status bar shows Math', 'Math', statusOf('io')));

        // Angle: move to row 6 and pick Rad; sin(90) must then use radians.
        await c.keys(['DOWN', 'DOWN', 'DOWN', 'DOWN', 'DOWN', 'DOWN']);
        checks.push(checkEqual('cursor on Angle row', '6', activeRow()));
        checks.push(checkEqual('Angle row offers Deg / Rad / Gra', ['Deg', 'Rad', 'Gra', '', '', ''], sk()));
        await c.keys(['F2']);
        checks.push(checkEqual('F2 sets Angle to Rad', 'Rad', c.state().setupAngle));
        checks.push(checkEqual('angle unit is Rad', 'Rad', c.state().angleUnit));
        checks.push(checkEqual('status bar shows Rad', 'Rad', statusOf('angle')));
        await c.keys(['EXIT']);
        checks.push(checkEqual('EXIT closes SET UP', false, c.state().setupOpen));
        checks.push(checkEqual('status bar title restored to Run-Matrix', 'Run-Matrix', c.display().appName));
        await c.keys(['sin', '9', '0', 'EXE']);
        d = c.display();
        checks.push(checkEqual('sin(90) in Rad = 0.8939966636', '0.8939966636', d.resultNorm));
        await c.keys(['SHIFT', 'MENU', 'F1', 'EXIT']);
        checks.push(checkEqual('F1 restores Deg', 'Deg', c.state().setupAngle));
        await c.keys(['sin', '9', '0', 'EXE']);
        checks.push(checkEqual('sin(90) in Deg = 1', '1', c.display().resultNorm));

        // Frac Result: row 2, F2 = ab/c, F1 = d/c.
        await c.keys(['SHIFT', 'MENU']);
        await c.click(row(2));
        checks.push(checkEqual('click selects Frac Result row', '2', activeRow()));
        checks.push(checkEqual('Frac Result row offers d/c / ab/c', ['d/c', 'ab/c', '', '', '', ''], sk()));
        await c.keys(['F2']);
        checks.push(checkEqual('F2 sets Fraction Result ab/c', 'ab/c', c.state().setupFracResult));
        checks.push(checkEqual('frac display mode is ab/c', 'ab/c', c.state().fracDisplayMode));
        checks.push(checkEqual('status bar shows ab/c', 'ab/c', statusOf('frac')));
        await c.keys(['EXIT']);
        await c.keys([...fracInput('1', '4'), '+', ...mixedInput('2', '3', '8'), 'EXE']);
        d = c.display();
        checks.push(checkEqual('1/4 + 2 3/8 in ab/c = 2 5/8', '2 5/8', dmath(d.resultMath)));
        await c.keys(['SHIFT', 'MENU', 'F1', 'EXIT']);
        checks.push(checkEqual('F1 restores d/c', 'd/c', c.state().fracDisplayMode));
        await c.keys([...fracInput('1', '4'), '+', ...mixedInput('2', '3', '8'), 'EXE']);
        d = c.display();
        checks.push(checkEqual('1/4 + 2 3/8 in d/c = 21/8', '21/8', dmath(d.resultMath)));

        // Display: row 12. Fix2, Sci3 and Eng format numeric results; Norm1 restores fractions.
        await c.keys(['SHIFT', 'MENU']);
        await c.click(row(12));
        checks.push(checkEqual('click selects Display row', '12', activeRow()));
        checks.push(checkEqual('Display row offers Fix / Sci / Norm / Eng', ['Fix', 'Sci', 'Norm', 'Eng', '', ''], sk()));
        await c.keys(['F1']);
        checks.push(checkEqual('F1 selects Fix2', 'Fix2', c.state().setupSettings.display));
        checks.push(checkEqual('status bar shows Fix2', 'Fix2', statusOf('disp')));
        checks.push(check('Display row shows Fix2', /Fix2/.test(c.normText(c.dom(row(12)).textContent)), 'Fix2', c.normText(c.dom(row(12)).textContent)));
        await c.keys(['EXIT']);
        await c.keys(['1', '÷', '6', 'EXE']);
        d = c.display();
        checks.push(checkEqual('1÷6 in Fix2 = 0.17 (value)', '0.17', d.resultNorm));
        checks.push(checkEqual('1÷6 in Fix2 shown as 0.17', '0.17', d.resultMath));

        await c.keys(['SHIFT', 'MENU', 'F2', 'EXIT']);
        checks.push(checkEqual('F2 selects Sci3', 'Sci3', c.state().setupSettings.display));
        await c.keys(['1', '÷', '6', 'EXE']);
        d = c.display();
        checks.push(checkEqual('1÷6 in Sci3 = 1.67×10^-1 (value)', '1.67×10-1', d.resultNorm));
        checks.push(checkEqual('1÷6 in Sci3 shown as 1.67×10^-1', '1.67×10^(−1)', d.resultMath));

        await c.keys(['SHIFT', 'MENU', 'F4', 'EXIT']);
        checks.push(checkEqual('F4 selects Eng', 'Eng', c.state().setupSettings.display));
        await c.keys(['1', '÷', '6', 'EXE']);
        d = c.display();
        checks.push(checkEqual('1÷6 in Eng = 166.67×10^-3 (value)', '166.67×10-3', d.resultNorm));
        checks.push(checkEqual('1÷6 in Eng shown as 166.67×10^-3', '166.67×10^(−3)', d.resultMath));

        await c.keys(['SHIFT', 'MENU', 'F3', 'EXIT']);
        checks.push(checkEqual('F3 restores Norm1', 'Norm1', c.state().setupSettings.display));
        await c.keys(['1', '÷', '6', 'EXE']);
        d = c.display();
        checks.push(checkEqual('1÷6 in Norm1 shows the fraction again', '1/6', dmath(d.resultMath)));

        // Other keys are swallowed while SET UP is open.
        await c.keys(['SHIFT', 'MENU']);
        const beforeKeys = { input: c.state().input, hist: c.state().historyLength };
        await c.keys(['5', '6', '+', '×']);
        checks.push(checkEqual('digits/operators do not reach the console while SET UP is open', '', c.state().input));
        checks.push(checkEqual('history unchanged while SET UP is open', beforeKeys.hist, c.state().historyLength));
        await c.keys(['EXIT']);
        return checks;
      }

      // fx-991ex
      const setupRows = () => c.qa('.cw-setup-row');
      const setupVal = (idx) => c.normText(c.dom(`.cw-setup-row[data-cw-setup-idx="${idx}"] span:last-child`)?.textContent || '');
      const setupActive = () => c.dom('.cw-setup-row.selected')?.getAttribute('data-cw-setup-idx') || null;
      const ind = () => c.display().indicators;

      // SHIFT+MENU opens the 991EX SET UP screen with 5 rows.
      await c.keys(['SHIFT', 'MENU']);
      let st = c.state();
      let d = c.display();
      checks.push(checkEqual('SHIFT+MENU opens SET UP', true, st.setupOpen));
      checks.push(checkEqual('5 SET UP rows rendered', 5, setupRows().length));
      checks.push(checkEqual('row 0 selected initially', '0', setupActive()));
      checks.push(checkEqual('initial row values', ['Math', 'Deg', 'Norm1', 'd/c', 'Real'],
        [setupVal(0), setupVal(1), setupVal(2), setupVal(3), setupVal(4)]));
      checks.push(checkEqual('Math indicator on in default Math input mode', true, ind().Math));
      checks.push(checkEqual('FIX/SCI indicators off by default', [false, false], [ind().FIX, ind().SCI]));

      // Input/Output: key 1 toggles Math ↔ Line (and the Math indicator follows).
      await c.keys(['1']);
      checks.push(checkEqual('key 1 sets Input/Output to Line', 'Line', c.state().setupSettings.inputOutput));
      checks.push(checkEqual('SET UP row 1 shows Line', 'Line', setupVal(0)));
      checks.push(checkEqual('Math indicator turns off in Line mode', false, ind().Math));
      checks.push(checkEqual('key 1 does not type into the input while SET UP is open', '', c.state().input));
      await c.keys(['1']);
      checks.push(checkEqual('key 1 toggles back to Math', 'Math', c.state().setupSettings.inputOutput));
      checks.push(checkEqual('Math indicator returns in Math mode', true, ind().Math));

      // Angle Unit: key 2 cycles Deg → Rad → Gra → Deg.
      await c.keys(['2']);
      checks.push(checkEqual('key 2 sets Angle Unit to Rad', 'Rad', c.state().setupAngle));
      checks.push(checkEqual('angle unit is Rad', 'Rad', c.state().angleUnit));
      checks.push(checkEqual('SET UP row 2 shows Rad', 'Rad', setupVal(1)));
      checks.push(checkEqual('angle indicator shows R', 'R', c.display().angleIndicator));
      checks.push(checkEqual('top angle button shows Rad', 'Rad', c.display().topAngleButton));
      await c.keys(['2']);
      checks.push(checkEqual('key 2 again sets Gra', 'Gra', c.state().setupAngle));
      checks.push(checkEqual('angle indicator shows G', 'G', c.display().angleIndicator));
      await c.keys(['2']);
      checks.push(checkEqual('key 2 cycles back to Deg', 'Deg', c.state().setupAngle));
      checks.push(checkEqual('angle indicator shows D', 'D', c.display().angleIndicator));

      // Radian evaluation after picking Rad and closing SET UP.
      await c.keys(['2', 'AC']);
      checks.push(checkEqual('AC closes SET UP', false, c.state().setupOpen));
      checks.push(checkEqual('AC leaves the input line empty', '', c.state().input));
      await c.keys(['sin', '9', '0', 'EXE']);
      checks.push(checkEqual('sin(90) in Rad = 0.8939966636', '0.8939966636', c.display().resultNorm));

      // D-pad moves through the 5 rows and clamps at both ends.
      await c.keys(['SHIFT', 'MENU']);
      checks.push(checkEqual('cursor remembered on row 1 (Angle)', '1', setupActive()));
      await c.keys(['DOWN', 'DOWN', 'DOWN', 'DOWN', 'DOWN', 'DOWN', 'DOWN']);
      checks.push(checkEqual('DOWN clamps at row 4', '4', setupActive()));
      checks.push(checkEqual('cursor index clamped to 4', 4, c.state().setupCursorIdx));
      await c.keys(['UP', 'UP', 'UP', 'UP', 'UP', 'UP']);
      checks.push(checkEqual('UP clamps at row 0', '0', setupActive()));
      checks.push(checkEqual('cursor index clamped to 0', 0, c.state().setupCursorIdx));
      await c.keys(['2', '2']);
      checks.push(checkEqual('angle back to Deg', 'Deg', c.state().setupAngle));
      await c.keys(['AC']);

      // Number Format: row 3 cycles Norm1 → Fix2 → Sci3 → Eng → Norm1.
      await c.keys(['SHIFT', 'MENU']);
      await c.click('.cw-setup-row[data-cw-setup-idx="2"]');
      checks.push(checkEqual('click selects Number Format row', '2', setupActive()));
      checks.push(checkEqual('click cycles Number Format to Fix2', 'Fix2', c.state().setupSettings.display));
      checks.push(checkEqual('SET UP row 3 shows Fix2', 'Fix2', setupVal(2)));
      checks.push(checkEqual('FIX indicator turns on', [true, false], [ind().FIX, ind().SCI]));
      await c.keys(['AC']);
      await c.keys(['1', '÷', '6', 'EXE']);
      d = c.display();
      checks.push(checkEqual('1÷6 in Fix2 = 0.17 (value)', '0.17', d.resultNorm));
      checks.push(checkEqual('1÷6 in Fix2 shown as 0.17', '0.17', d.resultMath));

      await c.keys(['SHIFT', 'MENU']);
      checks.push(checkEqual('SET UP reopens with cursor still on row 2', '2', setupActive()));
      await c.click('.cw-setup-row[data-cw-setup-idx="2"]');
      checks.push(checkEqual('second click cycles to Sci3', 'Sci3', c.state().setupSettings.display));
      checks.push(checkEqual('SET UP row 3 shows Sci3', 'Sci3', setupVal(2)));
      checks.push(checkEqual('SCI indicator turns on, FIX off', [false, true], [ind().FIX, ind().SCI]));
      await c.keys(['AC']);
      await c.keys(['1', '÷', '6', 'EXE']);
      d = c.display();
      checks.push(checkEqual('1÷6 in Sci3 = 1.67×10^-1 (value)', '1.67×10-1', d.resultNorm));
      checks.push(checkEqual('1÷6 in Sci3 shown as 1.67×10^-1', '1.67×10^(−1)', d.resultMath));

      await c.keys(['SHIFT', 'MENU']);
      await c.keys(['3']);
      checks.push(checkEqual('key 3 cycles Sci3 → Eng', 'Eng', c.state().setupSettings.display));
      checks.push(checkEqual('SET UP row 3 shows Eng', 'Eng', setupVal(2)));
      checks.push(checkEqual('neither FIX nor SCI is on in Eng', [false, false], [ind().FIX, ind().SCI]));
      await c.keys(['AC']);
      await c.keys(['1', '÷', '6', 'EXE']);
      d = c.display();
      checks.push(checkEqual('1÷6 in Eng = 166.67×10^-3 (value)', '166.67×10-3', d.resultNorm));
      checks.push(checkEqual('1÷6 in Eng shown as 166.67×10^-3', '166.67×10^(−3)', d.resultMath));

      await c.keys(['SHIFT', 'MENU']);
      await c.click('.cw-setup-row[data-cw-setup-idx="2"]');
      checks.push(checkEqual('Eng cycles back to Norm1', 'Norm1', c.state().setupSettings.display));
      checks.push(checkEqual('FIX/SCI indicators off in Norm1', [false, false], [ind().FIX, ind().SCI]));
      await c.keys(['AC']);
      await c.keys(['1', '÷', '6', 'EXE']);
      d = c.display();
      checks.push(checkEqual('1÷6 in Norm1 shows the fraction again', '1/6', dmath(d.resultMath)));

      // Fraction Result: row 4 toggles d/c ↔ ab/c and changes mixed display.
      await c.keys(['SHIFT', 'MENU']);
      await c.keys(['4']);
      checks.push(checkEqual('key 4 sets Fraction Result to ab/c', 'ab/c', c.state().setupFracResult));
      checks.push(checkEqual('frac display mode follows to ab/c', 'ab/c', c.state().fracDisplayMode));
      checks.push(checkEqual('SET UP row 4 shows ab/c', 'ab/c', setupVal(3)));
      await c.keys(['AC']);
      await c.keys([...fracInput('1', '4'), '+', ...mixedInput('2', '3', '8'), 'EXE']);
      d = c.display();
      checks.push(checkEqual('1/4 + 2 3/8 in ab/c = 2 5/8', '2 5/8', dmath(d.resultMath)));
      checks.push(checkEqual('value of 1/4 + 2 3/8 is 2.625', '2.625', String(c.state().lastEntry.val)));

      await c.keys(['SHIFT', 'MENU']);
      await c.keys(['4']);
      checks.push(checkEqual('key 4 toggles Fraction Result back to d/c', 'd/c', c.state().setupFracResult));
      checks.push(checkEqual('frac display mode follows to d/c', 'd/c', c.state().fracDisplayMode));
      await c.keys(['AC']);
      d = c.display();
      checks.push(checkEqual('displayed fraction updates to improper 21/8', '21/8', dmath(d.resultMath)));

      // Complex row 5 still toggles Real ↔ a+bi.
      await c.keys(['SHIFT', 'MENU']);
      await c.keys(['5']);
      checks.push(checkEqual('key 5 sets Complex to a+bi', 'a+bi', c.state().setupSettings.complexMode));
      checks.push(checkEqual('SET UP row 5 shows a+bi', 'a+bi', setupVal(4)));
      await c.keys(['5']);
      checks.push(checkEqual('key 5 toggles Complex back to Real', 'Real', c.state().setupSettings.complexMode));
      await c.keys(['AC']);

      // Other keys are swallowed while SET UP is open.
      const histBefore = c.state().historyLength;
      await c.keys(['SHIFT', 'MENU']);
      await c.keys(['6', '+', 'EXE', 'CALC', 'OPTN', 'act:frac']);
      st = c.state();
      checks.push(checkEqual('non-setup keys leave SET UP open', true, st.setupOpen));
      checks.push(checkEqual('non-setup keys do not enter input', '', st.input));
      checks.push(checkEqual('non-setup keys do not add history', histBefore, st.historyLength));
      await c.keys(['AC']);
      checks.push(checkEqual('AC closes SET UP', false, c.state().setupOpen));
      d = c.display();
      checks.push(checkEqual('previous result still shown after closing SET UP', '21/8', dmath(d.resultMath)));
      return checks;
    }
  },
  {
    id: 'M10.7',
    title: 'Stamp places rendered expression and result on board',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const label = model === 'fx-991ex' ? 'fx-991EX' : 'fx-CG50';
      const RAW_STAMP_RE = /\\mixed|\\logbase|\\int\{|\\deriv\{|\\sum\{|sqrt\(|\^\(|_\d+\/|[÷×−]/;
      const clickStamp = async () => {
        const before = c.state().stamped.length;
        await c.top('stamp');
        await c.wait(25);
        const st = c.state();
        return {
          count: st.stamped.length - before,
          last: st.stamped[st.stamped.length - 1] || null,
          toast: st.toasts[st.toasts.length - 1] || '',
          st
        };
      };
      const stampCheck = async (name, expectedTex) => {
        const before = c.state().stamped.length;
        const r = await clickStamp();
        checks.push(checkEqual(`${name}: one item added to the board`, 1, r.count));
        checks.push(checkEqual(`${name}: stamped LaTeX`, expectedTex, r.last));
        checks.push(checkEqual(`${name}: success toast names ${label}`, `Stamped ${label} Calculation onto Board!`, r.toast));
        checks.push(checkEqual(`${name}: stamped items only grow by one`, before + 1, r.st.stamped.length));
        return r;
      };

      // Stamp button lives in the calculator top bar.
      checks.push(checkEqual('Stamp button is visible', true, c.visible('[data-top-act="stamp"]')));
      checks.push(check('Stamp button is labelled Stamp', /Stamp/.test(c.normText(c.dom('[data-top-act="stamp"]').textContent)), 'Stamp', c.normText(c.dom('[data-top-act="stamp"]').textContent)));

      // Seeded history entry is displayed as a decimal, so it stamps as a decimal.
      checks.push(checkEqual('seeded entry displays 2.625', '2.625', c.display().resultNorm));
      await stampCheck('seeded decimal entry', '\\frac{1}{4} + 2\\frac{3}{8} = 2.625');

      // Simple decimal result.
      await c.keys(['2', '+', '3', 'EXE']);
      checks.push(checkEqual('2+3 displays 5', '5', c.display().resultNorm));
      const histBefore = c.state().historyLength;
      const r23 = await stampCheck('2+3', '2+3 = 5');
      checks.push(checkEqual('stamping leaves calculator history unchanged', histBefore, r23.st.historyLength));
      checks.push(checkEqual('stamping leaves the input line empty', '', r23.st.input));
      checks.push(checkEqual('stamping leaves the displayed result unchanged', '5', c.display().resultNorm));

      // Fraction result rendered from a division expression.
      await c.keys(['1', '÷', '6', 'EXE']);
      checks.push(checkEqual('1÷6 displays 1/6', '1/6', dmath(c.display().resultMath)));
      await stampCheck('1÷6 fraction', '1 \\div 6 = \\frac{1}{6}');

      // After S⇔D the LCD shows the decimal; the stamp must show that same decimal.
      await c.press('act:toggle-sd');
      checks.push(checkEqual('S⇔D shows 0.1666666667', '0.1666666667', c.display().resultNorm));
      await stampCheck('1÷6 after S⇔D decimal', '1 \\div 6 = 0.1666666667');
      await c.press('act:toggle-sd');
      checks.push(checkEqual('S⇔D back shows 1/6', '1/6', dmath(c.display().resultMath)));
      await stampCheck('1÷6 after S⇔D back to fraction', '1 \\div 6 = \\frac{1}{6}');

      // Mixed-number input and d/c vs ab/c fraction result display.
      await c.keys([...fracInput('1', '4'), '+', ...mixedInput('2', '3', '8'), 'EXE']);
      checks.push(checkEqual('1/4 + 2 3/8 displays 21/8 (d/c)', '21/8', dmath(c.display().resultMath)));
      await stampCheck('1/4 + 2 3/8 (d/c)', '\\frac{1}{4}+2\\frac{3}{8} = \\frac{21}{8}');

      if (model === 'fx-cg50') {
        await c.keys(['SHIFT', 'MENU']);
        await c.click('.cg-setup-row[data-setup-idx="2"]');
        await c.keys(['F2', 'EXIT']);
      } else {
        await c.keys(['SHIFT', 'MENU', '4', 'AC']);
      }
      checks.push(checkEqual('frac display mode is ab/c', 'ab/c', c.state().fracDisplayMode));
      checks.push(checkEqual('1/4 + 2 3/8 now displays 2 5/8 (ab/c)', '2 5/8', dmath(c.display().resultMath)));
      await stampCheck('1/4 + 2 3/8 (ab/c mixed)', '\\frac{1}{4}+2\\frac{3}{8} = 2\\frac{5}{8}');

      if (model === 'fx-cg50') {
        await c.keys(['SHIFT', 'MENU']);
        await c.keys(['F1', 'EXIT']);
      } else {
        await c.keys(['SHIFT', 'MENU', '4', 'AC']);
      }
      checks.push(checkEqual('frac display mode restored to d/c', 'd/c', c.state().fracDisplayMode));
      checks.push(checkEqual('displayed fraction returns to 21/8', '21/8', dmath(c.display().resultMath)));
      await stampCheck('1/4 + 2 3/8 restored d/c', '\\frac{1}{4}+2\\frac{3}{8} = \\frac{21}{8}');

      // Number Format Fix2 → Sci3 → Eng → Norm1 drives the stamped result format.
      if (model === 'fx-cg50') {
        await c.keys(['SHIFT', 'MENU']);
        await c.click('.cg-setup-row[data-setup-idx="12"]');
        await c.keys(['F1', 'EXIT']);
      } else {
        await c.keys(['SHIFT', 'MENU', '3', 'AC']);
      }
      checks.push(checkEqual('Number Format set to Fix2', 'Fix2', c.state().setupSettings.display));
      await c.keys(['1', '÷', '6', 'EXE']);
      checks.push(checkEqual('1÷6 displays 0.17 in Fix2', '0.17', dmath(c.display().resultMath)));
      await stampCheck('1÷6 in Fix2', '1 \\div 6 = 0.17');

      if (model === 'fx-cg50') {
        await c.keys(['SHIFT', 'MENU', 'F2', 'EXIT']);
      } else {
        await c.keys(['SHIFT', 'MENU', '3', 'AC']);
      }
      checks.push(checkEqual('Number Format set to Sci3', 'Sci3', c.state().setupSettings.display));
      await c.keys(['1', '÷', '6', 'EXE']);
      checks.push(checkEqual('1÷6 displays 1.67×10^(−1) in Sci3', '1.67×10^(−1)', c.display().resultMath));
      await stampCheck('1÷6 in Sci3', '1 \\div 6 = 1.67\\times 10^{-1}');

      if (model === 'fx-cg50') {
        await c.keys(['SHIFT', 'MENU', 'F4', 'EXIT']);
      } else {
        await c.keys(['SHIFT', 'MENU', '3', 'AC']);
      }
      checks.push(checkEqual('Number Format set to Eng', 'Eng', c.state().setupSettings.display));
      await c.keys(['1', '÷', '6', 'EXE']);
      checks.push(checkEqual('1÷6 displays 166.67×10^(−3) in Eng', '166.67×10^(−3)', c.display().resultMath));
      await stampCheck('1÷6 in Eng', '1 \\div 6 = 166.67\\times 10^{-3}');

      if (model === 'fx-cg50') {
        await c.keys(['SHIFT', 'MENU', 'F3', 'EXIT']);
      } else {
        await c.keys(['SHIFT', 'MENU', '3', 'AC']);
      }
      checks.push(checkEqual('Number Format restored to Norm1', 'Norm1', c.state().setupSettings.display));
      await c.keys(['1', '÷', '6', 'EXE']);
      checks.push(checkEqual('1÷6 shows the fraction again in Norm1', '1/6', dmath(c.display().resultMath)));
      await stampCheck('1÷6 back in Norm1', '1 \\div 6 = \\frac{1}{6}');

      // Expression rendering: radicals, exponents, scientific notation, π, trig, templates.
      await c.keys([...sqrtKeys(model), '8', 'EXE']);
      checks.push(checkEqual('√8 displays 2√2', '2√2', dmath(c.display().resultMath)));
      await stampCheck('√8', '\\sqrt{8} = 2\\sqrt{2}');

      await c.keys(['2', 'act:ins:^', '3', 'EXE']);
      checks.push(checkEqual('2^3 displays 8', '8', c.display().resultNorm));
      await stampCheck('2^3', '2^{3} = 8');

      await c.keys(['1', '•', '5', '×10x', '3', '×', '2', 'EXE']);
      checks.push(checkEqual('1.5×10³×2 displays 3000', '3000', c.display().resultNorm));
      await stampCheck('1.5×10³×2', '1.5 \\times 10^{3} \\times 2 = 3000');

      await c.keys(['2', ...PI_KEYS, 'EXE']);
      checks.push(checkEqual('2π displays 2π', '2π', dmath(c.display().resultMath)));
      await stampCheck('2π', '2\\pi = 2\\pi');

      await c.keys(['sin', '3', '0', 'EXE']);
      checks.push(checkEqual('sin(30) displays 1/2', '1/2', dmath(c.display().resultMath)));
      await stampCheck('sin(30)', '\\sin(30) = \\frac{1}{2}');

      await c.keys([...logBaseKeys(model), 'EXE']);
      checks.push(checkEqual('log₂(8) displays 3', '3', c.display().resultNorm));
      await stampCheck('log₂(8)', '\\log_{2}\\left(8\\right) = 3');

      // Error results must never be stamped as if they were numbers.
      await c.keys(['1', '÷', '0', 'EXE']);
      checks.push(checkEqual('1÷0 displays Math ERROR', 'Math ERROR', c.display().resultNorm));
      const beforeErr = c.state().stamped.length;
      const rErr = await clickStamp();
      checks.push(checkEqual('stamping an error adds nothing to the board', 0, rErr.count));
      checks.push(checkEqual('error stamp leaves board items unchanged', beforeErr, rErr.st.stamped.length));
      checks.push(checkEqual('error stamp toast explains refusal', 'Cannot stamp an error result', rErr.toast));

      // CG50 alternative on-screen path: SHIFT + 7 (CAPTURE).
      if (model === 'fx-cg50') {
        await c.keys(['2', '+', '3', 'EXE']);
        const beforeShift = c.state().stamped.length;
        await c.keys(['SHIFT', '7']);
        await c.wait(25);
        const stShift = c.state();
        checks.push(checkEqual('CG50 SHIFT+7 stamps one calculation', beforeShift + 1, stShift.stamped.length));
        checks.push(checkEqual('CG50 SHIFT+7 stamps the same LaTeX', '2+3 = 5', stShift.stamped[stShift.stamped.length - 1]));
        checks.push(checkEqual('CG50 SHIFT+7 shows the fx-CG50 toast', 'Stamped fx-CG50 Calculation onto Board!', stShift.toasts[stShift.toasts.length - 1]));
      }

      // Overall sanity: nothing stamped this run should contain raw Casio syntax.
      const allStamped = c.state().stamped;
      const rawOnes = allStamped.filter((t) => RAW_STAMP_RE.test(t));
      checks.push(checkEqual('no stamped LaTeX contains raw Casio syntax or unicode operators', [], rawOnes));
      checks.push(check('stamped board items were produced', allStamped.length >= 18, true, allStamped.length));
      return checks;
    }
  },
  {
    id: 'M10.8',
    title: 'Close and reopen calculator',
    run: async (ctx, model) => {
      const checks = [];
      const other = model === 'fx-991ex' ? 'fx-cg50' : 'fx-991ex';
      const varAKey = model === 'fx-991ex' ? '(−)' : 'X,θ,T';
      const ansKeys = model === 'fx-991ex' ? ['Ans'] : ['SHIFT', '(−)'];
      const historyAfterSetup = model === 'fx-991ex' ? 3 : 5;
      const mRecallKeys = model === 'fx-991ex' ? ['ALPHA', 'M+', 'EXE'] : ['ALPHA', '7', '+', '1', 'EXE'];
      const mRecallValue = model === 'fx-991ex' ? '6' : '7';

      // The harness has no app shell, so provide the real #top-bar target that
      // the calculator injects its toolbar "Calculator" button into.
      document.body.insertAdjacentHTML('afterbegin', '<div id="top-bar"><div class="top-bar-right"></div></div>');
      try {
        const c = ctx.fresh();
        const toolbarBtn = () => document.getElementById('btn-top-sci-calc');
        const toolbarClick = async () => { toolbarBtn().click(); await c.wait(20); };
        const altK = async () => {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', altKey: true, bubbles: true, cancelable: true }));
          await c.wait(20);
        };
        const hidden = () => c.calc.winEl.classList.contains('hidden');
        const winCount = () => document.querySelectorAll('#omni-sci-calc-window').length;
        const expectOpen = (name) => {
          const st = c.state();
          checks.push(checkEqual(`${name}: state visible`, true, st.visible));
          checks.push(checkEqual(`${name}: window not hidden`, false, hidden()));
          checks.push(checkEqual(`${name}: toolbar button active`, true, toolbarBtn().classList.contains('active')));
          checks.push(checkEqual(`${name}: one calculator window in DOM`, 1, winCount()));
        };
        const expectClosed = (name) => {
          const st = c.state();
          checks.push(checkEqual(`${name}: state hidden`, false, st.visible));
          checks.push(checkEqual(`${name}: window has hidden class`, true, hidden()));
          checks.push(checkEqual(`${name}: toolbar button inactive`, false, toolbarBtn().classList.contains('active')));
          checks.push(checkEqual(`${name}: close button not visible`, false, c.visible('[data-top-act="close"]')));
          checks.push(checkEqual(`${name}: window still mounted once`, 1, winCount()));
        };

        checks.push(checkEqual('toolbar Calculator button injected', true, Boolean(toolbarBtn())));
        checks.push(check('toolbar button labelled Calculator', /Calculator/.test(c.normText(toolbarBtn()?.textContent)), 'Calculator', c.normText(toolbarBtn()?.textContent)));

        // Build state to preserve: A=7, Ans=5, M=6, last result 5, plus history.
        await c.keys(['7', 'STO', varAKey]);
        await c.keys(['2', '+', '3', 'EXE']);
        if (model === 'fx-991ex') {
          await c.keys(['6', 'M+']);
        } else {
          await c.keys(['6', 'STO', 'ALPHA', '7']);
          await c.keys(['2', '+', '3', 'EXE']);
        }
        let st = c.state();
        let d = c.display();
        checks.push(checkEqual('setup: A stored 7', 7, st.vars?.A));
        checks.push(checkEqual('setup: M stored 6', 6, st.vars?.M));
        checks.push(checkEqual('setup: Ans is 5', 5, st.ansValue));
        checks.push(checkEqual('setup: last result displays 5', '5', d.resultNorm));
        checks.push(checkEqual('setup: history entries', historyAfterSetup, st.historyLength));
        checks.push(checkEqual('setup: last history entry is 2+3', '2+3', st.lastEntry?.expr));
        if (model === 'fx-991ex') {
          checks.push(checkEqual('setup: M indicator on', true, Boolean(d.indicators.M)));
        } else {
          checks.push(checkEqual('setup: M status shown', false, Boolean(d.status?.mem?.hidden)));
          checks.push(checkEqual('setup: M status label', 'M', d.status?.mem?.text));
        }

        // Close with X, verify hidden, reopen with toolbar button.
        await c.top('close');
        await c.wait(20);
        expectClosed('X close');
        // PC keyboard input while closed must not reach the hidden calculator.
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '9', bubbles: true, cancelable: true }));
        await c.wait(10);
        checks.push(checkEqual('typing 9 while closed leaves input empty', '', c.state().input));
        checks.push(checkEqual('typing 9 while closed leaves result 5', '5', c.display().resultNorm));

        await toolbarClick();
        expectOpen('X + toolbar reopen');
        st = c.state();
        d = c.display();
        checks.push(checkEqual('X + toolbar reopen: model is unchanged', model, st.model));
        checks.push(checkEqual('X + toolbar reopen: 50 keys remain', 50, c.keyButtons().length));
        checks.push(checkEqual('X + toolbar reopen: result 5 restored', '5', d.resultNorm));
        checks.push(checkEqual('X + toolbar reopen: input is empty', '', st.input));
        checks.push(checkEqual('X + toolbar reopen: history preserved', historyAfterSetup, st.historyLength));
        checks.push(checkEqual('X + toolbar reopen: last entry preserved', '2+3', st.lastEntry?.expr));
        checks.push(checkEqual('X + toolbar reopen: Ans preserved', 5, st.ansValue));
        checks.push(checkEqual('X + toolbar reopen: A preserved', 7, st.vars?.A));
        checks.push(checkEqual('X + toolbar reopen: M preserved', 6, st.vars?.M));
        if (model === 'fx-991ex') {
          checks.push(checkEqual('X + toolbar reopen: M indicator still on', true, Boolean(d.indicators.M)));
        } else {
          checks.push(checkEqual('X + toolbar reopen: M status still shown', false, Boolean(d.status?.mem?.hidden)));
        }

        // Preserved Ans and memories are actually usable after reopening.
        await c.keys([...ansKeys, '×', '2', 'EXE']);
        checks.push(checkEqual('Ans×2 = 10 after reopen', '10', c.display().resultNorm));
        await c.keys(['ALPHA', varAKey, '+', '1', 'EXE']);
        checks.push(checkEqual('A+1 = 8 after reopen', '8', c.display().resultNorm));
        await c.keys(mRecallKeys);
        d = c.display();
        st = c.state();
        checks.push(checkEqual(`M recall gives ${mRecallValue} after reopen`, mRecallValue, d.resultNorm));
        const histAfterUse = historyAfterSetup + 3;
        checks.push(checkEqual('three calculations appended after reopen', histAfterUse, st.historyLength));
        const lastVal = Number(mRecallValue);
        checks.push(checkEqual('Ans holds recalled value', lastVal, st.ansValue));

        // Close with X, reopen with Alt+K.
        await c.top('close');
        await c.wait(20);
        expectClosed('X close (before Alt+K reopen)');
        await altK();
        expectOpen('Alt+K reopen');
        st = c.state();
        d = c.display();
        checks.push(checkEqual('Alt+K reopen: model unchanged', model, st.model));
        checks.push(checkEqual('Alt+K reopen: result restored', mRecallValue, d.resultNorm));
        checks.push(checkEqual('Alt+K reopen: history preserved', histAfterUse, st.historyLength));
        checks.push(checkEqual('Alt+K reopen: Ans preserved', lastVal, st.ansValue));
        checks.push(checkEqual('Alt+K reopen: A preserved', 7, st.vars?.A));
        checks.push(checkEqual('Alt+K reopen: M preserved', 6, st.vars?.M));
        checks.push(checkEqual('Alt+K reopen: 50 keys remain', 50, c.keyButtons().length));

        // Close with Alt+K, reopen with toolbar button.
        await altK();
        expectClosed('Alt+K close');
        await toolbarClick();
        expectOpen('Alt+K + toolbar reopen');
        st = c.state();
        d = c.display();
        checks.push(checkEqual('Alt+K + toolbar reopen: result restored', mRecallValue, d.resultNorm));
        checks.push(checkEqual('Alt+K + toolbar reopen: history preserved', histAfterUse, st.historyLength));
        checks.push(checkEqual('Alt+K + toolbar reopen: A preserved', 7, st.vars?.A));
        checks.push(checkEqual('Alt+K + toolbar reopen: M preserved', 6, st.vars?.M));

        // Toolbar button itself toggles closed and open.
        await toolbarClick();
        expectClosed('toolbar close');
        await toolbarClick();
        expectOpen('toolbar reopen');
        checks.push(checkEqual('toolbar reopen: result restored', mRecallValue, c.display().resultNorm));
        checks.push(checkEqual('toolbar reopen: history preserved', histAfterUse, c.state().historyLength));

        // Last model returns after switching model, closing and reopening.
        await c.click(`[data-switch-model="${other}"]`);
        st = c.state();
        checks.push(checkEqual(`switched to ${other} before close`, other, st.model));
        checks.push(checkEqual(`switch to ${other}: history preserved`, histAfterUse, st.historyLength));
        checks.push(checkEqual(`switch to ${other}: Ans preserved`, lastVal, st.ansValue));
        checks.push(checkEqual(`switch to ${other}: memory preserved`, 6, st.vars?.M));
        await c.top('close');
        await c.wait(20);
        expectClosed(`X close on ${other}`);
        await toolbarClick();
        expectOpen(`reopen ${other}`);
        st = c.state();
        d = c.display();
        checks.push(checkEqual(`reopen: last model ${other} returns`, other, st.model));
        checks.push(checkEqual(`reopen: ${other} LCD is active`, other, d.model));
        checks.push(checkEqual(`reopen: last model persisted in localStorage`, other, localStorage.getItem('omniboard_calc_model')));
        checks.push(checkEqual(`reopen: ${other} has 50 keys`, 50, c.keyButtons().length));
        checks.push(checkEqual(`reopen: ${other} result restored`, mRecallValue, d.resultNorm));
        checks.push(checkEqual(`reopen: ${other} history preserved`, histAfterUse, st.historyLength));
        checks.push(checkEqual(`reopen: ${other} Ans preserved`, lastVal, st.ansValue));
        checks.push(checkEqual(`reopen: ${other} A preserved`, 7, st.vars?.A));
        checks.push(checkEqual(`reopen: ${other} M preserved`, 6, st.vars?.M));

        // Switch back and confirm a pending input line survives close/reopen too.
        await c.click(`[data-switch-model="${model}"]`);
        checks.push(checkEqual(`switched back to ${model}`, model, c.state().model));
        await c.keys(['1', '2', '+']);
        checks.push(checkEqual('pending input 12+ entered', '12+', c.state().input));
        await c.top('close');
        await c.wait(20);
        expectClosed('X close with pending input');
        await toolbarClick();
        expectOpen('reopen with pending input');
        st = c.state();
        d = c.display();
        checks.push(checkEqual('pending input survives close/reopen', '12+', st.input));
        checks.push(checkEqual('pending input still rendered on LCD', '12+', d.exprText.replace(/\s+/g, '')));
        checks.push(checkEqual('pending input close/reopen leaves result intact', mRecallValue, d.resultNorm));
        await c.keys(['AC']);
        checks.push(checkEqual('AC clears the restored pending input', '', c.state().input));
        return checks;
      } finally {
        document.getElementById('top-bar')?.remove();
      }
    }
  },
  {
    id: 'M10.9',
    title: 'Mouse input on keys',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const varAKey = model === 'fx-991ex' ? '(−)' : 'X,θ,T';
      const tap = async (tok) => { await c.tap('mouse', tok); await c.wait(15); };
      const exprNow = () => c.display().exprText.replace(/\s+/g, '');

      // Every key's centre must be inside the viewport and hit-testable, so no
      // bottom/side key is clipped out of reach of the mouse.
      const keys = c.keyButtons();
      checks.push(checkEqual('50 key buttons present', 50, keys.length));
      const wr = c.calc.winEl.getBoundingClientRect();
      checks.push(check('calculator fits inside the viewport vertically',
        wr.top >= 0 && wr.bottom <= window.innerHeight + 0.5 && wr.height > 0,
        `top>=0 and bottom<=${window.innerHeight}`, { top: Math.round(wr.top), bottom: Math.round(wr.bottom), innerHeight: window.innerHeight }));
      checks.push(check('calculator fits inside the viewport horizontally',
        wr.left >= 0 && wr.right <= window.innerWidth + 0.5 && wr.width > 0,
        `left>=0 and right<=${window.innerWidth}`, { left: Math.round(wr.left), right: Math.round(wr.right), innerWidth: window.innerWidth }));
      const missed = [];
      keys.forEach((btn) => {
        const r = btn.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !(hit === btn || btn.contains(hit))) {
          missed.push({ act: btn.getAttribute('data-act'), x: Math.round(x), y: Math.round(y), hit: hit ? `${hit.tagName}.${hit.className}` : null });
        }
      });
      checks.push(checkEqual('all 50 key centres are mouse-hittable', [], missed));

      // Real OS-level mouse taps: 7 + 3 = 10, one key per tap, no double input.
      await tap('7');
      let st = c.state();
      let d = c.display();
      checks.push(checkEqual('mouse tap 7 inserts one 7', '7', st.input));
      checks.push(checkEqual('LCD shows 7 once', '7', exprNow()));
      checks.push(checkEqual('tap 7 does not change history', 1, st.historyLength));

      await tap('+');
      checks.push(checkEqual('mouse tap + appends one operator', '7+', c.state().input));
      checks.push(checkEqual('LCD shows 7+', '7+', exprNow()));

      await tap('3');
      checks.push(checkEqual('mouse tap 3 appends one digit', '7+3', c.state().input));
      checks.push(checkEqual('LCD shows 7+3', '7+3', exprNow()));
      checks.push(checkEqual('input taps do not add history yet', 1, c.state().historyLength));

      await tap('EXE');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('mouse EXE evaluates 7+3 = 10', '10', d.resultNorm));
      checks.push(checkEqual('EXE adds exactly one history entry', 2, st.historyLength));
      checks.push(checkEqual('history records 7+3', '7+3', st.lastEntry?.expr));
      checks.push(checkEqual('Ans updated to 10', 10, st.ansValue));
      checks.push(checkEqual('input cleared after mouse EXE', '', st.input));

      // Each tap registers once: two separate 1 taps make 11, one DEL removes one 1.
      await tap('AC');
      await tap('1');
      checks.push(checkEqual('first mouse tap 1 gives single 1', '1', c.state().input));
      await tap('1');
      checks.push(checkEqual('second mouse tap 1 gives 11 (not 111/1)', '11', c.state().input));
      await tap('DEL');
      checks.push(checkEqual('one mouse DEL removes one character', '1', c.state().input));
      await tap('AC');
      checks.push(checkEqual('mouse AC clears the input line', '', c.state().input));
      checks.push(checkEqual('AC/DEL taps do not add history', 2, c.state().historyLength));

      // SHIFT + ×10x (π) through mouse taps.
      await tap('SHIFT');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('mouse SHIFT sets SHIFT state', true, st.shiftActive));
      checks.push(checkEqual('mouse SHIFT lights SHIFT indicator', true, d.shiftIndicator));
      checks.push(checkEqual('SHIFT alone does not type anything', '', st.input));
      await tap('×10x');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('mouse SHIFT+×10x inserts π', 'pi', st.input));
      checks.push(checkEqual('LCD renders π', 'π', exprNow()));
      checks.push(checkEqual('SHIFT clears after the chord key', false, st.shiftActive));
      checks.push(checkEqual('SHIFT indicator clears after the chord key', false, d.shiftIndicator));
      await tap('EXE');
      d = c.display();
      st = c.state();
      checks.push(checkEqual('mouse EXE evaluates π', 'π', d.resultNorm));
      checks.push(checkEqual('π calculation adds one history entry', 3, st.historyLength));
      checks.push(checkEqual('π history entry expression', 'pi', st.lastEntry?.expr));
      checks.push(check('Ans holds π', Math.abs((st.ansValue ?? 0) - Math.PI) < 1e-9, Math.PI, st.ansValue));

      // STO 7→A by mouse, then ALPHA A + 1 = 8.
      await tap('7');
      await tap('STO');
      st = c.state();
      checks.push(checkEqual('mouse STO arms store prompt', true, st.stoPending));
      await tap(varAKey);
      st = c.state();
      d = c.display();
      checks.push(checkEqual('mouse STO + var stores A=7', 7, st.vars?.A));
      checks.push(checkEqual('STO pending clears after mouse var tap', false, st.stoPending));
      checks.push(checkEqual('store adds one history entry', 4, st.historyLength));
      checks.push(check('store history shows 7 → A', /7\s*→\s*A/.test(st.lastEntry?.expr || ''), '7 → A', st.lastEntry?.expr));

      await tap('ALPHA');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('mouse ALPHA sets ALPHA state', true, st.alphaActive));
      checks.push(checkEqual('mouse ALPHA lights ALPHA indicator', true, d.alphaIndicator));
      await tap(varAKey);
      st = c.state();
      d = c.display();
      checks.push(checkEqual('mouse ALPHA + var inserts A', 'A', st.input));
      checks.push(checkEqual('LCD renders A', 'A', exprNow()));
      checks.push(checkEqual('ALPHA clears after the chord key', false, st.alphaActive));
      checks.push(checkEqual('ALPHA indicator clears after the chord key', false, d.alphaIndicator));
      await tap('+');
      await tap('1');
      await tap('EXE');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('mouse ALPHA A + 1 = 8', '8', d.resultNorm));
      checks.push(checkEqual('A+1 adds one history entry', 5, st.historyLength));
      checks.push(checkEqual('Ans updated to 8', 8, st.ansValue));

      // D-pad history navigation by mouse: UP recalls, DOWN returns to live input.
      await tap('UP');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('mouse UP selects latest history entry', 4, st.historyIndex));
      checks.push(checkEqual('mouse UP shows A+1 expression', 'A+1', d.exprText.replace(/\s+/g, '')));
      if (model === 'fx-991ex') checks.push(checkEqual('991EX mouse UP keeps live input empty', '', st.input));
      else checks.push(checkEqual('CG50 mouse UP loads A+1 into input', 'A+1', st.input));
      await tap('DOWN');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('mouse DOWN returns to live input', -1, st.historyIndex));
      checks.push(checkEqual('mouse DOWN clears recalled input', '', st.input));
      checks.push(checkEqual('mouse DOWN clears expression line', '', exprNow()));
      checks.push(checkEqual('mouse DOWN keeps result 8 visible', '8', d.resultNorm));

      if (model === 'fx-cg50') {
        // F-key soft keys are mouse-clickable and switch the soft-key bar.
        await tap('EXIT');
        checks.push(checkEqual('mouse EXIT returns to root soft keys', ['M-OP', 'DEL', 'MAT/VCT', 'MATH', '', ''], c.display().softkeys));
        await tap('F4');
        checks.push(checkEqual('mouse F4 selects the MATH soft-key bar', ['Abs', 'd/dx', 'd²/dx²', '∫dx', 'Σ(', 'logab'], c.display().softkeys));
        const fk = c.keyInfo().find((k) => k.act === 'fkey:4');
        checks.push(checkEqual('F4 key remains 50-key grid member', true, Boolean(fk)));
      } else {
        // A 991EX function key not used yet: x² via mouse (5 x² = 25).
        await tap('5');
        await tap('x²');
        checks.push(checkEqual('mouse x² appends square token', '5^2', c.state().input));
        checks.push(checkEqual('mouse x² renders 5² on the LCD', '5²', exprNow()));
        await tap('EXE');
        checks.push(checkEqual('mouse EXE evaluates 5² = 25', '25', c.display().resultNorm));
        checks.push(checkEqual('5² adds one history entry', 6, c.state().historyLength));
      }
      return checks;
    }
  },
  {
    id: 'M10.10',
    title: 'Touch input on keys',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const tap = async (tok) => { await c.tap('touch', tok); await c.wait(15); };
      const exprNow = () => c.display().exprText.replace(/\s+/g, '');

      // Real CDP touch start/end on 7 + 3 = 10, one touch per key.
      await tap('7');
      let st = c.state();
      let d = c.display();
      checks.push(checkEqual('touch tap 7 inserts one 7', '7', st.input));
      checks.push(checkEqual('LCD shows 7 once', '7', exprNow()));
      checks.push(checkEqual('touch input does not change history yet', 1, st.historyLength));
      await tap('+');
      await tap('3');
      checks.push(checkEqual('touch taps build 7+3', '7+3', c.state().input));
      await tap('EXE');
      d = c.display();
      st = c.state();
      checks.push(checkEqual('touch EXE evaluates 7+3 = 10', '10', d.resultNorm));
      checks.push(checkEqual('touch EXE adds exactly one history entry', 2, st.historyLength));
      checks.push(checkEqual('touch EXE clears input', '', st.input));

      // Two separate 1 touches make 11, one touch DEL removes one character.
      await tap('AC');
      await tap('1');
      checks.push(checkEqual('first touch 1 gives single 1', '1', c.state().input));
      await tap('1');
      checks.push(checkEqual('second touch 1 gives 11', '11', c.state().input));
      await tap('DEL');
      checks.push(checkEqual('one touch DEL removes one character', '1', c.state().input));
      await tap('AC');
      checks.push(checkEqual('touch AC clears the input line', '', c.state().input));
      checks.push(checkEqual('AC/DEL touches do not add history', 2, c.state().historyLength));

      // SHIFT + ×10x (π) by touch.
      await tap('SHIFT');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('touch SHIFT sets SHIFT state', true, st.shiftActive));
      checks.push(checkEqual('touch SHIFT lights SHIFT indicator', true, d.shiftIndicator));
      await tap('×10x');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('touch SHIFT+×10x inserts π', 'pi', st.input));
      checks.push(checkEqual('touch LCD renders π', 'π', exprNow()));
      checks.push(checkEqual('touch SHIFT clears after chord key', false, st.shiftActive));
      await tap('EXE');
      d = c.display();
      st = c.state();
      checks.push(checkEqual('touch EXE evaluates π', 'π', d.resultNorm));
      checks.push(checkEqual('touch π adds one history entry', 3, st.historyLength));
      checks.push(check('touch Ans holds π', Math.abs((st.ansValue ?? 0) - Math.PI) < 1e-9, Math.PI, st.ansValue));
      return checks;
    }
  },
  {
    id: 'M10.11',
    title: 'Stylus/pointer input on keys',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const tap = async (tok) => { await c.tap('pen', tok); await c.wait(15); };
      const exprNow = () => c.display().exprText.replace(/\s+/g, '');
      const varAKey = model === 'fx-991ex' ? '(−)' : 'X,θ,T';

      // Real CDP pen pointer events: 8 × 5 = 40.
      await tap('8');
      let st = c.state();
      let d = c.display();
      checks.push(checkEqual('pen tap 8 inserts one 8', '8', st.input));
      checks.push(checkEqual('pen LCD shows 8 once', '8', exprNow()));
      await tap('×');
      await tap('5');
      checks.push(checkEqual('pen taps build 8*5 input', '8*5', c.state().input));
      checks.push(checkEqual('pen LCD shows 8×5', '8×5', exprNow()));
      await tap('EXE');
      d = c.display();
      st = c.state();
      checks.push(checkEqual('pen EXE evaluates 8×5 = 40', '40', d.resultNorm));
      checks.push(checkEqual('pen EXE adds exactly one history entry', 2, st.historyLength));
      checks.push(checkEqual('pen EXE clears input', '', st.input));
      checks.push(checkEqual('Ans updated to 40', 40, st.ansValue));

      // Single registration + DEL/AC by pen.
      await tap('AC');
      await tap('1');
      await tap('1');
      checks.push(checkEqual('two pen 1 taps give 11', '11', c.state().input));
      await tap('DEL');
      checks.push(checkEqual('one pen DEL removes one character', '1', c.state().input));
      await tap('AC');
      checks.push(checkEqual('pen AC clears the input line', '', c.state().input));
      checks.push(checkEqual('AC/DEL pens do not add history', 2, c.state().historyLength));

      // ALPHA + A by pen inserts variable A (no ghost/double input).
      await tap('ALPHA');
      st = c.state();
      d = c.display();
      checks.push(checkEqual('pen ALPHA sets ALPHA state', true, st.alphaActive));
      checks.push(checkEqual('pen ALPHA lights ALPHA indicator', true, d.alphaIndicator));
      await tap(varAKey);
      st = c.state();
      d = c.display();
      checks.push(checkEqual('pen ALPHA + var inserts A', 'A', st.input));
      checks.push(checkEqual('pen LCD renders A', 'A', exprNow()));
      checks.push(checkEqual('ALPHA clears after pen chord key', false, st.alphaActive));
      await tap('+');
      await tap('2');
      await tap('EXE');
      d = c.display();
      st = c.state();
      checks.push(checkEqual('pen A+2 uses variable A (0+2=2)', '2', d.resultNorm));
      checks.push(checkEqual('pen A+2 adds one history entry', 3, st.historyLength));
      return checks;
    }
  },
  {
    id: 'M10.12',
    title: 'Small phone screen layout (no clipped/overlapping keys)',
    run: async (ctx, model) => {
      const checks = [];
      const sizes = [
        { w: 360, h: 640, label: '360×640' },
        { w: 390, h: 844, label: '390×844' }
      ];
      const round = (n) => Math.round(n * 10) / 10;
      const rectObj = (r) => ({ left: round(r.left), top: round(r.top), right: round(r.right), bottom: round(r.bottom), w: round(r.width), h: round(r.height) });
      const checkKeyGeometry = (c, tag, box, minCount) => {
        const btns = c.keyButtons();
        checks.push(checkEqual(`${tag}: keys rendered`, minCount, btns.length));
        const clipped = [];
        btns.forEach((btn) => {
          const r = btn.getBoundingClientRect();
          if (
            r.width < 12 || r.height < 12 ||
            r.left < box.left - 1 || r.right > box.right + 1 ||
            r.top < box.top - 1 || r.bottom > box.bottom + 1 ||
            r.left < -0.5 || r.right > window.innerWidth + 0.5 ||
            r.top < -0.5 || r.bottom > window.innerHeight + 0.5
          ) {
            clipped.push({ act: btn.getAttribute('data-act'), ...rectObj(r) });
          }
        });
        checks.push(checkEqual(`${tag}: no clipped keys`, [], clipped));
        const overlaps = [];
        for (let i = 0; i < btns.length; i += 1) {
          const a = btns[i].getBoundingClientRect();
          for (let j = i + 1; j < btns.length; j += 1) {
            const b = btns[j].getBoundingClientRect();
            const ow = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const oh = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (ow > 0.5 && oh > 0.5) {
              overlaps.push({ a: btns[i].getAttribute('data-act'), b: btns[j].getAttribute('data-act'), ow: round(ow), oh: round(oh) });
            }
          }
        }
        checks.push(checkEqual(`${tag}: no overlapping keys`, [], overlaps));
        const missed = [];
        btns.forEach((btn) => {
          const r = btn.getBoundingClientRect();
          const x = r.left + r.width / 2;
          const y = r.top + r.height / 2;
          const hit = document.elementFromPoint(x, y);
          if (!hit || !(hit === btn || btn.contains(hit))) {
            missed.push({ act: btn.getAttribute('data-act'), x: round(x), y: round(y), hit: hit ? `${hit.tagName}.${hit.className}` : null });
          }
        });
        checks.push(checkEqual(`${tag}: every key centre is hittable`, [], missed));
        return btns;
      };
      try {
        for (const sz of sizes) {
          await ctx.cdp('Emulation.setDeviceMetricsOverride', { width: sz.w, height: sz.h, deviceScaleFactor: 1, mobile: false });
          await ctx.wait(120);
          const c = ctx.fresh();
          checks.push(check(`${sz.label}: emulated viewport active`,
            Math.abs(window.innerWidth - sz.w) <= 1 && Math.abs(window.innerHeight - sz.h) <= 1,
            `${sz.w}×${sz.h}`, `${window.innerWidth}×${window.innerHeight}`));
          const wr = c.calc.winEl.getBoundingClientRect();
          checks.push(check(`${sz.label}: calculator fits inside viewport`,
            wr.left >= -0.5 && wr.top >= -0.5 && wr.right <= window.innerWidth + 0.5 && wr.bottom <= window.innerHeight + 0.5,
            `inside ${window.innerWidth}×${window.innerHeight}`, rectObj(wr)));
          checkKeyGeometry(c, `${sz.label} ${model}`, wr, 50);

          const lcdSel = model === 'fx-991ex' ? '#cw-lcd-body' : '#cg-os-viewport';
          const lcd = c.calc.winEl.querySelector(lcdSel);
          const lr = lcd?.getBoundingClientRect();
          checks.push(check(`${sz.label}: LCD visible and readable`,
            Boolean(lr && lr.width >= 150 && lr.height >= 45 && lr.left >= wr.left - 1 && lr.right <= wr.right + 1 && lr.top >= wr.top - 1 && lr.bottom <= wr.bottom + 1),
            'width>=150, height>=45 inside window', lr ? rectObj(lr) : null));
          ['[data-top-act="close"]', '.cw-model-pill.active'].forEach((sel) => {
            const el = c.calc.winEl.querySelector(sel);
            const r = el?.getBoundingClientRect();
            const hit = el && r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
            const ok = Boolean(el && r && r.width > 0 && r.height > 0 &&
              r.left >= wr.left - 1 && r.right <= wr.right + 1 && r.top >= wr.top - 1 && r.bottom <= wr.bottom + 1 &&
              hit && (hit === el || el.contains(hit)));
            checks.push(check(`${sz.label}: ${sel} visible and inside window`, ok, 'visible + hittable', r ? rectObj(r) : null));
          });

          // Keys must remain usable at phone size: 7+8=15 by mouse tap.
          await c.tap('mouse', '7');
          await c.tap('mouse', '+');
          await c.tap('mouse', '8');
          await c.tap('mouse', 'EXE');
          checks.push(checkEqual(`${sz.label}: 7+8=15 works at phone size`, '15', c.display().resultNorm));

          if (sz.w === 360) {
            await c.click('[data-switch-model="simple"]');
            checks.push(checkEqual(`${sz.label}: Simple mode active`, 'simple', c.state().calcMode));
            const swr = c.calc.winEl.getBoundingClientRect();
            checks.push(check(`${sz.label}: Simple window fits inside viewport`,
              swr.left >= -0.5 && swr.top >= -0.5 && swr.right <= window.innerWidth + 0.5 && swr.bottom <= window.innerHeight + 0.5,
              `inside ${window.innerWidth}×${window.innerHeight}`, rectObj(swr)));
            checkKeyGeometry(c, `${sz.label} Simple`, swr, 20);
            const sd = c.calc.winEl.querySelector('.sc-display')?.getBoundingClientRect();
            checks.push(check(`${sz.label}: Simple display visible and readable`,
              Boolean(sd && sd.width >= 150 && sd.height >= 60 && sd.left >= swr.left - 1 && sd.right <= swr.right + 1 && sd.top >= swr.top - 1 && sd.bottom <= swr.bottom + 1),
              'width>=150, height>=60 inside window', sd ? rectObj(sd) : null));
            await c.keys(['7', '+', '8', '=']);
            checks.push(checkEqual(`${sz.label}: Simple 7+8=15 works on phone size`, '15', c.normText(c.dom('#sc-value')?.textContent)));
          }
        }
      } finally {
        await ctx.cdp('Emulation.clearDeviceMetricsOverride', {});
        await ctx.wait(100);
      }
      return checks;
    }
  },
  todo('M10.13', 'Offline after reload (SW caches calculator assets)'),
  {
    id: 'M10.14',
    title: 'Simple mode still works',
    run: async (ctx, model) => {
      const c = ctx.fresh();
      const checks = [];
      const value = () => c.normText(c.dom('#sc-value')?.textContent);
      const expr = () => c.normText(c.dom('#sc-expr')?.textContent);

      checks.push(checkEqual('starts in scientific mode', 'scientific', c.state().calcMode));
      checks.push(checkEqual('starts with 50 scientific keys', 50, c.keyButtons().length));
      const histBefore = c.state().historyLength;
      const ansBefore = c.state().ansValue;

      await c.click('[data-switch-model="simple"]');
      let st = c.state();
      checks.push(checkEqual('switch pill enters Simple mode', 'simple', st.calcMode));
      checks.push(checkEqual('Simple mode persists in localStorage', 'simple', localStorage.getItem('omniboard_calc_mode')));
      checks.push(checkEqual('Simple window class applied', true, c.calc.winEl.classList.contains('mode-simple')));
      checks.push(checkEqual('Simple layout has 20 keys', 20, c.keyButtons().length));
      checks.push(checkEqual('Simple display starts at 0', '0', value()));
      checks.push(checkEqual('Simple mode leaves scientific history intact', histBefore, c.state().historyLength));
      checks.push(checkEqual('Simple mode leaves scientific Ans intact', ansBefore, c.state().ansValue));

      // 7+8=15 through on-screen keys.
      await c.keys(['7', '+', '8', '=']);
      checks.push(checkEqual('Simple 7+8=15 value', '15', value()));
      checks.push(checkEqual('Simple 7+8=15 expression', '7 + 8 =', expr()));
      await c.keys(['AC']);
      checks.push(checkEqual('Simple AC clears expression', '', expr()));
      checks.push(checkEqual('Simple AC resets value to 0', '0', value()));

      // Digits, operators, percent, and clear again.
      await c.keys(['2', '0', '0', '×', '1', '0', '%']);
      checks.push(checkEqual('Simple percent converts 10% to 0.1', '0.1', value()));
      await c.keys(['=']);
      checks.push(checkEqual('Simple 200×10%=20', '20', value()));
      await c.keys(['AC']);
      await c.keys(['9', '÷', '3', '=']);
      checks.push(checkEqual('Simple 9÷3=3', '3', value()));
      await c.keys(['AC']);
      await c.keys(['5', '±']);
      checks.push(checkEqual('Simple ± negates the entry', '−5', value()));
      await c.keys(['⌫']);
      checks.push(checkEqual('Simple backspace edits the entry', '0', value()));
      await c.keys(['AC']);
      await c.keys(['1', '.', '5', '+', '2', '.', '5', '=']);
      checks.push(checkEqual('Simple decimal 1.5+2.5=4', '4', value()));
      await c.keys(['AC']);

      // Switching back restores the scientific calculator and its state.
      await c.click(`[data-switch-model="${model}"]`);
      st = c.state();
      checks.push(checkEqual('switch back restores scientific mode', 'scientific', st.calcMode));
      checks.push(checkEqual('switch back restores active model', model, st.model));
      checks.push(checkEqual('switch back persists scientific mode', 'scientific', localStorage.getItem('omniboard_calc_mode')));
      checks.push(checkEqual('switch back restores 50 scientific keys', 50, c.keyButtons().length));
      checks.push(checkEqual('switch back restores scientific history', histBefore, st.historyLength));
      checks.push(checkEqual('switch back restores scientific Ans', ansBefore, st.ansValue));
      checks.push(checkEqual('switch back LCD is active model', model, c.display().model));
      await c.keys(['2', '+', '3', 'EXE']);
      checks.push(checkEqual('scientific mode works after switching back', '5', c.display().resultNorm));
      checks.push(checkEqual('scientific history grows after switching back', histBefore + 1, c.state().historyLength));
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
    cases: m10Cases
  }
};
