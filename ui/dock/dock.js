// The buttons on the desktop. They sit behind your apps, like the rest of the desktop view.
import { connect } from '../shared/live.js';
import { hud } from '../shared/hud.js';
let box = null, covered = false; const s = await connect((k) => { if (k !== 'beat' && box) box.sync(); }); box = hud(document.getElementById('hud'), s, { dock: true }); box.sync();
// Tell the main program that a press arrived. When one didn't, it is sent here instead.
let last = null, lastAt = 0, saved = null, until = 0; addEventListener('pointerdown', () => limelight.send('touch'), true);
addEventListener('click', (e) => { const b = e.target.closest?.('button'), now = performance.now(); if (b && ((b === last && now - lastAt < 260) || (e.isTrusted && b === saved && now < until))) { e.stopImmediatePropagation(); e.preventDefault(); return; } last = b; lastAt = now; }, true);   // never the same press twice
limelight.on('press', ({ x, y }) => { const at = document.elementFromPoint(x, y), b = at?.closest('button'), bar = at?.closest('.bar'); if (b && !b.disabled) { b.click(); saved = b; until = performance.now() + 700; b.animate([{ transform: 'scale(.88)' }, { transform: 'none' }], 220); } else if (bar && s.song.duration) { const r = bar.getBoundingClientRect(); limelight.send('transport', `seek ${(Math.min(1, Math.max(0, (x - r.x) / r.width)) * s.song.duration).toFixed(2)}`); } });
limelight.on('place', (p) => { covered = p.covered; }); setInterval(() => { if (!covered) box.tick(); }, 250); limelight.send('ready');
