// The buttons on the desktop. They sit behind your apps, like the rest of the desktop view.
import { connect } from '../shared/live.js';
import { hud } from '../shared/hud.js';
let box = null, covered = false; const s = await connect((k) => { if (k !== 'beat' && box) box.sync(); }); box = hud(document.getElementById('hud'), s, { dock: true }); box.sync();
limelight.on('place', (p) => { covered = p.covered; }); setInterval(() => { if (!covered) box.tick(); }, 250); limelight.send('ready');
