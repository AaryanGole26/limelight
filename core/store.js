'use strict';
// What differs when Limelight comes from the Microsoft Store: Windows keeps the "start with Windows" switch,
// and redirects the app's files to a private folder.
const { execFile } = require('child_process'), fs = require('fs'), path = require('path');
/** Asks Windows to read ('get') or change ('on', 'off') the switch. Gives its state, such as "Enabled", or "" if that failed. */
function startup(want, { run = execFile, log = () => {} } = {}) {
  const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return new Promise((done) => run(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'startup.ps1'), want], { windowsHide: true, timeout: 20000 }, (e, out, err) => {
    const state = /^(Enabled|Disabled)\w*/m.exec(String(out || ''))?.[0] || ''; log('start with windows', want, state || String(err || e?.message || 'no answer').slice(0, 300)); done(state);
  }));
}
const isOn = (state) => /^Enabled/.test(state);
/** The package's family name, or "" outside a package. */
function family(koffi) {
  const get = koffi.load('kernel32.dll').func('int32_t __stdcall GetCurrentPackageFamilyName(_Inout_ uint32_t *n, _Out_ uint8_t *s)'), n = [256], s = Buffer.alloc(512);
  return get(n, s) === 0 ? s.toString('utf16le', 0, (n[0] - 1) * 2) : '';
}
/** Where a file under %APPDATA% really is, so that Explorer can show it. */
function real(file, name, { env = process.env, exists = fs.existsSync, p = path } = {}) {
  const rel = env.APPDATA ? p.relative(env.APPDATA, file) : '..'; if (!name || rel.startsWith('..') || p.isAbsolute(rel)) return file;
  const own = p.join(env.LOCALAPPDATA, 'Packages', name, 'LocalCache', 'Roaming', rel); return exists(own) ? own : file;
}
module.exports = { startup, isOn, family, real };
