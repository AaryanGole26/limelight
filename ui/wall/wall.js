import { connect } from '../shared/live.js';
import { Art, DEEP } from '../shared/art.js';
await document.fonts.load("700 20px 'JetBrains LL'");
const canvas = document.getElementById('art'), art = new Art(canvas); let covered = false, running = false, last = 0;
const s = await connect((k, v) => { if (k === 'beat') { if (s.settings.glowMotion === 'beat' || DEEP.has(s.settings.coverLook)) art.beat(v); return; } if (k === 'song') show(); wake(); });
const show = () => { if (s.song.cover) { art.set(s.song.cover); canvas.classList.add('on'); } };
limelight.on('place', (p) => { covered = p.covered; wake(); });
function draw(now) {
  if (covered) { running = false; return; }                      // hidden behind an app: rest
  if (now - last < 1000 / s.settings.fps - 2) { requestAnimationFrame(draw); return; }
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (art.render(dt, { ...s.artState(), side: s.beside() && s.settings.lyricsOn ? 1 : 0, raise: s.settings.deskButtons ? 1 : 0 })) requestAnimationFrame(draw); else running = false;
}
function wake() { if (!running) { running = true; last = performance.now() - 16; requestAnimationFrame(draw); } }
show(); wake(); limelight.send('ready');
