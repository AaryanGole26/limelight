'use strict';
// A small model of the Windows window stack, to try desktop placement against widgets, apps and Win + D.
const test = require('node:test'), assert = require('node:assert/strict'); const { survey, settle } = require('../core/desktop');
const DOCK = 11, WORDS = 12, DESK = 99, WIDGET = 50, APP = 60;
function world(...ids) {
  let order = ids; const top = new Set(), gone = new Set(), put = (h, at) => { order = order.filter((x) => x !== h); order.splice(at(), 0, h); }, band = () => order.filter((x) => top.has(x)).length;
  const api = { first: () => order[0], next: (h) => order[order.indexOf(h) + 1] || 0, visible: (h) => !gone.has(h), titled: () => true, ex: () => 0, cls: (h) => (h === DESK ? 'Progman' : 'Chrome_WidgetWin_1'), hasIcons: (h) => h === DESK, cloaked: () => false, rect: () => ({ left: 1500, top: 300, right: 1900, bottom: 900 }),
    topmost: (h) => { top.add(h); put(h, () => 0); }, after: (h, a) => { if (!top.has(a)) top.delete(h); put(h, () => order.indexOf(a) + 1); } };
  const level = {}; let moves = 0; const count = (f) => (...a) => { moves++; f(...a); }; api.topmost = count(api.topmost); api.after = count(api.after);
  const tick = () => { const f = survey(api, [DOCK, WORDS], []); level[DOCK] = settle(api, DOCK, f, level[DOCK]); level[WORDS] = settle(api, WORDS, f, level[WORDS], level[DOCK] === 'under' ? DOCK : undefined); };
  return { api, tick, order: () => order.filter((h) => !gone.has(h)), raise: (h) => put(h, band), pin: (h) => { top.add(h); put(h, () => 0); }, unpin: (h) => top.delete(h), hide: (h) => gone.add(h), show: (h) => { gone.delete(h); put(h, band); }, moves: () => { const n = moves; moves = 0; return n; } };
}
const settled = (w, want) => { w.tick(); w.tick(); assert.deepEqual(w.order(), want); w.moves(); for (let i = 0; i < 20; i++) w.tick(); assert.equal(w.moves(), 0, 'it must not keep moving windows about'); };
test('a widget lies on the desktop: buttons and lyrics go right under it, not behind the desktop', () => settled(world(DOCK, WORDS, WIDGET, DESK), [WIDGET, DOCK, WORDS, DESK]));
test('the desktop comes forward while a widget is up (Win + D): they come back', () => { const w = world(WIDGET, DESK, DOCK, WORDS); settled(w, [WIDGET, DOCK, WORDS, DESK]); w.raise(DESK); w.raise(WIDGET); assert.deepEqual(w.order(), [WIDGET, DESK, DOCK, WORDS]); settled(w, [WIDGET, DOCK, WORDS, DESK]); });
test('the same with a widget that is always on top', () => { const w = world(WIDGET, DESK, DOCK, WORDS); w.pin(WIDGET); settled(w, [WIDGET, DOCK, WORDS, DESK]); });
test('no widget, everything minimised: in front of the desktop', () => { const w = world(APP, DOCK, WORDS, DESK); w.hide(APP); w.tick(); w.raise(DESK); w.tick(); assert.ok(w.order().indexOf(DESK) === 2, String(w.order())); });
test('an app opened afterwards covers them, and closing it changes nothing you can see', () => { const w = world(WIDGET, DOCK, WORDS, DESK, APP); w.hide(APP); settled(w, [WIDGET, DOCK, WORDS, DESK]); w.show(APP); settled(w, [APP, WIDGET, DOCK, WORDS, DESK]); w.hide(APP); settled(w, [WIDGET, DOCK, WORDS, DESK]); });
test('an app at the very back still covers them', () => settled(world(WIDGET, DOCK, WORDS, APP, DESK), [WIDGET, APP, DOCK, WORDS, DESK]));
