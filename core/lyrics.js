'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const graphemes = (s) => [...seg.segment(s)].map((x) => x.segment);

/** Rough count of sung beats in a word. Latin: vowel groups. Other scripts: characters. */
function syllables(word) {
  const w = word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (!w) return 0.4;
  if (!/^[a-z0-9]+$/.test(w)) return Math.max(1, graphemes(word).length * 0.8);
  if (/^\d+$/.test(w)) return w.length * 1.4;
  const trimmed = w.length > 3 ? w.replace(/e$/, '') : w;
  return Math.max(1, (trimmed.match(/[aeiouy]+/g) || []).length);
}

const TIME = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const WORD_TIME = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/g;
const secs = (m, s, f) => +m * 60 + +s + (f ? +f / 10 ** f.length : 0);

// Chinese, Japanese, Thai, Lao, Khmer and Burmese are written without spaces. Their words are found with a dictionary.
const SPACELESS = /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;
const tongue = (s) => (/[\u3040-\u30ff]/.test(s) ? 'ja' : /[\u0e00-\u0e7f]/.test(s) ? 'th' : /[\u0e80-\u0eff]/.test(s) ? 'lo' : /[\u1000-\u109f]/.test(s) ? 'my' : /[\u1780-\u17ff]/.test(s) ? 'km' : 'zh');
const cutters = {};
function dictionaryWords(chunk, lang) {
  const cut = (cutters[lang] ??= new Intl.Segmenter(lang, { granularity: 'word' })), out = [];
  for (const { segment: s, isWordLike } of cut.segment(chunk)) {
    const last = out.at(-1), n = last ? graphemes(last).length : 0;
    // Marks stay with the word before them, and so do the short endings of Japanese and lone characters.
    if (last && (!isWordLike || (lang === 'ja' && /^[\u3040-\u309f]{1,2}$/.test(s) && n < 5) || (lang === 'zh' && n === 1 && graphemes(s).length === 1))) out[out.length - 1] += s; else out.push(s);
  }
  return out.flatMap((s) => { const g = graphemes(s); if (g.length <= 8) return [s]; const half = Math.ceil(g.length / 2); return [g.slice(0, half).join(''), g.slice(half).join('')]; });
}
function splitWords(text) {
  const out = [], lang = tongue(text);
  for (const chunk of text.trim().split(/\s+/)) {
    if (!chunk) continue;
    if (SPACELESS.test(chunk)) { const w = dictionaryWords(chunk, lang); w.forEach((s, i) => out.push({ text: s, glue: i + 1 < w.length })); } else out.push({ text: chunk, glue: false });
  }
  return out;
}

/** Spread a line's words over the time it is likely to be sung for. */
function estimateWords(text, start, nextStart) {
  const words = splitWords(text);
  if (!words.length) return [];
  const weights = words.map((w) => syllables(w.text) + (/[,.;:!?…]$/.test(w.text) ? 0.7 : 0.25));
  const total = weights.reduce((a, b) => a + b, 0);
  const gap = Number.isFinite(nextStart) ? Math.max(0.25, nextStart - start) : Infinity;
  const natural = total * 0.34 + 0.25;                         // an easy singing pace
  const sung = Math.max(Math.min(gap * 0.94, natural * 1.35), Math.min(gap * 0.94, 0.25));
  let at = start;
  return words.map((w, i) => {
    const d = (weights[i] / total) * sung;
    const word = { ...w, start: at, end: at + d };
    at += d;
    return word;
  });
}

function parseLRC(lrc) {
  const raw = [];
  let shift = 0;
  for (const row of String(lrc || '').split(/\r?\n/)) {
    const off = row.match(/^\[offset:\s*([+-]?\d+)\]/i);
    if (off) { shift = -Number(off[1]) / 1000; continue; }
    const stamps = [...row.matchAll(TIME)];
    if (!stamps.length) continue;
    const body = row.replace(TIME, '').trim();
    for (const m of stamps) raw.push({ start: secs(m[1], m[2], m[3]), body });
  }
  raw.sort((a, b) => a.start - b.start);
  let wordLevel = false;
  const lines = [];
  raw.forEach((r, i) => {
    const start = Math.max(0, r.start + shift);
    const next = i + 1 < raw.length ? Math.max(0, raw[i + 1].start + shift) : Infinity;
    const marks = [...r.body.matchAll(WORD_TIME)];
    let words;
    if (marks.length) {
      words = [];
      marks.forEach((m, k) => {
        const from = m.index + m[0].length;
        const part = r.body.slice(from, k + 1 < marks.length ? marks[k + 1].index : undefined), text = part.trim();
        if (/^\s/.test(part) && words.length) words.at(-1).glue = false;
        const s = secs(m[1], m[2], m[3]) + shift;
        const e = k + 1 < marks.length ? secs(marks[k + 1][1], marks[k + 1][2], marks[k + 1][3]) + shift : Math.min(next, s + 0.8);
        if (text) words.push({ text, glue: !/\s$/.test(part) && k + 1 < marks.length, start: s, end: Math.max(s + 0.05, e) });
      });
      if (words.length) { wordLevel = true; words.at(-1).glue = false; if (!SPACELESS.test(r.body) && !/\S\s+\S/.test(r.body.replace(WORD_TIME, ''))) for (const w of words) w.glue = false; }
    } else words = estimateWords(r.body, start, next);
    const text = r.body.replace(WORD_TIME, '').replace(/\s+/g, ' ').trim();
    if (!text || /^[♪♫\s.…-]+$/.test(text)) return;           // instrumental markers
    const sungUntil = words[words.length - 1].end;
    lines.push({ text, start, end: Math.min(next, sungUntil + 1.6), words });
  });
  return { lines, wordLevel };
}

/** Compare titles without the "(feat. …)", "- Remastered 2011" and similar parts. */
function plain(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[([][^)\]]*(feat|ft\.|with|remaster|version|edit|mono|stereo|from|deluxe|bonus)[^)\]]*[)\]]/g, ' ')
    .replace(/\s-\s.*(remaster|version|edit|mono|stereo|from|single|live).*$/g, ' ')
    .replace(/\b(feat|ft)\.?\s.*$/g, ' ')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
}
const firstArtist = (a) => String(a || '').split(/\s*(?:,|;|&| x | feat\.? | ft\.? )\s*/i)[0];

/** Best search result for this exact recording, or null. A wrong match is worse than none. */
function choose(results, track, { loose = false } = {}) {
  const title = plain(track.title);
  const artist = plain(firstArtist(track.artist));
  let best = null;
  for (const r of results || []) {
    if (!r) continue;
    const t = plain(r.trackName);
    if (!(t === title || (title.length > 4 && t.length > 4 && (t.startsWith(title) || title.startsWith(t))))) continue;
    const a = plain(r.artistName);
    const same = artist && (a.includes(artist) || (a && artist.includes(a))), gap = track.duration && r.duration ? Math.abs(r.duration - track.duration) : 1.5;
    // Without a matching artist, only the exact title at the exact length will do.
    if (!same && !(loose && t === title && track.duration && r.duration && gap <= 1.5)) continue;
    if (gap > 3) continue;
    const score = (r.syncedLyrics ? 100 : 0) + (t === title ? 10 : 0) + (same ? 20 : 0) - gap * 4;
    if (!best || score > best.score) best = { score, r };
  }
  return best && best.r;
}

class Lyrics {
  constructor({ dir, fetch, userAgent, base = 'https://lrclib.net' }) {
    Object.assign(this, { dir, fetch, userAgent, base });
  }
  fileFor(track) {
    const id = [plain(track.title), plain(track.artist), Math.round(track.duration || 0)].join('|');
    return path.join(this.dir, crypto.createHash('sha1').update(id).digest('hex') + '.json');
  }
  async json(url, signal) {
    const res = await this.fetch(url, { headers: { 'User-Agent': this.userAgent }, signal });
    if (res.status === 404 || res.status === 400) return null;
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }
  /** → { status: 'ok'|'none'|'instrumental'|'unsynced'|'offline', lines, wordLevel } */
  async find(track, signal) {
    const file = this.fileFor(track);
    try {
      const hit = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (hit.syncedLyrics || hit.instrumental || Date.now() - hit.savedAt < 3 * 864e5) return this.shape(hit);
    } catch { /* not cached */ }
    let rec = null;
    try {
      const q = new URLSearchParams({ track_name: track.title, artist_name: track.artist });
      const exact = new URLSearchParams(q);
      if (track.album) exact.set('album_name', track.album);
      if (track.duration) exact.set('duration', String(Math.round(track.duration)));
      const loose = !track.artist || !!track.loose; rec = track.artist ? await this.json(`${this.base}/api/get?${exact}`, signal) : null;
      if (!rec || (!rec.syncedLyrics && !rec.instrumental)) {
        const wide = new URLSearchParams({ track_name: plain(track.title) || track.title, artist_name: firstArtist(track.artist) }); if (!track.artist) wide.delete('artist_name');
        rec = choose(await this.json(`${this.base}/api/search?${wide}`, signal), track, { loose }) || rec;
        // Browser titles and channel names are often untidy, so try once more with everything in one box.
        if (loose && !rec?.syncedLyrics) rec = choose(await this.json(`${this.base}/api/search?${new URLSearchParams({ q: `${plain(track.title)} ${firstArtist(track.artist)}`.trim() })}`, signal), track, { loose }) || rec;
      }
    } catch (e) {
      if (signal && signal.aborted) throw e;
      return { status: 'offline', lines: [], wordLevel: false, error: String(e.message || e) };
    }
    const keep = { savedAt: Date.now(), syncedLyrics: rec?.syncedLyrics || '', plain: !!rec?.plainLyrics, instrumental: !!rec?.instrumental };
    try { fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(keep)); } catch { /* cache is optional */ }
    return this.shape(keep);
  }
  shape(rec) {
    const { lines, wordLevel } = parseLRC(rec.syncedLyrics);
    if (lines.length) return { status: 'ok', lines, wordLevel };
    return { status: rec.instrumental ? 'instrumental' : rec.plain ? 'unsynced' : 'none', lines: [], wordLevel: false };
  }
}
module.exports = { Lyrics, parseLRC, estimateWords, syllables, choose, plain, firstArtist };
