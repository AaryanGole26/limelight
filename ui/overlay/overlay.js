import { connect } from '../shared/live.js';
import { Glow } from '../shared/glow.js';
import { Art } from '../shared/art.js';
import { LyricStage } from '../shared/styles.js';
import { hud, fitWords } from '../shared/hud.js';
import { loadFonts } from '../shared/faces.js';
import { clockFace } from '../shared/clock.js';
import { glassAll, glassLook } from '../shared/glass.js';
import { sideControls } from '../shared/side.js';

const stage = new LyricStage(document.getElementById('words'));
let glow = null; try { glow = new Glow(document.getElementById('glow')); } catch (e) { console.error('glow unavailable: ' + e.message); }
let art = null;                                                  // the moving cover, only made when the screensaver first needs it
let place = { saver: false, covered: false };
let running = false, last = 0, idle = 0;
const s = await connect((k, v) => {
  if (k === 'output') { aside?.sync(); return; }
  if (k === 'beat') { stage.beat = Math.max(stage.beat, v); if (place.saver) art?.beat(v); return; }
  if (k !== 'beat') { box?.sync(); sided(); } if (k === 'song' || k === 'settings') backdrop(); if (k === 'song' || k === 'settings' || k === 'words') tick();
  if (k === 'words') stage.setLines(s.words.lines);
  if (k === 'settings') glassLook(s.settings); if (k === 'settings' || k === 'song') stage.options(s.lyricLook());
  wake();
});
const $ = (q) => document.querySelector(q), face = clockFace($('#clock')); glassLook(s.settings);
const backdrop = () => {
  if (!place.saver) return; const moving = s.settings.artOn && !!s.song.cover; $('#art').style.display = moving ? 'block' : 'none';
  if (moving) { try { art ??= new Art($('#art')); art.set(s.song.cover); } catch (e) { console.error('cover unavailable: ' + e.message); } } else $('#back i').style.backgroundImage = s.song.cover ? `url("${s.song.cover}")` : '';
};
const tick = () => { const song = s.song.source !== 'none', on = place.saver && (s.settings.clock || !song), root = document.documentElement.classList; root.toggle('sing', song && s.settings.lyricsOn && s.words.status !== 'ad'); root.toggle('beside', s.beside(place.saver ? 'open' : s.settings.deskCover) && s.settings.artOn && s.settings.lyricsOn && !!s.song.cover && (place.saver || s.settings.places.includes('desktop'))); root.toggle('room', s.settings.clock && place.saver); document.documentElement.classList.toggle('clock', on); if (on) face.sync(s.settings, root.contains('sing'), s.colors()); };
setInterval(tick, 1000);
/* Any movement closes the screensaver at once, unless its buttons are wanted: then the mouse brings them up and a click beside them closes it. */
let box = null, aside = null, from = null, since = 0, rest = 0; const root = document.documentElement, leave = () => limelight.send('saver-off'), sided = () => { if (aside) root.classList.toggle('sided', aside.sync()); };
addEventListener('pointermove', (e) => {
  if (!place.saver) return; if (!from || performance.now() - since < 700) { from = { x: e.screenX, y: e.screenY }; return; } if (Math.hypot(e.screenX - from.x, e.screenY - from.y) <= 5) return;
  if (!s.settings.saverButtons) { leave(); return; } from = { x: e.screenX, y: e.screenY };
  if (!box) { box = hud($('#hud'), s); $('#hud').hidden = false; box.sync(); aside = sideControls(s, { shrink: ['small', 'Close the screensaver', leave], clock: () => s.settings.clock && s.settings.clockPlace }); document.body.append(aside.el); sided(); } root.classList.add('stir'); fitWords($('#words'), $('#hud')); clearTimeout(rest); rest = setTimeout(() => root.classList.remove('stir'), aside.busy || $('#hud').classList.contains('mixing') ? 12000 : 3000);
});
addEventListener('pointerdown', (e) => { if (!place.saver || performance.now() - since < 700) return; if (s.settings.saverButtons && e.target.closest('#hud button,#hud .bar,#hud .tools,#hud .mixer,.side')) limelight.send('saver-busy'); else leave(); });
addEventListener('pointermove', (e) => { if (place.saver && e.buttons && e.target.closest?.('#hud .mixer,.side')) limelight.send('saver-busy'); });
limelight.on('place', (p) => { if (p.saver && !place.saver) { from = null; since = performance.now(); } if (!p.saver) root.classList.remove('stir'); place = p; root.classList.toggle('saver', p.saver); root.style.setProperty('--foot', (p.foot || 0) + 'px'); if (root.classList.contains('solo') === !!p.saver) { root.classList.toggle('solo', !p.saver); glassAll(); } if (p.saver) backdrop(); tick(); wake(); });
limelight.on('pointer', (p) => { stage.pointer = p; });
await document.fonts.ready; await loadFonts();
stage.options(s.lyricLook()); stage.setLines(s.words.lines);

function draw(now) {
  if (place.covered) { running = false; return; }                // an app hides this whole display, so drawing would be wasted
  const o = s.settings, step = 1000 / o.fps;
  if (now - last < step - 2) { requestAnimationFrame(draw); return; }
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const on = s.song.source !== 'none', playing = s.clock.playing;
  glow?.render(dt, { ...s.glowState(), on: (on || place.saver) && o.glowOn, brightness: o.brightness * (playing ? 1 : 0.45), motion: o.glowMotion });
  if (place.saver && box && root.classList.contains('stir')) box.tick(); if (place.saver && o.artOn && s.song.cover) art?.render(dt, { ...s.artState(), side: s.beside() && o.lyricsOn ? 1 : 0, low: o.clock ? 1 : 0 });
  document.getElementById('words').style.opacity = on && o.lyricsOn ? 1 : 0;   // not visibility: the words set their own
  if (on && o.lyricsOn) stage.render(s.position() + o.syncOffset, dt);
  idle = playing && on && (o.glowOn || o.lyricsOn) ? 0 : idle + dt;
  if (idle > 3 && !place.saver) { running = false; return; }                     // nothing is moving: stop drawing until something changes
  requestAnimationFrame(draw);
}
function wake() { idle = 0; if (!running) { running = true; last = performance.now() - 16; requestAnimationFrame(draw); } }
wake();
limelight.send('ready');
