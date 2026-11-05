/**
 * OmniBoard PWA — Task B Overhaul:
 * MS Word Equation Ribbon Standard & Latin Modern Math Typography (`js/features/latex-math-and-fonts.js`)
 *
 * Complete Feature Set:
 *  1. MS Word Equation Ribbon Architecture:
 *     - Tools & Conversions Group: [π Equation ▾] [/ Unicode] [{} LaTeX] [ab Text] [e^x Convert ▾ (Professional / Linear)]
 *     - Categorized Symbols Gallery with Filter Dropdown: Basic Math, Greek Letters, Letter-Like Symbols,
 *       Operators, Arrows, Negated Relations, Scripts, and Geometry.
 *     - 11 MS Word Structure Dropdowns: Fraction, Script, Radical, Integral, Large Operator,
 *       Bracket, Function, Accent, Limit and Log, Operator, and Matrix.
 *  2. Latin Modern Math Standard:
 *     - Default font for the WYSIWYG equation editor, vector SVG output, and Rich Text / Table Font Selector.
 *  3. True Mouse-Click Caret Placement:
 *     - Native shadow-DOM pointer hit-testing enabled so clicking any numerator, denominator, exponent,
 *       or matrix cell places the cursor at the exact mouse click location.
 *  4. 100% True Vector SVG Output via MathJax v3 (`tex2svgPromise`, `fontCache: 'none'`)
 *     with on-canvas "✏️ Edit Vector Math Equation" pill + Double-Click re-editing.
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
  {
    id: "'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif",
    label: 'Latin Modern Math (STEM Standard)'
  },
  {
    id: "'Cambria Math', Cambria, 'Palatino Linotype', serif",
    label: 'Cambria Math (MS Word)'
  },
  {
    id: 'Inter, system-ui, sans-serif',
    label: 'Inter / Sans (UI Default)'
  },
  {
    id: "'Times New Roman', Georgia, serif",
    label: 'Times / Academic Serif'
  },
  {
    id: "'JetBrains Mono', monospace",
    label: 'JetBrains Mono (Code)'
  },
  {
    id: "'Comic Sans MS', 'Chalkboard SE', cursive",
    label: 'Comic / Classroom Chalk'
  },
  {
    id: 'Georgia, serif',
    label: 'Georgia (Presentation)'
  }
];

export const BUILTIN_EQUATIONS_GALLERY = [
  {
    label: 'Quadratic Formula',
    preview: 'x = (-b ± √(b²-4ac)) / 2a',
    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'
  },
  {
    label: 'Area of Circle',
    preview: 'A = πr²',
    latex: 'A = \\pi r^2'
  },
  {
    label: 'Binomial Theorem',
    preview: '(x+a)ⁿ = ∑ (n k) xᵏaⁿ⁻ᵏ',
    latex: '(x + a)^n = \\sum_{k=0}^{n} \\binom{n}{k} x^k a^{n-k}'
  },
  {
    label: 'Expansion of a Sum',
    preview: '(1+x)ⁿ = 1 + nx/1! + ...',
    latex: '(1 + x)^n = 1 + \\frac{nx}{1!} + \\frac{n(n-1)x^2}{2!} + \\cdots'
  },
  {
    label: 'Fourier Series',
    preview: 'f(x) = a₀/2 + ∑ (aₙcos + bₙsin)',
    latex: 'f(x) = \\frac{a_0}{2} + \\sum_{n=1}^{\\infty} \\left( a_n \\cos\\frac{n\\pi x}{L} + b_n \\sin\\frac{n\\pi x}{L} \\right)'
  },
  {
    label: 'Pythagorean Identity',
    preview: 'sin²θ + cos²θ = 1',
    latex: '\\sin^2\\theta + \\cos^2\\theta = 1'
  },
  {
    label: 'Gaussian Integral',
    preview: '∫ e⁻ˣ² dx = √π / 2',
    latex: '\\int_{0}^{\\infty} e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}'
  },
  {
    label: 'Taylor Series',
    preview: 'eˣ = ∑ xⁿ / n!',
    latex: 'e^x = \\sum_{n=0}^{\\infty} \\frac{x^n}{n!}'
  },
  {
    label: 'Limit Definition of Derivative',
    preview: "f'(x) = lim (f(x+h)-f(x))/h",
    latex: "f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}"
  },
  {
    label: 'Linear System (2×2 Matrix)',
    preview: '[a b; c d][x; y] = [e; f]',
    latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} \\begin{pmatrix} x \\\\ y \\end{pmatrix} = \\begin{pmatrix} e \\\\ f \\end{pmatrix}'
  }
];

/**
 * Categorized MS Word Symbol Sets (Matches Reference Image 4)
 */
export const WORD_SYMBOL_CATEGORIES = {
  basic: {
    label: 'Basic Math',
    items: [
      { sym: '±', tex: '\\pm ' },
      { sym: '∞', tex: '\\infty ' },
      { sym: '=', tex: '=' },
      { sym: '≠', tex: '\\neq ' },
      { sym: '~', tex: '\\sim ' },
      { sym: '×', tex: '\\times ' },
      { sym: '÷', tex: '\\div ' },
      { sym: '!', tex: '!' },
      { sym: '∝', tex: '\\propto ' },
      { sym: '<', tex: '<' },
      { sym: '≪', tex: '\\ll ' },
      { sym: '>', tex: '>' },
      { sym: '≫', tex: '\\gg ' },
      { sym: '≤', tex: '\\leq ' },
      { sym: '≥', tex: '\\geq ' },
      { sym: '∓', tex: '\\mp ' },
      { sym: '≅', tex: '\\cong ' },
      { sym: '≈', tex: '\\approx ' },
      { sym: '≡', tex: '\\equiv ' },
      { sym: '∀', tex: '\\forall ' },
      { sym: '∁', tex: '\\complement ' },
      { sym: '∂', tex: '\\partial ' },
      { sym: '√', tex: '\\sqrt{#?}' },
      { sym: '∛', tex: '\\sqrt[3]{#?}' },
      { sym: '∜', tex: '\\sqrt[4]{#?}' },
      { sym: '∪', tex: '\\cup ' },
      { sym: '∩', tex: '\\cap ' },
      { sym: '∅', tex: '\\emptyset ' },
      { sym: '%', tex: '\\%' },
      { sym: '°', tex: '^\\circ ' },
      { sym: '°F', tex: '^\\circ\\mathrm{F}' },
      { sym: '°C', tex: '^\\circ\\mathrm{C}' },
      { sym: 'Δ', tex: '\\Delta ' },
      { sym: '∇', tex: '\\nabla ' },
      { sym: '∃', tex: '\\exists ' },
      { sym: '∄', tex: '\\nexists ' },
      { sym: '∈', tex: '\\in ' },
      { sym: '∋', tex: '\\ni ' },
      { sym: '←', tex: '\\leftarrow ' },
      { sym: '↑', tex: '\\uparrow ' },
      { sym: '→', tex: '\\rightarrow ' },
      { sym: '↓', tex: '\\downarrow ' },
      { sym: '↔', tex: '\\leftrightarrow ' },
      { sym: '∴', tex: '\\therefore ' },
      { sym: '∵', tex: '\\because ' },
      { sym: '+', tex: '+' },
      { sym: '−', tex: '-' },
      { sym: '¬', tex: '\\neg ' },
      { sym: 'α', tex: '\\alpha ' },
      { sym: 'β', tex: '\\beta ' },
      { sym: 'γ', tex: '\\gamma ' },
      { sym: 'δ', tex: '\\delta ' },
      { sym: 'ε', tex: '\\varepsilon ' },
      { sym: 'ϵ', tex: '\\epsilon ' },
      { sym: 'θ', tex: '\\theta ' },
      { sym: 'ϑ', tex: '\\vartheta ' },
      { sym: 'μ', tex: '\\mu ' },
      { sym: 'π', tex: '\\pi ' },
      { sym: 'ρ', tex: '\\rho ' },
      { sym: 'σ', tex: '\\sigma ' },
      { sym: 'τ', tex: '\\tau ' },
      { sym: 'φ', tex: '\\varphi ' },
      { sym: 'ω', tex: '\\omega ' },
      { sym: '∗', tex: '\\ast ' },
      { sym: '⋅', tex: '\\cdot ' },
      { sym: '⋮', tex: '\\vdots ' },
      { sym: '⋯', tex: '\\cdots ' },
      { sym: '⋰', tex: '\\iddots ' },
      { sym: '⋱', tex: '\\ddots ' },
      { sym: 'ℵ', tex: '\\aleph ' },
      { sym: 'ℶ', tex: '\\beth ' },
      { sym: '■', tex: '\\blacksquare ' }
    ]
  },
  greek: {
    label: 'Greek Letters',
    items: [
      { sym: 'α', tex: '\\alpha ' },
      { sym: 'β', tex: '\\beta ' },
      { sym: 'γ', tex: '\\gamma ' },
      { sym: 'δ', tex: '\\delta ' },
      { sym: 'ε', tex: '\\varepsilon ' },
      { sym: 'ϵ', tex: '\\epsilon ' },
      { sym: 'ζ', tex: '\\zeta ' },
      { sym: 'η', tex: '\\eta ' },
      { sym: 'θ', tex: '\\theta ' },
      { sym: 'ϑ', tex: '\\vartheta ' },
      { sym: 'ι', tex: '\\iota ' },
      { sym: 'κ', tex: '\\kappa ' },
      { sym: 'λ', tex: '\\lambda ' },
      { sym: 'μ', tex: '\\mu ' },
      { sym: 'ν', tex: '\\nu ' },
      { sym: 'ξ', tex: '\\xi ' },
      { sym: 'π', tex: '\\pi ' },
      { sym: 'ϖ', tex: '\\varpi ' },
      { sym: 'ρ', tex: '\\rho ' },
      { sym: 'ϱ', tex: '\\varrho ' },
      { sym: 'σ', tex: '\\sigma ' },
      { sym: 'ς', tex: '\\varsigma ' },
      { sym: 'τ', tex: '\\tau ' },
      { sym: 'υ', tex: '\\upsilon ' },
      { sym: 'φ', tex: '\\varphi ' },
      { sym: 'ϕ', tex: '\\phi ' },
      { sym: 'χ', tex: '\\chi ' },
      { sym: 'ψ', tex: '\\psi ' },
      { sym: 'ω', tex: '\\omega ' },
      { sym: 'Γ', tex: '\\Gamma ' },
      { sym: 'Δ', tex: '\\Delta ' },
      { sym: 'Θ', tex: '\\Theta ' },
      { sym: 'Λ', tex: '\\Lambda ' },
      { sym: 'Ξ', tex: '\\Xi ' },
      { sym: 'Π', tex: '\\Pi ' },
      { sym: 'Σ', tex: '\\Sigma ' },
      { sym: 'Υ', tex: '\\Upsilon ' },
      { sym: 'Φ', tex: '\\Phi ' },
      { sym: 'Ψ', tex: '\\Psi ' },
      { sym: 'Ω', tex: '\\Omega ' }
    ]
  },
  letterlike: {
    label: 'Letter-Like Symbols',
    items: [
      { sym: 'ℕ', tex: '\\mathbb{N}' },
      { sym: 'ℤ', tex: '\\mathbb{Z}' },
      { sym: 'ℚ', tex: '\\mathbb{Q}' },
      { sym: 'ℝ', tex: '\\mathbb{R}' },
      { sym: 'ℂ', tex: '\\mathbb{C}' },
      { sym: 'ℙ', tex: '\\mathbb{P}' },
      { sym: 'ℍ', tex: '\\mathbb{H}' },
      { sym: 'ℏ', tex: '\\hbar ' },
      { sym: 'ℓ', tex: '\\ell ' },
      { sym: 'ℜ', tex: '\\Re ' },
      { sym: 'ℑ', tex: '\\Im ' },
      { sym: '℘', tex: '\\wp ' },
      { sym: 'ℵ', tex: '\\aleph ' },
      { sym: 'ℶ', tex: '\\beth ' },
      { sym: 'ℱ', tex: '\\mathcal{F}' },
      { sym: 'ℒ', tex: '\\mathcal{L}' },
      { sym: 'ℋ', tex: '\\mathcal{H}' },
      { sym: '𝒪', tex: '\\mathcal{O}' },
      { sym: '∂', tex: '\\partial ' },
      { sym: '∇', tex: '\\nabla ' },
      { sym: '∞', tex: '\\infty ' },
      { sym: 'Å', tex: '\\mathring{\\mathrm{A}}' }
    ]
  },
  operators: {
    label: 'Operators',
    items: [
      { sym: '+', tex: '+' },
      { sym: '−', tex: '-' },
      { sym: '±', tex: '\\pm ' },
      { sym: '∓', tex: '\\mp ' },
      { sym: '×', tex: '\\times ' },
      { sym: '÷', tex: '\\div ' },
      { sym: '⋅', tex: '\\cdot ' },
      { sym: '∘', tex: '\\circ ' },
      { sym: '∙', tex: '\\bullet ' },
      { sym: '⊕', tex: '\\oplus ' },
      { sym: '⊖', tex: '\\ominus ' },
      { sym: '⊗', tex: '\\otimes ' },
      { sym: '⊘', tex: '\\oslash ' },
      { sym: '⊙', tex: '\\odot ' },
      { sym: '∧', tex: '\\wedge ' },
      { sym: '∨', tex: '\\vee ' },
      { sym: '∩', tex: '\\cap ' },
      { sym: '∪', tex: '\\cup ' },
      { sym: '⊂', tex: '\\subset ' },
      { sym: '⊃', tex: '\\supset ' },
      { sym: '⊆', tex: '\\subseteq ' },
      { sym: '⊇', tex: '\\supseteq ' },
      { sym: '⊢', tex: '\\vdash ' },
      { sym: '⊣', tex: '\\dashv ' },
      { sym: '⊤', tex: '\\top ' },
      { sym: '⊥', tex: '\\bot ' },
      { sym: '⋆', tex: '\\star ' }
    ]
  },
  arrows: {
    label: 'Arrows',
    items: [
      { sym: '←', tex: '\\leftarrow ' },
      { sym: '→', tex: '\\rightarrow ' },
      { sym: '↑', tex: '\\uparrow ' },
      { sym: '↓', tex: '\\downarrow ' },
      { sym: '↔', tex: '\\leftrightarrow ' },
      { sym: '↕', tex: '\\updownarrow ' },
      { sym: '⇐', tex: '\\Leftarrow ' },
      { sym: '⇒', tex: '\\Rightarrow ' },
      { sym: '⇑', tex: '\\Uparrow ' },
      { sym: '⇓', tex: '\\Downarrow ' },
      { sym: '⇔', tex: '\\Leftrightarrow ' },
      { sym: '⟵', tex: '\\longleftarrow ' },
      { sym: '⟶', tex: '\\longrightarrow ' },
      { sym: '⟷', tex: '\\longleftrightarrow ' },
      { sym: '⟸', tex: '\\Longleftarrow ' },
      { sym: '⟹', tex: '\\Longrightarrow ' },
      { sym: '⟺', tex: '\\Longleftrightarrow ' },
      { sym: '↦', tex: '\\mapsto ' },
      { sym: '⟼', tex: '\\longmapsto ' },
      { sym: '⇌', tex: '\\rightleftharpoons ' },
      { sym: '⇄', tex: '\\leftrightarrows ' },
      { sym: '↗', tex: '\\nearrow ' },
      { sym: '↘', tex: '\\searrow ' },
      { sym: '↙', tex: '\\swarrow ' },
      { sym: '↖', tex: '\\nwarrow ' }
    ]
  },
  negated: {
    label: 'Negated Relations',
    items: [
      { sym: '≠', tex: '\\neq ' },
      { sym: '≮', tex: '\\nless ' },
      { sym: '≯', tex: '\\ngtr ' },
      { sym: '≰', tex: '\\nleq ' },
      { sym: '≱', tex: '\\ngeq ' },
      { sym: '≢', tex: '\\not\\equiv ' },
      { sym: '≉', tex: '\\not\\approx ' },
      { sym: '≇', tex: '\\ncong ' },
      { sym: '∉', tex: '\\notin ' },
      { sym: '∌', tex: '\\not\\ni ' },
      { sym: '⊄', tex: '\\not\\subset ' },
      { sym: '⊅', tex: '\\not\\supset ' },
      { sym: '⊈', tex: '\\nsubseteq ' },
      { sym: '⊉', tex: '\\nsupseteq ' },
      { sym: '∤', tex: '\\nmid ' },
      { sym: '∦', tex: '\\nparallel ' },
      { sym: '∄', tex: '\\nexists ' }
    ]
  },
  scripts: {
    label: 'Scripts',
    items: [
      { sym: '𝒜', tex: '\\mathcal{A}' },
      { sym: 'ℬ', tex: '\\mathcal{B}' },
      { sym: '𝒞', tex: '\\mathcal{C}' },
      { sym: '𝒟', tex: '\\mathcal{D}' },
      { sym: 'ℰ', tex: '\\mathcal{E}' },
      { sym: 'ℱ', tex: '\\mathcal{F}' },
      { sym: '𝒢', tex: '\\mathcal{G}' },
      { sym: 'ℋ', tex: '\\mathcal{H}' },
      { sym: 'ℐ', tex: '\\mathcal{I}' },
      { sym: 'ℒ', tex: '\\mathcal{L}' },
      { sym: 'ℳ', tex: '\\mathcal{M}' },
      { sym: '𝒩', tex: '\\mathcal{N}' },
      { sym: '𝒪', tex: '\\mathcal{O}' },
      { sym: '𝒫', tex: '\\mathcal{P}' },
      { sym: 'ℛ', tex: '\\mathcal{R}' },
      { sym: '𝒮', tex: '\\mathcal{S}' },
      { sym: '𝒯', tex: '\\mathcal{T}' },
      { sym: '𝔄', tex: '\\mathfrak{A}' },
      { sym: '𝔅', tex: '\\mathfrak{B}' },
      { sym: 'ℭ', tex: '\\mathfrak{C}' },
      { sym: '𝔊', tex: '\\mathfrak{G}' },
      { sym: 'ℌ', tex: '\\mathfrak{H}' }
    ]
  },
  geometry: {
    label: 'Geometry',
    items: [
      { sym: '∠', tex: '\\angle ' },
      { sym: '∡', tex: '\\measuredangle ' },
      { sym: '∢', tex: '\\sphericalangle ' },
      { sym: '⊥', tex: '\\perp ' },
      { sym: '∥', tex: '\\parallel ' },
      { sym: '△', tex: '\\triangle ' },
      { sym: '≅', tex: '\\cong ' },
      { sym: '∼', tex: '\\sim ' },
      { sym: '°', tex: '^\\circ ' },
      { sym: '□', tex: '\\square ' },
      { sym: '◯', tex: '\\bigcirc ' },
      { sym: '⋄', tex: '\\diamond ' }
    ]
  }
};

/**
 * 11 MS Word Structure Dropdown Definitions (Matches Reference Image 5)
 */
export const WORD_STRUCTURES_RIBBON = [
  {
    id: 'fraction',
    icon: `<span style="display:inline-flex;flex-direction:column;align-items:center;line-height:0.9;font-size:15px;"><span><i>x</i></span><span style="border-top:1.5px solid currentColor;width:14px;margin:1px 0;"></span><span><i>y</i></span></span>`,
    label: 'Fraction',
    items: [
      { title: 'Stacked Fraction', preview: '⬚ / ⬚', cmd: '\\frac{#@}{#?}' },
      { title: 'Skewed Fraction', preview: '⬚/⬚', cmd: '{#@}/{#?}' },
      { title: 'Linear Fraction', preview: '⬚ ÷ ⬚', cmd: '(#@)/(#?)' },
      { title: 'dy/dx Derivative', preview: 'dy / dx', cmd: '\\frac{d}{dx}' },
      { title: '∂y/∂x Partial', preview: '∂ / ∂x', cmd: '\\frac{\\partial}{\\partial x}' },
      { title: 'Δy/Δx Rate', preview: 'Δy / Δx', cmd: '\\frac{\\Delta y}{\\Delta x}' }
    ]
  },
  {
    id: 'script',
    icon: `<span style="font-size:19px;"><i>e</i><sup style="font-size:12px;"><i>x</i></sup></span>`,
    label: 'Script',
    items: [
      { title: 'Superscript', preview: '⬚ⁿ', cmd: '{#@}^{#?}' },
      { title: 'Subscript', preview: '⬚ₙ', cmd: '{#@}_{#?}' },
      { title: 'Subscript-Superscript', preview: '⬚ₙⁿ', cmd: '{#@}_{#?}^{#?}' },
      { title: 'Left Sub-Superscript', preview: 'ⁿₙ⬚', cmd: '_{#?}^{#?}{#?}' },
      { title: 'eˣ Exponential', preview: 'eˣ', cmd: 'e^{#?}' },
      { title: 'x² Squared', preview: 'x²', cmd: '{#@}^2' }
    ]
  },
  {
    id: 'radical',
    icon: `<span style="font-size:17px;"><sup><i>n</i></sup>√<span style="text-decoration:overline;"><i>x</i></span></span>`,
    label: 'Radical',
    items: [
      { title: 'Square Root', preview: '√⬚', cmd: '\\sqrt{#@}' },
      { title: 'Radical with Degree', preview: 'ⁿ√⬚', cmd: '\\sqrt[#?]{#@}' },
      { title: 'Square Root with Degree 2', preview: '²√⬚', cmd: '\\sqrt[2]{#@}' },
      { title: 'Cubic Root', preview: '³√⬚', cmd: '\\sqrt[3]{#@}' },
      { title: 'Quadratic Formula Radical', preview: '(-b±√(b²-4ac))/2a', cmd: '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' }
    ]
  },
  {
    id: 'integral',
    icon: `<span style="font-size:17px;">∫<sub style="font-size:10px;">−<i>x</i></sub><sup style="font-size:10px;"><i>x</i></sup></span>`,
    label: 'Integral',
    items: [
      { title: 'Indefinite Integral', preview: '∫ ⬚', cmd: '\\int {#?} \\, dx' },
      { title: 'Definite Integral', preview: '∫ₐᵇ ⬚', cmd: '\\int_{#?}^{#?} {#?} \\, dx' },
      { title: 'Double Integral', preview: '∬ ⬚', cmd: '\\iint_{#?} {#?} \\, dA' },
      { title: 'Triple Integral', preview: '∭ ⬚', cmd: '\\iiint_{#?} {#?} \\, dV' },
      { title: 'Contour Integral', preview: '∮ ⬚', cmd: '\\oint_{#?} {#?} \\, ds' }
    ]
  },
  {
    id: 'largeop',
    icon: `<span style="display:inline-flex;flex-direction:column;align-items:center;line-height:0.85;"><span style="font-size:8px;"><i>n</i></span><span style="font-size:15px;">∑</span><span style="font-size:8px;"><i>i</i>=0</span></span>`,
    label: 'Large Operator',
    items: [
      { title: 'Summation with Limits', preview: '∑ᵢ₌₀ⁿ ⬚', cmd: '\\sum_{#?}^{#?} {#?}' },
      { title: 'Summation (Subscript)', preview: '∑ᵢ ⬚', cmd: '\\sum_{#?} {#?}' },
      { title: 'Product with Limits', preview: '∏ᵢ₌₁ⁿ ⬚', cmd: '\\prod_{#?}^{#?} {#?}' },
      { title: 'Union with Limits', preview: '⋃ᵢ₌₁ⁿ ⬚', cmd: '\\bigcup_{#?}^{#?} {#?}' },
      { title: 'Intersection with Limits', preview: '⋂ᵢ₌₁ⁿ ⬚', cmd: '\\bigcap_{#?}^{#?} {#?}' }
    ]
  },
  {
    id: 'bracket',
    icon: `<span style="font-size:17px;">{( )}</span>`,
    label: 'Bracket',
    items: [
      { title: 'Auto-Expanding Parentheses', preview: '( ⬚ )', cmd: '\\left(#?\\right)' },
      { title: 'Auto-Expanding Square Brackets', preview: '[ ⬚ ]', cmd: '\\left[#?\\right]' },
      { title: 'Auto-Expanding Curly Braces', preview: '{ ⬚ }', cmd: '\\left\\{#?\\right\\}' },
      { title: 'Auto-Expanding Angle Brackets', preview: '⟨ ⬚ ⟩', cmd: '\\left\\langle #? \\right\\rangle' },
      { title: 'Auto-Expanding Vertical Bars', preview: '| ⬚ |', cmd: '\\left|#?\\right|' },
      { title: 'Auto-Expanding Norm Bars', preview: '‖ ⬚ ‖', cmd: '\\left\\|#?\\right\\|' },
      { title: 'Piecewise Cases', preview: '{ f(x) = ...', cmd: '\\begin{cases} #? & \\text{if } #? \\\\ #? & \\text{otherwise} \\end{cases}' },
      { title: 'Binomial Coefficient', preview: '(n k)', cmd: '\\binom{#?}{#?}' }
    ]
  },
  {
    id: 'function',
    icon: `<span style="font-size:16px;">sin θ</span>`,
    label: 'Function',
    items: [
      { title: 'Sine', preview: 'sin(⬚)', cmd: '\\sin\\left(#?\\right)' },
      { title: 'Cosine', preview: 'cos(⬚)', cmd: '\\cos\\left(#?\\right)' },
      { title: 'Tangent', preview: 'tan(⬚)', cmd: '\\tan\\left(#?\\right)' },
      { title: 'Cosecant', preview: 'csc(⬚)', cmd: '\\csc\\left(#?\\right)' },
      { title: 'Secant', preview: 'sec(⬚)', cmd: '\\sec\\left(#?\\right)' },
      { title: 'Cotangent', preview: 'cot(⬚)', cmd: '\\cot\\left(#?\\right)' },
      { title: 'Inverse Sine', preview: 'sin⁻¹(⬚)', cmd: '\\sin^{-1}\\left(#?\\right)' },
      { title: 'Inverse Cosine', preview: 'cos⁻¹(⬚)', cmd: '\\cos^{-1}\\left(#?\\right)' },
      { title: 'Inverse Tangent', preview: 'tan⁻¹(⬚)', cmd: '\\tan^{-1}\\left(#?\\right)' },
      { title: 'Hyperbolic Sine', preview: 'sinh(⬚)', cmd: '\\sinh\\left(#?\\right)' },
      { title: 'Hyperbolic Cosine', preview: 'cosh(⬚)', cmd: '\\cosh\\left(#?\\right)' }
    ]
  },
  {
    id: 'accent',
    icon: `<span style="font-size:19px;"><i>ä</i></span>`,
    label: 'Accent',
    items: [
      { title: 'Dot (Time Derivative)', preview: 'ȧ', cmd: '\\dot{#@}' },
      { title: 'Double Dot', preview: 'ä', cmd: '\\ddot{#@}' },
      { title: 'Hat (Unit Vector)', preview: 'â', cmd: '\\hat{#@}' },
      { title: 'Overbar (Mean / Conjugate)', preview: 'ā', cmd: '\\bar{#@}' },
      { title: 'Overline Segment', preview: 'AB̅', cmd: '\\overline{#@}' },
      { title: 'Right Vector Arrow', preview: 'v⃗', cmd: '\\vec{#@}' },
      { title: 'Tilde', preview: 'ã', cmd: '\\tilde{#@}' },
      { title: 'Overbrace', preview: '⏞', cmd: '\\overbrace{#@}^{#?}' },
      { title: 'Underbrace', preview: '⏟', cmd: '\\underbrace{#@}_{#?}' }
    ]
  },
  {
    id: 'limitlog',
    icon: `<span style="display:inline-flex;flex-direction:column;align-items:center;line-height:0.85;"><span style="font-size:15px;">lim</span><span style="font-size:8.5px;"><i>n</i>→∞</span></span>`,
    label: 'Limit and Log',
    items: [
      { title: 'Limit to Infinity', preview: 'lim_{n→∞} ⬚', cmd: '\\lim_{n \\to \\infty} {#?}' },
      { title: 'Limit as x → a', preview: 'lim_{x→a} ⬚', cmd: '\\lim_{x \\to #?} {#?}' },
      { title: 'Logarithm Base b', preview: 'log_b(⬚)', cmd: '\\log_{#?}\\left(#?\\right)' },
      { title: 'Common Logarithm', preview: 'log(⬚)', cmd: '\\log\\left(#?\\right)' },
      { title: 'Natural Logarithm', preview: 'ln(⬚)', cmd: '\\ln\\left(#?\\right)' },
      { title: 'Maximum', preview: 'max_{x} ⬚', cmd: '\\max_{#?} {#?}' },
      { title: 'Minimum', preview: 'min_{x} ⬚', cmd: '\\min_{#?} {#?}' }
    ]
  },
  {
    id: 'operator',
    icon: `<span style="display:inline-flex;flex-direction:column;align-items:center;line-height:0.75;"><span style="font-size:12px;">Δ</span><span style="font-size:15px;">═</span></span>`,
    label: 'Operator',
    items: [
      { title: 'Arrow with Top Text', preview: ' overset →', cmd: '\\xrightarrow{#?}' },
      { title: 'Arrow with Top & Bottom', preview: '→ with slots', cmd: '\\xrightarrow[#?]{#?}' },
      { title: 'Definition Equals (def)', preview: '≝', cmd: '\\overset{\\mathrm{def}}{=}' },
      { title: 'Delta Equals', preview: '≜', cmd: '\\overset{\\Delta}{=}' },
      { title: 'Left-Right Harpoons', preview: '⇌', cmd: '\\xrightleftharpoons[#?]{#?}' }
    ]
  },
  {
    id: 'matrix',
    icon: `<span style="font-size:11px;display:inline-flex;align-items:center;border-left:1.5px solid currentColor;border-right:1.5px solid currentColor;padding:0 3px;line-height:1.05;"><span>1 0<br/>0 1</span></span>`,
    label: 'Matrix',
    items: [
      { title: '2×2 Parentheses Matrix', preview: '(2×2)', cmd: '\\begin{pmatrix} #? & #? \\\\ #? & #? \\end{pmatrix}' },
      { title: '2×2 Bracket Matrix', preview: '[2×2]', cmd: '\\begin{bmatrix} #? & #? \\\\ #? & #? \\end{bmatrix}' },
      { title: '3×3 Parentheses Matrix', preview: '(3×3)', cmd: '\\begin{pmatrix} #? & #? & #? \\\\ #? & #? & #? \\\\ #? & #? & #? \\end{pmatrix}' },
      { title: '3×3 Bracket Matrix', preview: '[3×3]', cmd: '\\begin{bmatrix} #? & #? & #? \\\\ #? & #? & #? \\\\ #? & #? & #? \\end{bmatrix}' },
      { title: '2×1 Column Vector', preview: '(2×1)', cmd: '\\begin{pmatrix} #? \\\\ #? \\end{pmatrix}' },
      { title: '3×1 Column Vector', preview: '(3×1)', cmd: '\\begin{pmatrix} #? \\\\ #? \\\\ #? \\end{pmatrix}' },
      { title: '2×2 Determinant Bars', preview: '|2×2|', cmd: '\\begin{vmatrix} #? & #? \\\\ #? & #? \\end{vmatrix}' },
      { title: '2×2 Identity Matrix', preview: 'I₂', cmd: '\\begin{bmatrix} 1 & 0 \\\\ 0 & 1 \\end{bmatrix}' }
    ]
  }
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
      console.warn(`[OmniBoard Math Ribbon] CDN script failed to load: ${src}`);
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
        fontCache: 'none'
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
      const cleanLatex = String(latex || '')
        .replace(/\\placeholder\{[^{}]*\}/g, '\\square')
        .replace(/#\?/g, '\\square')
        .replace(/#@/g, '\\square')
        // Upgrade standalone ( ... ) and [ ... ] around tall math into \left( ... \right)
        .replace(/(?<!\\left)\(([^()]*\\(?:frac|binom|sum|int|prod|sqrt|begin)[^()]*)(?<!\\right)\)/g, '\\left($1\\right)')
        .replace(/(?<!\\left)\[([^\[\]]*\\(?:frac|binom|sum|int|prod|sqrt|begin)[^\[\]]*)(?<!\\right)\]/g, '\\left[$1\\right]');

      const lines = cleanLatex
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);

      let combinedTex =
        lines.length > 1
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

/**
 * Converts between Linear Unicode math (`x = (-b ± √(b^2 - 4ac))/(2a)`) and Professional LaTeX
 */
export function latexToLinearUnicode(latexStr) {
  if (!latexStr) return '';
  return String(latexStr)
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\sqrt\[([^{}\]]+)\]\{([^{}]+)\}/g, 'root($1, $2)')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\pm\b/g, '±')
    .replace(/\\mp\b/g, '∓')
    .replace(/\\times\b/g, '×')
    .replace(/\\div\b/g, '÷')
    .replace(/\\cdot\b/g, '⋅')
    .replace(/\\leq\b/g, '≤')
    .replace(/\\geq\b/g, '≥')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\infty\b/g, '∞')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\delta\b/g, 'δ')
    .replace(/\\Delta\b/g, 'Δ')
    .replace(/\\sum\b/g, '∑')
    .replace(/\\int\b/g, '∫')
    .replace(/\\rightarrow\b/g, '→')
    .replace(/\\Rightarrow\b/g, '⇒')
    .replace(/\\left/g, '')
    .replace(/\\right/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function linearUnicodeToLatex(linearStr) {
  if (!linearStr) return '';
  let s = String(linearStr)
    .replace(/±/g, '\\pm ')
    .replace(/∓/g, '\\mp ')
    .replace(/×/g, '\\times ')
    .replace(/÷/g, '\\div ')
    .replace(/⋅/g, '\\cdot ')
    .replace(/≤/g, '\\leq ')
    .replace(/≥/g, '\\geq ')
    .replace(/≠/g, '\\neq ')
    .replace(/≈/g, '\\approx ')
    .replace(/∞/g, '\\infty ')
    .replace(/π/g, '\\pi ')
    .replace(/θ/g, '\\theta ')
    .replace(/α/g, '\\alpha ')
    .replace(/β/g, '\\beta ')
    .replace(/Δ/g, '\\Delta ')
    .replace(/√\(([^()]+)\)/g, '\\sqrt{$1}')
    .replace(/√([a-zA-Z0-9]+)/g, '\\sqrt{$1}');

  // Convert (A)/(B) into \frac{A}{B}
  s = s.replace(/\(([^()]+)\)\/\(([^()]+)\)/g, '\\frac{$1}{$2}');
  s = s.replace(/\b([a-zA-Z0-9]+)\/([a-zA-Z0-9]+)\b/g, '\\frac{$1}{$2}');
  return s;
}

function makeModalDraggable(windowEl, handleEl) {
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

function injectMsWordEquationRibbonStyles() {
  document.getElementById('omniboard-section-i-styles')?.remove();

  const style = document.createElement('style');
  style.id = 'omniboard-section-i-styles';
  style.textContent = `
    .ML__keyboard,
    div.ML__keyboard,
    #mathlive-suggestion-popover {
      z-index: 99995 !important;
    }

    /* Rich Text & Table Font Selector in Bottom Contextual Bar */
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
      max-width: 185px;
    }
    .omni-font-select option {
      background: #1e1f22;
      color: #f8fafc;
      padding: 4px;
    }

    /* Docked Top MS Word Equation Ribbon (Zero Horizontal Scrollbar) */
    .msword-math-modal {
      position: fixed;
      left: 50%;
      top: 52px;
      transform: translateX(-50%);
      width: min(1180px, 99vw);
      background: #d4d4d8;
      color: #18181b;
      border: 1.5px solid #52525b;
      border-radius: 10px;
      z-index: 9400;
      display: flex;
      flex-direction: column;
      box-shadow: 0 16px 42px rgba(0, 0, 0, 0.52);
      font-family: 'Segoe UI', Inter, system-ui, sans-serif;
    }

    .msword-math-titlebar {
      background: linear-gradient(180deg, #27272a 0%, #18181b 100%);
      color: #f4f4f5;
      padding: 5px 12px;
      border-radius: 8px 8px 0 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: grab;
      border-bottom: 1px solid #52525b;
    }
    .msword-math-title-left {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      font-weight: 700;
    }
    .msword-math-badge {
      background: #2563eb;
      color: #ffffff;
      padding: 2px 8px;
      border-radius: 4px;
      font-family: 'Latin Modern Math', 'Cambria Math', serif;
      font-size: 11.5px;
      font-weight: 700;
    }

    /* Full-Width Flex-Wrap Ribbon Band — NO Horizontal Scrollbar */
    .msword-ribbon-band {
      background: #d4d4d8;
      padding: 5px 8px 3px 8px;
      display: flex;
      align-items: stretch;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
      overflow: visible !important;
    }

    .msword-ribbon-group {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding-right: 6px;
      border-right: 1px solid #a1a1aa;
      flex-shrink: 0;
    }
    .msword-ribbon-group:last-child {
      border-right: none;
      padding-right: 0;
    }

    .msword-group-content {
      display: flex;
      align-items: center;
      gap: 2px;
      flex: 1;
    }

    .msword-group-caption {
      text-align: center;
      font-size: 10px;
      color: #3f3f46;
      margin-top: 2px;
      font-weight: 600;
      user-select: none;
    }

    .msword-stack-col {
      display: flex;
      flex-direction: column;
      gap: 2px;
      justify-content: center;
    }

    .msword-tool-btn {
      background: transparent;
      color: #18181b;
      border: 1px solid transparent;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 11px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      text-align: left;
    }
    .msword-tool-btn:hover,
    .msword-tool-btn.active {
      background: #e4e4e7;
      border-color: #71717a;
    }
    .msword-tool-btn.active {
      background: #bfdbfe;
      border-color: #2563eb;
      font-weight: 600;
    }

    .msword-struct-wrap {
      position: relative;
      display: inline-flex;
    }
    .msword-struct-btn {
      background: transparent;
      color: #18181b;
      border: 1px solid transparent;
      border-radius: 4px;
      width: 48px;
      height: 62px;
      padding: 3px 1px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
      transition: background 0.1s ease, border-color 0.1s ease;
    }
    .msword-struct-btn:hover,
    .msword-struct-btn.open {
      background: #e4e4e7;
      border-color: #71717a;
    }
    .msword-struct-icon {
      font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #27272a;
    }
    .msword-struct-label {
      font-size: 9.5px;
      line-height: 1.05;
      color: #18181b;
    }

    .msword-dropdown-menu {
      position: fixed;
      background: #f4f4f5;
      color: #18181b;
      border: 1px solid #71717a;
      border-radius: 6px;
      padding: 6px;
      z-index: 99992;
      box-shadow: 0 14px 32px rgba(0, 0, 0, 0.38);
      min-width: 220px;
      max-height: 340px;
      overflow-y: auto;
    }
    .msword-dropdown-header {
      font-size: 11px;
      font-weight: 700;
      color: #3f3f46;
      padding: 3px 6px 5px;
      border-bottom: 1px solid #d4d4d8;
      margin-bottom: 5px;
    }
    .msword-struct-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 5px;
    }
    .msword-struct-item {
      background: #ffffff;
      color: #18181b;
      border: 1px solid #d4d4d8;
      border-radius: 5px;
      padding: 7px 8px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      transition: all 0.1s ease;
    }
    .msword-struct-item:hover {
      background: #dbeafe;
      border-color: #2563eb;
    }
    .msword-struct-item-preview {
      font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif;
      font-size: 16px;
      font-weight: 600;
      color: #0f172a;
    }
    .msword-struct-item-title {
      font-size: 10px;
      color: #52525b;
    }

    .msword-symbols-box {
      display: flex;
      flex-direction: column;
      gap: 2px;
      background: #e4e4e7;
      border: 1px solid #a1a1aa;
      border-radius: 4px;
      padding: 3px 5px;
      width: 265px;
    }
    .msword-symbols-toprow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }
    .msword-symbols-cat-title {
      font-size: 10px;
      font-weight: 700;
      color: #27272a;
    }
    .msword-symbols-cat-select {
      background: #d4d4d8;
      color: #18181b;
      border: 1px solid #71717a;
      border-radius: 3px;
      font-size: 10.5px;
      padding: 1px 4px;
      cursor: pointer;
      outline: none;
    }
    .msword-symbols-grid {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 2px;
      max-height: 48px;
      overflow-y: auto;
      padding-right: 2px;
    }
    .msword-sym-cell {
      background: #f4f4f5;
      color: #18181b;
      border: 1px solid #a1a1aa;
      border-radius: 2px;
      height: 21px;
      font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }
    .msword-sym-cell:hover {
      background: #dbeafe;
      border-color: #2563eb;
      color: #1d4ed8;
    }

    /* Direct On-Canvas MS Word Live Equation Box (Positioned directly on the board!) */
    .msword-editor-stage {
      position: fixed;
      left: 50%;
      top: 52%;
      transform: translate(-50%, -50%);
      min-width: 240px;
      max-width: 90vw;
      background: rgba(255, 255, 255, 0.96);
      border: 2px dashed #2563eb;
      border-radius: 8px;
      padding: 8px 14px;
      z-index: 9395;
      display: inline-flex;
      flex-direction: column;
      gap: 6px;
      box-shadow: 0 12px 32px rgba(37, 99, 235, 0.25);
      cursor: text;
    }
    .msword-oncanvas-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 10.5px;
      font-weight: 700;
      color: #2563eb;
      border-bottom: 1px solid #dbeafe;
      padding-bottom: 3px;
      cursor: move;
      user-select: none;
    }

    .msword-editor-stage math-field {
      min-width: 210px;
      min-height: 48px;
      font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif !important;
      font-size: 30px;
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
    }
    .msword-editor-stage math-field::part(virtual-keyboard-toggle),
    .msword-editor-stage math-field::part(menu-toggle) {
      display: none !important;
    }

    .msword-linear-input {
      min-width: 240px;
      min-height: 44px;
      background: #f8fafc;
      color: #0f172a;
      border: 1.5px solid #2563eb;
      border-radius: 6px;
      padding: 6px 10px;
      font-family: 'Latin Modern Math', 'JetBrains Mono', monospace;
      font-size: 18px;
      outline: none;
    }

    .msword-math-footer {
      background: #e4e4e7;
      padding: 5px 12px;
      border-radius: 0 0 8px 8px;
      border-top: 1px solid #a1a1aa;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    .msword-footer-btn {
      background: #ffffff;
      color: #18181b;
      border: 1px solid #71717a;
      border-radius: 6px;
      height: 32px;
      padding: 0 12px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .msword-footer-btn:hover {
      background: #f4f4f5;
      border-color: #27272a;
    }
    .msword-footer-btn.primary {
      background: #2563eb;
      color: #ffffff;
      border-color: #1d4ed8;
      font-weight: 700;
    }
    .msword-footer-btn.primary:hover {
      background: #1d4ed8;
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
      font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif;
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

    this.conversionMode = 'latex'; // 'unicode' | 'latex' | 'text'
    this.displayFormat = 'professional'; // 'professional' | 'linear'
    this.activeSymbolCategory = 'basic';
    this.mathAutoContrast = true;
    this.mathCustomColor = '#1e293b';

    ensureCustomFabricPropsRegistered();
    injectMsWordEquationRibbonStyles();
    this.preloadMathCDNs();
    this.injectFontSelectorUI();
    this.injectDockMathButtonAndRibbonModal();
    this.injectFloatingEditPill();
    this.patchDefaultTextAndTableSpawners();
    this.bindCanvasAndThemeEvents();
  }

  async preloadMathCDNs() {
    loadStylesheetOnce(
      'omni-latin-modern-math-font',
      'https://cdn.jsdelivr.net/npm/latin-modern-math@1.0.0/latinmodern-math.css'
    );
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
    if (!textTableBar) return;

    const existingSelect = document.getElementById('select-text-font-family');
    if (existingSelect) {
      existingSelect.closest('.omni-font-select-wrap')?.remove();
    }

    const wrap = document.createElement('div');
    wrap.className = 'omni-font-select-wrap';
    wrap.title = 'Select Font Family (Latin Modern Math Default)';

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
    document.getElementById('omni-math-floating-edit-pill')?.remove();

    const pill = document.createElement('div');
    pill.id = 'omni-math-floating-edit-pill';
    pill.className = 'omni-math-floating-edit-pill hidden';
    pill.innerHTML = `
      <button type="button" id="btn-floating-edit-math" class="top-pill-btn top-pill-blue" style="height:26px;padding:0 10px;font-size:11px;">
        ✏️ Edit Equation (MS Word Ribbon)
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
    const left = rect.left + br.left + br.width / 2 - 95;
    const top = Math.max(54, rect.top + br.top - 38);
    this.floatingEditPillEl.style.left = `${Math.round(left)}px`;
    this.floatingEditPillEl.style.top = `${Math.round(top)}px`;
    this.floatingEditPillEl.classList.remove('hidden');
  }

  injectDockMathButtonAndRibbonModal() {
    const dockTools = document.querySelector('#main-dock .dock-tools');
    if (dockTools && !document.getElementById('btn-dock-latex-math')) {
      const mathBtn = document.createElement('button');
      mathBtn.type = 'button';
      mathBtn.id = 'btn-dock-latex-math';
      mathBtn.className = 'dock-tool-btn';
      mathBtn.setAttribute('data-tool', 'math');
      mathBtn.title = 'MS Word Equation Editor (Latin Modern Math Vector Output)';
      mathBtn.innerHTML = `
        <span class="tool-icon" style="font-weight:800;font-family:'Latin Modern Math',serif;">π</span>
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

    document.getElementById('latex-math-modal')?.remove();
    document.getElementById('msword-floating-dropdown')?.remove();

    const structuresHtml = WORD_STRUCTURES_RIBBON.map(
      (st) => `
        <div class="msword-struct-wrap">
          <button type="button" class="msword-struct-btn" data-struct-id="${st.id}" title="${st.label} Structures">
            <div class="msword-struct-icon">${st.icon}</div>
            <div class="msword-struct-label">${st.label}<br/>▾</div>
          </button>
        </div>
      `
    ).join('');

    const categoryOptionsHtml = Object.entries(WORD_SYMBOL_CATEGORIES)
      .map(([key, cat]) => `<option value="${key}">${cat.label}</option>`)
      .join('');

    const modal = document.createElement('div');
    modal.id = 'latex-math-modal';
    modal.className = 'msword-math-modal hidden';
    modal.setAttribute('role', 'dialog');

    modal.innerHTML = `
      <!-- Top Title Bar -->
      <div class="msword-math-titlebar" id="msword-math-drag-header">
        <div class="msword-math-title-left">
          <span class="msword-math-badge">π Equation</span>
          <span id="latex-modal-heading-text">MS Word Equation Studio — Latin Modern Math Vector Engine</span>
        </div>
        <button id="btn-close-latex-modal" type="button" class="qa-btn qa-btn-dismiss" title="Close (Esc)">✕</button>
      </div>

      <!-- MS Word Equation Ribbon Band (Matches Images 4, 5 & 6) -->
      <div class="msword-ribbon-band">
        <!-- Group 1: Tools (π Equation ▾) -->
        <div class="msword-ribbon-group">
          <div class="msword-group-content">
            <div class="msword-stack-col">
              <button type="button" id="btn-msword-equations-gallery" class="msword-tool-btn" title="Built-In Equations Gallery">
                <span style="font-family:'Latin Modern Math',serif;font-size:17px;font-weight:700;">π</span>
                <span>Equation ▾</span>
              </button>
              <button type="button" id="btn-msword-clear-eq" class="msword-tool-btn" title="Clear Equation Box">
                <span>🧹</span>
                <span>Clear Box</span>
              </button>
            </div>
          </div>
          <div class="msword-group-caption">Tools</div>
        </div>

        <!-- Group 2: Conversions (/ Unicode, {} LaTeX, ab Text, e^x Convert ▾) -->
        <div class="msword-ribbon-group">
          <div class="msword-group-content">
            <div class="msword-stack-col">
              <button type="button" class="msword-tool-btn" data-conv-mode="unicode" title="Unicode Math Input Mode (e.g. (a+b)/c)">
                <span style="font-weight:700;width:16px;text-align:center;">/</span>
                <span>Unicode</span>
              </button>
              <button type="button" class="msword-tool-btn active" data-conv-mode="latex" title="LaTeX Input Mode">
                <span style="font-weight:700;width:16px;text-align:center;">{}</span>
                <span>LaTeX</span>
              </button>
              <button type="button" id="btn-msword-insert-text" class="msword-tool-btn" title="Insert Upright Normal Text inside Equation">
                <span style="font-weight:700;width:16px;text-align:center;">ab</span>
                <span>Text</span>
              </button>
            </div>
            <button type="button" id="btn-msword-convert-toggle" class="msword-struct-btn" style="width:56px;" title="Toggle between Professional (2D Display) and Linear Format">
              <div class="msword-struct-icon"><span style="font-size:18px;"><i>e</i><sup><i>x</i></sup></span></div>
              <div class="msword-struct-label">Convert<br/>▾</div>
            </button>
          </div>
          <div class="msword-group-caption">Conversions</div>
        </div>

        <!-- Group 3: Categorized Symbols Gallery (Matches Image 4) -->
        <div class="msword-ribbon-group">
          <div class="msword-group-content">
            <div class="msword-symbols-box">
              <div class="msword-symbols-toprow">
                <span id="label-msword-sym-cat" class="msword-symbols-cat-title">Basic Math</span>
                <select id="select-msword-sym-cat" class="msword-symbols-cat-select" aria-label="Symbol Category">
                  ${categoryOptionsHtml}
                </select>
              </div>
              <div id="msword-symbols-grid" class="msword-symbols-grid"></div>
            </div>
          </div>
          <div class="msword-group-caption">Symbols</div>
        </div>

        <!-- Group 4: 11 MS Word Structures Dropdowns (Matches Image 5) -->
        <div class="msword-ribbon-group">
          <div class="msword-group-content">
            ${structuresHtml}
          </div>
          <div class="msword-group-caption">Structures</div>
        </div>
      </div>

      <!-- Compact Ribbon Footer Bar -->
      <div class="msword-math-footer">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span style="font-size:11px;font-weight:700;color:#27272a;">On-Canvas MS Word Equation Box • Latin Modern Math</span>
          <div style="display:inline-flex;align-items:center;gap:6px;">
            <span style="font-size:11px;font-weight:600;color:#3f3f46;">Size:</span>
            <input id="input-latex-font-size" type="range" min="18" max="64" value="28" style="width:90px;accent-color:#2563eb;" />
            <span id="label-latex-font-size" style="font-family:var(--font-mono);font-size:11px;font-weight:700;color:#2563eb;">28px</span>
          </div>
          <button id="btn-latex-autocontrast" type="button" class="msword-footer-btn">
            ⚡ Auto-Contrast: ON
          </button>
          <input id="input-latex-custom-color" type="color" value="#1e293b" title="Pick Custom Equation Color" style="width:26px;height:26px;border:1px solid #71717a;border-radius:5px;cursor:pointer;padding:0;" />
        </div>

        <div style="display:flex;align-items:center;gap:8px;">
          <button id="btn-cancel-latex-modal" type="button" class="msword-footer-btn">Cancel (Esc)</button>
          <button id="btn-commit-latex-board" type="button" class="msword-footer-btn primary">
            ✓ Done (Click Outside or Enter)
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Direct On-Canvas MS Word Equation Box (Spawns right on the board canvas!)
    document.getElementById('msword-editor-stage')?.remove();
    const onCanvasStage = document.createElement('div');
    onCanvasStage.id = 'msword-editor-stage';
    onCanvasStage.className = 'msword-editor-stage hidden';
    onCanvasStage.innerHTML = `
      <div class="msword-oncanvas-header" id="msword-oncanvas-drag-handle">
        <span>π Type Equation Directly on Canvas (Spacebar &amp; Auto-Brackets Active)</span>
        <span style="font-size:9.5px;color:#64748b;">Drag header to move</span>
      </div>
      <math-field id="omni-mathlive-field"></math-field>
      <input
        id="input-msword-linear-box"
        type="text"
        class="msword-linear-input hidden"
        placeholder="Type linear Unicode or LaTeX expression here..."
        spellcheck="false"
      />
    `;
    document.body.appendChild(onCanvasStage);
    makeModalDraggable(onCanvasStage, onCanvasStage.querySelector('#msword-oncanvas-drag-handle'));

    const dropdownEl = document.createElement('div');
    dropdownEl.id = 'msword-floating-dropdown';
    dropdownEl.className = 'msword-dropdown-menu hidden';
    document.body.appendChild(dropdownEl);

    this.modalEl = modal;
    this.dropdownEl = dropdownEl;
    makeModalDraggable(modal, document.getElementById('msword-math-drag-header'));

    this.headingTextEl = document.getElementById('latex-modal-heading-text');
    this.problemInputEl = document.getElementById('input-latex-problem-prompt');
    this.mathFieldEl = document.getElementById('omni-mathlive-field');
    this.linearInputEl = document.getElementById('input-msword-linear-box');
    this.editorStageEl = document.getElementById('msword-editor-stage');
    this.symCatSelectEl = document.getElementById('select-msword-sym-cat');
    this.symCatTitleEl = document.getElementById('label-msword-sym-cat');
    this.symbolsGridEl = document.getElementById('msword-symbols-grid');
    this.mathScaleSliderEl = document.getElementById('input-latex-font-size');
    this.mathScaleLabelEl = document.getElementById('label-latex-font-size');
    this.autoContrastBtnEl = document.getElementById('btn-latex-autocontrast');
    this.customColorInputEl = document.getElementById('input-latex-custom-color');
    this.commitBtnEl = document.getElementById('btn-commit-latex-board');

    this.renderSymbolsCategoryGrid('basic');
    this.bindModalEvents();
  }

  renderSymbolsCategoryGrid(catKey) {
    const cat = WORD_SYMBOL_CATEGORIES[catKey] || WORD_SYMBOL_CATEGORIES.basic;
    this.activeSymbolCategory = catKey;
    if (this.symCatTitleEl) this.symCatTitleEl.textContent = cat.label;
    if (!this.symbolsGridEl) return;

    this.symbolsGridEl.innerHTML = '';
    cat.items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'msword-sym-cell';
      btn.textContent = item.sym;
      btn.title = item.tex.trim();
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        this.insertLatexSnippet(item.tex);
      });
      this.symbolsGridEl.appendChild(btn);
    });
  }

  openFloatingDropdown(anchorBtn, htmlContent) {
    if (!this.dropdownEl || !anchorBtn) return;
    this.dropdownEl.innerHTML = htmlContent;
    this.dropdownEl.classList.remove('hidden');

    const rect = anchorBtn.getBoundingClientRect();
    let left = rect.left;
    let top = rect.bottom + 4;

    const menuW = this.dropdownEl.offsetWidth || 250;
    const menuH = this.dropdownEl.offsetHeight || 260;

    if (left + menuW > window.innerWidth - 12) {
      left = window.innerWidth - menuW - 12;
    }
    if (top + menuH > window.innerHeight - 12) {
      top = Math.max(12, rect.top - menuH - 4);
    }

    this.dropdownEl.style.left = `${Math.max(10, Math.round(left))}px`;
    this.dropdownEl.style.top = `${Math.round(top)}px`;
  }

  closeFloatingDropdown() {
    if (this.dropdownEl) {
      this.dropdownEl.classList.add('hidden');
    }
    this.modalEl?.querySelectorAll('.msword-struct-btn.open').forEach((b) => b.classList.remove('open'));
  }

  openStructureMenu(anchorBtn, structDef) {
    const isAlreadyOpen = anchorBtn.classList.contains('open');
    this.closeFloatingDropdown();
    if (isAlreadyOpen) return;

    anchorBtn.classList.add('open');
    const itemsHtml = structDef.items
      .map(
        (it, idx) => `
          <button type="button" class="msword-struct-item" data-struct-item-idx="${idx}">
            <span class="msword-struct-item-preview">${it.preview}</span>
            <span class="msword-struct-item-title">${it.title}</span>
          </button>
        `
      )
      .join('');

    this.openFloatingDropdown(
      anchorBtn,
      `
        <div class="msword-dropdown-header">${structDef.label}</div>
        <div class="msword-struct-grid">${itemsHtml}</div>
      `
    );

    this.dropdownEl.querySelectorAll('[data-struct-item-idx]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute('data-struct-item-idx'));
        const chosen = structDef.items[idx];
        this.closeFloatingDropdown();
        if (chosen) {
          this.insertLatexSnippet(chosen.cmd);
        }
      });
    });
  }

  openEquationsGalleryMenu(anchorBtn) {
    this.closeFloatingDropdown();
    const listHtml = BUILTIN_EQUATIONS_GALLERY.map(
      (eq, idx) => `
        <button type="button" class="msword-struct-item" data-eq-gallery-idx="${idx}" style="align-items:flex-start;text-align:left;width:100%;">
          <span class="msword-struct-item-title" style="font-weight:700;color:#2563eb;">${eq.label}</span>
          <span class="msword-struct-item-preview" style="font-size:14.5px;">${eq.preview}</span>
        </button>
      `
    ).join('');

    this.openFloatingDropdown(
      anchorBtn,
      `
        <div class="msword-dropdown-header">Built-In Equations (Latin Modern Math)</div>
        <div style="display:flex;flex-direction:column;gap:5px;width:270px;">${listHtml}</div>
      `
    );

    this.dropdownEl.querySelectorAll('[data-eq-gallery-idx]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute('data-eq-gallery-idx'));
        const eq = BUILTIN_EQUATIONS_GALLERY[idx];
        this.closeFloatingDropdown();
        if (eq) {
          this.setEditorLatexValue(eq.latex);
          this.mathFieldEl?.focus();
        }
      });
    });
  }

  openConvertMenu(anchorBtn) {
    const isAlreadyOpen = anchorBtn.classList.contains('open');
    this.closeFloatingDropdown();
    if (isAlreadyOpen) return;
    anchorBtn.classList.add('open');

    this.openFloatingDropdown(
      anchorBtn,
      `
        <div class="msword-dropdown-header">Convert Equation Format</div>
        <div style="display:flex;flex-direction:column;gap:4px;width:210px;">
          <button type="button" class="msword-tool-btn ${this.displayFormat === 'professional' ? 'active' : ''}" data-convert-fmt="professional">
            <span>📐</span>
            <span><b>Professional</b> (2D Display)</span>
          </button>
          <button type="button" class="msword-tool-btn ${this.displayFormat === 'linear' ? 'active' : ''}" data-convert-fmt="linear">
            <span>📏</span>
            <span><b>Linear</b> (1D Text / Source)</span>
          </button>
        </div>
      `
    );

    this.dropdownEl.querySelectorAll('[data-convert-fmt]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const fmt = btn.getAttribute('data-convert-fmt');
        this.closeFloatingDropdown();
        this.setDisplayFormat(fmt);
      });
    });
  }

  setDisplayFormat(fmt) {
    this.displayFormat = fmt === 'linear' ? 'linear' : 'professional';
    if (this.displayFormat === 'linear') {
      const currentTex = this.getEditorLatexValue();
      this.linearInputEl.value =
        this.conversionMode === 'unicode' ? latexToLinearUnicode(currentTex) : currentTex;
      this.mathFieldEl?.classList.add('hidden');
      this.linearInputEl?.classList.remove('hidden');
      this.linearInputEl?.focus();
    } else {
      const rawLinear = this.linearInputEl?.value || '';
      const nextTex =
        this.conversionMode === 'unicode' ? linearUnicodeToLatex(rawLinear) : rawLinear;
      this.linearInputEl?.classList.add('hidden');
      this.mathFieldEl?.classList.remove('hidden');
      this.setEditorLatexValue(nextTex);
      this.mathFieldEl?.focus();
    }
  }

  insertLatexSnippet(snippet) {
    if (this.displayFormat === 'linear' && this.linearInputEl) {
      const clean = snippet.replace(/#\?/g, '').replace(/#@/g, '');
      const start = this.linearInputEl.selectionStart ?? this.linearInputEl.value.length;
      const end = this.linearInputEl.selectionEnd ?? this.linearInputEl.value.length;
      const val = this.linearInputEl.value;
      this.linearInputEl.value = val.slice(0, start) + clean + val.slice(end);
      this.linearInputEl.focus();
      return;
    }

    if (this.mathFieldEl && typeof this.mathFieldEl.executeCommand === 'function') {
      this.mathFieldEl.focus();
      this.mathFieldEl.executeCommand(['insert', snippet]);
    } else if (this.mathFieldEl) {
      const clean = snippet.replace(/#\?/g, '').replace(/#@/g, '');
      this.setEditorLatexValue(`${this.getEditorLatexValue()}${clean}`);
    }
  }

  setEditorLatexValue(latexStr) {
    this.isSyncingFields = true;
    if (this.mathFieldEl) {
      try {
        this.mathFieldEl.value = latexStr;
      } catch (_) {
        this.mathFieldEl.textContent = latexStr;
      }
    }
    if (this.linearInputEl) {
      this.linearInputEl.value =
        this.conversionMode === 'unicode' ? latexToLinearUnicode(latexStr) : latexStr;
    }
    this.isSyncingFields = false;
  }

  getEditorLatexValue() {
    if (this.displayFormat === 'linear' && this.linearInputEl) {
      const raw = this.linearInputEl.value || '';
      return this.conversionMode === 'unicode' ? linearUnicodeToLatex(raw) : raw;
    }
    if (this.mathFieldEl) {
      return typeof this.mathFieldEl.value === 'string'
        ? this.mathFieldEl.value
        : this.mathFieldEl.textContent || '';
    }
    return '';
  }

  /**
   * Configures `<math-field>` with Latin Modern Math typography & native mouse-click caret placement
   * (without capture-phase `stopPropagation()` blocking shadow DOM hit-testing).
   */
  configureMathFieldMouseAndFont() {
    const mf = this.mathFieldEl;
    if (!mf || mf.__omniMsWordConfigured) return;
    mf.__omniMsWordConfigured = true;

    const applyShadowStyle = () => {
      try {
        mf.smartMode = false;
        mf.smartFence = true;
        mf.mathVirtualKeyboardPolicy = 'manual';
        if (mf.shadowRoot && !mf.shadowRoot.getElementById('omni-msword-mf-style')) {
          const s = document.createElement('style');
          s.id = 'omni-msword-mf-style';
          s.textContent = `
            :host {
              font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif !important;
            }
            * {
              user-select: text !important;
              -webkit-user-select: text !important;
              touch-action: auto !important;
            }
            .ML__content, .ML__base, .ML__mathlive, .ML__strut {
              cursor: text !important;
              pointer-events: auto !important;
              font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif !important;
            }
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

    applyShadowStyle();
    if (window.customElements && window.customElements.whenDefined) {
      window.customElements.whenDefined('math-field').then(applyShadowStyle);
    }

    // Allow Spacebar to insert real spaces (\;) and Enter to commit equation to board
    mf.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (typeof mf.executeCommand === 'function') {
          mf.executeCommand(['insert', '\\;']);
        }
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.commitMathToBoard();
      } else if (e.key === '(') {
        e.preventDefault();
        if (typeof mf.executeCommand === 'function') {
          mf.executeCommand(['insert', '\\left(#?\\right)']);
        }
      } else if (e.key === '[') {
        e.preventDefault();
        if (typeof mf.executeCommand === 'function') {
          mf.executeCommand(['insert', '\\left[#?\\right]']);
        }
      }
    });

    // Two-way live sync from 2D Professional <math-field> -> 1D Linear input
    mf.addEventListener('input', () => {
      if (this.isSyncingFields || !this.linearInputEl) return;
      this.isSyncingFields = true;
      const tex = typeof mf.value === 'string' ? mf.value : mf.textContent || '';
      this.linearInputEl.value =
        this.conversionMode === 'unicode' ? latexToLinearUnicode(tex) : tex;
      this.isSyncingFields = false;
    });

    // Two-way live sync from 1D Linear input -> 2D Professional <math-field>
    if (this.linearInputEl) {
      this.linearInputEl.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.commitMathToBoard();
        }
      });
      this.linearInputEl.addEventListener('input', () => {
        if (this.isSyncingFields) return;
        this.isSyncingFields = true;
        const raw = this.linearInputEl.value || '';
        const nextTex =
          this.conversionMode === 'unicode' ? linearUnicodeToLatex(raw) : raw;
        try {
          mf.value = nextTex;
        } catch (_) {
          mf.textContent = nextTex;
        }
        this.isSyncingFields = false;
      });
    }

    // Stop propagation only in bubble phase so `<math-field>` receives native pointer clicks
    mf.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      applyShadowStyle();
    });
    mf.addEventListener('mousedown', (e) => e.stopPropagation());
    mf.addEventListener('click', (e) => e.stopPropagation());
  }configureMathFieldMouseAndFont() {
    const mf = this.mathFieldEl;
    if (!mf || mf.__omniMsWordConfigured) return;
    mf.__omniMsWordConfigured = true;

    const applyShadowStyle = () => {
      try {
        mf.smartMode = false;
        mf.smartFence = true;
        mf.mathVirtualKeyboardPolicy = 'manual';
        if (mf.shadowRoot && !mf.shadowRoot.getElementById('omni-msword-mf-style')) {
          const s = document.createElement('style');
          s.id = 'omni-msword-mf-style';
          s.textContent = `
            :host {
              font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif !important;
            }
            * {
              user-select: text !important;
              -webkit-user-select: text !important;
              touch-action: auto !important;
            }
            .ML__content, .ML__base, .ML__mathlive, .ML__strut {
              cursor: text !important;
              pointer-events: auto !important;
              font-family: 'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif !important;
            }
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

    applyShadowStyle();
    if (window.customElements && window.customElements.whenDefined) {
      window.customElements.whenDefined('math-field').then(applyShadowStyle);
    }

    // Allow Spacebar to insert real spaces (\;) and Enter to commit equation to board
    mf.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (typeof mf.executeCommand === 'function') {
          mf.executeCommand(['insert', '\\;']);
        }
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.commitMathToBoard();
      } else if (e.key === '(') {
        e.preventDefault();
        if (typeof mf.executeCommand === 'function') {
          mf.executeCommand(['insert', '\\left(#?\\right)']);
        }
      } else if (e.key === '[') {
        e.preventDefault();
        if (typeof mf.executeCommand === 'function') {
          mf.executeCommand(['insert', '\\left[#?\\right]']);
        }
      }
    });

    // Two-way live sync from 2D Professional <math-field> -> 1D Linear input
    mf.addEventListener('input', () => {
      if (this.isSyncingFields || !this.linearInputEl) return;
      this.isSyncingFields = true;
      const tex = typeof mf.value === 'string' ? mf.value : mf.textContent || '';
      this.linearInputEl.value =
        this.conversionMode === 'unicode' ? latexToLinearUnicode(tex) : tex;
      this.isSyncingFields = false;
    });

    // Two-way live sync from 1D Linear input -> 2D Professional <math-field>
    if (this.linearInputEl) {
      this.linearInputEl.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.commitMathToBoard();
        }
      });
      this.linearInputEl.addEventListener('input', () => {
        if (this.isSyncingFields) return;
        this.isSyncingFields = true;
        const raw = this.linearInputEl.value || '';
        const nextTex =
          this.conversionMode === 'unicode' ? linearUnicodeToLatex(raw) : raw;
        try {
          mf.value = nextTex;
        } catch (_) {
          mf.textContent = nextTex;
        }
        this.isSyncingFields = false;
      });
    }

    // Stop propagation only in bubble phase so `<math-field>` receives native pointer clicks
    mf.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      applyShadowStyle();
    });
    mf.addEventListener('mousedown', (e) => e.stopPropagation());
    mf.addEventListener('click', (e) => e.stopPropagation());
  }

  focusMathFieldImmediate() {
    if (!this.modalEl || this.modalEl.classList.contains('hidden')) return;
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

  bindModalEvents() {
    document.getElementById('btn-close-latex-modal')?.addEventListener('click', () => this.closeMathModal());
    document.getElementById('btn-cancel-latex-modal')?.addEventListener('click', () => this.closeMathModal());

    // Capture-phase listener: while the Math Equation Studio is open, intercept stray keystrokes
    // (when focus hasn't landed inside <math-field> yet) and route them directly into the equation!
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.modalEl || this.modalEl.classList.contains('hidden')) return;

        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.closeFloatingDropdown();
          this.closeMathModal();
          return;
        }

        const activeEl = document.activeElement;
        const isInsideMathField =
          activeEl === this.mathFieldEl ||
          this.mathFieldEl?.contains(activeEl) ||
          activeEl === this.linearInputEl;
        const isOtherFormControl =
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'SELECT' ||
            activeEl.tagName === 'TEXTAREA') &&
          activeEl !== this.linearInputEl;

        if (isInsideMathField || isOtherFormControl) {
          return;
        }

        // Route immediate typing directly into the active equation editor
        this.focusMathFieldImmediate();

        if (this.displayFormat === 'linear' && this.linearInputEl) {
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            e.stopPropagation();
            this.linearInputEl.value += e.key;
            this.linearInputEl.dispatchEvent(new Event('input'));
          } else if (e.key === 'Backspace') {
            e.preventDefault();
            e.stopPropagation();
            this.linearInputEl.value = this.linearInputEl.value.slice(0, -1);
            this.linearInputEl.dispatchEvent(new Event('input'));
          } else if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            this.commitMathToBoard();
          }
          return;
        }

        const mf = this.mathFieldEl;
        if (!mf) return;

        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
          this.commitMathToBoard();
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          e.stopPropagation();
          if (typeof mf.executeCommand === 'function') {
            mf.executeCommand('deleteBackward');
          }
        } else if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof mf.executeCommand === 'function') {
            mf.executeCommand(['insert', '\\;']);
          }
        } else if (e.key === '(' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof mf.executeCommand === 'function') {
            mf.executeCommand(['insert', '\\left(#?\\right)']);
          }
        } else if (e.key === '[' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof mf.executeCommand === 'function') {
            mf.executeCommand(['insert', '\\left[#?\\right]']);
          }
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof mf.executeCommand === 'function') {
            mf.executeCommand(['insert', e.key]);
          } else {
            this.setEditorLatexValue(`${this.getEditorLatexValue()}${e.key}`);
          }
        }
      },
      true
    );

    window.addEventListener('pointerdown', (e) => {
      if (
        this.dropdownEl &&
        !this.dropdownEl.classList.contains('hidden') &&
        !this.dropdownEl.contains(e.target) &&
        !e.target.closest('.msword-struct-btn') &&
        !e.target.closest('#btn-msword-equations-gallery')
      ) {
        this.closeFloatingDropdown();
      }
    });

    this.configureMathFieldMouseAndFont();

    this.editorStageEl?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (
        e.target === this.mathFieldEl ||
        this.mathFieldEl?.contains(e.target) ||
        e.target === this.linearInputEl
      ) {
        return;
      }
      if (this.displayFormat === 'linear') {
        this.linearInputEl?.focus();
      } else {
        this.mathFieldEl?.focus();
      }
    });

    // Clicking on the board canvas outside the equation box & ribbon automatically commits the equation (or closes if empty)
    this.boardManager.workspaceEl?.addEventListener('pointerdown', (e) => {
      if (!this.modalEl || this.modalEl.classList.contains('hidden')) return;
      if (
        e.target.closest('#latex-math-modal') ||
        e.target.closest('#msword-editor-stage') ||
        e.target.closest('#msword-floating-dropdown') ||
        e.target.closest('.ML__keyboard')
      ) {
        return;
      }
      const hasContent = this.getEditorLatexValue().trim().length > 0;
      if (hasContent) {
        this.commitMathToBoard();
      } else {
        this.closeMathModal();
      }
    });

    // Tools Group: Equations Gallery & Clear
    const eqGalleryBtn = document.getElementById('btn-msword-equations-gallery');
    eqGalleryBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openEquationsGalleryMenu(eqGalleryBtn);
    });

    document.getElementById('btn-msword-clear-eq')?.addEventListener('click', () => {
      this.setEditorLatexValue('');
      this.mathFieldEl?.focus();
    });

    // Conversions Group: Unicode / LaTeX / Text / Convert ▾
    this.modalEl.querySelectorAll('[data-conv-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-conv-mode');
        this.conversionMode = mode;
        this.modalEl.querySelectorAll('[data-conv-mode]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        if (this.displayFormat === 'linear') {
          this.setDisplayFormat('linear');
        }
      });
    });

    document.getElementById('btn-msword-insert-text')?.addEventListener('click', () => {
      this.insertLatexSnippet('\\text{#?}');
    });

    const convBtn = document.getElementById('btn-msword-convert-toggle');
    convBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openConvertMenu(convBtn);
    });

    // Symbols Category Filter Dropdown
    this.symCatSelectEl?.addEventListener('change', (e) => {
      this.renderSymbolsCategoryGrid(e.target.value);
    });

    // 11 MS Word Structures Dropdown Buttons
    this.modalEl.querySelectorAll('[data-struct-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const structId = btn.getAttribute('data-struct-id');
        const structDef = WORD_STRUCTURES_RIBBON.find((s) => s.id === structId);
        if (structDef) {
          this.openStructureMenu(btn, structDef);
        }
      });
    });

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
    this.autoContrastBtnEl.textContent = this.mathAutoContrast
      ? '⚡ Auto-Contrast: ON'
      : '🎨 Custom Color';
  }

  openMathModal(existingMathObj = null) {
    if (!this.modalEl || !this.editorStageEl) return;
    this.closeFloatingDropdown();
    this.editingMathTarget = existingMathObj || null;

    if (existingMathObj && existingMathObj.mathMeta) {
      const meta = existingMathObj.mathMeta;
      this.setDisplayFormat('professional');
      this.setEditorLatexValue(meta.latex || '');
      const fSize = Number(meta.fontSize) || 28;
      if (this.mathScaleSliderEl) this.mathScaleSliderEl.value = String(fSize);
      if (this.mathScaleLabelEl) this.mathScaleLabelEl.textContent = `${fSize}px`;

      this.mathAutoContrast = existingMathObj.autoContrast !== false;
      if (meta.customColor) {
        this.mathCustomColor = meta.customColor;
        if (this.customColorInputEl) this.customColorInputEl.value = meta.customColor;
      }
      this.syncAutoContrastButtonUI();

      // Position the on-canvas equation box right over the existing equation on the board!
      const rect = this.boardManager.boardCanvasEl.getBoundingClientRect();
      const br = existingMathObj.getBoundingRect(true, true);
      this.editorStageEl.style.transform = 'none';
      this.editorStageEl.style.left = `${Math.max(20, Math.round(rect.left + br.left))}px`;
      this.editorStageEl.style.top = `${Math.max(175, Math.round(rect.top + br.top))}px`;
      existingMathObj.set('opacity', 0.2);
      this.canvas.requestRenderAll();
    } else {
      this.editingMathTarget = null;
      this.setDisplayFormat('professional');
      this.setEditorLatexValue('');
      this.editorStageEl.style.left = '50%';
      this.editorStageEl.style.top = '54%';
      this.editorStageEl.style.transform = 'translate(-50%, -50%)';
    }

    this.modalEl.classList.remove('hidden');
    this.editorStageEl.classList.remove('hidden');

    // Multi-pass focus ensures <math-field> (and its Shadow DOM sink) captures keyboard input immediately
    this.focusMathFieldImmediate();
    requestAnimationFrame(() => {
      this.focusMathFieldImmediate();
      setTimeout(() => this.focusMathFieldImmediate(), 40);
    });
  }

  closeMathModal() {
    if (!this.modalEl) return;
    this.closeFloatingDropdown();
    if (this.editingMathTarget && this.canvas.getObjects().includes(this.editingMathTarget)) {
      this.editingMathTarget.set('opacity', 1);
      this.canvas.requestRenderAll();
    }
    this.modalEl.classList.add('hidden');
    this.editorStageEl?.classList.add('hidden');
    this.editingMathTarget = null;
  }

  async renderLatexToVectorOrFallback({ latex, problemPrompt, fontSize, color }) {
    const vectorResult = await compileLatexToVectorSvgDataUrl({
      latex,
      problemPrompt,
      fontSize,
      color
    });
    if (vectorResult && vectorResult.dataUrl) {
      return vectorResult;
    }

    const stage = document.getElementById('omni-katex-render-stage');
    stage.innerHTML = '';
    const wrapper = document.createElement('div');
    Object.assign(wrapper.style, {
      display: 'inline-flex',
      flexDirection: 'column',
      gap: '8px',
      color: color || '#1e293b',
      padding: '10px 14px',
      fontSize: `${fontSize}px`,
      fontFamily: "'Latin Modern Math', 'STIX Two Math', 'Cambria Math', serif"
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
    const rawLatex = this.getEditorLatexValue().trim();
    const problemPrompt = (this.problemInputEl?.value || '').trim();

    if (!rawLatex && !problemPrompt) {
      if (this.onToast) this.onToast('⚠️ Please enter an equation first');
      return;
    }

    const fontSize = Number(this.mathScaleSliderEl?.value) || 28;
    const state = store.getState();
    const autoContrast = Boolean(this.mathAutoContrast);
    const resolvedColor = autoContrast
      ? resolveAutoContrastColor(state.theme, state.customBgColor)
      : this.mathCustomColor || '#1e293b';

    if (this.commitBtnEl) {
      this.commitBtnEl.disabled = true;
      this.commitBtnEl.textContent = 'Rendering Vector SVG...';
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
        fontFamily: "'Latin Modern Math', serif",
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
                ? 'π Updated Vector Math Equation (Latin Modern Math)'
                : 'π Inserted Vector Equation — Click "✏️ Edit" or Double-Click anytime!'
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
          : 'π Insert Vector Equation';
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