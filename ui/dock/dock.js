// The buttons on the desktop, or the controls at its side (?side). They sit behind your apps, like the rest of the desktop view.
import { connect } from '../shared/live.js';
import { hud } from '../shared/hud.js';
import { swap } from '../shared/icons-ui.js';
import { glassLook } from '../shared/glass.js';
import { sideControls } from '../shared/side.js';
const aside = location.search === '?side', page = document.documentElement; if (aside) { page.classList.add('only'); document.title = 'Limelight side controls'; }
let box = null, covered = false; const s = await connect((k) => { if (k === 'beat' || !box || (k === 'output' && !aside)) return; if (k !== 'output') { glassLook(s.settings); tint(); } sync(); }), tint = () => s.colors().forEach((c, i) => document.documentElement.style.setProperty('--t' + (i + 1), c)); glassLook(s.settings); tint();
const sync = () => { box.sync(); if (aside) { const small = s.settings.deskCover === 'poster'; swap(box.less, small ? 'full' : 'small', small ? 'Whole cover' : 'Small cover'); } else page.classList.toggle('sided', s.settings.sideDock !== 'off'); };
if (aside) { box = sideControls(s, { shrink: ['small', 'Small cover', () => limelight.send('change', { deskCover: s.settings.deskCover === 'poster' ? 'open' : 'poster' })], grow: (on) => limelight.send('side', on) }); document.body.append(box.el); } else box = hud(document.getElementById('hud'), s, { dock: true });
sync();
// Tell the main program that a press arrived. When one didn't, it is sent here instead.
let last = null, lastAt = 0, saved = null, until = 0; addEventListener('pointerdown', () => limelight.send('touch'), true);
addEventListener('click', (e) => { const b = e.target.closest?.('button'), now = performance.now(); if (b && ((b === last && now - lastAt < 260) || (e.isTrusted && b === saved && now < until))) { if (e.isTrusted) saved = null; e.stopImmediatePropagation(); e.preventDefault(); return; } last = b; lastAt = now; }, true);   // never the same press twice
limelight.on('press', ({ x, y }) => { const at = document.elementFromPoint(x, y), hue = at?.closest('.pickable'); if (hue) { hue.pick(x, y); return; } const vol = at?.closest('.vol'); if (vol) { vol.press(x, y); return; } const b = at?.closest('button'), bar = at?.closest('.bar'); if (b && !b.disabled) { b.click(); saved = b; until = performance.now() + 450; b.animate([{ transform: 'scale(.88)' }, { transform: 'none' }], 220); } else if (bar && s.song.duration) { const r = bar.getBoundingClientRect(); limelight.send('transport', `seek ${(Math.min(1, Math.max(0, (x - r.x) / r.width)) * s.song.duration).toFixed(2)}`); } });
limelight.on('place', (p) => { covered = p.covered; }); setInterval(() => { if (!covered && !aside) box.tick(); }, 250); limelight.send('ready');
