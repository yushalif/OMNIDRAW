/**
 * OmniBoard — Local Camera Stream (MJPEG) for OBS (js/features/canvas-camera-stream.js)
 *
 * Composites the live board (grid + committed content + live ink/laser overlay)
 * into an offscreen canvas and POSTs JPEG frames to the local server, which
 * republishes them at /live.mjpg. OBS can then add that URL as a Media Source,
 * so the board behaves like a network camera: no Window Capture, and it keeps
 * feeding even while OmniBoard is minimized or behind other windows.
 */

const PUBLISH_PATH = '/publish';
const FRAME_INTERVAL_MS = 66; // ~15 fps
const MAX_OUTPUT_WIDTH = 1440;
const JPEG_QUALITY = 0.7;
const MAX_CONSECUTIVE_FAILURES = 10;

export default function initCanvasCameraStream(app) {
  return new CanvasCameraStream(app);
}

class CanvasCameraStream {
  constructor(app) {
    this.app = app;
    this.version = '3.2.5';
    this.supported = null; // null = unknown, true = local server found, false = static host
    this.streaming = false;
    this.timer = null;
    this.worker = null;
    this.workerUrl = null;
    this.publisherId = `omni-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
    this.busy = false;
    this.failures = 0;
    this.conflictTries = 0;
    this.frames = 0;
    this._lastSentAt = 0;
    this.surface = null;
    this.ctx = null;
    this._bgUrl = null;
    this._bgImage = null;
    this._bgReady = false;

    const stopOnUnload = () => this.stop({ silent: true });
    window.addEventListener('beforeunload', stopOnUnload);
    window.addEventListener('pagehide', stopOnUnload);
    document.addEventListener('visibilitychange', () => {
      if (this.streaming && !document.hidden) this._tick();
    });

    // The camera preview page (and any same-origin opener) can ask the board to
    // start publishing, so opening /camera-view.html just works.
    if (typeof BroadcastChannel === 'function') {
      try {
        this.channel = new BroadcastChannel('omniboard-camera');
        this.channel.addEventListener('message', (event) => {
          const type = event.data && event.data.type;
          if (type === 'start' && !this.streaming && this.supported !== false) this.start();
          if (type === 'ping') this.channel.postMessage({ type: 'state', streaming: this.streaming });
        });
      } catch (err) {
        this.channel = null;
      }
    }

    // The MJPEG endpoints only exist when serve.py is running. On a static host
    // (GitHub Pages, Netlify, etc.) the Camera pill is hidden instead of failing.
    this._detectServer();
  }

  async _detectServer() {
    try {
      const response = await fetch('/camera-status', { cache: 'no-store' });
      this.supported = response.status !== 404 && response.status !== 405;
    } catch (err) {
      this.supported = null; // server unreachable right now — keep the button
    }
    this._notify();
  }

  isStreaming() {
    return this.streaming;
  }

  status() {
    return {
      streaming: this.streaming,
      frames: this.frames,
      failures: this.failures,
      url: this.url()
    };
  }

  url() {
    const origin = window.location.origin && window.location.origin !== 'null'
      ? window.location.origin
      : 'http://localhost:5500';
    return `${origin}/live.mjpg`;
  }

  toggle() {
    if (this.streaming) {
      this.stop();
      return false;
    }
    return this.start();
  }

  start() {
    if (this.streaming) return true;

    if (this.supported === false) {
      this._toast(
        'Live camera needs the OmniBoard local server. On this hosted copy it is unavailable — run "python serve.py" locally to stream.'
      );
      return false;
    }

    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
      this._toast('Camera streaming needs the local server — open OmniBoard at http://localhost:5500');
      return false;
    }

    if (!this._elements()) {
      this._toast('Camera stream unavailable — board canvases are not ready yet');
      return false;
    }

    this.surface = document.createElement('canvas');
    this.ctx = this.surface.getContext('2d', { alpha: false, desynchronized: true });
    if (!this.ctx) {
      this._toast('Camera stream unavailable — this browser has no 2D canvas support');
      return false;
    }

    this.streaming = true;
    this.busy = false;
    this.failures = 0;
    this.conflictTries = 0;
    this.frames = 0;
    this._lastSentAt = 0;
    this._notify();
    this._tick();
    this._startClock();

    this._toast(`Camera live — in OBS add a Media Source: ${this.url()}`);
    return true;
  }

  stop(options = {}) {
    const silent = Boolean(options && options.silent);
    this._stopClock();
    const wasStreaming = this.streaming;
    this.streaming = false;
    this.busy = false;
    this.failures = 0;
    this._notify();

    if (wasStreaming && !silent) {
      this._toast(`Camera stream stopped (${this.frames} frames sent)`);
    }
  }

  // ---- internals ----

  /**
   * The frame clock lives in a dedicated worker: Chrome clamps main-thread
   * timers to about 1 Hz when the tab is hidden, which stalls the feed. If
   * workers are unavailable, fall back to a normal interval.
   */
  _startClock() {
    this._stopClock();
    this._lastSentAt = 0;

    try {
      const source =
        "let timer = null;" +
        "self.onmessage = (e) => {" +
        "  const data = e.data || {};" +
        "  if (data.type === 'start') {" +
        "    if (timer) clearInterval(timer);" +
        "    timer = setInterval(() => self.postMessage('tick'), data.interval || 66);" +
        "    self.postMessage('tick');" +
        "  } else if (data.type === 'stop') {" +
        "    if (timer) clearInterval(timer);" +
        "    timer = null;" +
        "  }" +
        "};";
      this.workerUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      this.worker = new Worker(this.workerUrl);
      this.worker.onmessage = () => this._tick();
      this.worker.postMessage({ type: 'start', interval: FRAME_INTERVAL_MS });
      return;
    } catch (err) {
      this.worker = null;
      this._revokeWorkerUrl();
    }

    this.timer = setInterval(() => this._tick(), FRAME_INTERVAL_MS);
  }

  _stopClock() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.worker) {
      try { this.worker.postMessage({ type: 'stop' }); } catch (err) { /* ignored */ }
      try { this.worker.terminate(); } catch (err) { /* ignored */ }
      this.worker = null;
    }
    this._revokeWorkerUrl();
  }

  _revokeWorkerUrl() {
    if (!this.workerUrl) return;
    try { URL.revokeObjectURL(this.workerUrl); } catch (err) { /* ignored */ }
    this.workerUrl = null;
  }

  _elements() {
    const workspace = document.getElementById('workspace-container');
    const grid = document.getElementById('grid-canvas');
    const board = document.getElementById('board-canvas');
    const overlay = document.getElementById('overlay-canvas');
    if (!workspace || !grid || !board || !overlay) return null;
    return { workspace, grid, board, overlay };
  }

  _tick() {
    if (!this.streaming || this.busy) return;

    // A hidden tab cannot be drawn on, so publish a slow trickle instead of
    // burning CPU. The server's heartbeat keeps the stream alive meanwhile.
    if (document.hidden && Date.now() - this._lastSentAt < 250) return;

    let drawn = false;
    try {
      drawn = this._draw();
    } catch (err) {
      drawn = false;
    }
    if (!drawn) return;

    this._lastSentAt = Date.now();
    this.busy = true;
    const release = () => { this.busy = false; };

    this.surface.toBlob(
      (blob) => {
        if (!blob || !this.streaming) {
          release();
          return;
        }
        fetch(PUBLISH_PATH, {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'image/jpeg',
            'X-Omni-Publisher': this.publisherId
          },
          body: blob
        })
          .then((response) => {
            if (response.status === 409) {
              // The previous owner may just have closed; the lock expires after
              // a few seconds, so retry briefly before giving up.
              this.conflictTries += 1;
              if (this.conflictTries > 90) {
                this.stop({ silent: true });
                this._toast(
                  'Another OmniBoard window is already streaming. Turn its Camera off (F7), then press F7 here.'
                );
              }
              return;
            }
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            this.conflictTries = 0;
            this.failures = 0;
            this.frames += 1;
          })
          .catch(() => {
            this.failures += 1;
            if (this.failures >= MAX_CONSECUTIVE_FAILURES) {
              this.stop({ silent: true });
              this._toast(
                'Camera stream stopped — the local server is not accepting frames. ' +
                'Restart it with "python serve.py", then press F7.'
              );
            }
          })
          .finally(release);
      },
      'image/jpeg',
      JPEG_QUALITY
    );
  }

  _draw() {
    const els = this._elements();
    if (!els) return false;

    const rect = els.workspace.getBoundingClientRect();
    const cssW = Math.max(2, Math.round(rect.width));
    const cssH = Math.max(2, Math.round(rect.height));
    const scale = Math.min(1, MAX_OUTPUT_WIDTH / cssW);
    const width = Math.max(2, Math.round((cssW * scale) / 2) * 2);
    const height = Math.max(2, Math.round((cssH * scale) / 2) * 2);

    if (this.surface.width !== width || this.surface.height !== height) {
      this.surface.width = width;
      this.surface.height = height;
    }

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    const styles = window.getComputedStyle(els.workspace);
    const bg = styles.backgroundColor;
    ctx.fillStyle = bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : '#ffffff';
    ctx.fillRect(0, 0, width, height);

    this._drawBackgroundImage(ctx, styles, width, height);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    this._paintLayer(ctx, els.grid, width, height);
    this._paintLayer(ctx, els.board, width, height);
    this._paintLayer(ctx, els.overlay, width, height);
    return true;
  }

  _paintLayer(ctx, canvas, width, height) {
    if (!canvas || !canvas.width || !canvas.height) return;
    try {
      ctx.drawImage(canvas, 0, 0, width, height);
    } catch (err) { /* tainted or detached canvas — skip this layer */ }
  }

  _drawBackgroundImage(ctx, styles, width, height) {
    const value = styles.backgroundImage;
    const match = value && value !== 'none' ? value.match(/url\(["']?(.*?)["']?\)/) : null;
    const url = match ? match[1] : null;

    if (!url) {
      this._bgUrl = null;
      this._bgImage = null;
      this._bgReady = false;
      return;
    }

    if (url !== this._bgUrl) {
      this._bgUrl = url;
      this._bgReady = false;
      const img = new Image();
      img.onload = () => {
        if (this._bgUrl === url) {
          this._bgImage = img;
          this._bgReady = true;
        }
      };
      img.onerror = () => { this._bgReady = false; };
      img.src = url;
    }

    if (!this._bgReady || !this._bgImage) return;
    const iw = this._bgImage.naturalWidth || 1;
    const ih = this._bgImage.naturalHeight || 1;
    const cover = Math.max(width / iw, height / ih);
    const dw = iw * cover;
    const dh = ih * cover;
    ctx.drawImage(this._bgImage, (width - dw) / 2, (height - dh) / 2, dw, dh);
  }

  _notify() {
    const toolbar = window.__OMNIBOARD__ && window.__OMNIBOARD__.toolbar;
    if (toolbar && typeof toolbar.syncCameraStreamButton === 'function') {
      toolbar.syncCameraStreamButton();
    }
  }

  _toast(message) {
    if (this.app && typeof this.app.showStatusToast === 'function') {
      this.app.showStatusToast(message);
      return;
    }
    const toolbar = window.__OMNIBOARD__ && window.__OMNIBOARD__.toolbar;
    if (toolbar && typeof toolbar.onToast === 'function') toolbar.onToast(message);
  }
}
