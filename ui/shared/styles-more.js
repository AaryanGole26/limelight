// More lyric styles. Like the ones in styles.js they draw purely from the song position, so seeking always lands right.
export function more({ Lines, Phrases, el, label, clamp, out3, inOut, back, rand, chars, count, face, side, LEAD }) {
  const mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
  const SMALL = new Set("a an the to of in on at and or but for my me i i'm is it it's you your we us be so as if am are was do he she his her our they up by not no all oh la da na ooh yeah".split(' '));
  const bare = (w) => w.text.toLowerCase().replace(/[^\p{L}\p{N}']/gu, ''), small = (w) => SMALL.has(bare(w)), caps = (t) => t.toLocaleUpperCase();
  const len = (w) => count(w.text);
  /** The size, in screen units, at which a block still fits across. */
  const fit = (s, block, em, most = 98) => { const w = block.offsetWidth, room = Math.min(most * s.unit, s.w * 0.92); return w > room ? (em * room) / w : em; };
  /** The word a line leans on: the one held longest, if it is held at all. */
  const held = (words) => { let b = null, m = 0.42; for (const w of words) { const d = w.end - w.start; if (d > m && len(w) > 2) { m = d; b = w; } } return b; };
  /** Rows of at most `max` letters. */
  const wrap = (words, max) => { const rows = [[]]; let n = 0; for (const w of words) { const l = len(w) + 1; if (n + l > max && rows.at(-1).length) { rows.push([]); n = 0; } rows.at(-1).push(w); n += l; } return rows; };

  /** A clean outline of any letter shape. Variable fonts are built from overlapping parts, so a plain stroke would show the seams. */
  const outline = (s, id, em, hue) => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), q = Math.max(0.6, s.unit * em); v.style.cssText = 'width:0;height:0'; v.innerHTML = `<filter id="${id}" x="-15%" y="-25%" width="130%" height="150%"><feMorphology in="SourceAlpha" operator="dilate" radius="${(q * 0.45).toFixed(2)}" result="o"/><feMorphology in="SourceAlpha" operator="erode" radius="${(q * 0.55).toFixed(2)}" result="i"/><feComposite in="o" in2="i" operator="out" result="r"/><feFlood flood-color="${hue}"/><feComposite in2="r" operator="in"/></filter>`; s.root.append(v); };

  /* ---------- Drift: words wiped in from a blur along a slow wave, while the last line floats off ---------- */
  class Drift extends Lines {
    constructor(s) { super(s, 1, 0); }
    build(line) {
      const n = el('div', 'n', this.s.root), col = el('div', 'col', n), key = held(line.words), words = [];
      for (const ws of wrap(line.words, 24)) { const row = el('div', 'rw shadow', col); for (const w of ws) { const ic = this.s.icon(w), i = ic && el('span', 'ic', row, ic), x = el('span', 'w', row, w.text), b = w === key ? el('span', 'blk', x, w.text) : null; if (!w.glue) row.append(' '); words.push({ x, i, w, b }); } }
      n.style.fontSize = '5.4em'; n.style.fontSize = fit(this.s, col, 5.4) + 'em'; return { el: n, col, words, h: col.offsetHeight / this.s.unit };
    }
    paint(n, t, k, rel) {
      const next = this.s.lines[k + 1], leave = next && rel < 0 ? out3((t - next.start + LEAD) / 0.7) : 0, gone = rel < 0 ? clamp((t - n.line.out - 1.5) / 1.1) : clamp((t - n.line.out - 0.1) / 0.8);
      const up = leave * ((n.h + (rel < 0 ? this.nodes.get(k + 1)?.h || n.h : n.h)) / 2 + 0.6);
      n.el.style.top = this.s.y * 100 + '%'; n.el.style.transform = `translateY(-50%) translateY(${-up / 5.4}em) scale(${1 - 0.08 * leave})`; const over = clamp((up + n.h * 0.46 + 1 - (this.s.y * this.s.h) / this.s.unit) / (n.h * 0.3)); n.el.style.opacity = (1 - 0.62 * leave) * (1 - gone) * (1 - over * leave);   // no room above: it fades instead of being cut n.el.style.filter = leave > 0.05 ? `blur(${0.05 * leave + gone * 0.12}em)` : 'none';
      n.words.forEach(({ x, i, w, b }, j) => {
        const p = clamp((t - w.start + 0.16) / clamp(w.end - w.start, 0.28, 0.7)), e = out3(p), a = -55 + 160 * p, warm = clamp((t - w.end) / 1.1), sway = Math.sin(t * 1.25 - j * 0.85) * 0.055;
        const m = p >= 1 ? 'none' : `linear-gradient(${n.line.rtl ? 270 : 90}deg,#000 ${a}%,transparent ${a + 55}%)`; x.style.maskImage = m; x.style.filter = p < 1 ? `blur(${(1 - e) * 0.13}em)` : 'none';
        const move = `translateY(${sway + (1 - e) * 0.16}em) rotate(${Math.cos(t * 1.25 - j * 0.85) * 0.9}deg)`; x.style.transform = move; x.style.color = `color-mix(in oklab,var(--accent) ${100 - 74 * warm}%,var(--text))`;
        if (i) { i.style.opacity = clamp(p * 2.4); i.style.transform = `${move} scale(${0.7 + 0.3 * back(p * 1.4)})`; }
        if (b) { const q = inOut((t - w.start - 0.2) / 0.34), z = inOut((t - w.end - 1.6) / 0.4); b.style.clipPath = n.line.rtl ? `inset(-6% ${(1 - q) * 104 - 4}% -4% ${z * 104 - 4}%)` : `inset(-6% ${z * 104 - 4}% -4% ${(1 - q) * 104 - 4}%)`; b.style.visibility = q > 0 && z < 1 ? 'visible' : 'hidden'; }
      });
    }
  }

  /* ---------- Stars: the song drawn as a constellation that keeps growing ---------- */
  class Stars {
    constructor(s) {
      this.s = s; this.nodes = new Map(); this.sky = []; let g = null;
      s.lines.forEach((l, i) => { const was = s.lines[i - 1]; if (!g || g.n + l.words.length > 13 || (was && l.start - was.end > 5)) { g = { n: 0, words: [], from: l.start, key: this.sky.length }; this.sky.push(g); } g.n += l.words.length; g.words.push(...l.words); g.out = l.out; });
      this.c = el('canvas', '', s.root); this.x = this.c.getContext('2d');
    }
    frame(t) {
      const S = this.sky; let i = 0; while (i + 1 < S.length && S[i + 1].from - LEAD <= t) i++;
      for (const [k, n] of this.nodes) if (k < i - 1 || k > i) { n.el.remove(); this.nodes.delete(k); }
      const { w: W, h: H } = this.s, d = Math.min(2, devicePixelRatio || 1), cw = Math.round(W * d), ch = Math.round(H * d); if (this.c.width !== cw || this.c.height !== ch) { this.c.width = cw; this.c.height = ch; }
      const x = this.x; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H);
      const css = getComputedStyle(this.s.root), ink = css.getPropertyValue('--text').trim() || '#fff', hue = css.getPropertyValue('--accent').trim() || '#fff';
      for (let k = Math.max(0, i - 1); k <= i; k++) { const g = S[k]; if (!g) continue; let n = this.nodes.get(k); if (!n) this.nodes.set(k, (n = this.build(g, k))); this.paint(n, g, t, x, ink, hue); }
    }
    /** Stars are spread by trying a few spots for each word and keeping the roomiest. */
    build(g, k) {
      const { w: W, h: H, unit: u } = this.s, wide = Math.min(W * 0.76, 92 * u), tall = Math.min(H * 0.56, 34 * u), cy = clamp(this.s.y * H, tall / 2 + 6 * u, H - tall / 2 - 10 * u), pts = [], box = el('div', '', this.s.root); const key = new Set([held(g.words)]); for (let i = 0; i < g.words.length; i += 5) key.add(held(g.words.slice(i, i + 5)));
      g.words.forEach((w, i) => { let best = null, far = -1e9; const last = pts[i - 1]; for (let q = 0; q < 26; q++) { const s = k * 977 + i * 61 + q * 7.3, x = W / 2 + (rand(s) - 0.5) * wide * (i ? 1 : 0.3), y = cy + (rand(s + 0.37) - 0.5) * tall * (i ? 1 : 0.4); let room = 1e9; for (const p of pts) room = Math.min(room, Math.hypot((p.x - x) * 0.62, p.y - y)); const hop = last ? Math.hypot(last.x - x, last.y - y) : 0, score = Math.min(room, 13 * u) - Math.max(0, hop - 34 * u) * 0.5 - Math.max(0, 15 * u - hop) * 0.3; if (score > far) { far = score; best = { x, y }; } }
        const big = key.has(w) ? 6.4 : 3.7, tx = el('div', 't shadow', box); el('span', 'w', tx, w.text); const ic = this.s.icon(w); if (ic) el('span', 'ic', tx, ic); pts.push({ ...best, w, big, tx }); });
      return { el: { remove: () => box.remove() }, box, pts, wob: k };
    }
    paint(n, g, t, x, ink, hue) {
      const u = this.s.unit, bye = out3((t - g.out) / 0.7), a = 1 - bye; n.box.style.opacity = a; if (a <= 0) return; const P = n.pts.map((p, i) => ({ ...p, X: p.x + Math.sin(t * 0.42 + i * 1.7) * 0.5 * u, Y: p.y + Math.cos(t * 0.36 + i * 2.3) * 0.5 * u })); let now = -1; P.forEach((p, i) => { if (t >= p.w.start - 0.06) now = i; });
      x.lineCap = 'round'; x.strokeStyle = ink; const line = (p, q, f, o, thick = 0.13) => { if (f <= 0) return; x.globalAlpha = a * o; x.lineWidth = thick * u; x.beginPath(); x.moveTo(p.X, p.Y); x.lineTo(mix(p.X, q.X, f), mix(p.Y, q.Y, f)); x.stroke(); };
      P.forEach((p, i) => { const q = P[i - 1]; if (q) { const from = Math.max(q.w.start + 0.03, p.w.start - 0.42), f = inOut((t - from) / Math.max(0.12, p.w.start - from)); line(q, p, f, i === now ? 0.95 : 0.55); } if (i > 2 && i % 3 === 0) line(p, P[i - 3], inOut((t - p.w.start - 0.25) / 0.6), 0.26, 0.09); });
      P.forEach((p, i) => {
        const on = (t - p.w.start + 0.06) / 0.24, live = i === now, shown = clamp(on); if (shown > 0) {
          const pop = Math.exp(-Math.max(0, t - p.w.start) * 3.2), r = (live ? 1.45 : 0.85) * u * back(shown) * (1 + 0.2 * this.s.beat * live); x.globalAlpha = a * shown; x.fillStyle = live ? '#fff' : ink; x.beginPath(); for (let q = 0; q < 8; q++) { const an = (q / 8) * TAU, rr = q % 2 ? r * 0.26 : r; x[q ? 'lineTo' : 'moveTo'](p.X + Math.sin(an) * rr, p.Y - Math.cos(an) * rr); } x.closePath(); x.fill();
          x.strokeStyle = hue; x.lineWidth = 0.16 * u; if (live) { x.globalAlpha = a * clamp(on - 0.3) * 0.95; x.beginPath(); x.arc(p.X, p.Y, (1.7 + 0.35 * this.s.beat) * u, 0, TAU); x.stroke(); for (let q = 0; q < 4; q++) { const an = (q * TAU) / 4; x.beginPath(); x.moveTo(p.X + Math.cos(an) * 1.35 * u, p.Y + Math.sin(an) * 1.35 * u); x.lineTo(p.X + Math.cos(an) * 2.35 * u, p.Y + Math.sin(an) * 2.35 * u); x.stroke(); } } if (pop > 0.03) { x.globalAlpha = a * pop * 0.8; x.beginPath(); x.arc(p.X, p.Y, (1.7 + (1 - pop) * 5) * u, 0, TAU); x.stroke(); } x.strokeStyle = ink;
        }
        const old = clamp((now > i ? t - P[i + 1].w.start : 0) / 0.45), size = mix(p.big, p.big > 4 ? 2.7 : 1.9, inOut(old)); p.tx.style.fontSize = size + 'em'; p.tx.style.left = p.X + 'px'; p.tx.style.top = p.Y + (1.5 + size * 0.72) * u + 'px'; p.tx.style.opacity = clamp(on * 1.6) * mix(1, 0.78, old); p.tx.style.color = live && p.big > 4 ? 'var(--accent)' : ''; p.tx.style.transform = `translate(-50%,-50%) translateY(${(1 - out3(on)) * 0.4}em) scale(${0.8 + 0.2 * back(on)})`;
      }); x.globalAlpha = 1;
    }
    get stays() { return false; }
  }

  /* ---------- Headline: a block of capitals set like a gig poster, big words heavy, little words tucked in ---------- */
  class Headline extends Lines {
    constructor(s) { super(s, 1, 0); outline(s, 'open', 0.2, 'var(--text)'); }
    build(line, k) {
      const n = el('div', 'n', this.s.root), groups = []; for (let i = 0; i < line.words.length;) { const left = line.words.length - i, take = left <= 9 ? left : left < 13 ? Math.ceil(left / 2) : 8; const ws = line.words.slice(i, i + take); i += take;
        const col = el('div', 'col shadow', n), words = []; wrap(ws, 15).forEach((r) => { const row = el('div', 'rw', col); r.forEach((w) => { const j = words.length, lite = small(w), open = !lite && rand(k * 17 + j * 5 + 2) > 0.66, x = el('span', 'w' + (lite ? ' lite' : open ? ' open' : ''), row, caps(w.text)); x.style.fontSize = (lite ? 0.62 : 1 + 0.34 * rand(k * 7 + j) * (len(w) < 8)) + 'em'; const ic = !lite && this.s.icon(w); if (ic) el('span', 'ic', x, ic); if (!w.glue) row.append(' '); words.push({ x, w, open }); }); }); groups.push({ col, words, from: ws[0].start }); }
      n.style.fontSize = '6.6em'; n.style.fontSize = Math.min(...groups.map((g) => fit(this.s, g.col, 6.6))) + 'em'; groups.forEach((g, i) => { g.to = i + 1 < groups.length ? groups[i + 1].from - 0.08 : line.out; }); return { el: n, groups };
    }
    paint(n, t) {
      n.el.style.top = this.s.y * 100 + '%'; for (const g of n.groups) { const l = clamp((t - g.to) / 0.28), live = t > g.from - 0.12 && l < 1; g.col.style.visibility = live ? 'visible' : 'hidden'; if (!live) continue; g.col.style.opacity = 1 - l; g.col.style.transform = `translate(-50%,-50%) scale(${1 + 0.022 * this.s.beat + 0.03 * l + 0.006 * (t - g.from)})`; g.col.style.filter = l > 0 ? `blur(${l * 0.12}em)` : 'none';
        for (const { x, w, open } of g.words) { const p = (t - w.start + 0.07) / 0.3, e = out3(p), flash = clamp(1 - (t - w.start) / 0.5); x.style.opacity = clamp(p * 2.2); x.style.transform = `translateY(${(1 - e) * 0.22}em) scale(${1.22 - 0.22 * e})`; x.style.filter = (open ? 'url(#open) ' : '') + (p < 1 ? `blur(${(1 - e) * 0.09}em)` : '') || 'none'; if (!open) x.style.color = `color-mix(in oklab,var(--accent) ${flash * 100}%,var(--text))`; } }
    }
  }

  /* ---------- Drum: words painted on a barrel that turns towards you ---------- */
  class Drum extends Lines {
    constructor(s) { super(s, 1, 0); }
    build(line, k) {
      const n = el('div', 'n', this.s.root), b = el('div', 'barrel', n), next = this.s.lines[k + 1], ws = [...line.words]; if (next && next.start - line.end < 2.5) ws.push(next.words[0]);
      n.style.fontSize = '9.4em'; const words = ws.map((w, i) => { const x = el('div', 'w', b), full = len(w) + (this.s.icon(w) ? 1.6 : 0), size = clamp(9.2 / Math.max(full, 3), 0.5, 1.12); x.style.fontSize = size + 'em'; const a = el('span', 'a shadow', x, w.text), c = el('span', 'b', x, w.text), ic = this.s.icon(w); if (ic) { el('span', 'ic', a, ic); el('span', 'ic', c, ic); } return { x, a, c, w, size, ghost: i >= line.words.length }; }); return { el: n, words };
    }
    paint(n, t, k, rel) {
      const last = n.line.words.length - 1, l = rel < 0 ? 1 : clamp((t - n.line.out) / 0.25); n.el.style.top = this.s.y * 100 + '%'; n.el.style.opacity = 1 - l; if (l >= 1) return; let at = -1; n.words.forEach((q, i) => { if (!q.ghost && t >= q.w.start - 0.2) at = i - 1 + out3((t - q.w.start + 0.2) / 0.34); }); at = clamp(at, -1, last);
      n.words.forEach((q, i) => { const d = i - at, ang = d * 52, live = d > -1.75 && d < 1.72; q.x.style.visibility = live ? 'visible' : 'hidden'; if (!live) return; const r = 1.02 / q.size, block = clamp((d - 0.35) / 0.4) * (d < 1.4 ? 1 : 0); q.x.style.transform = `translate(-50%,-50%) translateY(${(Math.sin((ang * Math.PI) / 180) * r * 1.05).toFixed(4)}em) rotateX(${(-ang).toFixed(2)}deg) translateZ(${(0.12 * this.s.beat).toFixed(3)}em) scale(${(d < 0 ? 1 + d * 0.18 : 1).toFixed(4)})`;
        q.x.style.opacity = clamp(1.72 - Math.abs(d)) * (d < 0 ? 0.92 + d * 0.2 : 1) * (q.ghost ? 0.75 : 1); q.a.style.opacity = 1 - block; q.c.style.opacity = block; q.a.style.color = Math.abs(d) < 0.5 ? '' : 'var(--second)'; });
    }
  }

  /* ---------- Tumble: words stack into blocks at odd angles, and the view swings from one to the next ---------- */
  class Tumble {
    constructor(s) {
      this.s = s; this.blocks = []; this.nodes = new Map(); this.world = el('div', 'world', s.root); this.c = el('canvas', '', s.root); this.c.style.zIndex = -1; this.x = this.c.getContext('2d'); this.stars = Array.from({ length: 70 }, (_, i) => [rand(i * 3.1), rand(i * 5.7 + 1), 0.3 + 0.9 * rand(i * 7.9 + 2)]);
      let x = 0, y = 0, dir = 0; s.lines.forEach((l, k) => { let i = 0, part = 0; while (i < l.words.length) { const left = l.words.length - i, take = left <= 5 ? left : left === 6 ? 3 : 4, ws = l.words.slice(i, i + take), seed = k * 13 + part * 5; i += take; part++; const turn = (rand(seed) - 0.5) * 64, a = dir + 1.1 + rand(seed + 1) * 1.5; dir = a; x += Math.cos(a) * 62; y += Math.sin(a) * 44; this.blocks.push({ ws, rtl: l.rtl, x, y, turn, seed, from: ws[0].start, end: l.out, wide: 0 }); } });
      this.blocks.forEach((b, i) => { b.next = this.blocks[i + 1]?.from ?? 1e9; });
    }
    make(b) {
      const e = el('div', 'blk', this.world); e.style.left = b.x + 'em'; e.style.top = b.y + 'em'; const rows = wrap(b.ws, 9), items = [];
      for (const r of rows) { const row = el('div', 'rw', e), n = r.reduce((q, w) => q + len(w) + 0.4, 0), size = clamp(46 / Math.max(3, n), 5.4, 14) * (r.every(small) ? 0.8 : 1); row.style.fontSize = size + 'em'; for (const w of r) { const q = el('span', 'w shadow', row), cs = chars(w.text).map((c) => el('span', 'c', q, c)); const ic = this.s.icon(w); if (ic) cs.push(el('span', 'ic c', q, ic)); if (!w.glue) row.append(' '); items.push({ w, cs }); } }
      return { el: e, items };
    }
    frame(t) {
      const B = this.blocks; let i = 0; while (i + 1 < B.length && B[i + 1].from - 0.22 <= t) i++; const s = this.s, u = s.unit; if (!B.length) return;
      for (const [k, n] of this.nodes) if (k < i - 2 || k > i) { n.el.remove(); this.nodes.delete(k); }
      const cam = (T) => { let j = 0; while (j + 1 < B.length && B[j + 1].from - 0.22 <= T) j++; const b = B[j], p = B[j - 1] || b, q = inOut((T - b.from + 0.22) / 0.62), slow = T - b.from; return { x: mix(p.x, b.x, q) + Math.sin(slow * 0.6) * 0.7, y: mix(p.y, b.y, q) + slow * 0.35, r: mix(p.turn * 0.55, b.turn * 0.55, q) + slow * 1.1, z: 1 + 0.12 * Math.sin(q * Math.PI) * -1 + 0.012 * slow }; };
      const c = cam(t), h = cam(t - 0.045), quiet = clamp((t - B[i].end - 0.2) / 0.6); this.world.style.top = s.y * 100 + '%'; this.world.style.opacity = 1 - quiet; this.world.style.transform = `scale(${c.z * (1 + 0.02 * s.beat)}) rotate(${-c.r}deg) translate(${-c.x}em,${-c.y}em)`;
      for (let k = Math.max(0, i - 2); k <= i; k++) { const b = B[k]; let n = this.nodes.get(k); if (!n) this.nodes.set(k, (n = face(b, () => this.make(b)))); const old = out3((t - b.next + 0.1) / 0.9); n.el.style.transform = `translate(-50%,-50%) rotate(${b.turn}deg) rotateX(${old * 62 * (b.seed % 2 ? 1 : -1)}deg)`; n.el.style.opacity = (1 - old * 0.72) * (k < i - 1 ? clamp(1 - (t - (B[k + 1].next || t)) / 0.5) : 1);
        for (const { w, cs } of n.items) { const span = Math.min(0.32, (w.end - w.start) * 0.7); cs.forEach((q, j) => { const p = (t - w.start + 0.1 - (j / cs.length) * span) / 0.26, e = out3(p); q.style.opacity = clamp(p * 1.7); q.style.transform = p >= 1 ? 'none' : `translate(${(1 - e) * 0.2}em,${(1 - e) * 0.1}em) rotateY(${(1 - e) * -78}deg) scale(${0.72 + 0.28 * e})`; }); } }
      // Small lights in the distance. They streak while the view swings.
      const W = s.w, H = s.h, x = this.x, d = Math.min(1.5, devicePixelRatio || 1), cw = Math.round(W * d), ch = Math.round(H * d); if (this.c.width !== cw || this.c.height !== ch) { this.c.width = cw; this.c.height = ch; } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); x.lineCap = 'round'; x.strokeStyle = x.fillStyle = '#fff'; const R = Math.hypot(W, H) * 1.1, put = (q, v) => { const X = (((q[0] - (v.x * u * 0.35 * q[2]) / R) % 1) + 1) % 1, Y = (((q[1] - (v.y * u * 0.35 * q[2]) / R) % 1) + 1) % 1, a = (-v.r * Math.PI) / 180, m = (X - 0.5) * R, n = (Y - 0.5) * R; return [W / 2 + m * Math.cos(a) - n * Math.sin(a), H / 2 + m * Math.sin(a) + n * Math.cos(a)]; };
      this.stars.forEach((q, j) => { const [X, Y] = put(q, c), [A, C] = put(q, h), far = Math.hypot(X - A, Y - C); x.globalAlpha = (0.2 + 0.5 * q[2] * (0.65 + 0.35 * Math.sin(t * 2 + j))) * (1 - quiet); const r = 0.16 * q[2] * u; if (far > r * 2 && far < R * 0.3) { x.lineWidth = r * 1.3; x.beginPath(); x.moveTo(A, C); x.lineTo(X, Y); x.stroke(); } else { x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); if (q[2] > 0.95) { x.globalAlpha *= 0.6; x.fillRect(X - r * 5, Y - r * 0.18, r * 10, r * 0.36); x.fillRect(X - r * 0.18, Y - r * 5, r * 0.36, r * 10); } } }); x.globalAlpha = 1;
    }
  }

  /* ---------- Splice: little words in an italic serif, big words in heavy capitals cut in two and slid together ---------- */
  class Splice extends Phrases {
    constructor(s) { super(s); this.fs = 7.8; this.max = 4; outline(s, 'raw', 0.17, 'var(--accent)'); this.disc = el('div', 'disc', el('div', 'plate', s.root)); if (s.o.cover) { const m = el('div', 'mid', this.disc); m.style.backgroundImage = `url("${s.o.cover}")`; } }
    build(line, k) {
      const n = el('div', 'n', this.s.root); n.style.fontSize = this.fs + 'em'; const groups = this.split(line, this.max).map((ws) => { const p = el('div', 'ph', n), words = ws.map((w, i) => { const soft = small(w) && ws.length > 1, x = el('span', soft ? 'w soft shadow' : 'w hard', p), cs = chars(soft && !this.s.capital ? w.text.toLocaleLowerCase() : soft ? w.text : caps(w.text)).map((c, j) => { const q = el('span', 'c', x); if (soft) q.textContent = c; else { el('span', 'up', q, c); el('span', 'dn', q, c); } return { q, j, s: rand(k * 31 + i * 7 + j * 3) }; }); if (!w.glue) p.append(' '); return { x, cs, w, soft }; }); return { p, words, from: ws[0].start }; });
      groups.forEach((g, i) => { g.to = i + 1 < groups.length ? groups[i + 1].from - 0.1 : line.out; const wide = g.p.offsetWidth / (this.s.unit * this.fs), room = Math.min(12.6, (this.s.w * 0.92) / (this.s.unit * this.fs)); g.fit = Math.min(1, room / Math.max(1, wide)); }); return { el: n, groups };
    }
    frame(t, i, early) { super.frame(t, i, early); this.disc.style.transform = `translateX(-50%) rotate(${t * 38}deg)`; this.disc.style.opacity = 0.9 * this.s.quiet(t, i); }
    paint(n, t) {
      n.el.style.top = this.s.y * 100 + '%'; for (const g of n.groups) { const l = clamp((t - g.to) / 0.2), live = t > g.from - 0.12 && l < 1; g.p.style.visibility = live ? 'visible' : 'hidden'; if (!live) continue; g.p.style.transform = `translate(-50%,-50%) scale(${g.fit * (1 + 0.012 * (t - g.from) + 0.015 * this.s.beat)})`; g.p.style.opacity = 1 - l;
        for (const { cs, w, soft } of g.words) for (const { q, j, s } of cs) { const p = clamp((t - w.start + 0.12 - j * 0.028) / 0.42), e = out3(p); if (soft) { q.style.opacity = clamp(p * 1.6); q.style.transform = `translateY(${(1 - e) * 0.22}em)`; continue; } const [a, b] = q.children, off = (1 - e) * (0.45 + s * 0.8) * (s > 0.5 ? 1 : -1), bye = l * 0.5 * (s > 0.5 ? 1 : -1); q.style.opacity = clamp(p * 3); a.style.transform = `translateX(${off - bye}em)`; b.style.transform = `translateX(${-off * 0.7 + bye}em)`; q.classList.toggle('raw', p < 0.55 + s * 0.4); } }
    }
  }

  /* ---------- Echo: the word being sung is huge. When the next one lands, it shrinks away and leaves a trail ---------- */
  class Echo {
    constructor(s) { this.s = s; this.words = s.lines.flatMap((l, k) => l.words.map((w) => ({ ...w, k, out: l.out }))); this.nodes = new Map(); this.words.forEach((w, i) => { w.i = i; const n = len(w); w.size = clamp(50 / Math.max(3, n), 5.4, 13); w.side = i % 2 ? 1 : -1; }); }
    /** Where a word stands, by how many words have followed it. */
    spot(w, age) { const at = [[0, 3.6, 1, 1, 0], [w.side * 13, -6.6, 0.5, 0.95, 0.35], [w.side * 7, -13, 0.3, 0.7, 1], [w.side * 4, -17, 0.22, 0, 1]], a = clamp(age, 0, 3), i = Math.min(2, Math.floor(a)), f = a - i; const flip = this.s.y < 0.4; return at[i].map((v, q) => mix(v, at[i + 1][q], f) * (flip && q === 1 ? -1 : 1)); }
    age(w, t) { let a = 0; for (let j = w.i + 1; j <= w.i + 3 && j < this.words.length; j++) { const q = this.words[j]; a += inOut((t - q.start + 0.14) / 0.3); } return a; }
    frame(t) {
      const W = this.words; if (!W.length) return; let i = 0; while (i + 1 < W.length && W[i + 1].start - 0.14 <= t) i++; for (const [k, n] of this.nodes) if (k < i - 3 || k > i) { n.e.remove(); this.nodes.delete(k); }
      for (let k = Math.max(0, i - 3); k <= i; k++) { const w = W[k]; let n = this.nodes.get(k); if (!n) { const e = el('div', 'pack', this.s.root), copies = Array.from({ length: 6 }, (_, q) => { const x = el('div', 'w' + (q ? ' g' : ' shadow'), e, w.text); if (!q) { const ic = this.s.icon(w); if (ic) el('span', 'ic', x, ic); } return x; }).reverse(); n = { e, copies }; this.nodes.set(k, n); }
        n.e.style.top = Math.max(this.s.y * this.s.h, 10.5 * this.s.unit) + 'px'; n.e.style.opacity = 1 - clamp((t - w.out) / 0.35); const moving = Math.abs(this.age(w, t) - this.age(w, t - 0.12)) > 0.004 || t - w.start < 0.3;
        n.copies.forEach((x, q) => { const g = n.copies.length - 1 - q, T = t - g * 0.022; x.style.visibility = g && !moving ? 'hidden' : 'visible'; if (g && !moving) return; const [X, Y, z, o, tint] = this.spot(w, this.age(w, T)), p = out3((T - w.start + 0.14) / 0.28), size = w.size * z; x.style.fontSize = size + 'em'; x.style.transform = `translate(-50%,-50%) translate(${X / size}em,${(Y + (1 - p) * 5) / size}em) scale(${(1.25 - 0.25 * p) * (1 + 0.03 * this.s.beat * (k === i))})`; x.style.opacity = (g ? 0.2 : 1) * o * clamp(p * 1.6); x.style.color = `color-mix(in oklab,var(--accent) ${tint * 100}%,var(--text))`; }); }
    }
  }

  /* ---------- Toybox: chunky painted letters that hop into the next word when they can be used again ---------- */
  const TOY = ['#ff5a4e', '#ffb629', '#3fc4ff', '#9b5cff', '#2fd48a', '#ff6fb5'];
  class Toybox {
    constructor(s) {
      this.s = s; this.box = el('div', 'box', s.root); this.words = []; this.nodes = new Map(); s.lines.forEach((l) => l.words.forEach((w) => { const cs = chars(w.text.replace(/[,.;:!?"“”]+$/u, '')).map((c) => (s.capital ? c : c.toLocaleLowerCase())); if (cs.length) this.words.push({ start: w.start, end: w.end, out: l.out, cs, ic: s.icon(w) }); }));
      // Match letters with the word before, so they can travel instead of vanish.
      let id = 0, old = []; this.words.forEach((w, i) => { const pool = [...old], gap = i ? w.start - this.words[i - 1].start : 9; w.ids = w.cs.map((c) => { const at = gap < 3 ? pool.findIndex((o) => o.c === c) : -1; return at >= 0 ? pool.splice(at, 1)[0].id : id++; }); old = w.cs.map((c, j) => ({ c, id: w.ids[j] })); });
      const m = document.createElement('canvas').getContext('2d'); m.font = `700 100px ${s.font}`; this.words.forEach((w) => { const ws = w.cs.map((c) => m.measureText(c).width / 100 + 0.05), all = ws.reduce((a, b) => a + b, 0); w.size = clamp(66 / Math.max(2.2, all), 6, 15); let x = -all / 2; w.at = ws.map((q, j) => { const c = x + q / 2; x += q; const f = all > 1 ? c / (all / 2) : 0; return { x: c * w.size, y: (f * f * 0.16 + (rand(w.start * 7 + j) - 0.5) * 0.16) * w.size, r: f * 9 + (rand(w.start * 3 + j) - 0.5) * 12 }; }); });
      this.bits = Array.from({ length: 9 }, (_, i) => { const b = el('i', 'bit b' + (i % 3), this.box); b.style.background = TOY[i % 6]; return b; });
    }
    letter(id, c) { const e = el('div', 'let', this.box), hue = TOY[Math.floor(rand(id * 3.7) * 6)]; e.style.setProperty('--h', hue); el('span', 'bk', e, c); el('span', 'ft p' + Math.floor(rand(id * 9.1 + 1) * 4), e, c); return e; }
    frame(t) {
      const W = this.words; if (!W.length) return; let i = 0; while (i + 1 < W.length && W[i + 1].start - 0.1 <= t) i++; const w = W[i], p = W[i - 1], n = W[i + 1], since = t - w.start + 0.1, bye = clamp((t - Math.min(w.out, (n?.start ?? 1e9) - 0.1)) / 0.3) * (t > w.out ? 1 : 0); this.box.style.top = clamp(this.s.y * this.s.h, 11 * this.s.unit, this.s.h - 11 * this.s.unit) + 'px';
      const live = new Set(w.ids); const near = p && w.start - p.start < 3 ? p : null, leaving = near && since < 0.4 ? near.ids.filter((q) => !live.has(q)) : []; for (const [k, e] of this.nodes) if (!live.has(k) && !leaving.includes(k)) { e.remove(); this.nodes.delete(k); }
      const put = (e, x, y, r, size, z, o) => { e.style.fontSize = size + 'em'; e.style.transform = `translate(-50%,-50%) translate(${x / size}em,${y / size}em) rotate(${r}deg) scale(${z})`; e.style.opacity = o; };
      w.ids.forEach((id, j) => { let e = this.nodes.get(id); if (!e) this.nodes.set(id, (e = this.letter(id, w.cs[j]))); const a = w.at[j], was = near ? near.ids.indexOf(id) : -1, wob = Math.sin(t * 2.3 + j * 1.1) * 0.12 * w.size * 0.12, hop = this.s.beat * 0.5 * (j % 2 ? 1 : -1); if (was >= 0) { const b = near.at[was], q = inOut(since / 0.34); put(e, mix(b.x, a.x, q), mix(b.y, a.y, q) - Math.sin(q * Math.PI) * 3.4 + wob, mix(b.r, a.r, q) + Math.sin(q * Math.PI) * 22 + hop * 4, mix(near.size, w.size, q), 1, 1 - bye); } else { const q = clamp((since - 0.04 * j) / 0.32); put(e, a.x, a.y + wob - (1 - out3(q)) * 3, a.r + (1 - out3(q)) * 70 * (j % 2 ? 1 : -1) + hop * 4, w.size, 0.2 + 0.8 * back(q), clamp(q * 3) * (1 - bye)); } });
      for (const id of leaving) { const j = near.ids.indexOf(id), e = this.nodes.get(id) || this.letter(id, near.cs[j]); this.nodes.set(id, e); const a = near.at[j], q = clamp(since / 0.34); put(e, a.x * (1 + q * 0.5), a.y + q * q * 13 - q * 3, a.r + q * 130 * (j % 2 ? 1 : -1), near.size, 1 - q * 0.5, 1 - q); }
      this.bits.forEach((b, k) => { const a = k * 2.4 + t * 0.12, r = 27 + 13 * rand(k * 3); b.style.transform = `translate(${Math.cos(a) * r}em,${Math.sin(a) * r * 0.46}em) rotate(${t * 40 * (k % 2 ? 1 : -1) + k * 50}deg) scale(${1 + 0.4 * this.s.beat})`; b.style.opacity = (1 - bye) * 0.95; });
    }
  }

  /** Directional blur, in a few fixed steps, for things that rush past. `x` and `y` are how far it reaches, in screen units. */
  let serial = 0; const rush = (s, x, y) => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), id = 'rush' + serial++; v.style.cssText = 'width:0;height:0'; v.innerHTML = [1, 2, 3, 4, 5].map((q) => `<filter id="${id}-${q}" x="${x ? -60 : -10}%" y="${y ? -120 : -20}%" width="${x ? 220 : 120}%" height="${y ? 340 : 140}%"><feGaussianBlur stdDeviation="${((x * s.unit * q) / 5).toFixed(2)} ${((y * s.unit * q) / 5).toFixed(2)}"/></filter>`).join(''); s.root.append(v); return (a) => { const q = Math.min(5, Math.ceil(clamp(a) * 5 - 0.2)); return q > 0 ? `url(#${id}-${q})` : 'none'; }; };
  const setf = (n, f) => { if (n.f !== f) n.x.style.filter = n.f = f; };

  /* ---------- Flyby: the next words wait far away. Each one rushes in, lands, and streaks past below you ---------- */
  class Flyby {
    constructor(s) { this.s = s; this.words = s.lines.flatMap((l) => l.words.map((w) => ({ ...w, out: l.out }))); this.nodes = new Map(); this.blur = rush(s, 0, 2.6); this.sparks = Array.from({ length: 16 }, () => el('i', 'spark', s.root)); }
    frame(t) {
      const W = this.words, s = this.s; if (!W.length) return; let i = 0; while (i + 1 < W.length && W[i + 1].start - 0.1 <= t) i++; for (const [k, n] of this.nodes) if (k < i - 1 || k > i + 3) { n.x.remove(); this.nodes.delete(k); }
      const far = Math.max(-21, 3.4 - (s.y * s.h) / s.unit), leave = (k) => Math.min(W[k].out, (W[k + 1]?.start ?? 1e9) - 0.12), early = t < W[i].start - 0.1;
      for (let k = Math.max(0, i - 1); k <= Math.min(W.length - 1, i + 3); k++) {
        const w = W[k]; let n = this.nodes.get(k); if (!n) { const x = el('div', 'w shadow', s.root, w.text), ic = s.icon(w); if (ic) el('span', 'ic', x, ic); let size = clamp(62 / Math.max(3.4, len(w)), 6, 17); x.style.fontSize = size + 'em'; const wide = x.offsetWidth; if (wide > s.w * 0.9) { size *= (s.w * 0.9) / wide; x.style.fontSize = size + 'em'; } n = { x, size, half: x.offsetHeight / 2 }; this.nodes.set(k, n); }
        const land = out3((t - w.start + 0.24) / 0.27), bye = clamp((t - leave(k)) / 0.3), gone = bye * bye, back0 = k - i - (early ? 0 : 1), slot = Math.max(0, back0); n.x.style.top = clamp(s.y * s.h, n.half + s.h * 0.02, s.h - n.half - s.h * 0.02) + 'px'; n.x.style.zIndex = 50 - (k - i);
        const queue = far - slot * 2.5, wait = k > i || early ? clamp((3.2 - (k - i)) / 1.4) * 0.62 * clamp(1 - (w.start - t - 2.5) / 1.5) : 0, tiny = Math.max(0.12, 2 / n.size); const y = mix(queue, 0, land) + gone * 30, z = mix(tiny, 1 + 0.02 * s.beat + 0.014 * Math.max(0, t - w.start), land) * (1 + gone * 2.4);
        n.x.style.opacity = Math.max(wait, clamp(land * 1.7)) * (1 - bye * bye); n.x.style.visibility = bye >= 1 ? 'hidden' : 'visible'; n.x.style.transform = `translate(-50%,-50%) translateY(${(y / n.size).toFixed(4)}em) scale(${z.toFixed(4)})`; setf(n, this.blur(land > 0 && land < 0.97 ? (1 - land) * 1.2 : gone * 1.6));
      }
      const age = t - W[i].start + 0.05; this.sparks.forEach((p, q) => { const a = rand(i * 17 + q) * TAU, v = 16 + 34 * rand(i * 7 + q * 3), e = out3(age / 0.75), r = 4 + v * e; p.style.top = s.y * 100 + '%'; p.style.opacity = early || age < 0 ? 0 : clamp(1.25 - age / 0.6) * 0.8; p.style.transform = `rotate(${a}rad) translateX(${r}em) scaleX(${(1.6 * (1 - e) + 0.12).toFixed(3)})`; });
    }
  }

  /* ---------- Smear: words thrown in sideways, as if someone dragged the ink. Made for the Marker font ---------- */
  class Smear extends Lines {
    constructor(s) { super(s, 1, 0); this.blur = rush(s, 3.2, 0); }
    build(line, k) {
      const n = el('div', 'n', this.s.root), ws = line.words, step = ws.length <= 7 ? ws.length : ws.length < 12 ? Math.ceil(ws.length / 2) : 6, groups = []; for (let i = 0; i < ws.length; i += step) { const part = ws.slice(i, i + step), col = el('div', 'col', n), words = []; wrap(part, 13).forEach((r, q) => { const row = el('div', 'rw', col); row.style.marginLeft = (rand(k * 5 + q) - 0.5) * 1.1 + 'em'; r.forEach((w) => { const j = words.length, loud = !small(w) && rand(k * 11 + j) > 0.45, x = el('span', 'w shadow', row, loud ? caps(w.text) : w.text); x.style.fontSize = (small(w) ? 0.78 : 0.95 + 0.4 * rand(k * 3 + j)) + 'em'; const ic = this.s.icon(w); if (ic) el('span', 'ic', x, ic); if (!w.glue) row.append(' '); words.push({ x, w, j, tilt: (rand(k * 13 + j * 7) - 0.5) * 9, drop: (rand(k * 19 + j * 3) - 0.5) * 0.16 }); }); }); groups.push({ col, words, from: part[0].start }); }
      n.style.fontSize = '8em'; n.style.fontSize = Math.min(...groups.map((g) => fit(this.s, g.col, 8, 92)), 46 / Math.max(...groups.map((g) => g.col.offsetHeight / (8 * this.s.unit)))) + 'em'; groups.forEach((g, i) => { g.to = groups[i + 1] ? groups[i + 1].from - 0.08 : line.out; }); return { el: n, groups };
    }
    paint(n, t, k) {
      n.el.style.top = this.s.y * 100 + '%'; const tick = Math.floor(t * 7); for (const g of n.groups) { const l = clamp((t - g.to) / 0.24), live = t > g.from - 0.12 && l < 1; g.col.style.visibility = live ? 'visible' : 'hidden'; if (!live) continue; g.col.style.opacity = 1 - l; g.col.style.transform = `translate(-50%,-50%) scale(${1 + 0.02 * this.s.beat})`;
        for (const q of g.words) { const p = clamp((t - q.w.start + 0.12) / 0.3), e = out3(p), dir = (q.j + k) % 2 ? 1 : -1, off = (1 - e) * 1.9 * dir - l * l * 3 * dir, boil = (rand(tick * 3 + q.j) - 0.5) * 1.6; q.x.style.opacity = clamp(p * 2.4); q.x.style.transform = `translate(${off.toFixed(3)}em,${q.drop}em) rotate(${(q.tilt + boil).toFixed(2)}deg) skewX(${((1 - e) * -26 * dir).toFixed(1)}deg)`; setf(q, this.blur(Math.max(1 - e, l))); q.x.style.color = `color-mix(in oklab,var(--accent) ${Math.round(clamp(1 - (t - q.w.start) / 0.6) * 100)}%,var(--text))`; } }
    }
  }

  /* ---------- Spread: a line set wide, its words standing far apart from edge to edge ---------- */
  class Spread extends Lines {
    constructor(s) { super(s, 1, 0); }
    build(line, k) {
      const n = el('div', 'n', this.s.root), col = el('div', 'col', n), total = line.words.reduce((a, w) => a + len(w) + 1, 0), words = [], rows = wrap(line.words, total > 40 ? Math.ceil(total / 3) + 2 : total > 13 ? Math.ceil(total / 2) + 2 : 40); col.style.width = this.s.w * 0.92 + 'px';
      rows.forEach((r, q) => { const row = el('div', 'rw' + (r.length === 1 ? (q + k) % 2 ? ' end' : ' mid' : ''), col); r.forEach((w) => { const x = el('span', 'w shadow', row, w.text), ic = this.s.icon(w); if (ic) el('span', 'ic', x, ic); words.push({ x, w, r: q }); }); }); n.style.fontSize = '8.6em'; const widest = Math.max(...[...col.children].map((r) => [...r.children].reduce((a, x) => a + x.offsetWidth, 0) + (r.children.length - 1) * 1.6 * this.s.unit)); n.style.fontSize = Math.min(8.6, (8.6 * this.s.w * 0.9) / widest) + 'em'; return { el: n, words };
    }
    paint(n, t, k, rel) { const l = rel < 0 ? clamp((t - n.line.out) / 0.4) : clamp((t - n.line.out) / 0.5), since = t - n.line.start; n.el.style.top = this.s.y * 100 + '%'; n.el.style.opacity = 1 - l; n.el.style.transform = `translateY(-50%) scale(${1 + 0.008 * since + 0.03 * l})`; for (const q of n.words) { const p = clamp((t - q.w.start + 0.14) / 0.55), e = out3(p); q.x.style.opacity = clamp(p * 1.6); q.x.style.transform = `translate(${((1 - e) * (q.r % 2 ? 0.35 : -0.35)).toFixed(3)}em,${((1 - e) * 0.1).toFixed(3)}em)`; setf(q, p < 1 ? `blur(${((1 - e) * 0.1).toFixed(3)}em)` : 'none'); } }
  }

  /* ---------- Karaoke: two outlined lines that take turns and fill up as they are sung ---------- */
  class Karaoke {
    constructor(s) { this.s = s; this.nodes = new Map(); }
    build(line, k) { const s = this.s, x = el('div', 'kr ' + (k % 2 ? 'low' : 'up'), s.root), words = line.words.map((w) => { const q = el('span', 'w', x); el('span', 'lo', q, w.text); const hi = el('span', 'hi', q, w.text), ic = s.icon(w); if (ic) el('span', 'ic', x, ic); if (!w.glue) x.append(' '); return { hi, w }; }); let em = 7; x.style.fontSize = em + 'em'; const wide = x.offsetWidth; if (wide > s.w * 0.84) em *= (s.w * 0.84) / wide; const long = em < 4.7; if (long) em = 5.2; x.style.fontSize = em + 'em'; if (long) { x.style.whiteSpace = 'normal'; x.style.width = s.w * 0.84 + 'px'; } return { x, words, h: x.offsetHeight }; }
    frame(t, i, early) {
      const s = this.s, L = s.lines; for (const [k, n] of this.nodes) if (k < i - 1 || k > i + 1) { n.x.remove(); this.nodes.delete(k); }
      for (let k = Math.max(0, i - 1); k <= Math.min(L.length - 1, i + 1); k++) { const l = L[k]; let n = this.nodes.get(k); if (!n) this.nodes.set(k, (n = face(l, () => this.build(l, k)))); const near = l.start - (k ? L[k - 1].end : 0) < 9, from = k ? (near ? Math.max(L[k - 1].start + 0.25, (k > 1 ? L[k - 2].out : 0) + 0.1) : l.start - 2.5) : l.start - 2.5, a = clamp((t - from) / 0.35) * (1 - clamp((t - Math.max(l.end + 0.12, Math.min(l.out, l.end + 1))) / 0.3)), gap = 1.1 * s.unit, half = n.h + gap / 2, mid = clamp(s.y * s.h, half + s.h * 0.03, s.h - half - s.h * 0.03);
        n.x.style.opacity = a; n.x.style.top = (k % 2 ? mid + gap / 2 : mid - gap / 2 - n.h) + 'px'; n.x.style.transform = `translateY(${((1 - out3((t - from) / 0.4)) * 0.18).toFixed(3)}em)`; for (const { hi, w } of n.words) { const p = clamp((t - w.start) / Math.max(0.08, w.end - w.start)); hi.style.clipPath = side(l, ((1 - p) * 116 - 16).toFixed(1), -16); } }
    }
  }

  /* ---------- Blocks: every row set to the same width. The whole block is there, unlit, and a soft lamp follows the voice ---------- */
  class Blocks extends Lines {
    constructor(s) { super(s, 1, 0); this.lamp = el('div', 'lamp', s.root); }
    build(line, k) {
      const { s } = this, n = el('div', 'n', s.root), col = el('div', 'col', n), total = line.words.reduce((a, w) => a + len(w) + 1, 0), rows = wrap(line.words, total < 12 ? 7 : total < 26 ? 11 : total < 48 ? 15 : 20), W = 74 * s.unit, layers = [el('div', 'dim', col), el('div', 'lit', col)], words = [];
      rows.forEach((r, q) => { const pair = layers.map((l) => el('div', 'rw', l)); r.forEach((w) => { const [, x] = pair.map((p) => { const e = el('span', 'w', p, w.text), ic = s.icon(w); if (ic) el('span', 'ic', e, ic); if (!w.glue) p.append(' '); return e; }); words.push({ x, w }); }); const size = Math.min(15 * s.unit, (W / Math.max(1, pair[0].offsetWidth / (parseFloat(getComputedStyle(pair[0]).fontSize) || 1)))); for (const p of pair) p.style.fontSize = size + 'px'; });
      const tall = layers[0].offsetHeight, k1 = Math.min(1, (s.h * 0.8) / tall, (50 * s.unit) / tall); if (k1 < 1) for (const r of col.querySelectorAll('.rw')) r.style.fontSize = parseFloat(r.style.fontSize) * k1 + 'px'; for (const q of words) { const r = q.x.parentElement; q.cx = q.x.offsetLeft + q.x.offsetWidth / 2; q.cy = r.offsetTop + r.offsetHeight / 2; } return { el: n, col, lit: layers[1], words, w: col.offsetWidth, h: col.offsetHeight };
    }
    frame(t, i, early) { this.on = early ? clamp((t - (this.s.lines[0]?.start || 0) + 1.2) / 0.6) : this.s.quiet(t, i); super.frame(t, i, early); }
    paint(n, t, k, rel) {
      const s = this.s, next = s.lines[k + 1], p = rel < 0 ? inOut((t - next.start + LEAD + 0.05) / 0.62) : k ? inOut((t - n.line.start + LEAD + 0.05) / 0.62) : 1, d = rel < 0 ? -p : 1 - p, side = k % 2 ? 1 : -1; n.el.style.top = s.y * 100 + '%'; n.el.style.opacity = rel < 0 ? 1 - p : this.on * clamp(p * 1.6); n.el.style.transform = `translate(${(d * 86).toFixed(2)}em,-50%) translateY(${(d * 16 * side).toFixed(2)}em) rotate(${(d * 5 * side).toFixed(2)}deg)`;
      let x = n.words[0].cx, y = n.words[0].cy; for (const q of n.words) { const e = inOut((t - q.w.start + 0.14) / 0.34); x = mix(x, q.cx, e); y = mix(y, q.cy, e); q.x.style.opacity = out3((t - q.w.start + 0.08) / 0.24); }
      n.lit.style.maskImage = `radial-gradient(circle ${(25 + 3 * s.beat).toFixed(1)}em at ${x.toFixed(1)}px ${y.toFixed(1)}px,#000 22%,rgba(0,0,0,.42))`; if (rel === 0) { this.lamp.style.opacity = this.on * (0.62 + 0.2 * s.beat); this.lamp.style.transform = `translate(${(s.w / 2 - n.w / 2 + x).toFixed(1)}px,${(s.y * s.h - n.h / 2 + y).toFixed(1)}px)`; }
    }
  }

  /* ---------- Lyric wall: rows of huge words running both ways behind a clear card with the song on it ---------- */
  class Marquee {
    constructor(s) {
      this.s = s; this.nodes = null; const rows = s.h < s.w * 0.4 ? 3 : 5, all = s.lines.map((l) => l.text || l.words.map((w) => w.text).join(' ')); this.wall = el('div', 'rows', s.root); this.rows = Array.from({ length: rows }, (_, q) => { const r = el('div', 'mrow say', this.wall), from = Math.floor((q * all.length) / rows); let text = ''; for (let i = 0; i < all.length && text.length < 150; i++) text += all[(from + i) % all.length] + '  ·  '; r.textContent = text + text; r.style.fontSize = (s.h / rows) * 0.86 + 'px'; r.style.top = (q * 100) / rows + '%'; r.style.height = 100 / rows + '%'; return { r, wide: r.offsetWidth / 2, v: 5 + 3.4 * rand(q * 3 + 1) }; });
      const c = (this.card = s.glass(el('div', 'share dim', s.root), 'own')); s.place(c, 17, 23.4, 1.95); const im = el('div', 'im', c); if (s.o.cover) im.style.backgroundImage = `url("${s.o.cover}")`; el('div', 'ti', c, s.o.title || 'Now singing'); this.now = el('div', 'now say', c); this.next = el('div', 'nx say', c); this.at = -2;
    }
    frame(t, i, early) {
      const s = this.s, a = early ? 0 : s.quiet(t, i); this.wall.style.opacity = 0.42 + 0.5 * a; this.rows.forEach(({ r, wide, v }, q) => { const x = (t * v * s.unit) % wide; r.style.transform = `translateX(${(q % 2 ? x - wide : -x).toFixed(1)}px)`; r.style.opacity = 0.75 + 0.25 * Math.sin(t * 0.7 + q * 1.4) + 0.15 * s.beat; });
      this.card.style.transform = `translateX(-50%) perspective(60em) rotate(${(-5 + 1.6 * Math.sin(t * 0.5)).toFixed(2)}deg) rotateY(${(9 * Math.sin(t * 0.37)).toFixed(2)}deg) translateY(${(0.3 * Math.sin(t * 0.8)).toFixed(3)}em)`; const k = early ? 0 : i, l = s.lines[k]; if (!l) return;
      if (this.at !== k) { this.at = k; this.now.replaceChildren(); this.now.dir = this.next.dir = 'auto'; if (l.rtl) this.now.dir = 'rtl'; else this.now.dir = 'ltr'; this.words = l.words.map((w) => { const x = el('span', 'w', this.now); el('span', 'lo', x, w.text); const hi = el('span', 'hi', x, w.text), ic = s.icon(w); if (ic) el('span', 'ic', this.now, ic); if (!w.glue) this.now.append(' '); return { hi, w }; }); this.next.textContent = s.lines[k + 1]?.text || ''; let size = 1.62 * Math.min(1.25, s.face.k || 1); this.now.style.fontSize = size + 'em'; const px = parseFloat(getComputedStyle(this.card).fontSize); while (size > 0.8 && this.now.offsetHeight > 5.6 * px) this.now.style.fontSize = (size -= 0.08) + 'em'; }
      for (const { hi, w } of this.words) hi.style.clipPath = side(l, ((1 - clamp((t - w.start) / Math.max(0.08, w.end - w.start))) * 110 - 10).toFixed(1), -10, 20); const p = out3((t - l.start + LEAD) / 0.4); this.now.style.opacity = p; this.now.style.transform = `translateY(${(1 - p) * 0.5}em)`; this.next.style.opacity = 0.5 * p;
    }
    get stays() { return true; }
  }

  /* ---------- Playbill: heavy capitals with one word handwritten across them ---------- */
  class Playbill extends Lines {
    constructor(s) { super(s, 1, 0); }
    build(line, k) {
      const { s } = this, n = el('div', 'n', s.root), ws = line.words, step = ws.length <= 8 ? ws.length : ws.length < 14 ? Math.ceil(ws.length / 2) : 7, groups = []; for (let i = 0; i < ws.length; i += step) {
        const part = ws.slice(i, i + step), col = el('div', 'col', n), words = [], add = (row, w, kind) => { const x = el('span', 'w ' + kind, row, kind === 'hand' ? w.text.replace(/[,.;:]+$/u, '').toLocaleLowerCase() : caps(w.text)), ic = kind !== 'tiny' && s.icon(w); if (ic) el('span', 'ic', x, ic); if (!w.glue) row.append(' '); words.push({ x, w, kind }); }; let key = held(part); if (!key) for (const w of part) if (!small(w) && len(w) < 11 && (!key || len(w) > len(key) || (len(w) === len(key) && rand(k + len(w)) > 0.5))) key = w; const at = part.length > 1 ? part.indexOf(key) : -1;
        const rows = (list) => { if (!list.length) return; if (list.every(small)) { const r = el('div', 'rw tl', col); list.forEach((w) => add(r, w, 'tiny')); } else { let head = 0; while (list.length - head > 1 && small(list[head]) && head < 3) head++; if (head) { const r = el('div', 'rw tl', col); list.slice(0, head).forEach((w) => add(r, w, 'tiny')); } wrap(list.slice(head), 12).forEach((r) => { const row = el('div', 'rw', col); r.forEach((w) => add(row, w, 'loud')); }); } };
        if (at < 0) rows(part); else { rows(part.slice(0, at)); add(el('div', 'rw hd', col), part[at], 'hand'); rows(part.slice(at + 1)); } groups.push({ col, words, from: part[0].start }); }
      n.style.fontSize = '9.4em'; n.style.fontSize = Math.min(...groups.map((g) => fit(s, g.col, 9.4, 90)), 48 / Math.max(...groups.map((g) => g.col.offsetHeight / (9.4 * s.unit)))) + 'em'; groups.forEach((g, i) => { g.to = groups[i + 1] ? groups[i + 1].from - 0.08 : line.out; }); return { el: n, groups };
    }
    paint(n, t) { n.el.style.top = this.s.y * 100 + '%'; for (const g of n.groups) { const l = clamp((t - g.to) / 0.22), live = t > g.from - 0.12 && l < 1; g.col.style.visibility = live ? 'visible' : 'hidden'; if (!live) continue; g.col.style.opacity = 1 - l; g.col.style.transform = `translate(-50%,-50%) scale(${1 + 0.018 * this.s.beat + 0.008 * (t - g.from) + 0.04 * l})`;
      for (const q of g.words) { const slow = q.kind === 'hand' ? clamp((q.w.end - q.w.start) * 0.9, 0.3, 0.8) : 0.24, p = clamp((t - q.w.start + 0.1) / slow), e = out3(p); if (q.kind === 'hand') { q.x.style.clipPath = p < 1 ? side(n.line, ((1 - inOut(p)) * 125 - 25).toFixed(1), -25, 40) : 'none'; q.x.style.opacity = p > 0 ? 1 : 0; } else { q.x.style.opacity = clamp(p * 2.5); q.x.style.transform = p < 1 ? `translateY(${((1 - e) * 0.3).toFixed(3)}em) scale(${(1.14 - 0.14 * e).toFixed(3)})` : 'none'; } } } }
  }

  /* ---------- Glass: a lit glass card with the first line, then the next ones drop in below it like notifications ---------- */
  class Glass {
    constructor(s) { this.s = s; this.sets = new Map(); }
    /** Four lines belong together: one card and three notifications. */
    make(g) {
      const { s } = this, box = el('div', 'set', s.root), items = [], edges = g ? [2, 1].map((q) => el('i', 'edge e' + q, box)) : []; s.place(box, 28, 20.5, 2.5, 1.2);
      s.lines.slice(g * 4, g * 4 + 4).forEach((line, j) => face(line, () => {
        const c = s.glass(el('div', j ? 'pane g-note' : 'pane g-big', box)), sign = line.words.map((w) => s.icon(w)).find(Boolean) || (s.o.icons === false ? null : ['\u2764\ufe0f', '\u2728', '\u2b50', '\u2728'][j]); let head = null, when, bar = null, body;
        if (!j) { el('i', 'lit', c); head = el('div', 'g-hd', c); if (sign) el('span', 'ic', head, sign); el('b', '', head, s.o.title || 'Now singing'); when = el('span', 'at', head); body = el('div', 'say', c); bar = el('i', 'fill', el('div', 'line', c)); }
        else { const im = el('div', 'im', c); if (sign) el('span', 'ic', im, sign); else if (s.o.cover) im.style.background = `url("${s.o.cover}") center/cover`; body = el('div', 'say', c); when = el('span', 'at', c); }
        const ws = line.words.map((w) => { const x = el('span', 'w', body, w.text); if (!w.glue) body.append(' '); return { x, w }; }), room = j ? 2.75 : 4.9, em = c.offsetWidth / (j ? 28 : 25); let size = (j ? 1.12 : 1.72) * Math.min(1.25, s.face.k || 1); body.style.fontSize = size + 'em';
        while (size > 0.7 && body.offsetHeight > room * em) { size -= 0.08; body.style.fontSize = size + 'em'; }   // long lines get smaller letters instead of a cut-off end
        items.push({ c, line, ws, head, when, bar, body });
      })); return { box, items, edges };
    }
    frame(t, i, early) {
      const { s } = this, g = Math.max(0, i) >> 2, next = s.lines[g * 4]; for (const [k, v] of this.sets) if (k > g || k < g - 1 || (k === g - 1 && t > next.start + 0.5)) { v.box.remove(); this.sets.delete(k); }
      for (const k of t < next.start + 0.4 && g ? [g - 1, g] : [g]) if (!this.sets.has(k)) this.sets.set(k, this.make(k)); const show = early ? 0 : s.quiet(t, i);
      for (const [k, { box, items, edges }] of this.sets) {
        const gone = k < g ? inOut((t - next.start + LEAD) / 0.42) : 0; const seen = show * (1 - gone); box.style.transform = `translate(-50%,${-gone * 7}em) scale(${1 - gone * 0.06})`; box.style.zIndex = k;   // a see-through box would hide the picture from its glass, so each card fades on its own
        const at = items.map((n) => (t - n.line.start + LEAD) / 0.5), last = at.findLastIndex((p) => p > 0);
        items.forEach((n, j) => {
          const p = clamp(at[j]), e = out3(p), wet = p < 1 && p > 0; n.c.style.visibility = p > 0 ? 'visible' : 'hidden'; if (p <= 0) return;
          for (const { x, w } of n.ws) { const q = clamp((t - w.start + 0.12) / 0.28), z = out3(q), key = q >= 1 ? 1 : q; if (x.k === key) continue; x.k = key; x.style.opacity = z; x.style.transform = q < 1 ? `translateY(${(1 - z) * 0.3}em)` : 'none'; x.style.filter = q < 1 ? `blur(${((1 - z) * 0.16).toFixed(3)}em)` : 'none'; }
          if (!j) {
            const back = last > 0 ? inOut(at[1]) : 0, d = n.line.end - n.line.start; n.c.style.opacity = seen * clamp(p * 1.6); n.c.style.transform = `translateY(${(1 - e) * -5}em) scale(${0.94 + 0.06 * e})`; n.c.style.filter = wet ? `blur(${(1 - e) * 0.5}em)` : 'none'; n.head.style.opacity = 1 - back; edges.forEach((x, q) => { const y = out3((t - n.line.start - 0.12 - q * 0.1) / 0.5) * (1 - back); x.style.opacity = y * seen; x.style.transform = `translateY(${(1 - y) * 0.9}em)`; });   // the earlier cards, folded away above
            n.c.style.setProperty('--top', `${back * 38}%`); n.c.style.setProperty('--fade', (1 - back).toFixed(3));
            const said = n.ws.filter((x) => t >= x.w.start && s.icon(x.w)).at(-1), sign = said && s.icon(said.w); if (sign && sign !== n.sign && n.head.firstChild?.classList?.contains('ic')) { n.sign = sign; const old = n.head.firstChild; old.replaceWith(el('span', 'ic', n.head, sign)); }
            const now = Math.max(0, Math.floor(t)); n.when.textContent = `${Math.floor(now / 60)}:${String(now % 60).padStart(2, '0')}`; n.bar.style.width = clamp((t - n.line.start) / Math.max(0.3, d)) * 100 + '%';
            const st = n.c.style, a = t * 0.5 + k * 2; st.setProperty('--ax', `${12 + 14 * Math.sin(a)}%`); st.setProperty('--ay', `${88 + 14 * Math.cos(a * 0.8)}%`); st.setProperty('--bx', `${60 + 22 * Math.sin(a * 0.7 + 2)}%`); st.setProperty('--by', `${78 + 20 * Math.cos(a * 0.6)}%`); st.setProperty('--cx', `${88 - 16 * Math.cos(a * 0.5)}%`); st.setProperty('--cy', `${12 + 18 * Math.sin(a * 0.9)}%`); st.setProperty('--glow', (0.8 + 0.25 * s.beat).toFixed(3)); return;
          }
          // The newest one is in front. The ones before it slide down behind, until only their edges show.
          const deep = items.slice(j + 1).reduce((v, _, q) => v + (at[j + 1 + q] > 0 ? inOut(at[j + 1 + q]) : 0), 0), age = Math.round(t - n.line.start); n.when.textContent = age < 5 ? 'now' : age + 's'; n.c.style.zIndex = 5 + j; n.c.style.opacity = seen * clamp(p * 1.8) * clamp(2.6 - deep); n.c.style.transform = `translateY(${13.6 + (1 - e) * 3.2 + Math.min(2, deep) * 0.62}em) scale(${(0.93 + 0.07 * e) * (1 - 0.045 * deep)})`; n.c.style.filter = wet ? `blur(${((1 - e) * 0.45).toFixed(3)}em)` : 'none'; n.c.style.clipPath = deep > 0.01 ? `inset(${Math.min(1, deep) * 4.62}em -1em -2em -1em)` : 'none'; n.c.style.setProperty('--in', clamp(1 - deep * 1.6).toFixed(3));
        });
      }
    }
  }

  return {
    drift: { cat: 'type', name: 'Drift', about: 'Words ride a slow wave out of a blur. A held word gets a solid block, and the last line floats away.', make: Drift },
    stars: { cat: 'scene', name: 'Stars', about: 'Each word is a star. The lines between them grow into one large constellation.', make: Stars },
    headline: { cat: 'type', name: 'Headline', about: 'Capitals set like a gig poster, with the small words tucked in and some left as outlines.', make: Headline },
    drum: { cat: 'type', name: 'Drum', about: 'Words roll towards you on a barrel, with the next one waiting underneath.', make: Drum },
    tumble: { cat: 'type', name: 'Tumble', about: 'Words pile up at odd angles while the view swings from one pile to the next.', make: Tumble },
    splice: { cat: 'type', name: 'Splice', about: 'Thin italics beside heavy capitals that are cut in two and slide together, above a turning record.', make: Splice },
    echo: { cat: 'type', name: 'Echo', about: 'One huge word at a time. The last ones shrink away and leave a trail.', make: Echo },
    toybox: { cat: 'type', name: 'Toybox', about: 'Chunky painted letters. Any that the next word needs hop across to it.', make: Toybox },
    glass: { cat: 'phone', name: 'Glass', about: 'A glass card lit by the album’s colours. The next lines drop in below it like notifications.', make: Glass },
    flyby: { cat: 'type', name: 'Flyby', about: 'The next words wait far off, rush at you, land, and streak away underneath.', make: Flyby },
    smear: { cat: 'type', name: 'Smear', about: 'Words thrown in sideways like dragged ink. Try it with the Marker font.', make: Smear },
    spread: { cat: 'type', name: 'Spread', about: 'A line set from edge to edge with its words far apart. Try it with Film serif.', make: Spread },
    karaoke: { cat: 'type', name: 'Karaoke', about: 'Two outlined lines that take turns and fill up as they are sung.', make: Karaoke },
    blocks: { cat: 'type', name: 'Spotlight', about: 'Every row is set to one width. The block waits in the dark and a soft lamp follows the voice.', make: Blocks },
    marquee: { cat: 'phone', name: 'Marquee', about: 'Rows of huge words run both ways behind a clear card with the cover and the line.', make: Marquee },
    playbill: { cat: 'type', name: 'Playbill', about: 'Heavy capitals with one word handwritten across them.', make: Playbill },
  };
}
