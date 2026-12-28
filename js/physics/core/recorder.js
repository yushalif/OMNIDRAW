/**
 * OmniBoard Physics Lab — Timeline State Recorder (js/physics/core/recorder.js)
 *
 * Stores one compact snapshot per fixed step so the teacher can drag the scrubber
 * backwards through a completed run without re-simulating. The cap keeps memory
 * bounded (~70 s at 60 Hz); when it is reached the engine pauses automatically.
 */

export class StateRecorder {
  constructor(capacity = 4200) {
    this.capacity = capacity;
    this.snapshots = [];
  }

  clear() {
    this.snapshots.length = 0;
  }

  push(snapshot) {
    if (this.snapshots.length >= this.capacity) {
      return false;
    }
    this.snapshots.push(snapshot);
    return true;
  }

  get length() {
    return this.snapshots.length;
  }

  get lastIndex() {
    return this.snapshots.length - 1;
  }

  at(index) {
    if (index < 0 || index >= this.snapshots.length) return null;
    return this.snapshots[index];
  }

  truncate(index) {
    // Keep snapshots [0 … index]
    if (index < 0) {
      this.clear();
      return;
    }
    this.snapshots.length = Math.min(this.snapshots.length, index + 1);
  }

  latest() {
    return this.snapshots[this.snapshots.length - 1] || null;
  }

  /** Seconds covered by the recording (uses the timestamps stored in snapshots). */
  duration() {
    const last = this.latest();
    return last ? last.t : 0;
  }
}
