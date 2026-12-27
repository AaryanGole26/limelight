// Colour wheels: hue goes round, strength goes outwards, and the bar below sets how bright it is.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }, clamp = (v) => Math.min(1, Math.max(0, v));
export const toHex = ([h, s, v]) => '#' + [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
export const toHsv = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b); return [d ? ((v === r ? (g - b) / d + 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) / 6 : 0, v ? d / v : 0, v]; };
/** Press or drag. `pick` is also called from outside, for presses on the desktop that Windows kept to itself. */
function grab(e, at, done) {
  const go = (x, y) => { const r = e.getBoundingClientRect(); at((x - r.x) / r.width, (y - r.y) / r.height); }; let on = false; e.classList.add('pickable'); e.pick = (x, y) => { go(x, y); done(); };
  e.onpointerdown = (ev) => { if (ev.button) return; on = true; e.setPointerCapture(ev.pointerId); go(ev.clientX, ev.clientY); ev.preventDefault(); e.focus({ preventScroll: true }); }; e.onpointermove = (ev) => { if (on) go(ev.clientX, ev.clientY); }; e.onpointerup = e.onpointercancel = () => { if (on) { on = false; done(); } };
}
/** One wheel. input(hex) runs while it moves, done() when it is let go. */
export function wheel({ label, value, input, done = () => {} }) {
  let c = toHsv(value), hex = value.toLowerCase(); const dot = make('i'), disc = make('div', { className: 'disc', tabIndex: 0 }, dot), knob = make('i'), light = make('div', { className: 'lum', tabIndex: 0 }, knob), name = make('span', { textContent: label }), code = make('code');
  const draw = () => { const a = c[0] * Math.PI * 2; dot.style.left = 50 + 50 * c[1] * Math.cos(a) + '%'; dot.style.top = 50 + 50 * c[1] * Math.sin(a) + '%'; dot.style.background = hex; disc.style.setProperty('--dark', (1 - c[2]) * 0.88); knob.style.left = c[2] * 100 + '%'; light.style.setProperty('--full', toHex([c[0], c[1], 1])); code.textContent = hex.toUpperCase(); light.setAttribute('aria-valuenow', Math.round(c[2] * 100)); disc.setAttribute('aria-valuetext', hex); };
  const to = (h, s, v) => { c = [h, s, v]; hex = toHex(c); draw(); input(hex); };
  // From black, any colour would stay black, so choosing one also turns the brightness up.
  grab(disc, (x, y) => { const X = x * 2 - 1, Y = y * 2 - 1; to((Math.atan2(Y, X) / Math.PI / 2 + 1) % 1, clamp(Math.hypot(X, Y)), c[2] < 0.06 ? 1 : c[2]); }, () => done()); grab(light, (x) => to(c[0], c[1], clamp(x)), () => done());
  const keys = (e, f) => { e.onkeydown = (ev) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key]; if (!d) return; ev.preventDefault(); ev.stopPropagation(); f(...d); done(); }; }; keys(disc, (a, b) => to((c[0] + a / 72 + 1) % 1, clamp(c[1] + b * 0.04), c[2])); keys(light, (a, b) => to(c[0], c[1], clamp(c[2] + (a + b) * 0.04)));
  for (const [e, n] of [[disc, `${label}: colour`], [light, `${label}: brightness`]]) { e.setAttribute('role', 'slider'); e.setAttribute('aria-label', n); } const el = make('div', { className: 'wheel' }, name, disc, light, code); draw();
  return { el, set(v) { if (v.toLowerCase() === hex) return; hex = v.toLowerCase(); c = toHsv(hex); draw(); } };
}
/** The light's colours. In Album mode the wheels show what the cover gave; touching one makes the colours yours. */
export function lightColours(s, set, done) {
  const seg = make('div', { className: 'seg' }), tabs = [['album', 'Album'], ['two', 'Two colours'], ['custom', 'One colour']].map(([v, n]) => { const b = make('button', { textContent: n, onclick: () => { const now = shown(); set({ glowColor: v, glowOn: true, ...(v !== 'album' && s.settings.glowColor === 'album' ? { glowA: now[0], glowB: now[1] } : {}) }); done?.(); sync(); } }); b.setAttribute('role', 'radio'); b.dataset.v = v; return b; }); seg.append(...tabs); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Light colour');
  const hex6 = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d), shown = () => { const o = s.settings, c = s.colors(); return o.glowColor === 'album' ? [hex6(c[0], o.glowA), hex6(c[1], o.glowB)] : [o.glowA, o.glowB]; };
  const change = (i) => (hex) => { const now = shown(); now[i] = hex; set({ glowOn: true, glowColor: s.settings.glowColor === 'custom' ? 'custom' : 'two', glowA: now[0], glowB: now[1] }); sync(); }, first = shown(), A = wheel({ label: 'First', value: first[0], input: change(0), done }), B = wheel({ label: 'Second', value: first[1], input: change(1), done }), el = make('div', { className: 'mix' }, seg, make('div', { className: 'wheels' }, A.el, B.el));
  function sync() { const v = shown(); A.set(v[0]); B.set(v[1]); for (const b of tabs) b.setAttribute('aria-checked', b.dataset.v === s.settings.glowColor); B.el.hidden = s.settings.glowColor === 'custom'; } sync();
  return { el, sync };
}
let last = '';
/** Several colours sharing one wheel. The one being changed is remembered while the page redraws itself. */
export function swatches(items, get, set, done) {
  let on = items.some(([k]) => k === last) ? last : items[0][0]; const w = wheel({ label: 'Colour', value: get(on), input: (hex) => { set(on, hex); sync(); }, done }), bs = items.map(([k, n]) => { const i = make('i'), b = make('button', { onclick: () => { on = last = k; sync(); } }, i, n); b.k = k; b.i = i; b.setAttribute('role', 'radio'); return b; });
  function sync() { for (const b of bs) { b.i.style.background = get(b.k); b.setAttribute('aria-checked', b.k === on); } w.set(get(on)); } sync(); return make('div', { className: 'mix' }, make('div', { className: 'swatches', role: 'radiogroup' }, ...bs), make('div', { className: 'wheels' }, w.el));
}
