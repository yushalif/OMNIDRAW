/**
 * OmniBoard — Live Canvas Footage Output Window (js/features/canvas-footage-output.js)
 *
 * Opens a second, chrome-free window that mirrors the live board canvases
 * (grid, board content, selection overlay, live ink/laser overlay) so OBS can
 * add it as a clean Window Capture source while the main window keeps every
 * drawing tool and menu visible.
 */

export default function initCanvasFootageOutput(app) {
  return new CanvasFootageOutput(app);
}

class CanvasFootageOutput {
  constructor(app) {
    this.app = app;
    this.win = null;
    this.version = '3.1.67';

    // Do not leave orphaned footage windows behind when the board is closed
    // or reloaded. The output window also self-closes if its opener document
    // is replaced (belt and braces).
    const closeOutput = () => this.close();
    window.addEventListener('beforeunload', closeOutput);
    window.addEventListener('pagehide', closeOutput);
  }

  isOpen() {
    return Boolean(this.win && !this.win.closed);
  }

  open() {
    if (this.isOpen()) {
      try { this.win.focus(); } catch (err) { /* ignored */ }
      return true;
    }

    const screenW = (window.screen && window.screen.availWidth) || 1280;
    const screenH = (window.screen && window.screen.availHeight) || 720;
    const width = Math.max(960, Math.min(1600, Math.round(screenW * 0.72)));
    const height = Math.max(540, Math.round((width * 9) / 16));
    const left = Math.max(0, Math.round((screenW - width) / 2));
    const top = Math.max(0, Math.round((screenH - height) / 2));

    const features =
      `popup=yes,width=${width},height=${height},left=${left},top=${top},` +
      'menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=no';

    let win = null;
    try {
      win = window.open(`./canvas-output.html?v=${this.version}`, 'OmniBoardFootageOutput', features);
    } catch (err) {
      win = null;
    }

    if (!win) {
      if (this.app.showStatusToast) {
        this.app.showStatusToast(
          'Pop-up blocked — allow pop-ups for OmniBoard, then click Footage again'
        );
      }
      return false;
    }

    this.win = win;
    try { win.focus(); } catch (err) { /* ignored */ }

    if (this.app.showStatusToast) {
      this.app.showStatusToast(
        'Footage window opened — add "OmniBoard Footage — Live Canvas" as an OBS Window Capture'
      );
    }
    return true;
  }

  close() {
    if (this.win && !this.win.closed) {
      try { this.win.close(); } catch (err) { /* ignored */ }
    }
    this.win = null;
  }
}
