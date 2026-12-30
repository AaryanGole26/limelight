'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'); const { Settings } = require('../core/settings');
const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ids = [...src('ui/shared/scenes.js').match(/SCENE_IDS = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
test('every scene has a name, a picture and can be saved', () => {
  assert.equal(ids.length, 17); const names = src('ui/shared/knobs.js').split('LOOK_INFO')[1];
  for (const id of ids) { assert.match(names, new RegExp(`\\b${id}\\b`), id); assert.ok(fs.statSync(path.join(__dirname, '../assets/looks', id + '.jpg')).size > 2000, id); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-')), file = path.join(dir, 'settings.json');
  for (const id of ids) { fs.writeFileSync(file, JSON.stringify({ coverLook: id, castAuto: true })); const s = new Settings(dir); assert.equal(s.data.coverLook, id); assert.equal(s.data.castAuto, true); }
});
test('an unknown scene falls back, and projecting is never on by default', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-')), file = path.join(dir, 'settings.json'); fs.writeFileSync(file, JSON.stringify({ coverLook: 'hologram', castAuto: 'yes' })); const s = new Settings(dir); assert.equal(s.data.coverLook, 'original'); assert.equal(s.data.castAuto, false);
});
test('every light style has a name, a card and can be saved', () => {
  const styles = src('core/settings.js').match(/glowMotion: \[([^\]]+)\]/)[1].match(/\w+/g), hud = src('ui/shared/hud.js').match(/MOVE_NAMES = \{([^}]+)\}/)[1], cards = src('ui/panel/panel.js').match(/const MOVES = \{(.+)\};/)[1], made = src('ui/shared/glow.js'); assert.equal(styles.length, 13);
  for (const id of styles) { assert.match(hud, new RegExp(`\\b${id}:`), id); assert.match(cards, new RegExp(`\\b${id}: \\[`), id); if (!['still', 'drift', 'beat', 'rush'].includes(id)) assert.match(made, new RegExp(`^  ${id}: \``, 'm'), id); }
});
test('the album page brings its own lyrics, and leaving puts the old ones back', () => {
  const s = new Settings(fs.mkdtempSync(path.join(os.tmpdir(), 'lm-'))); s.set({ style: 'rose', lyricsOn: false }); s.set({ coverLook: 'album' }); assert.deepEqual([s.data.style, s.data.lyricsOn, s.data.playerLyrics], ['scroll', true, true]);
  s.set({ coverLook: 'deck' }); assert.deepEqual([s.data.style, s.data.lyricsOn], ['rose', false]); s.set({ coverLook: 'album' }); s.set({ style: 'chat' }); s.set({ coverLook: 'tv' }); assert.equal(s.data.style, 'chat', 'a style picked meanwhile is kept'); clearTimeout(s.timer);
});
test('the cover size is kept, and only known sizes are', () => {
  const s = new Settings(fs.mkdtempSync(path.join(os.tmpdir(), 'lm-'))); assert.deepEqual([s.data.playerCover, s.data.deskCover], ['open', 'open']); s.set({ playerCover: 'off', deskCover: 'poster' }); s.set({ playerCover: 'tiny', deskCover: 'off' }); assert.deepEqual([s.data.playerCover, s.data.deskCover], ['off', 'poster']); clearTimeout(s.timer);
});
test('the place where the small desktop cover is clicked matches where it is drawn', () => {
  const css = src('ui/shared/poster.css'), main = src('main.js'); assert.match(css, /top:44vh;width:34vh;height:34vh/); assert.match(css, /\.beside \.poster\{left:27%\}/); assert.match(main, /b\.height \* 0\.34/); assert.match(main, /b\.height \* 0\.44/); assert.match(main, /aside \? 0\.27 : 0\.5/);
});
test('every lyric style can be pinned to the tray menu', () => {
  const ids = [...src('ui/shared/styles.js').matchAll(/^  (\w+): \{ cat:/gm), ...src('ui/shared/styles-more.js').matchAll(/^    (\w+): \{ cat:/gm), ...src('ui/shared/styles-show.js').matchAll(/^    (\w+): \{ cat:/gm)].map((m) => m[1]), tray = Object.keys(require('../core/styles')), hud = src('ui/shared/hud.js').match(/STYLE_NAMES = \{([^}]+)\}/)[1]; assert.equal(ids.length, 42); for (const id of ids) assert.ok(hud.includes(`${id}: '${require('../core/styles')[id]}'`), id); assert.deepEqual([...tray].sort(), [...ids].sort());
});
test('a colour keeps its value on the way to the wheel and back', async () => { const { toHex, toHsv } = await import('../ui/shared/wheel.js'); for (const h of ['#ff0000', '#00ff00', '#0000ff', '#d8ff5e', '#5ec8ff', '#000000', '#ffffff', '#7f3a12', '#9c44d0', '#010203']) assert.equal(toHex(toHsv(h)), h); });
test('every finished font has its files, and own colours stay on unless switched off', () => { const css = fs.readFileSync(path.join(__dirname, '..', 'ui/shared/fonts.css'), 'utf8'); for (const n of ['board', 'press', 'ink']) for (const p of ['latin', 'latin-ext']) { assert.ok(css.includes(`limelight-${n}-${p}.woff2`)); assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets/fonts', `limelight-${n}-${p}.woff2`))); } for (const t of ['worn', 'soak']) assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets/textures', t + '.png'))); assert.equal(require('../core/settings').DEFAULTS.ownInk, true); });

test('every flat cover look is drawn, named, saved, and its sliders start inside their range', async () => {
  const { KNOBS, LOOK_INFO, SCENES, knobValues } = await import('../ui/shared/knobs.js'), { LOOKS } = await import('../ui/shared/looks.js'), saved = src('core/settings.js').match(/  coverLook: \[([^\]]+)\]/)[1].match(/\w+/g);
  assert.deepEqual(saved, Object.keys(LOOK_INFO)); assert.deepEqual(Object.keys(LOOKS).sort(), Object.keys(LOOK_INFO).filter((k) => !SCENES.includes(k)).sort());
  for (const [id, list] of Object.entries(KNOBS)) { assert.ok(list.length <= 8, id); const v = knobValues(id, null); list.forEach(([, , d, a, b], i) => { assert.equal(v[i], d); if (Array.isArray(a)) assert.ok(a[d]); else assert.ok(d >= a && d <= b, id); }); const used = new Set([...LOOKS[id].matchAll(/(?:P\(|k\[)(\d)/g)].map((m) => +m[1])); assert.equal(used.size, list.length, `${id} uses every slider`); }
  assert.deepEqual(knobValues('halftone', { halftone: { size: 900, shape: 99, ink: 'x' } }).slice(0, 2), [100, 2]);
});
test('slider values are kept, and nonsense is thrown away', () => {
  const s = new Settings(fs.mkdtempSync(path.join(os.tmpdir(), 'lm-'))); s.set({ knobs: { fluted: { count: 40, bend: 'a lot' }, nothing: { a: 1 }, rain: 7 } }); assert.deepEqual(s.data.knobs, { fluted: { count: 40 } });
  s.set({ clockLook: 'gold', clockPlace: 'left', clockSize: 9, glassBend: 0.3 }); assert.equal(s.data.clockLook, 'glass'); assert.equal(s.data.clockPlace, 'left'); assert.ok(s.data.clockSize <= 2); assert.equal(s.data.glassBend, 0.3);
});
test('LED, Ink and Print move from styles to fonts', () => {
  for (const [old, font] of [['billboard', 'board'], ['ink', 'ink'], ['print', 'press']]) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-')); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ style: old, font: 'outfit', pins: ['sweep', old] })); const d = new Settings(dir).data; assert.equal(d.font, font); assert.equal(d.style, 'sweep'); assert.deepEqual(d.pins, ['sweep']); }
});
test('no two styles, looks or lights share a name, and merged ones lead to the one that stayed', async () => {
  const { LOOK_INFO } = await import('../ui/shared/knobs.js'), lights = [...src('ui/shared/hud.js').match(/MOVE_NAMES = \{([^}]+)\}/)[1].matchAll(/: '([^']+)'/g)].map((m) => m[1]), all = [...Object.values(require('../core/styles')), ...Object.values(LOOK_INFO).map((x) => x[0]), ...lights], low = all.map((x) => x.toLowerCase());
  assert.deepEqual(low.filter((n, i) => low.indexOf(n) !== i), []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-')); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ style: 'satin', coverLook: 'columns', glowMotion: 'drift', pins: ['glide', 'satin'] })); const d = new Settings(dir).data; assert.deepEqual([d.style, d.coverLook, d.glowMotion, d.pins], ['glide', 'bars', 'still', ['glide']]);
});
