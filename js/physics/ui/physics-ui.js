/**
 * OmniBoard Physics Lab — Floating Classroom UI (js/physics/ui/physics-ui.js)
 *
 * Non-intrusive bottom toolbar (preset picker, playback, scrubber, sliders, overlays)
 * plus a collapsible live telemetry + mini-plot HUD. All DOM lives inside the workspace
 * so presentation/footage modes can hide it while the canvas simulation keeps running.
 */

import { formatNumber as formatSimNumber } from '../v2/sim-runtime.js?v=1.0.36';

const OVERLAY_CONTROLS = [
  { key: 'velocity', label: 'Velocity v' },
  { key: 'acceleration', label: 'Acceleration a' },
  { key: 'netForce', label: 'Net force' },
  { key: 'forces', label: 'Force components' },
  { key: 'decomposition', label: 'x / y components' },
  { key: 'trail', label: 'Trajectory trail' },
  { key: 'ghosts', label: 'Strobe ghosts' },
  { key: 'grid', label: 'Grid & scale' }
];

const SPEEDS = [
  { value: 0.1, label: '0.1×' },
  { value: 0.25, label: '0.25×' },
  { value: 0.5, label: '0.5×' },
  { value: 1, label: '1×' },
  { value: 2, label: '2×' }
];

function fmtNumber(value, step = 0.01) {
  const v = Number(value);
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1000) return v.toFixed(0);
  if (step >= 1) return v.toFixed(0);
  if (step >= 0.1) return v.toFixed(1);
  if (step >= 0.01) return v.toFixed(2);
  return v.toFixed(3);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class PhysicsUI {
  constructor(app, engine, { onClose } = {}) {
    this.app = app;
    this.engine = engine;
    this.onClose = onClose;
    this.root = null;
    this.hud = null;
    this.chartMode = 0;
    this.chartDirty = true;
    this.lastLiveAt = 0;
    this.lastTelemetryAt = 0;
    this.visible = false;
    this._paramSig = '';
    this._chartSig = '';
    this._overlayInputs = new Map();
    this._lastPresetId = null;

    engine.onState = (eng) => this.onState(eng);
    engine.onFrame = (eng) => this.onFrame(eng);
    engine.onAutoPause = (reason) => this.onAutoPause(reason);
  }

  mount() {
    if (this.root) return;
    const workspace = document.getElementById('workspace-container');
    if (!workspace) return;

    const panel = document.createElement('div');
    panel.id = 'omni-physics-panel';
    panel.className = 'physics-panel hidden';
    panel.innerHTML = `
      <div class="physics-head">
        <div class="physics-brand">
          <span class="physics-brand-icon">${'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.4"/><ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-30 12 12)"/></svg>'}</span>
          <span class="physics-brand-text">Physics Motion Lab</span>
        </div>
        <select id="physics-preset-select" class="physics-select physics-preset-select" title="Choose a classroom motion preset"></select>
        <div class="physics-head-actions">
          <button type="button" class="physics-icon-btn" id="physics-btn-collapse" title="Collapse / expand the lab toolbar">−</button>
          <button type="button" class="physics-icon-btn physics-close" id="physics-btn-close" title="Close the Physics Lab (F6)">✕</button>
        </div>
      </div>

      <div class="physics-playback">
        <button type="button" class="physics-btn physics-btn-play" id="physics-btn-play" title="Play / Pause">▶ Play</button>
        <button type="button" class="physics-btn" id="physics-btn-back" title="Step backward one frame (1/60 s)">⏮</button>
        <button type="button" class="physics-btn" id="physics-btn-fwd" title="Step forward one frame (1/60 s)">⏭</button>
        <button type="button" class="physics-btn" id="physics-btn-reset" title="Reset this run">↺ Reset</button>
        <span class="physics-divider"></span>
        <label class="physics-speed-wrap" title="Playback speed">Speed
          <select id="physics-speed" class="physics-select">
            ${SPEEDS.map((s) => `<option value="${s.value}" ${s.value === 1 ? 'selected' : ''}>${s.label}</option>`).join('')}
          </select>
        </label>
        <span class="physics-divider"></span>
        <span class="physics-clock" id="physics-clock">t = 0.00 s</span>
        <button type="button" class="physics-btn physics-btn-ghost" id="physics-btn-fit" title="Fit the simulation view to the canvas">Fit view</button>
        <button type="button" class="physics-btn physics-btn-ghost physics-btn-render" id="physics-btn-render" title="Switch between the colour theme and the white-outline blueprint theme">◐ Outline</button>
      </div>

      <div class="physics-scrub-row">
        <input type="range" id="physics-scrub" class="physics-scrub" min="0" max="0" step="1" value="0" aria-label="Timeline scrubber" />
        <span class="physics-scrub-label" id="physics-scrub-label">0.00 / 0.00 s</span>
      </div>

      <div class="physics-settings">
        <div class="physics-params" id="physics-params"></div>
        <div class="physics-overlay-box">
          <div class="physics-preset-block hidden" id="physics-preset-block">
            <div class="physics-overlay-title">Presets</div>
            <div class="physics-overlay-chips" id="physics-presets"></div>
          </div>
          <div class="physics-overlay-title">Teaching overlays</div>
          <div class="physics-overlay-chips" id="physics-overlays"></div>
        </div>
      </div>

      <div class="physics-foot">
        <span id="physics-blurb">Pick a preset to begin.</span>
        <span class="physics-foot-hint">Drag the highlighted handles on the canvas · F6 closes · Space = play</span>
      </div>
    `;
    workspace.appendChild(panel);
    this.root = panel;

    const hud = document.createElement('aside');
    hud.id = 'omni-physics-hud';
    hud.className = 'physics-hud hidden';
    hud.innerHTML = `
      <div class="physics-hud-head">
        <span class="physics-hud-title">LIVE TELEMETRY</span>
        <button type="button" class="physics-icon-btn" id="physics-hud-toggle" title="Collapse telemetry">−</button>
      </div>
      <div class="physics-hud-preset" id="physics-hud-preset">—</div>
      <div class="physics-telemetry" id="physics-telemetry"></div>
      <div class="physics-chart-tabs" id="physics-chart-tabs"></div>
      <canvas id="physics-chart" class="physics-chart" width="260" height="96"></canvas>
      <div class="physics-hud-foot" id="physics-hud-foot">RK4 · 1/60 s</div>
    `;
    workspace.appendChild(hud);
    this.hud = hud;

    this.injectHooks();
    this.buildPresetOptions();
    this.buildOverlayControls();
    this.bindEvents();
    this.setChartSize();
    this.syncAll();
  }

  injectHooks() {
    this.presetSelect = this.root.querySelector('#physics-preset-select');
    this.playBtn = this.root.querySelector('#physics-btn-play');
    this.backBtn = this.root.querySelector('#physics-btn-back');
    this.fwdBtn = this.root.querySelector('#physics-btn-fwd');
    this.resetBtn = this.root.querySelector('#physics-btn-reset');
    this.fitBtn = this.root.querySelector('#physics-btn-fit');
    this.renderBtn = this.root.querySelector('#physics-btn-render');
    this.closeBtn = this.root.querySelector('#physics-btn-close');
    this.collapseBtn = this.root.querySelector('#physics-btn-collapse');
    this.speedSelect = this.root.querySelector('#physics-speed');
    this.clock = this.root.querySelector('#physics-clock');
    this.scrub = this.root.querySelector('#physics-scrub');
    this.scrubLabel = this.root.querySelector('#physics-scrub-label');
    this.paramsEl = this.root.querySelector('#physics-params');
    this.overlaysEl = this.root.querySelector('#physics-overlays');
    this.presetBlock = this.root.querySelector('#physics-preset-block');
    this.presetsEl = this.root.querySelector('#physics-presets');
    this.blurbEl = this.root.querySelector('#physics-blurb');

    this.telemetryEl = this.hud.querySelector('#physics-telemetry');
    this.hudPreset = this.hud.querySelector('#physics-hud-preset');
    this.hudToggle = this.hud.querySelector('#physics-hud-toggle');
    this.hudFoot = this.hud.querySelector('#physics-hud-foot');
    this.chart = this.hud.querySelector('#physics-chart');
    this.chartTabsEl = this.hud.querySelector('#physics-chart-tabs');
    this.chartTabs = [];
    this.chartCtx = this.chart.getContext('2d');
  }

  bindEvents() {
    this.playBtn.addEventListener('click', () => this.engine.togglePlay());
    this.backBtn.addEventListener('click', () => this.engine.stepBackward());
    this.fwdBtn.addEventListener('click', () => this.engine.stepForward());
    this.resetBtn.addEventListener('click', () => this.engine.resetRun({ fit: false }));
    this.fitBtn.addEventListener('click', () => {
      this.engine.fitView();
      this.refitStage();
    });
    if (this.renderBtn) {
      this.renderBtn.addEventListener('click', () => {
        this.engine.toggleRenderMode();
        this.syncRenderMode();
      });
    }
    this.closeBtn.addEventListener('click', () => this.onClose && this.onClose());
    this.collapseBtn.addEventListener('click', () => {
      this.root.classList.toggle('collapsed');
      this.hud.classList.toggle('hud-dimmed', this.root.classList.contains('collapsed'));
      this.collapseBtn.textContent = this.root.classList.contains('collapsed') ? '+' : '−';
      // The panel just changed height: refit the 16:9 stage around it.
      this.refitStage();
    });
    this.hudToggle.addEventListener('click', () => {
      this.hud.classList.toggle('collapsed');
      this.hudToggle.textContent = this.hud.classList.contains('collapsed') ? '+' : '−';
      this.refitStage();
    });
    this.speedSelect.addEventListener('change', () => {
      this.engine.setSpeed(Number(this.speedSelect.value));
    });
    this.scrub.addEventListener('input', () => {
      this.engine.seek(Number(this.scrub.value));
      this.chartDirty = true;
    });
    this.presetSelect.addEventListener('change', async () => {
      const id = this.presetSelect.value;
      try {
        await this.engine.selectPreset(id, { fit: true });
      } catch (err) {
        this.app.showStatusToast?.(`Physics preset failed: ${err.message}`);
      }
      this._chartSig = '';
      this.chartMode = 0;
      this.buildPresetOptions();
      this.syncAll();
    });
    // Space toggles playback when the pointer/keyboard focus is on the physics UI.
    this.root.addEventListener('keydown', (event) => {
      if (event.code === 'Space' && !event.target.matches('input, select, textarea')) {
        event.preventDefault();
        this.engine.togglePlay();
      }
    });

    this.onWindowResize = () => {
      this.setChartSize(true);
      this.refitStage();
    };
    window.addEventListener('resize', this.onWindowResize);
  }

  buildPresetOptions() {
    if (!this.presetSelect) return;
    const groups = new Map();
    this.engine.getPresets().forEach((preset) => {
      if (!groups.has(preset.category)) groups.set(preset.category, []);
      groups.get(preset.category).push(preset);
    });
    this.presetSelect.innerHTML = '';
    groups.forEach((items, category) => {
      const group = document.createElement('optgroup');
      group.label = category;
      items.forEach((preset) => {
        const option = document.createElement('option');
        option.value = preset.id;
        option.textContent = preset.name;
        if (preset.id === this.engine.presetId) option.selected = true;
        group.appendChild(option);
      });
      this.presetSelect.appendChild(group);
    });
  }

  buildOverlayControls() {
    if (!this.overlaysEl) return;
    this.overlaysEl.innerHTML = '';
    this._overlayInputs = new Map();
    const isV2 = this.engine.isV2();
    const defs = isV2 && this.engine.sim ? this.engine.sim.getOverlayDefs() : OVERLAY_CONTROLS;
    defs.forEach((control) => {
      const label = document.createElement('label');
      label.className = 'physics-chip';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.dataset.overlayKey = control.key;
      input.checked = isV2
        ? Boolean(this.engine.sim.getOverlayValue(control.key))
        : Boolean(this.engine.overlayFlags[control.key]);
      input.addEventListener('change', () => {
        this.engine.setOverlay(control.key, input.checked);
      });
      label.classList.toggle('is-on', input.checked);
      input.addEventListener('change', () => label.classList.toggle('is-on', input.checked));
      const span = document.createElement('span');
      span.textContent = control.label;
      label.append(input, span);
      this.overlaysEl.appendChild(label);
      this._overlayInputs.set(control.key, input);
    });
  }

  syncOverlayValues() {
    if (!this._overlayInputs) return;
    const isV2 = this.engine.isV2();
    for (const [key, input] of this._overlayInputs) {
      const on = isV2
        ? Boolean(this.engine.sim?.getOverlayValue(key))
        : Boolean(this.engine.overlayFlags[key]);
      if (input.checked !== on) input.checked = on;
      const label = input.closest('.physics-chip');
      if (label) label.classList.toggle('is-on', Boolean(input.checked));
    }
  }

  /** Scenario preset chips for v2 sims (hidden for legacy presets). */
  buildPresetChips() {
    if (!this.presetBlock || !this.presetsEl) return;
    const sim = this.engine.sim;
    const presets = this.engine.isV2() && sim && typeof sim.getPresets === 'function' ? sim.getPresets() : [];
    this.presetBlock.classList.toggle('hidden', !presets.length);
    this.presetsEl.innerHTML = '';
    presets.forEach((preset) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'physics-chip physics-preset-chip';
      chip.textContent = preset.name;
      chip.title = `Apply preset: ${preset.name}`;
      chip.addEventListener('click', () => {
        this.engine.applyPreset(preset.values);
        this.syncAll();
      });
      this.presetsEl.appendChild(chip);
    });
  }

  _formatParamValue(value, def) {
    return `${this.engine.isV2() ? formatSimNumber(value, 3) : fmtNumber(value, def.step)}${
      def.unit ? ` ${def.unit}` : ''
    }`;
  }

  _paramSignature(sim) {
    const keys = (sim.getParams() || []).filter((def) => this.paramVisible(def, sim)).map((def) => def.key);
    return `${this.engine.presetId}|${keys.join(',')}`;
  }

  buildParams() {
    if (!this.paramsEl) return;
    const sim = this.engine.sim;
    this.paramsEl.innerHTML = '';
    if (!sim) return;
    this._paramSig = this._paramSignature(sim);

    sim.getParams().forEach((def) => {
      if (!this.paramVisible(def, sim)) return;
      const wrap = document.createElement('label');
      wrap.className = 'physics-param';

      if (def.type === 'toggle') {
        wrap.classList.add('physics-param-toggle');
        const row = document.createElement('span');
        row.className = 'physics-param-row';
        const title = document.createElement('span');
        title.className = 'physics-param-label';
        title.textContent = def.label;
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = Boolean(sim.values[def.key]);
        input.addEventListener('change', () => {
          this.engine.setParam(def.key, input.checked, { fit: true });
          this.buildParams();
        });
        row.append(title, input);
        wrap.appendChild(row);
      } else if (def.type === 'select') {
        const title = document.createElement('span');
        title.className = 'physics-param-label';
        title.textContent = def.label;
        const select = document.createElement('select');
        select.className = 'physics-select physics-param-select';
        (def.options || []).forEach((opt) => {
          const o = document.createElement('option');
          o.value = opt.value;
          o.textContent = opt.label;
          if (String(sim.values[def.key]) === String(opt.value)) o.selected = true;
          select.appendChild(o);
        });
        select.addEventListener('change', () => {
          this.engine.setParam(def.key, select.value, { fit: true });
          this.buildParams();
        });
        wrap.append(title, select);
      } else {
        const head = document.createElement('span');
        head.className = 'physics-param-row';
        const title = document.createElement('span');
        title.className = 'physics-param-label';
        title.textContent = def.label;
        const value = document.createElement('span');
        value.className = 'physics-param-value';
        value.dataset.paramKey = def.key;
        value.textContent = this._formatParamValue(sim.values[def.key], def);
        head.append(title, value);

        const input = document.createElement('input');
        input.type = 'range';
        input.className = 'physics-range';
        input.dataset.paramKey = def.key;
        input.min = def.min;
        input.max = def.max;
        input.step = def.step;
        input.value = sim.values[def.key];
        input.addEventListener('input', () => {
          const v = Number(input.value);
          value.textContent = this._formatParamValue(v, def);
          this.engine.setParam(def.key, v, { fit: false });
          this.chartDirty = true;
        });
        input.addEventListener('change', () => {
          this.engine.fitView();
          this.engine.drawNow();
        });
        wrap.append(head, input);
      }
      this.paramsEl.appendChild(wrap);
    });
  }

  /**
   * Refresh the numeric readouts (and slider thumbs) without rebuilding the
   * controls. Direct canvas drags mutate preset state, so the dashboard must
   * follow along while the gesture is in progress.
   */
  syncParamValues() {
    const sim = this.engine.sim;
    if (!sim || !this.paramsEl) return;
    if (this._paramSignature(sim) !== this._paramSig) {
      this.buildParams();
      this.syncOverlayValues();
      return;
    }
    const defs = new Map((sim.getParams() || []).map((def) => [def.key, def]));
    this.paramsEl.querySelectorAll('[data-param-key]').forEach((el) => {
      const def = defs.get(el.dataset.paramKey);
      if (!def) return;
      const value = Number(sim.values[def.key]);
      if (el.classList.contains('physics-param-value')) {
        el.textContent = this._formatParamValue(value, def);
      } else if (el.type === 'range' && document.activeElement !== el) {
        el.value = String(value);
      }
    });
    this.syncOverlayValues();
  }

  syncRenderMode() {
    if (!this.renderBtn) return;
    const outline = this.engine.renderMode === 'outline';
    this.renderBtn.textContent = outline ? '◑ Colour' : '◐ Outline';
    this.renderBtn.classList.toggle('is-outline', outline);
  }

  paramVisible(def, sim) {
    // v2 simulations filter their own rows via `when(values)`.
    if (this.engine.isV2()) return true;
    if (def.key === 'k' && sim.values.kind === 'pendulum') return false;
    if (def.key === 'L' && sim.values.kind === 'spring') return false;
    if (sim.id === 'circular') {
      if (def.key === 'v' && sim.values.mode === 'orbit') return false;
      if (def.key === 'mu' && sim.values.mode === 'speed') return false;
    }
    if (sim.id === 'young-double-slit') {
      if (def.key === 'lines') return sim.values.aperture === 'grating';
      if (def.key === 'd') return sim.values.aperture !== 'grating';
    }
    if (sim.id === 'collisions') {
      if (def.key === 'v2' || def.key === 'e' || def.key === 'offset') {
        return sim.values.scenario !== 'explosion';
      }
    }
    if (sim.id === 'thermodynamics') {
      const conduction = sim.values.mode === 'conduction';
      if (conduction) return ['mode', 'k', 'rodLength'].includes(def.key);
      return ['mode', 'Qdot', 'n', 'pistonMass'].includes(def.key);
    }
    return true;
  }

  /** Rebuild the HUD chart tabs for the current preset and label the footer. */
  syncChartLabels() {
    if (!this.chartTabsEl) return;
    const sim = this.engine.sim;
    const series = sim ? sim.getPlotSeries() || [] : [];
    const isV2 = this.engine.isV2();
    const hasEnergy = !isV2 || Boolean(sim && sim.hasEnergy);
    const sig = `${isV2 ? 'v2' : 'v1'}|${hasEnergy ? 'E' : '-'}|${series.map((s) => s.key).join(',')}`;
    if (sig !== this._chartSig) {
      this._chartSig = sig;
      this.chartTabsEl.innerHTML = '';
      const defs = [];
      if (isV2) {
        series.forEach((s, index) => {
          defs.push({ mode: index, text: `${s.label}(t)`, title: `${s.label} versus time` });
        });
      } else {
        defs.push({ mode: 0, text: series[0] ? 'x(t)' : 'series', title: series[0] ? series[0].label : '' });
        defs.push({ mode: 1, text: series[1] ? 'v(t)' : 'series 2', title: series[1] ? series[1].label : '' });
      }
      if (hasEnergy) defs.push({ mode: 'energy', text: 'Energy', title: 'KE, PE and lost energy' });
      if (!defs.length) defs.push({ mode: 0, text: 'series', title: '' });
      this.chartTabs = defs.map((def) => {
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'physics-tab';
        tab.dataset.chart = String(def.mode);
        tab.textContent = def.text;
        tab.title = def.title;
        tab.addEventListener('click', () => {
          this.chartMode = def.mode === 'energy' ? 'energy' : Number(def.mode);
          this.chartTabs.forEach((t) => t.classList.toggle('active', t === tab));
          this.chartDirty = true;
          this.renderChart();
        });
        this.chartTabsEl.appendChild(tab);
        return tab;
      });
      const count = Math.max(1, series.length);
      if (this.chartMode !== 'energy' && Number(this.chartMode) >= count) this.chartMode = 0;
    }
    this.chartTabs.forEach((tab) => {
      tab.classList.toggle('active', String(this.chartMode) === tab.dataset.chart);
    });
    this.hudFoot.textContent = isV2 ? '120 Hz · fixed step' : 'RK4 · 1/60 s';
  }

  rebuildDynamic() {
    this.buildParams();
    this.buildOverlayControls();
    this.buildPresetChips();
    this._lastPresetId = this.engine.presetId;
    const entry = this.engine.getPresetEntry();
    this.hudPreset.textContent = entry ? entry.name : '—';
    this.blurbEl.textContent = entry?.blurb || this.engine.sim?.blurb || '';
    this.syncChartLabels();
    this.chartDirty = true;
    this.renderChart();
  }

  syncAll() {
    const sim = this.engine.sim;
    if (!sim) return;
    this.presetSelect.value = this.engine.presetId;
    this.speedSelect.value = String(this.engine.speed);
    this.buildParams();
    const entry = this.engine.getPresetEntry();
    this.hudPreset.textContent = entry ? entry.name : '—';
    this.blurbEl.textContent = entry?.blurb || sim.blurb || '';
    this.buildOverlayControls();
    this.buildPresetChips();
    this._lastPresetId = this.engine.presetId;
    this.syncChartLabels();
    this.syncPlayback();
    this.syncRenderMode();
    this.syncTime();
    this.updateTelemetry(true);
    this.chartDirty = true;
    this.renderChart();
  }

  syncPlayback() {
    if (!this.playBtn) return;
    const playing = this.engine.playing;
    this.playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
    this.playBtn.classList.toggle('is-playing', playing);
    const cursor = this.engine.getCursor();
    const steps = this.engine.getTimelineSteps();
    this.backBtn.disabled = cursor <= 0;
    this.fwdBtn.disabled = cursor >= steps && this.engine.sim?.isFinished();
  }

  syncTime() {
    const steps = Math.max(0, this.engine.getTimelineSteps());
    const total = this.engine.getTimelineDuration();
    const cursor = Math.max(0, Math.min(steps, this.engine.getCursor()));
    const current = this.engine.getTime();
    this.clock.textContent = `t = ${current.toFixed(2)} s`;
    this.scrub.max = String(steps);
    this.scrub.disabled = steps <= 0;
    if (document.activeElement !== this.scrub) {
      this.scrub.value = String(cursor);
    }
    this.scrubLabel.textContent = `${current.toFixed(2)} / ${total.toFixed(2)} s`;
  }

  onState(engine) {
    if (!this.visible) return;
    const simBefore = this._lastPresetId;
    this._lastPresetId = engine.presetId;
    this.syncPlayback();
    this.syncTime();
    this.syncRenderMode();
    if (simBefore && simBefore !== engine.presetId) {
      this.chartMode = 0;
      this._chartSig = '';
      this.rebuildDynamic();
    } else {
      this.syncParamValues();
    }
    this.chartDirty = true;
    this.updateTelemetry(true);
  }

  onFrame(engine) {
    if (!this.visible) return;
    const now = performance.now();
    if (now - this.lastLiveAt > 100) {
      this.lastLiveAt = now;
      this.syncTime();
      if (engine.playing) this.syncPlayback();
    }
    if (now - this.lastTelemetryAt > 130) {
      this.lastTelemetryAt = now;
      this.updateTelemetry();
      if (this.chartDirty || engine.playing) this.renderChart();
    }
  }

  onAutoPause(reason) {
    this.syncPlayback();
    if (reason === 'finished') {
      this.app.showStatusToast?.('Physics run finished — drag the timeline to review the motion');
    } else if (reason === 'cap') {
      this.app.showStatusToast?.('Physics timeline is full (70 s) — reset for a new run');
    }
    this.chartDirty = true;
  }

  updateTelemetry(force = false) {
    if (!this.telemetryEl || !this.engine.sim) return;
    if (!force && this.engine.playing) {
      // still refreshed on the throttled frame path
    }
    const rows = this.engine.sim.getTelemetry() || [];
    const html = rows
      .map(
        (row) => `
        <div class="physics-tel-cell">
          <span class="physics-tel-label">${escapeHtml(row.label)}</span>
          <span class="physics-tel-value" ${row.color ? `style="color:${row.color}"` : ''}>${escapeHtml(row.value)}${
            row.unit ? `<em>${escapeHtml(row.unit)}</em>` : ''
          }</span>
        </div>`
      )
      .join('');
    this.telemetryEl.innerHTML = html;
  }

  setChartSize(force = false) {
    if (!this.chart) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = this.chart.clientWidth || 260;
    const cssH = 96;
    const nextW = Math.round(cssW * dpr);
    const nextH = Math.round(cssH * dpr);
    if (force || this.chart.width !== nextW || this.chart.height !== nextH) {
      this.chart.width = nextW;
      this.chart.height = nextH;
    }
    this.chartCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.chartDirty = true;
    this.renderChart();
  }

  renderChart() {
    if (!this.chart || !this.engine.sim) return;
    const ctx = this.chartCtx;
    const sim = this.engine.sim;
    const w = this.chart.clientWidth || 260;
    const h = 96;
    ctx.clearRect(0, 0, w, h);

    // frame
    ctx.fillStyle = 'rgba(9,13,22,0.72)';
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(0.5, 0.5, w - 1, h - 1);
    ctx.fill();
    ctx.stroke();

    if (this.chartMode === 'energy') {
      if (this.engine.isV2() && !sim.hasEnergy) {
        this.drawEmpty(ctx, w, h, 'No energy data for this motion');
        this.chartDirty = false;
        this.chartMode = 0;
        this.syncChartLabels();
        return;
      }
      this.drawEnergyBars(ctx, sim, w, h);
      this.chartDirty = false;
      return;
    }

    const series = sim.getPlotSeries() || [];
    const pick = series[this.chartMode] || series[0];
    if (!pick) {
      this.drawEmpty(ctx, w, h, 'No series');
      this.chartDirty = false;
      return;
    }

    const history = this.engine.getPlotHistory(pick.key) || [];
    const values = [];
    history.forEach((point) => {
      if (Number.isFinite(point.v)) values.push(point);
    });
    if (values.length < 2) {
      this.drawEmpty(ctx, w, h, 'Press Play');
      this.chartDirty = false;
      return;
    }

    let min = Infinity;
    let max = -Infinity;
    values.forEach((p) => {
      if (p.v < min) min = p.v;
      if (p.v > max) max = p.v;
    });
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      this.drawEmpty(ctx, w, h, 'No numeric series');
      this.chartDirty = false;
      return;
    }
    if (max - min < 1e-6) {
      max += 1;
      min -= 1;
    }
    const padX = 10;
    const padY = 10;
    const t0 = values[0].t;
    const t1 = values[values.length - 1].t;
    const span = Math.max(1e-6, t1 - t0);
    const X = (t) => padX + ((t - t0) / span) * (w - padX * 2);
    const Y = (v) => padY + (1 - (v - min) / (max - min)) * (h - padY * 2 - 12);

    // grid
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i += 1) {
      const y = padY + (i / 3) * (h - padY * 2 - 12);
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(w - padX, y);
      ctx.stroke();
    }

    ctx.strokeStyle = pick.color || '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    values.forEach((p, i) => {
      const x = X(p.t);
      const y = Y(p.v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    const last = values[values.length - 1];
    ctx.fillStyle = pick.color || '#38bdf8';
    ctx.beginPath();
    ctx.arc(X(last.t), Y(last.v), 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(226,232,240,0.9)';
    ctx.font = '700 9px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(pick.label, 7, 10);
    ctx.textAlign = 'right';
    ctx.fillText(fmtNumber(last.v, 0.01), w - 7, 10);
    this.chartDirty = false;
  }

  drawEnergyBars(ctx, sim, w, h) {
    const m = sim.metrics || {};
    const KE = Math.max(0, Number(m.KE) || 0);
    const PE = Number.isFinite(m.PE) ? Math.max(0, m.PE) : 0;
    const E = Math.max(0, Number(m.E) || KE + PE);
    const max = Math.max(E, KE + PE, 1);
    const rows = [
      { label: 'KE', value: KE, color: '#f59e0b' },
      { label: 'PE', value: PE, color: '#10b981' },
      { label: 'E total', value: E, color: '#8b5cf6' }
    ];
    ctx.font = '700 9px Inter, sans-serif';
    rows.forEach((row, i) => {
      const y = 14 + i * 26;
      ctx.fillStyle = 'rgba(226,232,240,0.85)';
      ctx.textAlign = 'left';
      ctx.fillText(row.label, 8, y + 4);
      const barX = 48;
      const barW = w - barX - 46;
      ctx.fillStyle = 'rgba(148,163,184,0.16)';
      ctx.fillRect(barX, y - 5, barW, 10);
      ctx.fillStyle = row.color;
      ctx.fillRect(barX, y - 5, Math.max(0, Math.min(1, row.value / max)) * barW, 10);
      ctx.fillStyle = 'rgba(226,232,240,0.9)';
      ctx.textAlign = 'right';
      ctx.fillText(`${row.value.toFixed(1)} J`, w - 8, y + 4);
    });
  }

  drawEmpty(ctx, w, h, text) {
    ctx.fillStyle = 'rgba(148,163,184,0.7)';
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, h / 2 + 3);
  }

  refitStage() {
    if (!this.visible) return;
    // Keep the canvas reference frame fitted to the area that stays free of
    // this panel, the telemetry HUD and a vertical dock, then anchor the
    // simulation to that frame.
    this.engine.fitReferenceFrameToFreeArea();
    if (this.engine.active && this.engine.sim) {
      this.engine.fitView();
      this.engine.drawNow();
      this.engine.draw();
    }
  }

  show() {
    this.mount();
    this.visible = true;
    this.root.classList.remove('hidden');
    this.hud.classList.remove('hidden');
    this.root.classList.remove('collapsed');
    this.collapseBtn.textContent = '−';
    this.syncAll();
    this.setChartSize(true);
    this.updateTelemetry(true);
    this.renderChart();
    // The panel/HUD are now on screen; repaint so the 16:9 stage refits to
    // the free area beside them.
    this.refitStage();
  }

  hide() {
    this.visible = false;
    if (this.root) this.root.classList.add('hidden');
    if (this.hud) this.hud.classList.add('hidden');
  }

  destroy() {
    if (this.onWindowResize) {
      window.removeEventListener('resize', this.onWindowResize);
      this.onWindowResize = null;
    }
    if (this.root) this.root.remove();
    if (this.hud) this.hud.remove();
    this.root = null;
    this.hud = null;
  }
}
