/**
   * OmniBoard PWA — No-Code Visual UI Theme, Icon, Layout & Figma Tokens Studio
   * (`js/features/theme-and-layout-studio.js`)
   *
   * Capabilities:
   *  1. High-Specificity CSS Cascade Override Engine:
   *     - Dynamically overrides both `:root` CSS variables and hardcoded hex styles embedded inside
   *       other `.js` feature modals (Collab, Formula Vault, Atomic Studio, Comms Dock, Top Bar, Main Dock).
   *  2. Visual Palette, Glassmorphism & Corner Radius Editor + Built-in Presets.
   *  3. Figma "Copy as SVG" Icon Swapper (with strict XSS sanitization):
   *     - Users can right-click any icon in Figma -> "Copy as SVG" -> paste directly to replace any tool icon.
   *  4. Drag-Free Toolbar & Group Layout Organizer:
   *     - Move the Main Dock (Bottom, Left, Right, Top-Floating), toggle Compact Top Bar, and reassign
   *       any tool button between the Main Dock and the 4 Collapsible Toolbox Groups.
   *  5. Two-Way Figma Variables / W3C Design Tokens (`.tokens.json`) Bridge:
   *     - Export a W3C Design Tokens JSON file for Figma (Tokens Studio / Figma Variables) or drag-and-drop
   *       an exported Figma JSON file onto the studio to skin the entire app without writing code.
   */

  import { hexToRgba } from '../core/utils.js';
  import { VECTOR_ICONS } from '../ui/vector-icons.js';

  const THEME_STORAGE_KEY = 'omniboard_custom_ui_theme_v1';

  const STUDIO_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`;

  export const DEFAULT_UI_CONFIG = {
    presetName: 'OmniBoard Slate (Default)',
    colors: {
      bgPanel: '#0f172a',
      bgPill: '#1e293b',
      textPrimary: '#f8fafc',
      textSecondary: '#94a3b8',
      accentPrimary: '#2563eb',
      accentHighlight: '#38bdf8',
      borderSubtle: '#334155',
      iconColor: '#e2e8f0'
    },
   metrics: {
     panelRadius: 16,
     buttonRadius: 9,
     blurPx: 16,
     panelOpacity: 0.94,
     uiScale: 100,
     animationsEnabled: true,
     motionSpeed: 1.0 // 1.0 = Fluid Spring, 0.6 = Snappy, 0 = Instant/Off
     },
    layout: {
      dockPosition: 'bottom', // 'bottom' | 'left' | 'right' | 'top-float'
      topBarCompact: false,
      buttonSlots: {} // selectorOrId -> 'main-dock' | 'stem' | 'geometry' | 'media' | 'features'
    },
    customIcons: {} // selectorOrId -> sanitized <svg> markup
  };

  export const THEME_PRESETS = {
    slate: {
      presetName: 'OmniBoard Slate',
      colors: {
        bgPanel: '#0f172a',
        bgPill: '#1e293b',
        textPrimary: '#f8fafc',
        textSecondary: '#94a3b8',
        accentPrimary: '#2563eb',
        accentHighlight: '#38bdf8',
        borderSubtle: '#334155',
        iconColor: '#e2e8f0'
      }
    },
    oled: {
      presetName: 'Obsidian OLED Pitch',
      colors: {
        bgPanel: '#050507',
        bgPill: '#121217',
        textPrimary: '#ffffff',
        textSecondary: '#8e8ea0',
        accentPrimary: '#6366f1',
        accentHighlight: '#a855f7',
        borderSubtle: '#27272a',
        iconColor: '#f4f4f5'
      }
    },
    matcha: {
      presetName: 'Emerald Forest Studio',
      colors: {
        bgPanel: '#062019',
        bgPill: '#0d3328',
        textPrimary: '#ecfdf5',
        textSecondary: '#6ee7b7',
        accentPrimary: '#059669',
        accentHighlight: '#34d399',
        borderSubtle: '#115e59',
        iconColor: '#d1fae5'
      }
    },
    cyber: {
      presetName: 'Synthwave Neon',
      colors: {
        bgPanel: '#160b28',
        bgPill: '#261447',
        textPrimary: '#fdf4ff',
        textSecondary: '#f0abfc',
        accentPrimary: '#db2777',
        accentHighlight: '#00f5d4',
        borderSubtle: '#701a75',
        iconColor: '#f5d0fe'
      }
    },
    daylight: {
      presetName: 'Daylight Paper UI',
      colors: {
        bgPanel: '#f8fafc',
        bgPill: '#e2e8f0',
        textPrimary: '#0f172a',
        textSecondary: '#475569',
        accentPrimary: '#2563eb',
        accentHighlight: '#0284c7',
        borderSubtle: '#cbd5e1',
        iconColor: '#1e293b'
      }
    }
  };

  /**
   * Strictly sanitizes user-pasted Figma <svg> markup so no <script> or on* handlers can execute
   */
  export function sanitizeSvgMarkup(rawSvg) {
    if (!rawSvg || typeof rawSvg !== 'string') return null;
    const trimmed = rawSvg.trim();
    if (!trimmed.toLowerCase().includes('<svg')) return null;

    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(trimmed, 'image/svg+xml');
      const svgEl = doc.querySelector('svg');
      if (!svgEl || doc.querySelector('parsererror')) return null;

      // Remove dangerous elements
      svgEl.querySelectorAll('script, foreignObject, iframe, object, embed').forEach((el) => el.remove());

      // Strip any on* event attributes or javascript: hrefs on all nodes
      const allNodes = [svgEl, ...Array.from(svgEl.querySelectorAll('*'))];
      allNodes.forEach((node) => {
        Array.from(node.attributes || []).forEach((attr) => {
          const name = attr.name.toLowerCase();
          const val = String(attr.value || '').toLowerCase();
          if (name.startsWith('on') || val.includes('javascript:') || val.includes('data:text/html')) {
            node.removeAttribute(attr.name);
          }
        });
      });

      if (!svgEl.getAttribute('viewBox')) {
        const w = svgEl.getAttribute('width') || '24';
        const h = svgEl.getAttribute('height') || '24';
        svgEl.setAttribute('viewBox', `0 0 ${parseFloat(w) || 24} ${parseFloat(h) || 24}`);
      }
      svgEl.setAttribute('width', '16');
      svgEl.setAttribute('height', '16');

      return new XMLSerializer().serializeToString(svgEl);
    } catch (_) {
      return null;
    }
  }

  export class ThemeAndLayoutStudioFeature {
    constructor(omniApp) {
      this.app = omniApp;
      this.onToast = omniApp.showStatusToast;
      this.config = JSON.parse(JSON.stringify(DEFAULT_UI_CONFIG));
      this.activeTab = 'palette'; // 'palette' | 'layout' | 'icons' | 'figma'
      this.selectedIconTargetKey = null;
      this.originalIconsBackup = new Map();
      this.db = null;

      this.injectStudioModalStyles();
      this.buildStudioModalDOM();
      this.injectLauncherButtons();
      this.initStorageAndApply();
      this.bindFluidCanvasAndUIAnimations();
    }

    async initStorageAndApply() {
      // 1. Load from localStorage first for instant zero-flash startup
      try {
        const raw = localStorage.getItem(THEME_STORAGE_KEY);
        if (raw) {
          this.mergeLoadedConfig(JSON.parse(raw));
        }
      } catch (_) {}

      // 2. Load from Dexie IndexedDB if available
      if (window.Dexie) {
        try {
          this.db = new window.Dexie('OmniBoardThemeStudioDB');
          this.db.version(1).stores({ themes: 'id' });
          const saved = await this.db.themes.get('active');
          if (saved && saved.config) {
            this.mergeLoadedConfig(saved.config);
          }
        } catch (_) {}
      }

      this.applyAllCustomizations();
    }

    mergeLoadedConfig(loaded) {
      if (!loaded || typeof loaded !== 'object') return;
      this.config = {
        presetName: loaded.presetName || DEFAULT_UI_CONFIG.presetName,
        colors: { ...DEFAULT_UI_CONFIG.colors, ...(loaded.colors || {}) },
        metrics: { ...DEFAULT_UI_CONFIG.metrics, ...(loaded.metrics || {}) },
        layout: {
          ...DEFAULT_UI_CONFIG.layout,
          ...(loaded.layout || {}),
          buttonSlots: { ...(loaded.layout?.buttonSlots || {}) }
        },
        customIcons: { ...(loaded.customIcons || {}) }
      };
    }

    async saveConfigToStorage() {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(this.config));
      } catch (_) {}
      if (this.db) {
        try {
          await this.db.themes.put({ id: 'active', config: this.config });
        } catch (_) {}
      }
    }

    /**
     * Generates a high-specificity <style id="omni-custom-theme-overrides"> tag at the bottom of <head>
     * so user customizations override even hardcoded hex values inside other .js feature modules!
     */
applyThemeCssOverrides() {
    let styleEl = document.getElementById('omni-custom-theme-overrides');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'omni-custom-theme-overrides';
      document.head.appendChild(styleEl);
    }

    const c = this.config.colors;
    const m = this.config.metrics;
    const l = this.config.layout;
    const panelBgRgba = hexToRgba(c.bgPanel, m.panelOpacity ?? 0.94);

    let dockLayoutCss = '';
    if (l.dockPosition === 'top-float') {
      dockLayoutCss = `
        #bottom-dock-container {
          bottom: auto !important;
          top: 56px !important;
          left: 50% !important;
          transform: translateX(-50%) !important;
        }
        .omni-more-tools-tray {
          bottom: auto !important;
          top: calc(100% + 10px) !important;
        }
      `;
    }

    styleEl.textContent = `
      :root {
        --bg-panel: ${panelBgRgba} !important;
        --bg-pill: ${c.bgPill} !important;
        --text-primary: ${c.textPrimary} !important;
        --text-secondary: ${c.textSecondary} !important;
        --accent-blue: ${c.accentPrimary} !important;
        --border-subtle: ${c.borderSubtle} !important;
      }

      /* Override hardcoded JS feature modals & panels across all modules */
      #top-bar,
      #main-dock,
      .contextual-toolbar,
      .omni-more-tools-tray,
      .omni-hamburger-dropdown,
      .omni-appearance-popover,
      .omni-m1-card,
      .omni-vault-card,
      .omni-atom-modal-card,
      .omni-comms-dock {
        background: ${panelBgRgba} !important;
        color: ${c.textPrimary} !important;
        border-color: ${c.borderSubtle} !important;
        border-radius: ${m.panelRadius}px !important;
        backdrop-filter: blur(${m.blurPx}px) !important;
      }

      /* Override buttons, pills, and tray items */
      .top-pill-btn,
      .dock-tool-btn,
      .omni-more-tray-item,
      .omni-hamburger-item,
      .omni-m1-btn,
      .omni-vault-btn,
      .omni-atom-btn {
        background: ${c.bgPill} !important;
        color: ${c.textPrimary} !important;
        border-color: ${c.borderSubtle} !important;
        border-radius: ${m.buttonRadius}px !important;
      }

      .top-pill-btn:hover,
      .dock-tool-btn:hover,
      .omni-more-tray-item:hover,
      .omni-hamburger-item:hover,
      .omni-m1-btn:hover,
      .omni-vault-btn:hover,
      .omni-atom-btn:hover {
        border-color: ${c.accentHighlight} !important;
      }

      .dock-tool-btn.active,
      .top-pill-btn.active,
      .omni-more-tray-item.active,
      .omni-m1-btn.primary,
      .omni-vault-btn.primary,
      .omni-atom-btn.active {
        background: ${c.accentPrimary} !important;
        border-color: ${c.accentHighlight} !important;
        color: #ffffff !important;
      }

      /* Global SVG Icon Color Tint */
      .dock-tool-btn .tool-icon svg,
      .top-pill-btn svg,
      .omni-more-tray-item svg,
      .omni-hamburger-item svg {
        color: ${c.iconColor} !important;
      }
      .dock-tool-btn.active .tool-icon svg {
        color: #ffffff !important;
      }

      /* Optional Compact Top Bar */
      ${
        l.topBarCompact
          ? `#top-bar .brand-title, #top-bar .pill-label { display: none !important; }`
          : ''
      }
      ${dockLayoutCss}

      /* ==========================================================================
       * COMPLETE FLUID MOTION ENGINE (DRAWERS, TOOLBARS, PRESENT MODE, TOOLS & PAGE FLIP)
       * ========================================================================== */
      :root {
        --omni-ease-spring: cubic-bezier(0.22, 1, 0.36, 1);
        --omni-ease-back: cubic-bezier(0.34, 1.45, 0.64, 1);
        --omni-ease-out: cubic-bezier(0.16, 1, 0.3, 1);
        --omni-dur-fast: ${
          m.animationsEnabled === false ? 0 : Math.round(150 * (m.motionSpeed ?? 1))
        }ms;
        --omni-dur-med: ${
          m.animationsEnabled === false ? 0 : Math.round(240 * (m.motionSpeed ?? 1))
        }ms;
        --omni-dur-present: ${
          m.animationsEnabled === false ? 0 : Math.round(320 * (m.motionSpeed ?? 1))
        }ms;
      }

      body.omni-animations-disabled *,
      body.omni-animations-disabled *::before,
      body.omni-animations-disabled *::after {
        animation-duration: 0ms !important;
        transition-duration: 0ms !important;
      }

      /* Keyframes: Pop-In / Pop-Out for Spawned Tools (Calculator, Chat, 3D, Math, Menus) */
      @keyframes omniToolSpawnIn {
        0% {
          opacity: 0;
          transform: translateY(14px) scale(0.88);
        }
        100% {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      @keyframes omniToolSpawnOut {
        0% {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
        100% {
          opacity: 0;
          transform: translateY(12px) scale(0.9);
        }
      }

      /* Keyframes: Left/Right Side Drawers (Pages Section & Files Manager) */
      @keyframes omniDrawerSlideInLeft {
        0% {
          opacity: 0;
          transform: translateX(-28px) scale(0.98);
        }
        100% {
          opacity: 1;
          transform: translateX(0) scale(1);
        }
      }
      @keyframes omniDrawerSlideOutLeft {
        0% {
          opacity: 1;
          transform: translateX(0) scale(1);
        }
        100% {
          opacity: 0;
          transform: translateX(-28px) scale(0.98);
        }
      }

      /* Keyframes: Contextual Toolbars (Pen, Shape, Text, Eraser, Selection) */
      @keyframes omniToolbarSlideIn {
        0% {
          opacity: 0;
          transform: translateX(-50%) translateY(-12px) scale(0.95);
        }
        100% {
          opacity: 1;
          transform: translateX(-50%) translateY(0) scale(1);
        }
      }
      @keyframes omniToolbarSlideOut {
        0% {
          opacity: 1;
          transform: translateX(-50%) translateY(0) scale(1);
        }
        100% {
          opacity: 0;
          transform: translateX(-50%) translateY(-10px) scale(0.95);
        }
      }

      /* Keyframes: Top Dropdowns & Menus */
      @keyframes omniDropdownPopIn {
        0% {
          opacity: 0;
          transform: translateY(-8px) scale(0.94);
        }
        100% {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      @keyframes omniDropdownPopOut {
        0% {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
        100% {
          opacity: 0;
          transform: translateY(-8px) scale(0.94);
        }
      }

      @keyframes omniModalBackdropFade {
        0% { opacity: 0; }
        100% { opacity: 1; }
      }
      @keyframes omniModalBackdropOut {
        0% { opacity: 1; }
        100% { opacity: 0; }
      }

      /* 1. Presentation Mode Slide-Out & Slide-In Choreography */
      @keyframes omniTopBarReturn {
        0% {
          opacity: 0;
          transform: translateY(-120%);
        }
        100% {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @keyframes omniBottomDockReturn {
        0% {
          opacity: 0;
          transform: translateX(-50%) translateY(120%);
        }
        100% {
          opacity: 1;
          transform: translateX(-50%) translateY(0);
        }
      }

      #top-bar,
      #bottom-dock-container {
        transition:
          transform var(--omni-dur-present) var(--omni-ease-spring),
          opacity var(--omni-dur-present) ease !important;
        will-change: transform, opacity;
      }

      #top-bar.omni-present-returning {
        animation: omniTopBarReturn var(--omni-dur-present) var(--omni-ease-spring) forwards;
      }

      #bottom-dock-container.omni-present-returning:not(.dock-vertical) {
        animation: omniBottomDockReturn var(--omni-dur-present) var(--omni-ease-spring) forwards;
      }

      body.omni-present-leaving #top-bar {
        transform: translateY(-135%) !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }

      body.omni-present-leaving #bottom-dock-container:not(.dock-vertical) {
        transform: translateX(-50%) translateY(150%) !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }

      body.omni-present-leaving #bottom-dock-container.dock-left {
        transform: translateX(-150%) translateY(-50%) !important;
        opacity: 0 !important;
      }

      body.omni-present-leaving #bottom-dock-container.dock-right {
        transform: translateX(150%) translateY(-50%) !important;
        opacity: 0 !important;
      }

      body.omni-present-leaving .contextual-toolbar {
        transform: translateX(-50%) translateY(-140%) !important;
        opacity: 0 !important;
      }

      /* 2. Pages Drawer & Files Drawer Hide / Unhide Animations */
      #pages-drawer:not(.hidden),
      #pages-sidebar:not(.hidden),
      .pages-drawer:not(.hidden),
      #files-drawer:not(.hidden),
      #files-panel:not(.hidden),
      .files-drawer:not(.hidden) {
        animation: omniDrawerSlideInLeft var(--omni-dur-med) var(--omni-ease-spring) forwards;
      }

      #pages-drawer.omni-anim-closing,
      #pages-sidebar.omni-anim-closing,
      .pages-drawer.omni-anim-closing,
      #files-drawer.omni-anim-closing,
      #files-panel.omni-anim-closing,
      .files-drawer.omni-anim-closing {
        animation: omniDrawerSlideOutLeft var(--omni-dur-fast) var(--omni-ease-out) forwards !important;
        pointer-events: none !important;
      }

      /* Page Thumbnail Cards inside Pages Drawer */
      .page-thumb-card,
      .page-thumbnail-item,
      [class*="page-thumb"] {
        transition:
          transform var(--omni-dur-fast) var(--omni-ease-spring),
          border-color var(--omni-dur-fast) ease,
          box-shadow var(--omni-dur-fast) ease !important;
      }
      .page-thumb-card:hover,
      .page-thumbnail-item:hover {
        transform: translateX(3px) scale(1.02);
      }

      /* 3. Contextual Toolbars Hide / Unhide Animations */
      .contextual-toolbar:not(.hidden),
      .omni-appearance-popover:not(.hidden) {
        animation: omniToolbarSlideIn var(--omni-dur-med) var(--omni-ease-spring) forwards;
      }
      .contextual-toolbar.omni-anim-closing,
      .omni-appearance-popover.omni-anim-closing {
        animation: omniToolbarSlideOut var(--omni-dur-fast) var(--omni-ease-out) forwards !important;
        pointer-events: none !important;
      }

      /* 4. Spawning Tools on Board: Calculator, Chat Dock, 3D Cards, Web Embeds, Math Editor */
      #omni-cg50-calculator:not(.hidden),
      .omni-cg50-window:not(.hidden),
      .omni-comms-dock:not(.hidden),
      .omni-comms-restore-pill:not(.hidden),
      .omni-more-tools-tray:not(.hidden),
      #omni-math-inplace-stage:not(.hidden),
      .omni-live-atom-card:not(.hidden),
      .omni-3d-card:not(.hidden),
      .omni-web-card:not(.hidden),
      .omni-camera-card:not(.hidden),
      #qa-hud:not(.hidden),
      #context-menu:not(.hidden),
      .context-menu:not(.hidden) {
        animation: omniToolSpawnIn var(--omni-dur-med) var(--omni-ease-back) forwards;
      }

      #omni-cg50-calculator.omni-anim-closing,
      .omni-cg50-window.omni-anim-closing,
      .omni-comms-dock.omni-anim-closing,
      .omni-comms-restore-pill.omni-anim-closing,
      .omni-more-tools-tray.omni-anim-closing,
      #omni-math-inplace-stage.omni-anim-closing,
      #qa-hud.omni-anim-closing,
      #context-menu.omni-anim-closing,
      .context-menu.omni-anim-closing {
        animation: omniToolSpawnOut var(--omni-dur-fast) var(--omni-ease-out) forwards !important;
        pointer-events: none !important;
      }

      /* 5. Hamburger Menu & Custom Select Dropdowns */
      .omni-hamburger-dropdown:not(.hidden),
      .omni-custom-select-menu:not(.hidden) {
        animation: omniDropdownPopIn var(--omni-dur-fast) var(--omni-ease-spring) forwards;
        transform-origin: top right;
      }
      .omni-hamburger-dropdown.omni-anim-closing,
      .omni-custom-select-menu.omni-anim-closing {
        animation: omniDropdownPopOut var(--omni-dur-fast) var(--omni-ease-out) forwards !important;
        pointer-events: none !important;
      }

      /* 6. Modals (Files Modal, Collab, Vault, Atomic Studio, Chemistry, Theme Studio) */
      #files-modal:not(.hidden),
      .modal-backdrop:not(.hidden),
      .omni-m1-modal-backdrop:not(.hidden),
      .omni-vault-modal-backdrop:not(.hidden),
      .omni-atom-backdrop:not(.hidden),
      .omni-ts-backdrop:not(.hidden),
      #omni-chem-modal:not(.hidden) {
        animation: omniModalBackdropFade var(--omni-dur-fast) ease-out forwards;
      }
      #files-modal.omni-anim-closing,
      .modal-backdrop.omni-anim-closing,
      .omni-m1-modal-backdrop.omni-anim-closing,
      .omni-vault-modal-backdrop.omni-anim-closing,
      .omni-atom-backdrop.omni-anim-closing,
      .omni-ts-backdrop.omni-anim-closing,
      #omni-chem-modal.omni-anim-closing {
        animation: omniModalBackdropOut var(--omni-dur-fast) ease-in forwards !important;
        pointer-events: none !important;
      }

      #files-modal:not(.hidden) > div,
      .modal-backdrop:not(.hidden) > div,
      .omni-m1-modal-backdrop:not(.hidden) .omni-m1-card,
      .omni-vault-modal-backdrop:not(.hidden) .omni-vault-card,
      .omni-atom-backdrop:not(.hidden) .omni-atom-modal-card,
      .omni-ts-backdrop:not(.hidden) .omni-ts-card,
      #omni-chem-modal:not(.hidden) > div {
        animation: omniToolSpawnIn var(--omni-dur-med) var(--omni-ease-spring) forwards;
      }

      /* 7. Collapsible Toolbox Group Accordion Reveal */
      .omni-tray-group.open .omni-tray-group-body {
        animation: omniDropdownPopIn var(--omni-dur-fast) var(--omni-ease-out) forwards;
      }

      /* 8. Tactile Button & Dock Micro-Interactions */
      .dock-tool-btn,
      .top-pill-btn,
      .omni-more-tray-item,
      .omni-hamburger-item,
      .omni-m1-btn,
      .omni-vault-btn,
      .omni-atom-btn {
        transition:
          transform var(--omni-dur-fast) var(--omni-ease-spring),
          background-color var(--omni-dur-fast) ease,
          border-color var(--omni-dur-fast) ease,
          box-shadow var(--omni-dur-fast) ease !important;
        will-change: transform;
      }
      .dock-tool-btn:hover {
        transform: translateY(-3px) scale(1.05);
        box-shadow: 0 8px 18px rgba(0, 0, 0, 0.32);
      }
      .top-pill-btn:hover,
      .omni-more-tray-item:hover,
      .omni-hamburger-item:hover {
        transform: translateY(-1.5px);
      }
      .dock-tool-btn:active,
      .top-pill-btn:active,
      .omni-more-tray-item:active,
      .omni-hamburger-item:active,
      .omni-m1-btn:active,
      .omni-vault-btn:active,
      .omni-atom-btn:active {
        transform: translateY(0) scale(0.93) !important;
      }

      /* 9. 60fps Remote Peer Cursor & Live Preview Glide */
      .omni-remote-peer-cursor {
        transition: left 45ms linear, top 45ms linear;
        will-change: left, top;
      }
      #omni-remote-live-math-box,
      #omni-remote-live-chem-box {
        transition: left 60ms var(--omni-ease-out), top 60ms var(--omni-ease-out);
      }

      /* 10. 3D Book Page-Flip Transition (Forward & Backward Slide Turn) */
      @keyframes omniPageFlipOutNext {
        0% {
          opacity: 1;
          transform: perspective(1800px) rotateY(0deg) scale(1);
          filter: brightness(1);
        }
        100% {
          opacity: 0;
          transform: perspective(1800px) rotateY(-78deg) translateX(-4%) scale(0.96);
          filter: brightness(0.65);
        }
      }

      @keyframes omniPageFlipInNext {
        0% {
          opacity: 0.35;
          transform: perspective(1800px) rotateY(18deg) translateX(3%) scale(0.97);
        }
        100% {
          opacity: 1;
          transform: perspective(1800px) rotateY(0deg) translateX(0) scale(1);
        }
      }

      @keyframes omniPageFlipOutPrev {
        0% {
          opacity: 1;
          transform: perspective(1800px) rotateY(0deg) scale(1);
          filter: brightness(1);
        }
        100% {
          opacity: 0;
          transform: perspective(1800px) rotateY(78deg) translateX(4%) scale(0.96);
          filter: brightness(0.65);
        }
      }

      @keyframes omniPageFlipInPrev {
        0% {
          opacity: 0.35;
          transform: perspective(1800px) rotateY(-18deg) translateX(-3%) scale(0.97);
        }
        100% {
          opacity: 1;
          transform: perspective(1800px) rotateY(0deg) translateX(0) scale(1);
        }
      }

      .omni-page-flip-ghost {
        position: fixed;
        pointer-events: none !important;
        z-index: 548;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
        will-change: transform, opacity, filter;
        backface-visibility: hidden;
      }

      .omni-page-flip-ghost.flip-next {
        transform-origin: left center;
        animation: omniPageFlipOutNext calc(var(--omni-dur-med) * 1.25) var(--omni-ease-spring) forwards;
      }

      .omni-page-flip-ghost.flip-prev {
        transform-origin: right center;
        animation: omniPageFlipOutPrev calc(var(--omni-dur-med) * 1.25) var(--omni-ease-spring) forwards;
      }

      .canvas-container.omni-page-enter-next {
        transform-origin: right center;
        animation: omniPageFlipInNext calc(var(--omni-dur-med) * 1.25) var(--omni-ease-spring);
      }

      .canvas-container.omni-page-enter-prev {
        transform-origin: left center;
        animation: omniPageFlipInPrev calc(var(--omni-dur-med) * 1.25) var(--omni-ease-spring);
      }
    `;
  }

  applyLayoutAndIconOverrides() {
    const dockContainer = document.getElementById('bottom-dock-container');
    if (dockContainer) {
      const pos = this.config.layout.dockPosition;
      dockContainer.classList.remove('dock-vertical', 'dock-left', 'dock-right');
      if (pos === 'left') {
        dockContainer.classList.add('dock-vertical', 'dock-left');
      } else if (pos === 'right') {
        dockContainer.classList.add('dock-vertical', 'dock-right');
      }
    }

    const dockTools = document.querySelector('#main-dock .dock-tools');
    const groupBodies = {
      'main-dock': dockTools,
      stem: document.getElementById('omni-tray-body-stem'),
      geometry: document.getElementById('omni-tray-body-geometry'),
      media: document.getElementById('omni-tray-body-media'),
      features: document.getElementById('omni-tray-body-features')
    };

    Object.entries(this.config.layout.buttonSlots || {}).forEach(([btnId, targetSlot]) => {
      const btn = document.getElementById(btnId);
      const container = groupBodies[targetSlot];
      if (!btn || !container || btn.parentElement === container) return;
      if (targetSlot === 'main-dock') {
        const moreBtn = document.getElementById('btn-dock-more-tools');
        container.insertBefore(btn, moreBtn || null);
      } else {
        container.appendChild(btn);
      }
    });

    Object.entries(this.config.customIcons || {}).forEach(([key, svgMarkup]) => {
      const safeSvg = sanitizeSvgMarkup(svgMarkup);
      if (!safeSvg) return;
      const el = this.resolveButtonElementByKey(key);
      if (!el) return;
      const iconHolder =
        el.querySelector('.tool-icon') ||
        el.querySelector('.omni-more-item-left') ||
        el.querySelector('.omni-hamburger-item-left');
      if (!iconHolder) return;

      if (!this.originalIconsBackup.has(key)) {
        const origSvg = iconHolder.querySelector('svg');
        if (origSvg) this.originalIconsBackup.set(key, origSvg.outerHTML);
      }
      const currentSvg = iconHolder.querySelector('svg');
      if (currentSvg) {
        currentSvg.outerHTML = safeSvg;
      }
    });
  }

  applyAllCustomizations() {
    this.applyThemeCssOverrides();
    this.applyLayoutAndIconOverrides();
    if (!this._fluidAnimBound) {
      this._fluidAnimBound = true;
      this.bindFluidCanvasAndUIAnimations();
    }
  }

  getCustomizableButtonsCatalog() {
    const items = [];
    const seen = new Set();

    const scan = (selector, categoryLabel) => {
      document.querySelectorAll(selector).forEach((btn) => {
        if (btn.id === 'btn-dock-test-shapes') return;
        const key =
          btn.id ||
          (btn.getAttribute('data-tool') ? `tool:${btn.getAttribute('data-tool')}` : null) ||
          (btn.getAttribute('data-more-tool') ? `more:${btn.getAttribute('data-more-tool')}` : null);
        if (!key || seen.has(key)) return;
        seen.add(key);

        const label =
          btn.querySelector('.tool-name')?.textContent ||
          btn.querySelector('.omni-more-item-left span:last-child')?.textContent ||
          btn.textContent.trim();
        items.push({
          key,
          id: btn.id || '',
          label: label.trim() || key,
          category: categoryLabel,
          element: btn
        });
      });
    };

    scan('#main-dock .dock-tool-btn', 'Main Dock');
    scan('#omni-more-tools-tray .omni-more-tray-item', 'More Toolbox');
    scan('#omni-hamburger-dropdown .omni-hamburger-item', 'Top Menu');
    return items;
  }

  resolveButtonElementByKey(key) {
    if (!key) return null;
    if (key.startsWith('tool:')) {
      return document.querySelector(`#main-dock .dock-tool-btn[data-tool="${key.slice(5)}"]`);
    }
    if (key.startsWith('more:')) {
      return document.querySelector(
        `#omni-more-tools-tray .omni-more-tray-item[data-more-tool="${key.slice(5)}"]`
      );
    }
    return document.getElementById(key);
  }

  injectLauncherButtons() {
    const attach = () => {
      const featBody =
        document.getElementById('omni-pref-features-body') ||
        document.getElementById('omni-tray-body-features') ||
        document.getElementById('omni-more-tools-tray');
      if (featBody && !document.getElementById('btn-more-theme-studio')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btn-more-theme-studio';
        btn.className = 'omni-more-tray-item';
        btn.innerHTML = `
          <span class="omni-more-item-left">${STUDIO_ICON_SVG}<span>UI &amp; Figma Theme Studio</span></span>
          <span class="omni-more-shortcut">UI</span>
        `;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          document.getElementById('omni-hamburger-dropdown')?.classList.add('hidden');
          document.getElementById('omni-more-tools-tray')?.classList.add('hidden');
          this.openStudioModal();
        });
        featBody.appendChild(btn);
      }

      if (featBody && !document.getElementById('btn-more-toggle-animations')) {
        const animBtn = document.createElement('button');
        animBtn.type = 'button';
        animBtn.id = 'btn-more-toggle-animations';
        animBtn.className = 'omni-more-tray-item';
        animBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleGlobalAnimations();
        });
        featBody.appendChild(animBtn);
        this.syncAnimationToggleButtonUI();
      }

      const hamDropdown = document.getElementById('omni-hamburger-dropdown');
      if (hamDropdown && !document.getElementById('ham-item-theme-studio') && !document.getElementById('btn-more-theme-studio')) {
        const hBtn = document.createElement('button');
        hBtn.type = 'button';
        hBtn.id = 'ham-item-theme-studio';
        hBtn.className = 'omni-hamburger-item';
        hBtn.innerHTML = `
          <span class="omni-hamburger-item-left">${STUDIO_ICON_SVG}<span>UI &amp; Figma Theme Studio</span></span>
          <span class="omni-hamburger-badge">Figma</span>
        `;
        hBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          hamDropdown.classList.add('hidden');
          this.openStudioModal();
        });
        hamDropdown.appendChild(hBtn);
      }

      this.applyLayoutAndIconOverrides();
    };

    attach();
    setTimeout(attach, 350);
  }

  injectStudioModalStyles() {
    document.getElementById('omniboard-theme-studio-styles')?.remove();
    const style = document.createElement('style');
    style.id = 'omniboard-theme-studio-styles';
    style.textContent = `
      .omni-ts-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9850;
        background: rgba(2, 6, 23, 0.78);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 14px;
        backdrop-filter: blur(8px);
        font-family: Inter, system-ui, sans-serif;
      }
      .omni-ts-backdrop.hidden {
        display: none !important;
      }
      .omni-ts-card {
        width: min(860px, 96vw);
        max-height: 88vh;
        background: #0f172a;
        color: #f8fafc;
        border: 1.5px solid #38bdf8;
        border-radius: 18px;
        box-shadow: 0 28px 70px rgba(0, 0, 0, 0.78);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .omni-ts-header {
        padding: 12px 18px;
        background: rgba(15, 23, 42, 0.96);
        border-bottom: 1px solid #334155;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .omni-ts-tabs {
        display: flex;
        gap: 6px;
        padding: 8px 18px;
        background: #090d16;
        border-bottom: 1px solid #334155;
        flex-wrap: wrap;
      }
      .omni-ts-body {
        flex: 1;
        padding: 16px 18px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .omni-ts-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 10px;
      }
      .omni-ts-field {
        background: rgba(30, 41, 59, 0.65);
        border: 1px solid #334155;
        border-radius: 10px;
        padding: 8px 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 11.5px;
        font-weight: 700;
      }
      .omni-ts-field input[type="color"] {
        width: 34px;
        height: 26px;
        border: none;
        border-radius: 6px;
        background: transparent;
        cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  buildStudioModalDOM() {
    document.getElementById('omni-theme-studio-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'omni-theme-studio-modal';
    modal.className = 'omni-ts-backdrop hidden';

    modal.innerHTML = `
      <div class="omni-ts-card" role="dialog" aria-label="No-Code Visual Theme, Icon & Figma Studio">
        <div class="omni-ts-header">
          <div style="display:flex;align-items:center;gap:8px;font-size:15px;font-weight:900;color:#38bdf8;">
            ${STUDIO_ICON_SVG}
            <span>Visual UI, Icon, Layout &amp; Figma Tokens Studio</span>
          </div>
          <div style="display:inline-flex;gap:6px;">
            <button type="button" class="omni-m1-btn danger" id="btn-ts-reset">↺ Reset Factory Default</button>
            <button type="button" class="omni-m1-btn" id="btn-ts-close">✕</button>
          </div>
        </div>

        <div class="omni-ts-tabs">
          <button type="button" class="omni-m1-btn primary" data-ts-tab="palette" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.palette}<span>1. Colors &amp; Glass</span></button>
          <button type="button" class="omni-m1-btn" data-ts-tab="layout" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.geometry}<span>2. Toolbar &amp; Group Layout</span></button>
          <button type="button" class="omni-m1-btn" data-ts-tab="icons" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.spark}<span>3. Figma SVG Icon Swapper</span></button>
          <button type="button" class="omni-m1-btn" data-ts-tab="figma" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.download}<span>4. Figma Tokens JSON</span></button>
        </div>

        <div class="omni-ts-body" id="omni-ts-body-container"></div>
      </div>
    `;

    document.body.appendChild(modal);
    this.modalEl = modal;

    modal.querySelector('#btn-ts-close')?.addEventListener('click', () => {
      modal.classList.add('hidden');
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    modal.querySelector('#btn-ts-reset')?.addEventListener('click', () => {
      this.resetToFactoryDefault();
    });

    modal.querySelectorAll('[data-ts-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.getAttribute('data-ts-tab');
        modal.querySelectorAll('[data-ts-tab]').forEach((b) => {
          b.classList.toggle('primary', b === btn);
        });
        this.renderActiveTabContent();
      });
    });
  }

  openStudioModal() {
    this.modalEl?.classList.remove('hidden');
    this.renderActiveTabContent();
  }

  renderActiveTabContent() {
    const body = this.modalEl?.querySelector('#omni-ts-body-container');
    if (!body) return;
    const c = this.config.colors;
    const m = this.config.metrics;
    const l = this.config.layout;

    if (this.activeTab === 'palette') {
      const presetBtns = Object.entries(THEME_PRESETS)
        .map(
          ([k, p]) =>
            `<button type="button" class="omni-m1-btn" data-ts-preset="${k}">${p.presetName}</button>`
        )
        .join('');

      body.innerHTML = `
        <div>
          <div style="font-size:11px;font-weight:800;color:#94a3b8;text-transform:uppercase;margin-bottom:6px;">Quick Theme Presets</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">${presetBtns}</div>
        </div>

        <div>
          <div style="font-size:11px;font-weight:800;color:#94a3b8;text-transform:uppercase;margin-bottom:6px;">Global Color Palette (Overrides All JS Modules)</div>
          <div class="omni-ts-grid">
            <label class="omni-ts-field"><span>Panel Background</span><input type="color" data-ts-color="bgPanel" value="${c.bgPanel}" /></label>
            <label class="omni-ts-field"><span>Button / Pill Fill</span><input type="color" data-ts-color="bgPill" value="${c.bgPill}" /></label>
            <label class="omni-ts-field"><span>Primary Text</span><input type="color" data-ts-color="textPrimary" value="${c.textPrimary}" /></label>
            <label class="omni-ts-field"><span>Secondary Text</span><input type="color" data-ts-color="textSecondary" value="${c.textSecondary}" /></label>
            <label class="omni-ts-field"><span>Active Accent</span><input type="color" data-ts-color="accentPrimary" value="${c.accentPrimary}" /></label>
            <label class="omni-ts-field"><span>Highlight Glow</span><input type="color" data-ts-color="accentHighlight" value="${c.accentHighlight}" /></label>
            <label class="omni-ts-field"><span>Borders &amp; Dividers</span><input type="color" data-ts-color="borderSubtle" value="${c.borderSubtle}" /></label>
            <label class="omni-ts-field"><span>SVG Icon Tint</span><input type="color" data-ts-color="iconColor" value="${c.iconColor}" /></label>
          </div>
        </div>

        <div>
          <div style="font-size:11px;font-weight:800;color:#94a3b8;text-transform:uppercase;margin-bottom:6px;">Corner Roundness, Glass &amp; Fluid Motion</div>
          <div class="omni-ts-grid">
            <label class="omni-ts-field">
              <span>Panel Radius (${m.panelRadius}px)</span>
              <input type="range" data-ts-metric="panelRadius" min="0" max="28" value="${m.panelRadius}" style="width:85px;" />
            </label>
            <label class="omni-ts-field">
              <span>Button Radius (${m.buttonRadius}px)</span>
              <input type="range" data-ts-metric="buttonRadius" min="0" max="22" value="${m.buttonRadius}" style="width:85px;" />
            </label>
            <label class="omni-ts-field">
              <span>Glass Blur (${m.blurPx}px)</span>
              <input type="range" data-ts-metric="blurPx" min="0" max="32" value="${m.blurPx}" style="width:85px;" />
            </label>
            <label class="omni-ts-field">
              <span>Panel Opacity (${Math.round((m.panelOpacity ?? 0.94) * 100)}%)</span>
              <input type="range" data-ts-metric="panelOpacity" min="0.5" max="1" step="0.02" value="${m.panelOpacity ?? 0.94}" style="width:85px;" />
            </label>
            <label class="omni-ts-field">
              <span>Animation Speed (${m.motionSpeed === 0 ? 'Off' : `${m.motionSpeed ?? 1}x`})</span>
              <input type="range" data-ts-metric="motionSpeed" min="0" max="1.6" step="0.2" value="${m.motionSpeed ?? 1.0}" style="width:85px;" />
            </label>
          </div>
        </div>
      `;

      body.querySelectorAll('[data-ts-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = THEME_PRESETS[btn.getAttribute('data-ts-preset')];
          if (!preset) return;
          this.config.presetName = preset.presetName;
          this.config.colors = { ...this.config.colors, ...preset.colors };
          this.applyAllCustomizations();
          this.saveConfigToStorage();
          this.renderActiveTabContent();
        });
      });

      body.querySelectorAll('[data-ts-color]').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const k = inp.getAttribute('data-ts-color');
          this.config.colors[k] = e.target.value;
          this.applyThemeCssOverrides();
          this.saveConfigToStorage();
        });
      });

      body.querySelectorAll('[data-ts-metric]').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const k = inp.getAttribute('data-ts-metric');
          this.config.metrics[k] = parseFloat(e.target.value);
          if (k === 'motionSpeed') {
            this.config.metrics.animationsEnabled = this.config.metrics.motionSpeed > 0;
            this.syncAnimationToggleButtonUI();
          }
          this.applyThemeCssOverrides();
          this.saveConfigToStorage();
        });
      });
      return;
    }

    if (this.activeTab === 'layout') {
      const trayItems = Array.from(
        document.querySelectorAll('#omni-more-tools-tray .omni-more-tray-item')
      ).filter((b) => b.id);

      const slotRowsHtml = trayItems
        .map((btn) => {
          const currentGroup =
            this.config.layout.buttonSlots[btn.id] ||
            btn.closest('.omni-tray-group')?.getAttribute('data-tray-group') ||
            'stem';
          const label = btn.querySelector('.omni-more-item-left span:last-child')?.textContent || btn.id;
          return `
            <div class="omni-ts-field">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${label}</span>
              <select data-ts-slot-btn="${btn.id}" style="background:#090d16;color:#f8fafc;border:1px solid #334155;border-radius:6px;padding:3px 6px;font-size:11px;">
                <option value="stem" ${currentGroup === 'stem' ? 'selected' : ''}>STEM Studio</option>
                <option value="geometry" ${currentGroup === 'geometry' ? 'selected' : ''}>Geometry</option>
                <option value="media" ${currentGroup === 'media' ? 'selected' : ''}>Media</option>
                <option value="features" ${currentGroup === 'features' ? 'selected' : ''}>Features</option>
              </select>
            </div>
          `;
        })
        .join('');

      body.innerHTML = `
        <div>
          <div style="font-size:11px;font-weight:800;color:#94a3b8;text-transform:uppercase;margin-bottom:6px;">Main Dock Position &amp; Top Bar</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button type="button" class="omni-m1-btn ${l.dockPosition === 'bottom' ? 'primary' : ''}" data-ts-dock="bottom">Bottom Dock</button>
            <button type="button" class="omni-m1-btn ${l.dockPosition === 'left' ? 'primary' : ''}" data-ts-dock="left">Left Vertical Dock</button>
            <button type="button" class="omni-m1-btn ${l.dockPosition === 'right' ? 'primary' : ''}" data-ts-dock="right">Right Vertical Dock</button>
            <button type="button" class="omni-m1-btn ${l.dockPosition === 'top-float' ? 'primary' : ''}" data-ts-dock="top-float">Top Floating Dock</button>
            <button type="button" class="omni-m1-btn ${l.topBarCompact ? 'primary' : ''}" id="btn-ts-compact-top">Compact Top Bar: ${l.topBarCompact ? 'ON' : 'OFF'}</button>
          </div>
        </div>

        <div>
          <div style="font-size:11px;font-weight:800;color:#94a3b8;text-transform:uppercase;margin-bottom:6px;">Reassign Tools Between the 4 Collapsible Toolbox Groups</div>
          <div class="omni-ts-grid">${slotRowsHtml}</div>
        </div>
      `;

      body.querySelectorAll('[data-ts-dock]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.config.layout.dockPosition = btn.getAttribute('data-ts-dock');
          this.applyAllCustomizations();
          this.saveConfigToStorage();
          this.renderActiveTabContent();
        });
      });

      body.querySelector('#btn-ts-compact-top')?.addEventListener('click', () => {
        this.config.layout.topBarCompact = !this.config.layout.topBarCompact;
        this.applyAllCustomizations();
        this.saveConfigToStorage();
        this.renderActiveTabContent();
      });

      body.querySelectorAll('[data-ts-slot-btn]').forEach((sel) => {
        sel.addEventListener('change', (e) => {
          const btnId = sel.getAttribute('data-ts-slot-btn');
          this.config.layout.buttonSlots[btnId] = e.target.value;
          this.applyLayoutAndIconOverrides();
          this.saveConfigToStorage();
        });
      });
      return;
    }

    if (this.activeTab === 'icons') {
      const catalog = this.getCustomizableButtonsCatalog();
      if (!this.selectedIconTargetKey && catalog.length > 0) {
        this.selectedIconTargetKey = catalog[0].key;
      }

      const optionsHtml = catalog
        .map(
          (item) =>
            `<option value="${item.key}" ${item.key === this.selectedIconTargetKey ? 'selected' : ''}>[${item.category}] ${item.label}</option>`
        )
        .join('');

      const existingSvg = this.config.customIcons[this.selectedIconTargetKey] || '';

      body.innerHTML = `
        <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">
          <strong>How to swap any icon from Figma without code:</strong> In Figma, right-click any vector icon, click <strong>Copy/Paste as → Copy as SVG</strong>, select the target OmniBoard button below, and paste!
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <label style="font-size:12px;font-weight:800;">Target Tool Button:</label>
          <select id="ts-icon-target-select" style="flex:1;min-width:220px;background:#090d16;color:#f8fafc;border:1px solid #38bdf8;border-radius:8px;padding:7px 10px;font-size:12px;font-weight:700;">
            ${optionsHtml}
          </select>
        </div>
        <textarea id="ts-svg-paste-box" class="omni-m1-textarea" style="min-height:110px;" placeholder="Paste <svg ...>...</svg> code copied from Figma here...">${existingSvg}</textarea>
        <div style="display:flex;gap:8px;">
          <button type="button" class="omni-m1-btn success" id="btn-ts-apply-svg" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.spark}<span>Apply Custom SVG Icon</span></button>
          <button type="button" class="omni-m1-btn" id="btn-ts-restore-svg">Restore Default Icon</button>
        </div>
      `;

      body.querySelector('#ts-icon-target-select')?.addEventListener('change', (e) => {
        this.selectedIconTargetKey = e.target.value;
        this.renderActiveTabContent();
      });

      body.querySelector('#btn-ts-apply-svg')?.addEventListener('click', () => {
        const raw = body.querySelector('#ts-svg-paste-box')?.value || '';
        const clean = sanitizeSvgMarkup(raw);
        if (!clean) {
          this.onToast?.('Please paste valid <svg>...</svg> markup copied from Figma.');
          return;
        }
        this.config.customIcons[this.selectedIconTargetKey] = clean;
        this.applyLayoutAndIconOverrides();
        this.saveConfigToStorage();
        this.onToast?.('Custom Figma SVG Icon applied!');
      });

      body.querySelector('#btn-ts-restore-svg')?.addEventListener('click', () => {
        const key = this.selectedIconTargetKey;
        delete this.config.customIcons[key];
        const orig = this.originalIconsBackup.get(key);
        const el = this.resolveButtonElementByKey(key);
        const svgNode = el?.querySelector('svg');
        if (orig && svgNode) svgNode.outerHTML = orig;
        this.saveConfigToStorage();
        this.renderActiveTabContent();
        this.onToast?.('Restored original tool icon.');
      });
      return;
    }

    const w3cTokensJson = JSON.stringify(this.buildW3CFigmaTokensPayload(), null, 2);
    body.innerHTML = `
      <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">
        Export your current UI as a <strong>W3C Design Tokens / Figma Variables (<code>.tokens.json</code>)</strong> file, edit colors/radii/icons in Figma (via <em>Tokens Studio</em> or native <em>Figma Variables</em>), and import or paste the JSON back here!
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="omni-m1-btn primary" id="btn-ts-export-figma" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.upload}<span>Download Figma .tokens.json</span></button>
        <button type="button" class="omni-m1-btn success" id="btn-ts-import-figma" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.download}<span>Upload Figma .tokens.json File</span></button>
        <button type="button" class="omni-m1-btn" id="btn-ts-apply-json-box" style="display:inline-flex;align-items:center;gap:4px;">${VECTOR_ICONS.bolt}<span>Apply Edited JSON Below</span></button>
      </div>
      <textarea id="ts-figma-json-box" class="omni-m1-textarea" style="min-height:210px;font-size:11px;">${w3cTokensJson}</textarea>
    `;

    body.querySelector('#btn-ts-export-figma')?.addEventListener('click', () => {
      const blob = new Blob([w3cTokensJson], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'omniboard-figma-theme.tokens.json';
      a.click();
      URL.revokeObjectURL(url);
      this.onToast?.('Exported omniboard-figma-theme.tokens.json for Figma!');
    });

    body.querySelector('#btn-ts-apply-json-box')?.addEventListener('click', () => {
      const raw = body.querySelector('#ts-figma-json-box')?.value || '';
      this.importFromFigmaTokensJsonString(raw);
    });

    body.querySelector('#btn-ts-import-figma')?.addEventListener('click', () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => this.importFromFigmaTokensJsonString(String(ev.target.result));
        reader.readAsText(file);
      });
      inp.click();
    });
  }

  buildW3CFigmaTokensPayload() {
    const c = this.config.colors;
    const m = this.config.metrics;
    return {
      $schema: 'https://tr.designtokens.org/format/',
      meta: { name: this.config.presetName, generator: 'OmniBoard Figma Studio' },
      color: {
        bgPanel: { $type: 'color', $value: c.bgPanel },
        bgPill: { $type: 'color', $value: c.bgPill },
        textPrimary: { $type: 'color', $value: c.textPrimary },
        textSecondary: { $type: 'color', $value: c.textSecondary },
        accentPrimary: { $type: 'color', $value: c.accentPrimary },
        accentHighlight: { $type: 'color', $value: c.accentHighlight },
        borderSubtle: { $type: 'color', $value: c.borderSubtle },
        iconColor: { $type: 'color', $value: c.iconColor }
      },
      dimension: {
        panelRadius: { $type: 'dimension', $value: `${m.panelRadius}px` },
        buttonRadius: { $type: 'dimension', $value: `${m.buttonRadius}px` },
        blurPx: { $type: 'dimension', $value: `${m.blurPx}px` }
      },
      layout: this.config.layout,
      customIcons: this.config.customIcons
    };
  }

  importFromFigmaTokensJsonString(rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      const readToken = (node) =>
        node && typeof node === 'object' ? node.$value ?? node.value ?? null : node;

      if (parsed.color && typeof parsed.color === 'object') {
        Object.keys(this.config.colors).forEach((k) => {
          const v = readToken(parsed.color[k]);
          if (typeof v === 'string' && v.trim()) this.config.colors[k] = v.trim();
        });
      } else if (parsed.colors && typeof parsed.colors === 'object') {
        Object.assign(this.config.colors, parsed.colors);
      }

      if (parsed.dimension && typeof parsed.dimension === 'object') {
        ['panelRadius', 'buttonRadius', 'blurPx'].forEach((k) => {
          const v = parseFloat(readToken(parsed.dimension[k]));
          if (!Number.isNaN(v)) this.config.metrics[k] = v;
        });
      }
      if (parsed.layout && typeof parsed.layout === 'object') {
        this.config.layout = { ...this.config.layout, ...parsed.layout };
      }
      if (parsed.customIcons && typeof parsed.customIcons === 'object') {
        Object.entries(parsed.customIcons).forEach(([k, svg]) => {
          const safe = sanitizeSvgMarkup(svg);
          if (safe) this.config.customIcons[k] = safe;
        });
      }

      this.applyAllCustomizations();
      this.saveConfigToStorage();
      this.renderActiveTabContent();
      this.onToast?.('Imported & applied Figma Design Tokens JSON!');
    } catch (_) {
      this.onToast?.('Invalid JSON format. Could not parse Figma Design Tokens.');
    }
  }

  resetToFactoryDefault() {
    this.originalIconsBackup.forEach((origSvg, key) => {
      const el = this.resolveButtonElementByKey(key);
      const svgNode = el?.querySelector('svg');
      if (svgNode) svgNode.outerHTML = origSvg;
    });
    this.config = JSON.parse(JSON.stringify(DEFAULT_UI_CONFIG));
    this.applyAllCustomizations();
    this.syncAnimationToggleButtonUI();
    this.saveConfigToStorage();
    this.renderActiveTabContent();
    this.onToast?.('Restored OmniBoard Factory UI & Icons!');
  }

  isAnimationsActive() {
    return (
      this.config.metrics.animationsEnabled !== false &&
      (this.config.metrics.motionSpeed ?? 1) > 0
    );
  }

  toggleGlobalAnimations(forceState = null) {
    const next =
      typeof forceState === 'boolean' ? forceState : !this.isAnimationsActive();
    this.config.metrics.animationsEnabled = next;
    if (next && (this.config.metrics.motionSpeed ?? 0) <= 0) {
      this.config.metrics.motionSpeed = 1.0;
    }
    document.body.classList.toggle('omni-animations-disabled', !next);
    this.applyThemeCssOverrides();
    this.syncAnimationToggleButtonUI();
    this.saveConfigToStorage();
    this.onToast?.(
      next
        ? 'Fluid UI & Tool Animations: ON'
        : 'Fluid UI & Tool Animations: OFF (Instant Mode)'
    );
  }

  syncAnimationToggleButtonUI() {
    const on = this.isAnimationsActive();
    document.body.classList.toggle('omni-animations-disabled', !on);
    const btn = document.getElementById('btn-more-toggle-animations');
    if (btn) {
      btn.classList.toggle('active', on);
      btn.innerHTML = `
        <span class="omni-more-item-left">
          <span>${VECTOR_ICONS.spark}</span>
          <span>UI Animations</span>
        </span>
        <span class="omni-more-shortcut" style="color:${on ? '#34d399' : '#94a3b8'};">${
          on ? 'ON' : 'OFF'
        }</span>
      `;
    }
  }

  bindFluidCanvasAndUIAnimations() {
    this.syncAnimationToggleButtonUI();

    const playToolbarReturnAnimation = () => {
      document.body.classList.remove('omni-presenting', 'omni-present-leaving');
      if (!this.isAnimationsActive()) return;

      const topBar = document.getElementById('top-bar');
      const bottomDock = document.getElementById('bottom-dock-container');
      const dur = Math.max(180, Math.round(340 * (this.config.metrics.motionSpeed ?? 1)));

      [topBar, bottomDock].forEach((el) => {
        if (!el) return;
        el.classList.remove('omni-present-returning');
        void el.offsetWidth;
        el.classList.add('omni-present-returning');
        setTimeout(() => el.classList.remove('omni-present-returning'), dur);
      });
    };

    const bindPresentHooks = () => {
      // Strictly bind only the Enter-Presentation button (never match the Exit-Presentation button)
      const enterPresentBtn = document.getElementById('btn-present') || document.getElementById('btn-top-present');
      if (enterPresentBtn && !enterPresentBtn.__omniPresentBound) {
        enterPresentBtn.__omniPresentBound = true;
        enterPresentBtn.addEventListener(
          'click',
          () => {
            this.app.features?.get('vector-ui-and-menus')?.closeAllCustomMenus?.();
            if (!this.isAnimationsActive()) return;
            document.body.classList.add('omni-present-leaving');
            setTimeout(() => {
              document.body.classList.remove('omni-present-leaving');
            }, 260);
          },
          { capture: true }
        );
      }

      // Bind any Exit-Presentation button so tools animate back in on click
      const exitBtns = document.querySelectorAll(
        '#btn-exit-present, #btn-exit-presentation, .exit-present-btn, [id*="exit-present"]'
      );
      exitBtns.forEach((eb) => {
        if (eb.__omniExitPresentBound) return;
        eb.__omniExitPresentBound = true;
        eb.addEventListener('click', () => {
          setTimeout(playToolbarReturnAnimation, 20);
        });
      });

      if (!this.__omniFullscreenWatcherBound) {
        this.__omniFullscreenWatcherBound = true;

        document.addEventListener('fullscreenchange', () => {
          if (!document.fullscreenElement) {
            playToolbarReturnAnimation();
          }
        });

        window.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            setTimeout(playToolbarReturnAnimation, 20);
          }
        });

        // Watch body class or #top-bar visibility changes so exiting Present Mode by ANY method restores tools
        const topBar = document.getElementById('top-bar');
        if (topBar) {
          let wasHidden = topBar.classList.contains('hidden');
          const obs = new MutationObserver(() => {
            const isHidden = topBar.classList.contains('hidden');
            if (wasHidden && !isHidden) {
              playToolbarReturnAnimation();
            }
            wasHidden = isHidden;
          });
          obs.observe(topBar, { attributes: true, attributeFilter: ['class'] });
        }
      }
    };
    bindPresentHooks();
    setTimeout(bindPresentHooks, 400);

    const hookGeometryToolsAnimation = () => {
      const gt = this.app.geometryTools || this.app.features?.get('geometry-tools');
      if (!gt || gt.__omniGeomAnimHooked) return;
      gt.__omniGeomAnimHooked = true;

      const animState = {
        ruler: { scale: 1, alpha: 1 },
        protractor: { scale: 1, alpha: 1 },
        compass: { scale: 1, alpha: 1 }
      };

      const runInstrumentSpring = (which, opening = true, onDone = null) => {
        if (!this.isAnimationsActive()) {
          animState[which].scale = 1;
          animState[which].alpha = 1;
          onDone?.();
          gt.inkEngine?.scheduleLiveOverlayRepaint?.();
          return;
        }
        const dur = Math.max(110, Math.round(210 * (this.config.metrics.motionSpeed ?? 1)));
        const t0 = performance.now();

        const tick = (now) => {
          const p = Math.min(1, (now - t0) / dur);
          if (opening) {
            const c1 = 1.70158;
            const c3 = c1 + 1;
            const spring = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
            animState[which].scale = 0.68 + 0.32 * spring;
            animState[which].alpha = p;
          } else {
            animState[which].scale = 1 - 0.28 * p;
            animState[which].alpha = 1 - p;
          }
          gt.inkEngine?.scheduleLiveOverlayRepaint?.();
          if (p < 1) {
            requestAnimationFrame(tick);
          } else {
            animState[which].scale = 1;
            animState[which].alpha = 1;
            onDone?.();
            gt.inkEngine?.scheduleLiveOverlayRepaint?.();
          }
        };
        requestAnimationFrame(tick);
      };

      const origToggle = gt.toggleInstrument.bind(gt);
      gt.toggleInstrument = (which) => {
        const inst = gt[which];
        if (!inst) return origToggle(which);
        const wasVisible = Boolean(inst.visible);
        if (!wasVisible) {
          origToggle(which);
          runInstrumentSpring(which, true);
        } else {
          runInstrumentSpring(which, false, () => {
            origToggle(which);
          });
        }
      };

      const wrapRender = (methodName, key, getCenter) => {
        if (typeof gt[methodName] !== 'function') return;
        const origFn = gt[methodName].bind(gt);
        gt[methodName] = (ctx, zoom) => {
          const st = animState[key];
          if (!st || (st.scale === 1 && st.alpha === 1)) {
            return origFn(ctx, zoom);
          }
          const { cx, cy } = getCenter();
          ctx.save();
          ctx.globalAlpha *= Math.max(0, Math.min(1, st.alpha));
          ctx.translate(cx, cy);
          ctx.scale(st.scale, st.scale);
          ctx.translate(-cx, -cy);
          origFn(ctx, zoom);
          ctx.restore();
        };
      };

      wrapRender('renderRuler', 'ruler', () => ({ cx: gt.ruler.x, cy: gt.ruler.y }));
      wrapRender('renderProtractor', 'protractor', () => ({
        cx: gt.protractor.x,
        cy: gt.protractor.y
      }));
      wrapRender('renderCompass', 'compass', () => ({
        cx: gt.compass.nx,
        cy: gt.compass.ny
      }));
    };
    hookGeometryToolsAnimation();
    setTimeout(hookGeometryToolsAnimation, 350);

    // Task 1: Strictly animate ONLY stamped cards (Math, Chem, Sticky Notes, Static Atom Diagrams).
    // Shapes, Lines, Arrows, Freehand Strokes, and Cartesian Graphs spawn with ZERO animation!
    const STAMP_ANIM_WHITELIST = new Set([
      'latex-math',
      'chem-equation',
      'atomic-model-diagram',
      'sticky-note'
    ]);

    const canvas = this.app?.boardManager?.canvas;
    if (canvas) {
      canvas.on('object:added', (opt) => {
        const obj = opt.target;
        if (!obj || obj.__popAnimated || !this.isAnimationsActive()) return;

        // Explicitly skip shapes, lines, arrows, paths, and cartesian graphs
        if (!STAMP_ANIM_WHITELIST.has(obj.omniType)) return;

        const st = this.app.store?.getState?.();
        if (st?.isPageSwitching) return;
        const collab = this.app.features?.get('collab-podcast-and-recovery');
        if (collab?.isApplyingRemoteDelta) return;

        obj.__popAnimated = true;

        const targetScaleX = obj.scaleX || 1;
        const targetScaleY = obj.scaleY || 1;
        const startScaleX = targetScaleX * 0.82;
        const startScaleY = targetScaleY * 0.82;
        const duration = Math.max(95, Math.round(175 * (this.config.metrics.motionSpeed ?? 1)));
        const t0 = performance.now();

        obj.set({ scaleX: startScaleX, scaleY: startScaleY });

        const step = (now) => {
          const p = Math.min(1, (now - t0) / duration);
          const c1 = 1.70158;
          const c3 = c1 + 1;
          const ease = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);

          obj.set({
            scaleX: startScaleX + (targetScaleX - startScaleX) * ease,
            scaleY: startScaleY + (targetScaleY - startScaleY) * ease
          });
          obj.setCoords();
          canvas.requestRenderAll();

          if (p < 1) {
            requestAnimationFrame(step);
          }
        };

        requestAnimationFrame(step);
      });
    }

    this.bindCartesianGraphStretchResize();
    this.bindPageFlipTransition();
    this.bindPagesSidebarSlideAnimation();
    this.bindBorderless3DModelsAndDrawOver();
  }

  /**
   * Smoothly slides the Pages Thumbnail Sidebar (#pages-sidebar / #pages-drawer)
   * in and out when clicking the Top-Bar "Pages" button.
   */
  bindPagesSidebarSlideAnimation() {
    if (this.__pagesSlideHooked) return;
    this.__pagesSlideHooked = true;

    let styleEl = document.getElementById('omni-pages-and-3d-cutout-styles');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'omni-pages-and-3d-cutout-styles';
      document.head.appendChild(styleEl);
    }

    styleEl.textContent = `
      /* Pages drawer clean hide & entrance animation */
      .page-sidebar.hidden,
      [data-omni-pages-panel="true"].hidden,
      [data-omni-pages-panel="true"].collapsed,
      [data-omni-pages-panel="true"].closed,
      [data-omni-pages-panel="true"].omni-pages-closed {
        display: none !important;
      }

      .page-sidebar:not(.hidden) {
        animation: omniSidebarSlideIn 160ms cubic-bezier(0.16, 1, 0.3, 1);
      }
      @keyframes omniSidebarSlideIn {
        from {
          opacity: 0;
          transform: translateX(-16px);
        }
        to {
          opacity: 1;
          transform: translateX(0);
        }
      }

      /* Task 3 & 4: Borderless Transparent 3D Viewports + Pen Draw-Over Layering */
      body.omni-has-live-3d .canvas-container {
        background: transparent !important;
      }
      body.omni-has-live-3d .canvas-container .lower-canvas {
        background: transparent !important;
        z-index: 2 !important;
        pointer-events: none !important;
      }
      body.omni-has-live-3d .canvas-container #overlay-canvas {
        z-index: 3 !important;
      }
      body.omni-has-live-3d .canvas-container .upper-canvas {
        z-index: 4 !important;
      }

      .omni-live-atom-card,
      .omni-3d-card {
        position: fixed !important;
        border: none !important;
        box-shadow: none !important;
        background: transparent !important;
        overflow: visible !important;
        z-index: 1 !important;
        pointer-events: none !important;
      }

      .omni-live-atom-card.show-bg-box,
      .omni-3d-card.show-bg-box {
        background: rgba(9, 13, 22, 0.9) !important;
        border: 1.5px solid rgba(56, 189, 248, 0.45) !important;
        border-radius: 14px !important;
        box-shadow: 0 18px 42px rgba(0, 0, 0, 0.55) !important;
      }

      /* When selected on board, elevate the card stacking context above upper-canvas (z-index 4) */
      .omni-live-atom-card.is-selected-on-board,
      .omni-3d-card.is-selected-on-board {
        z-index: 550 !important;
        pointer-events: none !important;
      }

      /* When 3D Orbiting is active, enable pointer events on stage canvas so user can rotate view */
      .omni-live-atom-card.omni-orbit-active,
      .omni-3d-card.omni-orbit-active,
      .omni-live-atom-card:not(.pass-through-mode) {
        z-index: 560 !important;
        pointer-events: auto !important;
      }
      .omni-live-atom-card.omni-orbit-active .omni-live-atom-stage,
      .omni-live-atom-card:not(.pass-through-mode) .omni-live-atom-stage,
      .omni-3d-card.omni-orbit-active canvas {
        pointer-events: auto !important;
        cursor: grab !important;
      }
      .omni-live-atom-card.omni-orbit-active .omni-live-atom-stage:active,
      .omni-3d-card.omni-orbit-active canvas:active {
        cursor: grabbing !important;
      }

      .omni-live-atom-header,
      .omni-3d-card-header,
      .omni-3d-header {
        position: absolute !important;
        top: -52px !important; /* Floats cleanly above Fabric selection bounding box and mt handle */
        left: 50% !important;
        transform: translateX(-50%) scale(0.92) !important;
        width: max-content !important;
        max-width: 95vw !important;
        background: rgba(15, 23, 42, 0.97) !important;
        border: 1px solid rgba(56, 189, 248, 0.65) !important;
        border-radius: 999px !important;
        padding: 5px 12px !important;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.65) !important;
        opacity: 0 !important;
        pointer-events: none !important;
        z-index: 650 !important;
        transition: opacity 150ms ease, transform 150ms cubic-bezier(0.22, 1, 0.36, 1) !important;
      }

      .omni-live-atom-card.is-selected-on-board .omni-live-atom-header,
      .omni-3d-card.is-selected-on-board .omni-3d-card-header,
      .omni-3d-card.is-selected-on-board .omni-3d-header,
      .omni-live-atom-card.omni-orbit-active .omni-live-atom-header {
        opacity: 1 !important;
        transform: translateX(-50%) scale(1) !important;
        pointer-events: auto !important;
        cursor: default !important;
      }

      .omni-live-atom-header button,
      .omni-live-atom-header .omni-atom-btn,
      .omni-3d-card-header button,
      .omni-3d-header button {
        pointer-events: auto !important;
        cursor: pointer !important;
      }
    `;

    const tagPagesPanel = () => {
      const candidates = [
        document.getElementById('pages-sidebar'),
        document.getElementById('pages-drawer'),
        document.getElementById('page-sidebar'),
        document.getElementById('page-drawer'),
        document.getElementById('slides-sidebar'),
        document.getElementById('thumbnails-sidebar'),
        document.querySelector('[id*="page"][id*="sidebar"], [id*="page"][id*="drawer"], [id*="page"][id*="panel"]'),
        document.querySelector('[class*="page"][class*="sidebar"], [class*="page"][class*="drawer"], [class*="slide"][class*="sidebar"]'),
        document.getElementById('pages-list')?.parentElement,
        document.getElementById('page-thumbnails')?.parentElement
      ].filter(Boolean);

      const panel = candidates[0];
      if (!panel) return;

      if (panel.getAttribute('data-omni-pages-panel') !== 'true') {
        panel.setAttribute('data-omni-pages-panel', 'true');
        const measuredW = panel.getBoundingClientRect().width || panel.offsetWidth || 196;
        if (measuredW > 40) {
          panel.style.setProperty('--omni-pages-width', `${Math.round(measuredW)}px`);
        }
      }

      const pagesBtn =
        document.getElementById('btn-toggle-pages') ||
        document.getElementById('btn-pages') ||
        document.querySelector('#top-bar button:first-child');

      if (pagesBtn && !pagesBtn.__omniPagesWidthSync) {
        pagesBtn.__omniPagesWidthSync = true;
        pagesBtn.addEventListener('click', () => {
          this.app?.boardManager?.resizeAllCanvases?.();
          setTimeout(() => {
            this.app?.boardManager?.resizeAllCanvases?.();
          }, 50);
          setTimeout(() => {
            this.app?.boardManager?.resizeAllCanvases?.();
          }, 200);
        });
      }
    };

    tagPagesPanel();
    setTimeout(tagPagesPanel, 300);
    setTimeout(tagPagesPanel, 900);
  }
  bindBorderless3DModelsAndDrawOver() {
    const bm = this.app?.boardManager;
    const canvas = bm?.canvas;
    if (!canvas || this.__borderless3DBound) return;
    this.__borderless3DBound = true;

    const syncBoardBgForLive3D = () => {
      const has3D =
        document.querySelectorAll('.omni-live-atom-card, .omni-3d-card').length > 0;
      document.body.classList.toggle('omni-has-live-3d', has3D);

      // Keep .canvas-container 100% transparent so the procedural #grid-canvas is never blocked or obscured
      const container = bm.boardCanvasEl?.closest('.canvas-container');
      if (container) {
        container.style.backgroundColor = 'transparent';
        container.style.background = 'transparent';
      }
    };

    // Upgrade any model-3d-viewer.js instance into a borderless transparent cutout with Axes & Bg toggles
    const upgradeModel3DViewerInstances = () => {
      const viewer3D =
        this.app.model3DViewer || this.app.features?.get('model-3d-viewer');
      const instances = viewer3D?.instances || viewer3D?.boardInstances;
      if (!instances || typeof instances.forEach !== 'function') return;

      const isSelectTool = this.app.store?.getState?.()?.activeTool === 'select';
      const activeObj = canvas.getActiveObject();

      instances.forEach((inst) => {
        const { proxyObj, cardEl, renderer, scene } = inst;
        if (!proxyObj || !cardEl) return;

        // 1. Make proxy Group rectangle & label invisible so only the 3D shape + selection border show
        if (!proxyObj.__omniBorderlessCleaned && typeof proxyObj.getObjects === 'function') {
          proxyObj.__omniBorderlessCleaned = true;
          proxyObj.getObjects().forEach((ch, idx) => {
            if (idx === 0) {
              ch.set({ fill: 'rgba(0,0,0,0.001)', stroke: 'transparent', strokeWidth: 0 });
            } else {
              ch.set({ visible: false, opacity: 0 });
            }
          });
          canvas.requestRenderAll();
        }

        // 2. Apply transparent WebGL clear color unless user enabled Background Box
        if (!inst.__omniCutoutInit && renderer) {
          inst.__omniCutoutInit = true;
          inst.showBg = Boolean(inst.meta?.showBg);
          inst.showAxes = inst.meta?.showAxes !== undefined ? Boolean(inst.meta.showAxes) : false;

          const apply3DVisualToggles = () => {
            if (inst.showBg) {
              if (scene) scene.background = new window.THREE.Color(0x090d16);
              renderer.setClearColor?.(0x090d16, 0.92);
              cardEl.classList.add('show-bg-box');
            } else {
              if (scene) scene.background = null;
              renderer.setClearColor?.(0x000000, 0);
              cardEl.classList.remove('show-bg-box');
            }
            if (scene) {
              scene.traverse((node) => {
                if (
                  node.type === 'GridHelper' ||
                  node.type === 'AxesHelper' ||
                  node.name === 'axes-helper' ||
                  node.userData?.isAxesOrGrid
                ) {
                  node.visible = Boolean(inst.showAxes);
                }
              });
            }
            inst.renderFrame?.();
          };
          inst.apply3DVisualToggles = apply3DVisualToggles;
          apply3DVisualToggles();

          // Inject 'Axes' and 'Bg' toggle buttons into the 3D card's floating header pill
          const header =
            cardEl.querySelector('.omni-3d-card-header, .omni-3d-header') ||
            cardEl.firstElementChild;
          if (header && !header.querySelector('[data-3d-toggle-axes]')) {
            const axesBtn = document.createElement('button');
            axesBtn.type = 'button';
            axesBtn.className = `omni-m1-btn ${inst.showAxes ? 'primary' : ''}`;
            axesBtn.setAttribute('data-3d-toggle-axes', 'true');
            axesBtn.style.cssText = 'height:22px;padding:0 7px;font-size:10px;display:inline-flex;align-items:center;gap:3px;';
            axesBtn.innerHTML = `${VECTOR_ICONS.graph}<span>Axes</span>`;
            axesBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              inst.showAxes = !inst.showAxes;
              axesBtn.classList.toggle('primary', inst.showAxes);
              apply3DVisualToggles();
            });

            const bgBtn = document.createElement('button');
            bgBtn.type = 'button';
            bgBtn.className = `omni-m1-btn ${inst.showBg ? 'primary' : ''}`;
            bgBtn.style.cssText = 'height:22px;padding:0 7px;font-size:10px;';
            bgBtn.textContent = '⬛ Bg';
            bgBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              inst.showBg = !inst.showBg;
              bgBtn.classList.toggle('primary', inst.showBg);
              apply3DVisualToggles();
            });

            header.append(axesBtn, bgBtn);
          }
        }

        // 3. Sync Selection & Tool State (Pen draws over; Select Tool shows pill & allows Orbit/Move)
        const isSelected = Boolean(isSelectTool && activeObj === proxyObj);
        cardEl.classList.toggle('is-selected-on-board', isSelected);

        const isOrbitMode =
          isSelected && (inst.interactMode === 'orbit' || !cardEl.classList.contains('pass-through-mode'));
        cardEl.classList.toggle('omni-orbit-active', Boolean(isOrbitMode));
      });
    };

    const refreshAll3DStates = () => {
      syncBoardBgForLive3D();
      upgradeModel3DViewerInstances();
      const atomStudio =
        this.app.atomicStudio || this.app.features?.get('atomic-orbital-studio');
      atomStudio?.liveInstances?.forEach((inst) => {
        atomStudio.syncSingleLiveAtomTransform(inst);
      });
    };

    canvas.on('after:render', refreshAll3DStates);
    canvas.on('selection:created', refreshAll3DStates);
    canvas.on('selection:updated', refreshAll3DStates);
    canvas.on('selection:cleared', refreshAll3DStates);
    this.app.store?.subscribe?.(() => refreshAll3DStates());
  }

  /**
   * Task 2: Allows Cartesian Graph axes lines & unit ranges to extend or shorten
   * dynamically by grabbing and stretching the selection boundary handles.
   */
  bindCartesianGraphStretchResize() {
    const bm = this.app?.boardManager;
    const canvas = bm?.canvas;
    if (!canvas || canvas.__omniGraphStretchBound) return;
    canvas.__omniGraphStretchBound = true;

    const isCartesianGraphObj = (obj) => {
      if (!obj) return false;
      return (
        obj.omniType === 'cartesian-graph' ||
        obj.omniType === 'graph' ||
        Boolean(obj.graphMeta) ||
        Boolean(obj.cartesianMeta)
      );
    };

    // Unlock middle side handles (ml, mr, mt, mb) on Cartesian Graphs so X and Y axes can be stretched independently!
    const unlockGraphStretchHandles = (obj) => {
      if (!isCartesianGraphObj(obj)) return;
      obj.set({
        lockScalingX: false,
        lockScalingY: false,
        lockUniScaling: false
      });
      if (typeof obj.setControlsVisibility === 'function') {
        obj.setControlsVisibility({
          ml: true,
          mr: true,
          mt: true,
          mb: true,
          tl: true,
          tr: true,
          bl: true,
          br: true
        });
      }
    };

    canvas.on('selection:created', (e) => unlockGraphStretchHandles(e.selected?.[0]));
    canvas.on('selection:updated', (e) => unlockGraphStretchHandles(e.selected?.[0]));
    canvas.on('object:added', (e) => unlockGraphStretchHandles(e.target));

    // Live floating badge while stretching a Cartesian Graph boundary
    let hudEl = document.getElementById('omni-graph-stretch-hud');
    const showStretchHud = (text, clientX, clientY) => {
      if (!hudEl) {
        hudEl = document.createElement('div');
        hudEl.id = 'omni-graph-stretch-hud';
        Object.assign(hudEl.style, {
          position: 'fixed',
          zIndex: '9200',
          background: 'rgba(15, 23, 42, 0.94)',
          border: '1.5px solid #38bdf8',
          color: '#f8fafc',
          padding: '5px 10px',
          borderRadius: '8px',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: '11.5px',
          fontWeight: '800',
          pointerEvents: 'none',
          boxShadow: '0 8px 22px rgba(0, 0, 0, 0.45)'
        });
        document.body.appendChild(hudEl);
      }
      hudEl.textContent = text;
      hudEl.style.left = `${Math.round(clientX + 14)}px`;
      hudEl.style.top = `${Math.round(clientY - 34)}px`;
      hudEl.classList.remove('hidden');
    };

    const hideStretchHud = () => {
      hudEl?.classList.add('hidden');
    };

    const computeStretchedGraphMetrics = (obj) => {
      const meta = obj.graphMeta || obj.cartesianMeta || {};
      const oldRangeX = Number(meta.maxRangeX ?? meta.rangeX ?? meta.xMax ?? meta.maxVal ?? 5) || 5;
      const oldRangeY = Number(meta.maxRangeY ?? meta.rangeY ?? meta.yMax ?? meta.maxVal ?? 5) || 5;
      const baseW = Math.max(120, obj.width || 320);
      const baseH = Math.max(120, obj.height || 320);

      // Estimate pixels per unit from the current graph geometry
      const unitStepPxX = Math.max(18, Number(meta.unitStepPx || meta.stepPx) || baseW / ((oldRangeX + 1) * 2));
      const unitStepPxY = Math.max(18, Number(meta.unitStepPx || meta.stepPx) || baseH / ((oldRangeY + 1) * 2));

      const newHalfW = (baseW * (obj.scaleX || 1)) / 2;
      const newHalfH = (baseH * (obj.scaleY || 1)) / 2;

      const newRangeX = Math.max(2, Math.min(25, Math.round(newHalfW / unitStepPxX) - 1));
      const newRangeY = Math.max(2, Math.min(25, Math.round(newHalfH / unitStepPxY) - 1));

      return { meta, oldRangeX, oldRangeY, newRangeX, newRangeY, unitStepPxX, unitStepPxY };
    };

    canvas.on('object:scaling', (opt) => {
      const obj = opt.target;
      if (!isCartesianGraphObj(obj)) return;
      const { newRangeX, newRangeY } = computeStretchedGraphMetrics(obj);
      const ev = opt.e;
      const cx = ev?.clientX ?? window.innerWidth / 2;
      const cy = ev?.clientY ?? window.innerHeight / 2;
      showStretchHud(
        `Axes Range: X [-${newRangeX}, +${newRangeX}] • Y [-${newRangeY}, +${newRangeY}]`,
        cx,
        cy
      );
    });

    canvas.on('object:modified', (opt) => {
      hideStretchHud();
      const obj = opt.target;
      if (!isCartesianGraphObj(obj)) return;
      if (Math.abs((obj.scaleX || 1) - 1) < 0.03 && Math.abs((obj.scaleY || 1) - 1) < 0.03) {
        return;
      }

      const { meta, newRangeX, newRangeY, unitStepPxX, unitStepPxY } =
        computeStretchedGraphMetrics(obj);

      // 1. Check if boardManager or custom-objects provides a native graph builder/regenerator
      const updatedMeta = {
        ...meta,
        rangeX: newRangeX,
        rangeY: newRangeY,
        maxRangeX: newRangeX,
        maxRangeY: newRangeY,
        xMin: -newRangeX,
        xMax: newRangeX,
        yMin: -newRangeY,
        yMax: newRangeY,
        maxVal: Math.max(newRangeX, newRangeY)
      };

      if (typeof bm.rebuildCartesianGraphObject === 'function') {
        bm.rebuildCartesianGraphObject(obj, updatedMeta);
        return;
      }

      // 2. Otherwise, rebuild the crisp vector Cartesian Graph Group in-place with independent X & Y axis lengths!
      const { fabric } = window;
      if (!fabric) return;

      const stepPx = Math.round((unitStepPxX + unitStepPxY) / 2);
      const halfSpanX = (newRangeX + 0.85) * stepPx;
      const halfSpanY = (newRangeY + 0.85) * stepPx;
      const totalW = Math.round(halfSpanX * 2);
      const totalH = Math.round(halfSpanY * 2);

      const isLight = this.app.store?.getState?.()?.boardSurface === 'white';
      const axisColor = meta.axisColor || (isLight ? '#0f172a' : '#f8fafc');
      const gridColor =
        meta.gridColor || (isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.18)');
      const labelColor = meta.labelColor || (isLight ? '#334155' : '#cbd5e1');

      const children = [];

      // Transparent hit-area background rect so the graph can be grabbed anywhere inside
      children.push(
        new fabric.Rect({
          left: -halfSpanX,
          top: -halfSpanY,
          width: totalW,
          height: totalH,
          fill: 'rgba(0,0,0,0.001)',
          stroke: 'transparent',
           selectable: false
        })
      );

      // Minor & Major Vertical Grid Lines + X-Axis Ticks & Numbers
      for (let x = -newRangeX; x <= newRangeX; x += 1) {
        const px = x * stepPx;
        children.push(
          new fabric.Line([px, -halfSpanY, px, halfSpanY], {
            stroke: gridColor,
            strokeWidth: 1,
            selectable: false
          })
        );
        if (x !== 0) {
          children.push(
            new fabric.Line([px, -4, px, 4], {
              stroke: axisColor,
              strokeWidth: 1.8,
              selectable: false
            })
          );
          children.push(
            new fabric.Text(String(x), {
              left: px,
              top: 12,
              fontFamily: 'Inter, sans-serif',
              fontSize: 11,
              fontWeight: '700',
              fill: labelColor,
              originX: 'center',
              originY: 'top',
              selectable: false
            })
          );
        }
      }

      // Horizontal Grid Lines + Y-Axis Ticks & Numbers
      for (let y = -newRangeY; y <= newRangeY; y += 1) {
        const py = -y * stepPx;
        children.push(
          new fabric.Line([-halfSpanX, py, halfSpanX, py], {
            stroke: gridColor,
            strokeWidth: 1,
            selectable: false
          })
        );
        if (y !== 0) {
          children.push(
            new fabric.Line([-4, py, 4, py], {
              stroke: axisColor,
              strokeWidth: 1.8,
              selectable: false
            })
          );
          children.push(
            new fabric.Text(String(y), {
              left: -10,
              top: py,
              fontFamily: 'Inter, sans-serif',
              fontSize: 11,
              fontWeight: '700',
              fill: labelColor,
              originX: 'right',
              originY: 'center',
              selectable: false
            })
          );
        }
      }

      // Main X and Y Axes with Arrowheads
      children.push(
        new fabric.Line([-halfSpanX, 0, halfSpanX, 0], {
          stroke: axisColor,
          strokeWidth: 2.2,
          selectable: false
        }),
        new fabric.Line([0, -halfSpanY, 0, halfSpanY], {
          stroke: axisColor,
          strokeWidth: 2.2,
          selectable: false
        }),
        // +X Arrowhead & Label
        new fabric.Triangle({
          left: halfSpanX,
          top: 0,
          width: 9,
          height: 11,
          angle: 90,
          fill: axisColor,
          originX: 'center',
          originY: 'center',
          selectable: false
        }),
        new fabric.Text('x', {
          left: halfSpanX - 6,
          top: -16,
          fontFamily: 'STIX Two Text, Georgia, serif',
          fontStyle: 'italic',
          fontWeight: '700',
          fontSize: 15,
          fill: axisColor,
          originX: 'center',
          originY: 'center',
          selectable: false
        }),
        // +Y Arrowhead & Label
        new fabric.Triangle({
          left: 0,
          top: -halfSpanY,
          width: 9,
          height: 11,
          angle: 0,
          fill: axisColor,
          originX: 'center',
          originY: 'center',
          selectable: false
        }),
        new fabric.Text('y', {
          left: 14,
          top: -halfSpanY + 6,
          fontFamily: 'STIX Two Text, Georgia, serif',
          fontStyle: 'italic',
          fontWeight: '700',
          fontSize: 15,
          fill: axisColor,
          originX: 'center',
          originY: 'center',
          selectable: false
        })
      );

      const centerPt = obj.getCenterPoint();
      const angle = obj.angle || 0;

      const rebuiltGroup = new fabric.Group(children, {
        left: centerPt.x,
        top: centerPt.y,
        originX: 'center',
        originY: 'center',
        angle,
        subTargetCheck: false
      });

      rebuiltGroup.set({
        omniId: obj.omniId,
        omniType: obj.omniType || 'cartesian-graph',
        graphMeta: { ...updatedMeta, unitStepPx: stepPx },
        cartesianMeta: { ...updatedMeta, unitStepPx: stepPx }
      });
      unlockGraphStretchHandles(rebuiltGroup);

      const idx = canvas.getObjects().indexOf(obj);
      canvas.remove(obj);
      if (idx >= 0) {
        canvas.insertAt(rebuiltGroup, idx, false);
      } else {
        canvas.add(rebuiltGroup);
      }
      canvas.setActiveObject(rebuiltGroup);
      rebuiltGroup.setCoords();
      canvas.requestRenderAll();
      this.app.historyManager?.saveState?.('graph:axes-stretched');
      this.onToast?.(`Stretched Graph Axes to X: [-${newRangeX}, ${newRangeX}], Y: [-${newRangeY}, ${newRangeY}]`);
    });
  }

  bindPageFlipTransition() {
    const bm = this.app?.boardManager;
    if (!bm || typeof bm.switchToPage !== 'function' || bm.__omniPageFlipHooked) return;
    bm.__omniPageFlipHooked = true;

    const origSwitchToPage = bm.switchToPage.bind(bm);

    bm.switchToPage = (targetIndex, ...restArgs) => {
      const currentState = this.app.store?.getState?.();
      const prevIndex = currentState?.currentPageIndex ?? 0;

      if (!this.isAnimationsActive() || targetIndex === prevIndex) {
        return origSwitchToPage(targetIndex, ...restArgs);
      }

      const lowerCanvas = bm.canvas?.lowerCanvasEl || bm.boardCanvasEl;
      const canvasContainer = lowerCanvas?.closest('.canvas-container') || lowerCanvas?.parentElement;
      if (!lowerCanvas || !canvasContainer) {
        return origSwitchToPage(targetIndex, ...restArgs);
      }

      const direction = targetIndex > prevIndex ? 'next' : 'prev';
      const rect = lowerCanvas.getBoundingClientRect();

      document.querySelectorAll('.omni-page-flip-ghost').forEach((el) => el.remove());

      const ghostCanvas = document.createElement('canvas');
      ghostCanvas.width = lowerCanvas.width;
      ghostCanvas.height = lowerCanvas.height;
      ghostCanvas.className = `omni-page-flip-ghost ${direction === 'next' ? 'flip-next' : 'flip-prev'}`;
      Object.assign(ghostCanvas.style, {
        left: `${Math.round(rect.left)}px`,
        top: `${Math.round(rect.top)}px`,
        width: `${Math.round(rect.width)}px`,
        height: `${Math.round(rect.height)}px`
      });

      const gCtx = ghostCanvas.getContext('2d');
      if (gCtx) {
        const bgStyle = window.getComputedStyle(canvasContainer).backgroundColor;
        if (bgStyle && bgStyle !== 'rgba(0, 0, 0, 0)') {
          gCtx.fillStyle = bgStyle;
          gCtx.fillRect(0, 0, ghostCanvas.width, ghostCanvas.height);
        }
        gCtx.drawImage(lowerCanvas, 0, 0);

        const grad = gCtx.createLinearGradient(
          direction === 'next' ? 0 : ghostCanvas.width,
          0,
          direction === 'next' ? ghostCanvas.width * 0.18 : ghostCanvas.width * 0.82,
          0
        );
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.38)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        gCtx.fillStyle = grad;
        gCtx.fillRect(0, 0, ghostCanvas.width, ghostCanvas.height);
      }

      document.body.appendChild(ghostCanvas);

      const result = origSwitchToPage(targetIndex, ...restArgs);

      const enterClass = direction === 'next' ? 'omni-page-enter-next' : 'omni-page-enter-prev';
      canvasContainer.classList.remove('omni-page-enter-next', 'omni-page-enter-prev');
      void canvasContainer.offsetWidth;
      canvasContainer.classList.add(enterClass);

      const dur = Math.max(160, Math.round(310 * (this.config.metrics.motionSpeed ?? 1)));
      setTimeout(() => {
        ghostCanvas.remove();
        canvasContainer.classList.remove(enterClass);
      }, dur);

      return result;
    };
  }
}

export function initThemeAndLayoutStudio(omniApp) {
  return new ThemeAndLayoutStudioFeature(omniApp);
}

export default initThemeAndLayoutStudio;