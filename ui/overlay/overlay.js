import { connect } from '../shared/live.js';
import { Glow } from '../shared/glow.js';
import { LyricStage } from '../shared/styles.js';

const stage = new LyricStage(document.getElementById('words'));
let glow = null; try { glow = new Glow(document.getElementById('glow')); } catch (e) { console.error('glow unavailable: ' + e.message); }
let place = { saver: false, covered: false };
let running = false, last = 0, idle = 0;
const s = await connect((k, v) => {
  if (k === 'beat') { stage.beat = Math.max(stage.beat, v); return; }
  if (k === 'song') backdrop();
  if (k === 'words') stage.setLines(s.words.lines);
  if (k === 'settings' || k === 'song') stage.options(s.lyricLook());
  wake();
});
const backdrop = () => { document.querySelector('#back i').style.backgroundImage = place.saver && s.song.cover ? `url(${s.song.cover})` : ''; };
limelight.on('place', (p) => { place = p; document.documentElement.classList.toggle('saver', p.saver); if (p.saver) backdrop(); wake(); });
limelight.on('pointer', (p) => { stage.pointer = p; });
await document.fonts.ready; await Promise.all(["700 20px 'Bricolage'", "700 20px 'Fraunces LL'", "700 20px 'Unbounded LL'", "600 20px 'Fredoka LL'", "500 20px 'JetBrains LL'"].map((f) => document.fonts.load(f)));
stage.options(s.lyricLook()); stage.setLines(s.words.lines);

function draw(now) {
  if (place.covered) { running = false; return; }                // an app hides this whole display, so drawing would be wasted
  const o = s.settings, step = 1000 / o.fps;
  if (now - last < step - 2) { requestAnimationFrame(draw); return; }
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const on = s.song.source !== 'none', playing = s.clock.playing;
  glow?.render(dt, { ...s.glowState(), on: on && o.glowOn, brightness: o.brightness * (playing ? 1 : 0.45), motion: playing ? o.glowMotion : 'still' });
  document.getElementById('words').style.visibility = on && o.lyricsOn ? 'visible' : 'hidden';
  if (on && o.lyricsOn) stage.render(s.position() + o.syncOffset, dt);
  idle = playing && on && (o.glowOn || o.lyricsOn) ? 0 : idle + dt;
  if (idle > 3) { running = false; return; }                     // nothing is moving: stop drawing until something changes
  requestAnimationFrame(draw);
}
function wake() { idle = 0; if (!running) { running = true; last = performance.now() - 16; requestAnimationFrame(draw); } }
wake();
limelight.send('ready');
