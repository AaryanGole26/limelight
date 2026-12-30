'use strict';
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  lyricsOn: true,
  style: 'sweep',
  font: 'bricolage',
  size: 1,
  position: 'middle',
  shade: 0.55,
  icons: true,
  maps: true,                // real maps in the Route style
  iconLook: 'simple',        // simple | emoji
  caps: false,               // all capitals
  autoColor: true,
  textColor: '#ffffff',
  accentColor: '#d8ff5e',
  secondColor: '#b9b4c6',
  ownInk: true,              // looks made for certain colours, such as the orange LED sign, keep them
  pins: ['sweep', 'cascade', 'lens', 'rose'],
  syncOffset: 0,
  keepOffset: false,

  glowOn: true,
  glowColor: 'album',       // album | two | custom
  glowA: '#d8ff5e',
  glowB: '#5ec8ff',
  glowShare: 0.6,            // how much of a two-colour glow the first colour takes
  glowMotion: 'beat',       // still | beat | rush | spectrum | chase | breathe | neon | aurora | fire | stage | sparkle | runway | ribbon
  thickness: 0.35,
  spread: 0.5,
  brightness: 0.85,

  artOn: true,
  artMove: 0.7,
  artDim: 0.12,
  clock: true,
  clockFont: 'same',         // same (as the lyrics) or any font
  clockLook: 'glass',        // glass | plain | outline | colour
  clockSize: 1,
  clockWeight: 640,
  clockPlace: 'top',         // top | left | right
  clockHours: 'auto',        // auto | 12 | 24
  clockDate: true,
  glassBlur: 0.12,           // glass cards and buttons: how frosted,
  glassBend: 0.6,            // how strongly the rim bends the picture,
  glassTint: 0.16,           // and how much white is in it
  places: ['desktop'],       // any of desktop, saver, top
  deskButtons: true,
  sideDock: 'left',          // left | right | off: play, volume, sound output and keep awake, at the side
  saverButtons: false,       // the mouse brings up buttons instead of closing the screensaver
  floatWords: false,
  floatOn: true,             // the floating player, part of "over apps"
  floatAt: '',               // where it was left: x,y,width,height
  saverWait: 3,              // minutes
  saverOwn: true,            // pause Windows' own screensaver meanwhile
  saverAny: false,           // also without music
  beforeAlbum: '',           // the lyric style, and whether lyrics were on, before the album page was chosen
  castAuto: false,           // send the player to a screen as soon as one is connected
  playerLyrics: true,
  playerClock: false,
  videos: false,

  players: ['spotify', 'apple', 'youtube', 'browser'],
  coverLook: 'original',    // one of LOOK_INFO in ui/shared/knobs.js
  knobs: {},                 // the sliders of each cover look: { halftone: { size: 60 } }
  playerCover: 'open',       // open | poster | off: the full-screen and floating players
  deskCover: 'open',         // open | poster
  displaysOff: [],
  fps: 60,
  keepAwake: false,
  openAtLogin: false,
  welcomed: false,
};

const ENUMS = {
  position: ['top', 'middle', 'bottom'],
  glowColor: ['album', 'two', 'custom'],
  glowMotion: ['still', 'beat', 'rush', 'spectrum', 'chase', 'breathe', 'neon', 'aurora', 'fire', 'stage', 'sparkle', 'runway', 'ribbon'],
  coverLook: ['original', 'halftone', 'letters', 'mosaic', 'lamps', 'stitches', 'glitch', 'fluted', 'bricks', 'lenses', 'shatter', 'dither', 'duotone', 'thermal', 'scan', 'cells', 'sketch', 'solid', 'rain', 'marble', 'kaleido', 'neon', 'ember', 'aura', 'melt', 'album', 'tv', 'deck', 'tape', 'halo', 'dj', 'bars', 'pulse', 'horizon', 'warp', 'galaxy', 'koi', 'contour', 'ring', 'blocks', 'wave', 'hills'],
  sideDock: ['left', 'right', 'off'],
  clockLook: ['glass', 'plain', 'outline', 'colour'],
  clockPlace: ['top', 'left', 'right'],
  clockHours: ['auto', '12', '24'],
  playerCover: ['open', 'poster', 'off'],
  deskCover: ['open', 'poster'],
  fps: [30, 60],
  iconLook: ['simple', 'emoji'],
};
const LISTS = { places: ['desktop', 'saver', 'top'], players: ['spotify', 'apple', 'youtube', 'browser'] };
const RANGES = { clockSize: [0.5, 2], clockWeight: [200, 900], glassBlur: [0, 1], glassBend: [0, 1], glassTint: [0, 1], size: [0.5, 2], shade: [0, 1], syncOffset: [-10, 10], thickness: [0, 1], spread: [0, 1], brightness: [0.1, 1], saverWait: [0.5, 60], glowShare: [0.1, 0.9], artMove: [0, 1], artDim: [0, 0.8] };

/** Keep only known keys with valid values, so a damaged file or a bad message can't break the app. */
function clean(input) {
  const out = {};
  for (const [k, v] of Object.entries(input || {})) {
    if (!(k in DEFAULTS)) continue;
    const d = DEFAULTS[k];
    if (Array.isArray(d)) { if (Array.isArray(v)) out[k] = [...new Set(v.map(String))].filter((x) => !LISTS[k] || LISTS[k].includes(x)); continue; }
    if (typeof v !== typeof d) continue;
    if (k === 'knobs') { if (v) out[k] = Object.fromEntries(Object.entries(v).filter(([n, q]) => ENUMS.coverLook.includes(n) && q && typeof q === 'object').map(([n, q]) => [n, Object.fromEntries(Object.entries(q).filter(([a, b]) => /^[a-z]{1,12}$/.test(a) && Number.isFinite(b)).slice(0, 8).map(([a, b]) => [a, Math.min(1000, Math.max(-1000, b))]))])); continue; }
    if (ENUMS[k] && !ENUMS[k].includes(v)) continue;
    if (RANGES[k]) { if (!Number.isFinite(v)) continue; out[k] = Math.min(RANGES[k][1], Math.max(RANGES[k][0], v)); continue; }
    if (k === 'floatAt' && !/^(-?\d+,-?\d+,\d+,\d+)?$/.test(v)) continue;
    if (/Color$|^glow[AB]$/.test(k) && k !== 'autoColor' && k !== 'glowColor' && !/^#[0-9a-f]{6}$/i.test(v)) continue;
    out[k] = v;
  }
  return out;
}

class Settings {
  constructor(dir) {
    this.file = path.join(dir, 'settings.json');
    let saved = {};
    try { saved = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch { /* first run, or unreadable */ }
    if (typeof saved.place === 'string' && !saved.places) saved.places = [saved.place];   // up to 0.4 only one could be chosen
    // LED, Ink and Print were lyric styles up to 0.12. Now they are fonts for any style.
    // Looks that repeated another one were merged into it.
    const same = { style: { satin: 'glide' }, coverLook: { columns: 'bars' }, glowMotion: { drift: 'still' } }; saved = { ...saved }; for (const [k, m] of Object.entries(same)) if (m[saved[k]]) saved[k] = m[saved[k]]; if (Array.isArray(saved.pins)) saved.pins = [...new Set(saved.pins.map((p) => same.style[p] || p))];
    const moved = { billboard: 'board', ink: 'ink', print: 'press' }; if (moved[saved.style]) { saved.font = moved[saved.style]; saved.style = 'sweep'; } if (Array.isArray(saved.pins)) saved.pins = saved.pins.filter((p) => !moved[p]);
    this.data = { ...DEFAULTS, ...clean(saved) };
    if (!this.data.keepOffset) this.data.syncOffset = 0;
  }
  set(patch) {
    const ok = clean(patch), d = this.data;
    // The album page is a cover look and a lyric style together. Leaving it puts the earlier lyrics back.
    if (ok.coverLook === 'album' && d.coverLook !== 'album') { ok.beforeAlbum = [d.style, +d.lyricsOn, +d.playerLyrics].join('|'); ok.style = 'scroll'; ok.lyricsOn = ok.playerLyrics = true; }
    else if (ok.coverLook && ok.coverLook !== 'album' && d.coverLook === 'album' && d.beforeAlbum) { const [style, on, inPlayer] = d.beforeAlbum.split('|'); if (d.style === 'scroll' && !ok.style) ok.style = style; if (d.lyricsOn && on === '0') ok.lyricsOn = false; if (d.playerLyrics && inPlayer === '0') ok.playerLyrics = false; ok.beforeAlbum = ''; }
    Object.assign(this.data, ok);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.save(), 300);
    return ok;
  }
  save() {
    clearTimeout(this.timer);
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.data, null, 2));
      fs.renameSync(this.file + '.tmp', this.file);
    } catch { /* read-only disk: keep running with the values in memory */ }
  }
}
module.exports = { Settings, DEFAULTS, clean };
