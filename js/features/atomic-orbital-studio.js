/**
 * OmniBoard PWA — Interactive Atomic & Orbital Dissection Studio
 * (`js/features/atomic-orbital-studio.js`)
 *
 * Combines All 4 Sections in 1 Self-Contained ES6 Module:
 *  - Section 1: 118-Element Quantum Data Engine, Exact Aufbau/Madelung + d/f Exception Solver & Hund's Rule Spin Boxes
 *  - Section 2: Interactive 3D-Projected Rutherford Planetary Engine & Quantized Bohr Shell Engine (K, L, M, N, O, P, Q)
 *  - Section 3: Lightweight Quantum Mechanical Wavefunction Cloud & Hybridized Orbital Engine (sp, sp², sp³, sp³d, sp³d²)
 *  - Section 4: Interactive Shell/Sub-Shell/Lobe Dissection Matrix, Periodic Table Hook & OmniBoard Canvas Stamper
 *
 * Allowed imports: ../core/state.js, ../core/history.js, ../canvas/custom-objects.js
 */

import { store } from '../core/state.js';
import { historyManager } from '../core/history.js';
import { loadScriptsSequential, getViewportCenterWorld } from '../core/utils.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';

const ATOM_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(90 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(150 12 12)"/></svg>`;

export const SHELL_LETTERS = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];

/* ============================================================================
 * SECTION 1: 118-ELEMENT QUANTUM DATA & AUFBAU / HUND'S RULE ENGINE
 * ============================================================================ */

export const ELEMENTS_118_DATA = [
  [1, 'H', 'Hydrogen', 1.008, 'Nonmetal', '#38bdf8'],
  [2, 'He', 'Helium', 4.0026, 'Noble Gas', '#c084fc'],
  [3, 'Li', 'Lithium', 6.94, 'Alkali Metal', '#f43f5e'],
  [4, 'Be', 'Beryllium', 9.0122, 'Alkaline Earth', '#fb923c'],
  [5, 'B', 'Boron', 10.81, 'Metalloid', '#fbbf24'],
  [6, 'C', 'Carbon', 12.011, 'Nonmetal', '#38bdf8'],
  [7, 'N', 'Nitrogen', 14.007, 'Nonmetal', '#818cf8'],
  [8, 'O', 'Oxygen', 15.999, 'Nonmetal', '#f87171'],
  [9, 'F', 'Fluorine', 18.998, 'Halogen', '#4ade80'],
  [10, 'Ne', 'Neon', 20.18, 'Noble Gas', '#c084fc'],
  [11, 'Na', 'Sodium', 22.99, 'Alkali Metal', '#f43f5e'],
  [12, 'Mg', 'Magnesium', 24.305, 'Alkaline Earth', '#fb923c'],
  [13, 'Al', 'Aluminium', 26.982, 'Post-Transition', '#94a3b8'],
  [14, 'Si', 'Silicon', 28.085, 'Metalloid', '#fbbf24'],
  [15, 'P', 'Phosphorus', 30.974, 'Nonmetal', '#fb923c'],
  [16, 'S', 'Sulfur', 32.06, 'Nonmetal', '#facc15'],
  [17, 'Cl', 'Chlorine', 35.45, 'Halogen', '#4ade80'],
  [18, 'Ar', 'Argon', 39.948, 'Noble Gas', '#c084fc'],
  [19, 'K', 'Potassium', 39.098, 'Alkali Metal', '#f43f5e'],
  [20, 'Ca', 'Calcium', 40.078, 'Alkaline Earth', '#fb923c'],
  [21, 'Sc', 'Scandium', 44.956, 'Transition Metal', '#60a5fa'],
  [22, 'Ti', 'Titanium', 47.867, 'Transition Metal', '#60a5fa'],
  [23, 'V', 'Vanadium', 50.942, 'Transition Metal', '#60a5fa'],
  [24, 'Cr', 'Chromium', 51.996, 'Transition Metal', '#60a5fa'],
  [25, 'Mn', 'Manganese', 54.938, 'Transition Metal', '#60a5fa'],
  [26, 'Fe', 'Iron', 55.845, 'Transition Metal', '#f59e0b'],
  [27, 'Co', 'Cobalt', 58.933, 'Transition Metal', '#60a5fa'],
  [28, 'Ni', 'Nickel', 58.693, 'Transition Metal', '#60a5fa'],
  [29, 'Cu', 'Copper', 63.546, 'Transition Metal', '#fb923c'],
  [30, 'Zn', 'Zinc', 65.38, 'Transition Metal', '#60a5fa'],
  [31, 'Ga', 'Gallium', 69.723, 'Post-Transition', '#94a3b8'],
  [32, 'Ge', 'Germanium', 72.63, 'Metalloid', '#fbbf24'],
  [33, 'As', 'Arsenic', 74.922, 'Metalloid', '#fbbf24'],
  [34, 'Se', 'Selenium', 78.971, 'Nonmetal', '#facc15'],
  [35, 'Br', 'Bromine', 79.904, 'Halogen', '#fb7185'],
  [36, 'Kr', 'Krypton', 83.798, 'Noble Gas', '#c084fc'],
  [37, 'Rb', 'Rubidium', 85.468, 'Alkali Metal', '#f43f5e'],
  [38, 'Sr', 'Strontium', 87.62, 'Alkaline Earth', '#fb923c'],
  [39, 'Y', 'Yttrium', 88.906, 'Transition Metal', '#60a5fa'],
  [40, 'Zr', 'Zirconium', 91.224, 'Transition Metal', '#60a5fa'],
  [41, 'Nb', 'Niobium', 92.906, 'Transition Metal', '#60a5fa'],
  [42, 'Mo', 'Molybdenum', 95.95, 'Transition Metal', '#60a5fa'],
  [43, 'Tc', 'Technetium', 98, 'Transition Metal', '#60a5fa'],
  [44, 'Ru', 'Ruthenium', 101.07, 'Transition Metal', '#60a5fa'],
  [45, 'Rh', 'Rhodium', 102.91, 'Transition Metal', '#60a5fa'],
  [46, 'Pd', 'Palladium', 106.42, 'Transition Metal', '#60a5fa'],
  [47, 'Ag', 'Silver', 107.87, 'Transition Metal', '#e2e8f0'],
  [48, 'Cd', 'Cadmium', 112.41, 'Transition Metal', '#60a5fa'],
  [49, 'In', 'Indium', 114.82, 'Post-Transition', '#94a3b8'],
  [50, 'Sn', 'Tin', 118.71, 'Post-Transition', '#94a3b8'],
  [51, 'Sb', 'Antimony', 121.76, 'Metalloid', '#fbbf24'],
  [52, 'Te', 'Tellurium', 127.6, 'Metalloid', '#fbbf24'],
  [53, 'I', 'Iodine', 126.9, 'Halogen', '#c084fc'],
  [54, 'Xe', 'Xenon', 131.29, 'Noble Gas', '#c084fc'],
  [55, 'Cs', 'Cesium', 132.91, 'Alkali Metal', '#f43f5e'],
  [56, 'Ba', 'Barium', 137.33, 'Alkaline Earth', '#fb923c'],
  [57, 'La', 'Lanthanum', 138.91, 'Lanthanide', '#34d399'],
  [58, 'Ce', 'Cerium', 140.12, 'Lanthanide', '#34d399'],
  [59, 'Pr', 'Praseodymium', 140.91, 'Lanthanide', '#34d399'],
  [60, 'Nd', 'Neodymium', 144.24, 'Lanthanide', '#34d399'],
  [61, 'Pm', 'Promethium', 145, 'Lanthanide', '#34d399'],
  [62, 'Sm', 'Samarium', 150.36, 'Lanthanide', '#34d399'],
  [63, 'Eu', 'Europium', 151.96, 'Lanthanide', '#34d399'],
  [64, 'Gd', 'Gadolinium', 157.25, 'Lanthanide', '#34d399'],
  [65, 'Tb', 'Terbium', 158.93, 'Lanthanide', '#34d399'],
  [66, 'Dy', 'Dysprosium', 162.5, 'Lanthanide', '#34d399'],
  [67, 'Ho', 'Holmium', 164.93, 'Lanthanide', '#34d399'],
  [68, 'Er', 'Erbium', 167.26, 'Lanthanide', '#34d399'],
  [69, 'Tm', 'Thulium', 168.93, 'Lanthanide', '#34d399'],
  [70, 'Yb', 'Ytterbium', 173.05, 'Lanthanide', '#34d399'],
  [71, 'Lu', 'Lutetium', 174.97, 'Lanthanide', '#34d399'],
  [72, 'Hf', 'Hafnium', 178.49, 'Transition Metal', '#60a5fa'],
  [73, 'Ta', 'Tantalum', 180.95, 'Transition Metal', '#60a5fa'],
  [74, 'W', 'Tungsten', 183.84, 'Transition Metal', '#60a5fa'],
  [75, 'Re', 'Rhenium', 186.21, 'Transition Metal', '#60a5fa'],
  [76, 'Os', 'Osmium', 190.23, 'Transition Metal', '#60a5fa'],
  [77, 'Ir', 'Iridium', 192.22, 'Transition Metal', '#60a5fa'],
  [78, 'Pt', 'Platinum', 195.08, 'Transition Metal', '#e2e8f0'],
  [79, 'Au', 'Gold', 196.97, 'Transition Metal', '#facc15'],
  [80, 'Hg', 'Mercury', 200.59, 'Transition Metal', '#94a3b8'],
  [81, 'Tl', 'Thallium', 204.38, 'Post-Transition', '#94a3b8'],
  [82, 'Pb', 'Lead', 207.2, 'Post-Transition', '#94a3b8'],
  [83, 'Bi', 'Bismuth', 208.98, 'Post-Transition', '#94a3b8'],
  [84, 'Po', 'Polonium', 209, 'Post-Transition', '#94a3b8'],
  [85, 'At', 'Astatine', 210, 'Halogen', '#4ade80'],
  [86, 'Rn', 'Radon', 222, 'Noble Gas', '#c084fc'],
  [87, 'Fr', 'Francium', 223, 'Alkali Metal', '#f43f5e'],
  [88, 'Ra', 'Radium', 226, 'Alkaline Earth', '#fb923c'],
  [89, 'Ac', 'Actinium', 227, 'Actinide', '#f472b6'],
  [90, 'Th', 'Thorium', 232.04, 'Actinide', '#f472b6'],
  [91, 'Pa', 'Protactinium', 231.04, 'Actinide', '#f472b6'],
  [92, 'U', 'Uranium', 238.03, 'Actinide', '#f472b6'],
  [93, 'Np', 'Neptunium', 237, 'Actinide', '#f472b6'],
  [94, 'Pu', 'Plutonium', 244, 'Actinide', '#f472b6'],
  [95, 'Am', 'Americium', 243, 'Actinide', '#f472b6'],
  [96, 'Cm', 'Curium', 247, 'Actinide', '#f472b6'],
  [97, 'Bk', 'Berkelium', 247, 'Actinide', '#f472b6'],
  [98, 'Cf', 'Californium', 251, 'Actinide', '#f472b6'],
  [99, 'Es', 'Einsteinium', 252, 'Actinide', '#f472b6'],
  [100, 'Fm', 'Fermium', 257, 'Actinide', '#f472b6'],
  [101, 'Md', 'Mendelevium', 258, 'Actinide', '#f472b6'],
  [102, 'No', 'Nobelium', 259, 'Actinide', '#f472b6'],
  [103, 'Lr', 'Lawrencium', 266, 'Actinide', '#f472b6'],
  [104, 'Rf', 'Rutherfordium', 267, 'Transition Metal', '#60a5fa'],
  [105, 'Db', 'Dubnium', 268, 'Transition Metal', '#60a5fa'],
  [106, 'Sg', 'Seaborgium', 269, 'Transition Metal', '#60a5fa'],
  [107, 'Bh', 'Bohrium', 270, 'Transition Metal', '#60a5fa'],
  [108, 'Hs', 'Hassium', 277, 'Transition Metal', '#60a5fa'],
  [109, 'Mt', 'Meitnerium', 278, 'Transition Metal', '#60a5fa'],
  [110, 'Ds', 'Darmstadtium', 281, 'Transition Metal', '#60a5fa'],
  [111, 'Rg', 'Roentgenium', 282, 'Transition Metal', '#60a5fa'],
  [112, 'Cn', 'Copernicium', 285, 'Transition Metal', '#60a5fa'],
  [113, 'Nh', 'Nihonium', 286, 'Post-Transition', '#94a3b8'],
  [114, 'Fl', 'Flerovium', 289, 'Post-Transition', '#94a3b8'],
  [115, 'Mc', 'Moscovium', 290, 'Post-Transition', '#94a3b8'],
  [116, 'Lv', 'Livermorium', 293, 'Post-Transition', '#94a3b8'],
  [117, 'Ts', 'Tennessine', 294, 'Halogen', '#4ade80'],
  [118, 'Og', 'Oganesson', 294, 'Noble Gas', '#c084fc']
];

const MADELUNG_ORBITAL_ORDER = [
  { n: 1, l: 0, label: '1s', cap: 2 },
  { n: 2, l: 0, label: '2s', cap: 2 },
  { n: 2, l: 1, label: '2p', cap: 6 },
  { n: 3, l: 0, label: '3s', cap: 2 },
  { n: 3, l: 1, label: '3p', cap: 6 },
  { n: 4, l: 0, label: '4s', cap: 2 },
  { n: 3, l: 2, label: '3d', cap: 10 },
  { n: 4, l: 1, label: '4p', cap: 6 },
  { n: 5, l: 0, label: '5s', cap: 2 },
  { n: 4, l: 2, label: '4d', cap: 10 },
  { n: 5, l: 1, label: '5p', cap: 6 },
  { n: 6, l: 0, label: '6s', cap: 2 },
  { n: 4, l: 3, label: '4f', cap: 14 },
  { n: 5, l: 2, label: '5d', cap: 10 },
  { n: 6, l: 1, label: '6p', cap: 6 },
  { n: 7, l: 0, label: '7s', cap: 2 },
  { n: 5, l: 3, label: '5f', cap: 14 },
  { n: 6, l: 2, label: '6d', cap: 10 },
  { n: 7, l: 1, label: '7p', cap: 6 }
];

const AUFBAU_EXCEPTIONS = {
  24: { '4s': 1, '3d': 5 },
  29: { '4s': 1, '3d': 10 },
  41: { '5s': 1, '4d': 4 },
  42: { '5s': 1, '4d': 5 },
  44: { '5s': 1, '4d': 7 },
  45: { '5s': 1, '4d': 8 },
  46: { '5s': 0, '4d': 10 },
  47: { '5s': 1, '4d': 10 },
  57: { '4f': 0, '5d': 1 },
  58: { '4f': 1, '5d': 1 },
  64: { '4f': 7, '5d': 1 },
  78: { '6s': 1, '5d': 9 },
  79: { '6s': 1, '5d': 10 },
  89: { '5f': 0, '6d': 1 },
  90: { '5f': 0, '6d': 2 },
  91: { '5f': 2, '6d': 1 },
  92: { '5f': 3, '6d': 1 },
  93: { '5f': 4, '6d': 1 },
  96: { '5f': 7, '6d': 1 },
  103: { '6d': 0, '7p': 1 }
};

const SUPERSCRIPT_DIGITS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
function toSuperscript(num) {
  return String(num)
    .split('')
    .map((ch) => SUPERSCRIPT_DIGITS[Number(ch)] || ch)
    .join('');
}

function ensureAtomicPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('atomicStudioMeta')) {
    CUSTOM_FABRIC_PROPS.push('atomicStudioMeta');
  }
}

export function computeElementQuantumProfile(symbolOrZ) {
  let row = null;
  if (typeof symbolOrZ === 'number') {
    row = ELEMENTS_118_DATA.find((r) => r[0] === symbolOrZ);
  } else {
    const cleanSym = String(symbolOrZ || 'C').trim().toLowerCase();
    row = ELEMENTS_118_DATA.find(
      (r) => r[1].toLowerCase() === cleanSym || r[2].toLowerCase() === cleanSym
    );
  }
  if (!row) row = ELEMENTS_118_DATA[5]; // Default: Carbon (Z=6)

  const [Z, symbol, name, mass, category, color] = row;
  const neutrons = Math.max(0, Math.round(mass) - Z);

  let remaining = Z;
  const occMap = {};
  MADELUNG_ORBITAL_ORDER.forEach((orb) => {
    if (remaining <= 0) {
      occMap[orb.label] = 0;
      return;
    }
    const fill = Math.min(remaining, orb.cap);
    occMap[orb.label] = fill;
    remaining -= fill;
  });

  if (AUFBAU_EXCEPTIONS[Z]) {
    Object.entries(AUFBAU_EXCEPTIONS[Z]).forEach(([lbl, count]) => {
      occMap[lbl] = count;
    });
  }

  const subshells = MADELUNG_ORBITAL_ORDER.map((orb) => {
    const count = occMap[orb.label] || 0;
    const numBoxes = 2 * orb.l + 1;
    const boxes = Array.from({ length: numBoxes }, (_, idx) => {
      let up = false;
      let down = false;
      if (count > idx) up = true;
      if (count > numBoxes + idx) down = true;
      return {
        ml: idx - orb.l,
        up,
        down,
        electrons: (up ? 1 : 0) + (down ? 1 : 0)
      };
    });

    return {
      ...orb,
      electrons: count,
      boxes,
      notation: `${orb.label}${toSuperscript(count)}`
    };
  }).filter((s) => s.electrons > 0);

  const sortedByShell = [...subshells].sort((a, b) => (a.n !== b.n ? a.n - b.n : a.l - b.l));

  const shells = [];
  for (let n = 1; n <= 7; n += 1) {
    const inShell = sortedByShell.filter((s) => s.n === n);
    const totalElectrons = inShell.reduce((sum, s) => sum + s.electrons, 0);
    if (totalElectrons > 0) {
      shells.push({
        n,
        letter: SHELL_LETTERS[n - 1],
        maxCapacity: 2 * n * n,
        electrons: totalElectrons,
        subshells: inShell
      });
    }
  }

  const maxN = shells.length > 0 ? shells[shells.length - 1].n : 1;
  const valenceElectrons = shells.find((s) => s.n === maxN)?.electrons || 1;
  const unpairedElectrons = subshells.reduce(
    (sum, s) => sum + s.boxes.filter((b) => b.up && !b.down).length,
    0
  );

  return {
    Z,
    symbol,
    name,
    mass,
    protons: Z,
    neutrons,
    electrons: Z,
    category,
    color,
    subshells: sortedByShell,
    aufbauSubshells: subshells,
    configString: sortedByShell.map((s) => s.notation).join(' '),
    shells,
    maxN,
    valenceElectrons,
    unpairedElectrons
  };
}

/* ============================================================================
 * SECTIONS 2 & 3: TRUE 3D WEBGL (THREE.JS) ATOMIC & QUANTUM ORBITAL ENGINE
 * ============================================================================ */

const THREE_CDN_BASE = 'https://cdn.jsdelivr.net/npm/three@0.128.0';
const THREE_CORE_URL = `${THREE_CDN_BASE}/build/three.min.js`;
const THREE_ORBIT_URL = `${THREE_CDN_BASE}/examples/js/controls/OrbitControls.js`;

const INV_SQRT2 = 1 / Math.SQRT2;
const INV_SQRT3 = 1 / Math.sqrt(3);

// 3D Unit Direction Vectors (Three.js Y-up convention: X=Right, Y=Up, Z=Front)
export const ORBITAL_GEOMETRIES = {
  px: {
    label: 'pₓ',
    colorPos: '#38bdf8',
    colorNeg: '#f43f5e',
    lobes: [
      { dir: [1, 0, 0], sign: '+' },
      { dir: [-1, 0, 0], sign: '−' }
    ]
  },
  py: {
    label: 'pᵧ',
    colorPos: '#34d399',
    colorNeg: '#fb923c',
    lobes: [
      { dir: [0, 1, 0], sign: '+' },
      { dir: [0, -1, 0], sign: '−' }
    ]
  },
  pz: {
    label: 'p₂',
    colorPos: '#a855f7',
    colorNeg: '#facc15',
    lobes: [
      { dir: [0, 0, 1], sign: '+' },
      { dir: [0, 0, -1], sign: '−' }
    ]
  },
  dxy: {
    label: 'dₓᵧ',
    colorPos: '#ec4899',
    colorNeg: '#38bdf8',
    lobes: [
      { dir: [INV_SQRT2, INV_SQRT2, 0], sign: '+' },
      { dir: [-INV_SQRT2, -INV_SQRT2, 0], sign: '+' },
      { dir: [-INV_SQRT2, INV_SQRT2, 0], sign: '−' },
      { dir: [INV_SQRT2, -INV_SQRT2, 0], sign: '−' }
    ]
  },
  dxz: {
    label: 'dₓ₂',
    colorPos: '#f59e0b',
    colorNeg: '#60a5fa',
    lobes: [
      { dir: [INV_SQRT2, 0, INV_SQRT2], sign: '+' },
      { dir: [-INV_SQRT2, 0, -INV_SQRT2], sign: '+' },
      { dir: [-INV_SQRT2, 0, INV_SQRT2], sign: '−' },
      { dir: [INV_SQRT2, 0, -INV_SQRT2], sign: '−' }
    ]
  },
  dyz: {
    label: 'dᵧ₂',
    colorPos: '#10b981',
    colorNeg: '#f43f5e',
    lobes: [
      { dir: [0, INV_SQRT2, INV_SQRT2], sign: '+' },
      { dir: [0, -INV_SQRT2, -INV_SQRT2], sign: '+' },
      { dir: [0, -INV_SQRT2, INV_SQRT2], sign: '−' },
      { dir: [0, INV_SQRT2, -INV_SQRT2], sign: '−' }
    ]
  },
  'dx2-y2': {
    label: 'dₓ²₋ᵧ²',
    colorPos: '#8b5cf6',
    colorNeg: '#34d399',
    lobes: [
      { dir: [1, 0, 0], sign: '+' },
      { dir: [-1, 0, 0], sign: '+' },
      { dir: [0, 1, 0], sign: '−' },
      { dir: [0, -1, 0], sign: '−' }
    ]
  },
  dz2: {
    label: 'd₂²',
    colorPos: '#f59e0b',
    colorNeg: '#38bdf8',
    hasTorusRing: true,
    lobes: [
      { dir: [0, 1, 0], sign: '+' },
      { dir: [0, -1, 0], sign: '+' }
    ]
  }
};

export const HYBRID_ORBITAL_GEOMETRIES = {
  sp: {
    title: 'sp Hybridization (Linear • 180°)',
    geometry: 'Linear (180°)',
    color: '#f59e0b',
    lobes: [
      { id: 'sp-1', label: 'sp (1)', dir: [1, 0, 0] },
      { id: 'sp-2', label: 'sp (2)', dir: [-1, 0, 0] }
    ],
    unhybridizedP: ['py', 'pz']
  },
  sp2: {
    title: 'sp² Hybridization (Trigonal Planar • 120°)',
    geometry: 'Trigonal Planar (120°)',
    color: '#10b981',
    lobes: [
      { id: 'sp2-1', label: 'sp² (1)', dir: [1, 0, 0] },
      { id: 'sp2-2', label: 'sp² (2)', dir: [-0.5, 0, Math.sqrt(3) / 2] },
      { id: 'sp2-3', label: 'sp² (3)', dir: [-0.5, 0, -Math.sqrt(3) / 2] }
    ],
    unhybridizedP: ['py']
  },
  sp3: {
    title: 'sp³ Hybridization (Tetrahedral • 109.5°)',
    geometry: 'Tetrahedral (109.5°)',
    color: '#38bdf8',
    lobes: [
      { id: 'sp3-1', label: 'sp³ (1)', dir: [INV_SQRT3, INV_SQRT3, INV_SQRT3] },
      { id: 'sp3-2', label: 'sp³ (2)', dir: [INV_SQRT3, -INV_SQRT3, -INV_SQRT3] },
      { id: 'sp3-3', label: 'sp³ (3)', dir: [-INV_SQRT3, INV_SQRT3, -INV_SQRT3] },
      { id: 'sp3-4', label: 'sp³ (4)', dir: [-INV_SQRT3, -INV_SQRT3, INV_SQRT3] }
    ],
    unhybridizedP: []
  },
  sp3d: {
    title: 'sp³d Hybridization (Trigonal Bipyramidal • 90° / 120°)',
    geometry: 'Trigonal Bipyramidal',
    color: '#a855f7',
    lobes: [
      { id: 'sp3d-1', label: 'Eq 1', dir: [1, 0, 0] },
      { id: 'sp3d-2', label: 'Eq 2', dir: [-0.5, 0, Math.sqrt(3) / 2] },
      { id: 'sp3d-3', label: 'Eq 3', dir: [-0.5, 0, -Math.sqrt(3) / 2] },
      { id: 'sp3d-4', label: 'Ax +Y', dir: [0, 1, 0] },
      { id: 'sp3d-5', label: 'Ax −Y', dir: [0, -1, 0] }
    ],
    unhybridizedP: []
  },
  sp3d2: {
    title: 'sp³d² Hybridization (Octahedral • 90°)',
    geometry: 'Octahedral (90°)',
    color: '#ec4899',
    lobes: [
      { id: 'sp3d2-1', label: '+X', dir: [1, 0, 0] },
      { id: 'sp3d2-2', label: '−X', dir: [-1, 0, 0] },
      { id: 'sp3d2-3', label: '+Y', dir: [0, 1, 0] },
      { id: 'sp3d2-4', label: '−Y', dir: [0, -1, 0] },
      { id: 'sp3d2-5', label: '+Z', dir: [0, 0, 1] },
      { id: 'sp3d2-6', label: '−Z', dir: [0, 0, -1] }
    ],
    unhybridizedP: []
  }
};

function make3DTextSprite(text, colorHex = '#f8fafc', scaleVal = 0.55) {
  const { THREE } = window;
  const canvas = document.createElement('canvas');
  const chars = Math.max(4, String(text).length);
  canvas.width = Math.max(140, Math.min(512, chars * 26));
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  ctx.font = '800 32px "JetBrains Mono", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(9, 13, 22, 0.92)';
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  ctx.fillStyle = colorHex;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scaleVal * (canvas.width / canvas.height), scaleVal, 1);
  return sprite;
}

export class AtomicWebGL3DEngine {
  constructor(studio, canvasEl, telemetryEl = null) {
    this.studio = studio;
    this.canvasEl = canvasEl;
    this.telemetryEl = telemetryEl;

    this.ready = false;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.rootGroup = null;
    this.axesGroup = null;

    this.animatedElectrons = []; // [{ mesh, arrow, radius, speed, initAngle, tiltQuat }]
    this.cloudPointSystems = []; // [THREE.Points]
    this.activePhoton = null;
    this.photonMesh = null;
  }

  async init() {
    if (this.ready) return true;
    if (this.studio.app?.model3DViewer?.ensureThreeJSLoaded) {
      await this.studio.app.model3DViewer.ensureThreeJSLoaded();
    } else if (!window.THREE || !window.THREE.OrbitControls) {
      await loadScriptsSequential([THREE_CORE_URL, THREE_ORBIT_URL]);
    }

    const { THREE } = window;
    const w = this.canvasEl.clientWidth || this.canvasEl.width || 580;
    const h = this.canvasEl.clientHeight || this.canvasEl.height || 430;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
    this.camera.position.set(6.2, 4.6, 8.4);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvasEl,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);

    this.controls = new THREE.OrbitControls(this.camera, this.canvasEl);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.canvasEl.style.touchAction = 'none';

    // 3-Point Studio Lighting for 3D volumetric shading
    const hemi = new THREE.HemisphereLight(0xffffff, 0x1e293b, 0.95);
    hemi.position.set(0, 15, 0);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(8, 12, 10);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-8, -6, -8);
    this.scene.add(hemi, keyLight, rimLight);

    this.axesGroup = this.build3DAxesGroup(4.6);
    this.scene.add(this.axesGroup);

    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this.ready = true;
    this.rebuildScene();
    return true;
  }

  resetCamera() {
    if (!this.camera || !this.controls) return;
    this.controls.target.set(0, 0, 0);
    this.camera.position.set(6.2, 4.6, 8.4);
    this.controls.update();
  }

  triggerPhotonTransition(isEmission = false) {
    if (!window.THREE || !this.rootGroup) return;
    const { THREE } = window;
    if (this.photonMesh) {
      this.rootGroup.remove(this.photonMesh);
    }
    const color = isEmission ? 0xc084fc : 0xfacc15;
    const grp = new THREE.Group();
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 16),
      new THREE.MeshBasicMaterial({ color })
    );
    const spr = make3DTextSprite(
      isEmission ? 'hν (−ΔE Emit)' : 'hν (+ΔE Absorb)',
      isEmission ? '#e9d5ff' : '#fef08a',
      0.48
    );
    spr.position.set(0, 0.45, 0);
    grp.add(orb, spr);
    this.rootGroup.add(grp);
    this.photonMesh = grp;
    this.activePhoton = {
      startTime: performance.now() / 1000,
      isEmission
    };
  }

  build3DAxesGroup(len = 4.6) {
    const { THREE } = window;
    const g = new THREE.Group();
    const axes = [
      { label: '+X', dir: new THREE.Vector3(1, 0, 0), hex: 0xef4444, css: '#f87171' },
      { label: '+Y', dir: new THREE.Vector3(0, 1, 0), hex: 0x22c55e, css: '#4ade80' },
      { label: '+Z', dir: new THREE.Vector3(0, 0, 1), hex: 0x3b82f6, css: '#60a5fa' }
    ];
    axes.forEach((a) => {
      const lineGeom = new THREE.BufferGeometry().setFromPoints([
        a.dir.clone().multiplyScalar(-len * 0.8),
        a.dir.clone().multiplyScalar(len)
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: a.hex,
        transparent: true,
        opacity: 0.45
      });
      g.add(new THREE.Line(lineGeom, lineMat));
      const lbl = make3DTextSprite(a.label, a.css, 0.42);
      lbl.position.copy(a.dir.clone().multiplyScalar(len + 0.35));
      g.add(lbl);
    });
    return g;
  }

  build3DNucleusGroup(profile, nuclearScale = 1.0) {
    const { THREE } = window;
    const group = new THREE.Group();
    const Z = profile.protons;
    const N = profile.neutrons;
    const total = Math.min(90, Math.max(1, Z + N));
    const pRatio = Z / Math.max(1, Z + N);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    const pGeom = new THREE.SphereGeometry(0.16 * nuclearScale, 14, 14);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.25,
      metalness: 0.15,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.25
    });
    const nMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.35,
      metalness: 0.2
    });

    for (let i = 0; i < total; i += 1) {
      const layerFraction = Math.cbrt((i + 0.5) / total);
      const r = total === 1 ? 0 : layerFraction * Math.min(0.85, 0.16 * Math.cbrt(total)) * nuclearScale;
      const y = total === 1 ? 0 : 1 - (i / Math.max(1, total - 1)) * 2;
      const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const isProton = i === 0 ? true : Math.floor((i + 1) * pRatio) > Math.floor(i * pRatio);

      const mesh = new THREE.Mesh(pGeom, isProton ? pMat : nMat);
      mesh.position.set(
        Math.cos(theta) * radAtY * r,
        y * r,
        Math.sin(theta) * radAtY * r
      );
      group.add(mesh);
    }
    return group;
  }

  /**
   * Creates a True 3D Volumetric Orbital Lobe (LatheGeometry with cos²(θ) profile + 3D wireframe contour)
   * and a 3D Probabilistic Electron Cloud (THREE.Points) oriented along `dirArray`!
   */
  build3DOrbitalLobeAndCloud(dirArray, length, widthRatio, colorHex, labelText, state) {
    const { THREE } = window;
    const group = new THREE.Group();
    const targetDir = new THREE.Vector3(dirArray[0], dirArray[1], dirArray[2]).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), targetDir);

    // 1. 3D Boundary Surface Lobe (Revolved polar profile)
    if (state.qmRenderStyle !== 'cloud') {
      const profilePts = [];
      const steps = 22;
      for (let i = 0; i <= steps; i += 1) {
        const t = (i / steps) * (Math.PI * 0.5);
        const r = length * Math.pow(Math.cos(t), 1.6);
        const x = r * Math.sin(t) * widthRatio;
        const y = r * Math.cos(t);
        profilePts.push(new THREE.Vector2(Math.max(0.001, x), y));
      }
      const latheGeom = new THREE.LatheGeometry(profilePts, 28);
      latheGeom.computeVertexNormals();

      const lobeMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.22,
        metalness: 0.1,
        transparent: true,
        opacity: state.qmRenderStyle === 'both' ? 0.52 : 0.76,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const lobeMesh = new THREE.Mesh(latheGeom, lobeMat);
      lobeMesh.quaternion.copy(quat);
      group.add(lobeMesh);

      // Subtle 3D wireframe cage so 3D curvature is unmistakable while orbiting
      const wireMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        wireframe: true,
        transparent: true,
        opacity: 0.18
      });
      const wireMesh = new THREE.Mesh(latheGeom, wireMat);
      wireMesh.quaternion.copy(quat);
      group.add(wireMesh);
    }

    // 2. True 3D Probabilistic Electron Point Cloud inside the Lobe Volume
    if (state.qmRenderStyle !== 'lobes') {
      const dotCount = state.qmRenderStyle === 'cloud' ? 320 : 140;
      const positions = new Float32Array(dotCount * 3);
      for (let i = 0; i < dotCount; i += 1) {
        const u = Math.random();
        const t = Math.acos(Math.pow(1 - u * 0.85, 0.5)) * 0.9;
        const phi = Math.random() * Math.PI * 2;
        const rMax = length * Math.pow(Math.cos(t), 1.6);
        const r = rMax * (0.2 + 0.78 * Math.cbrt(Math.random()));
        const lx = r * Math.sin(t) * widthRatio * Math.cos(phi);
        const ly = r * Math.cos(t);
        const lz = r * Math.sin(t) * widthRatio * Math.sin(phi);
        const v = new THREE.Vector3(lx, ly, lz).applyQuaternion(quat);
        positions[i * 3] = v.x;
        positions[i * 3 + 1] = v.y;
        positions[i * 3 + 2] = v.z;
      }
      const ptGeom = new THREE.BufferGeometry();
      ptGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const ptMat = new THREE.PointsMaterial({
        color: colorHex,
        size: 0.085,
        transparent: true,
        opacity: 0.85
      });
      const pts = new THREE.Points(ptGeom, ptMat);
      group.add(pts);
      this.cloudPointSystems.push(pts);
    }

    // 3. 3D Billboard Phase / Lobe Label at Tip
    if (labelText && state.qmShowPhaseLabels) {
      const spr = make3DTextSprite(labelText, colorHex, 0.44);
      spr.position.copy(targetDir.clone().multiplyScalar(length + 0.35));
      group.add(spr);
    }

    return group;
  }

  build3DSphericalSOrbital(radius, colorHex, state) {
    const { THREE } = window;
    const group = new THREE.Group();

    if (state.qmRenderStyle !== 'cloud') {
      const geom = new THREE.SphereGeometry(radius, 28, 20);
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.25,
        metalness: 0.1,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const wire = new THREE.Mesh(
        geom,
        new THREE.MeshBasicMaterial({
          color: colorHex,
          wireframe: true,
          transparent: true,
          opacity: 0.14
        })
      );
      group.add(new THREE.Mesh(geom, mat), wire);
    }

    if (state.qmRenderStyle !== 'lobes') {
      const dotCount = state.qmRenderStyle === 'cloud' ? 360 : 150;
      const positions = new Float32Array(dotCount * 3);
      for (let i = 0; i < dotCount; i += 1) {
        const u = Math.random();
        const v = Math.random();
        const theta = u * 2 * Math.PI;
        const phi = Math.acos(2 * v - 1);
        const r = radius * (0.25 + 0.75 * Math.cbrt(Math.random()));
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);
      }
      const ptGeom = new THREE.BufferGeometry();
      ptGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pts = new THREE.Points(
        ptGeom,
        new THREE.PointsMaterial({
          color: colorHex,
          size: 0.08,
          transparent: true,
          opacity: 0.78
        })
      );
      group.add(pts);
      this.cloudPointSystems.push(pts);
    }

    return group;
  }

  rebuildScene() {
    if (!this.ready || !window.THREE) return;
    const { THREE } = window;

    while (this.rootGroup.children.length > 0) {
      this.rootGroup.remove(this.rootGroup.children[0]);
    }
    this.animatedElectrons = [];
    this.cloudPointSystems = [];
    this.photonMesh = null;

    const profile = this.studio.profile;
    const state = this.studio.state;
    const model = this.studio.activeModel;

    // 1. Add 3D Dense Nucleus at Origin
    const nucScale = model === 'quantum' ? (state.nucleusZoom || 0.9) * 0.55 : state.nucleusZoom || 0.95;
    this.rootGroup.add(this.build3DNucleusGroup(profile, nucScale));

    // 2. Build Active 3D Model
    if (model === 'rutherford') {
      this.axesGroup.visible = false;
      const totalE = profile.electrons;
      const numPlanes = Math.min(totalE, Math.max(3, Math.ceil(Math.sqrt(totalE) * 2)));
      const eGeom = new THREE.SphereGeometry(0.14, 16, 16);
      const eMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.2
      });

      for (let i = 0; i < totalE; i += 1) {
        const planeIdx = i % numPlanes;
        const tiltTheta = (planeIdx / numPlanes) * Math.PI;
        const tiltPhi = (planeIdx * Math.PI * 2) / 1.6180339;
        const orbitR = 2.4 + (i % 4) * 0.48;
        const tiltQuat = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(tiltTheta, tiltPhi, 0, 'XYZ')
        );

        if (i < numPlanes) {
          const ringGeom = new THREE.TorusGeometry(orbitR, 0.016, 10, 72);
          ringGeom.rotateX(Math.PI / 2);
          const ringMesh = new THREE.Mesh(
            ringGeom,
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.28
            })
          );
          ringMesh.quaternion.copy(tiltQuat);
          this.rootGroup.add(ringMesh);
        }

        const eMesh = new THREE.Mesh(eGeom, eMat);
        this.rootGroup.add(eMesh);

        let arrow = null;
        if (state.rutherfordShowCoulomb) {
          arrow = new THREE.ArrowHelper(
            new THREE.Vector3(-1, 0, 0),
            new THREE.Vector3(),
            0.75,
            0xfacc15,
            0.22,
            0.14
          );
          this.rootGroup.add(arrow);
        }

        this.animatedElectrons.push({
          mesh: eMesh,
          arrow,
          radius: orbitR,
          speed: 1.5 + (i % 3) * 0.35,
          initAngle: (i * Math.PI * 2) / totalE,
          tiltQuat
        });
      }

      this.updateTelemetryBanner([
        `3D Rutherford Planetary Model — ${profile.name} (${profile.symbol}, Z=${profile.Z})`,
        `Central 3D Nucleus: ${profile.protons}p⁺ + ${profile.neutrons}n⁰ • ${profile.electrons} Orbiting 3D e⁻`,
        `Drag to orbit 360° in 3D • Scroll wheel to zoom`
      ]);
      return;
    }

    if (model === 'bohr') {
      this.axesGroup.visible = false;
      const shells = profile.shells;
      const numShells = shells.length;
      const minR = 1.35;
      const maxR = 4.2;
      const stepR = numShells > 1 ? (maxR - minR) / (numShells - 1) : 0;

      shells.forEach((sh, idx) => {
        const n = sh.n;
        if (state.bohrVisibleShells[n] === false) return;

        const isIsolatedDim =
          state.bohrIsolatedShell !== null && state.bohrIsolatedShell !== n;
        const isValence = n === profile.maxN;
        const r = numShells === 1 ? 2.4 : minR + idx * stepR;
        const hexColor = isValence && state.bohrHighlightValence ? 0x10b981 : 0x38bdf8;
        const cssColor = isValence && state.bohrHighlightValence ? '#34d399' : '#38bdf8';
        const opacity = isIsolatedDim ? 0.16 : 0.72;

        // 3D Quantized Shell Ring in XZ plane
        const ringGeom = new THREE.TorusGeometry(r, isValence ? 0.025 : 0.016, 12, 84);
        ringGeom.rotateX(Math.PI / 2);
        const ringMesh = new THREE.Mesh(
          ringGeom,
          new THREE.MeshBasicMaterial({
            color: hexColor,
            transparent: true,
            opacity
          })
        );
        this.rootGroup.add(ringMesh);

        if (!isIsolatedDim) {
          const lbl = make3DTextSprite(
            `${sh.letter} (n=${n}): ${sh.electrons}e⁻`,
            cssColor,
            0.44
          );
          lbl.position.set(0, 0.24, -r);
          this.rootGroup.add(lbl);
        }

        const eGeom = new THREE.SphereGeometry(isValence ? 0.15 : 0.12, 16, 16);
        const eMat = new THREE.MeshStandardMaterial({
          color: hexColor,
          emissive: hexColor,
          emissiveIntensity: 0.45,
          transparent: isIsolatedDim,
          opacity: isIsolatedDim ? 0.2 : 1.0
        });

        const omega = (1.25 / Math.pow(n, 1.3)) * (n % 2 === 1 ? 1 : -1);
        for (let k = 0; k < sh.electrons; k += 1) {
          const eMesh = new THREE.Mesh(eGeom, eMat);
          this.rootGroup.add(eMesh);
          this.animatedElectrons.push({
            mesh: eMesh,
            arrow: null,
            radius: r,
            speed: omega,
            initAngle: (k * Math.PI * 2) / sh.electrons,
            tiltQuat: new THREE.Quaternion()
          });
        }
      });

      const shellDist = shells.map((s) => `${s.letter}:${s.electrons}`).join(' • ');
      this.updateTelemetryBanner([
        `3D Bohr Quantized Shell Model — ${profile.name} (${shellDist})`,
        `Valence Shell: ${SHELL_LETTERS[profile.maxN - 1]} (n=${profile.maxN}) with ${profile.valenceElectrons} valence e⁻`,
        `Drag to orbit 3D shells • Click K–Q chips on the right to peel back or isolate shells`
      ]);
      return;
    }

    // 3. True 3D Quantum Mechanical & Hybridized Orbital Dissection Model
    this.axesGroup.visible = true;
    const maxLobeLen = 3.6;

    if (state.hybridMode && state.hybridMode !== 'none') {
      const hSpec = HYBRID_ORBITAL_GEOMETRIES[state.hybridMode];
      if (hSpec) {
        if (state.qmShowUnhybridizedP && Array.isArray(hSpec.unhybridizedP)) {
          hSpec.unhybridizedP.forEach((pKey) => {
            if (state.dissectLobes[pKey] === false) return;
            const pGeom = ORBITAL_GEOMETRIES[pKey];
            if (!pGeom) return;
            pGeom.lobes.forEach((l) => {
              this.rootGroup.add(
                this.build3DOrbitalLobeAndCloud(
                  l.dir,
                  maxLobeLen * 0.88,
                  0.42,
                  '#94a3b8',
                  `unhyb ${pGeom.label}`,
                  state
                )
              );
            });
          });
        }

        hSpec.lobes.forEach((lobe, idx) => {
          if (state.dissectHybridLobes[idx] === false) return;
          // Small back anti-bonding lobe + large bonding hybrid lobe
          this.rootGroup.add(
            this.build3DOrbitalLobeAndCloud(
              [-lobe.dir[0], -lobe.dir[1], -lobe.dir[2]],
              maxLobeLen * 0.25,
              0.5,
              '#64748b',
              '',
              state
            ),
            this.build3DOrbitalLobeAndCloud(
              lobe.dir,
              maxLobeLen * 0.95,
              0.52,
              hSpec.color,
              lobe.label,
              state
            )
          );
        });

        this.updateTelemetryBanner([
          `3D ${hSpec.title} — ${profile.name} (${profile.symbol})`,
          `3D Geometry: ${hSpec.geometry} • Unhybridized pπ orbitals: ${hSpec.unhybridizedP.length || 'None'}`,
          `Drag to orbit 3D hybrid lobes • Toggle individual hybrid lobes on the right`
        ]);
        return;
      }
    }

    // Regular 3D Atomic Orbitals (s, px, py, pz, d)
    const activeShells = profile.shells.filter(
      (s) =>
        state.bohrVisibleShells[s.n] !== false &&
        (state.bohrIsolatedShell === null || state.bohrIsolatedShell === s.n)
    );

    if (state.dissectSubshells.s !== false) {
      activeShells.forEach((sh) => {
        const sRad = Math.max(0.9, (sh.n / Math.max(1, profile.maxN)) * (maxLobeLen * 0.58));
        this.rootGroup.add(this.build3DSphericalSOrbital(sRad, '#38bdf8', state));
      });
    }

    if (state.dissectSubshells.p !== false) {
      ['px', 'py', 'pz'].forEach((pKey) => {
        if (state.dissectLobes[pKey] === false) return;
        const geom = ORBITAL_GEOMETRIES[pKey];
        geom.lobes.forEach((l) => {
          const color = l.sign === '+' ? geom.colorPos : geom.colorNeg;
          this.rootGroup.add(
            this.build3DOrbitalLobeAndCloud(
              l.dir,
              maxLobeLen * 0.92,
              0.46,
              color,
              `${geom.label}(${l.sign})`,
              state
            )
          );
        });
      });
    }

    if (state.dissectSubshells.d !== false) {
      const dKey = state.activeDOrbital || 'dxy';
      const dGeom = ORBITAL_GEOMETRIES[dKey];
      if (dGeom) {
        if (dGeom.hasTorusRing && state.qmRenderStyle !== 'cloud') {
          const torusGeom = new THREE.TorusGeometry(maxLobeLen * 0.42, 0.24, 18, 48);
          torusGeom.rotateX(Math.PI / 2);
          const torusMat = new THREE.MeshStandardMaterial({
            color: dGeom.colorNeg,
            roughness: 0.25,
            transparent: true,
            opacity: 0.58,
            depthWrite: false
          });
          this.rootGroup.add(new THREE.Mesh(torusGeom, torusMat));
        }

        dGeom.lobes.forEach((l) => {
          const color = l.sign === '+' ? dGeom.colorPos : dGeom.colorNeg;
          this.rootGroup.add(
            this.build3DOrbitalLobeAndCloud(
              l.dir,
              maxLobeLen * 0.95,
              0.38,
              color,
              `${dGeom.label}(${l.sign})`,
              state
            )
          );
        });
      }
    }

    this.updateTelemetryBanner([
      `3D Quantum Mechanical Orbitals — ${profile.name} (${profile.configString})`,
      `Unpaired e⁻: ${profile.unpairedElectrons} • Regular (s, pₓ, pᵧ, p₂, d) & Hybridized (sp–sp³d²)`,
      `Drag to orbit 360° in 3D • Isolate shells, sub-shells, or individual lobes on the right`
    ]);
  }

  updateTelemetryBanner(lines) {
    if (!this.telemetryEl) return;
    this.telemetryEl.innerHTML = lines
      .map(
        (l, idx) =>
          `<div style="${
            idx === 0
              ? 'color:#38bdf8;font-weight:800;font-size:11px;'
              : 'color:#cbd5e1;font-family:var(--font-mono,monospace);font-size:9.8px;'
          }">${l}</div>`
      )
      .join('');
  }

  setDimensions(w, h) {
    if (!w || !h) return;
    if (this.lastW === w && this.lastH === h) return;
    this.lastW = w;
    this.lastH = h;
    if (this.renderer && this.camera) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
    }
  }

  renderFrame(timeSec) {
    if (!this.ready || !this.renderer) return;
    const { THREE } = window;
    const state = this.studio.state;

    // Fast check without forcing synchronous DOM layout reflows
    if (!this.lastW) {
      const w = this.canvasEl.clientWidth || 460;
      const h = this.canvasEl.clientHeight || 400;
      this.setDimensions(w, h);
    }

    // Animate 3D Orbiting Electrons (Rutherford & Bohr)
    if (!state.paused) {
      const speedMul = state.animSpeed || 1.0;
      this.animatedElectrons.forEach((item) => {
        const angle = item.initAngle + timeSec * item.speed * speedMul;
        const pos = new THREE.Vector3(
          Math.cos(angle) * item.radius,
          0,
          Math.sin(angle) * item.radius
        ).applyQuaternion(item.tiltQuat);
        item.mesh.position.copy(pos);

        if (item.arrow) {
          const toCenter = pos.clone().negate().normalize();
          item.arrow.position.copy(pos);
          item.arrow.setDirection(toCenter);
        }
      });

      // Gentle 3D quantum probability cloud shimmer
      this.cloudPointSystems.forEach((pts, idx) => {
        pts.rotation.y = Math.sin(timeSec * 1.5 + idx) * 0.04;
      });
    }

    // Animate Bohr Photon Transition if active
    if (this.activePhoton && this.photonMesh) {
      const elapsed = performance.now() / 1000 - this.activePhoton.startTime;
      if (elapsed > 1.35) {
        this.rootGroup.remove(this.photonMesh);
        this.photonMesh = null;
        this.activePhoton = null;
      } else {
        const p = elapsed / 1.35;
        const r = this.activePhoton.isEmission ? 1.4 + p * 3.0 : 4.4 - p * 3.0;
        this.photonMesh.position.set(r, Math.sin(p * Math.PI * 10) * 0.25, 0);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

/* ============================================================================
 * SECTION 4: INTERACTIVE MODAL UI, DISSECTION MATRIX, P-TABLE HOOK & BOARD STAMPER
 * ============================================================================ */

function injectAtomicStudioStyles() {
  document.getElementById('omniboard-atomic-studio-styles')?.remove();
  const style = document.createElement('style');
  style.id = 'omniboard-atomic-studio-styles';
  style.textContent = `
    .omni-atom-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9750;
      background: rgba(2, 6, 23, 0.78);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 14px;
      backdrop-filter: blur(8px);
      font-family: Inter, system-ui, sans-serif;
    }
    .omni-atom-backdrop.hidden {
      display: none !important;
    }

    .omni-atom-modal-card {
      width: min(1040px, 97vw);
      max-height: 92vh;
      background: #0f172a;
      color: #f8fafc;
      border: 1.5px solid rgba(56, 189, 248, 0.45);
      border-radius: 18px;
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.75);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .omni-atom-header {
      background: rgba(15, 23, 42, 0.95);
      border-bottom: 1px solid rgba(148, 163, 184, 0.22);
      padding: 10px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
    }

    .omni-atom-body {
      flex: 1;
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 12px;
      padding: 12px 16px;
      overflow-y: auto;
      min-height: 0;
    }

    @media (max-width: 860px) {
      .omni-atom-body {
        grid-template-columns: 1fr;
      }
    }

    .omni-atom-stage-col {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }

    .omni-atom-canvas-wrap {
      position: relative;
      background: radial-gradient(circle at center, #111827 0%, #090d16 100%);
      border: 1px solid #334155;
      border-radius: 14px;
      overflow: hidden;
      flex: 1;
      min-height: 380px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    #omni-atomic-canvas {
      width: 100%;
      height: 100%;
      display: block;
      cursor: grab;
      touch-action: none;
    }
    #omni-atomic-canvas:active {
      cursor: grabbing;
    }

    .omni-atom-stage-bar {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 6px 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 11px;
    }

    .omni-atom-dissect-col {
      display: flex;
      flex-direction: column;
      gap: 10px;
      overflow-y: auto;
      padding-right: 4px;
    }

    .omni-atom-section {
      background: rgba(30, 41, 59, 0.65);
      border: 1px solid rgba(148, 163, 184, 0.22);
      border-radius: 12px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .omni-atom-sec-title {
      font-size: 11px;
      font-weight: 800;
      color: #38bdf8;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .omni-atom-btn {
      background: #0f172a;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 7px;
      height: 28px;
      padding: 0 9px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition: all 0.12s ease;
    }
    .omni-atom-btn:hover {
      border-color: #38bdf8;
      background: #1e293b;
      color: #ffffff;
    }
    .omni-atom-btn.active {
      background: #2563eb;
      border-color: #60a5fa;
      color: #ffffff;
    }
    .omni-atom-btn.primary {
      background: #059669;
      border-color: #34d399;
      color: #ffffff;
    }

    .omni-atom-select {
      background: #090d16;
      color: #f8fafc;
      border: 1px solid #38bdf8;
      border-radius: 8px;
      height: 30px;
      padding: 0 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      outline: none;
    }

    .omni-hund-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding-top: 2px;
    }
    .omni-hund-subshell {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      background: #090d16;
      border: 1px solid #334155;
      border-radius: 6px;
      padding: 3px 5px;
    }
    .omni-hund-boxes {
      display: inline-flex;
      gap: 2px;
    }
    .omni-hund-box {
      width: 18px;
      height: 18px;
      border: 1px solid #64748b;
      border-radius: 3px;
      font-size: 10px;
      font-weight: 900;
      color: #38bdf8;
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }
    .omni-hund-lbl {
      font-family: "JetBrains Mono", monospace;
      font-size: 9px;
      font-weight: 700;
      color: #94a3b8;
    }

    .omni-chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }

    /* Chunk 6: On-Board Live Moving 3D Atomic & Orbital Viewport Card */
    .omni-live-atom-card {
      position: fixed;
      z-index: 542;
      background: transparent;
      border: none;
      box-shadow: none;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      transform-origin: top left;
      user-select: none;
    }
    .omni-live-atom-card.pass-through-mode {
      pointer-events: none;
      border-color: #64748b;
    }
    .omni-live-atom-card.pass-through-mode .omni-live-atom-header {
      pointer-events: auto;
    }
    .omni-live-atom-header {
      height: 32px;
      background: rgba(15, 23, 42, 0.96);
      border-bottom: 1px solid rgba(148, 163, 184, 0.22);
      padding: 0 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      font-size: 11px;
      font-weight: 800;
      color: #f8fafc;
      flex-shrink: 0;
    }
    .omni-live-atom-title {
      color: #38bdf8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 150px;
    }
    .omni-live-atom-controls {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }
    .omni-live-atom-mini-btn {
      background: #1e293b;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 5px;
      height: 22px;
      padding: 0 6px;
      font-size: 10px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .omni-live-atom-mini-btn:hover {
      border-color: #38bdf8;
      color: #ffffff;
    }
    .omni-live-atom-mini-btn.active {
      background: #2563eb;
      border-color: #60a5fa;
      color: #ffffff;
    }
    .omni-live-atom-mini-btn.danger:hover {
      background: #dc2626;
      border-color: #f87171;
    }
    .omni-live-atom-viewport {
      flex: 1;
      position: relative;
      width: 100%;
      height: calc(100% - 32px);
      overflow: hidden;
    }
    .omni-live-atom-viewport canvas {
      width: 100%;
      height: 100%;
      display: block;
      cursor: grab;
      touch-action: none;
    }
  `;
  document.head.appendChild(style);
}

export class AtomicOrbitalStudioFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.onToast = omniApp.showStatusToast;

    this.currentZ = 6; // Default: Carbon (Z=6)
    this.profile = computeElementQuantumProfile(6);
    this.activeModel = 'bohr'; // 'rutherford' | 'bohr' | 'quantum'

    this.camera = {
      rotX: 0.35,
      rotY: -0.55,
      zoom: 1.0
    };

    this.state = {
      paused: false,
      animSpeed: 1.0,
      nucleusZoom: 0.95,
      rutherfordShowCoulomb: true,
      bohrVisibleShells: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true },
      bohrIsolatedShell: null,
      bohrHighlightValence: true,
      hybridMode: 'none', // 'none' | 'sp' | 'sp2' | 'sp3' | 'sp3d' | 'sp3d2'
      qmRenderStyle: 'both', // 'both' | 'cloud' | 'lobes'
      qmShowPhaseLabels: true,
      qmShowUnhybridizedP: true,
      dissectSubshells: { s: true, p: true, d: false },
      dissectLobes: { px: true, py: true, pz: true },
      activeDOrbital: 'dxy',
      dissectHybridLobes: { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true }
    };

    this.webglEngine = null;
    this.rafId = null;
    this.startTime = performance.now();
    this.boardInstances = new Map(); // omniId -> live 3D board viewport instance
    this.liveInstances = this.boardInstances;
    this.app.atomicStudio = this;

    ensureAtomicPropsRegistered();
    injectAtomicStudioStyles();
    this.injectModalDOM();
    this.injectLauncherButtonsAndPeriodicTableHook();
    this.bindCanvasDoubleClickRestore();
    this.bindBoardInstancesSync();
  }

  injectLauncherButtonsAndPeriodicTableHook() {
    // 1. Add "Atomic & Orbital Studio" launcher to the "+ More" tools tray
    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-atomic-studio')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-more-atomic-studio';
      btn.className = 'omni-more-tray-item';
      btn.innerHTML = `
        <span class="omni-more-item-left">${ATOM_SVG}<span>Atomic &amp; Orbital Studio</span></span>
        <span class="omni-more-shortcut">ATOM</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.openStudioForElement(this.currentZ);
      });
      moreTray.appendChild(btn);
    }

    // 2. Hook into the Periodic Table inside `chemical-equations.js` (#moldraw-ptable-popover)
    //    Adds an "Inspect Element Models (Rutherford / Bohr / Orbitals)" toggle in the Periodic Table header
    //    so clicking any element in the Periodic Table can launch its 3-Model Atomic Dissection Studio!
    const ptablePopover = document.getElementById('moldraw-ptable-popover');
    const ptableGrid = document.getElementById('moldraw-ptable-grid');
    if (ptablePopover && ptableGrid && !document.getElementById('btn-ptable-inspect-mode')) {
      this.ptableInspectMode = true;
      const headerRow = ptablePopover.firstElementChild;
      if (headerRow) {
        const inspectBtn = document.createElement('button');
        inspectBtn.type = 'button';
        inspectBtn.id = 'btn-ptable-inspect-mode';
        inspectBtn.className = 'omni-atom-btn active';
        inspectBtn.style.height = '24px';
        inspectBtn.style.display = 'inline-flex';
        inspectBtn.style.alignItems = 'center';
        inspectBtn.style.gap = '4px';
        inspectBtn.title = 'When active, clicking any element opens its Rutherford / Bohr / Quantum Orbital Studio';
        inspectBtn.innerHTML = `${VECTOR_ICONS.stem}<span>Open Atom Studio on Click: ON</span>`;
        inspectBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.ptableInspectMode = !this.ptableInspectMode;
          inspectBtn.classList.toggle('active', this.ptableInspectMode);
          inspectBtn.innerHTML = `${VECTOR_ICONS.stem}<span>Open Atom Studio on Click: ${this.ptableInspectMode ? 'ON' : 'OFF'}</span>`;
        });
        headerRow.insertBefore(inspectBtn, headerRow.lastElementChild);
      }

      ptableGrid.addEventListener(
        'click',
        (e) => {
          const cell = e.target.closest('.moldraw-pt-cell');
          if (!cell || !this.ptableInspectMode) return;
          const sym = cell.textContent.trim();
          if (sym) {
            this.openStudioForElement(sym);
          }
        },
        true
      );
    }
  }

  injectModalDOM() {
    document.getElementById('omni-atomic-studio-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'omni-atomic-studio-modal';
    modal.className = 'omni-atom-backdrop hidden';

    const elementOptionsHtml = ELEMENTS_118_DATA.map(
      ([z, sym, name]) => `<option value="${z}" ${z === 6 ? 'selected' : ''}>${z}. ${sym} — ${name}</option>`
    ).join('');

    modal.innerHTML = `
      <div class="omni-atom-modal-card" role="dialog" aria-label="Atomic and Orbital Dissection Studio">
        <!-- Top Header: Element Picker + 3-Model Switcher + Stamp to Board -->
        <div class="omni-atom-header">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="color:#38bdf8;display:inline-flex;">${ATOM_SVG}</span>
            <button type="button" class="omni-atom-btn" id="btn-atom-prev" title="Previous Element (Z-1)">◀</button>
            <select id="select-atom-element" class="omni-atom-select" title="Select Any Element (Z = 1 to 118)">
              ${elementOptionsHtml}
            </select>
            <button type="button" class="omni-atom-btn" id="btn-atom-next" title="Next Element (Z+1)">▶</button>
          </div>

          <!-- 3 Visual Representation Models -->
          <div style="display:inline-flex;gap:5px;background:#090d16;padding:4px;border-radius:10px;border:1px solid #334155;">
            <button type="button" class="omni-atom-btn" data-atom-model="rutherford">Rutherford</button>
            <button type="button" class="omni-atom-btn active" data-atom-model="bohr">Bohr (K–Q)</button>
            <button type="button" class="omni-atom-btn" data-atom-model="quantum">Quantum &amp; Hybrid Orbitals</button>
          </div>

          <div style="display:inline-flex;align-items:center;gap:6px;">
            <button type="button" class="omni-atom-btn primary" id="btn-atom-live-board" title="Place this Moving 3D Atom / Orbital Model directly onto the Board as an interactive 3D viewport!" style="display:inline-flex;align-items:center;gap:4px;">
              ${VECTOR_ICONS.pin}<span>Place Live 3D on Board</span>
            </button>
            <button type="button" class="omni-atom-btn" id="btn-atom-stamp-board" title="Stamp a 2D Snapshot Image of this Atom onto the Board" style="display:inline-flex;align-items:center;gap:4px;">
              ${VECTOR_ICONS.camera}<span>2D Snapshot</span>
            </button>
            <button type="button" class="omni-atom-btn" id="btn-atom-close">✕</button>
          </div>
        </div>

        <!-- 2-Column Body: Left Interactive Canvas + Right Dissection Controls -->
        <div class="omni-atom-body">
          <!-- Left Column: Interactive 3D WebGL Canvas + Telemetry Overlay -->
          <div class="omni-atom-stage-col">
            <div class="omni-atom-canvas-wrap">
              <canvas id="omni-atomic-canvas" width="580" height="430"></canvas>
              <div id="omni-atomic-telemetry" style="position:absolute;left:10px;bottom:10px;right:10px;background:rgba(9,13,22,0.86);border:1px solid rgba(56,189,248,0.35);border-radius:8px;padding:6px 10px;pointer-events:none;display:flex;flex-direction:column;gap:2px;"></div>
            </div>
            <div class="omni-atom-stage-bar">
              <div style="display:inline-flex;align-items:center;gap:6px;">
                <button type="button" class="omni-atom-btn" id="btn-atom-playpause">⏸ Pause</button>
                <button type="button" class="omni-atom-btn" id="btn-atom-reset-cam">⌖ Reset 3D View</button>
              </div>
              <div style="display:inline-flex;align-items:center;gap:6px;">
                <span>Speed</span>
                <input type="range" id="slider-atom-speed" min="0.2" max="2.5" step="0.1" value="1.0" style="width:70px;accent-color:#38bdf8;" />
                <span>Nucleus</span>
                <input type="range" id="slider-atom-nucleus" min="0.5" max="1.8" step="0.05" value="0.95" style="width:70px;accent-color:#ef4444;" />
              </div>
            </div>
          </div>

          <!-- Right Column: Element Telemetry & Granular Shell / Orbital Dissection -->
          <div class="omni-atom-dissect-col">
            <!-- 1. Element & Hund's Rule Spin-Orbital Box Summary -->
            <div class="omni-atom-section">
              <div class="omni-atom-sec-title">
                <span id="atom-summary-title">6. Carbon (C) — Nonmetal</span>
                <span id="atom-summary-particles" style="color:#facc15;">6p⁺ • 6n⁰ • 6e⁻</span>
              </div>
              <div id="atom-config-readout" style="font-family:'JetBrains Mono',monospace;font-size:11.5px;color:#e2e8f0;font-weight:700;"></div>
              <div id="atom-hund-container" class="omni-hund-row"></div>
            </div>

            <!-- 2. Principal Shell Dissection (K, L, M, N, O, P, Q) -->
            <div class="omni-atom-section">
              <div class="omni-atom-sec-title">
                <span>Interactive Shell Dissection (K–Q)</span>
                <div style="display:inline-flex;gap:4px;">
                  <button type="button" class="omni-atom-btn" id="btn-peel-outer-shell" style="height:22px;font-size:10px;" title="Peel back the outermost visible shell">Peel Outer</button>
                  <button type="button" class="omni-atom-btn" id="btn-restore-all-shells" style="height:22px;font-size:10px;" title="Show all shells">Restore All</button>
                </div>
              </div>
              <div id="atom-shell-chips" class="omni-chip-row"></div>
              <div id="atom-bohr-Only-controls" class="omni-chip-row" style="margin-top:3px;">
                <button type="button" class="omni-atom-btn active" id="btn-bohr-valence" style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.spark}<span>Highlight Valence Shell</span></button>
                <button type="button" class="omni-atom-btn" id="btn-bohr-excite" style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.bolt}<span>Excite e⁻ (Absorb hν)</span></button>
                <button type="button" class="omni-atom-btn" id="btn-bohr-emit">Emit Photon (Drop e⁻)</button>
              </div>
              <div id="atom-rutherford-controls" class="omni-chip-row hidden" style="margin-top:3px;">
                <button type="button" class="omni-atom-btn active" id="btn-ruth-coulomb">↗ Show Coulomb Force Vectors (Fₑ)</button>
              </div>
            </div>

            <!-- 3. Quantum Mechanical & Hybridized Orbital Dissection Panel -->
            <div class="omni-atom-section" id="atom-quantum-dissect-section">
              <div class="omni-atom-sec-title">
                <span>Orbital &amp; Hybridization Dissection</span>
                <span style="font-size:9.5px;color:#94a3b8;">Regular vs. Hybridized</span>
              </div>

              <!-- Regular vs Hybridized Selector -->
              <div style="display:flex;flex-direction:column;gap:4px;">
                <span style="font-size:10.5px;font-weight:700;color:#cbd5e1;">1. Orbital State (Regular vs. Hybridized):</span>
                <div class="omni-chip-row" id="atom-hybrid-chips">
                  <button type="button" class="omni-atom-btn active" data-hybrid="none">Regular (s, p, d)</button>
                  <button type="button" class="omni-atom-btn" data-hybrid="sp">sp (180°)</button>
                  <button type="button" class="omni-atom-btn" data-hybrid="sp2">sp² (120°)</button>
                  <button type="button" class="omni-atom-btn" data-hybrid="sp3">sp³ (109.5°)</button>
                  <button type="button" class="omni-atom-btn" data-hybrid="sp3d">sp³d</button>
                  <button type="button" class="omni-atom-btn" data-hybrid="sp3d2">sp³d² (90°)</button>
                </div>
              </div>

              <!-- Regular Sub-Shell & Lobe Toggles (Shown when hybridMode === 'none') -->
              <div id="atom-regular-lobe-controls" style="display:flex;flex-direction:column;gap:6px;">
                <span style="font-size:10.5px;font-weight:700;color:#cbd5e1;">2. Dissect Sub-Shells &amp; Individual p / d Lobes:</span>
                <div class="omni-chip-row">
                  <button type="button" class="omni-atom-btn active" data-subshell-toggle="s">✓ s-Orbital (Sphere)</button>
                  <button type="button" class="omni-atom-btn active" data-subshell-toggle="p">✓ p-Orbitals</button>
                  <button type="button" class="omni-atom-btn" data-subshell-toggle="d">d-Orbitals</button>
                </div>
                <div class="omni-chip-row">
                  <button type="button" class="omni-atom-btn active" data-lobe-toggle="px">pₓ Lobe (X)</button>
                  <button type="button" class="omni-atom-btn active" data-lobe-toggle="py">pᵧ Lobe (Y)</button>
                  <button type="button" class="omni-atom-btn active" data-lobe-toggle="pz">p₂ Lobe (Z)</button>
                  <button type="button" class="omni-atom-btn" id="btn-isolate-px" title="Isolate only pₓ">Only pₓ</button>
                  <button type="button" class="omni-atom-btn" id="btn-isolate-py" title="Isolate only pᵧ">Only pᵧ</button>
                  <button type="button" class="omni-atom-btn" id="btn-isolate-pz" title="Isolate only p₂">Only p₂</button>
                </div>
                <div class="omni-chip-row" id="atom-d-orbital-chips">
                  <span style="font-size:10px;color:#94a3b8;align-self:center;">d-Lobe:</span>
                  <button type="button" class="omni-atom-btn active" data-d-orb="dxy">dₓᵧ</button>
                  <button type="button" class="omni-atom-btn" data-d-orb="dxz">dₓ₂</button>
                  <button type="button" class="omni-atom-btn" data-d-orb="dyz">dᵧ₂</button>
                  <button type="button" class="omni-atom-btn" data-d-orb="dx2-y2">dₓ²₋ᵧ²</button>
                  <button type="button" class="omni-atom-btn" data-d-orb="dz2">d₂²</button>
                </div>
              </div>

              <!-- Hybridized Lobe Dissection Controls (Shown when hybridMode !== 'none') -->
              <div id="atom-hybrid-lobe-controls" class="hidden" style="display:flex;flex-direction:column;gap:6px;">
                <span style="font-size:10.5px;font-weight:700;color:#cbd5e1;">2. Isolate Individual Hybrid Lobes &amp; π-Orbitals:</span>
                <div id="atom-hybrid-lobe-buttons" class="omni-chip-row"></div>
                <div class="omni-chip-row">
                  <button type="button" class="omni-atom-btn active" id="btn-toggle-unhyb-p">Show Unhybridized pπ Orbitals</button>
                </div>
              </div>

              <!-- Cloud vs Lobe Visual Style -->
              <div style="display:flex;flex-direction:column;gap:4px;border-top:1px solid rgba(148,163,184,0.18);padding-top:6px;">
                <span style="font-size:10.5px;font-weight:700;color:#cbd5e1;">3. Probability Density Visualization Style:</span>
                <div class="omni-chip-row">
                  <button type="button" class="omni-atom-btn active" data-qm-style="both">Cloud + Lobes</button>
                  <button type="button" class="omni-atom-btn" data-qm-style="cloud">Electron Cloud Only</button>
                  <button type="button" class="omni-atom-btn" data-qm-style="lobes">Boundary Lobes Only</button>
                  <button type="button" class="omni-atom-btn active" id="btn-qm-phase-labels">± Phase Signs</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    this.modalEl = modal;
    this.stageCanvasEl = modal.querySelector('#omni-atomic-canvas');
    this.telemetryEl = modal.querySelector('#omni-atomic-telemetry');
    this.webglEngine = new AtomicWebGL3DEngine(this, this.stageCanvasEl, this.telemetryEl);

    this.bindModalEvents();
  }

  bindModalEvents() {
    const m = this.modalEl;
    if (!m) return;

    m.querySelector('#btn-atom-close')?.addEventListener('click', () => this.closeStudio());
    m.addEventListener('click', (e) => {
      if (e.target === m) this.closeStudio();
    });

    const elSelect = m.querySelector('#select-atom-element');
    elSelect?.addEventListener('change', (e) => {
      this.setElement(Number(e.target.value));
    });

    m.querySelector('#btn-atom-prev')?.addEventListener('click', () => {
      const nextZ = this.currentZ <= 1 ? 118 : this.currentZ - 1;
      this.setElement(nextZ);
    });
    m.querySelector('#btn-atom-next')?.addEventListener('click', () => {
      const nextZ = this.currentZ >= 118 ? 1 : this.currentZ + 1;
      this.setElement(nextZ);
    });

    // 3-Model Switcher
    m.querySelectorAll('[data-atom-model]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeModel = btn.getAttribute('data-atom-model');
        this.syncDissectionControlsUI();
      });
    });

    // Stage Transport Controls (Three.js OrbitControls handles 3D drag/zoom automatically)
    const playPauseBtn = m.querySelector('#btn-atom-playpause');
    playPauseBtn?.addEventListener('click', () => {
      this.state.paused = !this.state.paused;
      playPauseBtn.textContent = this.state.paused ? '▶ Play' : '⏸ Pause';
    });

    m.querySelector('#btn-atom-reset-cam')?.addEventListener('click', () => {
      this.webglEngine?.resetCamera();
    });

    m.querySelector('#slider-atom-speed')?.addEventListener('input', (e) => {
      this.state.animSpeed = parseFloat(e.target.value) || 1.0;
    });
    m.querySelector('#slider-atom-nucleus')?.addEventListener('input', (e) => {
      this.state.nucleusZoom = parseFloat(e.target.value) || 0.95;
      this.webglEngine?.rebuildScene();
    });

    // Shell Peel-Back & Restore
    m.querySelector('#btn-peel-outer-shell')?.addEventListener('click', () => {
      this.state.bohrIsolatedShell = null;
      const visShells = this.profile.shells.filter(
        (s) => this.state.bohrVisibleShells[s.n] !== false
      );
      if (visShells.length > 1) {
        const outermost = visShells[visShells.length - 1];
        this.state.bohrVisibleShells[outermost.n] = false;
        this.syncDissectionControlsUI();
      }
    });

    m.querySelector('#btn-restore-all-shells')?.addEventListener('click', () => {
      this.state.bohrIsolatedShell = null;
      for (let n = 1; n <= 7; n += 1) this.state.bohrVisibleShells[n] = true;
      this.syncDissectionControlsUI();
    });

    m.querySelector('#btn-bohr-valence')?.addEventListener('click', (e) => {
      this.state.bohrHighlightValence = !this.state.bohrHighlightValence;
      e.currentTarget.classList.toggle('active', this.state.bohrHighlightValence);
      this.webglEngine?.rebuildScene();
    });

    m.querySelector('#btn-bohr-excite')?.addEventListener('click', () => {
      this.webglEngine?.triggerPhotonTransition(false);
    });

    m.querySelector('#btn-bohr-emit')?.addEventListener('click', () => {
      this.webglEngine?.triggerPhotonTransition(true);
    });

    m.querySelector('#btn-ruth-coulomb')?.addEventListener('click', (e) => {
      this.state.rutherfordShowCoulomb = !this.state.rutherfordShowCoulomb;
      e.currentTarget.classList.toggle('active', this.state.rutherfordShowCoulomb);
      this.webglEngine?.rebuildScene();
    });

    // Quantum & Hybridization Dissection Controls
    m.querySelectorAll('[data-hybrid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.hybridMode = btn.getAttribute('data-hybrid');
        this.activeModel = 'quantum';
        this.state.dissectHybridLobes = { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true };
        this.syncDissectionControlsUI();
      });
    });

    m.querySelectorAll('[data-subshell-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.getAttribute('data-subshell-toggle');
        this.state.dissectSubshells[k] = !this.state.dissectSubshells[k];
        this.activeModel = 'quantum';
        this.syncDissectionControlsUI();
      });
    });

    m.querySelectorAll('[data-lobe-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.getAttribute('data-lobe-toggle');
        this.state.dissectLobes[k] = !this.state.dissectLobes[k];
        this.activeModel = 'quantum';
        this.syncDissectionControlsUI();
      });
    });

    const isolateSinglePLobe = (targetKey) => {
      this.activeModel = 'quantum';
      this.state.hybridMode = 'none';
      this.state.dissectSubshells.s = false;
      this.state.dissectSubshells.p = true;
      this.state.dissectSubshells.d = false;
      this.state.dissectLobes = {
        px: targetKey === 'px',
        py: targetKey === 'py',
        pz: targetKey === 'pz'
      };
      this.syncDissectionControlsUI();
    };

    m.querySelector('#btn-isolate-px')?.addEventListener('click', () => isolateSinglePLobe('px'));
    m.querySelector('#btn-isolate-py')?.addEventListener('click', () => isolateSinglePLobe('py'));
    m.querySelector('#btn-isolate-pz')?.addEventListener('click', () => isolateSinglePLobe('pz'));

    m.querySelectorAll('[data-d-orb]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.activeDOrbital = btn.getAttribute('data-d-orb');
        this.state.dissectSubshells.d = true;
        this.activeModel = 'quantum';
        this.syncDissectionControlsUI();
      });
    });

    m.querySelector('#btn-toggle-unhyb-p')?.addEventListener('click', (e) => {
      this.state.qmShowUnhybridizedP = !this.state.qmShowUnhybridizedP;
      e.currentTarget.classList.toggle('active', this.state.qmShowUnhybridizedP);
      this.webglEngine?.rebuildScene();
    });

    m.querySelectorAll('[data-qm-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.qmRenderStyle = btn.getAttribute('data-qm-style');
        this.syncDissectionControlsUI();
      });
    });

    m.querySelector('#btn-qm-phase-labels')?.addEventListener('click', (e) => {
      this.state.qmShowPhaseLabels = !this.state.qmShowPhaseLabels;
      e.currentTarget.classList.toggle('active', this.state.qmShowPhaseLabels);
      this.webglEngine?.rebuildScene();
    });

    m.querySelector('#btn-atom-live-board')?.addEventListener('click', () => {
      this.spawnLive3DAtomOnBoard();
    });

    m.querySelector('#btn-atom-stamp-board')?.addEventListener('click', () => {
      this.stampCurrentAtomToBoard();
    });
  }

  setElement(symbolOrZ) {
    this.profile = computeElementQuantumProfile(symbolOrZ);
    this.currentZ = this.profile.Z;
    this.state.bohrIsolatedShell = null;
    for (let n = 1; n <= 7; n += 1) this.state.bohrVisibleShells[n] = true;

    const hasD = this.profile.subshells.some((s) => s.l === 2);
    this.state.dissectSubshells = {
      s: true,
      p: this.profile.Z >= 5,
      d: hasD
    };

    const sel = this.modalEl?.querySelector('#select-atom-element');
    if (sel) sel.value = String(this.currentZ);

    this.syncDissectionControlsUI();
  }

  syncDissectionControlsUI() {
    const m = this.modalEl;
    if (!m) return;
    const p = this.profile;

    m.querySelectorAll('[data-atom-model]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-atom-model') === this.activeModel);
    });

    const titleEl = m.querySelector('#atom-summary-title');
    if (titleEl) {
      titleEl.textContent = `${p.Z}. ${p.name} (${p.symbol}) — ${p.category}`;
    }
    const partEl = m.querySelector('#atom-summary-particles');
    if (partEl) {
      partEl.textContent = `${p.protons}p⁺ • ${p.neutrons}n⁰ • ${p.electrons}e⁻ (${p.mass} u)`;
    }
    const cfgEl = m.querySelector('#atom-config-readout');
    if (cfgEl) {
      cfgEl.textContent = `Config: ${p.configString}`;
    }

    // Render Hund's Rule Spin-Orbital Boxes
    const hundEl = m.querySelector('#atom-hund-container');
    if (hundEl) {
      hundEl.innerHTML = p.subshells
        .slice(-6)
        .map((sub) => {
          const boxesHtml = sub.boxes
            .map((b) => {
              const arrows = `${b.up ? '↑' : ''}${b.down ? '↓' : ''}`;
              return `<div class="omni-hund-box">${arrows}</div>`;
            })
            .join('');
          return `
            <div class="omni-hund-subshell">
              <div class="omni-hund-boxes">${boxesHtml}</div>
              <span class="omni-hund-lbl">${sub.notation}</span>
            </div>
          `;
        })
        .join('');
    }

    // Render Principal Shell Toggle Chips (K–Q)
    const shellChipsEl = m.querySelector('#atom-shell-chips');
    if (shellChipsEl) {
      shellChipsEl.innerHTML = p.shells
        .map((sh) => {
          const vis = this.state.bohrVisibleShells[sh.n] !== false;
          const iso = this.state.bohrIsolatedShell === sh.n;
          return `
            <button type="button" class="omni-atom-btn ${vis ? 'active' : ''}" data-shell-toggle="${sh.n}" title="Click to toggle shell ${sh.letter} • Shift+Click to isolate only ${sh.letter}">
              <span>${sh.letter} (n=${sh.n}): ${sh.electrons}e⁻${iso ? ' (Isolated)' : ''}</span>
            </button>
          `;
        })
        .join('');

      shellChipsEl.querySelectorAll('[data-shell-toggle]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const n = Number(btn.getAttribute('data-shell-toggle'));
          if (e.shiftKey) {
            this.state.bohrIsolatedShell = this.state.bohrIsolatedShell === n ? null : n;
          } else {
            this.state.bohrIsolatedShell = null;
            this.state.bohrVisibleShells[n] = !this.state.bohrVisibleShells[n];
          }
          this.syncDissectionControlsUI();
        });
      });
    }

    m.querySelector('#atom-bohr-Only-controls')?.classList.toggle(
      'hidden',
      this.activeModel !== 'bohr'
    );
    m.querySelector('#atom-rutherford-controls')?.classList.toggle(
      'hidden',
      this.activeModel !== 'rutherford'
    );

    // Sync Quantum & Hybridization Buttons
    m.querySelectorAll('[data-hybrid]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-hybrid') === this.state.hybridMode);
    });

    const isHybrid = this.state.hybridMode && this.state.hybridMode !== 'none';
    m.querySelector('#atom-regular-lobe-controls')?.classList.toggle('hidden', isHybrid);
    m.querySelector('#atom-hybrid-lobe-controls')?.classList.toggle('hidden', !isHybrid);

    if (isHybrid) {
      const hSpec = HYBRID_ORBITAL_GEOMETRIES[this.state.hybridMode];
      const lobeBtnsEl = m.querySelector('#atom-hybrid-lobe-buttons');
      if (lobeBtnsEl && hSpec) {
        lobeBtnsEl.innerHTML = hSpec.lobes
          .map((l, idx) => {
            const on = this.state.dissectHybridLobes[idx] !== false;
            return `<button type="button" class="omni-atom-btn ${on ? 'active' : ''}" data-hyb-lobe="${idx}">${l.label}</button>`;
          })
          .join('');
        lobeBtnsEl.querySelectorAll('[data-hyb-lobe]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.getAttribute('data-hyb-lobe'));
            this.state.dissectHybridLobes[idx] = !this.state.dissectHybridLobes[idx];
            this.syncDissectionControlsUI();
          });
        });
      }
    } else {
      m.querySelectorAll('[data-subshell-toggle]').forEach((b) => {
        const k = b.getAttribute('data-subshell-toggle');
        b.classList.toggle('active', this.state.dissectSubshells[k] !== false);
      });
      m.querySelectorAll('[data-lobe-toggle]').forEach((b) => {
        const k = b.getAttribute('data-lobe-toggle');
        b.classList.toggle('active', this.state.dissectLobes[k] !== false);
      });
      m.querySelectorAll('[data-d-orb]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-d-orb') === this.state.activeDOrbital);
      });
    }

    m.querySelectorAll('[data-qm-style]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-qm-style') === this.state.qmRenderStyle);
    });

    this.webglEngine?.rebuildScene();
    this.emitLiveAtomStudioState(true);
  }

  emitLiveAtomStudioState(visible = null) {
    if (this.isApplyingRemoteAtom) return;
    this.app.atomicStudio = this;
    const isOpen =
      visible !== null
        ? Boolean(visible)
        : Boolean(this.modalEl && !this.modalEl.classList.contains('hidden'));
    window.dispatchEvent(
      new CustomEvent('omni:atom-live-state', {
        detail: {
          visible: isOpen,
          Z: this.currentZ,
          activeModel: this.activeModel,
          state: JSON.parse(JSON.stringify(this.state))
        }
      })
    );
  }

  async applyRemoteAtomStudioState(payload) {
    if (!payload) return;
    this.isApplyingRemoteAtom = true;
    try {
      if (!payload.visible) {
        this.closeStudio();
        return;
      }
      this.modalEl?.classList.remove('hidden');
      await this.webglEngine?.init();
      if (payload.state) {
        this.state = JSON.parse(JSON.stringify(payload.state));
      }
      if (payload.activeModel) {
        this.activeModel = payload.activeModel;
      }
      this.setElement(payload.Z || 6);
      this.startRenderLoop();
    } finally {
      this.isApplyingRemoteAtom = false;
    }
  }

  async openStudioForElement(symbolOrZ = 6, forcedModel = null) {
    this.modalEl?.classList.remove('hidden');
    await this.webglEngine?.init();
    this.setElement(symbolOrZ);
    if (forcedModel) {
      this.activeModel = forcedModel;
      this.syncDissectionControlsUI();
    }
    this.startRenderLoop();
    this.emitLiveAtomStudioState(true);
  }

  closeStudio() {
    this.modalEl?.classList.add('hidden');
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.emitLiveAtomStudioState(false);
  }

  startRenderLoop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    let frozenTime = 0;

    const tick = (now) => {
      if (!this.modalEl || this.modalEl.classList.contains('hidden')) {
        this.rafId = null;
        return;
      }
      this.rafId = requestAnimationFrame(tick);

      if (!this.state.paused) {
        frozenTime = (now - this.startTime) / 1000;
      }

      this.webglEngine?.renderFrame(frozenTime);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  stampCurrentAtomToBoard() {
    if (!this.stageCanvasEl || !window.fabric) return;
    const dataUrl = this.stageCanvasEl.toDataURL('image/png');
    const { fabric } = window;

    fabric.Image.fromURL(dataUrl, (imgObj) => {
      if (!imgObj) return;
      const center = getViewportCenterWorld(this.canvas);
      const centerWorldX = center.x;
      const centerWorldY = center.y;

      const scale = 0.85;
      const w = (imgObj.width || 580) * scale;
      const h = (imgObj.height || 430) * scale;

      imgObj.set({
        left: Math.round(centerWorldX - w / 2),
        top: Math.round(centerWorldY - h / 2),
        scaleX: scale,
        scaleY: scale
      });

      imgObj.__omniAllowSelect = true;
      stampOmniMetadata(imgObj, {
        omniId: generateOmniId('atom-model'),
        omniType: 'atomic-model-diagram',
        autoContrast: false
      });

      imgObj.set('atomicStudioMeta', {
        Z: this.currentZ,
        symbol: this.profile.symbol,
        activeModel: this.activeModel,
        hybridMode: this.state.hybridMode
      });

      applyObjectInteractionState(imgObj);
      this.canvas.add(imgObj);
      store.setState({ activeTool: 'select' }, 'tool:changed');
      this.canvas.setActiveObject(imgObj);
      this.canvas.requestRenderAll();
      this.boardManager.checkElasticBoundsForObject(imgObj);
      this.boardManager.updateSelectionTelemetry();
      historyManager.saveState('atom:stamped');
      this.boardManager.scheduleThumbnailUpdate();

      this.closeStudio();
      this.onToast?.(
        `Stamped ${this.profile.name} (${this.activeModel.toUpperCase()}) on Board — Double-click anytime to reopen in Atomic Studio!`
      );
    });
  }

  /**
   * Chunk 6: Spawns a live, continuously animating 3D WebGL Atomic / Orbital Viewport
   * directly onto the Fabric.js board (tracked to world coordinates like model-3d-viewer.js)[cite: 16]
   */
  async spawnLive3DAtomOnBoard() {
    const { fabric } = window;
    if (!fabric) return;
    if (!this.liveInstances) {
      this.liveInstances = this.boardInstances || new Map();
    }

    const width = 460;
    const height = 400;
    const center = getViewportCenterWorld(this.canvas);
    const cx = Math.round(center.x - width / 2);
    const cy = Math.round(center.y - height / 2);

    // Task 4: Completely invisible proxy rectangle so only the 3D Atom & Fabric selection boundary show!
    const frameRect = new fabric.Rect({
      width,
      height,
      rx: 12,
      ry: 12,
      fill: 'rgba(0, 0, 0, 0.001)',
      stroke: 'transparent',
      strokeWidth: 0,
      originX: 'center',
      originY: 'center'
    });

    const proxyGroup = new fabric.Group([frameRect], {
      left: cx,
      top: cy,
      hasControls: true,
      hasBorders: true,
      lockRotation: true,
      objectCaching: false
    });

    const omniId = generateOmniId('live-atom3d');
    stampOmniMetadata(proxyGroup, {
      omniId,
      omniType: 'atomic-live-3d',
      autoContrast: false,
      fixedStrokeWidth: true
    });

    const savedMeta = {
      isLive3D: true,
      width,
      height,
      Z: this.currentZ,
      symbol: this.profile.symbol,
      activeModel: this.activeModel,
      showBg: false,
      showAxes: false,
      state: {
        ...JSON.parse(JSON.stringify(this.state)),
        showAxes: false
      }
    };
    proxyGroup.set('atomicStudioMeta', savedMeta);
    applyObjectInteractionState(proxyGroup);

    this.canvas.add(proxyGroup);
    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.setActiveObject(proxyGroup);
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(proxyGroup);
    historyManager.saveState('atom:live3d-spawned');
    this.boardManager.scheduleThumbnailUpdate();

    this.closeStudio();
    await this.mountLiveAtomStageForProxy(proxyGroup);

    this.onToast?.(
      `Placed Borderless 3D ${this.profile.name} — Draw over it with Pen, or select it with Select Tool to Orbit/Move!`
    );
  }

  async mountLiveAtomStageForProxy(proxyObj) {
    if (!this.liveInstances) {
      this.liveInstances = this.boardInstances || new Map();
    }
    if (!proxyObj || !proxyObj.omniId || this.liveInstances.has(proxyObj.omniId)) return;
    const omniId = proxyObj.omniId;
    const meta = proxyObj.atomicStudioMeta || {};

    // Ensure proxy children have no visible box/text if restored from an older save
    if (typeof proxyObj.getObjects === 'function') {
      proxyObj.getObjects().forEach((ch, idx) => {
        if (idx === 0) {
          ch.set({ fill: 'rgba(0,0,0,0.001)', stroke: 'transparent', strokeWidth: 0 });
        } else {
          ch.set({ visible: false, opacity: 0 });
        }
      });
    }

    const instHost = {
      app: this.app,
      profile: computeElementQuantumProfile(meta.Z || meta.symbol || 6),
      activeModel: meta.activeModel || 'bohr',
      showBg: Boolean(meta.showBg),
      state: meta.state
        ? JSON.parse(JSON.stringify(meta.state))
        : { ...JSON.parse(JSON.stringify(this.state)), showAxes: false }
    };
    if (meta.showAxes !== undefined) {
      instHost.state.showAxes = Boolean(meta.showAxes);
    }

    const cardEl = document.createElement('div');
    cardEl.className = `omni-live-atom-card omni-borderless-3d ${
      instHost.showBg ? 'show-bg-box' : 'transparent-cutout'
    }`;
    cardEl.dataset.omniId = omniId;

    cardEl.innerHTML = `
      <div class="omni-live-atom-header omni-floating-3d-pill">
        <span style="display:inline-flex;align-items:center;gap:4px;color:#38bdf8;font-weight:800;font-size:11px;padding:0 4px;">
          ${instHost.profile.symbol}
        </span>
        <button type="button" class="omni-atom-btn ${instHost.activeModel === 'rutherford' ? 'active' : ''}" data-live-model="rutherford" style="height:22px;padding:0 6px;font-size:10px;">Ruth</button>
        <button type="button" class="omni-atom-btn ${instHost.activeModel === 'bohr' ? 'active' : ''}" data-live-model="bohr" style="height:22px;padding:0 6px;font-size:10px;">Bohr</button>
        <button type="button" class="omni-atom-btn ${instHost.activeModel === 'quantum' ? 'active' : ''}" data-live-model="quantum" style="height:22px;padding:0 6px;font-size:10px;">QM</button>
        <button type="button" class="omni-atom-btn" data-live-act="orbit-toggle" style="height:22px;padding:0 6px;font-size:10px;display:inline-flex;align-items:center;gap:3px;" title="Switch between Moving/Stretching on Board vs Rotating 3D Camera Angle">${VECTOR_ICONS.move}<span>Move / Orbit</span></button>
        <button type="button" class="omni-atom-btn ${instHost.state.showAxes ? 'active' : ''}" data-live-act="axes-toggle" style="height:22px;padding:0 6px;font-size:10px;display:inline-flex;align-items:center;gap:3px;" title="Show or Hide 3D X/Y/Z Axes">${VECTOR_ICONS.graph}<span>Axes</span></button>
        <button type="button" class="omni-atom-btn ${instHost.showBg ? 'active' : ''}" data-live-act="bg-toggle" style="height:22px;padding:0 6px;font-size:10px;" title="Show or Hide Dark Background Box">Bg</button>
        <button type="button" class="omni-atom-btn" data-live-act="play-toggle" style="height:22px;padding:0 6px;font-size:10px;" title="Pause / Resume Motion">${instHost.state.paused ? '▶' : '⏸'}</button>
        <button type="button" class="omni-atom-btn" data-live-act="stamp-board" style="height:22px;padding:0 6px;font-size:10px;font-weight:700;color:#38bdf8;border-color:rgba(56,189,248,0.5);display:inline-flex;align-items:center;gap:3px;" title="Paste / Stamp Current 3D Atom Snapshot directly to Canvas">${VECTOR_ICONS.camera}<span>Stamp</span></button>
        <button type="button" class="omni-atom-btn" data-live-act="open-studio" style="height:22px;padding:0 6px;font-size:10px;display:inline-flex;align-items:center;gap:3px;" title="Open Full Orbital Studio">${VECTOR_ICONS.gear}</button>
        <button type="button" class="omni-atom-btn danger" data-live-act="delete" style="height:22px;padding:0 6px;font-size:10px;font-weight:700;color:#f87171;border-color:rgba(248,113,113,0.4);" title="Delete 3D Atom Model">✕</button>
      </div>
      <div class="omni-live-atom-stage omni-live-atom-viewport" style="width:100%;height:100%;background:transparent;">
        <canvas width="460" height="400" style="width:100%;height:100%;display:block;background:transparent;"></canvas>
        <div data-live-telemetry style="display:none;"></div>
      </div>
    `;

    // Mount to document.body (like model-3d-viewer.js) so canvas container styling & grid remain pristine!
    document.body.appendChild(cardEl);

    // Header event isolation: Prevent clicks/taps on toolbar buttons from deselecting proxyObj or leaking to board canvas
    const headerEl = cardEl.querySelector('.omni-live-atom-header');
    if (headerEl) {
      ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'click', 'dblclick'].forEach((evName) => {
        headerEl.addEventListener(evName, (e) => {
          e.stopPropagation();
          if (this.canvas && proxyObj && this.canvas.getActiveObject() !== proxyObj && inst?.interactMode !== 'orbit') {
            this.canvas.setActiveObject(proxyObj);
            this.canvas.requestRenderAll();
          }
        });
      });
    }

    const canvasEl = cardEl.querySelector('canvas');
    const telemetryEl = cardEl.querySelector('[data-live-telemetry]');
    const stageEl = cardEl.querySelector('.omni-live-atom-stage');

    const engine = new AtomicWebGL3DEngine(instHost, canvasEl, telemetryEl);
    const inst = {
      omniId,
      proxyObj,
      cardEl,
      instHost,
      engine,
      interactMode: 'move', // Default 'move' lets Fabric select & drag it; clicking '3D Orbit' orbits camera
      rafId: null,
      startTime: performance.now(),
      frozenTime: 0
    };
    this.liveInstances.set(omniId, inst);

    await engine.init();

    const applyBgTransparency = () => {
      if (instHost.showBg) {
        engine.renderer?.setClearColor(0x060a12, 0.92);
        cardEl.classList.add('show-bg-box');
        cardEl.classList.remove('transparent-cutout');
      } else {
        engine.renderer?.setClearColor(0x000000, 0);
        cardEl.classList.add('transparent-cutout');
        cardEl.classList.remove('show-bg-box');
      }
      if (engine.axesGroup) {
        engine.axesGroup.visible = Boolean(instHost.state.showAxes);
      }
    };
    applyBgTransparency();

    ['wheel', 'contextmenu', 'pointerdown'].forEach((evName) => {
      stageEl.addEventListener(evName, (e) => {
        if (inst.interactMode === 'orbit' && store.getState().activeTool === 'select') {
          e.stopPropagation();
        }
      });
    });

    const syncMetaToProxy = () => {
      proxyObj.set('atomicStudioMeta', {
        ...proxyObj.atomicStudioMeta,
        Z: instHost.profile.Z,
        symbol: instHost.profile.symbol,
        activeModel: instHost.activeModel,
        showBg: instHost.showBg,
        showAxes: instHost.state.showAxes,
        state: JSON.parse(JSON.stringify(instHost.state))
      });
    };

    cardEl.querySelectorAll('[data-live-model]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        instHost.activeModel = btn.getAttribute('data-live-model');
        cardEl.querySelectorAll('[data-live-model]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        engine.rebuildScene();
        applyBgTransparency();
        syncMetaToProxy();
      });
    });

    cardEl.querySelector('[data-live-act="orbit-toggle"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const btn = e.currentTarget;
      inst.interactMode = inst.interactMode === 'orbit' ? 'move' : 'orbit';
      const isOrbit = inst.interactMode === 'orbit';
      if (engine.controls) engine.controls.enabled = isOrbit;
      btn.classList.toggle('active', isOrbit);
      btn.innerHTML = isOrbit
        ? `<span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.refresh}<span>3D Orbiting</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.move}<span>Move / Orbit</span></span>`;
      cardEl.classList.toggle('omni-orbit-active', isOrbit);
      cardEl.classList.toggle('pass-through-mode', !isOrbit);
      if (!isOrbit && proxyObj) {
        this.canvas.setActiveObject(proxyObj);
        this.canvas.requestRenderAll();
      }
      this.syncSingleLiveAtomTransform(inst);
    });

    cardEl.querySelector('[data-live-act="stamp-board"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stampCurrentAtomToBoard(inst);
    });

    cardEl.querySelector('[data-live-act="axes-toggle"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      instHost.state.showAxes = !instHost.state.showAxes;
      e.currentTarget.classList.toggle('active', instHost.state.showAxes);
      engine.rebuildScene();
      applyBgTransparency();
      syncMetaToProxy();
    });

    cardEl.querySelector('[data-live-act="bg-toggle"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      instHost.showBg = !instHost.showBg;
      e.currentTarget.classList.toggle('active', instHost.showBg);
      applyBgTransparency();
      syncMetaToProxy();
    });

    cardEl.querySelector('[data-live-act="play-toggle"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      instHost.state.paused = !instHost.state.paused;
      e.currentTarget.textContent = instHost.state.paused ? '▶' : '⏸';
      syncMetaToProxy();
    });

    cardEl.querySelector('[data-live-act="open-studio"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.state = JSON.parse(JSON.stringify(instHost.state));
      this.openStudioForElement(instHost.profile.Z, instHost.activeModel);
    });

    cardEl.querySelector('[data-live-act="delete"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.destroyLiveAtomInstance(inst.omniId, true);
    });

    this.syncSingleLiveAtomTransform(inst);

    let lastTick = 0;
    const isTouchDevice = Boolean(navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches);
    const minFrameIntervalMs = isTouchDevice ? 32 : 16; // 30fps throttle on mobile for cool battery & zero lag!

    const animateCard = (now) => {
      if (!this.liveInstances.has(omniId)) return;
      inst.rafId = requestAnimationFrame(animateCard);
      if (now - lastTick < minFrameIntervalMs) return;
      lastTick = now;
      if (!instHost.state.paused) {
        inst.frozenTime = (now - inst.startTime) / 1000;
      }
      engine.renderFrame(inst.frozenTime);
    };
    inst.rafId = requestAnimationFrame(animateCard);
  }

  stampCurrentAtomToBoard(inst) {
    if (!inst?.engine?.renderer) return;
    inst.engine.renderFrame(inst.frozenTime);
    const dataUrl = inst.engine.renderer.domElement.toDataURL('image/png');
    const { fabric } = window;
    if (!fabric) return;
    fabric.Image.fromURL(dataUrl, (imgObj) => {
      if (!imgObj) return;
      const pBr = inst.proxyObj.getBoundingRect(true, true);
      imgObj.set({
        left: Math.round(pBr.left + pBr.width + 28),
        top: Math.round(pBr.top),
        scaleX: (pBr.width / Math.max(1, imgObj.width)) * 0.95,
        scaleY: (pBr.width / Math.max(1, imgObj.width)) * 0.95
      });
      imgObj.__omniAllowSelect = true;
      stampOmniMetadata(imgObj, {
        omniId: generateOmniId('atom-snapshot'),
        omniType: 'local-image',
        autoContrast: false
      });
      applyObjectInteractionState(imgObj);
      this.canvas.add(imgObj);
      this.canvas.setActiveObject(imgObj);
      this.canvas.requestRenderAll();
      historyManager.saveState('atom:snapshot-stamped');
      this.boardManager.scheduleThumbnailUpdate();
      if (this.onToast) {
        this.onToast(`Pasted ${inst.instHost.profile.name || 'Atom'} 3D snapshot to Canvas!`);
      }
    });
  }

  syncSingleLiveAtomTransform(inst) {
    const { proxyObj, cardEl } = inst;
    if (!proxyObj || !this.canvas.getObjects().includes(proxyObj)) {
      this.destroyLiveAtomInstance(inst.omniId, false);
      return;
    }
    if (!proxyObj.visible) {
      cardEl.classList.add('hidden');
      return;
    }
    cardEl.classList.remove('hidden');

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();

    proxyObj.setCoords();
    const worldBr = proxyObj.getBoundingRect(true, true);

    const screenLeft = rect.left + (worldBr.left * zoom + vpt[4]);
    const screenTop = rect.top + (worldBr.top * zoom + vpt[5]);
    const screenW = Math.max(260, Math.round(worldBr.width * zoom));
    const screenH = Math.max(200, Math.round(worldBr.height * zoom));

    inst.engine?.setDimensions(screenW, screenH);

    const isSelectTool = store.getState().activeTool === 'select';
    const isOrbit = inst.interactMode === 'orbit';
    const isSelected = isOrbit || (this.canvas.getActiveObject() === proxyObj);

    // Show the floating control pill when selected OR when in 3D orbit mode
    cardEl.classList.toggle('is-selected-on-board', Boolean(isSelectTool && isSelected));

    // Only capture pointer inside the 3D stage when Select Tool is active AND user toggled '3D Orbiting'
    const allowStageOrbit = Boolean(isSelectTool && isOrbit);
    cardEl.classList.toggle('pass-through-mode', !allowStageOrbit);
    cardEl.classList.toggle('omni-orbit-active', allowStageOrbit);
    if (inst.engine?.controls) {
      inst.engine.controls.enabled = allowStageOrbit;
    }

    cardEl.style.left = `${Math.round(screenLeft)}px`;
    cardEl.style.top = `${Math.round(screenTop)}px`;
    cardEl.style.width = `${screenW}px`;
    cardEl.style.height = `${screenH}px`;
  }

  destroyLiveAtomInstance(omniId, removeFromCanvas = false) {
    if (!this.liveInstances) return;
    const inst = this.liveInstances.get(omniId);
    if (!inst) return;
    if (inst.rafId) cancelAnimationFrame(inst.rafId);
    try {
      inst.engine?.controls?.dispose();
      inst.engine?.renderer?.dispose();
    } catch (_) {}
    inst.cardEl?.remove();
    document.querySelectorAll(`.omni-live-atom-card[data-omni-id="${omniId}"]`).forEach((el) => el.remove());
    this.liveInstances.delete(omniId);

    if (removeFromCanvas && inst.proxyObj && this.canvas.getObjects().includes(inst.proxyObj)) {
      this.canvas.remove(inst.proxyObj);
      this.canvas.requestRenderAll();
      historyManager.saveState('atom:live3d-deleted');
      this.boardManager.scheduleThumbnailUpdate();
    }

    const remaining3D = document.querySelectorAll('.omni-live-atom-card, .omni-3d-card').length;
    document.body.classList.toggle('omni-has-live-3d', remaining3D > 0);
    const container = this.boardManager?.boardCanvasEl?.closest('.canvas-container');
    if (container) {
      container.style.backgroundColor = 'transparent';
      container.style.background = 'transparent';
    }
    this.boardManager?.gridRenderer?.render?.();
  }

  destroyAllLiveAtomInstances() {
    if (this.liveInstances) {
      this.liveInstances.forEach((inst) => {
        if (inst.rafId) cancelAnimationFrame(inst.rafId);
        try {
          inst.engine?.controls?.dispose();
          inst.engine?.renderer?.dispose();
        } catch (_) {}
        inst.cardEl?.remove();
      });
      this.liveInstances.clear();
    }
    document.querySelectorAll('.omni-live-atom-card').forEach((el) => el.remove());
    const remaining3D = document.querySelectorAll('.omni-3d-card').length;
    document.body.classList.toggle('omni-has-live-3d', remaining3D > 0);
    const container = this.boardManager?.boardCanvasEl?.closest('.canvas-container');
    if (container) {
      container.style.backgroundColor = 'transparent';
      container.style.background = 'transparent';
    }
    this.boardManager?.gridRenderer?.render?.();
  }

  syncAllBoardInstances() {
    if (!this.canvas) return;
    const objs = this.canvas.getObjects();
    objs.forEach((obj) => {
      if (obj && obj.omniType === 'atomic-live-3d' && obj.atomicStudioMeta?.isLive3D) {
        this.mountLiveAtomStageForProxy(obj);
      }
    });
    this.canvas.requestRenderAll();
  }

  bindBoardInstancesSync() {
    if (this._boardSyncBound) return;
    this._boardSyncBound = true;
    if (!this.liveInstances) {
      this.liveInstances = this.boardInstances || new Map();
    }

    this.canvas.on('after:render', () => {
      this.liveInstances.forEach((inst) => this.syncSingleLiveAtomTransform(inst));
    });

    this.canvas.on('object:added', (opt) => {
      const obj = opt.target;
      if (obj && obj.omniType === 'atomic-live-3d' && obj.atomicStudioMeta?.isLive3D) {
        this.mountLiveAtomStageForProxy(obj);
      }
    });

    this.canvas.on('object:removed', (opt) => {
      const obj = opt.target;
      if (obj && obj.omniId && this.liveInstances.has(obj.omniId)) {
        this.destroyLiveAtomInstance(obj.omniId, false);
      }
    });

    store.on('page:switching', () => this.destroyAllLiveAtomInstances());
    store.on('page:switched', () => this.syncAllBoardInstances());
  }

  bindCanvasDoubleClickRestore() {
    this.bindBoardInstancesSync();

    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (target && target.atomicStudioMeta) {
        const meta = target.atomicStudioMeta;
        if (meta.state) {
          this.state = JSON.parse(JSON.stringify(meta.state));
        } else if (meta.hybridMode) {
          this.state.hybridMode = meta.hybridMode;
        }
        this.openStudioForElement(meta.Z || meta.symbol || 6, meta.activeModel || 'bohr');
      }
    });
  }
}

export function initAtomicOrbitalStudio(omniApp) {
  return new AtomicOrbitalStudioFeature(omniApp);
}

export default initAtomicOrbitalStudio;