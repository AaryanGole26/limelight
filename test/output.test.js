'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { EventEmitter } = require('events'), { Output, short } = require('../core/output'), { Remote } = require('../core/remote');
const A = '{0.0.0.00000000}.{11111111-2222-3333-4444-555555555555}', B = '{0.0.0.00000000}.{aaaaaaaa-2222-3333-4444-555555555555}';
const answer = (o = {}) => 'ok\t' + JSON.stringify({ volume: 0.4, muted: false, list: [{ id: A, name: 'Speakers (Realtek(R) Audio)', kind: 'speaker', on: true }, { id: B, name: "Headphones (Aaryan\u2019s Buds)", kind: 'earbuds', on: false }], ...o }), rest = () => new Promise((r) => setImmediate(r));
const rig = (reply) => { const r = { sent: [], told: [], jobs: [] }; r.remote = { ask: async (l) => { r.sent.push(l); return reply(l); }, send: async (l) => (r.sent.push(l), (await reply(l)) === 'ok') }; r.o = new Output({ remote: r.remote, tell: (s) => r.told.push(s), later: (f, ms) => r.jobs.push([f, ms]) }); return r; };
test('it looks only while the volume can be seen', async () => {
  const r = rig(() => answer()); await rest(); assert.equal(r.sent.length, 0); r.o.need(true); r.o.need(true); await rest(); assert.deepEqual(r.sent, ['state']); assert.equal(r.told.length, 1); assert.deepEqual(r.o.state.list.map((d) => d.name), ['Speakers', 'Aaryan’s Buds']);
  r.o.need(false); await r.jobs[0][0](); assert.equal(r.sent.length, 1); r.o.need(true); await rest(); assert.equal(r.sent.length, 2); assert.equal(r.told.length, 1, 'nothing new, nothing told');
});
test('the helper is closed after two quiet minutes, not while it is needed', async () => { let stopped = 0; const r = rig(() => answer()); r.remote.stop = () => stopped++; r.o.need(true); await rest(); r.o.need(false); const quiet = r.jobs.at(-1); assert.equal(quiet[1], 120000); r.o.need(true); quiet[0](); assert.equal(stopped, 0); await rest(); r.o.need(false); r.jobs.at(-1)[0](); assert.equal(stopped, 1); });
test('without an answer the slider goes quiet, and it asks less and less often', async () => { const r = rig(() => 'error no sound output 0x80070490'); r.o.need(true); await rest(); for (let i = 0; i < 8; i++) { r.jobs.at(-1)[0](); await rest(); } assert.equal(r.o.state.ok, false); assert.equal(r.jobs.at(-1)[1], 60000); });
test('dragging sends the newest value and skips the ones between', async () => {
  let free; const r = rig((l) => (l.startsWith('volume') ? new Promise((d) => { free = () => d('ok'); }) : answer())); r.o.volume(0.1); r.o.volume(0.2); r.o.volume(0.3); await rest(); assert.deepEqual(r.sent, ['volume\t0.1']); free(); await rest(); assert.deepEqual(r.sent, ['volume\t0.1', 'volume\t0.3']); free(); await rest(); assert.equal(r.o.state.volume, 0.3);
  r.o.volume(NaN); r.o.volume(7); await rest(); assert.equal(r.sent.at(-1), 'volume\t1');
});
test('the sound is only sent to an output that Windows named', async () => {
  let ok = 'ok'; const r = rig((l) => (l === 'state' ? answer() : ok)); r.o.need(true); await rest(); assert.equal(await r.o.use(B), true); assert.equal(r.sent.at(-1), 'use\t' + B); assert.equal(r.o.state.list[1].on, true); assert.equal(await r.o.use('x\nvolume\t1'), false); assert.equal(await r.o.use(A.replace('1111', '9999')), false); assert.equal(r.sent.length, 2);
  ok = 'error switching'; assert.equal(await r.o.use(A), false); assert.equal(r.o.state.list[1].on, true, 'the mark goes back');
});
test('names are shortened to what people call the thing', () => { assert.equal(short('Headphones (WH-1000XM5)', 'earbuds'), 'WH-1000XM5'); assert.equal(short('Speakers (Realtek(R) Audio)', 'speaker'), 'Speakers'); assert.equal(short('LG TV (NVIDIA High Definition Audio)', 'screen'), 'LG TV'); assert.equal(short('LG TV', 'screen'), 'LG TV'); });
test('a helper script gives back whole answers, one for each question', async () => {
  const c = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), stdin: Object.assign(new EventEmitter(), { write: (l) => c.wrote.push(l) }), wrote: [], kill() {} }); let args; const r = new Remote({ script: 'output.ps1', run: (_e, a) => ((args = a), c) }), one = r.ask('state'), two = r.send('mute\t1'); assert.match(args.at(-1), /output\.ps1$/); c.stdout.emit('data', 'ready\nok\t{"vol'); c.stdout.emit('data', 'ume":1}\r\nok\n'); assert.equal(await one, 'ok\t{"volume":1}'); assert.equal(await two, true); r.stop();
});
