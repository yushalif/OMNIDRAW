/**
 * OmniBoard PWA — Task 2 Feature Plugin (100% Native Fabric.js Vector Engine Edition):
 * Organic & General Chemistry Teaching Studio (`js/features/chemical-equations.js`)
 *
 * Architecture:
 *  - Zero cross-plugin imports & zero async image/html2canvas dependencies.
 *  - Builds all chemical equations, independent parts (Reactants / Arrow / Products),
 *    lone pairs (••), curly electron-jump arrows (↷), catalyst/condition/ΔH boxes,
 *    upper-right oxidation numbers, aromatic rings, and skeletal hydrocarbon chains
 *    as 100% Native Fabric.js Vector Groups (`fabric.Group` of `fabric.Text`, `fabric.Path`, `fabric.Rect`, `fabric.Circle`).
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

export const DEFAULT_ELEMENT_COLORS = {
  C: '#38bdf8',
  H: '#10b981',
  O: '#ef4444',
  N: '#818cf8',
  S: '#f59e0b',
  P: '#f97316',
  HALOGEN: '#22c55e',
  METAL: '#ec4899'
};

export const REACTION_ARROWS = [
  { id: 'forward', label: '⟶ Forward Reaction' },
  { id: 'equilibrium', label: '⇌ Reversible Equilibrium' },
  { id: 'rev-precip', label: '⇌ ↓ Reversible Precipitation' },
  { id: 'fwd-precip', label: '⟶ ↓ Precipitation Reaction' },
  { id: 'fwd-gas', label: '⟶ ↑ Gas Evolution Reaction' },
  { id: 'resonance', label: '⟷ Resonance Structure (↔)' },
  { id: 'retrosynthesis', label: '⟹ Retrosynthesis / Implies' }
];

export const CATALYST_ABOVE_CHIPS = [
  { label: 'Pt / Ni', value: 'Pt / Ni' },
  { label: 'Fe / Mo (Haber)', value: 'Fe / Mo' },
  { label: 'Conc. H₂SO₄', value: 'conc. H_2SO_4' },
  { label: 'Anhyd. AlCl₃', value: 'anhyd. AlCl_3' },
  { label: 'FeBr₃', value: 'FeBr_3' },
  { label: 'KMnO₄ / OH⁻', value: 'KMnO_4 / OH^-' },
  { label: 'K₂Cr₂O₇ / H⁺', value: 'K_2Cr_2O_7 / H^+' },
  { label: 'LiAlH₄', value: 'LiAlH_4' },
  { label: 'hν (UV Light)', value: 'h\\nu (UV)' },
  { label: 'MnO₂', value: 'MnO_2' }
];

export const CONDITION_BELOW_CHIPS = [
  { label: 'Δ (Heat)', value: '\\Delta' },
  { label: 'Δ, Reflux', value: '\\Delta, reflux' },
  { label: '450°C, 200 atm', value: '450^\\circ C, 200 atm' },
  { label: '180°C', value: '180^\\circ C' },
  { label: '0–5°C (Ice)', value: '0-5^\\circ C' },
  { label: 'Dry Ether', value: 'dry ether' },
  { label: 'H₃O⁺ (Workup)', value: 'H_3O^+' },
  { label: '25°C, 1 atm', value: '25^\\circ C, 1 atm' }
];

export const DELTA_H_CHIPS = [
  { label: 'ΔH = -92.4 kJ/mol', value: '\\Delta H = -92.4 kJ/mol' },
  { label: 'ΔH < 0 (Exothermic)', value: '\\Delta H < 0' },
  { label: 'ΔH > 0 (Endothermic)', value: '\\Delta H > 0' },
  { label: 'ΔH° = -285.8 kJ', value: '\\Delta H^\\circ = -285.8 kJ' },
  { label: 'ΔG° < 0', value: '\\Delta G^\\circ < 0' }
];

export const LONE_PAIR_AND_STRUCTURAL_TOOLS = [
  { label: '•• Top Lone Pair', insert: ':O', title: 'Oxygen with Top Lone Pair Double Dots (••)' },
  { label: ':Ö: Dual Lone Pairs', insert: ':O:', title: 'Oxygen with Top & Bottom Lone Pairs (••)' },
  { label: ':NH₃ (Lone Pair)', insert: ':NH_3', title: 'Ammonia with Nitrogen Lone Pair (••)' },
  { label: 'H₂:Ö: (2 Lone Pairs)', insert: 'H_2:O:', title: 'Water with Two Oxygen Lone Pairs (••)' },
  { label: '• Free Radical', insert: '\\bullet Cl', title: 'Unpaired Free Radical Electron Dot' },
  { label: '↷ Electron Jump', insert: '\\curvearrowright ', title: 'Curved Electron-Pair Movement Arrow (↷)' },
  { label: '↶ Left Electron Jump', insert: '\\curvearrowleft ', title: 'Left Curved Electron Movement Arrow (↶)' },
  { label: 'C—C (Single)', insert: 'C-C', title: 'Single Covalent Bond' },
  { label: 'C=C (Double)', insert: 'C=C', title: 'Double Covalent Bond (Alkene)' },
  { label: 'C≡C (Triple)', insert: 'C\\equiv C', title: 'Triple Covalent Bond (Alkyne)' },
  { label: 'C=O (Carbonyl)', insert: 'C(=O)', title: 'Carbonyl C=O Group' },
  { label: 'Branched —CH₃', insert: 'CH(CH_3)', title: 'Branched Methyl Group on Carbon Chain' },
  { label: '—COOH', insert: '-COOH', title: 'Carboxylic Acid Group' },
  { label: '—CHO', insert: '-CHO', title: 'Aldehyde Group' },
  { label: '—OH', insert: '-:O:H', title: 'Hydroxyl Group with Lone Pairs' },
  { label: 'δ⁺ / δ⁻ Dipole', insert: '^{\\delta+}C-Cl^{\\delta-}', title: 'Partial Positive & Negative Dipole Charges' },
  { label: '⊕ Carbocation', insert: 'C^+', title: 'Formal Positive Charge (Carbocation)' },
  { label: '⊖ Carbanion', insert: ':C^-', title: 'Carbanion with Lone Pair & Negative Charge' },
  { label: '↓ Precipitate', insert: '\\downarrow', title: 'Solid Precipitate Arrow (↓)' },
  { label: '↑ Gas Evolved', insert: '\\uparrow', title: 'Gas Evolution Arrow (↑)' },
  { label: '(aq)', insert: '(aq)', title: 'Aqueous State' },
  { label: '(s)', insert: '(s)', title: 'Solid State' },
  { label: '(g)', insert: '(g)', title: 'Gas State' },
  { label: '(l)', insert: '(l)', title: 'Liquid State' }
];

export const CHEM_REACTION_PRESETS = [
  {
    label: 'Unbalanced Propane Combustion (Click Auto-Balance!)',
    reactants: 'C_3H_8 + O_2',
    arrowType: 'forward',
    aboveArrow: '\\Delta',
    belowArrow: '',
    products: 'CO_2 + H_2O',
    deltaH: '\\Delta H = -2220 kJ/mol'
  },
  {
    label: 'Unbalanced Permanganate Redox (Click Auto-Balance!)',
    reactants: 'KMnO_4 + HCl',
    arrowType: 'forward',
    aboveArrow: 'Redox',
    belowArrow: 'aq',
    products: 'KCl + MnCl_2 + Cl_2 + H_2O',
    deltaH: ''
  },
  {
    label: 'Reversible Precipitation (AgCl ↓)',
    reactants: 'Ag^+(aq) + Cl^-(aq)',
    arrowType: 'rev-precip',
    aboveArrow: 'H_2O',
    belowArrow: '25^\\circ C',
    products: 'AgCl(s)\\downarrow',
    deltaH: '\\Delta H = -65.5 kJ/mol'
  },
  {
    label: 'Lone Pair Nucleophilic Attack (:NH₃ + H⁺)',
    reactants: 'H_3:N \\curvearrowright H^+',
    arrowType: 'equilibrium',
    aboveArrow: 'Proton Transfer',
    belowArrow: 'aq',
    products: '[NH_4]^+',
    deltaH: ''
  },
  {
    label: 'Esterification (Structural + Lone Pairs)',
    reactants: 'CH_3-COOH + H:O:-CH_2-CH_3',
    arrowType: 'equilibrium',
    aboveArrow: 'conc. H_2SO_4',
    belowArrow: '\\Delta, reflux',
    products: 'CH_3-COO-CH_2-CH_3 + H_2O',
    deltaH: '\\Delta H \\approx 0'
  },
  {
    label: 'Haber Process (NH₃)',
    reactants: 'N_2(g) + 3H_2(g)',
    arrowType: 'equilibrium',
    aboveArrow: 'Fe / Mo',
    belowArrow: '450^\\circ C, 200 atm',
    products: '2:NH_3(g)',
    deltaH: '\\Delta H = -92.4 kJ/mol'
  }
];

export const FLOATING_KEYBOARD_ROWS = [
  [
    { label: 'C', insert: 'C' },
    { label: 'H', insert: 'H' },
    { label: 'O', insert: 'O' },
    { label: 'N', insert: 'N' },
    { label: 'S', insert: 'S' },
    { label: 'Cl', insert: 'Cl' },
    { label: 'Br', insert: 'Br' },
    { label: 'Na', insert: 'Na' },
    { label: 'Fe', insert: 'Fe' },
    { label: 'Ag', insert: 'Ag' }
  ],
  [
    { label: '1', insert: '1' },
    { label: '2', insert: '2' },
    { label: '3', insert: '3' },
    { label: '4', insert: '4' },
    { label: '5', insert: '5' },
    { label: '6', insert: '6' },
    { label: '7', insert: '7' },
    { label: '8', insert: '8' },
    { label: '9', insert: '9' },
    { label: '0', insert: '0' }
  ],
  [
    { label: 'x₂ (Sub)', cmd: ['insert', '_{#?}'], fallback: '_2' },
    { label: 'xⁿ (Sup)', cmd: ['insert', '^{#?}'], fallback: '^+' },
    { label: '+', insert: ' + ' },
    { label: '— (Single)', insert: '-' },
    { label: '= (Double)', insert: '=' },
    { label: '≡ (Triple)', insert: '\\equiv ' },
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
    { label: '← Left', cmd: 'moveToPreviousChar' },
    { label: '→ Right', cmd: 'moveToNextChar' }
  ],
  [
    { label: '•• Lone Pair', insert: ':O:' },
    { label: '↷ Jump', insert: '\\curvearrowright ' },
    { label: 'Δ Heat', insert: '\\Delta ' },
    { label: '°C', insert: '^\\circ C' },
    { label: '↓ Precip', insert: '\\downarrow ' },
    { label: '↑ Gas', insert: '\\uparrow ' },
    { label: '(aq)', insert: '(aq)' },
    { label: '(s)', insert: '(s)' },
    { label: '(g)', insert: '(g)' },
    { label: '⌫ Bksp', cmd: 'deleteBackward' }
  ]
];

export const SKELETAL_SUBSTITUENTS = [
  { id: 'none', label: 'None (CH₂ / CH₃)' },
  { id: 'Me', label: '—CH₃ (Methyl Branch)' },
  { id: 'Et', label: '—C₂H₅ (Ethyl Branch)' },
  { id: '=O', label: '=O (Ketone / Aldehyde)' },
  { id: 'OH', label: '—OH (Alcohol / Hydroxyl)' },
  { id: 'COOH', label: '—COOH (Carboxylic Acid)' },
  { id: 'NH2', label: '—NH₂ (Amine)' },
  { id: 'Cl', label: '—Cl (Chloro)' },
  { id: 'Br', label: '—Br (Bromo)' }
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

/**
 * Strips MathLive internal serialization wrappers (`\mathrm{...}`, `\text{...}`, `\left`, `\right`)
 * into clean, canonical chemical formula syntax.
 */
export function cleanMathLiveLatex(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw;
  // Convert legacy \overset{\Large\bullet\bullet}{\underset{\Large\bullet\bullet}{X}} to :X:
  s = s.replace(
    /\\overset\{\\Large\\bullet\\bullet\}\{\\underset\{\\Large\\bullet\\bullet\}\{([^}]+)\}\}/g,
    ':$1:'
  );
  s = s.replace(/\\overset\{\\Large\\bullet\\bullet\}\{([^}]+)\}/g, ':$1');
  s = s.replace(/\\underset\{\\Large\\bullet\\bullet\}\{([^}]+)\}/g, ':$1');
  // Unwrap \mathrm{...} and \text{...} repeatedly
  for (let pass = 0; pass < 4; pass += 1) {
    s = s.replace(/\\(mathrm|text|textbf|textit)\{([^{}]*)\}/g, '$2');
    s = s.replace(/\\textcolor\{[^{}]*\}\{([^{}]*)\}/g, '$1');
  }
  s = s
    .replace(/\\left\s*([([\]{}|])/g, '$1')
    .replace(/\\right\s*([([\]{}|])/g, '$1')
    .replace(/\\placeholder\{[^{}]*\}/g, '')
    .replace(/\\exponentialE/g, 'e')
    .replace(/\\differentialD/g, 'd')
    .replace(/\\;/g, ' ')
    .replace(/\\,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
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
  if (den === 0) return { n: 0, d: 1 };
  if (num === 0) return { n: 0, d: 1 };
  const sign = (num < 0) ^ (den < 0) ? -1 : 1;
  const g = gcd(Math.abs(num), Math.abs(den));
  return { n: sign * (Math.abs(num) / g), d: Math.abs(den) / g };
}

function fracAdd(a, b) {
  return makeFrac(a.n * b.d + b.n * a.d, a.d * b.d);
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
      .split(/\s+\+\s+|\+(?=[A-Za-z0-9:(])/)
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

  // Build rational matrix M (rows = elements, cols = species)
  const M = elements.map((el) =>
    parsedList.map((cMap, colIdx) => {
      const val = cMap[el] || 0;
      return makeFrac(colIdx < rTerms.length ? val : -val, 1);
    })
  );

  // Gauss-Jordan Elimination to Reduced Row Echelon Form (RREF)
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

  // Set last species variable = 1 and solve pivot variables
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

export function classifyElementColor(el, palette = DEFAULT_ELEMENT_COLORS) {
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
      'Al', 'Mn', 'Cr', 'Ni', 'Pt', 'Pd', 'Ag', 'Au', 'Hg', 'Pb', 'V', 'Mo'
    ].includes(el)
  ) {
    return palette.METAL;
  }
  return null;
}

/**
 * ============================================================================
 * 3. NATIVE FABRIC.JS VECTOR EQUATION BUILDER (100% Vector, 0ms Synchronous)
 * ============================================================================
 * Renders any chemical side (Reactants / Products / Condition) into an array
 * of positioned `fabric.Text`, `fabric.Path`, `fabric.Circle` objects and returns
 * `{ items, width, height }`.
 */
export function buildVectorFormulaPrimitives(
  rawStr,
  startX,
  centerY,
  fontSize,
  baseColor,
  colorizeElements = true,
  palette = DEFAULT_ELEMENT_COLORS,
  showOxidationNumbers = false
) {
  const { fabric } = window;
  const clean = cleanMathLiveLatex(rawStr);
  if (!clean) return { items: [], width: 0 };

  const items = [];
  let cursorX = startX;

  // Split by ' + ' into species so oxidation numbers are calculated per molecule/ion
  const speciesList = clean.split(/\s+\+\s+/);

  const addTextItem = (txt, x, y, fSize, color, weight = '700', originY = 'center') => {
    const tObj = new fabric.Text(String(txt), {
      left: x,
      top: y,
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: fSize,
      fontWeight: weight,
      fill: color,
      originX: 'left',
      originY
    });
    items.push(tObj);
    return tObj.width || fSize * 0.6 * String(txt).length;
  };

  speciesList.forEach((speciesRaw, sIdx) => {
    if (sIdx > 0) {
      cursorX += fontSize * 0.28;
      const plusW = addTextItem('+', cursorX, centerY, fontSize * 0.9, baseColor, '700');
      cursorX += plusW + fontSize * 0.28;
    }

    const oxMap = showOxidationNumbers ? computeSpeciesOxidationStates(speciesRaw) : {};
    let i = 0;
    const s = speciesRaw.trim();

    // Optional leading stoichiometric coefficient (e.g. 2NH_3, 16HCl)
    const coeffMatch = s.match(/^(\d+)\s*(?=[A-Za-z:(\[])/);
    if (coeffMatch) {
      const cStr = coeffMatch[1];
      const w = addTextItem(cStr, cursorX, centerY, fontSize, baseColor, '800');
      cursorX += w + 2;
      i += coeffMatch[0].length;
    }

    while (i < s.length) {
      const rem = s.slice(i);

      if (rem.startsWith(' ')) {
        cursorX += fontSize * 0.22;
        i += 1;
        continue;
      }

      // 1. State symbols: (aq), (s), (l), (g), (UV)
      const stateMatch = rem.match(/^\((aq|s|l|g|UV)\)/i);
      if (stateMatch) {
        const w = addTextItem(stateMatch[0], cursorX, centerY + fontSize * 0.05, fontSize * 0.72, baseColor, '600');
        cursorX += w + 3;
        i += stateMatch[0].length;
        continue;
      }

      // 2. Carbonyl group C(=O) or Branched group CH(CH_3)
      const branchMatch = rem.match(/^(C|CH)\((=O|CH_3|OH|NH_2|Cl|Br)\)/);
      if (branchMatch) {
        const mainAtom = branchMatch[1];
        const branchGrp = branchMatch[2];
        const atomColor = colorizeElements ? classifyElementColor('C', palette) || baseColor : baseColor;
        const mainW = addTextItem(mainAtom, cursorX, centerY, fontSize, atomColor, '800');
        const midX = cursorX + mainW / 2;

        // Vertical bond up or down
        const isUp = branchGrp === '=O';
        const bStart = isUp ? centerY - fontSize * 0.55 : centerY + fontSize * 0.55;
        const bEnd = isUp ? centerY - fontSize * 1.15 : centerY + fontSize * 1.15;

        if (branchGrp === '=O') {
          items.push(
            new fabric.Path(
              `M ${(midX - 2.5).toFixed(1)} ${bStart.toFixed(1)} L ${(midX - 2.5).toFixed(1)} ${bEnd.toFixed(1)} M ${(midX + 2.5).toFixed(1)} ${bStart.toFixed(1)} L ${(midX + 2.5).toFixed(1)} ${bEnd.toFixed(1)}`,
              { fill: 'transparent', stroke: baseColor, strokeWidth: 2.2, strokeLineCap: 'round' }
            )
          );
          const oColor = colorizeElements ? palette.O : baseColor;
          const oText = new fabric.Text('O', {
            left: midX,
            top: bEnd - fontSize * 0.45,
            fontFamily: 'Inter, sans-serif',
            fontSize: fontSize * 0.85,
            fontWeight: '800',
            fill: oColor,
            originX: 'center',
            originY: 'center'
          });
          items.push(oText);
        } else {
          items.push(
            new fabric.Path(`M ${midX.toFixed(1)} ${bStart.toFixed(1)} L ${midX.toFixed(1)} ${bEnd.toFixed(1)}`, {
              fill: 'transparent',
              stroke: baseColor,
              strokeWidth: 2.2,
              strokeLineCap: 'round'
            })
          );
          const cleanBr = branchGrp.replace('_3', '₃').replace('_2', '₂');
          const brText = new fabric.Text(cleanBr, {
            left: midX,
            top: bEnd + fontSize * 0.45,
            fontFamily: 'Inter, sans-serif',
            fontSize: fontSize * 0.78,
            fontWeight: '800',
            fill: atomColor,
            originX: 'center',
            originY: 'center'
          });
          items.push(brText);
        }

        cursorX += mainW + 3;
        i += branchMatch[0].length;
        continue;
      }

      // 3. Special LaTeX tokens (\Delta, \downarrow, \uparrow, \curvearrowright, \curvearrowleft, \equiv, \approx, \bullet, ^\circ)
      if (rem.startsWith('\\Delta')) {
        const w = addTextItem('Δ', cursorX, centerY, fontSize * 0.95, '#f59e0b', '800');
        cursorX += w + 3;
        i += 6;
        continue;
      }
      if (rem.startsWith('\\downarrow') || rem.startsWith('↓')) {
        const stepLen = rem.startsWith('\\downarrow') ? 10 : 1;
        const ax = cursorX + 7;
        const topY = centerY - fontSize * 0.42;
        const botY = centerY + fontSize * 0.45;
        items.push(
          new fabric.Path(
            `M ${ax} ${topY} L ${ax} ${botY} M ${ax - 4.5} ${botY - 6} L ${ax} ${botY} L ${ax + 4.5} ${botY - 6}`,
            { fill: 'transparent', stroke: '#f59e0b', strokeWidth: 2.4, strokeLineCap: 'round', strokeLineJoin: 'round' }
          )
        );
        cursorX += 16;
        i += stepLen;
        continue;
      }
      if (rem.startsWith('\\uparrow') || rem.startsWith('↑')) {
        const stepLen = rem.startsWith('\\uparrow') ? 8 : 1;
        const ax = cursorX + 7;
        const topY = centerY - fontSize * 0.45;
        const botY = centerY + fontSize * 0.42;
        items.push(
          new fabric.Path(
            `M ${ax} ${botY} L ${ax} ${topY} M ${ax - 4.5} ${topY + 6} L ${ax} ${topY} L ${ax + 4.5} ${topY + 6}`,
            { fill: 'transparent', stroke: '#38bdf8', strokeWidth: 2.4, strokeLineCap: 'round', strokeLineJoin: 'round' }
          )
        );
        cursorX += 16;
        i += stepLen;
        continue;
      }
      if (rem.startsWith('\\curvearrowright') || rem.startsWith('\\curvearrowleft')) {
        const isRight = rem.startsWith('\\curvearrowright');
        const stepLen = isRight ? 16 : 15;
        const x1 = cursorX + 2;
        const x2 = cursorX + 26;
        const midX = (x1 + x2) / 2;
        const arcY = centerY - fontSize * 0.55;
        const baseArcY = centerY - fontSize * 0.05;
        const tipX = isRight ? x2 : x1;
        const dir = isRight ? 1 : -1;
        items.push(
          new fabric.Path(
            `M ${x1} ${baseArcY} Q ${midX} ${arcY} ${x2} ${baseArcY}`,
            { fill: 'transparent', stroke: '#ef4444', strokeWidth: 2.3, strokeLineCap: 'round' }
          ),
          new fabric.Path(
            `M ${tipX - dir * 6} ${baseArcY - 4} L ${tipX} ${baseArcY + 1} L ${tipX - dir * 2} ${baseArcY - 7} Z`,
            { fill: '#ef4444', stroke: '#ef4444', strokeWidth: 1 }
          )
        );
        cursorX += 30;
        i += stepLen;
        continue;
      }
      if (rem.startsWith('\\equiv')) {
        const bondW = fontSize * 0.62;
        const x1 = cursorX + 2;
        const x2 = x1 + bondW;
        items.push(
          new fabric.Path(
            `M ${x1} ${centerY - 4.5} L ${x2} ${centerY - 4.5} M ${x1} ${centerY} L ${x2} ${centerY} M ${x1} ${centerY + 4.5} L ${x2} ${centerY + 4.5}`,
            { fill: 'transparent', stroke: baseColor, strokeWidth: 2.2, strokeLineCap: 'round' }
          )
        );
        cursorX += bondW + 5;
        i += 6;
        continue;
      }
      if (rem.startsWith('\\approx')) {
        const w = addTextItem('≈', cursorX, centerY, fontSize * 0.9, baseColor, '700');
        cursorX += w + 3;
        i += 7;
        continue;
      }
      if (rem.startsWith('\\bullet')) {
        const r = Math.max(2.6, fontSize * 0.11);
        items.push(
          new fabric.Circle({
            left: cursorX + r + 1,
            top: centerY - fontSize * 0.15,
            radius: r,
            fill: '#f59e0b',
            originX: 'center',
            originY: 'center'
          })
        );
        cursorX += r * 2 + 4;
        i += 7;
        continue;
      }
      if (rem.startsWith('^\\circ')) {
        const w = addTextItem('°', cursorX, centerY - fontSize * 0.28, fontSize * 0.68, baseColor, '700');
        cursorX += w + 1;
        i += 6;
        continue;
      }
      if (rem.startsWith('h\\nu')) {
        const w = addTextItem('hν', cursorX, centerY, fontSize * 0.9, '#fde047', '800');
        cursorX += w + 3;
        i += 4;
        continue;
      }

      // 4. Lone Pair Syntax `:Atom:` (top & bottom lone pairs) or `:Atom` (top lone pair)
      const lonePairMatch = rem.match(/^:([A-Z][a-z]?)(:?)/);
      if (lonePairMatch) {
        const el = lonePairMatch[1];
        const hasBottom = Boolean(lonePairMatch[2]);
        const elColor = colorizeElements ? classifyElementColor(el, palette) || baseColor : baseColor;
        const w = addTextItem(el, cursorX, centerY, fontSize, elColor, '800');
        const midX = cursorX + w / 2;
        const dotR = Math.max(2.4, fontSize * 0.1);
        const dotGap = Math.max(3.5, fontSize * 0.16);
        const topY = centerY - fontSize * 0.56;

        items.push(
          new fabric.Circle({ left: midX - dotGap, top: topY, radius: dotR, fill: '#f59e0b', originX: 'center', originY: 'center' }),
          new fabric.Circle({ left: midX + dotGap, top: topY, radius: dotR, fill: '#f59e0b', originX: 'center', originY: 'center' })
        );

        if (hasBottom) {
          const botY = centerY + fontSize * 0.56;
          items.push(
            new fabric.Circle({ left: midX - dotGap, top: botY, radius: dotR, fill: '#f59e0b', originX: 'center', originY: 'center' }),
            new fabric.Circle({ left: midX + dotGap, top: botY, radius: dotR, fill: '#f59e0b', originX: 'center', originY: 'center' })
          );
        }

        cursorX += w + 2;
        if (showOxidationNumbers && oxMap[el] !== undefined) {
          const oxStr = oxMap[el] === 0 ? '0' : oxMap[el] > 0 ? `+${oxMap[el]}` : `${oxMap[el]}`;
          const oxW = addTextItem(oxStr, cursorX, centerY - fontSize * 0.38, fontSize * 0.5, '#fbbf24', '800');
          cursorX += oxW + 1;
        }
        i += lonePairMatch[0].length;
        continue;
      }

      // 5. Covalent Single (`-`) or Double (`=`) Bonds
      if (rem[0] === '-' || rem[0] === '=') {
        // Check if '-' is a negative sign in a number (like -92.4)
        const isNegativeNumber = rem[0] === '-' && /^-\d/.test(rem);
        if (!isNegativeNumber) {
          const isDouble = rem[0] === '=';
          const bondW = fontSize * 0.56;
          const x1 = cursorX + 2;
          const x2 = x1 + bondW;
          if (isDouble) {
            items.push(
              new fabric.Path(
                `M ${x1} ${centerY - 3} L ${x2} ${centerY - 3} M ${x1} ${centerY + 3} L ${x2} ${centerY + 3}`,
                { fill: 'transparent', stroke: baseColor, strokeWidth: 2.2, strokeLineCap: 'round' }
              )
            );
          } else {
            items.push(
              new fabric.Path(`M ${x1} ${centerY} L ${x2} ${centerY}`, {
                fill: 'transparent',
                stroke: baseColor,
                strokeWidth: 2.3,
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
          baseColor,
          '700'
        );
        cursorX += subW + 2;
        i += subMatch[0].length;
        continue;
      }

      // 7. Superscript / Ion Charge (`^+`, `^-`, `^{2+}`, `^{\delta+}`)
      const supMatch = rem.match(/^\^\{?(\\delta[+-]|[0-9]*[+-]|[0-9]+)\}?/);
      if (supMatch) {
        const rawSup = supMatch[1].replace('\\delta', 'δ');
        const supW = addTextItem(
          rawSup,
          cursorX,
          centerY - fontSize * 0.36,
          fontSize * 0.58,
          '#38bdf8',
          '800'
        );
        cursorX += supW + 2;
        i += supMatch[0].length;
        continue;
      }

      // 8. Chemical Element Symbol (`Cl`, `Br`, `Fe`, `Mn`, `Ag`, `Na`, `C`, `H`, `O`, `N`, etc.)
      const elMatch = rem.match(
        /^(Cl|Br|Na|Mg|Ca|Fe|Cu|Zn|Al|Mn|Cr|Ni|Pt|Pd|Ag|Au|Hg|Pb|Mo|Li|Ba|He|Ne|Ar|Kr|Xe|[A-Z][a-z]?)/
      );
      if (elMatch) {
        const el = elMatch[1];
        const elColor = colorizeElements ? classifyElementColor(el, palette) || baseColor : baseColor;
        const elW = addTextItem(el, cursorX, centerY, fontSize, elColor, '800');
        let nextX = cursorX + elW;
        i += el.length;

        // Check if an explicit or implicit subscript immediately follows this element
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
            baseColor,
            '700'
          );
          i += immSubMatch[0].length;
        }

        // Check if Oxidation Number should be rendered on the upper-right corner of this element!
        let oxWidth = 0;
        if (showOxidationNumbers && oxMap[el] !== undefined) {
          const oxVal = oxMap[el];
          const oxStr = oxVal === 0 ? '0' : oxVal > 0 ? `+${oxVal}` : `${oxVal}`;
          const oxColor = oxVal > 0 ? '#fbbf24' : oxVal < 0 ? '#38bdf8' : '#a3e635';
          oxWidth = addTextItem(
            oxStr,
            nextX + 1,
            centerY - fontSize * 0.38,
            fontSize * 0.52,
            oxColor,
            '800'
          );
        }

        cursorX = nextX + Math.max(subWidth, oxWidth) + 2;
        continue;
      }

      // 9. Any other plain character (parentheses, brackets, numbers, words)
      const ch = rem[0];
      const w = addTextItem(ch, cursorX, centerY, fontSize * 0.88, baseColor, '700');
      cursorX += w + 1;
      i += 1;
    }
  });

  return {
    items,
    width: Math.max(10, cursorX - startX)
  };
}

/**
 * Builds the Native Vector Reaction Arrow + Above-Arrow Catalyst Box + Below-Arrow Temp/Heat Box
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
  palette
) {
  const { fabric } = window;
  const items = [];
  const condFontSize = Math.max(12, Math.round(fontSize * 0.62));

  // Measure Above and Below condition widths first
  const tempAbove = buildVectorFormulaPrimitives(
    rawAbove,
    0,
    0,
    condFontSize,
    baseColor,
    colorizeElements,
    palette,
    false
  );
  const tempBelow = buildVectorFormulaPrimitives(
    rawBelow,
    0,
    0,
    condFontSize,
    '#93c5fd',
    colorizeElements,
    palette,
    false
  );

  const arrowWidth = Math.max(
    fontSize * 3.2,
    tempAbove.width + (boxAbove ? 34 : 20),
    tempBelow.width + (boxBelow ? 34 : 20)
  );

  const x1 = startX;
  const x2 = startX + arrowWidth;
  const midX = (x1 + x2) / 2;

  // 1. Place Above-Arrow Catalyst / Reagent (with optional box)
  if (tempAbove.items.length > 0) {
    const aboveY = centerY - fontSize * 0.95;
    const aboveStartX = midX - tempAbove.width / 2;
    const realAbove = buildVectorFormulaPrimitives(
      rawAbove,
      aboveStartX,
      aboveY,
      condFontSize,
      baseColor,
      colorizeElements,
      palette,
      false
    );
    if (boxAbove) {
      const padX = 8;
      const padY = 5;
      const boxH = condFontSize + padY * 2;
      items.push(
        new fabric.Rect({
          left: aboveStartX - padX,
          top: aboveY - boxH / 2,
          width: realAbove.width + padX * 2,
          height: boxH,
          rx: 5,
          ry: 5,
          fill: 'rgba(245, 158, 11, 0.1)',
          stroke: baseColor,
          strokeWidth: 1.6
        })
      );
    }
    items.push(...realAbove.items);
  }

  // 2. Place Below-Arrow Heat / Temp / Pressure (with optional box)
  if (tempBelow.items.length > 0) {
    const belowY = centerY + fontSize * 0.88;
    const belowStartX = midX - tempBelow.width / 2;
    const realBelow = buildVectorFormulaPrimitives(
      rawBelow,
      belowStartX,
      belowY,
      condFontSize,
      baseColor,
      colorizeElements,
      palette,
      false
    );
    if (boxBelow) {
      const padX = 8;
      const padY = 5;
      const boxH = condFontSize + padY * 2;
      items.push(
        new fabric.Rect({
          left: belowStartX - padX,
          top: belowY - boxH / 2,
          width: realBelow.width + padX * 2,
          height: boxH,
          rx: 5,
          ry: 5,
          fill: 'rgba(56, 189, 248, 0.1)',
          stroke: baseColor,
          strokeWidth: 1.6
        })
      );
    }
    items.push(...realBelow.items);
  }

  // 3. Draw Vector Reaction Arrow Shaft & Heads
  const sw = Math.max(2.2, fontSize * 0.085);
  const headL = Math.max(8, fontSize * 0.32);
  const headW = Math.max(5, fontSize * 0.2);

  if (arrowType === 'equilibrium' || arrowType === 'rev-precip') {
    const gap = Math.max(3.5, fontSize * 0.13);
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
    const gap = 3.5;
    const retroSvg = [
      `M ${x1} ${centerY - gap} L ${x2 - headL * 0.4} ${centerY - gap}`,
      `M ${x1} ${centerY + gap} L ${x2 - headL * 0.4} ${centerY + gap}`,
      `M ${x2 - headL} ${centerY - headW * 1.3} L ${x2} ${centerY} L ${x2 - headL} ${centerY + headW * 1.3}`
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
  } else {
    // Standard Forward Arrow (⟶)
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
 * Builds a `fabric.Group` for `'full'`, `'reactants'`, `'arrow'`, or `'products'`
 */
export function buildNativeVectorChemicalGroup(chemMeta, baseColor) {
  const { fabric } = window;
  const partMode = chemMeta.insertPartMode || 'full';
  const fontSize = Number(chemMeta.fontSize) || 28;
  const colorizeOn = chemMeta.colorizeElements !== false;
  const palette = chemMeta.elementColors || DEFAULT_ELEMENT_COLORS;
  const oxOn = Boolean(chemMeta.showOxidationNumbers);

  const rawReactants = chemMeta.reactants || '';
  let rawProducts = chemMeta.products || '';
  const arrowType = chemMeta.arrowType || 'forward';

  if (
    (arrowType === 'rev-precip' || arrowType === 'fwd-precip') &&
    !rawProducts.includes('\\downarrow') &&
    !rawProducts.includes('↓')
  ) {
    rawProducts = `${rawProducts} \\downarrow`;
  } else if (
    arrowType === 'fwd-gas' &&
    !rawProducts.includes('\\uparrow') &&
    !rawProducts.includes('↑')
  ) {
    rawProducts = `${rawProducts} \\uparrow`;
  }

  const allItems = [];
  let cursorX = 0;
  const centerY = 0;

  if (partMode === 'full' || partMode === 'reactants') {
    const rBuilt = buildVectorFormulaPrimitives(
      rawReactants,
      cursorX,
      centerY,
      fontSize,
      baseColor,
      colorizeOn,
      palette,
      oxOn
    );
    allItems.push(...rBuilt.items);
    cursorX += rBuilt.width;
  }

  if (partMode === 'full') {
    cursorX += fontSize * 0.55;
  }

  if (partMode === 'full' || partMode === 'arrow') {
    const aBuilt = buildVectorReactionArrowPrimitives(
      arrowType,
      chemMeta.aboveArrow || '',
      chemMeta.belowArrow || '',
      chemMeta.boxAbove !== false,
      Boolean(chemMeta.boxBelow),
      cursorX,
      centerY,
      fontSize,
      baseColor,
      colorizeOn,
      palette
    );
    allItems.push(...aBuilt.items);
    cursorX += aBuilt.width;
  }

  if (partMode === 'full') {
    cursorX += fontSize * 0.55;
  }

  if (partMode === 'full' || partMode === 'products') {
    const pBuilt = buildVectorFormulaPrimitives(
      rawProducts,
      cursorX,
      centerY,
      fontSize,
      baseColor,
      colorizeOn,
      palette,
      oxOn
    );
    allItems.push(...pBuilt.items);
    cursorX += pBuilt.width;
  }

  // Optional ΔH Enthalpy Box on 'full' or 'products'
  const cleanDeltaH = cleanMathLiveLatex(chemMeta.deltaH || '');
  if (cleanDeltaH && (partMode === 'full' || partMode === 'products')) {
    cursorX += fontSize * 0.75;
    const dhFontSize = Math.round(fontSize * 0.76);
    const dhBuilt = buildVectorFormulaPrimitives(
      cleanDeltaH,
      cursorX + 10,
      centerY,
      dhFontSize,
      '#fda4af',
      false,
      palette,
      false
    );
    if (chemMeta.boxDeltaH !== false) {
      const boxH = dhFontSize + 14;
      allItems.push(
        new fabric.Rect({
          left: cursorX,
          top: centerY - boxH / 2,
          width: dhBuilt.width + 20,
          height: boxH,
          rx: 6,
          ry: 6,
          fill: 'rgba(244, 63, 94, 0.08)',
          stroke: baseColor,
          strokeWidth: 1.6
        })
      );
    }
    allItems.push(...dhBuilt.items);
  }

  if (allItems.length === 0) return null;

  const group = new fabric.Group(allItems, {
    objectCaching: false,
    noScaleCache: true
  });
  return group;
}

export function bindPrecisionClickToCaret(mf, onFocusCallback = null) {
  if (!mf || mf.__omniPrecisionCaretBound) return;
  mf.__omniPrecisionCaretBound = true;

  const configureMathField = () => {
    try {
      mf.smartMode = false;
      mf.smartFence = false;
      mf.smartSuperscript = false;
      mf.letterShapeStyle = 'upright';
      mf.mathVirtualKeyboardPolicy = 'manual';
      if (mf.shadowRoot && !mf.shadowRoot.getElementById('omni-mf-hit-fix')) {
        const s = document.createElement('style');
        s.id = 'omni-mf-hit-fix';
        s.textContent = `
          * {
            user-select: text !important;
            -webkit-user-select: text !important;
            touch-action: auto !important;
          }
          .ML__content, .ML__base, .ML__mathlive {
            cursor: text !important;
            pointer-events: auto !important;
          }
        `;
        mf.shadowRoot.appendChild(s);
      }
    } catch (_) {}
  };

  configureMathField();
  if (window.customElements && window.customElements.whenDefined) {
    window.customElements.whenDefined('math-field').then(configureMathField);
  }

  let downCoords = null;
  const placeCaretAtPoint = (clientX, clientY) => {
    if (typeof mf.setCaretPoint === 'function') {
      try {
        mf.setCaretPoint(clientX, clientY);
      } catch (_) {}
    }
  };

  mf.addEventListener(
    'pointerdown',
    (e) => {
      e.stopPropagation();
      configureMathField();
      if (typeof onFocusCallback === 'function') onFocusCallback();
      downCoords = { x: e.clientX, y: e.clientY };
      if (document.activeElement !== mf) {
        mf.focus({ preventScroll: true });
      }
      placeCaretAtPoint(e.clientX, e.clientY);
      requestAnimationFrame(() => {
        if (downCoords) placeCaretAtPoint(downCoords.x, downCoords.y);
      });
      setTimeout(() => {
        if (downCoords) placeCaretAtPoint(downCoords.x, downCoords.y);
      }, 25);
    },
    { capture: true }
  );

  mf.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    if (!downCoords) return;
    if (Math.hypot(e.clientX - downCoords.x, e.clientY - downCoords.y) < 6) {
      placeCaretAtPoint(e.clientX, e.clientY);
      requestAnimationFrame(() => placeCaretAtPoint(e.clientX, e.clientY));
    }
    downCoords = null;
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

function injectChemicalEquationStyles() {
  document.getElementById('omniboard-chem-equation-styles')?.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-chem-equation-styles';
  style.textContent = `
    .ML__keyboard,
    div.ML__keyboard,
    #mathlive-suggestion-popover {
      z-index: 99995 !important;
    }
    .chem-equation-modal {
      position: fixed;
      left: 50%;
      top: 47%;
      transform: translate(-50%, -50%);
      width: min(830px, 96vw);
      max-height: 88vh;
      background: var(--bg-panel);
      border: 1.5px solid rgba(16, 185, 129, 0.65);
      border-radius: 18px;
      padding: 13px 16px;
      z-index: 9450;
      display: flex;
      flex-direction: column;
      gap: 8px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.75);
      backdrop-filter: blur(16px);
      overflow-y: auto;
    }
    .chem-modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1px solid var(--border-subtle);
      padding-bottom: 7px;
      cursor: grab;
    }
    .chem-modal-title {
      font-size: 14.5px;
      font-weight: 800;
      color: #34d399;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .chem-popup-launch-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
      background: rgba(15, 23, 42, 0.68);
      border: 1px solid var(--border-subtle);
      border-radius: 11px;
      padding: 6px 10px;
    }
    .chem-popup-btn {
      background: rgba(37, 99, 235, 0.25);
      color: #93c5fd;
      border: 1px solid rgba(56, 189, 248, 0.55);
      border-radius: 8px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: all 0.12s ease;
    }
    .chem-popup-btn:hover,
    .chem-popup-btn.active {
      background: #2563eb;
      color: #ffffff;
      border-color: #38bdf8;
    }
    .chem-popup-btn.gold {
      background: rgba(245, 158, 11, 0.22);
      color: #fde047;
      border-color: rgba(251, 191, 36, 0.55);
    }
    .chem-popup-btn.gold:hover {
      background: #d97706;
      color: #ffffff;
    }
    .chem-reaction-builder-grid {
      display: grid;
      grid-template-columns: 1fr 225px 1fr;
      gap: 8px;
      align-items: stretch;
      background: rgba(15, 23, 42, 0.82);
      border: 1.5px solid rgba(56, 189, 248, 0.38);
      border-radius: 13px;
      padding: 8px 10px;
    }
    @media (max-width: 760px) {
      .chem-reaction-builder-grid {
        grid-template-columns: 1fr;
      }
    }
    .chem-side-box {
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: #0b1120;
      border: 1.5px solid rgba(148, 163, 184, 0.3);
      border-radius: 10px;
      padding: 6px 9px;
      cursor: text;
    }
    .chem-side-box.focused {
      border-color: #34d399;
      box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.22);
    }
    .chem-side-header {
      font-size: 9.5px;
      font-weight: 800;
      color: #93c5fd;
      text-transform: uppercase;
      display: flex;
      align-items: center;
      justify-content: space-between;
      pointer-events: none;
    }
    .chem-equation-modal math-field {
      width: 100%;
      color: #f8fafc !important;
      background: transparent !important;
      border: none;
      outline: none;
      cursor: text !important;
      user-select: text !important;
      -webkit-user-select: text !important;
      touch-action: auto !important;
      pointer-events: auto !important;
      --caret-color: #38bdf8;
      --contains-highlight-background-color: rgba(56, 189, 248, 0.14);
      --highlight-background-color: rgba(37, 99, 235, 0.35);
      --selection-background-color: rgba(56, 189, 248, 0.38);
      --selection-color: #ffffff;
    }
    .chem-side-box math-field {
      min-height: 44px;
      font-size: 20px;
    }
    .chem-equation-modal math-field::part(virtual-keyboard-toggle),
    .chem-equation-modal math-field::part(menu-toggle) {
      display: none !important;
    }
    .chem-arrow-condition-stack {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      background: rgba(30, 41, 59, 0.65);
      border: 1px dashed rgba(52, 211, 153, 0.48);
      border-radius: 10px;
      padding: 5px 7px;
    }
    .chem-cond-row {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }
    .chem-cond-mf-wrap {
      width: 100%;
      background: #0b1120;
      border: 1.5px solid rgba(250, 204, 21, 0.45);
      border-radius: 7px;
      padding: 2px 6px;
      cursor: text;
    }
    .chem-cond-mf-wrap.focused {
      border-color: #34d399;
      box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.22);
    }
    .chem-cond-mf-wrap.below {
      border-color: rgba(56, 189, 248, 0.45);
    }
    .chem-cond-mf-wrap math-field {
      font-size: 13.5px;
      min-height: 22px;
      color: #fde047 !important;
    }
    .chem-cond-mf-wrap.below math-field {
      color: #93c5fd !important;
    }
    .chem-box-toggle-label {
      font-size: 9px;
      font-weight: 700;
      color: #cbd5e1;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      cursor: pointer;
    }
    .chem-arrow-select {
      width: 100%;
      background: var(--bg-pill);
      color: #f8fafc;
      border: 1px solid var(--border-subtle);
      border-radius: 6px;
      padding: 3px 5px;
      font-size: 11px;
      font-weight: 800;
      text-align: center;
      cursor: pointer;
      outline: none;
    }
    .chem-live-preview-stage {
      background: rgba(11, 17, 32, 0.96);
      border: 1.5px solid rgba(56, 189, 248, 0.45);
      border-radius: 12px;
      min-height: 68px;
      padding: 6px 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow-x: auto;
    }
    .chem-accordion {
      background: rgba(15, 23, 42, 0.58);
      border: 1px solid var(--border-subtle);
      border-radius: 10px;
      overflow: hidden;
    }
    .chem-accordion summary {
      padding: 6px 11px;
      font-size: 11px;
      font-weight: 800;
      color: #cbd5e1;
      cursor: pointer;
      list-style: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      user-select: none;
    }
    .chem-accordion summary::-webkit-details-marker {
      display: none;
    }
    .chem-accordion[open] summary {
      border-bottom: 1px solid var(--border-subtle);
      color: #38bdf8;
      background: rgba(37, 99, 235, 0.12);
    }
    .chem-accordion-body {
      padding: 8px 11px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .skeletal-builder-wrap {
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: rgba(11, 17, 32, 0.9);
      border: 1px solid rgba(56, 189, 248, 0.35);
      border-radius: 10px;
      padding: 8px 10px;
    }
    .skeletal-toolbar-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
    }
    .skeletal-canvas-stage {
      width: 100%;
      height: 170px;
      background: #070b14;
      border: 1px solid rgba(148, 163, 184, 0.25);
      border-radius: 8px;
      cursor: crosshair;
      display: block;
    }
    .chem-ring-spawn-btn {
      background: rgba(30, 41, 59, 0.95);
      color: #f8fafc;
      border: 1px solid rgba(251, 191, 36, 0.45);
      border-radius: 8px;
      padding: 5px 9px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .chem-ring-spawn-btn:hover {
      background: rgba(245, 158, 11, 0.25);
      border-color: #fde047;
    }
    .chem-ring-spawn-btn.highlight-resonance {
      background: rgba(239, 68, 68, 0.22);
      border-color: #f87171;
      color: #fecaca;
    }
    .chem-el-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 10.5px;
      font-weight: 800;
      background: var(--bg-pill);
      padding: 2px 6px;
      border-radius: 6px;
      border: 1px solid var(--border-subtle);
    }
    .chem-el-badge input[type="color"] {
      width: 15px;
      height: 15px;
      border: none;
      padding: 0;
      background: transparent;
      cursor: pointer;
    }
    .chem-floating-window {
      position: fixed;
      background: rgba(15, 23, 42, 0.97);
      border: 1.5px solid #38bdf8;
      border-radius: 15px;
      padding: 10px 12px;
      z-index: 99990;
      display: flex;
      flex-direction: column;
      gap: 8px;
      box-shadow: 0 22px 55px rgba(0, 0, 0, 0.78);
      backdrop-filter: blur(16px);
    }
    .chem-floating-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-bottom: 6px;
      border-bottom: 1px solid var(--border-subtle);
      cursor: move;
      font-size: 11.5px;
      font-weight: 800;
      color: #38bdf8;
    }
    .chem-kbd-row {
      display: grid;
      grid-template-columns: repeat(10, minmax(38px, 1fr));
      gap: 4px;
    }
    .chem-kbd-key {
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid rgba(148, 163, 184, 0.3);
      border-radius: 7px;
      height: 32px;
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    .chem-kbd-key:hover {
      background: #2563eb;
      border-color: #38bdf8;
      color: #ffffff;
    }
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
      backdrop-filter: blur(8px);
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
    this.activeTargetField = 'reactants';
    this.isSyncing = false;

    this.colorizeElements = true;
    this.showOxidationNumbers = false;
    this.autoContrast = true;
    this.customBaseColor = '#38bdf8';
    this.elementColors = { ...DEFAULT_ELEMENT_COLORS };

    this.skeletalChainLength = 6;
    this.skeletalNodes = [];
    this.skeletalBonds = [];
    this.selectedSkeletalNodeIdx = 0;

    ensureChemPropsRegistered();
    injectChemicalEquationStyles();
    this.injectDockAndTrayButtons();
    this.injectChemModalAndFloatingPopups();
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
      chemBtn.title = 'Organic & General Chemistry Vector Studio';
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
          <span>Chemistry &amp; Skeletal Studio</span>
        </span>
        <span class="omni-more-shortcut">Chem</span>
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
        ✏️ Edit on Board
      </button>
      <button type="button" id="btn-canvas-toggle-ox" class="top-pill-btn" style="height:26px;padding:0 10px;font-size:11px;" title="Show/Hide Upper-Right Oxidation Numbers">
        🔢 Ox. Numbers: OFF
      </button>
      <button type="button" id="btn-canvas-toggle-chem-color" class="top-pill-btn" style="height:26px;padding:0 10px;font-size:11px;" title="Toggle Element Colors">
        🎨 Colors: ON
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
        colorizeElements: active.chemMeta.colorizeElements === false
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
      active.chemMeta && (active.chemMeta.reactants || active.chemMeta.products || active.chemMeta.aboveArrow)
    );
    if (this.floatingOxBtnEl) {
      this.floatingOxBtnEl.classList.toggle('hidden', !isFormula);
      this.floatingOxBtnEl.classList.toggle('active', Boolean(active.chemMeta?.showOxidationNumbers));
      this.floatingOxBtnEl.textContent = active.chemMeta?.showOxidationNumbers
        ? '🔢 Ox. Numbers: ON'
        : '🔢 Ox. Numbers: OFF';
    }
    if (this.floatingColorBtnEl) {
      this.floatingColorBtnEl.classList.toggle('hidden', !isFormula);
      const colOn = active.chemMeta?.colorizeElements !== false;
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
        : nextMeta.customBaseColor || '#38bdf8';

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

  injectChemModalAndFloatingPopups() {
    ['chem-equation-modal', 'chem-symbols-popup', 'chem-floating-keyboard'].forEach((id) => {
      document.getElementById(id)?.remove();
    });

    const arrowOptionsHtml = REACTION_ARROWS.map(
      (a) => `<option value="${a.id}">${a.label}</option>`
    ).join('');

    const substOptionsHtml = SKELETAL_SUBSTITUENTS.map(
      (s) => `<option value="${s.id}">${s.label}</option>`
    ).join('');

    const modal = document.createElement('div');
    modal.id = 'chem-equation-modal';
    modal.className = 'chem-equation-modal hidden';
    modal.setAttribute('role', 'dialog');
    modal.innerHTML = `
      <div class="chem-modal-header" id="chem-main-drag-header">
        <div class="chem-modal-title">
          <span>⚗️</span>
          <span id="chem-modal-heading-text">Organic &amp; General Chemistry Vector Studio</span>
          <span style="font-size:10px;color:var(--text-muted);font-weight:600;">(100% Native Vector • Click any character to edit)</span>
        </div>
        <button id="btn-close-chem-modal" type="button" class="qa-btn qa-btn-dismiss" title="Close (Esc)">✕</button>
      </div>

      <div class="chem-popup-launch-bar">
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;">
          <button type="button" id="btn-open-symbols-popup" class="chem-popup-btn">
            🧩 Symbols &amp; Bonds Popup
          </button>
          <button type="button" id="btn-open-floating-kbd" class="chem-popup-btn">
            ⌨️ Floating Keyboard
          </button>
          <button type="button" id="btn-chem-autobalance" class="chem-popup-btn gold" title="Automatically balance stoichiometric coefficients for Reactants and Products!">
            ⚖️ Auto-Balance Equation
          </button>
        </div>
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;">
          <button id="btn-chem-oxidation-toggle" type="button" class="pressure-pill-btn" style="padding:4px 9px;font-size:11px;" title="Toggle oxidation numbers on the upper-right corner of every element">
            🔢 Oxidation States: OFF
          </button>
          <button id="btn-chem-colorize-toggle" type="button" class="pressure-pill-btn active" style="padding:4px 9px;font-size:11px;">
            🎨 Colorize: ON
          </button>
        </div>
      </div>

      <div class="chem-reaction-builder-grid">
        <div class="chem-side-box focused" id="chem-box-reactants">
          <div class="chem-side-header">
            <span>Reactants / Standalone Formula</span>
            <span style="color:#34d399;">Click Any Character</span>
          </div>
          <math-field id="chem-mf-reactants" letter-shape-style="upright" smart-mode="off" virtual-keyboard-mode="off">N_2(g) + 3H_2(g)</math-field>
        </div>

        <div class="chem-arrow-condition-stack">
          <div class="chem-cond-row">
            <span style="font-size:8.5px;font-weight:800;color:#fde047;">ABOVE ARROW (CATALYST)</span>
            <label class="chem-box-toggle-label"><input type="checkbox" id="chk-chem-box-above" checked /> Box</label>
          </div>
          <div class="chem-cond-mf-wrap" id="chem-box-above">
            <math-field id="chem-mf-above" letter-shape-style="upright" smart-mode="off" virtual-keyboard-mode="off">Fe / Mo</math-field>
          </div>

          <select id="chem-select-arrow" class="chem-arrow-select">
            ${arrowOptionsHtml}
          </select>

          <div class="chem-cond-mf-wrap below" id="chem-box-below">
            <math-field id="chem-mf-below" letter-shape-style="upright" smart-mode="off" virtual-keyboard-mode="off">450^\\circ C, 200 atm</math-field>
          </div>
          <div class="chem-cond-row">
            <span style="font-size:8.5px;font-weight:800;color:#93c5fd;">BELOW ARROW (HEAT / T)</span>
            <label class="chem-box-toggle-label"><input type="checkbox" id="chk-chem-box-below" /> Box</label>
          </div>
        </div>

        <div class="chem-side-box" id="chem-box-products">
          <div class="chem-side-header">
            <span>Products</span>
            <span style="color:#34d399;">Click Any Character</span>
          </div>
          <math-field id="chem-mf-products" letter-shape-style="upright" smart-mode="off" virtual-keyboard-mode="off">2:NH_3(g)</math-field>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:8px;background:rgba(15,23,42,0.55);padding:4px 10px;border-radius:9px;border:1px solid var(--border-subtle);">
        <span style="font-size:10px;font-weight:800;color:#fda4af;white-space:nowrap;">🔥 ΔH / Enthalpy:</span>
        <div class="chem-cond-mf-wrap" id="chem-box-deltah" style="max-width:230px;border-color:rgba(244,63,94,0.45);">
          <math-field id="chem-mf-deltah" letter-shape-style="upright" smart-mode="off" virtual-keyboard-mode="off" style="color:#fda4af !important;">\\Delta H = -92.4 kJ/mol</math-field>
        </div>
        <label class="chem-box-toggle-label"><input type="checkbox" id="chk-chem-box-deltah" checked /> Box ΔH</label>
        <button type="button" id="btn-clear-deltah" class="minimap-btn">Clear ΔH</button>
      </div>

      <div>
        <div class="latex-section-label">
          <span>Live 100% Vector Preview (Shows Oxidation Numbers &amp; Lone Pairs •• in Real Time)</span>
          <span style="color:#34d399;font-size:9.5px;">Native Fabric.js Vector Group</span>
        </div>
        <div class="chem-live-preview-stage">
          <canvas id="chem-vector-preview-canvas" width="760" height="68"></canvas>
        </div>
      </div>

      <details class="chem-accordion" id="chem-skeletal-accordion">
        <summary>
          <span>▸ 〰️ Interactive Skeletal Hydrocarbon Chain Builder (Zigzag Alkanes, Alkenes, Alkynes &amp; Branches)</span>
          <span style="font-size:10px;color:#34d399;">Click to build skeletal structures</span>
        </summary>
        <div class="chem-accordion-body">
          <div class="skeletal-builder-wrap">
            <div class="skeletal-toolbar-row">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:10.5px;font-weight:800;color:#93c5fd;">Chain Carbons:</span>
                <input id="input-skeletal-length" type="range" min="2" max="12" value="6" class="stroke-slider" style="width:90px;" />
                <span id="label-skeletal-length" class="stroke-px-readout">C₆ (Hexane)</span>
                <button type="button" class="minimap-btn" data-skel-ring="3">△ Cyclo-C₃</button>
                <button type="button" class="minimap-btn" data-skel-ring="4">□ Cyclo-C₄</button>
                <button type="button" class="minimap-btn" data-skel-ring="5">⬠ Cyclo-C₅</button>
                <button type="button" class="minimap-btn" data-skel-ring="6">⬡ Cyclo-C₆</button>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:10px;color:var(--text-secondary);">Vertex Group:</span>
                <select id="select-skeletal-group" class="chem-arrow-select" style="width:auto;padding:2px 6px;">
                  <option value="cycle">🔄 Cycle Group on Click</option>
                  ${substOptionsHtml}
                </select>
                <button type="button" id="btn-skeletal-add-carbon" class="minimap-btn">+ Add Carbon</button>
              </div>
            </div>
            <div style="font-size:10px;color:#cbd5e1;">
              💡 <b>Click any Bond line</b> to cycle <b>Single (—) → Double (=) → Triple (≡)</b> • <b>Click any Carbon dot</b> to attach/cycle <b>—CH₃, =O, —OH, —COOH, —NH₂, —Cl, —Br</b> • <b>Click empty space</b> to sprout a new carbon bond!
            </div>
            <canvas id="skeletal-preview-canvas" width="730" height="170" class="skeletal-canvas-stage"></canvas>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span id="skeletal-formula-readout" style="font-family:var(--font-mono);font-size:11px;color:#fde047;font-weight:700;">Skeletal Structure Ready</span>
              <button type="button" id="btn-insert-skeletal-board" class="top-pill-btn top-pill-blue">
                〰️ Insert Vector Skeletal Structure on Board
              </button>
            </div>
          </div>
        </div>
      </details>

      <details class="chem-accordion">
        <summary>
          <span>▸ ⬡ Premade Aromatic Rings, Benzene Resonance (π Electron Jumps) &amp; Stamps</span>
          <span style="font-size:10px;color:var(--text-muted);">Click to expand</span>
        </summary>
        <div class="chem-accordion-body">
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <button type="button" class="chem-ring-spawn-btn highlight-resonance" data-spawn-organic="benzene-resonance">
              ⚡ Benzene Resonance (π Electron Jumps ↷)
            </button>
            <button type="button" class="chem-ring-spawn-btn" data-spawn-organic="kekule-benzene">
              ⬡ Kekulé Benzene
            </button>
            <button type="button" class="chem-ring-spawn-btn" data-spawn-organic="kekule-labeled">
              ⬡ Explicit C₆H₆ Ring
            </button>
            <button type="button" class="chem-ring-spawn-btn" data-spawn-organic="delocalized-benzene">
              ◎ Delocalized Benzene
            </button>
            <button type="button" class="chem-ring-spawn-btn" data-spawn-organic="phenol">
              ⬡—ÖH Phenol
            </button>
            <button type="button" class="chem-ring-spawn-btn" data-spawn-organic="electron-push-arrow">
              ↷ Curved Electron-Jump Arrow
            </button>
            <button type="button" class="chem-ring-spawn-btn" data-spawn-organic="lone-pair-badge">
              •• Lone Pair Stamp
            </button>
          </div>
        </div>
      </details>

      <details class="chem-accordion">
        <summary>
          <span>▸ ⚡ Quick Catalysts (↑ Above), Heat/Temp (↓ Below), ΔH &amp; Reaction Presets</span>
          <span style="font-size:10px;color:var(--text-muted);">Click to expand</span>
        </summary>
        <div class="chem-accordion-body">
          <div class="latex-section-label"><span>Above-Arrow Catalysts &amp; Reagents</span></div>
          <div id="chem-catalyst-chips" class="latex-presets-wrap"></div>
          <div class="latex-section-label"><span>Below-Arrow Heat, Temperature &amp; Pressure</span></div>
          <div id="chem-below-chips" class="latex-presets-wrap"></div>
          <div class="latex-section-label"><span>Enthalpy (ΔH) Presets</span></div>
          <div id="chem-deltah-chips" class="latex-presets-wrap"></div>
          <div class="latex-section-label"><span>Complete Reaction Presets (Including Unbalanced Equations to Test Auto-Balance)</span></div>
          <div id="chem-presets-row" class="latex-presets-wrap"></div>
        </div>
      </details>

      <details class="chem-accordion">
        <summary>
          <span>▸ 🎨 Customize Element Colors (C, H, O, N, S, P, Halogens, Metals)</span>
          <span style="font-size:10px;color:var(--text-muted);">Click to expand</span>
        </summary>
        <div class="chem-accordion-body">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              <label class="chem-el-badge"><span>C</span><input type="color" data-el-color="C" value="${DEFAULT_ELEMENT_COLORS.C}" /></label>
              <label class="chem-el-badge"><span>H</span><input type="color" data-el-color="H" value="${DEFAULT_ELEMENT_COLORS.H}" /></label>
              <label class="chem-el-badge"><span>O</span><input type="color" data-el-color="O" value="${DEFAULT_ELEMENT_COLORS.O}" /></label>
              <label class="chem-el-badge"><span>N</span><input type="color" data-el-color="N" value="${DEFAULT_ELEMENT_COLORS.N}" /></label>
              <label class="chem-el-badge"><span>S</span><input type="color" data-el-color="S" value="${DEFAULT_ELEMENT_COLORS.S}" /></label>
              <label class="chem-el-badge"><span>P</span><input type="color" data-el-color="P" value="${DEFAULT_ELEMENT_COLORS.P}" /></label>
              <label class="chem-el-badge"><span>Hal</span><input type="color" data-el-color="HALOGEN" value="${DEFAULT_ELEMENT_COLORS.HALOGEN}" /></label>
              <label class="chem-el-badge"><span>Metal</span><input type="color" data-el-color="METAL" value="${DEFAULT_ELEMENT_COLORS.METAL}" /></label>
            </div>
            <button id="btn-chem-reset-el-colors" type="button" class="minimap-btn">Reset Colors</button>
          </div>
        </div>
      </details>

      <div class="latex-footer-row">
        <div class="latex-controls-left">
          <div class="options-slider-wrap">
            <span class="options-slider-title">Scale</span>
            <input id="input-chem-font-size" type="range" min="18" max="60" value="26" class="stroke-slider" style="width:76px;" />
            <span id="label-chem-font-size" class="stroke-px-readout">26px</span>
          </div>
          <button id="btn-chem-autocontrast" type="button" class="pressure-pill-btn active" style="padding:4px 8px;font-size:10.5px;">
            ⚡ Auto-Contrast
          </button>
          <input id="input-chem-base-color" type="color" value="#38bdf8" class="top-inline-color-input" />
        </div>
        <div class="latex-actions-right">
          <button type="button" class="top-pill-btn" data-insert-part="reactants" title="Insert ONLY Reactants as a Vector Object">
            + Reactants Only
          </button>
          <button type="button" class="top-pill-btn" data-insert-part="arrow" title="Insert ONLY Reaction Arrow &amp; Conditions as a Vector Object">
            + Arrow Only
          </button>
          <button type="button" class="top-pill-btn" data-insert-part="products" title="Insert ONLY Products as a Vector Object">
            + Products Only
          </button>
          <button type="button" class="top-pill-btn" data-insert-part="separate" title="Insert Reactants, Arrow, and Products as 3 separate movable vector objects!">
            🧩 Separate Parts
          </button>
          <button id="btn-commit-chem-board" type="button" class="top-pill-btn top-pill-blue">
            ⚗️ Insert Full Equation
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const symbolsPopup = document.createElement('div');
    symbolsPopup.id = 'chem-symbols-popup';
    symbolsPopup.className = 'chem-floating-window hidden';
    Object.assign(symbolsPopup.style, {
      right: '24px',
      top: '76px',
      width: 'min(420px, 92vw)'
    });
    symbolsPopup.innerHTML = `
      <div class="chem-floating-header" id="chem-symbols-drag-handle">
        <span>🧩 Insert Lone Pairs (••), Curly Arrows (↷) &amp; Structural Bonds</span>
        <button type="button" id="btn-close-symbols-popup" class="qa-btn qa-btn-dismiss">✕</button>
      </div>
      <div id="chem-structural-grid" class="latex-symbol-grid" style="grid-template-columns:repeat(3, 1fr);gap:6px;"></div>
    `;
    document.body.appendChild(symbolsPopup);

    const floatingKbd = document.createElement('div');
    floatingKbd.id = 'chem-floating-keyboard';
    floatingKbd.className = 'chem-floating-window hidden';
    Object.assign(floatingKbd.style, {
      left: '50%',
      bottom: '18px',
      transform: 'translateX(-50%)',
      width: 'min(580px, 96vw)'
    });
    floatingKbd.innerHTML = `
      <div class="chem-floating-header" id="chem-kbd-drag-handle">
        <span>⌨️ Freely Floating Chemistry &amp; Formula Keyboard (Drag anywhere)</span>
        <button type="button" id="btn-close-floating-kbd" class="qa-btn qa-btn-dismiss">✕</button>
      </div>
      <div id="chem-floating-kbd-rows" style="display:flex;flex-direction:column;gap:5px;"></div>
    `;
    document.body.appendChild(floatingKbd);

    this.modalEl = modal;
    this.symbolsPopupEl = symbolsPopup;
    this.floatingKbdEl = floatingKbd;

    makeWindowDraggable(modal, document.getElementById('chem-main-drag-header'));
    makeWindowDraggable(symbolsPopup, document.getElementById('chem-symbols-drag-handle'));
    makeWindowDraggable(floatingKbd, document.getElementById('chem-kbd-drag-handle'));

    this.headingTextEl = document.getElementById('chem-modal-heading-text');
    this.reactantsMf = document.getElementById('chem-mf-reactants');
    this.productsMf = document.getElementById('chem-mf-products');
    this.aboveMf = document.getElementById('chem-mf-above');
    this.belowMf = document.getElementById('chem-mf-below');
    this.deltaHMf = document.getElementById('chem-mf-deltah');

    this.reactantsBox = document.getElementById('chem-box-reactants');
    this.productsBox = document.getElementById('chem-box-products');
    this.aboveBox = document.getElementById('chem-box-above');
    this.belowBox = document.getElementById('chem-box-below');
    this.deltaHBox = document.getElementById('chem-box-deltah');

    this.chkBoxAbove = document.getElementById('chk-chem-box-above');
    this.chkBoxBelow = document.getElementById('chk-chem-box-below');
    this.chkBoxDeltaH = document.getElementById('chk-chem-box-deltah');
    this.arrowSelectEl = document.getElementById('chem-select-arrow');
    this.sizeSliderEl = document.getElementById('input-chem-font-size');
    this.sizeLabelEl = document.getElementById('label-chem-font-size');
    this.oxidationToggleBtn = document.getElementById('btn-chem-oxidation-toggle');
    this.colorizeToggleBtn = document.getElementById('btn-chem-colorize-toggle');
    this.autoContrastBtn = document.getElementById('btn-chem-autocontrast');
    this.baseColorInput = document.getElementById('input-chem-base-color');
    this.commitBtnEl = document.getElementById('btn-commit-chem-board');

    this.previewCanvasEl = document.getElementById('chem-vector-preview-canvas');
    this.skeletalCanvasEl = document.getElementById('skeletal-preview-canvas');
    this.skeletalCtx = this.skeletalCanvasEl?.getContext('2d');

    this.populateChipsAndPopups();
    this.bindModalEvents();
    this.bindSkeletalBuilderEvents();
  }

  generateZigzagSkeletalChain(numCarbons = 6) {
    const n = Math.max(2, Math.min(12, Number(numCarbons) || 6));
    this.skeletalChainLength = n;
    this.skeletalNodes = [];
    this.skeletalBonds = [];

    const bondLen = 48;
    const angleRad = Math.PI / 6;
    const dx = Math.cos(angleRad) * bondLen;
    const dy = Math.sin(angleRad) * bondLen;

    const totalWidth = (n - 1) * dx;
    const startX = Math.round((730 - totalWidth) / 2);
    const centerY = 90;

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
    const cx = 365;
    const cy = 88;
    const r = 50;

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

    const bondLen = 46;
    const newX = Math.max(36, Math.min(694, Math.round(baseNode.x + Math.cos(bestAngle) * bondLen)));
    const newY = Math.max(26, Math.min(148, Math.round(baseNode.y + Math.sin(bestAngle) * bondLen)));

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
        const bondLen = 46;
        const newX = Math.max(30, Math.min(700, Math.round(baseNode.x + Math.cos(snappedAngle) * bondLen)));
        const newY = Math.max(24, Math.min(148, Math.round(baseNode.y + Math.sin(snappedAngle) * bondLen)));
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
    ctx.clearRect(0, 0, 730, 170);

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
        const branchEndY = n.y + dirY * 26;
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
        ctx.fillStyle = n.group.includes('O') ? '#ef4444' : n.group.includes('N') ? '#818cf8' : '#22c55e';
        ctx.font = '800 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, n.x, branchEndY + dirY * 10);
      }
    });

    const readout = document.getElementById('skeletal-formula-readout');
    if (readout) {
      const dblCount = this.skeletalBonds.filter((b) => b.order === 2).length;
      const trpCount = this.skeletalBonds.filter((b) => b.order === 3).length;
      readout.textContent = `Carbons: C${this.skeletalNodes.length} • Double Bonds: ${dblCount} • Triple Bonds: ${trpCount}`;
    }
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
          strokeWidth: 2.8,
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
              strokeWidth: 2.6,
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
              strokeWidth: 2.6,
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
            strokeWidth: 2.6,
            strokeLineCap: 'round'
          })
        );
      }

      const labelText =
        n.group === '=O' ? 'O' : n.group === 'Me' ? 'CH₃' : n.group === 'Et' ? 'C₂H₅' : n.group;
      const labelColor = n.group.includes('O')
        ? this.elementColors.O || '#ef4444'
        : n.group.includes('N')
        ? this.elementColors.N || '#818cf8'
        : this.elementColors.C || '#38bdf8';

      items.push(
        new fabric.Text(labelText, {
          left: x,
          top: branchEndY + dirY * 12,
          fontFamily: 'Inter, sans-serif',
          fontSize: 15,
          fontWeight: '800',
          fill: labelColor,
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
      this.onToast('〰️ Inserted 100% Vector Skeletal Hydrocarbon Structure!');
    }
  }

  openSkeletalEditorForObject(skelObj) {
    if (!skelObj || !skelObj.chemMeta?.skeletalNodes) return;
    this.editingChemTarget = skelObj;
    this.skeletalNodes = JSON.parse(JSON.stringify(skelObj.chemMeta.skeletalNodes));
    this.skeletalBonds = JSON.parse(JSON.stringify(skelObj.chemMeta.skeletalBonds || []));
    this.selectedSkeletalNodeIdx = 0;

    this.modalEl.classList.remove('hidden');
    const acc = document.getElementById('chem-skeletal-accordion');
    if (acc) acc.open = true;
    this.renderSkeletalPreviewCanvas();
  }

  getActiveMathField() {
    if (this.activeTargetField === 'products') return this.productsMf;
    if (this.activeTargetField === 'above') return this.aboveMf;
    if (this.activeTargetField === 'below') return this.belowMf;
    if (this.activeTargetField === 'deltah') return this.deltaHMf;
    return this.reactantsMf;
  }

  populateChipsAndPopups() {
    const catWrap = document.getElementById('chem-catalyst-chips');
    if (catWrap) {
      CATALYST_ABOVE_CHIPS.forEach((c) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'eq-preset-chip';
        chip.textContent = `↑ ${c.label}`;
        chip.addEventListener('click', () => {
          this.setMathFieldValue(this.aboveMf, c.value);
          this.updateLivePreview();
        });
        catWrap.appendChild(chip);
      });
    }

    const belowWrap = document.getElementById('chem-below-chips');
    if (belowWrap) {
      CONDITION_BELOW_CHIPS.forEach((c) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'eq-preset-chip';
        chip.style.borderColor = 'rgba(56, 189, 248, 0.4)';
        chip.textContent = `↓ ${c.label}`;
        chip.addEventListener('click', () => {
          this.setMathFieldValue(this.belowMf, c.value);
          this.updateLivePreview();
        });
        belowWrap.appendChild(chip);
      });
    }

    const dhWrap = document.getElementById('chem-deltah-chips');
    if (dhWrap) {
      DELTA_H_CHIPS.forEach((c) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'eq-preset-chip';
        chip.style.borderColor = 'rgba(244, 63, 94, 0.4)';
        chip.textContent = c.label;
        chip.addEventListener('click', () => {
          this.setMathFieldValue(this.deltaHMf, c.value);
          this.updateLivePreview();
        });
        dhWrap.appendChild(chip);
      });
    }

    const presetsRow = document.getElementById('chem-presets-row');
    if (presetsRow) {
      CHEM_REACTION_PRESETS.forEach((p) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'eq-preset-chip';
        chip.textContent = p.label;
        chip.addEventListener('click', () => {
          this.loadPresetIntoBuilder(p);
        });
        presetsRow.appendChild(chip);
      });
    }

    const structGrid = document.getElementById('chem-structural-grid');
    if (structGrid) {
      LONE_PAIR_AND_STRUCTURAL_TOOLS.forEach((tool) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'latex-sym-btn';
        btn.style.fontSize = '10.5px';
        btn.textContent = tool.label;
        btn.title = tool.title;
        btn.addEventListener('mousedown', (e) => e.preventDefault());
        btn.addEventListener('click', () => {
          this.insertSnippetIntoActiveField(tool.insert);
        });
        structGrid.appendChild(btn);
      });
    }

    const kbdRowsEl = document.getElementById('chem-floating-kbd-rows');
    if (kbdRowsEl) {
      FLOATING_KEYBOARD_ROWS.forEach((row) => {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'chem-kbd-row';
        row.forEach((keyDef) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'chem-kbd-key';
          btn.textContent = keyDef.label;
          btn.addEventListener('mousedown', (e) => e.preventDefault());
          btn.addEventListener('click', () => {
            const targetMf = this.getActiveMathField();
            if (keyDef.cmd && targetMf && typeof targetMf.executeCommand === 'function') {
              targetMf.focus();
              targetMf.executeCommand(keyDef.cmd);
              this.updateLivePreview();
            } else if (keyDef.insert || keyDef.fallback) {
              this.insertSnippetIntoActiveField(keyDef.insert || keyDef.fallback);
            }
          });
          rowDiv.appendChild(btn);
        });
        kbdRowsEl.appendChild(rowDiv);
      });
    }
  }

  insertSnippetIntoActiveField(snippet) {
    const targetMf = this.getActiveMathField();
    if (targetMf && typeof targetMf.executeCommand === 'function') {
      targetMf.focus();
      targetMf.executeCommand(['insert', snippet]);
    } else if (targetMf) {
      const current = this.getMathFieldValue(targetMf);
      this.setMathFieldValue(targetMf, `${current}${snippet}`);
    }
    this.updateLivePreview();
  }

  loadPresetIntoBuilder(preset) {
    this.setMathFieldValue(this.reactantsMf, preset.reactants);
    this.setMathFieldValue(this.productsMf, preset.products);
    if (this.arrowSelectEl) {
      this.arrowSelectEl.value = preset.arrowType || 'forward';
    }
    this.setMathFieldValue(this.aboveMf, preset.aboveArrow || '');
    this.setMathFieldValue(this.belowMf, preset.belowArrow || '');
    this.setMathFieldValue(this.deltaHMf, preset.deltaH || '');
    this.updateLivePreview();
  }

  setMathFieldValue(mfEl, val) {
    if (!mfEl) return;
    const cleanVal = cleanMathLiveLatex(val || '');
    try {
      mfEl.value = cleanVal;
    } catch (_) {
      mfEl.textContent = cleanVal;
    }
  }

  getMathFieldValue(mfEl) {
    if (!mfEl) return '';
    const v = mfEl.value !== undefined ? mfEl.value : mfEl.textContent;
    return cleanMathLiveLatex(typeof v === 'string' ? v : '');
  }

  buildCurrentChemMeta(partMode = 'full') {
    return {
      insertPartMode: partMode,
      reactants: this.getMathFieldValue(this.reactantsMf),
      products: this.getMathFieldValue(this.productsMf),
      arrowType: this.arrowSelectEl?.value || 'forward',
      aboveArrow: this.getMathFieldValue(this.aboveMf),
      belowArrow: this.getMathFieldValue(this.belowMf),
      deltaH: this.getMathFieldValue(this.deltaHMf),
      boxAbove: this.chkBoxAbove?.checked !== false,
      boxBelow: Boolean(this.chkBoxBelow?.checked),
      boxDeltaH: this.chkBoxDeltaH?.checked !== false,
      fontSize: Number(this.sizeSliderEl?.value) || 26,
      colorizeElements: this.colorizeElements,
      showOxidationNumbers: this.showOxidationNumbers,
      elementColors: { ...this.elementColors },
      autoContrast: this.autoContrast,
      customBaseColor: this.customBaseColor
    };
  }

  /**
   * Renders the live 100% vector preview directly inside `#chem-vector-preview-canvas`
   */
  updateLivePreview() {
    if (!this.previewCanvasEl || !window.fabric) return;
    const ctx = this.previewCanvasEl.getContext('2d');
    if (!ctx) return;

    const w = this.previewCanvasEl.width;
    const h = this.previewCanvasEl.height;
    ctx.clearRect(0, 0, w, h);

    try {
      const meta = this.buildCurrentChemMeta('full');
      meta.fontSize = 21;
      const previewGroup = buildNativeVectorChemicalGroup(meta, '#f8fafc');
      if (!previewGroup) return;

      const scale = Math.min(1, (w - 32) / Math.max(1, previewGroup.width || 1), (h - 10) / Math.max(1, previewGroup.height || 1));
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(scale, scale);
      previewGroup.render(ctx);
      ctx.restore();
    } catch (err) {
      console.warn('[OmniBoard Chem Preview]:', err);
    }
  }

  handleAutoBalanceButtonClick() {
    const rStr = this.getMathFieldValue(this.reactantsMf);
    const pStr = this.getMathFieldValue(this.productsMf);
    const result = autoBalanceChemicalReaction(rStr, pStr);
    if (!result) {
      if (this.onToast) {
        this.onToast('⚠️ Could not auto-balance — verify the same elements appear on both sides');
      }
      return;
    }
    this.setMathFieldValue(this.reactantsMf, result.balancedReactants);
    this.setMathFieldValue(this.productsMf, result.balancedProducts);
    this.updateLivePreview();
    if (this.onToast) {
      this.onToast(`⚖️ Auto-Balanced: ${result.balancedReactants} ⟶ ${result.balancedProducts}`);
    }
  }

  /**
   * Spawns a 100% Native Fabric.js Vector Group for `'full'`, `'reactants'`, `'arrow'`, or `'products'`
   * synchronously in < 1ms!
   */
  spawnVectorChemPartOnBoard(partMode, worldCenterX, worldCenterY, targetToReplace = null) {
    const state = store.getState();
    const baseColor = this.autoContrast
      ? resolveAutoContrastColor(state.theme, state.customBgColor)
      : this.customBaseColor || '#38bdf8';

    const chemMeta = this.buildCurrentChemMeta(partMode);
    const groupObj = buildNativeVectorChemicalGroup(chemMeta, baseColor);
    if (!groupObj) {
      if (this.onToast) this.onToast('⚠️ Please enter a formula first');
      return null;
    }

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
        left: Math.round(worldCenterX - (groupObj.width || 160) / 2),
        top: Math.round(worldCenterY - (groupObj.height || 50) / 2)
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
          ? '⚗️ Updated 100% Vector Chemical Equation on Board'
          : '⚗️ Inserted 100% Vector Chemistry — Select anytime to Edit or Toggle Oxidation Numbers!'
      );
    }
  }

  commitSeparatePartsToBoard() {
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const centerWorldX = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom);
    const centerWorldY = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom);

    this.editingChemTarget = null;
    const rObj = this.spawnVectorChemPartOnBoard('reactants', centerWorldX - 220, centerWorldY, null);
    const aObj = this.spawnVectorChemPartOnBoard('arrow', centerWorldX, centerWorldY, null);
    const pObj = this.spawnVectorChemPartOnBoard('products', centerWorldX + 220, centerWorldY, null);

    if (rObj && aObj && pObj) {
      const rW = (rObj.width || 120) * (rObj.scaleX || 1);
      const aW = (aObj.width || 110) * (aObj.scaleX || 1);
      const pW = (pObj.width || 120) * (pObj.scaleX || 1);
      const gap = 28;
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
    let toastMsg = '';

    if (kind === 'kekule-benzene') {
      const items = this.buildKekuleBenzenePrimitives(0, 0, 62, strokeColor, [0, 2, 4], false);
      groupObj = new fabric.Group(items, { left: cx - 70, top: cy - 70, objectCaching: false });
      toastMsg = '⬡ Spawned Vector Kekulé Benzene Ring (C₆H₆)';
    } else if (kind === 'kekule-labeled') {
      const items = this.buildKekuleBenzenePrimitives(0, 0, 64, strokeColor, [0, 2, 4], true);
      groupObj = new fabric.Group(items, { left: cx - 105, top: cy - 105, objectCaching: false });
      toastMsg = '⬡ Spawned Explicit C₆H₆ Benzene Ring with Colorized Carbons & Hydrogens';
    } else if (kind === 'delocalized-benzene') {
      const items = this.buildDelocalizedBenzenePrimitives(0, 0, 62, strokeColor);
      groupObj = new fabric.Group(items, { left: cx - 70, top: cy - 70, objectCaching: false });
      toastMsg = '◎ Spawned Delocalized Aromatic Benzene Ring (Resonance Hybrid)';
    } else if (kind === 'phenol') {
      const items = this.buildKekuleBenzenePrimitives(0, 0, 58, strokeColor, [0, 2, 4], false);
      items.push(
        new fabric.Path('M 0 -58 L 0 -92', {
          fill: 'transparent',
          stroke: strokeColor,
          strokeWidth: 2.6,
          strokeLineCap: 'round'
        }),
        new fabric.Text('OH', {
          left: 0,
          top: -108,
          fontFamily: 'Inter, sans-serif',
          fontSize: 18,
          fontWeight: '800',
          fill: this.elementColors.O || '#ef4444',
          originX: 'center',
          originY: 'center'
        }),
        new fabric.Circle({ left: -18, top: -112, radius: 2.8, fill: '#f59e0b', originX: 'center', originY: 'center' }),
        new fabric.Circle({ left: -18, top: -103, radius: 2.8, fill: '#f59e0b', originX: 'center', originY: 'center' }),
        new fabric.Circle({ left: -5, top: -124, radius: 2.8, fill: '#f59e0b', originX: 'center', originY: 'center' }),
        new fabric.Circle({ left: 4, top: -124, radius: 2.8, fill: '#f59e0b', originX: 'center', originY: 'center' })
      );
      groupObj = new fabric.Group(items, { left: cx - 70, top: cy - 95, objectCaching: false });
      toastMsg = '⬡ Spawned Phenol (C₆H₅OH) with Oxygen Lone Pair Double-Dots (••)';
    } else if (kind === 'benzene-resonance') {
      groupObj = this.buildFullBenzeneResonanceShowcaseGroup(cx, cy, strokeColor);
      toastMsg =
        '⚡ Spawned Benzene Resonance Hybrid — Shows the 3 curved π-electron jumping arrows across carbons!';
    } else if (kind === 'electron-push-arrow') {
      groupObj = this.buildCurvedElectronJumpArrowGroup(cx, cy);
      toastMsg = '↷ Spawned Curved Delocalized Electron-Jump Arrow!';
    } else if (kind === 'lone-pair-badge') {
      groupObj = this.buildLonePairDoubleDotsBadgeGroup(cx, cy);
      toastMsg = '•• Spawned Lone Pair Double-Dots Badge!';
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
    if (this.onToast) this.onToast(toastMsg);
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

  buildKekuleBenzenePrimitives(ox, oy, radius = 60, strokeColor = '#1e293b', doubleBondSides = [0, 2, 4], showExplicitCH = false) {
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
        strokeWidth: 2.6,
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
          strokeWidth: 2.6,
          strokeLineCap: 'round'
        })
      );
    });

    if (showExplicitCH) {
      const hVerts = this.getHexagonVertices(ox, oy, radius + 30);
      for (let i = 0; i < 6; i += 1) {
        const cv = verts[i];
        const hv = hVerts[i];
        const bondStart = { x: ox + Math.cos(cv.angle) * (radius + 9), y: oy + Math.sin(cv.angle) * (radius + 9) };
        const bondEnd = { x: ox + Math.cos(cv.angle) * (radius + 20), y: oy + Math.sin(cv.angle) * (radius + 20) };
        items.push(
          new fabric.Path(`M ${bondStart.x.toFixed(1)} ${bondStart.y.toFixed(1)} L ${bondEnd.x.toFixed(1)} ${bondEnd.y.toFixed(1)}`, {
            fill: 'transparent',
            stroke: strokeColor,
            strokeWidth: 2
          }),
          new fabric.Circle({ left: cv.x, top: cv.y, radius: 9, fill: '#0f172a', originX: 'center', originY: 'center' }),
          new fabric.Text('C', {
            left: cv.x,
            top: cv.y,
            fontFamily: 'Inter, sans-serif',
            fontSize: 13,
            fontWeight: '800',
            fill: this.elementColors.C || '#38bdf8',
            originX: 'center',
            originY: 'center'
          }),
          new fabric.Text('H', {
            left: hv.x,
            top: hv.y,
            fontFamily: 'Inter, sans-serif',
            fontSize: 13,
            fontWeight: '800',
            fill: this.elementColors.H || '#10b981',
            originX: 'center',
            originY: 'center'
          })
        );
      }
    }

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
        strokeWidth: 2.6,
        strokeLineJoin: 'round'
      }),
      new fabric.Circle({
        left: ox,
        top: oy,
        radius: radius * 0.56,
        fill: 'transparent',
        stroke: '#f59e0b',
        strokeWidth: 2.4,
        strokeDashArray: [6, 4],
        originX: 'center',
        originY: 'center'
      })
    ];
  }

  buildFullBenzeneResonanceShowcaseGroup(centerWorldX, centerWorldY, strokeColor) {
    const { fabric } = window;
    const items = [];
    const r = 56;
    const leftOx = -210;
    const leftOy = 0;

    items.push(...this.buildKekuleBenzenePrimitives(leftOx, leftOy, r, strokeColor, [0, 2, 4], false));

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
          strokeWidth: 2.2,
          strokeLineCap: 'round'
        })
      );

      const tipAngle = Math.atan2(ey - cy, ex - cx);
      const headLen = 9;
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
      new fabric.Path('M -132 0 L -78 0 M -123 -6 L -133 0 L -123 6 M -87 -6 L -77 0 L -87 6', {
        fill: 'transparent',
        stroke: '#38bdf8',
        strokeWidth: 2.5,
        strokeLineCap: 'round',
        strokeLineJoin: 'round'
      }),
      ...this.buildKekuleBenzenePrimitives(0, 0, r, strokeColor, [1, 3, 5], false),
      new fabric.Path('M 84 -7 L 118 -7 M 84 0 L 118 0 M 84 7 L 118 7', {
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: 2.4,
        strokeLineCap: 'round'
      }),
      ...this.buildDelocalizedBenzenePrimitives(205, 0, r, strokeColor),
      new fabric.Text('Kekulé I (π Electron Jump ↷)', {
        left: -210,
        top: 76,
        fontFamily: 'Inter, sans-serif',
        fontSize: 12,
        fontWeight: '700',
        fill: '#ef4444',
        originX: 'center',
        originY: 'center'
      }),
      new fabric.Text('Kekulé II', {
        left: 0,
        top: 76,
        fontFamily: 'Inter, sans-serif',
        fontSize: 12,
        fontWeight: '700',
        fill: strokeColor,
        originX: 'center',
        originY: 'center'
      }),
      new fabric.Text('Delocalized Resonance Hybrid', {
        left: 205,
        top: 76,
        fontFamily: 'Inter, sans-serif',
        fontSize: 12,
        fontWeight: '700',
        fill: '#f59e0b',
        originX: 'center',
        originY: 'center'
      })
    );

    return new fabric.Group(items, {
      left: centerWorldX - 285,
      top: centerWorldY - 75,
      objectCaching: false
    });
  }

  buildCurvedElectronJumpArrowGroup(cx, cy) {
    const { fabric } = window;
    return new fabric.Group(
      [
        new fabric.Path('M -38 16 Q 0 -28 38 14', {
          fill: 'transparent',
          stroke: '#ef4444',
          strokeWidth: 3,
          strokeLineCap: 'round'
        }),
        new fabric.Path('M 25 11 L 40 16 L 34 1 Z', {
          fill: '#ef4444',
          stroke: '#ef4444',
          strokeWidth: 1
        })
      ],
      { left: cx - 40, top: cy - 20, objectCaching: false }
    );
  }

  buildLonePairDoubleDotsBadgeGroup(cx, cy) {
    const { fabric } = window;
    return new fabric.Group(
      [
        new fabric.Ellipse({
          left: 0,
          top: 0,
          rx: 18,
          ry: 10,
          fill: 'rgba(245, 158, 11, 0.16)',
          stroke: 'rgba(245, 158, 11, 0.7)',
          strokeWidth: 1.5,
          originX: 'center',
          originY: 'center'
        }),
        new fabric.Circle({ left: -6.5, top: 0, radius: 3.8, fill: '#f59e0b', originX: 'center', originY: 'center' }),
        new fabric.Circle({ left: 6.5, top: 0, radius: 3.8, fill: '#f59e0b', originX: 'center', originY: 'center' })
      ],
      { left: cx - 18, top: cy - 10, objectCaching: false }
    );
  }

  bindModalEvents() {
    document.getElementById('btn-close-chem-modal')?.addEventListener('click', () => this.closeChemModal());

    const symBtn = document.getElementById('btn-open-symbols-popup');
    symBtn?.addEventListener('click', () => {
      const isHidden = this.symbolsPopupEl.classList.toggle('hidden');
      symBtn.classList.toggle('active', !isHidden);
    });
    document.getElementById('btn-close-symbols-popup')?.addEventListener('click', () => {
      this.symbolsPopupEl.classList.add('hidden');
      symBtn?.classList.remove('active');
    });

    const kbdBtn = document.getElementById('btn-open-floating-kbd');
    kbdBtn?.addEventListener('click', () => {
      const isHidden = this.floatingKbdEl.classList.toggle('hidden');
      kbdBtn.classList.toggle('active', !isHidden);
    });
    document.getElementById('btn-close-floating-kbd')?.addEventListener('click', () => {
      this.floatingKbdEl.classList.add('hidden');
      kbdBtn?.classList.remove('active');
    });

    document.getElementById('btn-chem-autobalance')?.addEventListener('click', () => {
      this.handleAutoBalanceButtonClick();
    });

    this.oxidationToggleBtn?.addEventListener('click', () => {
      this.showOxidationNumbers = !this.showOxidationNumbers;
      this.oxidationToggleBtn.classList.toggle('active', this.showOxidationNumbers);
      this.oxidationToggleBtn.textContent = this.showOxidationNumbers
        ? '🔢 Oxidation States: ON'
        : '🔢 Oxidation States: OFF';
      this.updateLivePreview();
    });

    this.modalEl.querySelectorAll('[data-spawn-organic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.spawnOrganicVectorStructure(btn.getAttribute('data-spawn-organic'));
      });
    });

    const setFocusTarget = (targetName) => {
      this.activeTargetField = targetName;
      this.reactantsBox?.classList.toggle('focused', targetName === 'reactants');
      this.productsBox?.classList.toggle('focused', targetName === 'products');
      this.aboveBox?.classList.toggle('focused', targetName === 'above');
      this.belowBox?.classList.toggle('focused', targetName === 'below');
      this.deltaHBox?.classList.toggle('focused', targetName === 'deltah');
    };

    bindPrecisionClickToCaret(this.reactantsMf, () => setFocusTarget('reactants'));
    bindPrecisionClickToCaret(this.productsMf, () => setFocusTarget('products'));
    bindPrecisionClickToCaret(this.aboveMf, () => setFocusTarget('above'));
    bindPrecisionClickToCaret(this.belowMf, () => setFocusTarget('below'));
    bindPrecisionClickToCaret(this.deltaHMf, () => setFocusTarget('deltah'));

    const bindBoxPaddingClick = (boxEl, mfEl, targetName) => {
      boxEl?.addEventListener('pointerdown', (e) => {
        if (!mfEl || e.target === mfEl || mfEl.contains(e.target)) return;
        setFocusTarget(targetName);
        mfEl.focus({ preventScroll: true });
        if (typeof mfEl.setCaretPoint === 'function') {
          try {
            mfEl.setCaretPoint(e.clientX, e.clientY);
          } catch (_) {}
        }
      });
    };
    bindBoxPaddingClick(this.reactantsBox, this.reactantsMf, 'reactants');
    bindBoxPaddingClick(this.productsBox, this.productsMf, 'products');
    bindBoxPaddingClick(this.aboveBox, this.aboveMf, 'above');
    bindBoxPaddingClick(this.belowBox, this.belowMf, 'below');
    bindBoxPaddingClick(this.deltaHBox, this.deltaHMf, 'deltah');

    const onVisualChange = () => this.updateLivePreview();

    this.reactantsMf?.addEventListener('input', onVisualChange);
    this.productsMf?.addEventListener('input', onVisualChange);
    this.aboveMf?.addEventListener('input', onVisualChange);
    this.belowMf?.addEventListener('input', onVisualChange);
    this.deltaHMf?.addEventListener('input', onVisualChange);
    this.chkBoxAbove?.addEventListener('change', onVisualChange);
    this.chkBoxBelow?.addEventListener('change', onVisualChange);
    this.chkBoxDeltaH?.addEventListener('change', onVisualChange);
    this.arrowSelectEl?.addEventListener('change', onVisualChange);

    document.getElementById('btn-clear-deltah')?.addEventListener('click', () => {
      this.setMathFieldValue(this.deltaHMf, '');
      onVisualChange();
    });

    this.colorizeToggleBtn?.addEventListener('click', () => {
      this.colorizeElements = !this.colorizeElements;
      this.colorizeToggleBtn.classList.toggle('active', this.colorizeElements);
      this.colorizeToggleBtn.textContent = this.colorizeElements
        ? '🎨 Colorize: ON'
        : '🎨 Colorize: OFF';
      this.updateLivePreview();
    });

    document.getElementById('btn-chem-reset-el-colors')?.addEventListener('click', () => {
      this.elementColors = { ...DEFAULT_ELEMENT_COLORS };
      this.modalEl.querySelectorAll('[data-el-color]').forEach((inp) => {
        const key = inp.getAttribute('data-el-color');
        if (this.elementColors[key]) inp.value = this.elementColors[key];
      });
      this.updateLivePreview();
    });

    this.modalEl.querySelectorAll('[data-el-color]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const key = e.target.getAttribute('data-el-color');
        this.elementColors[key] = e.target.value;
        this.colorizeElements = true;
        this.colorizeToggleBtn.classList.add('active');
        this.colorizeToggleBtn.textContent = '🎨 Colorize: ON';
        this.updateLivePreview();
      });
    });

    this.sizeSliderEl?.addEventListener('input', (e) => {
      if (this.sizeLabelEl) this.sizeLabelEl.textContent = `${e.target.value}px`;
    });

    this.autoContrastBtn?.addEventListener('click', () => {
      this.autoContrast = !this.autoContrast;
      this.autoContrastBtn.classList.toggle('active', this.autoContrast);
      this.updateLivePreview();
    });

    this.baseColorInput?.addEventListener('input', (e) => {
      this.customBaseColor = e.target.value;
      this.autoContrast = false;
      this.autoContrastBtn.classList.remove('active');
      this.updateLivePreview();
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

  openChemModal(existingChemObj = null) {
    if (!this.modalEl) return;
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.editingChemTarget = existingChemObj || null;

    if (
      existingChemObj &&
      existingChemObj.chemMeta &&
      (existingChemObj.chemMeta.reactants || existingChemObj.chemMeta.products || existingChemObj.chemMeta.aboveArrow)
    ) {
      const meta = existingChemObj.chemMeta;
      this.setMathFieldValue(this.reactantsMf, meta.reactants || '');
      this.setMathFieldValue(this.productsMf, meta.products || '');
      if (this.arrowSelectEl) {
        this.arrowSelectEl.value = meta.arrowType || 'forward';
      }
      this.setMathFieldValue(this.aboveMf, meta.aboveArrow || '');
      this.setMathFieldValue(this.belowMf, meta.belowArrow || '');
      this.setMathFieldValue(this.deltaHMf, meta.deltaH || '');
      if (this.chkBoxAbove) this.chkBoxAbove.checked = meta.boxAbove !== false;
      if (this.chkBoxBelow) this.chkBoxBelow.checked = Boolean(meta.boxBelow);
      if (this.chkBoxDeltaH) this.chkBoxDeltaH.checked = meta.boxDeltaH !== false;

      this.showOxidationNumbers = Boolean(meta.showOxidationNumbers);
      if (this.oxidationToggleBtn) {
        this.oxidationToggleBtn.classList.toggle('active', this.showOxidationNumbers);
        this.oxidationToggleBtn.textContent = this.showOxidationNumbers
          ? '🔢 Oxidation States: ON'
          : '🔢 Oxidation States: OFF';
      }

      this.colorizeElements = meta.colorizeElements !== false;
      if (meta.elementColors) {
        this.elementColors = { ...DEFAULT_ELEMENT_COLORS, ...meta.elementColors };
      }
      this.autoContrast = existingChemObj.autoContrast !== false;
      if (meta.customBaseColor && this.baseColorInput) {
        this.customBaseColor = meta.customBaseColor;
        this.baseColorInput.value = meta.customBaseColor;
      }
      const fSize = Number(meta.fontSize) || 26;
      if (this.sizeSliderEl) this.sizeSliderEl.value = String(fSize);
      if (this.sizeLabelEl) this.sizeLabelEl.textContent = `${fSize}px`;

      if (this.headingTextEl) {
        this.headingTextEl.textContent = 'Edit Vector Chemical Equation in Place';
      }
      if (this.commitBtnEl) {
        this.commitBtnEl.textContent = '✓ Update Vector Equation';
      }
    } else {
      this.editingChemTarget = null;
      if (this.headingTextEl) {
        this.headingTextEl.textContent = 'Organic & General Chemistry Vector Studio';
      }
      if (this.commitBtnEl) {
        this.commitBtnEl.textContent = '⚗️ Insert Full Equation';
      }
    }

    this.modalEl.classList.remove('hidden');
    this.updateLivePreview();
    this.renderSkeletalPreviewCanvas();
  }

  closeChemModal() {
    if (!this.modalEl) return;
    this.modalEl.classList.add('hidden');
    this.symbolsPopupEl?.classList.add('hidden');
    this.floatingKbdEl?.classList.add('hidden');
    document.getElementById('btn-open-symbols-popup')?.classList.remove('active');
    document.getElementById('btn-open-floating-kbd')?.classList.remove('active');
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