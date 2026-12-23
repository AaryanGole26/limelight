'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'); const { Settings } = require('../core/settings');
const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ids = [...src('ui/shared/scenes.js').match(/SCENE_IDS = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
test('every scene has a name, a picture and can be saved', () => {
  assert.equal(ids.length, 9); const names = src('ui/shared/hud.js');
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
