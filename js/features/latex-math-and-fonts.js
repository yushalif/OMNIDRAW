/**
 * OmniBoard PWA — Direct On-Canvas MS-Word Equation Editor (`Alt + =`) & Academic Typography
 * (`js/features/latex-math-and-fonts.js`)
 *
 * Workflow:
 *  - Press `Alt + =` (or click the Math tool, or click on the board in Math mode) to spawn
 *    an on-canvas equation box directly at that spot on the board.
 *  - No floating "type first, then insert" dialog! Edit directly on the canvas where the
 *    equation lives, with a docked MS-Word Equation Ribbon at the top of the screen.
 *  - Type LaTeX commands inline (e.g. `\frac` + Space, `\sqrt` + Space, `\int` + Space),
 *    paste raw LaTeX, or toggle "Linear (LaTeX)" (`Ctrl+L`) to edit raw LaTeX source in place.
 *  - Click anywhere outside the equation box (or press Enter / Escape) to commit it in place.
 */

import { store, resolveAutoContrastColor, NEUTRAL_DARK_INK } from '../core/state.js';
import { historyManager } from '../core/history.js';
import {
  CUSTOM_FABRIC_PROPS,
  stampOmniMetadata,
  applyObjectInteractionState,
  generateOmniId,
  isTextObject,
  isTableObject,
  buildInteractiveTableGroup
} from '../canvas/custom-objects.js';

const MATHLIVE_JS_CDN = 'https://cdn.jsdelivr.net/npm/mathlive@0.98.6/dist/mathlive.min.js';
const MATHLIVE_CSS_CDN = 'https://cdn.jsdelivr.net/npm/mathlive@0.98.6/dist/mathlive-static.css';
const MATHJAX_SVG_CDN = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js';
const GOOGLE_FONTS_CDN =
  'https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=EB+Garamond:ital,wght@0,500;0,700;1,500&family=Fira+Code:wght@500;700&family=Patrick+Hand&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=STIX+Two+Text:ital,wght@0,500;0,700;1,500&display=swap';

export const ACADEMIC_FONTS = [
  { label: 'Inter (UI Sans)', value: 'Inter, system-ui, sans-serif' },
  { label: 'Cambria Math / STIX', value: "'STIX Two Text', 'Cambria Math', Georgia, serif" },
  { label: 'Latin Modern Math', value: "'Latin Modern Math', 'STIX Two Text', serif" },
  { label: 'EB Garamond (Book Serif)', value: "'EB Garamond', Georgia, serif" },
  { label: 'Playfair Display (Title)', value: "'Playfair Display', Georgia, serif" },
  { label: 'Caveat (Handwritten)', value: "'Caveat', cursive" },
  { label: 'Patrick Hand (Chalk)', value: "'Patrick Hand', cursive" },
  { label: 'Fira Code (Monospace)', value: "'Fira Code', 'JetBrains Mono', monospace" }
];

export const MSWORD_SYMBOL_PALETTES = {
  basic: {
    label: 'Basic Math',
    items: [
      { label: '±', latex: '\\pm' },
      { label: '∓', latex: '\\mp' },
      { label: '×', latex: '\\times' },
      { label: '÷', latex: '\\div' },
      { label: '⋅', latex: '\\cdot' },
      { label: '≠', latex: '\\neq' },
      { label: '≈', latex: '\\approx' },
      { label: '≡', latex: '\\equiv' },
      { label: '≤', latex: '\\leq' },
      { label: '≥', latex: '\\geq' },
      { label: '≪', latex: '\\ll' },
      { label: '≫', latex: '\\gg' },
      { label: '∝', latex: '\\propto' },
      { label: '∞', latex: '\\infty' },
      { label: '∝', latex: '\\propto' },
      { label: '∴', latex: '\\therefore' },
      { label: '∵', latex: '\\because' },
      { label: '∀', latex: '\\forall' },
      { label: '∃', latex: '\\exists' },
      { label: '∈', latex: '\\in' },
      { label: '∉', latex: '\\notin' },
      { label: '⊂', latex: '\\subset' },
      { label: '∪', latex: '\\cup' },
      { label: '∩', latex: '\\cap' },
      { label: '∅', latex: '\\emptyset' },
      { label: '∂', latex: '\\partial' },
      { label: '∇', latex: '\\nabla' },
      { label: '√', latex: '\\sqrt{#0}' },
      { label: '∛', latex: '\\sqrt[3]{#0}' },
      { label: '°', latex: '^\\circ' }
    ]
  },
  greek: {
    label: 'Greek Letters',
    items: [
      { label: 'α', latex: '\\alpha' },
      { label: 'β', latex: '\\beta' },
      { label: 'γ', latex: '\\gamma' },
      { label: 'δ', latex: '\\delta' },
      { label: 'ε', latex: '\\varepsilon' },
      { label: 'ζ', latex: '\\zeta' },
      { label: 'η', latex: '\\eta' },
      { label: 'θ', latex: '\\theta' },
      { label: 'ι', latex: '\\iota' },
      { label: 'κ', latex: '\\kappa' },
      { label: 'λ', latex: '\\lambda' },
      { label: 'μ', latex: '\\mu' },
      { label: 'ν', latex: '\\nu' },
      { label: 'ξ', latex: '\\xi' },
      { label: 'π', latex: '\\pi' },
      { label: 'ρ', latex: '\\rho' },
      { label: 'σ', latex: '\\sigma' },
      { label: 'τ', latex: '\\tau' },
      { label: 'φ', latex: '\\phi' },
      { label: 'χ', latex: '\\chi' },
      { label: 'ψ', latex: '\\psi' },
      { label: 'ω', latex: '\\omega' },
      { label: 'Δ', latex: '\\Delta' },
      { label: 'Θ', latex: '\\Theta' },
      { label: 'Λ', latex: '\\Lambda' },
      { label: 'Π', latex: '\\Pi' },
      { label: 'Σ', latex: '\\Sigma' },
      { label: 'Φ', latex: '\\Phi' },
      { label: 'Ψ', latex: '\\Psi' },
      { label: 'Ω', latex: '\\Omega' }
    ]
  },
  arrows: {
    label: 'Arrows & Physics',
    items: [
      { label: '→', latex: '\\rightarrow' },
      { label: '←', latex: '\\leftarrow' },
      { label: '↔', latex: '\\leftrightarrow' },
      { label: '⇒', latex: '\\Rightarrow' },
      { label: '⇐', latex: '\\Leftarrow' },
      { label: '⇔', latex: '\\Leftrightarrow' },
      { label: '↑', latex: '\\uparrow' },
      { label: '↓', latex: '\\downarrow' },
      { label: '↦', latex: '\\mapsto' },
      { label: '⇌', latex: '\\rightleftharpoons' },
      { label: 'ℏ', latex: '\\hbar' },
      { label: 'Å', latex: '\\text{\\AA}' },
      { label: '⊥', latex: '\\perp' },
      { label: '∥', latex: '\\parallel' },
      { label: '∠', latex: '\\angle' },
      { label: '△', latex: '\\triangle' },
      { label: '≅', latex: '\\cong' },
      { label: '∼', latex: '\\sim' },
      { label: '⊕', latex: '\\oplus' },
      { label: '⊗', latex: '\\otimes' }
    ]
  }
};

export const MSWORD_STRUCTURES = {
  fraction: {
    title: 'Fraction',
    sub: 'Stacked, Skewed, Linear & Derivatives',
    items: [
      { label: 'a / b', desc: 'Stacked Fraction', latex: '\\frac{#0}{#?}' },
      { label: 'dy/dx', desc: 'Derivative', latex: '\\frac{d#0}{dx}' },
      { label: '∂f/∂x', desc: 'Partial Derivative', latex: '\\frac{\\partial #0}{\\partial x}' },
      { label: 'Δy/Δx', desc: 'Delta Ratio', latex: '\\frac{\\Delta y}{\\Delta x}' }
    ]
  },
  script: {
    title: 'Script',
    sub: 'Superscripts, Subscripts & Isotopes',
    items: [
      { label: 'x²', desc: 'Superscript', latex: '{#0}^{#?}' },
      { label: 'xᵢ', desc: 'Subscript', latex: '{#0}_{#?}' },
      { label: 'xᵢⁿ', desc: 'Sub-Superscript', latex: '{#0}_{#?}^{#?}' },
      { label: '²³⁵₉₂U', desc: 'Left Sub-Superscript', latex: '{}_{#?}^{#?}\\text{#0}' }
    ]
  },
  radical: {
    title: 'Radical',
    sub: 'Square, Cube, nth Roots & Quadratic',
    items: [
      { label: '√x', desc: 'Square Root', latex: '\\sqrt{#0}' },
      { label: '∛x', desc: 'Cube Root', latex: '\\sqrt[3]{#0}' },
      { label: 'ⁿ√x', desc: 'nth Root', latex: '\\sqrt[#?]{#0}' },
      {
        label: 'Quad',
        desc: 'Quadratic Formula',
        latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'
      }
    ]
  },
  integral: {
    title: 'Integral',
    sub: 'Indefinite, Definite, Double & Contour',
    items: [
      { label: '∫', desc: 'Indefinite Integral', latex: '\\int #0 \\, dx' },
      { label: '∫ₐᵇ', desc: 'Definite Integral', latex: '\\int_{#?}^{#?} #0 \\, dx' },
      { label: '∬', desc: 'Double Integral', latex: '\\iint_{D} #0 \\, dA' },
      { label: '∮', desc: 'Closed Contour Integral', latex: '\\oint_{C} #0 \\cdot d\\vec{r}' }
    ]
  },
  largeop: {
    title: 'Large Operator',
    sub: 'Summation, Product, Union & Intersection',
    items: [
      { label: '∑', desc: 'Summation with Limits', latex: '\\sum_{i=#?}^{#?} #0' },
      { label: '∏', desc: 'Product with Limits', latex: '\\prod_{i=#?}^{#?} #0' },
      { label: '⋃', desc: 'Big Union', latex: '\\bigcup_{i=1}^{n} #0' },
      { label: '⋂', desc: 'Big Intersection', latex: '\\bigcap_{i=1}^{n} #0' }
    ]
  },
  bracket: {
    title: 'Bracket',
    sub: 'Parentheses, Brackets, Braces & Cases',
    items: [
      { label: '( )', desc: 'Auto-Sizing Parentheses', latex: '\\left( #0 \\right)' },
      { label: '[ ]', desc: 'Square Brackets', latex: '\\left[ #0 \\right]' },
      { label: '{ }', desc: 'Curly Braces', latex: '\\left\\{ #0 \\right\\}' },
      { label: '|x|', desc: 'Absolute Value / Norm', latex: '\\left| #0 \\right|' },
      {
        label: 'Cases',
        desc: 'Piecewise Function',
        latex: '\\begin{cases} #0 & x \\geq 0 \\\\ #? & x < 0 \\end{cases}'
      }
    ]
  },
  func: {
    title: 'Function',
    sub: 'Trig, Inverse Trig, Hyperbolic & Logs',
    items: [
      { label: 'sin', desc: 'Sine', latex: '\\sin\\left(#0\\right)' },
      { label: 'cos', desc: 'Cosine', latex: '\\cos\\left(#0\\right)' },
      { label: 'tan', desc: 'Tangent', latex: '\\tan\\left(#0\\right)' },
      { label: 'sin⁻¹', desc: 'Inverse Sine', latex: '\\arcsin\\left(#0\\right)' },
      { label: 'cos⁻¹', desc: 'Inverse Cosine', latex: '\\arccos\\left(#0\\right)' },
      { label: 'ln', desc: 'Natural Log', latex: '\\ln\\left(#0\\right)' },
      { label: 'log_b', desc: 'Log Base b', latex: '\\log_{#?}\\left(#0\\right)' },
      { label: 'eˣ', desc: 'Exponential', latex: 'e^{#0}' }
    ]
  },
  accent: {
    title: 'Accent',
    sub: 'Vectors, Hats, Bars, Dots & Overbraces',
    items: [
      { label: 'v⃗', desc: 'Vector Arrow', latex: '\\vec{#0}' },
      { label: 'x̂', desc: 'Unit Hat', latex: '\\hat{#0}' },
      { label: 'x̄', desc: 'Overbar / Mean', latex: '\\overline{#0}' },
      { label: 'ẋ', desc: 'Time Derivative Dot', latex: '\\dot{#0}' },
      { label: 'ẍ', desc: 'Double Dot (Accel)', latex: '\\ddot{#0}' },
      { label: '˜', desc: 'Tilde', latex: '\\tilde{#0}' }
    ]
  },
  limit: {
    title: 'Limit and Log',
    sub: 'Limits, Sup, Inf, Max & Min',
    items: [
      { label: 'lim', desc: 'Limit as x → a', latex: '\\lim_{x \\to #?} #0' },
      { label: 'lim ∞', desc: 'Limit as n → ∞', latex: '\\lim_{n \\to \\infty} #0' },
      { label: 'max', desc: 'Maximum', latex: '\\max_{#?} \\left( #0 \\right)' },
      { label: 'min', desc: 'Minimum', latex: '\\min_{#?} \\left( #0 \\right)' }
    ]
  },
  matrix: {
    title: 'Matrix',
    sub: '2×2, 3×3 Bracketed, Determinant & Column Vector',
    items: [
      {
        label: '[2×2]',
        desc: '2×2 Bracket Matrix',
        latex: '\\begin{bmatrix} #0 & #? \\\\ #? & #? \\end{bmatrix}'
      },
      {
        label: '(2×2)',
        desc: '2×2 Parenthesis Matrix',
        latex: '\\begin{pmatrix} #0 & #? \\\\ #? & #? \\end{pmatrix}'
      },
      {
        label: '|2×2|',
        desc: '2×2 Determinant',
        latex: '\\begin{vmatrix} #0 & #? \\\\ #? & #? \\end{vmatrix}'
      },
      {
        label: '[3×3]',
        desc: '3×3 Bracket Matrix',
        latex:
          '\\begin{bmatrix} #0 & #? & #? \\\\ #? & #? & #? \\\\ #? & #? & #? \\end{bmatrix}'
      },
      {
        label: '[3×1]',
        desc: '3D Column Vector',
        latex: '\\begin{bmatrix} #0 \\\\ #? \\\\ #? \\end{bmatrix}'
      }
    ]
  }
};

export const SSC_HSC_FORMULA_PRESETS = {
  physics: {
    label: '⚡ SSC/HSC Physics',
    items: [
      { label: 's = ut + ½at²', desc: 'Kinematics Displacement', latex: 's = ut + \\frac{1}{2}at^2' },
      { label: 'v² = u² + 2as', desc: 'Kinematics Velocity-Displacement', latex: 'v^2 = u^2 + 2as' },
      { label: 'F = Gm₁m₂/r²', desc: 'Newton’s Universal Gravitation', latex: 'F = G\\frac{m_1 m_2}{r^2}' },
      { label: 'Eₖ = ½mv²', desc: 'Kinetic Energy', latex: 'E_k = \\frac{1}{2}mv^2' },
      { label: 'T = 2π√(L/g)', desc: 'Simple Pendulum Period', latex: 'T = 2\\pi\\sqrt{\\frac{L}{g}}' },
      { label: '1/f = 1/u + 1/v', desc: 'Mirror / Lens Formula', latex: '\\frac{1}{f} = \\frac{1}{u} + \\frac{1}{v}' },
      { label: 'F = q₁q₂/(4πε₀r²)', desc: 'Coulomb’s Law', latex: 'F = \\frac{1}{4\\pi\\varepsilon_0}\\frac{q_1 q_2}{r^2}' },
      { label: 'PV = nRT', desc: 'Ideal Gas Law', latex: 'PV = nRT' },
      { label: 'E = mc²', desc: 'Mass-Energy Equivalence', latex: 'E = \\frac{m_0 c^2}{\\sqrt{1 - \\frac{v^2}{c^2}}}' },
      { label: 'hν = ϕ + Kₘₐₓ', desc: 'Photoelectric Equation', latex: 'h\\nu = \\phi_0 + \\frac{1}{2}mv_{\\max}^2' },
      { label: 'N = N₀e⁻ᵏᵗ', desc: 'Radioactive Decay Law', latex: 'N = N_0 e^{-\\lambda t}' }
    ]
  },
  calculus: {
    label: '∫ HSC Calculus',
    items: [
      { label: 'd/dx(xⁿ)', desc: 'Power Rule Derivative', latex: '\\frac{d}{dx}\\left(x^n\\right) = nx^{n-1}' },
      { label: 'd/dx(uv)', desc: 'Product Rule', latex: '\\frac{d}{dx}(uv) = u\\frac{dv}{dx} + v\\frac{du}{dx}' },
      { label: 'lim (sin x)/x', desc: 'Fundamental Trig Limit', latex: '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1' },
      { label: 'lim (1+1/x)ˣ', desc: 'Euler’s Limit', latex: '\\lim_{x \\to \\infty}\\left(1 + \\frac{1}{x}\\right)^x = e' },
      { label: '∫ u dv (Parts)', desc: 'Integration by Parts', latex: '\\int u\\,dv = uv - \\int v\\,du' },
      { label: '∫ dx/(a²+x²)', desc: 'Arctan Integral', latex: '\\int \\frac{dx}{a^2 + x^2} = \\frac{1}{a}\\tan^{-1}\\left(\\frac{x}{a}\\right) + C' },
      { label: '∫ dx/√(a²−x²)', desc: 'Arcsin Integral', latex: '\\int \\frac{dx}{\\sqrt{a^2 - x^2}} = \\sin^{-1}\\left(\\frac{x}{a}\\right) + C' },
      { label: '∫ₐᵇ f(x)dx', desc: 'Fundamental Theorem of Calculus', latex: '\\int_{a}^{b} f(x)\\,dx = F(b) - F(a)' }
    ]
  },
  algebra: {
    label: '📐 Algebra & Trig',
    items: [
      { label: 'Quadratic', desc: 'Quadratic Roots', latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
      { label: '(a+x)ⁿ', desc: 'Binomial Expansion', latex: '(a+x)^n = \\sum_{r=0}^{n} \\binom{n}{r} a^{n-r} x^r' },
      { label: 'sin²θ + cos²θ', desc: 'Pythagorean Identity', latex: '\\sin^2\\theta + \\cos^2\\theta = 1' },
      { label: 'sin(A±B)', desc: 'Compound Angle Sine', latex: '\\sin(A \\pm B) = \\sin A\\cos B \\pm \\cos A\\sin B' },
      { label: 'cos(A±B)', desc: 'Compound Angle Cosine', latex: '\\cos(A \\pm B) = \\cos A\\cos B \\mp \\sin A\\sin B' },
      { label: 'eⁱˣ = cos x + i sin x', desc: 'Euler’s Formula', latex: 'e^{i\\theta} = \\cos\\theta + i\\sin\\theta' },
      { label: 'Sₙ (A.P.)', desc: 'Arithmetic Series Sum', latex: 'S_n = \\frac{n}{2}\\left[2a + (n-1)d\\right]' }
    ]
  }
};

export function isLatexMathObject(obj) {
  if (!obj) return false;
  return obj.omniType === 'latex-math' || Boolean(obj.mathMeta);
}

function ensureMathCustomPropsRegistered() {
  if (!CUSTOM_FABRIC_PROPS.includes('mathMeta')) {
    CUSTOM_FABRIC_PROPS.push('mathMeta');
  }
}

function injectStylesheetOnce(id, href) {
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
    if (document.getElementById(id)) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

function injectMSWordEquationStyles() {
  document.getElementById('omniboard-msword-math-styles')?.remove();
  const style = document.createElement('style');
  style.id = 'omniboard-msword-math-styles';
  style.textContent = `
    /* Non-blocking Top MS-Word Equation Ribbon (pointer-events pass through around the ribbon!) */
    .msword-ribbon-backdrop {
      position: fixed;
      top: 52px;
      left: 0;
      right: 0;
      z-index: 9100;
      display: flex;
      justify-content: center;
      pointer-events: none;
    }

    .msword-ribbon-backdrop.hidden {
      display: none !important;
    }

    .msword-ribbon-modal {
      pointer-events: auto;
      width: min(1140px, 97vw);
      background: #f8fafc;
      color: #0f172a;
      border: 1.5px solid #94a3b8;
      border-radius: 12px;
      box-shadow: 0 14px 36px rgba(15, 23, 42, 0.42);
      display: flex;
      flex-direction: column;
      overflow: visible;
      font-family: Inter, system-ui, sans-serif;
    }

    .msword-titlebar {
      background: #0f172a;
      color: #f8fafc;
      padding: 5px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-radius: 10px 10px 0 0;
      font-size: 11.5px;
      font-weight: 700;
    }

    .msword-titlebar-left {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .msword-tab-badge {
      background: #2563eb;
      color: #ffffff;
      padding: 2px 8px;
      border-radius: 5px;
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.03em;
    }

    .msword-ribbon-body {
      background: #f1f5f9;
      padding: 6px 8px 4px;
      display: flex;
      align-items: stretch;
      gap: 6px;
      overflow-x: auto;
      border-bottom: 1px solid #cbd5e1;
    }

    .msword-preset-strip {
      background: #e2e8f0;
      padding: 4px 10px;
      display: flex;
      align-items: center;
      gap: 6px;
      border-radius: 0 0 10px 10px;
      overflow-x: auto;
    }

    .msword-preset-cats {
      display: inline-flex;
      gap: 3px;
      flex-shrink: 0;
      padding-right: 6px;
      border-right: 1px solid #94a3b8;
    }

    .msword-preset-cat-btn {
      background: #f8fafc;
      color: #334155;
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 2px 7px;
      font-size: 10px;
      font-weight: 800;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.1s ease;
    }

    .msword-preset-cat-btn.active {
      background: #0f172a;
      color: #ffffff;
      border-color: #0f172a;
    }

    .msword-preset-chips-row {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      overflow-x: auto;
      padding-bottom: 1px;
    }

    .msword-preset-chip {
      background: #ffffff;
      color: #0f172a;
      border: 1px solid #cbd5e1;
      border-radius: 999px;
      padding: 2px 9px;
      font-family: 'STIX Two Text', 'Cambria Math', serif;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.12s ease;
    }

    .msword-preset-chip:hover {
      background: #2563eb;
      color: #ffffff;
      border-color: #1d4ed8;
      transform: translateY(-1px);
    }

    .msword-ribbon-group {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 0 6px;
      border-right: 1px solid #cbd5e1;
      flex-shrink: 0;
    }

    .msword-ribbon-group:last-child {
      border-right: none;
    }

    .msword-group-content {
      display: flex;
      align-items: center;
      gap: 4px;
      flex: 1;
    }

    .msword-group-caption {
      text-align: center;
      font-size: 9.5px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-top: 3px;
    }

    .msword-rbtn {
      background: #ffffff;
      color: #0f172a;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 4px 7px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1px;
      min-height: 44px;
      transition: all 0.1s ease;
    }

    .msword-rbtn:hover {
      background: #e0f2fe;
      border-color: #0284c7;
      color: #0369a1;
    }

    .msword-rbtn.active {
      background: #dbeafe;
      border-color: #2563eb;
      color: #1d4ed8;
    }

    .msword-rbtn-icon {
      font-family: 'STIX Two Text', 'Cambria Math', serif;
      font-size: 14.5px;
      font-weight: 700;
      line-height: 1.1;
    }

    .msword-rbtn-label {
      font-size: 9.5px;
      font-weight: 600;
      color: #334155;
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }

    .msword-conversions-col {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .msword-conv-btn {
      background: #ffffff;
      color: #1e293b;
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 2px 8px;
      font-size: 10.5px;
      font-weight: 700;
      cursor: pointer;
      text-align: left;
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .msword-conv-btn.active {
      background: #2563eb;
      color: #ffffff;
      border-color: #1d4ed8;
    }

    .msword-symbols-box {
      display: flex;
      flex-direction: column;
      gap: 3px;
      width: 245px;
    }

    .msword-sym-tabs {
      display: flex;
      gap: 3px;
    }

    .msword-sym-tab {
      flex: 1;
      background: #e2e8f0;
      color: #334155;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 1px 4px;
      font-size: 9.5px;
      font-weight: 700;
      cursor: pointer;
    }

    .msword-sym-tab.active {
      background: #0f172a;
      color: #ffffff;
      border-color: #0f172a;
    }

    .msword-sym-grid {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 2px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 2px;
      max-height: 46px;
      overflow-y: auto;
    }

    .msword-sym-cell {
      background: #f8fafc;
      color: #0f172a;
      border: 1px solid #e2e8f0;
      border-radius: 3px;
      height: 19px;
      font-family: 'STIX Two Text', 'Cambria Math', serif;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .msword-sym-cell:hover {
      background: #2563eb;
      color: #ffffff;
    }

    .msword-structures-grid {
      display: grid;
      grid-template-columns: repeat(5, auto);
      gap: 3px;
    }

    .msword-struct-dropdown {
      position: fixed;
      z-index: 9500;
      background: #ffffff;
      color: #0f172a;
      border: 1.5px solid #64748b;
      border-radius: 10px;
      box-shadow: 0 18px 42px rgba(15, 23, 42, 0.38);
      padding: 8px;
      min-width: 240px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .msword-struct-dropdown.hidden {
      display: none !important;
    }

    .msword-struct-item-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 5px;
    }

    .msword-struct-card {
      background: #f8fafc;
      color: #0f172a;
      border: 1px solid #cbd5e1;
      border-radius: 7px;
      padding: 6px 8px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      transition: all 0.1s ease;
    }

    .msword-struct-card:hover {
      background: #dbeafe;
      border-color: #2563eb;
    }

    .msword-struct-preview {
      font-family: 'STIX Two Text', 'Cambria Math', serif;
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
    }

    .msword-struct-desc {
      font-size: 10px;
      color: #475569;
      font-weight: 600;
    }

    /* Direct On-Canvas MS-Word Equation Frame (Anchored at exact world coordinates!) */
    .msword-canvas-inplace-box {
      position: fixed;
      z-index: 9150;
      min-width: 110px;
      max-width: 90vw;
      background: rgba(37, 99, 235, 0.06);
      border: 2px dashed #3b82f6;
      border-radius: 8px;
      padding: 4px 10px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 6px 20px rgba(37, 99, 235, 0.18);
      transform-origin: top left;
    }

    .msword-canvas-inplace-box.hidden {
      display: none !important;
    }

    .msword-mathfield-el {
      min-width: 80px;
      font-size: 28px;
      background: transparent;
      border: none;
      outline: none;
      padding: 2px 4px;
      --caret-color: #3b82f6;
      --selection-background-color: rgba(59, 130, 246, 0.25);
    }

    .msword-mathfield-el::part(virtual-keyboard-toggle),
    .msword-mathfield-el::part(menu-toggle) {
      display: none !important;
    }

    .msword-linear-input {
      min-width: 240px;
      font-family: 'Fira Code', 'JetBrains Mono', monospace;
      font-size: 16px;
      font-weight: 600;
      background: rgba(15, 23, 42, 0.9);
      color: #38bdf8;
      border: 1.5px solid #38bdf8;
      border-radius: 6px;
      padding: 5px 9px;
      outline: none;
      user-select: text !important;
      -webkit-user-select: text !important;
    }
  `;
  document.head.appendChild(style);
}

export class LatexMathAndFontsFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.onToast = omniApp.showStatusToast;

    this.mathJaxReady = false;
    this.mathLiveReady = false;

    this.displayFormat = 'professional'; // 'professional' | 'linear'
    this.currentMathFontSize = 28;
    this.activeSymCategory = 'basic';
    this.activeStructDropdownKey = null;

    this.editingTarget = null;
    this.activeWorldPos = { x: 480, y: 300 };
    this.isCommitting = false;

    ensureMathCustomPropsRegistered();
    injectStylesheetOnce('omniboard-google-fonts-css', GOOGLE_FONTS_CDN);
    injectStylesheetOnce('omniboard-mathlive-css', MATHLIVE_CSS_CDN);
    injectMSWordEquationStyles();

    this.ensureEnginesLoaded();
    this.injectDockButtonAndFontSelector();
    this.buildInPlaceEquationUI();
    this.bindInPlaceEvents();
    this.bindCanvasHooks();
  }

  async ensureEnginesLoaded() {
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
    const [mlOk, mjOk] = await Promise.all([
      loadScriptOnce('omniboard-mathlive-js', MATHLIVE_JS_CDN),
      loadScriptOnce('omniboard-mathjax-js', MATHJAX_SVG_CDN)
    ]);
    this.mathLiveReady = Boolean(mlOk || window.MathfieldElement);
    this.mathJaxReady = Boolean(mjOk || window.MathJax?.tex2svgPromise);
  }

  injectDockButtonAndFontSelector() {
    document.getElementById('btn-dock-latex-math')?.remove();

    const dockTools = document.querySelector('#main-dock .dock-tools');
    if (dockTools) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-dock-latex-math';
      btn.className = 'dock-tool-btn hidden';
      btn.setAttribute('data-tool', 'math');
      btn.title = 'Insert On-Canvas Equation (Alt + =)';
      btn.innerHTML = `
        <span class="tool-icon">∑</span>
        <span class="tool-name">Math</span>
      `;
      dockTools.appendChild(btn);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.spawnOrEditEquationAtCenter();
      });
    }

    // Inject Academic Font Selector into Rich-Text / Table Options Bar
    const textBar = document.getElementById('text-table-options-bar');
    if (textBar && !document.getElementById('select-text-font-family')) {
      const wrap = document.createElement('div');
      wrap.className = 'top-pill-select-wrap omni-font-select-wrap';
      wrap.title = 'Select Academic, Book, or Handwritten Font';

      const optionsHtml = ACADEMIC_FONTS.map(
        (f) =>
          `<option value="${f.value}" style="font-family:${f.value};">${f.label}</option>`
      ).join('');

      wrap.innerHTML = `
        <span class="pill-prefix omni-font-select-label">Font</span>
        <select id="select-text-font-family" class="top-pill-select" aria-label="Font Family">
          ${optionsHtml}
        </select>
      `;
      textBar.insertBefore(wrap, textBar.firstChild);

      const selectEl = wrap.querySelector('#select-text-font-family');
      selectEl?.addEventListener('change', (e) => {
        const chosenFont = e.target.value;
        const active = this.canvas.getActiveObject();
        if (!active) return;

        if (isTextObject(active)) {
          active.set('fontFamily', chosenFont);
          this.canvas.requestRenderAll();
          historyManager.saveState('text:font-changed');
          this.boardManager.scheduleThumbnailUpdate();
        } else if (isTableObject(active) && active.tableMeta) {
          const rebuilt = buildInteractiveTableGroup({
            ...active.tableMeta,
            fontFamily: chosenFont
          });
          rebuilt.set({
            left: active.left,
            top: active.top,
            scaleX: active.scaleX,
            scaleY: active.scaleY,
            omniId: active.omniId
          });
          const idx = this.canvas.getObjects().indexOf(active);
          this.canvas.remove(active);
          this.canvas.insertAt(rebuilt, idx, false);
          this.canvas.setActiveObject(rebuilt);
          this.canvas.requestRenderAll();
          historyManager.saveState('table:font-changed');
          this.boardManager.scheduleThumbnailUpdate();
        }
      });
    }
  }

  buildInPlaceEquationUI() {
    document.getElementById('latex-math-modal')?.remove();
    document.getElementById('msword-editor-stage')?.remove();
    document.getElementById('msword-struct-floating-dropdown')?.remove();

    // 1. Top Docked MS-Word Equation Ribbon (no blocking overlay, no insert button)
    const ribbonWrap = document.createElement('div');
    ribbonWrap.id = 'latex-math-modal';
    ribbonWrap.className = 'msword-ribbon-backdrop hidden';

    const structButtonsHtml = Object.entries(MSWORD_STRUCTURES)
      .map(([key, cfg]) => {
        const previewSym = cfg.items[0]?.label || '□';
        return `
          <button type="button" class="msword-rbtn" data-struct-menu="${key}" title="${cfg.title}: ${cfg.sub}">
            <span class="msword-rbtn-icon">${previewSym}</span>
            <span class="msword-rbtn-label"><span>${cfg.title.split(' ')[0]}</span><span>▾</span></span>
          </button>
        `;
      })
      .join('');

    ribbonWrap.innerHTML = `
      <div class="msword-ribbon-modal" role="toolbar" aria-label="MS Word Equation Ribbon">
        <div class="msword-titlebar">
          <div class="msword-titlebar-left">
            <span class="msword-tab-badge">π EQUATION</span>
            <span>Editing Directly on Canvas — Type math or LaTeX (e.g. <code>\\frac</code> + Space, <code>\\sqrt</code> + Space, <code>^</code>, <code>_</code>) • Click outside or press Enter when done</span>
          </div>
          <button type="button" id="btn-close-latex-modal" class="qa-btn qa-btn-dismiss" style="height:20px;padding:0 7px;font-size:11px;" title="Finish Editing (Enter / Esc)">✓ Done</button>
        </div>

        <div class="msword-ribbon-body">
          <!-- Group 1: Conversions (Professional 2D vs. Linear Raw LaTeX) & Equation Font Size -->
          <div class="msword-ribbon-group">
            <div class="msword-group-content" style="gap:6px;">
              <div class="msword-conversions-col">
                <button type="button" id="btn-conv-professional" class="msword-conv-btn active" title="2D Professional Typeset Display">
                  <span>𝑎/𝑏</span><span>Professional (2D)</span>
                </button>
                <button type="button" id="btn-conv-linear" class="msword-conv-btn" title="Edit or Paste Raw LaTeX Code Directly (Ctrl+L)">
                  <span>\\LaTeX</span><span>Linear (LaTeX Code)</span>
                </button>
              </div>
              <div class="msword-conversions-col" style="align-items:center;">
                <div style="display:inline-flex;align-items:center;gap:3px;">
                  <button type="button" id="btn-math-size-dec" class="msword-conv-btn" style="padding:2px 6px;" title="Decrease Equation Font Size">A−</button>
                  <select id="select-math-font-size" class="msword-conv-btn" style="padding:2px 4px;font-weight:800;cursor:pointer;" title="Equation Font Size on Canvas">
                    <option value="18">18px</option>
                    <option value="22">22px</option>
                    <option value="28" selected>28px</option>
                    <option value="36">36px</option>
                    <option value="44">44px</option>
                    <option value="54">54px</option>
                    <option value="64">64px</option>
                  </select>
                  <button type="button" id="btn-math-size-inc" class="msword-conv-btn" style="padding:2px 6px;" title="Increase Equation Font Size">A+</button>
                </div>
                <span style="font-size:9.5px;font-weight:700;color:#475569;">Equation Size</span>
              </div>
            </div>
            <div class="msword-group-caption">Format &amp; Size</div>
          </div>

          <!-- Group 2: Symbols Gallery -->
          <div class="msword-ribbon-group">
            <div class="msword-group-content">
              <div class="msword-symbols-box">
                <div class="msword-sym-tabs">
                  <button type="button" class="msword-sym-tab active" data-sym-cat="basic">Basic Math</button>
                  <button type="button" class="msword-sym-tab" data-sym-cat="greek">Greek</button>
                  <button type="button" class="msword-sym-tab" data-sym-cat="arrows">Arrows / Phys</button>
                </div>
                <div id="msword-sym-grid" class="msword-sym-grid"></div>
              </div>
            </div>
            <div class="msword-group-caption">Symbols</div>
          </div>

          <!-- Group 3: MS-Word Structures -->
          <div class="msword-ribbon-group" style="flex:1;">
            <div class="msword-group-content">
              <div class="msword-structures-grid">
                ${structButtonsHtml}
              </div>
            </div>
            <div class="msword-group-caption">Structures</div>
          </div>
        </div>

        <!-- SSC / HSC Physics, Calculus & Algebra Quick-Insert Preset Strip -->
        <div class="msword-preset-strip">
          <div class="msword-preset-cats">
            <button type="button" class="msword-preset-cat-btn active" data-preset-cat="physics">⚡ SSC/HSC Physics</button>
            <button type="button" class="msword-preset-cat-btn" data-preset-cat="calculus">∫ HSC Calculus</button>
            <button type="button" class="msword-preset-cat-btn" data-preset-cat="algebra">📐 Algebra &amp; Trig</button>
          </div>
          <div id="msword-preset-chips-row" class="msword-preset-chips-row"></div>
        </div>
      </div>
    `;

    // 2. Direct On-Canvas Equation Frame (Positioned at exact canvas world coordinates!)
    const inplaceStage = document.createElement('div');
    inplaceStage.id = 'msword-editor-stage';
    inplaceStage.className = 'msword-canvas-inplace-box hidden';
    inplaceStage.innerHTML = `
      <math-field id="msword-mathfield" class="msword-mathfield-el" virtual-keyboard-policy="off"></math-field>
      <input
        id="msword-linear-input"
        type="text"
        class="msword-linear-input hidden"
        placeholder="Type or paste raw LaTeX here (e.g. \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a})..."
        autocomplete="off"
        spellcheck="false"
      />
    `;

    // 3. Structure Dropdown Popover
    const dropdownEl = document.createElement('div');
    dropdownEl.id = 'msword-struct-floating-dropdown';
    dropdownEl.className = 'msword-struct-dropdown hidden';

    document.body.appendChild(ribbonWrap);
    document.body.appendChild(inplaceStage);
    document.body.appendChild(dropdownEl);

    this.modalEl = ribbonWrap;
    this.editorStageEl = inplaceStage;
    this.mathFieldEl = inplaceStage.querySelector('#msword-mathfield');
    this.linearInputEl = inplaceStage.querySelector('#msword-linear-input');
    this.structDropdownEl = dropdownEl;

    this.configureMathFieldInlineShortcuts();
    this.renderSymbolsGrid('basic');
    this.renderPresetStrip('physics');

    const emitLiveMath = () => this.emitLiveMathPreview(true);
    this.mathFieldEl?.addEventListener('input', emitLiveMath);
    this.linearInputEl?.addEventListener('input', emitLiveMath);
  }

  emitLiveMathPreview(visible = true) {
    const isOpen =
      visible &&
      this.editorStageEl &&
      !this.editorStageEl.classList.contains('hidden');
    window.dispatchEvent(
      new CustomEvent('omni:math-live-state', {
        detail: {
          visible: Boolean(isOpen),
          worldPos: { ...this.activeWorldPos },
          latex: isOpen ? this.getEditorLatexValue() : '',
          fontSize: this.currentMathFontSize || 28
        }
      })
    );
  }

  renderPresetStrip(catKey = 'physics') {
    this.activePresetCat = catKey;
    const rowEl = document.getElementById('msword-preset-chips-row');
    if (!rowEl) return;
    const group = SSC_HSC_FORMULA_PRESETS[catKey] || SSC_HSC_FORMULA_PRESETS.physics;
    rowEl.innerHTML = '';

    group.items.forEach((item) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'msword-preset-chip';
      chip.textContent = item.label;
      chip.title = `${item.desc} (${item.latex})`;
      chip.addEventListener('mousedown', (e) => e.preventDefault());
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        this.insertLatexSnippet(item.latex);
      });
      rowEl.appendChild(chip);
    });
  }

  configureMathFieldInlineShortcuts() {
    const mf = this.mathFieldEl;
    if (!mf) return;

    // Enable seamless inline LaTeX mode & standard shortcuts inside <math-field>
    const applyConfig = () => {
      try {
        mf.smartMode = true;
        mf.smartFence = true;
        mf.smartSuperscript = false;
        mf.mathVirtualKeyboardPolicy = 'off';
        mf.inlineShortcuts = {
          ...(mf.inlineShortcuts || {}),
          sqrt: '\\sqrt{#?}',
          cbrt: '\\sqrt[3]{#?}',
          frac: '\\frac{#?}{#?}',
          int: '\\int_{#?}^{#?}',
          sum: '\\sum_{#?}^{#?}',
          prod: '\\prod_{#?}^{#?}',
          lim: '\\lim_{x\\to #?}',
          alpha: '\\alpha',
          beta: '\\beta',
          gamma: '\\gamma',
          delta: '\\delta',
          Delta: '\\Delta',
          theta: '\\theta',
          lambda: '\\lambda',
          mu: '\\mu',
          pi: '\\pi',
          sigma: '\\sigma',
          omega: '\\omega',
          Omega: '\\Omega',
          infty: '\\infty',
          pm: '\\pm',
          approx: '\\approx',
          neq: '\\neq',
          leq: '\\leq',
          geq: '\\geq',
          times: '\\times',
          cdot: '\\cdot',
          vec: '\\vec{#?}',
          hat: '\\hat{#?}'
        };
      } catch (_) {}
    };

    applyConfig();
    setTimeout(applyConfig, 350);
  }

  renderSymbolsGrid(categoryKey) {
    this.activeSymCategory = categoryKey;
    const grid = document.getElementById('msword-sym-grid');
    if (!grid) return;
    const cat = MSWORD_SYMBOL_PALETTES[categoryKey] || MSWORD_SYMBOL_PALETTES.basic;
    grid.innerHTML = '';

    cat.items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'msword-sym-cell';
      btn.textContent = item.label;
      btn.title = `Insert ${item.latex}`;
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.insertLatexSnippet(item.latex);
      });
      grid.appendChild(btn);
    });
  }

  openStructureDropdown(structKey, anchorBtn) {
    if (!this.structDropdownEl) return;
    if (
      this.activeStructDropdownKey === structKey &&
      !this.structDropdownEl.classList.contains('hidden')
    ) {
      this.closeFloatingDropdown();
      return;
    }

    const cfg = MSWORD_STRUCTURES[structKey];
    if (!cfg) return;
    this.activeStructDropdownKey = structKey;

    this.modalEl.querySelectorAll('[data-struct-menu]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-struct-menu') === structKey);
    });

    this.structDropdownEl.innerHTML = `
      <div style="font-size:11px;font-weight:800;color:#0f172a;border-bottom:1px solid #e2e8f0;padding-bottom:4px;">
        ${cfg.title} <span style="font-weight:500;color:#64748b;">— ${cfg.sub}</span>
      </div>
      <div class="msword-struct-item-grid">
        ${cfg.items
          .map(
            (it, idx) => `
          <button type="button" class="msword-struct-card" data-struct-idx="${idx}">
            <span class="msword-struct-preview">${it.label}</span>
            <span class="msword-struct-desc">${it.desc}</span>
          </button>
        `
          )
          .join('')}
      </div>
    `;

    this.structDropdownEl.querySelectorAll('[data-struct-idx]').forEach((card) => {
      card.addEventListener('mousedown', (e) => e.preventDefault());
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(card.getAttribute('data-struct-idx'));
        const item = cfg.items[idx];
        if (item) {
          this.insertLatexSnippet(item.latex);
        }
        this.closeFloatingDropdown();
      });
    });

    const rect = anchorBtn.getBoundingClientRect();
    this.structDropdownEl.classList.remove('hidden');
    const ddW = this.structDropdownEl.offsetWidth || 250;
    const left = Math.max(8, Math.min(window.innerWidth - ddW - 8, rect.left));
    this.structDropdownEl.style.left = `${Math.round(left)}px`;
    this.structDropdownEl.style.top = `${Math.round(rect.bottom + 6)}px`;
  }

  closeFloatingDropdown() {
    this.activeStructDropdownKey = null;
    this.structDropdownEl?.classList.add('hidden');
    this.modalEl?.querySelectorAll('[data-struct-menu]').forEach((b) => {
      b.classList.remove('active');
    });
  }

  getEditorLatexValue() {
    if (this.displayFormat === 'linear' && this.linearInputEl) {
      return (this.linearInputEl.value || '').trim();
    }
    if (this.mathFieldEl && typeof this.mathFieldEl.getValue === 'function') {
      return (this.mathFieldEl.getValue('latex') || '').trim();
    }
    return (this.mathFieldEl?.value || this.linearInputEl?.value || '').trim();
  }

  setEditorLatexValue(latex) {
    const clean = String(latex || '');
    if (this.mathFieldEl) {
      if (typeof this.mathFieldEl.setValue === 'function') {
        this.mathFieldEl.setValue(clean);
      } else {
        this.mathFieldEl.value = clean;
      }
    }
    if (this.linearInputEl) {
      this.linearInputEl.value = clean;
    }
    if (this.editorStageEl && !this.editorStageEl.classList.contains('hidden')) {
      this.emitLiveMathPreview(true);
    }
  }

  insertLatexSnippet(snippet) {
    if (this.displayFormat === 'linear' && this.linearInputEl) {
      const cleanSnippet = snippet.replace(/#0|#\?/g, '');
      const el = this.linearInputEl;
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      el.value = el.value.slice(0, start) + cleanSnippet + el.value.slice(end);
      el.focus();
      el.setSelectionRange(start + cleanSnippet.length, start + cleanSnippet.length);
      return;
    }

    const mf = this.mathFieldEl;
    if (!mf) return;
    this.focusMathFieldImmediate();
    if (typeof mf.executeCommand === 'function') {
      mf.executeCommand(['insert', snippet]);
    } else {
      this.setEditorLatexValue(`${this.getEditorLatexValue()} ${snippet.replace(/#0|#\?/g, '')}`);
    }
  }

  setDisplayFormat(mode) {
    const currentLatex = this.getEditorLatexValue();
    this.displayFormat = mode === 'linear' ? 'linear' : 'professional';

    document
      .getElementById('btn-conv-professional')
      ?.classList.toggle('active', this.displayFormat === 'professional');
    document
      .getElementById('btn-conv-linear')
      ?.classList.toggle('active', this.displayFormat === 'linear');

    if (this.displayFormat === 'linear') {
      this.mathFieldEl?.classList.add('hidden');
      this.linearInputEl?.classList.remove('hidden');
      if (this.linearInputEl) {
        this.linearInputEl.value = currentLatex;
        this.linearInputEl.focus();
      }
    } else {
      this.linearInputEl?.classList.add('hidden');
      this.mathFieldEl?.classList.remove('hidden');
      this.setEditorLatexValue(currentLatex);
      this.focusMathFieldImmediate();
    }
  }

  focusMathFieldImmediate() {
    if (!this.editorStageEl || this.editorStageEl.classList.contains('hidden')) return;
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
      document.activeElement.blur();
    }
    if (this.displayFormat === 'linear') {
      this.linearInputEl?.focus();
      return;
    }
    const mf = this.mathFieldEl;
    if (!mf) return;
    try {
      mf.focus();
      const shadowSink =
        mf.shadowRoot &&
        mf.shadowRoot.querySelector('textarea, [contenteditable="true"], input');
      if (shadowSink && typeof shadowSink.focus === 'function') {
        shadowSink.focus();
      }
    } catch (_) {}
  }

  /**
   * Positions the on-canvas equation box at `this.activeWorldPos` (and scales it with board zoom)
   * so the user edits directly on the canvas where the equation will appear!
   */
  syncInPlaceStagePosition() {
    if (!this.editorStageEl || this.editorStageEl.classList.contains('hidden')) return;

    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
    const zoom = vpt[0] || 1;
    const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();

    const screenX = rect.left + (this.activeWorldPos.x * zoom + vpt[4]);
    const screenY = rect.top + (this.activeWorldPos.y * zoom + vpt[5]);

    const state = store.getState();
    const inkColor = resolveAutoContrastColor(state.theme, state.customBgColor);

    this.editorStageEl.style.left = `${Math.round(screenX)}px`;
    this.editorStageEl.style.top = `${Math.round(screenY)}px`;

    const baseSize = Number(this.currentMathFontSize) || 28;
    if (this.mathFieldEl) {
      this.mathFieldEl.style.color = inkColor;
      this.mathFieldEl.style.fontSize = `${Math.max(14, Math.round(baseSize * zoom))}px`;
    }
    if (this.linearInputEl) {
      this.linearInputEl.style.fontSize = `${Math.max(13, Math.round(Math.min(26, baseSize * 0.65) * zoom))}px`;
    }
  }

  setMathFontSize(nextSize) {
    const clamped = Math.max(14, Math.min(72, Math.round(Number(nextSize) || 28)));
    this.currentMathFontSize = clamped;
    const sizeSelect = document.getElementById('select-math-font-size');
    if (sizeSelect) {
      const matchOpt = Array.from(sizeSelect.options).find((o) => Number(o.value) === clamped);
      if (!matchOpt) {
        const customOpt = document.createElement('option');
        customOpt.value = String(clamped);
        customOpt.textContent = `${clamped}px`;
        sizeSelect.appendChild(customOpt);
      }
      sizeSelect.value = String(clamped);
    }
    this.syncInPlaceStagePosition();
    this.focusMathFieldImmediate();
  }

  spawnOrEditEquationAtCenter() {
    const active = this.canvas.getActiveObject();
    if (active && isLatexMathObject(active)) {
      this.openMathModal(active);
      return;
    }
    const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
    const zoom = vpt[0] || 1;
    const worldX = Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom) - 60;
    const worldY = Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom) - 24;
    this.openMathModal(null, { x: worldX, y: worldY });
  }

  /**
   * Opens the in-place equation box directly on the canvas at `worldCoords` (or over `existingMathObj`).
   */
  openMathModal(existingMathObj = null, worldCoords = null) {
    if (this.editorStageEl && !this.editorStageEl.classList.contains('hidden')) {
      this.commitMathToBoard();
    }

    this.editingTarget =
      existingMathObj && isLatexMathObject(existingMathObj) ? existingMathObj : null;

    if (this.editingTarget) {
      this.activeWorldPos = {
        x: Math.round(this.editingTarget.left || 400),
        y: Math.round(this.editingTarget.top || 260)
      };
      if (this.editingTarget.mathMeta?.fontSize) {
        this.setMathFontSize(this.editingTarget.mathMeta.fontSize);
      }
      // Temporarily hide the existing object on canvas while editing it in place
      this.editingTarget.set('visible', false);
      this.canvas.discardActiveObject();
      this.canvas.requestRenderAll();
    } else if (worldCoords && typeof worldCoords.x === 'number') {
      this.activeWorldPos = {
        x: Math.round(worldCoords.x),
        y: Math.round(worldCoords.y)
      };
    } else {
      const vpt = this.canvas.viewportTransform || [1, 0, 0, 1, 47, 62];
      const zoom = vpt[0] || 1;
      const cursor = this.boardManager.inkEngine?.cursorWorldPos;
      this.activeWorldPos = cursor
        ? { x: Math.round(cursor.x), y: Math.round(cursor.y - 18) }
        : {
            x: Math.round((this.canvas.getWidth() / 2 - vpt[4]) / zoom) - 60,
            y: Math.round((this.canvas.getHeight() / 2 - vpt[5]) / zoom) - 24
          };
    }

    const initialLatex = this.editingTarget?.mathMeta?.latex || '';
    this.displayFormat = 'professional';
    this.mathFieldEl?.classList.remove('hidden');
    this.linearInputEl?.classList.add('hidden');
    document.getElementById('btn-conv-professional')?.classList.add('active');
    document.getElementById('btn-conv-linear')?.classList.remove('active');

    this.setEditorLatexValue(initialLatex);

    this.modalEl.classList.remove('hidden');
    this.editorStageEl.classList.remove('hidden');
    this.syncInPlaceStagePosition();
    this.emitLiveMathPreview(true);

    this.focusMathFieldImmediate();
    requestAnimationFrame(() => {
      this.focusMathFieldImmediate();
      setTimeout(() => this.focusMathFieldImmediate(), 35);
    });
  }

  closeMathModal(restoreHiddenTarget = true) {
    this.closeFloatingDropdown();
    if (restoreHiddenTarget && this.editingTarget) {
      this.editingTarget.set('visible', true);
      this.canvas.setActiveObject(this.editingTarget);
      this.editingTarget = null;
      this.canvas.requestRenderAll();
    }
    this.modalEl?.classList.add('hidden');
    this.editorStageEl?.classList.add('hidden');
    this.emitLiveMathPreview(false);
  }

  bindInPlaceEvents() {
    document.getElementById('btn-close-latex-modal')?.addEventListener('click', () => {
      this.commitMathToBoard();
    });

    document.getElementById('btn-conv-professional')?.addEventListener('click', () => {
      this.setDisplayFormat('professional');
    });
    document.getElementById('btn-conv-linear')?.addEventListener('click', () => {
      this.setDisplayFormat('linear');
    });

    const sizeSelect = document.getElementById('select-math-font-size');
    sizeSelect?.addEventListener('change', (e) => {
      e.stopPropagation();
      this.setMathFontSize(Number(e.target.value) || 28);
    });
    document.getElementById('btn-math-size-dec')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setMathFontSize((this.currentMathFontSize || 28) - 4);
    });
    document.getElementById('btn-math-size-inc')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setMathFontSize((this.currentMathFontSize || 28) + 4);
    });

    this.modalEl.querySelectorAll('[data-sym-cat]').forEach((tab) => {
      tab.addEventListener('mousedown', (e) => e.preventDefault());
      tab.addEventListener('click', (e) => {
        e.stopPropagation();
        const cat = tab.getAttribute('data-sym-cat');
        this.modalEl.querySelectorAll('[data-sym-cat]').forEach((t) => {
          t.classList.toggle('active', t === tab);
        });
        this.renderSymbolsGrid(cat);
      });
    });

    this.modalEl.querySelectorAll('[data-preset-cat]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cat = btn.getAttribute('data-preset-cat');
        this.modalEl.querySelectorAll('[data-preset-cat]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.renderPresetStrip(cat);
      });
    });

    this.modalEl.querySelectorAll('[data-struct-menu]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = btn.getAttribute('data-struct-menu');
        this.openStructureDropdown(key, btn);
      });
    });

    // Clicking anywhere on the canvas outside the equation box & top ribbon automatically commits the equation in place!
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.editorStageEl || this.editorStageEl.classList.contains('hidden')) return;
        const t = e.target;
        if (
          this.editorStageEl.contains(t) ||
          this.modalEl?.contains(t) ||
          this.structDropdownEl?.contains(t) ||
          t.closest?.('#btn-dock-latex-math') ||
          t.closest?.('[data-more-tool="math"]')
        ) {
          if (!this.structDropdownEl?.contains(t) && !t.closest?.('[data-struct-menu]')) {
            this.closeFloatingDropdown();
          }
          return;
        }
        this.commitMathToBoard();
      },
      true
    );

    // Global `Alt + =` shortcut (like MS Word) + direct keystroke routing while on-canvas box is open
    window.addEventListener(
      'keydown',
      (e) => {
        // 1. MS Word `Alt + =` Shortcut to spawn/edit equation on canvas immediately
        if (e.altKey && (e.key === '=' || e.key === '+' || e.code === 'Equal')) {
          e.preventDefault();
          e.stopPropagation();
          if (this.editorStageEl && !this.editorStageEl.classList.contains('hidden')) {
            this.commitMathToBoard();
          } else {
            const active = this.canvas.getActiveObject();
            if (active && isLatexMathObject(active)) {
              this.openMathModal(active);
            } else {
              this.openMathModal(null);
            }
          }
          return;
        }

        if (!this.editorStageEl || this.editorStageEl.classList.contains('hidden')) return;

        // 2. Ctrl + L toggles between Professional (2D) and Linear (Raw LaTeX)
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
          e.preventDefault();
          e.stopPropagation();
          this.setDisplayFormat(
            this.displayFormat === 'professional' ? 'linear' : 'professional'
          );
          return;
        }

        // 3. Escape or Enter commits the equation directly on the canvas
        if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
          e.preventDefault();
          e.stopPropagation();
          this.commitMathToBoard();
          return;
        }

        const activeEl = document.activeElement;
        const isInsideMathField =
          activeEl === this.mathFieldEl ||
          this.mathFieldEl?.contains(activeEl) ||
          activeEl === this.linearInputEl;

        if (isInsideMathField) return;

        this.focusMathFieldImmediate();

        if (this.displayFormat === 'linear' && this.linearInputEl) {
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            e.stopPropagation();
            this.linearInputEl.value += e.key;
          } else if (e.key === 'Backspace') {
            e.preventDefault();
            e.stopPropagation();
            this.linearInputEl.value = this.linearInputEl.value.slice(0, -1);
          }
          return;
        }

        const mf = this.mathFieldEl;
        if (!mf) return;

        if (e.key === 'Backspace') {
          e.preventDefault();
          e.stopPropagation();
          mf.executeCommand?.('deleteBackward');
        } else if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          mf.executeCommand?.(['insert', '\\;']);
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          mf.executeCommand?.(['insert', e.key]);
        }
      },
      true
    );
  }

  async recolorAllMathObjectsForTheme() {
    const state = store.getState();
    const targetColor = resolveAutoContrastColor(state.theme, state.customBgColor);
    this.syncInPlaceStagePosition();

    const allObjects = [...this.canvas.getObjects()];
    const mathObjects = allObjects.filter(
      (obj) => obj && isLatexMathObject(obj) && obj.autoContrast !== false && obj.mathMeta?.latex
    );
    if (mathObjects.length === 0) return;

    const activeObj = this.canvas.getActiveObject();
    let updatedAny = false;

    for (const oldObj of mathObjects) {
      if (oldObj.mathMeta.renderedColor === targetColor) continue;
      const fontSize = Number(oldObj.mathMeta.fontSize) || 28;
      const newObj = await this.renderLatexToFabricObject(
        oldObj.mathMeta.latex,
        targetColor,
        fontSize
      );
      if (!newObj) continue;

      const idx = this.canvas.getObjects().indexOf(oldObj);
      if (idx < 0) continue;

      newObj.set({
        left: oldObj.left,
        top: oldObj.top,
        scaleX: oldObj.scaleX,
        scaleY: oldObj.scaleY,
        angle: oldObj.angle,
        flipX: oldObj.flipX,
        flipY: oldObj.flipY,
        visible: oldObj.visible,
        attachedStickyId: oldObj.attachedStickyId || null,
        objectCaching: false
      });

      stampOmniMetadata(newObj, {
        omniId: oldObj.omniId,
        omniType: 'latex-math',
        omniLocked: Boolean(oldObj.omniLocked),
        infiniteCloner: Boolean(oldObj.infiniteCloner),
        autoContrast: Boolean(oldObj.autoContrast ?? true),
        fixedStrokeWidth: Boolean(oldObj.fixedStrokeWidth ?? true),
        baseStrokeColor: oldObj.baseStrokeColor || NEUTRAL_DARK_INK
      });

      newObj.set('mathMeta', {
        ...oldObj.mathMeta,
        renderedColor: targetColor
      });
      newObj.setCoords();
      applyObjectInteractionState(newObj);

      const wasActive = activeObj === oldObj;
      this.canvas.remove(oldObj);
      this.canvas.insertAt(newObj, idx, false);
      if (wasActive) {
        this.canvas.setActiveObject(newObj);
      }
      if (this.editingTarget === oldObj) {
        this.editingTarget = newObj;
      }
      updatedAny = true;
    }

    if (updatedAny) {
      this.canvas.requestRenderAll();
      this.boardManager.scheduleThumbnailUpdate();
    }
  }

  bindCanvasHooks() {
    this.canvas.on('after:render', () => {
      this.syncInPlaceStagePosition();
    });

    store.on('theme:changed', () => {
      this.recolorAllMathObjectsForTheme();
    });

    store.on('page:switched', () => {
      setTimeout(() => this.recolorAllMathObjectsForTheme(), 40);
    });

    // Double-clicking any existing equation on the board edits it in place!
    this.canvas.on('mouse:dblclick', (opt) => {
      const target = opt.target;
      if (target && isLatexMathObject(target) && !target.omniLocked) {
        this.openMathModal(target);
      }
    });

    // If user switches activeTool to 'math' and clicks anywhere on the board, spawn the in-place equation box at that click point
    this.canvas.on('mouse:down', (opt) => {
      if (store.getState().activeTool !== 'math') return;
      const evt = opt.e;
      if (!evt || evt.button !== 0) return;
      if (opt.target && isLatexMathObject(opt.target)) {
        this.openMathModal(opt.target);
        return;
      }
      const worldPt = this.boardManager.inkEngine.clientToWorld(evt.clientX, evt.clientY);
      this.openMathModal(null, worldPt);
    });
  }

  async renderLatexToFabricObject(latex, strokeColor, fontSize = 28) {
    const { fabric } = window;
    const exScale = (Number(fontSize) || 28) * 0.482;

    if (window.MathJax && typeof window.MathJax.tex2svgPromise === 'function') {
      try {
        const wrapper = await window.MathJax.tex2svgPromise(latex, { display: true });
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
          const pxW = Math.max(20, Math.round(exWidth * exScale));
          const pxH = Math.max(18, Math.round(exHeight * exScale));
          svgEl.setAttribute('width', `${pxW}px`);
          svgEl.setAttribute('height', `${pxH}px`);

          const svgString = new XMLSerializer().serializeToString(svgEl);
          const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svgString)}`;

          return await new Promise((resolve) => {
            fabric.Image.fromURL(
              dataUrl,
              (imgObj) => {
                resolve(imgObj);
              },
              { crossOrigin: 'anonymous' }
            );
          });
        }
      } catch (_) {}
    }

    // Fallback readable math text if offline before MathJax loads
    const readable = latex
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
      .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
      .replace(/\\pm/g, '±')
      .replace(/\\times/g, '×')
      .replace(/\\div/g, '÷')
      .replace(/\\pi/g, 'π')
      .replace(/\\alpha/g, 'α')
      .replace(/\\beta/g, 'β')
      .replace(/\\theta/g, 'θ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\infty/g, '∞');

    return new fabric.Text(readable || latex, {
      fontFamily: "'STIX Two Text', 'Cambria Math', serif",
      fontSize: Number(fontSize) || 28,
      fontWeight: '600',
      fill: strokeColor
    });
  }

  async commitMathToBoard() {
    if (this.isCommitting) return;
    const rawLatex = this.getEditorLatexValue().replace(/#0|#\?/g, '').trim();

    // If the box is empty, simply close it (or delete if user cleared an existing equation)
    if (!rawLatex) {
      if (this.editingTarget) {
        this.canvas.remove(this.editingTarget);
        this.editingTarget = null;
        this.canvas.requestRenderAll();
        historyManager.saveState('math:deleted');
        this.boardManager.scheduleThumbnailUpdate();
      }
      this.closeMathModal(false);
      return;
    }

    this.isCommitting = true;
    const targetToReplace = this.editingTarget;
    const spawnPos = { ...this.activeWorldPos };
    const chosenFontSize = Number(this.currentMathFontSize) || 28;

    this.modalEl?.classList.add('hidden');
    this.editorStageEl?.classList.add('hidden');
    this.closeFloatingDropdown();
    this.emitLiveMathPreview(false);

    try {
      const state = store.getState();
      const strokeColor = resolveAutoContrastColor(state.theme, state.customBgColor);
      const mathObj = await this.renderLatexToFabricObject(
        rawLatex,
        strokeColor,
        chosenFontSize
      );

      if (mathObj) {
        mathObj.set({
          left: targetToReplace ? targetToReplace.left : spawnPos.x,
          top: targetToReplace ? targetToReplace.top : spawnPos.y,
          scaleX: targetToReplace ? targetToReplace.scaleX : 1,
          scaleY: targetToReplace ? targetToReplace.scaleY : 1,
          angle: targetToReplace ? targetToReplace.angle : 0,
          visible: true,
          attachedStickyId: targetToReplace?.attachedStickyId || null,
          objectCaching: false
        });

        stampOmniMetadata(mathObj, {
          omniId: targetToReplace?.omniId || generateOmniId('math'),
          omniType: 'latex-math',
          autoContrast: true,
          fixedStrokeWidth: true,
          baseStrokeColor: NEUTRAL_DARK_INK
        });

        mathObj.set('mathMeta', {
          latex: rawLatex,
          fontSize: chosenFontSize,
          renderedColor: strokeColor,
          createdAt: Date.now()
        });
        applyObjectInteractionState(mathObj);

        if (targetToReplace && this.canvas.getObjects().includes(targetToReplace)) {
          const idx = this.canvas.getObjects().indexOf(targetToReplace);
          this.canvas.remove(targetToReplace);
          this.canvas.insertAt(mathObj, idx, false);
        } else {
          this.canvas.add(mathObj);
        }

        this.editingTarget = null;
        store.setState({ activeTool: 'select' }, 'tool:changed');
        this.canvas.setActiveObject(mathObj);
        this.canvas.requestRenderAll();
        this.boardManager.checkElasticBoundsForObject(mathObj);
        this.boardManager.updateSelectionTelemetry();
        historyManager.saveState('math:committed');
        this.boardManager.scheduleThumbnailUpdate();
      }
    } finally {
      this.isCommitting = false;
      this.editingTarget = null;
    }
  }
}

export function initLatexMathAndFonts(omniApp) {
  return new LatexMathAndFontsFeature(omniApp);
}

export default initLatexMathAndFonts;