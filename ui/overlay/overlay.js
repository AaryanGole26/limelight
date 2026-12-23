import { connect } from '../shared/live.js';
import { Glow } from '../shared/glow.js';
import { MotionArt } from '../shared/motion.js';
import { LyricStage } from '../shared/styles.js';

const stage = new LyricStage(document.getElementById('words'));
let glow = null; try { glow = new Glow(document.getElementById('glow')); } catch (e) { console.error('glow unavailable: ' + e.message); }
let art = null;                                                  // the moving cover, only made when the screensaver first needs it
let place = { saver: false, covered: false };
let running = false, last = 0, idle = 0;
const s = await connect((k, v) => {
  if (k === 'beat') { stage.beat = Math.max(stage.beat, v); if (place.saver) art?.beat(v); return; }
  if (k === 'song' || k === 'settings') backdrop(); if (k === 'song' || k === 'settings' || k === 'words') tick();
  if (k === 'words') stage.setLines(s.words.lines);
  if (k === 'settings' || k === 'song') stage.options(s.lyricLook());
  wake();
});
const $ = (q) => document.querySelector(q);
const backdrop = () => {
  if (!place.saver) return; const moving = s.settings.artOn && !!s.song.cover; $('#art').style.display = moving ? 'block' : 'none';
  if (moving) { try { art ??= new MotionArt($('#art')); art.set(s.song.cover); } catch (e) { console.error('cover unavailable: ' + e.message); } } else $('#back i').style.backgroundImage = s.song.cover ? `url("${s.song.cover}")` : '';
};
const tick = () => { const song = s.song.source !== 'none', on = place.saver && (s.settings.clock || !song), root = document.documentElement.classList; root.toggle('sing', song && s.settings.lyricsOn && s.words.status !== 'ad'); root.toggle('room', s.settings.place === 'saver' && s.settings.clock); document.documentElement.classList.toggle('clock', on); if (!on) return; const d = new Date(); $('#clock span').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); $('#clock b').textContent = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(/\s?[ap]\.?m\.?/i, ''); };
setInterval(tick, 1000);
limelight.on('place', (p) => { place = p; document.documentElement.classList.toggle('saver', p.saver); if (p.saver) backdrop(); tick(); wake(); });
limelight.on('pointer', (p) => { stage.pointer = p; });
await document.fonts.ready; await Promise.all(["700 20px 'Bricolage'", "700 20px 'Fraunces LL'", "700 20px 'Unbounded LL'", "600 20px 'Fredoka LL'", "500 20px 'JetBrains LL'"].map((f) => document.fonts.load(f)));
stage.options(s.lyricLook()); stage.setLines(s.words.lines);

function draw(now) {
  if (place.covered) { running = false; return; }                // an app hides this whole display, so drawing would be wasted
  const o = s.settings, step = 1000 / o.fps;
  if (now - last < step - 2) { requestAnimationFrame(draw); return; }
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const on = s.song.source !== 'none', playing = s.clock.playing;
  glow?.render(dt, { ...s.glowState(), on: (on || place.saver) && o.glowOn, brightness: o.brightness * (playing ? 1 : 0.45), motion: playing ? o.glowMotion : 'still' });
  if (place.saver && o.artOn && s.song.cover) art?.render(dt, s.artState());
  document.getElementById('words').style.opacity = on && o.lyricsOn ? 1 : 0;   // not visibility: the words set their own
  if (on && o.lyricsOn) stage.say(place.saver ? s.lyricNote() : ''); if (on && o.lyricsOn) stage.render(s.position() + o.syncOffset, dt);
  idle = playing && on && (o.glowOn || o.lyricsOn) ? 0 : idle + dt;
  if (idle > 3 && !place.saver) { running = false; return; }                     // nothing is moving: stop drawing until something changes
  requestAnimationFrame(draw);
}
function wake() { idle = 0; if (!running) { running = true; last = performance.now() - 16; requestAnimationFrame(draw); } }
wake();
limelight.send('ready');
