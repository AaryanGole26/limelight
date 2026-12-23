'use strict';
// Windows only hands over a small cover, so a large one is looked up by name: Apple's iTunes Search first, then Deezer.
// A result is used only when title and artist both match closely. Covers are kept on disk by "artist|title".
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const EXTRA = 'official|officiel|lyrics?|lyrical|audio|video|visuali[sz]er|m\\/?v|hd|hq|4k|full song|full video|feat\\.?|ft\\.?|featuring|with|prod\\.?|from|remaster(?:ed)?|explicit|clean|bonus|deluxe|out now|color coded';
const BRACKETS = new RegExp(`\\s*[([{【][^()[\\]{}【】]*(?<![\\p{L}\\p{N}])(?:${EXTRA})(?![\\p{L}\\p{N}])[^()[\\]{}【】]*[)\\]}】]`, 'giu');
/** "Artist - Song (Official Video) ft. X | Label" → "Artist - Song" */
function cleanTitle(s) {
  const t = String(s || '').replace(BRACKETS, ' ').replace(/\s+[-–—]\s+topic\s*$/i, '').split(/\s+(?:\||\/\/|•)\s+/)[0]
    .replace(/\s+(?:feat\.?|ft\.?|featuring)\s.*$/i, '').replace(/\s+[-–—]\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|single version|radio edit|album version)(?:\s+\d{4})?\s*$/i, '').replace(/\s+[-–—]\s+from\s+["“].*$/i, '').replace(/\s+(?:official\s+)?(?:music\s+|lyrics?\s+|full\s+)?(?:video|audio)(?:\s+song)?\s*$/i, '').replace(/\s+/g, ' ').trim();
  return t || String(s || '').trim();
}
const cleanArtist = (s) => String(s || '').replace(/\s+[-–—]\s+topic\s*$/i, '').replace(/\s*vevo\s*$/i, '').trim();
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/&/g, ' and ').replace(/[’'`]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const artists = (s) => String(s || '').split(/\s*(?:,|;|&|\/|\band\b|\bx\b|\bfeat\.?|\bft\.?|\bvs\.?)\s*/i).map(norm).filter(Boolean);
/** How alike two names are, 0 to 1. Forgives spelling ("Kesariya" / "Kesaria") and word order. */
function alike(a, b) {
  a = norm(a); b = norm(b); if (!a || !b) return 0; if (a === b) return 1; const A = a.split(' ').sort().join(' '), B = b.split(' ').sort().join(' '); if (A === B) return 0.98;
  const dice = (p, q) => { const pairs = (s) => { const m = new Map(), t = ` ${s} `; for (let i = 0; i < t.length - 1; i++) { const k = t.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; }, x = pairs(p), y = pairs(q); let hit = 0, n = 0; for (const [k, v] of x) { n += v; hit += Math.min(v, y.get(k) || 0); } for (const v of y.values()) n += v; return (2 * hit) / n; };
  return Math.max(dice(a, b), dice(A, B));
}
// A different recording usually has different artwork, so these count only when the player's title has them too.
const OTHER = ['karaoke', 'tribute', 'cover', 'lofi', 'lo fi', 'slowed', 'reverb', 'remix', 'instrumental', '8d', 'nightcore', 'ringtone', 'mashup', 'live', 'acoustic', 'sped up', 'jukebox', 'unplugged', 'reprise'];
/** Score a result against the playing song, or 0 when it isn't the same one. */
function score(r, track) {
  const raw = norm([track.raw, track.title, track.album].join(' ')), has = (s, w) => ` ${s} `.includes(` ${w} `), theirs = norm(`${r.title} ${r.album}`); if (OTHER.some((w) => has(theirs, w) !== has(raw, w) && has(theirs, w))) return 0;
  if (/karaoke|tribute/i.test(r.artist)) return 0;
  const own = cleanTitle(track.title), rt = cleanTitle(r.title), ra = artists(r.artist), pairs = [[own, artists(cleanArtist(track.artist))]];
  const cut = cleanTitle(track.raw || track.title).match(/^(.+?)\s+[-–—:]\s+(.+)$/); if (cut) pairs.push([cut[2], artists(cut[1])], [cut[1], artists(cut[2])]);     // "Artist - Song", or the other way round
  let best = 0; for (const [title, mine] of pairs) { const t = alike(title, rt); if (t < 0.8) continue; let a = 0; for (const m of mine) for (const q of ra) a = Math.max(a, alike(m, q)); if (a < 0.75 && ra.some((q) => q.length > 3 && has(norm(track.raw), q))) a = 0.8;                              // named elsewhere in a video title
    const gap = track.duration && r.duration ? Math.abs(track.duration - r.duration) : null; if (!mine.length && t > 0.93 && gap != null && gap <= 2) a = Math.max(a, 0.75);                                          // the player gave no artist at all
    if (a < 0.75) continue; best = Math.max(best, t + a + (gap == null ? 0 : gap <= 3 ? 0.25 : gap > 45 ? -0.2 : 0) + (track.album && alike(cleanTitle(track.album), cleanTitle(r.album)) > 0.85 ? 0.4 : 0)); }
  return best;
}
/** Mean colour difference (0 to 255) between two small BGRA bitmaps of equal size. */
function difference(a, b) { if (!a.length || a.length !== b.length) return 255; let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { for (let k = 0; k < 3; k++) s += Math.abs(a[i + k] - b[i + k]); n += 3; } return s / n; }

const APPLE = /^https:\/\/[\w.-]+\.mzstatic\.com\//, DEEZER = /^https:\/\/[\w.-]+\.dzcdn\.net\//;
class Covers {
  /** tiny(bytes) → 16×16 bitmap for comparing, or empty when the bytes aren't a picture. */
  constructor({ dir, fetch, tiny, country = 'US', keep = 600 }) { Object.assign(this, { dir, fetch, tiny, country, keep }); this.missed = new Set(); }
  key(t) { return `${artists(cleanArtist(t.artist))[0] || ''}|${norm(cleanTitle(t.title))}`; }
  file(t) { return path.join(this.dir, crypto.createHash('sha1').update(this.key(t)).digest('hex') + '.jpg'); }
  /** A cover already on disk, or null. */
  kept(t) { const f = this.file(t); return t.title && fs.existsSync(f) ? f : null; }
  async bytes(url, signal) { const r = await this.fetch(url, { signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); }
  async json(url, signal) { const r = await this.fetch(url, { signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  async apple(track, signal) {
    const out = [], term = `${cleanTitle(track.title)} ${artists(cleanArtist(track.artist))[0] || ''}`.trim();
    for (const country of [this.country, this.country === 'IN' ? 'US' : 'IN']) {
      for (const r of (await this.json(`https://itunes.apple.com/search?${new URLSearchParams({ term, media: 'music', entity: 'song', limit: '25', country })}`, signal)).results || []) if (APPLE.test(r.artworkUrl100 || '')) out.push({ from: 'iTunes', title: r.trackName, artist: r.artistName, album: r.collectionName, duration: (r.trackTimeMillis || 0) / 1000, small: r.artworkUrl100, big: r.artworkUrl100.replace(/100x100(bb)?(?=\.\w+$)/, '1200x1200bb') });
      if (out.some((r) => score(r, track) > 0)) break;                                                       // Indian releases are often missing from other shops, and the reverse
    }
    return out;
  }
  async deezer(track, signal) {
    const title = cleanTitle(track.title).replace(/"/g, ''), artist = (artists(cleanArtist(track.artist))[0] || '').replace(/"/g, ''), out = [];
    for (const q of [artist && `artist:"${artist}" track:"${title}"`, `${title} ${artist}`.trim()].filter(Boolean)) {
      for (const r of (await this.json(`https://api.deezer.com/search?${new URLSearchParams({ q, limit: '25' })}`, signal)).data || []) { const u = r.album?.cover_xl; if (DEEZER.test(u || '') && !u.includes('/cover//')) out.push({ from: 'Deezer', title: r.title, artist: r.artist?.name, album: r.album?.title, duration: r.duration || 0, small: r.album.cover_small || u, big: u }); }
      if (out.some((r) => score(r, track) > 0)) break;
    }
    return out;
  }
  /**
   * → { file, from } or null. small(): the player's own cover, if there is one by now. It never rules a result out;
   * it only helps to choose between editions, and only when the player also named the album (browsers send video stills).
   */
  async find(track, small = () => null, signal) {
    const had = this.kept(track); if (had) return { file: had, from: 'kept' }; const id = this.key(track); if (!track.title || this.missed.has(id)) return null;
    let fallback = null, trouble = null; const look = track.album && small() ? this.tiny(small()) : null, tried = new Set();
    for (const shop of ['apple', 'deezer']) {
      let list; try { list = await this[shop](track, signal); } catch (e) { if (signal?.aborted) throw e; trouble = e; continue; }
      list = list.map((r) => ({ ...r, score: score(r, track) })).filter((r) => r.score > 0).sort((a, b) => b.score - a.score); if (!list.length) continue;
      if (!look?.length) { const got = await this.take(track, list, signal); if (got) return got; continue; }
      for (const r of list.filter((r) => !tried.has(r.small) && tried.add(r.small)).slice(0, 6)) { let d = 255; try { d = difference(this.tiny(await this.bytes(r.small, signal)), look); } catch (e) { if (signal?.aborted) throw e; } if (d < 18) { const got = await this.take(track, [r], signal); if (got) return got; } }
      fallback ||= list;                                                                                      // right song, other edition: used only if no closer one turns up
    }
    if (fallback) { const got = await this.take(track, fallback, signal); if (got) return got; }
    if (trouble) throw trouble; this.missed.add(id); return null;                                             // offline isn't remembered as "no cover"
  }
  async take(track, list, signal) {
    for (const r of list.slice(0, 3)) {
      let b; try { b = await this.bytes(r.big, signal); } catch (e) { if (signal?.aborted) throw e; continue; } if (!this.tiny(b).length) continue;
      const file = this.file(track); fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(file + '.part', b); fs.renameSync(file + '.part', file); this.tidy(); return { file, from: r.from };
    }
    return null;
  }
  tidy() { const all = fs.readdirSync(this.dir).filter((f) => f.endsWith('.jpg')); if (all.length <= this.keep) return; const old = all.map((f) => ({ f, t: fs.statSync(path.join(this.dir, f)).mtimeMs })).sort((a, b) => a.t - b.t); for (const { f } of old.slice(0, all.length - this.keep)) fs.rmSync(path.join(this.dir, f), { force: true }); }
}
module.exports = { Covers, difference, cleanTitle, cleanArtist, alike, score };
