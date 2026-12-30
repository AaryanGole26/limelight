// The lyric styles. Each one draws purely from the song position, so seeking always lands right.
import { iconsFor } from './icons.js';
import { findPlaces } from './places.js';
import { placeMap } from './map.js';
import { program, rgb } from './glow.js';
import { GLYPHS } from './glyphs.js';
import { more } from './styles-more.js';
import { show } from './styles-show.js';
import { FONTS, ownColours, loadFor, faceFor } from './faces.js';
import { chars, count, rightward, scriptOf } from './script.js';
import { glass } from './glass.js';
export { FONTS, ownColours };

let plainIcons = true;                                           // one-colour icons, or emoji
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const out3 = (x) => 1 - (1 - clamp(x)) ** 3;
const inOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
const back = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const LEAD = 0.18, FADE = 0.32;
/** Hides the part of a word that is still to come. Lines like Arabic fill up from the right. */
const side = (line, hidden, before, over = 30) => (line.rtl ? `inset(-${over}% ${before}% -${over}% ${hidden}%)` : `inset(-${over}% ${hidden}% -${over}% ${before}%)`);
const NS = 'http://www.w3.org/2000/svg';
/** While a line is built, its parts take the direction it is written in. */
let facing = ''; const turn = (line) => { facing = line?.rtl ? 'rtl' : ''; }, face = (line, make) => { const was = facing; facing = line?.rtl ? 'rtl' : ''; try { return make(); } finally { facing = was; } };
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (facing) e.dir = facing;
  if (text != null && plainIcons && GLYPHS[text] && / ic|^ic/.test(cls)) { const v = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); v.setAttribute('viewBox', '0 0 256 256'); p.setAttribute('d', GLYPHS[text]); v.append(p); e.append(v); e.classList.add('gl'); }
  else if (text != null) e.textContent = text; if (parent) parent.append(e); return e; };
const paths = new Map();
/** Canvas text with its icon beside it. */
function label(x, text, ic, X, Y, fs) {
  if (!ic || !plainIcons || !GLYPHS[ic]) { x.fillText(text + (ic ? ' ' + ic : ''), X, Y); return; }
  if (!paths.has(ic)) paths.set(ic, new Path2D(GLYPHS[ic])); const al = x.textAlign, tw = x.measureText(text).width, all = tw + fs * 1.15, left = al === 'center' ? X - all / 2 : al === 'right' ? X - all : X, top = x.textBaseline === 'middle' ? Y - fs * 0.5 : x.textBaseline === 'top' ? Y - fs * 0.06 : Y - fs * 0.84;
  x.textAlign = 'left'; x.fillText(text, left, Y); x.textAlign = al; x.save(); x.translate(left + tw + fs * 0.2, top); x.scale(fs / 256, fs / 256); x.fill(paths.get(ic)); x.restore();
}
const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Shared handling for styles that keep a few lines on screen at once. */
class Lines {
  constructor(stage, before, after) { this.s = stage; this.before = before; this.after = after; this.nodes = new Map(); }
  frame(t, i) {
    const a = Math.max(0, i - this.before), b = Math.min(this.s.lines.length - 1, i + this.after);
    for (const [k, n] of this.nodes) if (k < a || k > b) { n.el.remove(); this.nodes.delete(k); }
    for (let k = a; k <= b; k++) {
      let n = this.nodes.get(k);
      if (!n) { n = face(this.s.lines[k], () => this.build(this.s.lines[k], k)); n.line = this.s.lines[k]; this.nodes.set(k, n); this.s.keep(n.el, this.stay); }
      this.paint(n, t, k, k - i);
    }
  }
  inOut(line, t) { return { enter: (t - (line.start - LEAD)) / FADE, leave: (t - line.out) / FADE }; }
}
/** Vertical anchor: how far down the screen the lyrics sit. */
const anchor = { top: 0.2, middle: 0.5, bottom: 0.8 };

class Sweep extends Lines {
  constructor(s) { super(s, 1, 1); this.stay = true; }
  build(line) {
    const n = el('div', 'n', this.s.root), row = el('div', 'row shadow', n);
    const words = line.words.map((w) => { const x = el('span', 'w', row); el('span', 'lo', x, w.text); const hi = el('span', 'hi', x, w.text);
      const ic = this.s.icon(w); if (ic) el('span', 'ic', row, ic); if (!w.glue) row.append(' '); return { x, hi, w }; });
    n.style.fontSize = '5em'; const h = row.offsetHeight / this.s.unit;       // height in screen units at full size
    return { el: n, row, words, h };
  }
  paint(n, t, k, rel) {
    const { enter, leave } = this.inOut(n.line, t), e = out3(enter), l = out3(leave * 1.7), tall = Math.max(n.h, this.nodes.get(k - 1)?.h || 0), em = this.s.unit / this.s.h, y = Math.max(Math.min(this.s.y, 1 - (tall * 1.25 + 2.2) * em), (tall / 2 + 1) * em);   // room for the line that waits below
    const next = clamp(enter + 1.2), waiting = t < n.line.start - LEAD;
    // The line to come waits underneath, small and faint, then rises into place.
    const prev = this.s.lines[k - 1];
    const soon = waiting && prev && n.line.start - prev.end < 2.5 ? 1 : 0;
    const size = 3.5 + 1.5 * e, below = ((prev ? this.nodes.get(k - 1)?.h : 0) || n.h) / 2 + n.h * 0.35 + 1.6, off = (1 - e) * below - l * n.h * 0.6;
    n.el.style.top = y * 100 + '%'; n.el.style.fontSize = size + 'em';
    n.el.style.transform = `translateY(calc(-50% + ${off / size}em))`;
    n.row.style.color = waiting ? 'var(--second)' : ''; n.el.style.opacity = waiting ? (rel === 1 ? 0.42 * soon * clamp((t - (prev ? prev.start : 0)) / 0.5) : 0) : clamp(0.42 * soon + e) * (1 - l) ** 2 * next;
    for (const { x, hi, w } of n.words) {
      const p = clamp((t - w.start) / (w.end - w.start));
      hi.style.clipPath = side(n.line, (1 - p) * 100, 0);
      x.style.transform = `translateY(${-0.05 * Math.sin(Math.PI * clamp((t - w.start) / 0.45))}em)`;
    }
  }
}
class Stack extends Lines {
  constructor(s) { super(s, 1, 0); }
  build(line, k) {
    const n = el('div', 'n', this.s.root), groups = [];
    for (let i = 0; i < line.words.length;) {               // two or three words per screen, never a lone leftover
      const left = line.words.length - i, take = left === 4 ? 2 : Math.min(3, left);
      const ws = line.words.slice(i, i + take); i += take;
      const col = el('div', 'col shadow' + ((k + groups.length) % 2 ? ' flip' : ''), n);
      const items = ws.map((w, j) => { const x = el('div', 'w', col); const len = Math.max(3, count(w.text)); x.style.fontSize = clamp(34 / len, 4.6, j === ws.length - 1 ? 10 : 7.5) + 'em'; x.append(w.text); const ic = this.s.icon(w); if (ic) { const q = el('span', 'ic', x, ic); q.style.fontSize = '.7em'; } return { x, w }; });
      groups.push({ col, items, from: ws[0].start, to: 0 });
      col.style.position = 'absolute';
    }
    groups.forEach((g, i) => { g.to = i + 1 < groups.length ? groups[i + 1].from - 0.08 : line.out; });
    return { el: n, groups };
  }
  paint(n, t) {
    n.el.style.top = this.s.y * 100 + '%';
    for (const g of n.groups) {
      const l = out3((t - g.to) / 0.2), live = t > g.from - 0.05 && l < 1; g.col.style.visibility = live ? 'visible' : 'hidden'; if (!live) continue;
      g.col.style.transform = `translateY(-50%) translateY(${-l * 0.6}em) scale(${1 + 0.02 * this.s.beat})`; g.col.style.opacity = 1 - l;
      g.items.forEach(({ x, w }, i) => { const p = (t - w.start + 0.05) / 0.26; x.style.transform = `translateY(${(1 - out3(p)) * 0.35}em) scale(${0.7 + 0.3 * back(p)})`; x.style.opacity = clamp(p * 2.5); x.style.color = i === g.items.length - 1 ? 'var(--accent)' : ''; });
    }
  }
}
class Punch extends Lines {
  constructor(s) { super(s, 1, 0); }
  build(line) {
    const n = el('div', 'n', this.s.root);
    const words = line.words.map((w) => { const x = el('div', 'w shadow', n); x.style.fontSize = clamp(62 / Math.max(3, count(w.text)), 6, 15) + 'em'; const ic = this.s.icon(w); if (ic) { const q = el('span', 'ic', x, ic); q.style.fontSize = '.55em'; } el('span', '', x, w.text); return { x, w }; });
    return { el: n, words };
  }
  paint(n, t, k) {
    n.el.style.top = this.s.y * 100 + '%';
    n.words.forEach(({ x, w }, i) => {
      const to = i + 1 < n.words.length ? n.words[i + 1].w.start : n.line.out, live = t >= w.start - 0.04 && t < to; x.style.visibility = live ? 'visible' : 'hidden'; if (!live) return;
      const p = out3((t - w.start + 0.04) / 0.2), slow = (t - w.start) * 0.035, tilt = (rand(k * 31 + i) - 0.5) * 5;
      x.style.transform = `translate(-50%,-50%) scale(${1.32 - 0.32 * p + slow + 0.03 * this.s.beat}) rotate(${tilt * (1 - p)}deg)`; x.style.opacity = clamp(p * 2); x.style.color = i % 3 === 2 ? 'var(--accent)' : '';
    });
  }
}
class Focus extends Lines {
  constructor(s) { super(s, 1, 0); }
  build(line) { const n = el('div', 'n', this.s.root), row = el('div', 'row shadow', n); n.style.fontSize = '5.2em';
    const words = line.words.map((w) => { const x = el('span', 'w', row, w.text); const ic = this.s.icon(w); if (ic) el('span', 'ic', x, ic); if (!w.glue) row.append(' '); return { x, w }; }); return { el: n, words }; }
  paint(n, t) {
    const l = inOut((t - n.line.out) / 0.55); n.el.style.top = this.s.y * 100 + '%'; n.el.style.transform = `translateY(-50%) scale(${1 + 0.02 * clamp((t - n.line.start) / 6) + l * 0.04})`; n.el.style.opacity = 1 - l;
    for (const { x, w } of n.words) { const p = out3((t - w.start + 0.12) / 0.5), b = (1 - p) * 0.28 + l * 0.2; x.style.filter = b > 0.004 ? `blur(${b}em)` : 'none'; x.style.opacity = p; x.style.transform = `scale(${1.16 - 0.16 * p})`; }
  }
}
class Chat {
  constructor(s) { this.s = s; this.feed = el('div', 'feed', s.root); this.feed.style.fontSize = Math.min(2.05 * s.unit, (s.w * 0.92) / 22) + 'px'; this.nodes = new Map(); }
  frame(t, i) {
    const a = Math.max(0, i - 3); for (const [k, n] of this.nodes) if (k < a || k > i) { n.b.remove(); this.nodes.delete(k); }
    for (let k = a; k <= i; k++) {
      const line = this.s.lines[k]; let n = this.nodes.get(k);
      if (!n) face(line, () => { const b = this.s.glass(el('div', 'b' + (Math.floor(k / 2) % 2 ? ' me' : ''))), say = el('div', 'say', b); const w = line.words.map((x) => { const e = el('span', '', say, x.text + (x.glue ? '' : ' ')); const ic = this.s.icon(x); if (ic) { el('span', 'ic', e, ic); e.append(' '); } return { e, x }; }); n = { b, w }; const after = [...this.nodes.keys()].filter((q) => q > k).sort((p, q) => p - q)[0]; after == null ? this.feed.append(b) : this.nodes.get(after).b.before(b); this.nodes.set(k, n); });
      n = this.nodes.get(k);
      const p = (t - line.start + LEAD) / 0.3, old = i - k;
      n.b.style.transform = `translateY(${(1 - out3(p)) * 1.2}em) scale(${0.8 + 0.2 * back(p)})`; n.b.style.opacity = clamp(p * 2) * [1, 0.86, 0.6, 0.28][old] * (this.s.quiet(t, i));
      for (const { e, x } of n.w) e.style.opacity = t >= x.start - 0.05 ? 1 : 0.36;
    }
    this.place();
  }
  place() { const s = this.s, f = this.feed.style, H = this.feed.offsetHeight, lo = s.h * 0.03, most = s.h * 0.94; f.scale = H > most ? (most / H).toFixed(3) : ''; f.transformOrigin = '50% 0'; f.top = clamp(s.y * s.h - Math.min(H, most) / 2, lo, Math.max(lo, s.h * 0.97 - Math.min(H, most))) + 'px'; }
}
class Terminal {
  constructor(s) { this.s = s; this.box = el('div', 'box', s.root); s.place(this.box, 27, 11, 1.75); s.glass(this.box, 'dim'); this.rows = Array.from({ length: 4 }, () => { const r = el('div', 'r', this.box); return { r, no: el('i', '', r), tx: Object.assign(el('span', 'say', r), { dir: 'auto' }) }; }); this.cur = el('span', 'cur'); }
  frame(t, i) {
    this.box.style.opacity = this.s.quiet(t, i);
    this.rows.forEach((row, j) => {
      const k = i - 3 + j, line = this.s.lines[k], now = j === 3; row.r.style.opacity = now ? 1 : 0.3 + j * 0.13;
      if (!line) { row.no.textContent = '\u00a0'; row.tx.textContent = ''; if (now) row.tx.append(this.cur); return; }
      const ic = (w) => { const q = this.s.icon(w); return q ? ' ' + q : ''; }; let s = now ? '' : line.words.map((w) => w.text + ic(w) + (w.glue ? '' : ' ')).join('').trim();
      if (now) s = line.words.map((w) => { const c = chars(w.text), p = clamp((t - w.start) / Math.min(w.end - w.start, 0.05 * c.length + 0.05)); return p <= 0 ? '' : c.slice(0, Math.ceil(p * c.length)).join('') + (p >= 1 ? ic(w) + (w.glue ? '' : ' ') : ''); }).join('');
      const m = Math.floor(line.start / 60), stamp = `${m}:${String(Math.floor(line.start % 60)).padStart(2, '0')}`; if (row.no.textContent !== stamp) row.no.textContent = stamp;
      if (row.tx.firstChild?.nodeType !== 3) { row.tx.textContent = ''; row.tx.prepend(document.createTextNode('')); }
      if (row.tx.firstChild.data !== s) row.tx.firstChild.data = s;
      if (now) { if (this.cur.parentNode !== row.tx) row.tx.append(this.cur); this.cur.style.opacity = (t * 1.8) % 1 < 0.55 || t < line.words.at(-1).end ? 1 : 0; }
    });
    const tall = this.box.offsetHeight; if (tall !== this.tall) { this.tall = tall; this.s.center(this.box, tall); }
  }
}
class Reel extends Lines {
  // A split-flap board, as in old stations: every letter has its own flap, which turns through a few others before it stops.
  constructor(s) { super(s, 1, 0); }
  build(line, k) { const n = el('div', 'n', this.s.root), row = el('div', 'row', n); n.style.fontSize = '5em'; let q = 0; const pool = chars(line.words.map((w) => w.text).join('')).filter((c) => /[\p{L}\p{N}]/u.test(c));
    const words = line.words.map((w) => { const x = el('span', 'w', row), cs = chars(w.text).map((c) => { const tile = el('span', 'flap', x), size = el('span', 'sz', tile, c), i = q++; const up = el('b', 'a', tile, c), low = el('b', 'z', tile, c); return { tile, size, up, low, c, was: null, r: rand(k * 97 + i), mix: [1, 2, 3, 4].map((m) => pool[Math.floor(rand(k * 31 + i * 7 + m) * pool.length)] || c).map((m) => (rightward(c) ? c : m)) }; }); const ic = this.s.icon(w); if (ic) { const tile = el('span', 'flap', x); cs.push({ tile, pic: el('span', 'ic', tile, ic), r: 0.5 }); } if (!w.glue) row.append(' '); return { w, cs }; }); return { el: n, words }; }
  paint(n, t) {
    n.el.style.top = this.s.y * 100 + '%'; n.el.style.transform = 'translateY(-50%)'; const l = inOut((t - n.line.out) / 0.3), here = clamp((t - n.line.start + LEAD) / 0.25); n.el.style.opacity = here * (1 - l);
    for (const { w, cs } of n.words) cs.forEach((f, i) => { const p = (t - w.start + 0.10 - i * 0.03) / (0.3 + f.r * 0.14), step = Math.floor(clamp(p) * 5), done = p >= 1, turn = done || p <= 0 ? 0 : (clamp(p) * 5) % 1; f.tile.style.setProperty('--on', p > 0 ? 1 : 0.42); if (!f.up) { f.pic.style.opacity = p > 0 ? 1 : 0; f.pic.style.transform = p > 0 && p < 1 ? `rotateX(${((1 - out3(p)) * 80).toFixed(1)}deg)` : 'none'; return; }
      const now = p <= 0 ? '' : done ? f.c : f.mix[Math.min(3, step)]; if (f.was !== now) f.up.textContent = f.low.textContent = f.was = now; f.up.style.transform = turn ? `rotateX(${(-70 * (1 - turn)).toFixed(1)}deg)` : 'none'; const fresh = clamp(1 - (t - w.start - 0.35) / 0.7); f.tile.style.color = p > 0 && fresh > 0 ? `color-mix(in oklab,var(--accent) ${Math.round(fresh * 100)}%,var(--text))` : ''; });
  }
}
class Wall extends Lines {
  constructor(s) { super(s, 4, 0); this.tilt = el('div', 'tilt', s.root); this.slab = el('div', 'slab', this.tilt); this.tilt.style.fontSize = '4.6em'; this.tops = []; this.cam = null; }
  build(line, k) { const l = el('div', 'l shadow', this.slab); const words = line.words.map((w) => { const x = el('span', 'w', l); const cs = chars(w.text).map((c) => el('span', 'w', x, c)); const ic = this.s.icon(w); if (ic) cs.push(el('span', 'w ic', x, ic)); if (!w.glue) l.append(' '); return { w, cs }; });
    const fs = parseFloat(getComputedStyle(this.slab).fontSize) || 1; const h = l.offsetHeight / fs + 0.16; const before = this.tops[k - 1]; this.tops[k] = { top: before ? before.top + before.h : 0, h }; l.style.top = this.tops[k].top + 'em'; return { el: l, words }; }
  frame(t, i) {
    super.frame(t, i); const here = this.tops[i], prev = this.tops[i - 1] || here; if (!here) return;
    const p = inOut((t - this.s.lines[i].start + LEAD) / 0.7), a = prev.top + prev.h / 2, b = here.top + here.h / 2, y = a + (b - a) * p;
    const sway = Math.sin(t * 0.21) * 8; this.tilt.style.top = this.s.y * 100 + '%'; this.tilt.style.opacity = this.s.quiet(t, i);
    this.tilt.style.transform = `rotateY(${-18 + sway}deg) rotateX(${16 + Math.sin(t * 0.17) * 4}deg) rotateZ(${-4 + sway * 0.15}deg)`;
    this.slab.style.transform = `translateY(${-y}em)`;
  }
  paint(n, t, k, rel) { n.el.style.opacity = [0.16, 0.3, 0.46, 0.66, 1][rel + 4] ?? 0;
    for (const { w, cs } of n.words) cs.forEach((c, i) => { const p = (t - w.start - (i / cs.length) * Math.min(0.25, w.end - w.start) + 0.05) / 0.2; c.style.opacity = clamp(p * 2); c.style.transform = `translateZ(${(1 - out3(p)) * 1.6}em) scale(${0.6 + 0.4 * back(p)})`; c.style.color = rel === 0 && t < w.end + 0.12 && t >= w.start - 0.05 ? 'var(--accent)' : ''; }); }
}
class Cascade extends Lines {
  // Words step down the screen, each at its own size and offset. The longest one gets a solid block.
  constructor(s) { super(s, 1, 0); this.stay = 'free'; }   // it scrolls along by itself
  build(line, k) {
    const n = el('div', 'n', this.s.root), col = el('div', 'col shadow', n); n.style.fontSize = '3.3em';
    const long = line.words.reduce((a, w, i, L) => (w.text.length > L[a].text.length ? i : a), 0);
    const words = line.words.map((w, i) => { const r = rand(k * 17 + i), x = el('div', 'w' + (i === long ? ' block' : ''), col, w.text); const ic = this.s.icon(w); if (ic) el('span', 'ic', x, ic); x.style.fontSize = 0.82 + r * 0.75 + 'em'; return { x, w, dx: (rand(k * 29 + i) - 0.5) * 2.6, rot: (rand(k * 41 + i) - 0.5) * 9 }; });
    const u = this.s.unit * 3.3; for (const q of words) q.mid = (q.x.offsetTop + q.x.offsetHeight / 2) / u; return { el: n, col, words };
  }
  paint(n, t) {
    const l = inOut((t - n.line.out) / 0.4); let y = n.words[0].mid; n.words.forEach((q, i) => { if (i) y += (q.mid - n.words[i - 1].mid) * inOut((t - q.w.start + 0.15) / 0.35); });
    n.el.style.top = this.s.y * 100 + '%'; n.col.style.transform = `rotateY(${Math.sin(t * 0.45) * 16}deg) rotateX(${7 + Math.sin(t * 0.31) * 6}deg) rotateZ(${Math.sin(t * 0.23) * 2}deg) translateY(${-y - l * 0.8}em)`; n.col.style.transformOrigin = '50% 0'; n.el.style.opacity = 1 - l;
    n.words.forEach(({ x, w, dx, rot, mid }) => { const p = (t - w.start + 0.06) / 0.28, far = clamp((y - mid) / 5); x.style.opacity = clamp(p * 2.5) * (1 - far * 0.85); x.style.transform = `translate(${dx}em,${(1 - out3(p)) * -0.5}em) rotate(${rot}deg) scale(${0.75 + 0.25 * back(p)})`; });
  }
}
class Lens extends Lines {
  // Three words at a time seen through a round lens: letters swell in the middle and bend at the rim.
  constructor(s) { super(s, 1, 0); }
  build(line) {
    const n = el('div', 'n', this.s.root), groups = []; n.style.fontSize = '5.4em';
    for (let i = 0; i < line.words.length;) { const left = line.words.length - i, take = left === 4 ? 2 : Math.min(3, left), ws = line.words.slice(i, i + take); i += take; const col = el('div', 'col shadow', n);
      const cs = [], bars = []; for (const w of ws) { const r = el('div', 'rw', col); bars.push({ b: el('i', 'hl', r), w }); const g = chars(w.text), ic = this.s.icon(w); g.forEach((c) => cs.push({ c: el('span', 'c', r, c), w })); if (ic) cs.push({ c: el('span', 'c ic', r, ic), w }); } groups.push({ col, cs, bars, from: ws[0].start }); }
    const u = this.s.unit * 5.4;
    groups.forEach((g, i) => { g.to = i + 1 < groups.length ? groups[i + 1].from - 0.06 : line.out; const W = g.col.offsetWidth, H = g.col.offsetHeight; for (const q of g.cs) { const p = q.c.parentElement; q.x = (q.c.offsetLeft + q.c.offsetWidth / 2 - W / 2) / u; q.y = (p.offsetTop + p.offsetHeight / 2 - H / 2) / u; } g.R = Math.max(1.9, ...g.cs.map((q) => Math.hypot(q.x, q.y))) * 1.08; });
    return { el: n, groups };
  }
  paint(n, t) {
    n.el.style.top = this.s.y * 100 + '%';
    for (const g of n.groups) {
      const l = out3((t - g.to) / 0.22), live = t > g.from - 0.06 && l < 1; g.col.style.visibility = live ? 'visible' : 'hidden'; if (!live) continue; g.col.style.opacity = 1 - l; g.col.style.transform = `translate(-50%,-50%) scale(${1 + l * 0.15})`;
      const k = 0.62 + 0.16 * this.s.beat + 0.06 * Math.sin(t * 1.4), cx = Math.sin(t * 0.7) * 0.35, cy = Math.cos(t * 0.9) * 0.2;
      for (const { b, w } of g.bars) { const on = clamp((t - w.start) / 0.16), off = clamp((t - Math.max(w.end, w.start + 0.35)) / 0.2); b.style.transform = `perspective(9em) rotateX(${-16 + 6 * Math.sin(t)}deg) scale(${(0.86 + 0.14 * out3(on)) * 1.08},${1 - off})`; b.style.opacity = on * (1 - off); }
      for (const { c, w, x, y } of g.cs) { const p = (t - w.start + 0.05) / 0.24, X = x - cx, Y = y - cy, r = Math.min(1, Math.hypot(X, Y) / g.R), m = 1 - r * r, z = 0.76 + k * 0.85 * m, pull = k * 0.3 * m; c.style.transform = `translate(${X * pull}em,${Y * pull}em) rotate(${clamp(X * Y * 6, -16, 16)}deg) skewX(${clamp(-X * Y * 5, -12, 12)}deg) scale(${z * (0.6 + 0.4 * back(p))})`; c.style.opacity = clamp(p * 2.4); c.style.color = t >= w.start && t < Math.max(w.end, w.start + 0.35) + 0.08 ? 'var(--on-accent)' : ''; c.style.textShadow = c.style.color ? 'none' : ''; }
    }
  }
}
class Branch {
  // The song grows along one long stem. Every word sprouts its own twig.
  constructor(s) { this.s = s; this.c = el('canvas', '', s.root); this.x = this.c.getContext('2d'); this.all = s.lines.flatMap((l) => l.words).map((w, i) => ({ w, i, slot: i % 4 })); }
  frame(t) {
    const { w: W, h: H, unit: u } = this.s, dpr = Math.min(1.5, devicePixelRatio || 1), x = this.x; if (this.c.width !== Math.round(W * dpr)) { this.c.width = Math.round(W * dpr); this.c.height = Math.round(H * dpr); } x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const css = getComputedStyle(this.s.root), ink = css.getPropertyValue('--text').trim(), acc = css.getPropertyValue('--accent').trim(), v = 12 * u, X0 = W * 0.7, Y = this.s.y * H; const y = (T) => Y + (Math.sin(T * 0.9) * 2.6 + Math.sin(T * 0.37 + 1) * 2.2) * u, px = (T) => X0 + (T - t) * v; const fade = (X) => clamp((X - W * 0.06) / (W * 0.14));
    x.shadowColor = `rgba(0,0,0,${this.s.shade})`; x.shadowBlur = u * 0.9 * dpr; x.lineCap = 'round'; const from = t - (X0 - W * 0.06) / v; const g = x.createLinearGradient(W * 0.06, 0, W * 0.22, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, ink); x.strokeStyle = g; x.lineWidth = 0.3 * u; x.beginPath(); for (let T = from; T <= t; T += 0.06) x.lineTo(px(T), y(T)); x.lineTo(px(t), y(t)); x.stroke();
    x.font = `640 ${2.7 * u}px ${this.s.font}`; x.textAlign = 'center';
    for (const { w, i, slot } of this.all) { if (w.start > t || w.start < from) continue; const X = px(w.start), y0 = y(w.start), p = (t - w.start) / 0.4, e = back(p), up = slot % 2 ? 1 : -1, len = (slot < 2 ? 5.2 : 10.4) * u * e, lean = (rand(i) - 0.5) * 3 * u, tx = X + lean, ty = y0 + up * len; const now = t < w.end + 0.1; x.globalAlpha = fade(X) * clamp(p * 3);
      x.strokeStyle = ink; x.lineWidth = 0.18 * u; x.beginPath(); x.moveTo(X, y0); x.quadraticCurveTo(X + lean * 0.1, y0 + up * len * 0.6, tx, ty); x.stroke(); x.fillStyle = now ? acc : ink; x.beginPath(); x.arc(tx, ty, (0.45 + (now ? 0.35 : 0)) * u, 0, 7); x.fill(); x.textBaseline = up < 0 ? 'alphabetic' : 'top'; const ic = this.s.icon(w); label(x, w.text, ic, tx, ty + up * 1.1 * u, 2.7 * u); }
    x.globalAlpha = 1; x.fillStyle = acc; x.beginPath(); x.arc(px(t), y(t), (0.7 + 0.5 * this.s.beat) * u, 0, 7); x.fill();
  }
}
class Web extends Lines {
  // A spider spins one web per line and stops at each word.
  constructor(s) { super(s, 1, 0); }
  build(line, k) { const c = el('canvas', '', this.s.root), { w: W, h: H, unit: u } = this.s, dpr = Math.min(1.5, devicePixelRatio || 1); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const n = line.words.length, N = Math.max(8, n), a0 = -Math.PI * 0.86 + rand(k) * 0.2, R = Array.from({ length: N }, (_, i) => (15.5 + rand(k * 13 + i) * 3) * u);
    const cy = clamp(this.s.y * H, 24 * u, H - 24 * u); return { el: c, x: c.getContext('2d'), dpr, N, a: (i) => a0 + (i / N) * Math.PI * 2, R, cx: W / 2, cy }; }
  paint(n, t) {
    const { x, N, a, R, cx, cy, line } = n, { w: W, h: H, unit: u } = this.s; x.setTransform(n.dpr, 0, 0, n.dpr, 0, 0); x.clearRect(0, 0, W, H); const l = inOut((t - line.out) / 0.4); if (l >= 1) return; x.globalAlpha = 1 - l; const css = getComputedStyle(this.s.root), ink = css.getPropertyValue('--text').trim(), acc = css.getPropertyValue('--accent').trim();
    const L = line.words, end = L.at(-1).end, prog = clamp((t - line.start + LEAD) / Math.max(0.6, end - line.start)); const sway = Math.sin(t * 0.8) * 0.02, at = (i, f) => [cx + Math.cos(a(i) + sway) * R[((i % N) + N) % N] * f * 1.5, cy + Math.sin(a(i) + sway) * R[((i % N) + N) % N] * f + (1 - f) * 0.6 * u];
    x.shadowColor = `rgba(0,0,0,${this.s.shade})`; x.shadowBlur = u * n.dpr; x.strokeStyle = ink; x.lineCap = 'round'; x.lineWidth = 0.14 * u; const spokes = out3((t - line.start + LEAD) / 0.6); x.globalAlpha = 0.75 * (1 - l); x.beginPath(); for (let i = 0; i < N; i++) { x.moveTo(cx, cy); const [X, Y] = at(i, spokes); x.lineTo(X, Y); } x.stroke();
    const turns = 5, total = turns * N * prog; x.lineWidth = 0.1 * u; x.beginPath(); for (let s = 0; s < total; s++) { const f0 = 0.16 + (s / (turns * N)) * 0.76, f1 = 0.16 + ((s + 1) / (turns * N)) * 0.76, [X0, Y0] = at(s, f0), [X1, Y1] = at(s + 1, f1), e = Math.min(1, total - s), mx = (X0 + X1) / 2 + (cx - (X0 + X1) / 2) * 0.1, my = (Y0 + Y1) / 2 + (cy - (Y0 + Y1) / 2) * 0.1; x.moveTo(X0, Y0); if (e >= 1) x.quadraticCurveTo(mx, my, X1, Y1); else x.lineTo(X0 + (X1 - X0) * e, Y0 + (Y1 - Y0) * e); } x.stroke();
    x.font = `680 ${3 * u}px ${this.s.font}`; x.textBaseline = 'middle'; let sx = cx, sy = cy, sa = 0;
    L.forEach((w, i) => { const p = (t - w.start + 0.05) / 0.25, [X, Y] = at(i, 1.0), go = inOut((t - w.start + 0.22) / 0.24); sa = go > 0 ? Math.atan2(Y - sy, X - sx) : sa; sx += (X - sx) * go; sy += (Y - sy) * go; if (p <= 0) return; const c = Math.cos(a(i)); x.globalAlpha = clamp(p * 2) * (1 - l); x.textAlign = c > 0.35 ? 'left' : c < -0.35 ? 'right' : 'center'; x.fillStyle = t < w.end + 0.1 ? acc : ink; const ic = this.s.icon(w); label(x, w.text, ic, X + c * 2 * u, Y + Math.sin(a(i)) * 2.4 * u, 3 * u); });
    x.globalAlpha = 1 - l; x.save(); x.translate(sx, sy); x.rotate(sa + Math.PI / 2); x.fillStyle = acc; x.strokeStyle = acc; x.lineWidth = 0.24 * u; const b = 1 + 0.25 * this.s.beat; x.beginPath(); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const k = (i - 1.5) * 0.75 * u, q = Math.sin(t * 16 + i * 2 + s) * 0.22 * u; x.moveTo(0, k * 0.3); x.lineTo(s * 1.25 * u * b, k + q - 0.35 * u); x.lineTo(s * 2 * u * b, k * 1.7 + q); } x.stroke(); x.beginPath(); x.ellipse(0, 0.75 * u, 0.72 * u * b, 0.95 * u * b, 0, 0, 7); x.fill(); x.beginPath(); x.arc(0, -0.45 * u, 0.5 * u, 0, 7); x.fill(); x.restore(); x.globalAlpha = 1;
  }
}
class Poster {
  // The whole verse as a block of capitals, every line stretched to the same width.
  constructor(s) { this.s = s; this.box = el('div', 'sheet shadow', s.root); this.box.style.fontSize = '2.9em'; this.roll = el('div', 'roll', this.box); this.nodes = new Map(); }
  frame(t, i) {
    const a = Math.max(0, i - 4), b = Math.min(this.s.lines.length - 1, i + 3), H = 1.32; for (const [k, n] of this.nodes) if (k < a || k > b) { n.r.remove(); this.nodes.delete(k); }
    const p = inOut((t - this.s.lines[i].start + LEAD) / 0.45), pos = Math.max(0, i - 1 + p); this.box.style.top = this.s.y * 100 + '%'; this.box.style.opacity = this.s.quiet(t, i); this.roll.style.transform = `translateY(${-pos * H}em)`;
    for (let k = a; k <= b; k++) { let n = this.nodes.get(k); if (!n) { const line = this.s.lines[k]; turn(line); const r = el('div', 'rowl', this.roll); r.style.top = k * H - H / 2 + 'em'; const len = line.words.reduce((q, w) => q + count(w.text) + 1, 0); r.style.setProperty('--k', clamp(33 / len, 0.55, 1)); if (len < 9) r.classList.add(k % 2 ? 'right' : 'left'); const words = line.words.map((w) => { const x = el('span', 'w', r), cs = chars(w.text.toUpperCase()).map((c) => el('span', 'c', x, c)); const ic = this.s.icon(w); if (ic) cs.push(el('span', 'c ic', x, ic)); return { w, cs }; }); n = { r, words }; this.nodes.set(k, n); turn(); }
      n.r.style.opacity = clamp(1 - Math.abs(k - pos) * 0.2, 0.15, 1); for (const { w, cs } of n.words) cs.forEach((c, j) => { const at = w.start + (j / cs.length) * Math.min(0.3, w.end - w.start), q = (t - at + 0.04) / 0.18; c.style.opacity = 0.2 + 0.8 * clamp(q * 1.6); c.style.transform = q > 0 && q < 1 ? `translateY(${-0.22 * Math.sin(Math.PI * q)}em)` : ''; c.style.fontWeight = q > 0 ? 800 : 500; c.style.color = k === i && q > 0 && t < w.end + 0.1 ? 'var(--accent)' : ''; }); }
  }
}
class Phrases extends Lines {
  constructor(s) { super(s, 1, 0); }
  split(line, max) { const g = []; for (let i = 0; i < line.words.length;) { const left = line.words.length - i, take = left <= max ? left : left === max + 1 ? Math.ceil(left / 2) : max; g.push(line.words.slice(i, i + take)); i += take; } return g; }
  build(line) { const n = el('div', 'n', this.s.root); n.style.fontSize = this.fs + 'em'; const gs = this.split(line, this.max), groups = gs.map((ws) => { const p = el('div', 'ph shadow', n); const words = ws.map((w) => { const x = el('span', 'w', p, w.text); const ic = this.s.icon(w); const i = ic && el('span', 'ic', p, ic); if (!w.glue) p.append(' '); return { x, i, w }; }); return { p, words, from: ws[0].start }; }); groups.forEach((g, i) => { g.to = i + 1 < groups.length ? groups[i + 1].from - 0.1 : line.out; }); return { el: n, groups }; }
}
class Glide extends Phrases {
  // Short phrases slide through, and a band of light crosses the letters.
  constructor(s) { super(s); this.fs = 5.6; this.max = 4; }
  paint(n, t) { n.el.style.top = this.s.y * 100 + '%'; for (const g of n.groups) { const e = out3((t - g.from + 0.16) / 0.55), l = inOut((t - g.to) / 0.34), live = e > 0 && l < 1; g.p.style.visibility = live ? 'visible' : 'hidden'; if (!live) continue; const drift = (t - g.from) * 0.05; g.p.style.transform = `translate(-50%,-50%) translateX(${(1 - e) * 2.4 - drift - l * 2.4}em)`; g.p.style.opacity = clamp(e * 1.4) * (1 - l); const b = (1 - e) * 0.12 + l * 0.14; g.p.style.filter = b > 0.004 ? `blur(${b}em)` : 'none';
    const span = Math.max(0.9, g.to - g.from), lp = ((t - g.from) / span) * 1.5 - 0.25; g.words.forEach(({ x, i, w }, j) => { const at = (j + 0.5) / g.words.length, near = Math.exp(-(((lp - at) / 0.16) ** 2)), p = clamp((t - w.start + 0.08) / 0.2); x.style.opacity = 0.3 + 0.7 * p; x.style.color = `color-mix(in oklab,var(--accent) ${near * 90}%,var(--text))`; x.style.transform = `translateY(${-0.07 * near}em)`; if (i) { i.style.opacity = p; i.style.transform = `scale(${back(p)})`; } }); } }
}
class Alerts {
  // Every line arrives as a notification and pushes the older ones down.
  constructor(s) { this.s = s; this.box = el('div', 'alerts', s.root); s.place(this.box, 23, 18.8, 1.9); this.nodes = new Map(); }
  frame(t, i) {
    const a = Math.max(0, i - 3); for (const [k, n] of this.nodes) if (k < a || k > i) { n.c.remove(); this.nodes.delete(k); }
    this.box.style.opacity = this.s.quiet(t, i); const p = out3((t - this.s.lines[i].start + LEAD) / 0.45);
    for (let k = a; k <= i; k++) { const line = this.s.lines[k]; let n = this.nodes.get(k); if (!n) { turn(line); const c = this.s.glass(el('div', 'card', this.box), 'tinted'), im = el('div', 'im', c); if (this.s.o.cover) im.style.backgroundImage = `url("${this.s.o.cover}")`; const m = el('div', 'm', c), h = el('div', 'h', m); el('b', '', h, this.s.o.title || 'Now singing'); const when = el('span', '', h); const b = el('div', 'tx say', m); const ws = line.words.map((w) => { const x = el('span', '', b, w.text + (w.glue ? '' : ' ')); const ic = this.s.icon(w); if (ic) { el('span', 'ic', x, ic); x.append(' '); } return { x, w }; }); n = { c, ws, when }; this.nodes.set(k, n); turn(); }
      const pos = i - k - (1 - p) * (k === i ? 1 : 1), age = Math.round(t - line.start), dp = Math.max(0, pos); n.when.textContent = age < 3 ? 'now' : age + 's'; n.c.style.transform = `translateY(${pos * 4.75}em) scale(${(k === i ? 0.86 + 0.14 * p : 1) - dp * 0.035})`; n.c.style.opacity = k === i ? p : 1 - dp * 0.27; n.c.style.zIndex = 9 - (i - k); for (const { x, w } of n.ws) x.style.opacity = t > w.start - 0.05 ? 1 : 0.5; }
  }
}
class Scroll {
  // Every line of the song in one column that scrolls along. The line being sung is lit, word by word.
  constructor(s) {
    this.s = s; this.stays = true; this.box = el('div', 'page', s.root); this.list = el('div', 'roll', this.box); this.rows = []; this.at = -1; this.y = null; this.of = [];
    this.box.style.fontSize = Math.min(s.w * 0.07, s.h * 0.062) * (s.o.size || 1) * (s.face.k || 1) + 'px';
    s.lines.forEach((line, k) => {
      const from = k ? s.lines[k - 1].words.at(-1)?.end ?? s.lines[k - 1].end : 0, to = line.start - LEAD; if (to - from > (k ? 7 : 4)) { const e = el('div', 'rest', this.list); this.rows.push({ e, from: k ? from + 1 : 0, to, dots: [0, 1, 2].map(() => el('i', '', e)) }); }
      turn(line); const e = el('div', 'line', this.list), ws = line.words.map((w) => { const x = el('span', '', e, w.text); const ic = s.icon(w); if (ic) el('span', 'ic', x, ic); if (!w.glue) e.append(' '); return { x, w }; }); this.of[k] = this.rows.push({ e, ws }) - 1; turn(); });
    for (const r of this.rows) r.mid = r.e.offsetTop + r.e.offsetHeight / 2;
  }
  frame(t, i, early) {
    const R = this.rows; if (!R.length) return; let at = early ? 0 : this.of[i]; const after = R[at + 1]; if (!early && after?.dots && t > after.from) at++;
    if (at !== this.at) { for (const w of R[this.at]?.ws || []) w.x.style.opacity = ''; this.at = at; R.forEach((r, k) => { r.e.className = (r.dots ? 'rest' : 'line') + (k < at ? ' past' : k === at ? ' now' : ''); }); }
    const now = R[at]; if (now.dots) { const p = (t - now.from) / Math.max(0.1, now.to - now.from); now.dots.forEach((d, k) => { const q = clamp(p * 3 - k); d.style.opacity = 0.3 + 0.7 * q; d.style.transform = `scale(${0.82 + 0.24 * q + 0.07 * Math.sin(t * 2.6 - k * 0.7)})`; }); }
    else for (const { x, w } of now.ws) x.style.opacity = (0.5 + 0.5 * clamp((t - w.start + 0.06) / Math.max(0.14, (w.end - w.start) * 0.8))).toFixed(3);
    const goal = now.mid, far = this.y == null || Math.abs(goal - this.y) > this.s.h * 1.5; this.y = far ? goal : this.y + (goal - this.y) * (1 - Math.exp(-this.s.dt * 5.5)); this.list.style.transform = `translateY(${(this.s.h * (this.s.y < 0.4 ? 0.28 : this.s.y > 0.6 ? 0.62 : 0.44) - this.y).toFixed(2)}px)`;
  }
}
class Payments {
  // The song as a list of payments. A line costs ten dollars a word, and the total climbs as it is sung.
  constructor(s) { this.s = s; this.box = el('div', 'pay', s.root); s.place(this.box, 23, 19.4, 1.9); s.glass(this.box, 'tinted'); const h = el('div', 'top', this.box); el('span', '', h, 'Spent on this song'); this.sum = el('b', '', h); this.list = el('div', 'list', this.box); this.nodes = new Map(); }
  frame(t, i) {
    const a = Math.max(0, i - 3); for (const [k, n] of this.nodes) if (k < a || k > i) { n.r.remove(); this.nodes.delete(k); }
    this.box.style.opacity = this.s.quiet(t, i); let sum = 0; for (let k = 0; k <= i; k++) for (const w of this.s.lines[k].words) if (t >= w.start) sum += 10; const st = '$' + sum.toLocaleString('en-US'); if (this.sum.textContent !== st) this.sum.textContent = st; const p = out3((t - this.s.lines[i].start + LEAD) / 0.4);
    for (let k = a; k <= i; k++) { const line = this.s.lines[k]; let n = this.nodes.get(k); if (!n) { turn(line); const r = el('div', 'row', this.list), o = el('div', 'dot', r, chars(line.text.replace(/[^\p{L}\p{N}]/gu, '') || '?')[0].toUpperCase()); o.style.filter = `hue-rotate(${(k * 47) % 120 - 60}deg)`; const x = el('div', 'tx say', r), ws = line.words.map((w) => { const e = el('span', '', x, w.text + (w.glue ? '' : ' ')); const ic = this.s.icon(w); if (ic) { el('span', 'ic', e, ic); e.append(' '); } return { e, w }; }); const v = el('b', '', r); n = { r, ws, v }; this.nodes.set(k, n); turn(); }
      const pos = i - k - (1 - p); n.r.style.transform = `translateY(${pos * 3.5}em)`; n.r.style.opacity = k === i ? p : 1 - Math.max(0, pos) * 0.27; n.v.textContent = '−$' + line.words.filter((w) => t >= w.start).length * 10; for (const { e, w } of n.ws) e.style.opacity = t > w.start - 0.05 ? 1 : 0.5; }
  }
}
class Route {
  // A walk through a made-up town. Each line is one stretch of the way and drops a pin where it ends.
  constructor(s) {
    this.s = s; this.real = 0; this.stops = s.o.maps === false || s.w < 420 ? [] : s.lines.flatMap((l) => l.places.map((p) => ({ t: l.words[p.at].start, place: p.place }))); this.home = s.o.maps === false || s.w < 420 ? null : findPlaces(String(s.o.title || '').split(/\s+/))[0]?.place || null;
    this.c = el('canvas', '', s.root); this.x = this.c.getContext('2d'); let x = 0, y = 0; this.rim = el('div', 'rim', s.root); this.bar = s.glass(el('div', 'cap', s.root), 'own'); this.tag = s.glass(el('div', 'tag', s.root), 'own'); this.on = -1; this.legs = s.lines.map((_, k) => { const r = rand(k * 7.3), a = [x, y], dx = 1 + Math.floor(rand(k * 3.1) * 2), dy = r < 0.42 ? 1 : r < 0.72 ? -1 : 0; const mid = r > 0.5 ? [x + dx, y] : [x, y + dy]; x += dx; y += dy; return [a, mid, [x, y]]; });
  }
  end() { if (this.map) this.map.el.remove(); }
  /** The place to show now: the last one sung, for up to 25 seconds, otherwise one named in the title. */
  stop(t) { let now = null, next = null; for (const e of this.stops) { if (e.t - 0.15 <= t) now = e; else { next = e; break; } } if (now && t - now.t < 25) return { ...now, on: true, since: t - now.t }; if (next && next.t - t < 9) return { ...next, on: false, since: 0 }; if (this.home) return { place: this.home, on: true, since: Math.max(0, t) }; return next ? { ...next, on: false, since: 0 } : null; }
  at(k, p) { const [a, m, b] = this.legs[k], d1 = Math.abs(m[0] - a[0]) * 1.5 + Math.abs(m[1] - a[1]), d2 = Math.abs(b[0] - m[0]) * 1.5 + Math.abs(b[1] - m[1]), d = p * (d1 + d2), f = d <= d1 ? [a, m, d1 ? d / d1 : 0] : [m, b, d2 ? (d - d1) / d2 : 0]; return [f[0][0] + (f[1][0] - f[0][0]) * f[2], f[0][1] + (f[1][1] - f[0][1]) * f[2], d > d1]; }
  frame(t, i) {
    const { w: W, h: H, unit: u } = this.s, dpr = Math.min(1.5, devicePixelRatio || 1), x = this.x; if (this.c.width !== Math.round(W * dpr)) { this.c.width = Math.round(W * dpr); this.c.height = Math.round(H * dpr); } x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); const css = getComputedStyle(this.s.root), acc = css.getPropertyValue('--accent').trim(), cw = 66 * u, ch = 35 * u, cx = W / 2, cy = clamp(this.s.y * H, ch / 2 + 2 * u, H - ch / 2 - 2 * u), gx = 12 * u, gy = 8 * u, L = this.s.lines[i];
    const p = inOut((t - L.start + LEAD) / Math.max(0.6, L.words.at(-1).end - L.start + LEAD)), me = this.at(i, p); this.cam ??= [me[0], me[1]]; const e = 1 - Math.exp(-this.s.dt * 2.5); if (Math.abs(me[0] - this.cam[0]) > 4) this.cam = [me[0], me[1]]; this.cam[0] += (me[0] - this.cam[0]) * e; this.cam[1] += (me[1] - this.cam[1]) * e; const P = (q) => [cx + (q[0] - this.cam[0]) * gx, cy - 3 * u + (q[1] - this.cam[1]) * gy];
    const stop = this.stop(t), shown = this.s.quiet(t, i); if (stop) { if (!this.map) { this.map = placeMap(); this.s.root.insertBefore(this.map.el, this.c); } this.map.fit(cx - cw / 2, cy - ch / 2, cw, ch, 2.4 * u); this.map.aim(stop.place, stop.since, acc); } const go = stop?.on && this.map.ready ? 1 : 0; this.real += (go - this.real) * (1 - Math.exp(-this.s.dt * 4)); if (this.real < 0.004) this.real = 0; const made = 1 - this.real; if (this.map) this.map.el.style.opacity = this.real * shown;
    x.globalAlpha = shown * made; x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 3 * u * dpr; x.fillStyle = '#20262f'; x.beginPath(); x.roundRect(cx - cw / 2, cy - ch / 2, cw, ch, 2.4 * u); x.fill(); x.restore(); x.save(); x.beginPath(); x.roundRect(cx - cw / 2, cy - ch / 2, cw, ch, 2.4 * u); x.clip();
    const X0 = Math.floor(this.cam[0]) - 4, Y0 = Math.floor(this.cam[1]) - 4; for (let a = X0; a < X0 + 9; a++) for (let b = Y0; b < Y0 + 9; b++) { const h = rand(a * 12.9 + b * 78.2), [X, Y] = P([a, b]); x.fillStyle = h > 0.86 ? '#2f4a3b' : h < 0.07 ? '#2b4256' : h > 0.5 ? '#2a313c' : '#272e38'; x.fillRect(X + 0.7 * u, Y + 0.7 * u, gx - 1.4 * u, gy - 1.4 * u); if (h > 0.2 && h < 0.8) { x.fillStyle = 'rgba(255,255,255,.035)'; for (let q = 0; q < 3; q++) x.fillRect(X + (1.6 + q * 3) * u, Y + (1.5 + (rand(h * 99 + q) > 0.5 ? 2.6 : 0)) * u, 2.2 * u, 2 * u); } }
    x.strokeStyle = '#3b4552'; x.lineWidth = 1.5 * u; x.beginPath(); { const [X, Y] = P([X0, this.cam[1] * 0 + 1.5]); x.moveTo(cx - cw, Y + (X - cx) * 0); x.moveTo(...P([X0, X0 * 0.4 + 2])); x.lineTo(...P([X0 + 9, (X0 + 9) * 0.4 + 2])); } x.stroke();
    x.lineJoin = x.lineCap = 'round'; const trail = () => { x.beginPath(); for (let k = Math.max(0, i - 4); k <= i; k++) { const [a, m, b] = this.legs[k]; if (k === Math.max(0, i - 4)) x.moveTo(...P(a)); if (k < i) { x.lineTo(...P(m)); x.lineTo(...P(b)); } else { if (me[2]) x.lineTo(...P(m)); x.lineTo(...P(me)); } } x.stroke(); }; x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.7 * u; trail(); x.strokeStyle = acc; x.lineWidth = 0.95 * u; trail();
    for (let k = Math.max(0, i - 4); k < i; k++) { const [X, Y] = P(this.legs[k][2]), s = back((t - this.s.lines[k + 1].start + LEAD) / 0.35); x.save(); x.translate(X, Y); x.scale(s, s); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -2.5 * u, 1.35 * u, Math.PI * 0.82, Math.PI * 0.18); x.lineTo(0, 0); x.closePath(); x.fill(); x.fillStyle = acc; x.beginPath(); x.arc(0, -2.5 * u, 0.6 * u, 0, 7); x.fill(); x.restore(); }
    if (made > 0.01) { const [X, Y] = P(me); x.fillStyle = acc; x.globalAlpha *= 0.25; x.beginPath(); x.arc(X, Y, (2 + this.s.beat * 1.6) * u, 0, 7); x.fill(); x.globalAlpha = shown * made; x.fillStyle = '#fff'; x.beginPath(); x.arc(X, Y, 1.05 * u, 0, 7); x.fill(); x.fillStyle = acc; x.beginPath(); x.arc(X, Y, 0.7 * u, 0, 7); x.fill(); }
    if (this.real > 0.01 && stop?.on) this.pin(x, cx, cy, u, acc, stop, shown); x.globalAlpha = shown;
    // The line lies on a glass bar over the map, and the place gets a glass label.
    const at = `${cx - cw / 2}|${cy}`; if (this.spot !== at) { this.spot = at; Object.assign(this.rim.style, { left: cx - cw / 2 + 'px', top: cy - ch / 2 + 'px', width: cw + 'px', height: ch + 'px', borderRadius: 2.4 * u + 'px' }); Object.assign(this.bar.style, { left: cx - cw / 2 + 1.3 * u + 'px', bottom: H - cy - ch / 2 + 1.3 * u + 'px', width: cw - 2.6 * u + 'px' }); }
    if (this.on !== i) { this.on = i; turn(L); const say = el('div', 'say'); this.bar.replaceChildren(say); this.words = L.words.map((w) => { const e = el('span', '', say, w.text), ic = this.s.icon(w); if (ic) el('span', 'ic', e, ic); if (!w.glue) say.append(' '); return { e, w }; }); let fs = 3.1 * Math.min(1.25, this.s.face.k || 1); say.style.fontSize = fs + 'em'; const room = cw - 7 * u; if (say.scrollWidth > room) say.style.fontSize = Math.max(1.7, (fs *= room / say.scrollWidth)) + 'em'; if (say.scrollWidth > room + 2) say.style.whiteSpace = 'normal'; turn(); }
    for (const { e: q, w } of this.words) { const now = t >= w.start && t < w.end + 0.05 ? 'now' : t >= w.start ? '' : 'to'; if (q.className !== now) q.className = now; } this.bar.style.opacity = this.rim.style.opacity = shown;
    const named = this.real > 0.01 && stop?.on; this.tag.style.opacity = named ? shown * this.real * clamp((stop.since - 0.3) / 0.3) : 0; if (named) { if (this.tag.textContent !== stop.place.label) this.tag.textContent = stop.place.label; this.tag.style.left = cx + 'px'; this.tag.style.top = cy - 13 * u + 'px'; }
    x.restore(); x.globalAlpha = 1;
  }
  pin(x, X, cy, u, acc, stop, shown) {
    const s = back((stop.since - 0.25) / 0.45), Y = cy - 1.5 * u; if (s <= 0) return; x.save(); x.globalAlpha = this.real * shown; x.translate(X, Y);
    const ring = (stop.since * 0.55) % 1; x.save(); x.scale(1, 0.5); x.strokeStyle = acc; x.lineWidth = 0.3 * u; x.globalAlpha *= 1 - ring; x.beginPath(); x.arc(0, 0, (0.6 + ring * 5) * u, 0, 7); x.stroke(); x.restore();
    x.scale(s, s); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 1.2 * u; x.fillStyle = acc; x.beginPath(); x.arc(0, -4.4 * u, 2.1 * u, Math.PI * 0.82, Math.PI * 0.18); x.lineTo(0, 0); x.closePath(); x.fill(); x.shadowBlur = 0; x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -4.4 * u, 0.85 * u, 0, 7); x.fill();
    x.restore();
  }
}
class Dust {
  // Words made of loose grains. They gather for each phrase and move aside for the mouse pointer.
  constructor(s) { this.s = s; this.c = el('canvas', '', s.root); this.shape = new Map(); this.w = this.scene ? 5200 : 7000; this.n = this.w + (this.scene ? 6200 : 0); this.wantsPointer = true;
    const gl = (this.gl = this.c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }));
    if (!gl) { this.c.remove(); return new Sweep(s); }      // no graphics acceleration: use the plain style
    {
      this.u = program(gl, `attribute vec2 p; attribute float a; varying float v; uniform vec2 res; uniform float size;
        void main(){ v=a; gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.); gl_PointSize=size; }`,
        `precision mediump float; varying float v; uniform vec3 c0,c1; uniform float shade, vis;
        void main(){ float d=length(gl_PointCoord-.5)*2.; if(shade>0.){ if(v>1.5) discard; float i=shade*(1.-smoothstep(.2,1.,d))*vis; gl_FragColor=vec4(0.,0.,0.,i); return; }
          float i=(1.-smoothstep(.75,1.,d))*vis*(v>1.5?.62:1.); gl_FragColor=vec4((v>.5?c1:c0)*i,i); }`);
      const p = gl.getParameter(gl.CURRENT_PROGRAM); this.pos = new Float32Array(this.n * 2); this.vb = gl.createBuffer(); this.ap = gl.getAttribLocation(p, 'p');
      const tag = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tag); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: this.n }, (_, i) => (i >= this.w ? 2 : i % 5 === 0 ? 1 : 0)), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 1, gl.FLOAT, false, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    this.p = new Float32Array(this.n * 4); for (let i = 0; i < this.n; i++) { const a = rand(i) * 6.283, r = Math.sqrt(rand(i + 0.5)); this.p[i * 4] = 0.5 + Math.cos(a) * r * 0.2; this.p[i * 4 + 1] = 0.5 + Math.sin(a) * r * 0.3; } }
  phrases(k) { const line = this.s.lines[k]; if (!line) return []; if (line.ph) return line.ph; const out = []; for (let i = 0; i < line.words.length;) { const left = line.words.length - i, take = left === 5 ? 3 : Math.min(4, left); out.push(line.words.slice(i, i + take)); i += take; } return (line.ph = out.map((w) => ({ text: w.map((x) => x.text + (x.glue ? '' : ' ')).join('').trim(), start: w[0].start }))); }
  target(text) {
    if (this.shape.has(text)) return this.shape.get(text);
    const { w, h, unit: u, font } = this.s, c = new OffscreenCanvas(Math.max(2, Math.round(w)), Math.max(2, Math.round(24 * u))), x = c.getContext('2d', { willReadFrequently: true }); if (this.s.script?.lang) x.lang = this.s.script.lang;
    // In front of a picture the words are smaller and may take two rows.
    const parts = text.split(' '), rows = this.scene && parts.length > 2 ? [parts.slice(0, Math.ceil(parts.length / 2)).join(' '), parts.slice(Math.ceil(parts.length / 2)).join(' ')] : [text];
    let fs = (this.scene ? 8.4 : 13) * u; x.font = `800 ${fs}px ${font}`; const tw = Math.max(...rows.map((r) => x.measureText(r).width)), room = this.scene ? Math.min(w * 0.8, 62 * u) : w * 0.8; if (tw > room) fs *= room / tw; x.font = `800 ${fs}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; rows.forEach((r, i) => x.fillText(r, c.width / 2, c.height / 2 + (i - (rows.length - 1) / 2) * fs * 0.98));
    const d = x.getImageData(0, 0, c.width, c.height).data, st = Math.max(1, Math.round(u * 0.2)), pts = []; for (let yy = 0; yy < c.height; yy += st) for (let xx = 0; xx < c.width; xx += st) if (d[(yy * c.width + xx) * 4 + 3] > 120) pts.push(xx, yy + this.s.y * h - c.height / 2);
    const t = new Float32Array(this.w * 2); const m = pts.length / 2; for (let i = 0; i < this.w; i++) { const q = m ? Math.floor(((i + rand(i + 9)) / this.w) * m) : 0; t[i * 2] = m ? pts[q * 2] + (rand(i + 3) - 0.5) * st * 0.6 : w / 2; t[i * 2 + 1] = m ? pts[q * 2 + 1] + (rand(i + 7) - 0.5) * st * 0.6 : h / 2; }
    if (this.shape.size > 6) this.shape.delete(this.shape.keys().next().value); this.shape.set(text, t); return t;
  }
  frame(t, i, early) {
    const { w, h, unit: u } = this.s, dpr = Math.min(1.5, devicePixelRatio || 1); if (this.c.width !== Math.round(w * dpr)) { this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr); for (let q = 0; q < this.n; q++) if (this.p[q * 4] < 2) { this.p[q * 4] *= w; this.p[q * 4 + 1] = this.s.y * h + (this.p[q * 4 + 1] - 0.5) * h; } }
    let ph = null; for (const q of this.phrases(i)) if (t >= q.start - 0.3) ph = q; if (!ph) ph = this.phrases(i)[0];
    const tg = this.target(ph.text), dt = clamp(this.s.dt, 0.001, 0.05), P = this.p, ptr = this.s.pointer, R = 9 * u, k = 1 - Math.exp(-dt * 9), vis = early ? 0 : this.s.quiet(t, i), cy = clamp(this.s.y * h, 25 * u, h - 25 * u);
    for (let q = 0; q < this.n; q++) {
      const o = q * 4; let tx, ty;
      if (q >= this.w) { const z = this.place(q - this.w, t); tx = w / 2 + z[0] * u; ty = cy + z[1] * u; } else { tx = tg[q * 2] + Math.sin(t * 1.3 + q) * u * 0.05; ty = tg[q * 2 + 1] + Math.cos(t * 1.1 + q * 1.7) * u * 0.05; }
      if (ptr) { const dx = tx - ptr.x, dy = ty - ptr.y, dd = Math.hypot(dx, dy); if (dd < R) { const f = (R - dd) / (dd || 1); tx += dx * f; ty += dy * f; } }
      const e = Math.min(1, k * (q >= this.w ? 1.9 : 0.55 + rand(q) * 0.9)); P[o] += (tx - P[o]) * e; P[o + 1] += (ty - P[o + 1]) * e; this.pos[q * 2] = P[o]; this.pos[q * 2 + 1] = P[o + 1];
    }
    const gl = this.gl; if (!gl) return; if (gl.isContextLost()) { if (!this.lost) { this.lost = true; setTimeout(() => { if (this.s.style === this) this.s.reset(); }, 400); } return; }   // Windows took the graphics memory back: start this style again
    const css = getComputedStyle(this.s.root), tint = (v) => rgb(css.getPropertyValue(v).trim()), g = Math.max(1.6, u * 0.3 * dpr) * (1 + 0.25 * this.s.beat);
    gl.viewport(0, 0, this.c.width, this.c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.pos, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(this.ap); gl.vertexAttribPointer(this.ap, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(this.u('res'), w, h); gl.uniform1f(this.u('vis'), 0.72 + 0.28 * vis); gl.uniform3fv(this.u('c0'), tint('--text')); gl.uniform3fv(this.u('c1'), tint('--accent'));
    // The picture first, then a soft shadow, then the words on top.
    gl.uniform1f(this.u('shade'), 0); gl.uniform1f(this.u('size'), g * 0.9); if (this.n > this.w) gl.drawArrays(gl.POINTS, this.w, this.n - this.w);   // the picture stays during breaks
    if (vis < 0.003) return; gl.uniform1f(this.u('vis'), vis);
    gl.uniform1f(this.u('shade'), Math.max(0.001, this.s.shade * 0.2)); gl.uniform1f(this.u('size'), g * 4.5); gl.drawArrays(gl.POINTS, 0, this.w);
    gl.uniform1f(this.u('shade'), 0); gl.uniform1f(this.u('size'), g * 1.25); gl.drawArrays(gl.POINTS, 0, this.w);
  }
  end() { this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); }
}

class Vinyl extends Dust {
  // A turning record made of the same grains.
  get scene() { return true; }
  place(i, t) { this.g ??= Array.from({ length: 6200 }, (_, k) => { if (k < 420) { const a = rand(k) * 6.283, r = 2.1 + (k % 3) * 0.35; return [r, a]; } const band = Math.floor(Math.sqrt(rand(k + 0.3)) * 26), r = 5.5 + band * 0.66 + (band % 7 === 6 ? 0.3 : 0), a = rand(k * 1.7) * 6.283; return [r, a]; }); const [r, a0] = this.g[i], a = a0 + t * 1.1, shine = 1 + 0.012 * Math.sin(a0 * 3 + r) + 0.02 * this.s.beat; return [Math.cos(a) * r * shine, Math.sin(a) * r * shine]; }
}
class Rose extends Dust {
  // A rose of grains, turning slowly on its stem. The bloom follows a well-known mathematical surface.
  get scene() { return true; }
  place(i, t) {
    this.g ??= Array.from({ length: 6200 }, (_, k) => {
      if (k < 520) { const f = k / 520; return [Math.sin(f * 2.4) * 1.6 + (rand(k) - 0.5) * 0.5, 4 + f * 21, (rand(k + 5) - 0.5) * 0.5, 1]; }
      if (k < 1300) { const s = k % 2 ? 1 : -1, f = rand(k), wv = Math.sin(Math.PI * f) * 2.1 * (rand(k + 3) * 2 - 1); return [s * (1 + f * 7.5), 15.5 + (s > 0 ? 0 : 3.6) - f * 4.2 + wv, wv * 0.6, 1]; }
      const x = rand(k * 3.1) < 0.72 ? 1 - 0.05 * rand(k) ** 2 : Math.sqrt(rand(k)), th = -2 * Math.PI + 17 * Math.PI * rand(k + 0.7) ** 0.7,   // most grains trace the petal edges
        ph = (Math.PI / 2) * Math.exp(-th / (8 * Math.PI)), m = (((3.6 * th) % 6.2832) + 6.2832) % 6.2832, X = 1 - 0.5 * (1.25 * (1 - m / Math.PI) ** 2 - 0.25) ** 2, y = 1.95653 * x * x * (1.27689 * x - 1) ** 2 * Math.sin(ph), r = X * (x * Math.sin(ph) + y * Math.cos(ph)); return [r * Math.sin(th) * 14, X * (x * Math.cos(ph) - y * Math.sin(ph)) * 14, r * Math.cos(th) * 14, 0]; });
    const [x, y, z, stem] = this.g[i], b = 1 + 0.03 * this.s.beat, lean = Math.sin(t * 0.9) * 0.05;
    if (stem) return [x - (y - 25) * lean, y];
    const a = t * 0.35, X = x * Math.cos(a) + z * Math.sin(a), Z = z * Math.cos(a) - x * Math.sin(a);
    return [X * b + 31 * lean, -7 - y * 0.75 * b + Z * 0.66 * b];
  }
}

export const STYLES = {
  sweep: { cat: 'type', name: 'Sweep', about: 'One line that fills with colour as it is sung, with the next line waiting below.', make: Sweep },
  stack: { cat: 'type', name: 'Stack', about: 'Two or three huge words piled up, switching sides as they go.', make: Stack },
  punch: { cat: 'type', name: 'Punch', about: 'One word at a time, as big as it will go.', make: Punch },
  focus: { cat: 'type', name: 'Focus', about: 'Words sharpen into view, then blur away together.', make: Focus },
  chat: { cat: 'phone', name: 'Chat', about: 'The song as a conversation, one bubble per line.', make: Chat },
  terminal: { cat: 'scene', name: 'Terminal', about: 'Lines typed into a console, stamped with their time in the song.', make: Terminal },
  reel: { cat: 'type', name: 'Split-flap', about: 'An old station board. Every letter has its own flap that turns until it is right.', make: Reel },
  wall: { cat: 'type', name: 'Wall', about: 'The song painted on a slowly turning wall, letter by letter.', make: Wall },
  dust: { cat: 'grain', name: 'Dust', about: 'Words made of loose grains that move aside for your pointer.', make: Dust },
  cascade: { cat: 'type', name: 'Cascade', about: 'Words step down the screen at different sizes, with the longest one in a solid block.', make: Cascade },
  lens: { cat: 'type', name: 'Fisheye', about: 'Words seen through a round lens that swells with the beat.', make: Lens },
  branch: { cat: 'scene', name: 'Branch', about: 'One long stem grows with the song, and every word sprouts a twig.', make: Branch },
  web: { cat: 'scene', name: 'Web', about: 'A spider spins a web for each line, stopping at every word.', make: Web },
  poster: { cat: 'type', name: 'Poster', about: 'A block of capitals with every line stretched to the same width.', make: Poster },
  glide: { cat: 'type', name: 'Glide', about: 'Short phrases slide through while a band of light crosses them.', make: Glide },
  scroll: { cat: 'type', name: 'Scroll', about: 'The whole song in one column that scrolls along, with the current line lit.', make: Scroll },
  vinyl: { cat: 'grain', name: 'Vinyl', about: 'A turning record made of grains, with the words in front. It parts around your pointer.', make: Vinyl },
  rose: { cat: 'grain', name: 'Rose', about: 'A rose made of grains, turning on its stem behind the words. It parts around your pointer.', make: Rose },
  alerts: { cat: 'phone', name: 'Alerts', about: 'Each line arrives as a notification, with the cover beside it.', make: Alerts },
  payments: { cat: 'phone', name: 'Payments', about: 'The song as a list of payments, ten dollars a word.', make: Payments },
  route: { cat: 'phone', name: 'Route', about: 'A walk through a made-up town. When the song names a real place, its real map appears.', make: Route },
  ...more({ Lines, Phrases, el, label, clamp, out3, inOut, back, rand, chars, count, face, side, LEAD }),
  ...show({ Lines, el, label, clamp, out3, inOut, back, rand, chars, count, face, side, LEAD }),
};
/** Styles made of cards. A font's finish then covers the words only, not the card. */
const CARDS = new Set(['chat', 'alerts', 'payments', 'route', 'terminal', 'glass', 'marquee', 'pocket']);
/** Styles that draw a whole picture put the finish of a font on the letters themselves. */
const PICTURES = new Set(['cutout', 'scratch', 'show']);
export const CATEGORIES = { type: 'Moving type', scene: 'Scenes', phone: 'Phone', grain: 'Grains' };

function readable(hex) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#14131a' : '#ffffff'; }

/** A line stays up until the next one, unless there is a long break. */
function hold(l, next) { const sung = l.words.at(-1)?.end ?? l.end; return next ? (next.start - sung <= 9 ? next.start - LEAD : Math.min(l.end + 2, next.start - LEAD)) : l.end + 2; }

export class LyricStage {
  constructor(root) { this.host = root; this.extra = el('div', 'ly extra', root); this.dots = el('div', 'dots', this.extra); for (let i = 0; i < 3; i++) el('i', '', this.dots); this.note = el('div', 'soon', this.extra); this.text = ''; this.lines = this.plain = []; this.script = null; this.letters = ''; this.o = {}; this.beat = 0; this.pointer = null; this.dt = 0.016; new ResizeObserver(() => this.reset()).observe(root); }
  options(o) { const was = JSON.stringify(this.o); this.o = { ...this.o, ...o }; if (JSON.stringify(this.o) !== was) { const k = ['style', 'font', 'caps', 'size', 'position', 'icons', 'iconLook', 'cover', 'title', 'maps']; const old = JSON.parse(was); if (!this.root || k.some((q) => old[q] !== this.o[q])) { this.reset(); if (old.font !== this.o.font) this.read(); } else this.paint(); } }
  setLines(lines) {
    const named = (lines || []).map((l) => { const text = l.words.map((w) => w.text), icons = iconsFor(text), places = findPlaces(text); for (const p of places) { for (let q = p.at; q < p.at + p.count; q++) icons[q] = null; icons[p.at + p.count - 1] = '📍'; } return { ...l, places, rtl: rightward(l.text || text.join(' ')), words: l.words.map((w, i) => ({ ...w, icon: icons[i] })) }; });
    lines = named; this.capital = null; this.script = scriptOf(named); this.letters = named.map((l) => l.words.map((w) => w.text).join('')).join(''); this.lines = this.plain = (lines || []).map((l, i, a) => ({ ...l, out: hold(l, a[i + 1]), ph: null })); this.reset(); this.read(); }
  /** Read the letters this song needs, then measure again. */
  read() { const f = this.o.font, all = this.plain; if (all.length) loadFor(f, this.letters).then((fresh) => { if (fresh && all === this.plain && f === this.o.font) this.reset(); }); }
  paint() { const r = this.root; if (!r) return; const own = this.o.own !== false && ownColours(this.o.font), o = own ? { ...this.o, second: '', ...own } : this.o, set = (k, v) => r.style.setProperty(k, v); [0, 1, 2].forEach((q) => set('--t' + (q + 1), this.o.tones?.[q] || this.o.tones?.[0] || o.accent || '#d8ff5e')); set('--text', o.text || '#ffffff'); set('--accent', o.accent || '#d8ff5e'); set('--on-accent', readable(o.accent || '#d8ff5e')); set('--second', o.second || o.text || '#ffffff'); this.shade = o.shade ?? 0.35; set('--shade', this.shade); }
  reset() {
    plainIcons = this.o.iconLook !== 'emoji'; this.style?.end?.(); this.style = null; this.root?.remove(); this.w = this.host.clientWidth; this.h = this.host.clientHeight; const key = STYLES[this.o.style] ? this.o.style : 'sweep', f = faceFor(this.o.font, this.letters), caps = !!(this.o.caps || f.caps); if (!this.w || !this.h) { this.root = null; return; }
    if (caps !== this.capital) { this.capital = caps; const up = (x) => (caps ? x.toLocaleUpperCase() : x); this.lines = this.plain.map((l) => ({ ...l, text: up(l.text || ''), words: l.words.map((w) => ({ ...w, text: up(w.text) })) })); }
    // Cards and buttons keep their size, whatever the font. Only free-standing words follow it.
    this.base = Math.min(this.w / 110, this.h / 62); this.unit = this.base * (this.o.size || 1) * (CARDS.has(key) ? 1 : f.k || 1); this.y = anchor[this.o.position] ?? 0.5; this.font = f.css; this.face = f;
    this.extra.style.setProperty('--u', this.base); this.extra.style.setProperty('--face', f.css); this.extra.style.setProperty('--y', this.y * 100 + '%');
    this.root = el('div', 'ly st-' + key + (f.skin && !PICTURES.has(key) ? (CARDS.has(key) ? ' skt-' : ' sk-') + f.skin : '') + (f === FONTS.bricolage ? ' pair' : '') + (CARDS.has(key) ? ' cards' : '') + (this.script?.some ? ' tall' : ''), this.host); if (this.script?.lang) this.root.lang = this.script.lang; this.root.style.setProperty('--cell', Math.max(3, Math.round(this.unit * (CARDS.has(key) ? 0.16 : 0.3))) + 'px'); this.root.style.setProperty('--u', this.unit); this.root.style.setProperty('--face', f.css); this.root.style.setProperty('--fk', f.k || 1); this.paint(); this.style = new STYLES[key].make(this); this.idx = -1;
  }
  /** Glass for a card of this style. */
  glass(e, cls) { return glass(e, cls); }
  /** Place a card of w by h em so that all of it stays on the screen, at most as large as asked. Returns its font size in pixels. */
  place(e, w, h, fs, above = 0) { const px = Math.min(fs * this.unit, (this.w * 0.94) / w, (this.h * 0.94) / (h + above)), H = h * px, m = this.h * 0.03; e.style.fontSize = px + 'px'; e.style.top = clamp(this.y * this.h - H / 2, m + above * px, Math.max(m + above * px, this.h - m - H)) + 'px'; return px; }
  /** Keep a box that grows with its words centred on the anchor, and all of it on the screen. */
  center(e, H) { const m = this.h * 0.03, most = this.h * 0.94, k = Math.min(1, most / H); e.style.scale = k < 1 ? k.toFixed(3) : ''; e.style.transformOrigin = '50% 0'; e.style.top = clamp(this.y * this.h - (H * k) / 2, m, Math.max(m, this.h - m - H * k)) + 'px'; }
  /** Words that would run off the screen are made smaller, and lines near an edge move in. */
  keep(n, stay) {
    if (stay === 'free' || !n?.style || n.tagName === 'CANVAS' || !n.classList.contains('n')) return; const bits = n.querySelectorAll('.row,.col,.ph,.barrel'); let w = 0, h = 0; for (const b of bits.length ? bits : n.children) { w = Math.max(w, b.offsetWidth); h = Math.max(h, b.offsetHeight); } if (!w || !h) return;
    const k = Math.min(1, (this.w * 0.95) / w, (this.h * 0.93) / h), half = (h * k) / 2 + this.h * 0.02, y = this.y * this.h, dy = clamp(y, half, Math.max(half, this.h - half)) - y, own = n.offsetHeight; if (k < 0.999) n.style.scale = k.toFixed(4); if (stay) return; if (k < 0.999 || Math.abs(dy) > 0.5) n.style.translate = `0 ${(dy - ((1 - k) * own) / 2).toFixed(1)}px`;
  }
  icon(w) { return this.o.icons === false ? null : w.icon; }
  /** 1 while a line is active, easing to 0 in long gaps between lines. */
  quiet(t, i) { const l = this.lines[i]; return l ? 1 - inOut((t - l.out - 0.4) / 0.6) : 0; }
  get wantsPointer() { return !!this.style?.wantsPointer; }
  /** Intros and long breaks: three dots fill up above the line that comes next, so a quiet spell doesn't look broken. */
  wait(t, i) {
    if (this.style.stays) { this.dots.style.opacity = this.note.style.opacity = 0; return; }   // it shows its own breaks
    const L = this.lines, next = L[i + 1], from = i < 0 ? 0 : L[i].out + 0.9, to = next ? next.start - LEAD - 0.25 : 0, on = next && to - from > 2 && t > from && t < to, a = on ? clamp((t - from) / 0.5) * clamp((to - t) / 0.3) : 0; this.dots.style.opacity = a; this.note.style.opacity = a * 0.62; if (!on) return;
    if (this.text !== next.text) { this.text = next.text; this.note.textContent = next.text; this.note.dir = 'auto'; }
    const p = (t - from) / (to - from); [...this.dots.children].forEach((d, k) => { const q = clamp(p * 3 - k); d.style.opacity = 0.28 + 0.72 * q; d.style.transform = `scale(${0.8 + 0.3 * q + 0.09 * Math.sin(t * 2.6 - k * 0.7)})`; });
  }
  render(t, dt = 0.016) {
    if (!this.root) return false; this.dt = dt; this.beat *= Math.exp(-dt * 7);
    const L = this.lines; let lo = 0, hi = L.length - 1, i = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m].start - LEAD <= t) { i = m; lo = m + 1; } else hi = m - 1; }
    this.wait(t, i); const show = (i >= 0 && t < L[i].out + 1.2) || (!!(this.style.scene || this.style.stays) && L.length > 0); this.root.style.visibility = show ? 'visible' : 'hidden'; if (show) this.style.frame(t, Math.max(0, i), i < 0); return show;
  }
}
