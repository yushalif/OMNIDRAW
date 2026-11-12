/**
 * OmniBoard PWA — Module 2: The Multi-Tier STEM Formula Vault & Engine
 * (`js/features/stem-formula-vault.js`)
 *
 * Upgrades & Fixes:
 *  1. Professional Typeset Math Rendering in Vault Cards:
 *     - Renders every formula in `.omni-formula-latex-box` as true typeset SVG mathematics via MathJax
 *       (`tex2svgPromise`), with an instant 2D HTML math fallback (stacked fractions, radicals, integrals,
 *       Greek letters, subscripts/superscripts) so raw `$$...$$` LaTeX code is never shown.
 *     - Formats variable definitions (`\theta`, `\Delta U`, `(x_1, y_1)`, `\mathbf{u}`) into clean readable symbols.
 *  2. Self-Contained "Place on Board" + Instant Click-to-Edit in LaTeX Math Tool:
 *     - Places any formula directly onto the active Fabric.js canvas as a genuine `omniType: 'latex-math'`
 *       vector SVG object without failing on "LaTeX Math module required".
 *     - Clicking (without dragging) or double-clicking any placed formula on the board immediately opens
 *       the on-canvas LaTeX Math Editor Ribbon so you can modify the formula in place.
 *  3. Inline Card Edit, Delete & IndexedDB (Dexie.js) + LocalStorage Persistence:
 *     - Edit or delete any formula card directly inside the Vault modal.
 *     - Stores custom, edited, and imported formula packs in IndexedDB (`OmniBoardFormulaVaultDB`) with localStorage mirror.
 */

import { store, resolveAutoContrastColor, NEUTRAL_DARK_INK } from '../core/state.js';
import { historyManager } from '../core/history.js';
import { getViewportCenterWorld } from '../core/utils.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId
} from '../canvas/custom-objects.js';

const MATHJAX_SVG_CDN = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js';
const CUSTOM_FORMULAS_STORAGE_KEY = 'omniboard_custom_formulas_v1';
const DELETED_PRELOADED_STORAGE_KEY = 'omniboard_deleted_preloaded_v1';

const FORMULA_VAULT_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/><path d="M6 6h10"/><path d="M6 10h10"/><path d="M6 14h6"/><path d="M12 18h8"/></svg>`;

export const PRELOADED_STEM_FORMULAS = [
  // --- PHYSICS ---
  {
    id: 'phys-mech-1',
    subject: 'Physics',
    tier: 'SSC',
    topic: 'Mechanics',
    name: "Newton's Second Law of Motion",
    latexString: 'F = m \\cdot a',
    variables: { F: 'Force (N)', m: 'Mass (kg)', a: 'Acceleration (m/s²)' },
    tags: ['force', 'mass', 'acceleration', 'newton']
  },
  {
    id: 'phys-mech-2',
    subject: 'Physics',
    tier: 'HSC',
    topic: 'Mechanics',
    name: 'Kinematic Equation of Motion',
    latexString: 's = ut + \\frac{1}{2}at^2',
    variables: { s: 'Displacement (m)', u: 'Initial velocity (m/s)', t: 'Time (s)', a: 'Acceleration (m/s²)' },
    tags: ['kinematics', 'displacement', 'velocity']
  },
  {
    id: 'phys-mech-3',
    subject: 'Physics',
    tier: "Bachelor's",
    topic: 'Mechanics',
    name: 'Navier-Stokes Equation (Incompressible)',
    latexString: '\\rho \\left(\\frac{\\partial \\mathbf{u}}{\\partial t} + \\mathbf{u} \\cdot \\nabla \\mathbf{u}\\right) = -\\nabla p + \\mu \\nabla^2 \\mathbf{u} + \\mathbf{f}',
    variables: { '\\rho': 'Fluid density', '\\mathbf{u}': 'Velocity vector', p: 'Pressure', '\\mu': 'Dynamic viscosity', '\\mathbf{f}': 'Body force' },
    tags: ['fluid', 'navier-stokes', 'momentum', 'calculus']
  },
  {
    id: 'phys-thermo-1',
    subject: 'Physics',
    tier: 'HSC',
    topic: 'Thermodynamics',
    name: 'First Law of Thermodynamics',
    latexString: '\\Delta U = Q - W',
    variables: { '\\Delta U': 'Change in internal energy (J)', Q: 'Heat added (J)', W: 'Work done by system (J)' },
    tags: ['thermodynamics', 'energy', 'heat', 'work']
  },
  {
    id: 'phys-optics-1',
    subject: 'Physics',
    tier: 'HSC',
    topic: 'Optics',
    name: "Lens Maker's Equation",
    latexString: '\\frac{1}{f} = (n - 1) \\left(\\frac{1}{R_1} - \\frac{1}{R_2}\\right)',
    variables: { f: 'Focal length', n: 'Refractive index', R_1: 'Radius of curvature 1', R_2: 'Radius of curvature 2' },
    tags: ['optics', 'lens', 'refraction', 'focal length']
  },
  {
    id: 'phys-quantum-1',
    subject: 'Physics',
    tier: "Bachelor's",
    topic: 'Quantum Mechanics',
    name: 'Time-Dependent Schrödinger Equation',
    latexString: 'i\\hbar \\frac{\\partial}{\\partial t} \\Psi(\\mathbf{r}, t) = \\hat{H} \\Psi(\\mathbf{r}, t)',
    variables: { '\\hbar': 'Reduced Planck constant', '\\Psi': 'Wavefunction', '\\hat{H}': 'Hamiltonian operator' },
    tags: ['quantum', 'schrodinger', 'wavefunction', 'hamiltonian']
  },

  // --- CHEMISTRY ---
  {
    id: 'chem-stoi-1',
    subject: 'Chemistry',
    tier: 'SSC',
    topic: 'Stoichiometry',
    name: 'Ideal Gas Law',
    latexString: 'P \\cdot V = n \\cdot R \\cdot T',
    variables: { P: 'Pressure (Pa / atm)', V: 'Volume (L / m³)', n: 'Moles (mol)', R: 'Ideal gas constant', T: 'Temperature (K)' },
    tags: ['gas', 'pressure', 'volume', 'temperature']
  },
  {
    id: 'chem-thermo-1',
    subject: 'Chemistry',
    tier: 'HSC',
    topic: 'Thermodynamics',
    name: 'Gibbs Free Energy',
    latexString: '\\Delta G = \\Delta H - T \\Delta S',
    variables: { '\\Delta G': 'Gibbs free energy change (kJ/mol)', '\\Delta H': 'Enthalpy change', T: 'Temperature (K)', '\\Delta S': 'Entropy change' },
    tags: ['gibbs', 'enthalpy', 'entropy', 'spontaneity']
  },
  {
    id: 'chem-electro-1',
    subject: 'Chemistry',
    tier: 'HSC',
    topic: 'Electrochemistry',
    name: 'Nernst Equation',
    latexString: 'E = E^{\\circ} - \\frac{RT}{nF} \\ln Q',
    variables: { E: 'Cell potential (V)', 'E^{\\circ}': 'Standard cell potential', R: 'Gas constant', T: 'Temperature (K)', n: 'Moles of electrons', F: 'Faraday constant', Q: 'Reaction quotient' },
    tags: ['electrochemistry', 'nernst', 'potential', 'cells']
  },
  {
    id: 'chem-organic-1',
    subject: 'Chemistry',
    tier: "Bachelor's",
    topic: 'Organic Reaction Mechanisms',
    name: 'Arrhenius Equation',
    latexString: 'k = A \\exp\\left(-\\frac{E_a}{RT}\\right)',
    variables: { k: 'Rate constant', A: 'Pre-exponential factor', E_a: 'Activation energy', R: 'Gas constant', T: 'Temperature (K)' },
    tags: ['kinetics', 'arrhenius', 'activation energy', 'rate constant']
  },

  // --- MATHEMATICS ---
  {
    id: 'math-alg-1',
    subject: 'Mathematics',
    tier: 'SSC',
    topic: 'Algebra',
    name: 'Quadratic Formula',
    latexString: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    variables: { x: 'Roots / Solutions', a: 'Coefficient of x²', b: 'Coefficient of x', c: 'Constant term' },
    tags: ['algebra', 'quadratic', 'roots', 'polynomial']
  },
  {
    id: 'math-calc-1',
    subject: 'Mathematics',
    tier: 'HSC',
    topic: 'Differential Calculus',
    name: 'Derivative Product Rule',
    latexString: '\\frac{d}{dx}[u \\cdot v] = u \\frac{dv}{dx} + v \\frac{du}{dx}',
    variables: { u: 'First differentiable function', v: 'Second differentiable function', x: 'Independent variable' },
    tags: ['calculus', 'derivative', 'product rule']
  },
  {
    id: 'math-calc-2',
    subject: 'Mathematics',
    tier: 'HSC',
    topic: 'Integral Calculus',
    name: 'Integration by Parts',
    latexString: '\\int u \\, dv = u \\cdot v - \\int v \\, du',
    variables: { u: 'Function to differentiate', dv: 'Differential element to integrate' },
    tags: ['calculus', 'integration', 'parts']
  },
  {
    id: 'math-coord-1',
    subject: 'Mathematics',
    tier: 'HSC',
    topic: 'Coordinate Geometry',
    name: 'Distance Between Two Points',
    latexString: 'd = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}',
    variables: { d: 'Euclidean distance', '(x_1, y_1)': 'First point', '(x_2, y_2)': 'Second point' },
    tags: ['geometry', 'distance', 'coordinates']
  },
  {
    id: 'math-ode-1',
    subject: 'Mathematics',
    tier: "Bachelor's",
    topic: 'Ordinary Differential Equations',
    name: "Euler's Formula",
    latexString: 'e^{i\\theta} = \\cos\\theta + i\\sin\\theta',
    variables: { e: "Euler's number", i: 'Imaginary unit', '\\theta': 'Angle (radians)' },
    tags: ['complex', 'euler', 'trigonometry', 'exponential']
  }
];

function ensureMathPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('mathMeta')) {
    CUSTOM_FABRIC_PROPS.push('mathMeta');
  }
}

export function cleanRawLatexString(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw.trim();
  if (s.startsWith('$$') && s.endsWith('$$') && s.length > 4) {
    s = s.slice(2, -2).trim();
  } else if (s.startsWith('$') && s.endsWith('$') && s.length > 2) {
    s = s.slice(1, -1).trim();
  } else if (
    (s.startsWith('\\[') && s.endsWith('\\]')) ||
    (s.startsWith('\\(') && s.endsWith('\\)'))
  ) {
    s = s.slice(2, -2).trim();
  }
  return s;
}

const GREEK_AND_SYMBOL_MAP = {
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\delta': 'δ',
  '\\varepsilon': 'ε',
  '\\epsilon': 'ϵ',
  '\\zeta': 'ζ',
  '\\eta': 'η',
  '\\theta': 'θ',
  '\\iota': 'ι',
  '\\kappa': 'κ',
  '\\lambda': 'λ',
  '\\mu': 'μ',
  '\\nu': 'ν',
  '\\xi': 'ξ',
  '\\pi': 'π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\tau': 'τ',
  '\\phi': 'ϕ',
  '\\varphi': 'φ',
  '\\chi': 'χ',
  '\\psi': 'ψ',
  '\\omega': 'ω',
  '\\Gamma': 'Γ',
  '\\Delta': 'Δ',
  '\\Theta': 'Θ',
  '\\Lambda': 'Λ',
  '\\Xi': 'Ξ',
  '\\Pi': 'Π',
  '\\Sigma': 'Σ',
  '\\Phi': 'Φ',
  '\\Psi': 'Ψ',
  '\\Omega': 'Ω',
  '\\hbar': 'ℏ',
  '\\partial': '∂',
  '\\nabla': '∇',
  '\\infty': '∞',
  '\\pm': '±',
  '\\mp': '∓',
  '\\times': '×',
  '\\div': '÷',
  '\\cdot': '·',
  '\\leq': '≤',
  '\\geq': '≥',
  '\\neq': '≠',
  '\\approx': '≈',
  '\\equiv': '≡',
  '\\propto': '∝',
  '\\int': '∫',
  '\\iint': '∬',
  '\\oint': '∮',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\rightarrow': '→',
  '\\to': '→',
  '\\leftarrow': '←',
  '\\Rightarrow': '⇒',
  '\\Leftrightarrow': '⇔',
  '\\rightleftharpoons': '⇌',
  '\\circ': '°'
};

export function formatVariableKeyHTML(rawKey) {
  if (!rawKey) return '';
  let s = cleanRawLatexString(String(rawKey))
    .replace(/\\mathbf\{([^{}]+)\}/g, '<b>$1</b>')
    .replace(/\\vec\{([^{}]+)\}/g, '$1⃗')
    .replace(/\\hat\{([^{}]+)\}/g, '$1̂')
    .replace(/\\bar\{([^{}]+)\}/g, '$1̄')
    .replace(/\^\{\\circ\}/g, '°')
    .replace(/\^\\circ/g, '°');

  Object.entries(GREEK_AND_SYMBOL_MAP).forEach(([k, v]) => {
    s = s.split(k).join(v);
  });

  s = s
    .replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>')
    .replace(/_([a-zA-Z0-9])/g, '<sub>$1</sub>')
    .replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>')
    .replace(/\^([a-zA-Z0-9+-])/g, '<sup>$1</sup>')
    .replace(/\\,/g, ' ');

  return s;
}

export function renderInstant2DMathHTML(rawLatex) {
  let s = cleanRawLatexString(rawLatex);
  if (!s) return '';

  s = s
    .replace(/\\left\s*([([\]{}|])/g, '$1')
    .replace(/\\right\s*([([\]{}|])/g, '$1')
    .replace(/\\mathbf\{([^{}]+)\}/g, '<b>$1</b>')
    .replace(/\\mathrm\{([^{}]+)\}/g, '$1')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/\\vec\{([^{}]+)\}/g, '<span class="omni-math-vec">$1</span>')
    .replace(/\\hat\{([^{}]+)\}/g, '$1&#770;')
    .replace(/\\exp\b/g, 'exp')
    .replace(/\\ln\b/g, 'ln')
    .replace(/\\log\b/g, 'log')
    .replace(/\\sin\b/g, 'sin')
    .replace(/\\cos\b/g, 'cos')
    .replace(/\\tan\b/g, 'tan');

  for (let pass = 0; pass < 3; pass += 1) {
    s = s.replace(
      /\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g,
      '<span class="omni-m-sqrt"><sup class="omni-m-root">$1</sup>√<span class="omni-m-rad">$2</span></span>'
    );
    s = s.replace(
      /\\sqrt\{([^{}]+)\}/g,
      '<span class="omni-m-sqrt">√<span class="omni-m-rad">$1</span></span>'
    );
  }

  for (let pass = 0; pass < 4; pass += 1) {
    s = s.replace(
      /\\frac\{([^{}]+)\}\{([^{}]+)\}/g,
      '<span class="omni-m-frac"><span class="omni-m-num">$1</span><span class="omni-m-den">$2</span></span>'
    );
  }

  Object.entries(GREEK_AND_SYMBOL_MAP).forEach(([latexCmd, uniSym]) => {
    const escaped = latexCmd.replace(/\\/g, '\\\\');
    s = s.replace(new RegExp(`${escaped}(?![a-zA-Z])`, 'g'), uniSym);
  });

  s = s
    .replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>')
    .replace(/\^([a-zA-Z0-9°+-])/g, '<sup>$1</sup>')
    .replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>')
    .replace(/_([a-zA-Z0-9+-])/g, '<sub>$1</sub>')
    .replace(/\\,/g, '&thinsp;')
    .replace(/\\;/g, '&ensp;')
    .replace(/\\quad/g, '&emsp;');

  return `<span class="omni-m-expr">${s}</span>`;
}

function injectFormulaVaultStyles() {
  document.getElementById('omniboard-formula-vault-styles')?.remove();
  const style = document.createElement('style');
  style.id = 'omniboard-formula-vault-styles';
  style.textContent = `
    .omni-vault-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9800;
      background: rgba(2, 6, 23, 0.76);
      display: flex;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(8px);
      font-family: Inter, system-ui, sans-serif;
    }
    .omni-vault-modal-backdrop.hidden {
      display: none !important;
    }

    .omni-vault-card {
      width: min(940px, 95vw);
      height: 86vh;
      background: var(--bg-panel, #0f172a);
      color: var(--text-primary, #f8fafc);
      border: 1.5px solid var(--border-subtle, #334155);
      border-radius: 20px;
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.75);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .omni-vault-header {
      padding: 14px 20px;
      background: rgba(15, 23, 42, 0.9);
      border-bottom: 1px solid var(--border-subtle, #334155);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-shrink: 0;
    }

    .omni-vault-search-row {
      padding: 12px 20px;
      background: rgba(15, 23, 42, 0.45);
      border-bottom: 1px solid rgba(148, 163, 184, 0.18);
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      flex-shrink: 0;
    }

    .omni-vault-search-input {
      flex: 1;
      min-width: 220px;
      background: #090d16;
      color: #f8fafc;
      border: 1px solid #334155;
      border-radius: 9px;
      padding: 8px 12px;
      font-size: 13px;
      font-weight: 600;
      outline: none;
      user-select: text !important;
      -webkit-user-select: text !important;
    }
    .omni-vault-search-input:focus {
      border-color: #38bdf8;
    }

    .omni-vault-select {
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #334155;
      border-radius: 9px;
      padding: 8px 10px;
      font-size: 12px;
      font-weight: 700;
      outline: none;
      cursor: pointer;
    }

    .omni-vault-body {
      flex: 1;
      padding: 16px 20px;
      overflow-y: auto;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 14px;
      align-content: start;
    }

    .omni-formula-tile {
      background: rgba(15, 23, 42, 0.65);
      border: 1.5px solid var(--border-subtle, #334155);
      border-radius: 14px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: all 0.15s ease;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
    }
    .omni-formula-tile:hover {
      border-color: #38bdf8;
      transform: translateY(-2px);
    }

    .omni-formula-tile-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }

    .omni-formula-badge {
      font-size: 9.5px;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 5px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .omni-formula-badge.physics { background: rgba(59, 130, 246, 0.25); color: #93c5fd; border: 1px solid #3b82f6; }
    .omni-formula-badge.chemistry { background: rgba(34, 197, 94, 0.25); color: #86efac; border: 1px solid #22c55e; }
    .omni-formula-badge.math { background: rgba(168, 85, 247, 0.25); color: #d8b4fe; border: 1px solid #a855f7; }

    .omni-formula-tier-badge {
      background: rgba(148, 163, 184, 0.18);
      color: #cbd5e1;
      font-size: 9px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 5px;
    }

    .omni-formula-title {
      font-size: 13.5px;
      font-weight: 800;
      color: #f8fafc;
      line-height: 1.25;
    }

    .omni-formula-latex-box {
      background: #090d16;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 12px 10px;
      min-height: 54px;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      font-family: "STIX Two Text", "Cambria Math", "Latin Modern Math", Georgia, serif;
      font-size: 18px;
      color: #38bdf8;
      overflow-x: auto;
    }

    .omni-formula-latex-box svg {
      max-width: 100%;
      height: auto;
      max-height: 56px;
      color: #38bdf8;
      fill: currentColor;
    }

    .omni-m-expr {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: center;
      gap: 2px;
      font-family: "STIX Two Text", "Cambria Math", Georgia, serif;
      font-size: 18px;
      color: #38bdf8;
      line-height: 1.2;
    }
    .omni-m-frac {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      vertical-align: middle;
      margin: 0 3px;
      font-size: 0.88em;
      line-height: 1.05;
    }
    .omni-m-num {
      border-bottom: 1.5px solid #38bdf8;
      padding: 0 4px 2px;
    }
    .omni-m-den {
      padding: 2px 4px 0;
    }
    .omni-m-sqrt {
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
    }
    .omni-m-rad {
      border-top: 1.5px solid #38bdf8;
      padding: 1px 3px 0;
    }
    .omni-m-root {
      font-size: 0.65em;
      margin-right: -2px;
      margin-bottom: 6px;
    }
    .omni-math-vec {
      text-decoration: overline;
      font-weight: 700;
    }

    .omni-formula-vars {
      font-size: 11px;
      color: #94a3b8;
      line-height: 1.4;
      background: rgba(15, 23, 42, 0.45);
      padding: 6px 8px;
      border-radius: 6px;
    }
    .omni-formula-vars strong {
      color: #e2e8f0;
      font-family: "STIX Two Text", "Cambria Math", Georgia, serif;
      font-weight: 700;
    }

    .omni-formula-actions-row {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: auto;
      padding-top: 4px;
    }

    .omni-vault-btn {
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #475569;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition: all 0.12s ease;
    }
    .omni-vault-btn:hover {
      border-color: #38bdf8;
      background: #334155;
    }
    .omni-vault-btn.primary {
      background: #2563eb;
      border-color: #60a5fa;
      color: #ffffff;
    }
    .omni-vault-btn.success {
      background: #059669;
      border-color: #34d399;
      color: #ffffff;
    }

    .omni-vault-icon-btn {
      padding: 6px 9px;
      min-width: 34px;
      flex-shrink: 0;
    }
    .omni-vault-icon-btn.danger:hover {
      background: rgba(239, 68, 68, 0.22);
      border-color: #f87171;
      color: #fca5a5;
    }

    .omni-custom-editor-box {
      background: rgba(15, 23, 42, 0.95);
      border: 1.5px solid #38bdf8;
      border-radius: 16px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .omni-custom-editor-box.hidden {
      display: none !important;
    }
  `;
  document.head.appendChild(style);
}

export class StemFormulaVaultFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.onToast = omniApp.showStatusToast;

    this.editingFormulaId = null;
    this.deletedPreloadedIds = new Set(
      JSON.parse(localStorage.getItem(DELETED_PRELOADED_STORAGE_KEY) || '[]')
    );
    this.formulas = PRELOADED_STEM_FORMULAS.filter(
      (f) => !this.deletedPreloadedIds.has(f.id)
    );

    this.searchQuery = '';
    this.subjectFilter = 'All';
    this.tierFilter = 'All';
    this.db = null;
    this.svgCache = new Map();

    ensureMathPropsRegistered();
    injectFormulaVaultStyles();
    this.ensureMathJaxLoaded();
    this.initVaultIndexedDB();
    this.injectUIControls();
    this.buildFormulaVaultModal();
    this.bindBoardFormulaClickToEdit();
  }

  async ensureMathJaxLoaded() {
    if (window.MathJax && typeof window.MathJax.tex2svgPromise === 'function') {
      return true;
    }
    if (!window.MathJax) {
      window.MathJax = {
        tex: {
          inlineMath: [['$', '$'], ['\\(', '\\)']],
          packages: { '[+]': ['ams', 'newcommand', 'autoload'] }
        },
        svg: { fontCache: 'none' },
        startup: { typeset: false }
      };
    }
    if (!document.getElementById('omniboard-mathjax-js')) {
      await new Promise((resolve) => {
        const script = document.createElement('script');
        script.id = 'omniboard-mathjax-js';
        script.src = MATHJAX_SVG_CDN;
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.head.appendChild(script);
      });
    }
    for (let i = 0; i < 25; i += 1) {
      if (window.MathJax && typeof window.MathJax.tex2svgPromise === 'function') {
        this.typesetVisibleFormulaBoxes();
        return true;
      }
      await new Promise((r) => setTimeout(r, 120));
    }
    return false;
  }

  async initVaultIndexedDB() {
    this.loadCustomFormulasFromLocalStorage();
    if (window.Dexie) {
      try {
        this.db = new window.Dexie('OmniBoardFormulaVaultDB');
        this.db.version(1).stores({
          formulas: 'id, subject, tier, topic, name'
        });
        const storedInIdb = await this.db.formulas.toArray();
        if (Array.isArray(storedInIdb) && storedInIdb.length > 0) {
          this.mergeImportedFormulas(storedInIdb, false);
        } else {
          const customOrEdited = this.getPersistedFormulasList();
          if (customOrEdited.length > 0) {
            await this.db.formulas.bulkPut(customOrEdited);
          }
        }
      } catch (err) {
        console.warn('[OmniBoard Formula Vault] IndexedDB fallback to localStorage:', err);
      }
    }
    this.renderFormulaGrid();
  }

  getPersistedFormulasList() {
    return this.formulas.filter((f) => {
      const orig = PRELOADED_STEM_FORMULAS.find((p) => p.id === f.id);
      if (!orig) return true;
      return JSON.stringify(orig) !== JSON.stringify(f);
    });
  }

  loadCustomFormulasFromLocalStorage() {
    try {
      const raw = localStorage.getItem(CUSTOM_FORMULAS_STORAGE_KEY);
      if (raw) {
        const custom = JSON.parse(raw);
        if (Array.isArray(custom)) {
          this.mergeImportedFormulas(custom, false);
        }
      }
    } catch (_) {}
  }

  async persistCustomFormulas() {
    const toPersist = this.getPersistedFormulasList();
    try {
      localStorage.setItem(CUSTOM_FORMULAS_STORAGE_KEY, JSON.stringify(toPersist));
      localStorage.setItem(
        DELETED_PRELOADED_STORAGE_KEY,
        JSON.stringify([...this.deletedPreloadedIds])
      );
    } catch (_) {}
    if (this.db) {
      try {
        await this.db.formulas.clear();
        if (toPersist.length > 0) {
          await this.db.formulas.bulkPut(toPersist);
        }
      } catch (_) {}
    }
  }

  normalizeFormulaRecord(rawItem, idx = 0) {
    if (!rawItem || typeof rawItem !== 'object') return null;
    const rawLatex = cleanRawLatexString(
      rawItem.latexString || rawItem.latex || rawItem.formula || rawItem.equation || ''
    );
    const name = String(rawItem.name || rawItem.title || '').trim();
    if (!name || !rawLatex) return null;

    let subject = String(rawItem.subject || 'Physics').trim();
    if (/^math/i.test(subject)) subject = 'Mathematics';
    else if (/^chem/i.test(subject)) subject = 'Chemistry';
    else if (/^phys/i.test(subject)) subject = 'Physics';

    let tier = String(rawItem.tier || rawItem.level || 'HSC').trim();
    if (/^ssc|secondary|9|10|o-?level/i.test(tier)) tier = 'SSC';
    else if (/^hsc|higher secondary|11|12|a-?level/i.test(tier)) tier = 'HSC';
    else if (/^bachelor|undergrad|uni|college|bsc/i.test(tier)) tier = "Bachelor's";

    const topic = String(rawItem.topic || rawItem.chapter || 'General').trim();

    let variables = {};
    if (rawItem.variables && typeof rawItem.variables === 'object' && !Array.isArray(rawItem.variables)) {
      variables = { ...rawItem.variables };
    }

    const tags = Array.isArray(rawItem.tags)
      ? rawItem.tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean)
      : [subject.toLowerCase(), topic.toLowerCase()];

    const id =
      String(rawItem.id || '').trim() ||
      `custom-${subject.toLowerCase().slice(0, 4)}-${Date.now()}-${idx}`;

    return {
      id,
      subject,
      tier,
      topic,
      name,
      latexString: rawLatex,
      variables,
      tags
    };
  }

  mergeImportedFormulas(rawList, saveAfter = true) {
    if (!Array.isArray(rawList)) return 0;
    let addedOrUpdatedCount = 0;

    rawList.forEach((item, idx) => {
      const normalized = this.normalizeFormulaRecord(item, idx);
      if (!normalized) return;

      if (this.deletedPreloadedIds.has(normalized.id) && !saveAfter) {
        return;
      }
      this.deletedPreloadedIds.delete(normalized.id);

      const existingIdx = this.formulas.findIndex(
        (f) =>
          f.id === normalized.id ||
          (f.name.toLowerCase() === normalized.name.toLowerCase() &&
            cleanRawLatexString(f.latexString) === normalized.latexString)
      );

      if (existingIdx >= 0) {
        this.formulas[existingIdx] = {
          ...this.formulas[existingIdx],
          ...normalized
        };
      } else {
        this.formulas.push(normalized);
      }
      addedOrUpdatedCount += 1;
    });

    if (saveAfter && addedOrUpdatedCount > 0) {
      this.persistCustomFormulas();
    }
    return addedOrUpdatedCount;
  }

  injectUIControls() {
    const moreTray = document.getElementById('omni-more-tools-tray');
    if (moreTray && !document.getElementById('btn-more-formula-vault')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-more-formula-vault';
      btn.className = 'omni-more-tray-item';
      btn.innerHTML = `
        <span class="omni-more-item-left">${FORMULA_VAULT_SVG}<span>STEM Formula Vault</span></span>
        <span class="omni-more-shortcut">VAULT</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        moreTray.classList.add('hidden');
        this.openFormulaVaultModal();
      });
      moreTray.appendChild(btn);
    }
  }

  buildFormulaVaultModal() {
    document.getElementById('omni-formula-vault-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'omni-formula-vault-modal';
    modal.className = 'omni-vault-modal-backdrop hidden';

    modal.innerHTML = `
      <div class="omni-vault-card" role="dialog" aria-label="STEM Formula Vault">
        <div class="omni-vault-header">
          <div style="font-size:16px;font-weight:900;display:flex;align-items:center;gap:8px;color:#38bdf8;">
            ${FORMULA_VAULT_SVG}
            <span>Multi-Tier STEM Formula Vault &amp; Engine</span>
          </div>
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <button type="button" class="omni-vault-btn primary" id="btn-vault-new">+ Custom Formula</button>
            <button type="button" class="omni-vault-btn" id="btn-vault-export" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.upload}<span>Export .json</span></button>
            <button type="button" class="omni-vault-btn" id="btn-vault-import" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.download}<span>Import .json</span></button>
            <button type="button" class="omni-vault-btn" data-vault-close>✕</button>
          </div>
        </div>

        <!-- Search & Filter Bar -->
        <div class="omni-vault-search-row">
          <input type="text" id="vault-search-input" class="omni-vault-search-input" placeholder="Search formula name, keyword, or math symbol (e.g. Newton, Entropy, Navier)..." />
          <select id="vault-subject-filter" class="omni-vault-select">
            <option value="All">All Subjects</option>
            <option value="Physics">Physics</option>
            <option value="Chemistry">Chemistry</option>
            <option value="Mathematics">Mathematics</option>
          </select>
          <select id="vault-tier-filter" class="omni-vault-select">
            <option value="All">All Tiers</option>
            <option value="SSC">SSC</option>
            <option value="HSC">HSC</option>
            <option value="Bachelor's">Bachelor's</option>
          </select>
        </div>

        <!-- Inline Custom / Edit Formula Panel (Hidden by Default) -->
        <div id="omni-custom-editor-panel" class="omni-custom-editor-box hidden" style="margin:12px 20px 0 20px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span id="cf-editor-title" style="font-weight:800;color:#38bdf8;font-size:13px;">Create Custom Formula</span>
            <span style="font-size:11px;color:#94a3b8;">Live Typeset Preview Below</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;">
            <input type="text" id="cf-name" class="omni-vault-search-input" style="min-width:0;" placeholder="Formula Name (e.g. Lorentz Force)" />
            <input type="text" id="cf-topic" class="omni-vault-search-input" style="min-width:0;" placeholder="Topic (e.g. Electromagnetism)" value="Electromagnetism" />
            <select id="cf-subject" class="omni-vault-select">
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
              <option value="Mathematics">Mathematics</option>
            </select>
            <select id="cf-tier" class="omni-vault-select">
              <option value="SSC">SSC</option>
              <option value="HSC">HSC</option>
              <option value="Bachelor's">Bachelor's</option>
            </select>
          </div>
          <input type="text" id="cf-latex" class="omni-vault-search-input" placeholder="LaTeX String (e.g. \vec{F} = q(\vec{E} + \vec{v}\times\vec{B}))" />
          <div id="cf-live-preview" class="omni-formula-latex-box" style="min-height:44px;padding:8px;">
            <span style="color:#64748b;font-size:12px;font-family:Inter,sans-serif;">Type LaTeX above to preview typeset equation...</span>
          </div>
          <input type="text" id="cf-vars" class="omni-vault-search-input" placeholder="Variables Definition (e.g. \vec{F}:Force, q:Charge, \vec{E}:Electric Field)" />
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="omni-vault-btn success" id="btn-cf-save" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.saved}<span>Save to Vault</span></button>
            <button type="button" class="omni-vault-btn" id="btn-cf-cancel">Cancel</button>
          </div>
        </div>

        <!-- Formula Grid Body -->
        <div id="omni-formula-grid" class="omni-vault-body"></div>
      </div>
    `;

    document.body.appendChild(modal);
    this.vaultModalEl = modal;

    modal.querySelectorAll('[data-vault-close]').forEach((btn) => {
      btn.addEventListener('click', () => modal.classList.add('hidden'));
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    modal.querySelector('#vault-search-input')?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value.trim().toLowerCase();
      this.renderFormulaGrid();
    });
    modal.querySelector('#vault-subject-filter')?.addEventListener('change', (e) => {
      this.subjectFilter = e.target.value;
      this.renderFormulaGrid();
    });
    modal.querySelector('#vault-tier-filter')?.addEventListener('change', (e) => {
      this.tierFilter = e.target.value;
      this.renderFormulaGrid();
    });

    modal.querySelector('#btn-vault-new')?.addEventListener('click', () => {
      this.openCustomFormulaEditor(null);
    });
    modal.querySelector('#btn-cf-cancel')?.addEventListener('click', () => {
      this.editingFormulaId = null;
      modal.querySelector('#omni-custom-editor-panel')?.classList.add('hidden');
    });
    modal.querySelector('#btn-cf-save')?.addEventListener('click', () => {
      this.saveCustomFormulaFromEditor();
    });

    const cfLatexInput = modal.querySelector('#cf-latex');
    const cfPreviewBox = modal.querySelector('#cf-live-preview');
    cfLatexInput?.addEventListener('input', async (e) => {
      const raw = cleanRawLatexString(e.target.value);
      if (!cfPreviewBox) return;
      if (!raw) {
        cfPreviewBox.innerHTML = `<span style="color:#64748b;font-size:12px;font-family:Inter,sans-serif;">Type LaTeX above to preview typeset equation...</span>`;
        return;
      }
      cfPreviewBox.innerHTML = renderInstant2DMathHTML(raw);
      const svgMarkup = await this.compileLatexToSvgMarkup(raw, '#38bdf8');
      if (svgMarkup && cleanRawLatexString(cfLatexInput.value) === raw) {
        cfPreviewBox.innerHTML = svgMarkup;
      }
    });

    modal.querySelector('#btn-vault-export')?.addEventListener('click', () => {
      this.exportFormulasJSON();
    });
    modal.querySelector('#btn-vault-import')?.addEventListener('click', () => {
      this.importFormulasJSON();
    });

    this.renderFormulaGrid();
  }

  openFormulaVaultModal() {
    this.vaultModalEl?.classList.remove('hidden');
    this.renderFormulaGrid();
  }

  openCustomFormulaEditor(entry = null) {
    const modal = this.vaultModalEl;
    if (!modal) return;
    const panel = modal.querySelector('#omni-custom-editor-panel');
    const titleEl = modal.querySelector('#cf-editor-title');
    const saveBtn = modal.querySelector('#btn-cf-save');
    const nameInp = modal.querySelector('#cf-name');
    const topicInp = modal.querySelector('#cf-topic');
    const subjSel = modal.querySelector('#cf-subject');
    const tierSel = modal.querySelector('#cf-tier');
    const latexInp = modal.querySelector('#cf-latex');
    const varsInp = modal.querySelector('#cf-vars');

    if (entry) {
      this.editingFormulaId = entry.id;
      if (titleEl) titleEl.textContent = `Edit Formula: ${entry.name}`;
      if (saveBtn) saveBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.saved}<span>Update Formula</span></span>`;
      if (nameInp) nameInp.value = entry.name || '';
      if (topicInp) topicInp.value = entry.topic || 'General';
      if (subjSel) subjSel.value = entry.subject || 'Physics';
      if (tierSel) tierSel.value = entry.tier || 'HSC';
      if (latexInp) {
        latexInp.value = cleanRawLatexString(entry.latexString || '');
        latexInp.dispatchEvent(new Event('input'));
      }
      if (varsInp) {
        varsInp.value = Object.entries(entry.variables || {})
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
      }
    } else {
      this.editingFormulaId = null;
      if (titleEl) titleEl.textContent = 'Create Custom Formula';
      if (saveBtn) saveBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.saved}<span>Save to Vault</span></span>`;
      if (nameInp) nameInp.value = '';
      if (topicInp) topicInp.value = 'Electromagnetism';
      if (latexInp) {
        latexInp.value = '';
        latexInp.dispatchEvent(new Event('input'));
      }
      if (varsInp) varsInp.value = '';
    }

    panel?.classList.remove('hidden');
    nameInp?.focus();
  }

  async deleteFormulaById(fid) {
    const idx = this.formulas.findIndex((f) => f.id === fid);
    if (idx < 0) return;
    const removed = this.formulas[idx];
    this.formulas.splice(idx, 1);

    if (PRELOADED_STEM_FORMULAS.some((p) => p.id === fid)) {
      this.deletedPreloadedIds.add(fid);
    }
    if (this.editingFormulaId === fid) {
      this.editingFormulaId = null;
      this.vaultModalEl?.querySelector('#omni-custom-editor-panel')?.classList.add('hidden');
    }

    await this.persistCustomFormulas();
    this.renderFormulaGrid();
    this.onToast?.(`Deleted "${removed.name}" from Formula Vault`);
  }

  async compileLatexToSvgMarkup(rawLatex, colorHex = '#38bdf8') {
    const clean = cleanRawLatexString(rawLatex);
    if (!clean) return null;
    const cacheKey = `${clean}::${colorHex}`;
    if (this.svgCache.has(cacheKey)) {
      return this.svgCache.get(cacheKey);
    }

    if (window.MathJax && typeof window.MathJax.tex2svgPromise === 'function') {
      try {
        const wrapper = await window.MathJax.tex2svgPromise(clean, { display: true });
        const svgEl = wrapper.querySelector('svg');
        if (svgEl) {
          svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          svgEl.style.color = colorHex;
          svgEl.querySelectorAll('[fill="currentColor"], path, rect, g').forEach((node) => {
            if (!node.getAttribute('fill') || node.getAttribute('fill') === 'currentColor') {
              node.setAttribute('fill', colorHex);
            }
          });
          const serialized = new XMLSerializer().serializeToString(svgEl);
          this.svgCache.set(cacheKey, serialized);
          return serialized;
        }
      } catch (_) {}
    }
    return null;
  }

  async typesetVisibleFormulaBoxes() {
    const gridEl = this.vaultModalEl?.querySelector('#omni-formula-grid');
    if (!gridEl) return;
    const boxes = Array.from(gridEl.querySelectorAll('.omni-formula-latex-box[data-raw-latex]'));
    for (const box of boxes) {
      const rawLatex = box.getAttribute('data-raw-latex');
      if (!rawLatex) continue;
      const svgMarkup = await this.compileLatexToSvgMarkup(rawLatex, '#38bdf8');
      if (svgMarkup) {
        box.innerHTML = svgMarkup;
      }
    }
  }

  renderFormulaGrid() {
    const gridEl = this.vaultModalEl?.querySelector('#omni-formula-grid');
    if (!gridEl) return;

    const filtered = this.formulas.filter((f) => {
      if (this.subjectFilter !== 'All' && f.subject !== this.subjectFilter) return false;
      if (this.tierFilter !== 'All' && f.tier !== this.tierFilter) return false;
      if (this.searchQuery) {
        const varsText = Object.entries(f.variables || {})
          .map(([k, v]) => `${k} ${v}`)
          .join(' ');
        const combined = `${f.name} ${f.topic} ${f.subject} ${f.tier} ${f.latexString} ${varsText} ${(f.tags || []).join(' ')}`.toLowerCase();
        if (!combined.includes(this.searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      gridEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:32px;color:#94a3b8;font-weight:700;">No matching STEM formulas found. Try another search keyword or tier filter.</div>`;
      return;
    }

    gridEl.innerHTML = filtered
      .map((f) => {
        const subLower = (f.subject || '').toLowerCase();
        const badgeCls = subLower.includes('phys')
          ? 'physics'
          : subLower.includes('chem')
          ? 'chemistry'
          : 'math';

        const varsFormatted = Object.entries(f.variables || {})
          .map(([k, desc]) => `<strong>${formatVariableKeyHTML(k)}</strong> = ${desc}`)
          .join(' &bull; ');

        const cleanLatex = cleanRawLatexString(f.latexString);
        const cachedSvg = this.svgCache.get(`${cleanLatex}::#38bdf8`);
        const initialMathDisplay = cachedSvg || renderInstant2DMathHTML(cleanLatex);
        const safeAttrLatex = cleanLatex.replace(/"/g, '&quot;');

        return `
          <div class="omni-formula-tile">
            <div class="omni-formula-tile-top">
              <span class="omni-formula-badge ${badgeCls}">${f.subject}</span>
              <span class="omni-formula-tier-badge">${f.tier} &bull; ${f.topic || 'General'}</span>
            </div>
            <div class="omni-formula-title">${f.name}</div>
            <div class="omni-formula-latex-box" data-raw-latex="${safeAttrLatex}">
              ${initialMathDisplay}
            </div>
            ${varsFormatted ? `<div class="omni-formula-vars">${varsFormatted}</div>` : ''}
            <div class="omni-formula-actions-row">
              <button type="button" class="omni-vault-btn primary" data-place-formula="${f.id}" style="flex:1;display:inline-flex;align-items:center;justify-content:center;gap:4px;">
                ${VECTOR_ICONS.pin}<span>Place on Board</span>
              </button>
              <button type="button" class="omni-vault-btn omni-vault-icon-btn" data-edit-formula="${f.id}" title="Edit Formula">
                ${VECTOR_ICONS.ballpoint}
              </button>
              <button type="button" class="omni-vault-btn omni-vault-icon-btn danger" data-delete-formula="${f.id}" title="Delete Formula">
                ${VECTOR_ICONS.trash}
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    gridEl.querySelectorAll('[data-place-formula]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const fid = btn.getAttribute('data-place-formula');
        const entry = this.formulas.find((x) => x.id === fid);
        if (entry) {
          this.vaultModalEl.classList.add('hidden');
          await this.placeFormulaOntoBoard(entry);
        }
      });
    });

    gridEl.querySelectorAll('[data-edit-formula]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const fid = btn.getAttribute('data-edit-formula');
        const entry = this.formulas.find((x) => x.id === fid);
        if (entry) {
          this.openCustomFormulaEditor(entry);
        }
      });
    });

    gridEl.querySelectorAll('[data-delete-formula]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const fid = btn.getAttribute('data-delete-formula');
        this.deleteFormulaById(fid);
      });
    });

    this.typesetVisibleFormulaBoxes();
  }

  resolveLatexMathFeature() {
    if (this.app.latexMath && typeof this.app.latexMath.openMathModal === 'function') {
      return this.app.latexMath;
    }
    const featuresMap = this.app.features || window.__OMNIBOARD__?.features;
    if (featuresMap && typeof featuresMap.values === 'function') {
      for (const feat of featuresMap.values()) {
        if (feat && typeof feat.openMathModal === 'function') {
          return feat;
        }
      }
    }
    return null;
  }

  async buildFabricMathObjectFromLatex(rawLatex, strokeColor, fontSize = 28) {
    const cleanLatex = cleanRawLatexString(rawLatex);
    const mathFeature = this.resolveLatexMathFeature();

    if (mathFeature && typeof mathFeature.renderLatexToFabricObject === 'function') {
      const obj = await mathFeature.renderLatexToFabricObject(cleanLatex, strokeColor, fontSize);
      if (obj) return obj;
    }

    await this.ensureMathJaxLoaded();
    const { fabric } = window;
    const exScale = (Number(fontSize) || 28) * 0.482;

    if (window.MathJax && typeof window.MathJax.tex2svgPromise === 'function') {
      try {
        const wrapper = await window.MathJax.tex2svgPromise(cleanLatex, { display: true });
        const svgEl = wrapper.querySelector('svg');
        if (svgEl) {
          svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          svgEl.style.color = strokeColor;
          svgEl.querySelectorAll('[fill="currentColor"], path, rect, g').forEach((node) => {
            if (!node.getAttribute('fill') || node.getAttribute('fill') === 'currentColor') {
              node.setAttribute('fill', strokeColor);
            }
          });

          const exWidth = parseFloat(svgEl.getAttribute('width') || '10') || 10;
          const exHeight = parseFloat(svgEl.getAttribute('height') || '4') || 4;
          const pxW = Math.max(24, Math.round(exWidth * exScale));
          const pxH = Math.max(20, Math.round(exHeight * exScale));
          svgEl.setAttribute('width', `${pxW}px`);
          svgEl.setAttribute('height', `${pxH}px`);

          const svgString = new XMLSerializer().serializeToString(svgEl);
          const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svgString)}`;

          return await new Promise((resolve) => {
            fabric.Image.fromURL(
              dataUrl,
              (imgObj) => resolve(imgObj),
              { crossOrigin: 'anonymous' }
            );
          });
        }
      } catch (_) {}
    }

    const readable = cleanLatex
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
      .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
      .replace(/\\cdot/g, '·')
      .replace(/\\times/g, '×')
      .replace(/\\pm/g, '±')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\theta/g, 'θ')
      .replace(/\\pi/g, 'π');

    return new fabric.Text(readable || cleanLatex, {
      fontFamily: "'STIX Two Text', 'Cambria Math', Georgia, serif",
      fontSize: Number(fontSize) || 28,
      fontWeight: '600',
      fill: strokeColor
    });
  }

  async placeFormulaOntoBoard(entry) {
    if (!entry || !entry.latexString) return;
    const cleanLatex = cleanRawLatexString(entry.latexString);
    const chosenFontSize = 28;

    const state = store.getState();
    const strokeColor = resolveAutoContrastColor(state.theme, state.customBgColor);

    const center = getViewportCenterWorld(this.canvas);
    const centerWorldX = Math.round(center.x);
    const centerWorldY = Math.round(center.y);

    const mathObj = await this.buildFabricMathObjectFromLatex(
      cleanLatex,
      strokeColor,
      chosenFontSize
    );
    if (!mathObj) return;

    const objW = (mathObj.width || 160) * (mathObj.scaleX || 1);
    const objH = (mathObj.height || 48) * (mathObj.scaleY || 1);

    mathObj.set({
      left: Math.round(centerWorldX - objW / 2),
      top: Math.round(centerWorldY - objH / 2),
      visible: true,
      objectCaching: false
    });

    stampOmniMetadata(mathObj, {
      omniId: generateOmniId('math'),
      omniType: 'latex-math',
      autoContrast: true,
      fixedStrokeWidth: true,
      baseStrokeColor: NEUTRAL_DARK_INK
    });

    mathObj.set('mathMeta', {
      latex: cleanLatex,
      fontSize: chosenFontSize,
      renderedColor: strokeColor,
      formulaName: entry.name,
      createdAt: Date.now()
    });

    applyObjectInteractionState(mathObj);

    this.canvas.add(mathObj);
    mathObj.__justPlacedAt = performance.now();

    store.setState({ activeTool: 'select' }, 'tool:changed');
    this.canvas.setActiveObject(mathObj);
    this.canvas.requestRenderAll();
    this.boardManager.checkElasticBoundsForObject(mathObj);
    this.boardManager.updateSelectionTelemetry();
    historyManager.saveState('vault:formula-placed');
    this.boardManager.scheduleThumbnailUpdate();

    this.onToast?.(`Placed "${entry.name}" on Board — Click it anytime to edit in LaTeX Math!`);
  }

  bindBoardFormulaClickToEdit() {
    let downInfo = null;

    this.canvas.on('mouse:down', (opt) => {
      const target = opt.target;
      const evt = opt.e;
      if (
        !target ||
        target.omniLocked ||
        (target.omniType !== 'latex-math' && !target.mathMeta) ||
        store.getState().activeTool !== 'select' ||
        (evt && evt.button && evt.button !== 0)
      ) {
        downInfo = null;
        return;
      }

      if (target.__corner) {
        downInfo = null;
        return;
      }

      downInfo = {
        target,
        startX: evt?.clientX ?? 0,
        startY: evt?.clientY ?? 0,
        startLeft: target.left,
        startTop: target.top,
        time: performance.now()
      };
    });

    this.canvas.on('mouse:up', (opt) => {
      if (!downInfo) return;
      const info = downInfo;
      downInfo = null;

      const target = info.target;
      if (!target || target.omniLocked) return;
      if (target.__justPlacedAt && performance.now() - target.__justPlacedAt < 450) {
        return;
      }

      const evt = opt.e;
      const movedScreen = Math.hypot(
        (evt?.clientX ?? info.startX) - info.startX,
        (evt?.clientY ?? info.startY) - info.startY
      );
      const movedWorld = Math.hypot(
        (target.left || 0) - info.startLeft,
        (target.top || 0) - info.startTop
      );
      const elapsed = performance.now() - info.time;

      if (movedScreen <= 5 && movedWorld <= 2 && elapsed < 360) {
        const mathFeature = this.resolveLatexMathFeature();
        if (mathFeature && typeof mathFeature.openMathModal === 'function') {
          mathFeature.openMathModal(target);
        }
      }
    });
  }

  saveCustomFormulaFromEditor() {
    const modal = this.vaultModalEl;
    const name = modal.querySelector('#cf-name')?.value.trim();
    const topic = modal.querySelector('#cf-topic')?.value.trim() || 'Custom Topic';
    const subject = modal.querySelector('#cf-subject')?.value || 'Physics';
    const tier = modal.querySelector('#cf-tier')?.value || 'HSC';
    const latexString = cleanRawLatexString(modal.querySelector('#cf-latex')?.value || '');
    const varsRaw = modal.querySelector('#cf-vars')?.value.trim();

    if (!name || !latexString) {
      this.onToast?.('Please enter both a Formula Name and a LaTeX string.');
      return;
    }

    const variables = {};
    if (varsRaw) {
      varsRaw.split(',').forEach((part) => {
        const idx = part.indexOf(':');
        if (idx > 0) {
          const k = part.slice(0, idx).trim();
          const d = part.slice(idx + 1).trim();
          if (k && d) variables[k] = d;
        }
      });
    }

    if (this.editingFormulaId) {
      const existingIdx = this.formulas.findIndex((f) => f.id === this.editingFormulaId);
      if (existingIdx >= 0) {
        this.formulas[existingIdx] = {
          ...this.formulas[existingIdx],
          subject,
          tier,
          topic,
          name,
          latexString,
          variables,
          tags: Array.from(
            new Set([
              ...(this.formulas[existingIdx].tags || []),
              subject.toLowerCase(),
              topic.toLowerCase()
            ])
          )
        };
      }
      this.editingFormulaId = null;
      this.onToast?.(`Updated "${name}" in STEM Formula Vault!`);
    } else {
      const newEntry = {
        id: `custom-${Date.now()}`,
        subject,
        tier,
        topic,
        name,
        latexString,
        variables,
        tags: ['custom', subject.toLowerCase(), topic.toLowerCase()]
      };
      this.formulas.push(newEntry);
      this.onToast?.(`Saved "${name}" to STEM Formula Vault (IndexedDB)!`);
    }

    this.persistCustomFormulas();
    modal.querySelector('#omni-custom-editor-panel')?.classList.add('hidden');
    this.renderFormulaGrid();
  }

  exportFormulasJSON() {
    const customOrEdited = this.getPersistedFormulasList();
    const payload = customOrEdited.length > 0 ? customOrEdited : this.formulas;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'omniboard-stem-formulas.formulas.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.onToast?.(`Exported ${payload.length} formula(s) (.formulas.json)`);
  }

  importFormulasJSON() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.target.result));
          const list = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed?.formulas)
            ? parsed.formulas
            : null;

          if (!list) {
            this.onToast?.('JSON must be an array of formula objects or { "formulas": [...] }.');
            return;
          }

          const count = this.mergeImportedFormulas(list, true);
          this.renderFormulaGrid();
          this.onToast?.(`Imported ${count} STEM formula(s) into IndexedDB Vault!`);
        } catch (_) {
          this.onToast?.('Failed to parse formula JSON file.');
        }
      };
      reader.readAsText(file);
    });
    inp.click();
  }
}

export function initStemFormulaVault(omniApp) {
  return new StemFormulaVaultFeature(omniApp);
}

export default initStemFormulaVault;