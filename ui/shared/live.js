// The shared picture of what is playing, used by both the overlay and the control panel.
export const NEUTRAL = ['#d8ff5e', '#8fd6ff', '#ffb27a'];
/** Lift a cover colour until it reads clearly as text on dark or busy backgrounds. */
export function bright(hex, want = 0.62) {
  let c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lum = () => 0.2126 * c[0] ** 2.2 + 0.7152 * c[1] ** 2.2 + 0.0722 * c[2] ** 2.2;
  for (let i = 0; i < 40 && lum() < want; i++) c = c.map((v) => v + (1 - v) * 0.06);
  return '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}
/** Scenes with an object in the middle. Lyrics go beside those instead of on top. */
const BESIDE = new Set(['album', 'tv', 'deck', 'dj', 'tape', 'halo', 'bars', 'pulse', 'warp', 'koi', 'contour', 'ring', 'blocks', 'wave', 'hills']);
export async function connect(onChange) {
  const s = await limelight.everything(); s.beats = []; s.level = 0; s.levelAt = 0; s.startedAt = performance.now(); let was = s.song.key + s.clock.playing, sung = !!s.words.lines.length;
  for (const k of ['settings', 'song', 'clock', 'words', 'sound', 'link', 'displays', 'wall', 'cast', 'output']) limelight.on(k, (d) => { s[k] = d; if (k === 'words' && d.status !== 'searching') sung = !!d.lines.length; const now = s.song.key + s.clock.playing; if (now !== was) { was = now; if (s.clock.playing) s.startedAt = performance.now(); } onChange(k); });
  s.bands = new Array(32).fill(0); limelight.on('beat', (b) => { if (b.bands) { s.bands = b.bands.map((x) => x / 255); s.bandsAt = performance.now(); } s.level = b.level; s.levelAt = performance.now(); if (b.beat) { s.beats.push({ at: performance.now(), strength: b.beat }); if (s.beats.length > 4) s.beats.shift(); onChange('beat', b.beat); } });
  s.position = () => s.clock.pos + (s.clock.playing ? (Date.now() - s.clock.at) / 1000 : 0);
  s.colors = () => s.song.palette || NEUTRAL;
  s.glowColors = () => { const { glowColor: m, glowA: a, glowB: b } = s.settings; return m === 'album' ? s.colors() : m === 'two' ? [a, b, a] : [a, a, a]; };
  s.glowState = () => { const o = s.settings, now = performance.now(), live = s.levelAt && now - s.levelAt < 1500; return { two: o.glowColor === 'two', share: o.glowShare, since: (now - s.startedAt) / 1000, colors: s.glowColors(), motion: o.glowMotion, thickness: o.thickness, spread: o.spread, brightness: o.brightness, level: live ? s.level : 0, bands: s.spectrum(), rest: !s.clock.playing, beats: s.beats.map((x) => ({ age: (now - x.at) / 1000, strength: x.strength })) }; };
  s.artState = () => { const o = s.settings, live = s.levelAt && performance.now() - s.levelAt < 1500; return { playing: s.clock.playing, look: o.coverLook, knobs: o.knobs, font: o.font, amount: o.artMove * 2.3, level: live ? s.level : 0, dim: 1 - o.artDim, awake: s.song.source !== 'none', bands: s.spectrum(), progress: s.song.duration ? s.position() / s.song.duration : 0, title: s.song.title, artist: s.song.artist, colors: s.colors() }; };
  /** The sound's spectrum, or a gentle wave when the PC's sound can't be heard. */
  s.spectrum = () => { const now = performance.now(); if (s.bandsAt && now - s.bandsAt < 1500) return s.bands; const t = now / 1000; return s.bands.map((_, i) => 0.16 + 0.12 * Math.sin(t * 1.7 + i * 0.42) + 0.08 * Math.sin(t * 2.9 - i * 0.77)); };
  /** Whether lyrics should stand beside the scene's object instead of on top of it. */
  s.beside = (mode = 'open') => sung && mode !== 'off' && (mode === 'poster' || BESIDE.has(s.settings.coverLook));
  /** Whether this song has lyrics. While they are being looked up, the last answer stands, so the scene doesn't jump between songs. */
  s.sung = () => sung;
  s.lyricLook = () => { const o = s.settings; return { style: o.style, font: o.font, own: o.ownInk, caps: o.caps, size: o.size, position: o.position, icons: o.icons, maps: o.maps, shade: o.shade, iconLook: o.iconLook, second: o.autoColor ? '' : o.secondColor, title: s.song.title, artist: s.song.artist, cover: s.song.cover, tones: o.autoColor ? s.colors() : [o.accentColor, o.secondColor, o.accentColor], text: o.autoColor ? '#ffffff' : o.textColor, accent: o.autoColor ? bright(s.colors()[0], 0.5) : o.accentColor }; };
  return s;
}
