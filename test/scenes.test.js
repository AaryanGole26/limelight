'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'); const { Settings } = require('../core/settings');
const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ids = [...src('ui/shared/scenes.js').match(/SCENE_IDS = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
test('every scene has a name, a picture and can be saved', () => {
  assert.equal(ids.length, 8); const names = src('ui/shared/hud.js');
  for (const id of ids) { assert.match(names, new RegExp(`\\b${id}\\b`), id); assert.ok(fs.statSync(path.join(__dirname, '../assets/looks', id + '.jpg')).size > 2000, id); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-')), file = path.join(dir, 'settings.json');
  for (const id of ids) { fs.writeFileSync(file, JSON.stringify({ coverLook: id, castAuto: true })); const s = new Settings(dir); assert.equal(s.data.coverLook, id); assert.equal(s.data.castAuto, true); }
});
test('an unknown scene falls back, and projecting is never on by default', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-')), file = path.join(dir, 'settings.json'); fs.writeFileSync(file, JSON.stringify({ coverLook: 'hologram', castAuto: 'yes' })); const s = new Settings(dir); assert.equal(s.data.coverLook, 'original'); assert.equal(s.data.castAuto, false);
});
