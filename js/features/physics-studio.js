/**
 * OmniBoard PWA — Physics Motion & Simulation Lab plugin entry
 * (`js/features/physics-studio.js`)
 *
 * Wires the modular physics engine into the existing plugin registry, top bar,
 * "+ More" tray and keyboard shortcuts. The simulation renders on OmniBoard's
 * overlay canvas, so it follows pan/zoom and appears in the OBS camera feed.
 */

import { PhysicsEngine } from '../physics/physics-engine.js?v=1.0.38';
import { PhysicsUI } from '../physics/ui/physics-ui.js?v=1.0.38';

const PHYSICS_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.3"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-30 12 12)"/></svg>`;

export class PhysicsStudioFeature {
  constructor(omniApp) {
    this.app = omniApp;
    this.onToast = omniApp.showStatusToast;
    this.engine = new PhysicsEngine(omniApp);
    this.ui = new PhysicsUI(omniApp, this.engine, { onClose: () => this.close() });
    this.isActive = false;
    this._opening = null;

    this.bindLauncher();
    this.injectMoreTrayItem();
    // The "+ More" tray is built by the vector UI plugin, which may initialise
    // after this module. Retry once the App body has settled.
    setTimeout(() => {
      this.injectMoreTrayItem();
      this.syncLauncher();
    }, 1200);
  }

  bindLauncher() {
    // The lab is launched from the "+ More" tray (or F6); nothing else to bind.
  }

  injectMoreTrayItem() {
    const tray = document.getElementById('omni-more-tools-tray');
    if (!tray || document.getElementById('btn-more-physics-studio')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-more-physics-studio';
    btn.className = 'omni-more-tray-item';
    btn.title = 'Open the Physics Motion & Simulation Lab on the canvas (F6)';
    btn.innerHTML = `
      <span class="omni-more-item-left">${PHYSICS_SVG}<span>Physics Motion &amp; Simulation Lab</span></span>
      <span class="omni-more-shortcut">F6</span>
    `;
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      tray.classList.add('hidden');
      this.toggle();
    });
    // Prefer the STEM group body so the item sits with the other lab tools.
    const group = document.getElementById('omni-tray-body-stem');
    (group || tray).appendChild(btn);
  }

  isOpen() {
    return this.isActive;
  }

  async open() {
    if (this.isActive) return true;
    if (this._opening) return this._opening;
    this._opening = (async () => {
      try {
        await this.engine.activate();
        this.ui.show();
        this.isActive = true;
        this.syncLauncher();
        const entry = this.engine.getPresetEntry();
        this.onToast?.(`Physics Lab ready — ${entry ? entry.name : 'preset'} (F6 to close)`);
        return true;
      } catch (err) {
        this.engine.deactivate();
        this.onToast?.(`Physics Lab could not start: ${err.message || err}`);
        return false;
      } finally {
        this._opening = null;
      }
    })();
    return this._opening;
  }

  close() {
    if (!this.isActive) return;
    this.engine.deactivate();
    this.ui.hide();
    this.isActive = false;
    this.syncLauncher();
    this.onToast?.('Physics Lab closed — canvas overlay cleared');
  }

  async toggle() {
    if (this.isActive) this.close();
    else await this.open();
  }

  syncLauncher() {
    const trayBtn = document.getElementById('btn-more-physics-studio');
    if (!trayBtn) return;
    trayBtn.classList.toggle('active', this.isActive);
    trayBtn.title = this.isActive
      ? 'Physics Motion Lab is open on the canvas — click (or F6) to close'
      : 'Open the Physics Motion & Simulation Lab on the canvas (F6)';
  }

  dispose() {
    this.engine.dispose();
    this.ui.destroy();
    this.isActive = false;
  }
}

export function initPhysicsStudio(omniApp) {
  return new PhysicsStudioFeature(omniApp);
}

export default initPhysicsStudio;
