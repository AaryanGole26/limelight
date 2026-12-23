'use strict';
/** Pick three glow-friendly colours from a small BGRA bitmap of the album cover. */
function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, Math.min(1, s), l];
}
function hex(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

function palette(bgra) {
  const bins = Array.from({ length: 24 }, () => ({ w: 0, x: 0, y: 0, s: 0, l: 0 }));
  let grey = 0, greyL = 0, n = 0;
  for (let i = 0; i + 3 < bgra.length; i += 4) {
    const [h, s, l] = hsl(bgra[i + 2], bgra[i + 1], bgra[i]);
    n++;
    const vivid = s * (1 - Math.abs(2 * l - 1));                // colourfulness as the eye sees it
    if (vivid < 0.08) { grey++; greyL += l; continue; }
    const b = bins[Math.floor(h / 15) % 24], w = vivid ** 1.3, a = (h * Math.PI) / 180;
    b.w += w; b.x += Math.cos(a) * w; b.y += Math.sin(a) * w; b.s += s * w; b.l += l * w;
  }
  const found = bins.filter((b) => b.w > 0).map((b) => ({
    w: b.w, h: ((Math.atan2(b.y, b.x) * 180) / Math.PI + 360) % 360, s: b.s / b.w, l: b.l / b.w,
  })).sort((a, b) => b.w - a.w);
  const total = found.reduce((a, b) => a + b.w, 0);
  if (!found.length || total / n < 0.006) {                      // black-and-white cover
    const l = grey ? greyL / grey : 0.5;
    return [hex(220, 0.1, 0.86), hex(220, 0.12, 0.55 + l * 0.15), hex(30, 0.12, 0.78)];
  }
  const picked = [found[0]];
  for (const c of found.slice(1)) {
    if (picked.length === 3) break;
    if (c.w > total * 0.03 && picked.every((p) => hueGap(p.h, c.h) > 24)) picked.push(c);
  }
  while (picked.length < 3) {
    const p = picked[0];
    picked.push({ ...p, h: (p.h + (picked.length === 1 ? 28 : -26) + 360) % 360 });
  }
  // Dark or washed-out cover colours are lifted so that they read as light.
  return picked.map((c) => hex(c.h, Math.min(0.95, Math.max(0.55, c.s * 1.1)), Math.min(0.68, Math.max(0.54, c.l))));
}
module.exports = { palette };
