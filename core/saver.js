'use strict';
/** Decides when the screensaver is up: after a quiet spell, until the mouse or keyboard is used. */
class Saver {
  constructor() { this.on = false; this.last = 0; this.graceUntil = 0; }
  start(now) { this.on = true; this.last = 0; this.graceUntil = now + 1500; }
  stop() { this.on = false; }
  /** idle: seconds since the last input. Returns whether the screensaver should be showing. */
  step({ now, idle, wait, playing }) {
    if (!playing) this.on = false;
    else if (this.on) { if (now > this.graceUntil && idle < this.last) this.on = false; }
    else if (idle >= wait) { this.on = true; this.graceUntil = 0; }
    this.last = idle; return this.on;
  }
}
module.exports = { Saver };
