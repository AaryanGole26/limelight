'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { Lyrics, parseLRC, choose, plain, syllables } = require('../core/lyrics');
const { palette } = require('../core/palette');
const { Playhead } = require('../core/clock');
const { Settings, clean } = require('../core/settings');
const { BeatFinder } = require('../ui/audio/beat-worklet');
const { LRC } = require('../core/demo');

test('line timings become ordered, non-overlapping words', () => {
  const { lines, wordLevel } = parseLRC(LRC);
  assert.equal(lines.length, 11); assert.equal(wordLevel, false);
  lines.forEach((l, i) => {
    assert.equal(l.words.map((w) => w.text).join(' '), l.text);
    l.words.forEach((w, k) => { assert.ok(w.end > w.start); if (k) assert.ok(Math.abs(w.start - l.words[k - 1].end) < 1e-9); });
    if (lines[i + 1]) { assert.ok(l.words.at(-1).end <= lines[i + 1].start); assert.ok(l.end <= lines[i + 1].start); }
  });
});
test('real word timings are used when present', () => {
  const { lines, wordLevel } = parseLRC('[00:10.00]<00:10.00>Hello <00:10.50>big <00:11.20>world\n[00:14.00]next');
  assert.equal(wordLevel, true);
  assert.deepEqual(lines[0].words.map((w) => [w.text, w.start]), [['Hello', 10], ['big', 10.5], ['world', 11.2]]);
  assert.equal(lines[0].text, 'Hello big world');
});
test('repeated stamps, offsets, blank and note-only lines', () => {
  const { lines } = parseLRC('[offset:500]\n[00:05.00][00:20.00]Chorus here\n[00:08.00]\n[00:09.00]♪\nno stamp');
  assert.deepEqual(lines.map((l) => l.start), [4.5, 19.5]);
});
test('Hindi and Japanese lines split sensibly', () => {
  const { lines } = parseLRC('[00:01.00]तुम ही हो अब\n[00:05.00]夜に駆ける');
  assert.deepEqual(lines[0].words.map((w) => w.text), ['तुम', 'ही', 'हो', 'अब']);
  assert.equal(lines[1].words.map((w) => w.text).join(''), '夜に駆ける');
  assert.ok(syllables('beautiful') === 3);
});
test('empty and damaged lyrics do not crash', () => { for (const x of ['', null, undefined, '[xx:yy]a', '[00:01.00]']) assert.equal(parseLRC(x).lines.length, 0); });
test('matching prefers the right recording and refuses wrong ones', () => {
  const track = { title: 'Blue Lamp - Remastered 2011', artist: 'Kite, Other', duration: 200 };
  const synced = '[00:01.00]a';
  assert.equal(plain(track.title), 'blue lamp');
  assert.equal(choose([{ trackName: 'Blue Lamp', artistName: 'Kite', duration: 260, syncedLyrics: synced }], track), null);
  assert.equal(choose([{ trackName: 'Blue Lamp', artistName: 'Someone', duration: 200, syncedLyrics: synced }], track), null);
  assert.equal(choose([{ trackName: 'Blue Lamp', artistName: 'Kite', duration: 200 }, { trackName: 'Blue Lamp', artistName: 'Kite', duration: 201, syncedLyrics: synced, id: 2 }], track).id, 2);
});
test('lookup: exact, then search, then cache; offline is not cached', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-')); const calls = [];
  let down = false;
  const fetch = async (u) => { calls.push(u); if (down) throw new Error('no network');
    if (u.includes('/api/get')) return { status: 404, ok: false };
    return { status: 200, ok: true, json: async () => [{ trackName: 'Blue Lamp', artistName: 'Kite', duration: 200, syncedLyrics: '[00:01.00]hi there' }] }; };
  const L = new Lyrics({ dir, fetch, userAgent: 'x' }); const tr = { title: 'Blue Lamp', artist: 'Kite', duration: 200 };
  assert.equal((await L.find(tr)).status, 'ok'); assert.equal(calls.length, 2);
  assert.equal((await L.find(tr)).lines[0].text, 'hi there'); assert.equal(calls.length, 2);
  down = true; assert.equal((await L.find({ ...tr, title: 'Else' })).status, 'offline'); assert.equal(fs.readdirSync(dir).length, 1);
});
test('playhead: counts, pauses, seeks, ignores repeats and leftovers', () => {
  let now = 1e12; const p = new Playhead(() => now);
  p.newTrack(); p.setPlaying(true); now += 5000; assert.ok(Math.abs(p.current() - 5) < 1e-9);
  assert.equal(p.sample(5.05, now), false);
  assert.equal(p.sample(60, now), true); now += 1000; assert.ok(Math.abs(p.current() - 61) < 1e-9);
  assert.equal(p.sample(60, now), false);
  p.setPlaying(false); now += 9000; assert.ok(Math.abs(p.current() - 61) < 1e-9);
  p.newTrack(); p.setPlaying(true); now += 200; assert.equal(p.sample(190, now - 5000), false); assert.ok(p.current() < 1);
});
test('palette: colourful, grey and empty covers', () => {
  const px = (r, g, b, n) => Array(n).fill([b, g, r, 255]).flat();
  const c = palette(Uint8Array.from([...px(200, 20, 30, 500), ...px(20, 60, 210, 300), ...px(5, 5, 5, 900)]));
  assert.equal(c.length, 3); assert.ok(parseInt(c[0].slice(1, 3), 16) > 200 && parseInt(c[0].slice(5), 16) < 120, c[0]);
  for (const x of [palette(Uint8Array.from(px(128, 128, 128, 100))), palette(new Uint8Array(0))]) for (const h of x) assert.match(h, /^#[0-9a-f]{6}$/);
});
test('settings reject bad values', () => {
  assert.deepEqual(clean({ size: 99, style: 5, glowA: 'red', nope: 1, position: 'left', fps: 30, glowColor: 'two' }), { size: 2, fps: 30, glowColor: 'two' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lm-')); fs.writeFileSync(path.join(dir, 'settings.json'), '{broken');
  const s = new Settings(dir); s.set({ size: 1.2 }); s.save(); assert.equal(new Settings(dir).data.size, 1.2);
});
function song({ bpm, secs = 20, gain = 0.5, rate = 48000 }) {
  const out = new Float32Array(rate * secs), gap = 60 / bpm; let seed = 1;
  for (let i = 0; i < out.length; i++) { const t = i / rate, k = t % gap; seed = (seed * 16807) % 2147483647;
    out[i] = gain * (Math.exp(-k * 14) * Math.sin(2 * Math.PI * (52 * k + 5 * (1 - Math.exp(-k * 30)))) * 0.8 + 0.12 * Math.sin(2 * Math.PI * 440 * t) + 0.05 * (seed / 1073741823 - 1)); }
  return out;
}
for (const [bpm, gain] of [[90, 0.5], [128, 0.5], [128, 0.02], [170, 0.3]]) test(`beats at ${bpm} BPM, volume ${gain}`, () => {
  const f = new BeatFinder(48000), hits = []; for (const x of song({ bpm, gain })) { const e = f.push(x); if (e && e.beat) hits.push(e.t); }
  const late = hits.filter((t) => t > 4), want = (16 * bpm) / 60, gap = 60 / bpm;
  assert.ok(Math.abs(late.length - want) <= want * 0.1, `${late.length} found, ${want} expected`);
  for (const t of late) { const off = Math.min(t % gap, gap - (t % gap)); assert.ok(off < 0.05, `off by ${off}`); }
});
test('silence has no beats', () => { const f = new BeatFinder(48000); for (let i = 0; i < 480000; i++) { const e = f.push(0); if (e) { assert.equal(e.beat, 0); assert.ok(e.level < 0.01); } } });
