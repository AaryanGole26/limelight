'use strict';
/** Decides when the screensaver is up: after a quiet spell, until the mouse moves or a key is pressed. */
class Saver {
  constructor() { this.on = false; this.last = 0; this.graceUntil = 0; this.from = null; }
  /** Started by hand: the click that started it, and the hand leaving the mouse, don't close it. */
  start(now) { this.on = true; this.last = 0; this.graceUntil = now + 700; this.from = null; }
  stop() { this.on = false; this.from = null; }
  /**
   * idle: seconds since the last input. mouse: { x, y }. buttons: the mouse brings up buttons instead of closing it.
   * busy: one of those buttons was just used. Returns whether the screensaver should be showing.
   */
  step({ now, idle, wait, playing, mouse = null, buttons = false, busy = false }) {
    if (!playing) this.stop();
    else if (this.on) {
      if (now <= this.graceUntil || !this.from) this.from = mouse;
      const moved = !!mouse && !!this.from && Math.hypot(mouse.x - this.from.x, mouse.y - this.from.y) > 5; if (buttons && moved) this.from = mouse;
      if (now > this.graceUntil) { if (moved && !buttons) this.stop(); else if (idle < this.last && !(buttons && (moved || busy))) this.stop(); }
    } else if (idle >= wait) { this.on = true; this.graceUntil = 0; this.from = mouse; }
    this.last = idle; return this.on;
  }
}
module.exports = { Saver };
