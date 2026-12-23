// The moving artwork: the flat looks from motion.js, and the 3D scenes, which are only loaded once one is chosen.
import { MotionArt } from './motion.js';
const DEEP = new Set(['tv', 'deck', 'tape', 'halo', 'horizon']);
/** Scenes with an object in the middle. Lyrics go beside those instead of on top. */
export const BESIDE = new Set(['tv', 'deck', 'tape', 'halo']);
export class Art {
  constructor(canvas, scale = 1) { this.canvas = canvas; this.scale = scale; this.flat = new MotionArt(canvas, scale); this.deep = null; this.shown = 0; }
  async load() {
    if (this.loading) return; this.loading = true;
    try { const [{ SceneArt }] = await Promise.all([import('./scenes.js'), ...["600 20px 'Fredoka LL'", "800 20px 'Bricolage'", "600 20px 'Fraunces LL'"].map((f) => document.fonts.load(f).catch(() => {}))]), c = document.createElement('canvas'); c.className = 'scene3d'; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0'; if (getComputedStyle(this.canvas).position === 'fixed') c.style.position = 'fixed'; this.canvas.after(c); this.deep = new SceneArt(c, this.scale); this.deep.set(this.url); }
    catch (e) { console.error('3D scenes unavailable: ' + (e.message || e)); this.failed = true; }
  }
  set(url) { this.url = url || this.url; this.flat.set(url); this.deep?.set(url); }
  beat(s) { this.flat.beat(s); this.deep?.beat(s); }
  /** Returns true while something still moves. */
  render(dt, state = {}) {
    const want = DEEP.has(state.look) && !((state.haze || 0) > 0.03) && !this.failed; if (want) this.load(); let live = false;
    if (this.deep) { const go = want ? 1 : 0; if (go) this.last = state.look; this.shown += (go - this.shown) * (1 - Math.exp(-dt * 7)); if (Math.abs(go - this.shown) < 0.01) this.shown = go; if (this.shown > 0) { try { this.deep.render(dt, { ...state, look: this.last }); } catch (e) { console.error('3D scene stopped: ' + (e.message || e)); this.failed = true; this.shown = 0; } live = true; } this.deep.canvas.style.opacity = this.shown; }
    if (this.shown < 1) live = this.flat.render(dt, state) || live; return live && (state.playing !== false || this.shown < 1 || this.flat.blend < 1);
  }
}
