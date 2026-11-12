/**
 * OmniBoard PWA — Task A Overhaul:
 * Ribbon-Style Chemical Formula, Reaction & Skeletal Studio (`js/features/chemical-equations.js`)
 *
 * Key Upgrades:
 *  1. Clean Tabbed Ribbon Interface modeled after MS Word / Smartboard Chemistry Ribbon:
 *     - Tabs: [H₂O Chemistry] [→⋅⋅ Arrows & Conditions] [aᵇ Scripts & Isotopes] [( ) Brackets & Bonds] [Skeletal & Rings] [Presets]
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
import { gcd, lcm, getViewportCenterWorld, dist } from '../core/utils.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';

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

    /* MolDraw 2D Skeletal Structure & Reaction Studio (Tab 5) */
    .chem-ribbon-modal.moldraw-mode {
      width: min(1040px, 97vw);
    }

    .moldraw-linear-bar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 6px 8px;
      width: 100%;
    }

    .moldraw-linear-input {
      flex: 1;
      min-width: 220px;
      background: #090d16;
      color: #f8fafc;
      border: 1.5px solid #38bdf8;
      border-radius: 6px;
      padding: 5px 10px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 12.5px;
      font-weight: 700;
      outline: none;
      user-select: text !important;
      -webkit-user-select: text !important;
    }

    .moldraw-iupac-banner {
      background: rgba(16, 185, 129, 0.14);
      border: 1px solid rgba(16, 185, 129, 0.5);
      color: #34d399;
      border-radius: 999px;
      padding: 3px 11px;
      font-size: 11.5px;
      font-weight: 800;
      letter-spacing: 0.01em;
    }

    .moldraw-studio-shell {
      display: grid;
      grid-template-columns: 84px 1fr 88px;
      grid-template-rows: 320px auto;
      gap: 6px;
      width: 100%;
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 6px;
      color: #f8fafc;
      position: relative;
    }

    .moldraw-left-bar {
      grid-column: 1;
      grid-row: 1 / span 2;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 4px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      grid-auto-rows: 32px;
      gap: 3px;
      align-content: start;
      overflow-y: auto;
    }

    .moldraw-canvas-wrap {
      grid-column: 2;
      grid-row: 1;
      position: relative;
      background: #090d16;
      border: 1px solid #334155;
      border-radius: 8px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .skeletal-ribbon-stage {
      width: 100%;
      height: 100%;
      background: radial-gradient(circle at center, #0f172a 0%, #090d16 100%);
      cursor: crosshair;
      display: block;
    }

    .moldraw-top-overlay {
      position: absolute;
      top: 6px;
      left: 8px;
      right: 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      pointer-events: none;
      gap: 6px;
    }

    .moldraw-top-overlay > * {
      pointer-events: auto;
    }

    .moldraw-formula-pill {
      background: rgba(15, 23, 42, 0.88);
      border: 1px solid rgba(56, 189, 248, 0.4);
      color: #38bdf8;
      border-radius: 999px;
      padding: 3px 10px;
      font-size: 11px;
      font-weight: 700;
      font-family: 'Latin Modern Math', Inter, sans-serif;
    }

    .moldraw-bottom-bar {
      grid-column: 2;
      grid-row: 2;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 4px 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 4px;
    }

    .moldraw-right-bar {
      grid-column: 3;
      grid-row: 1 / span 2;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 4px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      grid-auto-rows: 29px;
      gap: 3px;
      align-content: start;
      overflow-y: auto;
    }

    .moldraw-btn {
      background: #0f172a;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 3px;
      padding: 0 4px;
      transition: all 0.1s ease;
    }

    .moldraw-btn:hover {
      background: #334155;
      border-color: #38bdf8;
      color: #ffffff;
    }

    .moldraw-btn.active {
      background: #2563eb;
      border-color: #60a5fa;
      color: #ffffff;
      box-shadow: 0 0 0 1px rgba(96, 165, 250, 0.4);
    }

    .moldraw-ring-btn {
      height: 30px;
      padding: 0 8px;
      font-size: 11px;
    }

    .moldraw-ptable-popover {
      position: absolute;
      inset: 10px;
      background: rgba(15, 23, 42, 0.98);
      border: 1.5px solid #38bdf8;
      border-radius: 10px;
      padding: 10px;
      z-index: 40;
      display: flex;
      flex-direction: column;
      gap: 8px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.75);
    }

    .moldraw-ptable-grid {
      display: grid;
      grid-template-columns: repeat(18, 1fr);
      gap: 2px;
      flex: 1;
      overflow: auto;
    }

    .moldraw-pt-cell {
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #334155;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 2px 0;
      min-height: 26px;
    }

    .moldraw-pt-cell:hover {
      background: #2563eb;
      border-color: #93c5fd;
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
      <button type="button" id="btn-canvas-edit-chem" class="top-pill-btn top-pill-blue" style="height:26px;padding:0 10px;font-size:11px;display:inline-flex;align-items:center;gap:4px;">
        ${VECTOR_ICONS.ballpoint}<span>Edit Formula / Reaction</span>
      </button>
      <button type="button" id="btn-canvas-toggle-ox" class="top-pill-btn" style="height:26px;padding:0 10px;font-size:11px;" title="Show/Hide Upper-Right Oxidation Numbers">
        Ox. States: OFF
      </button>
      <button type="button" id="btn-canvas-toggle-chem-color" class="top-pill-btn" style="height:26px;padding:0 10px;font-size:11px;display:inline-flex;align-items:center;gap:4px;" title="Toggle Element Colors">
        ${VECTOR_ICONS.palette}<span>Colors: OFF</span>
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
        ? 'Ox. States: ON'
        : 'Ox. States: OFF';
    }
    if (this.floatingColorBtnEl) {
      this.floatingColorBtnEl.classList.toggle('hidden', !isFormula);
      const colOn = Boolean(active.chemMeta?.colorizeElements);
      this.floatingColorBtnEl.classList.toggle('active', colOn);
      this.floatingColorBtnEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.palette}<span>Colors: ${colOn ? 'ON' : 'OFF'}</span></span>`;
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
            <span>Skeletal &amp; Rings</span>
          </button>
          <button type="button" class="chem-ribbon-tab" data-chem-tab="presets" title="Quick Catalysts, Conditions &amp; Reaction Presets">
            <span>Presets</span>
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
              <button type="button" id="btn-chem-colorize-toggle" class="chem-rbtn" title="Toggle CPK Element Colors">${VECTOR_ICONS.palette}</button>
              <button type="button" id="btn-chem-oxidation-toggle" class="chem-rbtn" title="Toggle Automatic Oxidation States on Upper-Right Corner" style="font-size:11px;font-weight:800;">Ox</button>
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
                  Balance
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

        <!-- TAB 5: MolDraw 2D Skeletal Chemical Structure & Reaction Studio -->
        <div class="chem-ribbon-panel hidden" data-chem-panel="skeletal" style="flex-direction:column;gap:5px;">
          <!-- Linear Condensed Formula -> 2D Skeletal Generator Bar -->
          <div class="moldraw-linear-bar">
            <span style="font-size:11px;font-weight:800;color:#93c5fd;white-space:nowrap;">Linear Formula → 2D:</span>
            <input
              id="input-moldraw-linear-formula"
              type="text"
              class="moldraw-linear-input"
              value="CH3-CH(CH3)-CH2-COOH"
              placeholder="e.g. CH3-CH(OH)-CH2-COOH, CH3-CH=CH-CHO, CH3COCH3, (CH3)2CH-Cl, C6H5-OH..."
              autocomplete="off"
              spellcheck="false"
            />
            <button type="button" id="btn-moldraw-build-linear" class="chem-footer-btn primary" style="height:28px;padding:0 10px;">
              Build 2D
            </button>
            <div style="display:inline-flex;gap:3px;flex-wrap:wrap;">
              <button type="button" class="moldraw-btn" data-linear-preset="CH3-CH2-CH2-OH" style="height:24px;padding:0 6px;font-size:10px;">1-Propanol</button>
              <button type="button" class="moldraw-btn" data-linear-preset="CH3-CH(CH3)-CH2-COOH" style="height:24px;padding:0 6px;font-size:10px;">3-Methylbutanoic</button>
              <button type="button" class="moldraw-btn" data-linear-preset="CH3-CO-CH2-CH3" style="height:24px;padding:0 6px;font-size:10px;">Butanone</button>
              <button type="button" class="moldraw-btn" data-linear-preset="CH3-CH=CH-CHO" style="height:24px;padding:0 6px;font-size:10px;">But-2-enal</button>
              <button type="button" class="moldraw-btn" data-linear-preset="C6H5-COOH" style="height:24px;padding:0 6px;font-size:10px;">Benzoic Acid</button>
            </div>
          </div>

          <div class="moldraw-studio-shell">
            <!-- LEFT TOOLBAR: Select, Eraser, Charges, Radicals/LP, Bonds, Chain, Arrows, Text, Brackets, Orbitals -->
            <div class="moldraw-left-bar">
              <button type="button" class="moldraw-btn" data-moldraw-tool="select" title="Select / Move Atom or Fragment">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m3 3 7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/></svg>
              </button>
              <button type="button" class="moldraw-btn" data-moldraw-tool="eraser" title="Eraser (Click Atom, Bond, or Annotation)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/></svg>
              </button>

              <button type="button" class="moldraw-btn" data-moldraw-tool="charge-plus" title="Positive Formal Charge (⊕)">⊕</button>
              <button type="button" class="moldraw-btn" data-moldraw-tool="charge-minus" title="Negative Formal Charge (⊖)">⊖</button>

              <button type="button" class="moldraw-btn" data-moldraw-tool="radical" title="Cycle Radical (•) / Lone Pair (••)" style="grid-column: span 2;">• / •• LP</button>

              <button type="button" class="moldraw-btn active" data-moldraw-tool="bond-single" title="Single Covalent Bond (Click or Drag)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="4" y1="18" x2="20" y2="6"/></svg>
              </button>
              <button type="button" class="moldraw-btn" data-moldraw-tool="bond-double" title="Double Covalent Bond (=)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="3" y1="16" x2="19" y2="4"/><line x1="6" y1="20" x2="22" y2="8"/></svg>
              </button>

              <button type="button" class="moldraw-btn" data-moldraw-tool="bond-triple" title="Triple Covalent Bond (≡)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="14" x2="17" y2="3"/><line x1="5" y1="17" x2="19" y2="6"/><line x1="7" y1="20" x2="21" y2="9"/></svg>
              </button>
              <button type="button" class="moldraw-btn" data-moldraw-tool="chain" title="Alkane Zigzag Chain Tool (Drag to grow Cₙ chain)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="2 16 8 8 15 16 22 8"/></svg>
              </button>

              <button type="button" class="moldraw-btn" data-moldraw-tool="bond-wedge" title="Up Solid Wedge Stereobond (Click existing wedge to flip)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><polygon points="3 19 19 4 22 9"/></svg>
              </button>
              <button type="button" class="moldraw-btn" data-moldraw-tool="bond-hash" title="Down Hashed Wedge Stereobond (Click existing hash to flip)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="18" x2="6" y2="20"/><line x1="8" y1="14" x2="11" y2="17"/><line x1="12" y1="10" x2="16" y2="14"/><line x1="16" y1="6" x2="21" y2="11"/></svg>
              </button>

              <button type="button" class="moldraw-btn" data-moldraw-tool="bond-wavy" title="Wavy Stereobond (Unknown E/Z or R/S)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 17c2-4 4 2 6-2s4 2 6-2 4 2 6-2"/></svg>
              </button>
              <button type="button" class="moldraw-btn" data-moldraw-tool="arrow" title="Reaction / Mechanism Arrow (Drag on canvas)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="3" y1="12" x2="21" y2="12"/><polyline points="15 6 21 12 15 18"/></svg>
              </button>

              <button type="button" class="moldraw-btn" data-moldraw-tool="text" title="Label Atom or Functional Group Text">T</button>
              <button type="button" class="moldraw-btn" data-moldraw-tool="bracket" title="Polymer / Repeat Brackets [ ]ₙ (Drag box)">[ ]ₙ</button>

              <button type="button" class="moldraw-btn" data-moldraw-tool="orbital" title="p-Orbital Lobe (Click Atom)" style="grid-column: span 2;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 12c-4-7-4-10 0-10s4 3 0 10zm0 0c4 7 4 10 0 10s-4-3 0-10z"/></svg>
                <span>Orbital</span>
              </button>
            </div>

            <!-- CENTER 2D SKELETAL CANVAS -->
            <div class="moldraw-canvas-wrap">
              <canvas id="skeletal-preview-canvas" width="760" height="316" class="skeletal-ribbon-stage"></canvas>
              <div class="moldraw-top-overlay">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span id="skeletal-iupac-readout" class="moldraw-iupac-banner">IUPAC: benzene</span>
                  <span id="skeletal-formula-readout" class="moldraw-formula-pill">C₆H₆ • 78.11 g/mol</span>
                </div>
                <div style="display:flex;gap:4px;align-items:center;">
                  <button type="button" id="btn-moldraw-toggle-ch" class="moldraw-btn" style="height:24px;padding:0 8px;border-color:#38bdf8;color:#38bdf8;" title="Toggle Carbon &amp; Hydrogen Display Mode (Skeletal Line vs. Terminal CH₃ vs. Show All C &amp; H)">
                    C/H: Skeletal
                  </button>
                  <button type="button" id="btn-moldraw-undo" class="moldraw-btn" style="height:24px;padding:0 8px;" title="Undo (Ctrl+Z)">↶ Undo</button>
                  <button type="button" id="btn-moldraw-redo" class="moldraw-btn" style="height:24px;padding:0 8px;" title="Redo (Ctrl+Y)">↷ Redo</button>
                  <button type="button" id="btn-moldraw-center" class="moldraw-btn" style="height:24px;padding:0 8px;" title="Center Structure">⌖ Center</button>
                  <button type="button" id="btn-moldraw-clear" class="moldraw-btn" style="height:24px;padding:0 8px;color:#fca5a5;" title="Clear MolDraw Canvas">✕ Clear</button>
                </div>
              </div>

              <!-- Interactive Periodic Table Popover -->
              <div id="moldraw-ptable-popover" class="moldraw-ptable-popover hidden">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span style="font-size:12px;font-weight:800;color:#38bdf8;">Periodic Table of Elements (Click any element to assign)</span>
                  <button type="button" id="btn-close-moldraw-ptable" class="moldraw-btn" style="height:22px;padding:0 8px;">✕ Close</button>
                </div>
                <div id="moldraw-ptable-grid" class="moldraw-ptable-grid"></div>
              </div>
            </div>

            <!-- BOTTOM RING BAR: C3 to C8 + Benzene + Delocalized + Naphthalene + Label Toggle -->
            <div class="moldraw-bottom-bar">
              <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
                <button type="button" class="moldraw-btn moldraw-ring-btn" data-moldraw-ring="3" title="Cyclopropane Ring (Click canvas, atom, or bond to fuse)">△ C₃</button>
                <button type="button" class="moldraw-btn moldraw-ring-btn" data-moldraw-ring="4" title="Cyclobutane Ring">□ C₄</button>
                <button type="button" class="moldraw-btn moldraw-ring-btn" data-moldraw-ring="5" title="Cyclopentane Ring">⬠ C₅</button>
                <button type="button" class="moldraw-btn moldraw-ring-btn" data-moldraw-ring="6" title="Cyclohexane Ring">⬡ C₆</button>
                <button type="button" class="moldraw-btn moldraw-ring-btn" data-moldraw-ring="7" title="Cycloheptane Ring">⬡₇ C₇</button>
                <button type="button" class="moldraw-btn moldraw-ring-btn" data-moldraw-ring="8" title="Cyclooctane Ring">⯃ C₈</button>
                <button type="button" class="moldraw-btn moldraw-ring-btn" data-moldraw-ring="benzene" title="Kekulé Benzene Ring (Click bond to fuse aromatic ring!)">⬡ Benzene</button>
                <button type="button" class="moldraw-btn moldraw-ring-btn" data-moldraw-ring="delocalized" title="Delocalized Aromatic Ring">◎ Aromatic</button>
                <button type="button" class="moldraw-btn moldraw-ring-btn" data-moldraw-ring="naphthalene" title="Fused Bicyclic Naphthalene">⬡⬡ Bicyclic</button>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <label style="font-size:11px;font-weight:700;color:#cbd5e1;display:inline-flex;align-items:center;gap:4px;cursor:pointer;" title="Include procedural IUPAC technical name underneath structure on board">
                  <input type="checkbox" id="chk-moldraw-include-iupac" checked />
                  <span>Include IUPAC Label</span>
                </label>
                <button type="button" id="btn-insert-skeletal-board" class="chem-footer-btn primary" style="height:30px;display:inline-flex;align-items:center;gap:4px;">
                  ${VECTOR_ICONS.pin}<span>Insert Structure on Board</span>
                </button>
              </div>
            </div>

            <!-- RIGHT ELEMENT BAR: H, C, N, O, S, P, F, Cl, Br, I + Functional Groups + Periodic Table -->
            <div class="moldraw-right-bar">
              <button type="button" class="moldraw-btn active" data-moldraw-el="C" style="color:#38bdf8;">C</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="H" style="color:#f8fafc;">H</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="N" style="color:#818cf8;">N</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="O" style="color:#f87171;">O</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="S" style="color:#fbbf24;">S</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="P" style="color:#fb923c;">P</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="F" style="color:#4ade80;">F</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="Cl" style="color:#4ade80;">Cl</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="Br" style="color:#fb7185;">Br</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="I" style="color:#c084fc;">I</button>

              <button type="button" class="moldraw-btn" data-moldraw-el="OH" title="Hydroxyl Group (-OH)">OH</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="NH2" title="Amino Group (-NH₂)">NH₂</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="COOH" title="Carboxyl Group (-COOH)" style="grid-column: span 2;">COOH</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="NO2" title="Nitro Group (-NO₂)">NO₂</button>
              <button type="button" class="moldraw-btn" data-moldraw-el="CN" title="Cyano Group (-CN)">CN</button>

              <button type="button" id="btn-moldraw-ptable" class="moldraw-btn" style="grid-column: span 2;background:#1e3a8a;border-color:#3b82f6;color:#93c5fd;height:32px;" title="Open Full Periodic Table">
                ⊞ Periodic
              </button>
            </div>
          </div>
        </div>

        <!-- TAB 6: Reaction & Formula Presets -->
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
          <button id="btn-chem-autocontrast" type="button" class="chem-footer-btn active-toggle" title="Automatically invert black/white formula ink when switching board themes" style="display:inline-flex;align-items:center;gap:4px;">
            ${VECTOR_ICONS.bolt}<span>Auto-Contrast: ON</span>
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
          <button type="button" class="chem-footer-btn" data-insert-part="separate" id="btn-insert-separate-parts" title="Insert Reactants, Arrow, and Products as 3 separate movable vector objects!" style="display:inline-flex;align-items:center;gap:4px;">
            ${VECTOR_ICONS.selectAfter}<span>Separate Pieces</span>
          </button>
          <button id="btn-commit-chem-board" type="button" class="chem-footer-btn primary" style="display:inline-flex;align-items:center;gap:4px;">
            ${VECTOR_ICONS.pin}<span>Insert on Board</span>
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
    this.modalEl.classList.toggle('moldraw-mode', tabId === 'skeletal');
    this.modalEl.querySelectorAll('[data-chem-tab]').forEach((tabBtn) => {
      tabBtn.classList.toggle('active', tabBtn.getAttribute('data-chem-tab') === tabId);
    });
    this.modalEl.querySelectorAll('[data-chem-panel]').forEach((panel) => {
      panel.classList.toggle('hidden', panel.getAttribute('data-chem-panel') !== tabId);
    });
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

  emitLiveChemState(forceVisible = null) {
    const isOpen =
      forceVisible !== null
        ? Boolean(forceVisible)
        : Boolean(this.modalEl && !this.modalEl.classList.contains('hidden'));
    const center = getViewportCenterWorld(this.canvas);
    const worldX = this.editingChemTarget
      ? Math.round(this.editingChemTarget.left || 400)
      : Math.round(center.x - 120);
    const worldY = this.editingChemTarget
      ? Math.round(this.editingChemTarget.top || 260)
      : Math.round(center.y - 30);

    let skeletalSnapshot = null;
    if (isOpen && this.activeTab === 'skeletal' && this.skeletalCanvasEl) {
      try {
        skeletalSnapshot = this.skeletalCanvasEl.toDataURL('image/png');
      } catch (_) {}
    }

    window.dispatchEvent(
      new CustomEvent('omni:chem-live-state', {
        detail: {
          visible: isOpen,
          activeTab: this.activeTab,
          worldPos: { x: worldX, y: worldY },
          latex: isOpen ? cleanMathLiveLatex(this.getUnifiedLatexValue()) : '',
          iupac: this.currentProceduralIUPAC || '',
          skeletalSnapshot
        }
      })
    );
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

    if (this.modalEl && !this.modalEl.classList.contains('hidden')) {
      this.emitLiveChemState(true);
    }
  }

  handleAutoBalanceButtonClick() {
    const raw = this.getUnifiedLatexValue();
    const parsed = parseUnifiedChemicalEquation(raw);
    if (!parsed.hasReactionArrow || !parsed.reactants || !parsed.products) {
      if (this.onToast) {
        this.onToast('Enter both Reactants and Products separated by a reaction arrow (→ or ⇌) to Auto-Balance');
      }
      return;
    }
    const result = autoBalanceChemicalReaction(parsed.reactants, parsed.products);
    if (!result) {
      if (this.onToast) {
        this.onToast('Could not auto-balance — verify the same chemical elements appear on both sides');
      }
      return;
    }
    parsed.reactants = result.balancedReactants;
    parsed.products = result.balancedProducts;
    this.setUnifiedLatexValue(buildUnifiedLatexFromParsed(parsed));
    if (this.onToast) {
      this.onToast(`Balanced: ${result.balancedReactants} ⟶ ${result.balancedProducts}`);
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
      if (this.onToast) this.onToast('Please type a chemical formula or reaction first');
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
    const center = getViewportCenterWorld(this.canvas);
    const centerWorldX = Math.round(center.x);
    const centerWorldY = Math.round(center.y);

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
          ? 'Updated Chemical Formula / Reaction on Board'
          : 'Inserted Vector Chemistry (Latin Modern Math) — Double-click anytime to edit!'
      );
    }
  }

  commitSeparatePartsToBoard() {
    const center = getViewportCenterWorld(this.canvas);
    const centerWorldX = Math.round(center.x);
    const centerWorldY = Math.round(center.y);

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
      this.onToast('Inserted Reactants, Arrow, and Products as 3 Separate Movable Vector Objects!');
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
            ? 'Element Colorizing ON'
            : 'Element Colorizing OFF (Classic Monochrome Serif)'
        );
      }
    });

    this.oxidationToggleBtn?.addEventListener('click', () => {
      this.showOxidationNumbers = !this.showOxidationNumbers;
      this.oxidationToggleBtn.classList.toggle('active', this.showOxidationNumbers);
      if (this.onToast) {
        this.onToast(
          this.showOxidationNumbers
            ? 'Automatic Oxidation States ON (Upper-Right Superscripts)'
            : 'Oxidation States OFF'
        );
      }
    });

    document.getElementById('btn-chem-autobalance')?.addEventListener('click', () => {
      this.handleAutoBalanceButtonClick();
    });

    this.autoContrastBtn?.addEventListener('click', () => {
      this.autoContrast = !this.autoContrast;
      this.autoContrastBtn.classList.toggle('active-toggle', this.autoContrast);
      this.autoContrastBtn.innerHTML = this.autoContrast
        ? `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.bolt}<span>Auto-Contrast: ON</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.palette}<span>Auto-Contrast: OFF</span></span>`;
    });

    this.baseColorInput?.addEventListener('input', (e) => {
      this.customBaseColor = e.target.value;
      this.autoContrast = false;
      this.autoContrastBtn?.classList.remove('active-toggle');
      if (this.autoContrastBtn) this.autoContrastBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.palette}<span>Custom Ink Color</span></span>`;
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
      if (this.activeTab === 'skeletal') {
        this.commitSkeletalStructureToBoard();
      } else {
        this.commitChemicalPartOrFullToBoard('full');
      }
    });
  }

/* ============================================================================
   * MolDraw 2D Skeletal Chemical Structure, Linear Parser & Procedural IUPAC Engine
   * ============================================================================ */
  ensureMolDrawStateInitialized() {
    if (this.molDrawInitialized) return;
    this.molDrawInitialized = true;
    this.molDrawTool = 'bond-single';
    this.molDrawActiveElement = 'C';
    this.molDrawActiveRing = null;
    this.molDrawShowCHMode = 'skeletal'; // 'skeletal' | 'terminal' | 'all'
    this.skeletalAnnotations = [];
    this.molDrawUndoStack = [];
    this.molDrawRedoStack = [];
    this.hoverNodeIdx = -1;
    this.hoverBondIdx = -1;
    this.dragState = null;
    this.currentProceduralIUPAC = 'benzene';
  }

  pushMolDrawUndoSnapshot() {
    this.ensureMolDrawStateInitialized();
    this.molDrawUndoStack.push(
      JSON.stringify({
        nodes: this.skeletalNodes,
        bonds: this.skeletalBonds,
        annotations: this.skeletalAnnotations || []
      })
    );
    if (this.molDrawUndoStack.length > 50) {
      this.molDrawUndoStack.shift();
    }
    this.molDrawRedoStack = [];
  }

  undoMolDrawStep() {
    if (!this.molDrawUndoStack || this.molDrawUndoStack.length === 0) {
      if (this.onToast) this.onToast('Nothing to undo in MolDraw');
      return;
    }
    try {
      this.molDrawRedoStack.push(
        JSON.stringify({
          nodes: this.skeletalNodes,
          bonds: this.skeletalBonds,
          annotations: this.skeletalAnnotations || []
        })
      );
      const snap = JSON.parse(this.molDrawUndoStack.pop());
      this.skeletalNodes = snap.nodes || [];
      this.skeletalBonds = snap.bonds || [];
      this.skeletalAnnotations = snap.annotations || [];
      this.renderSkeletalPreviewCanvas();
    } catch (_) {}
  }

  redoMolDrawStep() {
    if (!this.molDrawRedoStack || this.molDrawRedoStack.length === 0) return;
    try {
      this.molDrawUndoStack.push(
        JSON.stringify({
          nodes: this.skeletalNodes,
          bonds: this.skeletalBonds,
          annotations: this.skeletalAnnotations || []
        })
      );
      const snap = JSON.parse(this.molDrawRedoStack.pop());
      this.skeletalNodes = snap.nodes || [];
      this.skeletalBonds = snap.bonds || [];
      this.skeletalAnnotations = snap.annotations || [];
      this.renderSkeletalPreviewCanvas();
    } catch (_) {}
  }

  getMaxValenceForElement(el) {
    const clean = String(el || 'C').trim();
    const valenceTable = {
      C: 4,
      Si: 4,
      N: 3,
      P: 5,
      O: 2,
      S: 6,
      B: 3,
      H: 1,
      F: 1,
      Cl: 1,
      Br: 1,
      I: 1,
      Na: 1,
      K: 1,
      Li: 1,
      OH: 1,
      NH2: 1,
      COOH: 1,
      CHO: 1,
      NO2: 1,
      CN: 1,
      CH3: 1,
      C2H5: 1
    };
    return valenceTable[clean] !== undefined ? valenceTable[clean] : 4;
  }

  canNodeAcceptExtraBondOrder(nodeIdx, additionalOrder = 1) {
    const raw = this.skeletalNodes[nodeIdx];
    if (!raw) return false;
    const n = this.normalizeMolDrawNode(raw);
    const maxV = this.getMaxValenceForElement(n.el);
    const curSum = this.getNodeBondOrderSum(nodeIdx);
    return curSum + additionalOrder <= maxV;
  }

  normalizeMolDrawNode(n) {
    if (!n) return { x: 380, y: 158, el: 'C', charge: 0, lonePairs: 0, radical: 0 };
    let el = n.el || 'C';
    if (n.group && n.group !== 'none') {
      el = n.group === 'Me' ? 'CH3' : n.group === 'Et' ? 'C2H5' : n.group.replace('=', '');
    }
    if (el === 'OH') el = 'O';
    if (el === 'NH2') el = 'N';
    return {
      x: Number(n.x) || 380,
      y: Number(n.y) || 158,
      el,
      charge: Number(n.charge) || 0,
      lonePairs: Number(n.lonePairs) || 0,
      radical: Number(n.radical) || 0,
      orbital: Boolean(n.orbital)
    };
  }

  generateZigzagSkeletalChain(numCarbons = 6) {
    this.ensureMolDrawStateInitialized();
    this.buildSkeletalFromLinearFormula('CH3-CH(CH3)-CH2-COOH', false);
  }

  /**
   * Sprouts a real multi-atom functional group (`COOH`, `CHO`, `NO2`, `CN`, `OH`, `NH2`)
   * from a Carbon node `anchorIdx` while enforcing chemical valence!
   */
  attachFunctionalGroupToNode(anchorIdx, groupCode) {
    const anchor = this.skeletalNodes[anchorIdx];
    if (!anchor) return false;

    const bSum = this.getNodeBondOrderSum(anchorIdx);
    const bondLen = 44;

    if (groupCode === 'COOH') {
      // If clicking a terminal un-substituted carbon (bondSum <= 1), turn THIS carbon into the COOH carbonyl carbon!
      let carbIdx = anchorIdx;
      if (bSum > 1) {
        if (!this.canNodeAcceptExtraBondOrder(anchorIdx, 1)) {
          if (this.onToast) this.onToast('Valence limit: Carbon already has 4 bonds');
          return false;
        }
        const ang = this.getPreferredSproutAngle(anchorIdx);
        this.skeletalNodes.push({
          x: Math.round(anchor.x + Math.cos(ang) * bondLen),
          y: Math.round(anchor.y + Math.sin(ang) * bondLen),
          el: 'C',
          charge: 0,
          lonePairs: 0,
          radical: 0
        });
        carbIdx = this.skeletalNodes.length - 1;
        this.skeletalBonds.push({ a: anchorIdx, b: carbIdx, order: 1, stereo: 'none' });
      }
      const cNode = this.skeletalNodes[carbIdx];
      cNode.el = 'C';
      const baseAngle = this.getPreferredSproutAngle(carbIdx);
      const oDoubleAngle = baseAngle - Math.PI / 6;
      const oSingleAngle = baseAngle + Math.PI / 3;

      this.skeletalNodes.push({
        x: Math.round(cNode.x + Math.cos(oDoubleAngle) * bondLen),
        y: Math.round(cNode.y + Math.sin(oDoubleAngle) * bondLen),
        el: 'O',
        charge: 0,
        lonePairs: 0,
        radical: 0
      });
      const o1Idx = this.skeletalNodes.length - 1;
      this.skeletalBonds.push({ a: carbIdx, b: o1Idx, order: 2, stereo: 'none' });

      this.skeletalNodes.push({
        x: Math.round(cNode.x + Math.cos(oSingleAngle) * bondLen),
        y: Math.round(cNode.y + Math.sin(oSingleAngle) * bondLen),
        el: 'O',
        charge: 0,
        lonePairs: 0,
        radical: 0
      });
      const o2Idx = this.skeletalNodes.length - 1;
      this.skeletalBonds.push({ a: carbIdx, b: o2Idx, order: 1, stereo: 'none' });
      return true;
    }

    if (groupCode === 'CHO') {
      if (bSum <= 2 && anchor.el === 'C') {
        const ang = this.getPreferredSproutAngle(anchorIdx);
        this.skeletalNodes.push({
          x: Math.round(anchor.x + Math.cos(ang) * bondLen),
          y: Math.round(anchor.y + Math.sin(ang) * bondLen),
          el: 'O',
          charge: 0,
          lonePairs: 0,
          radical: 0
        });
        this.skeletalBonds.push({
          a: anchorIdx,
          b: this.skeletalNodes.length - 1,
          order: 2,
          stereo: 'none'
        });
        return true;
      }
    }

    if (groupCode === 'CN') {
      let cIdx = anchorIdx;
      if (bSum > 1) {
        if (!this.canNodeAcceptExtraBondOrder(anchorIdx, 1)) {
          if (this.onToast) this.onToast('Valence limit: Carbon already has 4 bonds');
          return false;
        }
        const ang = this.getPreferredSproutAngle(anchorIdx);
        this.skeletalNodes.push({
          x: Math.round(anchor.x + Math.cos(ang) * bondLen),
          y: Math.round(anchor.y + Math.sin(ang) * bondLen),
          el: 'C',
          charge: 0,
          lonePairs: 0,
          radical: 0
        });
        cIdx = this.skeletalNodes.length - 1;
        this.skeletalBonds.push({ a: anchorIdx, b: cIdx, order: 1, stereo: 'none' });
      }
      const cNode = this.skeletalNodes[cIdx];
      const ang = this.getPreferredSproutAngle(cIdx);
      this.skeletalNodes.push({
        x: Math.round(cNode.x + Math.cos(ang) * bondLen),
        y: Math.round(cNode.y + Math.sin(ang) * bondLen),
        el: 'N',
        charge: 0,
        lonePairs: 0,
        radical: 0
      });
      this.skeletalBonds.push({
        a: cIdx,
        b: this.skeletalNodes.length - 1,
        order: 3,
        stereo: 'none'
      });
      return true;
    }

    const mappedEl = groupCode === 'OH' ? 'O' : groupCode === 'NH2' ? 'N' : groupCode;
    const newMaxVal = this.getMaxValenceForElement(mappedEl);

    // If the clicked vertex is a terminal carbon (1 bond) and the new element can handle its current bonds, convert in place OR sprout if internal!
    if (bSum === 1 && newMaxVal >= 1 && anchor.el === 'C' && mappedEl !== 'C') {
      anchor.el = mappedEl;
      return true;
    }

    if (!this.canNodeAcceptExtraBondOrder(anchorIdx, 1)) {
      if (this.onToast) {
        this.onToast(
          `Invalid Bond: ${anchor.el} already has ${bSum} bond(s) (max valence ${this.getMaxValenceForElement(anchor.el)})`
        );
      }
      return false;
    }

    const ang = this.getPreferredSproutAngle(anchorIdx);
    this.skeletalNodes.push({
      x: Math.round(anchor.x + Math.cos(ang) * bondLen),
      y: Math.round(anchor.y + Math.sin(ang) * bondLen),
      el: mappedEl,
      charge: 0,
      lonePairs: 0,
      radical: 0
    });
    this.skeletalBonds.push({
      a: anchorIdx,
      b: this.skeletalNodes.length - 1,
      order: 1,
      stereo: 'none'
    });
    return true;
  }

  /**
   * ============================================================================
   * LINEAR CONDENSED FORMULA -> 2D SKELETAL GRAPH PARSER
   * Supports:
   *  - CH3-CH2-CH2-OH, CH3CH2OH, (CH3)2CH-CH2-Cl, CH3-C(CH3)2-CH2-COOH
   *  - Double/Triple bonds: CH2=CH-CH=CH2, CH3-CH=CH-CHO, HC#C-CH2-OH, CH≡C-CH3
   *  - Carbonyls & Esters: CH3-CO-CH3, CH3-CHO, CH3-COOH, CH3-COO-CH2-CH3
   *  - Ethers & Amines: CH3-O-CH2-CH3, CH3-NH-CH3, CH3-CH2-NH2
   *  - Aromatics: C6H5-OH, C6H5-COOH, C6H5-CHO, C6H5-CH3, Ph-Cl, benzene
   *  - Molecular formulas: C4H10, C5H12, C6H14, C6H12, C6H6
   * ============================================================================
   */
  buildSkeletalFromLinearFormula(rawFormula, showNotification = true) {
    this.ensureMolDrawStateInitialized();
    let str = String(rawFormula || '').trim();
    if (!str) return false;

    this.pushMolDrawUndoSnapshot();
    this.skeletalNodes = [];
    this.skeletalBonds = [];
    this.skeletalAnnotations = [];

    const bondLen = 44;

    // 1. Check common named shortcuts
    const lower = str.toLowerCase();
    const namedPresets = {
      benzene: 'C6H6',
      phenol: 'C6H5-OH',
      toluene: 'C6H5-CH3',
      aniline: 'C6H5-NH2',
      'benzoic acid': 'C6H5-COOH',
      benzaldehyde: 'C6H5-CHO',
      methane: 'CH4',
      ethane: 'CH3-CH3',
      propane: 'CH3-CH2-CH3',
      butane: 'CH3-CH2-CH2-CH3',
      pentane: 'CH3-CH2-CH2-CH2-CH3',
      hexane: 'CH3-CH2-CH2-CH2-CH2-CH3',
      ethanol: 'CH3-CH2-OH',
      'ethanoic acid': 'CH3-COOH',
      'acetic acid': 'CH3-COOH',
      acetone: 'CH3-CO-CH3',
      propanone: 'CH3-CO-CH3',
      butanone: 'CH3-CO-CH2-CH3'
    };
    if (namedPresets[lower]) {
      str = namedPresets[lower];
    }

    // Normalize Unicode bonds and subscripts
    str = str
      .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (d) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(d)))
      .replace(/[—–]/g, '-')
      .replace(/≡/g, '#')
      .replace(/\s+/g, '');

    // Rewrite leading (X)2CH... or (X)3C... into CH(X)2... or C(X)3...
    str = str.replace(/^\(([A-Za-z0-9]+)\)(\d+)(CH?)/, '$3($1)$2');

    // 2. Check Pure Molecular Formula (e.g. C6H6, C5H12, C4H8, C4H6)
    const molMatch = str.match(/^C(\d+)H(\d+)$/i);
    if (molMatch) {
      const cCount = parseInt(molMatch[1], 10);
      const hCount = parseInt(molMatch[2], 10);
      if (cCount === 6 && hCount === 6) {
        this.stampOrFuseRingAt('benzene', 380, 158, -1, -1);
        return true;
      }
      if (cCount >= 1 && cCount <= 16) {
        const parts = [];
        for (let k = 0; k < cCount; k += 1) parts.push('C');
        const firstOrder = hCount === 2 * cCount ? '=' : hCount === 2 * cCount - 2 ? '#' : '-';
        str = parts.map((p, idx) => (idx === 1 ? `${firstOrder}${p}` : idx > 1 ? `-${p}` : p)).join('');
      }
    }

    let prevBackboneIdx = -1;
    let chainStep = 0;
    let curX = 200;
    let curY = 165;

    // 3. Check Phenyl / Benzene prefix: C6H5-... or Ph-...
    const phenylMatch = str.match(/^(?:C6H5|Ph)-?(.*)$/i);
    if (phenylMatch) {
      this.stampOrFuseRingAt('benzene', 310, 165, -1, -1);
      // Right-most vertex on the benzene ring is node index 1
      prevBackboneIdx = 1;
      curX = this.skeletalNodes[1].x;
      curY = this.skeletalNodes[1].y;
      str = phenylMatch[1] || '';
      if (!str) {
        this.centerMolDrawStructure();
        this.renderSkeletalPreviewCanvas();
        return true;
      }
    }

    const addBackboneAtom = (el, orderFromPrev = 1) => {
      if (prevBackboneIdx >= 0) {
        const prevNode = this.skeletalNodes[prevBackboneIdx];
        const zigAngle = chainStep % 2 === 0 ? -Math.PI / 6 : Math.PI / 6;
        curX = Math.round(prevNode.x + Math.cos(zigAngle) * bondLen);
        curY = Math.round(prevNode.y + Math.sin(zigAngle) * bondLen);
        chainStep += 1;
      }
      this.skeletalNodes.push({
        x: curX,
        y: curY,
        el,
        charge: 0,
        lonePairs: 0,
        radical: 0
      });
      const newIdx = this.skeletalNodes.length - 1;
      if (prevBackboneIdx >= 0) {
        this.skeletalBonds.push({
          a: prevBackboneIdx,
          b: newIdx,
          order: orderFromPrev,
          stereo: 'none'
        });
      }
      prevBackboneIdx = newIdx;
      return newIdx;
    };

    const addSideBranch = (parentIdx, branchStr, branchSlot = 0) => {
      const parent = this.skeletalNodes[parentIdx];
      if (!parent) return;
      const cleanB = branchStr.replace(/^-/, '');

      // Determine vertical/angled direction away from the backbone vertex
      const isPeak = chainStep % 2 === 1;
      const baseDir = isPeak ? -Math.PI / 2 : Math.PI / 2;
      const branchAngle =
        branchSlot === 0
          ? baseDir
          : branchSlot === 1
          ? baseDir + (isPeak ? Math.PI / 5 : -Math.PI / 5)
          : baseDir - (isPeak ? Math.PI / 5 : -Math.PI / 5);

      if (cleanB === '=O' || cleanB === 'O=') {
        this.skeletalNodes.push({
          x: Math.round(parent.x + Math.cos(branchAngle) * bondLen),
          y: Math.round(parent.y + Math.sin(branchAngle) * bondLen),
          el: 'O',
          charge: 0,
          lonePairs: 0,
          radical: 0
        });
        this.skeletalBonds.push({
          a: parentIdx,
          b: this.skeletalNodes.length - 1,
          order: 2,
          stereo: 'none'
        });
        return;
      }

      if (cleanB === 'C2H5' || cleanB === 'CH2CH3' || cleanB === 'Et') {
        const c1x = Math.round(parent.x + Math.cos(branchAngle) * bondLen);
        const c1y = Math.round(parent.y + Math.sin(branchAngle) * bondLen);
        this.skeletalNodes.push({ x: c1x, y: c1y, el: 'C', charge: 0, lonePairs: 0, radical: 0 });
        const c1Idx = this.skeletalNodes.length - 1;
        this.skeletalBonds.push({ a: parentIdx, b: c1Idx, order: 1, stereo: 'none' });

        const c2Angle = branchAngle + Math.PI / 6;
        this.skeletalNodes.push({
          x: Math.round(c1x + Math.cos(c2Angle) * bondLen),
          y: Math.round(c1y + Math.sin(c2Angle) * bondLen),
          el: 'C',
          charge: 0,
          lonePairs: 0,
          radical: 0
        });
        this.skeletalBonds.push({
          a: c1Idx,
          b: this.skeletalNodes.length - 1,
          order: 1,
          stereo: 'none'
        });
        return;
      }

      if (cleanB === 'COOH' || cleanB === 'CO2H') {
        this.attachFunctionalGroupToNode(parentIdx, 'COOH');
        return;
      }

      const elName =
        cleanB === 'CH3' || cleanB === 'Me'
          ? 'C'
          : cleanB === 'OH'
          ? 'O'
          : cleanB === 'NH2'
          ? 'N'
          : cleanB;

      this.skeletalNodes.push({
        x: Math.round(parent.x + Math.cos(branchAngle) * bondLen),
        y: Math.round(parent.y + Math.sin(branchAngle) * bondLen),
        el: elName,
        charge: 0,
        lonePairs: 0,
        radical: 0
      });
      this.skeletalBonds.push({
        a: parentIdx,
        b: this.skeletalNodes.length - 1,
        order: 1,
        stereo: 'none'
      });
    };

    let i = 0;
    let pendingOrder = 1;

    while (i < str.length) {
      const ch = str[i];
      if (ch === '-') {
        pendingOrder = 1;
        i += 1;
        continue;
      }
      if (ch === '=') {
        pendingOrder = 2;
        i += 1;
        continue;
      }
      if (ch === '#') {
        pendingOrder = 3;
        i += 1;
        continue;
      }

      // Parenthetical side branch on the just-created backbone atom: e.g. (CH3)2, (OH), (Cl)
      if (ch === '(') {
        let depth = 1;
        let j = i + 1;
        while (j < str.length && depth > 0) {
          if (str[j] === '(') depth += 1;
          else if (str[j] === ')') depth -= 1;
          j += 1;
        }
        const inside = str.slice(i + 1, j - 1);
        let multStr = '';
        while (j < str.length && /\d/.test(str[j])) {
          multStr += str[j];
          j += 1;
        }
        const mult = multStr ? Math.min(3, parseInt(multStr, 10)) : 1;
        if (prevBackboneIdx >= 0) {
          for (let m = 0; m < mult; m += 1) {
            addSideBranch(prevBackboneIdx, inside, m);
          }
        }
        i = j;
        continue;
      }

      const rem = str.slice(i);

      // 1. Carboxylic Acid: COOH or CO2H
      const coohMatch = rem.match(/^(?:COOH|CO2H)/i);
      if (coohMatch) {
        const cIdx = addBackboneAtom('C', pendingOrder);
        pendingOrder = 1;
        addSideBranch(cIdx, '=O', 0);
        addBackboneAtom('O', 1);
        i += coohMatch[0].length;
        continue;
      }

      // 2. Ester linkage: COO (when followed by carbon/alkyl)
      const cooMatch = rem.match(/^COO(?=[-A-Za-z])/i);
      if (cooMatch) {
        const cIdx = addBackboneAtom('C', pendingOrder);
        addSideBranch(cIdx, '=O', 0);
        addBackboneAtom('O', 1);
        pendingOrder = 1;
        i += 3;
        continue;
      }

      // 3. Aldehyde: CHO
      const choMatch = rem.match(/^CHO/i);
      if (choMatch) {
        const cIdx = addBackboneAtom('C', pendingOrder);
        addSideBranch(cIdx, '=O', 0);
        pendingOrder = 1;
        i += 3;
        continue;
      }

      // 4. Ketone Carbonyl: CO (followed by - or C)
      const coMatch = rem.match(/^CO(?=[-C(])/);
      if (coMatch) {
        const cIdx = addBackboneAtom('C', pendingOrder);
        addSideBranch(cIdx, '=O', 0);
        pendingOrder = 1;
        i += 2;
        continue;
      }

      // 5. Nitrile: CN
      const cnMatch = rem.match(/^CN/i);
      if (cnMatch) {
        addBackboneAtom('C', pendingOrder);
        addBackboneAtom('N', 3);
        pendingOrder = 1;
        i += 2;
        continue;
      }

      // 6. Nitro: NO2
      const no2Match = rem.match(/^NO2/i);
      if (no2Match) {
        if (prevBackboneIdx >= 0) {
          addSideBranch(prevBackboneIdx, 'NO2', 0);
        } else {
          addBackboneAtom('NO2', pendingOrder);
        }
        pendingOrder = 1;
        i += 3;
        continue;
      }

      // 7. Hydroxyl / Ether Oxygen: OH or O
      const ohMatch = rem.match(/^(?:OH|HO)/);
      if (ohMatch) {
        if (prevBackboneIdx >= 0 && i + ohMatch[0].length >= str.length) {
          addBackboneAtom('O', pendingOrder);
        } else {
          addBackboneAtom('O', pendingOrder);
        }
        pendingOrder = 1;
        i += ohMatch[0].length;
        continue;
      }

      // 8. Amine: NH2, NH, N
      const nhMatch = rem.match(/^NH\d*|^N(?![a-z])/);
      if (nhMatch) {
        addBackboneAtom('N', pendingOrder);
        pendingOrder = 1;
        i += nhMatch[0].length;
        continue;
      }

      // 9. Halogens: Cl, Br, F, I
      const halMatch = rem.match(/^(?:Cl|Br|F|I)/);
      if (halMatch) {
        if (prevBackboneIdx >= 0) {
          addSideBranch(prevBackboneIdx, halMatch[0], 0);
        } else {
          addBackboneAtom(halMatch[0], pendingOrder);
        }
        pendingOrder = 1;
        i += halMatch[0].length;
        continue;
      }

      // 10. Carbon unit: CH3, CH2, CH, C, or H3C, HC
      const cUnitMatch = rem.match(/^(?:H\d*C|CH\d*|C(?![a-z]))/);
      if (cUnitMatch) {
        addBackboneAtom('C', pendingOrder);
        pendingOrder = 1;
        i += cUnitMatch[0].length;
        continue;
      }

      // 11. Other Heteroatoms (O, S, P)
      const hetMatch = rem.match(/^(?:SH?|O|P)/);
      if (hetMatch) {
        addBackboneAtom(hetMatch[0][0], pendingOrder);
        pendingOrder = 1;
        i += hetMatch[0].length;
        continue;
      }

      i += 1;
    }

    this.centerMolDrawStructure();
    this.renderSkeletalPreviewCanvas();
    if (showNotification && this.onToast) {
      this.onToast(`Generated 2D Skeletal Structure (${this.currentProceduralIUPAC})`);
    }
    return true;
  }

  centerMolDrawStructure() {
    if (!this.skeletalNodes || this.skeletalNodes.length === 0) return;
    const meanX =
      this.skeletalNodes.reduce((s, n) => s + n.x, 0) / this.skeletalNodes.length;
    const meanY =
      this.skeletalNodes.reduce((s, n) => s + n.y, 0) / this.skeletalNodes.length;
    const dx = Math.round(380 - meanX);
    const dy = Math.round(158 - meanY);
    this.skeletalNodes.forEach((n) => {
      n.x += dx;
      n.y += dy;
    });
    (this.skeletalAnnotations || []).forEach((a) => {
      if (typeof a.cx === 'number') {
        a.cx += dx;
        a.cy += dy;
      }
      if (typeof a.x1 === 'number') {
        a.x1 += dx;
        a.y1 += dy;
        a.x2 += dx;
        a.y2 += dy;
      }
    });
  }

  /**
   * ============================================================================
   * PROCEDURAL IUPAC NOMENCLATURE ENGINE
   * Analyzes the 2D molecular graph (nodes + bonds) to generate the systematic
   * IUPAC name in real time!
   * ============================================================================
   */
  computeProceduralIUPACName() {
    if (!this.skeletalNodes || this.skeletalNodes.length === 0) return 'Empty canvas';

    const nodes = this.skeletalNodes.map((n) => this.normalizeMolDrawNode(n));
    const bonds = this.skeletalBonds || [];
    const nCount = nodes.length;

    const adj = Array.from({ length: nCount }, () => []);
    bonds.forEach((b) => {
      if (b.a >= 0 && b.a < nCount && b.b >= 0 && b.b < nCount) {
        adj[b.a].push({ to: b.b, order: Number(b.order) || 1 });
        adj[b.b].push({ to: b.a, order: Number(b.order) || 1 });
      }
    });

    const stems = {
      1: 'meth', 2: 'eth', 3: 'prop', 4: 'but', 5: 'pent', 6: 'hex',
      7: 'hept', 8: 'oct', 9: 'non', 10: 'dec', 11: 'undec', 12: 'dodec'
    };
    const multPrefixes = { 1: '', 2: 'di', 3: 'tri', 4: 'tetra', 5: 'penta', 6: 'hexa' };

    const carbonIdxs = [];
    nodes.forEach((n, idx) => {
      if (n.el === 'C') carbonIdxs.push(idx);
    });

    if (carbonIdxs.length === 0) {
      return nodes.map((n) => n.el).join('-');
    }

    // Classify functional features on each carbon node
    const cFeatures = new Map();
    carbonIdxs.forEach((cIdx) => {
      const neighbors = adj[cIdx];
      let hasDoubleO = false;
      let doubleOIdx = -1;
      let hasSingleOH = false;
      let singleOHIdx = -1;
      let hasTripleN = false;
      let tripleNIdx = -1;
      let hasNH2 = false;
      let nh2Idx = -1;
      const cNeighbors = [];
      const halogens = [];

      neighbors.forEach(({ to, order }) => {
        const nb = nodes[to];
        if (!nb) return;
        if (nb.el === 'C') {
          cNeighbors.push({ to, order });
        } else if (nb.el === 'O' && order === 2 && adj[to].length === 1) {
          hasDoubleO = true;
          doubleOIdx = to;
        } else if (nb.el === 'O' && order === 1 && adj[to].length === 1) {
          hasSingleOH = true;
          singleOHIdx = to;
        } else if (nb.el === 'N' && order === 3 && adj[to].length === 1) {
          hasTripleN = true;
          tripleNIdx = to;
        } else if (nb.el === 'N' && order === 1 && adj[to].length === 1) {
          hasNH2 = true;
          nh2Idx = to;
        } else if (nb.el === 'NO2') {
          halogens.push('nitro');
        } else if (nb.el === 'F') {
          halogens.push('fluoro');
        } else if (nb.el === 'Cl') {
          halogens.push('chloro');
        } else if (nb.el === 'Br') {
          halogens.push('bromo');
        } else if (nb.el === 'I') {
          halogens.push('iodo');
        } else if (nb.el === 'COOH') {
          hasDoubleO = true;
          hasSingleOH = true;
        } else if (nb.el === 'CHO') {
          hasDoubleO = true;
        }
      });

      let fg = 'none';
      let priority = 99;
      const consumedHetero = new Set();

      if (hasDoubleO && hasSingleOH) {
        fg = 'acid';
        priority = 1;
        if (doubleOIdx >= 0) consumedHetero.add(doubleOIdx);
        if (singleOHIdx >= 0) consumedHetero.add(singleOHIdx);
      } else if (hasTripleN) {
        fg = 'nitrile';
        priority = 2;
        if (tripleNIdx >= 0) consumedHetero.add(tripleNIdx);
      } else if (hasDoubleO && cNeighbors.length <= 1) {
        fg = 'aldehyde';
        priority = 3;
        if (doubleOIdx >= 0) consumedHetero.add(doubleOIdx);
      } else if (hasDoubleO && cNeighbors.length >= 2) {
        fg = 'ketone';
        priority = 4;
        if (doubleOIdx >= 0) consumedHetero.add(doubleOIdx);
      } else if (hasSingleOH) {
        fg = 'alcohol';
        priority = 5;
        if (singleOHIdx >= 0) consumedHetero.add(singleOHIdx);
      } else if (hasNH2) {
        fg = 'amine';
        priority = 6;
        if (nh2Idx >= 0) consumedHetero.add(nh2Idx);
      }

      cFeatures.set(cIdx, {
        fg,
        priority,
        hasDoubleO,
        hasSingleOH,
        hasNH2,
        halogens,
        cNeighbors,
        consumedHetero
      });
    });

    // Check for Carbon Rings (Benzene or Cycloalkanes)
    const cEdges = bonds.filter(
      (b) => nodes[b.a]?.el === 'C' && nodes[b.b]?.el === 'C'
    );
    const hasCycle = cEdges.length >= carbonIdxs.length && carbonIdxs.length >= 3;

    if (hasCycle) {
      // Find a cycle using DFS
      let ringCycle = null;
      const findCycle = (start, curr, visited, path) => {
        for (const { to } of cFeatures.get(curr)?.cNeighbors || []) {
          if (to === start && path.length >= 3) {
            ringCycle = [...path];
            return true;
          }
          if (!visited.has(to)) {
            visited.add(to);
            path.push(to);
            if (findCycle(start, to, visited, path)) return true;
            path.pop();
            visited.delete(to);
          }
        }
        return false;
      };
      for (const cStart of carbonIdxs) {
        if (findCycle(cStart, cStart, new Set([cStart]), [cStart])) break;
      }

      if (ringCycle && ringCycle.length >= 3 && ringCycle.length <= 8) {
        const ringSet = new Set(ringCycle);
        const rLen = ringCycle.length;
        let ringDoubleBonds = 0;
        bonds.forEach((b) => {
          if (ringSet.has(b.a) && ringSet.has(b.b) && b.order === 2) {
            ringDoubleBonds += 1;
          }
        });
        const isDeloc = (this.skeletalAnnotations || []).some((a) => a.type === 'delocalized');

        // Benzene & Aromatic Derivatives
        if (rLen === 6 && (ringDoubleBonds === 3 || isDeloc)) {
          // Check attached groups on the 6 benzene carbons
          const ringSubs = [];
          let parentName = 'benzene';

          ringCycle.forEach((rC) => {
            const feat = cFeatures.get(rC);
            if (feat.fg === 'alcohol') parentName = 'phenol';
            else if (feat.fg === 'amine' && parentName === 'benzene') parentName = 'aniline';
            feat.halogens.forEach((h) => ringSubs.push(h));

            // Check exocyclic carbon attached to this ring carbon
            feat.cNeighbors.forEach(({ to }) => {
              if (!ringSet.has(to)) {
                const exFeat = cFeatures.get(to);
                if (exFeat?.fg === 'acid') parentName = 'benzoic acid';
                else if (exFeat?.fg === 'aldehyde' && parentName !== 'benzoic acid') {
                  parentName = 'benzaldehyde';
                } else {
                  ringSubs.push('methyl');
                }
              }
            });
          });

          if (parentName === 'benzene' && ringSubs.length === 1 && ringSubs[0] === 'methyl') {
            return 'toluene (methylbenzene)';
          }
          if (ringSubs.length === 0) return parentName;
          const uniqueSubs = Array.from(new Set(ringSubs)).sort();
          const subStr = uniqueSubs
            .map((s) => {
              const cnt = ringSubs.filter((x) => x === s).length;
              return `${multPrefixes[cnt] || ''}${s}`;
            })
            .join('');
          return `${subStr}${parentName}`;
        }

        // Alicyclic Cycloalkane / Cycloalkene
        if (ringCycle.length === carbonIdxs.length) {
          const stem = stems[rLen] || `alk-${rLen}`;
          const fgs = ringCycle.map((c) => cFeatures.get(c)?.fg).filter((f) => f && f !== 'none');
          if (fgs.includes('ketone')) return `cyclo${stem}anone`;
          if (fgs.includes('alcohol')) return `cyclo${stem}anol`;
          if (ringDoubleBonds === 1) return `cyclo${stem}ene`;
          return `cyclo${stem}ane`;
        }
      }
    }

    // Acyclic IUPAC Nomenclature:
    // 1. Determine Highest-Priority Principal Functional Group
    let bestPriority = 99;
    carbonIdxs.forEach((cIdx) => {
      const p = cFeatures.get(cIdx)?.priority ?? 99;
      if (p < bestPriority) bestPriority = p;
    });

    // 2. Enumerate all simple carbon-to-carbon paths to find the Principal Chain
    const allPaths = [];
    const dfsPaths = (curr, visited, path) => {
      const neighbors = (cFeatures.get(curr)?.cNeighbors || []).filter(
        (nb) => !visited.has(nb.to)
      );
      if (neighbors.length === 0) {
        allPaths.push([...path]);
        return;
      }
      neighbors.forEach((nb) => {
        visited.add(nb.to);
        path.push(nb.to);
        dfsPaths(nb.to, visited, path);
        path.pop();
        visited.delete(nb.to);
      });
    };

    carbonIdxs.forEach((cStart) => {
      dfsPaths(cStart, new Set([cStart]), [cStart]);
    });

    const scorePath = (path) => {
      const pathSet = new Set(path);
      let fgCount = 0;
      path.forEach((c) => {
        if (bestPriority < 99 && cFeatures.get(c)?.priority === bestPriority) {
          fgCount += 1;
        }
      });
      let multBonds = 0;
      for (let i = 0; i < path.length - 1; i += 1) {
        const edge = adj[path[i]].find((e) => e.to === path[i + 1]);
        if (edge && edge.order > 1) multBonds += 1;
      }
      let branchCount = 0;
      path.forEach((c) => {
        (cFeatures.get(c)?.cNeighbors || []).forEach(({ to }) => {
          if (!pathSet.has(to)) branchCount += 1;
        });
      });
      return [fgCount, multBonds, path.length, branchCount];
    };

    allPaths.sort((a, b) => {
      const sa = scorePath(a);
      const sb = scorePath(b);
      for (let k = 0; k < sa.length; k += 1) {
        if (sb[k] !== sa[k]) return sb[k] - sa[k];
      }
      return 0;
    });

    const bestChain = allPaths[0] || carbonIdxs;

    // Helper to evaluate a numbering direction of bestChain
    const buildNameForDirection = (chain) => {
      const L = chain.length;
      const chainSet = new Set(chain);
      const fgLocants = [];
      const doubleLocants = [];
      const tripleLocants = [];
      const substituents = []; // { loc: number, name: string }

      const countSubtreeCarbons = (startC, blockedSet) => {
        let count = 0;
        const q = [startC];
        const vis = new Set([...blockedSet, startC]);
        while (q.length > 0) {
          const cur = q.shift();
          if (nodes[cur]?.el === 'C') count += 1;
          adj[cur].forEach(({ to }) => {
            if (!vis.has(to) && nodes[to]?.el === 'C') {
              vis.add(to);
              q.push(to);
            }
          });
        }
        return count;
      };

      for (let i = 0; i < L; i += 1) {
        const cIdx = chain[i];
        const pos = i + 1;
        const feat = cFeatures.get(cIdx);

        if (bestPriority < 99 && feat.priority === bestPriority) {
          fgLocants.push(pos);
        } else {
          // Subordinate functional groups become prefixes!
          if (feat.fg === 'ketone' || feat.fg === 'aldehyde') {
            substituents.push({ loc: pos, name: 'oxo' });
          } else if (feat.fg === 'alcohol') {
            substituents.push({ loc: pos, name: 'hydroxy' });
          } else if (feat.fg === 'amine') {
            substituents.push({ loc: pos, name: 'amino' });
          }
          if (feat.fg !== 'alcohol' && feat.hasSingleOH && feat.fg !== 'acid') {
            substituents.push({ loc: pos, name: 'hydroxy' });
          }
          if (feat.fg !== 'amine' && feat.hasNH2) {
            substituents.push({ loc: pos, name: 'amino' });
          }
        }

        feat.halogens.forEach((hName) => {
          substituents.push({ loc: pos, name: hName });
        });

        // Check Alkoxy (-O-R) or Alkyl branches attached to cIdx
        adj[cIdx].forEach(({ to, order }) => {
          if (chainSet.has(to)) return;
          const nb = nodes[to];
          if (nb?.el === 'O' && order === 1 && adj[to].length === 2) {
            const other = adj[to].find((x) => x.to !== cIdx);
            if (other && nodes[other.to]?.el === 'C') {
              const alkC = countSubtreeCarbons(other.to, new Set([cIdx, to]));
              const alkName =
                alkC === 1 ? 'methoxy' : alkC === 2 ? 'ethoxy' : `${stems[alkC] || 'alk'}oxy`;
              substituents.push({ loc: pos, name: alkName });
            }
          } else if (nb?.el === 'C') {
            const bSize = countSubtreeCarbons(to, chainSet);
            const alkylNames = {
              1: 'methyl',
              2: 'ethyl',
              3: 'propyl',
              4: 'butyl',
              5: 'pentyl'
            };
            substituents.push({ loc: pos, name: alkylNames[bSize] || 'alkyl' });
          }
        });

        if (i < L - 1) {
          const nextC = chain[i + 1];
          const edge = adj[cIdx].find((e) => e.to === nextC);
          if (edge?.order === 2) doubleLocants.push(pos);
          else if (edge?.order === 3) tripleLocants.push(pos);
        }
      }

      const multLocants = [...doubleLocants, ...tripleLocants].sort((a, b) => a - b);
      const subLocants = substituents.map((s) => s.loc).sort((a, b) => a - b);

      return {
        chain,
        L,
        fgLocants,
        doubleLocants,
        tripleLocants,
        multLocants,
        substituents,
        subLocants
      };
    };

    const compareLocantArrays = (arrA, arrB) => {
      const len = Math.min(arrA.length, arrB.length);
      for (let i = 0; i < len; i += 1) {
        if (arrA[i] !== arrB[i]) return arrA[i] - arrB[i];
      }
      return 0;
    };

    const fwd = buildNameForDirection(bestChain);
    const rev = buildNameForDirection([...bestChain].reverse());

    let chosen = fwd;
    let cmp = compareLocantArrays(fwd.fgLocants, rev.fgLocants);
    if (cmp === 0) cmp = compareLocantArrays(fwd.multLocants, rev.multLocants);
    if (cmp === 0) cmp = compareLocantArrays(fwd.subLocants, rev.subLocants);
    if (cmp > 0) chosen = rev;

    // Format Substituents Alphabetically
    const groupedSubs = new Map();
    chosen.substituents.forEach(({ loc, name }) => {
      if (!groupedSubs.has(name)) groupedSubs.set(name, []);
      groupedSubs.get(name).push(loc);
    });

    const sortedSubNames = Array.from(groupedSubs.keys()).sort();
    const prefixParts = sortedSubNames.map((name) => {
      const locs = groupedSubs.get(name).sort((a, b) => a - b);
      const mult = multPrefixes[locs.length] || '';
      return `${locs.join(',')}-${mult}${name}`;
    });
    const prefixStr = prefixParts.join('-');

    // Format Root Stem + Saturation Infix (an / en / yn)
    const L = chosen.L;
    let stem = stems[L] || `alk-${L}`;
    const dCount = chosen.doubleLocants.length;
    const tCount = chosen.tripleLocants.length;
    if ((dCount > 1 || tCount > 1) && !stem.endsWith('a')) {
      stem = `${stem}a`;
    }

    let satInfix = 'an';
    if (dCount > 0 && tCount === 0) {
      const dMult = multPrefixes[dCount] || '';
      const needLoc = L > 2 || dCount > 1;
      satInfix = needLoc ? `-${chosen.doubleLocants.join(',')}-${dMult}en` : 'en';
    } else if (tCount > 0 && dCount === 0) {
      const tMult = multPrefixes[tCount] || '';
      const needLoc = L > 2 || tCount > 1;
      satInfix = needLoc ? `-${chosen.tripleLocants.join(',')}-${tMult}yn` : 'yn';
    } else if (dCount > 0 && tCount > 0) {
      satInfix = `-${chosen.doubleLocants.join(',')}-en-${chosen.tripleLocants.join(',')}-yn`;
    }

    // Format Principal Suffix
    let suffix = 'e';
    if (bestPriority < 99) {
      const fgC = chosen.chain[chosen.fgLocants[0] - 1];
      const fgType = cFeatures.get(fgC)?.fg;
      const locs = chosen.fgLocants;
      const fMult = multPrefixes[locs.length] || '';

      if (fgType === 'acid') {
        suffix = locs.length > 1 ? `e-${fMult}oic acid` : 'oic acid';
      } else if (fgType === 'nitrile') {
        suffix = `e${fMult}nitrile`;
      } else if (fgType === 'aldehyde') {
        suffix = locs.length > 1 ? `e-${fMult}al` : 'al';
      } else if (fgType === 'ketone') {
        const needLoc = L > 3 || locs.length > 1;
        suffix = needLoc ? `-${locs.join(',')}-${fMult}one` : 'one';
      } else if (fgType === 'alcohol') {
        const needLoc = L > 2 || locs.length > 1;
        suffix = needLoc ? `-${locs.join(',')}-${fMult}ol` : 'ol';
      } else if (fgType === 'amine') {
        const needLoc = L > 2 || locs.length > 1;
        suffix = needLoc ? `-${locs.join(',')}-${fMult}amine` : 'amine';
      }
    }

    const rawName = `${prefixStr}${stem}${satInfix}${suffix}`
      .replace(/--+/g, '-')
      .replace(/^-/, '');

    return rawName;
  }

  stampOrFuseRingAt(ringKind, cx = 380, cy = 158, fuseBondIdx = -1, attachNodeIdx = -1) {
    this.pushMolDrawUndoSnapshot();
    const bondLen = 44;

    if (ringKind === 'naphthalene') {
      this.stampOrFuseRingAt('benzene', cx - 38, cy, -1, -1);
      const sharedBondIdx = this.skeletalBonds.findIndex((b) => {
        const na = this.skeletalNodes[b.a];
        const nb = this.skeletalNodes[b.b];
        return na && nb && Math.abs(na.x - nb.x) < 4 && na.x > cx - 38;
      });
      if (sharedBondIdx >= 0) {
        this.stampOrFuseRingAt('benzene', cx + 38, cy, sharedBondIdx, -1);
      }
      return;
    }

    const isBenzene = ringKind === 'benzene';
    const isDelocalized = ringKind === 'delocalized';
    const n = isBenzene || isDelocalized ? 6 : Math.max(3, Math.min(8, Number(ringKind) || 6));
    const r = bondLen / (2 * Math.sin(Math.PI / n));

    if (fuseBondIdx >= 0 && this.skeletalBonds[fuseBondIdx]) {
      const bond = this.skeletalBonds[fuseBondIdx];
      const na = this.skeletalNodes[bond.a];
      const nb = this.skeletalNodes[bond.b];
      if (na && nb) {
        const midX = (na.x + nb.x) / 2;
        const midY = (na.y + nb.y) / 2;
        const dx = nb.x - na.x;
        const dy = nb.y - na.y;
        const bLen = Math.hypot(dx, dy) || bondLen;
        let nx = -dy / bLen;
        let ny = dx / bLen;

        const meanX =
          this.skeletalNodes.reduce((s, pt) => s + pt.x, 0) / this.skeletalNodes.length;
        const meanY =
          this.skeletalNodes.reduce((s, pt) => s + pt.y, 0) / this.skeletalNodes.length;
        if ((midX + nx * 20 - meanX) * nx + (midY + ny * 20 - meanY) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }

        const apothem = r * Math.cos(Math.PI / n);
        const ringCx = midX + nx * apothem;
        const ringCy = midY + ny * apothem;
        const startAngle = Math.atan2(na.y - ringCy, na.x - ringCx);
        const endAngle = Math.atan2(nb.y - ringCy, nb.x - ringCx);
        let stepAngle = (2 * Math.PI) / n;
        const diff = Math.atan2(Math.sin(endAngle - startAngle), Math.cos(endAngle - startAngle));
        if (diff > 0) stepAngle = -stepAngle;

        const ringIdxs = [bond.a, bond.b];
        for (let k = 2; k < n; k += 1) {
          const ang = startAngle + stepAngle * k;
          const vx = Math.round(ringCx + Math.cos(ang) * r);
          const vy = Math.round(ringCy + Math.sin(ang) * r);
          const existingIdx = this.findNodeNear(vx, vy, 10);
          if (existingIdx >= 0) {
            ringIdxs.push(existingIdx);
          } else {
            this.skeletalNodes.push({
              x: vx,
              y: vy,
              el: 'C',
              charge: 0,
              lonePairs: 0,
              radical: 0
            });
            ringIdxs.push(this.skeletalNodes.length - 1);
          }
        }

        for (let k = 1; k < n; k += 1) {
          const u = ringIdxs[k];
          const v = ringIdxs[(k + 1) % n];
          const order = isBenzene && k % 2 === 0 ? 2 : 1;
          this.addOrUpdateBond(u, v, order, 'none');
        }
        if (isDelocalized) {
          this.skeletalAnnotations.push({
            type: 'delocalized',
            cx: Math.round(ringCx),
            cy: Math.round(ringCy),
            r: Math.round(r * 0.56)
          });
        }
        this.renderSkeletalPreviewCanvas();
        return;
      }
    }

    let ringCenterX = cx;
    let ringCenterY = cy;
    let existingVertexSlot = -1;
    if (attachNodeIdx >= 0 && this.skeletalNodes[attachNodeIdx]) {
      const anchor = this.skeletalNodes[attachNodeIdx];
      const outAngle = this.getPreferredSproutAngle(attachNodeIdx);
      ringCenterX = anchor.x + Math.cos(outAngle) * r;
      ringCenterY = anchor.y + Math.sin(outAngle) * r;
      existingVertexSlot = attachNodeIdx;
    }

    const baseAngle =
      existingVertexSlot >= 0
        ? Math.atan2(
            this.skeletalNodes[existingVertexSlot].y - ringCenterY,
            this.skeletalNodes[existingVertexSlot].x - ringCenterX
          )
        : -Math.PI / 2;

    const ringIndices = [];
    for (let i = 0; i < n; i += 1) {
      if (i === 0 && existingVertexSlot >= 0) {
        ringIndices.push(existingVertexSlot);
        continue;
      }
      const a = baseAngle + (i * Math.PI * 2) / n;
      const vx = Math.round(ringCenterX + Math.cos(a) * r);
      const vy = Math.round(ringCenterY + Math.sin(a) * r);
      const nearIdx = this.findNodeNear(vx, vy, 10);
      if (nearIdx >= 0) {
        ringIndices.push(nearIdx);
      } else {
        this.skeletalNodes.push({
          x: vx,
          y: vy,
          el: 'C',
          charge: 0,
          lonePairs: 0,
          radical: 0
        });
        ringIndices.push(this.skeletalNodes.length - 1);
      }
    }

    for (let i = 0; i < n; i += 1) {
      const u = ringIndices[i];
      const v = ringIndices[(i + 1) % n];
      const order = isBenzene && i % 2 === 0 ? 2 : 1;
      this.addOrUpdateBond(u, v, order, 'none');
    }

    if (isDelocalized) {
      this.skeletalAnnotations.push({
        type: 'delocalized',
        cx: Math.round(ringCenterX),
        cy: Math.round(ringCenterY),
        r: Math.round(r * 0.56)
      });
    }

    this.renderSkeletalPreviewCanvas();
  }

  findNodeNear(px, py, radius = 14) {
    for (let i = 0; i < this.skeletalNodes.length; i += 1) {
      const n = this.skeletalNodes[i];
      if (n && Math.hypot(px - n.x, py - n.y) <= radius) return i;
    }
    return -1;
  }

  findBondNear(px, py, maxDist = 10) {
    for (let i = 0; i < this.skeletalBonds.length; i += 1) {
      const b = this.skeletalBonds[i];
      const na = this.skeletalNodes[b.a];
      const nb = this.skeletalNodes[b.b];
      if (!na || !nb) continue;
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1) continue;
      const t = Math.max(0.14, Math.min(0.86, ((px - na.x) * dx + (py - na.y) * dy) / lenSq));
      const projX = na.x + t * dx;
      const projY = na.y + t * dy;
      if (Math.hypot(px - projX, py - projY) <= maxDist) return i;
    }
    return -1;
  }

  addOrUpdateBond(aIdx, bIdx, order = 1, stereo = 'none') {
    if (aIdx === bIdx || aIdx < 0 || bIdx < 0) return false;
    const existing = this.skeletalBonds.find(
      (b) => (b.a === aIdx && b.b === bIdx) || (b.a === bIdx && b.b === aIdx)
    );
    if (existing) {
      const delta = order - (existing.order || 1);
      if (
        delta > 0 &&
        (!this.canNodeAcceptExtraBondOrder(aIdx, delta) ||
          !this.canNodeAcceptExtraBondOrder(bIdx, delta))
      ) {
        if (this.onToast) {
          this.onToast('Valence limit reached: Cannot increase bond order further');
        }
        return false;
      }
      existing.order = order;
      existing.stereo = stereo;
      return true;
    }

    if (
      !this.canNodeAcceptExtraBondOrder(aIdx, order) ||
      !this.canNodeAcceptExtraBondOrder(bIdx, order)
    ) {
      if (this.onToast) {
        this.onToast('Invalid Bond: Atom valence limit exceeded');
      }
      return false;
    }

    this.skeletalBonds.push({
      a: aIdx,
      b: bIdx,
      order,
      stereo,
      invertStereo: false
    });
    return true;
  }

  getPreferredSproutAngle(nodeIdx) {
    const baseNode = this.skeletalNodes[nodeIdx];
    if (!baseNode) return -Math.PI / 6;
    const connectedAngles = this.skeletalBonds
      .filter((b) => b.a === nodeIdx || b.b === nodeIdx)
      .map((b) => {
        const other = this.skeletalNodes[b.a === nodeIdx ? b.b : b.a];
        return other ? Math.atan2(other.y - baseNode.y, other.x - baseNode.x) : 0;
      });

    if (connectedAngles.length === 0) return -Math.PI / 6;
    if (connectedAngles.length === 1) {
      const inAngle = connectedAngles[0];
      const cand1 = inAngle + (2 * Math.PI) / 3;
      const cand2 = inAngle - (2 * Math.PI) / 3;
      return Math.abs(Math.sin(cand1)) < Math.abs(Math.sin(cand2)) ? cand1 : cand2;
    }

    const candidates = [
      -Math.PI / 6,
      Math.PI / 6,
      -Math.PI / 2,
      Math.PI / 2,
      (-5 * Math.PI) / 6,
      (5 * Math.PI) / 6
    ];
    let best = candidates[0];
    let maxMinDiff = -1;
    candidates.forEach((c) => {
      const minDiff = Math.min(
        ...connectedAngles.map((ca) => {
          let d = Math.abs(c - ca);
          if (d > Math.PI) d = 2 * Math.PI - d;
          return d;
        })
      );
      if (minDiff > maxMinDiff) {
        maxMinDiff = minDiff;
        best = c;
      }
    });
    return best;
  }

  populateMolDrawPeriodicTable() {
    const grid = document.getElementById('moldraw-ptable-grid');
    if (!grid || grid.children.length > 0) return;

    const ptableRows = [
      ['H', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'He'],
      ['Li', 'Be', '', '', '', '', '', '', '', '', '', '', 'B', 'C', 'N', 'O', 'F', 'Ne'],
      ['Na', 'Mg', '', '', '', '', '', '', '', '', '', '', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar'],
      ['K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr'],
      ['Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn', 'Sb', 'Te', 'I', 'Xe'],
      ['Cs', 'Ba', 'La', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn']
    ];

    ptableRows.forEach((row) => {
      row.forEach((sym) => {
        if (!sym) {
          const empty = document.createElement('div');
          grid.appendChild(empty);
          return;
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'moldraw-pt-cell';
        btn.textContent = sym;
        const cpk = classifyElementColor(sym, DARK_THEME_ELEMENT_COLORS);
        if (cpk) btn.style.color = cpk;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setActiveMolDrawElement(sym);
          document.getElementById('moldraw-ptable-popover')?.classList.add('hidden');
        });
        grid.appendChild(btn);
      });
    });
  }

  setActiveMolDrawTool(toolId) {
    this.ensureMolDrawStateInitialized();
    this.molDrawTool = toolId;
    this.molDrawActiveRing = null;
    this.modalEl.querySelectorAll('[data-moldraw-tool]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-moldraw-tool') === toolId);
    });
    this.modalEl.querySelectorAll('[data-moldraw-ring]').forEach((b) => {
      b.classList.remove('active');
    });
  }

  setActiveMolDrawElement(elSymbol) {
    this.ensureMolDrawStateInitialized();
    this.molDrawActiveElement = elSymbol;
    this.modalEl.querySelectorAll('[data-moldraw-el]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-moldraw-el') === elSymbol);
    });
    if (this.molDrawTool === 'eraser' || this.molDrawTool === 'select') {
      this.setActiveMolDrawTool('bond-single');
    }
  }

  bindSkeletalBuilderEvents() {
    this.ensureMolDrawStateInitialized();
    this.populateMolDrawPeriodicTable();

    // Capture-phase keyboard handler so Ctrl+Z, Ctrl+Y, and Delete work inside MolDraw!
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.modalEl || this.modalEl.classList.contains('hidden')) return;
        if (this.activeTab !== 'skeletal') return;
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;

        const ctrl = e.ctrlKey || e.metaKey;
        if (ctrl && e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
          this.undoMolDrawStep();
          return;
        }
        if (ctrl && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
          e.preventDefault();
          e.stopPropagation();
          this.redoMolDrawStep();
          return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
          if (this.hoverNodeIdx >= 0) {
            e.preventDefault();
            e.stopPropagation();
            this.pushMolDrawUndoSnapshot();
            const delIdx = this.hoverNodeIdx;
            this.hoverNodeIdx = -1;
            this.skeletalBonds = this.skeletalBonds
              .filter((b) => b.a !== delIdx && b.b !== delIdx)
              .map((b) => ({
                ...b,
                a: b.a > delIdx ? b.a - 1 : b.a,
                b: b.b > delIdx ? b.b - 1 : b.b
              }));
            this.skeletalNodes.splice(delIdx, 1);
            this.renderSkeletalPreviewCanvas();
          } else if (this.hoverBondIdx >= 0) {
            e.preventDefault();
            e.stopPropagation();
            this.pushMolDrawUndoSnapshot();
            this.skeletalBonds.splice(this.hoverBondIdx, 1);
            this.hoverBondIdx = -1;
            this.renderSkeletalPreviewCanvas();
          }
        }
      },
      true
    );

    // Linear Formula -> 2D Generator bindings
    const linearInput = document.getElementById('input-moldraw-linear-formula');
    const buildLinearBtn = document.getElementById('btn-moldraw-build-linear');
    buildLinearBtn?.addEventListener('click', () => {
      if (linearInput) {
        this.buildSkeletalFromLinearFormula(linearInput.value, true);
      }
    });
    linearInput?.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        this.buildSkeletalFromLinearFormula(linearInput.value, true);
      }
    });
    this.modalEl.querySelectorAll('[data-linear-preset]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const formula = chip.getAttribute('data-linear-preset');
        if (linearInput) linearInput.value = formula;
        this.buildSkeletalFromLinearFormula(formula, true);
      });
    });

    // 3-Way Carbon & Hydrogen Display Mode Toggle
    const chToggleBtn = document.getElementById('btn-moldraw-toggle-ch');
    chToggleBtn?.addEventListener('click', () => {
      const modes = ['skeletal', 'terminal', 'all'];
      const labels = {
        skeletal: 'C/H: Skeletal',
        terminal: 'C/H: Terminal CH₃',
        all: 'C/H: All C & H'
      };
      const nextIdx = (modes.indexOf(this.molDrawShowCHMode || 'skeletal') + 1) % modes.length;
      this.molDrawShowCHMode = modes[nextIdx];
      chToggleBtn.textContent = labels[this.molDrawShowCHMode];
      this.renderSkeletalPreviewCanvas();
    });

    this.modalEl.querySelectorAll('[data-moldraw-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setActiveMolDrawTool(btn.getAttribute('data-moldraw-tool'));
      });
    });

    this.modalEl.querySelectorAll('[data-moldraw-el]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = btn.getAttribute('data-moldraw-el');
        this.setActiveMolDrawElement(el);
      });
    });

    this.modalEl.querySelectorAll('[data-moldraw-ring]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ringKind = btn.getAttribute('data-moldraw-ring');
        this.molDrawActiveRing = ringKind;
        this.molDrawTool = 'ring';
        this.modalEl.querySelectorAll('[data-moldraw-tool]').forEach((b) => b.classList.remove('active'));
        this.modalEl.querySelectorAll('[data-moldraw-ring]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        if (this.skeletalNodes.length === 0) {
          this.stampOrFuseRingAt(ringKind, 380, 158, -1, -1);
        }
      });
    });

    document.getElementById('btn-moldraw-ptable')?.addEventListener('click', () => {
      const pop = document.getElementById('moldraw-ptable-popover');
      pop?.classList.toggle('hidden');
    });
    document.getElementById('btn-close-moldraw-ptable')?.addEventListener('click', () => {
      document.getElementById('moldraw-ptable-popover')?.classList.add('hidden');
    });

    document.getElementById('btn-moldraw-undo')?.addEventListener('click', () => {
      this.undoMolDrawStep();
    });
    document.getElementById('btn-moldraw-redo')?.addEventListener('click', () => {
      this.redoMolDrawStep();
    });

    document.getElementById('btn-moldraw-clear')?.addEventListener('click', () => {
      this.pushMolDrawUndoSnapshot();
      this.skeletalNodes = [];
      this.skeletalBonds = [];
      this.skeletalAnnotations = [];
      this.renderSkeletalPreviewCanvas();
    });

    document.getElementById('btn-moldraw-center')?.addEventListener('click', () => {
      this.centerMolDrawStructure();
      this.renderSkeletalPreviewCanvas();
    });

    document.getElementById('btn-insert-skeletal-board')?.addEventListener('click', () => {
      this.commitSkeletalStructureToBoard();
    });

    if (!this.skeletalCanvasEl) return;

    const getCanvasCoords = (e) => {
      const rect = this.skeletalCanvasEl.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) * this.skeletalCanvasEl.width) / Math.max(1, rect.width),
        y: ((e.clientY - rect.top) * this.skeletalCanvasEl.height) / Math.max(1, rect.height)
      };
    };

    this.skeletalCanvasEl.addEventListener('pointerdown', (e) => {
      const { x: px, y: py } = getCanvasCoords(e);
      const hitNode = this.findNodeNear(px, py, 13);
      const hitBond = hitNode < 0 ? this.findBondNear(px, py, 10) : -1;
      const tool = this.molDrawTool || 'bond-single';

      if (tool === 'ring' && this.molDrawActiveRing) {
        this.stampOrFuseRingAt(this.molDrawActiveRing, px, py, hitBond, hitNode);
        return;
      }

      if (tool === 'eraser') {
        this.pushMolDrawUndoSnapshot();
        if (hitNode >= 0) {
          this.skeletalBonds = this.skeletalBonds
            .filter((b) => b.a !== hitNode && b.b !== hitNode)
            .map((b) => ({
              ...b,
              a: b.a > hitNode ? b.a - 1 : b.a,
              b: b.b > hitNode ? b.b - 1 : b.b
            }));
          this.skeletalNodes.splice(hitNode, 1);
          this.renderSkeletalPreviewCanvas();
        } else if (hitBond >= 0) {
          this.skeletalBonds.splice(hitBond, 1);
          this.renderSkeletalPreviewCanvas();
        } else if (this.skeletalAnnotations?.length > 0) {
          this.skeletalAnnotations.pop();
          this.renderSkeletalPreviewCanvas();
        }
        return;
      }

      if (tool === 'charge-plus' || tool === 'charge-minus') {
        if (hitNode >= 0) {
          this.pushMolDrawUndoSnapshot();
          const n = this.skeletalNodes[hitNode];
          const delta = tool === 'charge-plus' ? 1 : -1;
          n.charge =
            (n.charge || 0) + delta > 3 || (n.charge || 0) + delta < -3
              ? 0
              : (n.charge || 0) + delta;
          this.renderSkeletalPreviewCanvas();
        }
        return;
      }

      if (tool === 'radical') {
        if (hitNode >= 0) {
          this.pushMolDrawUndoSnapshot();
          const n = this.skeletalNodes[hitNode];
          if (!n.radical && !n.lonePairs) {
            n.radical = 1;
          } else if (n.radical) {
            n.radical = 0;
            n.lonePairs = 1;
          } else if (n.lonePairs === 1) {
            n.lonePairs = 2;
          } else {
            n.lonePairs = 0;
          }
          this.renderSkeletalPreviewCanvas();
        }
        return;
      }

      if (tool === 'orbital') {
        if (hitNode >= 0) {
          this.pushMolDrawUndoSnapshot();
          const n = this.skeletalNodes[hitNode];
          n.orbital = !n.orbital;
          this.renderSkeletalPreviewCanvas();
        }
        return;
      }

      if (tool === 'text') {
        this.pushMolDrawUndoSnapshot();
        const customLabel = window.prompt(
          'Enter atom or functional group label (e.g. COOH, CHO, NO2, OH, NH2):',
          this.molDrawActiveElement || 'OH'
        );
        if (customLabel && customLabel.trim()) {
          if (hitNode >= 0) {
            this.attachFunctionalGroupToNode(hitNode, customLabel.trim());
          } else {
            this.skeletalNodes.push({
              x: Math.round(px),
              y: Math.round(py),
              el: customLabel.trim(),
              charge: 0,
              lonePairs: 0,
              radical: 0
            });
          }
          this.renderSkeletalPreviewCanvas();
        }
        return;
      }

      if (tool === 'select') {
        if (hitNode >= 0) {
          this.pushMolDrawUndoSnapshot();
          this.dragState = {
            mode: 'move-node',
            nodeIdx: hitNode,
            startX: px,
            startY: py
          };
        } else {
          this.pushMolDrawUndoSnapshot();
          this.dragState = {
            mode: 'pan-all',
            startX: px,
            startY: py
          };
        }
        return;
      }

      if (tool === 'arrow' || tool === 'bracket') {
        this.pushMolDrawUndoSnapshot();
        this.dragState = {
          mode: tool,
          x1: px,
          y1: py,
          x2: px,
          y2: py
        };
        return;
      }

      if (tool === 'chain') {
        this.pushMolDrawUndoSnapshot();
        let startIdx = hitNode;
        if (startIdx < 0) {
          this.skeletalNodes.push({
            x: Math.round(px),
            y: Math.round(py),
            el: 'C',
            charge: 0,
            lonePairs: 0,
            radical: 0
          });
          startIdx = this.skeletalNodes.length - 1;
        }
        this.dragState = {
          mode: 'chain',
          startNodeIdx: startIdx,
          startX: this.skeletalNodes[startIdx].x,
          startY: this.skeletalNodes[startIdx].y,
          currX: px,
          currY: py
        };
        return;
      }

      const bondOrder = tool === 'bond-double' ? 2 : tool === 'bond-triple' ? 3 : 1;
      const bondStereo =
        tool === 'bond-wedge'
          ? 'wedge'
          : tool === 'bond-hash'
          ? 'hash'
          : tool === 'bond-wavy'
          ? 'wavy'
          : 'none';

      // Clicking an existing bond cycles its order ONLY if both atoms' valence limits permit!
      if (hitBond >= 0) {
        this.pushMolDrawUndoSnapshot();
        const b = this.skeletalBonds[hitBond];
        if (bondStereo !== 'none') {
          if (b.stereo === bondStereo) {
            b.invertStereo = !b.invertStereo;
          } else {
            b.order = 1;
            b.stereo = bondStereo;
            b.invertStereo = false;
          }
        } else if (tool === 'bond-single' && b.stereo === 'none') {
          const nextOrder = (b.order % 3) + 1;
          const delta = nextOrder - b.order;
          if (
            delta > 0 &&
            (!this.canNodeAcceptExtraBondOrder(b.a, delta) ||
              !this.canNodeAcceptExtraBondOrder(b.b, delta))
          ) {
            b.order = 1;
          } else {
            b.order = nextOrder;
          }
        } else {
          this.addOrUpdateBond(b.a, b.b, bondOrder, 'none');
        }
        this.renderSkeletalPreviewCanvas();
        return;
      }

      this.pushMolDrawUndoSnapshot();
      let fromIdx = hitNode;
      if (fromIdx >= 0) {
        this.dragState = {
          mode: 'bond-drag',
          fromIdx,
          startX: this.skeletalNodes[fromIdx].x,
          startY: this.skeletalNodes[fromIdx].y,
          currX: this.skeletalNodes[fromIdx].x,
          currY: this.skeletalNodes[fromIdx].y,
          moved: false,
          order: bondOrder,
          stereo: bondStereo
        };
      } else {
        const initEl =
          ['COOH', 'CHO', 'CN', 'OH', 'NH2'].includes(this.molDrawActiveElement)
            ? 'C'
            : this.molDrawActiveElement || 'C';
        this.skeletalNodes.push({
          x: Math.round(px),
          y: Math.round(py),
          el: initEl,
          charge: 0,
          lonePairs: 0,
          radical: 0
        });
        fromIdx = this.skeletalNodes.length - 1;
        this.dragState = {
          mode: 'bond-drag',
          fromIdx,
          startX: px,
          startY: py,
          currX: px,
          currY: py,
          moved: false,
          order: bondOrder,
          stereo: bondStereo
        };
        this.renderSkeletalPreviewCanvas();
      }
    });

    this.skeletalCanvasEl.addEventListener('pointermove', (e) => {
      const { x: px, y: py } = getCanvasCoords(e);

      if (!this.dragState) {
        const nextNode = this.findNodeNear(px, py, 13);
        const nextBond = nextNode < 0 ? this.findBondNear(px, py, 10) : -1;
        if (nextNode !== this.hoverNodeIdx || nextBond !== this.hoverBondIdx) {
          this.hoverNodeIdx = nextNode;
          this.hoverBondIdx = nextBond;
          this.renderSkeletalPreviewCanvas();
        }
        return;
      }

      if (this.dragState.mode === 'move-node') {
        const n = this.skeletalNodes[this.dragState.nodeIdx];
        if (n) {
          n.x = Math.round(px);
          n.y = Math.round(py);
          this.renderSkeletalPreviewCanvas();
        }
      } else if (this.dragState.mode === 'pan-all') {
        const dx = px - this.dragState.startX;
        const dy = py - this.dragState.startY;
        this.dragState.startX = px;
        this.dragState.startY = py;
        this.skeletalNodes.forEach((n) => {
          n.x += dx;
          n.y += dy;
        });
        (this.skeletalAnnotations || []).forEach((a) => {
          if (typeof a.cx === 'number') {
            a.cx += dx;
            a.cy += dy;
          }
          if (typeof a.x1 === 'number') {
            a.x1 += dx;
            a.y1 += dy;
            a.x2 += dx;
            a.y2 += dy;
          }
        });
        this.renderSkeletalPreviewCanvas();
      } else if (this.dragState.mode === 'arrow' || this.dragState.mode === 'bracket') {
        this.dragState.x2 = px;
        this.dragState.y2 = py;
        this.renderSkeletalPreviewCanvas();
      } else if (this.dragState.mode === 'chain') {
        this.dragState.currX = px;
        this.dragState.currY = py;
        this.renderSkeletalPreviewCanvas();
      } else if (this.dragState.mode === 'bond-drag') {
        const dist = Math.hypot(px - this.dragState.startX, py - this.dragState.startY);
        if (dist > 10) {
          this.dragState.moved = true;
          const snapNode = this.findNodeNear(px, py, 14);
          if (snapNode >= 0 && snapNode !== this.dragState.fromIdx) {
            this.dragState.currX = this.skeletalNodes[snapNode].x;
            this.dragState.currY = this.skeletalNodes[snapNode].y;
            this.dragState.snapTargetIdx = snapNode;
          } else {
            const rawAngle = Math.atan2(
              py - this.dragState.startY,
              px - this.dragState.startX
            );
            const snappedAngle = Math.round(rawAngle / (Math.PI / 6)) * (Math.PI / 6);
            const bLen = 44;
            this.dragState.currX = Math.round(
              this.dragState.startX + Math.cos(snappedAngle) * bLen
            );
            this.dragState.currY = Math.round(
              this.dragState.startY + Math.sin(snappedAngle) * bLen
            );
            this.dragState.snapTargetIdx = -1;
          }
          this.renderSkeletalPreviewCanvas();
        }
      }
    });

    const finishPointerGesture = () => {
      if (!this.dragState) return;
      const ds = this.dragState;
      this.dragState = null;

      if (ds.mode === 'arrow') {
        if (Math.hypot(ds.x2 - ds.x1, ds.y2 - ds.y1) > 16) {
          this.skeletalAnnotations.push({
            type: 'arrow',
            x1: Math.round(ds.x1),
            y1: Math.round(ds.y1),
            x2: Math.round(ds.x2),
            y2: Math.round(ds.y2)
          });
        }
      } else if (ds.mode === 'bracket') {
        if (Math.abs(ds.x2 - ds.x1) > 18 && Math.abs(ds.y2 - ds.y1) > 18) {
          this.skeletalAnnotations.push({
            type: 'bracket',
            x1: Math.round(Math.min(ds.x1, ds.x2)),
            y1: Math.round(Math.min(ds.y1, ds.y2)),
            x2: Math.round(Math.max(ds.x1, ds.x2)),
            y2: Math.round(Math.max(ds.y1, ds.y2)),
            subscript: 'n'
          });
        }
      } else if (ds.mode === 'chain') {
        const pts = this.computePreviewChainPoints(ds.startX, ds.startY, ds.currX, ds.currY);
        let prevIdx = ds.startNodeIdx;
        for (let i = 1; i < pts.length; i += 1) {
          if (!this.canNodeAcceptExtraBondOrder(prevIdx, 1)) break;
          const p = pts[i];
          const nearIdx = this.findNodeNear(p.x, p.y, 12);
          let nextIdx = nearIdx;
          if (nextIdx < 0) {
            this.skeletalNodes.push({
              x: p.x,
              y: p.y,
              el: 'C',
              charge: 0,
              lonePairs: 0,
              radical: 0
            });
            nextIdx = this.skeletalNodes.length - 1;
          }
          if (this.addOrUpdateBond(prevIdx, nextIdx, 1, 'none')) {
            prevIdx = nextIdx;
          }
        }
      } else if (ds.mode === 'bond-drag') {
        const activeEl = this.molDrawActiveElement || 'C';
        if (ds.moved) {
          if (!this.canNodeAcceptExtraBondOrder(ds.fromIdx, ds.order)) {
            if (this.onToast) {
              this.onToast('Valence limit reached on starting atom');
            }
          } else {
            let toIdx = ds.snapTargetIdx ?? -1;
            if (toIdx < 0) {
              const targetEl =
                activeEl === 'OH' ? 'O' : activeEl === 'NH2' ? 'N' : activeEl;
              this.skeletalNodes.push({
                x: ds.currX,
                y: ds.currY,
                el: targetEl,
                charge: 0,
                lonePairs: 0,
                radical: 0
              });
              toIdx = this.skeletalNodes.length - 1;
            }
            this.addOrUpdateBond(ds.fromIdx, toIdx, ds.order, ds.stereo);
          }
        } else {
          // Single click on an atom: attach the selected element/functional group with strict valence checking!
          this.attachFunctionalGroupToNode(ds.fromIdx, activeEl);
        }
      }

      this.renderSkeletalPreviewCanvas();
    };

    window.addEventListener('pointerup', finishPointerGesture);
  }

  computePreviewChainPoints(x0, y0, x1, y1) {
    const bondLen = 44;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const segments = Math.max(1, Math.min(14, Math.round(dist / (bondLen * 0.86))));
    const baseAngle = Math.atan2(dy, dx);
    const pts = [{ x: Math.round(x0), y: Math.round(y0) }];
    let curX = x0;
    let curY = y0;
    for (let i = 0; i < segments; i += 1) {
      const zig = (i % 2 === 0 ? 1 : -1) * (Math.PI / 6);
      const a = baseAngle + zig;
      curX += Math.cos(a) * bondLen;
      curY += Math.sin(a) * bondLen;
      pts.push({ x: Math.round(curX), y: Math.round(curY) });
    }
    return pts;
  }

  getNodeBondOrderSum(nodeIdx) {
    return this.skeletalBonds.reduce((sum, b) => {
      if (b.a === nodeIdx || b.b === nodeIdx) {
        return sum + (Number(b.order) || 1);
      }
      return sum;
    }, 0);
  }

  getNodeDegree(nodeIdx) {
    return this.skeletalBonds.reduce((cnt, b) => {
      return b.a === nodeIdx || b.b === nodeIdx ? cnt + 1 : cnt;
    }, 0);
  }

  formatNodeDisplayLabel(nodeIdx, modeOverride = null) {
    const raw = this.skeletalNodes[nodeIdx];
    if (!raw) return '';
    const n = this.normalizeMolDrawNode(raw);
    const bondSum = this.getNodeBondOrderSum(nodeIdx);
    const degree = this.getNodeDegree(nodeIdx);
    const chMode = modeOverride || this.molDrawShowCHMode || 'skeletal';

    if (n.el === 'C' && !n.charge && !n.lonePairs && !n.radical) {
      if (chMode === 'skeletal' && bondSum >= 1) {
        return '';
      }
      if (chMode === 'terminal' && degree > 1) {
        return '';
      }
    }

    const subDigits = (num) =>
      String(num).replace(/[0-9]/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);

    const standardValence = { C: 4, N: 3, O: 2, S: 2, P: 3, F: 1, Cl: 1, Br: 1, I: 1 };
    const val = standardValence[n.el];
    if (val !== undefined) {
      const hCount = Math.max(0, val - bondSum - Math.abs(n.charge || 0) - (n.radical || 0));
      if (hCount === 0) return n.el;
      if (hCount === 1) return `${n.el}H`;
      return `${n.el}H${subDigits(hCount)}`;
    }

    return n.el.replace(/([A-Za-z])(\d+)/g, (_, a, d) => `${a}${subDigits(d)}`);
  }

  computeMolDrawFormulaReadout() {
    const readoutEl = document.getElementById('skeletal-formula-readout');
    const iupacEl = document.getElementById('skeletal-iupac-readout');

    this.currentProceduralIUPAC = this.computeProceduralIUPACName();
    if (iupacEl) {
      iupacEl.textContent = `IUPAC: ${this.currentProceduralIUPAC}`;
    }

    if (!readoutEl) return;
    if (!this.skeletalNodes || this.skeletalNodes.length === 0) {
      readoutEl.textContent = '0 atoms';
      return;
    }

    const counts = {};
    const addEl = (sym, c) => {
      if (c > 0) counts[sym] = (counts[sym] || 0) + c;
    };
    const standardValence = { C: 4, N: 3, O: 2, S: 2, P: 3, F: 1, Cl: 1, Br: 1, I: 1, H: 1 };

    this.skeletalNodes.forEach((raw, idx) => {
      const n = this.normalizeMolDrawNode(raw);
      const bSum = this.getNodeBondOrderSum(idx);
      if (standardValence[n.el] !== undefined) {
        addEl(n.el, 1);
        if (n.el !== 'H') {
          const h = Math.max(0, standardValence[n.el] - bSum - Math.abs(n.charge || 0) - (n.radical || 0));
          addEl('H', h);
        }
      } else {
        const parsed = parseChemicalFormulaCounts(n.el);
        Object.entries(parsed).forEach(([k, v]) => addEl(k, v));
      }
    });

    const atomicMass = {
      H: 1.008, C: 12.011, N: 14.007, O: 15.999, S: 32.06, P: 30.974,
      F: 18.998, Cl: 35.45, Br: 79.904, I: 126.90, Na: 22.99, K: 39.098, Mg: 24.305, Fe: 55.845
    };
    let mw = 0;
    Object.entries(counts).forEach(([el, c]) => {
      mw += (atomicMass[el] || 12) * c;
    });

    const subDigits = (num) =>
      num <= 1 ? '' : String(num).replace(/[0-9]/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);

    const order = [];
    if (counts.C) order.push(`C${subDigits(counts.C)}`);
    if (counts.H) order.push(`H${subDigits(counts.H)}`);
    Object.keys(counts)
      .filter((k) => k !== 'C' && k !== 'H')
      .sort()
      .forEach((k) => order.push(`${k}${subDigits(counts[k])}`));

    readoutEl.textContent = `${order.join('') || 'Structure'} • ${mw.toFixed(2)} g/mol`;
    if (this.modalEl && !this.modalEl.classList.contains('hidden') && this.activeTab === 'skeletal') {
      requestAnimationFrame(() => this.emitLiveChemState(true));
    }
  }

  renderSkeletalPreviewCanvas() {
    this.ensureMolDrawStateInitialized();
    const ctx = this.skeletalCtx;
    if (!ctx || !this.skeletalCanvasEl) return;
    const W = this.skeletalCanvasEl.width;
    const H = this.skeletalCanvasEl.height;
    ctx.clearRect(0, 0, W, H);

    this.computeMolDrawFormulaReadout();

    (this.skeletalAnnotations || []).forEach((ann) => {
      ctx.save();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.2;
      if (ann.type === 'delocalized') {
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(ann.cx, ann.cy, ann.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (ann.type === 'arrow') {
        const angle = Math.atan2(ann.y2 - ann.y1, ann.x2 - ann.x1);
        ctx.beginPath();
        ctx.moveTo(ann.x1, ann.y1);
        ctx.lineTo(ann.x2, ann.y2);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(ann.x2, ann.y2);
        ctx.lineTo(ann.x2 - 11 * Math.cos(angle - 0.42), ann.y2 - 11 * Math.sin(angle - 0.42));
        ctx.lineTo(ann.x2 - 11 * Math.cos(angle + 0.42), ann.y2 - 11 * Math.sin(angle + 0.42));
        ctx.closePath();
        ctx.fill();
      } else if (ann.type === 'bracket') {
        const bw = 8;
        ctx.beginPath();
        ctx.moveTo(ann.x1 + bw, ann.y1);
        ctx.lineTo(ann.x1, ann.y1);
        ctx.lineTo(ann.x1, ann.y2);
        ctx.lineTo(ann.x1 + bw, ann.y2);
        ctx.moveTo(ann.x2 - bw, ann.y1);
        ctx.lineTo(ann.x2, ann.y1);
        ctx.lineTo(ann.x2, ann.y2);
        ctx.lineTo(ann.x2 - bw, ann.y2);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.font = "700 13px 'Latin Modern Math', serif";
        ctx.fillText(ann.subscript || 'n', ann.x2 + 4, ann.y2 + 4);
      }
      ctx.restore();
    });

    this.skeletalBonds.forEach((b, bIdx) => {
      const na = this.skeletalNodes[b.a];
      const nb = this.skeletalNodes[b.b];
      if (!na || !nb) return;
      const p1 = b.invertStereo ? nb : na;
      const p2 = b.invertStereo ? na : nb;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      ctx.save();
      if (bIdx === this.hoverBondIdx) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      ctx.strokeStyle = '#f8fafc';
      ctx.fillStyle = '#f8fafc';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';

      if (b.stereo === 'wedge') {
        const wHalf = 5.5;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x + nx * wHalf, p2.y + ny * wHalf);
        ctx.lineTo(p2.x - nx * wHalf, p2.y - ny * wHalf);
        ctx.closePath();
        ctx.fill();
      } else if (b.stereo === 'hash') {
        const steps = 6;
        const wHalf = 5.5;
        ctx.beginPath();
        for (let s = 1; s <= steps; s += 1) {
          const t = s / steps;
          const hx = p1.x + dx * t;
          const hy = p1.y + dy * t;
          const hw = wHalf * t;
          ctx.moveTo(hx - nx * hw, hy - ny * hw);
          ctx.lineTo(hx + nx * hw, hy + ny * hw);
        }
        ctx.stroke();
      } else if (b.stereo === 'wavy') {
        const waves = 7;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        for (let s = 1; s <= waves; s += 1) {
          const t = s / waves;
          const midT = (s - 0.5) / waves;
          const side = (s % 2 === 0 ? 1 : -1) * 4.5;
          ctx.quadraticCurveTo(
            p1.x + dx * midT + nx * side,
            p1.y + dy * midT + ny * side,
            p1.x + dx * t,
            p1.y + dy * t
          );
        }
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        if (b.order === 2 || b.order === 3) {
          const off = 4.6;
          ctx.beginPath();
          ctx.moveTo(p1.x + nx * off, p1.y + ny * off);
          ctx.lineTo(p2.x + nx * off, p2.y + ny * off);
          ctx.stroke();
        }
        if (b.order === 3) {
          const off = -4.6;
          ctx.beginPath();
          ctx.moveTo(p1.x + nx * off, p1.y + ny * off);
          ctx.lineTo(p2.x + nx * off, p2.y + ny * off);
          ctx.stroke();
        }
      }
      ctx.restore();
    });

    if (this.dragState) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      if (this.dragState.mode === 'bond-drag' && this.dragState.moved) {
        ctx.beginPath();
        ctx.moveTo(this.dragState.startX, this.dragState.startY);
        ctx.lineTo(this.dragState.currX, this.dragState.currY);
        ctx.stroke();
      } else if (this.dragState.mode === 'chain') {
        const pts = this.computePreviewChainPoints(
          this.dragState.startX,
          this.dragState.startY,
          this.dragState.currX,
          this.dragState.currY
        );
        ctx.beginPath();
        pts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 11px Inter, sans-serif';
        ctx.fillText(`C${pts.length}`, pts[pts.length - 1].x + 8, pts[pts.length - 1].y - 8);
      } else if (this.dragState.mode === 'arrow') {
        ctx.beginPath();
        ctx.moveTo(this.dragState.x1, this.dragState.y1);
        ctx.lineTo(this.dragState.x2, this.dragState.y2);
        ctx.stroke();
      } else if (this.dragState.mode === 'bracket') {
        ctx.strokeRect(
          Math.min(this.dragState.x1, this.dragState.x2),
          Math.min(this.dragState.y1, this.dragState.y2),
          Math.abs(this.dragState.x2 - this.dragState.x1),
          Math.abs(this.dragState.y2 - this.dragState.y1)
        );
      }
      ctx.restore();
    }

    this.skeletalNodes.forEach((raw, idx) => {
      const n = this.normalizeMolDrawNode(raw);
      const label = this.formatNodeDisplayLabel(idx);
      const isHovered = idx === this.hoverNodeIdx;

      if (isHovered) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(n.x, n.y, 11, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.fill();
        ctx.restore();
      }

      if (n.orbital) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(n.x, n.y - 16, 6, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(n.x, n.y + 16, 6, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (label) {
        ctx.save();
        ctx.font = "700 13.5px 'Latin Modern Math', Inter, sans-serif";
        const textW = Math.max(18, ctx.measureText(label).width + 6);
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.roundRect?.(n.x - textW / 2, n.y - 9, textW, 18, 6) ||
          ctx.fillRect(n.x - textW / 2, n.y - 9, textW, 18);
        ctx.fill();

        const cpkColor =
          classifyElementColor(n.el, DARK_THEME_ELEMENT_COLORS) || '#f8fafc';
        ctx.fillStyle = cpkColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, n.x, n.y + 0.5);
        ctx.restore();
      }

      if (n.charge) {
        const chStr =
          n.charge === 1
            ? '⊕'
            : n.charge === -1
            ? '⊖'
            : n.charge > 1
            ? `${n.charge}+`
            : `${Math.abs(n.charge)}−`;
        ctx.save();
        ctx.fillStyle = n.charge > 0 ? '#f87171' : '#38bdf8';
        ctx.font = '800 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(chStr, n.x + 12, n.y - 11);
        ctx.restore();
      }

      if (n.radical) {
        ctx.save();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(n.x, n.y - 13, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (n.lonePairs >= 1) {
        ctx.save();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(n.x - 3.5, n.y - 13, 2.3, 0, Math.PI * 2);
        ctx.arc(n.x + 3.5, n.y - 13, 2.3, 0, Math.PI * 2);
        if (n.lonePairs >= 2) {
          ctx.arc(n.x - 3.5, n.y + 13, 2.3, 0, Math.PI * 2);
          ctx.arc(n.x + 3.5, n.y + 13, 2.3, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }
    });
  }

  commitSkeletalStructureToBoard() {
    if (!this.skeletalNodes || this.skeletalNodes.length === 0) {
      if (this.onToast) this.onToast('Draw a structure on the MolDraw canvas first');
      return;
    }
    const { fabric } = window;
    const state = store.getState();
    const strokeColor = resolveAutoContrastColor(state.theme, state.customBgColor);
    const bgEraseColor =
      strokeColor === NEUTRAL_DARK_INK ? '#f8fafc' : '#0f172a';

    const cxMean =
      this.skeletalNodes.reduce((s, n) => s + n.x, 0) / this.skeletalNodes.length;
    const cyMean =
      this.skeletalNodes.reduce((s, n) => s + n.y, 0) / this.skeletalNodes.length;

    const items = [];
    let maxRelY = -Infinity;

    (this.skeletalAnnotations || []).forEach((ann) => {
      if (ann.type === 'delocalized') {
        items.push(
          new fabric.Circle({
            left: ann.cx - cxMean,
            top: ann.cy - cyMean,
            radius: ann.r,
            fill: 'transparent',
            stroke: strokeColor,
            strokeWidth: 2.2,
            strokeDashArray: [5, 4],
            originX: 'center',
            originY: 'center'
          })
        );
      } else if (ann.type === 'arrow') {
        const x1 = ann.x1 - cxMean;
        const y1 = ann.y1 - cyMean;
        const x2 = ann.x2 - cxMean;
        const y2 = ann.y2 - cyMean;
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const h1x = x2 - 11 * Math.cos(angle - 0.42);
        const h1y = y2 - 11 * Math.sin(angle - 0.42);
        const h2x = x2 - 11 * Math.cos(angle + 0.42);
        const h2y = y2 - 11 * Math.sin(angle + 0.42);
        items.push(
          new fabric.Path(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`, {
            fill: 'transparent',
            stroke: strokeColor,
            strokeWidth: 2.4,
            strokeLineCap: 'round'
          }),
          new fabric.Path(
            `M ${x2.toFixed(1)} ${y2.toFixed(1)} L ${h1x.toFixed(1)} ${h1y.toFixed(1)} L ${h2x.toFixed(1)} ${h2y.toFixed(1)} Z`,
            { fill: strokeColor, stroke: strokeColor, strokeWidth: 1 }
          )
        );
      } else if (ann.type === 'bracket') {
        const x1 = ann.x1 - cxMean;
        const y1 = ann.y1 - cyMean;
        const x2 = ann.x2 - cxMean;
        const y2 = ann.y2 - cyMean;
        const bw = 8;
        const bSvg = `M ${x1 + bw} ${y1} L ${x1} ${y1} L ${x1} ${y2} L ${x1 + bw} ${y2} M ${x2 - bw} ${y1} L ${x2} ${y1} L ${x2} ${y2} L ${x2 - bw} ${y2}`;
        items.push(
          new fabric.Path(bSvg, {
            fill: 'transparent',
            stroke: strokeColor,
            strokeWidth: 2.2,
            strokeLineCap: 'round'
          }),
          new fabric.Text(ann.subscript || 'n', {
            left: x2 + 6,
            top: y2 + 2,
            fontFamily: this.selectedFontFamily,
            fontSize: 14,
            fontWeight: '700',
            fill: strokeColor,
            originX: 'left',
            originY: 'center'
          })
        );
      }
    });

    this.skeletalBonds.forEach((b) => {
      const na = this.skeletalNodes[b.a];
      const nb = this.skeletalNodes[b.b];
      if (!na || !nb) return;
      const p1 = b.invertStereo ? nb : na;
      const p2 = b.invertStereo ? na : nb;
      const x1 = p1.x - cxMean;
      const y1 = p1.y - cyMean;
      const x2 = p2.x - cxMean;
      const y2 = p2.y - cyMean;
      maxRelY = Math.max(maxRelY, y1, y2);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      if (b.stereo === 'wedge') {
        const wHalf = 5.5;
        const wedgeSvg = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${(x2 + nx * wHalf).toFixed(1)} ${(y2 + ny * wHalf).toFixed(1)} L ${(x2 - nx * wHalf).toFixed(1)} ${(y2 - ny * wHalf).toFixed(1)} Z`;
        items.push(
          new fabric.Path(wedgeSvg, {
            fill: strokeColor,
            stroke: strokeColor,
            strokeWidth: 1,
            strokeLineJoin: 'round'
          })
        );
      } else if (b.stereo === 'hash') {
        const steps = 6;
        const wHalf = 5.5;
        const hashCmds = [];
        for (let s = 1; s <= steps; s += 1) {
          const t = s / steps;
          const hx = x1 + dx * t;
          const hy = y1 + dy * t;
          const hw = wHalf * t;
          hashCmds.push(
            `M ${(hx - nx * hw).toFixed(1)} ${(hy - ny * hw).toFixed(1)} L ${(hx + nx * hw).toFixed(1)} ${(hy + ny * hw).toFixed(1)}`
          );
        }
        items.push(
          new fabric.Path(hashCmds.join(' '), {
            fill: 'transparent',
            stroke: strokeColor,
            strokeWidth: 2.2,
            strokeLineCap: 'round'
          })
        );
      } else if (b.stereo === 'wavy') {
        const waves = 7;
        const cmds = [`M ${x1.toFixed(1)} ${y1.toFixed(1)}`];
        for (let s = 1; s <= waves; s += 1) {
          const t = s / waves;
          const midT = (s - 0.5) / waves;
          const side = (s % 2 === 0 ? 1 : -1) * 4.5;
          cmds.push(
            `Q ${(x1 + dx * midT + nx * side).toFixed(1)} ${(y1 + dy * midT + ny * side).toFixed(1)} ${(x1 + dx * t).toFixed(1)} ${(y1 + dy * t).toFixed(1)}`
          );
        }
        items.push(
          new fabric.Path(cmds.join(' '), {
            fill: 'transparent',
            stroke: strokeColor,
            strokeWidth: 2.3,
            strokeLineCap: 'round'
          })
        );
      } else {
        items.push(
          new fabric.Path(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`, {
            fill: 'transparent',
            stroke: strokeColor,
            strokeWidth: 2.6,
            strokeLineCap: 'round'
          })
        );
        if (b.order === 2 || b.order === 3) {
          const off = 4.8;
          items.push(
            new fabric.Path(
              `M ${(x1 + nx * off).toFixed(1)} ${(y1 + ny * off).toFixed(1)} L ${(x2 + nx * off).toFixed(1)} ${(y2 + ny * off).toFixed(1)}`,
              { fill: 'transparent', stroke: strokeColor, strokeWidth: 2.4, strokeLineCap: 'round' }
            )
          );
        }
        if (b.order === 3) {
          const off = -4.8;
          items.push(
            new fabric.Path(
              `M ${(x1 + nx * off).toFixed(1)} ${(y1 + ny * off).toFixed(1)} L ${(x2 + nx * off).toFixed(1)} ${(y2 + ny * off).toFixed(1)}`,
              { fill: 'transparent', stroke: strokeColor, strokeWidth: 2.4, strokeLineCap: 'round' }
            )
          );
        }
      }
    });

    this.skeletalNodes.forEach((raw, idx) => {
      const n = this.normalizeMolDrawNode(raw);
      const x = n.x - cxMean;
      const y = n.y - cyMean;
      maxRelY = Math.max(maxRelY, y + 14);
      const label = this.formatNodeDisplayLabel(idx);

      if (n.orbital) {
        items.push(
          new fabric.Ellipse({
            left: x,
            top: y - 16,
            rx: 6,
            ry: 13,
            fill: 'rgba(56, 189, 248, 0.25)',
            stroke: '#38bdf8',
            strokeWidth: 1.6,
            originX: 'center',
            originY: 'center'
          }),
          new fabric.Ellipse({
            left: x,
            top: y + 16,
            rx: 6,
            ry: 13,
            fill: 'transparent',
            stroke: '#38bdf8',
            strokeWidth: 1.6,
            originX: 'center',
            originY: 'center'
          })
        );
      }

      if (label) {
        const atomColor = this.colorizeElements
          ? classifyElementColor(n.el, DARK_THEME_ELEMENT_COLORS) || strokeColor
          : strokeColor;
        items.push(
          new fabric.Rect({
            left: x,
            top: y,
            width: Math.max(18, label.length * 10 + 4),
            height: 18,
            rx: 5,
            ry: 5,
            fill: bgEraseColor,
            opacity: 0.9,
            originX: 'center',
            originY: 'center'
          }),
          new fabric.Text(label, {
            left: x,
            top: y,
            fontFamily: this.selectedFontFamily,
            fontSize: 15,
            fontWeight: '700',
            fill: atomColor,
            originX: 'center',
            originY: 'center'
          })
        );
      }

      if (n.charge) {
        const chStr =
          n.charge === 1
            ? '⊕'
            : n.charge === -1
            ? '⊖'
            : n.charge > 1
            ? `${n.charge}+`
            : `${Math.abs(n.charge)}−`;
        items.push(
          new fabric.Text(chStr, {
            left: x + 12,
            top: y - 11,
            fontFamily: 'Inter, sans-serif',
            fontSize: 13,
            fontWeight: '800',
            fill: n.charge > 0 ? '#ef4444' : '#0284c7',
            originX: 'center',
            originY: 'center'
          })
        );
      }

      if (n.radical) {
        items.push(
          new fabric.Circle({
            left: x,
            top: y - 13,
            radius: 2.6,
            fill: '#f59e0b',
            originX: 'center',
            originY: 'center'
          })
        );
      }

      if (n.lonePairs >= 1) {
        items.push(
          new fabric.Circle({ left: x - 3.5, top: y - 13, radius: 2.2, fill: '#f59e0b', originX: 'center', originY: 'center' }),
          new fabric.Circle({ left: x + 3.5, top: y - 13, radius: 2.2, fill: '#f59e0b', originX: 'center', originY: 'center' })
        );
        if (n.lonePairs >= 2) {
          items.push(
            new fabric.Circle({ left: x - 3.5, top: y + 13, radius: 2.2, fill: '#f59e0b', originX: 'center', originY: 'center' }),
            new fabric.Circle({ left: x + 3.5, top: y + 13, radius: 2.2, fill: '#f59e0b', originX: 'center', originY: 'center' })
          );
        }
      }
    });

    // Optional Procedural IUPAC Label underneath the structure on the board
    const includeIupac = document.getElementById('chk-moldraw-include-iupac')?.checked !== false;
    if (includeIupac && this.currentProceduralIUPAC) {
      items.push(
        new fabric.Text(this.currentProceduralIUPAC, {
          left: 0,
          top: (Number.isFinite(maxRelY) ? maxRelY : 40) + 22,
          fontFamily: this.selectedFontFamily,
          fontSize: 15,
          fontWeight: '700',
          fill: strokeColor,
          originX: 'center',
          originY: 'center'
        })
      );
    }

    const center = getViewportCenterWorld(this.canvas);
    const centerWorldX = Math.round(center.x);
    const centerWorldY = Math.round(center.y);

    const targetToReplace =
      this.editingChemTarget && this.editingChemTarget.omniType === 'skeletal-structure'
        ? this.editingChemTarget
        : null;

    const groupObj = new fabric.Group(items, {
      left: targetToReplace ? targetToReplace.left : centerWorldX - 110,
      top: targetToReplace ? targetToReplace.top : centerWorldY - 80,
      scaleX: targetToReplace ? targetToReplace.scaleX : 1.15,
      scaleY: targetToReplace ? targetToReplace.scaleY : 1.15,
      angle: targetToReplace ? targetToReplace.angle : 0,
      objectCaching: false
    });

    stampOmniMetadata(groupObj, {
      omniId: targetToReplace?.omniId || generateOmniId('skeletal-mol'),
      omniType: 'skeletal-structure',
      autoContrast: true,
      baseStrokeColor: NEUTRAL_DARK_INK
    });

    groupObj.set('chemMeta', {
      skeletalNodes: JSON.parse(JSON.stringify(this.skeletalNodes)),
      skeletalBonds: JSON.parse(JSON.stringify(this.skeletalBonds)),
      skeletalAnnotations: JSON.parse(JSON.stringify(this.skeletalAnnotations || [])),
      molDrawShowCHMode: this.molDrawShowCHMode,
      iupacName: this.currentProceduralIUPAC,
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
      this.onToast(`Inserted ${this.currentProceduralIUPAC} — Double-click anytime to edit!`);
    }
  }

  openSkeletalEditorForObject(skelObj) {
    if (!skelObj || !skelObj.chemMeta?.skeletalNodes) return;
    this.ensureMolDrawStateInitialized();
    this.editingChemTarget = skelObj;
    this.skeletalNodes = JSON.parse(JSON.stringify(skelObj.chemMeta.skeletalNodes)).map((n) =>
      this.normalizeMolDrawNode(n)
    );
    this.skeletalBonds = JSON.parse(JSON.stringify(skelObj.chemMeta.skeletalBonds || []));
    this.skeletalAnnotations = JSON.parse(
      JSON.stringify(skelObj.chemMeta.skeletalAnnotations || [])
    );
    if (skelObj.chemMeta.molDrawShowCHMode) {
      this.molDrawShowCHMode = skelObj.chemMeta.molDrawShowCHMode;
    }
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
    const center = getViewportCenterWorld(this.canvas);
    const cx = Math.round(center.x);
    const cy = Math.round(center.y);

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
        this.commitBtnEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.pin}<span>Update on Board</span></span>`;
      }
    } else {
      this.editingChemTarget = null;
      if (this.commitBtnEl) {
        this.commitBtnEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.pin}<span>Insert on Board</span></span>`;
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
    this.emitLiveChemState(false);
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