// The moving cover with the song's buttons: full screen, or as the small floating player (?float).
import { connect } from '../shared/live.js';
import { Glow } from '../shared/glow.js';
import { Art } from '../shared/art.js';
import { LyricStage } from '../shared/styles.js';
import { button } from '../shared/icons-ui.js';
import { poster } from '../shared/poster.js';
import { hud, fitWords } from '../shared/hud.js';
import { loadFonts } from '../shared/faces.js';
import { clockFace } from '../shared/clock.js';
import { glass, glassLook } from '../shared/glass.js';
import { sideControls } from '../shared/side.js';
const $ = (id) => document.getElementById(id), float = location.search === '?float', castOn = location.search === '?cast', body = document.body.classList; body.toggle('float', float);
await document.fonts.ready; await loadFonts();
const art = new Art($('art')), glow = float ? null : new Glow($('glow')), stage = new LyricStage($('words')); let box = null, aside = null; const face = clockFace($('clock'));
// Off is for the words and the light alone. The floating player is too small for that.
const mode = () => (float && s.settings.playerCover === 'off' ? 'open' : s.settings.playerCover), size = (v) => { s.settings.playerCover = v; limelight.send('change', { playerCover: v }); sync(); }, small = poster($('art'), () => size('open')), beside = () => s.beside(mode());
const lyrics = () => (float ? s.settings.floatWords : s.settings.playerLyrics), clock = () => !float && s.settings.playerClock;
const s = await connect((k, v) => { if (k === 'beat') { art.beat(v); small.beat(v); clearTimeout(small.t); small.t = setTimeout(() => small.beat(0), 160); stage.beat = Math.max(stage.beat, v); return; } if (k === 'output') { aside?.sync(); return; } if (k === 'words') stage.setLines(s.words.lines); if (box) sync(); });
box = hud($('hud'), s, { looks: !float, keep: { words: 'floatWords' } }); if (float) $('hud').classList.add('small');
const close = () => (castOn ? limelight.send('cast', '') : limelight.send(float ? 'float-close' : 'player', false)), x = button('close', castOn ? 'Stop projecting (Esc)' : float ? 'Close' : 'Close (Esc)', close, 'round x'); x.classList.add('press'); glass(x); document.body.append(x);
if (!float) { aside = sideControls(s, { shrink: ['small', castOn ? 'Stop projecting' : 'Leave full screen', close], clock: () => clock() && s.settings.clockPlace }); document.body.append(aside.el); }
/** The side controls take over the play buttons, where there is room for them. */
const roomy = () => { const on = !!aside && aside.sync() && innerHeight >= 520 && innerWidth >= 760; body.toggle('sided', on); if (aside) aside.el.hidden = !on; };
function sync() { glassLook(s.settings); s.colors().slice(0, 3).forEach((c, i) => document.documentElement.style.setProperty('--t' + (i + 1), c)); box.sync(); roomy(); body.toggle('sing', lyrics()); body.toggle('clocked', clock()); body.toggle('beside', lyrics() && beside()); art.set(s.song.cover); small.show(mode(), s.song.cover); stage.options({ ...s.lyricLook(), ...(float ? { maps: false } : {}) }); $('clock').classList.toggle('on', clock()); tick(); face.room(); fitWords($('words'), $('hud')); }
function tick() { if (clock()) face.sync(s.settings, lyrics(), s.colors()); } setInterval(tick, 1000);
const mixing = () => aside?.busy || $('hud').classList.contains('mixing');   // choosing a colour takes a while
let rest; const stir = () => { body.remove('away'); clearTimeout(rest); rest = setTimeout(() => { if (!document.activeElement?.matches(':focus-visible')) body.add('away'); }, mixing() ? 12000 : float ? 1600 : 2800); }; let lx, ly, drag = false;
addEventListener('pointermove', (e) => { if (drag) limelight.send('float-move', true); if (e.clientX === lx && e.clientY === ly) return; lx = e.clientX; ly = e.clientY; stage.pointer = { x: lx, y: ly }; stir(); }); addEventListener('pointerdown', stir); addEventListener('click', stir); addEventListener('resize', roomy); addEventListener('resize', () => fitWords($('words'), $('hud')));
if (float) { // the whole picture is a handle
  addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button,.bar,.rail,.tools,.mixer')) return; drag = true; document.body.setPointerCapture(e.pointerId); limelight.send('float-move'); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(ev, () => { drag = false; });
  addEventListener('dblclick', (e) => { if (!e.target.closest('button,.bar,.rail,.tools,.mixer')) limelight.send('player', true); }); document.documentElement.addEventListener('pointerleave', () => { clearTimeout(rest); rest = setTimeout(() => body.add('away'), mixing() ? 12000 : 500); });
}
/* A click on the cover folds it up or opens it. The pond answers clicks on the water itself. */
let downAt = null, wait; addEventListener('pointerdown', (e) => { downAt = e.button ? null : { x: e.screenX, y: e.screenY }; }, true);
addEventListener('click', (e) => { if (!downAt || Math.hypot(e.screenX - downAt.x, e.screenY - downAt.y) > 5 || e.target.closest('button,.bar,.rail,.tools,.mixer,.hud .keys,.side')) return; clearTimeout(wait); if (e.detail > 1) return; const m = mode(), x = (e.clientX / innerWidth) * 2 - 1, y = 1 - (e.clientY / innerHeight) * 2; if (m === 'poster' || (m === 'open' && art.tap(x, y))) return; wait = setTimeout(() => size(m === 'open' ? 'poster' : 'open'), float ? 260 : 0); });   // the floating player waits, in case it is a double click
addEventListener('keydown', (e) => { stir(); const go = { Escape: close, ' ': () => limelight.send('transport', 'toggle'), ArrowLeft: () => limelight.send('transport', 'back'), ArrowRight: () => limelight.send('transport', 'forward'), ...(aside && s.output?.ok ? { ArrowUp: () => aside.nudge(0.05), ArrowDown: () => aside.nudge(-0.05) } : {}) }[e.key]; if (go && !(e.key === ' ' && e.target.tagName === 'BUTTON') && !e.target.classList?.contains('bar')) { e.preventDefault(); go(); } });
stage.setLines(s.words.lines); sync(); stir(); let last = performance.now(), folded = 0;
(function draw(now) {
  requestAnimationFrame(draw); if (document.hidden || now - last < 1000 / s.settings.fps - 2) return; const dt = Math.min(0.1, (now - last) / 1000) || 0.016, on = lyrics(); last = now;
  folded = mode() === 'open' ? 0 : folded + dt; if (folded < 1.2) art.render(dt, { ...s.artState(), dim: on && s.sung() && !beside() ? 0.62 : 1, side: on && beside() ? 1 : 0, low: clock() ? 1 : 0 }); glow?.render(dt, { ...s.glowState(), on: s.settings.glowOn, motion: s.settings.glowMotion });
  $('words').style.opacity = on ? 1 : 0; if (on) { stage.render(s.position() + s.settings.syncOffset, dt); } box.tick();
})(last);
