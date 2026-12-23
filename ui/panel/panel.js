import { connect, bright } from '../shared/live.js';
import { Glow } from '../shared/glow.js';
import { Cover } from '../shared/cover.js';
import { LyricStage, STYLES, FONTS } from '../shared/styles.js';

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props.attrs || {})) e.setAttribute(k, v); e.append(...kids); return e; };
const mmss = (t) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
await Promise.all(["700 20px 'Bricolage'", "700 20px 'Fraunces LL'", "700 20px 'Unbounded LL'", "600 20px 'Fredoka LL'", "500 20px 'JetBrains LL'"].map((f) => document.fonts.load(f)));

const stage = new LyricStage($('words')); const glow = new Glow($('glow'), 1); const cover = new Cover($('cover'));
let tab = 'lyrics', dragging = false;
const set = (p) => { Object.assign(s.settings, p); limelight.send('change', p); look(); };

// With no song, the preview loops a sample line so that styles can still be compared.
const W = (t, a) => { let at = a; return t.split(' ').map((x) => { const d = 0.22 + x.length * 0.05, w = { text: x, start: at, end: at + d, glue: false }; at += d; return w; }); };
const SAMPLE = ['Turn the city down to a whisper', 'Leave one window burning gold', 'Every star is a slow dancer'].map((text, i) => { const words = W(text, 0.4 + i * 3.6); return { text, words, start: words[0].start, end: 0.4 + i * 3.6 + 3.3 }; });
const LOOP = 11.2, born = performance.now();

const s = await connect((k, v) => {
  if (k === 'beat') { stage.beat = Math.max(stage.beat, v); cover.beat(v); return; }
  if (k === 'song') song(); if (k === 'words') lines(); if (k === 'settings') { look(); if (!dragging) page(); }
  if ((k === 'displays' || k === 'clock') && tab === 'app') page();
  status();
});

function hue() { const h = bright(s.colors()[0], 0.42), [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); document.documentElement.style.setProperty('--hue', h); document.documentElement.style.setProperty('--on', r * 0.299 + g * 0.587 + b * 0.114 > 120 ? '#14131a' : '#ffffff'); }
function look() { stage.options(s.lyricLook()); cover.mode = s.settings.coverLook; for (const b of $('looks').children) b.setAttribute('aria-checked', b.dataset.v === s.settings.coverLook); }
const usable = () => s.words.lines.length > 0;
function lines() { stage.setLines(usable() ? s.words.lines : s.song.source === 'none' ? SAMPLE : []); }
let shownCover = null;
function song() {
  const none = s.song.source === 'none'; if (shownCover !== s.song.cover) { shownCover = s.song.cover; cover.set(s.song.cover); }
  $('title').textContent = none ? 'Nothing playing' : s.song.title || 'Untitled'; $('artist').textContent = none ? 'Play a song in the Spotify app' : s.song.artist; $('len').textContent = none ? '' : mmss(s.song.duration); $('now').hidden = none;
  for (const id of ['prev', 'play', 'next']) $(id).disabled = none; hue(); look(); lines();
}
function status() {
  const box = $('status'), [b, span, btn] = box.children, w = s.words, src = s.song.source; let act = null;
  const say = (x, y, label, fn) => { b.textContent = x; span.textContent = y; act = fn; btn.textContent = label || ''; btn.hidden = !label; };
  if (src === 'demo') say('Playing the demo', 'Spotify is ignored until you stop it.', 'Stop the demo', () => limelight.send('demo', false));
  else if (!s.link.ok) say('Can’t read Spotify', s.link.note, 'Try the demo', () => limelight.send('demo', true));
  else if (src === 'none') say('Waiting for Spotify', 'It needs the desktop app. The web player doesn’t count.', 'Try the demo', () => limelight.send('demo', true));
  else ({ searching: () => say('Looking for lyrics', 'Searching LRCLIB.'), ok: () => say(w.wordLevel ? 'Lyrics timed word by word' : 'Lyrics timed line by line', w.wordLevel ? 'Every word follows the singer.' : 'Word timing is estimated within each line.'), none: () => say('No lyrics for this song', 'LRCLIB doesn’t list this recording.', 'Look again', () => limelight.send('again')), unsynced: () => say('Lyrics without timing', 'LRCLIB has the words but not when they are sung.'), instrumental: () => say('Instrumental', 'This song is listed as having no words.'), offline: () => say('Can’t reach LRCLIB', 'Check your connection. Trying again every 15 seconds.', 'Try now', () => limelight.send('again')), ad: () => say('Advert playing', 'Lyrics start again with the next song.'), idle: () => say('Ready', '') }[w.status] || (() => say('Ready', '')))();
  btn.onclick = act;
  $('play').setAttribute('aria-label', s.clock.playing ? 'Pause' : 'Play'); $('playIcon').setAttribute('d', s.clock.playing ? 'M8 5.5v13M16 5.5v13' : 'M8 5.5v13L18.5 12z');
}

/* ---------- controls ---------- */
const row = (label, ctl, note, wide) => { const t = make('span', {}, label); if (note) t.append(make('small', { textContent: note })); return make('label' in ctl ? 'div' : 'div', { className: 'r' + (wide ? ' wide' : '') }, t, ctl); };
const toggle = (k, label, note, wide) => { const i = make('input', { type: 'checkbox', checked: s.settings[k], onchange: () => { set({ [k]: i.checked }); page(); } }); i.setAttribute('aria-label', label); return row(label, make('span', { className: 'sw' }, i, make('i')), note, wide); };
const slider = (k, label, min, max) => { const i = make('input', { type: 'range', min, max, step: 0.01 }); i.value = s.settings[k]; const v = () => i.style.setProperty('--v', ((i.value - min) / (max - min)) * 100 + '%'); v(); i.setAttribute('aria-label', label); i.oninput = () => { dragging = true; v(); set({ [k]: +i.value }); }; i.onchange = () => { dragging = false; }; return row(label, i); };
const choice = (k, label, opts, wide) => { const g = make('div', { className: 'seg' }); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label); for (const [v, name] of opts) { const b = make('button', { textContent: name, onclick: () => { set({ [k]: v }); page(); } }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', s.settings[k] === v); g.append(b); } return row(label, g, '', wide); };
const color = (k, label) => { const i = make('input', { type: 'color', value: s.settings[k] }); i.setAttribute('aria-label', label); i.oninput = () => { dragging = true; set({ [k]: i.value }); }; i.onchange = () => { dragging = false; }; return i; };
const pages = {
  lyrics() {
    const o = s.settings, g = make('div', { className: 'styles' }); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', 'Lyric style');
    for (const [id, st] of Object.entries(STYLES)) { const b = make('button', { textContent: st.name, onclick: () => { set({ style: id }); page(); } }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', o.style === id); g.append(b); }
    const font = make('select', { onchange: () => set({ font: font.value }) }); font.setAttribute('aria-label', 'Font'); for (const [id, f] of Object.entries(FONTS)) font.append(make('option', { value: id, textContent: f.name, selected: o.font === id }));
    const out = make('output', { textContent: o.syncOffset ? `${Math.abs(o.syncOffset).toFixed(1)} s ${o.syncOffset > 0 ? 'earlier' : 'later'}` : 'On time' });
    const nudge = (d) => () => { set({ syncOffset: Math.round((s.settings.syncOffset + d) * 10) / 10 }); page(); };
    return [g, make('p', { className: 'about', textContent: STYLES[o.style]?.about || '' }), make('div', { className: 'rows' },
      toggle('lyricsOn', 'Show lyrics'), choice('position', 'Position', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']]),
      row('Font', font), slider('size', 'Size', 0.5, 2),
      row('Timing', make('div', { className: 'nudge' }, make('button', { textContent: 'Later', onclick: nudge(-0.1) }), out, make('button', { textContent: 'Earlier', onclick: nudge(0.1) }))), slider('shade', 'Shadow behind words', 0, 1),
      toggle('keepOffset', 'Keep timing for every song'), toggle('icons', 'Emoji beside matching words'),
      toggle('autoColor', 'Colours from the album cover'), ...(o.autoColor ? [] : [row('Text and highlight', make('div', { className: 'pair' }, color('textColor', 'Text colour'), color('accentColor', 'Highlight colour')))]))];
  },
  glow() {
    const o = s.settings; return [make('div', { className: 'rows' },
      toggle('glowOn', 'Show edge glow'), choice('glowMotion', 'Movement', [['still', 'Still'], ['drift', 'Drift'], ['rush', 'Rush'], ['beat', 'Beat']]),
      choice('glowColor', 'Colour', [['album', 'Album'], ['two', 'Two'], ['custom', 'One']]), slider('thickness', 'Thickness', 0, 1),
      ...(o.glowColor === 'album' ? [] : [row(o.glowColor === 'two' ? 'Your two colours' : 'Your colour', make('div', { className: 'pair' }, color('glowA', 'First colour'), ...(o.glowColor === 'two' ? [color('glowB', 'Second colour')] : [])))]),
      slider('spread', 'Reach', 0, 1), slider('brightness', 'Brightness', 0.1, 1)),
      make('p', { className: 'about', textContent: { still: 'A steady light.', drift: 'Colours wander slowly around the frame.', rush: 'Races around the frame when a song starts, then settles.', beat: 'Each beat runs up both sides from the bottom.' }[o.glowMotion] }),
      ...(o.glowMotion === 'beat' && s.windows ? [make('p', { className: 'about', textContent: s.sound.ok ? 'Listening to this PC’s sound output to find the beat. Nothing is recorded.' : s.clock.playing ? `Can’t hear this PC’s sound yet: ${s.sound.note}` : 'The beat starts when a song plays.' })] : [])];
  },
  app() {
    const rows = s.displays.map((d) => { const i = make('input', { type: 'checkbox', checked: !s.settings.displaysOff.includes(d.id), onchange: () => { const off = new Set(s.settings.displaysOff); i.checked ? off.delete(d.id) : off.add(d.id); set({ displaysOff: [...off] }); } }); i.setAttribute('aria-label', d.name); return row(d.name, make('span', { className: 'sw' }, i, make('i')), `${d.w} × ${d.h}${d.main ? ', main display' : ''}`); });
    const o = s.settings, now = make('button', { className: 'link', textContent: 'Start it now', onclick: () => limelight.send('saver') }); now.disabled = !s.clock.playing;
    return [make('div', { className: 'rows' }, choice('place', 'Show on', [['desktop', 'Desktop only'], ['saver', 'Screensaver'], ['top', 'Over all apps']], true)),
      make('p', { className: 'about', textContent: { desktop: 'Stays behind your apps, so you see it when the desktop is showing.', saver: 'Fills the screen while music plays and you are away. Move the mouse or press a key to close it.', top: 'Floats in front of everything. Clicks still go through to your apps.' }[o.place] }),
      make('div', { className: 'rows' }, ...(o.place === 'saver' ? [choice('saverWait', 'Start after', [[1, '1 min'], [3, '3 min'], [5, '5 min'], [10, '10 min']]), row('Try it', now)] : []), ...rows, toggle('openAtLogin', 'Start with Windows', 'Opens quietly in the tray'), toggle('keepAwake', 'Keep the screen on', 'Only while music plays'), choice('fps', 'Smoothness', [[60, '60 fps'], [30, '30 fps, lighter']])),
      make('p', { className: 'about', textContent: `Ctrl + Alt + L hides or shows everything. Closing this window leaves Limelight in the tray. Song titles and artists are sent to lrclib.net to find lyrics; nothing else leaves this PC. Version ${s.version}.` }), make('button', { className: 'link', textContent: 'Show the log file', onclick: () => limelight.send('open-log') })];
  },
};
function page() { const p = $('page'), y = p.scrollTop, f = p.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') || document.activeElement.textContent : null; p.replaceChildren(...pages[tab]()); p.scrollTop = y; if (f) [...p.querySelectorAll('button,input,select')].find((e) => (e.getAttribute('aria-label') || e.textContent) === f)?.focus({ preventScroll: true }); for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === tab); }
for (const b of $('tabs').children) b.onclick = () => { tab = b.dataset.tab; $('page').scrollTop = 0; page(); };
for (const [v, name] of [['original', 'Original'], ['halftone', 'Halftone'], ['letters', 'Letters'], ['mosaic', 'Mosaic'], ['lamps', 'Lamps'], ['stitches', 'Stitches']]) { const b = make('button', { textContent: name, onclick: () => set({ coverLook: v }) }); b.dataset.v = v; b.setAttribute('role', 'radio'); $('looks').append(b); }
$('prev').onclick = () => limelight.send('transport', 'previous'); $('play').onclick = () => limelight.send('transport', 'toggle'); $('next').onclick = () => limelight.send('transport', 'next');
$('words').parentElement.addEventListener('pointermove', (e) => { const r = $('words').getBoundingClientRect(); stage.pointer = { x: e.clientX - r.x, y: e.clientY - r.y }; }); $('words').parentElement.addEventListener('pointerleave', () => { stage.pointer = null; });

song(); page(); status();
let last = performance.now();
function draw(now) {
  requestAnimationFrame(draw); if (document.hidden) { last = now; return; } if (now - last < 14) return; const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const none = s.song.source === 'none', t = none ? ((now - born) / 1000) % LOOP : s.position() + s.settings.syncOffset, o = s.settings;
  const g = s.glowState(); if (none) { g.level = 0.5; g.beats = [0, 1, 2].map((k) => ({ age: (((now - born) / 1000) % 0.5) + k * 0.5, strength: 0.6 })); }
  glow.render(dt, { ...g, on: o.glowOn, motion: none || s.clock.playing ? o.glowMotion : 'still', since: none ? ((now - born) / 1000) % LOOP : g.since }); cover.render(dt, none || s.clock.playing);
  $('words').style.visibility = o.lyricsOn ? 'visible' : 'hidden'; if (o.lyricsOn) stage.render(t, dt);
  $('tag').textContent = none ? 'Sample words. Yours appear when a song plays.' : !o.lyricsOn ? 'Lyrics are turned off' : usable() ? '' : s.words.status === 'searching' ? 'Looking for lyrics' : 'No timed lyrics for this song';
  if (!none) { const p = s.position(); $('fill').style.transform = `scaleX(${s.song.duration ? Math.min(1, p / s.song.duration) : 0})`; const x = mmss(Math.min(p, s.song.duration || p)); if ($('now').textContent !== x) $('now').textContent = x; } else $('fill').style.transform = 'scaleX(0)';
}
requestAnimationFrame(draw);
