// Finds beats in the PC's sound output. Nothing is recorded or stored: each block is
// reduced to two loudness numbers and then dropped.
class BeatFinder {
  constructor(rate) {
    this.rate = rate; this.hop = Math.round(rate * 0.0116);
    this.kl = Math.exp((-2 * Math.PI * 140) / rate);
    this.l1 = 0; this.l2 = 0; this.low = 0; this.all = 0; this.n = 0; this.t = 0;
    this.prev = 0; this.flux = new Float32Array(86); this.fi = 0; this.last = -1; this.peak = 1e-4; this.level = 0;
  }
  /** Feed one mono sample; returns an event at the end of each hop, otherwise null. */
  push(x) {
    this.l1 += (x - this.l1) * (1 - this.kl); this.l2 += (this.l1 - this.l2) * (1 - this.kl);
    this.low += this.l2 * this.l2; this.all += x * x;
    if (++this.n < this.hop) return null;
    this.t += this.n / this.rate;
    const low = Math.sqrt(this.low / this.n), all = Math.sqrt(this.all / this.n);
    this.low = this.all = this.n = 0;
    this.peak = Math.max(all, this.peak * 0.9985, 1e-4);          // follows the volume, so quiet playback still works
    const e = Math.log1p((low / this.peak) * 12);
    const f = Math.max(0, e - this.prev); this.prev = this.prev * 0.35 + e * 0.65;
    let mean = 0; for (const v of this.flux) mean += v; mean /= this.flux.length;
    let dev = 0; for (const v of this.flux) dev += (v - mean) ** 2; dev = Math.sqrt(dev / this.flux.length);
    this.flux[this.fi] = f; this.fi = (this.fi + 1) % this.flux.length;
    const target = all < 0.0008 ? 0 : Math.min(1, all / this.peak);
    this.level += (target - this.level) * (target > this.level ? 0.5 : 0.08);
    const out = { t: this.t, level: this.level, beat: 0 };
    if (all > 0.0008 && f > mean + dev * 1.6 + 0.12 && this.t - this.last > 0.22) {
      this.last = this.t; out.beat = Math.min(1, 0.35 + f * 0.6);
    }
    return out;
  }
}
if (typeof registerProcessor === 'function') {
  registerProcessor('beat', class extends AudioWorkletProcessor {
    constructor() { super(); this.finder = new BeatFinder(sampleRate); this.k = 0; }
    process(inputs) {
      const ch = inputs[0];
      const len = ch.length ? ch[0].length : 128;
      for (let i = 0; i < len; i++) {
        let x = 0; for (const c of ch) x += c[i]; if (ch.length > 1) x /= ch.length;
        const ev = this.finder.push(x);
        if (ev && (ev.beat || ++this.k % 4 === 0)) this.port.postMessage(ev);
      }
      return true;
    }
  });
}
if (typeof module !== 'undefined') module.exports = { BeatFinder };
