// The moving cover with the song's buttons: full screen, or as the small floating player (?float).
import { connect } from '../shared/live.js';
import { Glow } from '../shared/glow.js';
import { Art } from '../shared/art.js';
import { LyricStage } from '../shared/styles.js';
import { button } from '../shared/icons-ui.js';
import { hud, fitWords } from '../shared/hud.js';
const $ = (id) => document.getElementById(id), float = location.search === '?float', castOn = location.search === '?cast', body = document.body.classList; body.toggle('float', float);
await document.fonts.ready; await Promise.all(['Bricolage', 'JetBrains LL', 'Fraunces LL', 'Unbounded LL', 'Fredoka LL', 'Playfair LL', 'Outfit LL'].map((f) => document.fonts.load(`600 20px '${f}'`)));
const art = new Art($('art')), glow = float ? null : new Glow($('glow')), stage = new LyricStage($('words')); let box = null;
const lyrics = () => (float ? s.settings.floatWords : s.settings.playerLyrics), clock = () => !float && s.settings.playerClock;
const s = await connect((k, v) => { if (k === 'beat') { art.beat(v); stage.beat = Math.max(stage.beat, v); return; } if (k === 'words') stage.setLines(s.words.lines); if (box) sync(); });
box = hud($('hud'), s, { looks: !float, keep: { words: 'floatWords' } }); if (float) $('hud').classList.add('small');
const close = () => (castOn ? limelight.send('cast', '') : limelight.send(float ? 'float-close' : 'player', false)), x = button('close', castOn ? 'Stop projecting (Esc)' : float ? 'Close' : 'Close (Esc)', close, 'round x'); document.body.append(x);
function sync() { box.sync(); body.toggle('sing', lyrics()); body.toggle('clocked', clock()); body.toggle('beside', lyrics() && s.beside()); art.set(s.song.cover); stage.options({ ...s.lyricLook(), ...(float ? { maps: false } : {}) }); $('clock').classList.toggle('on', clock()); tick(); fitWords($('words'), $('hud')); }
function tick() { const d = new Date(); $('clock').children[0].textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); $('clock').children[1].textContent = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).replace(/\s?[ap]\.?m\.?/i, ''); } setInterval(tick, 1000);
let rest; const stir = () => { body.remove('away'); clearTimeout(rest); rest = setTimeout(() => { if (!document.activeElement?.matches(':focus-visible')) body.add('away'); }, float ? 1600 : 2800); }; let lx, ly, drag = false;
addEventListener('pointermove', (e) => { if (drag) limelight.send('float-move', true); if (e.clientX === lx && e.clientY === ly) return; lx = e.clientX; ly = e.clientY; stage.pointer = { x: lx, y: ly }; stir(); }); addEventListener('pointerdown', stir); addEventListener('resize', () => fitWords($('words'), $('hud')));
if (float) { // the whole picture is a handle
  addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button,.bar,.tools')) return; drag = true; document.body.setPointerCapture(e.pointerId); limelight.send('float-move'); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(ev, () => { drag = false; });
  addEventListener('dblclick', (e) => { if (!e.target.closest('button,.bar,.tools')) limelight.send('player', true); }); document.documentElement.addEventListener('pointerleave', () => { clearTimeout(rest); rest = setTimeout(() => body.add('away'), 500); });
}
addEventListener('keydown', (e) => { stir(); const go = { Escape: close, ' ': () => limelight.send('transport', 'toggle'), ArrowLeft: () => limelight.send('transport', 'back'), ArrowRight: () => limelight.send('transport', 'forward') }[e.key]; if (go && !(e.key === ' ' && e.target.tagName === 'BUTTON') && !e.target.classList?.contains('bar')) { e.preventDefault(); go(); } });
stage.setLines(s.words.lines); sync(); stir(); let last = performance.now();
(function draw(now) {
  requestAnimationFrame(draw); if (document.hidden || now - last < 1000 / s.settings.fps - 2) return; const dt = Math.min(0.1, (now - last) / 1000) || 0.016, on = lyrics(); last = now;
  art.render(dt, { ...s.artState(), dim: on && !s.beside() ? 0.62 : 1, side: on && s.beside() ? 1 : 0, low: clock() ? 1 : 0 }); glow?.render(dt, { ...s.glowState(), on: s.settings.glowOn, motion: s.clock.playing ? s.settings.glowMotion : 'still' });
  $('words').style.opacity = on ? 1 : 0; if (on) { stage.say(s.lyricNote()); stage.render(s.position() + s.settings.syncOffset, dt); } box.tick();
})(last);
