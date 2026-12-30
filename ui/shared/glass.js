// One liquid glass for cards, buttons and the clock. The rim bends what lies behind it, like a thick lens, and the middle stays calm.
// Pages that can see the picture (players, screensaver, the main window) refract it for real. Windows laid over the desktop can't
// look through themselves, so there the glass is tinted with the cover instead (the class "solo" on the page).
const NS = 'http://www.w3.org/2000/svg', clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const look = { blur: 0.12, bend: 0.6, tint: 0.16 }, live = new Set(), made = new Map(); let defs = null, serial = 0;
const svg = (tag, props, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids); return e; };
const solo = () => document.documentElement.classList.contains('solo');

/** How far each point of a rounded pane pushes the light: nothing in the middle, more and more towards the rim, always inwards (what lies outside the pane can't be read). */
function paneMap(w, h, r, rim) {
  const k = Math.min(1, 520 / Math.max(w, h)), W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const X = (i + 0.5) / k - w / 2, Y = (j + 0.5) / k - h / 2, qx = Math.abs(X) - w / 2 + r, qy = Math.abs(Y) - h / 2 + r, ox = Math.max(qx, 0), oy = Math.max(qy, 0), l = Math.hypot(ox, oy), deep = -(l + Math.min(Math.max(qx, qy), 0) - r);
    const t = clamp(1 - deep / rim), a = t ** 2.2; let nx, ny; if (l > 0.001) { nx = (ox / l) * Math.sign(X); ny = (oy / l) * Math.sign(Y); } else if (qx > qy) { nx = Math.sign(X); ny = 0; } else { nx = 0; ny = Math.sign(Y); }
    const q = (j * W + i) * 4; d[q] = 128 - nx * a * 127; d[q + 1] = 128 - ny * a * 127; d[q + 2] = 128; d[q + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c.toDataURL();
}
/** A filter that moves the backdrop by a map. Red bends a little more than blue, which gives the rim its thin rainbow. */
function filter(id, map, w, h, scale, blur) {
  const part = (n, k, m) => [svg('feDisplacementMap', { in: 's', in2: 'm', scale: scale * k, xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + n }), svg('feColorMatrix', { in: 'd' + n, values: m, result: 'c' + n })];
  const f = svg('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, svg('feImage', { href: map, x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'm' }), svg('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: blur, result: 's' }),
    ...part(1, 1.06, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0'), ...part(2, 1, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0'), ...part(3, 0.92, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0'), svg('feBlend', { in: 'c1', in2: 'c2', mode: 'screen', result: 'e' }), svg('feBlend', { in: 'e', in2: 'c3', mode: 'screen' }));
  if (!defs?.isConnected) { defs = svg('svg', { width: 0, height: 0, 'aria-hidden': 'true' }); defs.style.cssText = 'position:absolute;pointer-events:none'; document.body.append(defs); } defs.append(f); return f;
}
function pane(w, h, r) {
  const rim = clamp(Math.min(w, h) / 2, 6, 28), scale = rim * (0.4 + 4 * look.bend), blur = look.blur * 14, key = [w, h, r, scale.toFixed(1), blur.toFixed(2)].join();
  if (!made.has(key)) { const id = 'lg' + serial++; made.set(key, { id, node: filter(id, paneMap(w, h, r, rim), w, h, scale, blur) }); if (made.size > 36) { const [old, v] = made.entries().next().value; made.delete(old); v.node.remove(); } } else { const v = made.get(key); made.delete(key); made.set(key, v); } return made.get(key).id;
}
const css = (e, id) => { const v = `url(#${id}) saturate(1.9)`; if (e.lgv !== v) e.style.backdropFilter = e.lgv = v; };
function dress(e) {
  if (!e.isConnected) return; const w = Math.round(e.offsetWidth), h = Math.round(e.offsetHeight); if (w < 8 || h < 8) return; if (solo() && !e.classList.contains('own')) { if (e.lgv) e.style.backdropFilter = e.lgv = ''; return; }
  const r = Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, w / 2, h / 2); try { css(e, pane(w, h, Math.round(r))); } catch { e.style.backdropFilter = 'blur(14px)'; }
}
const watch = new ResizeObserver((all) => { for (const { target } of all) dress(target); });
/** After the page starts or stops lying over the desktop. */
export function glassAll() { for (const e of live) e.isConnected ? dress(e) : live.delete(e); for (const f of redo) f(); }
/** Turn an element into glass. It keeps up with its own size. */
export function glass(e, cls = '') { e.classList.add('lg'); if (cls) e.classList.add(cls); live.add(e); watch.observe(e); return e; }
/** The three sliders: how frosted, how strongly it bends, how much white is in it. */
export function glassLook({ glassBlur, glassBend, glassTint }) {
  const root = document.documentElement.style; root.setProperty('--lg-tint', glassTint); root.setProperty('--lg-frost', glassBlur); if (look.blur === glassBlur && look.bend === glassBend && look.tint === glassTint) return; Object.assign(look, { blur: glassBlur, bend: glassBend, tint: glassTint });
  for (const v of made.values()) v.node.remove(); made.clear(); for (const e of live) e.isConnected ? dress(e) : live.delete(e); for (const f of redo) f();
}
/** The bright line on every rim turns towards the pointer. */
let light = null, turning = false; const turn = () => { turning = false; for (const e of live) { if (!e.isConnected) { live.delete(e); continue; } const b = e.getBoundingClientRect(); if (b.width) e.style.setProperty('--light', (Math.atan2(light[1] - b.top - b.height / 2, light[0] - b.left - b.width / 2) * (180 / Math.PI) - 90).toFixed(1) + 'deg'); } };
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) addEventListener('pointermove', (e) => { light = [e.clientX, e.clientY]; if (!turning) { turning = true; requestAnimationFrame(turn); } }, { passive: true });
/** A thumb that slides to the chosen button of a group. The page may rebuild the group: the thumb then starts where it last was. */
const spots = new Map(); export function slides(host, key = host.getAttribute('aria-label') || host.id) {
  const t = document.createElement('i'), on = () => [...host.children].find((b) => b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-checked') === 'true'); t.className = 'thumb_'; host.classList.add('slides'); host.prepend(t);
  const put = (soft) => { const b = on(); t.hidden = !b || !b.offsetWidth; if (t.hidden) return; const now = [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight], was = spots.get(key), css = ([x, y, w, h]) => ({ transform: `translate(${x}px,${y}px)`, width: w + 'px', height: h + 'px' }); if (was && was.join() === now.join() && t.style.width) return; Object.assign(t.style, css(now)); spots.set(key, now); if (soft && was && was.join() !== now.join() && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const mid = css([Math.min(was[0], now[0]), now[1], Math.max(was[0] + was[2], now[0] + now[2]) - Math.min(was[0], now[0]), now[3]]); t.animate([css(was), { ...(was[1] === now[1] ? mid : css(now)), offset: 0.42 }, css(now)], { duration: 420, easing: 'cubic-bezier(.3,.9,.3,1)' }); } };
  new MutationObserver(() => put(true)).observe(host, { subtree: true, attributes: true, attributeFilter: ['aria-selected', 'aria-checked'] }); new ResizeObserver(() => requestAnimationFrame(() => put(false))).observe(host); requestAnimationFrame(() => put(true)); return host;
}
const redo = new Set(); export const onGlass = (f) => redo.add(f);

/** Letters cut out of glass, for the clock. Returns false where that isn't possible, so plain letters can be shown. */
export function glassLetters(e, text, font, px, spacing = 0) {
  if (solo()) return false; const pad = Math.ceil(px * 0.14), m = document.createElement('canvas').getContext('2d'); m.font = font; m.letterSpacing = spacing + 'px'; const box = m.measureText(text), w = Math.ceil(box.width) + pad * 2, h = Math.ceil(px * 1.12) + pad * 2; if (w < 8 || w > 6000) return false;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }), base = pad + px * 0.93, draw = () => { x.font = font; x.letterSpacing = spacing + 'px'; x.fillStyle = '#fff'; x.fillText(text, pad, base); }; draw(); const mask = c.toDataURL();
  // A soft copy of the letters is their height. Its slope says which way the light bends, and where the edge shines.
  const soft = document.createElement('canvas'); soft.width = w; soft.height = h; const y = soft.getContext('2d', { willReadFrequently: true }), R = px * 0.045; y.filter = `blur(${R}px)`; y.drawImage(c, 0, 0); const a = y.getImageData(0, 0, w, h).data, sharp = x.getImageData(0, 0, w, h).data, map = x.createImageData(w, h), shine = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = (j * w + i) * 4, at = (u, v) => a[(clamp(j + v, 0, h - 1) * w + clamp(i + u, 0, w - 1)) * 4 + 3], s = Math.max(1, Math.round(R * 0.5)), gx = (at(s, 0) - at(-s, 0)) / 255, gy = (at(0, s) - at(0, -s)) / 255, g = Math.hypot(gx, gy); map.data[q] = 128 + clamp(gx * 1.7, -1, 1) * 127; map.data[q + 1] = 128 + clamp(gy * 1.7, -1, 1) * 127; map.data[q + 2] = 128; map.data[q + 3] = 255;
    const lit = clamp((gx * 0.55 + gy * 0.83) * 2.1), low = clamp(-(gx * 0.5 + gy * 0.86) * 1.5); shine.data[q] = shine.data[q + 1] = shine.data[q + 2] = 255; shine.data[q + 3] = sharp[q + 3] * clamp(lit * 0.9 + low * 0.75 + g * 0.3); }
  y.filter = 'none'; y.putImageData(map, 0, 0); const mapUrl = soft.toDataURL(); y.clearRect(0, 0, w, h); y.putImageData(shine, 0, 0); const shineUrl = soft.toDataURL(); e.lgf?.remove(); const id = 'lt' + serial++; e.lgf = filter(id, mapUrl, w, h, px * (0.10 + 0.42 * look.bend), 0.6 + look.blur * 12);
  Object.assign(e.style, { width: w + 'px', height: h + 'px', margin: `${-pad}px auto`, background: `url(${shineUrl}) 0 0/100% 100% no-repeat,rgba(255,255,255,${(0.2 + look.tint * 0.9).toFixed(3)})`, WebkitMask: `url(${mask}) 0 0/100% 100% no-repeat`, mask: `url(${mask}) 0 0/100% 100% no-repeat`, backdropFilter: `url(#${id}) saturate(1.5) brightness(1.3)` }); return true;
}
/** Only the edge of the letters. A plain text stroke would also show the seams inside them. */
export function lineLetters(e, text, font, px, spacing = 0) {
  const pad = Math.ceil(px * 0.1), c = document.createElement('canvas'), x = c.getContext('2d'); x.font = font; x.letterSpacing = spacing + 'px'; const w = Math.ceil(x.measureText(text).width) + pad * 2, h = Math.ceil(px * 1.12) + pad * 2, d = Math.min(2, devicePixelRatio || 1); if (w < 8 || w > 6000) return false; c.width = w * d; c.height = h * d; x.scale(d, d);
  x.font = font; x.letterSpacing = spacing + 'px'; x.lineJoin = 'round'; x.lineWidth = Math.max(2, px * 0.05); x.strokeStyle = x.fillStyle = '#fff'; x.strokeText(text, pad, pad + px * 0.93); x.globalCompositeOperation = 'destination-out'; x.fillText(text, pad, pad + px * 0.93); Object.assign(e.style, { width: w + 'px', height: h + 'px', margin: `${-pad}px auto`, background: `url(${c.toDataURL()}) 0 0/100% 100% no-repeat`, filter: 'drop-shadow(0 .02em .2em rgba(0,0,0,.4))' }); return true;
}
