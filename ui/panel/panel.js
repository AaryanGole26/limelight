import { connect } from '../shared/live.js';
import { Glow } from '../shared/glow.js';
import { MotionArt } from '../shared/motion.js';
import { Art } from '../shared/art.js';
import { poster } from '../shared/poster.js';
import { LyricStage, STYLES, FONTS, CATEGORIES, ownColours } from '../shared/styles.js';
import { loadFonts, faceFor } from '../shared/faces.js';
import { LOOK_INFO, SCENES } from '../shared/knobs.js';
import { knobPanel } from '../shared/knob-ui.js';
import { clockFace } from '../shared/clock.js';
import { glass, glassLook, slides } from '../shared/glass.js';
import { rail } from '../shared/rail.js';
import { lightColours, swatches } from '../shared/wheel.js';
import { icon, button, swap, transport, seekbar, mmss } from '../shared/icons-ui.js';

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...kids) => { const { role, ...rest } = props, e = Object.assign(document.createElement(tag), rest); if (role) e.setAttribute('role', role); e.append(...kids.filter(Boolean)); return e; };
await loadFonts();

// Sample words for when nothing plays, and for the small previews.
const W = (t, a) => { let at = a; return t.split(' ').map((x) => { const d = 0.22 + x.length * 0.05, w = { text: x, start: at, end: at + d, glue: false }; at += d; return w; }); };
const SAMPLE = ['Turn the city down to a whisper', 'Leave one window burning gold', 'Every star is a slow dancer'].map((text, i) => { const words = W(text, 0.4 + i * 3.6); return { text, words, start: words[0].start, end: 0.4 + i * 3.6 + 3.3 }; });
const LOOP = 11.2, born = performance.now(), IDLE_ART = 'app://limelight/assets/demo-cover.png';
const MOVES = { rush: ['Rush', 'Races around the frame when a song starts, then settles.'], beat: ['Beat', 'Each beat runs up both sides from the bottom.'], spectrum: ['Spectrum', 'Bars all round the frame: low notes at the bottom, high notes at the top.'], chase: ['Chase', 'Three comets race round the frame, faster when the music is loud.'], neon: ['Neon', 'Thin glowing strands that weave in and out of each other.'], stage: ['Stage', 'Spotlights sweep down from the top, each following its own part of the sound.'], fire: ['Fire', 'Flames along the bottom that leap with the music.'], aurora: ['Aurora', 'Northern lights hanging from the top of the screen.'], sparkle: ['Sparkle', 'Small lights that twinkle round the edge.'], ribbon: ['Ribbon', 'One long, thin ribbon of light that travels round the frame, faster when the music is loud.'], runway: ['Runway', 'Dashes of light that march round the frame.'], breathe: ['Breathe', 'The whole frame slowly brightens and fades.'], still: ['Still', 'A steady light.'] };

const art = new Art($('art')), glow = new Glow($('glow')), stage = new LyricStage($('words'));
const small = poster($('art'), () => { set({ deskCover: 'open' }); side(); fold(); }), fold = () => small.show(view === 'cover' ? s.settings.deskCover : 'open', s.song.cover || IDLE_ART);
let view = 'lyrics', cat = 'all', dragging = false, haze = 1, dim = 0.4, cards = [], thumbs = null, moves = null;
const set = (p) => { Object.assign(s.settings, p); limelight.send('change', p); stage.options(s.lyricLook()); shine(); };
const shine = () => { glassLook(s.settings); s.colors().slice(0, 3).forEach((c, i) => document.documentElement.style.setProperty('--t' + (i + 1), c)); if (view === 'settings') demo.sync(); };
const s = await connect((k, v) => {
  if (k === 'beat') { stage.beat = Math.max(stage.beat, v); if (view === 'cover') art.beat(v); return; }
  if (k === 'song') song(); if (k === 'words') lines(); if (k === 'settings') { stage.options(s.lyricLook()); if (!dragging) { mark(); side(); } fold(); }
  if (['displays', 'cast', 'link', 'sound', 'wall', 'words', 'clock', 'song'].includes(k) && view === 'settings') side();
  status();
});
limelight.on('notice', (t) => { const b = $('toast'); b.textContent = t; b.classList.add('on'); clearTimeout(b.t); b.t = setTimeout(() => b.classList.remove('on'), 3200); });
const none = () => s.song.source === 'none';

/* ---------- small building blocks ---------- */
const row = (label, ctl, note, col) => { const t = make('span', {}, label); if (note) t.append(make('small', { textContent: note })); return make('div', { className: 'r' + (col ? ' col' : '') }, t, ctl); };
const toggle = (k, label, note) => { const i = make('input', { type: 'checkbox', checked: s.settings[k], onchange: () => { set({ [k]: i.checked }); side(); mark(); } }); i.setAttribute('aria-label', label); return row(label, make('span', { className: 'sw' }, i, make('i')), note); };
const slider = (k, label, min, max, step = 0.01) => { const i = make('input', { type: 'range', min, max, step }); i.value = s.settings[k]; const v = () => i.style.setProperty('--v', ((i.value - min) / (max - min)) * 100 + '%'); v(); i.setAttribute('aria-label', label); i.oninput = () => { dragging = true; v(); set({ [k]: +i.value }); }; i.onchange = () => { dragging = false; side(); }; return row(label, i); };
const choice = (k, label, opts, note) => { const g = make('div', { className: 'seg', role: 'radiogroup' }); g.setAttribute('aria-label', label); for (const [v, name] of opts) { const b = make('button', { textContent: name, role: 'radio', onclick: () => { set({ [k]: v }); side(); mark(); } }); b.setAttribute('aria-checked', s.settings[k] === v); g.append(b); } slides(g, k); return row(label, g, note, true); };
/** One wheel for a few colours. */
const colours = (items) => swatches(items, (k) => s.settings[k], (k, v) => { dragging = true; set({ [k]: v }); }, () => { dragging = false; });
const link = (text, fn, disabled) => make('button', { className: 'txt', textContent: text, onclick: fn, disabled: !!disabled });

/** All fonts, each written in itself. The clock can also follow the lyrics. */
function fontPick(key, label, extra) {
  const g = make('div', { className: 'faces', role: 'radiogroup' }); g.setAttribute('aria-label', label); const add = (id, name, css, cls = '') => { const b = make('button', { textContent: name, className: cls, role: 'radio', onclick: () => { set({ [key]: id }); side(); } }); if (css) b.style.fontFamily = css; b.setAttribute('aria-checked', s.settings[key] === id); g.append(b); };
  if (extra) add(...extra); for (const [id, f] of Object.entries(FONTS)) add(id, f.name, f.css, f.skin || ''); return g;
}
const GLASSY = new Set(['chat', 'alerts', 'payments', 'route', 'terminal', 'glass', 'marquee', 'pocket']), knobs = knobPanel(s, (p) => { dragging = true; set(p); dragging = false; }, { title: false });
/** A small picture of the screensaver, with the clock as it will look and a piece of glass to try the sliders on. */
const demo = (() => { const pic = make('div', { className: 'pic' }), clock = make('div', { className: 'faceclock' }), pill = make('div', { className: 'pill', textContent: 'Liquid glass' }), el = make('div', { className: 'demo' }, pic, clock, pill), face = clockFace(clock, { high: () => 420, room: false }); glass(pill); return { el, sync() { pic.style.backgroundImage = `url("${s.song.cover || IDLE_ART}")`; face.sync(s.settings, true, s.colors()); } }; })();

/* ---------- the panel on the right, and the settings sheet ---------- */
const panels = {
  lyrics() {
    const o = s.settings, own = ownColours(o.font);
    const out = make('output', { textContent: o.syncOffset ? `${Math.abs(o.syncOffset).toFixed(1)} s ${o.syncOffset > 0 ? 'early' : 'late'}` : 'On time' }), nudge = (d) => () => { set({ syncOffset: Math.round((s.settings.syncOffset + d) * 10) / 10 }); side(); };
    return [slider('size', `Size, ${Math.round(o.size * 100)}%`, 0.5, 2), row('Font', fontPick('font', 'Font'), '', true), !FONTS[o.font]?.caps && toggle('caps', 'All capitals'), choice('position', 'Position', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']]),
      row('Timing', make('div', { className: 'nudge' }, make('button', { textContent: 'Later', onclick: nudge(-0.1) }), out, make('button', { textContent: 'Earlier', onclick: nudge(0.1) })), '', true), toggle('keepOffset', 'Keep timing', 'Use it for every song'),
      own && toggle('ownInk', 'Original colours', 'The ones this font was made for'), !(own && o.ownInk) && toggle('autoColor', 'Match the cover', 'Colours follow the album'), !(own && o.ownInk) && !o.autoColor && colours([['textColor', 'Words'], ['accentColor', 'Highlight'], ['secondColor', 'Waiting']]),
      s.settings.style === 'route' && toggle('maps', 'Real maps', 'When a place is sung'), toggle('icons', 'Icons beside words'), o.icons && choice('iconLook', 'Icon look', [['simple', 'One colour'], ['emoji', 'Emoji']]), slider('shade', 'Shadow', 0, 1), ...(GLASSY.has(o.style) ? [slider('glassBend', 'Glass: bending', 0, 1), slider('glassBlur', 'Glass: frost', 0, 1), slider('glassTint', 'Glass: tint', 0, 1)] : []), link('Reset size, font and colours', () => { set({ size: 1, font: 'bricolage', caps: false, autoColor: true, ownInk: true, textColor: '#ffffff', accentColor: '#d8ff5e', secondColor: '#b9b4c6', shade: 0.55 }); side(); })];
  },
  cover() { knobs.sync(true); return [knobs.any && knobs.el, toggle('artOn', 'Show on the desktop', 'Behind your icons, while a song is open'), choice('deskCover', 'Size on the desktop', [['open', 'Whole screen'], ['poster', 'Small']], 'Click the small cover to open it. The buttons above the taskbar shrink it again.'), slider('artMove', 'Movement', 0, 1), slider('artDim', 'Dim', 0, 0.8), link('Clock and glass', () => { go('settings'); $('sheet').querySelector('.demo')?.scrollIntoView({ block: 'center' }); }), link('Open the full-screen player', () => limelight.send('player', true)), make('p', { className: 'note', textContent: s.wall.ok ? 'Sharper covers come from Apple’s public music search, and are used only when they match what your player shows.' : `The desktop cover isn’t working: ${s.wall.note} It will try again in a minute.` })]; },
  light() {
    const o = s.settings, mode = o.glowColor; return [toggle('glowOn', 'Show the light'), lightColours(s, (p) => { dragging = true; set(p); }, () => { dragging = false; if (s.settings.glowColor !== mode) side(); mark(); }).el, o.glowColor === 'two' && slider('glowShare', `First colour, ${Math.round(o.glowShare * 100)}%`, 0.1, 0.9),
      slider('thickness', 'Thickness', 0, 1), slider('spread', 'Reach', 0, 1), slider('brightness', 'Brightness', 0.1, 1), o.glowMotion === 'beat' && s.windows && make('p', { className: 'note', textContent: s.sound.ok ? 'Listening to this PC’s sound output for the beat. Nothing is recorded.' : s.clock.playing ? `Can’t hear this PC’s sound yet: ${s.sound.note}` : 'The beat starts when a song plays.' })];
  },
  settings() {
    const o = s.settings, part = (title, ...k) => make('section', {}, make('h2', { textContent: title }), ...k), note = (t) => make('p', { className: 'note', textContent: t });
    const check = (ok, title, text) => make('div', { className: ok === true ? 'ok' : ok === null ? 'mid2' : '' }, make('i'), make('b', { textContent: title }), make('span', { textContent: text }));
    const others = s.displays.filter((d) => !d.main || s.displays.length > 1 && s.cast === d.id);
    const at = (id) => o.places.includes(id), nest = (...k) => make('div', { className: 'nest' }, ...k), spot = (id, name, about) => { const i = make('input', { type: 'checkbox', checked: at(id), onchange: () => { const p = s.settings.places; set({ places: i.checked ? [...p, id] : p.filter((x) => x !== id) }); side(); } }); i.setAttribute('aria-label', name); return row(name, make('span', { className: 'sw' }, i, make('i')), about); };
    const player = (id, name, about) => { const i = make('input', { type: 'checkbox', checked: o.players.includes(id), onchange: () => set({ players: i.checked ? [...new Set([...s.settings.players, id])] : s.settings.players.filter((x) => x !== id) }) }); i.setAttribute('aria-label', name); return row(name, make('span', { className: 'sw' }, i, make('i')), about); };
    const rows = s.displays.map((d) => { const i = make('input', { type: 'checkbox', checked: !o.displaysOff.includes(d.id), onchange: () => { const off = new Set(s.settings.displaysOff); i.checked ? off.delete(d.id) : off.add(d.id); set({ displaysOff: [...off] }); } }); i.setAttribute('aria-label', d.name); return row(d.name, make('span', { className: 'sw' }, i, make('i')), `${d.w} × ${d.h}${d.main ? ', main display' : ''}`); });
    return [
      part('Where it shows', note('Pick any mix.'),
        spot('desktop', 'Desktop', 'Behind your apps. The cover sits behind your icons'), at('desktop') && nest(toggle('deskButtons', 'Buttons on the desktop', 'The song and quick switches, above the taskbar')),
        spot('saver', 'Screensaver', 'When you are away. Any movement closes it'), at('saver') && nest(choice('saverWait', 'Start after', [[0.5, '30 s'], [1, '1 min'], [3, '3 min'], [5, '5 min'], [10, '10 min']]), toggle('saverButtons', 'Buttons when the mouse moves', 'Then a click or a key closes it instead'), toggle('saverOwn', 'Replace the Windows screensaver', 'Its auto-lock waits too'), toggle('saverAny', 'Show it without music too', 'A clock, for up to 30 minutes'), link('Start it now', () => limelight.send('saver'), !s.clock.playing && !o.saverAny)),
        spot('top', 'Over apps', 'Lyrics and light in front of everything'), at('top') && nest(toggle('floatOn', 'Floating player', 'The moving cover in a small window. Drag it anywhere')), choice('sideDock', 'Side controls', [['left', 'Left'], ['right', 'Right'], ['off', 'Off']], 'Play, volume, Bluetooth and keep awake: on the desktop, in the player and on the screensaver with buttons')),
      part('Clock and glass', demo.el, toggle('clock', 'Clock on the screensaver'), choice('clockLook', 'Look', [['glass', 'Glass'], ['plain', 'Plain'], ['outline', 'Outline'], ['colour', 'Colour']]), row('Clock font', fontPick('clockFont', 'Clock font', ['same', 'Same as the lyrics']), '', true), slider('clockSize', 'Clock size', 0.5, 1.8), slider('clockWeight', 'Thickness', 200, 900, 10),
        choice('clockPlace', 'Place', [['top', 'Centre'], ['left', 'Left corner'], ['right', 'Right corner']]), choice('clockHours', 'Hours', [['auto', 'Like Windows'], ['12', '12'], ['24', '24']]), toggle('clockDate', 'Show the date'), slider('glassBend', 'Glass: bending', 0, 1), slider('glassBlur', 'Glass: frost', 0, 1), slider('glassTint', 'Glass: tint', 0, 1), note('Cards, buttons and the clock share this glass. Over the desktop it takes the colours of the cover, because Windows doesn’t let an app bend what lies behind its window.')),
      part('What it shows', toggle('lyricsOn', 'Lyrics'), toggle('artOn', 'Moving cover'), toggle('glowOn', 'Edge light')), part('Displays', ...rows), part('Project to another screen', ...(others.length ? others.map((d) => { const b = make('button', { className: 'btn' + (s.cast === d.id ? ' on' : ''), textContent: s.cast === d.id ? 'Stop' : 'Project', onclick: () => limelight.send('cast', s.cast === d.id ? '' : d.id) }); b.setAttribute('aria-label', `${b.textContent}: ${d.name}`); return row(d.name, b, s.cast === d.id ? 'Showing the player' : `${d.w} × ${d.h}`); }) : [note('No second screen yet. Plug in an HDMI cable, or find a wireless one.')]),
        make('div', { className: 'pair' }, link('Find a wireless screen', () => limelight.send('cast-find')), link('Extend to a plugged-in screen', () => limelight.send('cast-mode', 'extend'))), toggle('castAuto', 'Project as soon as a screen connects', 'Sends the full-screen player there')), part('Players', player('spotify', 'Spotify', 'The desktop app'), player('apple', 'Apple Music', 'The Microsoft Store app'), player('youtube', 'YouTube Music', 'As an installed app'), player('browser', 'Browser tabs', 'YouTube Music, Spotify and more'), toggle('videos', 'YouTube videos', 'Titles are then looked up as songs')),
      part('This PC', toggle('openAtLogin', 'Start with Windows', 'Opens quietly in the tray'), toggle('keepAwake', 'Keep the screen on', 'Only while music plays'), choice('fps', 'Smoothness', [[60, '60 fps'], [30, '30 fps, lighter']])),
      part('Is it working?', make('div', { className: 'checks' }, check(s.link.ok && (none() ? null : true), s.song.app || 'Player', s.link.ok ? (none() ? (s.link.skipped ? `Skipped: ${s.link.skipped}.` : 'Waiting for a song.') : `${s.song.title}, ${s.song.artist}`) : s.link.note), check({ ok: true, searching: null, idle: null, ad: null, instrumental: true, unsynced: null }[s.words.status] ?? false, 'Lyrics', { ok: s.words.wordLevel ? 'Found, timed word by word.' : 'Found, timed line by line.', searching: 'Searching LRCLIB.', idle: 'Nothing to look up yet.', ad: 'An advert is playing.', instrumental: 'Listed as instrumental.', unsynced: 'Found, but without timing.', none: 'LRCLIB doesn’t list this recording.', offline: 'Can’t reach LRCLIB.' }[s.words.status] || ''), check(none() || s.song.source === 'demo' ? null : /×/.test(s.song.coverInfo || '') ? true : s.song.coverInfo ? false : null, 'Cover', none() || s.song.source === 'demo' ? 'Waiting for a song.' : ({ none: 'No large version found, so the small one is shown.', offline: 'Couldn’t reach the cover search.' }[s.song.coverInfo] || (s.song.coverInfo ? `Large, ${s.song.coverInfo}.` : 'Looking for a large version.'))), check(s.sound.ok || (s.sound.note === 'Not started' || !s.clock.playing ? null : false), 'Beat', s.sound.ok ? 'Hearing this PC’s sound.' : s.sound.note), check(s.wall.ok, 'Desktop cover', s.wall.ok ? 'Ready.' : s.wall.note)), link('Show the log file', () => limelight.send('open-log'))),
      part('About', note(`Ctrl + Alt + L hides or shows everything. Closing this window leaves Limelight in the tray. Song details go to lrclib.net for lyrics and to Apple’s and Deezer’s music search for covers. Maps come from OpenFreeMap, which sees the area shown. Nothing else leaves this PC. Version ${s.version}, by Snib.bits.`)),
    ];
  },
};
function side() { shine(); const host = view === 'settings' ? $('sheet') : $('adjust'), y = host.scrollTop, named = (e) => (e.getAttribute('aria-label') || e.textContent).replace(/,? \d+%$/, ''), a = host.contains(document.activeElement) ? named(document.activeElement) : null; const kids = panels[view]().filter(Boolean); host.replaceChildren(...(view === 'settings' ? [make('div', { className: 'cols' }, ...kids)] : kids)); host.scrollTop = y; if (a) [...host.querySelectorAll('button,input,select')].find((e) => named(e) === a)?.focus({ preventScroll: true }); }

/* ---------- the strip of previews ---------- */
const GROUND = ['#2b1d5c,#c2487a', '#0f3d5e,#e08a4c', '#123f36,#c9c65a', '#4a1230,#f0916a', '#1a2350,#7aa7ff', '#3a2408,#f2b84b', '#241a3d,#b58be8', '#5a1420,#ff8a6b', '#0e3a44,#7fe0c2', '#2a2d3a,#d8b56a'];
const PEAK = { branch: 8.7, poster: 5.6, wall: 9.3, terminal: 9.2, chat: 9.3, alerts: 9.3, payments: 9.3, route: 9.2, web: 5.9 };
function styleCard(id, st, i) {
  const host = make('span', { className: 'mini' }), v = make('span', { className: 'v' }, host); v.style.background = `linear-gradient(120deg,${GROUND[i % GROUND.length]})`; const c = make('button', { className: 'card', role: 'radio', onclick: () => { set({ style: id }); mark(true); } }, v, st.name); c.setAttribute('aria-label', st.name); c.dataset.id = id;
  const mini = new LyricStage(host); mini.setLines(SAMPLE); const look = () => ({ style: id, font: s.settings.font, own: s.settings.ownInk, size: id === 'marquee' ? 1 : id === 'glass' ? 1.2 : ['alerts', 'payments', 'route', 'chat', 'terminal'].includes(id) ? 1.45 : 1.62, position: 'middle', icons: s.settings.icons, iconLook: s.settings.iconLook, shade: 0.25, text: '#ffffff', accent: '#ffe08a', title: 'Limelight', cover: IDLE_ART });
  const rest = PEAK[id] || 5.4; const still = () => { mini.options(look()); for (let t = rest - 1.2; t <= rest; t += 0.05) mini.render(t, 0.05); }; let t = rest, on = false, last = 0;
  const loop = (n) => { if (!on) return; const dt = Math.min(0.05, (n - last) / 1000); last = n; t += dt; if (t > LOOP) t = 0.2; mini.render(t, dt); requestAnimationFrame(loop); };
  c.onpointerenter = () => { on = true; last = performance.now(); requestAnimationFrame(loop); }; c.onpointerleave = () => { on = false; t = rest; still(); };
  return { id, el: c, cat: st.cat, still, name: st.name, about: st.about };
}
function strip() {
  const host = $('strip'); host.setAttribute('aria-label', { lyrics: 'Lyric style', cover: 'Cover look', light: 'Light movement' }[view] || ''); $('cats').replaceChildren(); $('acts').replaceChildren(button('left', 'Previous', () => step(-1)), button('right', 'Next', () => step(1)));
  if (view === 'lyrics') {
    cards.length || (cards = Object.entries(STYLES).map(([id, st], i) => styleCard(id, st, i))); const shown = cards.filter((c) => cat === 'all' || (cat === 'pins' ? s.settings.pins.includes(c.id) : c.cat === cat)); host.replaceChildren(...shown.map((c) => c.el));
    requestAnimationFrame(() => shown.forEach((c, i) => setTimeout(c.still, i * 12)));
    const pin = button('pin', 'Pin to the tray menu', () => { const p = new Set(s.settings.pins); p.has(s.settings.style) ? p.delete(s.settings.style) : p.add(s.settings.style); set({ pins: [...p] }); mark(); }); pin.id = 'pin'; $('acts').append(pin);
    for (const [id, name] of [['all', 'All'], ...Object.entries(CATEGORIES), ['pins', 'Pinned']]) { const b = make('button', { textContent: name, role: 'radio', onclick: () => { cat = id; strip(); mark(true); } }); b.setAttribute('aria-checked', cat === id); $('cats').append(b); } slides($('cats'), 'cats');
  } else if (view === 'cover') {
    thumbs ||= { gl: new MotionArt($('lookgl')), list: Object.entries(LOOK_INFO).map(([id, [name, about]]) => { const c = make('canvas', { width: 312, height: 192 }), e = make('button', { className: 'card', role: 'radio', onclick: () => { set({ coverLook: id }); mark(true); side(); } }, make('span', { className: 'v' }, c), name); e.dataset.id = id; if (SCENES.includes(id)) { const im = new Image(); im.onload = () => c.getContext('2d').drawImage(im, 0, 0, 312, 192); im.src = `app://limelight/assets/looks/${id}.jpg`; } return { id, name, about, el: e, x: c.getContext('2d') }; }) }; thumbs.flat ??= thumbs.list.filter((c) => !SCENES.includes(c.id)); thumbs.gl.set(s.song.cover || IDLE_ART); host.replaceChildren(...thumbs.list.map((c) => c.el));
  } else if (view === 'light') {
    moves ||= Object.entries(MOVES).map(([id, [name, about]]) => { const c = make('canvas'), e = make('button', { className: 'card', role: 'radio', onclick: () => { set({ glowMotion: id }); s.startedAt = performance.now(); mark(true); side(); } }, make('span', { className: 'v' }, c), name); e.dataset.id = id; c.width = 312; c.height = 192; return { id, name, about, el: e, x: c.getContext('2d') }; }); host.replaceChildren(...moves.map((c) => c.el)); moves.glow ??= new Glow(make('canvas'), 1, [312, 192]);   // one drawing surface for all the cards: browsers only allow a few
  }
}
const current = () => ({ lyrics: [cards, s.settings.style], cover: [thumbs?.list || [], s.settings.coverLook], light: [moves || [], s.settings.glowMotion] }[view] || [[], '']);
function step(d) { const [, id] = current(), els = [...$('strip').children]; if (!els.length) return; const i = els.findIndex((e) => e.dataset.id === id); els[(i + d + els.length) % els.length].click(); }
function mark(move) {
  const [list, id] = current(), it = list.find((c) => c.id === id); for (const c of list) c.el.setAttribute('aria-checked', c.id === id); if (it) { $('name').textContent = it.name; $('about').textContent = it.about; if (move && it.el.isConnected) it.el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }
  const pin = $('pin'); if (pin) { const on = s.settings.pins.includes(id); pin.setAttribute('aria-pressed', on); pin.title = on ? 'Unpin from the tray menu' : 'Pin to the tray menu'; pin.setAttribute('aria-label', pin.title); }
  for (const b of $('on').children) if (b.dataset.k) b.setAttribute('aria-pressed', s.settings[b.dataset.k]);
}
function go(v) { view = v; document.body.dataset.view = v; for (const b of $('nav').children) if (b.dataset.v) b.setAttribute('aria-selected', b.dataset.v === v); if (v !== 'settings') strip(); side(); mark(true); fold(); }

/* ---------- the song ---------- */
function lines() { stage.setLines(s.words.lines.length ? s.words.lines : none() ? SAMPLE : []); }
function song() { fold(); $('title').style.fontFamily = faceFor('bricolage', s.song.title || '').css; $('title').textContent = none() ? 'Nothing playing' : s.song.title || 'Untitled'; $('artist').textContent = none() ? 'Spotify, Apple Music or YouTube Music' : [s.song.artist, s.song.app].filter(Boolean).join(' · '); const im = $('cover'); s.song.cover ? (im.src = s.song.cover) : im.removeAttribute('src'); $('len').textContent = s.song.duration ? mmss(s.song.duration) : ''; art.set(s.song.cover || IDLE_ART); thumbs?.gl.set(s.song.cover || IDLE_ART); stage.options(s.lyricLook()); lines(); }
function status() {
  const box = $('status'), [, span, btn] = box.children, w = s.words, say = (c, x, label, fn) => { box.className = 'status ' + c; span.textContent = x; btn.textContent = label || ''; btn.hidden = !label; btn.onclick = fn; }, demo = (on) => () => limelight.send('demo', on), again = () => limelight.send('again');
  if (s.song.source === 'demo') say('good', 'Playing the demo. Your music is ignored until you stop it.', 'Stop', demo(false)); else if (!s.link.ok) say('bad', `Can’t see your music. ${s.link.note}`, 'Try the demo', demo(true)); else if (none()) say('', 'Play something in Spotify, Apple Music or YouTube Music.', 'Try the demo', demo(true));
  else ({ searching: () => say('wait', 'Looking for lyrics'), ok: () => say('good', w.wordLevel ? 'Lyrics timed word by word' : 'Lyrics timed line by line'), none: () => say('bad', 'No lyrics for this recording', 'Look again', again), unsynced: () => say('wait', 'Lyrics found, but without timing'), instrumental: () => say('good', 'Instrumental'), offline: () => say('bad', 'Can’t reach LRCLIB. Trying again soon.', 'Try now', again), ad: () => say('wait', 'Advert playing') }[w.status] || (() => say('', 'Ready')))(); setKeys(s);
}

/* ---------- start ---------- */
for (const [v, name] of [['lyrics', 'Lyrics'], ['cover', 'Cover'], ['light', 'Light'], ['settings', 'Settings']]) { const b = make('button', { textContent: name, role: 'tab', onclick: () => go(v) }); b.dataset.v = v; $('nav').append(b); }
const setKeys = transport($('keys')), held = seekbar($('bar'), s); $('thumb').onclick = () => limelight.send('player', true);
for (const [k, i, label] of [['lyricsOn', 'words', 'Lyrics on your screen'], ['artOn', 'cover', 'Moving cover on your desktop'], ['glowOn', 'light', 'Light on your screen']]) { const b = button(i, label, () => { set({ [k]: !s.settings[k] }); mark(); side(); }); b.dataset.k = k; $('on').append(b); } $('on').append(button('full', 'Full-screen player', () => limelight.send('player', true)));
const bar = rail($('strip'), { label: 'Scroll through the styles', names: () => { const by = new Map(current()[0].map((c) => [c.id, c.name])); return [...$('strip').children].map((e) => by.get(e.dataset.id) || ''); } }); $('rail').append(bar.el);
$('strip').addEventListener('wheel', (e) => { if (!e.deltaX) { $('strip').scrollBy({ left: e.deltaY * 1.6, behavior: 'auto' }); e.preventDefault(); } }, { passive: false });
addEventListener('keydown', (e) => { if (/INPUT|SELECT/.test(e.target.tagName) || e.target.id === 'bar' || view === 'settings') return; if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
addEventListener('pointermove', (e) => { const r = $('words').getBoundingClientRect(); stage.pointer = { x: e.clientX - r.x, y: e.clientY - r.y }; });
document.addEventListener('click', (e) => { if (view !== 'cover' || !e.target.matches('#art,.scene3d,.scrim,#words')) return; const x = (e.clientX / innerWidth) * 2 - 1, y = 1 - (e.clientY / innerHeight) * 2; if (s.settings.deskCover === 'open' && !art.tap(x, y)) { set({ deskCover: 'poster' }); side(); fold(); } });   // the same click as in the player
for (const [id, cls] of [['adjust', 'dim'], ['sheet', 'dim'], ['nav', 'tinted'], ['acts', 'tinted'], ['on', 'tinted'], ['keys', 'tinted'], ['toast', 'dim']]) glass($(id), cls); for (const id of ['adjust', 'sheet']) $(id).classList.add('still'); slides($('nav'), 'nav');
song(); go('lyrics'); status(); let last = performance.now(), round = 0;
(function draw(now) {
  requestAnimationFrame(draw); if (document.hidden) { last = now; return; } if (now - last < 14) return; const dt = Math.min(0.1, (now - last) / 1000) || 0.016; last = now; const idle = none(), o = s.settings, loop = ((now - born) / 1000) % LOOP;
  const wantHaze = { lyrics: 0.82, cover: 0, light: 1, settings: 1 }[view], wantDim = { lyrics: 0.62, cover: 1 - o.artDim, light: 0.16, settings: 0.5 }[view], e = 1 - Math.exp(-dt * 5); haze += (wantHaze - haze) * e; dim += (wantDim - dim) * e;
  art.render(dt, { ...s.artState(), playing: idle || s.clock.playing, look: view === 'cover' ? o.coverLook : 'original', haze, dim });
  const g = s.glowState(); if (idle) { g.level = 0.5; g.beats = [0, 1, 2].map((k) => ({ age: (((now - born) / 1000) % 0.5) + k * 0.5, strength: 0.6 })); g.since = loop; } glow.render(dt, { ...g, on: o.glowOn && view !== 'settings', motion: o.glowMotion, rest: !idle && !s.clock.playing });
  if (view === 'lyrics') stage.render(idle ? loop : s.position() + o.syncOffset, dt);
  if (view === 'cover' && thumbs) {   // only the flat looks that can be seen are drawn; the scenes have still pictures
    const from = $('strip').scrollLeft - 160, to = from + innerWidth + 320, seen = thumbs.flat.filter((c) => c.el.offsetLeft > from && c.el.offsetLeft < to); if (seen.length) { const c = seen[round++ % seen.length]; thumbs.gl.render(dt * 1, { ...s.artState(), playing: true, look: c.id, dim: 1 }); if (thumbs.gl.name === c.id) c.x.drawImage($('lookgl'), 0, 0, 312, 192); }
  }
  if (view === 'light' && moves) for (let q = 0; q < 5; q++) { const m = moves[round++ % moves.length]; moves.glow.render(q ? 0 : dt, { on: true, card: true, bands: s.bands.map((_, i) => 0.3 + 0.45 * Math.abs(Math.sin(now / 420 + i * 0.7)) * Math.exp(-i / 26)), colors: s.glowColors(), two: g.two, share: g.share, motion: m.id, thickness: 0.75, spread: 0.45, brightness: 1, level: 0.5, since: ((now - born) / 1000) % 5, beats: [0, 1, 2].map((k) => ({ age: (((now - born) / 1000) % 0.55) + k * 0.55, strength: 0.7 })) }); m.x.clearRect(0, 0, 312, 192); m.x.drawImage(moves.glow.canvas, 0, 0); }
  const d = s.song.duration, p = held() ?? Math.min(s.position(), d || 0); $('bar').style.setProperty('--p', `${!idle && d ? (p / d) * 100 : 0}%`); const m = !idle && d ? mmss(p) : ''; if ($('now').textContent !== m) $('now').textContent = m;
})(last);
