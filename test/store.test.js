'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'); const store = require('../core/store');
test('the state of "start with Windows" is read from what Windows answers', async () => {
  const say = (out, e = null) => (_exe, args, _o, done) => { say.args = args; done(e, out, ''); };
  assert.equal(await store.startup('on', { run: say('Enabled\r\n') }), 'Enabled'); assert.equal(say.args.at(-1), 'on');
  assert.equal(await store.startup('on', { run: say('DisabledByUser\r\n') }), 'DisabledByUser'); assert.equal(await store.startup('get', { run: say('', new Error('no')) }), '');
  assert.ok(store.isOn('Enabled') && store.isOn('EnabledByPolicy')); assert.ok(!store.isOn('DisabledByUser') && !store.isOn(''));
});
test('a redirected file is found in the package folder', () => {
  const p = path.win32, env = { APPDATA: 'C:\\Users\\a\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local' }, file = 'C:\\Users\\a\\AppData\\Roaming\\limelight\\limelight.log', own = 'C:\\Users\\a\\AppData\\Local\\Packages\\X_1\\LocalCache\\Roaming\\limelight\\limelight.log';
  assert.equal(store.real(file, 'X_1', { env, p, exists: () => true }), own); assert.equal(store.real(file, 'X_1', { env, p, exists: () => false }), file); assert.equal(store.real(file, '', { env, p, exists: () => true }), file); assert.equal(store.real('D:\\x.log', 'X_1', { env, p, exists: () => true }), 'D:\\x.log');
});
test('the Store manifest matches the app', () => {
  const root = path.join(__dirname, '..'), xml = fs.readFileSync(path.join(root, 'tools/store/AppxManifest.xml'), 'utf8'), id = JSON.parse(fs.readFileSync(path.join(root, 'tools/store/identity.json'), 'utf8'));
  for (const [, f] of xml.matchAll(/"?(Assets\\[\w.]+\.png)/g)) assert.ok(fs.existsSync(path.join(root, 'tools/store', f.replace('\\', '/'))), f);
  const task = /TaskId="(\w+)"/.exec(xml)[1]; assert.ok(fs.readFileSync(path.join(root, 'core/startup.ps1'), 'utf8').includes(`'${task}'`)); assert.match(xml, /globalMediaControl/); assert.ok(!id.publisher || /^CN=/.test(id.publisher));
});
