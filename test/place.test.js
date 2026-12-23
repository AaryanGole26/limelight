'use strict';
const test = require('node:test'), assert = require('node:assert/strict'); const { survey } = require('../core/desktop'); const { Saver } = require('../core/saver');
const D = [{ id: 'a', x: 0, y: 0, width: 1920, height: 1040 }];
const win = (h, o = {}) => ({ h, cls: 'Chrome_WidgetWin_1', visible: true, titled: true, ex: 0, cloaked: false, r: [100, 100, 900, 700], ...o });
const desk = win(99, { cls: 'Progman', icons: true, r: [0, 0, 1920, 1080] }), bar = win(98, { cls: 'Shell_TrayWnd', ex: 0x80 }), OV = 7, ov = win(OV);
const look = (...list) => { const by = new Map(list.map((w) => [w.h, w])); return survey({ first: () => list[0].h, next: (h) => list[list.findIndex((w) => w.h === h) + 1]?.h || 0, visible: (h) => by.get(h).visible, titled: (h) => by.get(h).titled, ex: (h) => by.get(h).ex, cls: (h) => by.get(h).cls, cloaked: (h) => by.get(h).cloaked, rect: (h) => { const [left, top, right, bottom] = by.get(h).r; return { left, top, right, bottom }; }, hasIcons: (h) => !!by.get(h).icons }, [OV], D); };
test('an app is open: overlay belongs at the back', () => assert.deepEqual(look(bar, win(1), ov, desk), { bare: false, high: [], covered: [], hidden: [], last: 1 }));
test('overlay ended up over an app: it is reported', () => assert.deepEqual(look(ov, win(1), desk).high, [OV]));
test('Win + D lifts the desktop above apps and overlay', () => assert.equal(look(bar, desk, win(1), ov).bare, true));
test('everything minimised, hidden or only helpers', () => assert.equal(look(bar, win(1, { visible: false }), win(2, { cloaked: true }), win(3, { ex: 0x80 }), win(4, { titled: false }), win(5, { ex: 0x20 }), ov, desk).bare, true));
test('a maximised app covers its display', () => { assert.deepEqual(look(win(1, { r: [-8, -8, 1928, 1048] }), ov, desk).covered, ['a']); assert.deepEqual(look(win(1, { r: [0, 0, 960, 1040] }), ov, desk).covered, []); });
test('screensaver waits, stays, then closes on input', () => {
  const s = new Saver(), at = (now, idle, playing = true) => s.step({ now, idle, wait: 60, playing });
  assert.equal(at(0, 59), false); assert.equal(at(1000, 60), true); assert.equal(at(5000, 64), true); assert.equal(at(6000, 0), false); assert.equal(at(7000, 1), false); assert.equal(at(8000, 61, false), false);
});
test('screensaver started by hand: the click is forgiven, the next movement closes it', () => {
  const s = new Saver(); s.start(0); const at = (now, idle, x) => s.step({ now, idle, wait: 180, playing: true, mouse: { x, y: 0 } });
  assert.equal(at(250, 0, 10), true); assert.equal(at(600, 0, 90), true, 'hand leaving the mouse'); assert.equal(at(900, 0, 92), true, 'a tremble'); assert.equal(at(1150, 0, 130), false, 'moving without ever stopping');
  s.start(5000); assert.equal(at(6000, 1, 130), true); assert.equal(at(6250, 0, 130), false, 'a key');
});
test('screensaver that came by itself closes on the first movement', () => { const s = new Saver(), at = (now, idle, x) => s.step({ now, idle, wait: 60, playing: true, mouse: { x, y: 0 } }); assert.equal(at(0, 60, 10), true); assert.equal(at(250, 60, 10), true); assert.equal(at(500, 0, 40), false); });
test('with buttons wanted, movement keeps it up and a key closes it', () => { const s = new Saver(), at = (now, idle, x, busy) => s.step({ now, idle, wait: 60, playing: true, buttons: true, busy, mouse: { x, y: 0 } }); assert.equal(at(0, 60, 10), true); assert.equal(at(250, 0, 90), true); assert.equal(at(1500, 1, 90), true); assert.equal(at(1750, 0, 90, true), true, 'one of its buttons'); assert.equal(at(3000, 1, 90), true); assert.equal(at(3250, 0, 90), false); });
test('places: any mix, and the single choice of older versions carries over', () => { const fs = require('fs'), os = require('os'), path = require('path'), { Settings, clean } = require('../core/settings'); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-')); fs.writeFileSync(path.join(dir, 'settings.json'), '{"place":"saver"}'); assert.deepEqual(new Settings(dir).data.places, ['saver']); assert.deepEqual(clean({ places: ['top', 'moon', 'desktop', 'top'] }).places, ['top', 'desktop']); assert.deepEqual(clean({ places: [] }).places, []); assert.equal(clean({ floatAt: '1,2,3' }).floatAt, undefined); assert.equal(clean({ floatAt: '-5,2,560,350' }).floatAt, '-5,2,560,350'); });
