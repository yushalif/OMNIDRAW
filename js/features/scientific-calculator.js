/**
 * OmniBoard PWA — Built-In Casio fx-CG50 PRIZM Graphing & Scientific Calculator
 * (`js/features/scientific-calculator.js`)
 *
 * Authentic fx-CG50 Features:
 *  - Exact fx-CG50 button layout: Top metallic F1–F6 soft-keys, left control cluster (SHIFT, OPTN, VARS, MENU /
 *    ALPHA, x², ^, EXIT) paired with the right-side circular silver D-Pad, 2 rows of black scientific keys,
 *    and contoured white number pad with royal-blue DEL & AC/ON keys and blue-text EXE key.
 *  - High-legibility gold (SHIFT) and coral-pink (ALPHA) above-button legends that scale dynamically.
 *  - Zero-scrollbar 4×3 Color MAIN MENU matching the fx-CG50 OS (1:Run-Matrix through C:Financial).
 *  - Authentic Casio OS screen presentation:
 *      • Top status bar with Battery icon + boxed [Math] [Rad/Deg] [Norm1] [d/c] [Real] badges.
 *      • Bottom F1–F6 inverted soft-key tabs (e.g. [DEL-LINE] [DEL-ALL], [SIML] [POLY] [SOLV], [DRAW]).
 *      • Double-bordered Casio confirmation popup ("Delete All? / Yes:[F1] / No :[F6]").
 *      • Direct PC keyboard typing (numbers, operators, functions, Enter=EXE, Backspace=DEL, F1–F6).
 */

import { gcd, getViewportCenterWorld } from '../core/utils.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';

const CALC_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="16" y1="14" x2="16" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/></svg>`;

export const CG50_MENU_APPS = [
  {
    key: '1',
    id: 'runmat',
    title: 'Run-Matrix',
    color: 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"><path d="M5 4l5 5M10 4l-5 5M14 6.5h6M17 4.2v0.2M17 8.6v0.2M5 14h6M8 11v6M14 14h6"/><path d="M26 7h-2.5v13H26M40 7h2.5v13H40"/><rect x="27.5" y="9" width="4" height="4"/><rect x="34" y="9" width="4" height="4"/><rect x="27.5" y="14.5" width="4" height="4"/><rect x="34" y="14.5" width="4" height="4"/></svg>`
  },
  {
    key: '2',
    id: 'stat',
    title: 'Statistics',
    color: 'linear-gradient(180deg, #0d9488 0%, #115e59 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.6"><circle cx="12" cy="11" r="7"/><path d="M12 11V4M12 11l5.5 4M12 11L6.5 7"/><path d="M23 20h20M26 20v-6h3v6M32 20V9h3v11M38 20V5h3v15" fill="#ffffff"/></svg>`
  },
  {
    key: '3',
    id: 'cmplx',
    title: 'eActivity',
    color: 'linear-gradient(180deg, #a855f7 0%, #6b21a8 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.6"><circle cx="11" cy="7.5" r="3" fill="#ffffff"/><path d="M6 21c0-4 2.5-6.5 5-6.5s5 2.5 5 6.5" fill="#ffffff"/><path d="M16 14l6-4"/><rect x="22" y="3.5" width="18" height="15" stroke-width="1.8"/><path d="M25 16c3-10 9-10 12 0M31 3.5v15"/></svg>`
  },
  {
    key: '4',
    id: 'sheet',
    title: 'Spreadsheet',
    color: 'linear-gradient(180deg, #16a34a 0%, #14532d 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.6"><rect x="6" y="3.5" width="34" height="17" rx="1"/><line x1="14" y1="3.5" x2="14" y2="20.5"/><line x1="24" y1="3.5" x2="24" y2="20.5"/><line x1="32" y1="3.5" x2="32" y2="20.5"/><line x1="6" y1="9" x2="40" y2="9"/><line x1="6" y1="14.5" x2="40" y2="14.5"/></svg>`
  },
  {
    key: '5',
    id: 'graph',
    title: 'Graph',
    color: 'linear-gradient(180deg, #2563eb 0%, #1e3a8a 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.6"><rect x="7" y="3" width="32" height="18"/><line x1="7" y1="12" x2="39" y2="12" stroke-opacity="0.7"/><line x1="23" y1="3" x2="23" y2="21" stroke-opacity="0.7"/><path d="M9 17C15 4 21 4 23 12s8 8 14-5" stroke-width="2"/><line x1="9" y1="19" x2="35" y2="5" stroke-width="1.5"/></svg>`
  },
  {
    key: '6',
    id: 'dyna',
    title: 'Dyna Graph',
    color: 'linear-gradient(180deg, #0284c7 0%, #075985 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.5"><rect x="7" y="3" width="32" height="18"/><line x1="23" y1="3" x2="23" y2="21" stroke-opacity="0.6"/><path d="M10 5Q23 24 36 5" stroke-width="1.8"/><path d="M13 5Q23 20 33 5" stroke-opacity="0.85"/><path d="M16 5Q23 16 30 5" stroke-opacity="0.65"/></svg>`
  },
  {
    key: '7',
    id: 'table',
    title: 'Table',
    color: 'linear-gradient(180deg, #4f46e5 0%, #312e81 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="#ffffff"><text x="9" y="7.5" font-size="6.5" font-family="monospace" font-weight="900">X Y1 Y2</text><path d="M9 9H6.5v12H9M37 9h2.5v12H37" fill="none" stroke="#ffffff" stroke-width="1.6"/><text x="10" y="14.5" font-size="7" font-family="monospace" font-weight="900">1  3  4</text><text x="10" y="20" font-size="7" font-family="monospace" font-weight="900">2  6  8</text></svg>`
  },
  {
    key: '8',
    id: 'recur',
    title: 'Recursion',
    color: 'linear-gradient(180deg, #1d4ed8 0%, #172554 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="#ffffff"><text x="12" y="10.5" font-size="9" font-family="serif" font-weight="900">atspan=</text><text x="7" y="20" font-size="9.5" font-family="sans-serif" font-weight="900">An+B</text></svg>`.replace('a<tspan>=</text>', 'a<tspan dy="2" font-size="6.5">n</tspan><tspan dy="-2">=</tspan></text>')
  },
  {
    key: '9',
    id: 'conic',
    title: 'Conic Graphs',
    color: 'linear-gradient(180deg, #0891b2 0%, #164e63 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.6"><path d="M23 3L10 19h26L23 3z"/><ellipse cx="23" cy="19" rx="13" ry="3"/><path d="M15 13c4-2.5 12-2.5 16 0" stroke-width="1.8"/></svg>`
  },
  {
    key: 'A',
    id: 'eqn',
    title: 'Equation',
    color: 'linear-gradient(180deg, #ea580c 0%, #9a3412 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="#ffffff"><text x="5" y="11" font-size="8.5" font-family="sans-serif" font-weight="900">aX²+bX</text><text x="10" y="20.5" font-size="8.5" font-family="sans-serif" font-weight="900">+c=0</text></svg>`
  },
  {
    key: 'B',
    id: 'basen',
    title: 'Program',
    color: 'linear-gradient(180deg, #ca8a04 0%, #854d0e 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.6"><polygon points="20,3 27,7 20,11 13,7"/><rect x="14" y="15" width="12" height="6"/><rect x="29" y="10" width="10" height="5"/><path d="M20 11v4M27 7h7v3M34 15v3h-8"/></svg>`
  },
  {
    key: 'C',
    id: 'fin',
    title: 'Financial',
    color: 'linear-gradient(180deg, #eab308 0%, #a16207 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.6"><rect x="13" y="4" width="22" height="12" rx="1"/><text x="17" y="13" fill="#ffffff" stroke="none" font-size="8.5" font-weight="900">$ €</text><ellipse cx="14" cy="17" rx="6" ry="2.2" fill="#eab308"/><path d="M8 17v3c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-3"/></svg>`
  },
  {
    key: 'D',
    id: 'econ',
    title: 'E-CON4',
    color: 'linear-gradient(180deg, #9333ea 0%, #581c87 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.6"><rect x="7" y="11" width="6" height="9"/><line x1="10" y1="4" x2="10" y2="11"/><circle cx="10" cy="4" r="1.5" fill="#ffffff"/><rect x="20" y="12" width="18" height="8" rx="1"/><path d="M13 16h7"/><circle cx="24" cy="16" r="1" fill="#ffffff"/><circle cx="29" cy="16" r="1" fill="#ffffff"/><circle cx="34" cy="16" r="1" fill="#ffffff"/></svg>`
  },
  {
    key: 'E',
    id: 'link',
    title: 'Link',
    color: 'linear-gradient(180deg, #475569 0%, #1e293b 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.6"><rect x="6" y="5" width="14" height="10" rx="1"/><path d="M4 18h18"/><rect x="27" y="4" width="11" height="16" rx="1.5"/><rect x="29" y="6" width="7" height="4"/><path d="M20 12h7" stroke-dasharray="2 1.5"/></svg>`
  },
  {
    key: 'F',
    id: 'mem',
    title: 'Memory',
    color: 'linear-gradient(180deg, #64748b 0%, #334155 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linejoin="round"><path d="M8 6h10l3 3h16v11H8V6z"/><path d="M8 11h31l-2.5 9H8"/></svg>`
  },
  {
    key: 'G',
    id: 'sys',
    title: 'System',
    color: 'linear-gradient(180deg, #0284c7 0%, #1e3a8a 100%)',
    svg: `<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4v8M13 12h6v3l-1.5 2v4h-3v-4L13 15v-3z"/><path d="M29 5a4 4 0 0 0-3 6.5V21h4v-9.5A4 4 0 0 0 31 5l-2 2.5-2-2.5z"/></svg>`
  }
];

export function decimalToFractionInfo(val, maxDenom = 100000) {
  if (!Number.isFinite(val)) return null;
  const sign = val < 0 ? -1 : 1;
  const absVal = Math.abs(val);
  if (Math.abs(absVal - Math.round(absVal)) < 1e-10) {
    return { num: sign * Math.round(absVal), den: 1, exact: true };
  }
  let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
  let b = absVal;
  let candidate = null;

  for (let iter = 0; iter < 32; iter += 1) {
    const a = Math.floor(b);
    const auxH = h1; h1 = a * h1 + h2; h2 = auxH;
    const auxK = k1; k1 = a * k1 + k2; k2 = auxK;

    if (k1 > maxDenom) break;

    const diff = Math.abs(absVal - h1 / k1);
    if (diff < 1e-10) {
      const div = gcd(h1, k1);
      return {
        num: sign * Math.round(h1 / div),
        den: Math.round(k1 / div),
        exact: true
      };
    }

    // Candidate match for truncated/repeating decimals (e.g. 0.333333 -> 1/3, 0.666667 -> 2/3)
    if (k1 <= 200 && diff < 1e-5) {
      candidate = { h: h1, k: k1, diff };
    }

    if (Math.abs(b - a) < 1e-12) break;
    b = 1 / (b - a);
  }

  if (candidate) {
    const div = gcd(candidate.h, candidate.k);
    return {
      num: sign * Math.round(candidate.h / div),
      den: Math.round(candidate.k / div),
      exact: true
    };
  }

  if (k1 > 0 && k1 <= maxDenom) {
    const div = gcd(h1, k1);
    const diff = Math.abs(absVal - h1 / k1);
    return {
      num: sign * Math.round(h1 / div),
      den: Math.round(k1 / div),
      exact: diff < 1e-8
    };
  }

  return null;
}

function trySymbolicSurdOrFractionHTML(rawExpr, numericVal, mixedMode = false) {
  if (typeof numericVal !== 'number' || !Number.isFinite(numericVal)) return null;
  if (Math.abs(numericVal) < 1e-12) return null;

  const absVal = Math.abs(numericVal);
  const sign = numericVal < 0 ? '−' : '';
  const texSign = numericVal < 0 ? '-' : '';

  // 1. Exact unit-surds and trigonometric constants:
  // e.g. sin(45°) = 1/√2, tan(30°) = 1/√3, sin(60°) = √3/2
  if (Math.abs(absVal - 1 / Math.SQRT2) < 1e-6 || Math.abs(absVal - Math.SQRT2 / 2) < 1e-6) {
    return {
      html: `${sign}<span class="cg-frac"><span class="cg-num">√2</span><span class="cg-den">2</span></span>`,
      latex: `${texSign}\\frac{\\sqrt{2}}{2}`
    };
  }
  if (Math.abs(absVal - 1 / Math.sqrt(3)) < 1e-6 || Math.abs(absVal - Math.sqrt(3) / 3) < 1e-6) {
    return {
      html: `${sign}<span class="cg-frac"><span class="cg-num">√3</span><span class="cg-den">3</span></span>`,
      latex: `${texSign}\\frac{\\sqrt{3}}{3}`
    };
  }
  if (Math.abs(absVal - Math.sqrt(3) / 2) < 1e-6) {
    return {
      html: `${sign}<span class="cg-frac"><span class="cg-num">√3</span><span class="cg-den">2</span></span>`,
      latex: `${texSign}\\frac{\\sqrt{3}}{2}`
    };
  }

  // 2. Rational fraction conversion (including repeating decimals like 0.333333 -> 1/3).
  // Irrational sources (π, roots, trig/log/exp) must not be approximated as fractions
  // (e.g. π ≈ 355/113); they are handled by the surd / multiple-of-π rules below.
  const hasIrrationalSource = /π|pi|sqrt|cbrt|sin|cos|tan|ln|log|exp|e_const|\be\b/.test(String(rawExpr || ''));
  const fracInfo = hasIrrationalSource ? null : decimalToFractionInfo(numericVal, 10000);
  if (fracInfo && fracInfo.exact && fracInfo.den > 1) {
    if (mixedMode && Math.abs(fracInfo.num) > fracInfo.den) {
      const absN = Math.abs(fracInfo.num);
      const whole = Math.floor(absN / fracInfo.den);
      const rem = absN % fracInfo.den;
      if (rem === 0) {
        return { html: `${sign}${whole}`, latex: `${texSign}${whole}` };
      }
      return {
        html: `${sign}${whole}<span class="cg-frac"><span class="cg-num">${rem}</span><span class="cg-den">${fracInfo.den}</span></span>`,
        latex: `${texSign}${whole}\\frac{${rem}}{${fracInfo.den}}`
      };
    }
    const absN = Math.abs(fracInfo.num);
    return {
      html: `${sign}<span class="cg-frac"><span class="cg-num">${absN}</span><span class="cg-den">${fracInfo.den}</span></span>`,
      latex: `${texSign}\\frac{${absN}}{${fracInfo.den}}`
    };
  }

  // 3. Multiples of radicals: √2, √3, √5, √6, π
  const radicals = [
    { r: 2, sym: '√2', tex: '\\sqrt{2}', val: Math.sqrt(2) },
    { r: 3, sym: '√3', tex: '\\sqrt{3}', val: Math.sqrt(3) },
    { r: 5, sym: '√5', tex: '\\sqrt{5}', val: Math.sqrt(5) },
    { r: 6, sym: '√6', tex: '\\sqrt{6}', val: Math.sqrt(6) },
    { r: 'pi', sym: 'π', tex: '\\pi', val: Math.PI }
  ];

  for (const rad of radicals) {
    const ratio = numericVal / rad.val;
    const f = decimalToFractionInfo(ratio, 500);
    if (f && f.exact && f.num !== 0 && Math.abs(numericVal - (f.num / f.den) * rad.val) < 1e-7) {
      const coeff = f.num === 1 ? '' : f.num === -1 ? '−' : String(f.num);
      const texCoeff = f.num === 1 ? '' : f.num === -1 ? '-' : String(f.num);
      if (f.den === 1) {
        return { html: `${coeff}${rad.sym}`, latex: `${texCoeff}${rad.tex}` };
      }
      return {
        html: `<span class="cg-frac"><span class="cg-num">${coeff}${rad.sym}</span><span class="cg-den">${f.den}</span></span>`,
        latex: `\\frac{${texCoeff}${rad.tex}}{${f.den}}`
      };
    }
  }

  // 4. Linear combinations of pairs: a√p + b√q
  const pairs = [[3, 2], [2, 5], [3, 5]];
  for (const [p, q] of pairs) {
    const rp = Math.sqrt(p), rq = Math.sqrt(q);
    for (let den = 1; den <= 24; den += 1) {
      const scaled = numericVal * den;
      for (let a = -24; a <= 24; a += 1) {
        if (a === 0) continue;
        const rem = scaled - a * rp;
        const b = Math.round(rem / rq);
        if (b !== 0 && Math.abs(b) <= 24 && Math.abs(rem - b * rq) < 1e-7) {
          if (gcd(gcd(Math.abs(a), Math.abs(b)), den) === 1) {
            const termA = `${a === 1 ? '' : a === -1 ? '−' : a}√${p}`;
            const signB = b > 0 ? '+' : '−';
            const absB = Math.abs(b) === 1 ? '' : Math.abs(b);
            const numHtml = `${termA}${signB}${absB}√${q}`;
            const numTex = `${a === 1 ? '' : a === -1 ? '-' : a}\\sqrt{${p}} ${signB} ${absB}\\sqrt{${q}}`;
            if (den === 1) return { html: numHtml, latex: numTex };
            return {
              html: `<span class="cg-frac"><span class="cg-num">${numHtml}</span><span class="cg-den">${den}</span></span>`,
              latex: `\\frac{${numTex}}{${den}}`
            };
          }
        }
      }
    }
  }
  return null;
}

/**
 * Natural Textbook Templates (log base, integral, derivative, summation).
 * Shared markup is used by both live token rendering and history rendering.
 */
const CW_TPL_PLACEHOLDER = '\u25A1';

function renderTplFieldStatic(part, content) {
  const boundCls = part === 'upper' || part === 'lower' ? ' cw-tpl-bound' : '';
  const inner = content && String(content).length
    ? String(content)
    : `<span class="cw-tpl-ph">${CW_TPL_PLACEHOLDER}</span>`;
  return `<span class="cw-tpl-field cw-tpl-${part}${boundCls}" data-tpl-part="${part}">${inner}</span>`;
}

function renderTplHTML(kind, parts) {
  const f = (p) => renderTplFieldStatic(p, parts[p] || '');
  if (kind === 'logbase') {
    return `<span class="cw-tpl cw-tpl-logbase" data-tpl-kind="logbase"><span class="cw-tpl-logword">log</span>${f('base')}${f('arg')}</span>`;
  }
  if (kind === 'integral') {
    return `<span class="cw-tpl cw-tpl-integral" data-tpl-kind="integral"><span class="cw-tpl-bigop"><span class="cw-tpl-binds">${f('upper')}${f('lower')}</span><span class="cw-tpl-bigop-sym">\u222B</span></span>${f('body')}<span class="cw-tpl-dx">dx</span></span>`;
  }
  if (kind === 'deriv') {
    return `<span class="cw-tpl cw-tpl-deriv" data-tpl-kind="deriv"><span class="cw-tpl-deriv-lbl">d/dx</span>${f('body')}<span class="cw-tpl-deriv-at"><span class="cw-tpl-bar">|</span><span class="cw-tpl-xeq">x=</span>${f('at')}</span></span>`;
  }
  return `<span class="cw-tpl cw-tpl-sum" data-tpl-kind="sum"><span class="cw-tpl-bigop"><span class="cw-tpl-binds">${f('upper')}${f('lower')}</span><span class="cw-tpl-bigop-sym">\u03A3</span></span>${f('body')}</span>`;
}

function expandTplMacrosToHTML(html) {
  if (!html || !html.includes('\\')) return html;
  let s = String(html);
  s = s.replace(/\\logbase\{([^{}]*)\}\{([^{}]*)\}/g, (_m, base, arg) =>
    renderTplHTML('logbase', { base, arg })
  );
  s = s.replace(/\\int\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g, (_m, lower, upper, body) =>
    renderTplHTML('integral', { lower, upper, body })
  );
  s = s.replace(/\\deriv\{([^{}]*)\}\{([^{}]*)\}/g, (_m, at, body) =>
    renderTplHTML('deriv', { at, body })
  );
  s = s.replace(/\\sum\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g, (_m, lower, upper, body) =>
    renderTplHTML('sum', { lower, upper, body })
  );
  return s;
}

/**
 * Formats Casio expressions (including mixed fractions like `2_3/8` or `1/4 + 2_3/8`)
 * into authentic Casio Natural Textbook 2D HTML!
 */
function formatCasioTextbookHTML(rawExpr) {
  if (!rawExpr) return '';
  let html = String(rawExpr)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*/g, '×')
    .replace(/\bpi\b/g, 'π')
    .replace(/\be_const\b/g, 'e')
    .replace(/\bF_const\b/g, 'F')
    .replace(/([a-zA-Z\u0370-\u03FF\u2100-\u214F]+)_([0-9a-zA-Z\u0370-\u03FF\u221E-]+)/g, '$1<sub>$2</sub>');

  // Mixed fraction template: \mixed{w}{n}{d}
  html = html.replace(
    /\\mixed\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g,
    '<span>$1</span><span class="cg-frac"><span class="cg-num">$2</span><span class="cg-den">$3</span></span>'
  );

  // Stacked fraction template: \frac{n}{d}
  while (html.includes('\\frac{')) {
    const prev = html;
    html = html.replace(
      /\\frac\{([^{}]*)\}\{([^{}]*)\}/g,
      '<span class="cg-frac"><span class="cg-num">$1</span><span class="cg-den">$2</span></span>'
    );
    if (html === prev) break;
  }

  // Natural textbook templates (log base, integral, derivative, sum)
  html = expandTplMacrosToHTML(html);

  // Powers / superscripts first, so radical contents inherit the styling.
  html = html
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/\^\((-?\d+)\)/g, '<sup>$1</sup>')
    .replace(/\^([0-9.]+)/g, '<span class="cw-sup-box">$1</span>')
    .replace(/\^/g, '<span class="cw-sup-box"></span>');

  // Radicals: collapse innermost-out so nested sqrt(...) also renders.
  // Each body is parked behind a placeholder so the fraction pass below can
  // treat a whole radical as one atom without breaking on its inner spans.
  const radicalBodies = [];
  let guard = 0;
  while (guard++ < 64 && /sqrt\([^()]*\)/.test(html)) {
    html = html.replace(/sqrt\(([^()]*)\)/g, (_m, body) => {
      radicalBodies.push(body);
      return `\u0002${radicalBodies.length - 1}\u0003`;
    });
  }
  html = html.replace(/sqrt\(/g, '√(');

  // Mixed fraction syntax: e.g. `2_3/8` -> `2` followed by stacked `3/8`
  html = html.replace(
    /(\d+)_(\d+)\/(\d+)/g,
    '$1<span class="cg-frac"><span class="cg-num">$2</span><span class="cg-den">$3</span></span>'
  );

  // Standard stacked fraction: `A/B` (radical placeholders count as atoms).
  const atom = '(?:\\d+(?:\\.\\d+)?|\\u0002\\d+\\u0003)';
  html = html.replace(
    new RegExp(`(${atom}(?:${atom})*)\\s*\\/\\s*(${atom}(?:${atom})*)`, 'g'),
    '<span class="cg-frac"><span class="cg-num">$1</span><span class="cg-den">$2</span></span>'
  );

  // Expand radical placeholders last (repeat for nested radicals).
  for (let pass = 0; pass < 32 && /\u0002/.test(html); pass++) {
    html = html.replace(/\u0002(\d+)\u0003/g, (_m, i) => {
      const body = radicalBodies[Number(i)] ?? '';
      return `<span class="cg-sqrt">${CW_RAD_SVG}<span class="cg-rad">${body}</span></span>`;
    });
  }

  return html;
}

/**
 * Authentic Casio fx-991EX ClassWiz Application Registry matching the User's Guide (Pages 4–6)
 */
export const CLASSWIZ_MENU_APPS = [
  {
    key: '1',
    id: 'runmat',
    title: 'Calculate',
    desc: 'General arithmetic & fraction calculations',
    icon: `<svg width="28" height="13" viewBox="0 0 28 13" fill="currentColor"><text x="14" y="10.5" text-anchor="middle" font-family="'JetBrains Mono', Inter, sans-serif" font-size="11.5" font-weight="900" letter-spacing="1">±×÷</text></svg>`
  },
  {
    key: '2',
    id: 'cplx',
    title: 'Complex',
    desc: 'Complex number calculations (a+bi, r∠θ)',
    icon: `<svg width="28" height="13" viewBox="0 0 28 13" fill="currentColor"><text x="6" y="10.5" font-family="'JetBrains Mono', serif" font-size="12" font-weight="900" font-style="italic">i</text><path d="M14 10.5 L19 10.5 M14 10.5 L18 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><text x="21" y="10.5" font-family="'JetBrains Mono', sans-serif" font-size="10" font-weight="900" font-style="italic">θ</text></svg>`
  },
  {
    key: '3',
    id: 'base',
    title: 'Base-N',
    desc: 'Binary, octal, decimal, hex systems',
    icon: `<svg width="32" height="13" viewBox="0 0 32 13" fill="currentColor"><text x="16" y="10" text-anchor="middle" font-family="'JetBrains Mono', sans-serif" font-size="9" font-weight="900" letter-spacing="0.5">2 8 10 16</text></svg>`
  },
  {
    key: '4',
    id: 'matrix',
    title: 'Matrix',
    desc: 'Matrix calculations up to 4×4',
    icon: `<svg width="28" height="13" viewBox="0 0 28 13" fill="currentColor"><path d="M6 2 H3 V11 H6 M22 2 H25 V11 H22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="8.5" y="3" width="3" height="3" rx="0.5"/><rect x="16.5" y="3" width="3" height="3" rx="0.5"/><rect x="8.5" y="7" width="3" height="3" rx="0.5"/><rect x="16.5" y="7" width="3" height="3" rx="0.5"/></svg>`
  },
  {
    key: '5',
    id: 'vector',
    title: 'Vector',
    desc: '2D & 3D Vector operations',
    icon: `<svg width="28" height="13" viewBox="0 0 28 13" fill="currentColor"><path d="M4 4.5 H22 M18 2 L22.5 4.5 L18 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 9.5 H6 M10 7 L5.5 9.5 L10 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    key: '6',
    id: 'stat',
    title: 'Statistics',
    desc: 'Single & paired-variable regression',
    icon: `<svg width="26" height="13" viewBox="0 0 26 13" fill="currentColor"><line x1="2" y1="11.5" x2="24" y2="11.5" stroke="currentColor" stroke-width="1.6"/><rect x="4" y="6.5" width="4.5" height="5" rx="0.5"/><rect x="10.5" y="1.5" width="4.5" height="10" rx="0.5"/><rect x="17" y="4" width="4.5" height="7.5" rx="0.5"/></svg>`
  },
  {
    key: '7',
    id: 'dist',
    title: 'Distribution',
    desc: 'Normal, Binomial & Poisson distributions',
    icon: `<svg width="28" height="13" viewBox="0 0 28 13" fill="currentColor"><line x1="2" y1="11.5" x2="26" y2="11.5" stroke="currentColor" stroke-width="1.5"/><path d="M3 11 C6.5 11, 8.5 9.5, 11 4.5 C12.5 1.5, 15.5 1.5, 17 4.5 C19.5 9.5, 21.5 11, 25 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12.5 3 C13.3 2, 14.7 2, 15.5 3 L15.5 11.5 L12.5 11.5 Z" opacity="0.35"/></svg>`
  },
  {
    key: '8',
    id: 'sheet',
    title: 'Spreadsheet',
    desc: '45-row × 5-column calculation grid',
    icon: `<svg width="26" height="13" viewBox="0 0 26 13" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="1" width="20" height="11" rx="0.5"/><line x1="3" y1="4.8" x2="23" y2="4.8"/><line x1="9.5" y1="1" x2="9.5" y2="12"/><line x1="16.5" y1="1" x2="16.5" y2="12"/></svg>`
  },
  {
    key: '9',
    id: 'table',
    title: 'Table',
    desc: 'Number tables for f(x) and g(x)',
    icon: `<svg width="26" height="13" viewBox="0 0 26 13" fill="currentColor"><text x="2" y="9.5" font-family="'JetBrains Mono', sans-serif" font-size="8" font-weight="900">f(x)</text><path d="M15 1.5 H24 V11.5 H15 Z M15 5 H24 M19.5 5 V11.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`
  },
  {
    key: 'A',
    id: 'eqn',
    title: 'Equation/Func',
    desc: 'Simultaneous, Polynomial & Solver',
    icon: `<svg width="30" height="13" viewBox="0 0 30 13" fill="currentColor"><text x="15" y="10" text-anchor="middle" font-family="'JetBrains Mono', sans-serif" font-size="9.5" font-weight="900" letter-spacing="-0.3">ax²+bx=0</text></svg>`
  },
  {
    key: 'B',
    id: 'ineq',
    title: 'Inequality',
    desc: '2nd, 3rd, and 4th degree inequalities',
    icon: `<svg width="30" height="13" viewBox="0 0 30 13" fill="currentColor"><text x="15" y="10" text-anchor="middle" font-family="'JetBrains Mono', sans-serif" font-size="9.5" font-weight="900" letter-spacing="-0.3">ax²+bx&gt;0</text></svg>`
  },
  {
    key: 'C',
    id: 'ratio',
    title: 'Ratio',
    desc: 'Ratio expressions A:B = X:D',
    icon: `<svg width="28" height="13" viewBox="0 0 28 13" fill="currentColor"><text x="14" y="10" text-anchor="middle" font-family="'JetBrains Mono', sans-serif" font-size="9" font-weight="900" letter-spacing="0.3">A:B=X:D</text></svg>`
  }
];

/**
 * Authentic Casio fx-991EX ClassWiz Scientific Constants Registry (Pages 38–39 of User's Guide)
 * 47 CODATA physical constants organized across 6 official categories.
 */
export const CASIO_CONSTANTS_CATEGORIES = [
  { id: 1, name: 'Universal' },
  { id: 2, name: 'Electromagnetic' },
  { id: 3, name: 'Atomic & Nuclear' },
  { id: 4, name: 'Physico-Chem' },
  { id: 5, name: 'Adopted Values' },
  { id: 6, name: 'Other' }
];

export const CASIO_CONSTANTS = [
  // Category 1: Universal
  { cat: 1, key: 1, sym: 'h', name: 'Planck const', val: 6.62607015e-34, valStr: '6.62607e-34 J·s' },
  { cat: 1, key: 2, sym: 'ℏ', name: 'Dirac const', val: 1.054571817e-34, valStr: '1.05457e-34 J·s' },
  { cat: 1, key: 3, sym: 'c_0', name: 'Speed of light', val: 299792458, valStr: '299792458 m/s' },
  { cat: 1, key: 4, sym: 'ε_0', name: 'Electric const', val: 8.8541878128e-12, valStr: '8.85419e-12 F/m' },
  { cat: 1, key: 5, sym: 'μ_0', name: 'Magnetic const', val: 1.25663706212e-6, valStr: '1.25664e-6 N/A²' },
  { cat: 1, key: 6, sym: 'Z_0', name: 'Impedance of vacuum', val: 376.730313668, valStr: '376.730 Ω' },
  { cat: 1, key: 7, sym: 'G', name: 'Gravitational const', val: 6.67430e-11, valStr: '6.67430e-11' },
  { cat: 1, key: 8, sym: 'l_P', name: 'Planck length', val: 1.616255e-35, valStr: '1.61626e-35 m' },
  { cat: 1, key: 9, sym: 't_P', name: 'Planck time', val: 5.391247e-44, valStr: '5.39125e-44 s' },

  // Category 2: Electromagnetic
  { cat: 2, key: 1, sym: 'μ_N', name: 'Nuclear magneton', val: 5.0507837461e-27, valStr: '5.05078e-27 J/T' },
  { cat: 2, key: 2, sym: 'μ_B', name: 'Bohr magneton', val: 9.2740100783e-24, valStr: '9.27401e-24 J/T' },
  { cat: 2, key: 3, sym: 'e_const', displaySym: 'e', name: 'Elementary charge', val: 1.602176634e-19, valStr: '1.60218e-19 C' },
  { cat: 2, key: 4, sym: 'Φ_0', name: 'Mag flux quantum', val: 2.067833848e-15, valStr: '2.06783e-15 Wb' },
  { cat: 2, key: 5, sym: 'G_0', name: 'Conductance quantum', val: 7.748091729e-5, valStr: '7.74809e-5 S' },
  { cat: 2, key: 6, sym: 'K_J', name: 'Josephson const', val: 483597.8484e9, valStr: '4.83598e14 Hz/V' },
  { cat: 2, key: 7, sym: 'R_K', name: 'von Klitzing const', val: 25812.80745, valStr: '25812.8 Ω' },

  // Category 3: Atomic & Nuclear
  { cat: 3, key: 1, sym: 'a_0', name: 'Bohr radius', val: 5.29177210903e-11, valStr: '5.29177e-11 m' },
  { cat: 3, key: 2, sym: 'r_e', name: 'Classical electron rad', val: 2.8179403262e-15, valStr: '2.81794e-15 m' },
  { cat: 3, key: 3, sym: 'α', name: 'Fine-structure const', val: 7.2973525693e-3, valStr: '7.29735e-3' },
  { cat: 3, key: 4, sym: 'λ_C', name: 'Compton wavelength', val: 2.42631023867e-12, valStr: '2.42631e-12 m' },
  { cat: 3, key: 5, sym: 'γ_p', name: 'Proton gyromag ratio', val: 2.6752218744e8, valStr: '2.67522e8 s⁻¹T⁻¹' },
  { cat: 3, key: 6, sym: 'λ_Cp', name: 'Proton Compton wl', val: 1.32140985396e-15, valStr: '1.32141e-15 m' },
  { cat: 3, key: 7, sym: 'λ_Cn', name: 'Neutron Compton wl', val: 1.31959090581e-15, valStr: '1.31959e-15 m' },
  { cat: 3, key: 8, sym: 'R_∞', name: 'Rydberg const', val: 10973731.568160, valStr: '10973731.57 m⁻¹' },
  { cat: 3, key: 9, sym: 'm_p', name: 'Proton mass', val: 1.67262192369e-27, valStr: '1.67262e-27 kg' },
  { cat: 3, key: 10, sym: 'm_n', name: 'Neutron mass', val: 1.67492749804e-27, valStr: '1.67493e-27 kg' },
  { cat: 3, key: 11, sym: 'm_e', name: 'Electron mass', val: 9.1093837015e-31, valStr: '9.10938e-31 kg' },
  { cat: 3, key: 12, sym: 'm_μ', name: 'Muon mass', val: 1.883531627e-28, valStr: '1.88353e-28 kg' },
  { cat: 3, key: 13, sym: 'μ_p', name: 'Proton mag moment', val: 1.41060679736e-26, valStr: '1.41061e-26 J/T' },
  { cat: 3, key: 14, sym: 'μ_e', name: 'Electron mag moment', val: -9.2847647043e-24, valStr: '-9.2848e-24 J/T' },
  { cat: 3, key: 15, sym: 'μ_n', name: 'Neutron mag moment', val: -9.6623651e-27, valStr: '-9.6624e-27 J/T' },
  { cat: 3, key: 16, sym: 'μ_μ', name: 'Muon mag moment', val: -4.49044830e-26, valStr: '-4.4904e-26 J/T' },
  { cat: 3, key: 17, sym: 'm_τ', name: 'Tau mass', val: 3.16754e-27, valStr: '3.16754e-27 kg' },

  // Category 4: Physico-Chem
  { cat: 4, key: 1, sym: 'u', name: 'Atomic mass const', val: 1.66053906660e-27, valStr: '1.66054e-27 kg' },
  { cat: 4, key: 2, sym: 'F_const', displaySym: 'F', name: 'Faraday const', val: 96485.33212, valStr: '96485.3 C/mol' },
  { cat: 4, key: 3, sym: 'N_A', name: 'Avogadro const', val: 6.02214076e23, valStr: '6.02214e23 mol⁻¹' },
  { cat: 4, key: 4, sym: 'k', name: 'Boltzmann const', val: 1.380649e-23, valStr: '1.38065e-23 J/K' },
  { cat: 4, key: 5, sym: 'V_m', name: 'Molar volume ideal gas', val: 0.02271095464, valStr: '0.022711 m³/mol' },
  { cat: 4, key: 6, sym: 'R', name: 'Molar gas const', val: 8.314462618, valStr: '8.31446 J/(mol·K)' },
  { cat: 4, key: 7, sym: 'c_1', name: 'First radiation const', val: 3.741771852e-16, valStr: '3.74177e-16 W·m²' },
  { cat: 4, key: 8, sym: 'c_2', name: 'Second radiation const', val: 0.01438776877, valStr: '0.014388 m·K' },
  { cat: 4, key: 9, sym: 'σ', name: 'Stefan-Boltzmann const', val: 5.670374419e-8, valStr: '5.67037e-8' },

  // Category 5: Adopted Values
  { cat: 5, key: 1, sym: 'g', name: 'Std accel gravity', val: 9.80665, valStr: '9.80665 m/s²' },
  { cat: 5, key: 2, sym: 'atm', name: 'Standard atmosphere', val: 101325, valStr: '101325 Pa' },
  { cat: 5, key: 3, sym: 'R_K-90', name: 'von Klitzing-90', val: 25812.807, valStr: '25812.8 Ω' },
  { cat: 5, key: 4, sym: 'K_J-90', name: 'Josephson-90', val: 483597.9e9, valStr: '4.83598e14 Hz/V' },

  // Category 6: Other
  { cat: 6, key: 1, sym: 't', name: 'Celsius temperature', val: 273.15, valStr: '273.15 K' }
];

/**
 * Prime factorization helper matching Page 13 of fx-991EX User's Guide
 * Example: 1014 -> 2 × 3 × 13²
 */
function primeFactorization(n) {
  const num = Math.round(Number(n));
  if (!Number.isFinite(num) || num <= 1 || num > 1e10) return null;
  let d = 2;
  const factors = {};
  let temp = num;
  while (d * d <= temp) {
    if (temp % d === 0) {
      factors[d] = (factors[d] || 0) + 1;
      temp /= d;
    } else {
      d = d === 2 ? 3 : d + 2;
    }
  }
  if (temp > 1) {
    factors[temp] = (factors[temp] || 0) + 1;
  }
  return Object.entries(factors)
    .map(([base, exp]) => (exp > 1 ? `${base}<sup>${exp}</sup>` : base))
    .join(' × ');
}

/**
 * Engineering notation converter matching Page 11 of fx-991EX User's Guide
 */
function toEngineeringNotation(val, shift = 0) {
  if (typeof val !== 'number' || !Number.isFinite(val) || val === 0) return String(val);
  const sign = val < 0 ? '−' : '';
  const absVal = Math.abs(val);
  const exp = Math.floor(Math.log10(absVal));
  const engExp = Math.floor(exp / 3) * 3 + shift * 3;
  const mantissa = absVal / Math.pow(10, engExp);
  return `${sign}${Number(mantissa.toPrecision(7))}×10<sup>${engExp}</sup>`;
}

/**
 * Inline SVG radical mark. Drawn (instead of using the √ font glyph) so the
 * diagonal always meets the vinculum exactly, at any font size.
 */
const CW_RAD_SVG = '<svg class="cw-rad-sym" viewBox="0 0 10 24" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0.25 13.1 L2.7 11.6 L4.45 23 L9.75 0.6" fill="none" stroke="currentColor" stroke-width="1.65" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * Converts literal √n text (from symbolic result builders) into the same
 * SVG radical used by the CG50 live input, so the vinculum lines up.
 */
function formatCasioSurdHTML(html) {
  if (!html) return '';
  return String(html).replace(/√(\d+)/g, `<span class="cg-sqrt">${CW_RAD_SVG}<span class="cg-rad">$1</span></span>`);
}

/**
 * Renders literal `sqrt(...)` text (including nested and still-unclosed calls
 * typed into a fraction part) as the SVG radical with a proper vinculum.
 */
function renderCasioSqrtHTML(text) {
  if (!text) return '';
  const bodies = [];
  let s = String(text);
  let guard = 0;
  while (guard++ < 32 && /sqrt\([^()]*\)/.test(s)) {
    s = s.replace(/sqrt\(([^()]*)\)/g, (_m, body) => {
      bodies.push(body);
      return `\u0002${bodies.length - 1}\u0003`;
    });
  }
  // Still being typed: the unclosed radical extends to the end of the string.
  s = s.replace(/sqrt\(([^()]*)$/, (_m, body) => {
    bodies.push(body);
    return `\u0002${bodies.length - 1}\u0003`;
  });
  s = s.replace(/sqrt\(/g, '√(');
  for (let pass = 0; pass < 32 && /\u0002/.test(s); pass++) {
    s = s.replace(/\u0002(\d+)\u0003/g, (_m, i) => {
      const body = bodies[Number(i)] ?? '';
      return `<span class="cg-sqrt">${CW_RAD_SVG}<span class="cg-rad">${body}</span></span>`;
    });
  }
  return s;
}

/**
 * Formats mathematical input for the monochrome dot-matrix ClassWiz LCD screen
 * with authentic 2-level stacked fractions, radical viniculum, and Casio typography.
 */
function formatClassWizTextbookInputHTML(rawExpr) {
  if (!rawExpr) return '';
  let html = String(rawExpr)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*/g, '×')
    .replace(/\bpi\b/g, 'π')
    .replace(/\bAns\b/g, 'Ans')
    .replace(/sqrt\(([^()]+)\)/g, `<span class="cw-math-rad">${CW_RAD_SVG}<span class="cw-rad-line">$1</span></span>`)
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/\^\((-?\d+)\)/g, '<sup>$1</sup>')
    .replace(/\^([0-9.]+)/g, '<span class="cw-sup-box">$1</span>')
    .replace(/\^/g, '<span class="cw-sup-box"></span>')
    .replace(/\be_const\b/g, 'e')
    .replace(/\bF_const\b/g, 'F')
    .replace(/([a-zA-Z\u0370-\u03FF\u2100-\u214F]+)_([0-9a-zA-Z\u0370-\u03FF\u221E-]+)/g, '$1<sub>$2</sub>');

  // Mixed fraction template: \mixed{w}{n}{d}
  html = html.replace(
    /\\mixed\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g,
    '<span class="cw-res-mixed"><span class="cw-res-whole">$1</span><span class="cw-math-frac"><span class="cw-num">$2</span><span class="cw-bar"></span><span class="cw-den">$3</span></span></span>'
  );

  // Stacked fraction template: \frac{n}{d}
  while (html.includes('\\frac{')) {
    const prev = html;
    html = html.replace(
      /\\frac\{([^{}]*)\}\{([^{}]*)\}/g,
      '<span class="cw-math-frac"><span class="cw-num">$1</span><span class="cw-bar"></span><span class="cw-den">$2</span></span>'
    );
    if (html === prev) break;
  }

  // Natural textbook templates (log base, integral, derivative, sum)
  html = expandTplMacrosToHTML(html);

  // Mixed fraction: 3_1/2 -> 3 + stacked fraction 1/2
  html = html.replace(
    /(\d+)_(\d+)\/(\d+)/g,
    '$1<span class="cw-math-frac"><span class="cw-num">$2</span><span class="cw-bar"></span><span class="cw-den">$3</span></span>'
  );

  // Stacked fraction: A/B (supports numbers & radicals)
  html = html.replace(
    /((?:<span class="cw-math-rad">.*?<\/span>|\d+)+)\s*\/\s*((?:<span class="cw-math-rad">.*?<\/span>|\d+)+)/g,
    '<span class="cw-math-frac"><span class="cw-num">$1</span><span class="cw-bar"></span><span class="cw-den">$2</span></span>'
  );

  return html;
}

/**
 * Formats calculation results for the ClassWiz monochrome LCD screen
 * matching the exact examples on Pages 4, 7, 10, 11, 15, and 16 of the User's Guide.
 */
function formatClassWizResultHTML(item, mixedMode = false, engShift = 0, displayMode = 'Norm1') {
  if (!item) return '';
  if (item.err) {
    return `<span style="font-weight:900;">${item.err}</span>`;
  }
  if (engShift > 0) {
    return toEngineeringNotation(item.val, engShift - 1);
  }
  if (
    typeof displayMode === 'string' &&
    (displayMode.startsWith('Fix') || displayMode.startsWith('Sci') || displayMode === 'Eng')
  ) {
    return formatDisplayNumberHTML(item.val, displayMode);
  }
  if (item.displayMode === 'dec') {
    return formatClassWizNumeric(item.val);
  }

  // Check symbolic surds and rational fractions
  const sym = trySymbolicSurdOrFractionHTML(item.expr, item.val, mixedMode);
  if (sym) {
    let h = sym.html;
    if (mixedMode) {
      const mm = h.match(/^([−-]?\d+)(?=<span class="cg-frac">)/);
      if (mm) {
        h = `<span class="cw-res-mixed"><span class="cw-res-whole">${mm[1]}</span>${h.slice(mm[1].length)}</span>`;
      }
    }
    if (h.includes('class="cg-frac"')) {
      h = h.replace(/class="cg-frac"/g, 'class="cw-res-frac"')
           .replace(/class="cg-num"/g, 'class="cw-num"')
           .replace(/class="cg-den"/g, 'class="cw-den"');
      h = h.replace(/<span class="cw-num">([^<]+)<\/span>/g, '<span class="cw-num">$1</span><span class="cw-bar"></span>');
    }
    h = h.replace(/√(\d+)/g, `<span class="cw-math-rad">${CW_RAD_SVG}<span class="cw-rad-line">$1</span></span>`);
    return h;
  }

  // Fallback to exact rational fraction conversion if possible
  const f = decimalToFractionInfo(item.val, 10000);
  if (f && f.exact && f.den > 1) {
    const sign = item.val < 0 ? '−' : '';
    const absN = Math.abs(f.num);
    if (mixedMode && absN > f.den) {
      const whole = Math.floor(absN / f.den);
      const rem = absN % f.den;
      if (rem > 0) {
        return `<span class="cw-res-mixed"><span class="cw-res-whole">${sign}${whole}</span><span class="cw-res-frac"><span class="cw-num">${rem}</span><span class="cw-bar"></span><span class="cw-den">${f.den}</span></span></span>`;
      }
    }
    return `<span class="cw-res-frac"><span class="cw-num">${sign}${absN}</span><span class="cw-bar"></span><span class="cw-den">${f.den}</span></span>`;
  }

  return formatClassWizNumeric(item.val);
}

function formatClassWizNumeric(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return String(val);
  if (Math.abs(val) < 1e-12) return '0';
  const str = Number(val.toPrecision(10)).toString();
  return str.replace(/-/g, '−');
}

/**
 * Formats a numeric result according to the SET UP Display / Number Format
 * setting (Norm1, Norm2, Fix0..9, Sci1..9, Eng). Sci/Eng render the power of
 * ten with a real superscript so exponents match the calculator LCD.
 */
function formatDisplayNumberHTML(val, disp = 'Norm1') {
  if (typeof val !== 'number' || !Number.isFinite(val)) return String(val);
  const mode = disp || 'Norm1';
  if (mode.startsWith('Fix')) {
    const digits = parseInt(mode.slice(3), 10);
    const d = Number.isFinite(digits) ? Math.min(9, Math.max(0, digits)) : 2;
    return val.toFixed(d).replace(/-/g, '−');
  }
  if (mode.startsWith('Sci')) {
    const digits = parseInt(mode.slice(3), 10);
    const d = Number.isFinite(digits) ? Math.min(9, Math.max(1, digits)) : 3;
    if (val === 0) return '0';
    const raw = val.toExponential(d - 1);
    const m = /^(-?[\d.]+)e([+-]?\d+)$/.exec(raw);
    if (!m) return raw.replace(/-/g, '−');
    const mant = m[1].replace(/-/g, '−');
    const exp = String(Number(m[2])).replace(/-/g, '−');
    return `${mant}×10<sup>${exp}</sup>`;
  }
  if (mode === 'Eng') {
    if (val === 0) return '0';
    const exp = Math.floor(Math.log10(Math.abs(val)));
    const engExp = Math.floor(exp / 3) * 3;
    const mantissa = val / Math.pow(10, engExp);
    const sign = mantissa < 0 ? '−' : '';
    const mant = Number(Math.abs(mantissa).toPrecision(5));
    const expStr = String(engExp).replace(/-/g, '−');
    return `${sign}${mant}×10<sup>${expStr}</sup>`;
  }
  if (mode === 'Norm2') {
    if (val !== 0 && (Math.abs(val) < 1e-9 || Math.abs(val) >= 1e10)) {
      return val.toExponential(4).replace(/-/g, '−');
    }
    return String(Number(val.toPrecision(10))).replace(/-/g, '−');
  }
  // Norm1 (default)
  if (val !== 0 && (Math.abs(val) < 0.01 || Math.abs(val) >= 1e10)) {
    return val.toExponential(4).replace(/-/g, '−');
  }
  return String(Number(val.toPrecision(10))).replace(/-/g, '−');
}

function numberStringToLatex(str) {
  const s = String(str);
  const m = /^(-?[\d.]+)e([+-]?\d+)$/.exec(s);
  if (!m) return s;
  return `${m[1]}\\times 10^{${Number(m[2])}}`;
}

/**
 * LaTeX twin of formatDisplayNumberHTML(): used when stamping a calculation
 * onto the board so the result matches the Number Format shown on the LCD.
 */
function formatDisplayNumberLatex(val, disp = 'Norm1') {
  if (typeof val !== 'number' || !Number.isFinite(val)) return String(val);
  const mode = disp || 'Norm1';
  if (mode.startsWith('Fix')) {
    const digits = parseInt(mode.slice(3), 10);
    const d = Number.isFinite(digits) ? Math.min(9, Math.max(0, digits)) : 2;
    return val.toFixed(d);
  }
  if (mode.startsWith('Sci')) {
    const digits = parseInt(mode.slice(3), 10);
    const d = Number.isFinite(digits) ? Math.min(9, Math.max(1, digits)) : 3;
    if (val === 0) return '0';
    return numberStringToLatex(val.toExponential(d - 1));
  }
  if (mode === 'Eng') {
    if (val === 0) return '0';
    const exp = Math.floor(Math.log10(Math.abs(val)));
    const engExp = Math.floor(exp / 3) * 3;
    const mantissa = val / Math.pow(10, engExp);
    const sign = mantissa < 0 ? '-' : '';
    const mant = Number(Math.abs(mantissa).toPrecision(5));
    return `${sign}${mant}\\times 10^{${engExp}}`;
  }
  if (mode === 'Norm2') {
    if (val !== 0 && (Math.abs(val) < 1e-9 || Math.abs(val) >= 1e10)) {
      return numberStringToLatex(val.toExponential(4));
    }
    return String(Number(val.toPrecision(10)));
  }
  // Norm1 (default)
  if (val !== 0 && (Math.abs(val) < 0.01 || Math.abs(val) >= 1e10)) {
    return numberStringToLatex(val.toExponential(4));
  }
  return String(Number(val.toPrecision(10)));
}

/**
 * Converts a Casio input expression (natural-textbook templates, sqrt(),
 * ^(exp), unicode operators, pi, unbalanced trailing parens, ...) into clean
 * LaTeX for stamping onto the whiteboard.
 */
function casioExprToLatex(rawExpr) {
  let s = String(rawExpr == null ? '' : rawExpr).trim();
  if (!s) return s;

  // Close trailing unbalanced parentheses (e.g. 991EX stores "sin(30").
  const openP = (s.match(/\(/g) || []).length;
  const closeP = (s.match(/\)/g) || []).length;
  if (openP > closeP) s += ')'.repeat(openP - closeP);

  // Natural-textbook template macros
  s = s
    .replace(/\\mixed\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g, '$1\\frac{$2}{$3}')
    .replace(/\\logbase\{([^{}]*)\}\{([^{}]*)\}/g, '\\log_{$1}\\left($2\\right)')
    .replace(/\\int\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g, '\\int_{$1}^{$2} $3\\,dx')
    .replace(/\\deriv\{([^{}]*)\}\{([^{}]*)\}/g, '\\left.\\frac{d}{dx}\\left($2\\right)\\right|_{x=$1}')
    .replace(/\\sum\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g, '\\sum_{$1}^{$2} $3');

  // Radicals and parenthesised exponents (innermost first)
  let prev;
  do {
    prev = s;
    s = s.replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}');
    s = s.replace(/\^\(([^()]*)\)/g, '^{$1}');
  } while (s !== prev);

  // Plain Casio fraction syntax (e.g. seeded "1/4 + 2_3/8")
  s = s
    .replace(/(\d+)_(\d+)\/(\d+)/g, '$1\\frac{$2}{$3}')
    .replace(/(\d+)\/(\d+)/g, '\\frac{$1}{$2}');

  // Upright function names and constants
  const FUNC_TEX = {
    asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan',
    sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh',
    sin: '\\sin', cos: '\\cos', tan: '\\tan', ln: '\\ln', log: '\\log'
  };
  s = s
    .replace(/(?<![A-Za-z\\])log10\(/g, '\\log_{10}(')
    .replace(/(?<![A-Za-z\\])(asin|acos|atan|sinh|cosh|tanh|sin|cos|tan|ln|log)(?=\()/g, (_m, fn) => FUNC_TEX[fn])
    .replace(/(?<![A-Za-z])pi(?![A-Za-z])/g, '\\pi')
    .replace(/°/g, '^{\\circ}');

  // Operators
  s = s
    .replace(/×/g, ' \\times ')
    .replace(/÷/g, ' \\div ')
    .replace(/\*/g, ' \\times ')
    .replace(/−/g, '-');

  return s;
}

// Implicit multiplication (e.g. 2(1+2), 2π) binds tighter than explicit × and ÷
// on Casio calculators, so it is marked during normalization and grouped here.
const IMPLICIT_MUL_MARK = '\u0005';
function resolveImplicitProducts(src) {
  if (!src || !src.includes(IMPLICIT_MUL_MARK)) return src;
  const CALL_NAMES = new Set([
    'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh',
    'asinh', 'acosh', 'atanh', 'sqrt', 'cbrt', 'log', 'log10', 'ln', 'exp',
    'abs', 'gcd', 'lcm', 'mod', 'int', 'intg', 'frac', 'rnd', 'ran', 'RanNum',
    'nPr', 'nCr', '__fact', '__deriv', '__deriv2', '__integrate', '__sum'
  ]);
  const process = (seg) => {
    const tokens = [];
    let i = 0;
    while (i < seg.length) {
      const ch = seg[i];
      if (/\s/.test(ch)) { i += 1; continue; }
      if (ch === '(') {
        let depth = 1;
        let j = i + 1;
        while (j < seg.length && depth > 0) {
          if (seg[j] === '(') depth += 1;
          else if (seg[j] === ')') depth -= 1;
          j += 1;
        }
        const closed = depth === 0;
        const inner = seg.slice(i + 1, closed ? j - 1 : j);
        tokens.push({ type: 'group', text: '(' + process(inner) + (closed ? ')' : '') });
        i = j;
        continue;
      }
      if (ch === IMPLICIT_MUL_MARK) { tokens.push({ type: 'mark', text: '*' }); i += 1; continue; }
      if (/[A-Za-z_$]/.test(ch)) {
        let j = i + 1;
        while (j < seg.length && /[A-Za-z0-9_$]/.test(seg[j])) j += 1;
        const word = seg.slice(i, j);
        if (j < seg.length && seg[j] === '(' && CALL_NAMES.has(word)) {
          let depth = 1;
          let k = j + 1;
          while (k < seg.length && depth > 0) {
            if (seg[k] === '(') depth += 1;
            else if (seg[k] === ')') depth -= 1;
            k += 1;
          }
          const closed = depth === 0;
          const inner = seg.slice(j + 1, closed ? k - 1 : k);
          tokens.push({ type: 'atom', text: word + '(' + process(inner) + (closed ? ')' : '') });
          i = k;
          continue;
        }
        tokens.push({ type: 'atom', text: word });
        i = j;
        continue;
      }
      if (/[0-9.]/.test(ch)) {
        let j = i + 1;
        while (j < seg.length && /[0-9.]/.test(seg[j])) j += 1;
        tokens.push({ type: 'atom', text: seg.slice(i, j) });
        i = j;
        continue;
      }
      tokens.push({ type: 'op', text: ch });
      i += 1;
    }
    let out = '';
    let k = 0;
    while (k < tokens.length) {
      const tok = tokens[k];
      if (tok.type !== 'mark' && k + 1 < tokens.length && tokens[k + 1].type === 'mark') {
        const parts = [tok.text];
        let m = k + 1;
        while (m + 1 < tokens.length && tokens[m].type === 'mark') {
          parts.push(tokens[m + 1].text);
          m += 2;
        }
        out += `(${parts.join('*')})`;
        k = m;
      } else if (tok.type === 'mark') {
        out += '*';
        k += 1;
      } else {
        out += tok.text;
        k += 1;
      }
    }
    return out;
  };
  return process(src);
}

function factorial(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num < 0 || Math.abs(num - Math.round(num)) > 1e-9) return NaN;
  const k = Math.round(num);
  if (k > 170) return Infinity;
  let r = 1;
  for (let i = 2; i <= k; i += 1) r *= i;
  return r;
}

function nPr(n, r) {
  return factorial(n) / factorial(n - r);
}

function nCr(n, r) {
  return factorial(n) / (factorial(r) * factorial(n - r));
}

function integrateDefinite(fn, a, b) {
  const lo = Number(a), hi = Number(b);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return NaN;
  const panels = 40;
  const step = (hi - lo) / panels;
  const nodes = [-0.9061798459, -0.5384693101, 0, 0.5384693101, 0.9061798459];
  const weights = [0.236926885, 0.4786286705, 0.5688888889, 0.4786286705, 0.236926885];
  let total = 0;
  for (let p = 0; p < panels; p += 1) {
    const x0 = lo + p * step;
    const mid = x0 + step * 0.5;
    const half = step * 0.5;
    let sub = 0;
    for (let i = 0; i < 5; i += 1) sub += weights[i] * fn(mid + half * nodes[i]);
    total += half * sub;
  }
  return total;
}

function derivativeAt(fn, x0) {
  const x = Number(x0), h = 1e-5;
  return (fn(x + h) - fn(x - h)) / (2 * h);
}

function secondDerivativeAt(fn, x0) {
  const x = Number(x0), h = 1e-4;
  return (fn(x + h) - 2 * fn(x) + fn(x - h)) / (h * h);
}

/**
 * Complete Matrix & Vector Linear Algebra Engine for Casio fx-CG50 Run-Matrix & Equation Modes
 */
function cloneMat(M) {
  return M.map((row) => [...row]);
}

function createIdentityMatrix(n) {
  const size = Math.max(1, Math.min(6, Math.round(n)));
  return Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (__, c) => (r === c ? 1 : 0))
  );
}

function transposeMatrix(M) {
  const rows = M.length;
  const cols = M[0]?.length || 0;
  return Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (__, r) => M[r][c])
  );
}

function addMatrices(A, B, sign = 1) {
  if (A.length !== B.length || A[0].length !== B[0].length) {
    throw new Error('Dimension ERROR');
  }
  return A.map((row, r) => row.map((val, c) => val + sign * B[r][c]));
}

function multiplyMatrices(A, B) {
  if (typeof A === 'number') {
    return B.map((row) => row.map((v) => A * v));
  }
  if (typeof B === 'number') {
    return A.map((row) => row.map((v) => v * B));
  }
  const rA = A.length, cA = A[0].length;
  const rB = B.length, cB = B[0].length;
  if (cA !== rB) throw new Error('Dimension ERROR');
  const out = Array.from({ length: rA }, () => new Array(cB).fill(0));
  for (let i = 0; i < rA; i += 1) {
    for (let k = 0; k < cA; k += 1) {
      for (let j = 0; j < cB; j += 1) {
        out[i][j] += A[i][k] * B[k][j];
      }
    }
  }
  return out;
}

function determinantMatrix(M) {
  const n = M.length;
  if (n === 0 || n !== M[0].length) throw new Error('Dimension ERROR');
  const A = cloneMat(M);
  let det = 1;
  for (let i = 0; i < n; i += 1) {
    let pivot = i;
    for (let r = i + 1; r < n; r += 1) {
      if (Math.abs(A[r][i]) > Math.abs(A[pivot][i])) pivot = r;
    }
    if (Math.abs(A[pivot][i]) < 1e-12) return 0;
    if (pivot !== i) {
      [A[i], A[pivot]] = [A[pivot], A[i]];
      det = -det;
    }
    det *= A[i][i];
    for (let r = i + 1; r < n; r += 1) {
      const factor = A[r][i] / A[i][i];
      for (let c = i + 1; c < n; c += 1) {
        A[r][c] -= factor * A[i][c];
      }
    }
  }
  return Math.abs(det) < 1e-12 ? 0 : Number(det.toPrecision(10));
}

function rrefMatrix(M, reduced = true) {
  const A = cloneMat(M);
  const rows = A.length;
  const cols = A[0]?.length || 0;
  let lead = 0;
  for (let r = 0; r < rows; r += 1) {
    if (cols <= lead) break;
    let i = r;
    while (Math.abs(A[i][lead]) < 1e-11) {
      i += 1;
      if (rows === i) {
        i = r;
        lead += 1;
        if (cols === lead) return A;
      }
    }
    [A[i], A[r]] = [A[r], A[i]];
    const lv = A[r][lead];
    if (Math.abs(lv) > 1e-12) {
      for (let j = 0; j < cols; j += 1) A[r][j] /= lv;
    }
    for (let k = 0; k < rows; k += 1) {
      if (k !== r && (reduced || k > r)) {
        const factor = A[k][lead];
        for (let j = 0; j < cols; j += 1) {
          A[k][j] -= factor * A[r][j];
        }
      }
    }
    lead += 1;
  }
  return A.map((row) =>
    row.map((v) => (Math.abs(v) < 1e-12 ? 0 : Number(v.toPrecision(8))))
  );
}

function invertMatrix(M) {
  const n = M.length;
  if (n !== M[0].length) throw new Error('Dimension ERROR');
  const det = determinantMatrix(M);
  if (Math.abs(det) < 1e-11) throw new Error('Singular Matrix');
  const aug = M.map((row, r) => [
    ...row,
    ...Array.from({ length: n }, (_, c) => (r === c ? 1 : 0))
  ]);
  const rrefAug = rrefMatrix(aug, true);
  return rrefAug.map((row) => row.slice(n, 2 * n));
}

function formatMatrixToCasioHTML(M) {
  if (!Array.isArray(M) || !Array.isArray(M[0])) return String(M);
  const rowsHtml = M.map(
    (row) =>
      `<tr>${row
        .map((v) => {
          const clean = Math.abs(v) < 1e-11 ? 0 : Number(Number(v).toPrecision(6));
          return `<td style="padding:1px 5px;text-align:right;">${clean}</td>`;
        })
        .join('')}</tr>`
  ).join('');
  return `
    <div style="display:inline-flex;align-items:stretch;margin:2px 0;font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:800;">
      <div style="border-left:2px solid #0f172a;border-top:2px solid #0f172a;border-bottom:2px solid #0f172a;width:4px;"></div>
      <table style="border-collapse:collapse;"><tbody>${rowsHtml}</tbody></table>
      <div style="border-right:2px solid #0f172a;border-top:2px solid #0f172a;border-bottom:2px solid #0f172a;width:4px;"></div>
    </div>
  `;
}

/**
 * Solves an n × n Simultaneous Linear System (A · x = b) for n = 2..6
 * Returns { status: 'unique' | 'infinite' | 'none', solutions: number[] }
 */
function solveSimultaneousLinearSystem(augMatrix, n) {
  const R = rrefMatrix(augMatrix, true);
  for (let r = 0; r < n; r += 1) {
    let allZeroCoeffs = true;
    for (let c = 0; c < n; c += 1) {
      if (Math.abs(R[r][c]) > 1e-8) {
        allZeroCoeffs = false;
        break;
      }
    }
    if (allZeroCoeffs) {
      if (Math.abs(R[r][n]) > 1e-8) {
        return { status: 'none', solutions: [] };
      }
      return { status: 'infinite', solutions: [] };
    }
  }
  const solutions = R.slice(0, n).map((row) =>
    Math.abs(row[n]) < 1e-11 ? 0 : Number(row[n].toPrecision(9))
  );
  return { status: 'unique', solutions };
}

/**
 * Durand-Kerner General Complex Polynomial Root Finder for Degrees 2, 3, and 4
 */
function solvePolynomialRoots(coeffs) {
  const deg = coeffs.length - 1;
  const a0 = coeffs[0];
  if (Math.abs(a0) < 1e-12) return [{ re: NaN, im: 0, str: 'Lead Coeff a=0' }];

  if (deg === 2) {
    const [a, b, c] = coeffs;
    const disc = b * b - 4 * a * c;
    if (disc >= -1e-12) {
      const s = Math.sqrt(Math.max(0, disc));
      const x1 = (-b + s) / (2 * a);
      const x2 = (-b - s) / (2 * a);
      return [
        { re: x1, im: 0, str: String(Number(x1.toPrecision(8))) },
        { re: x2, im: 0, str: String(Number(x2.toPrecision(8))) }
      ];
    }
    const re = -b / (2 * a);
    const im = Math.sqrt(-disc) / (2 * a);
    return [
      { re, im, str: `${Number(re.toFixed(4))} + ${Number(im.toFixed(4))}i` },
      { re, im: -im, str: `${Number(re.toFixed(4))} − ${Number(im.toFixed(4))}i` }
    ];
  }

  // Normalize monic polynomial for Durand-Kerner
  const norm = coeffs.map((c) => c / a0);
  const roots = Array.from({ length: deg }, (_, k) => {
    const angle = (2 * Math.PI * k) / deg + 0.37;
    return { re: 0.85 * Math.cos(angle), im: 0.85 * Math.sin(angle) };
  });

  const evalMonic = (z) => {
    let re = 1, im = 0;
    for (let i = 1; i <= deg; i += 1) {
      const nRe = re * z.re - im * z.im + norm[i];
      const nIm = re * z.im + im * z.re;
      re = nRe;
      im = nIm;
    }
    return { re, im };
  };

  for (let iter = 0; iter < 90; iter += 1) {
    for (let i = 0; i < deg; i += 1) {
      const pVal = evalMonic(roots[i]);
      let denRe = 1, denIm = 0;
      for (let j = 0; j < deg; j += 1) {
        if (i === j) continue;
        const dRe = roots[i].re - roots[j].re;
        const dIm = roots[i].im - roots[j].im;
        const tRe = denRe * dRe - denIm * dIm;
        const tIm = denRe * dIm + denIm * dRe;
        denRe = tRe;
        denIm = tIm;
      }
      const magSq = denRe * denRe + denIm * denIm || 1e-14;
      const qRe = (pVal.re * denRe + pVal.im * denIm) / magSq;
      const qIm = (pVal.im * denRe - pVal.re * denIm) / magSq;
      roots[i].re -= qRe;
      roots[i].im -= qIm;
    }
  }

  roots.sort((a, b) => b.re - a.re);
  return roots.map((r) => {
    const cleanRe = Math.abs(r.re) < 1e-7 ? 0 : Number(r.re.toFixed(5));
    const cleanIm = Math.abs(r.im) < 1e-5 ? 0 : Number(r.im.toFixed(5));
    if (cleanIm === 0) {
      return { re: cleanRe, im: 0, str: String(cleanRe) };
    }
    const sign = cleanIm >= 0 ? '+' : '−';
    return {
      re: cleanRe,
      im: cleanIm,
      str: `${cleanRe} ${sign} ${Math.abs(cleanIm)}i`
    };
  });
}

/**
 * Section 3 (Task 37): Statistical 1-Var / 2-Var / Regression & Spreadsheet Formula Engine
 */
function computeOneVarStats(arr) {
  const clean = arr.filter((v) => typeof v === 'number' && Number.isFinite(v));
  const n = clean.length;
  if (n === 0) return null;
  const sorted = [...clean].sort((a, b) => a - b);
  const sum = clean.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const sumSq = clean.reduce((a, b) => a + b * b, 0);
  const varPop = clean.reduce((a, v) => a + (v - mean) ** 2, 0) / n;
  const stdPop = Math.sqrt(varPop);
  const stdSamp = n > 1 ? Math.sqrt((varPop * n) / (n - 1)) : 0;

  const medianOfSlice = (sl) => {
    const m = sl.length;
    if (m === 0) return 0;
    const mid = Math.floor(m / 2);
    return m % 2 === 1 ? sl[mid] : 0.5 * (sl[mid - 1] + sl[mid]);
  };

  const med = medianOfSlice(sorted);
  const half = Math.floor(n / 2);
  const lowerHalf = sorted.slice(0, half);
  const upperHalf = n % 2 === 1 ? sorted.slice(half + 1) : sorted.slice(half);
  const q1 = n === 1 ? sorted[0] : medianOfSlice(lowerHalf);
  const q3 = n === 1 ? sorted[0] : medianOfSlice(upperHalf);

  // Mode
  const counts = new Map();
  let maxCount = 0;
  let modeVal = sorted[0];
  sorted.forEach((v) => {
    const c = (counts.get(v) || 0) + 1;
    counts.set(v, c);
    if (c > maxCount) {
      maxCount = c;
      modeVal = v;
    }
  });

  return {
    n,
    mean,
    sum,
    sumSq,
    stdPop,
    stdSamp,
    minX: sorted[0],
    q1,
    med,
    q3,
    maxX: sorted[n - 1],
    modeVal
  };
}

function computeRegressionModel(xsRaw, ysRaw, modelType = 'linear') {
  const pairs = [];
  const len = Math.min(xsRaw.length, ysRaw.length);
  for (let i = 0; i < len; i += 1) {
    const x = xsRaw[i], y = ysRaw[i];
    if (Number.isFinite(x) && Number.isFinite(y)) pairs.push([x, y]);
  }
  const n = pairs.length;
  if (n < 2) return null;

  const linFit = (tx, ty) => {
    const m = tx.length;
    const mx = tx.reduce((a, b) => a + b, 0) / m;
    const my = ty.reduce((a, b) => a + b, 0) / m;
    let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < m; i += 1) {
      num += (tx[i] - mx) * (ty[i] - my);
      dx += (tx[i] - mx) ** 2;
      dy += (ty[i] - my) ** 2;
    }
    const slope = dx ? num / dx : 0;
    const intercept = my - slope * mx;
    const r = dx && dy ? num / Math.sqrt(dx * dy) : 1;
    return { slope, intercept, r, r2: r * r };
  };

  if (modelType === 'linear') {
    const fit = linFit(
      pairs.map((p) => p[0]),
      pairs.map((p) => p[1])
    );
    return {
      title: 'LinearReg(ax+b)',
      formula: 'y = ax + b',
      params: [
        ['a', fit.slope],
        ['b', fit.intercept],
        ['r', fit.r],
        ['r²', fit.r2]
      ],
      evalFn: (x) => fit.slope * x + fit.intercept
    };
  }

  if (modelType === 'ln') {
    const valid = pairs.filter((p) => p[0] > 0);
    if (valid.length < 2) return null;
    const fit = linFit(
      valid.map((p) => Math.log(p[0])),
      valid.map((p) => p[1])
    );
    return {
      title: 'LogReg(a+b·lnx)',
      formula: 'y = a + b·ln(x)',
      params: [
        ['a', fit.intercept],
        ['b', fit.slope],
        ['r', fit.r],
        ['r²', fit.r2]
      ],
      evalFn: (x) => (x > 0 ? fit.intercept + fit.slope * Math.log(x) : NaN)
    };
  }

  if (modelType === 'exp') {
    const valid = pairs.filter((p) => p[1] > 0);
    if (valid.length < 2) return null;
    const fit = linFit(
      valid.map((p) => p[0]),
      valid.map((p) => Math.log(p[1]))
    );
    const a = Math.exp(fit.intercept);
    const b = fit.slope;
    return {
      title: 'ExpReg(a·e^bx)',
      formula: 'y = a·e^(bx)',
      params: [
        ['a', a],
        ['b', b],
        ['r', fit.r],
        ['r²', fit.r2]
      ],
      evalFn: (x) => a * Math.exp(b * x)
    };
  }

  if (modelType === 'pwr') {
    const valid = pairs.filter((p) => p[0] > 0 && p[1] > 0);
    if (valid.length < 2) return null;
    const fit = linFit(
      valid.map((p) => Math.log(p[0])),
      valid.map((p) => Math.log(p[1]))
    );
    const a = Math.exp(fit.intercept);
    const b = fit.slope;
    return {
      title: 'PowerReg(a·x^b)',
      formula: 'y = a·x^b',
      params: [
        ['a', a],
        ['b', b],
        ['r', fit.r],
        ['r²', fit.r2]
      ],
      evalFn: (x) => (x > 0 ? a * Math.pow(x, b) : NaN)
    };
  }

  // Quadratic Regression: y = ax² + bx + c via 3×3 Normal Equations
  let s1 = n, sx = 0, sx2 = 0, sx3 = 0, sx4 = 0, sy = 0, sxy = 0, sx2y = 0;
  pairs.forEach(([x, y]) => {
    const x2 = x * x;
    sx += x;
    sx2 += x2;
    sx3 += x2 * x;
    sx4 += x2 * x2;
    sy += y;
    sxy += x * y;
    sx2y += x2 * y;
  });
  const aug = [
    [sx4, sx3, sx2, sx2y],
    [sx3, sx2, sx, sxy],
    [sx2, sx, s1, sy]
  ];
  const sol = solveSimultaneousLinearSystem(aug, 3);
  const [a, b, c] = sol.status === 'unique' ? sol.solutions : [0, 0, 0];
  const my = sy / n;
  let ssTot = 0, ssRes = 0;
  pairs.forEach(([x, y]) => {
    const yHat = a * x * x + b * x + c;
    ssTot += (y - my) ** 2;
    ssRes += (y - yHat) ** 2;
  });
  const r2 = ssTot ? Math.max(0, 1 - ssRes / ssTot) : 1;
  return {
    title: 'QuadReg(ax²+bx+c)',
    formula: 'y = ax² + bx + c',
    params: [
      ['a', a],
      ['b', b],
      ['c', c],
      ['R²', r2]
    ],
    evalFn: (x) => a * x * x + b * x + c
  };
}

/**
 * Section 4 (Task 38): Financial TVM Solver (Solves for n, I%, PV, PMT, or FV),
 * Cash Flow (NPV, IRR, PBP), and Loan Amortization Schedule Engine
 */
function evalTVMFunction(n, iRate, PV, PMT, FV, PY = 12, CY = 12) {
  const r =
    PY === CY
      ? iRate / 100 / PY
      : Math.pow(1 + iRate / 100 / CY, CY / PY) - 1;
  if (Math.abs(r) < 1e-12) {
    return PV + PMT * n + FV;
  }
  const factor = Math.pow(1 + r, n);
  return PV * factor + PMT * ((factor - 1) / r) + FV;
}

function solveTVMVariable(targetKey, cfg) {
  const { n, I, PV, PMT, FV } = cfg;
  const PY = cfg.PY || 12;
  const CY = cfg.CY || 12;
  const r =
    PY === CY ? I / 100 / PY : Math.pow(1 + I / 100 / CY, CY / PY) - 1;

  if (targetKey === 'FV') {
    if (Math.abs(r) < 1e-12) return -(PV + PMT * n);
    const f = Math.pow(1 + r, n);
    return -(PV * f + PMT * ((f - 1) / r));
  }
  if (targetKey === 'PV') {
    if (Math.abs(r) < 1e-12) return -(PMT * n + FV);
    const f = Math.pow(1 + r, n);
    return -(PMT * ((f - 1) / r) + FV) / f;
  }
  if (targetKey === 'PMT') {
    if (Math.abs(r) < 1e-12) return -(PV + FV) / (n || 1);
    const f = Math.pow(1 + r, n);
    return -(PV * f + FV) * (r / (f - 1 || 1e-12));
  }
  if (targetKey === 'n') {
    if (Math.abs(r) < 1e-12) {
      return PMT !== 0 ? -(PV + FV) / PMT : 0;
    }
    const num = PMT - FV * r;
    const den = PMT + PV * r;
    if (num / den <= 0) return NaN;
    return Math.log(num / den) / Math.log(1 + r);
  }
  if (targetKey === 'I') {
    // Newton-Raphson solver for Annual Interest Rate I%
    let guess = I && Math.abs(I) > 0.01 ? I : 5.0;
    for (let iter = 0; iter < 80; iter += 1) {
      const fVal = evalTVMFunction(n, guess, PV, PMT, FV, PY, CY);
      if (Math.abs(fVal) < 1e-9) break;
      const h = 1e-4;
      const df =
        (evalTVMFunction(n, guess + h, PV, PMT, FV, PY, CY) -
          evalTVMFunction(n, guess - h, PV, PMT, FV, PY, CY)) /
        (2 * h);
      if (Math.abs(df) < 1e-12) break;
      guess -= fVal / df;
    }
    return guess;
  }
  return 0;
}

function computeAmortizationSchedule(cfg) {
  const { I, PV, PMT, PM1 = 1, PM2 = 12, PY = 12 } = cfg;
  const r = I / 100 / (PY || 12);
  let bal = Math.abs(PV);
  const pmtAbs = Math.abs(PMT) || Math.abs(solveTVMVariable('PMT', { ...cfg, FV: 0 }));

  let intPM1 = 0, prnPM1 = 0, sumInt = 0, sumPrn = 0, balAtPM2 = bal;
  const maxStep = Math.max(1, Math.min(600, Math.round(PM2)));

  for (let p = 1; p <= maxStep; p += 1) {
    const intPart = bal * r;
    const prnPart = pmtAbs - intPart;
    bal = Math.max(0, bal - prnPart);
    if (p === Math.round(PM1)) {
      intPM1 = intPart;
      prnPM1 = prnPart;
    }
    if (p >= Math.round(PM1) && p <= Math.round(PM2)) {
      sumInt += intPart;
      sumPrn += prnPart;
    }
    if (p === Math.round(PM2)) {
      balAtPM2 = bal;
    }
  }
  return {
    BAL: balAtPM2,
    INT: intPM1,
    PRN: prnPM1,
    sumINT: sumInt,
    sumPRN: sumPrn
  };
}

function computeCashFlowMetrics(ratePct, flows) {
  const r = ratePct / 100;
  let npv = 0;
  flows.forEach((cf, t) => {
    npv += cf / Math.pow(1 + r, t);
  });

  // IRR via Newton-Raphson
  let irr = 0.1;
  for (let iter = 0; iter < 80; iter += 1) {
    let f = 0, df = 0;
    flows.forEach((cf, t) => {
      const denom = Math.pow(1 + irr, t);
      f += cf / denom;
      if (t > 0) df -= (t * cf) / Math.pow(1 + irr, t + 1);
    });
    if (Math.abs(f) < 1e-8 || Math.abs(df) < 1e-12) break;
    irr -= f / df;
  }

  // Payback Period
  let cum = flows[0] || 0;
  let pbp = 0;
  if (cum < 0) {
    for (let t = 1; t < flows.length; t += 1) {
      const prev = cum;
      cum += flows[t];
      if (cum >= 0) {
        pbp = t - 1 + Math.abs(prev) / (flows[t] || 1);
        break;
      }
    }
  }
  return { npv, irrPct: irr * 100, pbp };
}

/**
 * Section 5 (Task 39): Complex Number (a+bi) Evaluator & 32-Bit Base-N Bitwise Logic Engine
 */
function evaluateComplexExpression(rawStr, angleUnit = 'Deg') {
  const s = String(rawStr || '').trim().replace(/\s+/g, '');
  if (!s) return '0';

  const toDeg = (rad) => (angleUnit === 'Deg' ? (rad * 180) / Math.PI : rad);
  const fmtC = (re, im) => {
    const r = Math.abs(re) < 1e-10 ? 0 : Number(re.toFixed(4));
    const i = Math.abs(im) < 1e-10 ? 0 : Number(im.toFixed(4));
    if (i === 0) return String(r);
    if (r === 0) return i === 1 ? 'i' : i === -1 ? '−i' : `${i}i`;
    return `${r} ${i >= 0 ? '+' : '−'} ${Math.abs(i) === 1 ? '' : Math.abs(i)}i`;
  };

  const parseSingleComplex = (token) => {
    const clean = token.replace(/^\(\vert{}\)$/g, '').replace(/−/g, '-');
    if (clean === 'i' || clean === '+i') return { re: 0, im: 1 };
    if (clean === '-i') return { re: 0, im: -1 };
    const m = /^([+-]?\d*\.?\d+)([+-]\d*\.?\d*)i$/i.exec(clean);
    if (m) {
      const re = parseFloat(m[1]) || 0;
      const rawIm = m[2];
      const im =
        rawIm === '+' ? 1 : rawIm === '-' ? -1 : parseFloat(rawIm) || 0;
      return { re, im };
    }
    if (clean.endsWith('i')) {
      const coeff = clean.slice(0, -1);
      return {
        re: 0,
        im: coeff === '' || coeff === '+' ? 1 : coeff === '-' ? -1 : parseFloat(coeff) || 0
      };
    }
    return { re: parseFloat(clean) || 0, im: 0 };
  };

  let m;
  if ((m = /^(abs|arg|conj|pol)\(([^()]+)\)$/i.exec(s))) {
    const fn = m[1].toLowerCase();
    const z = parseSingleComplex(m[2]);
    const mag = Math.hypot(z.re, z.im);
    const ang = toDeg(Math.atan2(z.im, z.re));
    if (fn === 'abs') return String(Number(mag.toFixed(5)));
    if (fn === 'arg') return `${Number(ang.toFixed(3))}${angleUnit === 'Deg' ? '°' : ' rad'}`;
    if (fn === 'conj') return fmtC(z.re, -z.im);
    if (fn === 'pol') return `${Number(mag.toFixed(4))} ∠ ${Number(ang.toFixed(2))}${angleUnit === 'Deg' ? '°' : ''}`;
  }

  if ((m = /^\(([^()]+)\)([+\-*/])\(([^()]+)\)$/.exec(s))) {
    const z1 = parseSingleComplex(m[1]);
    const op = m[2];
    const z2 = parseSingleComplex(m[3]);
    if (op === '+') return fmtC(z1.re + z2.re, z1.im + z2.im);
    if (op === '-') return fmtC(z1.re - z2.re, z1.im - z2.im);
    if (op === '*') {
      return fmtC(z1.re * z2.re - z1.im * z2.im, z1.re * z2.im + z1.im * z2.re);
    }
    if (op === '/') {
      const den = z2.re * z2.re + z2.im * z2.im || 1e-12;
      return fmtC(
        (z1.re * z2.re + z1.im * z2.im) / den,
        (z1.im * z2.re - z1.re * z2.im) / den
      );
    }
  }

  const single = parseSingleComplex(s);
  return fmtC(single.re, single.im);
}

function evaluateBaseNExpression(rawExpr, activeBase = 10) {
  const clean = String(rawExpr || '').trim();
  if (!clean) return 0;

  // Replace bitwise keywords with JS bitwise operators
  let jsExpr = clean
    .replace(/\bxnor\b/gi, ' ^ ~')
    .replace(/\bxor\b/gi, ' ^ ')
    .replace(/\band\b/gi, ' & ')
    .replace(/\bor\b/gi, ' | ')
    .replace(/\bNot\(/gi, '(~')
    .replace(/\bNeg\(/gi, '(-');

  // Convert integer tokens in `activeBase` into base-10 literals
  jsExpr = jsExpr.replace(/\b([0-9A-F]+)\b/gi, (match) => {
    const parsed = parseInt(match, activeBase);
    return Number.isFinite(parsed) ? String(parsed) : '0';
  });

  try {
    // eslint-disable-next-line no-new-func
    const res = new Function(`"use strict"; return (${jsExpr}) | 0;`)();
    return Number.isFinite(res) ? res | 0 : 0;
  } catch (_) {
    return parseInt(clean, activeBase) | 0;
  }
}

function injectCalculatorStyles() {
  document.getElementById('omniboard-fx991ex-styles')?.remove();
  const style = document.createElement('style');
  style.id = 'omniboard-fx991ex-styles';
  style.textContent = `
    .omni-calc-window {
      position: fixed;
      z-index: 880;
      left: 96px;
      top: 52px;
      width: 480px;
      height: 820px;
      min-width: 360px;
      min-height: 560px;
      background: linear-gradient(175deg, #262930 0%, #191b20 60%, #121418 100%);
      border: 2.5px solid #475569;
      border-radius: 26px;
      box-shadow: 0 28px 64px rgba(0, 0, 0, 0.8), inset 0 1px 1px rgba(255, 255, 255, 0.16);
      display: flex;
      flex-direction: column;
      padding: 10px 14px 14px;
      gap: 5px;
      box-sizing: border-box;
      container-type: inline-size;
      user-select: none;
      font-family: Inter, system-ui, sans-serif;
      overflow: hidden;
    }

    .omni-calc-window.hidden {
      display: none !important;
    }

    /* 8-Way Shape Resize Handles */
    .omni-calc-resize-handle { position: absolute; z-index: 25; }
    .omni-calc-resize-handle.n  { top: -5px; left: 18px; right: 18px; height: 9px; cursor: ns-resize; }
    .omni-calc-resize-handle.s  { bottom: -5px; left: 18px; right: 18px; height: 9px; cursor: ns-resize; }
    .omni-calc-resize-handle.e  { top: 18px; bottom: 18px; right: -5px; width: 9px; cursor: ew-resize; }
    .omni-calc-resize-handle.w  { top: 18px; bottom: 18px; left: -5px; width: 9px; cursor: ew-resize; }
    .omni-calc-resize-handle.nw { top: -6px; left: -6px; width: 12px; height: 12px; cursor: nwse-resize; background: #38bdf8; border: 1.5px solid #fff; border-radius: 3px; }
    .omni-calc-resize-handle.ne { top: -6px; right: -6px; width: 12px; height: 12px; cursor: nesw-resize; background: #38bdf8; border: 1.5px solid #fff; border-radius: 3px; }
    .omni-calc-resize-handle.sw { bottom: -6px; left: -6px; width: 12px; height: 12px; cursor: nesw-resize; background: #38bdf8; border: 1.5px solid #fff; border-radius: 3px; }
    .omni-calc-resize-handle.se { bottom: -6px; right: -6px; width: 12px; height: 12px; cursor: nwse-resize; background: #38bdf8; border: 1.5px solid #fff; border-radius: 3px; }

    /* Top Bezel Header */
    .cg-bezel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: grab;
      padding: 0 2px;
      flex-shrink: 0;
    }
    .cg-bezel-header:active { cursor: grabbing; }

    /* Compact header at phone widths so close/model pills never overflow the window. */
    @container (max-width: 430px) {
      .cg-bezel-header { gap: 2px; }
      .cg-bezel-header > div { min-width: 0; gap: 2px !important; }
      .cg-brand-title { font-size: 10px; letter-spacing: 0.03em; }
      .cg-brand-sub { font-size: 9px; margin-left: 2px; letter-spacing: 0.04em; }
      .cw-model-switcher { margin-left: 0; padding: 1px; gap: 1px; }
      .cw-model-pill { font-size: 8px; padding: 1px 4px; }
      .cg-bezel-header .cw-solar-cell { display: none; }
      .cg-bezel-header .omni-3d-btn { font-size: 8.5px; padding: 2px 4px; }
      .cg-bezel-header [data-top-act="stamp"] span { display: none; }
    }

    .cg-brand-title {
      font-size: 13px;
      font-weight: 900;
      color: #f8fafc;
      letter-spacing: 0.08em;
    }
    .cg-brand-sub {
      font-size: 9.5px;
      font-weight: 800;
      color: #38bdf8;
      letter-spacing: 0.16em;
      margin-left: 6px;
    }

    /* High-Resolution Color PRIZM LCD Bezel & Screen */
    .cg-lcd-bezel {
      flex: 0 0 34%;
      min-height: 210px;
      background: #0b0d11;
      border: 2px solid #334155;
      border-radius: 12px;
      padding: 5px;
      box-shadow: inset 0 3px 8px rgba(0,0,0,0.9);
      display: flex;
      flex-direction: column;
    }

    .cg-lcd-screen {
      flex: 1;
      background: #e6ebe8;
      color: #0f172a;
      border-radius: 6px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      overflow: hidden;
      font-family: "JetBrains Mono", "Courier New", monospace;
    }

    /* Authentic Casio Top Status Bar: Battery + Boxed [Math] [Rad] [Norm1] [d/c] [Real] */
    .cg-statusbar {
      height: 19px;
      background: #d5ddd8;
      border-bottom: 1px solid #94a3b8;
      padding: 0 5px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: clamp(11px, 3.35cqw, 18px);
      font-weight: 800;
      color: #0f172a;
      flex-shrink: 0;
    }

    .cg-status-left {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }

    .cg-bat-icon {
      display: inline-block;
      width: 9px;
      height: 12px;
      border: 1.5px solid #0f172a;
      background: linear-gradient(180deg, #0f172a 0%, #0f172a 75%, transparent 75%);
      margin-right: 3px;
    }

    .cg-stat-box {
      border: 1px solid #1e293b;
      background: #eef2f0;
      padding: 0 3px;
      line-height: 1.15;
      font-size: clamp(10px, 3cqw, 15px);
      font-weight: 800;
    }
    .cg-stat-box.active-shift { background: #eab308; color: #000; }
    .cg-stat-box.active-alpha { background: #e11d48; color: #fff; }

    /* Main LCD Viewport Area (Between Top Status Bar & Bottom F1–F6 Soft-Key Tabs) */
    .cg-lcd-body {
      flex: 1;
      position: relative;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      padding: 3px 10px 3px 6px;
    }

    /* Right-Edge Thin Blue Scroll Indicator Bar (Matches Image 4 & 5!) */
    .cg-right-scroll-track {
      position: absolute;
      right: 3px;
      top: 4px;
      bottom: 4px;
      width: 3px;
      background: #1d4ed8;
      border-radius: 1px;
    }

    /* Run-Matrix Multi-Line History & Active Input Cursor */
    .cg-runmat-lines {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      gap: 2px;
      overflow-y: auto;
      scrollbar-width: none;
    }
    .cg-runmat-lines::-webkit-scrollbar { display: none; }

    .cg-hist-entry {
      display: flex;
      flex-direction: column;
      border-bottom: 1px dotted rgba(15, 23, 42, 0.12);
      padding-bottom: 1px;
    }

    .cg-hist-expr {
      font-family: "STIX Two Text", "Cambria Math", "JetBrains Mono", serif;
      font-size: clamp(21px, 7.3cqw, 42px);
      font-weight: 700;
      color: #0f172a;
      text-align: left;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      min-width: 0;
      max-width: 100%;
      overflow-wrap: anywhere;
      word-break: break-all;
    }

    .cg-hist-res {
      font-family: "JetBrains Mono", "STIX Two Text", monospace;
      font-size: clamp(23px, 8.5cqw, 50px);
      font-weight: 800;
      color: #0f172a;
      text-align: right;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      cursor: pointer;
      user-select: none;
      transition: background-color 0.15s ease, color 0.15s ease;
      border-radius: 3px;
      padding: 1px 4px;
    }

    .cg-hist-res:hover {
      background: rgba(30, 58, 138, 0.08);
      color: #1e3a8a;
    }

    .cg-active-input-line {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      min-height: 24px;
      min-width: 0;
      max-width: 100%;
      font-family: "STIX Two Text", "JetBrains Mono", serif;
      font-size: clamp(21px, 7.6cqw, 44px);
      font-weight: 700;
      color: #0f172a;
      cursor: text;
      overflow-wrap: anywhere;
      word-break: break-all;
    }
    .cg-active-input-line > span:first-child {
      min-width: 0;
      max-width: 100%;
      overflow-wrap: anywhere;
      word-break: break-all;
    }

    .cg-cursor-box {
      display: inline-block;
      width: 0.62em;
      height: 1.02em;
      border: 1.5px solid #334155;
      background: rgba(56, 189, 248, 0.18);
      margin-left: 2px;
      vertical-align: middle;
      animation: cgBlink 1s steps(2, start) infinite;
    }
    @keyframes cgBlink {
      to { background: rgba(15, 23, 42, 0.65); }
    }

    /* Stacked 2D Fraction & Radical inside Casio LCD */
    .cg-frac {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      vertical-align: middle;
      margin: 0 2px;
      line-height: 1;
      font-size: 0.88em;
    }
    .cg-frac .cg-num {
      border-bottom: 1.5px solid #0f172a;
      padding: 0 2px 1px;
      min-height: 13px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .cg-frac .cg-den {
      padding: 1px 2px 0;
      min-height: 13px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .cg-frac-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 12px;
      height: 13px;
      border: 1px dotted #0f172a;
      background: rgba(15, 23, 42, 0.05);
      margin: 0 1px;
      vertical-align: middle;
      box-sizing: border-box;
      cursor: pointer;
    }
    .cg-frac-box.active {
      border: 1.5px solid #0284c7;
      background: rgba(2, 132, 199, 0.15);
    }
    .cg-frac-box .cg-cursor-box {
      height: 9px;
      width: 2px;
      margin: 0;
    }
    .cg-rad-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 12px;
      min-height: 16px;
      padding: 0 2px;
      border: 1px dotted #0f172a;
      background: rgba(15, 23, 42, 0.05);
      box-sizing: border-box;
    }
    .cg-rad-box.active {
      border: 1.5px solid #0284c7;
      background: rgba(2, 132, 199, 0.15);
    }
    .cg-rad-box .cg-cursor-box {
      height: 10px;
      width: 1px;
      margin: 0;
      border: none;
      background: #0f172a;
    }
    .cg-sqrt {
      display: inline-flex;
      align-items: stretch;
      position: relative;
      padding-left: 0.5em;
    }
    .cg-sqrt .cw-rad-sym {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 0.5em;
      height: 100%;
      color: #0f172a;
      overflow: visible;
    }
    /* The CG50 glyphs are larger than ClassWiz, so keep the drawn radical
       visually matched to the digit weight instead of looking hairline-thin. */
    .cg-sqrt .cw-rad-sym path { stroke-width: 2.2; }
    .cg-hist-res .cg-sqrt .cw-rad-sym path { stroke-width: 2.7; }
    .cg-rad { border-top: 1.5px solid #0f172a; line-height: 1.05; }

    /* Authentic Casio Double-Bordered Blue Confirmation Modal ("Delete All? / Yes:[F1] / No :[F6]") */
    .cg-confirm-dialog {
      position: absolute;
      left: 16px;
      right: 16px;
      top: 16px;
      bottom: 22px;
      background: #e6ebe8;
      border: 3px double #1e3a8a;
      box-shadow: 0 4px 12px rgba(0,0,0,0.35);
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: 6px 14px;
      z-index: 20;
      font-family: "JetBrains Mono", "Courier New", monospace;
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.35;
    }
    .cg-confirm-dialog.hidden { display: none !important; }

    /* Bottom F1–F6 Inverted Soft-Key Labels Bar inside LCD */
    .cg-softkey-bar {
      height: 20px;
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 2px;
      padding: 0 3px 2px;
      flex-shrink: 0;
    }

    .cg-softkey-tab {
      background: #111827;
      color: #f8fafc;
      font-family: "JetBrains Mono", Inter, sans-serif;
      font-size: clamp(10px, 2.9cqw, 14px);
      font-weight: 800;
      letter-spacing: -0.02em;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 2px 2px 0 0;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
    }
    .cg-softkey-tab.empty {
      background: transparent;
      pointer-events: none;
    }
    .cg-softkey-tab:hover {
      background: #1d4ed8;
    }

    /* Zero-Scrollbar 4×3 Color MAIN MENU (Matches Image 2!) */
    .cg-main-menu-overlay {
      position: absolute;
      inset: 0;
      background: #e6ebe8;
      display: flex;
      flex-direction: column;
      z-index: 15;
      overflow: hidden;
    }
    .cg-main-menu-overlay.hidden { display: none !important; }

    .cg-menu-header {
      height: 17px;
      background: #d5ddd8;
      border-bottom: 1px solid #94a3b8;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: "JetBrains Mono", monospace;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 0.08em;
      color: #0f172a;
      flex-shrink: 0;
    }

    .cg-menu-body-wrap {
      flex: 1;
      display: flex;
      align-items: stretch;
      overflow: hidden;
    }

    .cg-menu-grid-12 {
      flex: 1;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      grid-template-rows: repeat(3, minmax(0, 1fr));
      gap: 2px 4px;
      padding: 3px 4px;
      overflow: hidden;
    }

    .cg-menu-page-rail {
      width: 11px;
      background: #d5ddd8;
      border-left: 1px solid #94a3b8;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 2px 0;
      font-size: 8px;
      color: #0f172a;
      cursor: pointer;
      user-select: none;
    }

    .cg-menu-tile {
      border: 2px solid transparent;
      border-radius: 5px;
      padding: 1px 2px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      cursor: pointer;
      background: transparent;
      min-width: 0;
      min-height: 0;
    }
    .cg-menu-tile.active,
    .cg-menu-tile:hover {
      background: rgba(56, 189, 248, 0.34);
      border-color: #0284c7;
    }

    .cg-tile-box {
      width: 100%;
      flex: 1;
      border-radius: 4px;
      border: 1px solid rgba(15, 23, 42, 0.35);
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.4), 0 1px 2px rgba(0,0,0,0.3);
      overflow: hidden;
    }
    .cg-tile-box svg {
      width: 84%;
      height: 82%;
      filter: drop-shadow(0 1px 1px rgba(0,0,0,0.45));
    }

    .cg-tile-badge {
      position: absolute;
      top: 1px;
      right: 2px;
      background: #0f172a;
      color: #ffffff;
      font-size: 8px;
      font-weight: 900;
      padding: 0 3px;
      border-radius: 2px;
      line-height: 1.15;
    }

    .cg-tile-label {
      font-family: Inter, sans-serif;
      font-size: 9.5px;
      font-weight: 800;
      color: #0f172a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
      line-height: 1.15;
      margin-top: 1px;
    }

    /* Native Casio Table / Matrix Grid inside LCD for Stat, Matrix, Equation, Table, Spreadsheet */
    .cg-os-table {
      width: 100%;
      border-collapse: collapse;
      font-family: "JetBrains Mono", monospace;
      font-size: 11px;
      font-weight: 800;
      color: #0f172a;
    }
    .cg-os-table th {
      background: #cbd5e1;
      border: 1px solid #475569;
      padding: 1px 4px;
      text-align: center;
    }
    .cg-os-table td {
      border: 1px solid #64748b;
      padding: 1px 4px;
      text-align: right;
      background: #eef2f0;
      cursor: pointer;
    }
    .cg-os-table td.selected-cell {
      background: #0f172a;
      color: #ffffff;
    }

    /* Row 1 of Hardware Buttons: F1–F6 Metallic Round Function Keys */
    .cg-fkeys-row {
      flex: 0 0 7.5%;
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 5px;
      margin-top: 1px;
    }

    .cg-fkey-slot {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
    }

    .cg-fkey-top-lbl {
      font-size: clamp(10px, 2.7cqw, 13px);
      font-weight: 800;
      color: #fde047;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
      white-space: nowrap;
      line-height: 1.1;
      margin-bottom: 2px;
    }

    .cg-fkey-btn {
      width: 78%;
      height: 24px;
      border-radius: 999px;
      background: radial-gradient(circle at 35% 25%, #f1f5f9 0%, #94a3b8 55%, #475569 100%);
      color: #0f172a;
      border: 1.5px solid #1e293b;
      font-family: Inter, sans-serif;
      font-size: clamp(11px, 3cqw, 15px);
      font-weight: 900;
      cursor: pointer;
      box-shadow: 0 2px 4px rgba(0,0,0,0.65), inset 0 1px 1px #ffffff;
    }
    .cg-fkey-btn:active { transform: translateY(1px); }

    /* Control Deck: 2 Rows × 4 Columns on Left + Circular Silver D-Pad on Right (Cols 5–6) */
    .cg-control-deck {
      flex: 0 0 15%;
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      grid-template-rows: repeat(2, minmax(0, 1fr));
      gap: 2px 5px;
      align-items: end;
    }

    .cg-silver-dpad {
      grid-column: 5 / 7;
      grid-row: 1 / 3;
      width: 92%;
      height: 92%;
      max-width: 98px;
      max-height: 98px;
      justify-self: center;
      align-self: center;
      border-radius: 50%;
      background: conic-gradient(
        from 45deg,
        #e2e8f0 0deg,
        #94a3b8 90deg,
        #f8fafc 180deg,
        #64748b 270deg,
        #e2e8f0 360deg
      );
      border: 2.5px solid #1e293b;
      box-shadow: 0 4px 10px rgba(0,0,0,0.7), inset 0 2px 3px #ffffff;
      position: relative;
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      grid-template-rows: 1fr 1fr 1fr;
      padding: 4px;
      box-sizing: border-box;
    }

    .cg-dpad-dir {
      background: transparent;
      border: none;
      color: #0f172a;
      font-size: 11px;
      font-weight: 900;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
    }
    .cg-dpad-dir:hover {
      background: rgba(15, 23, 42, 0.18);
    }

    /* 2 Rows × 6 Columns Scientific Function Grid */
    .cg-sci-grid {
      flex: 1 1 auto;
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      grid-template-rows: repeat(2, minmax(0, 1fr));
      gap: 2.5px 4.5px;
      min-height: 52px;
    }

    /* 4 Rows × 5 Columns Contoured White Number Pad */
    .cg-num-grid {
      flex: 2 1 auto;
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      grid-template-rows: repeat(4, minmax(0, 1fr));
      gap: 3px 4.5px;
      min-height: 120px;
    }

    /* High-Visibility Above-Button SHIFT (Gold) & ALPHA (Coral Pink) Legends! */
    .cg-key-cell {
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      height: 100%;
      min-height: 0;
      min-width: 0;
    }

    .cg-above-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      padding: 0 2px;
      min-height: 13px;
      font-size: clamp(10px, 2.6cqw, 13px);
      font-weight: 900;
      line-height: 1.05;
      white-space: nowrap;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.95);
    }

    .cg-leg-s {
      color: #fde047;
      letter-spacing: -0.01em;
    }
    .cg-leg-a {
      color: #fb7185;
      margin-left: auto;
    }

    /* Physical Key Styles matching fx-CG50 */
    .cg-btn {
      flex: 1 1 auto;
      width: 100%;
      height: 100%;
      min-height: 0;
      border-radius: 7px;
      border: 1px solid #3f4654;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1px 2px;
      box-shadow: 0 2px 3px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.16);
      transition: transform 0.05s ease, filter 0.1s ease;
      box-sizing: border-box;
    }
    .cg-btn:hover { filter: brightness(1.12); }
    .cg-btn:active { transform: translateY(1px); }

    .cg-btn.dark-key {
      background: linear-gradient(180deg, #282c35 0%, #17191f 100%);
      color: #f8fafc;
      font-family: "STIX Two Text", Inter, sans-serif;
      font-size: 12.5px;
      font-weight: 800;
    }

    .cg-btn.shift-gold-text {
      background: linear-gradient(180deg, #282c35 0%, #17191f 100%);
      color: #fde047;
      font-family: Inter, sans-serif;
      font-size: 11px;
      font-weight: 900;
    }

    .cg-btn.alpha-pink-text {
      background: linear-gradient(180deg, #282c35 0%, #17191f 100%);
      color: #fb7185;
      font-family: Inter, sans-serif;
      font-size: 10.5px;
      font-weight: 900;
    }

    /* Contoured White Number & Operator Keys (Matches Image 3!) */
    .cg-btn.white-num {
      background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
      color: #0f172a;
      border-color: #94a3b8;
      border-radius: 8px 8px 10px 10px;
      font-family: Inter, sans-serif;
      font-size: 16px;
      font-weight: 900;
      box-shadow: 0 3px 4px rgba(0,0,0,0.55), inset 0 1px 0 #ffffff;
    }

    /* Royal Blue DEL & AC/ON Keys (Matches Image 3!) */
    .cg-btn.blue-del-ac {
      background: linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%);
      color: #ffffff;
      border-color: #60a5fa;
      border-radius: 8px 8px 10px 10px;
      font-family: Inter, sans-serif;
      font-size: 13px;
      font-weight: 900;
    }

    /* White EXE Key with Royal Blue Text (Matches Image 3!) */
    .cg-btn.white-exe {
      background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
      color: #1d4ed8;
      border-color: #94a3b8;
      border-radius: 8px 8px 10px 10px;
      font-family: Inter, sans-serif;
      font-size: 14px;
      font-weight: 900;
    }

    .cg-ico-frac {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      line-height: 0.75;
      font-size: 8.5px;
      gap: 1px;
    }
    .cg-ico-frac span:first-child {
      border-bottom: 1.5px solid #ffffff;
      padding: 0 2px 1px;
    }

    /* Authentic Casio fx-CG50 Setup Mode Screen (SHIFT + MENU) */
    .cg-setup-container {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      background: #eef2f0;
      font-family: inherit;
    }
    .cg-setup-header {
      background: #0284c7;
      color: #ffffff;
      font-size: 11px;
      font-weight: 900;
      padding: 1px 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #0369a1;
      height: 19px;
      flex-shrink: 0;
      letter-spacing: 0.03em;
    }
    .cg-setup-list {
      flex: 1;
      overflow-y: auto;
      padding: 3px 2px;
    }
    .cg-setup-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 2.5px 8px;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
      user-select: none;
      border-radius: 2px;
      margin: 1px 2px;
      color: #0f172a;
      transition: background 0.08s ease;
    }
    .cg-setup-row.active {
      background: #2563eb !important;
      color: #ffffff !important;
      font-weight: 900;
    }
    .cg-setup-row:hover:not(.active) {
      background: #e2e8f0;
    }
    .cg-setup-key {
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cg-setup-val {
      font-weight: 900;
      margin-left: 8px;
      white-space: nowrap;
    }

    /* Authentic Casio Catalog Screen (SHIFT + 4) */
    .cg-catalog-container {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      background: #eef2f0;
      font-family: inherit;
    }
    .cg-catalog-header {
      background: #0f172a;
      color: #ffffff;
      font-size: 11px;
      font-weight: 900;
      padding: 1px 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #334155;
      height: 19px;
      flex-shrink: 0;
    }
    .cg-catalog-list {
      flex: 1;
      overflow-y: auto;
      padding: 2px 2px;
    }
    .cg-catalog-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 2.5px 8px;
      font-size: 11.5px;
      font-weight: 800;
      cursor: pointer;
      border-radius: 2px;
      margin: 1px 2px;
      color: #0f172a;
    }
    .cg-catalog-row.active {
      background: #2563eb !important;
      color: #ffffff !important;
      font-weight: 900;
    }
    .cg-catalog-row:hover:not(.active) {
      background: #e2e8f0;
    }
    .cg-catalog-cmd {
      font-family: inherit;
    }
    .cg-catalog-desc {
      font-size: 9.5px;
      color: #64748b;
    }
    .cg-catalog-row.active .cg-catalog-desc {
      color: #e0f2fe;
    }

    /* =========================================================================
     * CASIO fx-991EX ClassWiz Housing, LCD & Keypad Styles (Pages 1–46 User's Guide)
     * ========================================================================= */
    .omni-calc-window.model-fx991ex {
      width: 460px;
      height: 740px;
      min-width: 360px;
      min-height: 560px;
      background: linear-gradient(175deg, #20242b 0%, #16191f 60%, #0f1115 100%);
      border: 2px solid #475569;
      border-radius: 24px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.85), inset 0 1px 1px rgba(255, 255, 255, 0.12);
      padding: 10px 14px 14px;
      gap: 5px;
    }

    .cw-brand-sub {
      color: #38bdf8;
      font-weight: 900;
      font-size: 13px;
      margin-left: 5px;
      letter-spacing: 0.05em;
    }

    /* Model Switcher Pill in Top Bar */
    .cw-model-switcher {
      display: inline-flex;
      align-items: center;
      background: rgba(0, 0, 0, 0.45);
      border: 1px solid #475569;
      border-radius: 9999px;
      padding: 1.5px 2px;
      gap: 2px;
      margin-left: 6px;
    }
    .cw-model-pill {
      background: transparent;
      border: none;
      border-radius: 9999px;
      color: #94a3b8;
      font-family: inherit;
      font-size: 9.5px;
      font-weight: 800;
      padding: 2px 7px;
      cursor: pointer;
      transition: all 0.15s ease;
      line-height: 1;
    }
    .cw-model-pill:hover {
      color: #f8fafc;
    }
    .cw-model-pill.active {
      background: #2563eb;
      color: #ffffff;
      box-shadow: 0 1px 3px rgba(0,0,0,0.5);
    }

    /* Solar Cell Header Strip */
    .cw-solar-cell {
      width: 56px;
      height: 18px;
      background: linear-gradient(180deg, #3d241d 0%, #2b1814 50%, #442720 100%);
      border: 1px solid #78350f;
      border-radius: 3px;
      position: relative;
      box-shadow: inset 0 1px 2px rgba(0,0,0,0.8);
      display: flex;
    }
    .cw-solar-cell::before {
      content: '';
      position: absolute;
      top: 0; bottom: 0; left: 33%;
      width: 1px;
      background: rgba(245, 158, 11, 0.4);
    }
    .cw-solar-cell::after {
      content: '';
      position: absolute;
      top: 0; bottom: 0; left: 66%;
      width: 1px;
      background: rgba(245, 158, 11, 0.4);
    }

    /* Casio fx-991EX ClassWiz LCD Bezel & Screen */
    .cw-lcd-bezel {
      flex: 0 0 auto;
      background: #111418;
      border: 2px solid #232730;
      border-radius: 8px;
      padding: 6px 8px;
      box-shadow: inset 0 2px 6px rgba(0,0,0,0.8), 0 2px 4px rgba(0,0,0,0.5);
      display: flex;
      flex-direction: column;
    }

    .cw-lcd-screen {
      background: #d4ded4;
      background-image: radial-gradient(#cbd7cb 1px, transparent 1px);
      background-size: 3px 3px;
      border: 1.5px solid #2a342a;
      border-radius: 4px;
      height: 152px;
      display: flex;
      flex-direction: column;
      padding: 4px 8px;
      box-sizing: border-box;
      font-family: 'JetBrains Mono', 'Consolas', 'Courier New', monospace;
      color: #121812;
      box-shadow: inset 0 1px 4px rgba(0,0,0,0.3);
      position: relative;
      overflow: hidden;
    }

    .cw-lcd-topbar {
      display: flex;
      align-items: center;
      gap: 6px;
      height: auto;
      min-height: 19px;
      font-size: clamp(11px, 2.9cqw, 18px);
      font-weight: 900;
      line-height: 1;
      border-bottom: 1px dotted rgba(20, 28, 20, 0.35);
      margin-bottom: 3px;
      padding-bottom: 1px;
    }

    .cw-ind {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 1px 3px;
      font-size: clamp(9.5px, 2.4cqw, 15px);
      color: #121812;
      opacity: 0.22;
      font-weight: 900;
    }
    .cw-ind.active {
      opacity: 1;
    }
    .cw-ind-badge {
      background: #121812;
      color: #d4ded4;
      font-weight: 900;
      font-size: 9px;
      padding: 0 4px;
      border-radius: 2px;
    }

    .cw-lcd-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
    }

    .cw-lcd-expr {
      font-size: clamp(21px, 6.5cqw, 44px);
      font-weight: 700;
      line-height: 1.3;
      min-height: 48px;
      word-break: break-all;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 1px;
    }

    .cw-lcd-result {
      font-size: clamp(29px, 8.5cqw, 62px);
      font-weight: 900;
      text-align: right;
      display: flex;
      justify-content: flex-end;
      align-items: flex-end;
      line-height: 1.1;
      cursor: pointer;
      user-select: none;
    }

    /* Natural Textbook Vertical Fraction Styling */
    .cw-math-frac {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      vertical-align: middle;
      padding: 0 2px;
      line-height: 1;
      margin: 0 1px;
    }
    .cw-math-frac .cw-num {
      font-size: 0.76em;
      font-weight: 800;
      padding-bottom: 1px;
      text-align: center;
      min-height: 13px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .cw-math-frac .cw-bar {
      width: 100%;
      height: 1.5px;
      background: #121812;
      margin: 1px 0;
    }
    .cw-math-frac .cw-den {
      font-size: 0.76em;
      font-weight: 800;
      padding-top: 1px;
      text-align: center;
      min-height: 13px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .cw-frac-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 11px;
      height: 12px;
      border: 1px dotted #121812;
      background: rgba(18, 24, 18, 0.04);
      margin: 0 1px;
      vertical-align: middle;
      box-sizing: border-box;
      cursor: pointer;
    }
    .cw-frac-box.active {
      border: 1.5px solid #121812;
      background: rgba(18, 24, 18, 0.12);
    }
    .cw-frac-box .cw-cursor {
      height: 8px;
      width: 2px;
      margin: 0;
    }

    .cw-math-rad {
      display: inline-flex;
      align-items: stretch;
      vertical-align: middle;
      position: relative;
      padding-left: 0.56em;
      margin: 0 1px;
    }
    .cw-math-rad .cw-rad-sym {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 0.56em;
      height: 100%;
      color: #121812;
      overflow: visible;
    }
    .cw-math-rad .cw-rad-line {
      border-top: 1.5px solid #121812;
      padding: 0 3px;
      line-height: 1.05;
    }

    /* Result Large Fraction */
    .cw-res-frac {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      vertical-align: middle;
      line-height: 1;
      margin-left: 5px;
    }
    .cw-res-frac .cw-num {
      font-size: 0.7em;
      font-weight: 900;
      padding-bottom: 2px;
      text-align: center;
    }
    .cw-res-frac .cw-bar {
      width: 100%;
      height: 2px;
      background: #121812;
      margin: 1.5px 0;
    }
    .cw-res-frac .cw-den {
      font-size: 0.7em;
      font-weight: 900;
      padding-top: 2px;
      text-align: center;
    }

    /* Mixed Fraction */
    .cw-res-mixed {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .cw-res-whole {
      font-size: 24px;
      font-weight: 900;
    }

    /* Blinking Cursor */
    .cw-cursor {
      display: inline-block;
      width: 2.5px;
      height: 17px;
      background: #121812;
      vertical-align: middle;
      animation: cw-blink 0.9s steps(1) infinite;
      margin-left: 1.5px;
    }
    @keyframes cw-blink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0; }
    }

    /* Control Deck & Silver D-Pad */
    .cw-control-deck {
      flex: 0 0 auto;
      height: 56px;
      display: grid;
      grid-template-columns: 1fr 1fr 1.6fr 1fr 1fr;
      align-items: center;
      gap: 5px;
      margin-top: 2px;
    }
    .cw-control-deck .cw-key-cell {
      height: 100%;
      justify-content: flex-end;
    }
    .cw-control-deck .cw-btn {
      flex: 0 0 28px;
      height: 28px;
      font-size: 12.5px;
    }
    .cw-silver-dpad {
      width: 76px;
      height: 56px;
      border-radius: 50%;
      background: radial-gradient(circle at 50% 30%, #e2e8f0 0%, #94a3b8 50%, #64748b 100%);
      border: 1.5px solid #cbd5e1;
      box-shadow: 0 3px 6px rgba(0,0,0,0.7), inset 0 1px 1px #ffffff;
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      grid-template-rows: 1fr 1fr 1fr;
      position: relative;
      margin: 0 auto;
    }
    .cw-dpad-dir {
      background: transparent;
      border: none;
      color: #1e293b;
      font-size: 11px;
      font-weight: 900;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      transition: transform 0.05s ease;
    }
    .cw-dpad-dir:hover { color: #000000; }
    .cw-dpad-dir:active { transform: scale(0.9); }
    .cw-dpad-dir.up { grid-column: 2; grid-row: 1; }
    .cw-dpad-dir.left { grid-column: 1; grid-row: 2; }
    .cw-dpad-dir.right { grid-column: 3; grid-row: 2; }
    .cw-dpad-dir.down { grid-column: 2; grid-row: 3; }
    .cw-dpad-center {
      grid-column: 2;
      grid-row: 2;
      font-size: 7.5px;
      font-weight: 900;
      letter-spacing: -0.05em;
      color: #475569;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* Scientific & Numeric Key Grids — Flex and stretch to fill chassis down to bottom! */
    .cw-sci-grid {
      flex: 1 1 auto;
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      grid-template-rows: repeat(4, minmax(0, 1fr));
      gap: 3.5px 5px;
      min-height: 130px;
    }
    .cw-num-grid {
      flex: 1.35 1 auto;
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      grid-template-rows: repeat(4, minmax(0, 1fr));
      gap: 4px 5.5px;
      min-height: 155px;
    }
    .cw-key-cell {
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      height: 100%;
      min-height: 0;
      min-width: 0;
      gap: 1.5px;
    }
    .cw-above-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      height: 12px;
      flex-shrink: 0;
      font-size: clamp(9px, 2.3cqw, 14px);
      font-weight: 800;
      padding: 0 1px;
      line-height: 1;
      white-space: nowrap;
      overflow: hidden;
    }
    .cw-leg-s { color: #fde047; font-size: clamp(8.5px, 2.2cqw, 13px); font-weight: 900; }
    .cw-leg-a { color: #fb7185; font-size: clamp(8.5px, 2.2cqw, 13px); font-weight: 900; margin-left: auto; }

    .cw-btn {
      flex: 1 1 auto;
      width: 100%;
      height: 100%;
      min-height: 0;
      border-radius: 7px;
      border: 1px solid #334155;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1px 2px;
      box-shadow: 0 2.5px 4px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.15);
      transition: transform 0.05s ease, filter 0.1s ease;
      font-size: clamp(13px, 3.4cqw, 21px);
      font-weight: 800;
      font-family: Inter, system-ui, sans-serif;
      box-sizing: border-box;
    }
    .cw-btn:hover { filter: brightness(1.12); }
    .cw-btn:active { transform: translateY(1px); }

    .cw-btn.dark-key {
      background: linear-gradient(180deg, #282c35 0%, #15171d 100%);
      color: #f8fafc;
      font-family: "STIX Two Text", Inter, sans-serif;
      font-size: clamp(13.5px, 3.6cqw, 22px);
    }
    .cw-btn.shift-gold-text {
      background: linear-gradient(180deg, #282c35 0%, #15171d 100%);
      color: #fde047;
      font-family: Inter, sans-serif;
      font-size: clamp(11.5px, 3.1cqw, 19px);
      font-weight: 900;
    }
    .cw-btn.alpha-pink-text {
      background: linear-gradient(180deg, #282c35 0%, #15171d 100%);
      color: #fb7185;
      font-family: Inter, sans-serif;
      font-size: clamp(11px, 3cqw, 18px);
      font-weight: 900;
    }
    .cw-btn.white-num {
      background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
      color: #0f172a;
      border-color: #94a3b8;
      font-family: Inter, sans-serif;
      font-size: clamp(17px, 4.4cqw, 27px);
      font-weight: 900;
    }
    .cw-btn.blue-del-ac {
      background: linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%);
      color: #ffffff;
      border-color: #60a5fa;
      font-family: Inter, sans-serif;
      font-size: clamp(13.5px, 3.6cqw, 22px);
      font-weight: 900;
    }
    .cw-btn.white-exe {
      background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
      color: #0f172a;
      border-color: #94a3b8;
      font-family: Inter, sans-serif;
      font-size: clamp(17px, 4.4cqw, 27px);
      font-weight: 900;
    }
    .cw-ico-frac {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      line-height: 0.75;
      font-size: 9px;
      gap: 1.5px;
    }
    .cw-ico-frac span:first-child {
      border-bottom: 1.5px solid #ffffff;
      padding: 0 2px 1px;
    }

    /* Menu & Setup Overlays */
    .cw-menu-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      grid-template-rows: repeat(2, 54px);
      gap: 4px;
      height: 114px;
      box-sizing: border-box;
    }
    .cw-menu-tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      border: 1.5px solid #1a221a;
      border-radius: 3px;
      padding: 2px;
      cursor: pointer;
      background: transparent;
      color: #121812;
      box-sizing: border-box;
      user-select: none;
      transition: background-color 0.1s ease, color 0.1s ease;
    }
    .cw-menu-tile.selected {
      background: #121812;
      color: #ffffff;
      border-color: #121812;
    }
    .cw-tile-key {
      font-size: 10px;
      font-weight: 900;
      line-height: 1;
      opacity: 0.95;
    }
    .cw-tile-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 18px;
      line-height: 1;
      margin: 0;
    }
    .cw-tile-icon svg {
      max-width: 100%;
      height: 16px;
      display: block;
    }
    .cw-tile-title {
      font-family: Inter, system-ui, -apple-system, sans-serif;
      font-size: 9.5px;
      font-weight: 800;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
      line-height: 1.1;
      text-align: center;
      letter-spacing: -0.2px;
    }
    .cw-menu-status {
      font-size: 11.5px;
      font-weight: 900;
      background: #121812;
      color: #ffffff;
      padding: 2px 7px;
      border-radius: 2px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      height: 24px;
      box-sizing: border-box;
    }
    .cw-menu-page-btn {
      background: rgba(255, 255, 255, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.4);
      border-radius: 2px;
      color: #ffffff;
      cursor: pointer;
      padding: 1px 6px;
      font-size: 10.5px;
      font-weight: 900;
      line-height: 1;
    }
    .cw-menu-page-btn:hover:not(:disabled) {
      background: #ffffff;
      color: #121812;
    }
    .cw-setup-row {
      padding: 3px 5px;
      border-radius: 2px;
      cursor: pointer;
      font-size: 12px;
    }
    .cw-setup-row.selected {
      background: #121812;
      color: #d4ded4;
    }

    /* =========================================================================
     * Casio fx-991EX Mode LCD Layouts (All 12 Authentic Apps)
     * ========================================================================= */
    .cw-mode-view {
      display: flex;
      flex-direction: column;
      height: 100%;
      justify-content: space-between;
      overflow: hidden;
      box-sizing: border-box;
      font-family: 'JetBrains Mono', Consolas, monospace;
      color: #121812;
    }
    .cw-mode-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11.5px;
      font-weight: 900;
      border-bottom: 1px dotted rgba(20,28,20,0.35);
      padding-bottom: 2px;
      margin-bottom: 2px;
      line-height: 1;
    }
    .cw-mode-title {
      font-weight: 900;
      letter-spacing: 0.3px;
    }
    .cw-mode-tag {
      background: #121812;
      color: #d4ded4;
      padding: 0 5px;
      border-radius: 2px;
      font-size: 10px;
      font-weight: 900;
    }

    /* Option Menu Overlay */
    .cw-opt-list {
      display: flex;
      flex-direction: column;
      gap: 2px;
      height: 100%;
      overflow-y: auto;
      padding: 1px 0;
    }
    .cw-opt-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 3px 6px;
      font-size: 12.5px;
      font-weight: 800;
      border-radius: 3px;
      cursor: pointer;
      line-height: 1.2;
    }
    .cw-opt-item:hover, .cw-opt-item.selected {
      background: #121812;
      color: #ffffff;
    }
    .cw-opt-key {
      font-weight: 900;
      min-width: 16px;
    }

    /* Grid & Matrix Cell Editors */
    .cw-matrix-box {
      display: inline-flex;
      border-left: 2px solid #121812;
      border-right: 2px solid #121812;
      padding: 1px 5px;
      border-radius: 3px;
      position: relative;
    }
    .cw-grid-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
    }
    .cw-grid-table th {
      font-size: 11px;
      font-weight: 900;
      padding: 2.5px 5px;
      border-bottom: 1px solid #121812;
      text-align: center;
    }
    .cw-grid-table td {
      padding: 2.5px 5px;
      text-align: right;
      font-weight: 800;
      border: 1px solid rgba(20,28,20,0.25);
    }
    .cw-grid-table td.active {
      background: #121812;
      color: #ffffff;
      font-weight: 900;
    }
    .cw-prompt-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 2.5px 5px;
      font-size: 13.5px;
      font-weight: 800;
      border-radius: 2px;
    }
    .cw-prompt-row.active {
      background: #121812;
      color: #ffffff;
    }
    .cw-prompt-input {
      font-size: 14.5px;
      font-weight: 900;
      text-align: right;
    }
    .cw-sol-title {
      font-size: 12.5px;
      font-weight: 900;
      margin-bottom: 2px;
    }
    .cw-sol-val {
      font-size: 19px;
      font-weight: 900;
      text-align: right;
    }

    /* =========================================================================
     * Natural Textbook Superscript / Radical Input Boxes
     * ========================================================================= */
    .cw-sup-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      position: relative;
      top: -0.62em;
      font-size: clamp(9px, 2.9cqw, 17px);
      font-weight: 800;
      line-height: 1;
      min-width: 1em;
      min-height: 1.15em;
      padding: 0 0.09em;
      margin: 0 0 0 1px;
      border: 1px dotted #121812;
      background: rgba(18, 24, 18, 0.05);
      box-sizing: border-box;
    }
    .cw-sup-box.active {
      border: 1px solid #121812;
      background: rgba(18, 24, 18, 0.14);
    }
    .cw-sup-box .cw-cursor {
      width: 1px;
      height: 0.55em;
      margin: 0;
    }
    .cw-sup-box .cg-cursor-box,
    .cg-sqrt .cg-cursor-box {
      width: 1px;
      height: 0.55em;
      margin: 0;
      border: none;
      background: #121812;
    }
    .cw-rad-input {
      display: inline-flex;
      align-items: stretch;
      vertical-align: middle;
      position: relative;
      padding-left: 0.5em;
      margin: 0 1px;
    }
    .cw-rad-input .cw-rad-sym {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 0.5em;
      height: 100%;
      color: #121812;
      overflow: visible;
    }
    .cw-rad-input .cw-rad-body {
      border-top: 1.5px solid #121812;
      padding: 0 3px;
      line-height: 1.05;
      min-width: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .cw-rad-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 12px;
      min-height: 14px;
      padding: 0 2px;
      border: 1px dotted #121812;
      background: rgba(18, 24, 18, 0.05);
      box-sizing: border-box;
    }
    .cw-rad-box.active {
      border: 1.5px solid #121812;
      background: rgba(18, 24, 18, 0.14);
    }
    .cw-rad-box .cw-cursor {
      width: 2px;
      height: 9px;
      margin: 0;
    }

    /* =========================================================================
     * Natural Textbook Function Templates (log base, integral, derivative, sum)
     * ========================================================================= */
    .cw-tpl {
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
      margin: 0 2px;
      gap: 1px;
      line-height: 1;
    }
    .cw-tpl-field {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 1.1em;
      min-height: 1.1em;
      padding: 0 2px;
      box-sizing: border-box;
      border: 1px dotted currentColor;
      background: rgba(18, 24, 18, 0.05);
      border-radius: 2px;
      font-size: 0.86em;
      line-height: 1;
      cursor: pointer;
    }
    .cw-tpl-field.active {
      border: 1.5px solid #121812;
      background: rgba(18, 24, 18, 0.14);
    }
    .cw-tpl-field .cw-cursor {
      height: 0.72em;
      width: 2px;
      margin: 0;
    }
    .cw-tpl-field .cg-cursor-box {
      height: 0.72em;
      width: 2px;
      margin: 0;
      border: none;
      background: #0284c7;
      animation: none;
    }
    .cw-tpl-ph {
      opacity: 0.5;
      font-size: 0.8em;
      line-height: 1;
      pointer-events: none;
      user-select: none;
    }
    .cw-tpl-logword {
      font-weight: 800;
    }
    .cw-tpl-logbase .cw-tpl-base {
      font-size: 0.58em;
      min-width: 0.95em;
      min-height: 0.95em;
      align-self: flex-end;
      margin-right: 1px;
    }
    .cw-tpl-logbase .cw-tpl-arg {
      min-width: 1.2em;
    }
    .cw-tpl-bigop {
      display: inline-flex;
      align-items: center;
      line-height: 1;
    }
    .cw-tpl-binds {
      display: inline-flex;
      flex-direction: column;
      align-items: flex-end;
      justify-content: center;
      line-height: 1;
    }
    .cw-tpl-bound {
      font-size: 0.55em;
      min-width: 1.35em;
      min-height: 1.05em;
      padding: 0 1px;
    }
    .cw-tpl-bigop-sym {
      font-size: 1.55em;
      font-weight: 700;
      line-height: 0.9;
      margin-left: 1px;
    }
    .cw-tpl-integral .cw-tpl-body {
      min-width: 1.5em;
      margin: 0 1px;
    }
    .cw-tpl-dx {
      font-size: 0.82em;
      margin-left: 2px;
    }
    .cw-tpl-deriv-lbl {
      font-size: 0.72em;
      font-style: italic;
      margin-right: 1px;
    }
    .cw-tpl-deriv-at {
      display: inline-flex;
      align-items: center;
      font-size: 0.66em;
      margin-left: 1px;
    }
    .cw-tpl-deriv-at .cw-tpl-at {
      font-size: 0.9em;
    }
    .cw-tpl-sum .cw-tpl-body {
      min-width: 1.5em;
      margin-left: 2px;
    }
    .model-fx-cg50 .cw-tpl-field {
      border-color: #0f172a;
      background: rgba(15, 23, 42, 0.05);
    }
    .model-fx-cg50 .cw-tpl-field.active {
      border-color: #0284c7;
      background: rgba(2, 132, 199, 0.15);
    }
    .cw-lcd-result .cw-math-rad .cw-rad-sym path {
      stroke-width: 2;
    }
    .cw-lcd-result .cw-math-rad .cw-rad-line {
      border-top-width: 2px;
      padding: 0 4px;
    }

    /* =========================================================================
     * Simple Calculator (Basic Arithmetic) Layout
     * ========================================================================= */
    .omni-calc-window.mode-simple {
      width: 340px;
      height: 540px;
      min-width: 300px;
      min-height: 460px;
      background: linear-gradient(175deg, #1e293b 0%, #0f172a 100%);
      border-radius: 22px;
    }
    .sc-header {
      padding: 2px 2px 6px;
    }
    .sc-display {
      flex: 0 0 auto;
      background: linear-gradient(180deg, #0b1220 0%, #111c30 100%);
      border: 1px solid #334155;
      border-radius: 14px;
      padding: 10px 14px 12px;
      min-height: 96px;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      gap: 4px;
      box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.6);
      overflow: hidden;
    }
    .sc-expr {
      min-height: 16px;
      font-size: clamp(12.5px, 4cqw, 20px);
      font-weight: 600;
      color: #64748b;
      text-align: right;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-family: 'JetBrains Mono', 'Consolas', monospace;
    }
    .sc-value {
      font-size: clamp(34px, 13cqw, 54px);
      font-weight: 800;
      color: #f8fafc;
      text-align: right;
      line-height: 1.05;
      white-space: nowrap;
      overflow: hidden;
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      letter-spacing: -0.02em;
    }
    .sc-value.sc-error {
      color: #f87171;
    }
    .sc-cursor {
      display: inline-block;
      width: 2px;
      height: 30px;
      margin-left: 2px;
      background: #38bdf8;
      vertical-align: -4px;
      animation: sc-blink 0.9s steps(1) infinite;
    }
    @keyframes sc-blink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0; }
    }
    .sc-grid {
      flex: 1 1 auto;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      grid-auto-rows: minmax(0, 1fr);
      gap: 7px;
      padding-top: 2px;
    }
    .sc-btn {
      border: none;
      border-radius: 12px;
      font-family: inherit;
      font-size: clamp(19px, 6.2cqw, 28px);
      font-weight: 700;
      cursor: pointer;
      color: #e2e8f0;
      background: #1e293b;
      box-shadow: 0 2px 0 rgba(0, 0, 0, 0.35), inset 0 1px 1px rgba(255, 255, 255, 0.08);
      transition: transform 0.08s ease, filter 0.12s ease;
      user-select: none;
    }
    .sc-btn:hover {
      filter: brightness(1.12);
    }
    .sc-btn:active {
      transform: scale(0.96);
    }
    .sc-btn.sc-num {
      background: #273449;
      color: #f8fafc;
      font-size: clamp(21px, 6.8cqw, 30px);
    }
    .sc-btn.sc-fn {
      background: #334155;
      color: #cbd5e1;
      font-size: clamp(17px, 5.4cqw, 24px);
    }
    .sc-btn.sc-ac {
      background: #7f1d1d;
      color: #fecaca;
    }
    .sc-btn.sc-op {
      background: #1d4ed8;
      color: #ffffff;
      font-size: clamp(22px, 7.2cqw, 31px);
    }
    .sc-btn.sc-eq {
      background: #16a34a;
      color: #f0fdf4;
      font-size: clamp(23px, 7.5cqw, 32px);
    }
  `;
  document.head.appendChild(style);
}

export const CW_SCI_KEYS = [
  // Top band (real fx-991EX: OPTN, CALC at cols 1-2 and ∫dx, x at cols 5-6)
  { main: 'OPTN', sLbl: 'QR', aLbl: '', act: 'optn', shiftAct: 'qr' },
  { main: 'CALC', sLbl: 'SOLVE', aLbl: '=', act: 'calc', shiftAct: 'solve', alphaAct: 'ins:=' },
  { blank: true },
  { blank: true },
  { main: '∫dx', sLbl: 'd/dx', aLbl: ':', act: 'ins:integrate(', shiftAct: 'ins:deriv(', alphaAct: 'ins::' },
  { main: '<i>x</i>', sLbl: 'Σ', aLbl: '', act: 'ins:X', shiftAct: 'ins:sum(' },

  // Row 1
  { main: '<span class="cw-ico-frac"><span>■</span><span>□</span></span>', sLbl: '■ □/□', aLbl: '', act: 'frac', shiftAct: 'mixed-frac' },
  { main: '√□', sLbl: '³√□', aLbl: '', act: 'ins:sqrt(', shiftAct: 'ins:cbrt(' },
  { main: '<i>x</i>²', sLbl: '<i>x</i>³', aLbl: '', act: 'ins:^2', shiftAct: 'ins:^3' },
  { main: '<i>x</i><sup>■</sup>', sLbl: '<sup>■</sup>√□', aLbl: '', act: 'ins:^', shiftAct: 'ins:^(1/' },
  { main: 'log<sub>□</sub>□', sLbl: '10<sup>■</sup>', aLbl: '', act: 'ins:log(', shiftAct: 'ins:10^(' },
  { main: 'ln', sLbl: '<i>e</i><sup>■</sup>', aLbl: '', act: 'ins:ln(', shiftAct: 'ins:exp(' },

  // Row 2
  { main: '(−)', sLbl: 'log', aLbl: 'A', act: 'ins:-', shiftAct: 'ins:log10(', alphaAct: 'var:A' },
  { main: '° \' "', sLbl: 'FACT', aLbl: 'B', act: 'ins:°', shiftAct: 'fact', alphaAct: 'var:B' },
  { main: '<i>x</i>⁻¹', sLbl: '<i>x</i>!', aLbl: 'C', act: 'ins:^(-1)', shiftAct: 'ins:!', alphaAct: 'var:C' },
  { main: 'sin', sLbl: 'sin⁻¹', aLbl: 'D', act: 'ins:sin(', shiftAct: 'ins:asin(', alphaAct: 'var:D' },
  { main: 'cos', sLbl: 'cos⁻¹', aLbl: 'E', act: 'ins:cos(', shiftAct: 'ins:acos(', alphaAct: 'var:E' },
  { main: 'tan', sLbl: 'tan⁻¹', aLbl: 'F', act: 'ins:tan(', shiftAct: 'ins:atan(', alphaAct: 'var:F' },

  // Row 3
  { main: 'STO', sLbl: 'RECALL', aLbl: '<i>z</i>', act: 'sto-mode', shiftAct: 'recall', alphaAct: 'var:Z' },
  { main: 'ENG', sLbl: '←', aLbl: '<i>i</i>', act: 'eng', shiftAct: 'eng-left', alphaAct: 'ins:i' },
  { main: '(', sLbl: 'Abs', aLbl: '', act: 'ins:(', shiftAct: 'ins:abs(' },
  { main: ')', sLbl: ',', aLbl: '<i>x</i>', act: 'ins:)', shiftAct: 'ins:,', alphaAct: 'var:X' },
  { main: 'S⇔D', sLbl: '𝑎 <sup>b</sup>/<sub>c</sub>⇔<sup>d</sup>/<sub>c</sub>', aLbl: '<i>y</i>', act: 'toggle-sd', shiftAct: 'toggle-mixed', alphaAct: 'var:Y' },
  { main: 'M+', sLbl: 'M−', aLbl: 'M', act: 'm-plus', shiftAct: 'm-minus', alphaAct: 'var:M' }
];

export const CW_NUM_KEYS = [
  // Row 5
  { main: '7', sLbl: 'CONST', aLbl: '', cls: 'white-num', act: 'ins:7', shiftAct: 'const' },
  { main: '8', sLbl: 'CONV', aLbl: '', cls: 'white-num', act: 'ins:8', shiftAct: 'conv' },
  { main: '9', sLbl: 'RESET', aLbl: '', cls: 'white-num', act: 'ins:9', shiftAct: 'reset' },
  { main: 'DEL', sLbl: 'INS', aLbl: 'UNDO', cls: 'blue-del-ac', act: 'del', shiftAct: 'ins-toggle', alphaAct: 'undo' },
  { main: 'AC', sLbl: 'OFF', aLbl: '', cls: 'blue-del-ac', act: 'ac', shiftAct: 'close' },

  // Row 6
  { main: '4', sLbl: 'MATRIX', aLbl: '', cls: 'white-num', act: 'ins:4', shiftAct: 'app:4' },
  { main: '5', sLbl: 'VECTOR', aLbl: '', cls: 'white-num', act: 'ins:5', shiftAct: 'app:5' },
  { main: '6', sLbl: '', aLbl: '', cls: 'white-num', act: 'ins:6' },
  { main: '×', sLbl: 'nPr', aLbl: '', cls: 'white-num', act: 'ins:*', shiftAct: 'ins:nPr(' },
  { main: '÷', sLbl: 'nCr', aLbl: '', cls: 'white-num', act: 'ins:÷', shiftAct: 'ins:nCr(' },

  // Row 7
  { main: '1', sLbl: 'STAT', aLbl: '', cls: 'white-num', act: 'ins:1', shiftAct: 'app:6' },
  { main: '2', sLbl: 'CMPLX', aLbl: '', cls: 'white-num', act: 'ins:2', shiftAct: 'app:2' },
  { main: '3', sLbl: 'BASE', aLbl: '', cls: 'white-num', act: 'ins:3', shiftAct: 'app:3' },
  { main: '+', sLbl: 'Pol', aLbl: '', cls: 'white-num', act: 'ins:+', shiftAct: 'ins:pol(' },
  { main: '−', sLbl: 'Rec', aLbl: '', cls: 'white-num', act: 'ins:-', shiftAct: 'ins:rec(' },

  // Row 8
  { main: '0', sLbl: 'Rnd', aLbl: '', cls: 'white-num', act: 'ins:0', shiftAct: 'ins:round(' },
  { main: '•', sLbl: 'Ran#', aLbl: 'RanInt', cls: 'white-num', act: 'ins:.', shiftAct: 'ins:Ran#', alphaAct: 'ins:RanInt(' },
  { main: '×10<sup><i>x</i></sup>', sLbl: 'π', aLbl: '<i>e</i>', cls: 'white-num', act: 'ins:*10^(', shiftAct: 'ins:pi', alphaAct: 'ins:e' },
  { main: 'Ans', sLbl: '%', aLbl: '', cls: 'white-num', act: 'ins:Ans', shiftAct: 'ins:%' },
  { main: '=', sLbl: '', aLbl: '', cls: 'white-exe', act: 'exe' }
];

function renderCwKeyCell(k, defaultCls = 'dark-key') {
  return `
    <div class="cw-key-cell">
      <div class="cw-above-row">
        <span class="cw-leg-s">${k.sLbl || ''}</span>
        <span class="cw-leg-a">${k.aLbl || ''}</span>
      </div>
      <button
        type="button"
        class="cw-btn ${k.cls || defaultCls}"
        data-act="${k.act}"
        data-shift="${k.shiftAct || k.act}"
        data-alpha="${k.alphaAct || k.act}"
      >
        <span>${k.main}</span>
      </button>
    </div>
  `;
}


/**
 * Casio fx-991EX ClassWiz Authentic Math Engines for All 12 Modes
 */
function cwNormalPdf(x, mu = 0, sigma = 1) {
  const s = sigma || 1;
  const z = (x - mu) / s;
  return (1 / (s * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
}

function cwErf(x) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
  return sign * y;
}

function cwNormalCdf(lower, upper, mu = 0, sigma = 1) {
  const s = sigma || 1;
  const phi = (v) => 0.5 * (1 + cwErf((v - mu) / (s * Math.SQRT2)));
  return Math.max(0, Math.min(1, phi(upper) - phi(lower)));
}

function cwInvNorm(area, mu = 0, sigma = 1) {
  const s = sigma || 1;
  const p = Math.max(1e-9, Math.min(1 - 1e-9, area));
  // Acklam's approximation for inverse standard normal
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  const q = p < 0.5 ? p : 1 - p;
  let z = 0;
  if (q > 0.02425) {
    const r = q - 0.5;
    const r2 = r * r;
    z = (((((a[0]*r2 + a[1])*r2 + a[2])*r2 + a[3])*r2 + a[4])*r2 + a[5])*r /
        (((((b[0]*r2 + b[1])*r2 + b[2])*r2 + b[3])*r2 + b[4])*r2 + 1.0);
  } else {
    const r = Math.sqrt(-2 * Math.log(q));
    z = (((((c[0]*r + c[1])*r + c[2])*r + c[3])*r + c[4])*r + c[5]) /
        ((((d[0]*r + d[1])*r + d[2])*r + d[3])*r + 1.0);
    if (p < 0.5) z = -z;
  }
  return mu + s * z;
}

function cwFactorial(n) {
  let res = 1;
  for (let i = 2; i <= n; i += 1) res *= i;
  return res;
}

function cwBinomPdf(x, n, p) {
  if (x < 0 || x > n || !Number.isInteger(x) || !Number.isInteger(n)) return 0;
  let coeff = 1;
  for (let i = 1; i <= x; i += 1) coeff = (coeff * (n - i + 1)) / i;
  return coeff * Math.pow(p, x) * Math.pow(1 - p, n - x);
}

function cwBinomCdf(x, n, p) {
  let sum = 0;
  const kMax = Math.min(n, Math.floor(x));
  for (let k = 0; k <= kMax; k += 1) sum += cwBinomPdf(k, n, p);
  return Math.min(1, sum);
}

function cwPoissonPdf(x, lambda) {
  if (x < 0 || !Number.isInteger(x) || lambda <= 0) return 0;
  return (Math.pow(lambda, x) * Math.exp(-lambda)) / cwFactorial(x);
}

function cwPoissonCdf(x, lambda) {
  let sum = 0;
  const kMax = Math.floor(x);
  for (let k = 0; k <= kMax; k += 1) sum += cwPoissonPdf(k, lambda);
  return Math.min(1, sum);
}

function cwSolveInequalityRoots(degree, form, coeffs) {
  if (degree === 2) {
    const a = coeffs[0] || 0;
    const b = coeffs[1] || 0;
    const c = coeffs[2] || 0;
    if (a === 0) return 'Linear / Math ERROR';
    const disc = b * b - 4 * a * c;
    const sDisc = Math.abs(disc) < 1e-11 ? 0 : disc;
    if (sDisc < 0) {
      if (a > 0) {
        if (form === 1 || form === 3) return 'All Real Numbers';
        return 'No Solution';
      } else {
        if (form === 2 || form === 4) return 'All Real Numbers';
        return 'No Solution';
      }
    }
    const r1 = Number(((-b - Math.sqrt(sDisc)) / (2 * a)).toFixed(5));
    const r2 = Number(((-b + Math.sqrt(sDisc)) / (2 * a)).toFixed(5));
    const lo = Math.min(r1, r2);
    const hi = Math.max(r1, r2);
    if (sDisc === 0) {
      if (form === 1) return a > 0 ? `x ≠ ${lo}` : 'No Solution';
      if (form === 2) return a < 0 ? `x ≠ ${lo}` : 'No Solution';
      if (form === 3) return a > 0 ? 'All Real Numbers' : `x = ${lo}`;
      if (form === 4) return a < 0 ? 'All Real Numbers' : `x = ${lo}`;
    }
    if (a > 0) {
      if (form === 1) return `x < ${lo} , ${hi} < x`;
      if (form === 2) return `${lo} < x < ${hi}`;
      if (form === 3) return `x ≤ ${lo} , ${hi} ≤ x`;
      if (form === 4) return `${lo} ≤ x ≤ ${hi}`;
    } else {
      if (form === 1) return `${lo} < x < ${hi}`;
      if (form === 2) return `x < ${lo} , ${hi} < x`;
      if (form === 3) return `${lo} ≤ x ≤ ${hi}`;
      if (form === 4) return `x ≤ ${lo} , ${hi} ≤ x`;
    }
  }
  // Higher degree roots approximation
  const roots = solvePolynomialRoots(degree, coeffs)
    .filter(r => Math.abs(r.im) < 1e-5)
    .map(r => r.re)
    .sort((a, b) => a - b);
  if (roots.length === 0) return 'No Real Roots';
  return `Roots: ${roots.map(r => r.toFixed(3)).join(', ')}`;
}

export class ScientificCalculatorFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.canvas = omniApp.boardManager.canvas;
    this.onToast = omniApp.showStatusToast;

    // Active Model: 'fx-991ex' (Casio ClassWiz) or 'fx-cg50' (Casio PRIZM)
    this.activeModel = localStorage.getItem('omniboard_calc_model') || 'fx-991ex';
    // Calculator mode: 'scientific' (Casio emulation) or 'simple' (basic arithmetic)
    this.calcMode = localStorage.getItem('omniboard_calc_mode') === 'simple' ? 'simple' : 'scientific';
    this.cwHistoryIndex = -1;
    this.cwResultCleared = false;
    this.qrOpen = false;
    this.recallOpen = false;
    this.resetOpen = false;
    this.engShift = 0;
    this.independentMemoryM = 0;
    this._fracIdCounter = 0;
    this.calcInputState = {
      tokens: [],
      cursor: { inFrac: false, inExp: false, inRad: false, index: 0 }
    };
    this.simpleState = {
      entry: '0',
      expr: '',
      acc: null,
      op: null,
      fresh: true,
      evaluated: false,
      error: false
    };

    this.visible = false;
    this.shiftActive = false;
    this.alphaActive = false;
    this.alphaLocked = false;
    this.stoPending = false;
    this.insertMode = false;
    this.undoStack = [];
    this.calcClipboard = '';
    this.angleUnit = 'Deg'; // 'Deg' | 'Rad' | 'Gra'
    this.fracDisplayMode = 'd/c'; // 'd/c' (improper) | 'ab/c' (mixed) | 'dec'

    this.activeAppId = 'runmat';
    this.menuOpen = false;
    this.menuCursorIdx = 0;

    // Authentic Casio fx-CG50 Setup Mode State (SHIFT + MENU)
    this.setupOpen = false;
    this.setupCursorIdx = 0;
    this.setupSettings = {
      inputOutput: 'Math', // 'Math' | 'Line'
      mode: 'Comp', // 'Comp' | 'Dec' | 'Hex' | 'Bin' | 'Oct'
      fracResult: 'd/c', // 'd/c' | 'ab/c'
      funcType: 'Y=', // 'Y=' | 'r=' | 'Parm' | 'X='
      drawType: 'Connect', // 'Connect' | 'Plot'
      derivative: 'Off', // 'On' | 'Off'
      angle: 'Deg', // 'Deg' | 'Rad' | 'Gra'
      complexMode: 'Real', // 'Real' | 'a+bi' | 'r∠θ'
      coord: 'On', // 'On' | 'Off'
      grid: 'Off', // 'On' | 'Line' | 'Off'
      axes: 'Scale', // 'On' | 'Scale' | 'Off'
      label: 'Off', // 'On' | 'Off'
      display: 'Norm1', // 'Fix0'..'Fix9' | 'Sci0'..'Sci9' | 'Norm1' | 'Norm2' | 'Eng'
      statWind: 'Auto', // 'Auto' | 'Manual'
      residList: 'None', // 'None' | 'List1'..'List6'
      dualScreen: 'Off', // 'Off' | 'G+G' | 'GtoT'
      simulGraph: 'Off', // 'On' | 'Off'
      simplify: 'Auto', // 'Auto' | 'Manual'
      q1q3: 'Std' // 'Std' | 'OnData'
    };

    // Authentic Casio fx-CG50 OPTN, VARS, and CATALOG (SHIFT + 4) Systems
    this.optnMenu = null; // null | 'root' | 'root-p2' | 'cplx' | 'calc' | 'matvct' | 'list' | 'hyprbl' | 'prob' | 'num' | 'num-p2' | 'angl' | 'esym'
    this.varsMenu = null; // null | 'root' | 'vwin' | 'stat' | 'grph' | 'tabl' | 'dyna'
    this.catalogOpen = false;
    this.catalogCursorIdx = 0;
    this.catalogFilter = 'All'; // 'All' | 'Calc' | 'Stat' | 'Matrix' | 'Cplx'

    // Run-Matrix OS State + F3: MAT/VCT Shell State
    this.runMatSubbar = 'root'; // 'root' | 'del' | 'math' | 'matvct-ops'
    this.runMatView = 'console'; // 'console' | 'mat-list' | 'mat-edit'
    this.matVctMode = 'mat'; // 'mat' | 'vct'
    this.selectedMatKey = 'A'; // 'A'..'F'
    this.matCursorRow = 0;
    this.matCursorCol = 0;

    this.matrices = {
      A: [[2, 1], [5, 3]],
      B: [[4, -1], [2, 3]],
      C: [[1, 0, 2], [0, 3, -1], [2, 1, 1]],
      D: [],
      E: [],
      F: [],
      Ans: [[1, 0], [0, 1]]
    };

    this.vectors = {
      A: [[3, 4, 2]],
      B: [[-2, 3, 4]],
      C: [[1, 0, -1]],
      D: [],
      E: [],
      F: []
    };

    this.confirmDialog = null;
    this.historyEntries = [
      {
        expr: '1/4 + 2_3/8',
        val: 2.625,
        displayMode: 'dec'
      }
    ];
    this.currentInput = '';
    this.lastNumericResult = 2.625;
    this.ansValue = 2.625;
    this.vars = {
      A: 0, B: 0, C: 0, D: 0, E: 0, F: 0,
      G: 0, H: 0, I: 0, J: 0, K: 0, L: 0,
      M: 0, N: 0, O: 0, P: 0, Q: 0, R: 0,
      S: 0, T: 0, U: 0, V: 0, W: 0, X: 2, Y: 0, Z: 0
    };

    // Section 3 (Task 37): Full Mode 2 (Statistics 6-List Editor, Plots, Regressions, Tests & Dist)
    this.statLists = {
      1: [10, 20, 30, 40, 50],
      2: [14, 29, 41, 56, 68],
      3: [5, 12, 18, 25, 32],
      4: [],
      5: [],
      6: []
    };
    this.statWindowColStart = 1; // Shows 3 lists at a time (1..3 or 4..6)
    this.statCursorList = 1;
    this.statCursorRow = 0;
    this.statSubView = 'lists'; // 'lists' | '1var' | '2var' | 'reg' | 'plot' | 'test' | 'dist'
    this.statBarMode = 'root'; // 'root' | 'grph' | 'calc' | 'reg' | 'dist'
    this.statPlotType = 'scatter'; // 'scatter' | 'hist' | 'box'
    this.statActiveReg = null;
    this.statTestConfig = { mu0: 25, sigma: 12 };
    this.statDistConfig = { type: 'NormCD', x: 1.96, mu: 0, sigma: 1, n: 10, p: 0.5 };

    // Section 2 (Task 36): Full Mode 5 (Graph), Mode 6 (Dyna Graph) & Mode 9 (Conic Graphs) State
    this.graphFuncs = {
      Y1: 'X^2 - 3',
      Y2: 'X - 1',
      Y3: '',
      Y4: ''
    };
    this.graphEnabled = { Y1: true, Y2: true, Y3: true, Y4: true };
    this.graphColors = { Y1: '#1d4ed8', Y2: '#dc2626', Y3: '#15803d', Y4: '#9333ea' };
    this.graphCursorSlot = 'Y1';
    this.graphSubView = 'plot'; // 'funcs' | 'plot' | 'vwin' | 'int-bounds'
    this.graphBarMode = 'root'; // 'root' | 'zoom' | 'gsolv'
    this.vWin = { xMin: -6.3, xMax: 6.3, xScale: 1, yMin: -3.5, yMax: 3.5, yScale: 1 };
    this.traceState = { active: false, fnKey: 'Y1', x: 0 };
    this.gSolvState = {
      type: null, // 'ROOT' | 'MAX' | 'MIN' | 'Y-ICPT' | 'ISCT' | 'INTG'
      points: [],
      idx: 0,
      intLower: -1,
      intUpper: 2,
      intVal: null
    };

    // Mode 6: Dyna Graph State
    this.dynaState = {
      expr: 'A*sin(X)',
      selPreset: 0,
      start: -2,
      end: 2,
      step: 0.5,
      currentA: 1,
      dir: 1,
      playing: true,
      speedMs: 260,
      subView: 'plot', // 'plot' | 'func' | 'set'
      timerId: null
    };

    // Mode 9: Conic Graphs State
    this.conicTemplates = [
      { id: 'parab-x', formula: 'X = A(Y−K)² + H', desc: 'Horizontal Parabola' },
      { id: 'parab-y', formula: 'Y = A(X−H)² + K', desc: 'Vertical Parabola' },
      { id: 'circle', formula: '(X−H)² + (Y−K)² = R²', desc: 'Circle (Center-Radius)' },
      { id: 'ellipse', formula: '(X−H)²/A² + (Y−K)²/B² = 1', desc: 'Ellipse' },
      { id: 'hyperbola', formula: '(X−H)²/A² − (Y−K)²/B² = 1', desc: 'Hyperbola' }
    ];
    this.conicConfig = {
      templateIdx: 3, // Default: Ellipse
      subView: 'select', // 'select' | 'params' | 'plot'
      A: 3,
      B: 2,
      H: 0,
      K: 0,
      R: 2.5,
      gSolvInfo: null // { label, x, y, drawLineX, drawAsym }
    };

    // Section 1 (Task 35): Full Equation OS State (Mode A: Simul 2..6, Poly Deg 2..4, Solver)
    this.eqnSubMode = 'menu'; // 'menu' | 'simul' | 'poly' | 'solver'
    this.simulUnknowns = 2; // 2..6
    this.simulGrid = [
      [2, 3, 13, 0, 0, 0, 0],
      [4, -1, 5, 0, 0, 0, 0],
      [1, 1, 2, 9, 0, 0, 0],
      [0, 1, 0, 1, 4, 0, 0],
      [0, 0, 1, 0, 1, 3, 0],
      [0, 0, 0, 1, 0, 1, 2]
    ];
    this.simulSolved = null;

    this.polyDegree = 2; // 2 | 3 | 4
    this.polyGrid = {
      2: [1, -5, 6],
      3: [1, -6, 11, -6],
      4: [1, 0, -5, 0, 4]
    };
    this.polySolved = null;

    this.solverEqStr = 'X^3 - 2*X = 5';
    this.solverSeedX = 2;
    this.solverResult = null;

    // Section 4 (Task 38): Mode 7 — Multi-Function Table State (Y1..Y3, Derivative Column, Set, Plot)
    this.tableConfig = {
      subView: 'funcs', // 'funcs' | 'set' | 'table' | 'plot'
      Y1: 'X^2 - 2*X',
      Y2: '2*X + 1',
      Y3: '',
      enabled: { Y1: true, Y2: true, Y3: false },
      cursorSlot: 'Y1',
      showDeriv: true,
      start: -2,
      end: 5,
      step: 1,
      customXList: null,
      plotConnected: true
    };

    // Section 4 (Task 38): Mode 8 — Recursion State (Explicit an, 2-Term an+1, 3-Term Fibonacci an+2)
    this.recurConfig = {
      subView: 'func', // 'func' | 'set' | 'table' | 'plot'
      type: 'an+1', // 'an' | 'an+1' | 'an+2'
      exprAn: '2*n + 1',
      exprAn1: '0.5*an + 2',
      exprAn2: 'an1 + an', // Fibonacci default!
      nStart: 1,
      nEnd: 8,
      a1: 1,
      a2: 1,
      showSum: true,
      plotMode: 'web' // 'web' (Cobweb Phase Plot) | 'seq'
    };

    // Section 3 (Task 37): Full Mode 4 — Spreadsheet (26 Rows × 6 Columns A..F = 156 Cells + Formula Engine)
    this.sheetRows = 26;
    this.sheetCols = 6; // A, B, C, D, E, F
    this.sheetRaw = {
      A1: '12', B1: '24', C1: '=A1+B1',
      A2: '15', B2: '30', C2: '=A2+B2',
      A3: '18', B3: '36', C3: '=A3+B3',
      A4: '=SUM(A1:A3)', B4: '=SUM(B1:B3)', C4: '=MEAN(C1:C3)'
    };
    this.sheetCursor = { r: 0, c: 0 }; // A1
    this.sheetFillMode = false;

    // (Conic Graphs state initialized in Section 2 block above)

    // Section 4 (Task 38): Mode C — Complete Financial Suite State (Menu, Simple, Compound TVM, Cash Flow, Amortization, Convert)
    this.finConfig = {
      subMode: 'menu', // 'menu' | 'smpl' | 'cmpd' | 'cash' | 'amrt' | 'cnvt'
      daysMode: 365,
      smplDays: 90,
      n: 36,
      I: 6.0,
      PV: -12000,
      PMT: 365.06,
      FV: 0,
      PY: 12,
      CY: 12,
      lastSolvedKey: 'PMT',
      cashRate: 8.0,
      cashFlows: [-5000, 1800, 2200, 2500, 1500],
      PM1: 1,
      PM2: 12,
      cnvtN: 12,
      cnvtI: 6.0
    };

    // Section 5 (Task 39): Mode 3 — eActivity Multi-Strip Worksheet State
    this.eActStrips = [
      { type: 'text', content: 'Physics & Complex Notes' },
      { type: 'cplx', expr: '(3+4i)*(1-2i)' },
      { type: 'cplx', expr: 'pol(3+4i)' },
      { type: 'calc', expr: 'integrate(X^2, 0, 3)' }
    ];
    this.eActState = {
      strips: [
        { type: 'text', text: 'Physics & Complex Notes' },
        { type: 'cplx', expr: '(3+4i)*(1-2i)' },
        { type: 'cplx', expr: 'pol(3+4i)' },
        { type: 'calc', expr: 'integrate(X^2, 0, 3)' }
      ]
    };

    // Section 5 (Task 39): Mode B — Program & Base-N State
    this.baseNState = {
      subView: 'prgm-list', // 'prgm-list' | 'prgm-edit' | 'prgm-run'
      activePrgmIdx: 0,
      programs: [
        { name: 'QUADSOLV', code: '?→A : ?→B : ?→C : (-B + √(B^2 - 4*A*C))/(2*A)→X : X◢' },
        { name: 'HERON', code: '?→A : ?→B : ?→C : (A+B+C)/2→S : √(S*(S-A)*(S-B)*(S-C))→X : X◢' },
        { name: 'PROJCTL', code: '?→U : ?→T : (U^2*sin(2*T))/9.8→R : R◢' }
      ],
      prgmInputs: { A: 1, B: -5, C: 6 },
      prgmOutputs: [{ label: 'X1', val: 3 }, { label: 'X2', val: 2 }]
    };
    this.progBaseNConfig = {
      subMode: 'prgm-list',
      selectedIdx: 0,
      programs: this.baseNState.programs,
      baseMode: 10,
      baseExpr: '42 and 15',
      baseResult: 10
    };

    // Section 5 (Task 39): Mode D — E-CON4 Sensor Simulator State
    this.econState = {
      subView: 'main', // 'main' | 'graph'
      sensorIdx: 0,
      sensors: [
        { name: 'Optical Distance / Motion', unit: 'm', fn: (t) => 1.5 * Math.cos(2.4 * t) },
        { name: 'Voltage Sensor (±10V)', unit: 'V', fn: (t) => 5.0 * Math.exp(-0.6 * t) },
        { name: 'Microphone Sound Wave', unit: 'mV', fn: (t) => Math.sin(10 * t) },
        { name: 'Temperature Probe', unit: '°C', fn: (t) => 22 + 4 * Math.sin(0.5 * t) }
      ],
      sampledT: [],
      sampledY: [],
      hasSampled: false
    };
    this.econConfig = this.econState;

    // Section 5 (Task 39): Mode G — System Settings State
    this.sysState = {
      subView: 'main',
      contrast: 7,
      themeIdx: 0,
      themes: [
        { name: 'Standard Emerald Gray', bg: '#e6ebe8', fg: '#0f172a' },
        { name: 'Paper Daylight White', bg: '#f8fafc', fg: '#020617' },
        { name: 'High Contrast Amber', bg: '#1c1917', fg: '#fbbf24' }
      ]
    };
    this.sysConfig = {
      subView: 'main', // 'main' | 'disp' | 'ver'
      contrast: 100, // 70..130%
      brightness: 100 // 75..120%
    };

    this.initClassWizState();
    injectCalculatorStyles();
    this.injectCalculatorTriggers();
    this.buildCalculatorWindow();
    this.bindDragAnd8WayResize();
    this.bindPCKeyboardSupport();
    this.renderOSDisplay();
  }

  injectCalculatorTriggers() {
    document.getElementById('btn-more-sci-calc')?.remove();

    const topBarRight = document.querySelector('#top-bar .top-bar-right');
    if (topBarRight && !document.getElementById('btn-top-sci-calc')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-top-sci-calc';
      btn.className = 'top-pill-btn';
      btn.title = 'Scientific & Graphing Calculator (Alt+K)';
      btn.innerHTML = `<span class="pill-btn-icon">${CALC_SVG}</span><span>Calculator</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleCalculator();
      });
      const anchorEl =
        document.getElementById('btn-presentation-mode') ||
        document.getElementById('btn-top-hamburger') ||
        null;
      topBarRight.insertBefore(btn, anchorEl);
    }

    window.addEventListener('keydown', (e) => {
      if (e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.toggleCalculator();
      }
    });
  }

  toggleCalculator(forceState = null) {
    this.visible = typeof forceState === 'boolean' ? forceState : !this.visible;
    this.winEl?.classList.toggle('hidden', !this.visible);
    document.getElementById('btn-top-sci-calc')?.classList.toggle('active', Boolean(this.visible));
    if (this.visible) {
      this.renderOSDisplay();
    }
    this.emitLiveCalculatorState(true);
  }

  emitLiveCalculatorState(force = false) {
    if (this.isApplyingRemoteCalc) return;
    const now = performance.now();
    if (!force && now - (this.lastCalcEmitTime || 0) < 35) return;
    this.lastCalcEmitTime = now;

    this.app.scientificCalculator = this;
    const rect = this.winEl?.getBoundingClientRect();

    window.dispatchEvent(
      new CustomEvent('omni:calc-live-state', {
        detail: {
          visible: Boolean(this.visible),
          model: this.activeModel,
          mode: this.calcMode,
          simpleState: this.calcMode === 'simple' ? { ...this.simpleState } : null,
          left: rect ? Math.round(rect.left) : 96,
          top: rect ? Math.round(rect.top) : 52,
          width: rect ? Math.round(rect.width) : (this.calcMode === 'simple' ? 340 : (this.activeModel === 'fx-991ex' ? 460 : 480)),
          height: rect ? Math.round(rect.height) : (this.calcMode === 'simple' ? 540 : (this.activeModel === 'fx-991ex' ? 740 : 820)),
          activeAppId: this.activeAppId,
          menuOpen: this.menuOpen,
          menuCursorIdx: this.menuCursorIdx,
          setupOpen: this.setupOpen,
          setupCursorIdx: this.setupCursorIdx,
          setupSettings: this.setupSettings,
          angleUnit: this.angleUnit,
          fracDisplayMode: this.fracDisplayMode,
          shiftActive: this.shiftActive,
          alphaActive: this.alphaActive,
          currentInput: this.currentInput,
          historyEntries: this.historyEntries.slice(-4),
          graphFuncs: this.graphFuncs,
          graphEnabled: this.graphEnabled,
          graphSubView: this.graphSubView,
          vWin: this.vWin,
          traceState: this.traceState,
          gSolvState: this.gSolvState,
          eqnSubMode: this.eqnSubMode,
          simulUnknowns: this.simulUnknowns,
          simulGrid: this.simulGrid,
          simulSolved: this.simulSolved,
          polyDegree: this.polyDegree,
          polyGrid: this.polyGrid,
          polySolved: this.polySolved,
          statLists: this.statLists,
          statSubView: this.statSubView,
          tableConfig: this.tableConfig,
          recurConfig: this.recurConfig,
          conicConfig: this.conicConfig
        }
      })
    );
  }

  applyRemoteCalculatorState(payload) {
    if (!payload) return;
    this.isApplyingRemoteCalc = true;
    try {
      this.visible = Boolean(payload.visible);
      this.winEl?.classList.toggle('hidden', !this.visible);
      if (!this.visible) return;

      if (payload.model && payload.model !== this.activeModel) {
        this.switchCalculatorModel(payload.model);
      }

      const desiredMode = payload.mode === 'simple' ? 'simple' : 'scientific';
      if (desiredMode !== this.calcMode) {
        this.calcMode = desiredMode;
        try { localStorage.setItem('omniboard_calc_mode', desiredMode); } catch (_) {}
        this.buildCalculatorWindow();
        this.bindDragAnd8WayResize();
      }
      if (payload.simpleState) {
        this.simpleState = { ...this.simpleState, ...payload.simpleState };
      }

      if (this.winEl && typeof payload.left === 'number') {
        Object.assign(this.winEl.style, {
          left: `${payload.left}px`,
          top: `${payload.top}px`,
          width: `${payload.width || (this.calcMode === 'simple' ? 340 : (this.activeModel === 'fx-991ex' ? 460 : 480))}px`,
          height: `${payload.height || (this.calcMode === 'simple' ? 540 : (this.activeModel === 'fx-991ex' ? 740 : 820))}px`
        });
      }

      const syncKeys = [
        'activeAppId', 'menuOpen', 'menuCursorIdx', 'setupOpen', 'setupCursorIdx', 'setupSettings',
        'angleUnit', 'fracDisplayMode',
        'shiftActive', 'alphaActive', 'currentInput', 'historyEntries',
        'graphFuncs', 'graphEnabled', 'graphSubView', 'vWin', 'traceState', 'gSolvState',
        'eqnSubMode', 'simulUnknowns', 'simulGrid', 'simulSolved',
        'polyDegree', 'polyGrid', 'polySolved', 'statLists', 'statSubView',
        'tableConfig', 'recurConfig', 'conicConfig'
      ];
      syncKeys.forEach((k) => {
        if (payload[k] !== undefined) this[k] = payload[k];
      });

      this.mainMenuEl?.classList.toggle('hidden', !this.menuOpen);
      if (this.menuOpen) this.renderMainMenuTiles();
      this.syncStatusIndicators();
      const appObj = CG50_MENU_APPS.find((a) => a.id === this.activeAppId);
      const appNameEl = this.winEl?.querySelector('#cg-stat-appname');
      if (appNameEl && appObj) appNameEl.textContent = appObj.title;
      this.renderOSDisplay();
    } finally {
      this.isApplyingRemoteCalc = false;
    }
  }

  switchCalculatorModel(modelId) {
    if (!['fx-991ex', 'fx-cg50', 'simple'].includes(modelId)) return;
    if (modelId === 'simple') {
      this.calcMode = 'simple';
    } else {
      this.calcMode = 'scientific';
      this.activeModel = modelId;
      try {
        localStorage.setItem('omniboard_calc_model', modelId);
      } catch (_) {}
    }
    try {
      localStorage.setItem('omniboard_calc_mode', this.calcMode);
    } catch (_) {}
    this.buildCalculatorWindow();
    this.bindDragAnd8WayResize();
    this.renderOSDisplay();
    this.emitLiveCalculatorState(true);
    if (this.onToast) {
      this.onToast(
        modelId === 'simple'
          ? 'Switched to Simple Calculator'
          : `Switched to Casio ${modelId === 'fx-991ex' ? 'fx-991EX ClassWiz' : 'fx-CG50 PRIZM'}`
      );
    }
  }

  buildClassWizHtml() {
    return `
      <!-- 8-Way Shape Resize Handles -->
      <div class="omni-calc-resize-handle n" data-resize-dir="n"></div>
      <div class="omni-calc-resize-handle s" data-resize-dir="s"></div>
      <div class="omni-calc-resize-handle e" data-resize-dir="e"></div>
      <div class="omni-calc-resize-handle w" data-resize-dir="w"></div>
      <div class="omni-calc-resize-handle nw" data-resize-dir="nw"></div>
      <div class="omni-calc-resize-handle ne" data-resize-dir="ne"></div>
      <div class="omni-calc-resize-handle sw" data-resize-dir="sw"></div>
      <div class="omni-calc-resize-handle se" data-resize-dir="se"></div>

      <!-- Top Bezel Header with Solar Panel and Model Switcher -->
      <div class="cg-bezel-header" data-calc-drag-handle>
        <div style="display:flex;align-items:center;gap:4px;">
          <span class="cg-brand-title">CASIO</span>
          <div class="cw-model-switcher" title="Switch Calculator Layout">
            <button type="button" class="cw-model-pill active" data-switch-model="fx-991ex">fx-991EX</button>
            <button type="button" class="cw-model-pill" data-switch-model="fx-cg50">fx-CG50</button>
            <button type="button" class="cw-model-pill" data-switch-model="simple" title="Basic everyday calculator">Simple</button>
          </div>
        </div>
        <div style="display:inline-flex;align-items:center;gap:5px;">
          <div class="cw-solar-cell" title="TWO WAY POWER (Solar + Battery)"></div>
          <button type="button" class="omni-3d-btn" data-top-act="deg-rad" title="Toggle Deg / Rad / Gra">${this.angleUnit}</button>
          <button type="button" class="omni-3d-btn" data-top-act="stamp" title="Stamp Calculation onto Board" style="display:inline-flex;align-items:center;gap:3px;">${VECTOR_ICONS.pin}<span>Stamp</span></button>
          <button type="button" class="omni-3d-btn danger" data-top-act="close" title="Close Calculator (Alt+K)">✕</button>
        </div>
      </div>

      <!-- High-Resolution Monochrome ClassWiz Dot-Matrix LCD Screen -->
      <div class="cw-lcd-bezel">
        <div class="cw-lcd-screen">
          <div id="cw-lcd-topbar" class="cw-lcd-topbar">
            <span id="cw-ind-shift" class="cw-ind cw-ind-badge ${this.shiftActive ? 'active' : ''}">S</span>
            <span id="cw-ind-alpha" class="cw-ind cw-ind-badge ${this.alphaActive ? 'active' : ''}">A</span>
            <span id="cw-ind-m" class="cw-ind ${(this.vars?.M || 0) !== 0 || (this.independentMemoryM || 0) !== 0 ? 'active' : ''}">M</span>
            <span id="cw-ind-sto" class="cw-ind cw-ind-badge ${this.stoPending ? 'active' : ''}">STO</span>
            <span id="cw-ind-angle" class="cw-ind active">${this.angleUnit === 'Rad' ? 'R' : (this.angleUnit === 'Gra' ? 'G' : 'D')}</span>
            <span id="cw-ind-fix" class="cw-ind ${this.setupSettings?.display?.startsWith('Fix') ? 'active' : ''}">FIX</span>
            <span id="cw-ind-sci" class="cw-ind ${this.setupSettings?.display?.startsWith('Sci') ? 'active' : ''}">SCI</span>
            <span id="cw-ind-math" class="cw-ind ${(this.setupSettings?.inputOutput || 'Math') === 'Math' ? 'active' : ''}">Math</span>
            <span class="cw-ind active">√d</span>
            <span id="cw-ind-arrows" class="cw-ind ${this.historyEntries.length > 0 ? 'active' : ''}" style="margin-left:auto;">
              ▲▼
            </span>
          </div>
          <div id="cw-lcd-body" class="cw-lcd-body">
            <!-- Populated dynamically by renderClassWizDisplay() -->
          </div>
        </div>
      </div>

      <!-- Control Deck: SHIFT / ALPHA + Silver D-Pad + MENU / ON -->
      <div class="cw-control-deck">
        <div class="cw-key-cell">
          <div class="cw-above-row"></div>
          <button type="button" class="cw-btn shift-gold-text" data-act="shift"><span>SHIFT</span></button>
        </div>
        <div class="cw-key-cell">
          <div class="cw-above-row"></div>
          <button type="button" class="cw-btn alpha-pink-text" data-act="alpha"><span>ALPHA</span></button>
        </div>

        <div class="cw-silver-dpad">
          <span></span>
          <button type="button" class="cw-dpad-dir up" data-act="dpad:up" title="Up / Previous Expression">▲</button>
          <span></span>
          <button type="button" class="cw-dpad-dir left" data-act="dpad:left" title="Left / Edit Expression">◀</button>
          <div class="cw-dpad-center">REPLAY</div>
          <button type="button" class="cw-dpad-dir right" data-act="dpad:right" title="Right / Edit Expression">▶</button>
          <span></span>
          <button type="button" class="cw-dpad-dir down" data-act="dpad:down" title="Down / Next Expression">▼</button>
          <span></span>
        </div>

        <div class="cw-key-cell">
          <div class="cw-above-row"><span class="cw-leg-s">SET UP</span></div>
          <button type="button" class="cw-btn dark-key" data-act="menu" data-shift="setup"><span>MENU</span></button>
        </div>
        <div class="cw-key-cell">
          <div class="cw-above-row"></div>
          <button type="button" class="cw-btn dark-key" data-act="on"><span>ON</span></button>
        </div>
      </div>

      <!-- 6×4 Scientific Keys Grid (top band + 3 rows, blank cells under D-pad) -->
      <div class="cw-sci-grid">
        ${CW_SCI_KEYS.map((k) => (k.blank ? '<div class="cw-key-cell cw-key-blank" aria-hidden="true"></div>' : renderCwKeyCell(k, 'dark-key'))).join('')}
      </div>

      <!-- 4×5 Numeric & Operator Pad -->
      <div class="cw-num-grid">
        ${CW_NUM_KEYS.map((k) => renderCwKeyCell(k, 'white-num')).join('')}
      </div>
    `;
  }

  buildFxCG50Html() {
    // 1. Top F1–F6 Metallic Round Keys
    const fKeysMeta = [
      { f: 'F1', top: 'Trace' },
      { f: 'F2', top: 'Zoom' },
      { f: 'F3', top: 'V-Window' },
      { f: 'F4', top: 'Sketch' },
      { f: 'F5', top: 'G-Solv' },
      { f: 'F6', top: 'G↔T' }
    ];

    // 2. Control Deck Left (2 rows × 4 cols; cols 5–6 hold the circular silver D-Pad)
    const controlLeftKeys = [
      { main: 'SHIFT', sLbl: '', aLbl: '', cls: 'shift-gold-text', act: 'shift' },
      { main: 'OPTN', sLbl: '', aLbl: '', cls: 'dark-key', act: 'optn' },
      { main: 'VARS', sLbl: 'PRGM', aLbl: '', cls: 'dark-key', act: 'vars', shiftAct: 'app:B' },
      { main: 'MENU', sLbl: 'SET UP', aLbl: '', cls: 'dark-key', act: 'menu', shiftAct: 'setup' },

      { main: 'ALPHA', sLbl: 'A-LOCK', aLbl: '', cls: 'alpha-pink-text', act: 'alpha', shiftAct: 'alpha-lock' },
      { main: '<i>x</i>²', sLbl: '√', aLbl: '<i>r</i>', cls: 'dark-key', act: 'ins:^2', shiftAct: 'ins:sqrt(', alphaAct: 'var:R' },
      { main: '∧', sLbl: '<sup><i>x</i></sup>√', aLbl: '<i>θ</i>', cls: 'dark-key', act: 'ins:^', shiftAct: 'ins:^(1/', alphaAct: 'var:θ' },
      { main: 'EXIT', sLbl: 'QUIT', aLbl: '', cls: 'dark-key', act: 'exit', shiftAct: 'menu' }
    ];

    // 3. Scientific Rows (2 rows × 6 cols matching Image 3)
    const sciKeys = [
      { main: 'X,θ,T', sLbl: '∠', aLbl: 'A', act: 'ins:X', shiftAct: 'ins:∠', alphaAct: 'var:A' },
      { main: 'log', sLbl: '10<sup><i>x</i></sup>', aLbl: 'B', act: 'ins:log10(', shiftAct: 'ins:10^(', alphaAct: 'var:B' },
      { main: 'ln', sLbl: '<i>e</i><sup><i>x</i></sup>', aLbl: 'C', act: 'ins:ln(', shiftAct: 'ins:exp(', alphaAct: 'var:C' },
      { main: 'sin', sLbl: 'sin⁻¹', aLbl: 'D', act: 'ins:sin(', shiftAct: 'ins:asin(', alphaAct: 'var:D' },
      { main: 'cos', sLbl: 'cos⁻¹', aLbl: 'E', act: 'ins:cos(', shiftAct: 'ins:acos(', alphaAct: 'var:E' },
      { main: 'tan', sLbl: 'tan⁻¹', aLbl: 'F', act: 'ins:tan(', shiftAct: 'ins:atan(', alphaAct: 'var:F' },

      {
        main: `<span class="cg-ico-frac"><span>■</span><span>□</span></span>`,
        sLbl: '■ □/□',
        aLbl: 'G',
        act: 'frac',
        shiftAct: 'mixed-frac',
        alphaAct: 'var:G'
      },
      { main: 'S↔D', sLbl: '𝑎 b/c↔d/c', aLbl: 'H', act: 'toggle-sd', shiftAct: 'toggle-mixed', alphaAct: 'var:H' },
      { main: '(', sLbl: '³√', aLbl: 'I', act: 'ins:(', shiftAct: 'ins:cbrt(', alphaAct: 'var:I' },
      { main: ')', sLbl: '<i>x</i>⁻¹', aLbl: 'J', act: 'ins:)', shiftAct: 'ins:^(-1)', alphaAct: 'var:J' },
      { main: ',', sLbl: '∫dx', aLbl: 'K', act: 'ins:,', shiftAct: 'ins:integrate(', alphaAct: 'var:K' },
      { main: '→', sLbl: 'd/dx', aLbl: 'L', act: 'sto-mode', shiftAct: 'ins:deriv(', alphaAct: 'var:L' }
    ];

    // 4. Contoured White Lower Number Pad (4 rows × 5 cols matching Image 3)
    const numKeys = [
      { main: '7', sLbl: 'CAPTURE', aLbl: 'M', cls: 'white-num', act: 'ins:7', shiftAct: 'stamp', alphaAct: 'var:M' },
      { main: '8', sLbl: 'CLIP', aLbl: 'N', cls: 'white-num', act: 'ins:8', shiftAct: 'clip', alphaAct: 'var:N' },
      { main: '9', sLbl: 'PASTE', aLbl: 'O', cls: 'white-num', act: 'ins:9', shiftAct: 'paste', alphaAct: 'var:O' },
      { main: 'DEL', sLbl: 'INS', aLbl: 'UNDO', cls: 'blue-del-ac', act: 'del', shiftAct: 'ins-toggle', alphaAct: 'undo' },
      { main: 'AC<sup>/ON</sup>', sLbl: 'OFF', aLbl: '', cls: 'blue-del-ac', act: 'ac', shiftAct: 'close' },

      { main: '4', sLbl: 'CATALOG', aLbl: 'P', cls: 'white-num', act: 'ins:4', shiftAct: 'catalog', alphaAct: 'var:P' },
      { main: '5', sLbl: 'FORMAT', aLbl: 'Q', cls: 'white-num', act: 'ins:5', shiftAct: 'format', alphaAct: 'var:Q' },
      { main: '6', sLbl: '', aLbl: 'R', cls: 'white-num', act: 'ins:6', alphaAct: 'var:R' },
      { main: '×', sLbl: '{', aLbl: 'S', cls: 'white-num', act: 'ins:*', shiftAct: 'ins:{', alphaAct: 'var:S' },
      { main: '÷', sLbl: '}', aLbl: 'T', cls: 'white-num', act: 'ins:÷', shiftAct: 'ins:}', alphaAct: 'var:T' },

      { main: '1', sLbl: 'List', aLbl: 'U', cls: 'white-num', act: 'ins:1', shiftAct: 'app:2', alphaAct: 'var:U' },
      { main: '2', sLbl: 'Mat', aLbl: 'V', cls: 'white-num', act: 'ins:2', shiftAct: 'app:mat', alphaAct: 'var:V' },
      { main: '3', sLbl: '<i>x</i>!', aLbl: 'W', cls: 'white-num', act: 'ins:3', shiftAct: 'ins:!', alphaAct: 'var:W' },
      { main: '+', sLbl: '[', aLbl: 'X', cls: 'white-num', act: 'ins:+', shiftAct: 'ins:[', alphaAct: 'var:X' },
      { main: '−', sLbl: ']', aLbl: 'Y', cls: 'white-num', act: 'ins:-', shiftAct: 'ins:]', alphaAct: 'var:Y' },

      { main: '0', sLbl: '<i>i</i>', aLbl: 'Z', cls: 'white-num', act: 'ins:0', shiftAct: 'ins:i', alphaAct: 'var:Z' },
      { main: '•', sLbl: '=', aLbl: 'SPACE', cls: 'white-num', act: 'ins:.', shiftAct: 'ins:=', alphaAct: 'ins: ' },
      { main: '×10<sup><i>x</i></sup>', sLbl: 'π', aLbl: '”', cls: 'white-num', act: 'ins:*10^(', shiftAct: 'ins:pi', alphaAct: 'ins:”' },
      { main: '(−)', sLbl: 'Ans', aLbl: '', cls: 'white-num', act: 'ins:-', shiftAct: 'ins:Ans' },
      { main: 'EXE', sLbl: '↵', aLbl: '', cls: 'white-exe', act: 'exe', shiftAct: 'exe' }
    ];

    const renderKeyCell = (k, defaultCls = 'dark-key') => `
      <div class="cg-key-cell">
        <div class="cg-above-row">
          <span class="cg-leg-s">${k.sLbl || ''}</span>
          <span class="cg-leg-a">${k.aLbl || ''}</span>
        </div>
        <button
          type="button"
          class="cg-btn ${k.cls || defaultCls}"
          data-act="${k.act}"
          data-shift="${k.shiftAct || k.act}"
          data-alpha="${k.alphaAct || k.act}"
        >
          <span>${k.main}</span>
        </button>
      </div>
    `;

    return `
      <!-- 8-Way Shape Resize Handles -->
      <div class="omni-calc-resize-handle n" data-resize-dir="n"></div>
      <div class="omni-calc-resize-handle s" data-resize-dir="s"></div>
      <div class="omni-calc-resize-handle e" data-resize-dir="e"></div>
      <div class="omni-calc-resize-handle w" data-resize-dir="w"></div>
      <div class="omni-calc-resize-handle nw" data-resize-dir="nw"></div>
      <div class="omni-calc-resize-handle ne" data-resize-dir="ne"></div>
      <div class="omni-calc-resize-handle sw" data-resize-dir="sw"></div>
      <div class="omni-calc-resize-handle se" data-resize-dir="se"></div>

      <!-- Top Bezel Header -->
      <div class="cg-bezel-header" data-calc-drag-handle>
        <div style="display:flex;align-items:center;gap:4px;">
          <span class="cg-brand-title">CASIO</span>
          <div class="cw-model-switcher" title="Switch Calculator Layout">
            <button type="button" class="cw-model-pill" data-switch-model="fx-991ex">fx-991EX</button>
            <button type="button" class="cw-model-pill active" data-switch-model="fx-cg50">fx-CG50</button>
            <button type="button" class="cw-model-pill" data-switch-model="simple" title="Basic everyday calculator">Simple</button>
          </div>
        </div>
        <div style="display:inline-flex;align-items:center;gap:4px;">
          <button type="button" class="omni-3d-btn" data-top-act="deg-rad" title="Toggle Deg / Rad / Gra">Deg</button>
          <button type="button" class="omni-3d-btn" data-top-act="toggle-sd" title="Toggle Fraction / Decimal (F↔D / S↔D)">F↔D</button>
          <button type="button" class="omni-3d-btn" data-top-act="stamp" title="Stamp Calculation onto Board" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.pin}<span>Stamp</span></button>
          <button type="button" class="omni-3d-btn danger" data-top-act="close" title="Close Calculator (Alt+K)">✕</button>
        </div>
      </div>

      <!-- High-Res Color LCD Screen -->
      <div class="cg-lcd-bezel">
        <div class="cg-lcd-screen">
          <!-- Authentic Casio Top Status Bar -->
          <div class="cg-statusbar">
            <div class="cg-status-left">
              <span class="cg-bat-icon" title="Battery Full"></span>
              <span id="cg-stat-shift" class="cg-stat-box hidden active-shift">S</span>
              <span id="cg-stat-alpha" class="cg-stat-box hidden active-alpha">A</span>
              <span id="cg-stat-io" class="cg-stat-box">Math</span>
              <span id="cg-stat-angle" class="cg-stat-box">Deg</span>
              <span id="cg-stat-disp" class="cg-stat-box">Norm1</span>
              <span id="cg-stat-frac" class="cg-stat-box" style="cursor:pointer;" title="Click to toggle Fraction / Decimal (F↔D)">d/c</span>
              <span id="cg-stat-cplx" class="cg-stat-box">Real</span>
              <span id="cg-stat-mem" class="cg-stat-box hidden" title="Independent Memory">M</span>
            </div>
            <span id="cg-stat-appname" style="font-size:8.5px;">Run-Matrix</span>
          </div>

          <!-- Active OS App Viewport -->
          <div class="cg-lcd-body">
            <div id="cg-os-viewport" style="flex:1;display:flex;flex-direction:column;overflow:hidden;"></div>
            <div class="cg-right-scroll-track"></div>

            <!-- Authentic Casio Double-Bordered Confirmation Dialog (Image 4) -->
            <div id="cg-confirm-modal" class="cg-confirm-dialog hidden">
              <div id="cg-confirm-title" style="margin-bottom:8px;">Delete All?</div>
              <div style="padding-left:22px;">Yes:[F1]</div>
              <div style="padding-left:22px;">No :[F6]</div>
            </div>
          </div>

          <!-- Bottom F1–F6 Inverted Soft-Key Labels Bar -->
          <div id="cg-softkey-bar" class="cg-softkey-bar"></div>

          <!-- 4×3 Paged Color MAIN MENU Overlay (Supports Rows 1–3 [1..C] & Rows 2–4 [5..G] like real fx-CG50!) -->
          <div id="cg-main-menu" class="cg-main-menu-overlay hidden">
            <div class="cg-menu-header">MAIN MENU</div>
            <div class="cg-menu-body-wrap">
              <div id="cg-menu-grid-12" class="cg-menu-grid-12"></div>
              <div id="cg-menu-page-rail" class="cg-menu-page-rail" title="Click or use Up/Down arrows to view rows 1–3 vs 2–4">
                <span id="cg-rail-up">▲</span>
                <span id="cg-rail-down">▼</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Row 1: Metallic F1–F6 Function Keys -->
      <div class="cg-fkeys-row">
        ${fKeysMeta
          .map(
            (fk, i) => `
          <div class="cg-fkey-slot">
            <span class="cg-fkey-top-lbl">${fk.top}</span>
            <button type="button" class="cg-fkey-btn" data-act="fkey:${i + 1}">${fk.f}</button>
          </div>
        `
          )
          .join('')}
      </div>

      <!-- Control Deck: SHIFT/OPTN/VARS/MENU + ALPHA/x²/^/EXIT + Circular Silver D-Pad -->
      <div class="cg-control-deck">
        ${controlLeftKeys.slice(0, 4).map((k) => renderKeyCell(k)).join('')}

        <div class="cg-silver-dpad">
          <span></span>
          <button type="button" class="cg-dpad-dir" data-act="dpad:up" title="Up">▲</button>
          <span></span>
          <button type="button" class="cg-dpad-dir" data-act="dpad:left" title="Left">◀</button>
          <span></span>
          <button type="button" class="cg-dpad-dir" data-act="dpad:right" title="Right">▶</button>
          <span></span>
          <button type="button" class="cg-dpad-dir" data-act="dpad:down" title="Down">▼</button>
          <span></span>
        </div>

        ${controlLeftKeys.slice(4, 8).map((k) => renderKeyCell(k)).join('')}
      </div>

      <!-- 2×6 Scientific Function Keys -->
      <div class="cg-sci-grid">
        ${sciKeys.map((k) => renderKeyCell(k, 'dark-key')).join('')}
      </div>

      <!-- 4×5 White Contoured Number & Operator Pad -->
      <div class="cg-num-grid">
        ${numKeys.map((k) => renderKeyCell(k, 'white-num')).join('')}
      </div>
    `;
  }

  buildCalculatorWindow() {
    const existing = document.getElementById('omni-sci-calc-window');
    const wasVisible = existing ? !existing.classList.contains('hidden') : this.visible;
    const wasSimple = existing ? existing.classList.contains('mode-simple') : false;
    let prevLeft = null;
    let prevTop = null;
    let prevW = null;
    let prevH = null;
    if (existing) {
      const rect = existing.getBoundingClientRect();
      prevLeft = rect.left;
      prevTop = rect.top;
      if (rect.width >= 300 && rect.height >= 450) {
        prevW = rect.width;
        prevH = rect.height;
      }
    }
    existing?.remove();

    const isSimple = this.calcMode === 'simple';
    const win = document.createElement('div');
    win.id = 'omni-sci-calc-window';
    win.className = `omni-calc-window ${isSimple ? 'mode-simple' : (this.activeModel === 'fx-991ex' ? 'model-fx991ex' : 'model-fx-cg50')} ${wasVisible ? '' : 'hidden'}`;

    const fitToViewport = (w, h) => {
      const vw = window.innerWidth || 1200;
      const vh = window.innerHeight || 900;
      return {
        w: Math.min(w, vw - 16),
        h: Math.min(h, vh - 16),
        vw,
        vh
      };
    };
    let sized;

    if (isSimple) {
      win.innerHTML = this.buildSimpleHtml();
      sized = fitToViewport((wasSimple && prevW) ? prevW : 340, (wasSimple && prevH) ? prevH : 540);
    } else if (this.activeModel === 'fx-991ex') {
      win.innerHTML = this.buildClassWizHtml();
      sized = fitToViewport((!wasSimple && prevW) ? prevW : 460, (!wasSimple && prevH) ? prevH : 740);
    } else {
      win.innerHTML = this.buildFxCG50Html();
      sized = fitToViewport((!wasSimple && prevW) ? prevW : 480, (!wasSimple && prevH) ? prevH : 820);
    }
    win.style.width = `${Math.round(sized.w)}px`;
    win.style.height = `${Math.round(sized.h)}px`;
    // On small phone viewports the fitted size can be below the desktop CSS
    // min-width/min-height; relax those minimums so the window really fits.
    const minW = isSimple ? 300 : 360;
    const minH = isSimple ? 460 : 560;
    win.style.minWidth = sized.w < minW ? '0' : '';
    win.style.minHeight = sized.h < minH ? '0' : '';

    // Clamp the window inside the viewport on first build too (default left/top
    // is 96/52 in CSS), so a viewport shorter than the default height never
    // clips the bottom keypad rows off-screen and out of reach of pointer input.
    const initialLeft = prevLeft !== null ? prevLeft : 96;
    const initialTop = prevTop !== null ? prevTop : 52;
    const maxLeft = Math.max(4, sized.vw - sized.w - 4);
    const maxTop = Math.max(4, sized.vh - sized.h - 4);
    win.style.left = `${Math.round(Math.min(Math.max(4, initialLeft), maxLeft))}px`;
    win.style.top = `${Math.round(Math.min(Math.max(4, initialTop), maxTop))}px`;

    document.body.appendChild(win);
    this.winEl = win;
    this.visible = wasVisible;

    if (isSimple) {
      this.cwLcdBodyEl = null;
      this.cwTopbarEl = null;
      this.osViewportEl = null;
      this.softkeyBarEl = null;
      this.mainMenuEl = null;
      this.confirmModalEl = null;
    } else if (this.activeModel === 'fx-991ex') {
      this.cwLcdBodyEl = win.querySelector('#cw-lcd-body');
      this.cwTopbarEl = win.querySelector('#cw-lcd-topbar');
      this.osViewportEl = null;
      this.softkeyBarEl = null;
      this.mainMenuEl = null;
      this.confirmModalEl = null;
    } else {
      this.cwLcdBodyEl = null;
      this.cwTopbarEl = null;
      this.osViewportEl = win.querySelector('#cg-os-viewport');
      this.softkeyBarEl = win.querySelector('#cg-softkey-bar');
      this.mainMenuEl = win.querySelector('#cg-main-menu');
      this.confirmModalEl = win.querySelector('#cg-confirm-modal');
    }

    ['pointerdown', 'mousedown', 'click', 'dblclick', 'wheel'].forEach((ev) =>
      win.addEventListener(ev, (e) => e.stopPropagation())
    );

    this.bindButtonEvents();
  }

  /* -------------------------------------------------------------------------
   * Simple (basic arithmetic) Calculator
   * ------------------------------------------------------------------------- */
  buildSimpleHtml() {
    const btn = (label, act, cls = '') =>
      `<button type="button" class="sc-btn ${cls}" data-act="${act}">${label}</button>`;
    return `
      <div class="omni-calc-resize-handle n" data-resize-dir="n"></div>
      <div class="omni-calc-resize-handle s" data-resize-dir="s"></div>
      <div class="omni-calc-resize-handle e" data-resize-dir="e"></div>
      <div class="omni-calc-resize-handle w" data-resize-dir="w"></div>
      <div class="omni-calc-resize-handle nw" data-resize-dir="nw"></div>
      <div class="omni-calc-resize-handle ne" data-resize-dir="ne"></div>
      <div class="omni-calc-resize-handle sw" data-resize-dir="sw"></div>
      <div class="omni-calc-resize-handle se" data-resize-dir="se"></div>

      <div class="cg-bezel-header sc-header" data-calc-drag-handle>
        <div style="display:flex;align-items:center;gap:4px;">
          <span class="cg-brand-title">CASIO</span>
          <span class="cw-brand-sub">Simple</span>
          <div class="cw-model-switcher" title="Switch Calculator Layout">
            <button type="button" class="cw-model-pill" data-switch-model="fx-991ex">fx-991EX</button>
            <button type="button" class="cw-model-pill" data-switch-model="fx-cg50">fx-CG50</button>
            <button type="button" class="cw-model-pill active" data-switch-model="simple">Simple</button>
          </div>
        </div>
        <div style="display:inline-flex;align-items:center;gap:5px;">
          <button type="button" class="omni-3d-btn danger" data-top-act="close" title="Close Calculator (Alt+K)">✕</button>
        </div>
      </div>

      <div class="sc-display">
        <div class="sc-expr" id="sc-expr"></div>
        <div class="sc-value" id="sc-value">0<span class="sc-cursor"></span></div>
      </div>

      <div class="sc-grid">
        ${btn('AC', 'sc:ac', 'sc-fn sc-ac')}
        ${btn('±', 'sc:sign', 'sc-fn')}
        ${btn('%', 'sc:pct', 'sc-fn')}
        ${btn('÷', 'sc:op:÷', 'sc-op')}

        ${btn('7', 'sc:7', 'sc-num')}
        ${btn('8', 'sc:8', 'sc-num')}
        ${btn('9', 'sc:9', 'sc-num')}
        ${btn('×', 'sc:op:×', 'sc-op')}

        ${btn('4', 'sc:4', 'sc-num')}
        ${btn('5', 'sc:5', 'sc-num')}
        ${btn('6', 'sc:6', 'sc-num')}
        ${btn('−', 'sc:op:−', 'sc-op')}

        ${btn('1', 'sc:1', 'sc-num')}
        ${btn('2', 'sc:2', 'sc-num')}
        ${btn('3', 'sc:3', 'sc-num')}
        ${btn('+', 'sc:op:+', 'sc-op')}

        ${btn('0', 'sc:0', 'sc-num')}
        ${btn('.', 'sc:.', 'sc-num')}
        ${btn('⌫', 'sc:del', 'sc-fn')}
        ${btn('=', 'sc:eq', 'sc-eq')}
      </div>
    `;
  }

  resetSimpleState() {
    const base = {
      entry: '0',
      expr: '',
      acc: null,
      op: null,
      fresh: true,
      evaluated: false,
      error: false
    };
    if (this.simpleState) Object.assign(this.simpleState, base);
    else this.simpleState = base;
  }

  formatSimpleNumber(n) {
    if (!Number.isFinite(n)) return 'Error';
    if (Math.abs(n) < 1e-12) return '0';
    const rounded = Number(n.toPrecision(12));
    let s = String(rounded);
    if (s.includes('e')) s = rounded.toExponential(8).replace(/\.?0+e/, 'e');
    return s.replace(/-/g, '−');
  }

  simpleOperate(a, b, op) {
    switch (op) {
      case '+': return a + b;
      case '−':
      case '-': return a - b;
      case '×':
      case '*': return a * b;
      case '÷':
      case '/': return b === 0 ? NaN : a / b;
      default: return b;
    }
  }

  handleSimpleAction(rawAct) {
    if (!rawAct) return;
    const st = this.simpleState;
    let act = rawAct;
    if (act.startsWith('sc:')) act = act.slice(3);

    // Generic keyboard aliases
    if (act === 'exe') act = 'eq';
    if (act === 'ac') act = 'ac';
    if (act === 'del') act = 'del';

    if (act === 'ac') {
      this.resetSimpleState();
      this.renderSimpleDisplay();
      return;
    }

    if (st.error && act !== 'ac') {
      this.resetSimpleState();
    }

    if (/^[0-9]$/.test(act)) {
      if (st.fresh || st.evaluated) {
        st.entry = act;
        st.fresh = false;
        st.evaluated = false;
        if (st.op === null) st.expr = '';
      } else if (st.entry.replace(/[-−.]/g, '').length < 15) {
        if (st.entry === '0') st.entry = act;
        else if (st.entry === '-0' || st.entry === '−0') st.entry = `-${act}`;
        else st.entry += act;
      }
      this.renderSimpleDisplay();
      return;
    }

    if (act === '.') {
      if (st.fresh || st.evaluated) {
        st.entry = '0.';
        st.fresh = false;
        st.evaluated = false;
        if (st.op === null) st.expr = '';
      } else if (!st.entry.includes('.')) {
        st.entry += '.';
      }
      this.renderSimpleDisplay();
      return;
    }

    if (act === 'sign') {
      if (st.entry.startsWith('-')) st.entry = st.entry.slice(1);
      else st.entry = `-${st.entry}`;
      this.renderSimpleDisplay();
      return;
    }

    if (act === 'pct') {
      const cur = Number(st.entry.replace(/−/g, '-'));
      let pctVal = cur / 100;
      if (st.op !== null && st.acc !== null && (st.op === '+' || st.op === '−' || st.op === '-')) {
        pctVal = (st.acc * cur) / 100;
      }
      st.entry = this.formatSimpleNumber(pctVal).replace(/−/g, '-');
      st.error = !Number.isFinite(pctVal);
      st.fresh = false;
      this.renderSimpleDisplay();
      return;
    }

    if (act === 'del') {
      if (st.evaluated) {
        st.expr = '';
        st.evaluated = false;
      }
      if (st.fresh) {
        st.entry = '0';
      } else if (st.entry.length > 1) {
        st.entry = st.entry.slice(0, -1);
        if (st.entry === '-' || st.entry === '') st.entry = '0';
      } else {
        st.entry = '0';
      }
      this.renderSimpleDisplay();
      return;
    }

    if (act.startsWith('op:')) {
      const op = act.slice(3);
      const cur = Number(st.entry.replace(/−/g, '-'));
      if (st.op !== null && !st.fresh) {
        const res = this.simpleOperate(st.acc, cur, st.op);
        st.acc = res;
        st.entry = this.formatSimpleNumber(res).replace(/−/g, '-');
      } else {
        st.acc = cur;
      }
      st.op = op;
      st.expr = `${this.formatSimpleNumber(st.acc)} ${op}`;
      st.fresh = true;
      st.evaluated = false;
      st.error = !Number.isFinite(st.acc);
      this.renderSimpleDisplay();
      return;
    }

    if (act === 'eq') {
      const cur = Number(st.entry.replace(/−/g, '-'));
      if (st.op !== null) {
        const res = this.simpleOperate(st.acc, cur, st.op);
        st.expr = `${this.formatSimpleNumber(st.acc)} ${st.op} ${this.formatSimpleNumber(cur)} =`;
        st.entry = this.formatSimpleNumber(res).replace(/−/g, '-');
        st.error = !Number.isFinite(res);
        st.acc = null;
        st.op = null;
        st.fresh = true;
        st.evaluated = true;
      } else {
        st.expr = `${this.formatSimpleNumber(cur)} =`;
        st.entry = this.formatSimpleNumber(cur).replace(/−/g, '-');
        st.fresh = true;
        st.evaluated = true;
      }
      this.renderSimpleDisplay();
    }
  }

  renderSimpleDisplay() {
    if (!this.winEl) return;
    const exprEl = this.winEl.querySelector('#sc-expr');
    const valueEl = this.winEl.querySelector('#sc-value');
    if (!valueEl) return;
    const st = this.simpleState;
    if (exprEl) exprEl.textContent = st.expr || '';
    const displayValue = st.error ? 'Error' : (st.entry || '0');
    valueEl.textContent = displayValue.replace(/-/g, '−');
    valueEl.classList.toggle('sc-error', Boolean(st.error));
    const cursor = document.createElement('span');
    cursor.className = 'sc-cursor';
    valueEl.appendChild(cursor);
  }

  bindButtonEvents() {
    this.winEl.querySelectorAll('button[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        let act = btn.getAttribute('data-act');
        const alphaAttr = btn.getAttribute('data-alpha') || '';
        // If MAIN MENU is open and user presses a button with an A–G letter legend,
        // route directly to that letter even if they didn't press ALPHA first!
        if (this.menuOpen && alphaAttr.startsWith('var:')) {
          const letter = alphaAttr.slice(4).toUpperCase();
          if (this.activeModel === 'fx-991ex') {
            const cwApp = CLASSWIZ_MENU_APPS.find((a) => a.key === letter);
            if (cwApp) {
              this.shiftActive = false;
              this.alphaActive = false;
              this.activeAppId = cwApp.id;
              this.menuOpen = false;
              this.renderOSDisplay();
              if (this.onToast) this.onToast(`ClassWiz Mode: ${cwApp.title}`);
              return;
            }
          } else if (CG50_MENU_APPS.some((a) => a.key === letter)) {
            this.shiftActive = false;
            this.alphaActive = false;
            this.syncStatusIndicators();
            this.launchAppByKey(letter);
            return;
          }
        }
        if (this.stoPending && !this.shiftActive && alphaAttr.startsWith('var:')) {
          // After STO, pressing a key with a variable legend assigns that variable
          // directly (e.g. 7 STO A), without needing ALPHA first.
          act = alphaAttr;
        } else if (this.shiftActive && act !== 'shift') {
          act = btn.getAttribute('data-shift') || act;
        } else if (this.alphaActive && act !== 'alpha') {
          act = alphaAttr || act;
        }
        this.dispatchCalculatorAction(act);
      });
    });

    this.winEl.querySelectorAll('[data-switch-model]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const m = btn.getAttribute('data-switch-model');
        if (!m) return;
        const alreadyActive = m === 'simple'
          ? this.calcMode === 'simple'
          : this.calcMode === 'scientific' && m === this.activeModel;
        if (!alreadyActive) {
          this.switchCalculatorModel(m);
        }
      });
    });

    if (this.activeModel === 'fx-cg50') {
      const railEl = this.winEl.querySelector('#cg-menu-page-rail');
      const upArrow = this.winEl.querySelector('#cg-rail-up');
      const downArrow = this.winEl.querySelector('#cg-rail-down');

      upArrow?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.menuCursorIdx = Math.max(0, this.menuCursorIdx - 4);
        this._lastCgMenuStartIdx = 0;
        this.renderMainMenuTiles();
      });

      downArrow?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.menuCursorIdx = Math.min(15, this.menuCursorIdx + 4);
        this._lastCgMenuStartIdx = 4;
        this.renderMainMenuTiles();
      });

      railEl?.addEventListener('click', () => {
        this.menuCursorIdx = this.menuCursorIdx < 12 ? 12 : 0;
        this._lastCgMenuStartIdx = this.menuCursorIdx >= 12 ? 4 : 0;
        this.renderMainMenuTiles();
      });

      const menuWrap = this.winEl.querySelector('#cg-main-menu');
      menuWrap?.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (e.deltaY > 0) {
          if (this.menuCursorIdx < 12) {
            this.menuCursorIdx = Math.min(15, this.menuCursorIdx + 4);
            this._lastCgMenuStartIdx = 4;
            this.renderMainMenuTiles();
          }
        } else if (e.deltaY < 0) {
          if (this.menuCursorIdx >= 4) {
            this.menuCursorIdx = Math.max(0, this.menuCursorIdx - 4);
            this._lastCgMenuStartIdx = 0;
            this.renderMainMenuTiles();
          }
        }
      }, { passive: false });

      this.renderMainMenuTiles();
    }

    this.winEl.querySelector('[data-top-act="close"]')?.addEventListener('click', () => {
      this.toggleCalculator(false);
    });

    this.winEl.querySelector('[data-top-act="deg-rad"]')?.addEventListener('click', () => {
      this.toggleAngleUnit();
    });

    this.winEl.querySelector('[data-top-act="toggle-sd"]')?.addEventListener('click', () => {
      this.dispatchCalculatorAction('toggle-sd');
    });

    this.winEl.querySelector('#cg-stat-frac')?.addEventListener('click', () => {
      this.dispatchCalculatorAction('toggle-sd');
    });

    this.winEl.querySelector('[data-top-act="stamp"]')?.addEventListener('click', () => {
      this.stampToBoard();
    });

    // Tap/click any calculation result line on LCD screen to toggle fraction / decimal!
    this.osViewportEl?.addEventListener('click', (e) => {
      const resEl = e.target.closest('.cg-hist-res');
      if (resEl && resEl.hasAttribute('data-hist-idx')) {
        const idx = parseInt(resEl.getAttribute('data-hist-idx'), 10);
        if (!isNaN(idx) && this.historyEntries[idx]) {
          const item = this.historyEntries[idx];
          item.displayMode = item.displayMode === 'dec' ? 'frac' : 'dec';
          this.renderOSDisplay();
        }
      }
    });
  }

  /**
   * Direct PC Keyboard Support: type numbers, operators, functions, Enter (EXE), Backspace (DEL),
   * Escape (EXIT), and F1–F6 directly whenever the calculator is open!
   */
  bindPCKeyboardSupport() {
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.visible || this.winEl.classList.contains('hidden')) return;

        // Allow native typing if user clicked inside an <input> inside one of the sub-modes
        const activeTag = (document.activeElement?.tagName || '').toUpperCase();
        if (
          activeTag === 'INPUT' &&
          this.winEl.contains(document.activeElement)
        ) {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            this.dispatchCalculatorAction('exe');
          }
          return;
        }

        // Ignore if user is typing in another OmniBoard input/textarea outside the calculator
        if (
          activeTag === 'INPUT' ||
          activeTag === 'TEXTAREA' ||
          activeTag === 'MATH-FIELD' ||
          document.activeElement?.isContentEditable ||
          this.canvas.getActiveObject()?.isEditing
        ) {
          return;
        }

        if (this.calcMode === 'simple') {
          if (/^[0-9.]$/.test(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            this.dispatchCalculatorAction(`sc:${e.key}`);
            return;
          }
          if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') {
            e.preventDefault();
            e.stopPropagation();
            this.dispatchCalculatorAction(`sc:op:${e.key}`);
            return;
          }
          if (e.key === '%') {
            e.preventDefault();
            e.stopPropagation();
            this.dispatchCalculatorAction('sc:pct');
            return;
          }
        }

        if (e.key === 'Shift') {
          this.dispatchCalculatorAction('shift');
          return;
        }

        // Shift + M (or SHIFT then M) opens Authentic Casio SET UP screen!
        if ((e.key === 'm' || e.key === 'M') && (e.shiftKey || this.shiftActive)) {
          e.preventDefault();
          e.stopPropagation();
          this.shiftActive = false;
          this.syncStatusIndicators();
          this.dispatchCalculatorAction('setup');
          return;
        }

        // Shift + 7 (or SHIFT then 7, or '&') opens Authentic Casio Scientific Constants (CONST) menu!
        if ((e.code === 'Digit7' || e.key === '7' || e.key === '&') && (e.shiftKey || this.shiftActive)) {
          e.preventDefault();
          e.stopPropagation();
          this.shiftActive = false;
          this.syncStatusIndicators();
          this.dispatchCalculatorAction('const');
          return;
        }

        // Function keys F1–F6
        if (/^F[1-6]$/.test(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          this.dispatchCalculatorAction(`fkey:${e.key.slice(1)}`);
          return;
        }

        if (e.key === 'Enter' || e.key === '=') {
          e.preventDefault();
          e.stopPropagation();
          this.dispatchCalculatorAction('exe');
          return;
        }
        if (e.key === 'Backspace') {
          e.preventDefault();
          e.stopPropagation();
          this.dispatchCalculatorAction('del');
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.dispatchCalculatorAction('exit');
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          this.dispatchCalculatorAction('dpad:up');
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          this.dispatchCalculatorAction('dpad:down');
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          this.dispatchCalculatorAction('dpad:left');
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          this.dispatchCalculatorAction('dpad:right');
          return;
        }

        if (e.key === '/') {
          e.preventDefault();
          e.stopPropagation();
          this.dispatchCalculatorAction('frac');
          return;
        }

        if (e.ctrlKey || e.metaKey || e.altKey) return;

        // Direct character typing (digits, operators, letters for sin/cos/tan/sqrt/X)
        if (/^[0-9+\-*/^().,_a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          if (this.menuOpen) {
            const k = e.key.toUpperCase();
            if (this.activeModel === 'fx-991ex') {
              const cwApp = CLASSWIZ_MENU_APPS.find((a) => a.key === k);
              if (cwApp) {
                this.activeAppId = cwApp.id;
                this.menuOpen = false;
                this.renderOSDisplay();
                if (this.onToast) this.onToast(`ClassWiz Mode: ${cwApp.title}`);
                return;
              }
            } else if (CG50_MENU_APPS.some((a) => a.key === k)) {
              this.launchAppByKey(k);
              return;
            }
          }
          this.appendInputToken(e.key);
        }
      },
      true
    );
  }

  toggleAngleUnit() {
    const next = this.angleUnit === 'Deg' ? 'Rad' : this.angleUnit === 'Rad' ? 'Gra' : 'Deg';
    this.angleUnit = next;
    if (this.setupSettings) this.setupSettings.angle = next;
    const topBtn = this.winEl?.querySelector('[data-top-act="deg-rad"]');
    if (topBtn) topBtn.textContent = this.angleUnit;
    const statEl = this.winEl?.querySelector('#cg-stat-angle');
    if (statEl) statEl.textContent = this.angleUnit;
    this.renderOSDisplay();
  }

  setSoftKeys(labels = []) {
    if (!this.softkeyBarEl) return;
    this.softkeyBarEl.innerHTML = '';
    for (let i = 0; i < 6; i += 1) {
      const item = labels[i];
      const div = document.createElement('div');
      div.className = `cg-softkey-tab ${item ? '' : 'empty'}`;
      if (item) {
        div.textContent = item.label;
        div.addEventListener('click', () => this.handleSoftKeyPress(i + 1));
      }
      this.softkeyBarEl.appendChild(div);
    }
  }

  handleSoftKeyPress(fNum) {
    // 0. Authentic Casio Setup Screen Soft-Keys
    if (this.setupOpen) {
      const items = this.getSetupItems();
      const curItem = items[this.setupCursorIdx];
      if (curItem && curItem.options) {
        const opt = curItem.options.find((o) => o.f === fNum);
        if (opt) {
          this.applySetupOption(curItem, opt);
        }
      }
      return;
    }

    // 0b. Authentic Casio Catalog Screen Soft-Keys (SHIFT + 4)
    if (this.catalogOpen) {
      if (fNum === 1 || fNum === 6) {
        const cmds = this.getCatalogCommands();
        const cmd = cmds[this.catalogCursorIdx];
        if (cmd) {
          this.appendInputToken(cmd.insert || cmd.name);
        }
        this.catalogOpen = false;
        this.renderOSDisplay();
        return;
      }
      if (fNum === 2) {
        const filters = ['All', 'Calc', 'Stat', 'Matrix', 'Cplx'];
        const curIdx = filters.indexOf(this.catalogFilter);
        this.catalogFilter = filters[(curIdx + 1) % filters.length];
        this.catalogCursorIdx = 0;
        this.renderOSDisplay();
        return;
      }
      return;
    }

    // 0c. Authentic Casio OPTN Soft-Keys
    if (this.optnMenu) {
      this.handleOptnSoftKey(fNum);
      return;
    }

    // 0d. Authentic Casio VARS Soft-Keys
    if (this.varsMenu) {
      this.handleVarsSoftKey(fNum);
      return;
    }

    // 1. If the Casio Confirmation Dialog ("Delete All? / Yes:[F1] / No:[F6]") is open:
    if (this.confirmDialog) {
      if (fNum === 1 && typeof this.confirmDialog.onYes === 'function') {
        this.confirmDialog.onYes();
      }
      if (fNum === 1 || fNum === 6) {
        this.confirmDialog = null;
        this.confirmModalEl?.classList.add('hidden');
        this.renderOSDisplay();
      }
      return;
    }

    // 2. Run-Matrix Soft Keys (Includes Interactive F3: MAT/VCT Editor & Matrix/Vector Operations!)
    if (this.activeAppId === 'runmat') {
      if (this.runMatView === 'mat-list') {
        const storeObj = this.matVctMode === 'mat' ? this.matrices : this.vectors;
        const curMat = storeObj[this.selectedMatKey] || [];
        if (fNum === 1) {
          // DEL Matrix
          this.openConfirmDialog(`Delete ${this.matVctMode === 'mat' ? 'Mat' : 'Vct'} ${this.selectedMatKey}?`, () => {
            storeObj[this.selectedMatKey] = [];
          });
        } else if (fNum === 2) {
          // DEL-ALL Matrices
          this.openConfirmDialog(`Delete All ${this.matVctMode === 'mat' ? 'Matrices' : 'Vectors'}?`, () => {
            ['A', 'B', 'C', 'D', 'E', 'F'].forEach((k) => {
              storeObj[k] = [];
            });
          });
        } else if (fNum === 3 || fNum === 4) {
          // DIM / EDIT Selected Matrix or Vector
          if (!curMat.length) {
            storeObj[this.selectedMatKey] =
              this.matVctMode === 'mat' ? [[1, 0], [0, 1]] : [[1, 0, 0]];
          }
          this.runMatView = 'mat-edit';
          this.renderOSDisplay();
        } else if (fNum === 6) {
          // M⇔V Toggle between Matrix list and Vector list
          this.matVctMode = this.matVctMode === 'mat' ? 'vct' : 'mat';
          this.renderOSDisplay();
        }
        return;
      }

      if (this.runMatView === 'mat-edit') {
        const storeObj = this.matVctMode === 'mat' ? this.matrices : this.vectors;
        const M = storeObj[this.selectedMatKey];
        if (!M || !M.length) return;
        if (fNum === 1 && M.length >= 2) {
          // R-OP: Swap Row 1 & Row 2
          [M[0], M[1]] = [M[1], M[0]];
          this.renderOSDisplay();
        } else if (fNum === 2 && M.length > 1) {
          // DEL-ROW
          M.splice(Math.min(this.matCursorRow, M.length - 1), 1);
          this.renderOSDisplay();
        } else if (fNum === 3 && M.length < 6) {
          // INS-ROW
          M.push(new Array(M[0].length).fill(0));
          this.renderOSDisplay();
        } else if (fNum === 4 && M[0].length > 1) {
          // DEL-COL
          M.forEach((r) => r.splice(Math.min(this.matCursorCol, r.length - 1), 1));
          this.renderOSDisplay();
        } else if (fNum === 5 && M[0].length < 6) {
          // INS-COL
          M.forEach((r) => r.push(0));
          this.renderOSDisplay();
        } else if (fNum === 6) {
          // RREF current matrix in-place
          storeObj[this.selectedMatKey] = rrefMatrix(M, true);
          this.renderOSDisplay();
        }
        return;
      }

      if (this.runMatSubbar === 'root') {
        if (fNum === 1) {
          this.runMatSubbar = 'matvct-ops';
          this.renderOSDisplay();
        } else if (fNum === 2) {
          this.runMatSubbar = 'del';
          this.renderOSDisplay();
        } else if (fNum === 3) {
          this.runMatView = 'mat-list';
          this.renderOSDisplay();
        } else if (fNum === 4) {
          this.runMatSubbar = 'math';
          this.renderOSDisplay();
        }
      } else if (this.runMatSubbar === 'del') {
        if (fNum === 1) {
          if (this.currentInput || (this.calcInputState?.tokens && this.calcInputState.tokens.length > 0)) {
            this.currentInput = '';
            this.resetInputTokens();
          } else if (this.historyEntries.length > 0) {
            this.historyEntries.pop();
          }
          this.renderOSDisplay();
        } else if (fNum === 2) {
          this.openConfirmDialog('Delete All?', () => {
            this.historyEntries = [];
            this.currentInput = '';
            this.resetInputTokens();
            this.runMatSubbar = 'root';
          });
        }
      } else if (this.runMatSubbar === 'math') {
        if (fNum === 1) this.appendInputToken('abs(');
        else if (fNum === 2) { this.insertTemplateToken('deriv', { body: 'X^2', at: '3' }); this.renderOSDisplay(); }
        else if (fNum === 3) this.appendInputToken('deriv2(X^3, 2)');
        else if (fNum === 4) { this.insertTemplateToken('integral', { body: 'X^2', lower: '0', upper: '3' }); this.renderOSDisplay(); }
        else if (fNum === 5) { this.insertTemplateToken('sum', { body: 'X', lower: '1', upper: '10' }); this.renderOSDisplay(); }
        else if (fNum === 6) { this.insertTemplateToken('logbase', { base: '2', arg: '8' }); this.renderOSDisplay(); }
      } else if (this.runMatSubbar === 'matvct-ops') {
        if (fNum === 1) this.appendInputToken('Mat A');
        else if (fNum === 2) this.appendInputToken('Det Mat A');
        else if (fNum === 3) this.appendInputToken('Trn Mat A');
        else if (fNum === 4) this.appendInputToken('Rref Mat C');
        else if (fNum === 5) this.appendInputToken('DotP(Vct A, Vct B)');
        else if (fNum === 6) this.appendInputToken('CrossP(Vct A, Vct B)');
      }
      return;
    }

    // 3A. Section 3 (Task 37): Mode 2 — Full Statistics Soft Keys (GRPH, CALC, REG, TEST, DIST)
    if (this.activeAppId === 'stat') {
      if (this.statSubView !== 'lists') {
        if (fNum === 1) {
          this.statSubView = 'lists';
          this.statBarMode = 'root';
        } else if (fNum === 6 && this.statSubView === 'reg' && this.statActiveReg) {
          this.statPlotType = 'scatter';
          this.statSubView = 'plot';
        }
        this.renderOSDisplay();
        return;
      }

      if (this.statBarMode === 'grph') {
        if (fNum === 1) {
          this.statPlotType = 'scatter';
          this.statSubView = 'plot';
        } else if (fNum === 2) {
          this.statPlotType = 'hist';
          this.statSubView = 'plot';
        } else if (fNum === 3) {
          this.statPlotType = 'box';
          this.statSubView = 'plot';
        } else if (fNum === 6) {
          this.statBarMode = 'root';
        }
        this.renderOSDisplay();
        return;
      }

      if (this.statBarMode === 'calc') {
        if (fNum === 1) this.statSubView = '1var';
        else if (fNum === 2) this.statSubView = '2var';
        else if (fNum === 3) this.statBarMode = 'reg';
        else if (fNum === 6) this.statBarMode = 'root';
        this.renderOSDisplay();
        return;
      }

      if (this.statBarMode === 'reg') {
        const types = ['linear', 'quad', 'ln', 'exp', 'pwr'];
        if (fNum >= 1 && fNum <= 5) {
          this.statActiveReg = computeRegressionModel(
            this.statLists[1],
            this.statLists[2],
            types[fNum - 1]
          );
          this.statSubView = 'reg';
        } else if (fNum === 6) {
          this.statBarMode = 'root';
        }
        this.renderOSDisplay();
        return;
      }

      // Root Statistics Soft-Key Bar: F1:GRPH, F2:CALC, F3:TEST, F4:DIST, F5:SRT-A, F6:L4–6
      if (fNum === 1) this.statBarMode = 'grph';
      else if (fNum === 2) this.statBarMode = 'calc';
      else if (fNum === 3) this.statSubView = 'test';
      else if (fNum === 4) this.statSubView = 'dist';
      else if (fNum === 5) {
        const list = this.statLists[this.statCursorList] || [];
        list.sort((a, b) => a - b);
      } else if (fNum === 6) {
        this.statWindowColStart = this.statWindowColStart === 1 ? 4 : 1;
      }
      this.renderOSDisplay();
      return;
    }

    // 3B. Section 3 (Task 37): Mode 4 — Spreadsheet Soft Keys (CLR, EDIT, DEL, FILL, SUM, MEAN)
    if (this.activeAppId === 'sheet') {
      const colNames = ['A', 'B', 'C', 'D', 'E', 'F'];
      const curCol = colNames[this.sheetCursor.c] || 'A';
      const curRow = this.sheetCursor.r + 1;
      const cellKey = `${curCol}${curRow}`;

      if (fNum === 1) {
        this.openConfirmDialog('Clear Sheet?', () => {
          this.sheetRaw = {};
        });
      } else if (fNum === 2) {
        const formulaInp = this.osViewportEl.querySelector('#cg-sheet-formula-inp');
        if (formulaInp) formulaInp.focus();
      } else if (fNum === 3) {
        delete this.sheetRaw[cellKey];
      } else if (fNum === 4) {
        // Auto-fill current column rows 1..5 with arithmetic sequence
        const baseVal = parseFloat(this.sheetRaw[`${curCol}1`]) || 10;
        for (let r = 1; r <= 6; r += 1) {
          this.sheetRaw[`${curCol}${r}`] = String(baseVal * r);
        }
      } else if (fNum === 5) {
        this.sheetRaw[cellKey] = `=SUM(${curCol}1:${curCol}${Math.max(1, curRow - 1)})`;
      } else if (fNum === 6) {
        this.sheetRaw[cellKey] = `=MEAN(${curCol}1:${curCol}${Math.max(1, curRow - 1)})`;
      }
      this.renderOSDisplay();
      return;
    }

    // 4A. Section 2 (Task 36): Mode 5 — Graph Soft Keys (Y=, V-Window, Zoom, Trace, G-Solv)
    if (this.activeAppId === 'graph') {
      if (this.graphSubView === 'funcs') {
        if (fNum === 1) {
          this.graphEnabled[this.graphCursorSlot] = !this.graphEnabled[this.graphCursorSlot];
        } else if (fNum === 2) {
          this.graphFuncs[this.graphCursorSlot] = '';
        } else if (fNum === 3) {
          this.graphSubView = 'vwin';
        } else if (fNum === 6) {
          this.graphSubView = 'plot';
          this.graphBarMode = 'root';
        }
        this.renderOSDisplay();
        return;
      }

      if (this.graphSubView === 'vwin') {
        if (fNum === 1) {
          this.vWin = { xMin: -6.3, xMax: 6.3, xScale: 1, yMin: -3.1, yMax: 3.1, yScale: 1 };
        } else if (fNum === 2) {
          this.vWin = { xMin: -6.28318, xMax: 6.28318, xScale: 1.5708, yMin: -3, yMax: 3, yScale: 1 };
        } else if (fNum === 3) {
          this.vWin = { xMin: -10, xMax: 10, xScale: 2, yMin: -10, yMax: 10, yScale: 2 };
        } else if (fNum === 6) {
          this.graphSubView = 'plot';
        }
        this.renderOSDisplay();
        return;
      }

      if (this.graphSubView === 'int-bounds') {
        if (fNum === 6) {
          this.computeGraphGSolv('INTG');
          this.graphSubView = 'plot';
        } else if (fNum === 1) {
          this.graphSubView = 'plot';
        }
        this.renderOSDisplay();
        return;
      }

      // Inside 'plot' view: check active soft-key bar ('root' | 'zoom' | 'gsolv')
      if (this.graphBarMode === 'zoom') {
        const cx = 0.5 * (this.vWin.xMin + this.vWin.xMax);
        const cy = 0.5 * (this.vWin.yMin + this.vWin.yMax);
        const rx = 0.5 * (this.vWin.xMax - this.vWin.xMin);
        const ry = 0.5 * (this.vWin.yMax - this.vWin.yMin);
        if (fNum === 1) {
          // ZOOM IN
          this.vWin.xMin = cx - rx * 0.65;
          this.vWin.xMax = cx + rx * 0.65;
          this.vWin.yMin = cy - ry * 0.65;
          this.vWin.yMax = cy + ry * 0.65;
        } else if (fNum === 2) {
          // ZOOM OUT
          this.vWin.xMin = cx - rx * 1.5;
          this.vWin.xMax = cx + rx * 1.5;
          this.vWin.yMin = cy - ry * 1.5;
          this.vWin.yMax = cy + ry * 1.5;
        } else if (fNum === 3) {
          // ZOOM AUTO (Fits Y range to active curves)
          this.autoScaleGraphYWindow();
        } else if (fNum === 4) {
          this.vWin = { xMin: -10, xMax: 10, xScale: 2, yMin: -10, yMax: 10, yScale: 2 };
        } else if (fNum === 5) {
          this.vWin = { xMin: -6.3, xMax: 6.3, xScale: 1, yMin: -3.1, yMax: 3.1, yScale: 1 };
        }
        this.graphBarMode = 'root';
        this.renderOSDisplay();
        return;
      }

      if (this.graphBarMode === 'gsolv') {
        if (fNum === 1) this.computeGraphGSolv('ROOT');
        else if (fNum === 2) this.computeGraphGSolv('MAX');
        else if (fNum === 3) this.computeGraphGSolv('MIN');
        else if (fNum === 4) this.computeGraphGSolv('Y-ICPT');
        else if (fNum === 5) this.computeGraphGSolv('ISCT');
        else if (fNum === 6) {
          this.graphSubView = 'int-bounds';
        }
        this.graphBarMode = 'root';
        this.renderOSDisplay();
        return;
      }

      // Root Graph Plot Bar: F1:Trace, F2:Zoom, F3:V-Win, F4:Y=, F5:G-Solv, F6:G↔T
      if (fNum === 1) {
        this.traceState.active = !this.traceState.active;
        this.gSolvState.type = null;
        if (this.traceState.active) {
          this.traceState.x = 0.5 * (this.vWin.xMin + this.vWin.xMax);
        }
      } else if (fNum === 2) {
        this.graphBarMode = 'zoom';
      } else if (fNum === 3) {
        this.graphSubView = 'vwin';
      } else if (fNum === 4) {
        this.graphSubView = 'funcs';
      } else if (fNum === 5) {
        this.graphBarMode = 'gsolv';
      } else if (fNum === 6) {
        this.graphSubView = this.graphSubView === 'plot' ? 'funcs' : 'plot';
      }
      this.renderOSDisplay();
      return;
    }

    // 4B. Section 2 (Task 36): Mode 6 — Dyna Graph Soft Keys
    if (this.activeAppId === 'dyna') {
      const ds = this.dynaState;
      if (fNum === 1) {
        ds.playing = !ds.playing;
      } else if (fNum === 2) {
        ds.speedMs = ds.speedMs === 260 ? 120 : ds.speedMs === 120 ? 480 : 260;
        if (this.dynaState.timerId) {
          clearInterval(this.dynaState.timerId);
          this.dynaState.timerId = null;
        }
      } else if (fNum === 3) {
        ds.subView = ds.subView === 'set' ? 'plot' : 'set';
      } else if (fNum === 4) {
        ds.subView = ds.subView === 'func' ? 'plot' : 'func';
      } else if (fNum === 5) {
        const presets = ['A*sin(X)', 'sin(A*X)', 'A*X^2 - 2', 'cos(X) + A'];
        ds.selPreset = (ds.selPreset + 1) % presets.length;
        ds.expr = presets[ds.selPreset];
      } else if (fNum === 6) {
        ds.subView = 'plot';
        ds.playing = true;
      }
      this.renderOSDisplay();
      return;
    }

    // 4C. Section 2 (Task 36): Mode 9 — Conic Graphs Soft Keys
    if (this.activeAppId === 'conic') {
      const cc = this.conicConfig;
      if (cc.subView === 'select') {
        if (fNum >= 1 && fNum <= 5) {
          cc.templateIdx = fNum - 1;
          cc.subView = 'params';
          cc.gSolvInfo = null;
        } else if (fNum === 6) {
          cc.subView = 'params';
        }
      } else if (cc.subView === 'params') {
        if (fNum === 1) cc.subView = 'select';
        else if (fNum === 6) {
          cc.subView = 'plot';
          cc.gSolvInfo = null;
        }
      } else if (cc.subView === 'plot') {
        // F1:FOCI, F2:VTX, F3:DIR/CNTR, F4:ASYM/RAD, F5:ECC, F6:PARAM
        if (fNum === 6) {
          cc.subView = 'params';
        } else {
          this.computeConicGSolv(fNum);
        }
      }
      this.renderOSDisplay();
      return;
    }

    // 5. Section 1 (Task 35): Equation Soft Keys (Menu, Simul 2..6, Poly Deg 2..4, Solver)
    if (this.activeAppId === 'eqn') {
      if (this.eqnSubMode === 'menu') {
        if (fNum === 1) {
          this.eqnSubMode = 'simul';
          this.simulSolved = null;
        } else if (fNum === 2) {
          this.eqnSubMode = 'poly';
          this.polySolved = null;
        } else if (fNum === 3) {
          this.eqnSubMode = 'solver';
          this.solverResult = null;
        }
        this.renderOSDisplay();
        return;
      }

      if (this.eqnSubMode === 'simul') {
        if (fNum >= 1 && fNum <= 5) {
          this.simulUnknowns = fNum + 1; // F1=2, F2=3, F3=4, F4=5, F5=6 unknowns
          this.simulSolved = null;
        } else if (fNum === 6) {
          if (this.simulSolved) {
            this.simulSolved = null; // REPT
          } else {
            const n = this.simulUnknowns;
            const subAug = this.simulGrid
              .slice(0, n)
              .map((row) => row.slice(0, n + 1));
            this.simulSolved = solveSimultaneousLinearSystem(subAug, n);
          }
        }
        this.renderOSDisplay();
        return;
      }

      if (this.eqnSubMode === 'poly') {
        if (fNum >= 1 && fNum <= 3) {
          this.polyDegree = fNum + 1; // F1=Deg 2, F2=Deg 3, F3=Deg 4
          this.polySolved = null;
        } else if (fNum === 5) {
          this.polyGrid[this.polyDegree] = new Array(this.polyDegree + 1).fill(0);
          this.polyGrid[this.polyDegree][0] = 1;
          this.polySolved = null;
        } else if (fNum === 6) {
          if (this.polySolved) {
            this.polySolved = null;
          } else {
            const coeffs = this.polyGrid[this.polyDegree];
            this.polySolved = solvePolynomialRoots(coeffs);
          }
        }
        this.renderOSDisplay();
        return;
      }

      if (this.eqnSubMode === 'solver') {
        if (fNum === 1) {
          this.eqnSubMode = 'menu';
        } else if (fNum === 6) {
          this.runNewtonRaphsonEquationSolver();
        }
        this.renderOSDisplay();
      }
      return;
    }

    // 6. Section 4 (Task 38): Mode 7 — Table Soft Keys (SEL, DEL, DERIV, SET, G-CON, TABL / G-PLT)
    if (this.activeAppId === 'table') {
      const tc = this.tableConfig;
      if (tc.subView === 'funcs') {
        if (fNum === 1) {
          tc.enabled[tc.cursorSlot] = !tc.enabled[tc.cursorSlot];
        } else if (fNum === 2) {
          tc[tc.cursorSlot] = '';
        } else if (fNum === 3) {
          tc.showDeriv = !tc.showDeriv;
        } else if (fNum === 5) {
          tc.subView = 'set';
        } else if (fNum === 6) {
          tc.customXList = null;
          tc.subView = 'table';
        }
      } else if (tc.subView === 'set') {
        if (fNum === 1) tc.subView = 'funcs';
        else if (fNum === 6) {
          tc.customXList = null;
          tc.subView = 'table';
        }
      } else if (tc.subView === 'table') {
        if (fNum === 1) tc.subView = 'funcs';
        else if (fNum === 2) tc.subView = 'set';
        else if (fNum === 3) tc.showDeriv = !tc.showDeriv;
        else if (fNum === 4) {
          // Add extra row at bottom
          if (!tc.customXList) tc.customXList = this.buildTableXArray();
          const lastX = tc.customXList[tc.customXList.length - 1] ?? tc.end;
          tc.customXList.push(lastX + (tc.step || 1));
        } else if (fNum === 5) {
          tc.plotConnected = true;
          tc.subView = 'plot';
        } else if (fNum === 6) {
          tc.plotConnected = false;
          tc.subView = 'plot';
        }
      } else if (tc.subView === 'plot') {
        if (fNum === 1) tc.subView = 'funcs';
        else if (fNum === 5) tc.plotConnected = !tc.plotConnected;
        else if (fNum === 6) tc.subView = 'table';
      }
      this.renderOSDisplay();
      return;
    }

    // 7. Section 4 (Task 38): Mode 8 — Recursion Soft Keys (TYPE, ΣDSP, SET, TABL, WEB, G-PLT)
    if (this.activeAppId === 'recur') {
      const rc = this.recurConfig;
      if (rc.subView === 'func') {
        if (fNum === 1) rc.type = 'an';
        else if (fNum === 2) rc.type = 'an+1';
        else if (fNum === 3) rc.type = 'an+2';
        else if (fNum === 4) rc.showSum = !rc.showSum;
        else if (fNum === 5) rc.subView = 'set';
        else if (fNum === 6) rc.subView = 'table';
      } else if (rc.subView === 'set') {
        if (fNum === 1) rc.subView = 'func';
        else if (fNum === 6) rc.subView = 'table';
      } else if (rc.subView === 'table') {
        if (fNum === 1) rc.subView = 'func';
        else if (fNum === 2) rc.subView = 'set';
        else if (fNum === 3) rc.showSum = !rc.showSum;
        else if (fNum === 5) {
          rc.plotMode = 'web';
          rc.subView = 'plot';
        } else if (fNum === 6) {
          rc.plotMode = 'seq';
          rc.subView = 'plot';
        }
      } else if (rc.subView === 'plot') {
        if (fNum === 1) rc.subView = 'func';
        else if (fNum === 5) rc.plotMode = rc.plotMode === 'web' ? 'seq' : 'web';
        else if (fNum === 6) rc.subView = 'table';
      }
      this.renderOSDisplay();
      return;
    }

    // 8. Section 4 (Task 38): Mode C — Financial Soft Keys (SMPL, CMPD, CASH, AMRT, CNVT)
    if (this.activeAppId === 'fin') {
      const fc = this.finConfig;
      if (fc.subMode === 'menu') {
        const modes = ['smpl', 'cmpd', 'cash', 'amrt', 'cnvt'];
        if (fNum >= 1 && fNum <= 5) {
          fc.subMode = modes[fNum - 1];
        }
        this.renderOSDisplay();
        return;
      }

      if (fc.subMode === 'cmpd') {
        // F1:Solve n, F2:Solve I%, F3:Solve PV, F4:Solve PMT, F5:Solve FV, F6:MENU
        const keys = ['n', 'I', 'PV', 'PMT', 'FV'];
        if (fNum >= 1 && fNum <= 5) {
          const target = keys[fNum - 1];
          const solved = solveTVMVariable(target, fc);
          if (Number.isFinite(solved)) {
            fc[target] = Number(solved.toFixed(2));
            fc.lastSolvedKey = target;
          }
        } else if (fNum === 6) {
          fc.subMode = 'menu';
        }
        this.renderOSDisplay();
        return;
      }

      if (fc.subMode === 'smpl') {
        if (fNum === 1) fc.daysMode = fc.daysMode === 365 ? 360 : 365;
        else if (fNum === 6) fc.subMode = 'menu';
        this.renderOSDisplay();
        return;
      }

      if (fNum === 6 || fNum === 1) {
        fc.subMode = 'menu';
        this.renderOSDisplay();
      }
      return;
    }

    // 9. Section 5 (Task 39): Mode 3 — eActivity Soft Keys (+TXT, +CALC, +CPLX, →GRPH, →MAT, DEL)
    if (this.activeAppId === 'cmplx') {
      if (fNum === 1) {
        this.eActStrips.push({ type: 'text', content: 'New Note...' });
      } else if (fNum === 2) {
        this.eActStrips.push({ type: 'calc', expr: '2*pi*5' });
      } else if (fNum === 3) {
        this.eActStrips.push({ type: 'cplx', expr: '(1+2i)*(3-i)' });
      } else if (fNum === 4) {
        this.launchAppByKey('5'); // Jump to Graph
        return;
      } else if (fNum === 5) {
        this.launchAppByKey('1');
        this.runMatView = 'mat-list'; // Jump to Matrix Editor
        this.renderOSDisplay();
        return;
      } else if (fNum === 6 && this.eActStrips.length > 0) {
        this.eActStrips.pop();
      }
      this.renderOSDisplay();
      return;
    }

    // 10. Section 5 (Task 39): Mode B — Program & Base-N Soft Keys
    if (this.activeAppId === 'basen') {
      const pb = this.progBaseNConfig;
      if (pb.subMode === 'basen') {
        if (fNum === 1) pb.baseMode = 10;
        else if (fNum === 2) pb.baseMode = 16;
        else if (fNum === 3) pb.baseMode = 2;
        else if (fNum === 4) pb.baseMode = 8;
        else if (fNum === 5) {
          pb.baseExpr = `${pb.baseExpr} xor `;
        } else if (fNum === 6) {
          pb.subMode = 'prgm-list';
        }
        pb.baseResult = evaluateBaseNExpression(pb.baseExpr, pb.baseMode);
        this.renderOSDisplay();
        return;
      }

      if (pb.subMode === 'prgm-list') {
        if (fNum === 1) pb.subMode = 'prgm-run';
        else if (fNum === 2) pb.subMode = 'prgm-edit';
        else if (fNum === 3) {
          pb.programs.push({
            name: `PROG${pb.programs.length + 1}`,
            params: ['A', 'B'],
            inputs: { A: 2, B: 5 },
            code: 'Y=A^2 + B'
          });
          pb.selectedIdx = pb.programs.length - 1;
          pb.subMode = 'prgm-edit';
        } else if (fNum === 4 && pb.programs.length > 1) {
          pb.programs.splice(pb.selectedIdx, 1);
          pb.selectedIdx = 0;
        } else if (fNum === 6) {
          pb.subMode = 'basen';
        }
        this.renderOSDisplay();
        return;
      }

      if (pb.subMode === 'prgm-edit' || pb.subMode === 'prgm-run') {
        if (fNum === 1) pb.subMode = 'prgm-list';
        else if (fNum === 6) pb.subMode = pb.subMode === 'prgm-edit' ? 'prgm-run' : 'prgm-edit';
        this.renderOSDisplay();
      }
      return;
    }

    // 11. Section 5 (Task 39): Mode D — E-CON4 Data Logger Soft Keys
    if (this.activeAppId === 'econ') {
      const ec = this.econConfig;
      if (fNum === 1) {
        // Sample 30 points into Statistics List 1 (Time) and List 2 (Sensor)
        const sensor = ec.sensors[ec.sensorIdx];
        ec.sampledT = [];
        ec.sampledY = [];
        for (let i = 0; i < 30; i += 1) {
          const t = Number((i * 0.15).toFixed(2));
          const y = Number(sensor.fn(t).toFixed(4));
          ec.sampledT.push(t);
          ec.sampledY.push(y);
        }
        this.statLists[1] = [...ec.sampledT];
        this.statLists[2] = [...ec.sampledY];
        ec.hasSampled = true;
      } else if (fNum === 2) {
        ec.sensorIdx = (ec.sensorIdx + 1) % ec.sensors.length;
        ec.hasSampled = false;
      } else if (fNum === 5) {
        this.launchAppByKey('2'); // Open Statistics with sampled List 1 & List 2!
        return;
      } else if (fNum === 6) {
        this.stampLCDCanvasOrEquationToBoard();
      }
      this.renderOSDisplay();
      return;
    }

    // 12. Section 5 (Task 39): Mode E — Link Soft Keys
    if (this.activeAppId === 'link') {
      if (fNum === 1) {
        this.stampLCDCanvasOrEquationToBoard();
      } else if (fNum === 2) {
        this.stampToBoard();
      } else if (fNum === 3) {
        this.exportCalculatorMemoryJSON();
      } else if (fNum === 4) {
        this.importCalculatorMemoryJSON();
      }
      return;
    }

    // 13. Section 5 (Task 39): Mode F — Memory Manager Soft Keys
    if (this.activeAppId === 'mem') {
      if (fNum === 1) {
        this.openConfirmDialog('Clear Variables A–Z?', () => {
          Object.keys(this.vars).forEach((k) => {
            this.vars[k] = 0;
          });
        });
      } else if (fNum === 2) {
        this.openConfirmDialog('Clear Matrices A–F?', () => {
          ['A', 'B', 'C', 'D', 'E', 'F'].forEach((k) => {
            this.matrices[k] = [];
          });
        });
      } else if (fNum === 3) {
        this.openConfirmDialog('Clear Stat Lists 1–6?', () => {
          [1, 2, 3, 4, 5, 6].forEach((k) => {
            this.statLists[k] = [];
          });
        });
      } else if (fNum === 6) {
        this.openConfirmDialog('Initialize All Memory?', () => {
          this.historyEntries = [];
          this.sheetRaw = {};
          Object.keys(this.vars).forEach((k) => {
            this.vars[k] = 0;
          });
        });
      }
      return;
    }

    // 14. Section 5 (Task 39): Mode G — System Soft Keys
    if (this.activeAppId === 'sys') {
      const sc = this.sysConfig;
      if (fNum === 1) sc.subView = 'disp';
      else if (fNum === 2) this.toggleAngleUnit();
      else if (fNum === 3) {
        this.fracDisplayMode = this.fracDisplayMode === 'd/c' ? 'ab/c' : 'd/c';
        const fracStat = this.winEl.querySelector('#cg-stat-frac');
        if (fracStat) fracStat.textContent = this.fracDisplayMode;
      } else if (fNum === 4) sc.subView = 'ver';
      else if (fNum === 5) {
        this.openConfirmDialog('Reset System Defaults?', () => {
          sc.contrast = 100;
          sc.brightness = 100;
          this.applySystemLCDFilter();
          sc.subView = 'main';
        });
      } else if (fNum === 6) sc.subView = 'main';
      this.renderOSDisplay();
    }
  }

  openConfirmDialog(titleText, onYes) {
    this.confirmDialog = { titleText, onYes };
    const titleEl = this.winEl.querySelector('#cg-confirm-title');
    if (titleEl) titleEl.textContent = titleText;
    this.confirmModalEl?.classList.remove('hidden');
  }

  appendInputToken(tk) {
    if (this.activeAppId !== 'runmat') {
      this.launchAppByKey('1');
    }
    if (tk === '/') {
      this.insertFractionToken(false);
    } else if (tk === '^') {
      this.insertExponentToken();
    } else if (tk === '*10^(') {
      this.appendTokenToInput('*10');
      this.insertExponentToken();
    } else if (tk === '√' || tk === 'sqrt(') {
      this.insertRadicalToken();
    } else if (tk === 'deriv(') {
      this.insertTemplateToken('deriv');
    } else if (tk === 'integrate(') {
      this.insertTemplateToken('integral');
    } else if (tk === 'sum(') {
      this.insertTemplateToken('sum');
    } else if (tk === 'log(') {
      this.insertTemplateToken('logbase');
    } else {
      this.appendTokenToInput(tk);
    }
    this.renderOSDisplay();
  }

  dispatchCalculatorAction(act) {
    // CG50 template-aware token insertion is handled in appendInputToken.
    if (!act) return;
    requestAnimationFrame(() => this.emitLiveCalculatorState(true));

    if (this.calcMode === 'simple') {
      this.handleSimpleAction(act);
      return;
    }

    if (act.startsWith('fkey:')) {
      this.handleSoftKeyPress(Number(act.split(':')[1]));
      return;
    }

    if (act === 'shift') {
      this.shiftActive = !this.shiftActive;
      this.alphaActive = false;
      this.alphaLocked = false;
      this.syncStatusIndicators();
      return;
    }
    if (act === 'alpha') {
      this.alphaActive = !this.alphaActive;
      this.alphaLocked = false;
      this.shiftActive = false;
      this.syncStatusIndicators();
      return;
    }
    if (act === 'alpha-lock') {
      this.shiftActive = false;
      this.alphaLocked = true;
      this.alphaActive = true;
      this.syncStatusIndicators();
      return;
    }

    this.shiftActive = false;
    this.alphaActive = Boolean(this.alphaLocked);
    this.syncStatusIndicators();

    if (act === 'setup') {
      this.setupOpen = !this.setupOpen;
      if (this.setupOpen) {
        this.menuOpen = false;
        this.mainMenuEl?.classList.add('hidden');
      }
      this.renderOSDisplay();
      return;
    }

    if (this.setupOpen) {
      if (this.activeModel === 'fx-991ex') {
        if (act === 'exit' || act === 'ac') {
          this.setupOpen = false;
          this.renderOSDisplay();
          return;
        }
        if (act === 'dpad:up' || act === 'dpad:down') {
          const cur = Math.max(0, Math.min(4, this.setupCursorIdx));
          this.setupCursorIdx = Math.max(0, Math.min(4, cur + (act === 'dpad:down' ? 1 : -1)));
          this.renderOSDisplay();
          return;
        }
        const pick = /^ins:([1-5])$/.exec(act);
        if (pick) {
          this.toggleClassWizSetupItem(Number(pick[1]) - 1);
          return;
        }
        return;
      }
      if (act === 'exit' || act === 'ac') {
        this.setupOpen = false;
        this.renderOSDisplay();
        return;
      }
      if (act === 'menu') {
        this.setupOpen = false;
        this.menuOpen = true;
        this.mainMenuEl?.classList.remove('hidden');
        this.renderMainMenuTiles();
        return;
      }
      if (act === 'exe') {
        this.setupOpen = false;
        this.renderOSDisplay();
        return;
      }
      if (act === 'dpad:up') {
        this.moveSetupCursor(-1);
        return;
      }
      if (act === 'dpad:down') {
        this.moveSetupCursor(1);
        return;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        const char = act.slice(4);
        if (/^[0-9]$/.test(char)) {
          const curItem = this.getSetupItems()[this.setupCursorIdx];
          if (curItem && curItem.key === 'display') {
            if (this.setupSettings.display.startsWith('Fix')) {
              this.setupSettings.display = `Fix${char}`;
              this.syncStatusIndicators();
              this.renderOSDisplay();
              return;
            } else if (this.setupSettings.display.startsWith('Sci')) {
              this.setupSettings.display = `Sci${char}`;
              this.syncStatusIndicators();
              this.renderOSDisplay();
              return;
            }
          }
        }
      }
      return;
    }

    if (act === 'frac') {
      if (this.activeModel === 'fx-991ex') {
        this.handleClassWizAction('frac');
      } else {
        this.insertFractionToken(false);
        this.renderOSDisplay();
      }
      return;
    }
    if (act === 'mixed-frac') {
      if (this.activeModel === 'fx-991ex') {
        this.handleClassWizAction('mixed-frac');
      } else {
        this.insertFractionToken(true);
        this.renderOSDisplay();
      }
      return;
    }

    if (this.confirmDialog) {
      if (act === 'exit' || act === 'ac') {
        this.confirmDialog = null;
        this.confirmModalEl?.classList.add('hidden');
        this.renderOSDisplay();
      }
      return;
    }

    if (act === 'menu') {
      this.menuOpen = !this.menuOpen;
      this.mainMenuEl?.classList.toggle('hidden', !this.menuOpen);
      if (this.menuOpen && this.activeModel === 'fx-cg50') {
        this.renderMainMenuTiles();
      }
      this.renderOSDisplay();
      return;
    }

    if (act.startsWith('app:')) {
      this.launchAppByKey(act.slice(4));
      return;
    }

    if (this.menuOpen) {
      if (this.activeModel === 'fx-991ex') {
        if (act === 'dpad:right') {
          this.menuCursorIdx = (this.menuCursorIdx + 1) % CLASSWIZ_MENU_APPS.length;
          this.renderOSDisplay();
          return;
        }
        if (act === 'dpad:left') {
          this.menuCursorIdx = (this.menuCursorIdx - 1 + CLASSWIZ_MENU_APPS.length) % CLASSWIZ_MENU_APPS.length;
          this.renderOSDisplay();
          return;
        }
        if (act === 'dpad:down') {
          this.menuCursorIdx = (this.menuCursorIdx + 4) % CLASSWIZ_MENU_APPS.length;
          this.renderOSDisplay();
          return;
        }
        if (act === 'dpad:up') {
          this.menuCursorIdx = (this.menuCursorIdx - 4 + CLASSWIZ_MENU_APPS.length) % CLASSWIZ_MENU_APPS.length;
          this.renderOSDisplay();
          return;
        }
        if (act === 'exe') {
          const app = CLASSWIZ_MENU_APPS[this.menuCursorIdx];
          if (app) {
            this.activeAppId = app.id;
            this.menuOpen = false;
            this.renderOSDisplay();
            if (this.onToast) this.onToast(`ClassWiz Mode: ${app.title}`);
          }
          return;
        }
        if (act.startsWith('ins:') || act.startsWith('var:')) {
          let k = act.slice(4).toUpperCase();
          if (act === 'ins:-' || act === 'fact') k = 'A';
          else if (act === 'ins:°' || act === 'ins:dms') k = 'B';
          else if (act.startsWith('ins:abs')) k = 'C';
          const app = CLASSWIZ_MENU_APPS.find((a) => a.key === k);
          if (app) {
            this.activeAppId = app.id;
            this.menuOpen = false;
            this.renderOSDisplay();
            if (this.onToast) this.onToast(`ClassWiz Mode: ${app.title}`);
            return;
          }
        }
        if (act === 'exit' || act === 'ac') {
          this.menuOpen = false;
          this.renderOSDisplay();
          return;
        }
        return;
      }

      if (act === 'dpad:right') this.moveMenuCursor(1);
      else if (act === 'dpad:left') this.moveMenuCursor(-1);
      else if (act === 'dpad:down') this.moveMenuCursor(4);
      else if (act === 'dpad:up') this.moveMenuCursor(-4);
      else if (act === 'exe') {
        const app = CG50_MENU_APPS[this.menuCursorIdx];
        if (app) this.launchAppByKey(app.key);
      } else if (act.startsWith('ins:') || act.startsWith('var:')) {
        const k = act.slice(4).toUpperCase();
        if (CG50_MENU_APPS.some((a) => a.key === k)) {
          this.launchAppByKey(k);
        }
      } else if (act === 'exit' || act === 'ac') {
        this.menuOpen = false;
        this.mainMenuEl?.classList.add('hidden');
      }
      return;
    }

    if (this.activeModel === 'fx-991ex') {
      if (this.handleClassWizAction(act)) return;
    }

    if (this.activeModel === 'fx-cg50' && this.activeAppId === 'runmat' && this.runMatView === 'console' && act.startsWith('dpad:') && !this.catalogOpen) {
      const loadEntry = (idx) => {
        const entry = this.historyEntries[idx];
        if (!entry) return;
        this.currentInput = entry.expr || '';
        this.calcInputState = this.parseInputStringToTokens(this.currentInput);
        this.cwResultCleared = false;
      };
      if (act === 'dpad:left' || act === 'dpad:right') {
        if (this.cwHistoryIndex >= 0 && this.historyEntries[this.cwHistoryIndex]) {
          loadEntry(this.cwHistoryIndex);
          this.cwHistoryIndex = -1;
        } else {
          this.handleFracDpad(act === 'dpad:left' ? 'left' : 'right');
        }
        this.renderOSDisplay();
        return;
      }
      if (act === 'dpad:up') {
        if (this.calcInputState?.cursor && (this.calcInputState.cursor.inTpl || this.calcInputState.cursor.inFrac)) {
          if (this.handleFracDpad('up')) {
            this.renderOSDisplay();
            return;
          }
        }
        if (this.historyEntries.length > 0) {
          if (this.cwHistoryIndex === -1) this.cwHistoryIndex = this.historyEntries.length - 1;
          else if (this.cwHistoryIndex > 0) this.cwHistoryIndex -= 1;
          loadEntry(this.cwHistoryIndex);
          this.renderOSDisplay();
        }
        return;
      }
      if (act === 'dpad:down') {
        if (this.calcInputState?.cursor && (this.calcInputState.cursor.inTpl || this.calcInputState.cursor.inFrac)) {
          if (this.handleFracDpad('down')) {
            this.renderOSDisplay();
            return;
          }
        }
        if (this.cwHistoryIndex >= 0) {
          if (this.cwHistoryIndex < this.historyEntries.length - 1) {
            this.cwHistoryIndex += 1;
            loadEntry(this.cwHistoryIndex);
          } else {
            this.cwHistoryIndex = -1;
            this.currentInput = '';
            this.resetInputTokens();
          }
          this.renderOSDisplay();
        }
        return;
      }
    }

    if (act.startsWith('dpad:') && this.activeAppId === 'runmat' && this.runMatView === 'mat-list') {
      const keys = ['A', 'B', 'C', 'D', 'E', 'F'];
      const curIdx = keys.indexOf(this.selectedMatKey);
      if (act === 'dpad:down') {
        this.selectedMatKey = keys[(curIdx + 1) % keys.length];
      } else if (act === 'dpad:up') {
        this.selectedMatKey = keys[(curIdx - 1 + keys.length) % keys.length];
      }
      this.renderOSDisplay();
      return;
    }

    // Section 2 (Task 36): D-Pad handling for Graph (Trace / G-Solv root cycling / Pan) & Conics
    if (act.startsWith('dpad:')) {
      if (this.activeAppId === 'graph') {
        if (this.graphSubView === 'funcs') {
          const slots = ['Y1', 'Y2', 'Y3', 'Y4'];
          const idx = slots.indexOf(this.graphCursorSlot);
          if (act === 'dpad:down') this.graphCursorSlot = slots[(idx + 1) % 4];
          else if (act === 'dpad:up') this.graphCursorSlot = slots[(idx + 3) % 4];
          this.renderOSDisplay();
          return;
        }
        if (this.graphSubView === 'plot') {
          if (this.gSolvState.type && this.gSolvState.points.length > 1) {
            if (act === 'dpad:right') {
              this.gSolvState.idx = (this.gSolvState.idx + 1) % this.gSolvState.points.length;
              this.renderOSDisplay();
              return;
            }
            if (act === 'dpad:left') {
              this.gSolvState.idx =
                (this.gSolvState.idx - 1 + this.gSolvState.points.length) %
                this.gSolvState.points.length;
              this.renderOSDisplay();
              return;
            }
          }
          if (this.traceState.active) {
            const spanX = this.vWin.xMax - this.vWin.xMin;
            if (act === 'dpad:right') this.traceState.x += spanX / 50;
            else if (act === 'dpad:left') this.traceState.x -= spanX / 50;
            else if (act === 'dpad:up' || act === 'dpad:down') {
              const activeSlots = ['Y1', 'Y2', 'Y3', 'Y4'].filter(
                (k) => this.graphEnabled[k] && (this.graphFuncs[k] || '').trim()
              );
              if (activeSlots.length > 1) {
                const cur = activeSlots.indexOf(this.traceState.fnKey);
                this.traceState.fnKey = activeSlots[(cur + 1) % activeSlots.length];
              }
            }
            this.renderOSDisplay();
            return;
          }
          // Pan V-Window when neither Trace nor G-Solv is active
          const dx = (this.vWin.xMax - this.vWin.xMin) * 0.12;
          const dy = (this.vWin.yMax - this.vWin.yMin) * 0.12;
          if (act === 'dpad:right') { this.vWin.xMin += dx; this.vWin.xMax += dx; }
          else if (act === 'dpad:left') { this.vWin.xMin -= dx; this.vWin.xMax -= dx; }
          else if (act === 'dpad:up') { this.vWin.yMin += dy; this.vWin.yMax += dy; }
          else if (act === 'dpad:down') { this.vWin.yMin -= dy; this.vWin.yMax -= dy; }
          this.renderOSDisplay();
          return;
        }
      }

      if (this.activeAppId === 'conic' && this.conicConfig.subView === 'select') {
        if (act === 'dpad:down') {
          this.conicConfig.templateIdx =
            (this.conicConfig.templateIdx + 1) % this.conicTemplates.length;
        } else if (act === 'dpad:up') {
          this.conicConfig.templateIdx =
            (this.conicConfig.templateIdx - 1 + this.conicTemplates.length) %
            this.conicTemplates.length;
        }
        this.renderOSDisplay();
        return;
      }
    }

    if (this.catalogOpen) {
      if (act === 'dpad:up') {
        const cmds = this.getCatalogCommands();
        this.catalogCursorIdx = Math.max(0, this.catalogCursorIdx - 1);
        this.renderOSDisplay();
        return;
      }
      if (act === 'dpad:down') {
        const cmds = this.getCatalogCommands();
        this.catalogCursorIdx = Math.min(cmds.length - 1, this.catalogCursorIdx + 1);
        this.renderOSDisplay();
        return;
      }
      if (act === 'exe') {
        const cmds = this.getCatalogCommands();
        const cmd = cmds[this.catalogCursorIdx];
        if (cmd) this.appendInputToken(cmd.insert || cmd.name);
        this.catalogOpen = false;
        this.renderOSDisplay();
        return;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        const letter = act.slice(4).toUpperCase();
        const cmds = this.getCatalogCommands();
        const foundIdx = cmds.findIndex((c) => c.name.toUpperCase().startsWith(letter));
        if (foundIdx !== -1) {
          this.catalogCursorIdx = foundIdx;
          this.renderOSDisplay();
          return;
        }
      }
    }

    if (act === 'exit') {
      if (this.catalogOpen) {
        this.catalogOpen = false;
        this.renderOSDisplay();
        return;
      }
      if (this.optnMenu) {
        if (this.optnMenu === 'root' || this.optnMenu === 'root-p2') {
          this.optnMenu = null;
        } else {
          this.optnMenu = 'root';
        }
        this.renderOSDisplay();
        return;
      }
      if (this.varsMenu) {
        if (this.varsMenu === 'root') {
          this.varsMenu = null;
        } else {
          this.varsMenu = 'root';
        }
        this.renderOSDisplay();
        return;
      }
      if (this.activeAppId === 'graph') {
        if (this.graphBarMode !== 'root') {
          this.graphBarMode = 'root';
          this.renderOSDisplay();
          return;
        }
        if (this.graphSubView !== 'plot') {
          this.graphSubView = 'plot';
          this.renderOSDisplay();
          return;
        }
        if (this.traceState.active || this.gSolvState.type) {
          this.traceState.active = false;
          this.gSolvState.type = null;
          this.renderOSDisplay();
          return;
        }
      }
      if (this.activeAppId === 'dyna' && this.dynaState.subView !== 'plot') {
        this.dynaState.subView = 'plot';
        this.renderOSDisplay();
        return;
      }
      if (this.activeAppId === 'conic' && this.conicConfig.subView !== 'select') {
        this.conicConfig.subView =
          this.conicConfig.subView === 'plot' ? 'params' : 'select';
        this.renderOSDisplay();
        return;
      }
      if (this.activeAppId === 'stat') {
        if (this.statSubView !== 'lists') {
          this.statSubView = 'lists';
          this.statBarMode = 'root';
          this.renderOSDisplay();
          return;
        }
        if (this.statBarMode !== 'root') {
          this.statBarMode = 'root';
          this.renderOSDisplay();
          return;
        }
      }
      if (this.activeAppId === 'table' && this.tableConfig.subView !== 'funcs') {
        this.tableConfig.subView =
          this.tableConfig.subView === 'plot' ? 'table' : 'funcs';
        this.renderOSDisplay();
        return;
      }
      if (this.activeAppId === 'recur' && this.recurConfig.subView !== 'func') {
        this.recurConfig.subView =
          this.recurConfig.subView === 'plot' ? 'table' : 'func';
        this.renderOSDisplay();
        return;
      }
      if (this.activeAppId === 'fin' && this.finConfig.subMode !== 'menu') {
        this.finConfig.subMode = 'menu';
        this.renderOSDisplay();
        return;
      }
      if (this.activeAppId === 'basen' && this.progBaseNConfig.subMode !== 'prgm-list') {
        this.progBaseNConfig.subMode = 'prgm-list';
        this.renderOSDisplay();
        return;
      }
      if (this.activeAppId === 'sys' && this.sysConfig.subView !== 'main') {
        this.sysConfig.subView = 'main';
        this.renderOSDisplay();
        return;
      }      
      if (this.activeAppId === 'runmat') {
        if (this.runMatView === 'mat-edit') {
          this.runMatView = 'mat-list';
          this.renderOSDisplay();
          return;
        }
        if (this.runMatView === 'mat-list') {
          this.runMatView = 'console';
          this.renderOSDisplay();
          return;
        }
        if (this.runMatSubbar !== 'root') {
          this.runMatSubbar = 'root';
          this.renderOSDisplay();
          return;
        }
      }
      if (this.activeAppId === 'eqn' && this.eqnSubMode !== 'menu') {
        if (this.simulSolved) {
          this.simulSolved = null;
        } else if (this.polySolved) {
          this.polySolved = null;
        } else {
          this.eqnSubMode = 'menu';
        }
        this.renderOSDisplay();
        return;
      }
      this.menuOpen = true;
      this.mainMenuEl?.classList.remove('hidden');
      return;
    }

    if (act === 'sto-mode') {
      if (!this.stoPending && this.currentInput.trim()) {
        // 7 STO A stores the value of the current expression, not a stale Ans.
        try {
          const val = this.evaluateExpression(this.currentInput);
          if (typeof val === 'number' && Number.isFinite(val)) {
            this.lastNumericResult = val;
            this.ansValue = val;
            this.currentInput = '';
            this.resetInputTokens();
          }
        } catch (_) {}
      }
      this.stoPending = !this.stoPending;
      this.renderOSDisplay();
      return;
    }

    if (act.startsWith('var:')) {
      const vName = act.slice(4);
      if (this.stoPending) {
        this.vars[vName] = this.lastNumericResult;
        this.stoPending = false;
        this.historyEntries.push({
          expr: `${this.lastNumericResult} → ${vName}`,
          val: this.lastNumericResult,
          displayMode: 'dec'
        });
        this.syncStatusIndicators();
        this.renderOSDisplay();
        return;
      }
      this.appendInputToken(vName);
      return;
    }

    if (act.startsWith('ins:')) {
      const tk = act.slice(4);
      if (tk === 'deriv(') { this.insertTemplateToken('deriv', { body: 'X^2', at: '3' }); this.renderOSDisplay(); }
      else if (tk === 'integrate(') { this.insertTemplateToken('integral', { body: 'X^2', lower: '0', upper: '3' }); this.renderOSDisplay(); }
      else this.appendInputToken(tk);
      return;
    }

    switch (act) {
      case 'ac':
        if (this.menuOpen || this.setupOpen || this.qrOpen || this.recallOpen || this.resetOpen) {
          this.menuOpen = false;
          this.setupOpen = false;
          this.qrOpen = false;
          this.recallOpen = false;
          this.resetOpen = false;
          this.stoPending = false;
          this.renderOSDisplay();
          return;
        }
        this.stoPending = false;
        this.cwHistoryIndex = -1;
        this.resetInputTokens();
        if (this.currentInput) {
          this.currentInput = '';
        } else {
          this.runMatSubbar = 'del';
        }
        this.renderOSDisplay();
        break;
      case 'on':
        this.menuOpen = false;
        this.setupOpen = false;
        this.qrOpen = false;
        this.recallOpen = false;
        this.resetOpen = false;
        this.currentInput = '';
        this.cwHistoryIndex = -1;
        this.renderOSDisplay();
        break;
      case 'qr':
        this.qrOpen = !this.qrOpen;
        if (this.qrOpen) {
          this.menuOpen = false;
          this.setupOpen = false;
          this.recallOpen = false;
          this.resetOpen = false;
        }
        this.renderOSDisplay();
        break;
      case 'recall':
        this.recallOpen = !this.recallOpen;
        if (this.recallOpen) {
          this.menuOpen = false;
          this.setupOpen = false;
          this.qrOpen = false;
          this.resetOpen = false;
        }
        this.renderOSDisplay();
        break;
      case 'reset':
        this.resetOpen = !this.resetOpen;
        if (this.resetOpen) {
          this.menuOpen = false;
          this.setupOpen = false;
          this.qrOpen = false;
          this.recallOpen = false;
        }
        this.renderOSDisplay();
        break;
      case 'fact': {
        const valToFactor = this.lastNumericResult;
        const factStr = primeFactorization(valToFactor);
        if (factStr) {
          if (this.onToast) this.onToast(`FACT: ${valToFactor} = ${factStr.replace(/<[^>]+>/g, '')}`);
        } else {
          if (this.onToast) this.onToast('Cannot factorize (requires positive integer ≤ 10^10)');
        }
        this.renderOSDisplay();
        break;
      }
      case 'eng':
        this.engShift = (this.engShift || 0) + 1;
        if (this.historyEntries.length > 0) {
          const idx = this.cwHistoryIndex >= 0 ? this.cwHistoryIndex : this.historyEntries.length - 1;
          this.historyEntries[idx].displayMode = 'dec';
        }
        this.renderOSDisplay();
        break;
      case 'eng-left':
        this.engShift = Math.max(0, (this.engShift || 0) - 1);
        if (this.historyEntries.length > 0) {
          const idx = this.cwHistoryIndex >= 0 ? this.cwHistoryIndex : this.historyEntries.length - 1;
          this.historyEntries[idx].displayMode = 'dec';
        }
        this.renderOSDisplay();
        break;
      case 'm-plus': {
        let valToAdd = this.lastNumericResult;
        if (this.currentInput.trim()) {
          try {
            valToAdd = this.evaluateMathString(this.currentInput);
            this.currentInput = '';
            this.resetInputTokens();
          } catch (_) {}
        }
        this.independentMemoryM = (this.independentMemoryM || 0) + (Number(valToAdd) || 0);
        this.vars.M = this.independentMemoryM;
        if (this.onToast) this.onToast(`M+ (M = ${formatClassWizNumeric(this.independentMemoryM)})`);
        this.renderOSDisplay();
        break;
      }
      case 'm-minus': {
        let valToSub = this.lastNumericResult;
        if (this.currentInput.trim()) {
          try {
            valToSub = this.evaluateMathString(this.currentInput);
            this.currentInput = '';
            this.resetInputTokens();
          } catch (_) {}
        }
        this.independentMemoryM = (this.independentMemoryM || 0) - (Number(valToSub) || 0);
        this.vars.M = this.independentMemoryM;
        if (this.onToast) this.onToast(`M− (M = ${formatClassWizNumeric(this.independentMemoryM)})`);
        this.renderOSDisplay();
        break;
      }
      case 'const':
        if (this.activeModel === 'fx-991ex') {
          this.handleClassWizAction('const');
        } else {
          this.appendInputToken('c');
        }
        break;
      case 'conv':
        this.appendInputToken('▶');
        break;
      case 'solve':
        this.dispatchCalculatorAction('exe');
        break;
      case 'close':
        this.toggleCalculator(false);
        break;
      case 'del':
        if (this.calcInputState?.cursor?.inFrac || (this.calcInputState?.tokens && this.calcInputState.tokens.length > 0)) {
          this.handleFracDel();
        } else if (this.currentInput.length > 0) {
          this.currentInput = this.currentInput.slice(0, -1);
        } else {
          this.runMatSubbar = 'del';
        }
        this.renderOSDisplay();
        break;
      case 'toggle-sd':
        if (this.currentInput.trim() && this.historyEntries.length === 0) {
          this.dispatchCalculatorAction('exe');
        }
        if (this.historyEntries.length > 0) {
          const targetIdx = this.cwHistoryIndex >= 0 ? this.cwHistoryIndex : this.historyEntries.length - 1;
          const target = this.historyEntries[targetIdx];
          target.displayMode = target.displayMode === 'dec' ? 'frac' : 'dec';
          this.renderOSDisplay();
        }
        break;
      case 'toggle-mixed':
        this.fracDisplayMode = this.fracDisplayMode === 'd/c' ? 'ab/c' : 'd/c';
        const fracStat = this.winEl.querySelector('#cg-stat-frac');
        if (fracStat) fracStat.textContent = this.fracDisplayMode;
        if (this.historyEntries.length > 0) {
          this.historyEntries[this.historyEntries.length - 1].displayMode = 'frac';
        }
        this.renderOSDisplay();
        break;
      case 'setup':
      case 'setup-angle':
        this.setupOpen = !this.setupOpen;
        if (this.setupOpen) {
          this.menuOpen = false;
          this.mainMenuEl?.classList.add('hidden');
        }
        this.renderOSDisplay();
        break;
      case 'optn':
        this.varsMenu = null;
        this.optnMenu = this.optnMenu ? null : 'root';
        this.renderOSDisplay();
        break;
      case 'vars':
        this.optnMenu = null;
        this.varsMenu = this.varsMenu ? null : 'root';
        this.renderOSDisplay();
        break;
      case 'catalog':
        this.catalogOpen = !this.catalogOpen;
        if (this.catalogOpen) {
          this.optnMenu = null;
          this.varsMenu = null;
          this.setupOpen = false;
          this.menuOpen = false;
        }
        this.renderOSDisplay();
        break;
      case 'stamp':
        this.stampToBoard();
        break;
      case 'ins-toggle':
        this.insertMode = !this.insertMode;
        if (this.onToast) this.onToast(this.insertMode ? 'INS' : 'OVR');
        this.renderOSDisplay();
        break;
      case 'undo':
        this.undoLastEdit();
        this.renderOSDisplay();
        break;
      case 'clip':
        this.calcClipboard = this.currentInput || '';
        if (this.onToast) this.onToast(`CLIP: ${this.calcClipboard || '(empty)'}`);
        this.renderOSDisplay();
        break;
      case 'paste':
        if (this.calcClipboard) {
          if (this.currentInput) {
            this.appendTokenToInput(this.calcClipboard);
          } else {
            this.currentInput = this.calcClipboard;
            this.calcInputState = this.parseInputStringToTokens(this.currentInput);
          }
          this.renderOSDisplay();
        } else if (this.onToast) {
          this.onToast('PASTE: clipboard empty');
        }
        break;
      case 'format':
        if (this.historyEntries.length > 0) {
          const lastFmt = this.historyEntries[this.historyEntries.length - 1];
          lastFmt.displayMode = lastFmt.displayMode === 'dec' ? 'frac' : 'dec';
        } else if (this.onToast) {
          this.onToast('FORMAT');
        }
        this.renderOSDisplay();
        break;
      case 'exe':
        this.cwHistoryIndex = -1;
        this.executeCurrentInput();
        break;
      default:
        break;
    }
  }

  syncStatusIndicators() {
    if (!this.winEl) return;
    if (this.activeModel === 'fx-991ex') {
      this.winEl.querySelector('#cw-ind-shift')?.classList.toggle('active', Boolean(this.shiftActive));
      this.winEl.querySelector('#cw-ind-alpha')?.classList.toggle('active', Boolean(this.alphaActive));
      this.winEl.querySelector('#cw-ind-m')?.classList.toggle('active', Boolean((this.vars?.M || 0) !== 0 || (this.independentMemoryM || 0) !== 0));
      this.winEl.querySelector('#cw-ind-sto')?.classList.toggle('active', Boolean(this.stoPending));
      const angEl = this.winEl.querySelector('#cw-ind-angle');
      if (angEl) {
        angEl.textContent = this.angleUnit === 'Rad' ? 'R' : (this.angleUnit === 'Gra' ? 'G' : 'D');
      }
      this.winEl.querySelector('#cw-ind-fix')?.classList.toggle('active', Boolean(this.setupSettings?.display?.startsWith('Fix')));
      this.winEl.querySelector('#cw-ind-sci')?.classList.toggle('active', Boolean(this.setupSettings?.display?.startsWith('Sci')));
      this.winEl.querySelector('#cw-ind-math')?.classList.toggle('active', (this.setupSettings?.inputOutput || 'Math') === 'Math');
      const arrowEl = this.winEl.querySelector('#cw-ind-arrows');
      if (arrowEl) {
        arrowEl.classList.toggle('active', this.historyEntries.length > 0);
      }
      const topDegRad = this.winEl.querySelector('[data-top-act="deg-rad"]');
      if (topDegRad) topDegRad.textContent = this.angleUnit;
      return;
    }

    this.winEl.querySelector('#cg-stat-shift')?.classList.toggle('hidden', !this.shiftActive);
    this.winEl.querySelector('#cg-stat-alpha')?.classList.toggle('hidden', !this.alphaActive);

    const ioEl = this.winEl.querySelector('#cg-stat-io');
    if (ioEl && this.setupSettings) ioEl.textContent = this.setupSettings.inputOutput;

    const angleEl = this.winEl.querySelector('#cg-stat-angle');
    if (angleEl && this.setupSettings) angleEl.textContent = this.setupSettings.angle;

    const topDegRad = this.winEl.querySelector('[data-top-act="deg-rad"]');
    if (topDegRad && this.setupSettings) topDegRad.textContent = this.setupSettings.angle;

    const dispEl = this.winEl.querySelector('#cg-stat-disp');
    if (dispEl && this.setupSettings) dispEl.textContent = this.setupSettings.display;

    const fracEl = this.winEl.querySelector('#cg-stat-frac');
    if (fracEl && this.setupSettings) fracEl.textContent = this.setupSettings.fracResult;

    const cplxEl = this.winEl.querySelector('#cg-stat-cplx');
    if (cplxEl && this.setupSettings) cplxEl.textContent = this.setupSettings.complexMode;

    this.winEl.querySelector('#cg-stat-mem')?.classList.toggle('hidden', !((this.vars?.M || 0) !== 0 || (this.independentMemoryM || 0) !== 0));

    const appNameEl = this.winEl.querySelector('#cg-stat-appname');
    if (appNameEl) {
      if (this.setupOpen) {
        appNameEl.textContent = 'SET UP';
      } else {
        const appObj = CG50_MENU_APPS.find((a) => a.id === this.activeAppId);
        if (appObj) appNameEl.textContent = appObj.title;
      }
    }
  }

  getSetupItems() {
    return [
      {
        key: 'inputOutput',
        label: 'Input/Output',
        options: [
          { f: 1, label: 'Math', val: 'Math' },
          { f: 2, label: 'Line', val: 'Line' }
        ]
      },
      {
        key: 'mode',
        label: 'Mode',
        options: [
          { f: 1, label: 'Comp', val: 'Comp' },
          { f: 2, label: 'Dec', val: 'Dec' },
          { f: 3, label: 'Hex', val: 'Hex' },
          { f: 4, label: 'Bin', val: 'Bin' },
          { f: 5, label: 'Oct', val: 'Oct' }
        ]
      },
      {
        key: 'fracResult',
        label: 'Frac Result',
        options: [
          { f: 1, label: 'd/c', val: 'd/c' },
          { f: 2, label: 'ab/c', val: 'ab/c' }
        ]
      },
      {
        key: 'funcType',
        label: 'Func Type',
        options: [
          { f: 1, label: 'Y=', val: 'Y=' },
          { f: 2, label: 'r=', val: 'r=' },
          { f: 3, label: 'Parm', val: 'Parm' },
          { f: 4, label: 'X=', val: 'X=' }
        ]
      },
      {
        key: 'drawType',
        label: 'Draw Type',
        options: [
          { f: 1, label: 'Connect', val: 'Connect' },
          { f: 2, label: 'Plot', val: 'Plot' }
        ]
      },
      {
        key: 'derivative',
        label: 'Derivative',
        options: [
          { f: 1, label: 'On', val: 'On' },
          { f: 2, label: 'Off', val: 'Off' }
        ]
      },
      {
        key: 'angle',
        label: 'Angle',
        options: [
          { f: 1, label: 'Deg', val: 'Deg' },
          { f: 2, label: 'Rad', val: 'Rad' },
          { f: 3, label: 'Gra', val: 'Gra' }
        ]
      },
      {
        key: 'complexMode',
        label: 'Complex Mode',
        options: [
          { f: 1, label: 'Real', val: 'Real' },
          { f: 2, label: 'a+bi', val: 'a+bi' },
          { f: 3, label: 'r∠θ', val: 'r∠θ' }
        ]
      },
      {
        key: 'coord',
        label: 'Coord',
        options: [
          { f: 1, label: 'On', val: 'On' },
          { f: 2, label: 'Off', val: 'Off' }
        ]
      },
      {
        key: 'grid',
        label: 'Grid',
        options: [
          { f: 1, label: 'On', val: 'On' },
          { f: 2, label: 'Line', val: 'Line' },
          { f: 3, label: 'Off', val: 'Off' }
        ]
      },
      {
        key: 'axes',
        label: 'Axes',
        options: [
          { f: 1, label: 'On', val: 'On' },
          { f: 2, label: 'Scale', val: 'Scale' },
          { f: 3, label: 'Off', val: 'Off' }
        ]
      },
      {
        key: 'label',
        label: 'Label',
        options: [
          { f: 1, label: 'On', val: 'On' },
          { f: 2, label: 'Off', val: 'Off' }
        ]
      },
      {
        key: 'display',
        label: 'Display',
        options: [
          { f: 1, label: 'Fix', val: 'Fix' },
          { f: 2, label: 'Sci', val: 'Sci' },
          { f: 3, label: 'Norm', val: 'Norm' },
          { f: 4, label: 'Eng', val: 'Eng' }
        ]
      },
      {
        key: 'statWind',
        label: 'Stat Wind',
        options: [
          { f: 1, label: 'Auto', val: 'Auto' },
          { f: 2, label: 'Manual', val: 'Manual' }
        ]
      },
      {
        key: 'residList',
        label: 'Resid List',
        options: [
          { f: 1, label: 'None', val: 'None' },
          { f: 2, label: 'LIST', val: 'List1' }
        ]
      },
      {
        key: 'dualScreen',
        label: 'Dual Screen',
        options: [
          { f: 1, label: 'G+G', val: 'G+G' },
          { f: 2, label: 'GtoT', val: 'GtoT' },
          { f: 3, label: 'Off', val: 'Off' }
        ]
      },
      {
        key: 'simulGraph',
        label: 'Simul Graph',
        options: [
          { f: 1, label: 'On', val: 'On' },
          { f: 2, label: 'Off', val: 'Off' }
        ]
      },
      {
        key: 'simplify',
        label: 'Simplify',
        options: [
          { f: 1, label: 'Auto', val: 'Auto' },
          { f: 2, label: 'Manual', val: 'Manual' }
        ]
      },
      {
        key: 'q1q3',
        label: 'Q1Q3 Type',
        options: [
          { f: 1, label: 'Std', val: 'Std' },
          { f: 2, label: 'OnData', val: 'OnData' }
        ]
      }
    ];
  }

  moveSetupCursor(delta) {
    const items = this.getSetupItems();
    this.setupCursorIdx = Math.max(0, Math.min(items.length - 1, this.setupCursorIdx + delta));
    this.renderOSDisplay();
  }

  applySetupOption(item, opt) {
    if (!item || !opt) return;
    if (item.key === 'display') {
      if (opt.val === 'Fix') {
        const curDigits = this.setupSettings.display.startsWith('Fix')
          ? parseInt(this.setupSettings.display.slice(3), 10) || 0
          : 1;
        const nextDigits = (curDigits + 1) % 10;
        this.setupSettings.display = `Fix${nextDigits}`;
      } else if (opt.val === 'Sci') {
        const curDigits = this.setupSettings.display.startsWith('Sci')
          ? parseInt(this.setupSettings.display.slice(3), 10) || 0
          : 2;
        const nextDigits = (curDigits + 1) % 10;
        this.setupSettings.display = `Sci${nextDigits}`;
      } else if (opt.val === 'Norm') {
        this.setupSettings.display = this.setupSettings.display === 'Norm1' ? 'Norm2' : 'Norm1';
      } else {
        this.setupSettings.display = opt.val;
      }
    } else {
      this.setupSettings[item.key] = opt.val;
    }

    if (item.key === 'angle') {
      this.angleUnit = this.setupSettings.angle;
    } else if (item.key === 'fracResult') {
      this.fracDisplayMode = this.setupSettings.fracResult;
    } else if (item.key === 'derivative') {
      this.tableConfig.showDeriv = this.setupSettings.derivative === 'On';
    } else if (item.key === 'mode') {
      if (this.setupSettings.mode !== 'Comp') {
        const baseMap = { Dec: 10, Hex: 16, Bin: 2, Oct: 8 };
        if (baseMap[this.setupSettings.mode]) {
          this.progBaseNConfig.baseMode = baseMap[this.setupSettings.mode];
        }
      }
    }

    this.syncStatusIndicators();
    this.renderOSDisplay();
  }

  renderSetupScreen() {
    const vp = this.osViewportEl;
    if (!vp) return;

    const items = this.getSetupItems();
    if (this.setupCursorIdx >= items.length) this.setupCursorIdx = items.length - 1;
    if (this.setupCursorIdx < 0) this.setupCursorIdx = 0;

    const curItem = items[this.setupCursorIdx];

    const rowsHtml = items
      .map((item, idx) => {
        const isSel = idx === this.setupCursorIdx;
        const val = this.setupSettings[item.key] || '';
        return `
          <div class="cg-setup-row ${isSel ? 'active' : ''}" data-setup-idx="${idx}">
            <span class="cg-setup-key">${item.label}</span>
            <span class="cg-setup-val">: ${val}</span>
          </div>
        `;
      })
      .join('');

    vp.innerHTML = `
      <div class="cg-setup-container">
        <div class="cg-setup-header">
          <span>Mode Settings (SET UP)</span>
          <span style="font-size:9.5px;color:#e0f2fe;">[EXIT] Return</span>
        </div>
        <div class="cg-setup-list" id="cg-setup-scroll-list">
          ${rowsHtml}
        </div>
      </div>
    `;

    requestAnimationFrame(() => {
      const activeEl = vp.querySelector('.cg-setup-row.active');
      activeEl?.scrollIntoView({ block: 'nearest' });
    });

    vp.querySelectorAll('[data-setup-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.getAttribute('data-setup-idx'));
        if (this.setupCursorIdx === idx) {
          const item = items[idx];
          if (item && item.options && item.options.length > 0) {
            const curVal = this.setupSettings[item.key];
            const optIdx = item.options.findIndex((o) => o.val === curVal || (item.key === 'display' && curVal.startsWith(o.val)));
            const nextOpt = item.options[(optIdx + 1) % item.options.length];
            this.applySetupOption(item, nextOpt);
            return;
          }
        }
        this.setupCursorIdx = idx;
        this.renderOSDisplay();
      });
    });

    if (curItem && curItem.options) {
      const softKeyDefs = new Array(6).fill(null);
      curItem.options.forEach((opt) => {
        if (opt.f >= 1 && opt.f <= 6) {
          softKeyDefs[opt.f - 1] = { label: opt.label };
        }
      });
      this.setSoftKeys(softKeyDefs);
    } else {
      this.setSoftKeys([]);
    }

    this.syncStatusIndicators();
  }

  formatNumericResult(val) {
    return formatDisplayNumberHTML(val, this.setupSettings?.display || 'Norm1');
  }

  handleOptnSoftKey(fNum) {
    if (this.optnMenu === 'root') {
      if (fNum === 1) this.optnMenu = 'list';
      else if (fNum === 2) this.optnMenu = 'matvct';
      else if (fNum === 3) this.optnMenu = 'cplx';
      else if (fNum === 4) this.optnMenu = 'calc';
      else if (fNum === 5) this.optnMenu = 'stat';
      else if (fNum === 6) this.optnMenu = 'root-p2';
      this.renderOSDisplay();
      return;
    }

    if (this.optnMenu === 'root-p2') {
      if (fNum === 1) this.optnMenu = 'hyprbl';
      else if (fNum === 2) this.optnMenu = 'prob';
      else if (fNum === 3) this.optnMenu = 'num';
      else if (fNum === 4) this.optnMenu = 'angl';
      else if (fNum === 5) this.optnMenu = 'esym';
      else if (fNum === 6) this.optnMenu = 'root';
      this.renderOSDisplay();
      return;
    }

    if (this.optnMenu === 'hyprbl') {
      const tokens = ['sinh(', 'cosh(', 'tanh(', 'asinh(', 'acosh(', 'atanh('];
      if (tokens[fNum - 1]) this.appendInputToken(tokens[fNum - 1]);
      return;
    }

    if (this.optnMenu === 'prob') {
      const tokens = ['!', ' nPr ', ' nCr ', 'RanNum'];
      if (tokens[fNum - 1]) this.appendInputToken(tokens[fNum - 1]);
      return;
    }

    if (this.optnMenu === 'num') {
      if (fNum === 1) this.appendInputToken('abs(');
      else if (fNum === 2) this.appendInputToken('int(');
      else if (fNum === 3) this.appendInputToken('frac(');
      else if (fNum === 4) this.appendInputToken('rnd(');
      else if (fNum === 5) this.appendInputToken('intg(');
      else if (fNum === 6) {
        this.optnMenu = 'num-p2';
        this.renderOSDisplay();
      }
      return;
    }

    if (this.optnMenu === 'num-p2') {
      if (fNum === 1) this.appendInputToken('gcd(');
      else if (fNum === 2) this.appendInputToken('lcm(');
      else if (fNum === 3) this.appendInputToken('mod(');
      else if (fNum === 6) {
        this.optnMenu = 'num';
        this.renderOSDisplay();
      }
      return;
    }

    if (this.optnMenu === 'cplx') {
      const tokens = ['i', 'abs(', 'arg(', 'conj(', 'ReP(', 'ImP('];
      if (tokens[fNum - 1]) this.appendInputToken(tokens[fNum - 1]);
      return;
    }

    if (this.optnMenu === 'calc') {
      const tokens = ['solve(', 'deriv(', 'deriv2(', 'integrate(', 'sum(', 'log('];
      if (tokens[fNum - 1]) this.appendInputToken(tokens[fNum - 1]);
      return;
    }

    if (this.optnMenu === 'matvct') {
      const tokens = ['Mat ', 'Vct ', 'Det Mat ', 'Trn Mat ', 'Identity ', 'Rref Mat '];
      if (tokens[fNum - 1]) this.appendInputToken(tokens[fNum - 1]);
      return;
    }

    if (this.optnMenu === 'list') {
      const tokens = ['List ', 'Dim ', 'Fill(', 'Seq(', 'Min(', 'Max('];
      if (tokens[fNum - 1]) this.appendInputToken(tokens[fNum - 1]);
      return;
    }

    if (this.optnMenu === 'angl') {
      const tokens = ['°', 'r', 'g', '°', 'pol(', 'rec('];
      if (tokens[fNum - 1]) this.appendInputToken(tokens[fNum - 1]);
      return;
    }

    if (this.optnMenu === 'esym') {
      const tokens = ['*10^-3', '*10^-6', '*10^-9', '*10^3', '*10^6', '*10^9'];
      if (tokens[fNum - 1]) this.appendInputToken(tokens[fNum - 1]);
      return;
    }
  }

  handleVarsSoftKey(fNum) {
    if (this.varsMenu === 'root') {
      if (fNum === 1) this.varsMenu = 'vwin';
      else if (fNum === 2) this.varsMenu = 'stat';
      else if (fNum === 3) this.varsMenu = 'grph';
      else if (fNum === 4) this.varsMenu = 'dyna';
      else if (fNum === 5) this.varsMenu = 'tabl';
      else if (fNum === 6) this.appendInputToken('X');
      this.renderOSDisplay();
      return;
    }

    if (this.varsMenu === 'vwin') {
      const vals = [this.vWin.xMin, this.vWin.xMax, this.vWin.xScale, this.vWin.yMin, this.vWin.yMax, this.vWin.yScale];
      if (vals[fNum - 1] !== undefined) this.appendInputToken(String(vals[fNum - 1]));
      return;
    }

    if (this.varsMenu === 'grph') {
      const fnKeys = ['Y1', 'Y2', 'Y3', 'Y4'];
      const fn = this.graphFuncs[fnKeys[fNum - 1]];
      if (fn) this.appendInputToken(`(${fn})`);
      return;
    }

    if (this.varsMenu === 'stat') {
      const l1 = this.statLists[1] || [];
      if (fNum === 1) {
        const mean = l1.length ? l1.reduce((s, v) => s + v, 0) / l1.length : 0;
        this.appendInputToken(String(Number(mean.toFixed(4))));
      } else if (fNum === 2) {
        const sum = l1.reduce((s, v) => s + v, 0);
        this.appendInputToken(String(sum));
      } else if (fNum === 3) {
        const min = l1.length ? Math.min(...l1) : 0;
        this.appendInputToken(String(min));
      } else if (fNum === 4) {
        const max = l1.length ? Math.max(...l1) : 0;
        this.appendInputToken(String(max));
      }
      return;
    }

    if (this.varsMenu === 'dyna') {
      const vals = [this.dynaState.start, this.dynaState.end, this.dynaState.step];
      if (vals[fNum - 1] !== undefined) this.appendInputToken(String(vals[fNum - 1]));
      return;
    }

    if (this.varsMenu === 'tabl') {
      const vals = [this.tableConfig.start, this.tableConfig.end, this.tableConfig.step];
      if (vals[fNum - 1] !== undefined) this.appendInputToken(String(vals[fNum - 1]));
      return;
    }
  }

  renderOptnSoftKeys() {
    if (this.optnMenu === 'root') {
      this.setSoftKeys([
        { label: 'LIST' },
        { label: 'MAT/VCT' },
        { label: 'CPLX' },
        { label: 'CALC' },
        { label: 'STAT' },
        { label: '▶' }
      ]);
    } else if (this.optnMenu === 'root-p2') {
      this.setSoftKeys([
        { label: 'HYPRBL' },
        { label: 'PROB' },
        { label: 'NUM' },
        { label: 'ANGL' },
        { label: 'ESYM' },
        { label: '▶' }
      ]);
    } else if (this.optnMenu === 'hyprbl') {
      this.setSoftKeys([
        { label: 'sinh' },
        { label: 'cosh' },
        { label: 'tanh' },
        { label: 'sinh⁻¹' },
        { label: 'cosh⁻¹' },
        { label: 'tanh⁻¹' }
      ]);
    } else if (this.optnMenu === 'prob') {
      this.setSoftKeys([
        { label: 'x!' },
        { label: 'nPr' },
        { label: 'nCr' },
        { label: 'Ran#' },
        null,
        null
      ]);
    } else if (this.optnMenu === 'num') {
      this.setSoftKeys([
        { label: 'Abs' },
        { label: 'Int' },
        { label: 'Frac' },
        { label: 'Rnd' },
        { label: 'Intg' },
        { label: '▶' }
      ]);
    } else if (this.optnMenu === 'num-p2') {
      this.setSoftKeys([
        { label: 'GCD' },
        { label: 'LCM' },
        { label: 'MOD' },
        null,
        null,
        { label: '▶' }
      ]);
    } else if (this.optnMenu === 'cplx') {
      this.setSoftKeys([
        { label: 'i' },
        { label: 'Abs' },
        { label: 'Arg' },
        { label: 'Conj' },
        { label: 'ReP' },
        { label: 'ImP' }
      ]);
    } else if (this.optnMenu === 'calc') {
      this.setSoftKeys([
        { label: 'Solve' },
        { label: 'd/dx' },
        { label: 'd²/dx²' },
        { label: '∫dx' },
        { label: 'Σ' },
        { label: 'logab' }
      ]);
    } else if (this.optnMenu === 'matvct') {
      this.setSoftKeys([
        { label: 'Mat' },
        { label: 'Vct' },
        { label: 'Det' },
        { label: 'Trn' },
        { label: 'Ide' },
        { label: 'Rref' }
      ]);
    } else if (this.optnMenu === 'list') {
      this.setSoftKeys([
        { label: 'List' },
        { label: 'Dim' },
        { label: 'Fill' },
        { label: 'Seq' },
        { label: 'Min' },
        { label: 'Max' }
      ]);
    } else if (this.optnMenu === 'angl') {
      this.setSoftKeys([
        { label: '°' },
        { label: 'r' },
        { label: 'g' },
        { label: '° \' "' },
        { label: 'Pol(' },
        { label: 'Rec(' }
      ]);
    } else if (this.optnMenu === 'esym') {
      this.setSoftKeys([
        { label: 'm' },
        { label: 'μ' },
        { label: 'n' },
        { label: 'k' },
        { label: 'M' },
        { label: 'G' }
      ]);
    }
  }

  renderVarsSoftKeys() {
    if (this.varsMenu === 'root') {
      this.setSoftKeys([
        { label: 'V-WIN' },
        { label: 'STAT' },
        { label: 'GRPH' },
        { label: 'DYNA' },
        { label: 'TABL' },
        { label: 'X' }
      ]);
    } else if (this.varsMenu === 'vwin') {
      this.setSoftKeys([
        { label: 'Xmin' },
        { label: 'Xmax' },
        { label: 'Xscl' },
        { label: 'Ymin' },
        { label: 'Ymax' },
        { label: 'Yscl' }
      ]);
    } else if (this.varsMenu === 'grph') {
      this.setSoftKeys([
        { label: 'Y1' },
        { label: 'Y2' },
        { label: 'Y3' },
        { label: 'Y4' },
        null,
        null
      ]);
    } else if (this.varsMenu === 'stat') {
      this.setSoftKeys([
        { label: 'x̄' },
        { label: 'Σx' },
        { label: 'minX' },
        { label: 'maxX' },
        null,
        null
      ]);
    } else if (this.varsMenu === 'dyna') {
      this.setSoftKeys([
        { label: 'Start' },
        { label: 'End' },
        { label: 'Step' },
        null,
        null,
        null
      ]);
    } else if (this.varsMenu === 'tabl') {
      this.setSoftKeys([
        { label: 'Start' },
        { label: 'End' },
        { label: 'Pitch' },
        null,
        null,
        null
      ]);
    }
  }

  getCatalogCommands() {
    const all = [
      { name: 'Abs', cat: 'Calc', insert: 'abs(', desc: 'Absolute Value' },
      { name: 'Acos (cos⁻¹)', cat: 'Calc', insert: 'acos(', desc: 'Inverse Cosine' },
      { name: 'Acosh', cat: 'Calc', insert: 'acosh(', desc: 'Inverse Hyperbolic Cosine' },
      { name: 'Angle (∠)', cat: 'Cplx', insert: '∠', desc: 'Polar Angle' },
      { name: 'Arg', cat: 'Cplx', insert: 'arg(', desc: 'Argument of Complex' },
      { name: 'Asin (sin⁻¹)', cat: 'Calc', insert: 'asin(', desc: 'Inverse Sine' },
      { name: 'Asinh', cat: 'Calc', insert: 'asinh(', desc: 'Inverse Hyperbolic Sine' },
      { name: 'Atan (tan⁻¹)', cat: 'Calc', insert: 'atan(', desc: 'Inverse Tangent' },
      { name: 'Atanh', cat: 'Calc', insert: 'atanh(', desc: 'Inverse Hyperbolic Tangent' },
      { name: 'Cbrt (³√)', cat: 'Calc', insert: 'cbrt(', desc: 'Cube Root' },
      { name: 'Conjugate (Conj)', cat: 'Cplx', insert: 'conj(', desc: 'Complex Conjugate' },
      { name: 'Cos', cat: 'Calc', insert: 'cos(', desc: 'Cosine' },
      { name: 'Cosh', cat: 'Calc', insert: 'cosh(', desc: 'Hyperbolic Cosine' },
      { name: 'CrossP', cat: 'Matrix', insert: 'CrossP(Vct A, Vct B)', desc: 'Vector Cross Product' },
      { name: 'd/dx (deriv)', cat: 'Calc', insert: 'deriv(', desc: 'First Derivative' },
      { name: 'd²/dx² (deriv2)', cat: 'Calc', insert: 'deriv2(', desc: 'Second Derivative' },
      { name: 'Det', cat: 'Matrix', insert: 'Det Mat ', desc: 'Matrix Determinant' },
      { name: 'Dim', cat: 'Matrix', insert: 'Dim ', desc: 'Matrix / List Dimension' },
      { name: 'DotP', cat: 'Matrix', insert: 'DotP(Vct A, Vct B)', desc: 'Vector Dot Product' },
      { name: 'Exp (eˣ)', cat: 'Calc', insert: 'exp(', desc: 'Exponential Function' },
      { name: 'Factorial (!)', cat: 'Calc', insert: '!', desc: 'Factorial n!' },
      { name: 'Fill', cat: 'Matrix', insert: 'Fill(', desc: 'Fill Matrix / List' },
      { name: 'Frac', cat: 'Calc', insert: 'frac(', desc: 'Fractional Part' },
      { name: 'GCD', cat: 'Calc', insert: 'gcd(', desc: 'Greatest Common Divisor' },
      { name: 'Identity', cat: 'Matrix', insert: 'Identity ', desc: 'Identity Matrix' },
      { name: 'Int', cat: 'Calc', insert: 'int(', desc: 'Integer Truncation' },
      { name: 'Integrate (∫dx)', cat: 'Calc', insert: 'integrate(', desc: 'Definite Integral' },
      { name: 'Intg', cat: 'Calc', insert: 'intg(', desc: 'Largest Integer Floor' },
      { name: 'LCM', cat: 'Calc', insert: 'lcm(', desc: 'Least Common Multiple' },
      { name: 'Ln', cat: 'Calc', insert: 'ln(', desc: 'Natural Logarithm' },
      { name: 'Log', cat: 'Calc', insert: 'log(', desc: 'Base Logarithm log(b, x)' },
      { name: 'Log10', cat: 'Calc', insert: 'log10(', desc: 'Common Logarithm Base 10' },
      { name: 'Mat', cat: 'Matrix', insert: 'Mat ', desc: 'Matrix Designator' },
      { name: 'Mean', cat: 'Stat', insert: 'Mean(', desc: 'Arithmetic Mean' },
      { name: 'Median', cat: 'Stat', insert: 'Median(', desc: 'Statistical Median' },
      { name: 'Mod', cat: 'Calc', insert: 'mod(', desc: 'Modulo Remainder' },
      { name: 'nCr', cat: 'Calc', insert: ' nCr ', desc: 'Combinations' },
      { name: 'nPr', cat: 'Calc', insert: ' nPr ', desc: 'Permutations' },
      { name: 'Pol(', cat: 'Calc', insert: 'pol(', desc: 'Rectangular to Polar' },
      { name: 'Ran# (RanNum)', cat: 'Calc', insert: 'RanNum', desc: 'Random Number [0, 1)' },
      { name: 'Rec(', cat: 'Calc', insert: 'rec(', desc: 'Polar to Rectangular' },
      { name: 'Ref', cat: 'Matrix', insert: 'Ref Mat ', desc: 'Row Echelon Form' },
      { name: 'Rnd', cat: 'Calc', insert: 'rnd(', desc: 'Round to Digits' },
      { name: 'Rref', cat: 'Matrix', insert: 'Rref Mat ', desc: 'Reduced Row Echelon Form' },
      { name: 'Sin', cat: 'Calc', insert: 'sin(', desc: 'Sine' },
      { name: 'Sinh', cat: 'Calc', insert: 'sinh(', desc: 'Hyperbolic Sine' },
      { name: 'Solve', cat: 'Calc', insert: 'solve(', desc: 'Equation Solver' },
      { name: 'Sqrt (√)', cat: 'Calc', insert: 'sqrt(', desc: 'Square Root' },
      { name: 'Sum (Σ)', cat: 'Calc', insert: 'sum(', desc: 'Series Summation Σ' },
      { name: 'Tan', cat: 'Calc', insert: 'tan(', desc: 'Tangent' },
      { name: 'Tanh', cat: 'Calc', insert: 'tanh(', desc: 'Hyperbolic Tangent' },
      { name: 'Trn', cat: 'Matrix', insert: 'Trn Mat ', desc: 'Matrix Transpose' },
      { name: 'UnitV', cat: 'Matrix', insert: 'UnitV(Vct A)', desc: 'Unit Vector Normalizer' },
      { name: 'Vct', cat: 'Matrix', insert: 'Vct ', desc: 'Vector Designator' }
    ];

    if (this.catalogFilter === 'All') return all;
    return all.filter((c) => c.cat === this.catalogFilter);
  }

  renderCatalogScreen() {
    const vp = this.osViewportEl;
    if (!vp) return;

    const cmds = this.getCatalogCommands();
    if (this.catalogCursorIdx >= cmds.length) this.catalogCursorIdx = cmds.length - 1;
    if (this.catalogCursorIdx < 0) this.catalogCursorIdx = 0;

    const rowsHtml = cmds
      .map((c, idx) => {
        const isSel = idx === this.catalogCursorIdx;
        return `
          <div class="cg-catalog-row ${isSel ? 'active' : ''}" data-cat-idx="${idx}">
            <span class="cg-catalog-cmd">${c.name}</span>
            <span class="cg-catalog-desc">${c.desc}</span>
          </div>
        `;
      })
      .join('');

    vp.innerHTML = `
      <div class="cg-catalog-container">
        <div class="cg-catalog-header">
          <span>Catalog [${this.catalogFilter}]</span>
          <span style="font-size:9.5px;color:#94a3b8;">${cmds.length} items</span>
        </div>
        <div class="cg-catalog-list" id="cg-cat-scroll-list">
          ${rowsHtml}
        </div>
      </div>
    `;

    requestAnimationFrame(() => {
      const activeEl = vp.querySelector('.cg-catalog-row.active');
      activeEl?.scrollIntoView({ block: 'nearest' });
    });

    vp.querySelectorAll('[data-cat-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.getAttribute('data-cat-idx'));
        if (this.catalogCursorIdx === idx) {
          const c = cmds[idx];
          if (c) this.appendInputToken(c.insert || c.name);
          this.catalogOpen = false;
          this.renderOSDisplay();
          return;
        }
        this.catalogCursorIdx = idx;
        this.renderOSDisplay();
      });
    });

    this.setSoftKeys([
      { label: 'INPUT' },
      { label: `CAT:${this.catalogFilter}` },
      null,
      null,
      null,
      { label: 'EXE' }
    ]);
  }

  renderMainMenuTiles() {
    const gridEl = this.winEl?.querySelector('#cg-menu-grid-12');
    if (!gridEl) return;

    // Like the real fx-CG50: show 3 rows (12 icons) at a time.
    // When cursor is in rows 0..2 (indices 0..11), show apps 0..11 (1..C).
    // When cursor scrolls down to row 3 (indices 12..15: D:E-CON4, E:Link, F:Memory, G:System),
    // shift viewport by 1 row to show apps 4..15 (5..G).
    let startIdx = this._lastCgMenuStartIdx ?? 0;
    if (this.menuCursorIdx >= 12) {
      startIdx = 4;
    } else if (this.menuCursorIdx < 4) {
      startIdx = 0;
    }
    this._lastCgMenuStartIdx = startIdx;
    const visibleApps = CG50_MENU_APPS.slice(startIdx, startIdx + 12);

    gridEl.innerHTML = visibleApps
      .map((app) => {
        const globalIdx = CG50_MENU_APPS.indexOf(app);
        const isActive = globalIdx === this.menuCursorIdx;
        return `
          <button type="button" class="cg-menu-tile ${isActive ? 'active' : ''}" data-menu-app="${app.key}">
            <div class="cg-tile-box" style="background:${app.color};">
              <span class="cg-tile-badge">${app.key}</span>
              ${app.svg}
            </div>
            <span class="cg-tile-label">${app.title}</span>
          </button>
        `;
      })
      .join('');

    gridEl.querySelectorAll('[data-menu-app]').forEach((tile) => {
      tile.addEventListener('click', () => {
        this.launchAppByKey(tile.getAttribute('data-menu-app'));
      });
    });

    const upEl = this.winEl.querySelector('#cg-rail-up');
    const dnEl = this.winEl.querySelector('#cg-rail-down');
    if (upEl) upEl.style.opacity = startIdx > 0 ? '1' : '0.25';
    if (dnEl) dnEl.style.opacity = startIdx === 0 ? '1' : '0.25';
  }

  moveMenuCursor(delta) {
    this.menuCursorIdx =
      (this.menuCursorIdx + delta + CG50_MENU_APPS.length) % CG50_MENU_APPS.length;
    this.renderMainMenuTiles();
  }

  launchAppByKey(key) {
    const k = String(key).toUpperCase();
    if (this.activeModel === 'fx-991ex') {
      const cwIdx = CLASSWIZ_MENU_APPS.findIndex((a) => a.key === k || a.id === key);
      const app = CLASSWIZ_MENU_APPS[cwIdx >= 0 ? cwIdx : 0];
      this.activeAppId = app.id;
      this.menuOpen = false;
      this.mainMenuEl?.classList.add('hidden');
      this.renderOSDisplay();
      if (this.onToast) this.onToast(`ClassWiz Mode: ${app.title}`);
      return;
    }
    if (k === 'MAT') {
      this.activeAppId = 'runmat';
      this.runMatView = 'mat-list';
      this.matVctMode = 'mat';
      this.menuOpen = false;
      this.mainMenuEl?.classList.add('hidden');
      const matAppName = this.winEl.querySelector('#cg-stat-appname');
      if (matAppName) matAppName.textContent = 'Run-Matrix';
      this.renderOSDisplay();
      return;
    }
    const idx = CG50_MENU_APPS.findIndex(
      (a) => a.key === k || a.id === key
    );
    const app = CG50_MENU_APPS[idx >= 0 ? idx : 0];
    this.menuCursorIdx = idx >= 0 ? idx : 0;
    this.activeAppId = app.id;
    this.menuOpen = false;
    this.mainMenuEl?.classList.add('hidden');

    const appNameEl = this.winEl.querySelector('#cg-stat-appname');
    if (appNameEl) appNameEl.textContent = app.title;

    this.renderOSDisplay();
  }

  evaluateMatrixOrVectorCommand(rawExpr) {
    const clean = rawExpr.trim();
    const getMat = (k) => {
      const m = this.matrices[k.toUpperCase()];
      if (!m || !m.length) throw new Error(`Empty Mat ${k}`);
      return m;
    };
    const getVct = (k) => {
      const v = this.vectors[k.toUpperCase()];
      if (!v || !v.length) throw new Error(`Empty Vct ${k}`);
      return v[0];
    };

    let m;
    if ((m = /^Mat\s+([A-F]|Ans)$/i.exec(clean))) {
      return { matrixResult: getMat(m[1]) };
    }
    if ((m = /^Vct\s+([A-F])$/i.exec(clean))) {
      return { matrixResult: [getVct(m[1])] };
    }
    if ((m = /^Det\s+Mat\s+([A-F]|Ans)$/i.exec(clean))) {
      return { numericResult: determinantMatrix(getMat(m[1])) };
    }
    if ((m = /^Trn\s+Mat\s+([A-F]|Ans)$/i.exec(clean))) {
      return { matrixResult: transposeMatrix(getMat(m[1])) };
    }
    if ((m = /^Rref\s+Mat\s+([A-F]|Ans)$/i.exec(clean))) {
      return { matrixResult: rrefMatrix(getMat(m[1]), true) };
    }
    if ((m = /^Ref\s+Mat\s+([A-F]|Ans)$/i.exec(clean))) {
      return { matrixResult: rrefMatrix(getMat(m[1]), false) };
    }
    if ((m = /^Identity\s+(\d+)$/i.exec(clean))) {
      return { matrixResult: createIdentityMatrix(Number(m[1])) };
    }
    if ((m = /^Mat\s+([A-F]|Ans)\s*\^\s*\(?-1\)?$/i.exec(clean))) {
      return { matrixResult: invertMatrix(getMat(m[1])) };
    }
    if ((m = /^Mat\s+([A-F]|Ans)\s*\^\s*2$/i.exec(clean))) {
      const A = getMat(m[1]);
      return { matrixResult: multiplyMatrices(A, A) };
    }
    if ((m = /^Mat\s+([A-F])\s*([+\-*×])\s*Mat\s+([A-F])$/i.exec(clean))) {
      const A = getMat(m[1]);
      const op = m[2];
      const B = getMat(m[3]);
      if (op === '+') return { matrixResult: addMatrices(A, B, 1) };
      if (op === '-') return { matrixResult: addMatrices(A, B, -1) };
      return { matrixResult: multiplyMatrices(A, B) };
    }
    if ((m = /^DotP\(\s*Vct\s+([A-F])\s*,\s*Vct\s+([A-F])\s*\)$/i.exec(clean))) {
      const u = getVct(m[1]), v = getVct(m[2]);
      if (u.length !== v.length) throw new Error('Dimension ERROR');
      const dot = u.reduce((s, val, i) => s + val * v[i], 0);
      return { numericResult: dot };
    }
    if ((m = /^CrossP\(\s*Vct\s+([A-F])\s*,\s*Vct\s+([A-F])\s*\)$/i.exec(clean))) {
      const u = getVct(m[1]), v = getVct(m[2]);
      const ux = u[0] || 0, uy = u[1] || 0, uz = u[2] || 0;
      const vx = v[0] || 0, vy = v[1] || 0, vz = v[2] || 0;
      return {
        matrixResult: [[uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]]
      };
    }
    if ((m = /^Angle\(\s*Vct\s+([A-F])\s*,\s*Vct\s+([A-F])\s*\)$/i.exec(clean))) {
      const u = getVct(m[1]), v = getVct(m[2]);
      const dot = u.reduce((s, val, i) => s + val * (v[i] || 0), 0);
      const mU = Math.hypot(...u), mV = Math.hypot(...v);
      const rad = Math.acos(Math.max(-1, Math.min(1, dot / ((mU * mV) || 1))));
      return { numericResult: this.angleUnit === 'Deg' ? (rad * 180) / Math.PI : rad };
    }
    if ((m = /^UnitV\(\s*Vct\s+([A-F])\s*\)$/i.exec(clean))) {
      const u = getVct(m[1]);
      const mag = Math.hypot(...u) || 1;
      return { matrixResult: [u.map((x) => x / mag)] };
    }
    return null;
  }

  executeCurrentInput() {
    if (this.activeAppId === 'runmat' && this.runMatView === 'mat-list') {
      const storeObj = this.matVctMode === 'mat' ? this.matrices : this.vectors;
      if (!storeObj[this.selectedMatKey]?.length) {
        storeObj[this.selectedMatKey] =
          this.matVctMode === 'mat' ? [[1, 0], [0, 1]] : [[1, 0, 0]];
      }
      this.runMatView = 'mat-edit';
      this.renderOSDisplay();
      return;
    }

    if (
      this.activeAppId === 'eqn' ||
      this.activeAppId === 'table' ||
      this.activeAppId === 'recur'
    ) {
      this.handleSoftKeyPress(6);
      return;
    }

    if (this.activeAppId !== 'runmat') {
      this.renderOSDisplay();
      return;
    }

    let expr = (this.currentInput || '').trim();
    if (!expr) return;
    this.cwResultCleared = false;

    // Auto-balance unclosed parentheses, e.g. sin(45 -> sin(45)
    const openP = (expr.match(/\(/g) || []).length;
    const closeP = (expr.match(/\)/g) || []).length;
    if (openP > closeP) {
      expr = expr + ')'.repeat(openP - closeP);
    }

    try {
      const matCmd = this.evaluateMatrixOrVectorCommand(expr);
      if (matCmd) {
        if (matCmd.matrixResult) {
          this.matrices.Ans = matCmd.matrixResult;
          this.historyEntries.push({
            expr,
            matrixVal: matCmd.matrixResult
          });
        } else if (typeof matCmd.numericResult === 'number') {
          this.lastNumericResult = matCmd.numericResult;
          this.ansValue = matCmd.numericResult;
          this.historyEntries.push({
            expr,
            val: matCmd.numericResult,
            displayMode: 'frac'
          });
        }
        this.currentInput = '';
        this.resetInputTokens();
        this.renderOSDisplay();
        return;
      }

      // Check Complex Mode settings (Real vs a+bi / r∠θ)
      const hasComplexToken = /\bi\b|∠|Pol\(|Rec\(|conj\(|arg\(/.test(expr);
      if (this.setupSettings?.complexMode === 'Real' && hasComplexToken) {
        this.historyEntries.push({
          expr,
          val: NaN,
          errorText: 'Non-Real ERROR'
        });
        this.currentInput = '';
        this.resetInputTokens();
        this.renderOSDisplay();
        return;
      }

      if (this.setupSettings?.complexMode !== 'Real' && hasComplexToken) {
        const cRes = evaluateComplexExpression(expr, this.setupSettings?.angle || this.angleUnit);
        this.historyEntries.push({
          expr,
          val: NaN,
          customHtml: `<span style="font-weight:900;">${cRes}</span>`
        });
        this.currentInput = '';
        this.resetInputTokens();
        this.renderOSDisplay();
        return;
      }

      const val = this.evaluateMathString(expr);
      if (Number.isNaN(val)) {
        if (this.setupSettings?.complexMode === 'Real') {
          this.historyEntries.push({
            expr,
            val: NaN,
            errorText: 'Non-Real ERROR'
          });
          this.currentInput = '';
          this.resetInputTokens();
          this.renderOSDisplay();
          return;
        } else if (/sqrt\s*\(\s*-\d/.test(expr)) {
          const cRes = evaluateComplexExpression(expr, this.setupSettings?.angle || this.angleUnit);
          this.historyEntries.push({
            expr,
            val: NaN,
            customHtml: `<span style="font-weight:900;">${cRes}</span>`
          });
          this.currentInput = '';
          this.resetInputTokens();
          this.renderOSDisplay();
          return;
        }
      }

      if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val)) {
        this.historyEntries.push({
          expr,
          val: NaN,
          errorText: 'Math ERROR'
        });
        this.currentInput = '';
        this.resetInputTokens();
        this.renderOSDisplay();
        return;
      }

      const cleanVal = Math.abs(val) < 1e-14 ? 0 : Number(val.toPrecision(10));
      this.lastNumericResult = cleanVal;
      this.ansValue = cleanVal;
      // Decimal inputs (e.g. "0.333333", "0.1+0.2") show a decimal first; a result can
      // still be toggled to fraction ("1/3") via S↔D / F↔D / screen-click.
      const hasDecimalLiteral = /\d\.\d|\.\d|\d\./.test(expr);
      this.historyEntries.push({
        expr,
        val: cleanVal,
        displayMode: hasDecimalLiteral ? 'dec' : 'frac'
      });
      this.currentInput = '';
      this.resetInputTokens();
      this.renderOSDisplay();
    } catch (err) {
      this.historyEntries.push({
        expr,
        val: NaN,
        errorText: err?.message === 'Dimension ERROR' || err?.message === 'Singular Matrix'
          ? err.message
          : 'Syntax ERROR'
      });
      this.currentInput = '';
      this.resetInputTokens();
      this.renderOSDisplay();
    }
  }

  runNewtonRaphsonEquationSolver() {
    const raw = (this.solverEqStr || 'X^2 - 4 = 0').trim();
    const parts = raw.split('=');
    const lhsExpr = parts[0] || 'X';
    const rhsExpr = parts[1] !== undefined ? parts[1] : '0';

    const evalSide = (expr, xVal) => {
      const savedX = this.vars.X;
      this.vars.X = xVal;
      try {
        return this.evaluateMathString(expr);
      } finally {
        this.vars.X = savedX;
      }
    };

    const f = (x) => evalSide(lhsExpr, x) - evalSide(rhsExpr, x);
    let x = Number(this.solverSeedX);
    if (!Number.isFinite(x)) x = 1.5;

    for (let iter = 0; iter < 65; iter += 1) {
      const fx = f(x);
      if (Math.abs(fx) < 1e-11) break;
      const dfx = derivativeAt(f, x);
      if (Math.abs(dfx) < 1e-12) {
        x += 0.25;
        continue;
      }
      x -= fx / dfx;
    }

    const lft = evalSide(lhsExpr, x);
    const rgt = evalSide(rhsExpr, x);
    this.vars.X = Number(x.toPrecision(9));
    this.solverSeedX = this.vars.X;
    this.solverResult = {
      X: this.vars.X,
      Lft: Number(lft.toPrecision(8)),
      Rgt: Number(rgt.toPrecision(8))
    };
  }

  /**
   * Dedicated Monochrome High-Resolution Dot-Matrix LCD Display for CASIO fx-991EX ClassWiz
   * (Pages 4–20 of User's Guide)
   */
  renderClassWizDisplay() {
    const bodyEl = this.winEl?.querySelector('#cw-lcd-body');
    if (!bodyEl) return;

    this.syncStatusIndicators();

    // 1. Overlay: 12-App Monochrome Icon Menu (Pages 4–5)
    if (this.menuOpen) {
      this.renderClassWizMenu(bodyEl);
      return;
    }

    // 2. Overlay: fx-991EX Setup Menu (Page 5)
    if (this.setupOpen) {
      this.renderClassWizSetup(bodyEl);
      return;
    }

    // 3. Overlay: QR Code Display (Page 19)
    if (this.qrOpen) {
      this.renderClassWizQr(bodyEl);
      return;
    }

    // 4. Overlay: Variable Memory Recall (SHIFT STO) (Page 12)
    if (this.recallOpen) {
      this.renderClassWizRecall(bodyEl);
      return;
    }

    // 5. Overlay: Reset Menu (SHIFT 9) (Page 6)
    if (this.resetOpen) {
      this.renderClassWizReset(bodyEl);
      return;
    }

    // 6. Overlay: Scientific Constants Menu (SHIFT 7) (Pages 38–39)
    if (this.cwConstState?.open) {
      this.renderClassWizConst(bodyEl);
      return;
    }

    // 6. Dedicated Authentic Display Engines for All 12 Modes
    bodyEl.onwheel = null;
    switch (this.activeAppId) {
      case 'cplx':
        this.renderCwComplex(bodyEl);
        break;
      case 'base':
        this.renderCwBaseN(bodyEl);
        break;
      case 'matrix':
        this.renderCwMatrix(bodyEl);
        break;
      case 'vector':
        this.renderCwVector(bodyEl);
        break;
      case 'stat':
        this.renderCwStatistics(bodyEl);
        break;
      case 'dist':
        this.renderCwDistribution(bodyEl);
        break;
      case 'sheet':
        this.renderCwSpreadsheet(bodyEl);
        break;
      case 'table':
        this.renderCwTable(bodyEl);
        break;
      case 'eqn':
        this.renderCwEquation(bodyEl);
        break;
      case 'ineq':
        this.renderCwInequality(bodyEl);
        break;
      case 'ratio':
        this.renderCwRatio(bodyEl);
        break;
      case 'runmat':
      default:
        this.renderCwCalculate(bodyEl);
        break;
    }
  }


  initClassWizState() {
    this.cwConstState = { open: false, category: null, cursorIdx: 0, scrollOffset: 0 };
    this.cwState = {
      runmat: { optnOpen: false },
      cplx: { input: '', result: null, format: 'rect', optnOpen: false },
      base: { activeBase: 'DEC', input: '', result: 0, optnOpen: false },
      matrix: {
        subView: 'calc', // 'calc' | 'dim' | 'edit'
        optnOpen: false,
        selectedMat: 'A',
        cursorRow: 0,
        cursorCol: 0,
        inputBuf: '',
        expr: '',
        resultMat: null
      },
      vector: {
        subView: 'calc', // 'calc' | 'dim' | 'edit'
        optnOpen: false,
        selectedVct: 'A',
        cursorIdx: 0,
        inputBuf: '',
        expr: '',
        resultVct: null
      },
      stat: {
        subView: 'menu', // 'menu' | 'table' | '1var-res' | '2var-res'
        optnOpen: false,
        type: 1,
        rows: [
          { x: 1, y: 2, freq: 1 },
          { x: 2, y: 5, freq: 1 },
          { x: 3, y: 8, freq: 1 },
          { x: 4, y: 11, freq: 1 }
        ],
        cursorRow: 0,
        cursorCol: 0,
        inputBuf: '',
        resScrollIdx: 0,
        oneVarStats: null,
        regressionStats: null
      },
      dist: {
        subView: 'menu', // 'menu' | 'params' | 'result'
        type: 1,
        paramIdx: 0,
        inputBuf: '',
        params: {
          x: 0,
          sigma: 1,
          mu: 0,
          lower: -1,
          upper: 1,
          area: 0.5,
          n: 10,
          p: 0.5,
          lambda: 2
        },
        resultVal: null
      },
      sheet: {
        cursorRow: 0,
        cursorCol: 0,
        inputBuf: '',
        cells: {
          'A1': { raw: '10', val: 10 },
          'A2': { raw: '20', val: 20 },
          'A3': { raw: '=A1+A2', val: 30 }
        },
        optnOpen: false
      },
      table: {
        subView: 'fx', // 'fx' | 'gx' | 'range' | 'table'
        fx: '2x+1',
        gx: '',
        range: { start: 1, end: 5, step: 1 },
        rangeCursor: 0,
        rows: [],
        cursorRow: 0,
        inputBuf: ''
      },
      eqn: {
        subView: 'menu', // 'menu' | 'simul-n' | 'simul-grid' | 'simul-res' | 'poly-deg' | 'poly-grid' | 'poly-res'
        unknowns: 2,
        simulCoeffs: [[1, 2, 5], [2, -1, 0]],
        simulRow: 0,
        simulCol: 0,
        simulRoots: null,
        polyDegree: 2,
        polyCoeffs: [1, -5, 6],
        polyCol: 0,
        polyRoots: null,
        inputBuf: ''
      },
      ineq: {
        subView: 'deg', // 'deg' | 'form' | 'grid' | 'result'
        degree: 2,
        form: 1,
        coeffs: [1, -5, 6],
        cursorCol: 0,
        inputBuf: '',
        solutionText: ''
      },
      ratio: {
        subView: 'type', // 'type' | 'grid' | 'result'
        type: 1,
        cursorCol: 0,
        inputBuf: '',
        values: { A: 2, B: 3, C: 4, D: 6 },
        resultX: null
      }
    };
  }

  /* -------------------------------------------------------------------------
   * ClassWiz Mode LCD Renderers (All 12 Authentic Casio fx-991EX Apps)
   * ------------------------------------------------------------------------- */
  renderCwCalculate(bodyEl) {
    if (this.cwState.runmat.optnOpen) {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Calculate OPTION</span>
            <span class="cw-mode-tag">OPTN</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-act="optn:hyp"><span class="cw-opt-key">1:</span><span>Hyperbolic (sinh, cosh...)</span></div>
            <div class="cw-opt-item" data-cw-act="optn:ang"><span class="cw-opt-key">2:</span><span>Angle Unit (°, r, g)</span></div>
            <div class="cw-opt-item" data-cw-act="optn:eng"><span class="cw-opt-key">3:</span><span>Eng Symbol (m, μ, k, M...)</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-act]').forEach(el => {
        el.addEventListener('click', () => {
          const act = el.getAttribute('data-cw-act');
          this.cwState.runmat.optnOpen = false;
          if (act === 'optn:hyp') this.appendTokenToInput('sinh(');
          else if (act === 'optn:ang') this.appendTokenToInput('°');
          else if (act === 'optn:eng') this.appendTokenToInput('k');
          this.renderOSDisplay();
        });
      });
      return;
    }

    let exprHtml = '';
    let resHtml = '0';
    const cwDisplay = this.setupSettings?.display || 'Norm1';
    if (this.cwHistoryIndex >= 0 && this.cwHistoryIndex < this.historyEntries.length) {
      const entry = this.historyEntries[this.cwHistoryIndex];
      exprHtml = formatClassWizTextbookInputHTML(entry.expr);
      resHtml = formatClassWizResultHTML(entry, this.fracDisplayMode === 'ab/c', this.engShift, cwDisplay);
    } else {
      exprHtml = this.renderClassWizLiveInputHTML();
      if (this.cwResultCleared) {
        resHtml = '0';
      } else if (this.historyEntries.length > 0) {
        const lastEntry = this.historyEntries[this.historyEntries.length - 1];
        const hasLiveInput = Boolean((this.currentInput || '').trim() || this.calcInputState?.tokens?.length);
        if (lastEntry.err && hasLiveInput) {
          resHtml = '0';
        } else {
          resHtml = formatClassWizResultHTML(lastEntry, this.fracDisplayMode === 'ab/c', this.engShift, cwDisplay);
        }
      } else {
        resHtml = '0';
      }
    }

    bodyEl.innerHTML = `
      <div class="cw-lcd-expr">${exprHtml}</div>
      <div class="cw-lcd-result" data-cw-res="true" title="Click to toggle Fraction / Decimal (S<=>D)">
        ${resHtml}
      </div>
    `;

    // Defensive: a calculator display must never show more than one caret.
    bodyEl.querySelectorAll('.cw-cursor').forEach((el, idx) => {
      if (idx > 0) el.remove();
    });

    bodyEl.querySelectorAll('[data-cw-frac-part]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const fracEl = el.closest('[data-cw-frac-id]');
        if (!fracEl) return;
        const fracId = Number(fracEl.getAttribute('data-cw-frac-id'));
        const part = el.getAttribute('data-cw-frac-part');
        if (this.calcInputState) {
          this.calcInputState.cursor = { inFrac: true, fracId, part };
          this.renderOSDisplay();
        }
      });
    });

    bodyEl.querySelectorAll('[data-tpl-part]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.calcInputState?.tokens) return;
        const tplEl = el.closest('[data-tpl-id]');
        if (!tplEl) return;
        const tplId = Number(tplEl.getAttribute('data-tpl-id'));
        const tplKind = tplEl.getAttribute('data-tpl-kind');
        const tok = this.calcInputState.tokens.find((t) => t && t.id === tplId && t.type === tplKind);
        if (!tok) return;
        const part = el.getAttribute('data-tpl-part');
        this.calcInputState.cursor = {
          inFrac: false, inExp: false, inRad: false,
          inTpl: true, tplId, tplKind, tplPart: part,
          index: this.calcInputState.tokens.indexOf(tok) + 1
        };
        this.renderOSDisplay();
      });
    });

    bodyEl.querySelector('[data-cw-res]')?.addEventListener('click', () => {
      this.dispatchCalculatorAction('toggle-sd');
    });
  }

  renderCwComplex(bodyEl) {
    const st = this.cwState.cplx;
    if (st.optnOpen) {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Complex OPTION</span>
            <span class="cw-mode-tag">i</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-act="ins:arg("><span class="cw-opt-key">1:</span><span>arg(</span></div>
            <div class="cw-opt-item" data-cw-act="ins:conj("><span class="cw-opt-key">2:</span><span>Conjg(</span></div>
            <div class="cw-opt-item" data-cw-act="ins:ReP("><span class="cw-opt-key">3:</span><span>RealP(</span></div>
            <div class="cw-opt-item" data-cw-act="ins:ImP("><span class="cw-opt-key">4:</span><span>ImagP(</span></div>
            <div class="cw-opt-item" data-cw-act="cplx:polar"><span class="cw-opt-key">5:</span><span>►r∠θ (Polar)</span></div>
            <div class="cw-opt-item" data-cw-act="cplx:rect"><span class="cw-opt-key">6:</span><span>►a+bi (Rect)</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-act]').forEach(el => {
        el.addEventListener('click', () => {
          const act = el.getAttribute('data-cw-act');
          if (act === 'cplx:polar') st.format = 'polar';
          else if (act === 'cplx:rect') st.format = 'rect';
          else st.input += act.replace('ins:', '');
          st.optnOpen = false;
          this.renderOSDisplay();
        });
      });
      return;
    }

    const exprHtml = formatClassWizTextbookInputHTML(st.input || '') + `<span class="cw-cursor"></span>`;
    const resText = st.result !== null ? String(st.result) : '0';
    bodyEl.innerHTML = `
      <div class="cw-mode-view">
        <div class="cw-mode-header">
          <span class="cw-mode-title">Complex</span>
          <span class="cw-mode-tag">${st.format === 'polar' ? 'r∠θ' : 'a+bi'}</span>
        </div>
        <div class="cw-lcd-expr">${exprHtml}</div>
        <div class="cw-lcd-result" data-cw-cplx-res="true" title="Click to toggle a+bi / r∠θ">
          ${resText}
        </div>
      </div>
    `;
    bodyEl.querySelector('[data-cw-cplx-res]')?.addEventListener('click', () => {
      st.format = st.format === 'rect' ? 'polar' : 'rect';
      if (st.input) this.handleCwComplexAction('exe');
      else this.renderOSDisplay();
    });
  }

  renderCwBaseN(bodyEl) {
    const st = this.cwState.base;
    if (st.optnOpen) {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Base-N Logic</span>
            <span class="cw-mode-tag">${st.activeBase}</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-act="ins: and "><span class="cw-opt-key">1:</span><span>and</span></div>
            <div class="cw-opt-item" data-cw-act="ins: or "><span class="cw-opt-key">2:</span><span>or</span></div>
            <div class="cw-opt-item" data-cw-act="ins: xor "><span class="cw-opt-key">3:</span><span>xor</span></div>
            <div class="cw-opt-item" data-cw-act="ins: xnor "><span class="cw-opt-key">4:</span><span>xnor</span></div>
            <div class="cw-opt-item" data-cw-act="ins:Not("><span class="cw-opt-key">5:</span><span>Not(</span></div>
            <div class="cw-opt-item" data-cw-act="ins:Neg("><span class="cw-opt-key">6:</span><span>Neg(</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-act]').forEach(el => {
        el.addEventListener('click', () => {
          st.input += el.getAttribute('data-cw-act').replace('ins:', '');
          st.optnOpen = false;
          this.renderOSDisplay();
        });
      });
      return;
    }

    const exprHtml = (st.input || '') + `<span class="cw-cursor"></span>`;
    let resStr = '0';
    const val = st.result | 0;
    if (st.activeBase === 'DEC') {
      resStr = String(val);
    } else if (st.activeBase === 'HEX') {
      const h = (val >>> 0).toString(16).toUpperCase().padStart(8, '0');
      resStr = `${h.slice(0, 4)} ${h.slice(4)}h`;
    } else if (st.activeBase === 'BIN') {
      const b = (val >>> 0).toString(2).padStart(32, '0');
      resStr = `${b.slice(16, 20)} ${b.slice(20, 24)} ${b.slice(24, 28)} ${b.slice(28, 32)}b`;
    } else if (st.activeBase === 'OCT') {
      resStr = `${(val >>> 0).toString(8).padStart(11, '0')}o`;
    }

    bodyEl.innerHTML = `
      <div class="cw-mode-view">
        <div class="cw-mode-header">
          <span class="cw-mode-title">Base-N</span>
          <span class="cw-mode-tag">${st.activeBase}</span>
        </div>
        <div class="cw-lcd-expr" style="font-size:15px;">${exprHtml}</div>
        <div class="cw-lcd-result" style="font-size:18px;letter-spacing:1px;">${resStr}</div>
      </div>
    `;
  }

  renderCwMatrix(bodyEl) {
    const st = this.cwState.matrix;
    const curMat = this.matrices[st.selectedMat] || [[0, 0], [0, 0]];
    const rows = curMat.length || 2;
    const cols = curMat[0]?.length || 2;

    if (st.optnOpen) {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Matrix OPTION</span>
            <span class="cw-mode-tag">MAT</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-act="mat:dim"><span class="cw-opt-key">1:</span><span>Define Matrix</span></div>
            <div class="cw-opt-item" data-cw-act="mat:edit"><span class="cw-opt-key">2:</span><span>Edit Matrix</span></div>
            <div class="cw-opt-item" data-cw-act="ins:MatA"><span class="cw-opt-key">3:</span><span>MatA</span></div>
            <div class="cw-opt-item" data-cw-act="ins:MatB"><span class="cw-opt-key">4:</span><span>MatB</span></div>
            <div class="cw-opt-item" data-cw-act="ins:MatC"><span class="cw-opt-key">5:</span><span>MatC</span></div>
            <div class="cw-opt-item" data-cw-act="ins:MatAns"><span class="cw-opt-key">6:</span><span>MatAns</span></div>
            <div class="cw-opt-item" data-cw-act="ins:Det("><span class="cw-opt-key">7:</span><span>Det(</span></div>
            <div class="cw-opt-item" data-cw-act="ins:Trn("><span class="cw-opt-key">8:</span><span>Trn(</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-act]').forEach(el => {
        el.addEventListener('click', () => {
          const act = el.getAttribute('data-cw-act');
          if (act === 'mat:dim') st.subView = 'dim';
          else if (act === 'mat:edit') st.subView = 'edit';
          else st.expr += act.replace('ins:', '');
          st.optnOpen = false;
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'dim') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Define Mat${st.selectedMat}</span>
            <span class="cw-mode-tag">DIM</span>
          </div>
          <div style="padding:10px 4px;font-size:13px;line-height:1.8;">
            <div>Rows (1~4)? <span style="font-weight:900;">${rows}</span></div>
            <div>Cols (1~4)? <span style="font-weight:900;">${cols}</span></div>
            <div style="font-size:11px;opacity:0.75;margin-top:6px;">Press [2]..[4] to resize, [EXE] to edit</div>
          </div>
        </div>
      `;
      return;
    }

    if (st.subView === 'edit') {
      const tableRows = curMat.map((rArr, rIdx) => {
        const cells = rArr.map((cVal, cIdx) => {
          const isSel = rIdx === st.cursorRow && cIdx === st.cursorCol;
          return `<td class="${isSel ? 'active' : ''}">${cVal}</td>`;
        }).join('');
        return `<tr>${cells}</tr>`;
      }).join('');

      const curVal = curMat[st.cursorRow]?.[st.cursorCol] ?? 0;
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Mat${st.selectedMat} (${rows}×${cols})</span>
            <span class="cw-mode-tag">r${st.cursorRow + 1} c${st.cursorCol + 1}</span>
          </div>
          <div class="cw-matrix-box" style="margin:2px auto;">
            <table class="cw-grid-table">${tableRows}</table>
          </div>
          <div class="cw-prompt-row">
            <span>Cell:</span>
            <span class="cw-prompt-input">${st.inputBuf || curVal}<span class="cw-cursor"></span></span>
          </div>
        </div>
      `;
      return;
    }

    let resRender = '0';
    if (st.resultMat) {
      if (Array.isArray(st.resultMat)) {
        resRender = `[${st.resultMat.map(row => '[' + row.join(' ') + ']').join(' ')}]`;
      } else {
        resRender = String(st.resultMat);
      }
    }
    bodyEl.innerHTML = `
      <div class="cw-mode-view">
        <div class="cw-mode-header">
          <span class="cw-mode-title">Matrix Calc</span>
          <span class="cw-mode-tag">OPTN</span>
        </div>
        <div class="cw-lcd-expr">${st.expr || ''}<span class="cw-cursor"></span></div>
        <div class="cw-lcd-result" style="font-size:17px;word-break:break-all;">${resRender}</div>
      </div>
    `;
  }

  renderCwVector(bodyEl) {
    const st = this.cwState.vector;
    const curVct = this.vectors[st.selectedVct] || [[0, 0, 0]];
    const vctRow = curVct[0] || [0, 0, 0];
    const dim = vctRow.length;

    if (st.optnOpen) {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Vector OPTION</span>
            <span class="cw-mode-tag">VCT</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-act="vct:edit"><span class="cw-opt-key">1:</span><span>Edit Vector</span></div>
            <div class="cw-opt-item" data-cw-act="ins:VctA"><span class="cw-opt-key">2:</span><span>VctA</span></div>
            <div class="cw-opt-item" data-cw-act="ins:VctB"><span class="cw-opt-key">3:</span><span>VctB</span></div>
            <div class="cw-opt-item" data-cw-act="ins:VctAns"><span class="cw-opt-key">4:</span><span>VctAns</span></div>
            <div class="cw-opt-item" data-cw-act="ins: • "><span class="cw-opt-key">5:</span><span>Dot Product (•)</span></div>
            <div class="cw-opt-item" data-cw-act="ins:Abs("><span class="cw-opt-key">6:</span><span>Abs( (Norm)</span></div>
            <div class="cw-opt-item" data-cw-act="ins:UnitV("><span class="cw-opt-key">7:</span><span>UnitV(</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-act]').forEach(el => {
        el.addEventListener('click', () => {
          const act = el.getAttribute('data-cw-act');
          if (act === 'vct:edit') st.subView = 'edit';
          else st.expr += act.replace('ins:', '');
          st.optnOpen = false;
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'edit') {
      const labels = ['X', 'Y', 'Z'];
      const cells = vctRow.map((val, idx) => {
        const isSel = idx === st.cursorIdx;
        return `<td class="${isSel ? 'active' : ''}">${labels[idx]}: ${val}</td>`;
      }).join('');

      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Vct${st.selectedVct} (${dim}D)</span>
            <span class="cw-mode-tag">EDIT</span>
          </div>
          <div class="cw-matrix-box" style="margin:4px auto;">
            <table class="cw-grid-table"><tr>${cells}</tr></table>
          </div>
          <div class="cw-prompt-row">
            <span>${labels[st.cursorIdx]}:</span>
            <span class="cw-prompt-input">${st.inputBuf || vctRow[st.cursorIdx]}<span class="cw-cursor"></span></span>
          </div>
        </div>
      `;
      return;
    }

    let resRender = '0';
    if (st.resultVct) {
      if (Array.isArray(st.resultVct)) {
        resRender = `[${st.resultVct[0].join('  ')}]`;
      } else {
        resRender = String(st.resultVct);
      }
    }
    bodyEl.innerHTML = `
      <div class="cw-mode-view">
        <div class="cw-mode-header">
          <span class="cw-mode-title">Vector Calc</span>
          <span class="cw-mode-tag">OPTN</span>
        </div>
        <div class="cw-lcd-expr">${st.expr || ''}<span class="cw-cursor"></span></div>
        <div class="cw-lcd-result" style="font-size:18px;">${resRender}</div>
      </div>
    `;
  }

  renderCwStatistics(bodyEl) {
    const st = this.cwState.stat;
    if (st.optnOpen) {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Statistics OPTION</span>
            <span class="cw-mode-tag">STAT</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-act="stat:menu"><span class="cw-opt-key">1:</span><span>Select Type</span></div>
            <div class="cw-opt-item" data-cw-act="stat:table"><span class="cw-opt-key">2:</span><span>Data Editor</span></div>
            <div class="cw-opt-item" data-cw-act="stat:1var"><span class="cw-opt-key">3:</span><span>1-Variable Calc</span></div>
            <div class="cw-opt-item" data-cw-act="stat:2var"><span class="cw-opt-key">4:</span><span>2-Variable / Reg</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-act]').forEach(el => {
        el.addEventListener('click', () => {
          const act = el.getAttribute('data-cw-act');
          if (act === 'stat:menu') st.subView = 'menu';
          else if (act === 'stat:table') st.subView = 'table';
          else if (act === 'stat:1var') {
            st.oneVarStats = computeOneVarStats(st.rows.map(r => r.x));
            st.subView = '1var-res';
            st.resScrollIdx = 0;
          } else if (act === 'stat:2var') {
            st.regressionStats = computeRegressionModel(st.rows.map(r => r.x), st.rows.map(r => r.y), 'linear');
            st.subView = '2var-res';
          }
          st.optnOpen = false;
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'menu') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Statistics</span>
            <span class="cw-mode-tag">TYPE</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-stat-type="1"><span class="cw-opt-key">1:</span><span>1-Variable (x)</span></div>
            <div class="cw-opt-item" data-cw-stat-type="2"><span class="cw-opt-key">2:</span><span>y = a + bx</span></div>
            <div class="cw-opt-item" data-cw-stat-type="3"><span class="cw-opt-key">3:</span><span>y = a + bx + cx²</span></div>
            <div class="cw-opt-item" data-cw-stat-type="4"><span class="cw-opt-key">4:</span><span>y = a + b•ln(x)</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-stat-type]').forEach(el => {
        el.addEventListener('click', () => {
          st.type = Number(el.getAttribute('data-cw-stat-type'));
          st.subView = 'table';
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'table') {
      const is2Var = st.type > 1;
      const thHtml = is2Var ? `<th>#</th><th>X</th><th>Y</th><th>FREQ</th>` : `<th>#</th><th>X</th><th>FREQ</th>`;
      const visibleRows = st.rows.slice(0, 5).map((r, rIdx) => {
        const isSelR = rIdx === st.cursorRow;
        const xCell = `<td class="${isSelR && st.cursorCol === 0 ? 'active' : ''}">${r.x}</td>`;
        const yCell = is2Var ? `<td class="${isSelR && st.cursorCol === 1 ? 'active' : ''}">${r.y}</td>` : '';
        const fCol = is2Var ? 2 : 1;
        const fCell = `<td class="${isSelR && st.cursorCol === fCol ? 'active' : ''}">${r.freq}</td>`;
        return `<tr><td style="opacity:0.6;font-size:10px;">${rIdx + 1}</td>${xCell}${yCell}${fCell}</tr>`;
      }).join('');

      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">${st.type === 1 ? '1-Var Data' : '2-Var Data'}</span>
            <span class="cw-mode-tag">n=${st.rows.length}</span>
          </div>
          <table class="cw-grid-table">
            <thead><tr>${thHtml}</tr></thead>
            <tbody>${visibleRows}</tbody>
          </table>
          <div class="cw-prompt-row">
            <span>Val:</span>
            <span class="cw-prompt-input">${st.inputBuf || (st.cursorCol === 0 ? st.rows[st.cursorRow]?.x : (st.cursorCol === 1 && is2Var ? st.rows[st.cursorRow]?.y : st.rows[st.cursorRow]?.freq)) || 0}<span class="cw-cursor"></span></span>
          </div>
        </div>
      `;
      return;
    }

    if (st.subView === '1var-res') {
      const s = st.oneVarStats || computeOneVarStats(st.rows.map(r => r.x));
      const items = [
        ['x̄', s.mean.toFixed(4)],
        ['Σx', s.sum.toFixed(4)],
        ['Σx²', s.sumSq.toFixed(4)],
        ['σx', s.stdPop.toFixed(4)],
        ['sx', s.stdSamp.toFixed(4)],
        ['n', String(s.n)],
        ['min(x)', String(s.minX)],
        ['Q1', String(s.q1)],
        ['Med', String(s.med)],
        ['Q3', String(s.q3)],
        ['max(x)', String(s.maxX)]
      ];
      const start = Math.min(items.length - 4, st.resScrollIdx || 0);
      const rowsHtml = items.slice(start, start + 4).map(([lbl, val]) => `
        <div class="cw-prompt-row"><span>${lbl}</span><span style="font-weight:900;">${val}</span></div>
      `).join('');

      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">1-Var Results</span>
            <span class="cw-mode-tag">▲▼</span>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:space-around;">${rowsHtml}</div>
        </div>
      `;
      return;
    }

    if (st.subView === '2var-res') {
      const r = st.regressionStats || computeRegressionModel(st.rows.map(row => row.x), st.rows.map(row => row.y), 'linear');
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">LinearReg(ax+b)</span>
            <span class="cw-mode-tag">y=ax+b</span>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:space-around;">
            <div class="cw-prompt-row"><span>a</span><span style="font-weight:900;">${r.params[0][1].toFixed(5)}</span></div>
            <div class="cw-prompt-row"><span>b</span><span style="font-weight:900;">${r.params[1][1].toFixed(5)}</span></div>
            <div class="cw-prompt-row"><span>r</span><span style="font-weight:900;">${r.params[2][1].toFixed(5)}</span></div>
            <div class="cw-prompt-row"><span>r²</span><span style="font-weight:900;">${r.params[3][1].toFixed(5)}</span></div>
          </div>
        </div>
      `;
      return;
    }
  }

  renderCwDistribution(bodyEl) {
    const st = this.cwState.dist;
    const names = [
      '', 'Normal PD', 'Normal CD', 'Inverse Normal',
      'Binomial PD', 'Binomial CD', 'Poisson PD', 'Poisson CD'
    ];

    if (st.subView === 'menu') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Distribution</span>
            <span class="cw-mode-tag">MENU</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-dist-type="1"><span class="cw-opt-key">1:</span><span>Normal PD</span></div>
            <div class="cw-opt-item" data-cw-dist-type="2"><span class="cw-opt-key">2:</span><span>Normal CD</span></div>
            <div class="cw-opt-item" data-cw-dist-type="3"><span class="cw-opt-key">3:</span><span>Inverse Normal</span></div>
            <div class="cw-opt-item" data-cw-dist-type="4"><span class="cw-opt-key">4:</span><span>Binomial PD</span></div>
            <div class="cw-opt-item" data-cw-dist-type="5"><span class="cw-opt-key">5:</span><span>Binomial CD</span></div>
            <div class="cw-opt-item" data-cw-dist-type="6"><span class="cw-opt-key">6:</span><span>Poisson PD</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-dist-type]').forEach(el => {
        el.addEventListener('click', () => {
          st.type = Number(el.getAttribute('data-cw-dist-type'));
          st.subView = 'params';
          st.paramIdx = 0;
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'params') {
      let fields = [];
      if (st.type === 1) fields = [['x', st.params.x], ['σ', st.params.sigma], ['μ', st.params.mu]];
      else if (st.type === 2) fields = [['Lower', st.params.lower], ['Upper', st.params.upper], ['σ', st.params.sigma], ['μ', st.params.mu]];
      else if (st.type === 3) fields = [['Area', st.params.area], ['σ', st.params.sigma], ['μ', st.params.mu]];
      else if (st.type === 4 || st.type === 5) fields = [['x', st.params.x], ['N', st.params.n], ['p', st.params.p]];
      else if (st.type === 6 || st.type === 7) fields = [['x', st.params.x], ['λ', st.params.lambda]];

      const rowsHtml = fields.map(([k, v], idx) => {
        const isSel = idx === st.paramIdx;
        return `<div class="cw-prompt-row ${isSel ? 'active' : ''}"><span>${k}</span><span>${isSel && st.inputBuf !== '' ? st.inputBuf : v}</span></div>`;
      }).join('');

      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">${names[st.type]}</span>
            <span class="cw-mode-tag">INPUT</span>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:space-around;">${rowsHtml}</div>
          <div style="font-size:10px;text-align:right;opacity:0.75;">Press [EXE] to solve</div>
        </div>
      `;
      return;
    }

    if (st.subView === 'result') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">${names[st.type]}</span>
            <span class="cw-mode-tag">RESULT</span>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;">
            <div class="cw-sol-title">${st.type === 3 ? 'x =' : 'P ='}</div>
            <div class="cw-sol-val" style="font-size:22px;">${st.resultVal}</div>
          </div>
          <div style="font-size:10.5px;opacity:0.75;text-align:center;">Press [AC] to re-enter</div>
        </div>
      `;
      return;
    }
  }

  renderCwSpreadsheet(bodyEl) {
    const st = this.cwState.sheet;
    const cols = ['A', 'B', 'C', 'D', 'E'];
    const curColLetter = cols[st.cursorCol] || 'A';
    const curRowNum = st.cursorRow + 1;
    const curAddr = `${curColLetter}${curRowNum}`;
    const curCell = st.cells[curAddr] || { raw: '', val: '' };

    const startCol = Math.max(0, Math.min(2, st.cursorCol - 1));
    const startRow = Math.max(0, Math.min(41, st.cursorRow - 1));

    const thHtml = `<th></th>` + [0, 1, 2].map(c => `<th>${cols[startCol + c]}</th>`).join('');
    const trs = [0, 1, 2, 3].map(r => {
      const rNum = startRow + r + 1;
      const tds = [0, 1, 2].map(c => {
        const cL = cols[startCol + c];
        const addr = `${cL}${rNum}`;
        const isSel = (startCol + c) === st.cursorCol && (startRow + r) === st.cursorRow;
        const cellVal = st.cells[addr]?.val ?? '';
        return `<td class="${isSel ? 'active' : ''}">${cellVal}</td>`;
      }).join('');
      return `<tr><td style="opacity:0.6;font-size:10px;">${rNum}</td>${tds}</tr>`;
    }).join('');

    bodyEl.innerHTML = `
      <div class="cw-mode-view">
        <div class="cw-mode-header">
          <span class="cw-mode-title">Sheet</span>
          <span class="cw-mode-tag">${curAddr}= ${curCell.raw || curCell.val || ''}</span>
        </div>
        <table class="cw-grid-table">
          <thead><tr>${thHtml}</tr></thead>
          <tbody>${trs}</tbody>
        </table>
        <div class="cw-prompt-row">
          <span>${curAddr}:</span>
          <span class="cw-prompt-input">${st.inputBuf || curCell.raw || curCell.val || ''}<span class="cw-cursor"></span></span>
        </div>
      </div>
    `;
  }

  renderCwTable(bodyEl) {
    const st = this.cwState.table;
    if (st.subView === 'fx') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Table Mode</span>
            <span class="cw-mode-tag">f(x)</span>
          </div>
          <div style="padding:16px 4px;">
            <div style="font-size:13px;font-weight:900;">f(x) =</div>
            <div class="cw-lcd-expr" style="font-size:18px;">${st.fx}<span class="cw-cursor"></span></div>
          </div>
          <div style="font-size:10.5px;text-align:right;opacity:0.75;">Press [EXE] for g(x)</div>
        </div>
      `;
      return;
    }
    if (st.subView === 'gx') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Table Mode</span>
            <span class="cw-mode-tag">g(x)</span>
          </div>
          <div style="padding:16px 4px;">
            <div style="font-size:13px;font-weight:900;">g(x) =</div>
            <div class="cw-lcd-expr" style="font-size:18px;">${st.gx}<span class="cw-cursor"></span></div>
          </div>
          <div style="font-size:10.5px;text-align:right;opacity:0.75;">Press [EXE] for Range</div>
        </div>
      `;
      return;
    }
    if (st.subView === 'range') {
      const items = [['Start', st.range.start], ['End', st.range.end], ['Step', st.range.step]];
      const rowsHtml = items.map(([k, v], idx) => {
        const isSel = idx === st.rangeCursor;
        return `<div class="cw-prompt-row ${isSel ? 'active' : ''}"><span>${k}</span><span>${isSel && st.inputBuf !== '' ? st.inputBuf : v}</span></div>`;
      }).join('');
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Table Range</span>
            <span class="cw-mode-tag">SET</span>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:space-around;">${rowsHtml}</div>
          <div style="font-size:10.5px;text-align:right;opacity:0.75;">Press [EXE] to generate</div>
        </div>
      `;
      return;
    }
    if (st.subView === 'table') {
      const start = Math.max(0, Math.min(st.rows.length - 4, st.cursorRow - 1));
      const visible = st.rows.slice(start, start + 4).map((r, rIdx) => {
        const isSel = (start + rIdx) === st.cursorRow;
        return `
          <tr class="${isSel ? 'active' : ''}">
            <td style="opacity:0.6;font-size:10px;">${start + rIdx + 1}</td>
            <td class="${isSel ? 'active' : ''}">${r.x}</td>
            <td class="${isSel ? 'active' : ''}">${r.fx}</td>
            ${st.gx ? `<td class="${isSel ? 'active' : ''}">${r.gx}</td>` : ''}
          </tr>
        `;
      }).join('');
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Table</span>
            <span class="cw-mode-tag">▲▼</span>
          </div>
          <table class="cw-grid-table">
            <thead><tr><th>#</th><th>x</th><th>f(x)</th>${st.gx ? '<th>g(x)</th>' : ''}</tr></thead>
            <tbody>${visible}</tbody>
          </table>
          <div class="cw-prompt-row">
            <span>x=${st.rows[st.cursorRow]?.x}:</span>
            <span style="font-weight:900;">f(x)=${st.rows[st.cursorRow]?.fx}</span>
          </div>
        </div>
      `;
      return;
    }
  }

  renderCwEquation(bodyEl) {
    const st = this.cwState.eqn;
    if (st.subView === 'menu') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Equation/Func</span>
            <span class="cw-mode-tag">MENU</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-eqn-mode="simul"><span class="cw-opt-key">1:</span><span>Simul Equation</span></div>
            <div class="cw-opt-item" data-cw-eqn-mode="poly"><span class="cw-opt-key">2:</span><span>Polynomial</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-eqn-mode]').forEach(el => {
        el.addEventListener('click', () => {
          const m = el.getAttribute('data-cw-eqn-mode');
          if (m === 'simul') st.subView = 'simul-n';
          else st.subView = 'poly-deg';
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'simul-n') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Simul Equation</span>
            <span class="cw-mode-tag">N</span>
          </div>
          <div style="padding:14px 4px;font-size:13px;line-height:2;">
            <div>Number of Unknowns?</div>
            <div style="display:flex;gap:10px;margin-top:6px;">
              <button type="button" class="cw-btn white-num" style="width:40px;height:32px;" data-cw-n="2">2</button>
              <button type="button" class="cw-btn white-num" style="width:40px;height:32px;" data-cw-n="3">3</button>
              <button type="button" class="cw-btn white-num" style="width:40px;height:32px;" data-cw-n="4">4</button>
            </div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-n]').forEach(btn => {
        btn.addEventListener('click', () => {
          st.unknowns = Number(btn.getAttribute('data-cw-n'));
          st.simulCoeffs = Array.from({ length: st.unknowns }, () => Array(st.unknowns + 1).fill(0));
          st.simulRow = 0;
          st.simulCol = 0;
          st.subView = 'simul-grid';
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'simul-grid') {
      const rowsHtml = st.simulCoeffs.map((row, rIdx) => {
        const cells = row.map((v, cIdx) => {
          const isSel = rIdx === st.simulRow && cIdx === st.simulCol;
          return `<td class="${isSel ? 'active' : ''}">${v}</td>`;
        }).join('');
        return `<tr>${cells}</tr>`;
      }).join('');

      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Simul (${st.unknowns} unknowns)</span>
            <span class="cw-mode-tag">r${st.simulRow + 1} c${st.simulCol + 1}</span>
          </div>
          <div class="cw-matrix-box" style="margin:2px auto;">
            <table class="cw-grid-table">${rowsHtml}</table>
          </div>
          <div class="cw-prompt-row">
            <span>Coeff:</span>
            <span class="cw-prompt-input">${st.inputBuf || st.simulCoeffs[st.simulRow][st.simulCol]}<span class="cw-cursor"></span></span>
          </div>
        </div>
      `;
      return;
    }

    if (st.subView === 'simul-res') {
      const vars = ['x', 'y', 'z', 'w'];
      const rowsHtml = (st.simulRoots || []).map((val, idx) => `
        <div class="cw-prompt-row"><span>${vars[idx]}=</span><span style="font-weight:900;font-size:16px;">${val}</span></div>
      `).join('');
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Simul Solutions</span>
            <span class="cw-mode-tag">DONE</span>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:space-around;">${rowsHtml}</div>
          <div style="font-size:10px;text-align:center;opacity:0.75;">Press [AC] to edit</div>
        </div>
      `;
      return;
    }

    if (st.subView === 'poly-deg') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Polynomial</span>
            <span class="cw-mode-tag">DEG</span>
          </div>
          <div style="padding:14px 4px;font-size:13px;line-height:2;">
            <div>Degree? (2~4)</div>
            <div style="display:flex;gap:10px;margin-top:6px;">
              <button type="button" class="cw-btn white-num" style="width:40px;height:32px;" data-cw-deg="2">2</button>
              <button type="button" class="cw-btn white-num" style="width:40px;height:32px;" data-cw-deg="3">3</button>
              <button type="button" class="cw-btn white-num" style="width:40px;height:32px;" data-cw-deg="4">4</button>
            </div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-deg]').forEach(btn => {
        btn.addEventListener('click', () => {
          st.polyDegree = Number(btn.getAttribute('data-cw-deg'));
          st.polyCoeffs = Array(st.polyDegree + 1).fill(0);
          st.polyCol = 0;
          st.subView = 'poly-grid';
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'poly-grid') {
      const labels = ['a', 'b', 'c', 'd', 'e'];
      const cells = st.polyCoeffs.map((v, idx) => {
        const isSel = idx === st.polyCol;
        return `<td class="${isSel ? 'active' : ''}">${labels[idx]}: ${v}</td>`;
      }).join('');

      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">ax${st.polyDegree > 2 ? '³' : '²'}+...=0</span>
            <span class="cw-mode-tag">${labels[st.polyCol]}</span>
          </div>
          <div class="cw-matrix-box" style="margin:4px auto;">
            <table class="cw-grid-table"><tr>${cells}</tr></table>
          </div>
          <div class="cw-prompt-row">
            <span>${labels[st.polyCol]}=</span>
            <span class="cw-prompt-input">${st.inputBuf || st.polyCoeffs[st.polyCol]}<span class="cw-cursor"></span></span>
          </div>
        </div>
      `;
      return;
    }

    if (st.subView === 'poly-res') {
      const rHtml = (st.polyRoots || []).map((r, idx) => `
        <div class="cw-prompt-row"><span>x${idx + 1}=</span><span style="font-weight:900;font-size:15px;">${r.str || r.re}</span></div>
      `).join('');
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Polynomial Roots</span>
            <span class="cw-mode-tag">▲▼</span>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:space-around;">${rHtml}</div>
          <div style="font-size:10px;text-align:center;opacity:0.75;">Press [AC] to edit</div>
        </div>
      `;
      return;
    }
  }

  renderCwInequality(bodyEl) {
    const st = this.cwState.ineq;
    if (st.subView === 'deg') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Inequality</span>
            <span class="cw-mode-tag">DEG</span>
          </div>
          <div style="padding:14px 4px;font-size:13px;line-height:2;">
            <div>Degree? (2~4)</div>
            <div style="display:flex;gap:10px;margin-top:6px;">
              <button type="button" class="cw-btn white-num" style="width:40px;height:32px;" data-cw-ineq-deg="2">2</button>
              <button type="button" class="cw-btn white-num" style="width:40px;height:32px;" data-cw-ineq-deg="3">3</button>
              <button type="button" class="cw-btn white-num" style="width:40px;height:32px;" data-cw-ineq-deg="4">4</button>
            </div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-ineq-deg]').forEach(btn => {
        btn.addEventListener('click', () => {
          st.degree = Number(btn.getAttribute('data-cw-ineq-deg'));
          st.subView = 'form';
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'form') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Inequality Form</span>
            <span class="cw-mode-tag">${st.degree}deg</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-ineq-form="1"><span class="cw-opt-key">1:</span><span>ax² + bx + c &gt; 0</span></div>
            <div class="cw-opt-item" data-cw-ineq-form="2"><span class="cw-opt-key">2:</span><span>ax² + bx + c &lt; 0</span></div>
            <div class="cw-opt-item" data-cw-ineq-form="3"><span class="cw-opt-key">3:</span><span>ax² + bx + c ≥ 0</span></div>
            <div class="cw-opt-item" data-cw-ineq-form="4"><span class="cw-opt-key">4:</span><span>ax² + bx + c ≤ 0</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-ineq-form]').forEach(el => {
        el.addEventListener('click', () => {
          st.form = Number(el.getAttribute('data-cw-ineq-form'));
          st.coeffs = Array(st.degree + 1).fill(0);
          st.cursorCol = 0;
          st.subView = 'grid';
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'grid') {
      const labels = ['a', 'b', 'c', 'd', 'e'];
      const cells = st.coeffs.map((v, idx) => {
        const isSel = idx === st.cursorCol;
        return `<td class="${isSel ? 'active' : ''}">${labels[idx]}: ${v}</td>`;
      }).join('');

      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Coefficients</span>
            <span class="cw-mode-tag">${labels[st.cursorCol]}</span>
          </div>
          <div class="cw-matrix-box" style="margin:4px auto;">
            <table class="cw-grid-table"><tr>${cells}</tr></table>
          </div>
          <div class="cw-prompt-row">
            <span>${labels[st.cursorCol]}=</span>
            <span class="cw-prompt-input">${st.inputBuf || st.coeffs[st.cursorCol]}<span class="cw-cursor"></span></span>
          </div>
        </div>
      `;
      return;
    }

    if (st.subView === 'result') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Inequality Solution</span>
            <span class="cw-mode-tag">SOL</span>
          </div>
          <div style="flex:1;display:flex;align-items:center;justify-content:center;padding:8px 4px;">
            <div style="font-size:18px;font-weight:900;text-align:center;">${st.solutionText}</div>
          </div>
          <div style="font-size:10px;text-align:center;opacity:0.75;">Press [AC] to re-enter</div>
        </div>
      `;
      return;
    }
  }

  renderCwRatio(bodyEl) {
    const st = this.cwState.ratio;
    if (st.subView === 'type') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Ratio</span>
            <span class="cw-mode-tag">TYPE</span>
          </div>
          <div class="cw-opt-list">
            <div class="cw-opt-item" data-cw-ratio-type="1"><span class="cw-opt-key">1:</span><span>A : B = X : D</span></div>
            <div class="cw-opt-item" data-cw-ratio-type="2"><span class="cw-opt-key">2:</span><span>A : B = C : X</span></div>
          </div>
        </div>
      `;
      bodyEl.querySelectorAll('[data-cw-ratio-type]').forEach(el => {
        el.addEventListener('click', () => {
          st.type = Number(el.getAttribute('data-cw-ratio-type'));
          st.subView = 'grid';
          st.cursorCol = 0;
          this.renderOSDisplay();
        });
      });
      return;
    }

    if (st.subView === 'grid') {
      const isT1 = st.type === 1;
      const letters = isT1 ? ['A', 'B', 'D'] : ['A', 'B', 'C'];
      const curLet = letters[st.cursorCol];
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">${isT1 ? 'A:B = X:D' : 'A:B = C:X'}</span>
            <span class="cw-mode-tag">${curLet}</span>
          </div>
          <div style="font-size:17px;font-weight:900;text-align:center;padding:12px 4px;">
            ${isT1 ? `${st.values.A} : ${st.values.B} = X : ${st.values.D}` : `${st.values.A} : ${st.values.B} = ${st.values.C} : X`}
          </div>
          <div class="cw-prompt-row">
            <span>${curLet}=</span>
            <span class="cw-prompt-input">${st.inputBuf || st.values[curLet]}<span class="cw-cursor"></span></span>
          </div>
        </div>
      `;
      return;
    }

    if (st.subView === 'result') {
      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Ratio Solution</span>
            <span class="cw-mode-tag">X</span>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;">
            <div class="cw-sol-title">X =</div>
            <div class="cw-sol-val" style="font-size:24px;">${st.resultX}</div>
          </div>
          <div style="font-size:10px;text-align:center;opacity:0.75;">Press [AC] to re-enter</div>
        </div>
      `;
      return;
    }
  }

  /* -------------------------------------------------------------------------
   * ClassWiz Mode Action Handlers (All 12 Modes)
   * ------------------------------------------------------------------------- */
  handleClassWizAction(act) {
    if (act === 'on') {
      this.menuOpen = false;
      this.activeAppId = 'runmat';
      this.currentInput = '';
      this.resetInputTokens();
      this.cwHistoryIndex = -1;
      this.cwResultCleared = true;
      if (this.cwConstState) this.cwConstState.open = false;
      this.renderOSDisplay();
      return true;
    }

    if (this.cwConstState?.open) {
      return this.handleCwConstAction(act);
    }

    if (act === 'const') {
      this.cwConstState.open = true;
      this.cwConstState.category = null;
      this.cwConstState.cursorIdx = 0;
      this.renderOSDisplay();
      return true;
    }

    switch (this.activeAppId) {
      case 'cplx':
        return this.handleCwComplexAction(act);
      case 'base':
        return this.handleCwBaseNAction(act);
      case 'matrix':
        return this.handleCwMatrixAction(act);
      case 'vector':
        return this.handleCwVectorAction(act);
      case 'stat':
        return this.handleCwStatisticsAction(act);
      case 'dist':
        return this.handleCwDistributionAction(act);
      case 'sheet':
        return this.handleCwSpreadsheetAction(act);
      case 'table':
        return this.handleCwTableAction(act);
      case 'eqn':
        return this.handleCwEquationAction(act);
      case 'ineq':
        return this.handleCwInequalityAction(act);
      case 'ratio':
        return this.handleCwRatioAction(act);
      case 'runmat':
      default:
        return this.handleCwCalculateAction(act);
    }
  }

  handleCwConstAction(act) {
    if (act === 'ac' || act === 'exit') {
      if (this.cwConstState.category !== null) {
        this.cwConstState.category = null;
        this.cwConstState.cursorIdx = 0;
        this.renderOSDisplay();
        return true;
      } else {
        this.cwConstState.open = false;
        this.renderOSDisplay();
        return true;
      }
    }

    if (act === 'const') {
      this.cwConstState.category = null;
      this.cwConstState.cursorIdx = 0;
      this.renderOSDisplay();
      return true;
    }

    // Category Selection Menu
    if (this.cwConstState.category === null) {
      if (act.startsWith('ins:')) {
        const num = parseInt(act.slice(4), 10);
        if (num >= 1 && num <= CASIO_CONSTANTS_CATEGORIES.length) {
          this.cwConstState.category = num;
          this.cwConstState.cursorIdx = 0;
          this.renderOSDisplay();
          return true;
        }
      }
      if (act === 'dpad:up') {
        const total = CASIO_CONSTANTS_CATEGORIES.length;
        this.cwConstState.cursorIdx = (this.cwConstState.cursorIdx - 1 + total) % total;
        this.renderOSDisplay();
        return true;
      }
      if (act === 'dpad:down') {
        const total = CASIO_CONSTANTS_CATEGORIES.length;
        this.cwConstState.cursorIdx = (this.cwConstState.cursorIdx + 1) % total;
        this.renderOSDisplay();
        return true;
      }
      if (act === 'exe') {
        this.cwConstState.category = this.cwConstState.cursorIdx + 1;
        this.cwConstState.cursorIdx = 0;
        this.renderOSDisplay();
        return true;
      }
      return true;
    }

    // Constant List for Selected Category
    const catConstants = CASIO_CONSTANTS.filter((c) => c.cat === this.cwConstState.category);
    if (act.startsWith('ins:')) {
      const num = parseInt(act.slice(4), 10);
      if (num >= 1 && num <= catConstants.length) {
        this.insertConstant(catConstants[num - 1].sym);
        return true;
      }
    }
    if (act === 'dpad:up') {
      if (this.cwConstState.cursorIdx > 0) {
        this.cwConstState.cursorIdx -= 1;
        this.renderOSDisplay();
      }
      return true;
    }
    if (act === 'dpad:down') {
      if (this.cwConstState.cursorIdx < catConstants.length - 1) {
        this.cwConstState.cursorIdx += 1;
        this.renderOSDisplay();
      }
      return true;
    }
    if (act === 'exe') {
      const target = catConstants[this.cwConstState.cursorIdx];
      if (target) {
        this.insertConstant(target.sym);
      }
      return true;
    }

    return true;
  }

  insertConstant(sym) {
    this.cwConstState.open = false;
    this.appendTokenToInput(sym);
    this.renderOSDisplay();
    if (this.onToast) {
      const c = CASIO_CONSTANTS.find((item) => item.sym === sym);
      const displaySym = c?.displaySym || sym;
      this.onToast(`Constant: ${displaySym} ${c ? `(${c.name})` : ''}`);
    }
  }

  handleCwCalculateAction(act) {
    const st = this.cwState.runmat;
    if (act === 'optn') {
      st.optnOpen = !st.optnOpen;
      this.renderOSDisplay();
      return true;
    }
    if (st.optnOpen) {
      if (act === 'ins:1') { this.appendTokenToInput('sinh('); st.optnOpen = false; }
      else if (act === 'ins:2') { this.appendTokenToInput('°'); st.optnOpen = false; }
      else if (act === 'ins:3') { this.appendTokenToInput('k'); st.optnOpen = false; }
      else if (act === 'ac' || act === 'exit') { st.optnOpen = false; }
      this.renderOSDisplay();
      return true;
    }

    if (act === 'frac') {
      this.insertFractionToken(false);
      this.renderOSDisplay();
      return true;
    }
    if (act === 'mixed-frac') {
      this.insertFractionToken(true);
      this.renderOSDisplay();
      return true;
    }

    // Natural textbook function templates
    if (act === 'ins:log(') {
      this.insertTemplateToken('logbase');
      this.renderOSDisplay();
      return true;
    }
    if (act === 'ins:integrate(') {
      this.insertTemplateToken('integral');
      this.renderOSDisplay();
      return true;
    }
    if (act === 'ins:deriv(') {
      this.insertTemplateToken('deriv');
      this.renderOSDisplay();
      return true;
    }
    if (act === 'ins:sum(') {
      this.insertTemplateToken('sum');
      this.renderOSDisplay();
      return true;
    }

    // Natural textbook root and superscript templates
    if (act === 'ins:sqrt(') {
      this.insertRadicalToken();
      this.renderOSDisplay();
      return true;
    }
    if (act === 'ins:^') {
      this.insertExponentToken();
      this.renderOSDisplay();
      return true;
    }
    if (act === 'ins:^(1/') {
      this.insertExponentToken('1/');
      this.renderOSDisplay();
      return true;
    }
    if (act === 'ins:*10^(') {
      this.appendTokenToInput('*10');
      this.insertExponentToken();
      this.renderOSDisplay();
      return true;
    }

    if (act === 'dpad:up') {
      if (this.calcInputState?.cursor?.inFrac || this.calcInputState?.cursor?.inTpl) {
        if (this.handleFracDpad('up')) {
          this.renderOSDisplay();
          return true;
        }
      }
      if (this.historyEntries.length > 0) {
        if (this.cwHistoryIndex === -1) this.cwHistoryIndex = this.historyEntries.length - 1;
        else if (this.cwHistoryIndex > 0) this.cwHistoryIndex -= 1;
        this.renderOSDisplay();
      }
      return true;
    }
    if (act === 'dpad:down') {
      if (this.calcInputState?.cursor?.inFrac || this.calcInputState?.cursor?.inTpl) {
        if (this.handleFracDpad('down')) {
          this.renderOSDisplay();
          return true;
        }
      }
      if (this.cwHistoryIndex >= 0) {
        if (this.cwHistoryIndex < this.historyEntries.length - 1) this.cwHistoryIndex += 1;
        else this.cwHistoryIndex = -1;
        this.renderOSDisplay();
      }
      return true;
    }
    if (act === 'dpad:left' || act === 'dpad:right') {
      if (this.cwHistoryIndex >= 0 && this.historyEntries[this.cwHistoryIndex]) {
        this.currentInput = this.historyEntries[this.cwHistoryIndex].expr;
        this.cwHistoryIndex = -1;
        this.calcInputState = this.parseInputStringToTokens(this.currentInput);
        this.renderOSDisplay();
        return true;
      }
      if (this.handleFracDpad(act === 'dpad:left' ? 'left' : 'right')) {
        this.renderOSDisplay();
        return true;
      }
      return true;
    }
    if (act === 'ac') {
      this.resetInputTokens();
      this.currentInput = '';
      this.cwHistoryIndex = -1;
      this.stoPending = false;
      this.cwResultCleared = true;
      this.renderOSDisplay();
      return true;
    }
    if (act === 'del') {
      if (this.cwHistoryIndex >= 0) {
        this.cwHistoryIndex = -1;
      }
      this.handleFracDel();
      this.renderOSDisplay();
      return true;
    }
    if (act === 'toggle-sd') {
      if (this.historyEntries.length > 0) {
        const last = this.historyEntries[this.historyEntries.length - 1];
        last.displayMode = last.displayMode === 'dec' ? 'frac' : 'dec';
        this.cwResultCleared = false;
        this.renderOSDisplay();
      }
      return true;
    }
    if (act === 'calc') {
      if (!this.currentInput.trim()) return true;
      return this.handleCwCalculateAction('exe');
    }
    if (act === 'exe') {
      this.syncTokensToCurrentInput();
      if (!this.currentInput.trim()) return true;
      this.cwResultCleared = false;
      try {
        const expr = this.currentInput;
        const val = this.evaluateExpression(expr);
        if (typeof val !== 'number' || !Number.isFinite(val)) {
          this.historyEntries.push({
            expr,
            val: 0,
            err: 'Math ERROR'
          });
        } else {
          const hasDecimalLiteral = /\d\.\d|\.\d|\d\./.test(expr);
          this.lastNumericResult = val;
          this.ansValue = val;
          this.historyEntries.push({
            expr,
            val: Number(val),
            displayMode: hasDecimalLiteral ? 'dec' : 'math'
          });
        }
        this.currentInput = '';
        this.resetInputTokens();
        this.cwHistoryIndex = -1;
      } catch (err) {
        this.historyEntries.push({
          expr: this.currentInput,
          val: 0,
          err: 'Syntax ERROR'
        });
        this.currentInput = '';
        this.resetInputTokens();
        this.cwHistoryIndex = -1;
      }
      this.renderOSDisplay();
      return true;
    }
    if (act.startsWith('ins:') || act.startsWith('var:')) {
      if (act.startsWith('var:') && this.stoPending) return false;
      const tk = act.slice(4);
      this.appendTokenToInput(tk);
      this.renderOSDisplay();
      return true;
    }
    return false;
  }

  /* -------------------------------------------------------------------------
   * Universal Structured Fraction Input & Cursor Engine
   * ------------------------------------------------------------------------- */
  resetInputTokens() {
    this.calcInputState = {
      tokens: [],
      cursor: { inFrac: false, inExp: false, inRad: false, inTpl: false, index: 0 }
    };
  }

  _tplOrder(kind) {
    if (kind === 'logbase') return ['base', 'arg'];
    if (kind === 'deriv') return ['body', 'at'];
    return ['body', 'lower', 'upper'];
  }

  _tplVisualOrder(kind) {
    if (kind === 'logbase') return ['base', 'arg'];
    if (kind === 'deriv') return ['body', 'at'];
    return ['lower', 'upper', 'body'];
  }

  _finalizeAnyActiveBox() {
    const st = this.calcInputState;
    if (!st) return false;
    const { tokens, cursor } = st;
    let idx = -1;
    if (cursor.inTpl) {
      idx = tokens.findIndex((t) => t && typeof t === 'object' && t.id === cursor.tplId);
      cursor.inTpl = false;
      cursor.tplId = null;
      cursor.tplKind = null;
      cursor.tplPart = null;
    } else if (cursor.inFrac) {
      idx = tokens.findIndex((t) => t && typeof t === 'object' && t.id === cursor.fracId);
      cursor.inFrac = false;
    } else if (cursor.inExp) {
      idx = tokens.findIndex((t) => t && t.type === 'exp' && t.id === cursor.expId);
      cursor.inExp = false;
    } else if (cursor.inRad) {
      idx = tokens.findIndex((t) => t && t.type === 'rad' && t.id === cursor.radId);
      cursor.inRad = false;
    } else {
      return false;
    }
    delete cursor.offset;
    cursor.index = idx !== -1 ? idx + 1 : tokens.length;
    return true;
  }

  insertTemplateToken(kind, prefill = null) {
    if (!this.calcInputState) this.resetInputTokens();
    this.pushUndoSnapshot();
    this.cwResultCleared = false;
    const { cursor } = this.calcInputState;
    if (cursor.inTpl || cursor.inFrac || cursor.inExp || cursor.inRad) {
      this._finalizeAnyActiveBox();
    }
    const { tokens } = this.calcInputState;
    this._fracIdCounter = (this._fracIdCounter || 0) + 1;
    const id = this._fracIdCounter;
    let tok;
    if (kind === 'logbase') {
      tok = { type: 'logbase', id, base: prefill?.base || '', arg: prefill?.arg || '' };
    } else if (kind === 'integral') {
      tok = {
        type: 'integral',
        id,
        lower: prefill?.lower || '',
        upper: prefill?.upper || '',
        body: prefill?.body || ''
      };
    } else if (kind === 'deriv') {
      tok = { type: 'deriv', id, at: prefill?.at || '', body: prefill?.body || '' };
    } else {
      tok = {
        type: 'sum',
        id,
        lower: prefill?.lower || '',
        upper: prefill?.upper || '',
        body: prefill?.body || ''
      };
    }
    const insertAt = Math.min(cursor.index, tokens.length);
    tokens.splice(insertAt, 0, tok);
    cursor.index = insertAt + 1;
    const order = this._tplOrder(kind);
    const firstEmpty = order.find((p) => !tok[p]);
    if (prefill && !firstEmpty) {
      cursor.inTpl = false;
      cursor.tplId = null;
      cursor.tplKind = null;
      cursor.tplPart = null;
      delete cursor.offset;
    } else {
      cursor.inTpl = true;
      cursor.tplId = id;
      cursor.tplKind = kind;
      cursor.tplPart = firstEmpty || order[0];
      cursor.offset = (tok[cursor.tplPart] || '').length;
      cursor.inFrac = false;
      cursor.inExp = false;
      cursor.inRad = false;
    }
    this.syncTokensToCurrentInput();
  }

  insertFractionToken(isMixed = false) {
    if (!this.calcInputState) {
      this.resetInputTokens();
    }
    this.pushUndoSnapshot();
    this.cwResultCleared = false;
    const { tokens, cursor } = this.calcInputState;
    if (cursor.inTpl) this._finalizeAnyActiveBox();
    cursor.inExp = false;
    cursor.inRad = false;
    this._fracIdCounter = (this._fracIdCounter || 0) + 1;
    const newId = this._fracIdCounter;

    if (cursor.inFrac) {
      const curFrac = tokens.find(t => typeof t === 'object' && t && t.id === cursor.fracId);
      if (curFrac) {
        if (curFrac.type === 'mixed' && cursor.part === 'whole') {
          cursor.part = 'num';
        } else if (cursor.part === 'num') {
          cursor.part = 'den';
        }
        cursor.offset = (curFrac[cursor.part] || '').length;
        this.syncTokensToCurrentInput();
        return;
      }
    }

    let absorbedNumber = null;
    if (cursor.index > 0) {
      const prevTok = tokens[cursor.index - 1];
      if (typeof prevTok === 'string') {
        const numMatch = prevTok.match(/(?:^|[^\d.])(\d+(?:\.\d+)?)$/) || prevTok.match(/^(\d+(?:\.\d+)?)$/);
        if (numMatch) {
          absorbedNumber = numMatch[1];
          const remaining = prevTok.slice(0, prevTok.length - absorbedNumber.length);
          if (remaining.length > 0) {
            tokens[cursor.index - 1] = remaining;
          } else {
            tokens.splice(cursor.index - 1, 1);
            cursor.index -= 1;
          }
        }
      } else if (prevTok && prevTok.type === 'rad' && prevTok.val) {
        // `√5` followed by `/` becomes the numerator of a stacked fraction.
        absorbedNumber = `sqrt(${prevTok.val})`;
        tokens.splice(cursor.index - 1, 1);
        cursor.index -= 1;
      }
    }

    if (isMixed) {
      const fracToken = {
        type: 'mixed',
        id: newId,
        whole: absorbedNumber || '',
        num: '',
        den: ''
      };
      tokens.splice(cursor.index, 0, fracToken);
      cursor.inFrac = true;
      cursor.fracId = newId;
      cursor.part = absorbedNumber ? 'num' : 'whole';
      cursor.offset = (fracToken[cursor.part] || '').length;
    } else {
      const fracToken = {
        type: 'frac',
        id: newId,
        num: absorbedNumber || '',
        den: ''
      };
      tokens.splice(cursor.index, 0, fracToken);
      cursor.inFrac = true;
      cursor.fracId = newId;
      cursor.part = absorbedNumber ? 'den' : 'num';
      cursor.offset = (fracToken[cursor.part] || '').length;
    }

    this.syncTokensToCurrentInput();
  }

  insertExponentToken(initial = '') {
    if (!this.calcInputState) this.resetInputTokens();
    this.pushUndoSnapshot();
    this.cwResultCleared = false;
    const { tokens, cursor } = this.calcInputState;
    if (cursor.inTpl) this._finalizeAnyActiveBox();

    // While editing a fraction part, keep the power inside that part so the
    // exponent box renders at the top-right of the number (not to the left of
    // the whole fraction). E.g. numerator 5 + x^□ -> 5^□.
    if (cursor.inFrac) {
      const frac = tokens.find((t) => t && t.type !== undefined && t.id === cursor.fracId);
      if (frac && cursor.part && frac[cursor.part] !== undefined) {
        const val = frac[cursor.part] || '';
        const off = this._fieldOffset(val);
        const ins = '^' + (initial || '');
        frac[cursor.part] = val.slice(0, off) + ins + val.slice(off);
        cursor.offset = off + ins.length;
        this.syncTokensToCurrentInput();
        return;
      }
    }

    cursor.inFrac = false;
    cursor.inRad = false;

    if (cursor.inExp) {
      const cur = tokens.find((t) => t && t.type === 'exp' && t.id === cursor.expId);
      if (cur && initial) {
        cur.val = (cur.val || '') + initial;
        cursor.offset = (cur.val || '').length;
        this.syncTokensToCurrentInput();
      }
      return;
    }

    const prev = tokens[cursor.index - 1];
    if (prev && prev.type === 'exp') {
      cursor.inExp = true;
      cursor.expId = prev.id;
      if (initial) prev.val = (prev.val || '') + initial;
      cursor.offset = (prev.val || '').length;
      this.syncTokensToCurrentInput();
      return;
    }
    const next = tokens[cursor.index];
    if (next && next.type === 'exp') {
      cursor.inExp = true;
      cursor.expId = next.id;
      if (initial) next.val = (next.val || '') + initial;
      cursor.offset = (next.val || '').length;
      cursor.index += 1;
      this.syncTokensToCurrentInput();
      return;
    }

    this._fracIdCounter = (this._fracIdCounter || 0) + 1;
    const token = { type: 'exp', id: this._fracIdCounter, val: initial };
    tokens.splice(cursor.index, 0, token);
    cursor.index += 1;
    cursor.inExp = true;
    cursor.expId = token.id;
    cursor.offset = (initial || '').length;
    this.syncTokensToCurrentInput();
  }

  insertRadicalToken(initial = '') {
    if (!this.calcInputState) this.resetInputTokens();
    this.pushUndoSnapshot();
    this.cwResultCleared = false;
    const { tokens, cursor } = this.calcInputState;
    if (cursor.inTpl) this._finalizeAnyActiveBox();

    // While editing a fraction part, type the root inline so the fraction is
    // not split (e.g. 1/√2 keeps the radical in the denominator).
    if (cursor.inFrac) {
      const frac = tokens.find((t) => t && t.type === 'frac' && t.id === cursor.fracId);
      if (frac && cursor.part && frac[cursor.part] !== undefined) {
        const val = frac[cursor.part] || '';
        const off = this._fieldOffset(val);
        const ins = 'sqrt(' + (initial || '');
        frac[cursor.part] = val.slice(0, off) + ins + val.slice(off);
        cursor.offset = off + ins.length;
        this.syncTokensToCurrentInput();
        return;
      }
    }

    cursor.inFrac = false;
    cursor.inExp = false;

    if (cursor.inRad) {
      const cur = tokens.find((t) => t && t.type === 'rad' && t.id === cursor.radId);
      if (cur && initial) {
        cur.val = (cur.val || '') + initial;
        cursor.offset = (cur.val || '').length;
        this.syncTokensToCurrentInput();
      }
      return;
    }

    const prev = tokens[cursor.index - 1];
    if (prev && prev.type === 'rad') {
      cursor.inRad = true;
      cursor.radId = prev.id;
      if (initial) prev.val = (prev.val || '') + initial;
      cursor.offset = (prev.val || '').length;
      this.syncTokensToCurrentInput();
      return;
    }
    const next = tokens[cursor.index];
    if (next && next.type === 'rad') {
      cursor.inRad = true;
      cursor.radId = next.id;
      if (initial) next.val = (next.val || '') + initial;
      cursor.offset = (next.val || '').length;
      cursor.index += 1;
      this.syncTokensToCurrentInput();
      return;
    }

    this._fracIdCounter = (this._fracIdCounter || 0) + 1;
    const token = { type: 'rad', id: this._fracIdCounter, val: initial };
    tokens.splice(cursor.index, 0, token);
    cursor.index += 1;
    cursor.inRad = true;
    cursor.radId = token.id;
    cursor.offset = (initial || '').length;
    this.syncTokensToCurrentInput();
  }

  pushUndoSnapshot() {
    if (!this.calcInputState) return;
    if (!this.undoStack) this.undoStack = [];
    this.undoStack.push({
      input: this.currentInput || '',
      state: JSON.parse(JSON.stringify(this.calcInputState))
    });
    if (this.undoStack.length > 50) this.undoStack.shift();
  }

  undoLastEdit() {
    if (!this.undoStack || this.undoStack.length === 0) return false;
    const snap = this.undoStack.pop();
    this.calcInputState = snap.state;
    this.currentInput = snap.input;
    this.cwResultCleared = false;
    return true;
  }

  appendTokenToInput(tk) {
    if (!this.calcInputState) {
      this.resetInputTokens();
    }
    this.pushUndoSnapshot();
    this.cwResultCleared = false;
    const { tokens, cursor } = this.calcInputState;

    if (cursor.inTpl) {
      const tok = tokens.find((t) => t && t.id === cursor.tplId && t.type === cursor.tplKind);
      if (tok) {
        const order = this._tplOrder(tok.type);
        if (tk === ',') {
          const pos = order.indexOf(cursor.tplPart);
          if (pos >= 0 && pos < order.length - 1) {
            cursor.tplPart = order[pos + 1];
          } else {
            this._finalizeAnyActiveBox();
          }
          this.syncTokensToCurrentInput();
          return;
        }
        if (tk === ')') {
          this._finalizeAnyActiveBox();
          this.syncTokensToCurrentInput();
          return;
        }
        const simpleTerm = ['+', '-', '*', '/', '!', '%', '=', '<', '>'].includes(tk);
        const unicodeTerm = ['\u00D7', '\u00F7', '\u2264', '\u2265', '\u2260'].includes(tk);
        const partVal = tok[cursor.tplPart] || '';
        const unaryAtStart = tk === '-' && !partVal;
        if ((simpleTerm || unicodeTerm) && !unaryAtStart) {
          this._finalizeAnyActiveBox();
        } else {
          const off = this._fieldOffset(partVal);
          tok[cursor.tplPart] = partVal.slice(0, off) + tk + partVal.slice(off);
          cursor.offset = off + tk.length;
          this.syncTokensToCurrentInput();
          return;
        }
      } else {
        cursor.inTpl = false;
      }
    }

    // Pressing a top-level operator / closing bracket while editing a template box
    // (fraction part, exponent, radical) finalizes the box and continues after it,
    // just like the real calculator (e.g. 1/4 + 2 3/8, 1/(1/2+1/3), 2^3 + 4).
    // Exception: while editing a numerator, operators/brackets stay inside the
    // numerator and the fraction bar extends under them (e.g. (8×9)/2).
    if (cursor.inExp || cursor.inRad || cursor.inFrac) {
      const keepInNumerator = cursor.inFrac && cursor.part === 'num';
      const terminator = ['+', '-', '*', '×', '÷', '/', ')', ',', '!', '%', '=', '<', '>', '≤', '≥', '≠'].includes(tk);
      let partVal = '';
      if (cursor.inExp) {
        const exp = tokens.find((t) => t && t.type === 'exp' && t.id === cursor.expId);
        partVal = exp?.val || '';
      } else if (cursor.inRad) {
        const rad = tokens.find((t) => t && t.type === 'rad' && t.id === cursor.radId);
        partVal = rad?.val || '';
      } else if (cursor.inFrac) {
        const frac = tokens.find((t) => t && t.type !== undefined && t.id === cursor.fracId);
        partVal = frac?.[cursor.part] || '';
      }
      const unaryAtStart = tk === '-' && !partVal;
      if (terminator && !unaryAtStart && !keepInNumerator) {
        let idx = -1;
        if (cursor.inExp) {
          idx = tokens.findIndex((t) => t && t.type === 'exp' && t.id === cursor.expId);
          cursor.inExp = false;
        } else if (cursor.inRad) {
          idx = tokens.findIndex((t) => t && t.type === 'rad' && t.id === cursor.radId);
          cursor.inRad = false;
        } else if (cursor.inFrac) {
          idx = tokens.findIndex((t) => t && typeof t === 'object' && t.id === cursor.fracId);
          cursor.inFrac = false;
        }
        cursor.index = idx !== -1 ? idx + 1 : tokens.length;
      }
    }

    if (cursor.inExp) {
      const exp = tokens.find((t) => t && t.type === 'exp' && t.id === cursor.expId);
      if (exp) {
        const val = exp.val || '';
        const off = this._fieldOffset(val);
        exp.val = val.slice(0, off) + tk + val.slice(off);
        cursor.offset = off + tk.length;
        this.syncTokensToCurrentInput();
        return;
      }
      cursor.inExp = false;
    }

    if (cursor.inRad) {
      const rad = tokens.find((t) => t && t.type === 'rad' && t.id === cursor.radId);
      if (rad) {
        const val = rad.val || '';
        const off = this._fieldOffset(val);
        rad.val = val.slice(0, off) + tk + val.slice(off);
        cursor.offset = off + tk.length;
        this.syncTokensToCurrentInput();
        return;
      }
      cursor.inRad = false;
    }

    if (cursor.inFrac) {
      const frac = tokens.find(t => typeof t === 'object' && t && t.id === cursor.fracId);
      if (frac && cursor.part && frac[cursor.part] !== undefined) {
        const val = frac[cursor.part] || '';
        const off = this._fieldOffset(val);
        frac[cursor.part] = val.slice(0, off) + tk + val.slice(off);
        cursor.offset = off + tk.length;
        this.syncTokensToCurrentInput();
        return;
      }
      cursor.inFrac = false;
    }

    if (cursor.index >= tokens.length) {
      if (tokens.length > 0 && typeof tokens[tokens.length - 1] === 'string') {
        tokens[tokens.length - 1] += tk;
      } else {
        tokens.push(tk);
      }
      cursor.index = tokens.length;
    } else {
      tokens.splice(cursor.index, 0, tk);
      cursor.index += 1;
    }

    this.syncTokensToCurrentInput();
  }

  _fieldOffset(raw) {
    const len = typeof raw === 'string' ? raw.length : 0;
    const off = this.calcInputState?.cursor?.offset;
    return typeof off === 'number' ? Math.max(0, Math.min(len, off)) : len;
  }

  _renderFieldValue(raw, formatFn, active, cursorHtml) {
    if (!raw) return '';
    if (!active) return formatFn(raw);
    const off = this._fieldOffset(raw);
    const mark = '\uE000';
    return formatFn(raw.slice(0, off) + mark + raw.slice(off)).split(mark).join(cursorHtml);
  }

  handleFracDpad(dir) {
    if (!this.calcInputState) return false;
    const { tokens, cursor } = this.calcInputState;

    if (cursor.inTpl) {
      const tok = tokens.find((t) => t && t.id === cursor.tplId && t.type === cursor.tplKind);
      if (!tok) {
        cursor.inTpl = false;
        return false;
      }
      const visual = this._tplVisualOrder(tok.type);
      const pos = visual.indexOf(cursor.tplPart);
      const exitTpl = (idx) => {
        cursor.inTpl = false;
        cursor.tplId = null;
        cursor.tplKind = null;
        cursor.tplPart = null;
        delete cursor.offset;
        cursor.index = idx;
        return true;
      };
      const fieldRaw = tok[cursor.tplPart] || '';
      const off = this._fieldOffset(fieldRaw);
      if (dir === 'right') {
        if (off < fieldRaw.length) {
          cursor.offset = off + 1;
          return true;
        }
        if (pos >= 0 && pos < visual.length - 1) {
          cursor.tplPart = visual[pos + 1];
          cursor.offset = 0;
          return true;
        }
        const idx = tokens.indexOf(tok);
        return exitTpl(idx !== -1 ? idx + 1 : tokens.length);
      }
      if (dir === 'left') {
        if (off > 0) {
          cursor.offset = off - 1;
          return true;
        }
        if (pos > 0) {
          cursor.tplPart = visual[pos - 1];
          cursor.offset = (tok[cursor.tplPart] || '').length;
          return true;
        }
        const idx = tokens.indexOf(tok);
        return exitTpl(idx !== -1 ? idx : 0);
      }
      if (tok.type === 'integral' || tok.type === 'sum') {
        if (dir === 'up') {
          if (cursor.tplPart === 'lower') { cursor.tplPart = 'upper'; cursor.offset = (tok.upper || '').length; return true; }
          if (cursor.tplPart === 'body') { cursor.tplPart = 'upper'; cursor.offset = (tok.upper || '').length; return true; }
          return false;
        }
        if (dir === 'down') {
          if (cursor.tplPart === 'upper') { cursor.tplPart = 'lower'; cursor.offset = (tok.lower || '').length; return true; }
          if (cursor.tplPart === 'body') { cursor.tplPart = 'lower'; cursor.offset = (tok.lower || '').length; return true; }
          return false;
        }
      }
      return false;
    }

    if (cursor.inExp) {
      const exp = tokens.find((t) => t && t.type === 'exp' && t.id === cursor.expId);
      if (!exp) {
        cursor.inExp = false;
        return false;
      }
      const idx = tokens.indexOf(exp);
      const raw = exp.val || '';
      const off = this._fieldOffset(raw);
      if (dir === 'left') {
        if (off > 0) {
          cursor.offset = off - 1;
          return true;
        }
        cursor.inExp = false;
        delete cursor.offset;
        cursor.index = idx !== -1 ? idx : 0;
        return true;
      }
      if (dir === 'right') {
        if (off < raw.length) {
          cursor.offset = off + 1;
          return true;
        }
        cursor.inExp = false;
        delete cursor.offset;
        cursor.index = idx !== -1 ? idx + 1 : tokens.length;
        return true;
      }
      return false;
    }

    if (cursor.inRad) {
      const rad = tokens.find((t) => t && t.type === 'rad' && t.id === cursor.radId);
      if (!rad) {
        cursor.inRad = false;
        return false;
      }
      const idx = tokens.indexOf(rad);
      const raw = rad.val || '';
      const off = this._fieldOffset(raw);
      if (dir === 'left') {
        if (off > 0) {
          cursor.offset = off - 1;
          return true;
        }
        cursor.inRad = false;
        delete cursor.offset;
        cursor.index = idx !== -1 ? idx : 0;
        return true;
      }
      if (dir === 'right') {
        if (off < raw.length) {
          cursor.offset = off + 1;
          return true;
        }
        cursor.inRad = false;
        delete cursor.offset;
        cursor.index = idx !== -1 ? idx + 1 : tokens.length;
        return true;
      }
      return false;
    }

    if (cursor.inFrac) {
      const frac = tokens.find(t => typeof t === 'object' && t && t.id === cursor.fracId);
      if (!frac) {
        cursor.inFrac = false;
        return false;
      }
      const isMixed = frac.type === 'mixed';
      const raw = frac[cursor.part] || '';
      const off = this._fieldOffset(raw);

      if (dir === 'down') {
        if (cursor.part === 'whole' || cursor.part === 'num') {
          cursor.part = 'den';
          cursor.offset = (frac.den || '').length;
          return true;
        }
        return false;
      }

      if (dir === 'up') {
        if (cursor.part === 'den') {
          cursor.part = 'num';
          cursor.offset = (frac.num || '').length;
          return true;
        }
        return false;
      }

      if (dir === 'right') {
        if (off < raw.length) {
          cursor.offset = off + 1;
          return true;
        }
        if (isMixed && cursor.part === 'whole') {
          cursor.part = 'num';
          cursor.offset = 0;
          return true;
        }
        if (cursor.part === 'num') {
          cursor.part = 'den';
          cursor.offset = 0;
          return true;
        }
        if (cursor.part === 'den') {
          const idx = tokens.indexOf(frac);
          cursor.inFrac = false;
          delete cursor.offset;
          cursor.index = idx !== -1 ? idx + 1 : tokens.length;
          return true;
        }
        return false;
      }

      if (dir === 'left') {
        if (off > 0) {
          cursor.offset = off - 1;
          return true;
        }
        if (cursor.part === 'den') {
          cursor.part = 'num';
          cursor.offset = (frac.num || '').length;
          return true;
        }
        if (cursor.part === 'num') {
          if (isMixed) {
            cursor.part = 'whole';
            cursor.offset = (frac.whole || '').length;
            return true;
          } else {
            const idx = tokens.indexOf(frac);
            cursor.inFrac = false;
            delete cursor.offset;
            cursor.index = idx !== -1 ? idx : 0;
            return true;
          }
        }
        if (isMixed && cursor.part === 'whole') {
          const idx = tokens.indexOf(frac);
          cursor.inFrac = false;
          delete cursor.offset;
          cursor.index = idx !== -1 ? idx : 0;
          return true;
        }
        return false;
      }
    } else {
      if (dir === 'left') {
        if (cursor.index > 0) {
          const prevTok = tokens[cursor.index - 1];
          if (typeof prevTok === 'object' && prevTok !== null) {
            if (prevTok.type === 'exp') {
              cursor.inExp = true;
              cursor.expId = prevTok.id;
              cursor.offset = (prevTok.val || '').length;
              return true;
            }
            if (prevTok.type === 'rad') {
              cursor.inRad = true;
              cursor.radId = prevTok.id;
              cursor.offset = (prevTok.val || '').length;
              return true;
            }
            if (prevTok.type === 'logbase' || prevTok.type === 'integral' || prevTok.type === 'deriv' || prevTok.type === 'sum') {
              const visual = this._tplVisualOrder(prevTok.type);
              cursor.inTpl = true;
              cursor.tplId = prevTok.id;
              cursor.tplKind = prevTok.type;
              cursor.tplPart = visual[visual.length - 1];
              cursor.offset = (prevTok[cursor.tplPart] || '').length;
              return true;
            }
            cursor.inFrac = true;
            cursor.fracId = prevTok.id;
            cursor.part = 'den';
            cursor.offset = (prevTok.den || '').length;
            return true;
          }
          if (prevTok.length > 1) {
            tokens.splice(cursor.index - 1, 1, prevTok.slice(0, -1), prevTok.slice(-1));
            return true;
          }
          cursor.index -= 1;
          return true;
        }
      }
      if (dir === 'right') {
        if (cursor.index < tokens.length) {
          const nextTok = tokens[cursor.index];
          if (typeof nextTok === 'object' && nextTok !== null) {
            if (nextTok.type === 'exp') {
              cursor.inExp = true;
              cursor.expId = nextTok.id;
              cursor.offset = 0;
              cursor.index += 1;
              return true;
            }
            if (nextTok.type === 'rad') {
              cursor.inRad = true;
              cursor.radId = nextTok.id;
              cursor.offset = 0;
              cursor.index += 1;
              return true;
            }
            if (nextTok.type === 'logbase' || nextTok.type === 'integral' || nextTok.type === 'deriv' || nextTok.type === 'sum') {
              const visual = this._tplVisualOrder(nextTok.type);
              cursor.inTpl = true;
              cursor.tplId = nextTok.id;
              cursor.tplKind = nextTok.type;
              cursor.tplPart = visual[0];
              cursor.offset = 0;
              return true;
            }
            cursor.inFrac = true;
            cursor.fracId = nextTok.id;
            cursor.part = nextTok.type === 'mixed' ? 'whole' : 'num';
            cursor.offset = 0;
            return true;
          }
          if (nextTok.length > 1) {
            tokens.splice(cursor.index, 1, nextTok.slice(0, 1), nextTok.slice(1));
            cursor.index += 1;
            return true;
          }
          cursor.index += 1;
          return true;
        }
      }
    }

    return false;
  }

  handleFracDel() {
    if (!this.calcInputState) return;
    this.pushUndoSnapshot();
    const { tokens, cursor } = this.calcInputState;

    if (cursor.inTpl) {
      const tok = tokens.find((t) => t && t.id === cursor.tplId && t.type === cursor.tplKind);
      if (!tok) {
        cursor.inTpl = false;
        return;
      }
      const order = this._tplOrder(tok.type);
      const pos = order.indexOf(cursor.tplPart);
      const raw = tok[cursor.tplPart] || '';
      const off = this._fieldOffset(raw);
      if (off > 0) {
        tok[cursor.tplPart] = raw.slice(0, off - 1) + raw.slice(off);
        cursor.offset = off - 1;
      } else if (pos > 0) {
        cursor.tplPart = order[pos - 1];
        cursor.offset = (tok[cursor.tplPart] || '').length;
      } else if (!raw) {
        const idx = tokens.indexOf(tok);
        if (idx !== -1) tokens.splice(idx, 1);
        cursor.inTpl = false;
        cursor.tplId = null;
        cursor.tplKind = null;
        cursor.tplPart = null;
        delete cursor.offset;
        cursor.index = idx !== -1 ? idx : 0;
      }
      this.syncTokensToCurrentInput();
      return;
    }

    if (cursor.inExp) {
      const exp = tokens.find((t) => t && t.type === 'exp' && t.id === cursor.expId);
      if (!exp) {
        cursor.inExp = false;
        return;
      }
      const raw = exp.val || '';
      const off = this._fieldOffset(raw);
      if (off > 0) {
        exp.val = raw.slice(0, off - 1) + raw.slice(off);
        cursor.offset = off - 1;
      } else if (!raw) {
        const idx = tokens.indexOf(exp);
        if (idx !== -1) tokens.splice(idx, 1);
        cursor.inExp = false;
        delete cursor.offset;
        cursor.index = idx !== -1 ? idx : 0;
      }
      this.syncTokensToCurrentInput();
      return;
    }

    if (cursor.inRad) {
      const rad = tokens.find((t) => t && t.type === 'rad' && t.id === cursor.radId);
      if (!rad) {
        cursor.inRad = false;
        return;
      }
      const raw = rad.val || '';
      const off = this._fieldOffset(raw);
      if (off > 0) {
        rad.val = raw.slice(0, off - 1) + raw.slice(off);
        cursor.offset = off - 1;
      } else if (!raw) {
        const idx = tokens.indexOf(rad);
        if (idx !== -1) tokens.splice(idx, 1);
        cursor.inRad = false;
        delete cursor.offset;
        cursor.index = idx !== -1 ? idx : 0;
      }
      this.syncTokensToCurrentInput();
      return;
    }

    if (cursor.inFrac) {
      const frac = tokens.find(t => typeof t === 'object' && t && t.id === cursor.fracId);
      if (!frac) {
        cursor.inFrac = false;
        return;
      }
      const isMixed = frac.type === 'mixed';
      const raw = frac[cursor.part] || '';
      const off = this._fieldOffset(raw);

      if (off > 0) {
        frac[cursor.part] = raw.slice(0, off - 1) + raw.slice(off);
        cursor.offset = off - 1;
      } else if (cursor.part === 'den') {
        cursor.part = 'num';
        cursor.offset = (frac.num || '').length;
      } else if (cursor.part === 'num') {
        if (isMixed) {
          cursor.part = 'whole';
          cursor.offset = (frac.whole || '').length;
        } else if (!raw) {
          const idx = tokens.indexOf(frac);
          if (idx !== -1) tokens.splice(idx, 1);
          cursor.inFrac = false;
          delete cursor.offset;
          cursor.index = idx !== -1 ? idx : 0;
        }
      } else if (isMixed && cursor.part === 'whole' && !raw) {
        const idx = tokens.indexOf(frac);
        if (idx !== -1) tokens.splice(idx, 1);
        cursor.inFrac = false;
        delete cursor.offset;
        cursor.index = idx !== -1 ? idx : 0;
      }
      this.syncTokensToCurrentInput();
      return;
    }

    if (cursor.index > 0) {
      const prev = tokens[cursor.index - 1];
      if (typeof prev === 'object' && prev !== null) {
        tokens.splice(cursor.index - 1, 1);
        cursor.index -= 1;
      } else if (typeof prev === 'string') {
        if (prev.length > 1) {
          tokens[cursor.index - 1] = prev.slice(0, -1);
        } else {
          tokens.splice(cursor.index - 1, 1);
          cursor.index -= 1;
        }
      }
      this.syncTokensToCurrentInput();
    }
  }

  syncTokensToCurrentInput() {
    const { tokens } = this.calcInputState;
    if (!tokens || tokens.length === 0) {
      this.currentInput = '';
      return;
    }
    let res = '';
    for (const tok of tokens) {
      if (typeof tok === 'string') {
        res += tok;
      } else if (tok && tok.type === 'frac') {
        res += `\\frac{${tok.num || ''}}{${tok.den || ''}}`;
      } else if (tok && tok.type === 'mixed') {
        res += `\\mixed{${tok.whole || ''}}{${tok.num || ''}}{${tok.den || ''}}`;
      } else if (tok && tok.type === 'exp') {
        res += `^(${tok.val || ''})`;
      } else if (tok && tok.type === 'rad') {
        res += `sqrt(${tok.val || ''})`;
      } else if (tok && tok.type === 'logbase') {
        res += `\\logbase{${tok.base || ''}}{${tok.arg || ''}}`;
      } else if (tok && tok.type === 'integral') {
        res += `\\int{${tok.lower || ''}}{${tok.upper || ''}}{${tok.body || ''}}`;
      } else if (tok && tok.type === 'deriv') {
        res += `\\deriv{${tok.at || ''}}{${tok.body || ''}}`;
      } else if (tok && tok.type === 'sum') {
        res += `\\sum{${tok.lower || ''}}{${tok.upper || ''}}{${tok.body || ''}}`;
      }
    }
    this.currentInput = res;
  }

  parseInputStringToTokens(str) {
    const emptyCursor = { inFrac: false, inExp: false, inRad: false, inTpl: false, index: 0 };
    if (!str) {
      return { tokens: [], cursor: emptyCursor };
    }
    const tokens = [];
    let rest = str;
    while (rest.length > 0) {
      const patterns = [
        { re: /\\mixed\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/, type: 'mixed' },
        { re: /\\frac\{([^{}]*)\}\{([^{}]*)\}/, type: 'frac' },
        { re: /\\logbase\{([^{}]*)\}\{([^{}]*)\}/, type: 'logbase' },
        { re: /\\int\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/, type: 'integral' },
        { re: /\\deriv\{([^{}]*)\}\{([^{}]*)\}/, type: 'deriv' },
        { re: /\\sum\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/, type: 'sum' },
        { re: /\^\(([^()]*)\)/, type: 'exp' },
        { re: /sqrt\(([^()]*)\)/, type: 'rad' }
      ];
      let best = null;
      for (const p of patterns) {
        const m = rest.match(p.re);
        if (m && (!best || m.index < best.m.index)) best = { m, p };
      }
      if (!best) {
        tokens.push(rest);
        break;
      }
      const { m, p } = best;
      if (m.index > 0) tokens.push(rest.slice(0, m.index));
      if (p.type === 'mixed') {
        tokens.push({ type: 'mixed', id: ++this._fracIdCounter, whole: m[1], num: m[2], den: m[3] });
      } else if (p.type === 'frac') {
        tokens.push({ type: 'frac', id: ++this._fracIdCounter, num: m[1], den: m[2] });
      } else if (p.type === 'logbase') {
        tokens.push({ type: 'logbase', id: ++this._fracIdCounter, base: m[1], arg: m[2] });
      } else if (p.type === 'integral') {
        tokens.push({ type: 'integral', id: ++this._fracIdCounter, lower: m[1], upper: m[2], body: m[3] });
      } else if (p.type === 'deriv') {
        tokens.push({ type: 'deriv', id: ++this._fracIdCounter, at: m[1], body: m[2] });
      } else if (p.type === 'sum') {
        tokens.push({ type: 'sum', id: ++this._fracIdCounter, lower: m[1], upper: m[2], body: m[3] });
      } else if (p.type === 'exp') {
        tokens.push({ type: 'exp', id: ++this._fracIdCounter, val: m[1] });
      } else {
        tokens.push({ type: 'rad', id: ++this._fracIdCounter, val: m[1] });
      }
      rest = rest.slice(m.index + m[0].length);
    }
    return { tokens, cursor: { ...emptyCursor, index: tokens.length } };
  }

  _liveTplField(tok, part, active, isCw) {
    const raw = tok[part] || '';
    const cursorHtml = isCw ? '\u0001' : '<span class="cg-cursor-box"></span>';
    const formatted = raw
      ? this._renderFieldValue(raw, isCw ? (s) => this.formatClassWizTokenString(s) : (s) => this.formatCasioTokenString(s), active, cursorHtml)
      : '';
    const ph = `<span class="cw-tpl-ph">${CW_TPL_PLACEHOLDER}</span>`;
    const cursor = active ? cursorHtml : '';
    const boundCls = part === 'upper' || part === 'lower' ? ' cw-tpl-bound' : '';
    return `<span class="cw-tpl-field cw-tpl-${part}${boundCls}${active ? ' active' : ''}" data-tpl-part="${part}">${raw ? formatted : ph + cursor}</span>`;
  }

  renderLiveTemplateHTML(tok, activePart, isCw) {
    const f = (p) => this._liveTplField(tok, p, activePart === p, isCw);
    const attrs = `data-tpl-id="${tok.id}" data-tpl-kind="${tok.type}"`;
    if (tok.type === 'logbase') {
      return `<span class="cw-tpl cw-tpl-logbase" ${attrs}><span class="cw-tpl-logword">log</span>${f('base')}${f('arg')}</span>`;
    }
    if (tok.type === 'integral') {
      return `<span class="cw-tpl cw-tpl-integral" ${attrs}><span class="cw-tpl-bigop"><span class="cw-tpl-binds">${f('upper')}${f('lower')}</span><span class="cw-tpl-bigop-sym">\u222B</span></span>${f('body')}<span class="cw-tpl-dx">dx</span></span>`;
    }
    if (tok.type === 'deriv') {
      return `<span class="cw-tpl cw-tpl-deriv" ${attrs}><span class="cw-tpl-deriv-lbl">d/dx</span>${f('body')}<span class="cw-tpl-deriv-at"><span class="cw-tpl-bar">|</span><span class="cw-tpl-xeq">x=</span>${f('at')}</span></span>`;
    }
    return `<span class="cw-tpl cw-tpl-sum" ${attrs}><span class="cw-tpl-bigop"><span class="cw-tpl-binds">${f('upper')}${f('lower')}</span><span class="cw-tpl-bigop-sym">\u03A3</span></span>${f('body')}</span>`;
  }

  renderClassWizLiveInputHTML() {
    const { tokens, cursor } = this.calcInputState;
    const CURSOR = '\u0001';
    if (!tokens || tokens.length === 0) {
      return `<span class="cw-cursor"></span>`;
    }
    const editingSubToken = Boolean(cursor.inFrac || cursor.inExp || cursor.inRad || cursor.inTpl);

    let html = '';
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (typeof tok === 'string') {
        html += this.formatClassWizTokenString(tok);
        if (!editingSubToken && cursor.index === i + 1) {
          html += CURSOR;
        }
      } else if (tok && tok.type === 'frac') {
        const isNumActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'num';
        const isDenActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'den';

        const numContent = tok.num
          ? this._renderFieldValue(tok.num, (s) => this.formatClassWizTokenString(s), isNumActive, CURSOR)
          : `<span class="cw-frac-box ${isNumActive ? 'active' : ''}">${isNumActive ? CURSOR : ''}</span>`;

        const denContent = tok.den
          ? this._renderFieldValue(tok.den, (s) => this.formatClassWizTokenString(s), isDenActive, CURSOR)
          : `<span class="cw-frac-box ${isDenActive ? 'active' : ''}">${isDenActive ? CURSOR : ''}</span>`;

        html += `<span class="cw-math-frac" data-cw-frac-id="${tok.id}">`
              + `<span class="cw-num" data-cw-frac-part="num">${numContent}</span>`
              + `<span class="cw-bar"></span>`
              + `<span class="cw-den" data-cw-frac-part="den">${denContent}</span>`
              + `</span>`;

        if (!editingSubToken && cursor.index === i + 1) {
          html += CURSOR;
        }
      } else if (tok && tok.type === 'mixed') {
        const isWholeActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'whole';
        const isNumActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'num';
        const isDenActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'den';

        const wholeContent = tok.whole
          ? this._renderFieldValue(tok.whole, (s) => this.formatClassWizTokenString(s), isWholeActive, CURSOR)
          : `<span class="cw-frac-box ${isWholeActive ? 'active' : ''}">${isWholeActive ? CURSOR : ''}</span>`;

        const numContent = tok.num
          ? this._renderFieldValue(tok.num, (s) => this.formatClassWizTokenString(s), isNumActive, CURSOR)
          : `<span class="cw-frac-box ${isNumActive ? 'active' : ''}">${isNumActive ? CURSOR : ''}</span>`;

        const denContent = tok.den
          ? this._renderFieldValue(tok.den, (s) => this.formatClassWizTokenString(s), isDenActive, CURSOR)
          : `<span class="cw-frac-box ${isDenActive ? 'active' : ''}">${isDenActive ? CURSOR : ''}</span>`;

        html += `<span class="cw-res-mixed" data-cw-frac-id="${tok.id}">`
              + `<span class="cw-res-whole" data-cw-frac-part="whole">${wholeContent}</span>`
              + `<span class="cw-math-frac">`
              + `<span class="cw-num" data-cw-frac-part="num">${numContent}</span>`
              + `<span class="cw-bar"></span>`
              + `<span class="cw-den" data-cw-frac-part="den">${denContent}</span>`
              + `</span></span>`;

        if (!editingSubToken && cursor.index === i + 1) {
          html += CURSOR;
        }
      } else if (tok && tok.type === 'exp') {
        const active = cursor.inExp && cursor.expId === tok.id;
        const content = tok.val
          ? this._renderFieldValue(tok.val, (s) => this.formatClassWizTokenString(s), active, CURSOR)
          : (active ? CURSOR : '');
        html += `<span class="cw-sup-box ${active ? 'active' : ''}" data-cw-exp-id="${tok.id}">${content}</span>`;
        if (!editingSubToken && cursor.index === i + 1) {
          html += CURSOR;
        }
      } else if (tok && tok.type === 'rad') {
        const active = cursor.inRad && cursor.radId === tok.id;
        const content = tok.val
          ? this._renderFieldValue(tok.val, (s) => this.formatClassWizTokenString(s), active, CURSOR)
          : `<span class="cw-rad-box ${active ? 'active' : ''}">${active ? CURSOR : ''}</span>`;
        html += `<span class="cw-rad-input" data-cw-rad-id="${tok.id}">`
              + CW_RAD_SVG
              + `<span class="cw-rad-body">${content}</span>`
              + `</span>`;
        if (!editingSubToken && cursor.index === i + 1) {
          html += CURSOR;
        }
      } else if (tok && (tok.type === 'logbase' || tok.type === 'integral' || tok.type === 'deriv' || tok.type === 'sum')) {
        const activePart = cursor.inTpl && cursor.tplId === tok.id ? cursor.tplPart : null;
        html += this.renderLiveTemplateHTML(tok, activePart, true);
        if (!editingSubToken && cursor.index === i + 1) {
          html += CURSOR;
        }
      }
    }

    if (!editingSubToken && cursor.index === 0 && !html.includes(CURSOR)) {
      html = CURSOR + html;
    }
    if (!html.includes(CURSOR)) html += CURSOR;

    // Guarantee a single blinking caret even if several branches place one.
    const first = html.indexOf(CURSOR);
    html = html.slice(0, first) + '<span class="cw-cursor"></span>' + html.slice(first + 1).split(CURSOR).join('');
    return html;
  }

  renderCasioLiveInputHTML() {
    const { tokens, cursor } = this.calcInputState;
    if (!tokens || tokens.length === 0) {
      return '';
    }

    let html = '';
    const atTop = !cursor.inFrac && !cursor.inExp && !cursor.inRad && !cursor.inTpl;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (typeof tok === 'string') {
        const strHtml = this.formatCasioTokenString(tok);
        html += strHtml;
        if (atTop && cursor.index === i + 1) {
          html += `<span class="cg-cursor-box"></span>`;
        }
      } else if (tok && tok.type === 'frac') {
        const isNumActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'num';
        const isDenActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'den';

        const numContent = tok.num
          ? this._renderFieldValue(tok.num, (s) => this.formatCasioTokenString(s), isNumActive, '<span class="cg-cursor-box"></span>')
          : `<span class="cg-frac-box ${isNumActive ? 'active' : ''}">${isNumActive ? '<span class="cg-cursor-box"></span>' : ''}</span>`;

        const denContent = tok.den
          ? this._renderFieldValue(tok.den, (s) => this.formatCasioTokenString(s), isDenActive, '<span class="cg-cursor-box"></span>')
          : `<span class="cg-frac-box ${isDenActive ? 'active' : ''}">${isDenActive ? '<span class="cg-cursor-box"></span>' : ''}</span>`;

        html += `<span class="cg-frac" data-cg-frac-id="${tok.id}">`
              + `<span class="cg-num" data-cg-frac-part="num">${numContent}</span>`
              + `<span class="cg-den" data-cg-frac-part="den">${denContent}</span>`
              + `</span>`;

        if (atTop && cursor.index === i + 1) {
          html += `<span class="cg-cursor-box"></span>`;
        }
      } else if (tok && tok.type === 'mixed') {
        const isWholeActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'whole';
        const isNumActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'num';
        const isDenActive = cursor.inFrac && cursor.fracId === tok.id && cursor.part === 'den';

        const wholeContent = tok.whole
          ? this._renderFieldValue(tok.whole, (s) => this.formatCasioTokenString(s), isWholeActive, '<span class="cg-cursor-box"></span>')
          : `<span class="cg-frac-box ${isWholeActive ? 'active' : ''}">${isWholeActive ? '<span class="cg-cursor-box"></span>' : ''}</span>`;

        const numContent = tok.num
          ? this._renderFieldValue(tok.num, (s) => this.formatCasioTokenString(s), isNumActive, '<span class="cg-cursor-box"></span>')
          : `<span class="cg-frac-box ${isNumActive ? 'active' : ''}">${isNumActive ? '<span class="cg-cursor-box"></span>' : ''}</span>`;

        const denContent = tok.den
          ? this._renderFieldValue(tok.den, (s) => this.formatCasioTokenString(s), isDenActive, '<span class="cg-cursor-box"></span>')
          : `<span class="cg-frac-box ${isDenActive ? 'active' : ''}">${isDenActive ? '<span class="cg-cursor-box"></span>' : ''}</span>`;

        html += `<span>${wholeContent}</span>`
              + `<span class="cg-frac" data-cg-frac-id="${tok.id}">`
              + `<span class="cg-num" data-cg-frac-part="num">${numContent}</span>`
              + `<span class="cg-den" data-cg-frac-part="den">${denContent}</span>`
              + `</span>`;

        if (atTop && cursor.index === i + 1) {
          html += `<span class="cg-cursor-box"></span>`;
        }
      } else if (tok && tok.type === 'exp') {
        const active = cursor.inExp && cursor.expId === tok.id;
        const content = tok.val
          ? this._renderFieldValue(tok.val, (s) => this.formatCasioTokenString(s), active, '<span class="cg-cursor-box"></span>')
          : (active ? '<span class="cg-cursor-box"></span>' : '');
        html += `<span class="cw-sup-box ${active ? 'active' : ''}">${content}</span>`;
        if (atTop && cursor.index === i + 1) {
          html += `<span class="cg-cursor-box"></span>`;
        }
      } else if (tok && tok.type === 'rad') {
        const active = cursor.inRad && cursor.radId === tok.id;
        const content = tok.val
          ? this._renderFieldValue(tok.val, (s) => this.formatCasioTokenString(s), active, '<span class="cg-cursor-box"></span>')
          : `<span class="cg-rad-box ${active ? 'active' : ''}">${active ? '<span class="cg-cursor-box"></span>' : ''}</span>`;
        html += `<span class="cg-sqrt">${CW_RAD_SVG}<span class="cg-rad">${content}</span></span>`;
        if (atTop && cursor.index === i + 1) {
          html += `<span class="cg-cursor-box"></span>`;
        }
      } else if (tok && (tok.type === 'logbase' || tok.type === 'integral' || tok.type === 'deriv' || tok.type === 'sum')) {
        const activePart = cursor.inTpl && cursor.tplId === tok.id ? cursor.tplPart : null;
        html += this.renderLiveTemplateHTML(tok, activePart, false);
        if (atTop && cursor.index === i + 1) {
          html += `<span class="cg-cursor-box"></span>`;
        }
      }
    }

    if (cursor.index === 0 && !cursor.inFrac && !cursor.inExp && !cursor.inRad && !cursor.inTpl) {
      html = `<span class="cg-cursor-box"></span>` + html;
    }

    return html;
  }

  formatClassWizTokenString(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*/g, '×')
      .replace(/\//g, '÷')
      .replace(/-/g, '−')
      .replace(/\bpi\b/g, 'π')
      .replace(/\bAns\b/g, 'Ans')
      .replace(/sqrt\(([^()]+)\)/g, `<span class="cw-math-rad">${CW_RAD_SVG}<span class="cw-rad-line">$1</span></span>`)
      .replace(/sqrt\(/g, '√(')
      .replace(/\^2\b/g, '²')
      .replace(/\^3\b/g, '³')
      .replace(/\^\((-?\d+)\)/g, '<sup>$1</sup>')
      .replace(/\^([0-9.]+)/g, '<span class="cw-sup-box">$1</span>')
      .replace(/\^/g, '<span class="cw-sup-box"></span>')
      .replace(/\be_const\b/g, 'e')
      .replace(/\bF_const\b/g, 'F')
      .replace(/([a-zA-Z\u0370-\u03FF\u2100-\u214F]+)_([0-9a-zA-Z\u0370-\u03FF\u221E-]+)/g, '$1<sub>$2</sub>');
  }

  formatCasioTokenString(str) {
    if (!str) return '';
    let s = String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*/g, '×')
      .replace(/\//g, '÷')
      .replace(/-/g, '−')
      .replace(/\bpi\b/g, 'π')
      .replace(/\bAns\b/g, 'Ans');

    // Powers first so radicals inherit their styled contents.
    s = s
      .replace(/\^2\b/g, '²')
      .replace(/\^3\b/g, '³')
      .replace(/\^\((-?\d+)\)/g, '<sup>$1</sup>')
      .replace(/\^([0-9.]+)/g, '<span class="cw-sup-box">$1</span>')
      .replace(/\^/g, '<span class="cw-sup-box"></span>');

    s = renderCasioSqrtHTML(s);

    return s
      .replace(/\be_const\b/g, 'e')
      .replace(/\bF_const\b/g, 'F')
      .replace(/([a-zA-Z\u0370-\u03FF\u2100-\u214F]+)_([0-9a-zA-Z\u0370-\u03FF\u221E-]+)/g, '$1<sub>$2</sub>');
  }

  evaluateExpression(rawExpr) {
    return this.evaluateMathString(rawExpr);
  }

  handleCwComplexAction(act) {
    const st = this.cwState.cplx;
    if (act === 'optn') {
      st.optnOpen = !st.optnOpen;
      this.renderOSDisplay();
      return true;
    }
    if (st.optnOpen) {
      if (act === 'ins:1') st.input += 'arg(';
      else if (act === 'ins:2') st.input += 'conj(';
      else if (act === 'ins:3') st.input += 'ReP(';
      else if (act === 'ins:4') st.input += 'ImP(';
      else if (act === 'ins:5') st.format = 'polar';
      else if (act === 'ins:6') st.format = 'rect';
      st.optnOpen = false;
      this.renderOSDisplay();
      return true;
    }

    if (act === 'eng' || act === 'ins:i') {
      st.input += 'i';
      this.renderOSDisplay();
      return true;
    }
    if (act === 'toggle-sd') {
      st.format = st.format === 'rect' ? 'polar' : 'rect';
      if (st.input) this.handleCwComplexAction('exe');
      else this.renderOSDisplay();
      return true;
    }
    if (act === 'ac') {
      st.input = '';
      st.result = null;
      this.renderOSDisplay();
      return true;
    }
    if (act === 'del') {
      st.input = st.input.slice(0, -1);
      this.renderOSDisplay();
      return true;
    }
    if (act === 'exe') {
      try {
        let res = evaluateComplexExpression(st.input, this.angleUnit);
        if (st.format === 'polar' && !res.includes('∠')) {
          res = evaluateComplexExpression(`pol(${st.input})`, this.angleUnit);
        }
        st.result = res;
      } catch (err) {
        st.result = 'Math ERROR';
      }
      this.renderOSDisplay();
      return true;
    }
    if (act.startsWith('ins:') || act.startsWith('var:')) {
      st.input += act.slice(4);
      this.renderOSDisplay();
      return true;
    }
    return false;
  }

  handleCwBaseNAction(act) {
    const st = this.cwState.base;
    if (act === 'ins:^2') { st.activeBase = 'DEC'; this.renderOSDisplay(); return true; }
    if (act === 'ins:^') { st.activeBase = 'HEX'; this.renderOSDisplay(); return true; }
    if (act === 'ins:log10(') { st.activeBase = 'BIN'; this.renderOSDisplay(); return true; }
    if (act === 'ins:ln(') { st.activeBase = 'OCT'; this.renderOSDisplay(); return true; }

    if (st.activeBase === 'HEX') {
      if (act === 'ins:-' || act === 'var:A') { st.input += 'A'; this.renderOSDisplay(); return true; }
      if (act === 'ins:°' || act === 'var:B') { st.input += 'B'; this.renderOSDisplay(); return true; }
      if (act.startsWith('ins:abs') || act === 'var:C') { st.input += 'C'; this.renderOSDisplay(); return true; }
      if (act.startsWith('ins:sin') || act === 'var:D') { st.input += 'D'; this.renderOSDisplay(); return true; }
      if (act.startsWith('ins:cos') || act === 'var:E') { st.input += 'E'; this.renderOSDisplay(); return true; }
      if (act.startsWith('ins:tan') || act === 'var:F') { st.input += 'F'; this.renderOSDisplay(); return true; }
    }

    if (act === 'optn') {
      st.optnOpen = !st.optnOpen;
      this.renderOSDisplay();
      return true;
    }
    if (st.optnOpen) {
      if (act === 'ins:1') st.input += ' and ';
      else if (act === 'ins:2') st.input += ' or ';
      else if (act === 'ins:3') st.input += ' xor ';
      else if (act === 'ins:4') st.input += ' xnor ';
      else if (act === 'ins:5') st.input += 'Not(';
      else if (act === 'ins:6') st.input += 'Neg(';
      st.optnOpen = false;
      this.renderOSDisplay();
      return true;
    }

    if (act === 'ac') {
      st.input = '';
      st.result = 0;
      this.renderOSDisplay();
      return true;
    }
    if (act === 'del') {
      st.input = st.input.slice(0, -1);
      this.renderOSDisplay();
      return true;
    }
    if (act === 'exe') {
      const baseNum = st.activeBase === 'HEX' ? 16 : (st.activeBase === 'BIN' ? 2 : (st.activeBase === 'OCT' ? 8 : 10));
      st.result = evaluateBaseNExpression(st.input, baseNum);
      this.renderOSDisplay();
      return true;
    }
    if (act.startsWith('ins:') || act.startsWith('var:')) {
      st.input += act.slice(4);
      this.renderOSDisplay();
      return true;
    }
    return false;
  }

  handleCwMatrixAction(act) {
    const st = this.cwState.matrix;
    const curMat = this.matrices[st.selectedMat] || [[0, 0], [0, 0]];
    const rows = curMat.length || 2;
    const cols = curMat[0]?.length || 2;

    if (act === 'optn') {
      st.optnOpen = !st.optnOpen;
      this.renderOSDisplay();
      return true;
    }
    if (st.optnOpen) {
      if (act === 'ins:1') st.subView = 'dim';
      else if (act === 'ins:2') st.subView = 'edit';
      else if (act === 'ins:3') st.expr += 'MatA';
      else if (act === 'ins:4') st.expr += 'MatB';
      else if (act === 'ins:5') st.expr += 'MatC';
      else if (act === 'ins:6') st.expr += 'MatAns';
      else if (act === 'ins:7') st.expr += 'Det(';
      else if (act === 'ins:8') st.expr += 'Trn(';
      st.optnOpen = false;
      this.renderOSDisplay();
      return true;
    }

    if (st.subView === 'edit') {
      if (act === 'dpad:up') { st.cursorRow = Math.max(0, st.cursorRow - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:down') { st.cursorRow = Math.min(rows - 1, st.cursorRow + 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:left') { st.cursorCol = Math.max(0, st.cursorCol - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:right') { st.cursorCol = Math.min(cols - 1, st.cursorCol + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'calc'; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') {
        if (st.inputBuf !== '') {
          curMat[st.cursorRow][st.cursorCol] = parseFloat(st.inputBuf) || 0;
          st.inputBuf = '';
        }
        st.cursorCol += 1;
        if (st.cursorCol >= cols) {
          st.cursorCol = 0;
          st.cursorRow = (st.cursorRow + 1) % rows;
        }
        this.renderOSDisplay();
        return true;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.inputBuf += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }

    if (st.subView === 'dim') {
      if (act.startsWith('ins:')) {
        const n = parseInt(act.slice(4), 10);
        if (n >= 1 && n <= 4) {
          this.matrices[st.selectedMat] = Array.from({ length: n }, () => Array(n).fill(0));
          st.subView = 'edit';
          st.cursorRow = 0;
          st.cursorCol = 0;
          this.renderOSDisplay();
          return true;
        }
      }
      if (act === 'exe') { st.subView = 'edit'; this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'calc'; this.renderOSDisplay(); return true; }
    }

    // Calc view
    if (act === 'ac') { st.expr = ''; st.resultMat = null; this.renderOSDisplay(); return true; }
    if (act === 'del') { st.expr = st.expr.slice(0, -1); this.renderOSDisplay(); return true; }
    if (act === 'exe') {
      try {
        let e = st.expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
        if (e.includes('Det(')) {
          const m = /Det\((Mat[A-D]|MatAns)\)/i.exec(e);
          if (m) {
            const k = m[1].replace('Mat', '');
            const target = k === 'Ans' ? (this.matrices.Ans || [[1, 0], [0, 1]]) : this.matrices[k];
            st.resultMat = determinantMatrix(target);
          }
        } else if (e.includes('Trn(')) {
          const m = /Trn\((Mat[A-D]|MatAns)\)/i.exec(e);
          if (m) {
            const k = m[1].replace('Mat', '');
            const target = k === 'Ans' ? this.matrices.Ans : this.matrices[k];
            st.resultMat = transposeMatrix(target);
            this.matrices.Ans = st.resultMat;
          }
        } else if (e.includes('*')) {
          const [m1, m2] = e.split('*').map(s => s.trim().replace('Mat', ''));
          const mat1 = m1 === 'Ans' ? this.matrices.Ans : this.matrices[m1];
          const mat2 = m2 === 'Ans' ? this.matrices.Ans : this.matrices[m2];
          st.resultMat = multiplyMatrices(mat1, mat2);
          this.matrices.Ans = st.resultMat;
        } else if (e.includes('+')) {
          const [m1, m2] = e.split('+').map(s => s.trim().replace('Mat', ''));
          const mat1 = m1 === 'Ans' ? this.matrices.Ans : this.matrices[m1];
          const mat2 = m2 === 'Ans' ? this.matrices.Ans : this.matrices[m2];
          st.resultMat = addMatrices(mat1, mat2);
          this.matrices.Ans = st.resultMat;
        } else {
          const k = e.trim().replace('Mat', '');
          st.resultMat = k === 'Ans' ? this.matrices.Ans : this.matrices[k];
        }
      } catch (err) {
        st.resultMat = 'Dimension ERROR';
      }
      this.renderOSDisplay();
      return true;
    }
    if (act.startsWith('ins:') || act.startsWith('var:')) {
      st.expr += act.slice(4);
      this.renderOSDisplay();
      return true;
    }
    return false;
  }

  handleCwVectorAction(act) {
    const st = this.cwState.vector;
    const curVct = this.vectors[st.selectedVct] || [[0, 0, 0]];
    const vctRow = curVct[0] || [0, 0, 0];
    const dim = vctRow.length;

    if (act === 'optn') {
      st.optnOpen = !st.optnOpen;
      this.renderOSDisplay();
      return true;
    }
    if (st.optnOpen) {
      if (act === 'ins:1') st.subView = 'edit';
      else if (act === 'ins:2') st.expr += 'VctA';
      else if (act === 'ins:3') st.expr += 'VctB';
      else if (act === 'ins:4') st.expr += 'VctAns';
      else if (act === 'ins:5') st.expr += ' • ';
      else if (act === 'ins:6') st.expr += 'Abs(';
      else if (act === 'ins:7') st.expr += 'UnitV(';
      st.optnOpen = false;
      this.renderOSDisplay();
      return true;
    }

    if (st.subView === 'edit') {
      if (act === 'dpad:left') { st.cursorIdx = Math.max(0, st.cursorIdx - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:right') { st.cursorIdx = Math.min(dim - 1, st.cursorIdx + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'calc'; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') {
        if (st.inputBuf !== '') {
          vctRow[st.cursorIdx] = parseFloat(st.inputBuf) || 0;
          st.inputBuf = '';
        }
        st.cursorIdx = (st.cursorIdx + 1) % dim;
        this.renderOSDisplay();
        return true;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.inputBuf += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }

    // Calc view
    if (act === 'ac') { st.expr = ''; st.resultVct = null; this.renderOSDisplay(); return true; }
    if (act === 'del') { st.expr = st.expr.slice(0, -1); this.renderOSDisplay(); return true; }
    if (act === 'exe') {
      try {
        const e = st.expr;
        if (e.includes('•')) {
          const [v1Key, v2Key] = e.split('•').map(s => s.trim().replace('Vct', ''));
          const v1 = (v1Key === 'Ans' ? this.vectors.Ans : this.vectors[v1Key])[0];
          const v2 = (v2Key === 'Ans' ? this.vectors.Ans : this.vectors[v2Key])[0];
          let dot = 0;
          for (let i = 0; i < Math.min(v1.length, v2.length); i += 1) dot += v1[i] * v2[i];
          st.resultVct = dot;
        } else if (e.includes('+')) {
          const [v1Key, v2Key] = e.split('+').map(s => s.trim().replace('Vct', ''));
          const v1 = (v1Key === 'Ans' ? this.vectors.Ans : this.vectors[v1Key])[0];
          const v2 = (v2Key === 'Ans' ? this.vectors.Ans : this.vectors[v2Key])[0];
          const sum = v1.map((v, i) => v + (v2[i] || 0));
          st.resultVct = [sum];
          this.vectors.Ans = [sum];
        } else if (e.includes('Abs(')) {
          const m = /Abs\((Vct[A-D]|VctAns)\)/i.exec(e);
          if (m) {
            const vKey = m[1].replace('Vct', '');
            const v = (vKey === 'Ans' ? this.vectors.Ans : this.vectors[vKey])[0];
            const norm = Math.hypot(...v);
            st.resultVct = Number(norm.toFixed(5));
          }
        } else {
          const k = e.trim().replace('Vct', '');
          st.resultVct = k === 'Ans' ? this.vectors.Ans : this.vectors[k];
        }
      } catch (err) {
        st.resultVct = 'Dimension ERROR';
      }
      this.renderOSDisplay();
      return true;
    }
    if (act.startsWith('ins:') || act.startsWith('var:')) {
      st.expr += act.slice(4);
      this.renderOSDisplay();
      return true;
    }
    return false;
  }

  handleCwStatisticsAction(act) {
    const st = this.cwState.stat;
    if (act === 'optn') {
      st.optnOpen = !st.optnOpen;
      this.renderOSDisplay();
      return true;
    }
    if (st.optnOpen) {
      if (act === 'ins:1') st.subView = 'menu';
      else if (act === 'ins:2') st.subView = 'table';
      else if (act === 'ins:3') {
        st.oneVarStats = computeOneVarStats(st.rows.map(r => r.x));
        st.subView = '1var-res';
        st.resScrollIdx = 0;
      } else if (act === 'ins:4') {
        st.regressionStats = computeRegressionModel(st.rows.map(r => r.x), st.rows.map(r => r.y), 'linear');
        st.subView = '2var-res';
      }
      st.optnOpen = false;
      this.renderOSDisplay();
      return true;
    }

    if (st.subView === 'menu') {
      if (act.startsWith('ins:')) {
        const t = parseInt(act.slice(4), 10);
        if (t >= 1 && t <= 4) {
          st.type = t;
          st.subView = 'table';
          this.renderOSDisplay();
          return true;
        }
      }
      return true;
    }

    if (st.subView === 'table') {
      const is2Var = st.type > 1;
      const maxCol = is2Var ? 2 : 1;
      if (act === 'dpad:up') { st.cursorRow = Math.max(0, st.cursorRow - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:down') { st.cursorRow = Math.min(st.rows.length - 1, st.cursorRow + 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:left') { st.cursorCol = Math.max(0, st.cursorCol - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:right') { st.cursorCol = Math.min(maxCol, st.cursorCol + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.optnOpen = true; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') {
        if (!st.rows[st.cursorRow]) st.rows[st.cursorRow] = { x: 0, y: 0, freq: 1 };
        const curR = st.rows[st.cursorRow];
        if (st.inputBuf !== '') {
          const val = parseFloat(st.inputBuf) || 0;
          if (st.cursorCol === 0) curR.x = val;
          else if (st.cursorCol === 1 && is2Var) curR.y = val;
          else curR.freq = val;
          st.inputBuf = '';
        }
        st.cursorRow += 1;
        if (st.cursorRow >= st.rows.length) {
          st.rows.push({ x: 0, y: 0, freq: 1 });
        }
        this.renderOSDisplay();
        return true;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.inputBuf += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }

    if (st.subView === '1var-res') {
      if (act === 'dpad:up') { st.resScrollIdx = Math.max(0, (st.resScrollIdx || 0) - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:down') { st.resScrollIdx = Math.min(7, (st.resScrollIdx || 0) + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'table'; this.renderOSDisplay(); return true; }
    }
    if (st.subView === '2var-res') {
      if (act === 'ac') { st.subView = 'table'; this.renderOSDisplay(); return true; }
    }
    return false;
  }

  handleCwDistributionAction(act) {
    const st = this.cwState.dist;
    if (st.subView === 'menu') {
      if (act.startsWith('ins:')) {
        const t = parseInt(act.slice(4), 10);
        if (t >= 1 && t <= 7) {
          st.type = t;
          st.subView = 'params';
          st.paramIdx = 0;
          this.renderOSDisplay();
          return true;
        }
      }
      return true;
    }

    if (st.subView === 'params') {
      const fieldCount = (st.type === 2) ? 4 : (st.type === 1 || st.type === 3 || st.type === 4 || st.type === 5 ? 3 : 2);
      if (act === 'dpad:up') { st.paramIdx = Math.max(0, st.paramIdx - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:down') { st.paramIdx = Math.min(fieldCount - 1, st.paramIdx + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'menu'; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') {
        const saveParam = (val) => {
          if (st.type === 1) {
            if (st.paramIdx === 0) st.params.x = val;
            else if (st.paramIdx === 1) st.params.sigma = val;
            else st.params.mu = val;
          } else if (st.type === 2) {
            if (st.paramIdx === 0) st.params.lower = val;
            else if (st.paramIdx === 1) st.params.upper = val;
            else if (st.paramIdx === 2) st.params.sigma = val;
            else st.params.mu = val;
          } else if (st.type === 3) {
            if (st.paramIdx === 0) st.params.area = val;
            else if (st.paramIdx === 1) st.params.sigma = val;
            else st.params.mu = val;
          } else if (st.type === 4 || st.type === 5) {
            if (st.paramIdx === 0) st.params.x = val;
            else if (st.paramIdx === 1) st.params.n = val;
            else st.params.p = val;
          } else if (st.type === 6 || st.type === 7) {
            if (st.paramIdx === 0) st.params.x = val;
            else st.params.lambda = val;
          }
        };

        if (st.inputBuf !== '') {
          saveParam(parseFloat(st.inputBuf) || 0);
          st.inputBuf = '';
        }

        if (st.paramIdx < fieldCount - 1) {
          st.paramIdx += 1;
        } else {
          // Execute calculation
          let res = 0;
          if (st.type === 1) res = cwNormalPdf(st.params.x, st.params.mu, st.params.sigma);
          else if (st.type === 2) res = cwNormalCdf(st.params.lower, st.params.upper, st.params.mu, st.params.sigma);
          else if (st.type === 3) res = cwInvNorm(st.params.area, st.params.mu, st.params.sigma);
          else if (st.type === 4) res = cwBinomPdf(st.params.x, st.params.n, st.params.p);
          else if (st.type === 5) res = cwBinomCdf(st.params.x, st.params.n, st.params.p);
          else if (st.type === 6) res = cwPoissonPdf(st.params.x, st.params.lambda);
          else if (st.type === 7) res = cwPoissonCdf(st.params.x, st.params.lambda);
          st.resultVal = Number(res.toFixed(8));
          st.subView = 'result';
        }
        this.renderOSDisplay();
        return true;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.inputBuf += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }

    if (st.subView === 'result') {
      if (act === 'ac' || act === 'exit') {
        st.subView = 'params';
        this.renderOSDisplay();
        return true;
      }
    }
    return false;
  }

  handleCwSpreadsheetAction(act) {
    const st = this.cwState.sheet;
    const cols = ['A', 'B', 'C', 'D', 'E'];
    if (act === 'dpad:up') { st.cursorRow = Math.max(0, st.cursorRow - 1); this.renderOSDisplay(); return true; }
    if (act === 'dpad:down') { st.cursorRow = Math.min(44, st.cursorRow + 1); this.renderOSDisplay(); return true; }
    if (act === 'dpad:left') { st.cursorCol = Math.max(0, st.cursorCol - 1); this.renderOSDisplay(); return true; }
    if (act === 'dpad:right') { st.cursorCol = Math.min(4, st.cursorCol + 1); this.renderOSDisplay(); return true; }
    if (act === 'ac') { st.inputBuf = ''; this.renderOSDisplay(); return true; }
    if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
    if (act === 'exe') {
      const curAddr = `${cols[st.cursorCol]}${st.cursorRow + 1}`;
      if (st.inputBuf !== '') {
        const raw = st.inputBuf;
        let val = parseFloat(raw) || 0;
        if (raw.startsWith('=')) {
          try {
            let formula = raw.slice(1);
            cols.forEach(cL => {
              for (let r = 1; r <= 45; r += 1) {
                const a = `${cL}${r}`;
                if (formula.includes(a)) {
                  const cellV = st.cells[a]?.val ?? 0;
                  formula = formula.replaceAll(a, `(${cellV})`);
                }
              }
            });
            val = this.evaluateExpression(formula);
          } catch (err) {
            val = 'ERROR';
          }
        }
        st.cells[curAddr] = { raw, val };
        st.inputBuf = '';
      }
      st.cursorRow = Math.min(44, st.cursorRow + 1);
      this.renderOSDisplay();
      return true;
    }
    if (act.startsWith('ins:') || act.startsWith('var:')) {
      st.inputBuf += act.slice(4);
      this.renderOSDisplay();
      return true;
    }
    return false;
  }

  handleCwTableAction(act) {
    const st = this.cwState.table;
    if (st.subView === 'fx') {
      if (act === 'ac') { st.fx = ''; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.fx = st.fx.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') { st.subView = 'gx'; this.renderOSDisplay(); return true; }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.fx += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }
    if (st.subView === 'gx') {
      if (act === 'ac') { st.gx = ''; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.gx = st.gx.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') { st.subView = 'range'; st.rangeCursor = 0; this.renderOSDisplay(); return true; }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.gx += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }
    if (st.subView === 'range') {
      if (act === 'dpad:up') { st.rangeCursor = Math.max(0, st.rangeCursor - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:down') { st.rangeCursor = Math.min(2, st.rangeCursor + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'fx'; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') {
        if (st.inputBuf !== '') {
          const v = parseFloat(st.inputBuf) || 0;
          if (st.rangeCursor === 0) st.range.start = v;
          else if (st.rangeCursor === 1) st.range.end = v;
          else st.range.step = v || 1;
          st.inputBuf = '';
        }
        if (st.rangeCursor < 2) {
          st.rangeCursor += 1;
        } else {
          // Generate Table
          const rows = [];
          const step = st.range.step || 1;
          for (let x = st.range.start; x <= st.range.end + 1e-9; x += step) {
            const rx = Number(x.toFixed(4));
            let rFx = 0;
            let rGx = 0;
            try {
              rFx = Number(this.evaluateExpression(st.fx.replace(/x/gi, `(${rx})`)).toFixed(4));
            } catch (_) { rFx = 'ERROR'; }
            if (st.gx.trim()) {
              try {
                rGx = Number(this.evaluateExpression(st.gx.replace(/x/gi, `(${rx})`)).toFixed(4));
              } catch (_) { rGx = 'ERROR'; }
            }
            rows.push({ x: rx, fx: rFx, gx: rGx });
          }
          st.rows = rows;
          st.cursorRow = 0;
          st.subView = 'table';
        }
        this.renderOSDisplay();
        return true;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.inputBuf += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }
    if (st.subView === 'table') {
      if (act === 'dpad:up') { st.cursorRow = Math.max(0, st.cursorRow - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:down') { st.cursorRow = Math.min(st.rows.length - 1, st.cursorRow + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'fx'; this.renderOSDisplay(); return true; }
      return true;
    }
    return false;
  }

  handleCwEquationAction(act) {
    const st = this.cwState.eqn;
    if (st.subView === 'menu') {
      if (act === 'ins:1') st.subView = 'simul-n';
      else if (act === 'ins:2') st.subView = 'poly-deg';
      this.renderOSDisplay();
      return true;
    }

    if (st.subView === 'simul-n') {
      if (act.startsWith('ins:')) {
        const n = parseInt(act.slice(4), 10);
        if (n >= 2 && n <= 4) {
          st.unknowns = n;
          st.simulCoeffs = Array.from({ length: n }, () => Array(n + 1).fill(0));
          st.simulRow = 0;
          st.simulCol = 0;
          st.subView = 'simul-grid';
          this.renderOSDisplay();
          return true;
        }
      }
      return true;
    }

    if (st.subView === 'simul-grid') {
      const n = st.unknowns;
      if (act === 'dpad:up') { st.simulRow = Math.max(0, st.simulRow - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:down') { st.simulRow = Math.min(n - 1, st.simulRow + 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:left') { st.simulCol = Math.max(0, st.simulCol - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:right') { st.simulCol = Math.min(n, st.simulCol + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'simul-n'; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') {
        if (st.inputBuf !== '') {
          st.simulCoeffs[st.simulRow][st.simulCol] = parseFloat(st.inputBuf) || 0;
          st.inputBuf = '';
        }
        st.simulCol += 1;
        if (st.simulCol > n) {
          st.simulCol = 0;
          st.simulRow += 1;
        }
        if (st.simulRow >= n) {
          // Solve system
          try {
            st.simulRoots = solveSimultaneousLinearSystem(st.simulCoeffs);
            st.subView = 'simul-res';
          } catch (_) {
            st.simulRoots = ['No Solution / Infinite'];
            st.subView = 'simul-res';
          }
        }
        this.renderOSDisplay();
        return true;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.inputBuf += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }

    if (st.subView === 'simul-res') {
      if (act === 'ac' || act === 'exit') {
        st.subView = 'simul-grid';
        st.simulRow = 0;
        st.simulCol = 0;
        this.renderOSDisplay();
        return true;
      }
    }

    if (st.subView === 'poly-deg') {
      if (act.startsWith('ins:')) {
        const d = parseInt(act.slice(4), 10);
        if (d >= 2 && d <= 4) {
          st.polyDegree = d;
          st.polyCoeffs = Array(d + 1).fill(0);
          st.polyCol = 0;
          st.subView = 'poly-grid';
          this.renderOSDisplay();
          return true;
        }
      }
      return true;
    }

    if (st.subView === 'poly-grid') {
      const len = st.polyDegree + 1;
      if (act === 'dpad:left') { st.polyCol = Math.max(0, st.polyCol - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:right') { st.polyCol = Math.min(len - 1, st.polyCol + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'poly-deg'; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') {
        if (st.inputBuf !== '') {
          st.polyCoeffs[st.polyCol] = parseFloat(st.inputBuf) || 0;
          st.inputBuf = '';
        }
        st.polyCol += 1;
        if (st.polyCol >= len) {
          st.polyRoots = solvePolynomialRoots(st.polyDegree, st.polyCoeffs);
          st.subView = 'poly-res';
        }
        this.renderOSDisplay();
        return true;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.inputBuf += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }

    if (st.subView === 'poly-res') {
      if (act === 'ac' || act === 'exit') {
        st.subView = 'poly-grid';
        st.polyCol = 0;
        this.renderOSDisplay();
        return true;
      }
    }
    return false;
  }

  handleCwInequalityAction(act) {
    const st = this.cwState.ineq;
    if (st.subView === 'deg') {
      if (act.startsWith('ins:')) {
        const d = parseInt(act.slice(4), 10);
        if (d >= 2 && d <= 4) {
          st.degree = d;
          st.subView = 'form';
          this.renderOSDisplay();
          return true;
        }
      }
      return true;
    }

    if (st.subView === 'form') {
      if (act.startsWith('ins:')) {
        const f = parseInt(act.slice(4), 10);
        if (f >= 1 && f <= 4) {
          st.form = f;
          st.coeffs = Array(st.degree + 1).fill(0);
          st.cursorCol = 0;
          st.subView = 'grid';
          this.renderOSDisplay();
          return true;
        }
      }
      return true;
    }

    if (st.subView === 'grid') {
      const len = st.degree + 1;
      if (act === 'dpad:left') { st.cursorCol = Math.max(0, st.cursorCol - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:right') { st.cursorCol = Math.min(len - 1, st.cursorCol + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'form'; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') {
        if (st.inputBuf !== '') {
          st.coeffs[st.cursorCol] = parseFloat(st.inputBuf) || 0;
          st.inputBuf = '';
        }
        st.cursorCol += 1;
        if (st.cursorCol >= len) {
          st.solutionText = cwSolveInequalityRoots(st.degree, st.form, st.coeffs);
          st.subView = 'result';
        }
        this.renderOSDisplay();
        return true;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.inputBuf += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }

    if (st.subView === 'result') {
      if (act === 'ac' || act === 'exit') {
        st.subView = 'grid';
        st.cursorCol = 0;
        this.renderOSDisplay();
        return true;
      }
    }
    return false;
  }

  handleCwRatioAction(act) {
    const st = this.cwState.ratio;
    if (st.subView === 'type') {
      if (act === 'ins:1') { st.type = 1; st.subView = 'grid'; st.cursorCol = 0; }
      else if (act === 'ins:2') { st.type = 2; st.subView = 'grid'; st.cursorCol = 0; }
      this.renderOSDisplay();
      return true;
    }

    if (st.subView === 'grid') {
      const isT1 = st.type === 1;
      const letters = isT1 ? ['A', 'B', 'D'] : ['A', 'B', 'C'];
      const curLet = letters[st.cursorCol];

      if (act === 'dpad:left') { st.cursorCol = Math.max(0, st.cursorCol - 1); this.renderOSDisplay(); return true; }
      if (act === 'dpad:right') { st.cursorCol = Math.min(2, st.cursorCol + 1); this.renderOSDisplay(); return true; }
      if (act === 'ac') { st.subView = 'type'; this.renderOSDisplay(); return true; }
      if (act === 'del') { st.inputBuf = st.inputBuf.slice(0, -1); this.renderOSDisplay(); return true; }
      if (act === 'exe') {
        if (st.inputBuf !== '') {
          st.values[curLet] = parseFloat(st.inputBuf) || 0;
          st.inputBuf = '';
        }
        st.cursorCol += 1;
        if (st.cursorCol > 2) {
          // Solve ratio
          if (isT1) {
            // A : B = X : D => X = (A * D) / B
            if (st.values.B === 0) st.resultX = 'Math ERROR';
            else {
              const xVal = (st.values.A * st.values.D) / st.values.B;
              st.resultX = Number.isInteger(xVal) ? String(xVal) : `${Number(xVal.toFixed(5))} [${st.values.A * st.values.D}/${st.values.B}]`;
            }
          } else {
            // A : B = C : X => X = (B * C) / A
            if (st.values.A === 0) st.resultX = 'Math ERROR';
            else {
              const xVal = (st.values.B * st.values.C) / st.values.A;
              st.resultX = Number.isInteger(xVal) ? String(xVal) : `${Number(xVal.toFixed(5))} [${st.values.B * st.values.C}/${st.values.A}]`;
            }
          }
          st.subView = 'result';
        }
        this.renderOSDisplay();
        return true;
      }
      if (act.startsWith('ins:') || act.startsWith('var:')) {
        st.inputBuf += act.slice(4);
        this.renderOSDisplay();
        return true;
      }
      return true;
    }

    if (st.subView === 'result') {
      if (act === 'ac' || act === 'exit') {
        st.subView = 'grid';
        st.cursorCol = 0;
        this.renderOSDisplay();
        return true;
      }
    }
    return false;
  }

  renderClassWizMenu(bodyEl) {
    if (this.menuCursorIdx < 0) this.menuCursorIdx = 0;
    if (this.menuCursorIdx >= CLASSWIZ_MENU_APPS.length) this.menuCursorIdx = CLASSWIZ_MENU_APPS.length - 1;
    const curApp = CLASSWIZ_MENU_APPS[this.menuCursorIdx];

    // Authentic fx-991EX dot-matrix screen: 2 rows of 4 icons visible at a time.
    // Page 1 (startRow = 0): rows 0 & 1 -> apps 0..7 (1: Calculate to 8: Spreadsheet)
    // Page 2 (startRow = 1): rows 1 & 2 -> apps 4..11 (5: Vector to C: Ratio)
    const startRow = this.menuCursorIdx >= 8 ? 1 : 0;
    const startIdx = startRow * 4;
    const visibleApps = CLASSWIZ_MENU_APPS.slice(startIdx, startIdx + 8);

    const tilesHtml = visibleApps.map((app) => {
      const globalIdx = CLASSWIZ_MENU_APPS.indexOf(app);
      const isSel = globalIdx === this.menuCursorIdx;
      return `
        <button type="button" class="cw-menu-tile ${isSel ? 'selected' : ''}" data-cw-menu-key="${app.key}" data-cw-menu-idx="${globalIdx}">
          <span class="cw-tile-key">${app.key}</span>
          <span class="cw-tile-icon">${app.icon}</span>
          <span class="cw-tile-title">${app.title}</span>
        </button>
      `;
    }).join('');

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;justify-content:space-between;padding:1px 0;box-sizing:border-box;">
        <div class="cw-menu-grid">
          ${tilesHtml}
        </div>
        <div class="cw-menu-status">
          <span class="cw-menu-status-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px;">${curApp.key}: ${curApp.title}</span>
          <span style="display:inline-flex;align-items:center;gap:2px;font-size:8.5px;font-weight:900;">
            <span>[${startRow + 1}/2]</span>
            <button type="button" class="cw-menu-page-btn" data-cw-page-act="up" title="Previous Page" ${startRow === 0 ? 'disabled style="opacity:0.25;cursor:default;"' : ''}>▲</button>
            <button type="button" class="cw-menu-page-btn" data-cw-page-act="down" title="Next Page" ${startRow === 1 ? 'disabled style="opacity:0.25;cursor:default;"' : ''}>▼</button>
          </span>
        </div>
      </div>
    `;

    bodyEl.querySelectorAll('[data-cw-menu-idx]').forEach((tile) => {
      tile.addEventListener('click', () => {
        const idx = Number(tile.getAttribute('data-cw-menu-idx'));
        this.menuCursorIdx = idx;
        const app = CLASSWIZ_MENU_APPS[idx];
        if (app) {
          this.activeAppId = app.id;
          this.menuOpen = false;
          this.renderOSDisplay();
          if (this.onToast) this.onToast(`ClassWiz Mode: ${app.title}`);
        }
      });
    });

    bodyEl.querySelector('[data-cw-page-act="up"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.menuCursorIdx = Math.max(0, this.menuCursorIdx - 4);
      this.renderOSDisplay();
    });

    bodyEl.querySelector('[data-cw-page-act="down"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.menuCursorIdx = Math.min(CLASSWIZ_MENU_APPS.length - 1, this.menuCursorIdx + 4);
      this.renderOSDisplay();
    });

    bodyEl.onwheel = (e) => {
      e.preventDefault();
      if (e.deltaY > 0) {
        if (this.menuCursorIdx < 8) {
          this.menuCursorIdx = Math.min(CLASSWIZ_MENU_APPS.length - 1, this.menuCursorIdx + 4);
          this.renderOSDisplay();
        }
      } else if (e.deltaY < 0) {
        if (this.menuCursorIdx >= 4) {
          this.menuCursorIdx = Math.max(0, this.menuCursorIdx - 4);
          this.renderOSDisplay();
        }
      }
    };
  }

  toggleClassWizSetupItem(idx) {
    const keys = ['inputOutput', 'angle', 'display', 'fracResult', 'complexMode'];
    const key = keys[idx];
    if (!key) return;
    this.setupCursorIdx = idx;
    if (key === 'inputOutput') {
      this.setupSettings.inputOutput = (this.setupSettings.inputOutput || 'Math') === 'Math' ? 'Line' : 'Math';
    } else if (key === 'angle') {
      const order = ['Deg', 'Rad', 'Gra'];
      const next = order[(order.indexOf(this.angleUnit) + 1) % order.length];
      this.angleUnit = next;
      this.setupSettings.angle = next;
    } else if (key === 'display') {
      const order = ['Norm1', 'Fix2', 'Sci3', 'Eng'];
      const cur = order.indexOf(this.setupSettings.display || 'Norm1');
      this.setupSettings.display = order[(cur + 1) % order.length];
    } else if (key === 'fracResult') {
      const next = (this.setupSettings.fracResult || 'd/c') === 'd/c' ? 'ab/c' : 'd/c';
      this.setupSettings.fracResult = next;
      this.fracDisplayMode = next;
    } else if (key === 'complexMode') {
      this.setupSettings.complexMode = (this.setupSettings.complexMode || 'Real') === 'Real' ? 'a+bi' : 'Real';
    }
    this.renderOSDisplay();
  }

  renderClassWizSetup(bodyEl) {
    this.setupCursorIdx = Math.max(0, Math.min(4, this.setupCursorIdx || 0));
    const items = [
      { key: 'inputOutput', label: '1: Input/Output', val: this.setupSettings.inputOutput || 'Math' },
      { key: 'angle', label: '2: Angle Unit', val: this.angleUnit },
      { key: 'display', label: '3: Number Format', val: this.setupSettings.display || 'Norm1' },
      { key: 'fracResult', label: '4: Fraction Result', val: this.setupSettings.fracResult || 'd/c' },
      { key: 'complexMode', label: '5: Complex', val: this.setupSettings.complexMode || 'Real' }
    ];

    const rowsHtml = items.map((item, idx) => `
      <div class="cw-setup-row ${idx === this.setupCursorIdx ? 'selected' : ''}" data-cw-setup-idx="${idx}" style="display:flex;justify-content:space-between;align-items:center;">
        <span>${item.label}</span>
        <span style="font-size:9px;opacity:0.9;">${item.val}</span>
      </div>
    `).join('');

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;font-size:9.5px;font-weight:800;gap:3px;">
        <div style="border-bottom:1px solid #121812;padding-bottom:1px;display:flex;justify-content:space-between;font-weight:900;">
          <span>SET UP</span><span>[1-5]</span>
        </div>
        <div style="flex:1;display:flex;flex-direction:column;gap:1.5px;">
          ${rowsHtml}
        </div>
        <div style="font-size:8px;opacity:0.75;text-align:center;">Press 1-5 or click to toggle | AC: Exit</div>
      </div>
    `;

    bodyEl.querySelectorAll('[data-cw-setup-idx]').forEach((row) => {
      row.addEventListener('click', () => {
        this.toggleClassWizSetupItem(Number(row.getAttribute('data-cw-setup-idx')));
      });
    });
  }

  renderClassWizQr(bodyEl) {
    const exprText = this.currentInput || (this.historyEntries.length > 0 ? this.historyEntries[this.historyEntries.length - 1].expr : '0');
    const qrSvg = `
      <svg width="68" height="68" viewBox="0 0 25 25" fill="#121812" style="shape-rendering:crispEdges;display:block;margin:0 auto;">
        <rect x="1" y="1" width="7" height="7"/>
        <rect x="2" y="2" width="5" height="5" fill="#d4ded4"/>
        <rect x="3" y="3" width="3" height="3" fill="#121812"/>
        <rect x="17" y="1" width="7" height="7"/>
        <rect x="18" y="2" width="5" height="5" fill="#d4ded4"/>
        <rect x="19" y="3" width="3" height="3" fill="#121812"/>
        <rect x="1" y="17" width="7" height="7"/>
        <rect x="2" y="18" width="5" height="5" fill="#d4ded4"/>
        <rect x="3" y="19" width="3" height="3" fill="#121812"/>
        <rect x="9" y="4" width="1" height="1"/><rect x="11" y="4" width="1" height="1"/><rect x="13" y="4" width="1" height="1"/><rect x="15" y="4" width="1" height="1"/>
        <rect x="4" y="9" width="1" height="1"/><rect x="4" y="11" width="1" height="1"/><rect x="4" y="13" width="1" height="1"/><rect x="4" y="15" width="1" height="1"/>
        <rect x="9" y="1" width="1" height="1"/><rect x="12" y="2" width="1" height="1"/><rect x="10" y="6" width="1" height="1"/>
        <rect x="9" y="9" width="2" height="2"/><rect x="13" y="9" width="1" height="1"/><rect x="15" y="11" width="2" height="1"/>
        <rect x="10" y="13" width="1" height="2"/><rect x="14" y="14" width="2" height="2"/>
        <rect x="9" y="17" width="1" height="1"/><rect x="11" y="18" width="1" height="2"/><rect x="13" y="20" width="1" height="1"/>
        <rect x="18" y="9" width="2" height="1"/><rect x="21" y="11" width="1" height="2"/><rect x="19" y="14" width="2" height="1"/>
        <rect x="17" y="17" width="2" height="2"/><rect x="20" y="19" width="1" height="1"/><rect x="22" y="22" width="2" height="2"/>
      </svg>
    `;

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:space-between;height:100%;padding:2px 0;font-size:9px;font-weight:900;">
        <div style="display:flex;justify-content:space-between;width:100%;border-bottom:1px solid #121812;padding-bottom:1px;">
          <span>ClassWiz QR Code</span>
          <span>AC: Exit</span>
        </div>
        <div style="margin:2px 0;">${qrSvg}</div>
        <div style="font-size:8px;font-family:monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">
          ${exprText}
        </div>
      </div>
    `;
  }

  renderClassWizRecall(bodyEl) {
    const list = [
      { k: 'A', v: this.vars.A },
      { k: 'B', v: this.vars.B },
      { k: 'C', v: this.vars.C },
      { k: 'D', v: this.vars.D },
      { k: 'E', v: this.vars.E },
      { k: 'F', v: this.vars.F },
      { k: 'x', v: this.vars.X },
      { k: 'y', v: this.vars.Y },
      { k: 'M', v: this.vars.M || this.independentMemoryM },
      { k: 'Ans', v: this.ansValue }
    ];

    const gridHtml = list.map((item) => `
      <div style="display:flex;justify-content:space-between;padding:1px 3px;border-bottom:1px dotted rgba(20,28,20,0.3);">
        <span style="font-weight:900;">${item.k}=</span>
        <span>${formatClassWizNumeric(item.v)}</span>
      </div>
    `).join('');

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;font-size:8.5px;font-weight:700;">
        <div style="font-weight:900;border-bottom:1px solid #121812;display:flex;justify-content:space-between;padding-bottom:1px;margin-bottom:2px;">
          <span>RECALL VARIABLES</span>
          <span>AC: Exit</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;flex:1;overflow:hidden;">
          ${gridHtml}
        </div>
      </div>
    `;
  }

  renderClassWizReset(bodyEl) {
    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;justify-content:space-between;height:100%;font-size:10px;font-weight:900;padding:2px 4px;">
        <div style="border-bottom:1px solid #121812;padding-bottom:1px;">Reset?</div>
        <div style="display:flex;flex-direction:column;gap:3px;padding:2px 0;">
          <div class="cw-setup-row" data-cw-reset="1">1: Setup Data</div>
          <div class="cw-setup-row" data-cw-reset="2">2: Memory</div>
          <div class="cw-setup-row" data-cw-reset="3">3: Initialize All</div>
        </div>
        <div style="font-size:8px;opacity:0.75;text-align:right;">[AC] : Cancel</div>
      </div>
    `;

    bodyEl.querySelectorAll('[data-cw-reset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opt = btn.getAttribute('data-cw-reset');
        this.handleClassWizReset(opt);
      });
    });
  }

  handleClassWizReset(opt) {
    if (opt === '1' || opt === '3') {
      this.angleUnit = 'Deg';
      this.fracDisplayMode = 'd/c';
      this.setupSettings = {
        inputOutput: 'Math',
        mode: 'Comp',
        fracResult: 'd/c',
        angle: 'Deg',
        display: 'Norm1'
      };
    }
    if (opt === '2' || opt === '3') {
      this.vars = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0, Z: 0, M: 0 };
      this.independentMemoryM = 0;
      this.ansValue = 0;
      this.lastNumericResult = 0;
    }
    this.resetOpen = false;
    this.renderOSDisplay();
    if (this.onToast) this.onToast(opt === '3' ? 'ClassWiz Initialized All' : (opt === '1' ? 'Setup Data Reset' : 'Memory Reset'));
  }

  formatConstantSymbolHtml(sym) {
    if (!sym) return '';
    if (sym === 'e_const') return 'e';
    if (sym === 'F_const') return 'F';
    return String(sym)
      .replace(/([a-zA-Z\u0370-\u03FF\u2100-\u214F]+)_([0-9a-zA-Z\u0370-\u03FF\u221E-]+)/g, '$1<sub>$2</sub>');
  }

  renderClassWizConst(bodyEl) {
    if (this.cwConstState.category === null) {
      // 1. Category Selection View
      const cats = CASIO_CONSTANTS_CATEGORIES;
      const rowsHtml = cats.map((cat, idx) => `
        <div class="cw-opt-item ${idx === this.cwConstState.cursorIdx ? 'selected' : ''}" data-cw-const-cat="${cat.id}">
          <span class="cw-opt-key">${cat.id}:</span>
          <span>${cat.name}</span>
        </div>
      `).join('');

      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">Scientific Constants</span>
            <span class="cw-mode-tag">CONST</span>
          </div>
          <div class="cw-opt-list" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:2px;padding:2px 0;">
            ${rowsHtml}
          </div>
          <div style="font-size:8px;opacity:0.8;display:flex;justify-content:space-between;padding-top:2px;border-top:1px dotted rgba(20,28,20,0.35);">
            <span>[1-6] Select Category</span>
            <span class="cw-const-exit-btn" style="cursor:pointer;font-weight:900;">[AC] : Cancel</span>
          </div>
        </div>
      `;

      bodyEl.querySelectorAll('[data-cw-const-cat]').forEach((el) => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const catId = Number(el.getAttribute('data-cw-const-cat'));
          this.cwConstState.category = catId;
          this.cwConstState.cursorIdx = 0;
          this.renderOSDisplay();
        });
      });

      bodyEl.querySelector('.cw-const-exit-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cwConstState.open = false;
        this.renderOSDisplay();
      });

      const selectedEl = bodyEl.querySelector('.cw-opt-item.selected');
      if (selectedEl) selectedEl.scrollIntoView({ block: 'nearest' });
    } else {
      // 2. Constants List View for Selected Category
      const catObj = CASIO_CONSTANTS_CATEGORIES.find((c) => c.id === this.cwConstState.category);
      const catConstants = CASIO_CONSTANTS.filter((c) => c.cat === this.cwConstState.category);

      const rowsHtml = catConstants.map((c, idx) => {
        const isSelected = idx === this.cwConstState.cursorIdx;
        const symHtml = this.formatConstantSymbolHtml(c.sym);
        return `
          <div class="cw-opt-item ${isSelected ? 'selected' : ''}" data-cw-const-sym="${c.sym}" style="display:flex;justify-content:space-between;align-items:center;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="cw-opt-key">${idx + 1}:</span>
              <span style="font-weight:900;min-width:32px;">${symHtml}</span>
              <span style="font-size:11px;opacity:0.85;">${c.name}</span>
            </div>
            <span style="font-size:9.5px;opacity:0.75;font-family:monospace;">${c.valStr}</span>
          </div>
        `;
      }).join('');

      bodyEl.innerHTML = `
        <div class="cw-mode-view">
          <div class="cw-mode-header">
            <span class="cw-mode-title">${catObj ? catObj.name : 'CONST'}</span>
            <span class="cw-mode-tag">▲▼ ${this.cwConstState.cursorIdx + 1}/${catConstants.length}</span>
          </div>
          <div class="cw-opt-list" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:2px;padding:2px 0;">
            ${rowsHtml}
          </div>
          <div style="font-size:8px;opacity:0.8;display:flex;justify-content:space-between;padding-top:2px;border-top:1px dotted rgba(20,28,20,0.35);">
            <span>[1-${Math.min(9, catConstants.length)}] / [EXE] Insert</span>
            <span class="cw-const-back-btn" style="cursor:pointer;font-weight:900;">[AC] : Back</span>
          </div>
        </div>
      `;

      bodyEl.querySelectorAll('[data-cw-const-sym]').forEach((el) => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const sym = el.getAttribute('data-cw-const-sym');
          this.insertConstant(sym);
        });
      });

      bodyEl.querySelector('.cw-const-back-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cwConstState.category = null;
        this.cwConstState.cursorIdx = 0;
        this.renderOSDisplay();
      });

      const selectedEl = bodyEl.querySelector('.cw-opt-item.selected');
      if (selectedEl) selectedEl.scrollIntoView({ block: 'nearest' });
    }
  }

  /**
   * Renders the active Casio fx-CG50 OS Screen inside `#cg-os-viewport` or ClassWiz LCD inside `#cw-lcd-body`
   */
  renderOSDisplay() {
    if (this.calcMode === 'simple') {
      this.renderSimpleDisplay();
      return;
    }

    if (this.activeModel === 'fx-991ex') {
      this.renderClassWizDisplay();
      return;
    }

    const vp = this.osViewportEl;
    if (!vp) return;

    this.syncStatusIndicators();

    if (this.setupOpen) {
      this.renderSetupScreen();
      return;
    }

    if (this.catalogOpen) {
      this.renderCatalogScreen();
      return;
    }

    // 1. Mode 1: Run-Matrix (Console + Interactive F3: MAT/VCT List & Cell Editor!)
    if (this.activeAppId === 'runmat') {
      if (this.runMatView === 'mat-list') {
        const isMat = this.matVctMode === 'mat';
        const storeObj = isMat ? this.matrices : this.vectors;
        const prefix = isMat ? 'Mat' : 'Vct';
        const rowsHtml = ['A', 'B', 'C', 'D', 'E', 'F']
          .map((k) => {
            const m = storeObj[k];
            const dimStr =
              m && m.length > 0 ? `${m.length}×${m[0].length}` : 'None';
            const sel = k === this.selectedMatKey;
            return `
              <div data-pick-mat="${k}" style="display:flex;justify-content:space-between;align-items:center;padding:1px 6px;cursor:pointer;font-weight:800;font-size:11.5px;${sel ? 'background:#0f172a;color:#ffffff;' : ''}">
                <span>${prefix} ${k}</span>
                <span>: ${dimStr}</span>
              </div>
            `;
          })
          .join('');

        const curM = storeObj[this.selectedMatKey] || [];
        const curR = curM.length || (isMat ? 2 : 1);
        const curC = curM[0]?.length || 2;

        vp.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1e293b;padding-bottom:2px;margin-bottom:2px;font-size:10.5px;font-weight:900;">
            <span>${isMat ? 'Matrix' : 'Vector'} Editor</span>
            <span style="display:inline-flex;align-items:center;gap:2px;">
              Dim ${prefix} ${this.selectedMatKey}:
              <input type="number" min="1" max="6" id="cg-dim-r" value="${curR}" ${!isMat ? 'disabled' : ''} style="width:24px;font-weight:900;text-align:center;" />×
              <input type="number" min="1" max="6" id="cg-dim-c" value="${curC}" style="width:24px;font-weight:900;text-align:center;" />
              <button type="button" id="cg-dim-apply" class="cw-mode-btn" style="padding:1px 5px;">EXE</button>
            </span>
          </div>
          <div style="flex:1;overflow-y:auto;">${rowsHtml}</div>
        `;

        vp.querySelectorAll('[data-pick-mat]').forEach((rowEl) => {
          rowEl.addEventListener('click', () => {
            const k = rowEl.getAttribute('data-pick-mat');
            if (this.selectedMatKey === k) {
              this.handleSoftKeyPress(3);
            } else {
              this.selectedMatKey = k;
              this.renderOSDisplay();
            }
          });
        });

        vp.querySelector('#cg-dim-apply')?.addEventListener('click', () => {
          const r = isMat
            ? Math.max(1, Math.min(6, parseInt(vp.querySelector('#cg-dim-r').value, 10) || 2))
            : 1;
          const c = Math.max(1, Math.min(6, parseInt(vp.querySelector('#cg-dim-c').value, 10) || 2));
          const old = storeObj[this.selectedMatKey] || [];
          storeObj[this.selectedMatKey] = Array.from({ length: r }, (_, ri) =>
            Array.from({ length: c }, (__, ci) => old[ri]?.[ci] ?? (ri === ci ? 1 : 0))
          );
          this.runMatView = 'mat-edit';
          this.renderOSDisplay();
        });

        this.setSoftKeys([
          { label: 'DEL' },
          { label: 'DEL-A' },
          { label: 'DIM' },
          { label: 'EDIT' },
          null,
          { label: 'M⇔V' }
        ]);
        return;
      }

      if (this.runMatView === 'mat-edit') {
        const isMat = this.matVctMode === 'mat';
        const storeObj = isMat ? this.matrices : this.vectors;
        const M = storeObj[this.selectedMatKey] || [[1, 0], [0, 1]];
        const colsHeader = M[0]
          .map((_, cIdx) => `<th>${cIdx + 1}</th>`)
          .join('');
        const bodyRows = M.map(
          (row, rIdx) => `
          <tr>
            <th style="width:20px;">${rIdx + 1}</th>
            ${row
              .map(
                (val, cIdx) => `
              <td>
                <input type="number" step="any" data-mat-cell="${rIdx}:${cIdx}" value="${val}" style="width:100%;border:none;background:transparent;text-align:right;font-weight:900;font-family:inherit;font-size:11px;" />
              </td>
            `
              )
              .join('')}
          </tr>
        `
        ).join('');

        vp.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10.5px;margin-bottom:2px;">
            <span>${isMat ? 'Mat' : 'Vct'} ${this.selectedMatKey} (${M.length}×${M[0].length})</span>
            <span style="color:#1d4ed8;">[EXIT] to Return</span>
          </div>
          <div style="flex:1;overflow:auto;">
            <table class="cg-os-table">
              <thead><tr><th></th>${colsHeader}</tr></thead>
              <tbody>${bodyRows}</tbody>
            </table>
          </div>
        `;

        vp.querySelectorAll('[data-mat-cell]').forEach((inp) => {
          inp.addEventListener('focus', () => {
            const [r, c] = inp.getAttribute('data-mat-cell').split(':').map(Number);
            this.matCursorRow = r;
            this.matCursorCol = c;
          });
          inp.addEventListener('change', (e) => {
            const [r, c] = inp.getAttribute('data-mat-cell').split(':').map(Number);
            M[r][c] = parseFloat(e.target.value) || 0;
          });
        });

        this.setSoftKeys([
          { label: 'R-SWP' },
          { label: 'DEL-R' },
          { label: 'INS-R' },
          { label: 'DEL-C' },
          { label: 'INS-C' },
          { label: 'RREF' }
        ]);
        return;
      }

      const historyHtml = this.historyEntries
        .slice(-4)
        .map((item, localIdx) => {
          const globalIdx = this.historyEntries.length <= 4
            ? localIdx
            : this.historyEntries.length - 4 + localIdx;
          const exprHtml = formatCasioTextbookHTML(item.expr);
          let resHtml = '';
          if (item.errorText) {
            resHtml = `<span style="color:#b91c1c;">${item.errorText}</span>`;
          } else if (item.matrixVal) {
            resHtml = formatMatrixToCasioHTML(item.matrixVal);
          } else if (item.customHtml) {
            resHtml = item.customHtml;
          } else if (item.displayMode === 'frac') {
            const dispMode = this.setupSettings?.display || 'Norm1';
            const forceNumeric = dispMode.startsWith('Fix') || dispMode.startsWith('Sci') || dispMode === 'Eng';
            if (forceNumeric) {
              resHtml = this.formatNumericResult(item.val).replace(/-/g, '−');
            } else {
              const sym = trySymbolicSurdOrFractionHTML(
                item.expr,
                item.val,
                this.fracDisplayMode === 'ab/c'
              );
              if (sym) {
                resHtml = formatCasioSurdHTML(sym.html);
              } else {
                // Exact rational fallback (e.g. sin30=1/2 where the source is a trig expression)
                const f = typeof item.val === 'number' ? decimalToFractionInfo(item.val, 10000) : null;
                if (f && f.exact && f.den > 1) {
                  const sign = item.val < 0 ? '−' : '';
                  const absN = Math.abs(f.num);
                  if (this.fracDisplayMode === 'ab/c' && absN > f.den) {
                    const whole = Math.floor(absN / f.den);
                    const rem = absN % f.den;
                    resHtml = rem > 0
                      ? `${sign}${whole}<span class="cg-frac"><span class="cg-num">${rem}</span><span class="cg-den">${f.den}</span></span>`
                      : `${sign}${whole}`;
                  } else {
                    resHtml = `${sign}<span class="cg-frac"><span class="cg-num">${absN}</span><span class="cg-den">${f.den}</span></span>`;
                  }
                } else {
                  resHtml = this.formatNumericResult(item.val).replace(/-/g, '−');
                }
              }
            }
          } else {
            resHtml = this.formatNumericResult(item.val).replace(/-/g, '−');
          }
          return `
            <div class="cg-hist-entry">
              <div class="cg-hist-expr">${exprHtml}</div>
              <div class="cg-hist-res" data-hist-idx="${globalIdx}" title="Click to toggle Fraction / Decimal (F↔D)">${resHtml}</div>
            </div>
          `;
        })
        .join('');

      const liveHtml = this.renderCasioLiveInputHTML();
      const liveCursor = this.calcInputState?.cursor;
      // The live-input renderer already places the caret for every token
      // position (including the end), so only add one for a fully empty input.
      const showEndCursor = !liveCursor?.inFrac && !liveCursor?.inExp && !liveCursor?.inRad && !liveCursor?.inTpl && (!this.calcInputState?.tokens || this.calcInputState.tokens.length === 0);
      vp.innerHTML = `
        <div class="cg-runmat-lines" id="cg-runmat-scroll">
          ${historyHtml}
          <div class="cg-active-input-line">
            <span>${liveHtml}</span>${showEndCursor ? '<span class="cg-cursor-box"></span>' : ''}
          </div>
        </div>
      `;
      const scrollEl = vp.querySelector('#cg-runmat-scroll');
      if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;

      vp.querySelectorAll('[data-cg-frac-part]').forEach((el) => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const fracEl = el.closest('[data-cg-frac-id]');
          if (!fracEl) return;
          const fracId = Number(fracEl.getAttribute('data-cg-frac-id'));
          const part = el.getAttribute('data-cg-frac-part');
          if (this.calcInputState) {
            this.calcInputState.cursor = { inFrac: true, fracId, part };
            this.renderOSDisplay();
          }
        });
      });

      vp.querySelectorAll('[data-tpl-part]').forEach((el) => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!this.calcInputState?.tokens) return;
          const tplEl = el.closest('[data-tpl-id]');
          if (!tplEl) return;
          const tplId = Number(tplEl.getAttribute('data-tpl-id'));
          const tplKind = tplEl.getAttribute('data-tpl-kind');
          const tok = this.calcInputState.tokens.find((t) => t && t.id === tplId && t.type === tplKind);
          if (!tok) return;
          const part = el.getAttribute('data-tpl-part');
          this.calcInputState.cursor = {
            inFrac: false, inExp: false, inRad: false,
            inTpl: true, tplId, tplKind, tplPart: part,
            index: this.calcInputState.tokens.indexOf(tok) + 1
          };
          this.renderOSDisplay();
        });
      });

      if (this.optnMenu) {
        this.renderOptnSoftKeys();
      } else if (this.varsMenu) {
        this.renderVarsSoftKeys();
      } else if (this.runMatSubbar === 'del') {
        this.setSoftKeys([
          { label: 'DEL-LINE' },
          { label: 'DEL-ALL' },
          null,
          null,
          null,
          null
        ]);
      } else if (this.runMatSubbar === 'math') {
        this.setSoftKeys([
          { label: 'Abs' },
          { label: 'd/dx' },
          { label: 'd²/dx²' },
          { label: '∫dx' },
          { label: 'Σ(' },
          { label: 'logab' }
        ]);
      } else if (this.runMatSubbar === 'matvct-ops') {
        this.setSoftKeys([
          { label: 'Mat' },
          { label: 'Det' },
          { label: 'Trn' },
          { label: 'Rref' },
          { label: 'DotP' },
          { label: 'CrossP' }
        ]);
      } else {
        this.setSoftKeys([
          { label: 'M-OP' },
          { label: 'DEL' },
          { label: 'MAT/VCT' },
          { label: 'MATH' },
          null,
          null
        ]);
      }
      return;
    }

    // 2. Section 3 (Task 37): Full Mode 2 — Statistics (6-List × 30-Row Editor, Scatter/Hist/Box Plots, 5 Regressions, Z-Test & Distributions)
    if (this.activeAppId === 'stat') {
      if (this.statSubView === '1var' || this.statSubView === '2var') {
        const s1 = computeOneVarStats(this.statLists[1] || []);
        const s2 = computeOneVarStats(this.statLists[2] || []);
        if (!s1) {
          vp.innerHTML = `<div style="font-weight:900;color:#b91c1c;padding:12px;">No Data in List 1</div>`;
        } else if (this.statSubView === '1var') {
          vp.innerHTML = `
            <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">1-Variable (List 1) — Scroll ▼ for Quartiles</div>
            <div style="flex:1;overflow-y:auto;font-size:11px;line-height:1.35;font-weight:900;">
              <div>x̄ &nbsp;&nbsp;&nbsp;= ${Number(s1.mean.toFixed(5))}</div>
              <div>∑x &nbsp;&nbsp;= ${Number(s1.sum.toFixed(5))}</div>
              <div>∑x² &nbsp;= ${Number(s1.sumSq.toFixed(5))}</div>
              <div>σx &nbsp;&nbsp;= ${Number(s1.stdPop.toFixed(5))}</div>
              <div>sx &nbsp;&nbsp;= ${Number(s1.stdSamp.toFixed(5))}</div>
              <div>n &nbsp;&nbsp;&nbsp;= ${s1.n}</div>
              <div>minX = ${s1.minX} &nbsp;•&nbsp; Q1 = ${s1.q1}</div>
              <div>Med &nbsp;= ${s1.med} &nbsp;•&nbsp; Q3 = ${s1.q3}</div>
              <div>maxX = ${s1.maxX} &nbsp;•&nbsp; Mod = ${s1.modeVal}</div>
            </div>
          `;
        } else {
          vp.innerHTML = `
            <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">2-Variable (List 1, List 2)</div>
            <div style="flex:1;overflow-y:auto;font-size:11px;line-height:1.35;font-weight:900;">
              <div>x̄ = ${Number(s1.mean.toFixed(4))} &nbsp;•&nbsp; ȳ = ${s2 ? Number(s2.mean.toFixed(4)) : 'N/A'}</div>
              <div>σx= ${Number(s1.stdPop.toFixed(4))} &nbsp;•&nbsp; σy= ${s2 ? Number(s2.stdPop.toFixed(4)) : 'N/A'}</div>
              <div>sx= ${Number(s1.stdSamp.toFixed(4))} &nbsp;•&nbsp; sy= ${s2 ? Number(s2.stdSamp.toFixed(4)) : 'N/A'}</div>
              <div>n = ${s1.n}</div>
            </div>
          `;
        }
        this.setSoftKeys([{ label: 'LIST' }, null, null, null, null, null]);
        return;
      }

      if (this.statSubView === 'reg') {
        const reg =
          this.statActiveReg ||
          computeRegressionModel(this.statLists[1], this.statLists[2], 'linear');
        this.statActiveReg = reg;
        const rowsHtml = reg
          ? reg.params
              .map(
                ([k, v]) =>
                  `<div>${k.padEnd(3, ' ')} = ${Number(Number(v).toFixed(6))}</div>`
              )
              .join('')
          : `<div>Insufficient Paired Data</div>`;
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">${reg ? reg.title : 'Regression'}</div>
          <div style="flex:1;overflow-y:auto;font-size:11.5px;line-height:1.38;font-weight:900;">
            ${rowsHtml}
            <div style="color:#1d4ed8;margin-top:2px;">${reg ? reg.formula : ''}</div>
          </div>
        `;
        this.setSoftKeys([
          { label: 'LIST' },
          null,
          null,
          null,
          null,
          { label: 'DRAW' }
        ]);
        return;
      }

      if (this.statSubView === 'plot') {
        vp.innerHTML = `
          <div style="position:relative;flex:1;display:flex;flex-direction:column;">
            <canvas id="cg-stat-canvas" width="320" height="114" style="width:100%;height:100%;background:#e6ebe8;"></canvas>
          </div>
        `;
        requestAnimationFrame(() => this.drawStatPlotCanvas());
        this.setSoftKeys([
          { label: 'LIST' },
          { label: '1-VAR' },
          { label: 'X-REG' },
          { label: 'x²-RG' },
          null,
          null
        ]);
        return;
      }

      if (this.statSubView === 'test') {
        const s1 = computeOneVarStats(this.statLists[1] || []);
        const tc = this.statTestConfig;
        const z =
          s1 && tc.sigma > 0
            ? (s1.mean - tc.mu0) / (tc.sigma / Math.sqrt(s1.n))
            : 0;
        const pVal =
          2 *
          (1 -
            integrateDefinite(
              (t) => Math.exp(-0.5 * t * t) / Math.sqrt(2 * Math.PI),
              -8,
              Math.abs(z)
            ));
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">1-Sample Z-Test (μ ≠ μ₀) — List 1</div>
          <div style="display:flex;gap:8px;font-size:10.5px;font-weight:900;margin-bottom:2px;">
            <div>μ₀: <input type="number" step="any" data-zt="mu0" value="${tc.mu0}" style="width:45px;font-weight:800;" /></div>
            <div>σ: <input type="number" step="any" data-zt="sigma" value="${tc.sigma}" style="width:45px;font-weight:800;" /></div>
          </div>
          <div style="font-size:11px;font-weight:900;line-height:1.35;">
            <div>z = <span style="color:#1d4ed8;">${Number(z.toFixed(5))}</span> &nbsp;•&nbsp; p = <span style="color:#dc2626;">${Number(pVal.toFixed(5))}</span></div>
            <div>x̄ = ${s1 ? Number(s1.mean.toFixed(4)) : 0} &nbsp;•&nbsp; n = ${s1 ? s1.n : 0}</div>
          </div>
        `;
        vp.querySelectorAll('[data-zt]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            this.statTestConfig[inp.getAttribute('data-zt')] =
              parseFloat(e.target.value) || 1;
            this.renderOSDisplay();
          });
        });
        this.setSoftKeys([{ label: 'LIST' }, null, null, null, null, null]);
        return;
      }

      if (this.statSubView === 'dist') {
        const dc = this.statDistConfig;
        const z = (dc.x - dc.mu) / (dc.sigma || 1);
        const normPd =
          Math.exp(-0.5 * z * z) / ((dc.sigma || 1) * Math.sqrt(2 * Math.PI));
        const normCd = integrateDefinite(
          (t) => Math.exp(-0.5 * t * t) / Math.sqrt(2 * Math.PI),
          -8,
          z
        );
        const k = Math.max(0, Math.round(dc.x));
        const binomPd =
          nCr(dc.n, k) * Math.pow(dc.p, k) * Math.pow(1 - dc.p, Math.max(0, dc.n - k));
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">Distributions (Normal &amp; Binomial)</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:2px;font-size:10px;font-weight:900;">
            <div>x:<input type="number" step="any" data-ds="x" value="${dc.x}" style="width:38px;font-weight:800;" /></div>
            <div>μ:<input type="number" step="any" data-ds="mu" value="${dc.mu}" style="width:36px;font-weight:800;" /></div>
            <div>σ:<input type="number" step="any" data-ds="sigma" value="${dc.sigma}" style="width:36px;font-weight:800;" /></div>
          </div>
          <div style="font-size:10.5px;font-weight:900;line-height:1.35;margin-top:3px;">
            <div>NormPD(x) = <span style="color:#1d4ed8;">${normPd.toFixed(6)}</span></div>
            <div>NormCD(-∞,x) = <span style="color:#15803d;">${normCd.toFixed(6)}</span></div>
            <div>BinomPD(k=${k},n=${dc.n},p=${dc.p}) = <span style="color:#9333ea;">${Number.isFinite(binomPd) ? binomPd.toFixed(5) : 'N/A'}</span></div>
          </div>
        `;
        vp.querySelectorAll('[data-ds]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            this.statDistConfig[inp.getAttribute('data-ds')] =
              parseFloat(e.target.value) || 0;
            this.renderOSDisplay();
          });
        });
        this.setSoftKeys([{ label: 'LIST' }, null, null, null, null, null]);
        return;
      }

      // Main 6-List × 30-Row Scrollable Data Editor
      const c0 = this.statWindowColStart;
      const visCols = [c0, c0 + 1, c0 + 2];
      const thHtml = visCols.map((c) => `<th>List ${c}</th>`).join('');
      const rowsHtml = Array.from({ length: 30 }, (_, r) => {
        const tds = visCols
          .map((c) => {
            const val = this.statLists[c]?.[r];
            const disp = val !== undefined && Number.isFinite(val) ? val : '';
            return `<td><input type="number" step="any" data-st-cell="${c}:${r}" value="${disp}" style="width:100%;border:none;background:transparent;text-align:right;font-weight:900;font-family:inherit;font-size:10.5px;" /></td>`;
          })
          .join('');
        return `<tr><th style="width:22px;">${r + 1}</th>${tds}</tr>`;
      }).join('');

      vp.innerHTML = `
        <div style="flex:1;overflow-y:auto;">
          <table class="cg-os-table">
            <thead style="position:sticky;top:0;z-index:2;"><tr><th></th>${thHtml}</tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;

      vp.querySelectorAll('[data-st-cell]').forEach((inp) => {
        inp.addEventListener('focus', () => {
          const [c, r] = inp.getAttribute('data-st-cell').split(':').map(Number);
          this.statCursorList = c;
          this.statCursorRow = r;
        });
        inp.addEventListener('change', (e) => {
          const [c, r] = inp.getAttribute('data-st-cell').split(':').map(Number);
          const raw = e.target.value.trim();
          if (raw === '') {
            this.statLists[c].splice(r, 1);
            this.renderOSDisplay();
          } else {
            this.statLists[c][r] = parseFloat(raw) || 0;
          }
        });
      });

      if (this.statBarMode === 'grph') {
        this.setSoftKeys([
          { label: 'SCAT' },
          { label: 'HIST' },
          { label: 'M-BOX' },
          null,
          null,
          { label: 'BACK' }
        ]);
      } else if (this.statBarMode === 'calc') {
        this.setSoftKeys([
          { label: '1-VAR' },
          { label: '2-VAR' },
          { label: 'REG' },
          null,
          null,
          { label: 'BACK' }
        ]);
      } else if (this.statBarMode === 'reg') {
        this.setSoftKeys([
          { label: 'X' },
          { label: 'x²' },
          { label: 'Ln' },
          { label: 'e^x' },
          { label: 'Pwr' },
          { label: 'BACK' }
        ]);
      } else {
        this.setSoftKeys([
          { label: 'GRPH' },
          { label: 'CALC' },
          { label: 'TEST' },
          { label: 'DIST' },
          { label: 'SRT-A' },
          { label: c0 === 1 ? 'L4–6' : 'L1–3' }
        ]);
      }
      return;
    }

    // 3A. Section 2 (Task 36): Mode 5 — Full Graph App (Y1..Y4, V-Window, Trace, Zoom & G-Solv)
    if (this.activeAppId === 'graph') {
      if (this.dynaState.timerId) {
        clearInterval(this.dynaState.timerId);
        this.dynaState.timerId = null;
      }

      if (this.graphSubView === 'funcs') {
        const rowsHtml = ['Y1', 'Y2', 'Y3', 'Y4']
          .map((k) => {
            const col = this.graphColors[k];
            const en = this.graphEnabled[k];
            const isCur = this.graphCursorSlot === k;
            return `
              <div data-gr-slot="${k}" style="display:flex;align-items:center;gap:4px;padding:1px 3px;${isCur ? 'background:rgba(15,23,42,0.1);' : ''}">
                <span style="color:${col};font-weight:900;min-width:28px;">${k}${en ? '=' : ' '}</span>
                <input type="text" data-gr-fn="${k}" value="${this.graphFuncs[k] || ''}" placeholder="Type expression in X..." style="flex:1;background:#fff;border:1px solid #334155;font-family:inherit;font-size:11px;font-weight:900;padding:1px 4px;" />
              </div>
            `;
          })
          .join('');

        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">Graph Func : Y=</div>
          <div style="flex:1;display:flex;flex-direction:column;gap:2px;overflow-y:auto;">${rowsHtml}</div>
        `;
        vp.querySelectorAll('[data-gr-fn]').forEach((inp) => {
          inp.addEventListener('focus', () => {
            this.graphCursorSlot = inp.getAttribute('data-gr-fn');
          });
          inp.addEventListener('input', (e) => {
            const k = inp.getAttribute('data-gr-fn');
            this.graphFuncs[k] = e.target.value;
            this.graphEnabled[k] = true;
          });
        });

        this.setSoftKeys([
          { label: 'SEL' },
          { label: 'DEL' },
          { label: 'V-WIN' },
          null,
          null,
          { label: 'DRAW' }
        ]);
        return;
      }

      if (this.graphSubView === 'vwin') {
        const w = this.vWin;
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:3px;">View Window</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:3px;font-size:10.5px;font-weight:900;">
            <div>Xmin: <input type="number" step="any" data-vw="xMin" value="${Number(w.xMin.toFixed(3))}" style="width:52px;font-weight:800;" /></div>
            <div>Xmax: <input type="number" step="any" data-vw="xMax" value="${Number(w.xMax.toFixed(3))}" style="width:52px;font-weight:800;" /></div>
            <div>Ymin: <input type="number" step="any" data-vw="yMin" value="${Number(w.yMin.toFixed(3))}" style="width:52px;font-weight:800;" /></div>
            <div>Ymax: <input type="number" step="any" data-vw="yMax" value="${Number(w.yMax.toFixed(3))}" style="width:52px;font-weight:800;" /></div>
          </div>
          <div style="font-size:9.5px;color:#334155;font-weight:800;margin-top:4px;">F1:INIT &nbsp; F2:TRIG &nbsp; F3:STD &nbsp; F6:DRAW</div>
        `;
        vp.querySelectorAll('[data-vw]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            this.vWin[inp.getAttribute('data-vw')] = parseFloat(e.target.value) || 0;
          });
        });
        this.setSoftKeys([
          { label: 'INIT' },
          { label: 'TRIG' },
          { label: 'STD' },
          null,
          null,
          { label: 'DRAW' }
        ]);
        return;
      }

      if (this.graphSubView === 'int-bounds') {
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:4px;">G-Solv : ∫dx Bounds (Y1)</div>
          <div style="display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:900;">
            <div>Lower Limit a = <input type="number" step="any" id="cg-int-lo" value="${this.gSolvState.intLower}" style="width:65px;font-weight:800;" /></div>
            <div>Upper Limit b = <input type="number" step="any" id="cg-int-hi" value="${this.gSolvState.intUpper}" style="width:65px;font-weight:800;" /></div>
          </div>
          <div style="font-size:9.5px;color:#1d4ed8;font-weight:800;margin-top:4px;">Press [F6] CALC or [EXE] to shade &amp; integrate</div>
        `;
        vp.querySelector('#cg-int-lo')?.addEventListener('input', (e) => {
          this.gSolvState.intLower = parseFloat(e.target.value) || 0;
        });
        vp.querySelector('#cg-int-hi')?.addEventListener('input', (e) => {
          this.gSolvState.intUpper = parseFloat(e.target.value) || 0;
        });
        this.setSoftKeys([
          { label: 'BACK' },
          null,
          null,
          null,
          null,
          { label: 'CALC' }
        ]);
        return;
      }

      // Main Graph Canvas Plot View
      vp.innerHTML = `
        <div style="position:relative;flex:1;display:flex;flex-direction:column;">
          <canvas id="cg-graph-canvas" width="320" height="114" style="width:100%;height:100%;background:#e6ebe8;"></canvas>
          <div id="cg-graph-readout" style="position:absolute;left:2px;right:4px;bottom:1px;background:rgba(230,235,232,0.9);font-size:9.5px;font-weight:900;color:#0f172a;display:flex;justify-content:space-between;padding:0 3px;"></div>
        </div>
      `;
      requestAnimationFrame(() => this.drawCasioGraphCanvas());

      if (this.graphBarMode === 'zoom') {
        this.setSoftKeys([
          { label: 'IN' },
          { label: 'OUT' },
          { label: 'AUTO' },
          { label: 'STD' },
          { label: 'INIT' },
          null
        ]);
      } else if (this.graphBarMode === 'gsolv') {
        this.setSoftKeys([
          { label: 'ROOT' },
          { label: 'MAX' },
          { label: 'MIN' },
          { label: 'Y-ICPT' },
          { label: 'ISCT' },
          { label: '∫dx' }
        ]);
      } else {
        this.setSoftKeys([
          { label: 'TRACE' },
          { label: 'ZOOM' },
          { label: 'V-WIN' },
          { label: 'Y=' },
          { label: 'G-SLV' },
          { label: 'G↔T' }
        ]);
      }
      return;
    }

    // 3B. Section 2 (Task 36): Mode 6 — Dyna Graph (Animated Parameter Sweeper!)
    if (this.activeAppId === 'dyna') {
      const ds = this.dynaState;
      if (ds.subView === 'func') {
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:4px;">Dynamic Func : Y=f(X, A)</div>
          <div style="display:flex;align-items:center;gap:4px;font-size:11.5px;font-weight:900;">
            <span style="color:#1d4ed8;">Y1=</span>
            <input type="text" id="cg-dyna-expr" value="${ds.expr}" style="flex:1;background:#fff;border:1px solid #334155;font-weight:900;font-family:inherit;padding:2px 4px;" />
          </div>
          <div style="font-size:9.5px;color:#334155;font-weight:800;margin-top:6px;">Use variable A as the dynamic parameter (e.g. A*sin(X) or sin(A*X)). Press [F6] DYNA to animate.</div>
        `;
        vp.querySelector('#cg-dyna-expr')?.addEventListener('input', (e) => {
          ds.expr = e.target.value;
        });
      } else if (ds.subView === 'set') {
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:3px;">Dynamic Var Range (A)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;font-size:10.5px;font-weight:900;">
            <div>Start:<input type="number" step="any" data-dy-s="start" value="${ds.start}" style="width:44px;font-weight:800;" /></div>
            <div>End:<input type="number" step="any" data-dy-s="end" value="${ds.end}" style="width:44px;font-weight:800;" /></div>
            <div>Step:<input type="number" step="any" data-dy-s="step" value="${ds.step}" style="width:44px;font-weight:800;" /></div>
          </div>
        `;
        vp.querySelectorAll('[data-dy-s]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            ds[inp.getAttribute('data-dy-s')] = parseFloat(e.target.value) || 0.5;
          });
        });
      } else {
        vp.innerHTML = `
          <div style="position:relative;flex:1;display:flex;flex-direction:column;">
            <canvas id="cg-dyna-canvas" width="320" height="114" style="width:100%;height:100%;background:#e6ebe8;"></canvas>
            <div id="cg-dyna-readout" style="position:absolute;left:4px;bottom:2px;background:rgba(230,235,232,0.92);font-size:10px;font-weight:900;color:#1d4ed8;padding:0 4px;">A = ${ds.currentA.toFixed(2)}</div>
          </div>
        `;
        requestAnimationFrame(() => this.startOrUpdateDynaGraphCanvas());
      }

      this.setSoftKeys([
        { label: ds.playing ? 'STOP' : 'PLAY' },
        { label: 'SPEED' },
        { label: 'SET' },
        { label: 'FUNC' },
        { label: 'B-IN' },
        { label: 'DYNA' }
      ]);
      return;
    }

    // 3C. Section 2 (Task 36): Mode 9 — Conic Graphs (Templates + Parameters + G-Solv Focus/Vertex/Directrix/Asymptotes!)
    if (this.activeAppId === 'conic') {
      const cc = this.conicConfig;
      const tpl = this.conicTemplates[cc.templateIdx] || this.conicTemplates[0];

      if (cc.subView === 'select') {
        const listHtml = this.conicTemplates
          .map((t, idx) => {
            const sel = idx === cc.templateIdx;
            return `
              <div data-conic-idx="${idx}" style="padding:1.5px 5px;cursor:pointer;font-size:10.5px;font-weight:900;display:flex;justify-content:space-between;${sel ? 'background:#0f172a;color:#ffffff;' : ''}">
                <span>F${idx + 1}: ${t.formula}</span>
              </div>
            `;
          })
          .join('');

        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">Conic Sections — Select Form</div>
          <div style="flex:1;overflow-y:auto;">${listHtml}</div>
        `;
        vp.querySelectorAll('[data-conic-idx]').forEach((el) => {
          el.addEventListener('click', () => {
            cc.templateIdx = Number(el.getAttribute('data-conic-idx'));
            cc.subView = 'params';
            this.renderOSDisplay();
          });
        });

        this.setSoftKeys([
          { label: 'PAR-X' },
          { label: 'PAR-Y' },
          { label: 'CIRC' },
          { label: 'ELPS' },
          { label: 'HYPR' },
          { label: 'EXE' }
        ]);
        return;
      }

      if (cc.subView === 'params') {
        const fields =
          tpl.id === 'circle'
            ? ['H', 'K', 'R']
            : tpl.id.startsWith('parab')
            ? ['A', 'H', 'K']
            : ['A', 'B', 'H', 'K'];
        const inputsHtml = fields
          .map(
            (fKey) => `
            <div>${fKey} = <input type="number" step="any" data-cn-p="${fKey}" value="${cc[fKey]}" style="width:48px;font-weight:900;" /></div>
          `
          )
          .join('');

        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:3px;">${tpl.formula} (${tpl.desc})</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:11px;font-weight:900;">${inputsHtml}</div>
          <div style="font-size:9.5px;color:#1d4ed8;font-weight:800;margin-top:4px;">Press [F6] DRAW or [EXE] to plot &amp; analyze Foci / Vertices</div>
        `;
        vp.querySelectorAll('[data-cn-p]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            cc[inp.getAttribute('data-cn-p')] = parseFloat(e.target.value) || 0;
          });
        });

        this.setSoftKeys([
          { label: 'TYPE' },
          null,
          null,
          null,
          null,
          { label: 'DRAW' }
        ]);
        return;
      }

      // Conic Plot + G-Solv View
      vp.innerHTML = `
        <div style="position:relative;flex:1;display:flex;flex-direction:column;">
          <canvas id="cg-conic-canvas" width="320" height="114" style="width:100%;height:100%;background:#e6ebe8;"></canvas>
          <div id="cg-conic-readout" style="position:absolute;left:2px;right:4px;bottom:1px;background:rgba(230,235,232,0.92);font-size:9.5px;font-weight:900;color:#0f172a;padding:0 3px;">
            ${cc.gSolvInfo ? cc.gSolvInfo.label : `${tpl.formula} — Press F1–F5 for G-Solv`}
          </div>
        </div>
      `;
      requestAnimationFrame(() => this.drawConicGraphCanvas());

      this.setSoftKeys([
        { label: 'FOCI' },
        { label: 'VTX' },
        { label: tpl.id.startsWith('parab') ? 'DIR' : 'CNTR' },
        { label: tpl.id === 'hyperbola' ? 'ASYM' : 'L-R/R' },
        { label: 'ECC' },
        { label: 'PARAM' }
      ]);
      return;
    }

    // 4. Section 1 (Task 35): Full Mode A — Equation Solver (Simul 2..6, Poly Deg 2..4, Numerical Solver)
    if (this.activeAppId === 'eqn') {
      if (this.eqnSubMode === 'menu') {
        vp.innerHTML = `
          <div style="font-weight:900;border-bottom:1px solid #1e293b;margin-bottom:6px;">Equation</div>
          <div style="font-size:11.5px;font-weight:900;line-height:1.65;padding-left:6px;">
            <div style="cursor:pointer;" data-eqn-pick="simul">F1: Simultaneous (2–6 Unknowns)</div>
            <div style="cursor:pointer;" data-eqn-pick="poly">F2: Polynomial (Degree 2, 3, 4)</div>
            <div style="cursor:pointer;" data-eqn-pick="solver">F3: Solver (Any f(X) = g(X))</div>
          </div>
        `;
        vp.querySelectorAll('[data-eqn-pick]').forEach((el) => {
          el.addEventListener('click', () => {
            this.eqnSubMode = el.getAttribute('data-eqn-pick');
            this.renderOSDisplay();
          });
        });
        this.setSoftKeys([
          { label: 'SIML' },
          { label: 'POLY' },
          { label: 'SOLV' },
          null,
          null,
          null
        ]);
        return;
      }

      if (this.eqnSubMode === 'simul') {
        const n = this.simulUnknowns;
        const varNames = ['X', 'Y', 'Z', 'T', 'U', 'V'];
        const colLetters = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

        if (this.simulSolved) {
          const { status, solutions } = this.simulSolved;
          let bodyHtml = '';
          if (status === 'none') {
            bodyHtml = `<div style="color:#b91c1c;font-weight:900;font-size:13px;margin-top:12px;text-align:center;">No Solution</div>`;
          } else if (status === 'infinite') {
            bodyHtml = `<div style="color:#1d4ed8;font-weight:900;font-size:13px;margin-top:12px;text-align:center;">Infinitely Many Solutions</div>`;
          } else {
            bodyHtml = solutions
              .map((val, i) => {
                const frac = decimalToFractionInfo(val, 10000);
                const fracStr =
                  frac && frac.exact && frac.den > 1 ? ` &nbsp;[${frac.num}/${frac.den}]` : '';
                return `<div style="display:flex;justify-content:space-between;border-bottom:1px dotted #94a3b8;padding:1px 4px;"><span>${varNames[i]} =</span><span>${val}${fracStr}</span></div>`;
              })
              .join('');
          }

          vp.innerHTML = `
            <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">Simultaneous (${n} Unknowns) — Solution</div>
            <div style="flex:1;overflow-y:auto;font-size:11.5px;font-weight:900;">${bodyHtml}</div>
          `;
          this.setSoftKeys([
            { label: '2' },
            { label: '3' },
            { label: '4' },
            { label: '5' },
            { label: '6' },
            { label: 'REPT' }
          ]);
          return;
        }

        const headers = colLetters
          .slice(0, n + 1)
          .map((ch) => `<th>${ch}</th>`)
          .join('');
        const rowsHtml = Array.from({ length: n }, (_, r) => {
          const cells = Array.from({ length: n + 1 }, (__, c) => {
            const val = this.simulGrid[r]?.[c] ?? 0;
            return `<td><input type="number" step="any" data-sim-rc="${r}:${c}" value="${val}" style="width:100%;border:none;background:transparent;text-align:right;font-weight:900;font-family:inherit;font-size:10.5px;" /></td>`;
          }).join('');
          return `<tr><th>${r + 1}</th>${cells}</tr>`;
        }).join('');

        vp.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10px;margin-bottom:2px;">
            <span>anX + bnY + ... = ${colLetters[n]}n</span>
            <span>Unknowns: ${n}</span>
          </div>
          <div style="flex:1;overflow:auto;">
            <table class="cg-os-table">
              <thead><tr><th></th>${headers}</tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `;
        vp.querySelectorAll('[data-sim-rc]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            const [r, c] = inp.getAttribute('data-sim-rc').split(':').map(Number);
            this.simulGrid[r][c] = parseFloat(e.target.value) || 0;
          });
        });

        this.setSoftKeys([
          { label: '2' },
          { label: '3' },
          { label: '4' },
          { label: '5' },
          { label: '6' },
          { label: 'SOLV' }
        ]);
        return;
      }

      if (this.eqnSubMode === 'poly') {
        const deg = this.polyDegree;
        const coeffs = this.polyGrid[deg];
        const labels = ['a', 'b', 'c', 'd', 'e'].slice(0, deg + 1);
        const formulaLabels = {
          2: 'aX² + bX + c = 0',
          3: 'aX³ + bX² + cX + d = 0',
          4: 'aX⁴ + bX³ + cX² + dX + e = 0'
        };

        if (this.polySolved) {
          let extraInfo = '';
          if (deg === 2 && coeffs[0] !== 0) {
            const xv = -coeffs[1] / (2 * coeffs[0]);
            const yv = coeffs[0] * xv * xv + coeffs[1] * xv + coeffs[2];
            const kind = coeffs[0] > 0 ? 'Min' : 'Max';
            extraInfo = `<div style="color:#1d4ed8;font-size:10px;margin-top:2px;">${kind} Vertex: (${Number(xv.toFixed(4))}, ${Number(yv.toFixed(4))})</div>`;
          }
          const rootsHtml = this.polySolved
            .map(
              (r, idx) =>
                `<div style="display:flex;justify-content:space-between;border-bottom:1px dotted #94a3b8;padding:1px 4px;"><span>X${idx + 1} =</span><span>${r.str}</span></div>`
            )
            .join('');

          vp.innerHTML = `
            <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">${formulaLabels[deg]}</div>
            <div style="flex:1;overflow-y:auto;font-size:11.5px;font-weight:900;">
              ${rootsHtml}
              ${extraInfo}
            </div>
          `;
          this.setSoftKeys([
            { label: 'deg2' },
            { label: 'deg3' },
            { label: 'deg4' },
            null,
            { label: 'CLR' },
            { label: 'REPT' }
          ]);
          return;
        }

        const thHtml = labels.map((l) => `<th>${l}</th>`).join('');
        const tdHtml = coeffs
          .map(
            (v, idx) =>
              `<td><input type="number" step="any" data-poly-c="${idx}" value="${v}" style="width:100%;border:none;background:transparent;text-align:right;font-weight:900;font-family:inherit;font-size:11px;" /></td>`
          )
          .join('');

        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;margin-bottom:3px;">${formulaLabels[deg]}</div>
          <table class="cg-os-table">
            <thead><tr>${thHtml}</tr></thead>
            <tbody><tr>${tdHtml}</tr></tbody>
          </table>
          <div style="font-size:9.5px;color:#334155;font-weight:800;margin-top:4px;">Press [F6] SOLV or [EXE] for all real &amp; complex roots</div>
        `;
        vp.querySelectorAll('[data-poly-c]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            this.polyGrid[deg][Number(inp.getAttribute('data-poly-c'))] =
              parseFloat(e.target.value) || 0;
          });
        });

        this.setSoftKeys([
          { label: 'deg2' },
          { label: 'deg3' },
          { label: 'deg4' },
          null,
          { label: 'CLR' },
          { label: 'SOLV' }
        ]);
        return;
      }

      if (this.eqnSubMode === 'solver') {
        const res = this.solverResult;
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:3px;">Equation Solver (Newton-Raphson)</div>
          <div style="display:flex;align-items:center;gap:4px;font-size:11px;font-weight:800;margin-bottom:3px;">
            <span>Eq:</span>
            <input type="text" id="cg-solv-eq" value="${this.solverEqStr}" style="flex:1;background:#fff;border:1px solid #334155;font-weight:900;font-family:inherit;padding:1px 4px;" />
          </div>
          <div style="display:flex;align-items:center;gap:4px;font-size:11px;font-weight:800;">
            <span>X =</span>
            <input type="number" step="any" id="cg-solv-x" value="${this.solverSeedX}" style="width:90px;background:#fff;border:1px solid #334155;font-weight:900;font-family:inherit;padding:1px 4px;" />
          </div>
          ${
            res
              ? `<div style="font-size:10.5px;font-weight:900;color:#1d4ed8;margin-top:3px;">Lft = ${res.Lft} &nbsp;•&nbsp; Rgt = ${res.Rgt}</div>`
              : `<div style="font-size:9.5px;font-weight:800;color:#475569;margin-top:3px;">Press [F6] SOLV to solve for X</div>`
          }
        `;
        vp.querySelector('#cg-solv-eq')?.addEventListener('input', (e) => {
          this.solverEqStr = e.target.value;
          this.solverResult = null;
        });
        vp.querySelector('#cg-solv-x')?.addEventListener('input', (e) => {
          this.solverSeedX = parseFloat(e.target.value) || 0;
        });

        this.setSoftKeys([
          { label: 'BACK' },
          null,
          null,
          null,
          null,
          { label: 'SOLV' }
        ]);
        return;
      }
    }

    // 5A. Section 4 (Task 38): Mode 7 — Multi-Function Table (Y1..Y3, Derivative Column Y1', SET, G-CON / G-PLT)
    if (this.activeAppId === 'table') {
      const tc = this.tableConfig;

      if (tc.subView === 'funcs') {
        const colors = { Y1: '#1d4ed8', Y2: '#dc2626', Y3: '#15803d' };
        const rowsHtml = ['Y1', 'Y2', 'Y3']
          .map((k) => {
            const en = tc.enabled[k];
            const isCur = tc.cursorSlot === k;
            return `
              <div style="display:flex;align-items:center;gap:4px;padding:1px 3px;${isCur ? 'background:rgba(15,23,42,0.1);' : ''}">
                <span style="color:${colors[k]};font-weight:900;min-width:28px;">${k}${en ? '=' : ' '}</span>
                <input type="text" data-tb-fn="${k}" value="${tc[k] || ''}" placeholder="Type expression in X..." style="flex:1;background:#fff;border:1px solid #334155;font-family:inherit;font-size:11px;font-weight:900;padding:1px 4px;" />
              </div>
            `;
          })
          .join('');

        vp.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">
            <span>Table Func : Y=</span>
            <span style="color:#1d4ed8;">Deriv: ${tc.showDeriv ? 'ON' : 'OFF'}</span>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;gap:3px;">${rowsHtml}</div>
          <div style="font-size:9.5px;color:#334155;font-weight:800;">Range: [${tc.start}, ${tc.end}] step ${tc.step} — Press [F6] TABL</div>
        `;

        vp.querySelectorAll('[data-tb-fn]').forEach((inp) => {
          inp.addEventListener('focus', () => {
            tc.cursorSlot = inp.getAttribute('data-tb-fn');
          });
          inp.addEventListener('input', (e) => {
            const k = inp.getAttribute('data-tb-fn');
            tc[k] = e.target.value;
            tc.enabled[k] = Boolean(e.target.value.trim());
          });
        });

        this.setSoftKeys([
          { label: 'SEL' },
          { label: 'DEL' },
          { label: tc.showDeriv ? 'DRV:ON' : 'DRV:OF' },
          null,
          { label: 'SET' },
          { label: 'TABL' }
        ]);
        return;
      }

      if (tc.subView === 'set') {
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:4px;">Table Setting</div>
          <div style="display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:900;">
            <div>Start : <input type="number" step="any" data-tb-s="start" value="${tc.start}" style="width:65px;font-weight:800;" /></div>
            <div>End &nbsp;&nbsp;: <input type="number" step="any" data-tb-s="end" value="${tc.end}" style="width:65px;font-weight:800;" /></div>
            <div>Step &nbsp;: <input type="number" step="any" data-tb-s="step" value="${tc.step}" style="width:65px;font-weight:800;" /></div>
          </div>
        `;
        vp.querySelectorAll('[data-tb-s]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            tc[inp.getAttribute('data-tb-s')] = parseFloat(e.target.value) || 1;
            tc.customXList = null;
          });
        });
        this.setSoftKeys([
          { label: 'FUNC' },
          null,
          null,
          null,
          null,
          { label: 'TABL' }
        ]);
        return;
      }

      if (tc.subView === 'plot') {
        vp.innerHTML = `
          <canvas id="cg-table-canvas" width="320" height="114" style="width:100%;height:100%;background:#e6ebe8;"></canvas>
        `;
        requestAnimationFrame(() => this.drawTableOrRecursionCanvas('table'));
        this.setSoftKeys([
          { label: 'FUNC' },
          null,
          null,
          null,
          { label: tc.plotConnected ? 'G-PLT' : 'G-CON' },
          { label: 'TABL' }
        ]);
        return;
      }

      // Generated Multi-Column Table View
      const xArr = tc.customXList || this.buildTableXArray();
      tc.customXList = xArr;
      const activeKeys = ['Y1', 'Y2', 'Y3'].filter((k) => tc.enabled[k] && (tc[k] || '').trim());

      const thCols = ['<th>X</th>'];
      activeKeys.forEach((k) => {
        thCols.push(`<th>${k}</th>`);
        if (tc.showDeriv && k === 'Y1') thCols.push(`<th>Y1'</th>`);
      });

      const evalFnAt = (exprStr, xVal) => {
        const savedX = this.vars.X;
        this.vars.X = xVal;
        try {
          return this.evaluateMathString(exprStr);
        } catch (_) {
          return NaN;
        } finally {
          this.vars.X = savedX;
        }
      };

      const rowsHtml = xArr
        .map((xVal, rIdx) => {
          const cells = [
            `<td><input type="number" step="any" data-tb-x="${rIdx}" value="${Number(xVal.toFixed(4))}" style="width:44px;border:none;background:transparent;text-align:right;font-weight:900;font-family:inherit;font-size:10.5px;" /></td>`
          ];
          activeKeys.forEach((k) => {
            const y = evalFnAt(tc[k], xVal);
            cells.push(`<td>${Number.isFinite(y) ? Number(y.toFixed(4)) : 'ERR'}</td>`);
            if (tc.showDeriv && k === 'Y1') {
              const dy = derivativeAt((v) => evalFnAt(tc[k], v), xVal);
              cells.push(`<td style="color:#1d4ed8;">${Number.isFinite(dy) ? Number(dy.toFixed(4)) : 'ERR'}</td>`);
            }
          });
          return `<tr><th>${rIdx + 1}</th>${cells.join('')}</tr>`;
        })
        .join('');

      vp.innerHTML = `
        <div style="flex:1;overflow:auto;">
          <table class="cg-os-table">
            <thead style="position:sticky;top:0;z-index:2;"><tr><th></th>${thCols.join('')}</tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
      vp.querySelectorAll('[data-tb-x]').forEach((inp) => {
        inp.addEventListener('change', (e) => {
          const idx = Number(inp.getAttribute('data-tb-x'));
          tc.customXList[idx] = parseFloat(e.target.value) || 0;
          this.renderOSDisplay();
        });
      });

      this.setSoftKeys([
        { label: 'FORM' },
        { label: 'SET' },
        { label: 'DERIV' },
        { label: '+ROW' },
        { label: 'G-CON' },
        { label: 'G-PLT' }
      ]);
      return;
    }

    // 5B. Section 4 (Task 38): Mode 8 — Recursion (Explicit an, 2-Term an+1, 3-Term Fibonacci an+2, Σan & Cobweb Plot)
    if (this.activeAppId === 'recur') {
      const rc = this.recurConfig;

      if (rc.subView === 'func') {
        const labelStr =
          rc.type === 'an'
            ? 'aₙ ='
            : rc.type === 'an+1'
            ? 'aₙ₊₁ ='
            : 'aₙ₊₂ =';
        const curExpr =
          rc.type === 'an'
            ? rc.exprAn
            : rc.type === 'an+1'
            ? rc.exprAn1
            : rc.exprAn2;
        const hintStr =
          rc.type === 'an'
            ? 'Use variable n (e.g. 2*n + 1 or n^2)'
            : rc.type === 'an+1'
            ? 'Use an and n (e.g. 0.5*an + 2) • F5:SET a₁'
            : 'Use an1 (for aₙ₊₁), an, and n (e.g. an1 + an for Fibonacci)';

        vp.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:3px;">
            <span>Recursion (${rc.type})</span>
            <span style="color:#1d4ed8;">Σaₙ: ${rc.showSum ? 'ON' : 'OFF'}</span>
          </div>
          <div style="display:flex;align-items:center;gap:4px;font-size:11.5px;font-weight:900;margin-bottom:3px;">
            <span style="color:#1d4ed8;">${labelStr}</span>
            <input type="text" id="cg-rec-expr" value="${curExpr}" style="flex:1;background:#fff;border:1px solid #334155;font-weight:900;font-family:inherit;padding:2px 4px;" />
          </div>
          <div style="font-size:9.5px;color:#334155;font-weight:800;">${hintStr}</div>
        `;
        vp.querySelector('#cg-rec-expr')?.addEventListener('input', (e) => {
          if (rc.type === 'an') rc.exprAn = e.target.value;
          else if (rc.type === 'an+1') rc.exprAn1 = e.target.value;
          else rc.exprAn2 = e.target.value;
        });

        this.setSoftKeys([
          { label: 'an' },
          { label: 'an+1' },
          { label: 'an+2' },
          { label: rc.showSum ? 'Σ:ON' : 'Σ:OFF' },
          { label: 'SET' },
          { label: 'TABL' }
        ]);
        return;
      }

      if (rc.subView === 'set') {
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:3px;">Table Setting (Recursion)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:11px;font-weight:900;">
            <div>Start n: <input type="number" data-rc-s="nStart" value="${rc.nStart}" style="width:45px;font-weight:800;" /></div>
            <div>End n: <input type="number" data-rc-s="nEnd" value="${rc.nEnd}" style="width:45px;font-weight:800;" /></div>
            <div>Init a₁: <input type="number" step="any" data-rc-s="a1" value="${rc.a1}" style="width:48px;font-weight:800;" /></div>
            <div>Init a₂: <input type="number" step="any" data-rc-s="a2" value="${rc.a2}" style="width:48px;font-weight:800;" /></div>
          </div>
        `;
        vp.querySelectorAll('[data-rc-s]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            rc[inp.getAttribute('data-rc-s')] = parseFloat(e.target.value) || 1;
          });
        });
        this.setSoftKeys([
          { label: 'FUNC' },
          null,
          null,
          null,
          null,
          { label: 'TABL' }
        ]);
        return;
      }

      if (rc.subView === 'plot') {
        vp.innerHTML = `
          <canvas id="cg-table-canvas" width="320" height="114" style="width:100%;height:100%;background:#e6ebe8;"></canvas>
        `;
        requestAnimationFrame(() => this.drawTableOrRecursionCanvas('recur'));
        this.setSoftKeys([
          { label: 'FUNC' },
          null,
          null,
          null,
          { label: rc.plotMode === 'web' ? 'SEQ' : 'WEB' },
          { label: 'TABL' }
        ]);
        return;
      }

      const seqRows = this.computeRecursionTerms();
      const rowsHtml = seqRows
        .map(
          (item) => `
          <tr>
            <th>${item.n}</th>
            <td>${Number(item.an.toFixed(5))}</td>
            ${rc.showSum ? `<td style="color:#1d4ed8;">${Number(item.sum.toFixed(5))}</td>` : ''}
          </tr>
        `
        )
        .join('');

      vp.innerHTML = `
        <div style="flex:1;overflow:auto;">
          <table class="cg-os-table">
            <thead style="position:sticky;top:0;z-index:2;">
              <tr><th>n</th><th>aₙ</th>${rc.showSum ? '<th>∑aₙ</th>' : ''}</tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
      this.setSoftKeys([
        { label: 'FORM' },
        { label: 'SET' },
        { label: 'ΣDSP' },
        null,
        { label: 'WEB' },
        { label: 'G-PLT' }
      ]);
      return;
    }

    // 6. Section 5 (Task 39): Mode 3 — eActivity Multi-Strip Worksheet & Complex Number Analyzer
    if (this.activeAppId === 'cmplx') {
      const stripsHtml = this.eActState.strips
        .map((st, idx) => {
          if (st.type === 'text') {
            return `
              <div style="display:flex;align-items:center;gap:4px;background:#dce5df;border-left:3px solid #9333ea;padding:2px 4px;">
                <span style="font-size:9px;font-weight:900;color:#6b21a8;">TXT</span>
                <input type="text" data-ea-txt="${idx}" style="flex:1;border:none;background:transparent;font-family:inherit;font-size:10.5px;font-weight:900;color:#0f172a;" />
              </div>
            `;
          }
          if (st.type === 'jump') {
            return `
              <div style="display:flex;justify-content:space-between;align-items:center;background:#cbd5e1;border-left:3px solid #0284c7;padding:2px 5px;font-size:10.5px;font-weight:900;">
                <span style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.link}<span>${st.label}</span></span>
                <button type="button" data-ea-jump="${st.targetApp}" class="cw-mode-btn" style="padding:1px 6px;">JUMP</button>
              </div>
            `;
          }
          const cmplxRes = parseAndEvalComplexExpression(st.expr, this.angleUnit);
          let outStr = '';
          if (cmplxRes) {
            outStr = `${cmplxRes.rectStr}  (${cmplxRes.polarStr})`;
          } else {
            try {
              const v = this.evaluateMathString(st.expr);
              outStr = Number.isFinite(v) ? String(Number(v.toPrecision(8))) : 'ERR';
            } catch (_) {
              outStr = 'Syntax';
            }
          }
          return `
            <div style="display:flex;flex-direction:column;background:#ffffff;border:1px solid #94a3b8;border-left:3px solid #1d4ed8;padding:2px 4px;">
              <input type="text" data-ea-calc="${idx}" placeholder="e.g. (3+4i)*(1-2i) or Conj(3+4i)" style="width:100%;border:none;background:transparent;font-family:inherit;font-size:10.5px;font-weight:900;color:#0f172a;" />
              <div style="text-align:right;font-size:11px;font-weight:900;color:#1d4ed8;">= ${outStr}</div>
            </div>
          `;
        })
        .join('');

      vp.innerHTML = `
        <div style="font-weight:900;font-size:10px;border-bottom:1px solid #1e293b;margin-bottom:2px;display:flex;justify-content:space-between;">
          <span>eActivity Worksheet</span>
          <span style="color:#6b21a8;">Complex (a+bi) &amp; Strips</span>
        </div>
        <div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:3px;">
          ${stripsHtml}
        </div>
      `;

      vp.querySelectorAll('[data-ea-txt]').forEach((inp) => {
        const idx = Number(inp.getAttribute('data-ea-txt'));
        inp.value = this.eActState.strips[idx]?.text || '';
        inp.addEventListener('change', (e) => {
          this.eActState.strips[idx].text = e.target.value;
        });
      });

      vp.querySelectorAll('[data-ea-calc]').forEach((inp) => {
        const idx = Number(inp.getAttribute('data-ea-calc'));
        inp.value = this.eActState.strips[idx]?.expr || '';
        inp.addEventListener('change', (e) => {
          this.eActState.strips[idx].expr = e.target.value;
          this.renderOSDisplay();
        });
      });

      vp.querySelectorAll('[data-ea-jump]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.launchAppByKey(btn.getAttribute('data-ea-jump'));
        });
      });

      this.setSoftKeys([
        { label: '+CALC' },
        { label: '+TEXT' },
        { label: '+STRP' },
        { label: 'DEL' },
        { label: 'CLR' },
        { label: 'STMP' }
      ]);
      return;
    }

    // 7. Section 3 (Task 37): Full Mode 4 — Spreadsheet (26 Rows × 6 Columns A1:F26 = 156 Cells + Formula Engine)
    if (this.activeAppId === 'sheet') {
      const colLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
      const curColName = colLetters[this.sheetCursor.c] || 'A';
      const curRowNum = this.sheetCursor.r + 1;
      const activeCellId = `${curColName}${curRowNum}`;
      const activeRawFormula = this.sheetRaw[activeCellId] ?? '';

      const thCols = colLetters
        .map((ch) => `<th style="min-width:46px;">${ch}</th>`)
        .join('');

      const rowsHtml = Array.from({ length: this.sheetRows }, (_, rIdx) => {
        const rowNum = rIdx + 1;
        const cellsHtml = colLetters
          .map((colCh, cIdx) => {
            const cellId = `${colCh}${rowNum}`;
            const evaluated = this.evalSpreadsheetCell(cellId);
            const isSelected =
              rIdx === this.sheetCursor.r && cIdx === this.sheetCursor.c;
            return `
              <td class="${isSelected ? 'selected-cell' : ''}" data-sh-pick="${rIdx}:${cIdx}" style="min-width:46px;padding:1px 3px;">
                ${evaluated}
              </td>
            `;
          })
          .join('');
        return `<tr><th style="width:22px;position:sticky;left:0;z-index:1;">${rowNum}</th>${cellsHtml}</tr>`;
      }).join('');

      vp.innerHTML = `
        <div style="flex:1;overflow:auto;">
          <table class="cg-os-table">
            <thead style="position:sticky;top:0;z-index:2;"><tr><th></th>${thCols}</tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div style="display:flex;align-items:center;gap:4px;background:#cbd5e1;border-top:1px solid #475569;padding:1px 4px;font-size:10.5px;font-weight:900;">
          <span style="min-width:26px;color:#1d4ed8;">${activeCellId}=</span>
          <input
            type="text"
            id="cg-sheet-formula-inp"
            value="${String(activeRawFormula).replace(/"/g, '&quot;')}"
            placeholder="Value or =SUM(A1:A5), =A1*2..."
            style="flex:1;background:#ffffff;border:1px solid #334155;font-family:inherit;font-size:10.5px;font-weight:900;padding:1px 4px;"
          />
        </div>
      `;

      vp.querySelectorAll('[data-sh-pick]').forEach((td) => {
        td.addEventListener('click', () => {
          const [r, c] = td.getAttribute('data-sh-pick').split(':').map(Number);
          this.sheetCursor = { r, c };
          this.renderOSDisplay();
          setTimeout(() => {
            const inp = vp.querySelector('#cg-sheet-formula-inp');
            inp?.focus();
            inp?.select();
          }, 10);
        });
      });

      const formulaInp = vp.querySelector('#cg-sheet-formula-inp');
      formulaInp?.addEventListener('change', (e) => {
        const v = e.target.value.trim();
        if (v === '') delete this.sheetRaw[activeCellId];
        else this.sheetRaw[activeCellId] = v;
        this.renderOSDisplay();
      });

      this.setSoftKeys([
        { label: 'CLR' },
        { label: 'EDIT' },
        { label: 'DEL' },
        { label: 'FILL' },
        { label: 'SUM' },
        { label: 'MEAN' }
      ]);
      return;
    }

    // 8. Section 5 (Task 39): Mode B — 32-Bit Base-N Bitwise Logic & Casio Basic Program Runner
    if (this.activeAppId === 'basen') {
      const bn = this.baseNState;

      if (bn.subView === 'prgm-list') {
        const listHtml = bn.programs
          .map((p, idx) => {
            const sel = idx === bn.activePrgmIdx;
            return `
              <div data-prgm-idx="${idx}" style="display:flex;justify-content:space-between;padding:2px 5px;cursor:pointer;font-size:11px;font-weight:900;${sel ? 'background:#0f172a;color:#ffffff;' : ''}">
                <span>:${p.name}</span>
                <span style="font-size:9.5px;opacity:0.8;">${p.code.length}B</span>
              </div>
            `;
          })
          .join('');

        const curP = bn.programs[bn.activePrgmIdx] || bn.programs[0];
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">Program List (Casio Basic)</div>
          <div style="flex:1;overflow-y:auto;">${listHtml}</div>
          <div style="font-size:9.5px;color:#1d4ed8;font-weight:800;border-top:1px solid #94a3b8;padding-top:2px;">${curP ? curP.desc : ''}</div>
        `;
        vp.querySelectorAll('[data-prgm-idx]').forEach((el) => {
          el.addEventListener('click', () => {
            bn.activePrgmIdx = Number(el.getAttribute('data-prgm-idx'));
            this.renderOSDisplay();
          });
        });

        this.setSoftKeys([
          { label: 'EXE' },
          { label: 'EDIT' },
          { label: 'NEW' },
          { label: 'DEL' },
          null,
          { label: 'BASE' }
        ]);
        return;
      }

      if (bn.subView === 'prgm-edit') {
        const curP = bn.programs[bn.activePrgmIdx] || bn.programs[0];
        vp.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">
            <span>==== ${curP.name} ====</span>
            <span style="color:#1d4ed8;">?→A : expr→B : B◢</span>
          </div>
          <textarea id="cg-prgm-code" style="flex:1;width:100%;box-sizing:border-box;background:#ffffff;border:1px solid #334155;font-family:'JetBrains Mono',monospace;font-size:10.5px;font-weight:800;padding:3px;resize:none;"></textarea>
        `;
        const codeEl = vp.querySelector('#cg-prgm-code');
        if (codeEl) {
          codeEl.value = curP.code;
          codeEl.addEventListener('input', (e) => {
            curP.code = e.target.value;
          });
        }

        this.setSoftKeys([
          { label: 'RUN' },
          null,
          null,
          null,
          null,
          { label: 'LIST' }
        ]);
        return;
      }

      if (bn.subView === 'prgm-run') {
        const curP = bn.programs[bn.activePrgmIdx] || bn.programs[0];
        const outHtml = bn.prgmOutputs
          .map(
            (o) =>
              `<div style="display:flex;justify-content:space-between;border-bottom:1px dotted #94a3b8;"><span>${o.label} =</span><span style="color:#1d4ed8;">${o.val}</span></div>`
          )
          .join('');

        vp.innerHTML = `
          <div style="font-weight:900;font-size:10px;border-bottom:1px solid #1e293b;margin-bottom:2px;">Run : ${curP.name}</div>
          <div style="display:flex;gap:4px;font-size:10px;font-weight:900;margin-bottom:3px;">
            <div>A? <input type="number" step="any" data-pg-in="A" value="${bn.prgmInputs.A}" style="width:42px;font-weight:800;" /></div>
            <div>B? <input type="number" step="any" data-pg-in="B" value="${bn.prgmInputs.B}" style="width:42px;font-weight:800;" /></div>
            <div>C? <input type="number" step="any" data-pg-in="C" value="${bn.prgmInputs.C}" style="width:42px;font-weight:800;" /></div>
          </div>
          <div style="flex:1;overflow-y:auto;font-size:11px;font-weight:900;line-height:1.35;">
            ${outHtml || '<div>Done</div>'}
          </div>
        `;
        vp.querySelectorAll('[data-pg-in]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            bn.prgmInputs[inp.getAttribute('data-pg-in')] = parseFloat(e.target.value) || 0;
            this.runCasioBasicProgram(bn.activePrgmIdx);
            this.renderOSDisplay();
          });
        });

        this.setSoftKeys([
          { label: 'RE-RN' },
          { label: 'EDIT' },
          null,
          null,
          null,
          { label: 'LIST' }
        ]);
        return;
      }

      const baseNames = { 10: 'DEC', 16: 'HEX', 2: 'BIN', 8: 'OCT' };
      bn.value32 = evaluateBaseNBitwise(bn.expr, bn.base);
      const v = bn.value32 | 0;

      vp.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">
          <span>Base-N [${baseNames[bn.base]}]</span>
          <span style="color:#1d4ed8;">32-Bit Signed Logic</span>
        </div>
        <div style="display:flex;align-items:center;gap:4px;font-size:10.5px;font-weight:900;margin-bottom:2px;">
          <span>In:</span>
          <input type="text" id="cg-bn-expr" placeholder="e.g. 42 and 15, FF xor 0F" style="flex:1;background:#fff;border:1px solid #334155;font-weight:900;font-family:inherit;padding:1px 4px;" />
        </div>
        <div style="font-size:10.5px;font-weight:900;line-height:1.3;">
          <div>DEC : <span style="color:#0f172a;">${formatBaseNValue(v, 10)}</span> &nbsp;•&nbsp; HEX : <span style="color:#1d4ed8;">${formatBaseNValue(v, 16)}</span></div>
          <div>OCT : <span style="color:#15803d;">${formatBaseNValue(v, 8)}</span></div>
          <div>BIN : <span style="color:#b91c1c;font-size:9.5px;">${formatBaseNValue(v, 2)}</span></div>
        </div>
      `;
      const bnInp = vp.querySelector('#cg-bn-expr');
      if (bnInp) {
        bnInp.value = bn.expr;
        bnInp.addEventListener('change', (e) => {
          bn.expr = e.target.value;
          this.renderOSDisplay();
        });
      }

      if (bn.logicBar) {
        this.setSoftKeys([
          { label: 'and' },
          { label: 'or' },
          { label: 'xor' },
          { label: 'xnor' },
          { label: 'Not(' },
          { label: 'BACK' }
        ]);
      } else {
        this.setSoftKeys([
          { label: 'DEC' },
          { label: 'HEX' },
          { label: 'BIN' },
          { label: 'OCT' },
          { label: 'LOGI' },
          { label: 'PRGM' }
        ]);
      }
      return;
    }

    // 9. Section 4 (Task 38): Complete Mode C — Financial Suite (Menu, Simple, Compound TVM, Cash Flow, Amortization, APR⇔EFF)
    if (this.activeAppId === 'fin') {
      const f = this.finConfig;

      if (f.subMode === 'menu') {
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:3px;">Financial</div>
          <div style="font-size:11px;font-weight:900;line-height:1.45;padding-left:4px;">
            <div style="cursor:pointer;" data-fin-pick="smpl">F1: Simple Interest (SI, SFV)</div>
            <div style="cursor:pointer;" data-fin-pick="cmpd">F2: Compound Interest (Solve n, I%, PV, PMT, FV)</div>
            <div style="cursor:pointer;" data-fin-pick="cash">F3: Cash Flow (NPV, IRR, PBP)</div>
            <div style="cursor:pointer;" data-fin-pick="amrt">F4: Amortization (BAL, INT, PRN, ΣINT)</div>
            <div style="cursor:pointer;" data-fin-pick="cnvt">F5: Interest Conversion (APR ⇔ EFF)</div>
          </div>
        `;
        vp.querySelectorAll('[data-fin-pick]').forEach((el) => {
          el.addEventListener('click', () => {
            f.subMode = el.getAttribute('data-fin-pick');
            this.renderOSDisplay();
          });
        });
        this.setSoftKeys([
          { label: 'SMPL' },
          { label: 'CMPD' },
          { label: 'CASH' },
          { label: 'AMRT' },
          { label: 'CNVT' },
          null
        ]);
        return;
      }

      if (f.subMode === 'smpl') {
        const si = (-f.PV * (f.I / 100) * f.smplDays) / f.daysMode;
        const sfv = -f.PV + si;
        vp.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">
            <span>Simple Interest</span>
            <span>Year: ${f.daysMode}d</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px;font-size:10.5px;font-weight:900;">
            <div>Days:<input type="number" data-fin="smplDays" value="${f.smplDays}" style="width:42px;font-weight:800;" /></div>
            <div>I%:<input type="number" step="any" data-fin="I" value="${f.I}" style="width:40px;font-weight:800;" /></div>
            <div>PV:<input type="number" step="any" data-fin="PV" value="${f.PV}" style="width:52px;font-weight:800;" /></div>
          </div>
          <div style="font-size:11px;font-weight:900;line-height:1.4;margin-top:4px;">
            <div>SI &nbsp;= <span style="color:#1d4ed8;">${si.toFixed(2)}</span></div>
            <div>SFV = <span style="color:#15803d;">${sfv.toFixed(2)}</span></div>
          </div>
        `;
        vp.querySelectorAll('[data-fin]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            f[inp.getAttribute('data-fin')] = parseFloat(e.target.value) || 0;
            this.renderOSDisplay();
          });
        });
        this.setSoftKeys([
          { label: f.daysMode === 365 ? '360d' : '365d' },
          null,
          null,
          null,
          null,
          { label: 'MENU' }
        ]);
        return;
      }

      if (f.subMode === 'cmpd') {
        const fields = [
          ['n', 'n'],
          ['I', 'I%'],
          ['PV', 'PV'],
          ['PMT', 'PMT'],
          ['FV', 'FV'],
          ['PY', 'P/Y']
        ];
        const gridHtml = fields
          .map(([k, lbl]) => {
            const isSolved = f.lastSolvedKey === k;
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:0 2px;${isSolved ? 'background:rgba(37,99,235,0.18);border-radius:3px;' : ''}">
                <span style="${isSolved ? 'color:#1d4ed8;' : ''}">${lbl}=</span>
                <input type="number" step="any" data-fin="${k}" value="${f[k]}" style="width:58px;font-weight:900;text-align:right;font-size:10.5px;" />
              </div>
            `;
          })
          .join('');

        vp.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10px;border-bottom:1px solid #1e293b;margin-bottom:2px;">
            <span>Compound Interest : TVM</span>
            <span style="color:#1d4ed8;">Click F1–F5 to Solve Variable</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 6px;font-size:10.5px;font-weight:900;">
            ${gridHtml}
          </div>
        `;
        vp.querySelectorAll('[data-fin]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            f[inp.getAttribute('data-fin')] = parseFloat(e.target.value) || 0;
            this.renderOSDisplay();
          });
        });
        this.setSoftKeys([
          { label: 'n' },
          { label: 'I%' },
          { label: 'PV' },
          { label: 'PMT' },
          { label: 'FV' },
          { label: 'MENU' }
        ]);
        return;
      }

      if (f.subMode === 'cash') {
        const metrics = computeCashFlowMetrics(f.cashRate, f.cashFlows);
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">Cash Flow (NPV, IRR, Payback)</div>
          <div style="display:flex;align-items:center;gap:4px;font-size:10.5px;font-weight:900;margin-bottom:2px;">
            <span>I%:</span>
            <input type="number" step="any" id="cg-cf-rate" value="${f.cashRate}" style="width:42px;font-weight:800;" />
            <span>CF0..n:</span>
            <input type="text" id="cg-cf-list" value="${f.cashFlows.join(', ')}" style="flex:1;font-weight:800;font-size:10px;" />
          </div>
          <div style="font-size:11px;font-weight:900;line-height:1.35;">
            <div>NPV = <span style="color:#1d4ed8;">${metrics.npv.toFixed(2)}</span></div>
            <div>IRR = <span style="color:#15803d;">${Number.isFinite(metrics.irrPct) ? metrics.irrPct.toFixed(3) + '%' : 'N/A'}</span> &nbsp;•&nbsp; PBP = ${metrics.pbp.toFixed(2)} yr</div>
          </div>
        `;
        vp.querySelector('#cg-cf-rate')?.addEventListener('change', (e) => {
          f.cashRate = parseFloat(e.target.value) || 0;
          this.renderOSDisplay();
        });
        vp.querySelector('#cg-cf-list')?.addEventListener('change', (e) => {
          const parsed = e.target.value
            .split(',')
            .map((s) => parseFloat(s.trim()))
            .filter(Number.isFinite);
          if (parsed.length > 0) f.cashFlows = parsed;
          this.renderOSDisplay();
        });
        this.setSoftKeys([{ label: 'MENU' }, null, null, null, null, null]);
        return;
      }

      if (f.subMode === 'amrt') {
        const am = computeAmortizationSchedule(f);
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">Amortization (PV=${f.PV}, I%=${f.I})</div>
          <div style="display:flex;gap:8px;font-size:10.5px;font-weight:900;margin-bottom:2px;">
            <div>PM1: <input type="number" data-am="PM1" value="${f.PM1}" style="width:38px;font-weight:800;" /></div>
            <div>PM2: <input type="number" data-am="PM2" value="${f.PM2}" style="width:38px;font-weight:800;" /></div>
          </div>
          <div style="font-size:10.5px;font-weight:900;line-height:1.32;">
            <div>BAL(PM2) = <span style="color:#1d4ed8;">${am.BAL.toFixed(2)}</span></div>
            <div>INT(PM1) = ${am.INT.toFixed(2)} &nbsp;•&nbsp; PRN(PM1) = ${am.PRN.toFixed(2)}</div>
            <div>∑INT = <span style="color:#dc2626;">${am.sumINT.toFixed(2)}</span> &nbsp;•&nbsp; ∑PRN = <span style="color:#15803d;">${am.sumPRN.toFixed(2)}</span></div>
          </div>
        `;
        vp.querySelectorAll('[data-am]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            f[inp.getAttribute('data-am')] = parseFloat(e.target.value) || 1;
            this.renderOSDisplay();
          });
        });
        this.setSoftKeys([{ label: 'MENU' }, null, null, null, null, null]);
        return;
      }

      if (f.subMode === 'cnvt') {
        const m = Math.max(1, f.cnvtN || 12);
        const eff = (Math.pow(1 + f.cnvtI / 100 / m, m) - 1) * 100;
        const aprFromEff = m * (Math.pow(1 + f.cnvtI / 100, 1 / m) - 1) * 100;
        vp.innerHTML = `
          <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:3px;">Interest Conversion (APR ⇔ EFF)</div>
          <div style="display:flex;gap:8px;font-size:10.5px;font-weight:900;margin-bottom:3px;">
            <div>n (Comp/Yr): <input type="number" data-cv="cnvtN" value="${f.cnvtN}" style="width:42px;font-weight:800;" /></div>
            <div>Rate %: <input type="number" step="any" data-cv="cnvtI" value="${f.cnvtI}" style="width:48px;font-weight:800;" /></div>
          </div>
          <div style="font-size:11px;font-weight:900;line-height:1.4;">
            <div>APR → EFF = <span style="color:#1d4ed8;">${eff.toFixed(4)}%</span></div>
            <div>EFF → APR = <span style="color:#15803d;">${aprFromEff.toFixed(4)}%</span></div>
          </div>
        `;
        vp.querySelectorAll('[data-cv]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            f[inp.getAttribute('data-cv')] = parseFloat(e.target.value) || 1;
            this.renderOSDisplay();
          });
        });
        this.setSoftKeys([{ label: 'MENU' }, null, null, null, null, null]);
        return;
      }
    }

    // 10. Section 5 (Task 39): Mode D — E-CON4 EA-200 Physics Sensor Simulator & Live Oscilloscope
    if (this.activeAppId === 'econ') {
      const ec = this.econState;
      const sensor = ec.sensors[ec.sensorIdx] || ec.sensors[0];

      if (ec.subView === 'graph') {
        vp.innerHTML = `
          <div style="position:relative;flex:1;display:flex;flex-direction:column;">
            <canvas id="cg-econ-canvas" width="320" height="114" style="width:100%;height:100%;background:#e6ebe8;"></canvas>
            <div style="position:absolute;left:4px;bottom:1px;background:rgba(230,235,232,0.92);font-size:9.5px;font-weight:900;color:#9333ea;">
              ${sensor.name} → Saved to List 1 (t) &amp; List 2 (${sensor.unit})
            </div>
          </div>
        `;
        requestAnimationFrame(() => this.drawEconOscilloscopeCanvas());
      } else {
        vp.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">
            <span>E-CON4 : EA-200 Lab Logger</span>
            <span style="color:#9333ea;">Noise: ${ec.noise ? 'ON' : 'OFF'}</span>
          </div>
          <div style="font-size:10.5px;font-weight:900;line-height:1.38;">
            <div>Sensor CH1 : <span style="color:#1d4ed8;">${sensor.name} (${sensor.unit})</span></div>
            <div>Model Law &nbsp;: <span style="color:#15803d;">y(t) = ${sensor.formula}</span></div>
            <div style="display:flex;gap:8px;margin-top:2px;">
              <span>Samples:<input type="number" data-ec="samples" value="${ec.samples}" style="width:38px;font-weight:800;" /></span>
              <span>Δt(s):<input type="number" step="0.05" data-ec="dt" value="${ec.dt}" style="width:42px;font-weight:800;" /></span>
            </div>
            <div style="color:#6b21a8;margin-top:2px;">Press [F1] STRT to sample into List 1 &amp; List 2!</div>
          </div>
        `;
        vp.querySelectorAll('[data-ec]').forEach((inp) => {
          inp.addEventListener('change', (e) => {
            ec[inp.getAttribute('data-ec')] = parseFloat(e.target.value) || 0.1;
          });
        });
      }

      this.setSoftKeys([
        { label: 'STRT' },
        { label: ec.noise ? 'NOIS:Y' : 'NOIS:N' },
        { label: 'SENS' },
        { label: 'GRPH' },
        { label: 'STAT' },
        { label: 'SETUP' }
      ]);
      return;
    }

    // 11. Section 5 (Task 39): Mode E — Link (OmniBoard Canvas Stamp, JSON Backup & List→Table)
    if (this.activeAppId === 'link') {
      vp.innerHTML = `
        <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:3px;">Communication Link (OmniBoard Bridge)</div>
        <div style="font-size:10.5px;font-weight:900;line-height:1.42;">
          <div>F1 [CAPT] : Stamp Active Calculation / Graph to Board</div>
          <div>F2 [SEND] : Export All Calculator Memory (.cg50.json)</div>
          <div>F3 [RECV] : Import Calculator Memory File (.cg50.json)</div>
          <div>F4 [L→TB] : Spawn Stat List 1 &amp; List 2 as Board Table</div>
        </div>
      `;
      this.setSoftKeys([
        { label: 'CAPT' },
        { label: 'SEND' },
        { label: 'RECV' },
        { label: 'L→TB' },
        null,
        null
      ]);
      return;
    }

    // 12. Section 5 (Task 39): Mode F — Live Memory Inspector & Selective Manager
    if (this.activeAppId === 'mem') {
      const matCount = ['A', 'B', 'C', 'D', 'E', 'F'].filter(
        (k) => (this.matrices[k] || []).length > 0
      ).length;
      const listCount = [1, 2, 3, 4, 5, 6].reduce(
        (acc, k) => acc + (this.statLists[k] || []).length,
        0
      );
      const sheetCount = Object.keys(this.sheetRaw || {}).length;
      const usedBytes =
        this.historyEntries.length * 48 +
        matCount * 128 +
        listCount * 16 +
        sheetCount * 32 +
        this.baseNState.programs.length * 160;
      const freeBytes = Math.max(0, 65536 - usedBytes);

      vp.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">
          <span>Memory Usage</span>
          <span style="color:#15803d;">Free: ${freeBytes.toLocaleString()} B</span>
        </div>
        <div style="font-size:10.5px;font-weight:900;line-height:1.36;">
          <div style="display:flex;justify-content:space-between;"><span>Variables (A–Z)</span><span>208 B [F1:CLR]</span></div>
          <div style="display:flex;justify-content:space-between;"><span>Matrices (${matCount} active)</span><span>${matCount * 128} B [F2:CLR]</span></div>
          <div style="display:flex;justify-content:space-between;"><span>Stat Lists (${listCount} items)</span><span>${listCount * 16} B [F3:CLR]</span></div>
          <div style="display:flex;justify-content:space-between;"><span>Spreadsheet (${sheetCount} cells)</span><span>${sheetCount * 32} B [F4:CLR]</span></div>
        </div>
      `;
      this.setSoftKeys([
        { label: 'VARS' },
        { label: 'MAT' },
        { label: 'LIST' },
        { label: 'SHET' },
        null,
        { label: 'INIT' }
      ]);
      return;
    }

    // 13. Section 5 (Task 39): Mode G — System Settings (Contrast, LCD Palette, Angle/Frac, Reset)
    if (this.activeAppId === 'sys') {
      const sy = this.sysState;
      const curTheme = sy.themes[sy.themeIdx] || sy.themes[0];
      const barBlocks = '█'.repeat(sy.contrast) + '░'.repeat(10 - sy.contrast);

      vp.innerHTML = `
        <div style="font-weight:900;font-size:10.5px;border-bottom:1px solid #1e293b;margin-bottom:2px;">System Settings (OS 03.70.0200)</div>
        <div style="font-size:10.5px;font-weight:900;line-height:1.4;">
          <div>Contrast &nbsp;&nbsp;&nbsp;: <span style="color:#1d4ed8;">[${barBlocks}] ${sy.contrast}/10</span></div>
          <div>LCD Palette : <span style="color:#15803d;">${curTheme.name}</span></div>
          <div>Setup Mode &nbsp;: Angle=${this.angleUnit} • Frac=${this.fracDisplayMode}</div>
          <div style="font-size:9.5px;color:#475569;">OmniBoard PRIZM Engine • 16 Apps Active</div>
        </div>
      `;
      this.setSoftKeys([
        { label: 'LIGHT' },
        { label: 'DARK' },
        { label: 'TINT' },
        { label: 'ANG' },
        { label: 'FRAC' },
        { label: 'RSET' }
      ]);
      return;
    }

    this.activeAppId = 'runmat';
    this.renderOSDisplay();
  }

  evalGraphFuncAt(fnKey, xVal) {
    const expr = this.graphFuncs[fnKey];
    if (!expr || !expr.trim()) return NaN;
    const savedX = this.vars.X;
    this.vars.X = xVal;
    try {
      return this.evaluateMathString(expr);
    } catch (_) {
      return NaN;
    } finally {
      this.vars.X = savedX;
    }
  }

  autoScaleGraphYWindow() {
    const { xMin, xMax } = this.vWin;
    let minY = Infinity, maxY = -Infinity;
    ['Y1', 'Y2', 'Y3', 'Y4'].forEach((k) => {
      if (!this.graphEnabled[k] || !(this.graphFuncs[k] || '').trim()) return;
      for (let i = 0; i <= 80; i += 1) {
        const x = xMin + (i / 80) * (xMax - xMin);
        const y = this.evalGraphFuncAt(k, x);
        if (Number.isFinite(y) && Math.abs(y) < 1e4) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    });
    if (Number.isFinite(minY) && Number.isFinite(maxY)) {
      const pad = Math.max(1, (maxY - minY) * 0.15);
      this.vWin.yMin = minY - pad;
      this.vWin.yMax = maxY + pad;
    }
  }

  /**
   * Section 2 (Task 36): Analytical G-Solv Engine for Graph Mode (ROOT, MAX, MIN, Y-ICPT, ISCT, ∫dx)
   */
  computeGraphGSolv(modeType) {
    this.traceState.active = false;
    const { xMin, xMax } = this.vWin;
    const primaryKey =
      ['Y1', 'Y2', 'Y3', 'Y4'].find(
        (k) => this.graphEnabled[k] && (this.graphFuncs[k] || '').trim()
      ) || 'Y1';

    const f1 = (x) => this.evalGraphFuncAt(primaryKey, x);
    const points = [];

    const bisectZero = (fn, a, b) => {
      let lo = a, hi = b;
      let flo = fn(lo);
      for (let iter = 0; iter < 38; iter += 1) {
        const mid = 0.5 * (lo + hi);
        const fmid = fn(mid);
        if (Math.abs(fmid) < 1e-11) return mid;
        if (flo * fmid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          flo = fmid;
        }
      }
      return 0.5 * (lo + hi);
    };

    if (modeType === 'Y-ICPT') {
      const y0 = f1(0);
      if (Number.isFinite(y0)) {
        points.push({ x: 0, y: y0, label: `Y-ICPT: X=0, Y=${Number(y0.toFixed(5))}` });
      }
    } else if (modeType === 'ROOT') {
      const steps = 160;
      const dx = (xMax - xMin) / steps;
      for (let i = 0; i < steps; i += 1) {
        const xA = xMin + i * dx;
        const xB = xA + dx;
        const yA = f1(xA), yB = f1(xB);
        if (Number.isFinite(yA) && Number.isFinite(yB) && yA * yB <= 0) {
          const rx = bisectZero(f1, xA, xB);
          const ry = f1(rx);
          if (Math.abs(ry) < 0.05 && !points.some((p) => Math.abs(p.x - rx) < dx * 0.5)) {
            points.push({
              x: rx,
              y: 0,
              label: `ROOT: X=${Number(rx.toFixed(5))}, Y=0`
            });
          }
        }
      }
    } else if (modeType === 'MAX' || modeType === 'MIN') {
      const df = (x) => derivativeAt(f1, x);
      const steps = 140;
      const dx = (xMax - xMin) / steps;
      for (let i = 0; i < steps; i += 1) {
        const xA = xMin + i * dx;
        const xB = xA + dx;
        const dA = df(xA), dB = df(xB);
        if (Number.isFinite(dA) && Number.isFinite(dB) && dA * dB <= 0) {
          const cx = bisectZero(df, xA, xB);
          const d2 = secondDerivativeAt(f1, cx);
          const isMax = d2 < -1e-5;
          const isMin = d2 > 1e-5;
          if ((modeType === 'MAX' && isMax) || (modeType === 'MIN' && isMin)) {
            const cy = f1(cx);
            if (Number.isFinite(cy) && !points.some((p) => Math.abs(p.x - cx) < dx * 0.5)) {
              points.push({
                x: cx,
                y: cy,
                label: `${modeType}: X=${Number(cx.toFixed(5))}, Y=${Number(cy.toFixed(5))}`
              });
            }
          }
        }
      }
    } else if (modeType === 'ISCT') {
      const diffFn = (x) => this.evalGraphFuncAt('Y1', x) - this.evalGraphFuncAt('Y2', x);
      const steps = 160;
      const dx = (xMax - xMin) / steps;
      for (let i = 0; i < steps; i += 1) {
        const xA = xMin + i * dx;
        const xB = xA + dx;
        const dA = diffFn(xA), dB = diffFn(xB);
        if (Number.isFinite(dA) && Number.isFinite(dB) && dA * dB <= 0) {
          const ix = bisectZero(diffFn, xA, xB);
          const iy = f1(ix);
          if (
            Number.isFinite(iy) &&
            Math.abs(diffFn(ix)) < 0.05 &&
            !points.some((p) => Math.abs(p.x - ix) < dx * 0.5)
          ) {
            points.push({
              x: ix,
              y: iy,
              label: `ISCT: X=${Number(ix.toFixed(5))}, Y=${Number(iy.toFixed(5))}`
            });
          }
        }
      }
    } else if (modeType === 'INTG') {
      const a = this.gSolvState.intLower;
      const b = this.gSolvState.intUpper;
      const val = integrateDefinite(f1, a, b);
      this.gSolvState.intVal = val;
      points.push({
        x: 0.5 * (a + b),
        y: f1(0.5 * (a + b)),
        label: `∫[${a},${b}]dx = ${Number(val.toFixed(6))}`
      });
    }

    if (points.length === 0) {
      points.push({ x: NaN, y: NaN, label: `${modeType}: Not Found in V-Window` });
    }

    this.gSolvState.type = modeType;
    this.gSolvState.points = points;
    this.gSolvState.idx = 0;
  }

  drawCasioGraphCanvas() {
    const canvas = this.osViewportEl.querySelector('#cg-graph-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const { xMin, xMax, yMin, yMax } = this.vWin;
    const toSx = (x) => ((x - xMin) / (xMax - xMin || 1)) * w;
    const toSy = (y) => h - ((y - yMin) / (yMax - yMin || 1)) * h;

    // 1. If G-Solv ∫dx is active, shade the area between Y1 and the X-axis first!
    if (this.gSolvState.type === 'INTG') {
      const lo = Math.min(this.gSolvState.intLower, this.gSolvState.intUpper);
      const hi = Math.max(this.gSolvState.intLower, this.gSolvState.intUpper);
      const sxLo = Math.max(0, Math.min(w, toSx(lo)));
      const sxHi = Math.max(0, Math.min(w, toSx(hi)));
      const sy0 = Math.max(0, Math.min(h, toSy(0)));

      ctx.save();
      ctx.fillStyle = 'rgba(37, 99, 235, 0.28)';
      ctx.beginPath();
      ctx.moveTo(sxLo, sy0);
      for (let px = sxLo; px <= sxHi; px += 2) {
        const xv = xMin + (px / w) * (xMax - xMin);
        const yv = this.evalGraphFuncAt('Y1', xv);
        if (Number.isFinite(yv)) {
          ctx.lineTo(px, Math.max(-20, Math.min(h + 20, toSy(yv))));
        }
      }
      ctx.lineTo(sxHi, sy0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. Casio Coordinate Axes & Ticks
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    const ox = toSx(0), oy = toSy(0);
    ctx.beginPath();
    ctx.moveTo(0, oy);
    ctx.lineTo(w, oy);
    ctx.moveTo(ox, 0);
    ctx.lineTo(ox, h);
    const xStep = Math.max(0.5, this.vWin.xScale || 1);
    for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax; x += xStep) {
      const sx = toSx(x);
      ctx.moveTo(sx, oy - 2.5);
      ctx.lineTo(sx, oy + 2.5);
    }
    const yStep = Math.max(0.5, this.vWin.yScale || 1);
    for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax; y += yStep) {
      const sy = toSy(y);
      ctx.moveTo(ox - 2.5, sy);
      ctx.lineTo(ox + 2.5, sy);
    }
    ctx.stroke();

    // 3. Plot all enabled functions Y1..Y4
    ['Y1', 'Y2', 'Y3', 'Y4'].forEach((k) => {
      if (!this.graphEnabled[k] || !(this.graphFuncs[k] || '').trim()) return;
      ctx.strokeStyle = this.graphColors[k];
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      let started = false;
      for (let px = 0; px <= w; px += 1.5) {
        const xVal = xMin + (px / w) * (xMax - xMin);
        const yVal = this.evalGraphFuncAt(k, xVal);
        if (Number.isFinite(yVal) && Math.abs(yVal) < (yMax - yMin) * 8) {
          const py = toSy(yVal);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        } else {
          started = false;
        }
      }
      ctx.stroke();
    });

    // 4. Draw Trace Crosshair OR G-Solv Analytical Point Crosshair + Readout
    const readoutEl = this.osViewportEl.querySelector('#cg-graph-readout');

    if (this.traceState.active) {
      const tx = this.traceState.x;
      const fnK = this.traceState.fnKey;
      const ty = this.evalGraphFuncAt(fnK, tx);
      const slope = derivativeAt((v) => this.evalGraphFuncAt(fnK, v), tx);
      if (Number.isFinite(ty)) {
        const sx = toSx(tx), sy = toSy(ty);
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy);
        ctx.lineTo(sx + 6, sy);
        ctx.moveTo(sx, sy - 6);
        ctx.lineTo(sx, sy + 6);
        ctx.stroke();
      }
      if (readoutEl) {
        readoutEl.innerHTML = `<span>${fnK}: X=${Number(tx.toFixed(3))}</span><span>Y=${Number(ty.toFixed(3))}</span><span>dY/dX=${Number(slope.toFixed(3))}</span>`;
      }
    } else if (this.gSolvState.type && this.gSolvState.points.length > 0) {
      const pt = this.gSolvState.points[this.gSolvState.idx] || this.gSolvState.points[0];
      if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        const sx = toSx(pt.x), sy = toSy(pt.y);
        ctx.strokeStyle = '#dc2626';
        ctx.fillStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx - 8, sy);
        ctx.lineTo(sx + 8, sy);
        ctx.moveTo(sx, sy - 8);
        ctx.lineTo(sx, sy + 8);
        ctx.stroke();
      }
      if (readoutEl) {
        const navHint =
          this.gSolvState.points.length > 1
            ? ` (${this.gSolvState.idx + 1}/${this.gSolvState.points.length} ◀▶)`
            : '';
        readoutEl.innerHTML = `<span>${pt.label}${navHint}</span>`;
      }
    } else if (readoutEl) {
      readoutEl.innerHTML = `<span>Y1=${this.graphFuncs.Y1 || 'None'}</span><span>[F5]:G-Solv</span>`;
    }
  }

  /**
   * Section 2 (Task 36): Mode 6 — Dyna Graph Animated Parameter Sweeper
   */
  startOrUpdateDynaGraphCanvas() {
    const ds = this.dynaState;
    if (ds.timerId) {
      clearInterval(ds.timerId);
      ds.timerId = null;
    }

    const renderFrame = () => {
      if (!this.visible || this.activeAppId !== 'dyna' || ds.subView !== 'plot') {
        if (ds.timerId) {
          clearInterval(ds.timerId);
          ds.timerId = null;
        }
        return;
      }
      const canvas = this.osViewportEl.querySelector('#cg-dyna-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const xMin = -6.3, xMax = 6.3, yMin = -3.5, yMax = 3.5;
      const toSx = (x) => ((x - xMin) / (xMax - xMin)) * w;
      const toSy = (y) => h - ((y - yMin) / (yMax - yMin)) * h;

      // Axes
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, toSy(0));
      ctx.lineTo(w, toSy(0));
      ctx.moveTo(toSx(0), 0);
      ctx.lineTo(toSx(0), h);
      ctx.stroke();

      // Ghost family curves for all steps of A
      const savedA = this.vars.A;
      const savedX = this.vars.X;
      const step = Math.max(0.1, Math.abs(ds.step) || 0.5);
      for (let aVal = ds.start; aVal <= ds.end + 1e-6; aVal += step) {
        const isCurrent = Math.abs(aVal - ds.currentA) < step * 0.35;
        ctx.strokeStyle = isCurrent ? '#1d4ed8' : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = isCurrent ? 2.2 : 1;
        this.vars.A = aVal;
        ctx.beginPath();
        let started = false;
        for (let px = 0; px <= w; px += 2) {
          this.vars.X = xMin + (px / w) * (xMax - xMin);
          try {
            const y = this.evaluateMathString(ds.expr);
            if (Number.isFinite(y) && Math.abs(y) < 20) {
              const py = toSy(y);
              if (!started) { ctx.moveTo(px, py); started = true; }
              else ctx.lineTo(px, py);
            } else started = false;
          } catch (_) { started = false; }
        }
        ctx.stroke();
      }
      this.vars.A = savedA;
      this.vars.X = savedX;

      const ro = this.osViewportEl.querySelector('#cg-dyna-readout');
      if (ro) ro.textContent = `Y1=${ds.expr}  [A = ${ds.currentA.toFixed(2)}]`;
    };

    renderFrame();

    if (ds.playing) {
      ds.timerId = setInterval(() => {
        const step = Math.max(0.1, Math.abs(ds.step) || 0.5);
        ds.currentA += ds.dir * step;
        if (ds.currentA >= ds.end) {
          ds.currentA = ds.end;
          ds.dir = -1;
        } else if (ds.currentA <= ds.start) {
          ds.currentA = ds.start;
          ds.dir = 1;
        }
        renderFrame();
      }, ds.speedMs);
    }
  }

  /**
   * Section 2 (Task 36): Mode 9 — Conic Graphs Analytical G-Solv & Renderer
   */
  computeConicGSolv(fNum) {
    const cc = this.conicConfig;
    const tpl = this.conicTemplates[cc.templateIdx] || this.conicTemplates[0];
    const { A, B, H, K, R } = cc;
    const a = Math.max(0.001, Math.abs(A));
    const b = Math.max(0.001, Math.abs(B));

    if (tpl.id === 'parab-x') {
      // X = A(Y - K)^2 + H -> Focal distance p = 1 / (4A)
      const p = 1 / (4 * (A || 1));
      if (fNum === 1) cc.gSolvInfo = { label: `Focus: (${Number((H + p).toFixed(4))}, ${K})`, x: H + p, y: K };
      else if (fNum === 2) cc.gSolvInfo = { label: `Vertex: (${H}, ${K})`, x: H, y: K };
      else if (fNum === 3) cc.gSolvInfo = { label: `Directrix: X = ${Number((H - p).toFixed(4))}`, drawLineX: H - p };
      else if (fNum === 4) cc.gSolvInfo = { label: `Latus Rectum = ${Number(Math.abs(1 / (A || 1)).toFixed(4))}` };
      else if (fNum === 5) cc.gSolvInfo = { label: `Eccentricity e = 1` };
    } else if (tpl.id === 'parab-y') {
      // Y = A(X - H)^2 + K -> Focal distance p = 1 / (4A)
      const p = 1 / (4 * (A || 1));
      if (fNum === 1) cc.gSolvInfo = { label: `Focus: (${H}, ${Number((K + p).toFixed(4))})`, x: H, y: K + p };
      else if (fNum === 2) cc.gSolvInfo = { label: `Vertex: (${H}, ${K})`, x: H, y: K };
      else if (fNum === 3) cc.gSolvInfo = { label: `Directrix: Y = ${Number((K - p).toFixed(4))}`, drawLineY: K - p };
      else if (fNum === 4) cc.gSolvInfo = { label: `Latus Rectum = ${Number(Math.abs(1 / (A || 1)).toFixed(4))}` };
      else if (fNum === 5) cc.gSolvInfo = { label: `Eccentricity e = 1` };
    } else if (tpl.id === 'circle') {
      if (fNum === 1 || fNum === 3) cc.gSolvInfo = { label: `Center: (${H}, ${K})`, x: H, y: K };
      else if (fNum === 2) cc.gSolvInfo = { label: `Vertices: (${H - R}, ${K}), (${H + R}, ${K})`, x: H + R, y: K };
      else if (fNum === 4) cc.gSolvInfo = { label: `Radius R = ${Math.abs(R)}` };
      else if (fNum === 5) cc.gSolvInfo = { label: `Eccentricity e = 0` };
    } else if (tpl.id === 'ellipse') {
      if (a >= b) {
        const c = Math.sqrt(a * a - b * b);
        const e = c / a;
        if (fNum === 1) cc.gSolvInfo = { label: `Foci: (${H}±${Number(c.toFixed(3))}, ${K})`, x: H + c, y: K, x2: H - c, y2: K };
        else if (fNum === 2) cc.gSolvInfo = { label: `Vertices: (${H}±${a}, ${K})`, x: H + a, y: K, x2: H - a, y2: K };
        else if (fNum === 3) cc.gSolvInfo = { label: `Center: (${H}, ${K})`, x: H, y: K };
        else if (fNum === 4) cc.gSolvInfo = { label: `Minor Semi-Axis B = ${b}` };
        else if (fNum === 5) cc.gSolvInfo = { label: `Eccentricity e = ${Number(e.toFixed(5))}` };
      } else {
        const c = Math.sqrt(b * b - a * a);
        const e = c / b;
        if (fNum === 1) cc.gSolvInfo = { label: `Foci: (${H}, ${K}±${Number(c.toFixed(3))})`, x: H, y: K + c, x2: H, y2: K - c };
        else if (fNum === 2) cc.gSolvInfo = { label: `Vertices: (${H}, ${K}±${b})`, x: H, y: K + b, x2: H, y2: K - b };
        else if (fNum === 3) cc.gSolvInfo = { label: `Center: (${H}, ${K})`, x: H, y: K };
        else if (fNum === 4) cc.gSolvInfo = { label: `Minor Semi-Axis A = ${a}` };
        else if (fNum === 5) cc.gSolvInfo = { label: `Eccentricity e = ${Number(e.toFixed(5))}` };
      }
    } else if (tpl.id === 'hyperbola') {
      const c = Math.sqrt(a * a + b * b);
      const e = c / a;
      const slope = b / a;
      if (fNum === 1) cc.gSolvInfo = { label: `Foci: (${H}±${Number(c.toFixed(3))}, ${K})`, x: H + c, y: K, x2: H - c, y2: K };
      else if (fNum === 2) cc.gSolvInfo = { label: `Vertices: (${H}±${a}, ${K})`, x: H + a, y: K, x2: H - a, y2: K };
      else if (fNum === 3) cc.gSolvInfo = { label: `Center: (${H}, ${K})`, x: H, y: K };
      else if (fNum === 4) cc.gSolvInfo = { label: `Asymptotes: Y−${K} = ±${Number(slope.toFixed(3))}(X−${H})`, drawAsym: true };
      else if (fNum === 5) cc.gSolvInfo = { label: `Eccentricity e = ${Number(e.toFixed(5))}` };
    }
  }

  drawConicGraphCanvas() {
    const canvas = this.osViewportEl.querySelector('#cg-conic-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Maintain square aspect scale so circles look truly circular!
    const ySpan = 4.2;
    const xSpan = ySpan * (w / h);
    const xMin = -xSpan, xMax = xSpan, yMin = -ySpan, yMax = ySpan;
    const toSx = (x) => ((x - xMin) / (xMax - xMin)) * w;
    const toSy = (y) => h - ((y - yMin) / (yMax - yMin)) * h;

    // Axes
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, toSy(0));
    ctx.lineTo(w, toSy(0));
    ctx.moveTo(toSx(0), 0);
    ctx.lineTo(toSx(0), h);
    ctx.stroke();

    const cc = this.conicConfig;
    const tpl = this.conicTemplates[cc.templateIdx] || this.conicTemplates[0];
    const { A, B, H, K, R } = cc;

    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 2;

    if (tpl.id === 'parab-x') {
      ctx.beginPath();
      for (let py = 0; py <= h; py += 2) {
        const y = yMax - (py / h) * (yMax - yMin);
        const x = A * (y - K) ** 2 + H;
        const sx = toSx(x);
        if (py === 0) ctx.moveTo(sx, py);
        else ctx.lineTo(sx, py);
      }
      ctx.stroke();
    } else if (tpl.id === 'parab-y') {
      ctx.beginPath();
      for (let px = 0; px <= w; px += 2) {
        const x = xMin + (px / w) * (xMax - xMin);
        const y = A * (x - H) ** 2 + K;
        const sy = toSy(y);
        if (px === 0) ctx.moveTo(px, sy);
        else ctx.lineTo(px, sy);
      }
      ctx.stroke();
    } else if (tpl.id === 'circle' || tpl.id === 'ellipse') {
      const rx = tpl.id === 'circle' ? Math.abs(R) : Math.abs(A);
      const ry = tpl.id === 'circle' ? Math.abs(R) : Math.abs(B);
      ctx.beginPath();
      for (let i = 0; i <= 90; i += 1) {
        const th = (i / 90) * Math.PI * 2;
        const x = H + rx * Math.cos(th);
        const y = K + ry * Math.sin(th);
        if (i === 0) ctx.moveTo(toSx(x), toSy(y));
        else ctx.lineTo(toSx(x), toSy(y));
      }
      ctx.closePath();
      ctx.stroke();
    } else if (tpl.id === 'hyperbola') {
      const a = Math.abs(A) || 1, b = Math.abs(B) || 1;
      [-1, 1].forEach((branch) => {
        ctx.beginPath();
        for (let t = -2.2; t <= 2.2; t += 0.08) {
          const x = H + branch * a * Math.cosh(t);
          const y = K + b * Math.sinh(t);
          if (t === -2.2) ctx.moveTo(toSx(x), toSy(y));
          else ctx.lineTo(toSx(x), toSy(y));
        }
        ctx.stroke();
      });

      if (cc.gSolvInfo?.drawAsym) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1.2;
        const m = b / a;
        ctx.beginPath();
        ctx.moveTo(toSx(xMin), toSy(K + m * (xMin - H)));
        ctx.lineTo(toSx(xMax), toSy(K + m * (xMax - H)));
        ctx.moveTo(toSx(xMin), toSy(K - m * (xMin - H)));
        ctx.lineTo(toSx(xMax), toSy(K - m * (xMax - H)));
        ctx.stroke();
        ctx.restore();
      }
    }

    // Highlight G-Solv Focus / Vertex / Directrix / Center markers
    const info = cc.gSolvInfo;
    if (info) {
      ctx.save();
      ctx.strokeStyle = '#dc2626';
      ctx.fillStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      if (typeof info.drawLineX === 'number') {
        const sx = toSx(info.drawLineX);
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
      if (typeof info.drawLineY === 'number') {
        const sy = toSy(info.drawLineY);
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
      }
      const drawMarker = (mx, my) => {
        if (typeof mx !== 'number' || typeof my !== 'number') return;
        const sx = toSx(mx), sy = toSy(my);
        ctx.beginPath();
        ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };
      drawMarker(info.x, info.y);
      drawMarker(info.x2, info.y2);
      ctx.restore();
    }
  }

  /**
   * Section 3 (Task 37): Renders Statistical Scatter Plot (+ Regression Curve), Histogram, or Med-Box Plot
   */
  drawStatPlotCanvas() {
    const canvas = this.osViewportEl.querySelector('#cg-stat-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const l1 = (this.statLists[1] || []).filter(Number.isFinite);
    const l2 = (this.statLists[2] || []).filter(Number.isFinite);

    if (l1.length === 0) {
      ctx.fillStyle = '#b91c1c';
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.fillText('No Data in List 1', 80, 56);
      return;
    }

    if (this.statPlotType === 'box') {
      const s = computeOneVarStats(l1);
      if (!s) return;
      const pad = Math.max(1, (s.maxX - s.minX) * 0.15);
      const xMin = s.minX - pad, xMax = s.maxX + pad;
      const toSx = (v) => 16 + ((v - xMin) / (xMax - xMin || 1)) * (w - 32);

      // Bottom axis
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(12, h - 18);
      ctx.lineTo(w - 12, h - 18);
      ctx.stroke();

      const sxMin = toSx(s.minX), sxQ1 = toSx(s.q1), sxMed = toSx(s.med), sxQ3 = toSx(s.q3), sxMax = toSx(s.maxX);
      const cy = 48, boxH = 34;

      ctx.strokeStyle = '#0f172a';
      ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
      ctx.lineWidth = 1.8;

      // Whiskers
      ctx.beginPath();
      ctx.moveTo(sxMin, cy - 10);
      ctx.lineTo(sxMin, cy + 10);
      ctx.moveTo(sxMin, cy);
      ctx.lineTo(sxQ1, cy);
      ctx.moveTo(sxQ3, cy);
      ctx.lineTo(sxMax, cy);
      ctx.moveTo(sxMax, cy - 10);
      ctx.lineTo(sxMax, cy + 10);
      ctx.stroke();

      // Box [Q1..Q3] + Median line
      ctx.fillRect(sxQ1, cy - boxH / 2, Math.max(2, sxQ3 - sxQ1), boxH);
      ctx.strokeRect(sxQ1, cy - boxH / 2, Math.max(2, sxQ3 - sxQ1), boxH);
      ctx.beginPath();
      ctx.strokeStyle = '#dc2626';
      ctx.moveTo(sxMed, cy - boxH / 2);
      ctx.lineTo(sxMed, cy + boxH / 2);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 9.5px "JetBrains Mono", monospace';
      ctx.fillText(`Min:${s.minX}  Q1:${s.q1}  Med:${s.med}  Q3:${s.q3}  Max:${s.maxX}`, 10, h - 5);
      return;
    }

    if (this.statPlotType === 'hist') {
      const minV = Math.min(...l1), maxV = Math.max(...l1);
      const binsCount = Math.min(7, Math.max(4, Math.ceil(Math.sqrt(l1.length))));
      const span = Math.max(1, maxV - minV);
      const binW = span / binsCount;
      const counts = new Array(binsCount).fill(0);
      l1.forEach((v) => {
        const idx = Math.min(binsCount - 1, Math.floor((v - minV) / binW));
        counts[idx] += 1;
      });
      const maxC = Math.max(1, ...counts);

      const chartLeft = 24, chartRight = w - 14, chartBottom = h - 18, chartTop = 12;
      const barPxW = (chartRight - chartLeft) / binsCount;

      ctx.strokeStyle = '#0f172a';
      ctx.fillStyle = 'rgba(13, 148, 136, 0.45)';
      ctx.lineWidth = 1.5;

      counts.forEach((c, i) => {
        const bh = (c / maxC) * (chartBottom - chartTop);
        const bx = chartLeft + i * barPxW;
        const by = chartBottom - bh;
        ctx.fillRect(bx, by, barPxW - 2, bh);
        ctx.strokeRect(bx, by, barPxW - 2, bh);
      });

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 9.5px "JetBrains Mono", monospace';
      ctx.fillText(`Histogram List 1 (${binsCount} bins, max freq=${maxC})`, 14, h - 4);
      return;
    }

    // Default: Scatter Plot (List 1 vs List 2) + Optional Active Regression Curve Overlay!
    const n = Math.min(l1.length, l2.length);
    if (n === 0) return;
    const xs = l1.slice(0, n), ys = l2.slice(0, n);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const padX = Math.max(1, (maxX - minX) * 0.18);
    const padY = Math.max(1, (maxY - minY) * 0.18);
    const x0 = minX - padX, x1 = maxX + padX;
    const y0 = minY - padY, y1 = maxY + padY;

    const toSx = (x) => 16 + ((x - x0) / (x1 - x0 || 1)) * (w - 32);
    const toSy = (y) => h - 18 - ((y - y0) / (y1 - y0 || 1)) * (h - 28);

    // Axes box
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.strokeRect(16, 10, w - 32, h - 28);

    // Regression overlay if active
    const reg = this.statActiveReg || computeRegressionModel(xs, ys, 'linear');
    if (reg && typeof reg.evalFn === 'function') {
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      let started = false;
      for (let px = 16; px <= w - 16; px += 2) {
        const xv = x0 + ((px - 16) / (w - 32)) * (x1 - x0);
        const yv = reg.evalFn(xv);
        if (Number.isFinite(yv)) {
          const sy = toSy(yv);
          if (sy >= 8 && sy <= h - 16) {
            if (!started) { ctx.moveTo(px, sy); started = true; }
            else ctx.lineTo(px, sy);
          }
        }
      }
      ctx.stroke();
    }

    // Scatter points (Casio square markers)
    ctx.fillStyle = '#1d4ed8';
    ctx.strokeStyle = '#0f172a';
    for (let i = 0; i < n; i += 1) {
      const sx = toSx(xs[i]), sy = toSy(ys[i]);
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
      ctx.strokeRect(sx - 3, sy - 3, 6, 6);
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 9.5px "JetBrains Mono", monospace';
    ctx.fillText(`Scatter L1×L2 (${reg ? reg.formula : 'n=' + n})`, 16, h - 4);
  }

  /**
   * Section 3 (Task 37): Recursive Spreadsheet Cell & Range Formula Evaluator
   * Supports `=SUM(A1:B4)`, `=MEAN(A1:A5)`, `=MIN(...)`, `=MAX(...)`, and cell arithmetic `=A1*2+B1`
   */
  evalSpreadsheetCell(cellId, visited = new Set()) {
    const id = String(cellId).toUpperCase();
    const raw = this.sheetRaw[id];
    if (raw === undefined || raw === '') return '';
    const str = String(raw).trim();
    if (!str.startsWith('=')) {
      const num = Number(str);
      return Number.isFinite(num) ? String(num) : str;
    }

    if (visited.has(id)) return 'CIRC!';
    visited.add(id);

    const expandRangeValues = (rangeStr) => {
      const m = /^([A-F])(\d+):([A-F])(\d+)$/i.exec(rangeStr.trim());
      if (!m) return [];
      const c1 = m[1].toUpperCase().charCodeAt(0) - 65;
      const r1 = parseInt(m[2], 10);
      const c2 = m[3].toUpperCase().charCodeAt(0) - 65;
      const r2 = parseInt(m[4], 10);
      const vals = [];
      for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c += 1) {
        for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r += 1) {
          const subId = `${String.fromCharCode(65 + c)}${r}`;
          const v = Number(this.evalSpreadsheetCell(subId, new Set(visited)));
          if (Number.isFinite(v)) vals.push(v);
        }
      }
      return vals;
    };

    let expr = str.slice(1).trim();

    expr = expr.replace(/\b(SUM|MEAN|AVG|MIN|MAX)\(\s*([A-F]\d+:[A-F]\d+)\s*\)/gi, (_, fn, rng) => {
      const arr = expandRangeValues(rng);
      if (arr.length === 0) return '0';
      const u = fn.toUpperCase();
      if (u === 'SUM') return String(arr.reduce((a, b) => a + b, 0));
      if (u === 'MEAN' || u === 'AVG') return String(arr.reduce((a, b) => a + b, 0) / arr.length);
      if (u === 'MIN') return String(Math.min(...arr));
      if (u === 'MAX') return String(Math.max(...arr));
      return '0';
    });

    expr = expr.replace(/\b([A-F])(\d{1,2})\b/gi, (_, col, row) => {
      const refId = `${col.toUpperCase()}${row}`;
      const v = Number(this.evalSpreadsheetCell(refId, new Set(visited)));
      return Number.isFinite(v) ? `(${v})` : '0';
    });

    try {
      const res = this.evaluateMathString(expr);
      return Number.isFinite(res) ? String(Number(res.toPrecision(8))) : 'ERR';
    } catch (_) {
      return 'ERR';
    }
  }

  buildTableXArray() {
    const tc = this.tableConfig;
    const step = Math.abs(tc.step) > 1e-6 ? Math.abs(tc.step) : 1;
    const lo = Math.min(tc.start, tc.end);
    const hi = Math.max(tc.start, tc.end);
    const out = [];
    for (let x = lo; x <= hi + 1e-9 && out.length < 50; x += step) {
      out.push(Number(x.toPrecision(8)));
    }
    return out;
  }

  computeRecursionTerms() {
    const rc = this.recurConfig;
    const n0 = Math.max(0, Math.round(rc.nStart));
    const n1 = Math.max(n0, Math.min(n0 + 40, Math.round(rc.nEnd)));
    const rows = [];
    let sum = 0;

    let prev1 = rc.a1;
    let prev2 = rc.a2;

    const evalRecExpr = (rawStr, nVal, anVal, an1Val) => {
      const clean = String(rawStr)
        .replace(/\ban1\b/gi, `(${an1Val})`)
        .replace(/\ban\b/gi, `(${anVal})`)
        .replace(/\bn\b/gi, `(${nVal})`);
      return this.evaluateMathString(clean);
    };

    for (let n = n0; n <= n1; n += 1) {
      let an = 0;
      if (rc.type === 'an') {
        try {
          an = evalRecExpr(rc.exprAn, n, 0, 0);
        } catch (_) {
          an = 0;
        }
      } else if (rc.type === 'an+1') {
        if (n === n0) {
          an = rc.a1;
        } else {
          try {
            an = evalRecExpr(rc.exprAn1, n - 1, prev1, 0);
          } catch (_) {
            an = 0;
          }
        }
        prev1 = an;
      } else {
        // 3-Term Fibonacci-style recurrence: a_{n+2} = f(a_{n+1}, a_n, n)
        if (n === n0) {
          an = rc.a1;
        } else if (n === n0 + 1) {
          an = rc.a2;
        } else {
          try {
            an = evalRecExpr(rc.exprAn2, n - 2, prev1, prev2);
          } catch (_) {
            an = 0;
          }
          prev1 = prev2;
          prev2 = an;
        }
      }
      sum += an;
      rows.push({ n, an, sum });
    }
    return rows;
  }

  drawTableOrRecursionCanvas(mode) {
    const canvas = this.osViewportEl.querySelector('#cg-table-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (mode === 'recur' && this.recurConfig.plotMode === 'web' && this.recurConfig.type === 'an+1') {
      // Cobweb Phase Plot for a_{n+1} = f(a_n) against y = x!
      const terms = this.computeRecursionTerms();
      const vals = terms.map((t) => t.an).filter(Number.isFinite);
      const minV = Math.min(0, ...vals) - 1;
      const maxV = Math.max(5, ...vals) + 1;
      const toSx = (v) => 16 + ((v - minV) / (maxV - minV || 1)) * (w - 32);
      const toSy = (v) => h - 14 - ((v - minV) / (maxV - minV || 1)) * (h - 24);

      // Diagonal y = x line
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(toSx(minV), toSy(minV));
      ctx.lineTo(toSx(maxV), toSy(maxV));
      ctx.stroke();

      // Curve y = f(x)
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let px = 16; px <= w - 16; px += 3) {
        const xv = minV + ((px - 16) / (w - 32)) * (maxV - minV);
        const clean = String(this.recurConfig.exprAn1)
          .replace(/\ban\b/gi, `(${xv})`)
          .replace(/\bn\b/gi, '1');
        try {
          const yv = this.evaluateMathString(clean);
          if (px === 16) ctx.moveTo(px, toSy(yv));
          else ctx.lineTo(px, toSy(yv));
        } catch (_) {}
      }
      ctx.stroke();

      // Red Cobweb Staircase
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (vals.length >= 2) {
        ctx.moveTo(toSx(vals[0]), toSy(0));
        for (let i = 0; i < vals.length - 1; i += 1) {
          ctx.lineTo(toSx(vals[i]), toSy(vals[i + 1]));
          ctx.lineTo(toSx(vals[i + 1]), toSy(vals[i + 1]));
        }
      }
      ctx.stroke();
      return;
    }

    // Standard Discrete / Connected Table or Sequence Plot
    let pts = [];
    if (mode === 'recur') {
      pts = this.computeRecursionTerms().map((t) => ({ x: t.n, y: t.an }));
    } else {
      const xs = this.tableConfig.customXList || this.buildTableXArray();
      pts = xs.map((x) => {
        const savedX = this.vars.X;
        this.vars.X = x;
        let y = 0;
        try {
          y = this.evaluateMathString(this.tableConfig.Y1);
        } catch (_) {}
        this.vars.X = savedX;
        return { x, y };
      });
    }

    const valid = pts.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    if (valid.length === 0) return;
    const minX = Math.min(...valid.map((p) => p.x)) - 0.5;
    const maxX = Math.max(...valid.map((p) => p.x)) + 0.5;
    const minY = Math.min(0, ...valid.map((p) => p.y)) - 1;
    const maxY = Math.max(1, ...valid.map((p) => p.y)) + 1;
    const toSx = (x) => 16 + ((x - minX) / (maxX - minX || 1)) * (w - 32);
    const toSy = (y) => h - 14 - ((y - minY) / (maxY - minY || 1)) * (h - 24);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, toSy(0));
    ctx.lineTo(w - 12, toSy(0));
    ctx.stroke();

    if (mode === 'table' && this.tableConfig.plotConnected) {
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      valid.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(toSx(p.x), toSy(p.y));
        else ctx.lineTo(toSx(p.x), toSy(p.y));
      });
      ctx.stroke();
    }

    ctx.fillStyle = '#dc2626';
    valid.forEach((p) => {
      ctx.fillRect(toSx(p.x) - 2.5, toSy(p.y) - 2.5, 5, 5);
    });
  }

  runCasioBasicProgram(prgmIdx = 0) {
    const bn = this.baseNState;
    const prgm = bn.programs[prgmIdx] || bn.programs[0];
    if (!prgm) return;

    this.vars.A = Number(bn.prgmInputs.A) || 0;
    this.vars.B = Number(bn.prgmInputs.B) || 0;
    this.vars.C = Number(bn.prgmInputs.C) || 0;

    const outputs = [];
    const statements = prgm.code.split(':').map((s) => s.trim()).filter(Boolean);

    statements.forEach((stmt) => {
      if (/^\?\s*→\s*([A-Z])$/i.test(stmt)) return;

      const isPrint = stmt.endsWith('◢');
      const cleanStmt = isPrint ? stmt.slice(0, -1).trim() : stmt;

      const assignMatch = /^(.+?)\s*→\s*([A-Z])$/i.exec(cleanStmt);
      if (assignMatch) {
        const exprPart = assignMatch[1];
        const targetVar = assignMatch[2].toUpperCase();
        try {
          const val = this.evaluateMathString(exprPart);
          if (Number.isFinite(val)) {
            this.vars[targetVar] = Number(val.toPrecision(8));
            if (isPrint) {
              outputs.push({ label: targetVar, val: this.vars[targetVar] });
            }
          }
        } catch (_) {}
      } else if (isPrint) {
        try {
          const val = this.evaluateMathString(cleanStmt);
          if (Number.isFinite(val)) {
            outputs.push({ label: cleanStmt, val: Number(val.toPrecision(8)) });
          }
        } catch (_) {}
      }
    });

    bn.prgmOutputs = outputs;
  }

  sampleEconSensorToLists() {
    const ec = this.econState;
    const sensor = ec.sensors[ec.sensorIdx] || ec.sensors[0];
    const count = Math.max(5, Math.min(100, Math.round(ec.samples || 40)));
    const dt = Math.max(0.01, Number(ec.dt) || 0.1);

    const tList = [];
    const yList = [];

    for (let i = 0; i < count; i += 1) {
      const t = Number((i * dt).toFixed(4));
      const expr = sensor.formula.replace(/\bt\b/g, `(${t})`);
      let y = 0;
      try {
        y = this.evaluateMathString(expr);
      } catch (_) {}
      if (ec.noise) {
        y += (Math.random() - 0.5) * 0.12;
      }
      tList.push(t);
      yList.push(Number(y.toFixed(4)));
    }

    this.statLists[1] = tList;
    this.statLists[2] = yList;
  }

  drawEconOscilloscopeCanvas() {
    const canvas = this.osViewportEl.querySelector('#cg-econ-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const ts = this.statLists[1] || [];
    const ys = this.statLists[2] || [];
    const n = Math.min(ts.length, ys.length);
    if (n < 2) return;

    const minT = Math.min(...ts), maxT = Math.max(...ts);
    const minY = Math.min(0, ...ys), maxY = Math.max(1, ...ys);
    const padY = Math.max(0.2, (maxY - minY) * 0.15);
    const y0 = minY - padY, y1 = maxY + padY;

    const toSx = (t) => 14 + ((t - minT) / (maxT - minT || 1)) * (w - 28);
    const toSy = (y) => h - 18 - ((y - y0) / (y1 - y0 || 1)) * (h - 26);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, toSy(0));
    ctx.lineTo(w - 10, toSy(0));
    ctx.stroke();

    ctx.strokeStyle = '#9333ea';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < n; i += 1) {
      const sx = toSx(ts[i]), sy = toSy(ys[i]);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.fillStyle = '#1d4ed8';
    for (let i = 0; i < n; i += 1) {
      ctx.fillRect(toSx(ts[i]) - 2, toSy(ys[i]) - 2, 4, 4);
    }
  }

  exportCalculatorMemoryJSON() {
    const payload = {
      calculator: 'OmniBoard fx-CG50 PRIZM',
      exportedAt: new Date().toISOString(),
      vars: this.vars,
      matrices: this.matrices,
      vectors: this.vectors,
      statLists: this.statLists,
      sheetRaw: this.sheetRaw,
      eActState: this.eActState,
      programs: this.baseNState.programs
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'omniboard-fxcg50-memory.cg50.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (this.onToast) {
      this.onToast('⬇️ Exported fx-CG50 Memory Backup (.cg50.json)');
    }
  }

  importCalculatorMemoryJSON() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json';
    inp.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(String(ev.target.result));
          if (data.vars) Object.assign(this.vars, data.vars);
          if (data.matrices) Object.assign(this.matrices, data.matrices);
          if (data.vectors) Object.assign(this.vectors, data.vectors);
          if (data.statLists) Object.assign(this.statLists, data.statLists);
          if (data.sheetRaw) this.sheetRaw = data.sheetRaw;
          if (data.eActState) this.eActState = data.eActState;
          if (Array.isArray(data.programs)) this.baseNState.programs = data.programs;
          this.renderOSDisplay();
          if (this.onToast) {
            this.onToast('⬆️ Restored fx-CG50 Calculator Memories!');
          }
        } catch (_) {}
      };
      reader.readAsText(file);
    });
    inp.click();
  }

  stampStatListsAsBoardTable() {
    const l1 = this.statLists[1] || [];
    const l2 = this.statLists[2] || [];
    const numRows = Math.min(12, Math.max(2, Math.max(l1.length, l2.length) + 1));
    const cellsData = ['List 1 (X)', 'List 2 (Y)'];
    for (let r = 0; r < numRows - 1; r += 1) {
      cellsData.push(
        l1[r] !== undefined ? String(l1[r]) : '',
        l2[r] !== undefined ? String(l2[r]) : ''
      );
    }
    const tableObj = this.boardManager.spawnDefaultTable();
    if (tableObj && tableObj.tableMeta) {
      tableObj.tableMeta.rows = numRows;
      tableObj.tableMeta.cols = 2;
      tableObj.tableMeta.cellsData = cellsData;
      this.boardManager.openTableCellEditor(tableObj, 0, 0);
      this.boardManager.closeTableCellEditor(true);
      if (this.onToast) {
        this.onToast('Stamped Stat List 1 & List 2 onto Board as an Interactive Table!');
      }
    }
  }

  applySystemScreenTheme() {
    const screenEl = this.winEl?.querySelector('.cg-lcd-screen');
    if (!screenEl) return;
    const sy = this.sysState;
    const theme = sy.themes[sy.themeIdx] || sy.themes[0];
    screenEl.style.background = theme.bg;
    screenEl.style.color = theme.fg;
    const contrastScale = 0.76 + (sy.contrast / 10) * 0.34;
    screenEl.style.filter = `contrast(${contrastScale.toFixed(2)})`;
  }

  evaluateMathString(rawExpr) {
    const ang = this.setupSettings?.angle || this.angleUnit;
    let toRad = (v) => v;
    let fromRad = (v) => v;
    if (ang === 'Deg') {
      toRad = (v) => (v * Math.PI) / 180;
      fromRad = (v) => (v * 180) / Math.PI;
    } else if (ang === 'Gra') {
      toRad = (v) => (v * Math.PI) / 200;
      fromRad = (v) => (v * 200) / Math.PI;
    }

    const sinDeg = (deg) => {
      const d = ((deg % 360) + 360) % 360;
      if (d === 0 || d === 180) return 0;
      if (d === 90) return 1;
      if (d === 270) return -1;
      if (d === 30 || d === 150) return 0.5;
      if (d === 210 || d === 330) return -0.5;
      if (d === 45 || d === 135) return 1 / Math.SQRT2;
      if (d === 225 || d === 315) return -1 / Math.SQRT2;
      if (d === 60 || d === 120) return Math.sqrt(3) / 2;
      if (d === 240 || d === 300) return -Math.sqrt(3) / 2;
      return Math.sin((deg * Math.PI) / 180);
    };

    const cosDeg = (deg) => {
      const d = ((deg % 360) + 360) % 360;
      if (d === 90 || d === 270) return 0;
      if (d === 0) return 1;
      if (d === 180) return -1;
      if (d === 60 || d === 300) return 0.5;
      if (d === 120 || d === 240) return -0.5;
      if (d === 45 || d === 315) return 1 / Math.SQRT2;
      if (d === 135 || d === 225) return -1 / Math.SQRT2;
      if (d === 30 || d === 330) return Math.sqrt(3) / 2;
      if (d === 150 || d === 210) return -Math.sqrt(3) / 2;
      return Math.cos((deg * Math.PI) / 180);
    };

    const tanDeg = (deg) => {
      const d = ((deg % 180) + 180) % 180;
      if (d === 0) return 0;
      if (d === 90) return Infinity;
      if (d === 45) return 1;
      if (d === 135) return -1;
      if (d === 30) return 1 / Math.sqrt(3);
      if (d === 150) return -1 / Math.sqrt(3);
      if (d === 60) return Math.sqrt(3);
      if (d === 120) return -Math.sqrt(3);
      return Math.tan((deg * Math.PI) / 180);
    };

    let expr = String(rawExpr)
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-')
      .replace(/π/g, 'pi');

    // Casio degree suffix: 90° is 90 in Deg mode, π/2 in Rad mode, 100 grads in Gra mode.
    const degreeScale = ang === 'Deg' ? 1 : ang === 'Gra' ? 10 / 9 : Math.PI / 180;
    expr = expr.replace(/(\d+(?:\.\d+)?)\s*°/g, (_m, n) => `(${n}*${degreeScale})`);

    // Convert \mixed{w}{n}{d} into (w + (n)/(d))
    while (expr.includes('\\mixed{')) {
      const prev = expr;
      expr = expr.replace(/\\mixed\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g, (match, w, n, d) => {
        if (!n.trim() || !d.trim()) throw new Error('Syntax ERROR');
        return `(${w || 0} + (${n})/(${d}))`;
      });
      if (expr === prev) break;
    }

    // Convert \frac{n}{d} into ((n)/(d))
    while (expr.includes('\\frac{')) {
      const prev = expr;
      expr = expr.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (match, n, d) => {
        if (!n.trim() || !d.trim()) throw new Error('Syntax ERROR');
        return `((${n})/(${d}))`;
      });
      if (expr === prev) break;
    }

    // Convert natural textbook template macros into evaluator calls.
    // Empty template boxes are a Syntax ERROR (same as pressing EXE on a blank box).
    while (/\\logbase\{/.test(expr)) {
      const prev = expr;
      expr = expr.replace(/\\logbase\{([^{}]*)\}\{([^{}]*)\}/g, (_m, base, arg) => {
        if (!base.trim() || !arg.trim()) throw new Error('Syntax ERROR');
        return `log(${base}, ${arg})`;
      });
      if (expr === prev) break;
    }
    while (/\\int\{/.test(expr)) {
      const prev = expr;
      expr = expr.replace(/\\int\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g, (_m, lo, hi, body) => {
        if (!lo.trim() || !hi.trim() || !body.trim()) throw new Error('Syntax ERROR');
        return `__integrate((X)=>${body}, ${lo}, ${hi})`;
      });
      if (expr === prev) break;
    }
    while (/\\deriv\{/.test(expr)) {
      const prev = expr;
      expr = expr.replace(/\\deriv\{([^{}]*)\}\{([^{}]*)\}/g, (_m, at, body) => {
        if (!at.trim() || !body.trim()) throw new Error('Syntax ERROR');
        return `__deriv((X)=>${body}, ${at})`;
      });
      if (expr === prev) break;
    }
    while (/\\sum\{/.test(expr)) {
      const prev = expr;
      expr = expr.replace(/\\sum\{([^{}]*)\}\{([^{}]*)\}\{([^{}]*)\}/g, (_m, lo, hi, body) => {
        if (!lo.trim() || !hi.trim() || !body.trim()) throw new Error('Syntax ERROR');
        return `__sum((X)=>${body}, ${lo}, ${hi})`;
      });
      if (expr === prev) break;
    }

    // Convert Casio mixed fractions `2_3/8` into `(2 + (3)/(8))`
    expr = expr
      .replace(/(\d+)_(\d+)\/(\d+)/g, '($1 + ($2)/($3))')
      .replace(/(\d+|\([^()]+\))!/g, '__fact($1)')
      .replace(/(\d+(?:\.\d+)?)%/g, '($1*0.01)')
      .replace(/\bderiv2\(\s*([^,]+)\s*,\s*([^)]+)\)/gi, '__deriv2((X)=>$1, $2)')
      .replace(/\bderiv\(\s*([^,]+)\s*,\s*([^)]+)\)/gi, '__deriv((X)=>$1, $2)')
      .replace(/\bintegrate\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\)/gi, '__integrate((X)=>$1, $2, $3)')
      .replace(/\bsum\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\)/gi, '__sum((X)=>$1, $2, $3)')
      .replace(/\^/g, '**');

    // Unary minus handling: `--` is addition (5−(−)3), negative exponent needs parentheses,
    // and `-a**b` means -(a**b) (Casio: −3² = −9), not JS's SyntaxError.
    expr = expr
      .replace(/--/g, '+')
      .replace(/(^|[=(,+\-*/])\s*-\s*(\d+(?:\.\d+)?)\*\*(\d+(?:\.\d+)?)/g, '$1-($2**$3)')
      .replace(/\*\*([+-])\s*(\d+(?:\.\d+)?)/g, '**($1$2)');

    // Substitute Casio Scientific Constants (sorted descending by length to prevent partial replacement)
    const sortedConstants = [
      ...CASIO_CONSTANTS,
      { sym: 'c₀', val: 299792458 },
      { sym: 'ε₀', val: 8.8541878128e-12 },
      { sym: 'μ₀', val: 1.25663706212e-6 },
      { sym: 'Z₀', val: 376.730313668 },
      { sym: 'Φ₀', val: 2.067833848e-15 },
      { sym: 'G₀', val: 7.748091729e-5 },
      { sym: 'a₀', val: 5.29177210903e-11 },
      { sym: 'c₁', val: 3.741771852e-16 },
      { sym: 'c₂', val: 0.01438776877 }
    ].sort((a, b) => b.sym.length - a.sym.length);

    // Auto-insert multiplication before constants/variables if preceded by digit or closing parenthesis
    // Infix combinator operators: 10 nCr 3, 10 nCr(3) and 10nCr(3 -> nCr(10, 3)
    expr = expr.replace(
      /(\d+(?:\.\d+)?|\([^()]*\))\s*(nCr|nPr)\s*(?:\(\s*([^()]*)\s*\)?|(\d+(?:\.\d+)?|\([^()]*\)))/g,
      (_m, a, op, b1, b2) => `${op}(${a}, ${b1 !== undefined ? b1 : b2})`
    );
    expr = expr.replace(/(\d|\))(?=\s*(?:[a-zA-Z\u0370-\u03FF\u2100-\u214F_]+))/g, `$1${IMPLICIT_MUL_MARK}`);

    for (const c of sortedConstants) {
      const esc = c.sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?<![a-zA-Z0-9_\\u0370-\\u03FF\\u2100-\\u214F])${esc}(?![a-zA-Z0-9_\\u0370-\\u03FF\\u2100-\\u214F])`, 'g');
      expr = expr.replace(regex, `(${c.val})`);
    }

    // Auto-wrap bare function calls like sin45 -> sin(45), sqrt2 -> sqrt(2), ln10 -> ln(10)
    expr = expr.replace(
      /\b(sinh|cosh|tanh|asinh|acosh|atanh|sin|cos|tan|asin|acos|atan|sqrt|cbrt|ln|log10|log)(?![A-Za-z0-9_])\s*(\d+(?:\.\d+)?)/gi,
      '$1($2)'
    );

    // Auto-balance open parentheses e.g. sin(45 -> sin(45)
    const openP = (expr.match(/\(/g) || []).length;
    const closeP = (expr.match(/\)/g) || []).length;
    if (openP > closeP) {
      expr = expr + ')'.repeat(openP - closeP);
    }

    expr = expr
      .replace(/(?<![A-Za-z0-9_])(\d|\))(?=\s*(sinh|cosh|tanh|asinh|acosh|atanh|sin|cos|tan|asin|acos|atan|sqrt|cbrt|log10|log|ln|exp|abs|gcd|lcm|mod|int|intg|frac|rnd|ran|nPr|nCr|pi|Ans|[A-Z]|\())/g, `$1${IMPLICIT_MUL_MARK}`)
      .replace(/(pi|Ans|[A-Z]|\))(?=\s*(\d|\(|pi|Ans|[A-Z]))/g, `$1${IMPLICIT_MUL_MARK}`);

    expr = resolveImplicitProducts(expr);

    const context = {
      sin: (v) => (ang === 'Deg' ? sinDeg(v) : Math.sin(toRad(v))),
      cos: (v) => (ang === 'Deg' ? cosDeg(v) : Math.cos(toRad(v))),
      tan: (v) => (ang === 'Deg' ? tanDeg(v) : Math.tan(toRad(v))),
      asin: (v) => {
        if (ang === 'Deg') {
          if (Math.abs(v - 0.5) < 1e-9) return 30;
          if (Math.abs(v + 0.5) < 1e-9) return -30;
          if (Math.abs(Math.abs(v) - 1 / Math.SQRT2) < 1e-6) return v > 0 ? 45 : -45;
          if (Math.abs(Math.abs(v) - Math.sqrt(3) / 2) < 1e-6) return v > 0 ? 60 : -60;
          if (Math.abs(v - 1) < 1e-9) return 90;
          if (Math.abs(v + 1) < 1e-9) return -90;
          if (Math.abs(v) < 1e-9) return 0;
        }
        return fromRad(Math.asin(v));
      },
      acos: (v) => {
        if (ang === 'Deg') {
          if (Math.abs(v - 0.5) < 1e-9) return 60;
          if (Math.abs(v + 0.5) < 1e-9) return 120;
          if (Math.abs(Math.abs(v) - 1 / Math.SQRT2) < 1e-6) return v > 0 ? 45 : 135;
          if (Math.abs(Math.abs(v) - Math.sqrt(3) / 2) < 1e-6) return v > 0 ? 30 : 150;
          if (Math.abs(v - 1) < 1e-9) return 0;
          if (Math.abs(v + 1) < 1e-9) return 180;
          if (Math.abs(v) < 1e-9) return 90;
        }
        return fromRad(Math.acos(v));
      },
      atan: (v) => {
        if (ang === 'Deg') {
          if (Math.abs(v - 1) < 1e-9) return 45;
          if (Math.abs(v + 1) < 1e-9) return -45;
          if (Math.abs(Math.abs(v) - 1 / Math.sqrt(3)) < 1e-6) return v > 0 ? 30 : -30;
          if (Math.abs(Math.abs(v) - Math.sqrt(3)) < 1e-6) return v > 0 ? 60 : -60;
          if (Math.abs(v) < 1e-9) return 0;
        }
        return fromRad(Math.atan(v));
      },
      sinh: Math.sinh,
      cosh: Math.cosh,
      tanh: Math.tanh,
      asinh: Math.asinh,
      acosh: Math.acosh,
      atanh: Math.atanh,
      gcd,
      lcm: (a, b) => Math.abs(a * b) / (gcd(a, b) || 1),
      mod: (a, b) => ((a % b) + b) % b,
      int: Math.trunc,
      intg: Math.floor,
      frac: (v) => v - Math.trunc(v),
      rnd: (v, d = 0) => Number(v.toFixed(d)),
      ran: Math.random,
      RanNum: Math.random,
      sqrt: Math.sqrt,
      cbrt: Math.cbrt,
      log10: Math.log10,
      ln: Math.log,
      log: (a, b) => (b === undefined ? Math.log10(a) : Math.log(b) / Math.log(a)),
      exp: Math.exp,
      abs: Math.abs,
      nPr,
      nCr,
      __fact: factorial,
      __deriv: derivativeAt,
      __deriv2: secondDerivativeAt,
      __integrate: integrateDefinite,
      __sum: (fn, lo, hi) => {
        let s = 0;
        for (let k = Math.round(lo); k <= Math.round(hi); k += 1) s += fn(k);
        return s;
      },
      pi: Math.PI,
      e: Math.E,
      Ans: this.ansValue,
      ...this.vars
    };

    const keys = Object.keys(context);
    const vals = keys.map((k) => context[k]);
    // eslint-disable-next-line no-new-func
    const fn = new Function(...keys, `"use strict"; return (${expr});`);
    return fn(...vals);
  }

  /**
   * LaTeX for the result exactly as it is rendered on the calculator LCD:
   * follows Fix/Sci/Eng Number Format, decimal (S⇔D) results, and d/c vs ab/c
   * mixed-fraction display, with the same exact-fraction fallbacks as the screen.
   */
  getStampResultLatex(entry) {
    const disp = this.setupSettings?.display || 'Norm1';
    const mixed = this.fracDisplayMode === 'ab/c';
    const defaultNumeric = () => (this.activeModel === 'fx-991ex'
      ? numberStringToLatex(formatClassWizNumeric(entry.val).replace(/−/g, '-'))
      : formatDisplayNumberLatex(entry.val, disp));

    if (disp.startsWith('Fix') || disp.startsWith('Sci') || disp === 'Eng') {
      return formatDisplayNumberLatex(entry.val, disp);
    }
    if (entry.displayMode === 'dec') {
      return defaultNumeric();
    }
    const sym = trySymbolicSurdOrFractionHTML(entry.expr, entry.val, mixed);
    if (sym) return sym.latex;
    const f = decimalToFractionInfo(entry.val, 10000);
    if (f && f.exact && f.den > 1) {
      const sign = entry.val < 0 ? '-' : '';
      const absN = Math.abs(f.num);
      if (mixed && absN > f.den) {
        const whole = Math.floor(absN / f.den);
        const rem = absN % f.den;
        return rem > 0 ? `${sign}${whole}\\frac{${rem}}{${f.den}}` : `${sign}${whole}`;
      }
      return `${sign}\\frac{${absN}}{${f.den}}`;
    }
    return defaultNumeric();
  }

  async stampToBoard() {
    const activeCanvas = this.osViewportEl?.querySelector('canvas');
    if (activeCanvas && window.fabric) {
      const dataUrl = activeCanvas.toDataURL('image/png');
      window.fabric.Image.fromURL(dataUrl, (imgObj) => {
        if (!imgObj) return;
        const center = getViewportCenterWorld(this.canvas);
        const cx = Math.round(center.x - 160);
        const cy = Math.round(center.y - 60);
        imgObj.set({
          left: cx,
          top: cy,
          scaleX: 1.5,
          scaleY: 1.5
        });
        imgObj.__omniAllowSelect = true;
        this.canvas.add(imgObj);
        this.canvas.setActiveObject(imgObj);
        this.canvas.requestRenderAll();
        if (this.onToast) {
          this.onToast('Stamped fx-CG50 LCD Graph Plot onto Board!');
        }
      });
      return;
    }

    const last = this.historyEntries[this.historyEntries.length - 1];
    if (!last) {
      if (this.onToast) this.onToast('Nothing to stamp');
      return;
    }
    if (
      last.err ||
      last.errorText ||
      typeof last.val !== 'number' ||
      !Number.isFinite(last.val)
    ) {
      if (this.onToast) this.onToast('Cannot stamp an error result');
      return;
    }

    const exprTex = casioExprToLatex(last.expr);
    const resTex = this.getStampResultLatex(last);
    const fullLatex = `${exprTex} = ${resTex}`;
    const modelLabel = this.activeModel === 'fx-991ex' ? 'fx-991EX' : 'fx-CG50';

    const mathPlugin = this.app.features?.get('latex-math');
    if (mathPlugin) {
      mathPlugin.openMathModal(null);
      mathPlugin.setEditorLatexValue(fullLatex);
      await mathPlugin.commitMathToBoard();
      if (this.onToast) {
        this.onToast(`Stamped ${modelLabel} Calculation onto Board!`);
      }
    }
  }

  bindDragAnd8WayResize() {
    const headerEl = this.winEl.querySelector('[data-calc-drag-handle]');
    let dragState = null;

    headerEl?.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const rect = this.winEl.getBoundingClientRect();
      dragState = {
        mode: 'move',
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        initLeft: rect.left,
        initTop: rect.top
      };
      try {
        headerEl.setPointerCapture(e.pointerId);
      } catch (_) {}
    });

    this.winEl.querySelectorAll('[data-resize-dir]').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const rect = this.winEl.getBoundingClientRect();
        dragState = {
          mode: 'resize',
          dir: handle.getAttribute('data-resize-dir'),
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          initLeft: rect.left,
          initTop: rect.top,
          initW: rect.width,
          initH: rect.height
        };
        try {
          handle.setPointerCapture(e.pointerId);
        } catch (_) {}
      });
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;

      if (dragState.mode === 'move') {
        const nextL = Math.max(8, Math.min(window.innerWidth - 120, dragState.initLeft + dx));
        const nextT = Math.max(8, Math.min(window.innerHeight - 80, dragState.initTop + dy));
        this.winEl.style.left = `${Math.round(nextL)}px`;
        this.winEl.style.top = `${Math.round(nextT)}px`;
        return;
      }

      if (dragState.mode === 'resize') {
        const dir = dragState.dir;
        let newLeft = dragState.initLeft;
        let newTop = dragState.initTop;
        let newW = dragState.initW;
        let newH = dragState.initH;

        const simpleMode = this.calcMode === 'simple';
        const minW = simpleMode ? 280 : (this.activeModel === 'fx-991ex' ? 300 : 320);
        const maxW = Math.min(920, window.innerWidth - 16);
        const minH = simpleMode ? 440 : (this.activeModel === 'fx-991ex' ? 480 : 540);
        const maxH = Math.min(920, window.innerHeight - 16);

        if (dir.includes('e')) newW = Math.max(minW, Math.min(maxW, dragState.initW + dx));
        if (dir.includes('s')) newH = Math.max(minH, Math.min(maxH, dragState.initH + dy));
        if (dir.includes('w')) {
          const pw = Math.max(minW, Math.min(maxW, dragState.initW - dx));
          newLeft = dragState.initLeft + (dragState.initW - pw);
          newW = pw;
        }
        if (dir.includes('n')) {
          const ph = Math.max(minH, Math.min(maxH, dragState.initH - dy));
          newTop = dragState.initTop + (dragState.initH - ph);
          newH = ph;
        }

        Object.assign(this.winEl.style, {
          left: `${Math.round(newLeft)}px`,
          top: `${Math.round(newTop)}px`,
          width: `${Math.round(newW)}px`,
          height: `${Math.round(newH)}px`
        });
      }
      this.emitLiveCalculatorState(false);
    });

    const endDrag = (e) => {
      if (dragState && e.pointerId === dragState.pointerId) {
        dragState = null;
      }
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }
}

export function initScientificCalculator(omniApp) {
  return new ScientificCalculatorFeature(omniApp);
}

export default initScientificCalculator;