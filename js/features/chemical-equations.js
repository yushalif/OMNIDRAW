/**
 * OmniBoard PWA — Task A Overhaul:
 * Ribbon-Style Chemical Formula, Reaction & Skeletal Studio (`js/features/chemical-equations.js`)
 *
 * Key Upgrades:
 *  1. Clean Tabbed Ribbon Interface modeled after MS Word / Smartboard Chemistry Ribbon:
 *     - Tabs: [H₂O Chemistry] [→⋅⋅ Arrows & Conditions] [aᵇ Scripts & Isotopes] [( ) Brackets & Bonds] [⛓ Skeletal & Rings] [⚗️ Presets]
 *     - Visual template buttons with green placeholder boxes (⬚) for conditions above/below arrows & isotope/ion scripts.
 *  2. True Mouse-Click Caret Placement:
 *     - Removed capture-phase `stopPropagation()` blocker so native mouse clicks & drag-selections work
 *       inside `<math-field>` at any character, subscript, superscript, or arrow condition box.
 *  3. 1:1 Font Parity (`Latin Modern Math` Default):
 *     - Both the WYSIWYG editor and the Native Fabric.js Vector Group on the board use the exact same
 *       `Latin Modern Math` serif typography (plus user-selectable font dropdown in the ribbon).
 *  4. Standalone Chemical Formulas & Modular Freedom:
 *     - Type and insert any standalone chemical formula (`H₂SO₄`, `[Cu(NH₃)₄]²⁺`) OR full reaction equation.
 *     - Insert Combined, or independently spawn Reactants Only, Arrow + Conditions Only, Products Only,
 *       or 3 Separate Movable Vector Pieces.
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
  generateOmniId
} from '../canvas/custom-objects.js';

export const CHEM_FONTS = [
  {
    id: "'Latin Modern Math', 'STIX Two Math', 'Cambria Math', 'Times New Roman', serif",
    label: 'Latin Modern Math'
  },
  {
    id: "'Cambria Math', Cambria, 'Times New Roman', serif",
    label: 'Cambria Math'
  },
  {
    id: "'Times New Roman', Times, Georgia, serif",
    label: 'Times New Roman'
  },
  {
    id: 'Inter, system-ui, sans-serif',
    label: 'Inter Sans'
  }
];

export const DEFAULT_ELEMENT_COLORS = {
  C: '#0284c7',
  H: '#059669',
  O: '#dc2626',
  N: '#4f46e5',
  S: '#d97706',
  P: '#ea580c',
  HALOGEN: '#16a34a',
  METAL: '#db2777'
};

export const DARK_THEME_ELEMENT_COLORS = {
  C: '#38bdf8',
  H: '#34d399',
  O: '#f87171',
  N: '#818cf8',
  S: '#fbbf24',
  P: '#fb923c',
  HALOGEN: '#4ade80',
  METAL: '#f472b6'
};

export const SKELETAL_SUBSTITUENTS = [
  { id: 'none', label: 'None (CH₂ / CH₃)' },
  { id: 'Me', label: '—CH₃ (Methyl)' },
  { id: 'Et', label: '—C₂H₅ (Ethyl)' },
  { id: '=O', label: '=O (Carbonyl)' },
  { id: 'OH', label: '—OH (Hydroxyl)' },
  { id: 'COOH', label: '—COOH (Carboxyl)' },
  { id: 'NH2', label: '—NH₂ (Amine)' },
  { id: 'Cl', label: '—Cl (Chloro)' },
  { id: 'Br', label: '—Br (Bromo)' }
];

export const CHEM_REACTION_PRESETS = [
  {
    label: 'Water Synthesis (H₂ + O₂ ⇌ 2H₂O)',
    latex: '2H_2(g) + O_2(g) \\rightleftharpoons 2H_2O(l)'
  },
  {
    label: 'Haber Process (Fe/Mo, 450°C)',
    latex: 'N_2(g) + 3H_2(g) \\xrightleftharpoons[450^\\circ C,\\;200\\;atm]{Fe / Mo} 2NH_3(g)'
  },
  {
    label: 'Unbalanced Propane Combustion (Test Auto-Balance!)',
    latex: 'C_3H_8(g) + O_2(g) \\xrightarrow{\\Delta} CO_2(g) + H_2O(g)'
  },
  {
    label: 'Unbalanced Permanganate Redox (Test Auto-Balance!)',
    latex: 'KMnO_4 + HCl \\longrightarrow KCl + MnCl_2 + Cl_2\\uparrow + H_2O'
  },
  {
    label: 'Esterification (Conc. H₂SO₄, Δ)',
    latex: 'CH_3-COOH + HO-CH_2-CH_3 \\xrightleftharpoons[\\Delta]{H_2SO_4} CH_3-COO-CH_2-CH_3 + H_2O'
  },
  {
    label: 'Standalone Sulfate Ion (SO₄²⁻)',
    latex: '[SO_4]^{2-}(aq)'
  },
  {
    label: 'Standalone Uranium-235 Isotope',
    latex: '_{92}^{235}U'
  },
  {
    label: 'Nucleophilic Attack (:NH₃ ↷ H⁺)',
    latex: ':NH_3 \\curvearrowright H^+ \\longrightarrow [NH_4]^+'
  }
];

export function isChemicalEquationObject(obj) {
  if (!obj) return false;
  return (
    obj.omniType === 'chemical-equation' ||
    obj.omniType === 'organic-ring-structure' ||
    obj.omniType === 'skeletal-structure' ||
    Boolean(obj.chemMeta)
  );
}

function ensureChemPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('chemMeta')) {
    CUSTOM_FABRIC_PROPS.push('chemMeta');
  }
}

function loadLatinModernMathFontStylesheet() {
  if (document.getElementById('omni-latin-modern-math-font')) return;
  const link = document.createElement('link');
  link.id = 'omni-latin-modern-math-font';
  link.rel = 'stylesheet';
  link.href = 'https://cdn.jsdelivr.net/npm/latin-modern-math@1.0.0/latinmodern-math.css';
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
}

/**
 * Normalizes MathLive LaTeX output into clean chemical notation without residual braces like `450^{\circ}C`.
 */
export function cleanMathLiveLatex(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw;

  // Convert legacy overset/underset lone pairs to :X:
  s = s.replace(
    /\\overset\{\\Large\\bullet\\bullet\}\{\\underset\{\\Large\\bullet\\bullet\}\{([^}]+)\}\}/g,
    ':$1:'
  );
  s = s.replace(/\\overset\{\\Large\\bullet\\bullet\}\{([^}]+)\}/g, ':$1');
  s = s.replace(/\\underset\{\\Large\\bullet\\bullet\}\{([^}]+)\}/g, ':$1');

  // Unwrap \mathrm{...}, \text{...}, \textbf{...} repeatedly
  for (let pass = 0; pass < 5; pass += 1) {
    s = s.replace(/\\(mathrm|text|textbf|textit|mathit)\{([^{}]*)\}/g, '$2');
    s = s.replace(/\\textcolor\{[^{}]*\}\{([^{}]*)\}/g, '$1');
  }

  // Fix 450^{\circ}C, ^\circ, \circ -> °
  s = s
    .replace(/\^\{\\circ\}/g, '°')
    .replace(/\^\\circ/g, '°')
    .replace(/\\circ/g, '°')
    .replace(/\\degree/g, '°')
    .replace(/\\left\s*([([\]{}|])/g, '$1')
    .replace(/\\right\s*([([\]{}|])/g, '$1')
    .replace(/\\left\\\{/g, '{')
    .replace(/\\right\\\}/g, '}')
    .replace(/\\\{/g, '{')
    .replace(/\\\}/g, '}')
    .replace(/\\placeholder\{[^{}]*\}/g, '')
    .replace(/\\exponentialE/g, 'e')
    .replace(/\\differentialD/g, 'd')
    .replace(/\\;/g, ' ')
    .replace(/\\,/g, ' ')
    .replace(/\\:/g, ' ')
    .replace(/\\ /g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return s;
}

/**
 * Parses a unified LaTeX expression from the single WYSIWYG editor into:
 *  - Standalone formula (`hasReactionArrow: false`)
 *  - Or `{ hasReactionArrow: true, reactants, arrowType, aboveArrow, belowArrow, products, deltaH }`
 */
export function parseUnifiedChemicalEquation(rawLatex) {
  if (!rawLatex || typeof rawLatex !== 'string') {
    return {
      hasReactionArrow: false,
      reactants: '',
      arrowType: 'forward',
      aboveArrow: '',
      belowArrow: '',
      products: '',
      deltaH: ''
    };
  }

  let working = rawLatex.trim();

  // Extract optional trailing ΔH block if separated by \quad or ;
  let deltaH = '';
  const dhMatch = working.match(/(?:\\quad|;|,)\s*(\\Delta\s*[HG].*)$/i);
  if (dhMatch) {
    deltaH = cleanMathLiveLatex(dhMatch[1]);
    working = working.slice(0, dhMatch.index).trim();
  }

  // 1. Check for extensible arrows with above/below conditions:
  //    \xrightarrow[below]{above}, \xrightleftharpoons[below]{above}, \xleftarrow[below]{above}
  const extArrowRegex =
    /\\(xrightarrow|xrightleftharpoons|xleftarrow|xlongequal)(?:\[([^\]]*)\])?\{([^}]*)\}/;
  const extMatch = working.match(extArrowRegex);
  if (extMatch) {
    const cmd = extMatch[1];
    const belowRaw = extMatch[2] || '';
    const aboveRaw = extMatch[3] || '';
    const idx = extMatch.index;
    const len = extMatch[0].length;

    const leftPart = working.slice(0, idx).trim();
    const rightPart = working.slice(idx + len).trim();

    let arrowType = 'forward';
    if (cmd === 'xrightleftharpoons') arrowType = 'equilibrium';
    else if (cmd === 'xleftarrow') arrowType = 'backward';

    return {
      hasReactionArrow: true,
      reactants: cleanMathLiveLatex(leftPart),
      arrowType,
      aboveArrow: cleanMathLiveLatex(aboveRaw),
      belowArrow: cleanMathLiveLatex(belowRaw),
      products: cleanMathLiveLatex(rightPart),
      deltaH
    };
  }

  // 2. Check for `\overset{above}{\underset{below}{ARROW}}` or `\overset{above}{ARROW}` or `\underset{below}{ARROW}`
  const oversetUndersetRegex =
    /\\overset\{([^}]*)\}\{\\underset\{([^}]*)\}\{(\\longrightarrow|\\rightarrow|\\rightleftharpoons|\\leftrightarrows|\\longleftrightarrow|\\Longrightarrow|\\leftarrow)\}\}/;
  const ouMatch = working.match(oversetUndersetRegex);
  if (ouMatch) {
    const aboveRaw = ouMatch[1] || '';
    const belowRaw = ouMatch[2] || '';
    const sym = ouMatch[3];
    const idx = ouMatch.index;
    const len = ouMatch[0].length;
    return {
      hasReactionArrow: true,
      reactants: cleanMathLiveLatex(working.slice(0, idx)),
      arrowType: mapLatexArrowSymbolToType(sym),
      aboveArrow: cleanMathLiveLatex(aboveRaw),
      belowArrow: cleanMathLiveLatex(belowRaw),
      products: cleanMathLiveLatex(working.slice(idx + len)),
      deltaH
    };
  }

  const singleOversetRegex =
    /\\(overset|underset)\{([^}]*)\}\{(\\longrightarrow|\\rightarrow|\\rightleftharpoons|\\leftrightarrows|\\longleftrightarrow|\\Longrightarrow|\\leftarrow)\}/;
  const soMatch = working.match(singleOversetRegex);
  if (soMatch) {
    const isOver = soMatch[1] === 'overset';
    const condRaw = soMatch[2] || '';
    const sym = soMatch[3];
    const idx = soMatch.index;
    const len = soMatch[0].length;
    return {
      hasReactionArrow: true,
      reactants: cleanMathLiveLatex(working.slice(0, idx)),
      arrowType: mapLatexArrowSymbolToType(sym),
      aboveArrow: isOver ? cleanMathLiveLatex(condRaw) : '',
      belowArrow: isOver ? '' : cleanMathLiveLatex(condRaw),
      products: cleanMathLiveLatex(working.slice(idx + len)),
      deltaH
    };
  }

  // 3. Check for plain reaction arrows: \longrightarrow, \rightarrow, \rightleftharpoons, \leftrightarrows, \longleftrightarrow, \Longrightarrow, \leftarrow, ⟶, →, ⇌, ⇄, ↔, ⇒
  const plainArrowRegex =
    /(\\longrightarrow|\\rightarrow|\\rightleftharpoons|\\leftrightarrows|\\longleftrightarrow|\\leftrightarrow|\\Longrightarrow|\\Rightarrow|\\leftarrow|⟶|→|⇌|⇄|⟷|↔|⟹|⇒|←)/;
  const plainMatch = working.match(plainArrowRegex);
  if (plainMatch) {
    const sym = plainMatch[1];
    const idx = plainMatch.index;
    const len = plainMatch[0].length;
    return {
      hasReactionArrow: true,
      reactants: cleanMathLiveLatex(working.slice(0, idx)),
      arrowType: mapLatexArrowSymbolToType(sym),
      aboveArrow: '',
      belowArrow: '',
      products: cleanMathLiveLatex(working.slice(idx + len)),
      deltaH
    };
  }

  // 4. Otherwise, it is a Standalone Chemical Formula!
  return {
    hasReactionArrow: false,
    reactants: cleanMathLiveLatex(working),
    arrowType: 'none',
    aboveArrow: '',
    belowArrow: '',
    products: '',
    deltaH
  };
}

function mapLatexArrowSymbolToType(sym) {
  if (sym === '\\rightleftharpoons' || sym === '⇌') return 'equilibrium';
  if (sym === '\\leftrightarrows' || sym === '⇄') return 'double-arrows';
  if (sym === '\\longleftrightarrow' || sym === '\\leftrightarrow' || sym === '⟷' || sym === '↔') {
    return 'resonance';
  }
  if (sym === '\\Longrightarrow' || sym === '\\Rightarrow' || sym === '⟹' || sym === '⇒') {
    return 'retrosynthesis';
  }
  if (sym === '\\leftarrow' || sym === '←') return 'backward';
  return 'forward';
}

/**
 * Rebuilds a clean LaTeX string for the `<math-field>` from parsed reaction components.
 */
export function buildUnifiedLatexFromParsed(parsed) {
  if (!parsed) return '';
  if (!parsed.hasReactionArrow || parsed.arrowType === 'none') {
    return parsed.reactants || '';
  }

  const r = parsed.reactants || '';
  const p = parsed.products || '';
  const above = parsed.aboveArrow || '';
  const below = parsed.belowArrow || '';
  const aType = parsed.arrowType || 'forward';

  let arrowLatex = '\\longrightarrow';
  if (aType === 'equilibrium' || aType === 'rev-precip') {
    if (above && below) arrowLatex = `\\xrightleftharpoons[${below}]{${above}}`;
    else if (above) arrowLatex = `\\xrightleftharpoons{${above}}`;
    else if (below) arrowLatex = `\\xrightleftharpoons[${below}]{}`;
    else arrowLatex = '\\rightleftharpoons';
  } else if (aType === 'double-arrows') {
    if (above && below) arrowLatex = `\\overset{${above}}{\\underset{${below}}{\\leftrightarrows}}`;
    else if (above) arrowLatex = `\\overset{${above}}{\\leftrightarrows}`;
    else if (below) arrowLatex = `\\underset{${below}}{\\leftrightarrows}`;
    else arrowLatex = '\\leftrightarrows';
  } else if (aType === 'resonance') {
    arrowLatex = '\\longleftrightarrow';
  } else if (aType === 'retrosynthesis') {
    arrowLatex = '\\Longrightarrow';
  } else if (aType === 'backward') {
    if (above && below) arrowLatex = `\\xleftarrow[${below}]{${above}}`;
    else if (above) arrowLatex = `\\xleftarrow{${above}}`;
    else if (below) arrowLatex = `\\xleftarrow[${below}]{}`;
    else arrowLatex = '\\leftarrow';
  } else {
    if (above && below) arrowLatex = `\\xrightarrow[${below}]{${above}}`;
    else if (above) arrowLatex = `\\xrightarrow{${above}}`;
    else if (below) arrowLatex = `\\xrightarrow[${below}]{}`;
    else arrowLatex = '\\longrightarrow';
  }

  const dh = parsed.deltaH ? ` \\quad ${parsed.deltaH}` : '';
  return `${r} ${arrowLatex} ${p}${dh}`.trim();
}

/**
 * ============================================================================
 * 1. EXACT RATIONAL RREF MATRIX CHEMICAL EQUATION BALANCER
 * ============================================================================
 */
function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function lcm(a, b) {
  if (a === 0 || b === 0) return 0;
  return Math.abs(Math.round((a * b) / gcd(a, b)));
}

function makeFrac(num, den = 1) {
  if (den === 0 || num === 0) return { n: 0, d: 1 };
  const sign = (num < 0) ^ (den < 0) ? -1 : 1;
  const g = gcd(Math.abs(num), Math.abs(den));
  return { n: sign * (Math.abs(num) / g), d: Math.abs(den) / g };
}

function fracSub(a, b) {
  return makeFrac(a.n * b.d - b.n * a.d, a.d * b.d);
}

function fracMul(a, b) {
  return makeFrac(a.n * b.n, a.d * b.d);
}

function fracDiv(a, b) {
  return makeFrac(a.n * b.d, a.d * b.n);
}

export function parseChemicalFormulaCounts(rawSpecies) {
  const cleaned = cleanMathLiveLatex(rawSpecies)
    .replace(/\((aq|s|l|g)\)/gi, '')
    .replace(/\\(downarrow|uparrow|bullet|curvearrowright|curvearrowleft|Delta|oplus|ominus|delta|equiv|approx)/g, '')
    .replace(/_{?\d+}?\s*(?=[A-Z])/g, '') // Strip leading atomic number prescripts like _{92}^{235}U
    .replace(/\^\{?[+-]?\d*[+-]?\}?/g, '')
    .replace(/:/g, '')
    .replace(/[^A-Za-z0-9()[\]]/g, '')
    .replace(/^\d+/, '');

  if (!cleaned) return {};

  const parseSegment = (seg) => {
    const counts = {};
    let i = 0;
    while (i < seg.length) {
      if (seg[i] === '(' || seg[i] === '[') {
        const closeChar = seg[i] === '(' ? ')' : ']';
        let depth = 1;
        let j = i + 1;
        while (j < seg.length && depth > 0) {
          if (seg[j] === seg[i]) depth += 1;
          else if (seg[j] === closeChar) depth -= 1;
          j += 1;
        }
        const innerCounts = parseSegment(seg.slice(i + 1, j - 1));
        let numStr = '';
        while (j < seg.length && /\d/.test(seg[j])) {
          numStr += seg[j];
          j += 1;
        }
        const mult = numStr ? parseInt(numStr, 10) : 1;
        Object.entries(innerCounts).forEach(([el, c]) => {
          counts[el] = (counts[el] || 0) + c * mult;
        });
        i = j;
      } else if (/[A-Z]/.test(seg[i])) {
        let el = seg[i];
        i += 1;
        if (i < seg.length && /[a-z]/.test(seg[i])) {
          el += seg[i];
          i += 1;
        }
        let numStr = '';
        while (i < seg.length && /\d/.test(seg[i])) {
          numStr += seg[i];
          i += 1;
        }
        const count = numStr ? parseInt(numStr, 10) : 1;
        counts[el] = (counts[el] || 0) + count;
      } else {
        i += 1;
      }
    }
    return counts;
  };

  return parseSegment(cleaned);
}

export function autoBalanceChemicalReaction(reactantsStr, productsStr) {
  const cleanR = cleanMathLiveLatex(reactantsStr);
  const cleanP = cleanMathLiveLatex(productsStr);

  const splitTerms = (str) =>
    String(str || '')
      .split(/\s+\+\s+|\+(?=[A-Za-z0-9:(\[])/)
      .map((s) => s.trim())
      .filter(Boolean);

  const rTerms = splitTerms(cleanR);
  const pTerms = splitTerms(cleanP);
  if (rTerms.length === 0 || pTerms.length === 0) return null;

  const allTerms = [...rTerms, ...pTerms];
  const parsedList = allTerms.map((t) => parseChemicalFormulaCounts(t));
  const elementSet = new Set();
  parsedList.forEach((cMap) => Object.keys(cMap).forEach((el) => elementSet.add(el)));
  const elements = Array.from(elementSet);

  if (elements.length === 0) return null;

  const numRows = elements.length;
  const numCols = allTerms.length;

  const M = elements.map((el) =>
    parsedList.map((cMap, colIdx) => {
      const val = cMap[el] || 0;
      return makeFrac(colIdx < rTerms.length ? val : -val, 1);
    })
  );

  let pivotRow = 0;
  const pivotColForRow = [];

  for (let col = 0; col < numCols - 1 && pivotRow < numRows; col += 1) {
    let sel = pivotRow;
    while (sel < numRows && M[sel][col].n === 0) sel += 1;
    if (sel === numRows) continue;

    [M[pivotRow], M[sel]] = [M[sel], M[pivotRow]];
    const pivotVal = M[pivotRow][col];
    for (let c = col; c < numCols; c += 1) {
      M[pivotRow][c] = fracDiv(M[pivotRow][c], pivotVal);
    }

    for (let r = 0; r < numRows; r += 1) {
      if (r !== pivotRow && M[r][col].n !== 0) {
        const factor = M[r][col];
        for (let c = col; c < numCols; c += 1) {
          M[r][c] = fracSub(M[r][c], fracMul(factor, M[pivotRow][c]));
        }
      }
    }

    pivotColForRow.push({ row: pivotRow, col });
    pivotRow += 1;
  }

  const sol = new Array(numCols).fill(null).map(() => makeFrac(1, 1));
  const freeCol = numCols - 1;

  pivotColForRow.forEach(({ row, col }) => {
    sol[col] = makeFrac(-M[row][freeCol].n, M[row][freeCol].d);
  });

  if (sol.some((f) => f.n <= 0)) return null;

  const commonD = sol.reduce((acc, f) => lcm(acc, f.d), 1);
  const intCoeffs = sol.map((f) => Math.round((f.n * commonD) / f.d));
  const overallG = intCoeffs.reduce((acc, v) => gcd(acc, v), intCoeffs[0]);
  const finalCoeffs = intCoeffs.map((v) => v / overallG);

  const applyCoeff = (term, coeff) => {
    const stripped = term.replace(/^\d+\s*/, '');
    return coeff > 1 ? `${coeff}${stripped}` : stripped;
  };

  return {
    balancedReactants: rTerms.map((t, i) => applyCoeff(t, finalCoeffs[i])).join(' + '),
    balancedProducts: pTerms
      .map((t, i) => applyCoeff(t, finalCoeffs[rTerms.length + i]))
      .join(' + '),
    coefficients: finalCoeffs
  };
}

/**
 * ============================================================================
 * 2. AUTOMATIC OXIDATION NUMBER CALCULATOR
 * ============================================================================
 */
export function computeSpeciesOxidationStates(rawSpecies) {
  const clean = cleanMathLiveLatex(rawSpecies);
  const counts = parseChemicalFormulaCounts(clean);
  const els = Object.keys(counts);
  if (els.length === 0) return {};

  let netCharge = 0;
  const chargeMatch = clean.match(/\^\{\s*(\d*)([+-])\s*\}|\^([+-])/);
  if (chargeMatch) {
    const mag = chargeMatch[1] ? parseInt(chargeMatch[1], 10) : 1;
    const sign = (chargeMatch[2] || chargeMatch[3]) === '-' ? -1 : 1;
    netCharge = mag * sign;
  }

  if (els.length === 1) {
    return { [els[0]]: Math.round(netCharge / (counts[els[0]] || 1)) };
  }

  const ox = {};
  const known = {
    Li: 1, Na: 1, K: 1, Rb: 1, Cs: 1, Ag: 1,
    Be: 2, Mg: 2, Ca: 2, Sr: 2, Ba: 2, Zn: 2,
    Al: 3, F: -1
  };

  els.forEach((el) => {
    if (known[el] !== undefined) ox[el] = known[el];
  });

  if (counts.H !== undefined && ox.H === undefined) {
    const isMetalHydride = els.length === 2 && els.some((e) => e !== 'H' && known[e] > 0);
    ox.H = isMetalHydride ? -1 : 1;
  }

  if (counts.O !== undefined && ox.O === undefined) {
    const isPeroxide =
      els.length === 2 &&
      ((counts.H === 2 && counts.O === 2) || (counts.Na === 2 && counts.O === 2));
    ox.O = isPeroxide ? -1 : -2;
  }

  if (counts.O === undefined) {
    ['Cl', 'Br', 'I'].forEach((hal) => {
      if (
        counts[hal] !== undefined &&
        ox[hal] === undefined &&
        els.filter((e) => ox[e] === undefined).length > 1
      ) {
        ox[hal] = -1;
      }
    });
  }

  const unknowns = els.filter((e) => ox[e] === undefined);
  if (unknowns.length === 1) {
    const u = unknowns[0];
    let knownSum = 0;
    els.forEach((e) => {
      if (e !== u && ox[e] !== undefined) knownSum += counts[e] * ox[e];
    });
    ox[u] = Math.round((netCharge - knownSum) / counts[u]);
  } else if (unknowns.length === 2) {
    if (unknowns.includes('S') && counts.O) ox.S = 6;
    if (unknowns.includes('N') && counts.O) ox.N = 5;
    if (unknowns.includes('C') && counts.O) ox.C = 4;
    const rem = unknowns.find((e) => ox[e] === undefined);
    if (rem) {
      let knownSum = 0;
      els.forEach((e) => {
        if (e !== rem && ox[e] !== undefined) knownSum += counts[e] * ox[e];
      });
      ox[rem] = Math.round((netCharge - knownSum) / counts[rem]);
    }
  }

  return ox;
}

export function classifyElementColor(el, palette = DARK_THEME_ELEMENT_COLORS) {
  if (el === 'C') return palette.C;
  if (el === 'H') return palette.H;
  if (el === 'O') return palette.O;
  if (el === 'N') return palette.N;
  if (el === 'S') return palette.S;
  if (el === 'P') return palette.P;
  if (['F', 'Cl', 'Br', 'I'].includes(el)) return palette.HALOGEN;
  if (
    [
      'Na', 'K', 'Li', 'Mg', 'Ca', 'Ba', 'Fe', 'Cu', 'Zn',
      'Al', 'Mn', 'Cr', 'Ni', 'Pt', 'Pd', 'Ag', 'Au', 'Hg', 'Pb', 'V', 'Mo', 'U'
    ].includes(el)
  ) {
    return palette.METAL;
  }
  return null;
}

/**
 * ============================================================================
 * 3. NATIVE FABRIC.JS VECTOR EQUATION BUILDER (1:1 Font Parity with Editor!)
 * ============================================================================
 */
export function buildVectorFormulaPrimitives(
  rawStr,
  startX,
  centerY,
  fontSize,
  baseColor,
  colorizeElements = false,
  palette = DARK_THEME_ELEMENT_COLORS,
  showOxidationNumbers = false,
  fontFamily = CHEM_FONTS[0].id,
  fontWeight = 'normal',
  fontStyle = 'normal'
) {
  const { fabric } = window;
  const clean = cleanMathLiveLatex(rawStr);
  if (!clean) return { items: [], width: 0 };

  const items = [];
  let cursorX = startX;

  const speciesList = clean.split(/\s+\+\s+/);

  const addTextItem = (txt, x, y, fSize, color, weightOverride = null, originY = 'center') => {
    const tObj = new fabric.Text(String(txt), {
      left: x,
      top: y,
      fontFamily,
      fontSize: fSize,
      fontWeight: weightOverride || fontWeight,
      fontStyle,
      fill: color,
      originX: 'left',
      originY
    });
    items.push(tObj);
    return tObj.width || fSize * 0.56 * String(txt).length;
  };

  speciesList.forEach((speciesRaw, sIdx) => {
    if (sIdx > 0) {
      cursorX += fontSize * 0.28;
      const plusW = addTextItem('+', cursorX, centerY, fontSize * 0.92, baseColor);
      cursorX += plusW + fontSize * 0.28;
    }

    const oxMap = showOxidationNumbers ? computeSpeciesOxidationStates(speciesRaw) : {};
    let i = 0;
    const s = speciesRaw.trim();

    // Optional leading stoichiometric coefficient (e.g. 2H_2O)
    const coeffMatch = s.match(/^(\d+)\s*(?=[A-Za-z:(\[_^])/);
    if (coeffMatch) {
      const cStr = coeffMatch[1];
      const w = addTextItem(cStr, cursorX, centerY, fontSize, baseColor);
      cursorX += w + 2;
      i += coeffMatch[0].length;
    }

    while (i < s.length) {
      const rem = s.slice(i);

      if (rem.startsWith(' ')) {
        cursorX += fontSize * 0.24;
        i += 1;
        continue;
      }

      // 1. Nuclide / Isotope Prescripts: `_{Z}^{A}X` or `^{A}_{Z}X`
      const isotopeMatch =
        rem.match(/^_\{?(\d+)\}?\^\{?(\d+)\}?([A-Z][a-z]?)/) ||
        rem.match(/^\^\{?(\d+)\}?_\{?(\d+)\}?([A-Z][a-z]?)/);
      if (isotopeMatch) {
        const isSubFirst = rem.startsWith('_');
        const subDigits = isSubFirst ? isotopeMatch[1] : isotopeMatch[2];
        const supDigits = isSubFirst ? isotopeMatch[2] : isotopeMatch[1];
        const el = isotopeMatch[3];

        const supW = addTextItem(supDigits, cursorX, centerY - fontSize * 0.34, fontSize * 0.58, baseColor);
        const subW = addTextItem(subDigits, cursorX, centerY + fontSize * 0.28, fontSize * 0.58, baseColor);
        cursorX += Math.max(supW, subW) + 2;

        const elColor = colorizeElements ? classifyElementColor(el, palette) || baseColor : baseColor;
        const elW = addTextItem(el, cursorX, centerY, fontSize, elColor);
        cursorX += elW + 2;
        i += isotopeMatch[0].length;
        continue;
      }

      // 2. State symbols: (aq), (s), (l), (g)
      const stateMatch = rem.match(/^\((aq|s|l|g|UV)\)/i);
      if (stateMatch) {
        const w = addTextItem(stateMatch[0], cursorX, centerY, fontSize * 0.86, baseColor);
        cursorX += w + 3;
        i += stateMatch[0].length;
        continue;
      }

      // 3. Special Chemistry & Physics Tokens (\Delta, \downarrow, \uparrow, \curvearrowright, \equiv, °C)
      if (rem.startsWith('\\Delta') || rem.startsWith('Δ')) {
        const step = rem.startsWith('\\Delta') ? 6 : 1;
        const w = addTextItem('Δ', cursorX, centerY, fontSize * 0.94, baseColor);
        cursorX += w + 2;
        i += step;
        continue;
      }
      if (rem.startsWith('\\downarrow') || rem.startsWith('↓')) {
        const stepLen = rem.startsWith('\\downarrow') ? 10 : 1;
        const ax = cursorX + 7;
        const topY = centerY - fontSize * 0.4;
        const botY = centerY + fontSize * 0.42;
        items.push(
          new fabric.Path(
            `M ${ax} ${topY} L ${ax} ${botY} M ${ax - 4.5} ${botY - 6} L ${ax} ${botY} L ${ax + 4.5} ${botY - 6}`,
            { fill: 'transparent', stroke: baseColor, strokeWidth: 2.1, strokeLineCap: 'round', strokeLineJoin: 'round' }
          )
        );
        cursorX += 15;
        i += stepLen;
        continue;
      }
      if (rem.startsWith('\\uparrow') || rem.startsWith('↑')) {
        const stepLen = rem.startsWith('\\uparrow') ? 8 : 1;
        const ax = cursorX + 7;
        const topY = centerY - fontSize * 0.42;
        const botY = centerY + fontSize * 0.4;
        items.push(
          new fabric.Path(
            `M ${ax} ${botY} L ${ax} ${topY} M ${ax - 4.5} ${topY + 6} L ${ax} ${topY} L ${ax + 4.5} ${topY + 6}`,
            { fill: 'transparent', stroke: baseColor, strokeWidth: 2.1, strokeLineCap: 'round', strokeLineJoin: 'round' }
          )
        );
        cursorX += 15;
        i += stepLen;
        continue;
      }
      if (rem.startsWith('\\curvearrowright') || rem.startsWith('\\curvearrowleft')) {
        const isRight = rem.startsWith('\\curvearrowright');
        const stepLen = isRight ? 16 : 15;
        const x1 = cursorX + 2;
        const x2 = cursorX + 24;
        const midX = (x1 + x2) / 2;
        const arcY = centerY - fontSize * 0.52;
        const baseArcY = centerY - fontSize * 0.05;
        const tipX = isRight ? x2 : x1;
        const dir = isRight ? 1 : -1;
        items.push(
          new fabric.Path(
            `M ${x1} ${baseArcY} Q ${midX} ${arcY} ${x2} ${baseArcY}`,
            { fill: 'transparent', stroke: '#ef4444', strokeWidth: 2.1, strokeLineCap: 'round' }
          ),
          new fabric.Path(
            `M ${tipX - dir * 5.5} ${baseArcY - 4} L ${tipX} ${baseArcY + 1} L ${tipX - dir * 2} ${baseArcY - 6.5} Z`,
            { fill: '#ef4444', stroke: '#ef4444', strokeWidth: 1 }
          )
        );
        cursorX += 28;
        i += stepLen;
        continue;
      }
      if (rem.startsWith('\\equiv') || rem.startsWith('≡')) {
        const stepLen = rem.startsWith('\\equiv') ? 6 : 1;
        const bondW = fontSize * 0.58;
        const x1 = cursorX + 2;
        const x2 = x1 + bondW;
        items.push(
          new fabric.Path(
            `M ${x1} ${centerY - 4} L ${x2} ${centerY - 4} M ${x1} ${centerY} L ${x2} ${centerY} M ${x1} ${centerY + 4} L ${x2} ${centerY + 4}`,
            { fill: 'transparent', stroke: baseColor, strokeWidth: 2, strokeLineCap: 'round' }
          )
        );
        cursorX += bondW + 5;
        i += stepLen;
        continue;
      }
      if (rem.startsWith('\\bullet') || rem.startsWith('•')) {
        const stepLen = rem.startsWith('\\bullet') ? 7 : 1;
        const r = Math.max(2.4, fontSize * 0.1);
        items.push(
          new fabric.Circle({
            left: cursorX + r + 1,
            top: centerY - fontSize * 0.12,
            radius: r,
            fill: '#f59e0b',
            originX: 'center',
            originY: 'center'
          })
        );
        cursorX += r * 2 + 4;
        i += stepLen;
        continue;
      }

      // 4. Lone Pair Syntax `:Atom:` or `:Atom`
      const lonePairMatch = rem.match(/^:([A-Z][a-z]?)(:?)/);
      if (lonePairMatch) {
        const el = lonePairMatch[1];
        const hasBottom = Boolean(lonePairMatch[2]);
        const elColor = colorizeElements ? classifyElementColor(el, palette) || baseColor : baseColor;
        const w = addTextItem(el, cursorX, centerY, fontSize, elColor);
        const midX = cursorX + w / 2;
        const dotR = Math.max(2.2, fontSize * 0.09);
        const dotGap = Math.max(3.2, fontSize * 0.15);
        const topY = centerY - fontSize * 0.54;

        items.push(
          new fabric.Circle({ left: midX - dotGap, top: topY, radius: dotR, fill: '#f59e0b', originX: 'center', originY: 'center' }),
          new fabric.Circle({ left: midX + dotGap, top: topY, radius: dotR, fill: '#f59e0b', originX: 'center', originY: 'center' })
        );

        if (hasBottom) {
          const botY = centerY + fontSize * 0.54;
          items.push(
            new fabric.Circle({ left: midX - dotGap, top: botY, radius: dotR, fill: '#f59e0b', originX: 'center', originY: 'center' }),
            new fabric.Circle({ left: midX + dotGap, top: botY, radius: dotR, fill: '#f59e0b', originX: 'center', originY: 'center' })
          );
        }

        cursorX += w + 2;
        if (showOxidationNumbers && oxMap[el] !== undefined) {
          const oxStr = oxMap[el] === 0 ? '0' : oxMap[el] > 0 ? `+${oxMap[el]}` : `${oxMap[el]}`;
          const oxW = addTextItem(oxStr, cursorX, centerY - fontSize * 0.38, fontSize * 0.52, '#d97706', 'bold');
          cursorX += oxW + 1;
        }
        i += lonePairMatch[0].length;
        continue;
      }

      // 5. Covalent Single (`-` or `—`) or Double (`=`) Bonds
      if (rem[0] === '-' || rem[0] === '—' || rem[0] === '=') {
        const isNegativeNumber = rem[0] === '-' && /^-\d/.test(rem);
        if (!isNegativeNumber) {
          const isDouble = rem[0] === '=';
          const bondW = fontSize * 0.54;
          const x1 = cursorX + 2;
          const x2 = x1 + bondW;
          if (isDouble) {
            items.push(
              new fabric.Path(
                `M ${x1} ${centerY - 3} L ${x2} ${centerY - 3} M ${x1} ${centerY + 3} L ${x2} ${centerY + 3}`,
                { fill: 'transparent', stroke: baseColor, strokeWidth: 2, strokeLineCap: 'round' }
              )
            );
          } else {
            items.push(
              new fabric.Path(`M ${x1} ${centerY} L ${x2} ${centerY}`, {
                fill: 'transparent',
                stroke: baseColor,
                strokeWidth: 2.1,
                strokeLineCap: 'round'
              })
            );
          }
          cursorX += bondW + 4;
          i += 1;
          continue;
        }
      }

      // 6. Subscript (`_2` or `_{12}`)
      const subMatch = rem.match(/^_\{?([0-9a-zA-Z+-]+)\}?/);
      if (subMatch) {
        const subW = addTextItem(
          subMatch[1],
          cursorX,
          centerY + fontSize * 0.28,
          fontSize * 0.62,
          baseColor
        );
        cursorX += subW + 1.5;
        i += subMatch[0].length;
        continue;
      }

      // 7. Superscript / Ion Charge (`^+`, `^-`, `^{2+}`, `^{\delta+}`)
      const supMatch = rem.match(/^\^\{?(\\delta[+-]|[0-9]*[+-]|[0-9]+|°)\}?/);
      if (supMatch) {
        const rawSup = supMatch[1].replace('\\delta', 'δ');
        const supW = addTextItem(
          rawSup,
          cursorX,
          centerY - fontSize * 0.35,
          fontSize * 0.6,
          baseColor
        );
        cursorX += supW + 1.5;
        i += supMatch[0].length;
        continue;
      }

      // 8. Chemical Element Symbol
      const elMatch = rem.match(
        /^(Cl|Br|Na|Mg|Ca|Fe|Cu|Zn|Al|Mn|Cr|Ni|Pt|Pd|Ag|Au|Hg|Pb|Mo|Li|Ba|He|Ne|Ar|Kr|Xe|[A-Z][a-z]?)/
      );
      if (elMatch) {
        const el = elMatch[1];
        const elColor = colorizeElements ? classifyElementColor(el, palette) || baseColor : baseColor;
        const elW = addTextItem(el, cursorX, centerY, fontSize, elColor);
        let nextX = cursorX + elW;
        i += el.length;

        // Check for immediate subscript
        let subWidth = 0;
        const afterEl = s.slice(i);
        const immSubMatch = afterEl.match(/^(?:_\{?(\d+)\}?|(\d+))/);
        if (immSubMatch) {
          const digits = immSubMatch[1] || immSubMatch[2];
          subWidth = addTextItem(
            digits,
            nextX + 1,
            centerY + fontSize * 0.28,
            fontSize * 0.62,
            baseColor
          );
          i += immSubMatch[0].length;
        }

        // Check for immediate superscript ion charge (e.g. Ag^+, Cu^{2+})
        let supWidth = 0;
        const afterSub = s.slice(i);
        const immSupMatch = afterSub.match(/^\^\{?([0-9]*[+-])\}?/);
        if (immSupMatch) {
          supWidth = addTextItem(
            immSupMatch[1],
            nextX + 1,
            centerY - fontSize * 0.35,
            fontSize * 0.6,
            baseColor
          );
          i += immSupMatch[0].length;
        }

        // Oxidation number on upper-right if enabled
        let oxWidth = 0;
        if (showOxidationNumbers && oxMap[el] !== undefined && !immSupMatch) {
          const oxVal = oxMap[el];
          const oxStr = oxVal === 0 ? '0' : oxVal > 0 ? `+${oxVal}` : `${oxVal}`;
          const oxColor = oxVal > 0 ? '#d97706' : oxVal < 0 ? '#0284c7' : '#16a34a';
          oxWidth = addTextItem(
            oxStr,
            nextX + 1,
            centerY - fontSize * 0.38,
            fontSize * 0.52,
            oxColor,
            'bold'
          );
        }

        cursorX = nextX + Math.max(subWidth, supWidth, oxWidth) + 2;
        continue;
      }

      // 9. Degree symbol or plain characters
      const ch = rem[0];
      const w = addTextItem(ch, cursorX, centerY, fontSize * 0.92, baseColor);
      cursorX += w + 1;
      i += 1;
    }
  });

  return {
    items,
    width: Math.max(8, cursorX - startX)
  };
}

/**
 * Builds the Native Vector Reaction Arrow + Above/Below Conditions
 */
export function buildVectorReactionArrowPrimitives(
  arrowType,
  rawAbove,
  rawBelow,
  boxAbove,
  boxBelow,
  startX,
  centerY,
  fontSize,
  baseColor,
  colorizeElements,
  palette,
  fontFamily = CHEM_FONTS[0].id,
  fontWeight = 'normal',
  fontStyle = 'normal'
) {
  const { fabric } = window;
  const items = [];
  const condFontSize = Math.max(12, Math.round(fontSize * 0.64));

  const tempAbove = buildVectorFormulaPrimitives(
    rawAbove,
    0,
    0,
    condFontSize,
    baseColor,
    colorizeElements,
    palette,
    false,
    fontFamily,
    fontWeight,
    fontStyle
  );
  const tempBelow = buildVectorFormulaPrimitives(
    rawBelow,
    0,
    0,
    condFontSize,
    baseColor,
    colorizeElements,
    palette,
    false,
    fontFamily,
    fontWeight,
    fontStyle
  );

  const arrowWidth = Math.max(
    fontSize * 2.5,
    tempAbove.width + (boxAbove ? 28 : 18),
    tempBelow.width + (boxBelow ? 28 : 18)
  );

  const x1 = startX;
  const x2 = startX + arrowWidth;
  const midX = (x1 + x2) / 2;

  if (tempAbove.items.length > 0) {
    const aboveY = centerY - fontSize * 0.78;
    const aboveStartX = midX - tempAbove.width / 2;
    const realAbove = buildVectorFormulaPrimitives(
      rawAbove,
      aboveStartX,
      aboveY,
      condFontSize,
      baseColor,
      colorizeElements,
      palette,
      false,
      fontFamily,
      fontWeight,
      fontStyle
    );
    if (boxAbove) {
      const padX = 7;
      const padY = 4;
      const boxH = condFontSize + padY * 2;
      items.push(
        new fabric.Rect({
          left: aboveStartX - padX,
          top: aboveY - boxH / 2,
          width: realAbove.width + padX * 2,
          height: boxH,
          rx: 4,
          ry: 4,
          fill: 'transparent',
          stroke: baseColor,
          strokeWidth: 1.4
        })
      );
    }
    items.push(...realAbove.items);
  }

  if (tempBelow.items.length > 0) {
    const belowY = centerY + fontSize * 0.76;
    const belowStartX = midX - tempBelow.width / 2;
    const realBelow = buildVectorFormulaPrimitives(
      rawBelow,
      belowStartX,
      belowY,
      condFontSize,
      baseColor,
      colorizeElements,
      palette,
      false,
      fontFamily,
      fontWeight,
      fontStyle
    );
    if (boxBelow) {
      const padX = 7;
      const padY = 4;
      const boxH = condFontSize + padY * 2;
      items.push(
        new fabric.Rect({
          left: belowStartX - padX,
          top: belowY - boxH / 2,
          width: realBelow.width + padX * 2,
          height: boxH,
          rx: 4,
          ry: 4,
          fill: 'transparent',
          stroke: baseColor,
          strokeWidth: 1.4
        })
      );
    }
    items.push(...realBelow.items);
  }

  const sw = Math.max(2.0, fontSize * 0.075);
  const headL = Math.max(7.5, fontSize * 0.28);
  const headW = Math.max(4.5, fontSize * 0.18);

  if (arrowType === 'equilibrium' || arrowType === 'rev-precip') {
    const gap = Math.max(3.2, fontSize * 0.12);
    const topY = centerY - gap;
    const botY = centerY + gap;
    const harpoonSvg = [
      `M ${x1} ${topY} L ${x2} ${topY} L ${x2 - headL} ${topY - headW}`,
      `M ${x2} ${botY} L ${x1} ${botY} L ${x1 + headL} ${botY + headW}`
    ].join(' ');
    items.push(
      new fabric.Path(harpoonSvg, {
        fill: 'transparent',
        stroke: baseColor,
        strokeWidth: sw,
        strokeLineCap: 'round',
        strokeLineJoin: 'round'
      })
    );
  } else if (arrowType === 'double-arrows') {
    const gap = Math.max(3.4, fontSize * 0.13);
    const topY = centerY - gap;
    const botY = centerY + gap;
    const dblSvg = [
      `M ${x1} ${topY} L ${x2} ${topY}`,
      `M ${x2 - headL} ${topY - headW * 0.85} L ${x2} ${topY} L ${x2 - headL} ${topY + headW * 0.85}`,
      `M ${x2} ${botY} L ${x1} ${botY}`,
      `M ${x1 + headL} ${botY - headW * 0.85} L ${x1} ${botY} L ${x1 + headL} ${botY + headW * 0.85}`
    ].join(' ');
    items.push(
      new fabric.Path(dblSvg, {
        fill: 'transparent',
        stroke: baseColor,
        strokeWidth: sw,
        strokeLineCap: 'round',
        strokeLineJoin: 'round'
      })
    );
  } else if (arrowType === 'resonance') {
    const resSvg = [
      `M ${x1} ${centerY} L ${x2} ${centerY}`,
      `M ${x1 + headL} ${centerY - headW} L ${x1} ${centerY} L ${x1 + headL} ${centerY + headW}`,
      `M ${x2 - headL} ${centerY - headW} L ${x2} ${centerY} L ${x2 - headL} ${centerY + headW}`
    ].join(' ');
    items.push(
      new fabric.Path(resSvg, {
        fill: 'transparent',
        stroke: baseColor,
        strokeWidth: sw,
        strokeLineCap: 'round',
        strokeLineJoin: 'round'
      })
    );
  } else if (arrowType === 'retrosynthesis') {
    const gap = 3.2;
    const retroSvg = [
      `M ${x1} ${centerY - gap} L ${x2 - headL * 0.4} ${centerY - gap}`,
      `M ${x1} ${centerY + gap} L ${x2 - headL * 0.4} ${centerY + gap}`,
      `M ${x2 - headL} ${centerY - headW * 1.25} L ${x2} ${centerY} L ${x2 - headL} ${centerY + headW * 1.25}`
    ].join(' ');
    items.push(
      new fabric.Path(retroSvg, {
        fill: 'transparent',
        stroke: baseColor,
        strokeWidth: sw,
        strokeLineCap: 'round',
        strokeLineJoin: 'round'
      })
    );
  } else if (arrowType === 'backward') {
    const bwdSvg = [
      `M ${x2} ${centerY} L ${x1} ${centerY}`,
      `M ${x1 + headL} ${centerY - headW} L ${x1} ${centerY} L ${x1 + headL} ${centerY + headW}`
    ].join(' ');
    items.push(
      new fabric.Path(bwdSvg, {
        fill: 'transparent',
        stroke: baseColor,
        strokeWidth: sw,
        strokeLineCap: 'round',
        strokeLineJoin: 'round'
      })
    );
  } else {
    const fwdSvg = [
      `M ${x1} ${centerY} L ${x2} ${centerY}`,
      `M ${x2 - headL} ${centerY - headW} L ${x2} ${centerY} L ${x2 - headL} ${centerY + headW}`
    ].join(' ');
    items.push(
      new fabric.Path(fwdSvg, {
        fill: 'transparent',
        stroke: baseColor,
        strokeWidth: sw,
        strokeLineCap: 'round',
        strokeLineJoin: 'round'
      })
    );
  }

  return {
    items,
    width: arrowWidth
  };
}

/**
 * Master Native Vector Chemical Group Assembler
 * Supports both standalone chemical formulas (`hasReactionArrow === false`) and full/partial reactions!
 */
export function buildNativeVectorChemicalGroup(chemMeta, baseColor) {
  const { fabric } = window;
  const partMode = chemMeta.insertPartMode || 'full';
  const fontSize = Number(chemMeta.fontSize) || 28;
  const fontFamily = chemMeta.fontFamily || CHEM_FONTS[0].id;
  const fontWeight = chemMeta.fontWeight || 'normal';
  const fontStyle = chemMeta.fontStyle || 'normal';
  const colorizeOn = Boolean(chemMeta.colorizeElements);
  const palette = chemMeta.elementColors || DARK_THEME_ELEMENT_COLORS;
  const oxOn = Boolean(chemMeta.showOxidationNumbers);

  const hasArrow =
    chemMeta.hasReactionArrow !== undefined
      ? Boolean(chemMeta.hasReactionArrow)
      : Boolean(chemMeta.products || chemMeta.aboveArrow || chemMeta.belowArrow || chemMeta.arrowType !== 'none');

  const rawReactants = chemMeta.reactants || '';
  let rawProducts = chemMeta.products || '';
  const arrowType = chemMeta.arrowType || 'forward';

  if (
    hasArrow &&
    (arrowType === 'rev-precip' || arrowType === 'fwd-precip') &&
    !rawProducts.includes('\\downarrow') &&
    !rawProducts.includes('↓')
  ) {
    rawProducts = `${rawProducts} \\downarrow`;
  } else if (
    hasArrow &&
    arrowType === 'fwd-gas' &&
    !rawProducts.includes('\\uparrow') &&
    !rawProducts.includes('↑')
  ) {
    rawProducts = `${rawProducts} \\uparrow`;
  }

  const allItems = [];
  let cursorX = 0;
  const centerY = 0;

  // Standalone formula (or Reactants Only)
  if (!hasArrow && partMode === 'full') {
    const standaloneBuilt = buildVectorFormulaPrimitives(
      rawReactants,
      cursorX,
      centerY,
      fontSize,
      baseColor,
      colorizeOn,
      palette,
      oxOn,
      fontFamily,
      fontWeight,
      fontStyle
    );
    allItems.push(...standaloneBuilt.items);
  } else {
    if (partMode === 'full' || partMode === 'reactants') {
      const rBuilt = buildVectorFormulaPrimitives(
        rawReactants,
        cursorX,
        centerY,
        fontSize,
        baseColor,
        colorizeOn,
        palette,
        oxOn,
        fontFamily,
        fontWeight,
        fontStyle
      );
      allItems.push(...rBuilt.items);
      cursorX += rBuilt.width;
    }

    if (partMode === 'full' && hasArrow) {
      cursorX += fontSize * 0.45;
    }

    if ((partMode === 'full' && hasArrow) || partMode === 'arrow') {
      const aBuilt = buildVectorReactionArrowPrimitives(
        arrowType === 'none' ? 'forward' : arrowType,
        chemMeta.aboveArrow || '',
        chemMeta.belowArrow || '',
        Boolean(chemMeta.boxAbove),
        Boolean(chemMeta.boxBelow),
        cursorX,
        centerY,
        fontSize,
        baseColor,
        colorizeOn,
        palette,
        fontFamily,
        fontWeight,
        fontStyle
      );
      allItems.push(...aBuilt.items);
      cursorX += aBuilt.width;
    }

    if (partMode === 'full' && hasArrow && rawProducts) {
      cursorX += fontSize * 0.45;
    }

    if ((partMode === 'full' && hasArrow && rawProducts) || partMode === 'products') {
      const pBuilt = buildVectorFormulaPrimitives(
        rawProducts || rawReactants,
        cursorX,
        centerY,
        fontSize,
        baseColor,
        colorizeOn,
        palette,
        oxOn,
        fontFamily,
        fontWeight,
        fontStyle
      );
      allItems.push(...pBuilt.items);
      cursorX += pBuilt.width;
    }
  }

  const cleanDeltaH = cleanMathLiveLatex(chemMeta.deltaH || '');
  if (cleanDeltaH && (partMode === 'full' || partMode === 'products')) {
    cursorX += fontSize * 0.65;
    const dhFontSize = Math.round(fontSize * 0.78);
    const dhBuilt = buildVectorFormulaPrimitives(
      cleanDeltaH,
      cursorX + (chemMeta.boxDeltaH ? 8 : 0),
      centerY,
      dhFontSize,
      baseColor,
      false,
      palette,
      false,
      fontFamily,
      fontWeight,
      fontStyle
    );
    if (chemMeta.boxDeltaH) {
      const boxH = dhFontSize + 12;
      allItems.push(
        new fabric.Rect({
          left: cursorX,
          top: centerY - boxH / 2,
          width: dhBuilt.width + 16,
          height: boxH,
          rx: 5,
          ry: 5,
          fill: 'transparent',
          stroke: baseColor,
          strokeWidth: 1.4
        })
      );
    }
    allItems.push(...dhBuilt.items);
  }

  if (allItems.length === 0) return null;

  return new fabric.Group(allItems, {
    objectCaching: false,
    noScaleCache: true
  });
}

/**
 * Configures `<math-field>` so native mouse clicks & drag selections work without
 * being blocked by capture-phase `stopPropagation()`.
 */
export function configureInteractiveMathField(mf, onFocusCallback = null) {
  if (!mf || mf.__omniNativeMouseConfigured) return;
  mf.__omniNativeMouseConfigured = true;

  const applySettings = () => {
    try {
      mf.smartMode = false;
      mf.smartFence = false;
      mf.smartSuperscript = false;
      mf.letterShapeStyle = 'upright';
      mf.mathVirtualKeyboardPolicy = 'manual';
      if (mf.shadowRoot && !mf.shadowRoot.getElementById('omni-mf-latin-modern-style')) {
        const s = document.createElement('style');
        s.id = 'omni-mf-latin-modern-style';
        s.textContent = `
          :host {
            font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', 'Times New Roman', serif !important;
          }
          * {
            user-select: text !important;
            -webkit-user-select: text !important;
            touch-action: auto !important;
          }
          .ML__content, .ML__base, .ML__mathlive, .ML__strut {
            cursor: text !important;
            pointer-events: auto !important;
            font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', 'Times New Roman', serif !important;
          }
          /* Style placeholder boxes with green dotted outline like Reference Images 2 & 3 */
          .ML__placeholder {
            border: 1.5px dotted #16a34a !important;
            background: rgba(34, 197, 94, 0.08) !important;
            color: #15803d !important;
            border-radius: 3px !important;
            padding: 0 3px !important;
          }
        `;
        mf.shadowRoot.appendChild(s);
      }
    } catch (_) {}
  };

  applySettings();
  if (window.customElements && window.customElements.whenDefined) {
    window.customElements.whenDefined('math-field').then(applySettings);
  }

  // Stop propagation ONLY in bubble phase so OmniBoard's canvas doesn't steal the event,
  // while `<math-field>`'s internal shadow DOM receives the exact click coordinates!
  mf.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    applySettings();
    if (typeof onFocusCallback === 'function') onFocusCallback();
  });

  mf.addEventListener('mousedown', (e) => {
    e.stopPropagation();
  });

  mf.addEventListener('click', (e) => {
    e.stopPropagation();
  });
}

function makeWindowDraggable(windowEl, handleEl) {
  if (!windowEl || !handleEl) return;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let origLeft = 0;
  let origTop = 0;

  handleEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, input, select, math-field')) return;
    dragging = true;
    const rect = windowEl.getBoundingClientRect();
    windowEl.style.transform = 'none';
    windowEl.style.left = `${rect.left}px`;
    windowEl.style.top = `${rect.top}px`;
    windowEl.style.bottom = 'auto';
    windowEl.style.right = 'auto';
    startX = e.clientX;
    startY = e.clientY;
    origLeft = rect.left;
    origTop = rect.top;
    handleEl.setPointerCapture?.(e.pointerId);
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    windowEl.style.left = `${Math.max(8, Math.min(window.innerWidth - 120, origLeft + dx))}px`;
    windowEl.style.top = `${Math.max(8, Math.min(window.innerHeight - 60, origTop + dy))}px`;
  });

  window.addEventListener('pointerup', () => {
    dragging = false;
  });
}

function injectChemicalRibbonStyles() {
  document.getElementById('omniboard-chem-equation-styles')?.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-chem-equation-styles';
  style.textContent = `
    .chem-ribbon-modal {
      position: fixed;
      left: 50%;
      top: 46%;
      transform: translate(-50%, -50%);
      width: min(860px, 96vw);
      background: #e2e8f0;
      color: #0f172a;
      border: 2px solid #475569;
      border-radius: 14px;
      z-index: 9450;
      display: flex;
      flex-direction: column;
      box-shadow: 0 26px 65px rgba(0, 0, 0, 0.65);
      overflow: hidden;
      font-family: var(--font-sans);
    }

    /* Top Title & Tab Strip (Matches Reference Images 2 & 3) */
    .chem-ribbon-topstrip {
      background: linear-gradient(180deg, #334155 0%, #1e293b 100%);
      padding: 6px 10px 0 10px;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 6px;
      cursor: grab;
      border-bottom: 1px solid #94a3b8;
    }

    .chem-ribbon-tabs {
      display: flex;
      align-items: flex-end;
      gap: 4px;
      flex-wrap: wrap;
    }

    .chem-ribbon-tab {
      background: linear-gradient(180deg, #64748b 0%, #475569 100%);
      color: #f8fafc;
      border: 1px solid #334155;
      border-bottom: none;
      border-radius: 7px 7px 0 0;
      padding: 5px 13px;
      font-family: 'Latin Modern Math', 'Cambria Math', Georgia, serif;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.12s ease;
    }

    .chem-ribbon-tab:hover {
      background: linear-gradient(180deg, #94a3b8 0%, #64748b 100%);
    }

    .chem-ribbon-tab.active {
      background: linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%);
      color: #1e293b;
      border-color: #94a3b8;
      box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.15);
    }

    .chem-ribbon-close-btn {
      background: rgba(239, 68, 68, 0.85);
      color: #ffffff;
      border: 1px solid #b91c1c;
      border-radius: 6px;
      width: 28px;
      height: 26px;
      font-size: 13px;
      font-weight: 800;
      cursor: pointer;
      margin-bottom: 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .chem-ribbon-close-btn:hover {
      background: #dc2626;
    }

    /* Ribbon Toolbar Body */
    .chem-ribbon-body {
      background: linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%);
      border-bottom: 1px solid #94a3b8;
      padding: 8px 10px;
      min-height: 92px;
      display: flex;
      align-items: stretch;
    }

    .chem-ribbon-panel {
      display: flex;
      align-items: stretch;
      flex-wrap: wrap;
      gap: 6px;
      width: 100%;
    }

    .chem-ribbon-group {
      display: flex;
      align-items: center;
      gap: 4px;
      padding-right: 8px;
      border-right: 1px solid #cbd5e1;
    }
    .chem-ribbon-group:last-child {
      border-right: none;
      padding-right: 0;
    }

    .chem-ribbon-grid {
      display: grid;
      gap: 3px;
    }
    .chem-ribbon-grid.cols-2 { grid-template-columns: repeat(2, auto); }
    .chem-ribbon-grid.cols-3 { grid-template-columns: repeat(3, auto); }
    .chem-ribbon-grid.cols-4 { grid-template-columns: repeat(4, auto); }
    .chem-ribbon-grid.cols-6 { grid-template-columns: repeat(6, auto); }

    .chem-rbtn {
      background: rgba(255, 255, 255, 0.75);
      color: #0f172a;
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      min-width: 32px;
      height: 27px;
      padding: 0 7px;
      font-family: 'Latin Modern Math', 'Cambria Math', 'Times New Roman', serif;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 3px;
      transition: all 0.1s ease;
    }
    .chem-rbtn:hover {
      background: #dbeafe;
      border-color: #3b82f6;
      color: #1d4ed8;
    }
    .chem-rbtn.active {
      background: #2563eb;
      border-color: #1d4ed8;
      color: #ffffff;
    }
    .chem-rbtn.tall {
      height: 40px;
      min-width: 44px;
      flex-direction: column;
      line-height: 1;
      padding: 2px 6px;
    }

    /* Green Dotted Placeholder Slot Icon inside Ribbon Buttons (Matches Images 2 & 3) */
    .chem-green-slot {
      display: inline-block;
      width: 7px;
      height: 8px;
      border: 1.4px solid #16a34a;
      background: rgba(34, 197, 94, 0.16);
      border-radius: 1.5px;
    }

    .chem-font-select,
    .chem-size-select {
      background: #ffffff;
      color: #0f172a;
      border: 1px solid #94a3b8;
      border-radius: 5px;
      height: 28px;
      padding: 0 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      outline: none;
    }

    /* White Spacious WYSIWYG Formula Canvas (Matches Reference Images 2 & 3) */
    .chem-wysiwyg-stage {
      background: #ffffff;
      padding: 16px 20px;
      min-height: 138px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      border-bottom: 1px solid #cbd5e1;
      cursor: text;
      position: relative;
    }

    .chem-wysiwyg-stage math-field {
      width: 100%;
      min-height: 84px;
      font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', 'Times New Roman', serif !important;
      font-size: 34px;
      color: #0f172a !important;
      background: transparent !important;
      border: none;
      outline: none;
      cursor: text !important;
      user-select: text !important;
      -webkit-user-select: text !important;
      --caret-color: #2563eb;
      --selection-background-color: rgba(37, 99, 235, 0.22);
      --selection-color: #0f172a;
      --contains-highlight-background-color: rgba(22, 163, 74, 0.08);
    }

    .chem-wysiwyg-stage math-field::part(virtual-keyboard-toggle),
    .chem-wysiwyg-stage math-field::part(menu-toggle) {
      display: none !important;
    }

    .chem-stage-hint {
      position: absolute;
      bottom: 6px;
      right: 12px;
      font-size: 11px;
      color: #64748b;
      pointer-events: none;
    }

    /* Bottom Modular Action Bar */
    .chem-ribbon-footer {
      background: #f1f5f9;
      padding: 9px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }

    .chem-footer-btn {
      background: #ffffff;
      color: #1e293b;
      border: 1px solid #94a3b8;
      border-radius: 7px;
      height: 32px;
      padding: 0 11px;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: all 0.12s ease;
    }
    .chem-footer-btn:hover:not(:disabled) {
      background: #e2e8f0;
      border-color: #475569;
    }
    .chem-footer-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .chem-footer-btn.primary {
      background: #2563eb;
      color: #ffffff;
      border-color: #1d4ed8;
    }
    .chem-footer-btn.primary:hover {
      background: #1d4ed8;
    }
    .chem-footer-btn.active-toggle {
      background: #dcfce7;
      color: #166534;
      border-color: #22c55e;
    }

    /* Skeletal Builder inside Tab 5 */
    .skeletal-ribbon-stage {
      width: 100%;
      height: 155px;
      background: #0f172a;
      border: 1px solid #475569;
      border-radius: 8px;
      cursor: crosshair;
      display: block;
    }

    /* Floating On-Canvas Edit Bar */
    .omni-chem-floating-edit-bar {
      position: fixed;
      z-index: 885;
      background: rgba(15, 23, 42, 0.95);
      border: 1.5px solid #10b981;
      border-radius: 999px;
      padding: 4px 10px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.55);
    }
  `;
  document.head.appendChild(style);
}

export class ChemicalEquationsFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.onToast = omniApp.showStatusToast;

    this.editingChemTarget = null;
    this.activeTab = 'chem'; // 'chem' | 'arrows' | 'scripts' | 'brackets' | 'skeletal' | 'presets'

    this.selectedFontFamily = CHEM_FONTS[0].id;
    this.selectedFontSize = 28;
    this.isBold = false;
    this.isItalic = false;
    this.colorizeElements = false; // Default false so equations match textbook black/white serif unless toggled
    this.showOxidationNumbers = false;
    this.autoContrast = true;
    this.customBaseColor = '#1e293b';
    this.elementColors = { ...DARK_THEME_ELEMENT_COLORS };

    this.skeletalChainLength = 6;
    this.skeletalNodes = [];
    this.skeletalBonds = [];
    this.selectedSkeletalNodeIdx = 0;

    ensureChemPropsRegistered();
    loadLatinModernMathFontStylesheet();
    injectChemicalRibbonStyles();
    this.injectDockAndTrayButtons();
    this.injectChemRibbonModal();
    this.injectFloatingOnCanvasEditBar();
    this.generateZigzagSkeletalChain(6);
    this.bindCanvasAndThemeEvents();
  }

  injectDockAndTrayButtons() {
    document.getElementById('btn-dock-chem-eq')?.remove();
    document.getElementById('btn-more-chem-eq')?.remove();

    const dockTools = document.querySelector('#main-dock .dock-tools');
    if (dockTools) {
      const chemBtn = document.createElement('button');
      chemBtn.type = 'button';
      chemBtn.id = 'btn-dock-chem-eq';
      chemBtn.className = 'dock-tool-btn';
      chemBtn.title = 'Chemical Formula & Reaction Ribbon Studio (Latin Modern Math)';
      chemBtn.innerHTML = `
        <span class="tool-icon">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/></svg>
        </span>
        <span class="tool-name">Chem</span>
      `;

      const moreBtn = document.getElementById('btn-dock-more-tools');
      if (moreBtn) {
        chemBtn.classList.add('hidden');
        dockTools.insertBefore(chemBtn, moreBtn);
      } else {
        dockTools.appendChild(chemBtn);
      }

      chemBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openChemModal(null);
      });
    }

    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray) {
      const trayBtn = document.createElement('button');
      trayBtn.type = 'button';
      trayBtn.id = 'btn-more-chem-eq';
      trayBtn.className = 'omni-more-tray-item';
      trayBtn.innerHTML = `
        <span class="omni-more-item-left">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/></svg>
          <span>Chemistry &amp; Formula Studio</span>
        </span>
        <span class="omni-more-shortcut">H₂O</span>
      `;
      trayBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.openChemModal(null);
      });

      const mathItem = moreTray.querySelector('[data-more-tool="math"]');
      if (mathItem && mathItem.nextSibling) {
        moreTray.insertBefore(trayBtn, mathItem.nextSibling);
      } else {
        moreTray.appendChild(trayBtn);
      }
    }
  }

  injectFloatingOnCanvasEditBar() {
    document.getElementById('omni-chem-floating-edit-bar')?.remove();

    const bar = document.createElement('div');
    bar.id = 'omni-chem-floating-edit-bar';
    bar.className = 'omni-chem-floating-edit-bar hidden';
    bar.innerHTML = `
      <button type="button" id="btn-canvas-edit-chem" class="top-pill-btn top-pill-blue" style="height:26px;padding:0 10px;font-size:11px;">
        ✏️ Edit Formula / Reaction
      </button>
      <button type="button" id="btn-canvas-toggle-ox" class="top-pill-btn" style="height:26px;padding:0 10px;font-size:11px;" title="Show/Hide Upper-Right Oxidation Numbers">
        🔢 Ox. States: OFF
      </button>
      <button type="button" id="btn-canvas-toggle-chem-color" class="top-pill-btn" style="height:26px;padding:0 10px;font-size:11px;" title="Toggle Element Colors">
        🎨 Colors: OFF
      </button>
    `;
    document.body.appendChild(bar);
    this.floatingEditBarEl = bar;
    this.floatingOxBtnEl = document.getElementById('btn-canvas-toggle-ox');
    this.floatingColorBtnEl = document.getElementById('btn-canvas-toggle-chem-color');

    document.getElementById('btn-canvas-edit-chem')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (!active || active.omniLocked) return;
      if (active.omniType === 'skeletal-structure' && active.chemMeta?.skeletalNodes) {
        this.openSkeletalEditorForObject(active);
      } else if (isChemicalEquationObject(active)) {
        this.openChemModal(active);
      }
    });

    this.floatingOxBtnEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (!active || !active.chemMeta || active.omniLocked) return;
      this.rebuildCanvasChemObjectWithPatch(active, {
        showOxidationNumbers: !active.chemMeta.showOxidationNumbers
      });
    });

    this.floatingColorBtnEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      const active = this.canvas.getActiveObject();
      if (!active || !active.chemMeta || active.omniLocked) return;
      this.rebuildCanvasChemObjectWithPatch(active, {
        colorizeElements: !active.chemMeta.colorizeElements
      });
    });
  }

  syncFloatingEditBarPosition() {
    if (!this.floatingEditBarEl) return;
    const active = this.canvas.getActiveObject();
    if (!active || !isChemicalEquationObject(active) || active.omniLocked) {
      this.floatingEditBarEl.classList.add('hidden');
      return;
    }

    const isFormula = Boolean(
      active.chemMeta &&
        (active.chemMeta.reactants ||
          active.chemMeta.products ||
          active.chemMeta.aboveArrow ||
          active.chemMeta.unifiedLatex)
    );
    if (this.floatingOxBtnEl) {
      this.floatingOxBtnEl.classList.toggle('hidden', !isFormula);
      this.floatingOxBtnEl.classList.toggle('active', Boolean(active.chemMeta?.showOxidationNumbers));
      this.floatingOxBtnEl.textContent = active.chemMeta?.showOxidationNumbers
        ? '🔢 Ox. States: ON'
        : '🔢 Ox. States: OFF';
    }
    if (this.floatingColorBtnEl) {
      this.floatingColorBtnEl.classList.toggle('hidden', !isFormula);
      const colOn = Boolean(active.chemMeta?.colorizeElements);
      this.floatingColorBtnEl.classList.toggle('active', colOn);
      this.floatingColorBtnEl.textContent = colOn ? '🎨 Colors: ON' : '🎨 Colors: OFF';
    }

    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
    const br = active.getBoundingRect(true, true);
    const left = Math.max(12, rect.left + br.left + br.width / 2 - 150);
    const top = Math.max(54, rect.top + br.top - 38);
    this.floatingEditBarEl.style.left = `${Math.round(left)}px`;
    this.floatingEditBarEl.style.top = `${Math.round(top)}px`;
    this.floatingEditBarEl.classList.remove('hidden');
  }

  rebuildCanvasChemObjectWithPatch(targetObj, metaPatch = {}) {
    if (!targetObj || !targetObj.chemMeta) return null;
    const nextMeta = { ...targetObj.chemMeta, ...metaPatch };
    const state = store.getState();
    const baseColor =
      targetObj.autoContrast !== false
        ? resolveAutoContrastColor(state.theme, state.customBgColor)
        : nextMeta.customBaseColor || '#1e293b';

    const rebuiltGroup = buildNativeVectorChemicalGroup(nextMeta, baseColor);
    if (!rebuiltGroup) return null;

    rebuiltGroup.set({
      left: targetObj.left,
      top: targetObj.top,
      scaleX: targetObj.scaleX || 1,
      scaleY: targetObj.scaleY || 1,
      angle: targetObj.angle || 0
    });

    stampOmniMetadata(rebuiltGroup, {
      omniId: targetObj.omniId,
      omniType: 'chemical-equation',
      autoContrast: targetObj.autoContrast !== false,
      omniLocked: targetObj.omniLocked || false,
      infiniteCloner: targetObj.infiniteCloner || false,
      baseStrokeColor: targetObj.autoContrast !== false ? NEUTRAL_DARK_INK : nextMeta.customBaseColor
    });
    rebuiltGroup.set('chemMeta', nextMeta);
    applyObjectInteractionState(rebuiltGroup);

    const idx = this.canvas.getObjects().indexOf(targetObj);
    this.canvas.remove(targetObj);
    if (idx >= 0) {
      this.canvas.insertAt(rebuiltGroup, idx, false);
    } else {
      this.canvas.add(rebuiltGroup);
    }

    this.canvas.setActiveObject(rebuiltGroup);
    this.canvas.requestRenderAll();
    historyManager.saveState('chem:vector-updated');
    this.boardManager.scheduleThumbnailUpdate();
    this.syncFloatingEditBarPosition();
    return rebuiltGroup;
  }

  injectChemRibbonModal() {
    document.getElementById('chem-equation-modal')?.remove();

    const fontOptionsHtml = CHEM_FONTS.map(
      (f) => `<option value="${f.id}">${f.label}</option>`
    ).join('');

    const sizeOptionsHtml = [18, 22, 26, 28, 32, 36, 42, 48, 56]
      .map((sz) => `<option value="${sz}" ${sz === 28 ? 'selected' : ''}>${sz} pt</option>`)
      .join('');

    const substOptionsHtml = SKELETAL_SUBSTITUENTS.map(
      (s) => `<option value="${s.id}">${s.label}</option>`
    ).join('');

    const modal = document.createElement('div');
    modal.id = 'chem-equation-modal';
    modal.className = 'chem-ribbon-modal hidden';
    modal.setAttribute('role', 'dialog');

    modal.innerHTML = `
      <!-- 1. Top Ribbon Tab Strip (Modeled on Reference Images 2 & 3) -->
      <div class="chem-ribbon-topstrip" id="chem-ribbon-drag-header">
        <div class="chem-ribbon-tabs">
          <button type="button" class="chem-ribbon-tab active" data-chem-tab="chem" title="Elements, Bonds, Reaction Arrows, Isotopes &amp; Styling">
            <span>H₂O</span>
          </button>
          <button type="button" class="chem-ribbon-tab" data-chem-tab="arrows" title="Reaction Arrows with Top/Bottom Condition Boxes">
            <span>→⋅⋅</span>
          </button>
          <button type="button" class="chem-ribbon-tab" data-chem-tab="scripts" title="Subscripts, Superscripts, Isotopes &amp; Oxidation States">
            <span>aᵇ</span>
          </button>
          <button type="button" class="chem-ribbon-tab" data-chem-tab="brackets" title="Brackets, Lone Pairs, Curly Electron Jumps &amp; States">
            <span>( )</span>
          </button>
          <button type="button" class="chem-ribbon-tab" data-chem-tab="skeletal" title="Interactive 2D Skeletal Hydrocarbon Chain &amp; Aromatic Ring Builder">
            <span>⛓ Skeletal &amp; Rings</span>
          </button>
          <button type="button" class="chem-ribbon-tab" data-chem-tab="presets" title="Quick Catalysts, Conditions &amp; Reaction Presets">
            <span>⚗️ Presets</span>
          </button>
        </div>
        <button id="btn-close-chem-modal" type="button" class="chem-ribbon-close-btn" title="Close (Esc)">✕</button>
      </div>

      <!-- 2. Ribbon Toolbar Body -->
      <div class="chem-ribbon-body">
        <!-- TAB 1: H₂O Chemistry Main Ribbon (Matches Image 2) -->
        <div class="chem-ribbon-panel" data-chem-panel="chem">
          <!-- Group A: Common Elements -->
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-2">
              <button type="button" class="chem-rbtn" data-chem-insert="H">H</button>
              <button type="button" class="chem-rbtn" data-chem-insert="C">C</button>
              <button type="button" class="chem-rbtn" data-chem-insert="N">N</button>
              <button type="button" class="chem-rbtn" data-chem-insert="O">O</button>
              <button type="button" class="chem-rbtn" data-chem-insert="F">F</button>
              <button type="button" class="chem-rbtn" data-chem-insert="S">S</button>
            </div>
            <div class="chem-ribbon-grid cols-2">
              <button type="button" class="chem-rbtn" data-chem-insert="Cl">Cl</button>
              <button type="button" class="chem-rbtn" data-chem-insert="Na">Na</button>
              <button type="button" class="chem-rbtn" data-chem-insert="Mg">Mg</button>
              <button type="button" class="chem-rbtn" data-chem-insert="Fe">Fe</button>
              <button type="button" class="chem-rbtn" data-chem-insert="Cu">Cu</button>
              <button type="button" class="chem-rbtn" data-chem-insert="Ag">Ag</button>
            </div>
          </div>

          <!-- Group B: Units & Symbols (°, Δ, mol) -->
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid" style="grid-template-columns:1fr;">
              <button type="button" class="chem-rbtn" data-chem-insert="°C" title="Degrees Celsius (°C)">°C</button>
              <button type="button" class="chem-rbtn" data-chem-insert="\\Delta " title="Heat / Change (Δ)">Δ</button>
              <button type="button" class="chem-rbtn" data-chem-insert="\\;mol" title="Mole unit">mol</button>
            </div>
          </div>

          <!-- Group C: Single, Double, Triple Bonds -->
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid" style="grid-template-columns:1fr;">
              <button type="button" class="chem-rbtn" data-chem-insert="-" title="Single Covalent Bond (—)">—</button>
              <button type="button" class="chem-rbtn" data-chem-insert="=" title="Double Covalent Bond (=)">=</button>
              <button type="button" class="chem-rbtn" data-chem-insert="\\equiv " title="Triple Covalent Bond (≡)">≡</button>
            </div>
          </div>

          <!-- Group D: 3x3 Reaction Arrows with Green Condition Slots (Matches Image 2) -->
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-3">
              <button type="button" class="chem-rbtn" data-chem-insert=" \\longrightarrow " title="Forward Reaction Arrow (⟶)">→</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightarrow{#?}" title="Forward Arrow with Above Condition Slot">
                <span style="display:flex;flex-direction:column;align-items:center;line-height:0.75;"><span class="chem-green-slot"></span><span>→</span></span>
              </button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightarrow[#?]{#?}" title="Forward Arrow with Above &amp; Below Condition Slots">
                <span style="display:flex;flex-direction:column;align-items:center;line-height:0.65;"><span class="chem-green-slot"></span><span>→</span><span class="chem-green-slot"></span></span>
              </button>

              <button type="button" class="chem-rbtn" data-chem-insert=" \\rightleftharpoons " title="Reversible Equilibrium Harpoons (⇌)">⇌</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightleftharpoons{#?}" title="Equilibrium Harpoons with Above Condition Slot">
                <span style="display:flex;flex-direction:column;align-items:center;line-height:0.75;"><span class="chem-green-slot"></span><span>⇌</span></span>
              </button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightleftharpoons[#?]{#?}" title="Equilibrium Harpoons with Above &amp; Below Condition Slots">
                <span style="display:flex;flex-direction:column;align-items:center;line-height:0.65;"><span class="chem-green-slot"></span><span>⇌</span><span class="chem-green-slot"></span></span>
              </button>

              <button type="button" class="chem-rbtn" data-chem-insert=" \\leftrightarrows " title="Reversible Double Arrows (⇄)">⇄</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\overset{#?}{\\leftrightarrows}" title="Double Arrows with Above Condition Slot">
                <span style="display:flex;flex-direction:column;align-items:center;line-height:0.75;"><span class="chem-green-slot"></span><span>⇄</span></span>
              </button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\overset{#?}{\\underset{#?}{\\leftrightarrows}}" title="Double Arrows with Above &amp; Below Condition Slots">
                <span style="display:flex;flex-direction:column;align-items:center;line-height:0.65;"><span class="chem-green-slot"></span><span>⇄</span><span class="chem-green-slot"></span></span>
              </button>
            </div>
          </div>

          <!-- Group E: Subscript, Superscript & Isotope Templates with Green Slots (Matches Image 2) -->
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-2">
              <button type="button" class="chem-rbtn tall" data-chem-cmd="_{#?}" title="Subscript (e.g. H₂O)">
                <span style="display:inline-flex;align-items:flex-end;"><span>⬚</span><span class="chem-green-slot" style="margin-bottom:-2px;"></span></span>
              </button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="^{#?}" title="Superscript / Ion Charge (e.g. Cu²⁺)">
                <span style="display:inline-flex;align-items:flex-start;"><span>⬚</span><span class="chem-green-slot" style="margin-top:-2px;"></span></span>
              </button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="_{#?}^{#?}" title="Subscript + Ion Charge">
                <span style="display:inline-flex;align-items:center;"><span>⬚</span><span style="display:flex;flex-direction:column;gap:2px;"><span class="chem-green-slot"></span><span class="chem-green-slot"></span></span></span>
              </button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="_{#?}^{#?}{#?}" title="Isotope Prescript (ᴬᶻX)">
                <span style="display:inline-flex;align-items:center;"><span style="display:flex;flex-direction:column;gap:2px;"><span class="chem-green-slot"></span><span class="chem-green-slot"></span></span><span>⬚</span></span>
              </button>
            </div>
          </div>

          <!-- Group F: Brackets (), [], {} -->
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid" style="grid-template-columns:1fr;">
              <button type="button" class="chem-rbtn" data-chem-cmd="(#?)" title="Parentheses">(⬚)</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="[#?]" title="Coordination / Concentration Square Brackets">[⬚]</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\{#?\\}" title="Curly Braces">{⬚}</button>
            </div>
          </div>

          <!-- Group G: Text Styling, Auto-Balance, Oxidation & Font/Size Selectors (Matches Image 2 Right Side) -->
          <div class="chem-ribbon-group" style="gap:6px;">
            <div class="chem-ribbon-grid cols-2">
              <button type="button" id="btn-chem-bold" class="chem-rbtn" title="Bold Font Weight"><b>B</b></button>
              <button type="button" id="btn-chem-italic" class="chem-rbtn" title="Italic Style"><i>I</i></button>
              <button type="button" id="btn-chem-colorize-toggle" class="chem-rbtn" title="Toggle CPK Element Colors">🎨</button>
              <button type="button" id="btn-chem-oxidation-toggle" class="chem-rbtn" title="Toggle Automatic Oxidation States on Upper-Right Corner">🔢</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:4px;">
              <select id="select-chem-font" class="chem-font-select" title="Select Equation Font Family">
                ${fontOptionsHtml}
              </select>
              <div style="display:flex;gap:4px;align-items:center;">
                <select id="select-chem-size" class="chem-size-select" title="Select Equation Font Size">
                  ${sizeOptionsHtml}
                </select>
                <button type="button" id="btn-chem-autobalance" class="chem-rbtn" style="background:#fef3c7;border-color:#f59e0b;color:#92400e;font-family:var(--font-sans);font-size:11px;font-weight:800;padding:0 8px;" title="Auto-Balance Stoichiometric Coefficients!">
                  ⚖️ Balance
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 2: →⋅⋅ Arrows & Conditions Ribbon (Matches Image 3) -->
        <div class="chem-ribbon-panel hidden" data-chem-panel="arrows">
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-3">
              <button type="button" class="chem-rbtn" data-chem-insert=" \\leftarrow ">←</button>
              <button type="button" class="chem-rbtn" data-chem-insert=" \\longrightarrow ">→</button>
              <button type="button" class="chem-rbtn" data-chem-insert=" \\longleftrightarrow ">↔</button>
              <button type="button" class="chem-rbtn" data-chem-insert=" \\rightleftharpoons ">⇌</button>
              <button type="button" class="chem-rbtn" data-chem-insert=" \\leftrightarrows ">⇄</button>
              <button type="button" class="chem-rbtn" data-chem-insert=" \\Longrightarrow ">⇒</button>
              <button type="button" class="chem-rbtn" data-chem-insert="\\downarrow " title="Precipitate (↓)">↓</button>
              <button type="button" class="chem-rbtn" data-chem-insert="\\uparrow " title="Gas Evolution (↑)">↑</button>
              <button type="button" class="chem-rbtn" data-chem-insert="\\curvearrowright " title="Electron Pair Jump (↷)">↷</button>
            </div>
          </div>

          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-3">
              <button type="button" class="chem-rbtn tall" data-chem-cmd="\\xrightarrow{#?}" title="Forward Arrow with Top Condition Box">
                <span class="chem-green-slot"></span><span>⟶</span>
              </button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="\\xrightarrow[#?]{}" title="Forward Arrow with Bottom Condition Box">
                <span>⟶</span><span class="chem-green-slot"></span>
              </button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="\\xrightarrow[#?]{#?}" title="Forward Arrow with Top &amp; Bottom Condition Boxes">
                <span class="chem-green-slot"></span><span>⟶</span><span class="chem-green-slot"></span>
              </button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="\\xleftarrow{#?}" title="Backward Arrow with Top Condition Box">
                <span class="chem-green-slot"></span><span>⟵</span>
              </button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="\\xleftarrow[#?]{}" title="Backward Arrow with Bottom Condition Box">
                <span>⟵</span><span class="chem-green-slot"></span>
              </button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="\\xleftarrow[#?]{#?}" title="Backward Arrow with Top &amp; Bottom Condition Boxes">
                <span class="chem-green-slot"></span><span>⟵</span><span class="chem-green-slot"></span>
              </button>
            </div>
          </div>

          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-2">
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightarrow{\\Delta}">⟶ (Δ)</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightarrow{h\\nu}">⟶ (hν)</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightarrow[\\Delta]{Pt/Ni}">⟶ (Pt/Ni)</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightleftharpoons[450^\\circ C]{Fe/Mo}">⇌ (Haber)</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightarrow{KMnO_4/OH^-}">⟶ (KMnO₄)</button>
              <button type="button" class="chem-rbtn" data-chem-cmd="\\xrightarrow{H_2SO_4}">⟶ (H₂SO₄)</button>
            </div>
          </div>
        </div>

        <!-- TAB 3: aᵇ Scripts, Isotopes & Ions -->
        <div class="chem-ribbon-panel hidden" data-chem-panel="scripts">
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-4">
              <button type="button" class="chem-rbtn tall" data-chem-cmd="_{#?}"><span>Subscript</span><span style="font-size:11px;">X₂</span></button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="^{#?}"><span>Superscript</span><span style="font-size:11px;">X²⁺</span></button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="_{#?}^{#?}"><span>Sub + Sup</span><span style="font-size:11px;">SO₄²⁻</span></button>
              <button type="button" class="chem-rbtn tall" data-chem-cmd="_{#?}^{#?}{#?}"><span>Isotope</span><span style="font-size:11px;">²³⁵₉₂U</span></button>
            </div>
          </div>
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-6">
              <button type="button" class="chem-rbtn" data-chem-insert="_2">₂</button>
              <button type="button" class="chem-rbtn" data-chem-insert="_3">₃</button>
              <button type="button" class="chem-rbtn" data-chem-insert="_4">₄</button>
              <button type="button" class="chem-rbtn" data-chem-insert="_6">₆</button>
              <button type="button" class="chem-rbtn" data-chem-insert="^+">⁺</button>
              <button type="button" class="chem-rbtn" data-chem-insert="^-">⁻</button>
              <button type="button" class="chem-rbtn" data-chem-insert="^{2+}">²⁺</button>
              <button type="button" class="chem-rbtn" data-chem-insert="^{3+}">³⁺</button>
              <button type="button" class="chem-rbtn" data-chem-insert="^{2-}">²⁻</button>
              <button type="button" class="chem-rbtn" data-chem-insert="^{3-}">³⁻</button>
              <button type="button" class="chem-rbtn" data-chem-insert="^{\\delta+}">δ⁺</button>
              <button type="button" class="chem-rbtn" data-chem-insert="^{\\delta-}">δ⁻</button>
            </div>
          </div>
        </div>

        <!-- TAB 4: ( ) Brackets, States, Lone Pairs & Functional Groups -->
        <div class="chem-ribbon-panel hidden" data-chem-panel="brackets">
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-4">
              <button type="button" class="chem-rbtn" data-chem-insert="(g)">(g)</button>
              <button type="button" class="chem-rbtn" data-chem-insert="(l)">(l)</button>
              <button type="button" class="chem-rbtn" data-chem-insert="(s)">(s)</button>
              <button type="button" class="chem-rbtn" data-chem-insert="(aq)">(aq)</button>
              <button type="button" class="chem-rbtn" data-chem-insert=":O:">:Ö: (2 LP)</button>
              <button type="button" class="chem-rbtn" data-chem-insert=":NH_3">:NH₃</button>
              <button type="button" class="chem-rbtn" data-chem-insert="H_2:O:">H₂:Ö:</button>
              <button type="button" class="chem-rbtn" data-chem-insert="\\bullet Cl">•Cl Radical</button>
            </div>
          </div>
          <div class="chem-ribbon-group">
            <div class="chem-ribbon-grid cols-4">
              <button type="button" class="chem-rbtn" data-chem-insert="-COOH">—COOH</button>
              <button type="button" class="chem-rbtn" data-chem-insert="-CHO">—CHO</button>
              <button type="button" class="chem-rbtn" data-chem-insert="-OH">—OH</button>
              <button type="button" class="chem-rbtn" data-chem-insert="-NH_2">—NH₂</button>
              <button type="button" class="chem-rbtn" data-chem-insert="CH_3-">CH₃—</button>
              <button type="button" class="chem-rbtn" data-chem-insert="-CH_2-">—CH₂—</button>
              <button type="button" class="chem-rbtn" data-chem-insert="\\Delta H = -92.4\\;kJ/mol">ΔH = ...</button>
              <button type="button" class="chem-rbtn" data-chem-insert="\\curvearrowright ">↷ Jump</button>
            </div>
          </div>
        </div>

        <!-- TAB 5: ⛓ Interactive 2D Skeletal Hydrocarbon Chain & Aromatic Ring Builder -->
        <div class="chem-ribbon-panel hidden" data-chem-panel="skeletal" style="flex-direction:column;gap:6px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="font-size:11px;font-weight:800;color:#1e293b;">Chain:</span>
              <input id="input-skeletal-length" type="range" min="2" max="12" value="6" style="width:85px;" />
              <span id="label-skeletal-length" style="font-size:11.5px;font-weight:800;color:#2563eb;">C₆ (Hexane)</span>
              <button type="button" class="chem-rbtn" data-skel-ring="3" style="font-size:11px;">△ C₃</button>
              <button type="button" class="chem-rbtn" data-skel-ring="4" style="font-size:11px;">□ C₄</button>
              <button type="button" class="chem-rbtn" data-skel-ring="5" style="font-size:11px;">⬠ C₅</button>
              <button type="button" class="chem-rbtn" data-skel-ring="6" style="font-size:11px;">⬡ C₆</button>
              <select id="select-skeletal-group" class="chem-font-select" style="height:26px;font-size:11px;">
                <option value="cycle">🔄 Click Vertex to Cycle Group</option>
                ${substOptionsHtml}
              </select>
              <button type="button" id="btn-skeletal-add-carbon" class="chem-rbtn" style="font-size:11px;">+ Sprout C</button>
            </div>
            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
              <button type="button" class="chem-rbtn" data-spawn-organic="kekule-benzene" style="font-size:11px;">⬡ Benzene</button>
              <button type="button" class="chem-rbtn" data-spawn-organic="delocalized-benzene" style="font-size:11px;">◎ Delocalized</button>
              <button type="button" class="chem-rbtn" data-spawn-organic="phenol" style="font-size:11px;">⬡—OH Phenol</button>
              <button type="button" class="chem-rbtn" data-spawn-organic="benzene-resonance" style="font-size:11px;background:#fef2f2;border-color:#ef4444;color:#b91c1c;">⚡ Resonance ↷</button>
            </div>
          </div>
          <canvas id="skeletal-preview-canvas" width="820" height="150" class="skeletal-ribbon-stage"></canvas>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span id="skeletal-formula-readout" style="font-size:11px;font-weight:700;color:#334155;">Click any Bond to cycle Single/Double/Triple • Click any Vertex dot to attach group • Click empty space to sprout C</span>
            <button type="button" id="btn-insert-skeletal-board" class="chem-footer-btn primary" style="height:28px;">
              ⛓ Insert Skeletal Structure on Board
            </button>
          </div>
        </div>

        <!-- TAB 6: ⚗️ Reaction & Formula Presets -->
        <div class="chem-ribbon-panel hidden" data-chem-panel="presets">
          <div id="chem-presets-row" style="display:flex;flex-wrap:wrap;gap:6px;"></div>
        </div>
      </div>

      <!-- 3. Unified Spacious White WYSIWYG Formula & Equation Canvas (Matches Images 2 & 3) -->
      <div class="chem-wysiwyg-stage" id="chem-wysiwyg-stage">
        <math-field id="chem-mf-unified" letter-shape-style="upright" smart-mode="off" virtual-keyboard-mode="off">H_2(g) + O_2(g) \\rightleftharpoons 2H_2O(l)</math-field>
        <span class="chem-stage-hint">Click anywhere to place cursor • Type standalone formulas (e.g. H₂SO₄) or full reactions</span>
      </div>

      <!-- 4. Bottom Action & Modular Insertion Footer -->
      <div class="chem-ribbon-footer">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button id="btn-chem-autocontrast" type="button" class="chem-footer-btn active-toggle" title="Automatically invert black/white formula ink when switching board themes">
            ⚡ Auto-Contrast: ON
          </button>
          <input id="input-chem-base-color" type="color" value="#1e293b" title="Custom Formula Ink Color" style="width:28px;height:28px;border:1px solid #94a3b8;border-radius:6px;cursor:pointer;padding:0;" />
          <label style="font-size:11px;font-weight:700;color:#334155;display:inline-flex;align-items:center;gap:4px;cursor:pointer;">
            <input type="checkbox" id="chk-chem-box-above" /> Box Above Arrow
          </label>
          <label style="font-size:11px;font-weight:700;color:#334155;display:inline-flex;align-items:center;gap:4px;cursor:pointer;">
            <input type="checkbox" id="chk-chem-box-below" /> Box Below Arrow
          </label>
          <button id="btn-chem-clear-editor" type="button" class="chem-footer-btn" title="Clear Editor">Clear</button>
        </div>

        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" class="chem-footer-btn" data-insert-part="reactants" title="Insert ONLY the left/standalone formula on the board">
            + Formula / Reactants Only
          </button>
          <button type="button" class="chem-footer-btn" data-insert-part="arrow" id="btn-insert-arrow-only" title="Insert ONLY the Reaction Arrow &amp; Conditions">
            + Arrow Only
          </button>
          <button type="button" class="chem-footer-btn" data-insert-part="products" id="btn-insert-products-only" title="Insert ONLY the Products">
            + Products Only
          </button>
          <button type="button" class="chem-footer-btn" data-insert-part="separate" id="btn-insert-separate-parts" title="Insert Reactants, Arrow, and Products as 3 separate movable vector objects!">
            🧩 Separate Pieces
          </button>
          <button id="btn-commit-chem-board" type="button" class="chem-footer-btn primary">
            ✓ Insert on Board
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    this.modalEl = modal;

    makeWindowDraggable(modal, document.getElementById('chem-ribbon-drag-header'));

    this.unifiedMf = document.getElementById('chem-mf-unified');
    this.wysiwygStageEl = document.getElementById('chem-wysiwyg-stage');
    this.fontSelectEl = document.getElementById('select-chem-font');
    this.sizeSelectEl = document.getElementById('select-chem-size');
    this.boldBtnEl = document.getElementById('btn-chem-bold');
    this.italicBtnEl = document.getElementById('btn-chem-italic');
    this.colorizeToggleBtn = document.getElementById('btn-chem-colorize-toggle');
    this.oxidationToggleBtn = document.getElementById('btn-chem-oxidation-toggle');
    this.autoContrastBtn = document.getElementById('btn-chem-autocontrast');
    this.baseColorInput = document.getElementById('input-chem-base-color');
    this.chkBoxAbove = document.getElementById('chk-chem-box-above');
    this.chkBoxBelow = document.getElementById('chk-chem-box-below');
    this.commitBtnEl = document.getElementById('btn-commit-chem-board');

    this.skeletalCanvasEl = document.getElementById('skeletal-preview-canvas');
    this.skeletalCtx = this.skeletalCanvasEl?.getContext('2d');

    this.populatePresetsTab();
    this.bindModalEvents();
    this.bindSkeletalBuilderEvents();
  }

  populatePresetsTab() {
    const presetsRow = document.getElementById('chem-presets-row');
    if (!presetsRow) return;
    presetsRow.innerHTML = '';
    CHEM_REACTION_PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chem-footer-btn';
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        this.setUnifiedLatexValue(p.latex);
        this.switchRibbonTab('chem');
        this.unifiedMf?.focus();
      });
      presetsRow.appendChild(btn);
    });
  }

  switchRibbonTab(tabId) {
    this.activeTab = tabId;
    this.modalEl.querySelectorAll('[data-chem-tab]').forEach((tabBtn) => {
      tabBtn.classList.toggle('active', tabBtn.getAttribute('data-chem-tab') === tabId);
    });
    this.modalEl.querySelectorAll('[data-chem-panel]').forEach((panel) => {
      panel.classList.toggle('hidden', panel.getAttribute('data-chem-panel') !== tabId);
    });
    // Hide the white formula stage only when viewing the full-width 2D Skeletal canvas tab
    if (this.wysiwygStageEl) {
      this.wysiwygStageEl.classList.toggle('hidden', tabId === 'skeletal');
    }
    if (tabId === 'skeletal') {
      this.renderSkeletalPreviewCanvas();
    }
  }

  setUnifiedLatexValue(latexStr) {
    if (!this.unifiedMf) return;
    try {
      this.unifiedMf.value = latexStr;
    } catch (_) {
      this.unifiedMf.textContent = latexStr;
    }
    this.syncModularButtonsState();
  }

  getUnifiedLatexValue() {
    if (!this.unifiedMf) return '';
    return typeof this.unifiedMf.value === 'string'
      ? this.unifiedMf.value
      : this.unifiedMf.textContent || '';
  }

  insertIntoUnifiedEditor(snippet, isCommandTemplate = false) {
    if (!this.unifiedMf) return;
    this.unifiedMf.focus();
    if (typeof this.unifiedMf.executeCommand === 'function') {
      this.unifiedMf.executeCommand(['insert', snippet]);
    } else {
      const clean = isCommandTemplate ? snippet.replace(/#\?/g, '') : snippet;
      this.setUnifiedLatexValue(`${this.getUnifiedLatexValue()}${clean}`);
    }
    this.syncModularButtonsState();
  }

  syncModularButtonsState() {
    const parsed = parseUnifiedChemicalEquation(this.getUnifiedLatexValue());
    const hasArrow = parsed.hasReactionArrow;
    const arrowOnlyBtn = document.getElementById('btn-insert-arrow-only');
    const prodOnlyBtn = document.getElementById('btn-insert-products-only');
    const sepBtn = document.getElementById('btn-insert-separate-parts');

    if (arrowOnlyBtn) arrowOnlyBtn.disabled = !hasArrow;
    if (prodOnlyBtn) prodOnlyBtn.disabled = !hasArrow || !parsed.products;
    if (sepBtn) sepBtn.disabled = !hasArrow || !parsed.products;
  }

  handleAutoBalanceButtonClick() {
    const raw = this.getUnifiedLatexValue();
    const parsed = parseUnifiedChemicalEquation(raw);
    if (!parsed.hasReactionArrow || !parsed.reactants || !parsed.products) {
      if (this.onToast) {
        this.onToast('⚠️ Enter both Reactants and Products separated by a reaction arrow (→ or ⇌) to Auto-Balance');
      }
      return;
    }
    const result = autoBalanceChemicalReaction(parsed.reactants, parsed.products);
    if (!result) {
      if (this.onToast) {
        this.onToast('⚠️ Could not auto-balance — verify the same chemical elements appear on both sides');
      }
      return;
    }
    parsed.reactants = result.balancedReactants;
    parsed.products = result.balancedProducts;
    this.setUnifiedLatexValue(buildUnifiedLatexFromParsed(parsed));
    if (this.onToast) {
      this.onToast(`⚖️ Balanced: ${result.balancedReactants} ⟶ ${result.balancedProducts}`);
    }
  }

  buildCurrentChemMeta(partMode = 'full') {
    const rawLatex = this.getUnifiedLatexValue();
    const parsed = parseUnifiedChemicalEquation(rawLatex);

    return {
      insertPartMode: partMode,
      unifiedLatex: rawLatex,
      hasReactionArrow: parsed.hasReactionArrow,
      reactants: parsed.reactants,
      products: parsed.products,
      arrowType: parsed.arrowType,
      aboveArrow: parsed.aboveArrow,
      belowArrow: parsed.belowArrow,
      deltaH: parsed.deltaH,
      boxAbove: Boolean(this.chkBoxAbove?.checked),
      boxBelow: Boolean(this.chkBoxBelow?.checked),
      boxDeltaH: false,
      fontFamily: this.selectedFontFamily,
      fontSize: Number(this.selectedFontSize) || 28,
      fontWeight: this.isBold ? 'bold' : 'normal',
      fontStyle: this.isItalic ? 'italic' : 'normal',
      colorizeElements: this.colorizeElements,
      showOxidationNumbers: this.showOxidationNumbers,
      elementColors: { ...this.elementColors },
      autoContrast: this.autoContrast,
      customBaseColor: this.customBaseColor
    };
  }

  spawnVectorChemPartOnBoard(partMode, worldCenterX, worldCenterY, targetToReplace = null) {
    const state = store.getState();
    const baseColor = this.autoContrast
      ? resolveAutoContrastColor(state.theme, state.customBgColor)
      : this.customBaseColor || '#1e293b';

    const chemMeta = this.buildCurrentChemMeta(partMode);
    if (!chemMeta.reactants && !chemMeta.products && partMode !== 'arrow') {
      if (this.onToast) this.onToast('⚠️ Please type a chemical formula or reaction first');
      return null;
    }

    const groupObj = buildNativeVectorChemicalGroup(chemMeta, baseColor);
    if (!groupObj) return null;

    if (targetToReplace && this.canvas.getObjects().includes(targetToReplace)) {
      groupObj.set({
        left: targetToReplace.left,
        top: targetToReplace.top,
        scaleX: targetToReplace.scaleX || 1,
        scaleY: targetToReplace.scaleY || 1,
        angle: targetToReplace.angle || 0
      });
    } else {
      groupObj.set({
        left: Math.round(worldCenterX - (groupObj.width || 140) / 2),
        top: Math.round(worldCenterY - (groupObj.height || 44) / 2)
      });
    }

    stampOmniMetadata(groupObj, {
      omniId: targetToReplace?.omniId || generateOmniId(`chem-${partMode}`),
      omniType: 'chemical-equation',
      autoContrast: this.autoContrast,
      omniLocked: targetToReplace?.omniLocked || false,
      infiniteCloner: targetToReplace?.infiniteCloner || false,
      baseStrokeColor: this.autoContrast ? NEUTRAL_DARK_INK : this.customBaseColor
    });
    groupObj.set('chemMeta', chemMeta);
    applyObjectInteractionState(groupObj);

    if (targetToReplace && this.canvas.getObjects().includes(targetToReplace)) {
      const idx = this.canvas.getObjects().indexOf(targetToReplace);
      this.canvas.remove(targetToReplace);
      this.canvas.insertAt(groupObj, idx, false);
    } else {
      this.canvas.add(groupObj);
    }

    groupObj.setCoords();
    return groupObj;
  }

  commitChemicalPartOrFullToBoard(partMode = 'full') {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const centerWorldX = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const centerWorldY = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    const targetToReplace =
      this.editingChemTarget && this.editingChemTarget.omniType === 'chemical-equation'
        ? this.editingChemTarget
        : null;

    const effectivePartMode =
      partMode === 'full' && targetToReplace?.chemMeta?.insertPartMode
        ? targetToReplace.chemMeta.insertPartMode
        : partMode;

    const groupObj = this.spawnVectorChemPartOnBoard(
      effectivePartMode,
      centerWorldX,
      centerWorldY,
      targetToReplace
    );
    if (!groupObj) return;

    this.canvas.setActiveObject(groupObj);
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(groupObj);
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState(targetToReplace ? 'chem:updated' : `chem:inserted-${effectivePartMode}`);
    this.boardManager.scheduleThumbnailUpdate();

    this.closeChemModal();
    if (this.onToast) {
      this.onToast(
        targetToReplace
          ? '⚗️ Updated Chemical Formula / Reaction on Board'
          : '⚗️ Inserted Vector Chemistry (Latin Modern Math) — Double-click anytime to edit!'
      );
    }
  }

  commitSeparatePartsToBoard() {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const centerWorldX = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const centerWorldY = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    this.editingChemTarget = null;
    const rObj = this.spawnVectorChemPartOnBoard('reactants', centerWorldX - 210, centerWorldY, null);
    const aObj = this.spawnVectorChemPartOnBoard('arrow', centerWorldX, centerWorldY, null);
    const pObj = this.spawnVectorChemPartOnBoard('products', centerWorldX + 210, centerWorldY, null);

    if (rObj && aObj && pObj) {
      const rW = (rObj.width || 110) * (rObj.scaleX || 1);
      const aW = (aObj.width || 90) * (aObj.scaleX || 1);
      const pW = (pObj.width || 110) * (pObj.scaleX || 1);
      const gap = 24;
      const totalW = rW + gap + aW + gap + pW;
      const startLeft = centerWorldX - totalW / 2;

      rObj.set({ left: Math.round(startLeft), top: Math.round(centerWorldY - (rObj.height || 40) / 2) });
      aObj.set({ left: Math.round(startLeft + rW + gap), top: Math.round(centerWorldY - (aObj.height || 40) / 2) });
      pObj.set({ left: Math.round(startLeft + rW + gap + aW + gap), top: Math.round(centerWorldY - (pObj.height || 40) / 2) });
      rObj.setCoords();
      aObj.setCoords();
      pObj.setCoords();
      this.canvas.setActiveObject(rObj);
    }

    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.requestRenderAll();
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState('chem:inserted-separate-parts');
    this.boardManager.scheduleThumbnailUpdate();
    this.closeChemModal();

    if (this.onToast) {
      this.onToast('🧩 Inserted Reactants, Arrow, and Products as 3 Separate Movable Vector Objects!');
    }
  }

  bindModalEvents() {
    document.getElementById('btn-close-chem-modal')?.addEventListener('click', () => {
      this.closeChemModal();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modalEl && !this.modalEl.classList.contains('hidden')) {
        e.preventDefault();
        e.stopPropagation();
        this.closeChemModal();
      }
    });

    // Ribbon Tab Switching
    this.modalEl.querySelectorAll('[data-chem-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        this.switchRibbonTab(tabBtn.getAttribute('data-chem-tab'));
      });
    });

    // Configure native mouse-click caret placement on unified `<math-field>`
    configureInteractiveMathField(this.unifiedMf);

    // Clicking padding around `<math-field>` focuses it cleanly
    this.wysiwygStageEl?.addEventListener('pointerdown', (e) => {
      if (e.target === this.unifiedMf || this.unifiedMf?.contains(e.target)) return;
      this.unifiedMf?.focus();
    });

    this.unifiedMf?.addEventListener('input', () => {
      this.syncModularButtonsState();
    });

    // Ribbon Direct Insert Buttons
    this.modalEl.querySelectorAll('[data-chem-insert]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        this.insertIntoUnifiedEditor(btn.getAttribute('data-chem-insert'), false);
      });
    });

    // Ribbon Template Command Buttons (with `#?` green placeholder slots)
    this.modalEl.querySelectorAll('[data-chem-cmd]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        this.insertIntoUnifiedEditor(btn.getAttribute('data-chem-cmd'), true);
      });
    });

    // Font Family & Font Size Selectors
    this.fontSelectEl?.addEventListener('change', (e) => {
      this.selectedFontFamily = e.target.value;
      if (this.unifiedMf) {
        this.unifiedMf.style.fontFamily = this.selectedFontFamily;
      }
    });

    this.sizeSelectEl?.addEventListener('change', (e) => {
      this.selectedFontSize = Number(e.target.value) || 28;
      if (this.unifiedMf) {
        this.unifiedMf.style.fontSize = `${Math.min(44, Math.max(22, this.selectedFontSize + 4))}px`;
      }
    });

    this.boldBtnEl?.addEventListener('click', () => {
      this.isBold = !this.isBold;
      this.boldBtnEl.classList.toggle('active', this.isBold);
      if (this.unifiedMf) {
        this.unifiedMf.style.fontWeight = this.isBold ? 'bold' : 'normal';
      }
    });

    this.italicBtnEl?.addEventListener('click', () => {
      this.isItalic = !this.isItalic;
      this.italicBtnEl.classList.toggle('active', this.isItalic);
      if (this.unifiedMf) {
        this.unifiedMf.style.fontStyle = this.isItalic ? 'italic' : 'normal';
      }
    });

    this.colorizeToggleBtn?.addEventListener('click', () => {
      this.colorizeElements = !this.colorizeElements;
      this.colorizeToggleBtn.classList.toggle('active', this.colorizeElements);
      if (this.onToast) {
        this.onToast(
          this.colorizeElements
            ? '🎨 Element Colorizing ON'
            : '🎨 Element Colorizing OFF (Classic Monochrome Serif)'
        );
      }
    });

    this.oxidationToggleBtn?.addEventListener('click', () => {
      this.showOxidationNumbers = !this.showOxidationNumbers;
      this.oxidationToggleBtn.classList.toggle('active', this.showOxidationNumbers);
      if (this.onToast) {
        this.onToast(
          this.showOxidationNumbers
            ? '🔢 Automatic Oxidation States ON (Upper-Right Superscripts)'
            : '🔢 Oxidation States OFF'
        );
      }
    });

    document.getElementById('btn-chem-autobalance')?.addEventListener('click', () => {
      this.handleAutoBalanceButtonClick();
    });

    this.autoContrastBtn?.addEventListener('click', () => {
      this.autoContrast = !this.autoContrast;
      this.autoContrastBtn.classList.toggle('active-toggle', this.autoContrast);
      this.autoContrastBtn.textContent = this.autoContrast
        ? '⚡ Auto-Contrast: ON'
        : '🎨 Auto-Contrast: OFF';
    });

    this.baseColorInput?.addEventListener('input', (e) => {
      this.customBaseColor = e.target.value;
      this.autoContrast = false;
      this.autoContrastBtn?.classList.remove('active-toggle');
      if (this.autoContrastBtn) this.autoContrastBtn.textContent = '🎨 Custom Ink Color';
      if (this.unifiedMf) this.unifiedMf.style.color = this.customBaseColor;
    });

    document.getElementById('btn-chem-clear-editor')?.addEventListener('click', () => {
      this.setUnifiedLatexValue('');
      this.unifiedMf?.focus();
    });

    this.modalEl.querySelectorAll('[data-spawn-organic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.spawnOrganicVectorStructure(btn.getAttribute('data-spawn-organic'));
      });
    });

    this.modalEl.querySelectorAll('[data-insert-part]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const partMode = btn.getAttribute('data-insert-part');
        if (partMode === 'separate') {
          this.commitSeparatePartsToBoard();
        } else {
          this.commitChemicalPartOrFullToBoard(partMode);
        }
      });
    });

    this.commitBtnEl?.addEventListener('click', () => {
      this.commitChemicalPartOrFullToBoard('full');
    });
  }

  /* ============================================================================
   * Skeletal Hydrocarbon & Aromatic Ring Methods
   * ============================================================================ */
  generateZigzagSkeletalChain(numCarbons = 6) {
    const n = Math.max(2, Math.min(12, Number(numCarbons) || 6));
    this.skeletalChainLength = n;
    this.skeletalNodes = [];
    this.skeletalBonds = [];

    const bondLen = 46;
    const angleRad = Math.PI / 6;
    const dx = Math.cos(angleRad) * bondLen;
    const dy = Math.sin(angleRad) * bondLen;

    const totalWidth = (n - 1) * dx;
    const startX = Math.round((820 - totalWidth) / 2);
    const centerY = 76;

    for (let i = 0; i < n; i += 1) {
      this.skeletalNodes.push({
        x: Math.round(startX + i * dx),
        y: Math.round(centerY + (i % 2 === 0 ? dy / 2 : -dy / 2)),
        group: 'none'
      });
      if (i > 0) {
        this.skeletalBonds.push({ a: i - 1, b: i, order: 1 });
      }
    }
    this.selectedSkeletalNodeIdx = n - 1;
    this.renderSkeletalPreviewCanvas();
  }

  generateCycloalkaneSkeletalRing(ringSize = 6) {
    const n = Math.max(3, Math.min(8, Number(ringSize) || 6));
    this.skeletalNodes = [];
    this.skeletalBonds = [];
    const cx = 410;
    const cy = 76;
    const r = 46;

    for (let i = 0; i < n; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
      this.skeletalNodes.push({
        x: Math.round(cx + Math.cos(a) * r),
        y: Math.round(cy + Math.sin(a) * r),
        group: 'none'
      });
      this.skeletalBonds.push({ a: i, b: (i + 1) % n, order: 1 });
    }
    this.selectedSkeletalNodeIdx = 0;
    this.renderSkeletalPreviewCanvas();
  }

  sproutCarbonFromNode(nodeIdx) {
    const baseNode = this.skeletalNodes[nodeIdx];
    if (!baseNode) return;

    const connectedAngles = this.skeletalBonds
      .filter((b) => b.a === nodeIdx || b.b === nodeIdx)
      .map((b) => {
        const other = this.skeletalNodes[b.a === nodeIdx ? b.b : b.a];
        return Math.atan2(other.y - baseNode.y, other.x - baseNode.x);
      });

    const candidateAngles = [
      -Math.PI / 6,
      Math.PI / 6,
      -Math.PI / 2,
      Math.PI / 2,
      (-5 * Math.PI) / 6,
      (5 * Math.PI) / 6
    ];

    let bestAngle = candidateAngles[0];
    let maxMinDiff = -1;
    candidateAngles.forEach((cand) => {
      if (connectedAngles.length === 0) return;
      const minDiff = Math.min(
        ...connectedAngles.map((ca) => {
          let diff = Math.abs(cand - ca);
          if (diff > Math.PI) diff = 2 * Math.PI - diff;
          return diff;
        })
      );
      if (minDiff > maxMinDiff) {
        maxMinDiff = minDiff;
        bestAngle = cand;
      }
    });

    const bondLen = 44;
    const newX = Math.max(36, Math.min(784, Math.round(baseNode.x + Math.cos(bestAngle) * bondLen)));
    const newY = Math.max(22, Math.min(130, Math.round(baseNode.y + Math.sin(bestAngle) * bondLen)));

    const newIdx = this.skeletalNodes.length;
    this.skeletalNodes.push({ x: newX, y: newY, group: 'none' });
    this.skeletalBonds.push({ a: nodeIdx, b: newIdx, order: 1 });
    this.selectedSkeletalNodeIdx = newIdx;
    this.renderSkeletalPreviewCanvas();
  }

  bindSkeletalBuilderEvents() {
    const lenSlider = document.getElementById('input-skeletal-length');
    const lenLabel = document.getElementById('label-skeletal-length');
    const alkaneNames = {
      2: 'Ethane', 3: 'Propane', 4: 'Butane', 5: 'Pentane', 6: 'Hexane',
      7: 'Heptane', 8: 'Octane', 9: 'Nonane', 10: 'Decane', 11: 'Undecane', 12: 'Dodecane'
    };

    lenSlider?.addEventListener('input', (e) => {
      const n = Number(e.target.value) || 6;
      if (lenLabel) lenLabel.textContent = `C${n} (${alkaneNames[n] || 'Alkane'})`;
      this.generateZigzagSkeletalChain(n);
    });

    this.modalEl.querySelectorAll('[data-skel-ring]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rSize = Number(btn.getAttribute('data-skel-ring')) || 6;
        this.generateCycloalkaneSkeletalRing(rSize);
      });
    });

    document.getElementById('btn-skeletal-add-carbon')?.addEventListener('click', () => {
      this.sproutCarbonFromNode(this.selectedSkeletalNodeIdx);
    });

    document.getElementById('btn-insert-skeletal-board')?.addEventListener('click', () => {
      this.commitSkeletalStructureToBoard();
    });

    if (!this.skeletalCanvasEl) return;

    this.skeletalCanvasEl.addEventListener('pointerdown', (e) => {
      const rect = this.skeletalCanvasEl.getBoundingClientRect();
      const scaleX = this.skeletalCanvasEl.width / rect.width;
      const scaleY = this.skeletalCanvasEl.height / rect.height;
      const px = (e.clientX - rect.left) * scaleX;
      const py = (e.clientY - rect.top) * scaleY;

      for (let i = 0; i < this.skeletalNodes.length; i += 1) {
        const n = this.skeletalNodes[i];
        if (Math.hypot(px - n.x, py - n.y) <= 13) {
          this.selectedSkeletalNodeIdx = i;
          const brushMode = document.getElementById('select-skeletal-group')?.value || 'cycle';
          const groupIds = SKELETAL_SUBSTITUENTS.map((s) => s.id);
          if (brushMode === 'cycle') {
            const currIdx = groupIds.indexOf(n.group || 'none');
            n.group = groupIds[(currIdx + 1) % groupIds.length];
          } else {
            n.group = n.group === brushMode ? 'none' : brushMode;
          }
          this.renderSkeletalPreviewCanvas();
          return;
        }
      }

      for (let i = 0; i < this.skeletalBonds.length; i += 1) {
        const b = this.skeletalBonds[i];
        const na = this.skeletalNodes[b.a];
        const nb = this.skeletalNodes[b.b];
        if (!na || !nb) continue;
        const dx = nb.x - na.x;
        const dy = nb.y - na.y;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1) continue;
        const t = Math.max(0.15, Math.min(0.85, ((px - na.x) * dx + (py - na.y) * dy) / lenSq));
        const projX = na.x + t * dx;
        const projY = na.y + t * dy;
        if (Math.hypot(px - projX, py - projY) <= 11) {
          b.order = (b.order % 3) + 1;
          this.renderSkeletalPreviewCanvas();
          return;
        }
      }

      const baseNode = this.skeletalNodes[this.selectedSkeletalNodeIdx];
      if (baseNode) {
        const angle = Math.atan2(py - baseNode.y, px - baseNode.x);
        const snappedAngle = Math.round(angle / (Math.PI / 6)) * (Math.PI / 6);
        const bondLen = 44;
        const newX = Math.max(30, Math.min(790, Math.round(baseNode.x + Math.cos(snappedAngle) * bondLen)));
        const newY = Math.max(22, Math.min(130, Math.round(baseNode.y + Math.sin(snappedAngle) * bondLen)));
        const newIdx = this.skeletalNodes.length;
        this.skeletalNodes.push({ x: newX, y: newY, group: 'none' });
        this.skeletalBonds.push({ a: this.selectedSkeletalNodeIdx, b: newIdx, order: 1 });
        this.selectedSkeletalNodeIdx = newIdx;
        this.renderSkeletalPreviewCanvas();
      }
    });
  }

  renderSkeletalPreviewCanvas() {
    const ctx = this.skeletalCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, 820, 150);

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';

    this.skeletalBonds.forEach((b) => {
      const na = this.skeletalNodes[b.a];
      const nb = this.skeletalNodes[b.b];
      if (!na || !nb) return;
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.lineTo(nb.x, nb.y);
      ctx.stroke();

      if (b.order === 2 || b.order === 3) {
        const off = 4.5;
        ctx.beginPath();
        ctx.moveTo(na.x + nx * off * 0.85, na.y + ny * off * 0.85);
        ctx.lineTo(nb.x + nx * off * 0.85, nb.y + ny * off * 0.85);
        ctx.stroke();
      }
      if (b.order === 3) {
        const off = -4.5;
        ctx.beginPath();
        ctx.moveTo(na.x + nx * off * 0.85, na.y + ny * off * 0.85);
        ctx.lineTo(nb.x + nx * off * 0.85, nb.y + ny * off * 0.85);
        ctx.stroke();
      }
    });

    this.skeletalNodes.forEach((n, idx) => {
      const isSelected = idx === this.selectedSkeletalNodeIdx;
      ctx.beginPath();
      ctx.arc(n.x, n.y, isSelected ? 5.5 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#34d399' : '#38bdf8';
      ctx.fill();

      if (n.group && n.group !== 'none') {
        const dirY = idx % 2 === 0 ? 1 : -1;
        const branchEndY = n.y + dirY * 24;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        if (n.group === '=O') {
          ctx.moveTo(n.x - 2.5, n.y);
          ctx.lineTo(n.x - 2.5, branchEndY);
          ctx.moveTo(n.x + 2.5, n.y);
          ctx.lineTo(n.x + 2.5, branchEndY);
        } else {
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(n.x, branchEndY);
        }
        ctx.stroke();

        const labelText =
          n.group === '=O' ? 'O' : n.group === 'Me' ? 'CH₃' : n.group === 'Et' ? 'C₂H₅' : n.group;
        ctx.fillStyle = n.group.includes('O') ? '#f87171' : n.group.includes('N') ? '#818cf8' : '#4ade80';
        ctx.font = "700 12px 'Latin Modern Math', serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, n.x, branchEndY + dirY * 9);
      }
    });
  }

  commitSkeletalStructureToBoard() {
    if (this.skeletalNodes.length < 2) return;
    const { fabric } = window;
    const state = store.getState();
    const strokeColor = resolveAutoContrastColor(state.theme, state.customBgColor);

    const cxMean =
      this.skeletalNodes.reduce((s, n) => s + n.x, 0) / this.skeletalNodes.length;
    const cyMean =
      this.skeletalNodes.reduce((s, n) => s + n.y, 0) / this.skeletalNodes.length;

    const items = [];

    this.skeletalBonds.forEach((b) => {
      const na = this.skeletalNodes[b.a];
      const nb = this.skeletalNodes[b.b];
      if (!na || !nb) return;
      const x1 = na.x - cxMean;
      const y1 = na.y - cyMean;
      const x2 = nb.x - cxMean;
      const y2 = nb.y - cyMean;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      items.push(
        new fabric.Path(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`, {
          fill: 'transparent',
          stroke: strokeColor,
          strokeWidth: 2.6,
          strokeLineCap: 'round'
        })
      );

      if (b.order === 2 || b.order === 3) {
        const off = 5;
        items.push(
          new fabric.Path(
            `M ${(x1 + nx * off).toFixed(1)} ${(y1 + ny * off).toFixed(1)} L ${(x2 + nx * off).toFixed(1)} ${(y2 + ny * off).toFixed(1)}`,
            {
              fill: 'transparent',
              stroke: strokeColor,
              strokeWidth: 2.5,
              strokeLineCap: 'round'
            }
          )
        );
      }
      if (b.order === 3) {
        const off = -5;
        items.push(
          new fabric.Path(
            `M ${(x1 + nx * off).toFixed(1)} ${(y1 + ny * off).toFixed(1)} L ${(x2 + nx * off).toFixed(1)} ${(y2 + ny * off).toFixed(1)}`,
            {
              fill: 'transparent',
              stroke: strokeColor,
              strokeWidth: 2.5,
              strokeLineCap: 'round'
            }
          )
        );
      }
    });

    this.skeletalNodes.forEach((n, idx) => {
      if (!n.group || n.group === 'none') return;
      const x = n.x - cxMean;
      const y = n.y - cyMean;
      const dirY = idx % 2 === 0 ? 1 : -1;
      const branchEndY = y + dirY * 26;

      if (n.group === '=O') {
        items.push(
          new fabric.Path(
            `M ${(x - 2.5).toFixed(1)} ${y.toFixed(1)} L ${(x - 2.5).toFixed(1)} ${branchEndY.toFixed(1)} M ${(x + 2.5).toFixed(1)} ${y.toFixed(1)} L ${(x + 2.5).toFixed(1)} ${branchEndY.toFixed(1)}`,
            {
              fill: 'transparent',
              stroke: strokeColor,
              strokeWidth: 2.4,
              strokeLineCap: 'round'
            }
          )
        );
      } else {
        items.push(
          new fabric.Path(`M ${x.toFixed(1)} ${y.toFixed(1)} L ${x.toFixed(1)} ${branchEndY.toFixed(1)}`, {
            fill: 'transparent',
            stroke: strokeColor,
            strokeWidth: 2.5,
            strokeLineCap: 'round'
          })
        );
      }

      const labelText =
        n.group === '=O' ? 'O' : n.group === 'Me' ? 'CH₃' : n.group === 'Et' ? 'C₂H₅' : n.group;

      items.push(
        new fabric.Text(labelText, {
          left: x,
          top: branchEndY + dirY * 12,
          fontFamily: this.selectedFontFamily,
          fontSize: 16,
          fontWeight: 'normal',
          fill: strokeColor,
          originX: 'center',
          originY: 'center'
        })
      );
    });

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const centerWorldX = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const centerWorldY = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    const targetToReplace =
      this.editingChemTarget && this.editingChemTarget.omniType === 'skeletal-structure'
        ? this.editingChemTarget
        : null;

    const groupObj = new fabric.Group(items, {
      left: targetToReplace ? targetToReplace.left : centerWorldX - 140,
      top: targetToReplace ? targetToReplace.top : centerWorldY - 60,
      scaleX: targetToReplace ? targetToReplace.scaleX : 1.15,
      scaleY: targetToReplace ? targetToReplace.scaleY : 1.15,
      angle: targetToReplace ? targetToReplace.angle : 0,
      objectCaching: false
    });

    stampOmniMetadata(groupObj, {
      omniId: targetToReplace?.omniId || generateOmniId('skeletal-chain'),
      omniType: 'skeletal-structure',
      autoContrast: true,
      baseStrokeColor: NEUTRAL_DARK_INK
    });

    groupObj.set('chemMeta', {
      skeletalNodes: JSON.parse(JSON.stringify(this.skeletalNodes)),
      skeletalBonds: JSON.parse(JSON.stringify(this.skeletalBonds)),
      skeletalChainLength: this.skeletalChainLength
    });
    applyObjectInteractionState(groupObj);

    if (targetToReplace && this.canvas.getObjects().includes(targetToReplace)) {
      const idx = this.canvas.getObjects().indexOf(targetToReplace);
      this.canvas.remove(targetToReplace);
      this.canvas.insertAt(groupObj, idx, false);
    } else {
      this.canvas.add(groupObj);
    }

    this.canvas.setActiveObject(groupObj);
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(groupObj);
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState('chem:skeletal-inserted');
    this.boardManager.scheduleThumbnailUpdate();

    this.closeChemModal();
    if (this.onToast) {
      this.onToast('⛓ Inserted Vector Skeletal Hydrocarbon Structure!');
    }
  }

  openSkeletalEditorForObject(skelObj) {
    if (!skelObj || !skelObj.chemMeta?.skeletalNodes) return;
    this.editingChemTarget = skelObj;
    this.skeletalNodes = JSON.parse(JSON.stringify(skelObj.chemMeta.skeletalNodes));
    this.skeletalBonds = JSON.parse(JSON.stringify(skelObj.chemMeta.skeletalBonds || []));
    this.selectedSkeletalNodeIdx = 0;

    this.modalEl.classList.remove('hidden');
    this.switchRibbonTab('skeletal');
  }

  getHexagonVertices(ox, oy, radius) {
    const verts = [];
    for (let i = 0; i < 6; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 3;
      verts.push({
        x: ox + Math.cos(angle) * radius,
        y: oy + Math.sin(angle) * radius,
        angle
      });
    }
    return verts;
  }

  buildKekuleBenzenePrimitives(ox, oy, radius = 60, strokeColor = '#1e293b', doubleBondSides = [0, 2, 4]) {
    const { fabric } = window;
    const verts = this.getHexagonVertices(ox, oy, radius);
    const innerVerts = this.getHexagonVertices(ox, oy, radius * 0.78);
    const items = [];

    const hexCmds = verts.map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${v.x.toFixed(2)} ${v.y.toFixed(2)}`);
    hexCmds.push('Z');
    items.push(
      new fabric.Path(hexCmds.join(' '), {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: 2.5,
        strokeLineJoin: 'round'
      })
    );

    doubleBondSides.forEach((sideIdx) => {
      const a = innerVerts[sideIdx % 6];
      const b = innerVerts[(sideIdx + 1) % 6];
      items.push(
        new fabric.Path(`M ${a.x.toFixed(2)} ${a.y.toFixed(2)} L ${b.x.toFixed(2)} ${b.y.toFixed(2)}`, {
          fill: 'transparent',
          stroke: strokeColor,
          strokeWidth: 2.5,
          strokeLineCap: 'round'
        })
      );
    });

    return items;
  }

  buildDelocalizedBenzenePrimitives(ox, oy, radius = 60, strokeColor = '#1e293b') {
    const { fabric } = window;
    const verts = this.getHexagonVertices(ox, oy, radius);
    const hexCmds = verts.map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${v.x.toFixed(2)} ${v.y.toFixed(2)}`);
    hexCmds.push('Z');

    return [
      new fabric.Path(hexCmds.join(' '), {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: 2.5,
        strokeLineJoin: 'round'
      }),
      new fabric.Circle({
        left: ox,
        top: oy,
        radius: radius * 0.56,
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: 2.2,
        strokeDashArray: [6, 4],
        originX: 'center',
        originY: 'center'
      })
    ];
  }

  buildFullBenzeneResonanceShowcaseGroup(centerWorldX, centerWorldY, strokeColor) {
    const { fabric } = window;
    const items = [];
    const r = 54;
    const leftOx = -205;
    const leftOy = 0;

    items.push(...this.buildKekuleBenzenePrimitives(leftOx, leftOy, r, strokeColor, [0, 2, 4]));

    [0, 2, 4].forEach((sideIdx) => {
      const startMidAngle = -Math.PI / 2 + (sideIdx + 0.5) * (Math.PI / 3);
      const endMidAngle = -Math.PI / 2 + (sideIdx + 1.42) * (Math.PI / 3);
      const ctrlAngle = (startMidAngle + endMidAngle) / 2;

      const sx = leftOx + Math.cos(startMidAngle) * (r * 0.72);
      const sy = leftOy + Math.sin(startMidAngle) * (r * 0.72);
      const cx = leftOx + Math.cos(ctrlAngle) * (r * 0.22);
      const cy = leftOy + Math.sin(ctrlAngle) * (r * 0.22);
      const ex = leftOx + Math.cos(endMidAngle) * (r * 0.78);
      const ey = leftOy + Math.sin(endMidAngle) * (r * 0.78);

      items.push(
        new fabric.Path(`M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, {
          fill: 'transparent',
          stroke: '#ef4444',
          strokeWidth: 2.1,
          strokeLineCap: 'round'
        })
      );

      const tipAngle = Math.atan2(ey - cy, ex - cx);
      const headLen = 8.5;
      const hx1 = ex - headLen * Math.cos(tipAngle - 0.5);
      const hy1 = ey - headLen * Math.sin(tipAngle - 0.5);
      const hx2 = ex - headLen * Math.cos(tipAngle + 0.5);
      const hy2 = ey - headLen * Math.sin(tipAngle + 0.5);
      items.push(
        new fabric.Path(`M ${hx1.toFixed(1)} ${hy1.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)} L ${hx2.toFixed(1)} ${hy2.toFixed(1)} Z`, {
          fill: '#ef4444',
          stroke: '#ef4444',
          strokeWidth: 1
        })
      );
    });

    items.push(
      new fabric.Path('M -130 0 L -76 0 M -121 -6 L -131 0 L -121 6 M -85 -6 L -75 0 L -85 6', {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: 2.3,
        strokeLineCap: 'round',
        strokeLineJoin: 'round'
      }),
      ...this.buildKekuleBenzenePrimitives(0, 0, r, strokeColor, [1, 3, 5]),
      new fabric.Path('M 82 -6 L 116 -6 M 82 0 L 116 0 M 82 6 L 116 6', {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: 2.2,
        strokeLineCap: 'round'
      }),
      ...this.buildDelocalizedBenzenePrimitives(200, 0, r, strokeColor)
    );

    return new fabric.Group(items, {
      left: centerWorldX - 270,
      top: centerWorldY - 65,
      objectCaching: false
    });
  }

  spawnOrganicVectorStructure(kind) {
    const { fabric } = window;
    if (!fabric) return;

    const state = store.getState();
    const strokeColor = resolveAutoContrastColor(state.theme, state.customBgColor);
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const cx = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const cy = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    let groupObj = null;
    if (kind === 'kekule-benzene') {
      const items = this.buildKekuleBenzenePrimitives(0, 0, 60, strokeColor, [0, 2, 4]);
      groupObj = new fabric.Group(items, { left: cx - 65, top: cy - 65, objectCaching: false });
    } else if (kind === 'delocalized-benzene') {
      const items = this.buildDelocalizedBenzenePrimitives(0, 0, 60, strokeColor);
      groupObj = new fabric.Group(items, { left: cx - 65, top: cy - 65, objectCaching: false });
    } else if (kind === 'phenol') {
      const items = this.buildKekuleBenzenePrimitives(0, 0, 56, strokeColor, [0, 2, 4]);
      items.push(
        new fabric.Path('M 0 -56 L 0 -88', {
          fill: 'transparent',
          stroke: strokeColor,
          strokeWidth: 2.5,
          strokeLineCap: 'round'
        }),
        new fabric.Text('OH', {
          left: 0,
          top: -104,
          fontFamily: this.selectedFontFamily,
          fontSize: 18,
          fill: strokeColor,
          originX: 'center',
          originY: 'center'
        })
      );
      groupObj = new fabric.Group(items, { left: cx - 65, top: cy - 90, objectCaching: false });
    } else if (kind === 'benzene-resonance') {
      groupObj = this.buildFullBenzeneResonanceShowcaseGroup(cx, cy, strokeColor);
    }

    if (!groupObj) return;

    stampOmniMetadata(groupObj, {
      omniId: generateOmniId(`chem-${kind}`),
      omniType: 'organic-ring-structure',
      autoContrast: true,
      baseStrokeColor: NEUTRAL_DARK_INK
    });
    groupObj.set('chemMeta', { organicKind: kind });
    applyObjectInteractionState(groupObj);

    this.canvas.add(groupObj);
    this.canvas.setActiveObject(groupObj);
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(groupObj);
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState(`chem:organic-${kind}`);
    this.boardManager.scheduleThumbnailUpdate();

    this.closeChemModal();
  }

  openChemModal(existingChemObj = null) {
    if (!this.modalEl) return;
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.editingChemTarget = existingChemObj || null;

    if (existingChemObj && existingChemObj.chemMeta) {
      const meta = existingChemObj.chemMeta;
      const restoredLatex =
        meta.unifiedLatex || buildUnifiedLatexFromParsed(meta) || meta.reactants || '';
      this.setUnifiedLatexValue(restoredLatex);

      if (meta.fontFamily && this.fontSelectEl) {
        this.selectedFontFamily = meta.fontFamily;
        this.fontSelectEl.value = meta.fontFamily;
        if (this.unifiedMf) this.unifiedMf.style.fontFamily = meta.fontFamily;
      }
      if (meta.fontSize && this.sizeSelectEl) {
        this.selectedFontSize = Number(meta.fontSize) || 28;
        this.sizeSelectEl.value = String(this.selectedFontSize);
      }
      this.isBold = meta.fontWeight === 'bold';
      this.isItalic = meta.fontStyle === 'italic';
      this.boldBtnEl?.classList.toggle('active', this.isBold);
      this.italicBtnEl?.classList.toggle('active', this.isItalic);

      this.colorizeElements = Boolean(meta.colorizeElements);
      this.colorizeToggleBtn?.classList.toggle('active', this.colorizeElements);

      this.showOxidationNumbers = Boolean(meta.showOxidationNumbers);
      this.oxidationToggleBtn?.classList.toggle('active', this.showOxidationNumbers);

      if (this.chkBoxAbove) this.chkBoxAbove.checked = Boolean(meta.boxAbove);
      if (this.chkBoxBelow) this.chkBoxBelow.checked = Boolean(meta.boxBelow);

      this.autoContrast = existingChemObj.autoContrast !== false;
      this.autoContrastBtn?.classList.toggle('active-toggle', this.autoContrast);

      if (this.commitBtnEl) {
        this.commitBtnEl.textContent = '✓ Update on Board';
      }
    } else {
      this.editingChemTarget = null;
      if (this.commitBtnEl) {
        this.commitBtnEl.textContent = '✓ Insert on Board';
      }
    }

    this.switchRibbonTab('chem');
    this.modalEl.classList.remove('hidden');
    this.syncModularButtonsState();
    setTimeout(() => {
      this.unifiedMf?.focus();
    }, 30);
  }

  closeChemModal() {
    if (!this.modalEl) return;
    this.modalEl.classList.add('hidden');
    this.editingChemTarget = null;
    store.setState({ activeTool: 'select' }, 'tool:changed');
  }

  refreshAllBoardChemContrast() {
    const state = store.getState();
    const targetBaseColor = resolveAutoContrastColor(state.theme, state.customBgColor);
    const chemObjects = [...this.canvas.getObjects()].filter(
      (obj) =>
        obj.omniType === 'chemical-equation' &&
        obj.autoContrast &&
        obj.chemMeta &&
        (obj.chemMeta.reactants || obj.chemMeta.products || obj.chemMeta.aboveArrow)
    );

    chemObjects.forEach((obj) => {
      const rebuilt = buildNativeVectorChemicalGroup(obj.chemMeta, targetBaseColor);
      if (!rebuilt) return;
      rebuilt.set({
        left: obj.left,
        top: obj.top,
        scaleX: obj.scaleX || 1,
        scaleY: obj.scaleY || 1,
        angle: obj.angle || 0
      });
      stampOmniMetadata(rebuilt, {
        omniId: obj.omniId,
        omniType: 'chemical-equation',
        autoContrast: true,
        omniLocked: obj.omniLocked || false,
        infiniteCloner: obj.infiniteCloner || false,
        baseStrokeColor: NEUTRAL_DARK_INK
      });
      rebuilt.set('chemMeta', obj.chemMeta);
      applyObjectInteractionState(rebuilt);
      const idx = this.canvas.getObjects().indexOf(obj);
      this.canvas.remove(obj);
      if (idx >= 0) {
        this.canvas.insertAt(rebuilt, idx, false);
      } else {
        this.canvas.add(rebuilt);
      }
    });

    this.canvas.requestRenderAll();
  }

  bindCanvasAndThemeEvents() {
    const syncFloatingBar = () => this.syncFloatingEditBarPosition();
    this.canvas.on('selection:created', syncFloatingBar);
    this.canvas.on('selection:updated', syncFloatingBar);
    this.canvas.on('selection:cleared', syncFloatingBar);
    this.canvas.on('object:moving', syncFloatingBar);
    this.canvas.on('object:scaling', syncFloatingBar);
    this.canvas.on('after:render', syncFloatingBar);

    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (!target || target.omniLocked) return;
      if (target.omniType === 'skeletal-structure' && target.chemMeta?.skeletalNodes) {
        this.openSkeletalEditorForObject(target);
      } else if (isChemicalEquationObject(target)) {
        this.openChemModal(target);
      }
    });

    store.on('theme:changed', () => {
      this.refreshAllBoardChemContrast();
    });
  }
}

export function initChemicalEquations(omniApp) {
  return new ChemicalEquationsFeature(omniApp);
}

export default initChemicalEquations;