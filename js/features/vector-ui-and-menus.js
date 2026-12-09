/**
 * OmniBoard PWA — Section N Feature Plugin:
 * 1. Crisp Vector SVG Icon System (Replaces all UI emojis with 1.75px stroke SVGs)
 * 2. Consolidated Top-Bar "Appearance & Grid" Theme-Adaptive Popover Menu
 *    (Merges Board Theme, UI Theme, Grid Pattern, Grid Spacing & Line Thickness into 1 button)
 * 3. Custom Theme-Adaptive Popover Dropdowns for Line Start/End Arrowheads & Fonts
 * 4. Streamlined Main Dock + "+ More Tools" Overflow Popover Tray
 *    (Moves Graph, Table, Math, Web/YT, and Test Shapes into a clean Miro-style "+" tray)
 */
import { store } from '../core/state.js';
import { VECTOR_ICONS } from '../ui/vector-icons.js';

export const SVG_ICONS = {
  select: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/><path d="m13 13 6 6"/></svg>`,
  pan: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/><path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>`,
  zoom: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`,
  pen: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>`,
  ballpoint: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>`,
  calligraphy: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/></svg>`,
  highlighter: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>`,
  laser: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/><path d="m4.93 4.93 2.12 2.12"/><path d="m16.95 16.95 2.12 2.12"/><path d="m19.07 4.93-2.12 2.12"/><path d="m7.05 16.95-2.12 2.12"/></svg>`,
  eraser: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>`,
  arrows: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="19" x2="19" y2="5"/><polyline points="10 5 19 5 19 14"/></svg>`,
  shapes: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><circle cx="17.5" cy="6.5" r="3.5"/><polygon points="6.5 14 10 21 3 21"/><path d="M14 14h7v7h-7z"/></svg>`,
  text: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>`,
  table: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>`,
  graph: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="12" y1="3" x2="12" y2="21"/><polyline points="19 10 21 12 19 14"/><polyline points="10 5 12 3 14 5"/><path d="M4 16c4 0 4-8 8-8s4 8 8 8"/></svg>`,
  math: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 4H6l6 8-6 8h12"/></svg>`,
  web: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  sparkles: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/></svg>`,
  morePlus: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  undo: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>`,
  redo: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/></svg>`,
  fitPage: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`,
  grip: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/></svg>`,
  lock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  unlock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`,
  orientation: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  chevronDown: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
  pages: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/></svg>`,
  folder: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
  pdfImport: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/></svg>`,
  pdfExport: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  magnet: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/></svg>`,
  paletteGrid: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
  expand: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
  present: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
  trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  hud: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
  clone: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  infinite: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z"/></svg>`,
  contrast: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 0 0 20z" fill="currentColor"/></svg>`,
  ruler: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/></svg>`,
  scissors: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>`,
  lasso: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 22a5 5 0 0 1-2-4"/><path d="M3.3 14A6.8 6.8 0 0 1 2 10c0-4.4 4.5-8 10-8s10 3.6 10 8-4.5 8-10 8c-1.2 0-2.3-.2-3.4-.5"/><path d="M5 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/></svg>`,
  arcLine: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17c3-9 11-9 18-3"/><polyline points="16 9 21 14 15 17"/></svg>`,
  elbowLine: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18h8V6h8"/><polyline points="16 2 20 6 16 10"/></svg>`,
  plusCircle: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  rtTriangle: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="4 4 4 20 20 20"/></svg>`,
  isoTriangle: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 4 21 20 3 20"/></svg>`,
  rectShape: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="1"/></svg>`,
  circleShape: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/></svg>`,
  pentagon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 3 21 9.5 17.5 20 6.5 20 3 9.5"/></svg>`,
  hexagon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2 20 7 20 17 12 22 4 17 4 7"/></svg>`,
  polygon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 18 9 7 15 15 20 5"/><circle cx="4" cy="18" r="2"/><circle cx="20" cy="5" r="2"/></svg>`,
  cube3d: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  cylinder3d: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/></svg>`,
  cone3d: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><ellipse cx="12" cy="19" rx="8" ry="3"/><path d="M4 19L12 3l8 16"/></svg>`,
  pyramid3d: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2 2 19 12 22 22 19"/><line x1="12" y1="2" x2="12" y2="22"/></svg>`,
  sphere3d: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="9" ry="3.5"/></svg>`,
  outlineBox: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="4" width="16" height="16" rx="3"/></svg>`,
  filledBox: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="16" height="16" rx="3"/></svg>`,
  linkGroup: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="M10 6h4a2 2 0 0 1 2 2v6"/><path d="M14 18h-4a2 2 0 0 1-2-2v-6"/></svg>`,
  compass: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
  saveCheck: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`
};

function injectVectorUIStyles() {
  if (document.getElementById('omniboard-section-n-styles')) return;
  const style = document.createElement('style');
  style.id = 'omniboard-section-n-styles';
  style.textContent = `
    .dock-tool-btn .tool-icon,
    .dock-ctrl-btn,
    .top-pill-btn span:first-child,
    .ctx-btn .ctx-icon,
    .seg-pill-btn,
    .eraser-mode-btn,
    .pressure-pill-btn,
    .ctx-mini-btn,
    .options-mode-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
    }
    .seg-pill-btn svg,
    .eraser-mode-btn svg,
    .pressure-pill-btn svg,
    .ctx-mini-btn svg,
    .options-mode-badge svg {
      flex-shrink: 0;
    }

    /* Hide the 5 cluttered individual select wrappers in the top bar (now unified inside #omni-appearance-popover) */
    #top-bar .top-bar-center .top-pill-select-wrap {
      display: none !important;
    }

    /* Hide the standalone Snap / Frame / Expand Canvas buttons — now unified inside the View dropdown */
    #top-bar #btn-toggle-magnetic-snap,
    #top-bar #btn-toggle-canvas-frame,
    #top-bar #btn-expand-canvas {
      display: none !important;
    }

    /* Hide #btn-seed-demo and the 3 items moved into the Top-Bar Hamburger Menu */
    #btn-seed-demo,
    #top-bar #btn-top-import-pdf,
    #top-bar #btn-top-export-pdf,
    #top-bar #btn-toggle-hud {
      display: none !important;
    }

    /* Section D: Top-Bar Hamburger Dropdown Menu & Preference Studio */
    .omni-hamburger-dropdown {
      position: fixed;
      top: 54px;
      right: 12px;
      width: 320px;
      max-height: calc(100vh - 68px);
      overflow-y: auto;
      background: var(--bg-panel);
      border: 1.5px solid var(--border-subtle);
      border-radius: 16px;
      padding: 10px;
      z-index: 9350;
      display: flex;
      flex-direction: column;
      gap: 6px;
      box-shadow: 0 20px 48px rgba(0, 0, 0, 0.62);
      backdrop-filter: blur(16px);
      box-sizing: border-box;
    }
    .omni-hamburger-dropdown.hidden {
      display: none !important;
    }

    .omni-pref-group {
      background: rgba(15, 23, 42, 0.45);
      border: 1px solid var(--border-subtle);
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .omni-pref-header-btn {
      background: rgba(30, 41, 59, 0.72);
      color: var(--text-primary);
      border: none;
      padding: 8px 12px;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      text-align: left;
      transition: background 0.12s ease;
    }
    .omni-pref-header-btn:hover {
      background: rgba(56, 189, 248, 0.16);
    }
    .omni-pref-group.open .omni-pref-header-btn {
      background: rgba(37, 99, 235, 0.24);
      color: #38bdf8;
      border-bottom: 1px solid var(--border-subtle);
    }
    .omni-pref-chevron {
      font-size: 11px;
      color: var(--text-secondary);
      transition: transform 0.15s ease;
    }
    .omni-pref-group.open .omni-pref-chevron {
      transform: rotate(180deg);
      color: #38bdf8;
    }
    .omni-pref-body {
      display: none;
      flex-direction: column;
      gap: 8px;
      padding: 10px;
    }
    .omni-pref-group.open .omni-pref-body {
      display: flex;
    }
    .omni-pref-subheading {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #38bdf8;
      padding-bottom: 2px;
    }
    .omni-pref-features-body {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 5px;
    }
    .omni-pref-features-body .omni-more-tray-item {
      font-size: 11px;
      padding: 6px 7px;
    }
    .omni-hamburger-item {
      background: rgba(255, 255, 255, 0.03);
      color: var(--text-primary);
      border: 1px solid var(--border-subtle);
      border-radius: 9px;
      padding: 8px 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      transition: all 0.12s ease;
    }
    .omni-hamburger-item:hover {
      background: rgba(56, 189, 248, 0.15);
      border-color: rgba(56, 189, 248, 0.45);
    }
    .omni-hamburger-item-left {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .omni-hamburger-badge {
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 800;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.35);
      color: #38bdf8;
    }

    /* Consolidated Appearance & Grid Popover Card */
    .omni-appearance-popover {
      position: fixed;
      top: 54px;
      left: 50%;
      transform: translateX(-50%);
      width: min(480px, 95vw);
      background: var(--bg-panel);
      border: 1.5px solid var(--border-subtle);
      border-radius: 18px;
      padding: 14px 16px;
      z-index: 9360;
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(16px);
    }

    .omni-pop-section {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .omni-pop-label-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10.5px;
      font-weight: 800;
      color: var(--text-secondary);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .omni-pop-grid-chips {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
    }

    .omni-pop-grid-chips.cols-4 {
      grid-template-columns: repeat(4, 1fr);
    }

    .omni-pop-grid-chips.cols-2 {
      grid-template-columns: repeat(2, 1fr);
    }

    .omni-pop-view-chip {
      justify-content: space-between;
      padding: 7px 10px;
    }

    .omni-pop-view-chip .omni-pop-chip-state {
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.04em;
      opacity: 0.85;
    }

    .omni-pop-view-chip.active .omni-pop-chip-state {
      opacity: 1;
    }

    .omni-pop-chip {
      background: var(--bg-pill);
      color: var(--text-secondary);
      border: 1px solid var(--border-subtle);
      border-radius: 9px;
      padding: 6px 8px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: all 0.12s ease;
      white-space: nowrap;
    }

    .omni-pop-chip:hover {
      color: var(--text-primary);
      border-color: rgba(56, 189, 248, 0.45);
    }

    .omni-pop-chip.active {
      background: var(--accent-blue);
      border-color: var(--accent-blue);
      color: #ffffff;
      box-shadow: 0 3px 10px rgba(37, 99, 235, 0.35);
    }

    .omni-theme-dot {
      width: 11px;
      height: 11px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.45);
      flex-shrink: 0;
    }

    /* Hide Spawn Test Shapes from the main dock as well */
    #btn-dock-test-shapes {
      display: none !important;
    }

    /* Section E: 4 Collapsible Pop-Out Groups inside the + More Tools Tray */
    .omni-more-tools-tray {
      position: fixed;
      width: min(440px, 95vw);
      max-height: calc(100vh - 72px);
      overflow-y: auto;
      background: var(--bg-panel);
      border: 1.5px solid var(--border-subtle);
      border-radius: 16px;
      padding: 8px 10px;
      z-index: 660;
      display: flex;
      flex-direction: column;
      gap: 6px;
      box-shadow: 0 18px 44px rgba(0, 0, 0, 0.58);
      backdrop-filter: blur(16px);
      box-sizing: border-box;
    }
    .omni-more-tools-tray.hidden {
      display: none !important;
    }

    .omni-tray-group {
      background: rgba(15, 23, 42, 0.45);
      border: 1px solid var(--border-subtle);
      border-radius: 11px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .omni-tray-group-header {
      background: rgba(30, 41, 59, 0.72);
      color: var(--text-primary);
      border: none;
      padding: 8px 11px;
      font-size: 11.5px;
      font-weight: 800;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      text-align: left;
      transition: background 0.12s ease;
    }
    .omni-tray-group-header:hover {
      background: rgba(56, 189, 248, 0.16);
    }
    .omni-tray-group.open .omni-tray-group-header {
      background: rgba(37, 99, 235, 0.24);
      color: #38bdf8;
      border-bottom: 1px solid var(--border-subtle);
    }
    .omni-tray-group-chevron {
      font-size: 11px;
      color: var(--text-secondary);
      transition: transform 0.15s ease;
    }
    .omni-tray-group.open .omni-tray-group-chevron {
      transform: rotate(90deg);
      color: #38bdf8;
    }
    .omni-tray-group-body {
      display: none;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 5px;
      padding: 8px;
    }
    .omni-tray-group.open .omni-tray-group-body {
      display: grid;
    }

    .omni-more-tray-header,
    .omni-more-tools-tray .ctx-divider {
      display: none !important;
    }

    .omni-more-tray-item {
      background: rgba(255, 255, 255, 0.03);
      color: var(--text-primary);
      border: 1px solid var(--border-subtle);
      border-radius: 10px;
      padding: 7px 8px;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      transition: all 0.12s ease;
    }

    .omni-more-tray-item:hover {
      background: rgba(255, 255, 255, 0.08);
      border-color: var(--border-subtle);
    }

    .omni-more-tray-item.active {
      background: var(--accent-blue);
      color: #ffffff;
    }

    .omni-more-item-left {
      display: inline-flex;
      align-items: center;
      gap: 9px;
    }

    .omni-more-shortcut {
      font-family: var(--font-mono);
      font-size: 10px;
      color: var(--text-secondary);
      background: rgba(0, 0, 0, 0.28);
      padding: 2px 6px;
      border-radius: 5px;
    }

    /* Custom Theme-Adaptive Replacement for Native <select> Menus inside Toolbars */
    .omni-custom-select-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
    }

    .omni-custom-select-btn {
      background: var(--bg-pill);
      color: var(--text-primary);
      border: 1px solid var(--border-subtle);
      border-radius: 999px;
      height: 30px;
      padding: 0 11px;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      transition: all 0.12s ease;
    }

    .omni-custom-select-btn:hover {
      border-color: rgba(56, 189, 248, 0.55);
    }

    .omni-custom-select-menu {
      position: absolute;
      bottom: calc(100% + 8px);
      left: 0;
      min-width: 170px;
      background: var(--bg-panel);
      border: 1.5px solid var(--border-subtle);
      border-radius: 12px;
      padding: 5px;
      z-index: 950;
      display: flex;
      flex-direction: column;
      gap: 2px;
      box-shadow: 0 14px 34px rgba(0, 0, 0, 0.58);
      backdrop-filter: blur(14px);
    }

    .omni-custom-select-option {
      background: transparent;
      color: var(--text-primary);
      border: none;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 11.5px;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .omni-custom-select-option:hover {
      background: rgba(56, 189, 248, 0.16);
    }

    .omni-custom-select-option.active {
      background: var(--accent-blue);
      color: #ffffff;
    }
  `;
  document.head.appendChild(style);
}

export class VectorUIAndMenusFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.boardManager = omniApp.boardManager;
    this.toolbar = omniApp.toolbar;
    this.onToast = omniApp.showStatusToast;

    injectVectorUIStyles();
    this.replaceAllEmojisWithVectorSVGs();
    this.buildTopBarHamburgerMenu();
    this.buildConsolidatedAppearancePopover();
    this.buildMoreToolsDockOverflowTray();
    this.upgradeToolbarNativeSelectsToCustomMenus();
    this.bindReactiveIconSync();
  }

  /**
   * 1. Replaces emojis across Top Bar, Main Dock, Submenus, and Context Menu with crisp 1.75px SVGs
   */
  replaceAllEmojisWithVectorSVGs() {
    // 1. Top bar icon replacements
    const topIconMap = [
      ['#btn-toggle-pages span:first-child', SVG_ICONS.pages],
      ['#btn-open-library span:first-child', SVG_ICONS.folder],
      ['#btn-top-import-pdf span:first-child', SVG_ICONS.pdfImport],
      ['#btn-top-export-pdf span:first-child', SVG_ICONS.pdfExport],
      ['#btn-toggle-magnetic-snap span:first-child', SVG_ICONS.magnet],
      ['#btn-toggle-canvas-lock span:first-child', store.getState().viewportLocked ? SVG_ICONS.lock : SVG_ICONS.unlock],
      ['#btn-expand-canvas span:first-child', SVG_ICONS.expand],
      ['#btn-presentation-mode span:first-child', SVG_ICONS.present],
      ['#btn-clear-page span:first-child', SVG_ICONS.trash],
      ['#btn-toggle-hud span:first-child', SVG_ICONS.hud]
    ];

    topIconMap.forEach(([selector, svg]) => {
      const el = document.querySelector(selector);
      if (el) el.innerHTML = svg;
    });

    const autosaveEl = document.getElementById('badge-autosave');
    if (autosaveEl) {
      autosaveEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${SVG_ICONS.saveCheck}<span>${store.getState().autosaveStatus || 'Saved'}</span></span>`;
    }

    // 2. File & Course Library Modal buttons & header
    const libTitle = document.getElementById('library-modal-title');
    if (libTitle) {
      libTitle.innerHTML = `<span style="display:inline-flex;align-items:center;gap:8px;">${SVG_ICONS.folder}<span>OpenBoard File &amp; Course Library</span></span>`;
    }
    const modalBtnMap = [
      ['#btn-lib-import-pdf', SVG_ICONS.pdfImport, 'Import Vector PDF'],
      ['#btn-lib-export-pdf', SVG_ICONS.pdfExport, 'Export Vector PDF (1080p)'],
      ['#btn-export-session', SVG_ICONS.pdfExport, 'Export File (.json)'],
      ['#library-modal .library-export-group label span:first-child', SVG_ICONS.pdfImport, 'Import File (.json)']
    ];
    modalBtnMap.forEach(([sel, svg, label]) => {
      const el = document.querySelector(sel);
      if (el) {
        el.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;">${svg}<span>${label}</span></span>`;
      }
    });

    // 3. Main Dock left control buttons
    const dragBtn = document.getElementById('btn-dock-drag');
    if (dragBtn) dragBtn.innerHTML = SVG_ICONS.grip;

    const orientBtn = document.getElementById('btn-dock-orientation');
    if (orientBtn) orientBtn.innerHTML = SVG_ICONS.orientation;

    const hideBtn = document.getElementById('btn-dock-hide');
    if (hideBtn) hideBtn.innerHTML = SVG_ICONS.chevronDown;

    this.syncDockLockVectorIcon();

    // 4. Main Dock tool buttons
    const dockToolIconMap = {
      select: SVG_ICONS.select,
      pan: SVG_ICONS.pan,
      zoom: SVG_ICONS.zoom,
      pen: SVG_ICONS.ballpoint,
      highlighter: SVG_ICONS.highlighter,
      laser: SVG_ICONS.laser,
      eraser: SVG_ICONS.eraser,
      arrows: SVG_ICONS.arrows,
      shapes: SVG_ICONS.shapes,
      graph: SVG_ICONS.graph,
      text: SVG_ICONS.text,
      table: SVG_ICONS.table,
      math: SVG_ICONS.math,
      'web-embed': SVG_ICONS.web
    };

    Object.entries(dockToolIconMap).forEach(([toolId, svg]) => {
      const iconEl = document.querySelector(`.dock-tool-btn[data-tool="${toolId}"] .tool-icon`);
      if (iconEl) iconEl.innerHTML = svg;
    });
    this.syncPenBrushVectorIcon();

    const testShapesIcon = document.querySelector('#btn-dock-test-shapes .tool-icon');
    if (testShapesIcon) testShapesIcon.innerHTML = SVG_ICONS.sparkles;

    const undoIcon = document.querySelector('#btn-undo .tool-icon');
    if (undoIcon) undoIcon.innerHTML = SVG_ICONS.undo;

    const redoIcon = document.querySelector('#btn-redo .tool-icon');
    if (redoIcon) redoIcon.innerHTML = SVG_ICONS.redo;

    const fitIcon = document.querySelector('#btn-zoom-fit .tool-icon');
    if (fitIcon) fitIcon.innerHTML = SVG_ICONS.fitPage;

    // 5. Contextual Tool Options Submenu Buttons (Pen, Eraser, Lines/Arrows, 2D/3D Shapes, Graph, Color Palette)
    const subButtonMap = [
      // Pen brushes
      ['.seg-pill-btn[data-brush="ballpoint"]', SVG_ICONS.ballpoint, 'Ballpoint'],
      ['.seg-pill-btn[data-brush="fountain"]', SVG_ICONS.pen, 'Brush Pen'],
      ['.seg-pill-btn[data-brush="calligraphy"]', SVG_ICONS.calligraphy, 'Calligraphy'],
      // Eraser modes
      ['.eraser-mode-btn[data-eraser="stroke"]', SVG_ICONS.trash, 'Whole Stroke'],
      ['.eraser-mode-btn[data-eraser="split"]', SVG_ICONS.scissors, 'Point Split'],
      ['.eraser-mode-btn[data-eraser="lasso"]', SVG_ICONS.lasso, 'Lasso Loop'],
      ['.eraser-mode-btn[data-eraser="palm"]', SVG_ICONS.pan, 'Palm Wipe'],
      // Lines & Arrows
      ['.seg-pill-btn[data-arrow-type="arrow"]', SVG_ICONS.arrows, 'Line'],
      ['.seg-pill-btn[data-arrow-type="curved-arrow"]', SVG_ICONS.arcLine, 'Arc'],
      ['.seg-pill-btn[data-arrow-type="elbow-arrow"]', SVG_ICONS.elbowLine, 'Elbow'],
      ['#btn-add-curve-point', SVG_ICONS.plusCircle, 'Add Curve Point'],
      // 2D & 3D Shapes
      ['.seg-pill-btn[data-shape-cat="2d"]', SVG_ICONS.rtTriangle, '2D Shapes'],
      ['.seg-pill-btn[data-shape-cat="3d"]', SVG_ICONS.cube3d, '3D Solids'],
      ['.eraser-mode-btn[data-shape-2d="right-triangle"]', SVG_ICONS.rtTriangle, 'Rt. Triangle'],
      ['.eraser-mode-btn[data-shape-2d="iso-triangle"]', SVG_ICONS.isoTriangle, 'Iso. Triangle'],
      ['.eraser-mode-btn[data-shape-2d="rectangle"]', SVG_ICONS.rectShape, 'Rectangle'],
      ['.eraser-mode-btn[data-shape-2d="circle"]', SVG_ICONS.circleShape, 'Circle'],
      ['.eraser-mode-btn[data-shape-2d="pentagon"]', SVG_ICONS.pentagon, 'Pentagon'],
      ['.eraser-mode-btn[data-shape-2d="hexagon"]', SVG_ICONS.hexagon, 'Hexagon'],
      ['.eraser-mode-btn[data-shape-2d="polygon"]', SVG_ICONS.polygon, 'Polygon / Zigzag'],
      ['.eraser-mode-btn[data-shape-3d="cube"]', SVG_ICONS.cube3d, '3D Cube'],
      ['.eraser-mode-btn[data-shape-3d="cylinder"]', SVG_ICONS.cylinder3d, 'Cylinder'],
      ['.eraser-mode-btn[data-shape-3d="cone"]', SVG_ICONS.cone3d, '3D Cone'],
      ['.eraser-mode-btn[data-shape-3d="pyramid"]', SVG_ICONS.pyramid3d, 'Pyramid'],
      ['.eraser-mode-btn[data-shape-3d="sphere"]', SVG_ICONS.sphere3d, 'Sphere'],
      ['.seg-pill-btn[data-shape-fill="outline"]', SVG_ICONS.outlineBox, 'Outline'],
      ['.seg-pill-btn[data-shape-fill="filled"]', SVG_ICONS.filledBox, 'Filled'],
      // Graph & Select & Zoom bars
      ['#btn-spawn-graph', SVG_ICONS.graph, '+ Spawn Axes'],
      ['#omni-select-mode-pillbar [data-sel-mode="box"]', SVG_ICONS.rectShape, 'Box Select'],
      ['#omni-select-mode-pillbar [data-sel-mode="lasso"]', SVG_ICONS.lasso, 'Lasso Select'],
      ['#zoom-tool-options-bar .options-mode-badge', SVG_ICONS.zoom, 'Magnifier'],
      ['#btn-zoom-to-selection', SVG_ICONS.fitPage, 'Fit Content'],
      ['#btn-zoom-bar-fit-page', SVG_ICONS.expand, 'Fit 1080p']
    ];

    subButtonMap.forEach(([sel, svg, label]) => {
      const btn = document.querySelector(sel);
      if (btn) {
        btn.innerHTML = `${svg}<span>${label}</span>`;
      }
    });

    const customColorIcon = document.querySelector('#custom-color-label span:first-child');
    if (customColorIcon) {
      customColorIcon.innerHTML = SVG_ICONS.paletteGrid;
    }

    const minimapTitle = document.querySelector('#minimap-panel .minimap-title');
    if (minimapTitle) {
      minimapTitle.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;">${SVG_ICONS.compass}<span>Radar Minimap</span></span>`;
    }

    const exitPresBtn = document.getElementById('btn-exit-presentation');
    if (exitPresBtn) {
      exitPresBtn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;">${SVG_ICONS.present}<span>Exit Presentation</span></span>`;
    }

    // 6. Context Menu (Note 3 400ms Hold Menu) icons
    const ctxIconMap = [
      ['#ctx-btn-lock .ctx-icon', SVG_ICONS.lock],
      ['[data-action="clone"] .ctx-icon', SVG_ICONS.clone],
      ['#ctx-btn-cloner .ctx-icon', SVG_ICONS.infinite],
      ['#ctx-btn-contrast .ctx-icon', SVG_ICONS.contrast],
      ['#ctx-btn-fixed-width .ctx-icon', SVG_ICONS.ruler],
      ['#ctx-btn-group .ctx-icon', SVG_ICONS.linkGroup],
      ['[data-action="delete"] .ctx-icon', SVG_ICONS.trash]
    ];
    ctxIconMap.forEach(([sel, svg]) => {
      const el = document.querySelector(sel);
      if (el) el.innerHTML = svg;
    });

    const ctxMiniMap = [
      ['[data-action="bring-front"]', 'Front'],
      ['[data-action="bring-forward"]', 'Fwd'],
      ['[data-action="send-backward"]', 'Back'],
      ['[data-action="send-back"]', 'Bottom'],
      ['[data-action="flip-h"]', 'Flip H'],
      ['[data-action="flip-v"]', 'Flip V']
    ];
    ctxMiniMap.forEach(([sel, text]) => {
      const btn = document.querySelector(sel);
      if (btn) btn.textContent = text;
    });
  }

  syncDockLockVectorIcon() {
    const lockBtn = document.getElementById('btn-dock-lock');
    if (!lockBtn) return;
    const isLocked = store.getState().dockLocked;
    lockBtn.innerHTML = isLocked ? SVG_ICONS.lock : SVG_ICONS.unlock;
  }

  syncPenBrushVectorIcon() {
    const penIconEl = document.getElementById('dock-pen-icon');
    const penLabelEl = document.getElementById('dock-pen-label');
    if (!penIconEl) return;
    const brush = store.getState().penBrushType || 'fountain';
    if (brush === 'ballpoint') {
      penIconEl.innerHTML = SVG_ICONS.ballpoint;
      if (penLabelEl) penLabelEl.textContent = 'Ballpoint';
    } else if (brush === 'calligraphy') {
      penIconEl.innerHTML = SVG_ICONS.calligraphy;
      if (penLabelEl) penLabelEl.textContent = 'Calligraphy';
    } else {
      penIconEl.innerHTML = SVG_ICONS.pen;
      if (penLabelEl) penLabelEl.textContent = 'Brush Pen';
    }
  }

  /**
   * 2. Background Grid Pattern, Grid Size & Grid Line Thickness Popover Menu
   *    (Accessible via Top-Bar "Grid Options" button and Hamburger Menu)
   */
  buildConsolidatedAppearancePopover() {
    const topBarCenter = document.querySelector('#top-bar .top-bar-center');
    if (!topBarCenter || document.getElementById('btn-top-appearance-menu')) return;

    const triggerBtn = document.createElement('button');
    triggerBtn.type = 'button';
    triggerBtn.id = 'btn-top-appearance-menu';
    triggerBtn.className = 'top-pill-btn';
    triggerBtn.title = 'View Options — Magnetic Snap, Canvas Frame, Grid & Canvas Expansion';
    triggerBtn.innerHTML = `
      <span>${SVG_ICONS.paletteGrid}</span>
      <span id="label-appearance-summary">View</span>
      <span style="opacity:0.7;display:inline-flex;">${SVG_ICONS.chevronDown}</span>
    `;

    topBarCenter.insertBefore(triggerBtn, topBarCenter.firstChild);

    const popover = document.createElement('div');
    popover.id = 'omni-appearance-popover';
    popover.className = 'omni-appearance-popover hidden';

    popover.innerHTML = `
      <!-- 0. Canvas View: Magnetic Snap, Reference Frame & Manual Expansion -->
      <div class="omni-pop-section">
        <div class="omni-pop-label-row">
          <span>Canvas View</span>
        </div>
        <div class="omni-pop-grid-chips cols-2">
          <button type="button" class="omni-pop-chip omni-pop-view-chip" id="pop-toggle-snap" aria-pressed="false">
            <span>Magnetic Snap</span>
            <span class="omni-pop-chip-state">OFF</span>
          </button>
          <button type="button" class="omni-pop-chip omni-pop-view-chip" id="pop-toggle-frame" aria-pressed="true">
            <span>Reference Frame</span>
            <span class="omni-pop-chip-state">ON</span>
          </button>
        </div>
        <div class="omni-pop-grid-chips" style="margin-top:4px;">
          <button type="button" class="omni-pop-chip" id="pop-expand-canvas" title="Manually expand elastic world bounds (+900px)">
            <span style="display:inline-flex;align-items:center;gap:6px;">${SVG_ICONS.expand}<span>Expand Canvas (+)</span></span>
          </button>
        </div>
      </div>

      <!-- 1. Procedural Background Grid Pattern -->
      <div class="omni-pop-section">
        <div class="omni-pop-label-row">
          <span>Background Grid Pattern</span>
        </div>
        <div class="omni-pop-grid-chips" id="pop-grid-mode-chips">
          <button type="button" class="omni-pop-chip" data-grid-mode="none">None</button>
          <button type="button" class="omni-pop-chip" data-grid-mode="square">Square Grid</button>
          <button type="button" class="omni-pop-chip" data-grid-mode="dot">Dot Matrix</button>
          <button type="button" class="omni-pop-chip" data-grid-mode="ruled">Ruled + Margin</button>
          <button type="button" class="omni-pop-chip" data-grid-mode="isometric">Isometric</button>
          <button type="button" class="omni-pop-chip" data-grid-mode="music">Music Staff</button>
        </div>
      </div>

      <!-- 2. Grid Spacing Size & Line Thickness -->
      <div class="omni-pop-section">
        <div class="omni-pop-label-row">
          <span>Grid Cell Size &amp; Line Weight</span>
        </div>
        <div class="omni-pop-grid-chips" id="pop-grid-size-chips">
          <button type="button" class="omni-pop-chip" data-grid-size="25">25px (Fine)</button>
          <button type="button" class="omni-pop-chip" data-grid-size="50">50px (Std)</button>
          <button type="button" class="omni-pop-chip" data-grid-size="100">100px (Wide)</button>
        </div>
        <div class="omni-pop-grid-chips cols-4" id="pop-grid-thick-chips" style="margin-top:4px;">
          <button type="button" class="omni-pop-chip" data-grid-thick="1">1.0px Thin</button>
          <button type="button" class="omni-pop-chip" data-grid-thick="1.8">1.8px Std</button>
          <button type="button" class="omni-pop-chip" data-grid-thick="2.6">2.6px Med</button>
          <button type="button" class="omni-pop-chip" data-grid-thick="3.6">3.6px Bold</button>
        </div>
      </div>
    `;

    document.body.appendChild(popover);
    this.appearancePopoverEl = popover;
    this.appearanceBtnEl = triggerBtn;

    triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = popover.classList.contains('hidden');
      this.closeAllCustomMenus();
      if (willOpen) {
        this.syncAppearancePopoverState();
        popover.classList.remove('hidden');
        triggerBtn.classList.add('active');
      }
    });

    popover.querySelector('#pop-toggle-snap')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('btn-toggle-magnetic-snap')?.click();
      this.syncAppearancePopoverState();
    });

    popover.querySelector('#pop-toggle-frame')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('btn-toggle-canvas-frame')?.click();
      this.syncAppearancePopoverState();
    });

    popover.querySelector('#pop-expand-canvas')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('btn-expand-canvas')?.click();
    });

    popover.querySelectorAll('[data-grid-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-grid-mode');
        const sel = document.getElementById('select-grid');
        if (sel) {
          sel.value = val;
          sel.dispatchEvent(new Event('change'));
        }
        this.syncAppearancePopoverState();
      });
    });

    popover.querySelectorAll('[data-grid-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-grid-size');
        const sel = document.getElementById('select-grid-size');
        if (sel) {
          sel.value = val;
          sel.dispatchEvent(new Event('change'));
        }
        this.syncAppearancePopoverState();
      });
    });

    popover.querySelectorAll('[data-grid-thick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-grid-thick');
        const sel = document.getElementById('select-grid-thickness');
        if (sel) {
          sel.value = val;
          sel.dispatchEvent(new Event('change'));
        }
        this.syncAppearancePopoverState();
      });
    });

    this.syncAppearancePopoverState();
  }

  syncAppearancePopoverState() {
    const state = store.getState();

    const snapChip = document.getElementById('pop-toggle-snap');
    if (snapChip) {
      const snapOn = Boolean(state.magneticSnapOn);
      snapChip.classList.toggle('active', snapOn);
      snapChip.setAttribute('aria-pressed', String(snapOn));
      const snapState = snapChip.querySelector('.omni-pop-chip-state');
      if (snapState) snapState.textContent = snapOn ? 'ON' : 'OFF';
    }

    const frameChip = document.getElementById('pop-toggle-frame');
    if (frameChip) {
      const frameOn = state.showCanvasFrame !== false;
      frameChip.classList.toggle('active', frameOn);
      frameChip.setAttribute('aria-pressed', String(frameOn));
      const frameState = frameChip.querySelector('.omni-pop-chip-state');
      if (frameState) frameState.textContent = frameOn ? 'ON' : 'OFF';
    }

    document.querySelectorAll('[data-board-theme]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-board-theme') === state.theme);
    });
    document.querySelectorAll('[data-ui-theme]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-ui-theme') === state.uiTheme);
    });
    document.querySelectorAll('[data-grid-mode]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-grid-mode') === state.grid);
    });
    document.querySelectorAll('[data-grid-size]').forEach((b) => {
      b.classList.toggle('active', Number(b.getAttribute('data-grid-size')) === Number(state.gridSize));
    });
    document.querySelectorAll('[data-grid-thick]').forEach((b) => {
      b.classList.toggle(
        'active',
        Math.abs(Number(b.getAttribute('data-grid-thick')) - Number(state.gridThickness || 1.8)) < 0.05
      );
    });

    const prefBgPicker = document.getElementById('pref-custom-bg-picker') || document.getElementById('pop-custom-bg-picker');
    if (prefBgPicker && state.customBgColor) {
      prefBgPicker.value = state.customBgColor;
    }
    const prefAccentPicker = document.getElementById('pref-ui-accent-picker') || document.getElementById('pop-ui-accent-picker');
    if (prefAccentPicker && state.uiAccentColor) {
      prefAccentPicker.value = state.uiAccentColor;
    }
  }

  /**
   * Section D: Builds the Top-Bar Hamburger Dropdown Menu containing:
   *  - Preference (Gear Icon): Board & UI Themes + Features & System Studio
   *  - Background Grid Pattern Options
   *  - Import PDF
   *  - Export PDF (1080p)
   *  - QA Telemetry HUD
   */
  buildTopBarHamburgerMenu() {
    const topBarRight = document.querySelector('#top-bar .top-bar-right');
    if (!topBarRight || document.getElementById('btn-top-hamburger')) return;

    const hamBtn = document.createElement('button');
    hamBtn.type = 'button';
    hamBtn.id = 'btn-top-hamburger';
    hamBtn.className = 'top-pill-btn';
    hamBtn.title = 'Menu (Preferences, Themes, View Options, PDF, QA Telemetry)';
    hamBtn.innerHTML = `
      <span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </span>
      <span>Menu</span>
    `;
    topBarRight.appendChild(hamBtn);
    this.hamburgerBtnEl = hamBtn;

    const dropdown = document.createElement('div');
    dropdown.id = 'omni-hamburger-dropdown';
    dropdown.className = 'omni-hamburger-dropdown hidden';
    dropdown.innerHTML = `
      <!-- PREFERENCE ACCORDION WITH GEAR ICON -->
      <div class="omni-pref-group open" id="omni-pref-group">
        <button type="button" class="omni-pref-header-btn" id="ham-item-preferences" title="Toggle Preference Panel">
          <span style="display:inline-flex;align-items:center;gap:7px;">
            <span style="display:inline-flex;align-items:center;color:#38bdf8;">${VECTOR_ICONS.gear}</span>
            <span>Preference</span>
          </span>
          <span class="omni-pref-chevron">▾</span>
        </button>
        <div class="omni-pref-body" id="omni-pref-body">
          <!-- 1. Themes Subheading & Chips -->
          <div class="omni-pref-subheading">Themes</div>

          <!-- Board Surface Theme -->
          <div class="omni-pop-section">
            <div class="omni-pop-label-row">
              <span>Board Surface Theme</span>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <span style="font-size:10px;color:var(--text-secondary);">Custom BG:</span>
                <input id="pref-custom-bg-picker" type="color" value="#1e1b4b" class="top-inline-color-input" />
              </label>
            </div>
            <div class="omni-pop-grid-chips" id="pref-board-theme-chips">
              <button type="button" class="omni-pop-chip" data-board-theme="daylight"><span class="omni-theme-dot" style="background:#f8fafc"></span>Daylight</button>
              <button type="button" class="omni-pop-chip" data-board-theme="pureblack"><span class="omni-theme-dot" style="background:#000000"></span>Pure Black</button>
              <button type="button" class="omni-pop-chip" data-board-theme="chalkboard"><span class="omni-theme-dot" style="background:#1e293b"></span>Chalkboard</button>
              <button type="button" class="omni-pop-chip" data-board-theme="greenboard"><span class="omni-theme-dot" style="background:#143628"></span>Greenboard</button>
              <button type="button" class="omni-pop-chip" data-board-theme="blueprint"><span class="omni-theme-dot" style="background:#0f294a"></span>Blueprint</button>
              <button type="button" class="omni-pop-chip" data-board-theme="custom"><span class="omni-theme-dot" style="background:linear-gradient(135deg,#ec4899,#3b82f6)"></span>Custom</button>
            </div>
          </div>

          <!-- App Bar & Dock Theme -->
          <div class="omni-pop-section" style="margin-top:4px;">
            <div class="omni-pop-label-row">
              <span>App Bar &amp; Dock Theme</span>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <span style="font-size:10px;color:var(--text-secondary);">Accent:</span>
                <input id="pref-ui-accent-picker" type="color" value="#2563eb" class="top-inline-color-input" />
              </label>
            </div>
            <div class="omni-pop-grid-chips" id="pref-ui-theme-chips">
              <button type="button" class="omni-pop-chip" data-ui-theme="charcoal"><span class="omni-theme-dot" style="background:#232428"></span>Charcoal</button>
              <button type="button" class="omni-pop-chip" data-ui-theme="navy"><span class="omni-theme-dot" style="background:#0b1120"></span>Midnight</button>
              <button type="button" class="omni-pop-chip" data-ui-theme="slate"><span class="omni-theme-dot" style="background:#18181b"></span>Graphite</button>
              <button type="button" class="omni-pop-chip" data-ui-theme="emerald"><span class="omni-theme-dot" style="background:#062019"></span>Emerald</button>
            </div>
          </div>

          <!-- 2. Features & System Subheading & Container -->
          <div class="omni-pref-subheading" style="margin-top:8px;">Features &amp; System</div>
          <div class="omni-pref-features-body" id="omni-pref-features-body"></div>
        </div>
      </div>

      <div class="omni-dropdown-divider" style="height:1px;background:var(--border-subtle);margin:3px 0;"></div>

      <button type="button" class="omni-hamburger-item" id="ham-item-board-grid">
        <span class="omni-hamburger-item-left">${SVG_ICONS.paletteGrid}<span>View &amp; Grid Options</span></span>
        <span class="omni-hamburger-badge">View</span>
      </button>
      <button type="button" class="omni-hamburger-item" id="ham-item-import-pdf">
        <span class="omni-hamburger-item-left">${SVG_ICONS.pdfImport}<span>Import PDF</span></span>
        <span class="omni-hamburger-badge">.pdf</span>
      </button>
      <button type="button" class="omni-hamburger-item" id="ham-item-export-pdf">
        <span class="omni-hamburger-item-left">${SVG_ICONS.pdfExport}<span>Export PDF</span></span>
        <span class="omni-hamburger-badge">1080p</span>
      </button>
      <button type="button" class="omni-hamburger-item" id="ham-item-qa-hud">
        <span class="omni-hamburger-item-left">${SVG_ICONS.hud}<span>QA Telemetry HUD</span></span>
        <span class="omni-hamburger-badge" id="ham-badge-hud-state">OFF</span>
      </button>
    `;
    document.body.appendChild(dropdown);
    this.hamburgerDropdownEl = dropdown;

    // Preference section toggle
    const prefHdr = dropdown.querySelector('#ham-item-preferences');
    const prefGrp = dropdown.querySelector('#omni-pref-group');
    if (prefHdr && prefGrp) {
      prefHdr.addEventListener('click', (e) => {
        e.stopPropagation();
        prefGrp.classList.toggle('open');
      });
    }

    // Bind Board theme buttons
    dropdown.querySelectorAll('[data-board-theme]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = btn.getAttribute('data-board-theme');
        const sel = document.getElementById('select-theme');
        if (sel) {
          sel.value = val;
          sel.dispatchEvent(new Event('change'));
        }
        this.syncAppearancePopoverState();
      });
    });

    const prefBgPicker = dropdown.querySelector('#pref-custom-bg-picker');
    if (prefBgPicker) {
      prefBgPicker.addEventListener('input', (e) => {
        const nativePicker = document.getElementById('input-custom-bg-color');
        if (nativePicker) {
          nativePicker.value = e.target.value;
          nativePicker.dispatchEvent(new Event('input'));
        }
        this.syncAppearancePopoverState();
      });
    }

    // Bind UI theme buttons
    dropdown.querySelectorAll('[data-ui-theme]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = btn.getAttribute('data-ui-theme');
        const sel = document.getElementById('select-ui-theme');
        if (sel) {
          sel.value = val;
          sel.dispatchEvent(new Event('change'));
        }
        this.syncAppearancePopoverState();
      });
    });

    const prefAccentPicker = dropdown.querySelector('#pref-ui-accent-picker');
    if (prefAccentPicker) {
      prefAccentPicker.addEventListener('input', (e) => {
        const nativeAccent = document.getElementById('input-ui-accent-color');
        if (nativeAccent) {
          nativeAccent.value = e.target.value;
          nativeAccent.dispatchEvent(new Event('input'));
        }
        this.syncAppearancePopoverState();
      });
    }

    const syncHudBadge = () => {
      const badge = document.getElementById('ham-badge-hud-state');
      if (badge) {
        const on = Boolean(store.getState().hudVisible);
        badge.textContent = on ? 'ON' : 'OFF';
        badge.style.color = on ? '#34d399' : '#94a3b8';
      }
    };

    hamBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = dropdown.classList.contains('hidden');
      this.closeAllCustomMenus();
      if (willOpen) {
        this.organizeMoreTrayIntoGroups();
        this.syncAppearancePopoverState();
        syncHudBadge();
        dropdown.classList.remove('hidden');
        hamBtn.classList.add('active');
      }
    });

    dropdown.querySelector('#ham-item-board-grid')?.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.classList.add('hidden');
      hamBtn.classList.remove('active');
      if (this.appearancePopoverEl) {
        this.syncAppearancePopoverState();
        this.appearancePopoverEl.classList.remove('hidden');
        if (this.appearanceBtnEl) this.appearanceBtnEl.classList.add('active');
      }
    });

    dropdown.querySelector('#ham-item-import-pdf')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeAllCustomMenus();
      document.getElementById('btn-top-import-pdf')?.click();
    });

    dropdown.querySelector('#ham-item-export-pdf')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeAllCustomMenus();
      document.getElementById('btn-top-export-pdf')?.click();
    });

    dropdown.querySelector('#ham-item-qa-hud')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('btn-toggle-hud')?.click();
      syncHudBadge();
    });

    this.syncAppearancePopoverState();
  }

  /**
   * Section E: Declutters the Main Dock and organizes the "+ More" toolbox into 3 collapsible pop-out groups:
   *  1. STEM, 3D & Collab Studio
   *  2. Geometry Tools (Ruler, Protractor, Compass)
   *  3. Media, Camera & 3D Imports (Web/YouTube, Local Video/Image, Import .glb, Borderless Camera)
   * (Features & System are housed under "Preference" in the Top-Bar Hamburger Menu)
   */
  buildMoreToolsDockOverflowTray() {
    const dockTools = document.querySelector('#main-dock .dock-tools');
    const dockContainer = document.getElementById('bottom-dock-container');
    if (!dockTools || !dockContainer || document.getElementById('btn-dock-more-tools')) return;

    const overflowSelectors = [
      '.dock-tool-btn[data-tool="table"]',
      '.dock-tool-btn[data-tool="graph"]',
      '#btn-dock-latex-math',
      '#btn-dock-web-embed',
      '#btn-dock-test-shapes'
    ];

    overflowSelectors.forEach((sel) => {
      const btn = dockTools.querySelector(sel);
      if (btn) btn.classList.add('hidden');
    });

    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.id = 'btn-dock-more-tools';
    moreBtn.className = 'dock-tool-btn';
    moreBtn.title = 'Open Categorized Toolbox (STEM & 3D, Geometry Tools, Media & Imports)';
    moreBtn.innerHTML = `
      <span class="tool-icon">${SVG_ICONS.morePlus}</span>
      <span class="tool-name">More</span>
    `;
    dockTools.appendChild(moreBtn);
    this.moreToolsBtn = moreBtn;

    const tray = document.createElement('div');
    tray.id = 'omni-more-tools-tray';
    tray.className = 'omni-more-tools-tray hidden';
    tray.innerHTML = `
      <!-- 3 Collapsible Pop-Out Group Containers -->
      <div class="omni-tray-group open" data-tray-group="stem">
        <button type="button" class="omni-tray-group-header">
          <span style="display:inline-flex;align-items:center;gap:6px;">${VECTOR_ICONS.stem}<span>STEM, 3D &amp; Collab Studio</span></span>
          <span class="omni-tray-group-chevron">▸</span>
        </button>
        <div class="omni-tray-group-body" id="omni-tray-body-stem"></div>
      </div>

      <div class="omni-tray-group" data-tray-group="geometry">
        <button type="button" class="omni-tray-group-header">
          <span style="display:inline-flex;align-items:center;gap:6px;">${VECTOR_ICONS.geometry}<span>Geometry Tools (Ruler, Protractor, Compass)</span></span>
          <span class="omni-tray-group-chevron">▸</span>
        </button>
        <div class="omni-tray-group-body" id="omni-tray-body-geometry"></div>
      </div>

      <div class="omni-tray-group" data-tray-group="media">
        <button type="button" class="omni-tray-group-header">
          <span style="display:inline-flex;align-items:center;gap:6px;">${VECTOR_ICONS.media}<span>Media, Camera &amp; 3D Imports</span></span>
          <span class="omni-tray-group-chevron">▸</span>
        </button>
        <div class="omni-tray-group-body" id="omni-tray-body-media"></div>
      </div>

      <!-- Initial Seed Items (Auto-sorted into the groups above) -->
      <button type="button" class="omni-more-tray-item" data-more-target='[data-tool="table"]' data-more-tool="table">
        <span class="omni-more-item-left">${SVG_ICONS.table}<span>Interactive Table</span></span>
        <span class="omni-more-shortcut">B</span>
      </button>
      <button type="button" class="omni-more-tray-item" data-more-target='[data-tool="graph"]' data-more-tool="graph">
        <span class="omni-more-item-left">${SVG_ICONS.graph}<span>Cartesian Graph</span></span>
        <span class="omni-more-shortcut">G</span>
      </button>
      <button type="button" class="omni-more-tray-item" data-more-target="#btn-dock-latex-math" data-more-tool="math">
        <span class="omni-more-item-left">${SVG_ICONS.math}<span>LaTeX Math Editor</span></span>
        <span class="omni-more-shortcut">Alt+=</span>
      </button>
      <button type="button" class="omni-more-tray-item" data-more-target="#btn-dock-web-embed" data-more-tool="web-embed">
        <span class="omni-more-item-left">${SVG_ICONS.web}<span>Web / YouTube Embed</span></span>
        <span class="omni-more-shortcut">Ctrl+V</span>
      </button>
    `;

    // Safe insertBefore override so plugins that insert relative to a button already inside a group body never throw a DOMException
    const origInsertBefore = tray.insertBefore.bind(tray);
    tray.insertBefore = (newNode, refNode) => {
      if (refNode && refNode.parentNode && refNode.parentNode !== tray) {
        return refNode.parentNode.insertBefore(newNode, refNode);
      }
      return origInsertBefore(newNode, refNode);
    };

    document.body.appendChild(tray);
    this.moreToolsTrayEl = tray;

    const positionMoreTray = () => {
      const isVertical = dockContainer.classList.contains('dock-vertical');
      const dockRect = dockContainer.getBoundingClientRect();
      const btnRect = moreBtn.getBoundingClientRect();
      const winH = window.innerHeight;
      const winW = window.innerWidth;
      const topBarH = 50;
      const bottomMargin = 14;
      const availableH = winH - topBarH - bottomMargin;

      tray.style.position = 'fixed';
      tray.style.maxHeight = `${availableH}px`;
      tray.style.zIndex = '660';

      if (!isVertical) {
        // Horizontal mode: position above the more button
        const trayW = Math.min(440, Math.round(winW * 0.95));
        tray.style.width = `${trayW}px`;
        const leftPos = Math.max(16, Math.min(winW - trayW - 16, btnRect.right - trayW));
        tray.style.left = `${Math.round(leftPos)}px`;
        tray.style.right = 'auto';
        tray.style.bottom = `${Math.round(winH - btnRect.top + 10)}px`;
        tray.style.top = 'auto';
        tray.style.transform = 'none';
        return;
      }

      // Vertical mode: position beside the dock, and MOVE UP so bottom never clips below screen!
      const trayW = Math.min(440, winW - 120);
      tray.style.width = `${trayW}px`;
      if (dockRect.right + trayW + 16 <= winW) {
        tray.style.left = `${Math.round(dockRect.right + 10)}px`;
        tray.style.right = 'auto';
      } else {
        tray.style.left = `${Math.max(10, Math.round(dockRect.left - trayW - 10))}px`;
        tray.style.right = 'auto';
      }

      // Measure current rendered height of tray
      const trayH = tray.offsetHeight || 500;

      // Anchor bottom near moreBtn or bottomMargin, moving upward
      let idealTop = btnRect.bottom - trayH;
      if (idealTop < topBarH + 6) {
        idealTop = topBarH + 6;
      }
      if (idealTop + trayH > winH - bottomMargin) {
        idealTop = Math.max(topBarH + 6, winH - bottomMargin - trayH);
      }

      tray.style.top = `${Math.round(idealTop)}px`;
      tray.style.bottom = 'auto';
      tray.style.transform = 'none';
    };

    // Toggle collapsible groups when their header is clicked and adjust position so it stays in viewport
    tray.querySelectorAll('.omni-tray-group-header').forEach((hdr) => {
      hdr.addEventListener('click', (e) => {
        e.stopPropagation();
        const grp = hdr.closest('.omni-tray-group');
        if (grp) {
          grp.classList.toggle('open');
          requestAnimationFrame(positionMoreTray);
          setTimeout(positionMoreTray, 80);
        }
      });
    });

    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = tray.classList.contains('hidden');
      this.closeAllCustomMenus();
      if (willOpen) {
        this.organizeMoreTrayIntoGroups();
        this.syncMoreTrayActiveTool();
        tray.classList.remove('hidden');
        positionMoreTray();
        requestAnimationFrame(positionMoreTray);
        setTimeout(positionMoreTray, 60);
      }
    });

    window.addEventListener('resize', () => {
      if (!tray.classList.contains('hidden')) {
        positionMoreTray();
      }
    });

    tray.querySelectorAll('[data-more-target]').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetSel = item.getAttribute('data-more-target');
        const hiddenOriginalBtn = document.querySelector(targetSel);
        tray.classList.add('hidden');
        if (hiddenOriginalBtn) {
          hiddenOriginalBtn.click();
        }
        this.syncMoreTrayActiveTool();
      });
    });

    setTimeout(() => this.organizeMoreTrayIntoGroups(), 220);
  }

  /**
   * Automatically routes every `.omni-more-tray-item` into its designated group:
   *  - Geometry Tools: Ruler, Protractor, Compass
   *  - Media & Imports: Web/YouTube, Local Video/Image, Import 3D .glb, Borderless Live Camera
   *  - STEM, 3D & Collab Studio: fx-CG50, Chem, Math, Graph, Sticky, Table, MindMap, Vault, Atomic, Podcast
   *  - Preference (Features & System in Hamburger): Mobile Perf Boost, Palm Guard, UI Animations, UI Theme Studio, Emergency Backup
   */
  organizeMoreTrayIntoGroups() {
    const tray = this.moreToolsTrayEl;
    const prefFeatBody = document.getElementById('omni-pref-features-body');

    // Also route any loose feature items found anywhere into #omni-pref-features-body
    const featureIds = [
      'btn-more-mobile-boost',
      'btn-more-palm-guard',
      'btn-more-emergency-backup',
      'btn-more-theme-studio',
      'btn-more-toggle-animations'
    ];
    if (prefFeatBody) {
      featureIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.parentElement !== prefFeatBody) {
          prefFeatBody.appendChild(el);
        }
      });
    }

    if (!tray) return;

    const bodyStem = tray.querySelector('#omni-tray-body-stem');
    const bodyGeom = tray.querySelector('#omni-tray-body-geometry');
    const bodyMedia = tray.querySelector('#omni-tray-body-media');
    if (!bodyStem || !bodyGeom || !bodyMedia) return;

    // Remove any legacy flat headers appended by plugins
    Array.from(tray.children).forEach((ch) => {
      if (ch.classList.contains('omni-more-tray-header')) {
        ch.remove();
      }
    });

    const looseItems = Array.from(tray.children).filter((ch) =>
      ch.classList.contains('omni-more-tray-item')
    );

    looseItems.forEach((btn) => {
      const id = btn.id || '';
      const toolAttr = btn.getAttribute('data-more-tool') || '';
      const geomAttr = btn.getAttribute('data-geom-toggle') || '';

      if (geomAttr || id.includes('geom')) {
        bodyGeom.appendChild(btn);
      } else if (
        id === 'btn-more-mobile-boost' ||
        id === 'btn-more-palm-guard' ||
        id === 'btn-more-emergency-backup' ||
        id === 'btn-more-theme-studio' ||
        id === 'btn-more-toggle-animations'
      ) {
        if (prefFeatBody) {
          prefFeatBody.appendChild(btn);
        }
      } else if (
        toolAttr === 'web-embed' ||
        id === 'btn-more-local-media' ||
        id === 'btn-more-3d-model' ||
        id === 'btn-more-live-camera'
      ) {
        bodyMedia.appendChild(btn);
      } else {
        bodyStem.appendChild(btn);
      }
    });
  }

  syncMoreTrayActiveTool() {
    if (!this.moreToolsBtn || !this.moreToolsTrayEl) return;
    const activeTool = store.getState().activeTool;
    const isOverflowToolActive =
      activeTool === 'table' || activeTool === 'graph' || activeTool === 'math' || activeTool === 'web-embed';
    this.moreToolsBtn.classList.toggle('active', isOverflowToolActive);

    this.moreToolsTrayEl.querySelectorAll('[data-more-tool]').forEach((item) => {
      item.classList.toggle('active', item.getAttribute('data-more-tool') === activeTool);
    });
  }

  /**
   * 4. Replaces native OS <select> dropdowns inside the contextual toolbars
   *    (#select-arrow-start, #select-arrow-end, #select-text-font-family) with theme-adaptive custom menus.
   */
  upgradeToolbarNativeSelectsToCustomMenus() {
    const selectIds = ['select-arrow-start', 'select-arrow-end', 'select-text-font-family'];
    selectIds.forEach((id) => {
      const nativeSelect = document.getElementById(id);
      if (!nativeSelect || nativeSelect.dataset.customUpgraded === 'true') return;
      nativeSelect.dataset.customUpgraded = 'true';

      const parentWrap = nativeSelect.closest('.top-pill-select-wrap, .omni-font-select-wrap');
      if (!parentWrap) return;

      const prefixText =
        parentWrap.querySelector('.pill-prefix, .omni-font-select-label')?.textContent || '';

      nativeSelect.classList.add('hidden');
      const prefixEl = parentWrap.querySelector('.pill-prefix, .omni-font-select-label');
      if (prefixEl) prefixEl.classList.add('hidden');

      parentWrap.style.background = 'transparent';
      parentWrap.style.border = 'none';
      parentWrap.style.padding = '0';

      const customWrap = document.createElement('div');
      customWrap.className = 'omni-custom-select-wrap';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'omni-custom-select-btn';

      const menu = document.createElement('div');
      menu.className = 'omni-custom-select-menu hidden';

      const updateButtonLabel = () => {
        const selectedOpt =
          nativeSelect.options[nativeSelect.selectedIndex] || nativeSelect.options[0];
        const cleanText = (selectedOpt?.textContent || '').trim();
        // Arrow selects keep their Start/End prefix; the font select already
        // shows the chosen font name, so the extra "Font:" label is just noise.
        const prefixHtml =
          id === 'select-text-font-family' || !prefixText
            ? ''
            : `<span style="color:var(--text-secondary);font-weight:600;">${prefixText}:</span>`;
        btn.innerHTML = `
          ${prefixHtml}
          <span>${cleanText}</span>
          <span style="opacity:0.7;display:inline-flex;">${SVG_ICONS.chevronDown}</span>
        `;
        menu.querySelectorAll('.omni-custom-select-option').forEach((optBtn) => {
          optBtn.classList.toggle('active', optBtn.dataset.val === nativeSelect.value);
        });
      };

      Array.from(nativeSelect.options).forEach((opt) => {
        const optBtn = document.createElement('button');
        optBtn.type = 'button';
        optBtn.className = 'omni-custom-select-option';
        optBtn.dataset.val = opt.value;
        if (opt.style.fontFamily) {
          optBtn.style.fontFamily = opt.style.fontFamily;
        }
        optBtn.innerHTML = `<span>${opt.textContent}</span>`;
        optBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          nativeSelect.value = opt.value;
          nativeSelect.dispatchEvent(new Event('change'));
          updateButtonLabel();
          menu.classList.add('hidden');
        });
        menu.appendChild(optBtn);
      });

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = menu.classList.contains('hidden');
        this.closeAllCustomMenus();
        if (willOpen) {
          updateButtonLabel();
          menu.classList.remove('hidden');
        }
      });

      nativeSelect.addEventListener('change', updateButtonLabel);
      updateButtonLabel();

      customWrap.append(btn, menu);
      parentWrap.appendChild(customWrap);
    });
  }

  closeAllCustomMenus() {
    if (this.appearancePopoverEl) {
      this.appearancePopoverEl.classList.add('hidden');
    }
    if (this.appearanceBtnEl) {
      this.appearanceBtnEl.classList.remove('active');
    }
    if (this.hamburgerDropdownEl) {
      this.hamburgerDropdownEl.classList.add('hidden');
    }
    if (this.hamburgerBtnEl) {
      this.hamburgerBtnEl.classList.remove('active');
    }
    if (this.moreToolsTrayEl) {
      this.moreToolsTrayEl.classList.add('hidden');
    }
    document.querySelectorAll('.omni-custom-select-menu').forEach((m) => {
      m.classList.add('hidden');
    });
  }

  bindReactiveIconSync() {
    window.addEventListener('pointerdown', (e) => {
      if (
        !e.target.closest('#omni-appearance-popover') &&
        !e.target.closest('#btn-top-appearance-menu') &&
        !e.target.closest('#omni-hamburger-dropdown') &&
        !e.target.closest('#btn-top-hamburger') &&
        !e.target.closest('#omni-more-tools-tray') &&
        !e.target.closest('#btn-dock-more-tools') &&
        !e.target.closest('.omni-custom-select-wrap')
      ) {
        this.closeAllCustomMenus();
      }
    });

    // 1. Guarantee [data-arrow-type="straight-line"] exists in the Lines options bar
    const arrowSegGroup = document.querySelector('#arrows-type-group .segmented-pill-group');
    if (arrowSegGroup && !arrowSegGroup.querySelector('[data-arrow-type="straight-line"]')) {
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'seg-pill-btn';
      sBtn.setAttribute('data-arrow-type', 'straight-line');
      sBtn.title = 'Dedicated Straight Line (No Arrowheads, 2 Endpoints)';
      sBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="4" y1="20" x2="20" y2="4"/></svg><span>Straight</span>`;
      arrowSegGroup.insertBefore(sBtn, arrowSegGroup.firstChild);
    }

    // 2. Inject a dedicated "Line" (Straight Line) tool button directly onto the Main Bottom Dock right before "Lines / Arrows"!
    const dockArrowsBtn = document.querySelector('#main-dock .dock-tool-btn[data-tool="arrows"]');
    if (dockArrowsBtn && !document.getElementById('btn-dock-dedicated-line')) {
      const nameSpan = dockArrowsBtn.querySelector('.tool-name');
      if (nameSpan) nameSpan.textContent = 'Arrows';

      const lineDockBtn = document.createElement('button');
      lineDockBtn.type = 'button';
      lineDockBtn.id = 'btn-dock-dedicated-line';
      lineDockBtn.className = 'dock-tool-btn';
      lineDockBtn.title = 'Dedicated Straight Line Tool (No Arrowheads, 2 Endpoints)';
      lineDockBtn.innerHTML = `
        <span class="tool-icon"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="4" y1="20" x2="20" y2="4"/></svg></span>
        <span class="tool-name">Line</span>
      `;
      dockArrowsBtn.parentNode.insertBefore(lineDockBtn, dockArrowsBtn);

      lineDockBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const curSt = store.getState();
        const wasAlreadyLine =
          curSt.activeTool === 'arrows' && curSt.arrowType === 'straight-line';
        const tb = window.__OMNIBOARD__?.toolbar;
        if (tb) {
          tb.popoverDismissed = wasAlreadyLine ? !tb.popoverDismissed : false;
        }
        store.setState(
          {
            activeTool: 'arrows',
            arrowType: 'straight-line',
            arrowStartHeadStyle: 'none',
            arrowEndHeadStyle: 'none'
          },
          'tool:changed'
        );
        store.emit('ink:config', store.getState());
        tb?.syncToolbarUI?.();
      });

      dockArrowsBtn.addEventListener('click', () => {
        if (store.getState().arrowType === 'straight-line') {
          store.setState(
            {
              arrowType: 'arrow',
              arrowEndHeadStyle:
                store.getState().arrowEndHeadStyle === 'none'
                  ? 'stealth'
                  : store.getState().arrowEndHeadStyle
            },
            'ink:config'
          );
        }
      });
    }

    // 3. Wire all [data-arrow-type] buttons in the options bar
    document.querySelectorAll('[data-arrow-type]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const type = btn.getAttribute('data-arrow-type');
        if (type) {
          const patch = { arrowType: type, activeTool: 'arrows' };
          if (type === 'straight-line') {
            patch.arrowStartHeadStyle = 'none';
            patch.arrowEndHeadStyle = 'none';
          } else if (store.getState().arrowEndHeadStyle === 'none') {
            patch.arrowEndHeadStyle = 'stealth';
          }
          store.setState(patch, 'tool:changed');
          store.emit('ink:config', store.getState());
        }
      });
    });

    const syncDedicatedLineAndArrowButtons = () => {
      const st = store.getState();
      const curArrow = st.arrowType || 'arrow';
      const isArrowsTool = st.activeTool === 'arrows';
      const isPureLine = isArrowsTool && curArrow === 'straight-line';

      document.querySelectorAll('[data-arrow-type]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-arrow-type') === curArrow);
      });

      const lineDockEl = document.getElementById('btn-dock-dedicated-line');
      if (lineDockEl && dockArrowsBtn) {
        lineDockEl.classList.toggle('active', isPureLine);
        dockArrowsBtn.classList.toggle('active', isArrowsTool && !isPureLine);
      }
    };

    store.on('state:changed', () => {
      this.syncDockLockVectorIcon();
      this.syncPenBrushVectorIcon();
      this.syncMoreTrayActiveTool();
      this.syncAppearancePopoverState();
      syncDedicatedLineAndArrowButtons();
    });
    store.on('tool:changed', syncDedicatedLineAndArrowButtons);
    store.on('ink:config', syncDedicatedLineAndArrowButtons);
  }
}

export function initVectorUIAndMenus(omniApp) {
  return new VectorUIAndMenusFeature(omniApp);
}

export default initVectorUIAndMenus;