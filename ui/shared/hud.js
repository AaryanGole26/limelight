// The song, its buttons and the quick switches, shared by the player, the floating player, the desktop and the screensaver.
import { button, transport, seekbar, mmss } from './icons-ui.js';
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export const LOOK_NAMES = { original: 'Original', halftone: 'Halftone', letters: 'Letters', mosaic: 'Mosaic', lamps: 'Lamps', stitches: 'Stitches', tv: 'Television', deck: 'Turntable', tape: 'Cassette', halo: 'Halo', pulse: 'Heartbeat', horizon: 'Horizon' }, MOVE_NAMES = { still: 'Still', drift: 'Drift', beat: 'Beat', rush: 'Rush' };
export const PLACES = [['desktop', 'desk', 'On the desktop'], ['saver', 'saver', 'As the screensaver'], ['top', 'top', 'Over apps']];
/** Buttons that choose where Limelight shows. Any mix is allowed. */
export function placeButtons(s) {
  const all = PLACES.map(([id, i, label]) => { const b = button(i, label, () => { const p = s.settings.places; limelight.send('change', { places: p.includes(id) ? p.filter((x) => x !== id) : [...p, id] }); }); b.dataset.p = id; return b; });
  return { all, sync: () => { for (const b of all) b.setAttribute('aria-pressed', s.settings.places.includes(b.dataset.p)); } };
}
export function hud(host, s, { looks = false, keep = () => {} } = {}) {
  const set = (p) => limelight.send('change', p), $ = {}; host.classList.add('hud');
  $.title = make('h1'); $.artist = make('p'); $.now = make('span', { className: 'num' }); $.len = make('span', { className: 'num' }); $.bar = make('div', { className: 'bar', tabIndex: 0 }, make('i')); $.bar.setAttribute('role', 'slider'); $.bar.setAttribute('aria-label', 'Position in the song');
  $.keys = make('div', { className: 'keys' }); $.quick = make('div', { className: 'tools' }); $.said = make('span', { className: 'said' }); $.said.setAttribute('role', 'status'); let quiet;
  const say = (t) => { $.said.textContent = t; $.said.classList.add('up'); clearTimeout(quiet); quiet = setTimeout(() => $.said.classList.remove('up'), 1400); }, next = (names, v) => { const k = Object.keys(names); return k[(k.indexOf(v) + 1) % k.length]; };
  const row = []; let tabs = [];
  if (looks) { tabs = Object.entries(LOOK_NAMES).map(([v, n]) => { const b = make('button', { className: 't', textContent: n, onclick: () => set({ coverLook: v }) }); b.setAttribute('role', 'radio'); b.dataset.v = v; return b; }); $.looks = make('div', { className: 'tools looks' }, ...tabs); }
  else row.push(button('palette', 'Change the cover look', () => { const v = next(LOOK_NAMES, s.settings.coverLook); set({ coverLook: v }); say(LOOK_NAMES[v]); }));
  row.push(button('wave', 'Change how the light moves', () => { const v = next(MOVE_NAMES, s.settings.glowMotion); set({ glowMotion: v, glowOn: true }); say(`Light: ${MOVE_NAMES[v]}`); }));
  const flip = (icon, label, key) => { const b = button(icon, label, () => set({ [key]: !s.settings[key] })); b.dataset.k = key; return b; }, flips = looks ? [flip('words', 'Lyrics', 'playerLyrics'), flip('light', 'Edge glow', 'glowOn'), flip('clock', 'Clock', 'playerClock')] : [flip('words', 'Lyrics', keep.words || 'lyricsOn'), flip('light', 'Edge glow', 'glowOn')];
  const where = placeButtons(s); row.push(...flips, make('hr'), ...where.all, make('hr'), button('tune', 'Open Limelight', () => limelight.send('panel')));
  $.quick.append(...row); host.append($.title, $.artist, make('div', { className: 'time' }, $.now, $.bar, $.len), $.keys, ...($.looks ? [$.looks] : []), $.quick, $.said);
  const setKeys = transport($.keys), held = seekbar($.bar, s);
  return {
    sync() { $.title.textContent = s.song.title || 'Nothing playing'; $.artist.textContent = s.song.artist || 'Play a song in Spotify, Apple Music or YouTube Music'; $.len.textContent = s.song.duration ? mmss(s.song.duration) : ''; setKeys(s); for (const b of tabs) b.setAttribute('aria-checked', b.dataset.v === s.settings.coverLook); for (const b of flips) b.setAttribute('aria-pressed', !!s.settings[b.dataset.k]); where.sync(); },
    tick() { const p = held() ?? Math.min(s.position(), s.song.duration || 0); $.bar.style.setProperty('--p', `${s.song.duration ? (p / s.song.duration) * 100 : 0}%`); const m = s.song.duration ? mmss(p) : ''; if ($.now.textContent !== m) $.now.textContent = m; },
  };
}
/** While the buttons are up, the lyrics shrink into the space above them. */
export function fitWords(words, box) { const top = words.offsetTop, room = innerHeight - box.offsetHeight - top - innerHeight * 0.015; words.style.setProperty('--fit', Math.max(0.35, Math.min(1, room / Math.max(1, words.offsetHeight))).toFixed(4)); }
