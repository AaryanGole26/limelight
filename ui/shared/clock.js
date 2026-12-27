// The clock on the screensaver and in the full-screen player. Its font, look, size, weight and place are its own.
import { FONTS } from './faces.js';
import { glassLetters, lineLetters, onGlass } from './glass.js';
const HOURS = { auto: {}, 12: { hour12: true }, 24: { hourCycle: 'h23' } };
export function clockFace(host, { high = () => innerHeight, room: tells = true } = {}) {
  const date = document.createElement('span'), time = document.createElement('b'); host.replaceChildren(date, time); host.classList.add('face'); let o = null, was = '', singing = false, colours = [], job = 0;
  const root = document.documentElement, size = () => (high() / 100) * (singing ? 12.5 : 19) * o.clockSize * (o.clockPlace === 'top' ? 1 : 0.8);
  async function draw(force) {
    if (!o) return; const now = new Date(), text = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', ...HOURS[o.clockHours] }).replace(/\s?[ap]\.?m\.?/i, ''), day = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }), f = FONTS[o.clockFont === 'same' ? o.font : o.clockFont] || FONTS.bricolage, px = Math.round(size() * (f.k || 1)), key = [text, day, f.name, px, o.clockLook, o.clockWeight, o.clockPlace, o.clockDate, colours.join(), o.glassBlur, o.glassBend, o.glassTint].join('|'); if (key === was && !force) return; was = key; const turn = ++job;
    host.dataset.place = o.clockPlace; date.textContent = f.caps ? day.toUpperCase() : day; date.hidden = !o.clockDate; date.style.fontFamily = f.css; date.style.fontSize = Math.max(13, size() * 0.17) + 'px';
    const font = `${o.clockWeight} ${px}px ${f.css}`; try { await document.fonts.load(font, text); } catch { /* the fallback font */ } if (turn !== job) return;
    time.removeAttribute('style'); time.className = 'look-' + o.clockLook + (f.skin && o.clockLook !== 'glass' && (f.skin !== 'fringe' || o.clockLook === 'plain') ? ' sk-' + f.skin : ''); time.textContent = text; Object.assign(time.style, { font, lineHeight: 1.02, letterSpacing: -0.04 * px + 'px' }); time.style.setProperty('--cell', Math.max(3, Math.round(px * 0.05)) + 'px'); time.style.setProperty('--u', px / 6); time.style.setProperty('--a', colours[0] || '#fff'); time.style.setProperty('--b', colours[1] || '#fff');
    if ((o.clockLook === 'glass' && glassLetters(time, text, font, px, -0.03 * px)) || (o.clockLook === 'outline' && lineLetters(time, text, font, px, -0.03 * px))) { time.style.color = 'transparent'; time.style.fontSize = '0'; } else if (o.clockLook === 'glass') time.className = 'look-plain';
    room();
  }
  /** Tells the page how much room the lyrics must leave. A clock in a corner needs none. */
  const room = () => tells && root.style.setProperty('--clk', o && o.clockPlace === 'top' && host.offsetHeight ? Math.round(host.offsetTop + host.offsetHeight + innerHeight * 0.012) + 'px' : '4vh');
  addEventListener('resize', () => draw()); onGlass(() => draw(true));
  return { sync(settings, sings, c) { o = settings; singing = sings; colours = c || []; draw(); }, tick() { draw(); }, room };
}
