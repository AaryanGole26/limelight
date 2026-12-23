'use strict';
/**
 * Where the song is right now. Windows only reports a position now and then, so the
 * time in between is counted here, and small disagreements are ignored to avoid stutter.
 */
class Playhead {
  constructor(now = Date.now) { this.now = now; this.pos = 0; this.at = now(); this.playing = false; this.lastRaw = null; this.changedAt = 0; }
  current() { return this.pos + (this.playing ? (this.now() - this.at) / 1000 : 0); }
  freeze() { this.pos = this.current(); this.at = this.now(); }
  newTrack() { this.pos = 0; this.at = this.now(); this.changedAt = this.at; }
  setPlaying(p) { if (p === this.playing) return false; this.freeze(); this.playing = p; return true; }
  /** Returns true when the playhead had to move. */
  sample(position, updatedAt) {
    const now = this.now();
    if (!Number.isFinite(position) || position < 0) return false;
    if (position === this.lastRaw) return false;                 // the same report again
    const stamped = Number.isFinite(updatedAt) && updatedAt > now - 6e5 && updatedAt <= now + 500;
    if (stamped && this.changedAt && updatedAt < this.changedAt - 1500) return false;  // left over from the last song
    this.lastRaw = position;
    const real = position + (this.playing && stamped ? Math.max(0, now - updatedAt) / 1000 : 0);
    if (Math.abs(real - this.current()) < 0.18) return false;
    this.pos = real; this.at = now;
    return true;
  }
}
module.exports = { Playhead };
