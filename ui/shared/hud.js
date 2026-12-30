// The song, its buttons and the quick switches, shared by the player, the floating player, the desktop and the screensaver.
import { button, transport, seekbar, mmss } from './icons-ui.js';
import { lightColours } from './wheel.js';
import { glass, slides } from './glass.js';
import { faceFor } from './faces.js';
import { LOOK_INFO, KNOBS } from './knobs.js';
import { knobPanel } from './knob-ui.js';
import { rail } from './rail.js';
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export const LOOK_NAMES = Object.fromEntries(Object.entries(LOOK_INFO).map(([id, [name]]) => [id, name])), MOVE_NAMES = { rush: 'Rush', beat: 'Beat', spectrum: 'Spectrum', chase: 'Chase', neon: 'Neon', stage: 'Stage', fire: 'Fire', aurora: 'Aurora', sparkle: 'Sparkle', runway: 'Runway', ribbon: 'Ribbon', breathe: 'Breathe', still: 'Still' };
export const STYLE_NAMES = { sweep: 'Sweep', stack: 'Stack', punch: 'Punch', focus: 'Focus', chat: 'Chat', terminal: 'Terminal', reel: 'Split-flap', wall: 'Wall', stars: 'Stars', dust: 'Dust', cascade: 'Cascade', lens: 'Fisheye', branch: 'Branch', web: 'Web', poster: 'Poster', glide: 'Glide', scroll: 'Scroll', vinyl: 'Vinyl', rose: 'Rose', alerts: 'Alerts', payments: 'Payments', route: 'Route', drift: 'Drift', headline: 'Headline', drum: 'Drum', tumble: 'Tumble', splice: 'Splice', echo: 'Echo', toybox: 'Toybox', glass: 'Glass', flyby: 'Flyby', smear: 'Smear', spread: 'Spread', karaoke: 'Karaoke', blocks: 'Spotlight', marquee: 'Marquee', playbill: 'Playbill', page: 'Open page', cutout: 'Cut-out', scratch: 'Scratch', show: 'Picture show', pocket: 'Pocket' };
export const PLACES = [['desktop', 'desk', 'On the desktop'], ['saver', 'saver', 'As the screensaver'], ['top', 'top', 'Over apps']];
/** Buttons that choose where Limelight shows. Any mix is allowed. */
export function placeButtons(s, say = () => {}, dock = false) {
  const told = { desktop: ['Showing on the desktop', 'Off the desktop'], saver: ['Screensaver on', 'Screensaver off'], top: ['Showing over apps', 'Not over apps'] }; let sure = 0;
  const all = PLACES.map(([id, i, label]) => { const b = button(i, label, () => { const p = s.settings.places, off = p.includes(id); if (dock && id === 'desktop' && off && Date.now() - sure > 2500) { sure = Date.now(); say('Press again to hide this from the desktop', 2400); return; } say(told[id][off ? 1 : 0]); limelight.send('change', { places: p.includes(id) ? p.filter((x) => x !== id) : [...p, id] }); }); b.dataset.p = id; return b; });
  return { all, sync: () => { for (const b of all) b.setAttribute('aria-pressed', s.settings.places.includes(b.dataset.p)); } };
}
export function hud(host, s, { looks = false, keep = () => {}, dock = false, cover = dock || looks || !!keep.words } = {}) {
  const set = (p) => limelight.send('change', p), $ = {}; host.classList.add('hud');
  $.title = make('h1'); $.artist = make('p'); $.now = make('span', { className: 'num' }); $.len = make('span', { className: 'num' }); $.bar = make('div', { className: 'bar', tabIndex: 0 }, make('i')); $.bar.setAttribute('role', 'slider'); $.bar.setAttribute('aria-label', 'Position in the song');
  $.keys = make('div', { className: 'keys' }); $.quick = make('div', { className: 'tools' }); $.said = make('span', { className: 'said' }); $.said.setAttribute('role', 'status'); let quiet;
  const say = (t, ms = 1400) => { $.said.textContent = t; $.said.classList.add('up'); clearTimeout(quiet); quiet = setTimeout(() => $.said.classList.remove('up'), ms); }, next = (names, v) => { const k = Object.keys(names); return k[(k.indexOf(v) + 1) % k.length]; };
  const row = []; let tabs = [];
  if (looks) { tabs = Object.entries(LOOK_NAMES).map(([v, n]) => { const b = make('button', { className: 't', textContent: n, onclick: () => set({ coverLook: v }) }); b.setAttribute('role', 'radio'); b.dataset.v = v; return b; }); $.looks = make('div', { className: 'tools looks' }, ...tabs); $.looks.addEventListener('wheel', (e) => { if (!e.deltaX) { $.looks.scrollBy({ left: e.deltaY }); e.preventDefault(); } }, { passive: false }); }
  else row.push(button('palette', 'Change the cover look', () => { const v = next(LOOK_NAMES, s.settings.coverLook); set({ coverLook: v }); say(LOOK_NAMES[v]); }));
  const wordsKey = looks ? 'playerLyrics' : keep.words || 'lyricsOn';
  const restyle = (by) => { const all = Object.keys(STYLE_NAMES), v = all[(all.indexOf(s.settings.style) + by + all.length) % all.length]; set({ style: v, [wordsKey]: true }); say(`Lyrics: ${STYLE_NAMES[v]}, ${all.indexOf(v) + 1} of ${all.length}`); }, type = button('type', 'Change the lyric style', () => restyle(1));
  type.addEventListener('contextmenu', (e) => { e.preventDefault(); restyle(-1); }); row.push(type);   // right-click goes back
  row.push(button('wave', 'Change how the light moves', () => { const v = next(MOVE_NAMES, s.settings.glowMotion); set({ glowMotion: v, glowOn: true }); say(`Light: ${MOVE_NAMES[v]}`); }));
  // The colour wheels take the place of the song and its buttons while they are open.
  let shut = () => {}; const mix = lightColours(s, (p) => { Object.assign(s.settings, p); set(p); }); $.mix = make('div', { className: 'mixer' }, mix.el); const paint = button('drop', 'Light colours', () => { const on = host.classList.toggle('mixing'); shut(); paint.setAttribute('aria-pressed', on); $.mix.inert = !on; if (on) mix.sync(); }); paint.setAttribute('aria-pressed', false); $.mix.inert = true; row.push(paint);
  // The sliders of the cover look, in the same place.
  let tuning = null; if (looks) {
    const k = knobPanel(s, (p) => { Object.assign(s.settings, p); set(p); }), b = button('sliders', 'Adjust the cover look', () => { const on = host.classList.toggle('tuning'); host.classList.remove('mixing'); paint.setAttribute('aria-pressed', false); $.mix.inert = true; b.setAttribute('aria-pressed', on); $.tune.inert = !on; if (on) k.sync(true); });
    $.tune = make('div', { className: 'mixer tuner' }, k.el); $.tune.inert = true; b.setAttribute('aria-pressed', false); row.unshift(b); shut = () => { host.classList.remove('tuning'); b.setAttribute('aria-pressed', false); $.tune.inert = true; }; tuning = () => { b.disabled = !KNOBS[s.settings.coverLook]; if (b.disabled) shut(); else if (!$.tune.inert) k.sync(); };
  }
  const flip = (icon, label, key) => { const b = button(icon, label, () => { say(`${label} ${s.settings[key] ? 'off' : 'on'}`); set({ [key]: !s.settings[key] }); }); b.dataset.k = key; return b; }, flips = looks ? [flip('words', 'Lyrics', 'playerLyrics'), flip('light', 'Edge glow', 'glowOn'), flip('clock', 'Clock', 'playerClock')] : [flip('words', 'Lyrics', keep.words || 'lyricsOn'), flip('light', 'Edge glow', 'glowOn')];
  // The cover: the whole picture, the small poster, or (in the players) hidden, which leaves the words and the light.
  const size = dock ? 'deskCover' : 'playerCover', SIZES = dock ? { open: 'Whole cover', poster: 'Small cover' } : { open: 'Whole cover', poster: 'Small cover', off: 'Cover hidden' };
  if (cover) row.push(button('poster', 'Change the cover size', () => { const v = next(SIZES, s.settings[size]); set({ [size]: v }); say(SIZES[v]); }));
  const where = placeButtons(s, say, dock); row.push(...flips, make('hr'), ...where.all, make('hr'), button('tune', 'Open Limelight', () => limelight.send('panel')));
  $.quick.append(...row); glass($.quick, 'tinted'); glass($.mix, 'dim'); glass($.said, 'dim'); if ($.tune) glass($.tune, 'dim').classList.add('still'); if ($.looks) slides($.looks, 'looks'); host.append($.title, $.artist, make('div', { className: 'time' }, $.now, $.bar, $.len), $.keys, ...($.looks ? [$.looks, ($.rail = rail($.looks, { label: 'Scroll through the cover looks', names: () => tabs.map((b) => b.textContent) })).el] : []), $.quick, $.mix, ...($.tune ? [$.tune] : []), $.said);
  limelight.on('notice', (t) => say(t, 2600)); $.keys.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) say({ Pause: 'Paused', Play: 'Playing' }[b.was || b.title] || b.title); }); $.keys.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (b) b.was = b.title; });
  const setKeys = transport($.keys); for (const b of $.keys.querySelectorAll('.round')) { b.classList.add('press'); glass(b, 'tinted'); } const held = seekbar($.bar, s);
  return {
    sync() { const f = faceFor(s.settings.font, s.song.title || ''); $.title.style.fontFamily = f.css; $.title.className = f.skin ? 'sk-' + f.skin : ''; $.title.textContent = s.song.title || 'Nothing playing'; $.artist.textContent = s.song.artist || 'Play a song in Spotify, Apple Music or YouTube Music'; $.len.textContent = s.song.duration ? mmss(s.song.duration) : ''; setKeys(s); for (const b of tabs) { const on = b.dataset.v === s.settings.coverLook; if (on && b.getAttribute('aria-checked') !== 'true') b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); b.setAttribute('aria-checked', on); } for (const b of flips) b.setAttribute('aria-pressed', !!s.settings[b.dataset.k]); where.sync(); mix.sync(); tuning?.(); },
    tick() { const p = held() ?? Math.min(s.position(), s.song.duration || 0); $.bar.style.setProperty('--p', `${s.song.duration ? (p / s.song.duration) * 100 : 0}%`); const m = s.song.duration ? mmss(p) : ''; if ($.now.textContent !== m) $.now.textContent = m; },
  };
}
/** While the buttons are up, the lyrics shrink into the space above them. */
export function fitWords(words, box) { const top = words.offsetTop, room = innerHeight - box.offsetHeight - top - innerHeight * 0.015; words.style.setProperty('--fit', Math.max(0.35, Math.min(1, room / Math.max(1, words.offsetHeight))).toFixed(4)); }
