'use strict';
const { spawn } = require('child_process'), path = require('path');
/** Talks to control.ps1. It starts on first use and closes with the app. */
class Remote {
  constructor({ log = () => {}, run = spawn } = {}) { this.log = log; this.run = run; this.queue = []; this.child = null; }
  /** Open it ahead of time: Windows needs a second or two for the first start. */
  warm() { if (!this.child) this.start(); }
  start() {
    this.ready = false;
    const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const c = (this.child = this.run(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'control.ps1')], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })); let text = '';
    c.stdout.on('data', (d) => { text += d; let i; while ((i = text.indexOf('\n')) >= 0) { const line = text.slice(0, i).trim(); text = text.slice(i + 1); if (line === 'ready') this.ready = true; else if (line) this.queue.shift()?.(line); } });
    c.stderr.on('data', (d) => this.log('control', String(d).slice(0, 300))); c.stdin.on('error', () => {});
    const end = (why) => { if (this.child !== c) return; this.child = null; for (const f of this.queue.splice(0)) f('error ' + why); }; c.on('error', (e) => end(e.message)); c.on('exit', () => end('stopped'));
  }
  send(line) { return new Promise((done) => { if (!this.child) this.start(); let t; const finish = (a) => { clearTimeout(t); if (a !== 'ok') this.log('control', line, a); done(a === 'ok'); }; t = setTimeout(() => { const c = this.child; this.child = null; c?.kill(); const all = this.queue.splice(0); for (const f of all) f('error no answer'); }, this.ready ? 3000 : 9000);   // stopped, so a late answer can't press twice
    this.queue.push(finish); this.child?.stdin.write(line + '\n'); }); }
  stop() { const c = this.child; this.child = null; c?.kill(); }
}
module.exports = { Remote };
