'use strict';
// Windows only hands over a small cover, so a sharper copy of the same picture is looked up.
// A result is used only if it really looks like the small one.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { plain, firstArtist } = require('./lyrics');

/** Mean colour difference (0 to 255) between two small BGRA bitmaps of equal size. */
function difference(a, b) { if (!a.length || a.length !== b.length) return 255; let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { for (let k = 0; k < 3; k++) s += Math.abs(a[i + k] - b[i + k]); n += 3; } return s / n; }

class Covers {
  constructor({ dir, fetch, tiny, country = 'US' }) { Object.assign(this, { dir, fetch, tiny, country }); }
  file(t) { return path.join(this.dir, crypto.createHash('sha1').update([plain(firstArtist(t.artist)), plain(t.album || t.title)].join('|')).digest('hex') + '.jpg'); }
  async bytes(url, signal) { const r = await this.fetch(url, { signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); }
  /** → path of a large cover, or null. Without a small cover to compare, artist and album (or title) must match by name. */
  async find(track, small, signal) {
    const file = this.file(track), want = small ? this.tiny(small) : null; if (want && !want.length) return null;
    const artist = plain(firstArtist(track.artist)), named = (r) => !!artist && plain(r.artistName || '').includes(artist) && (track.album ? plain(r.collectionName || '') === plain(track.album) : plain(r.trackName || '') === plain(track.title));
    if (!want && fs.existsSync(file)) return file;
    if (want && fs.existsSync(file) && difference(this.tiny(fs.readFileSync(file)), want) < 22) return file;
    const seen = new Set(), ask = async (term, entity) => { const u = `https://itunes.apple.com/search?${new URLSearchParams({ term, entity, limit: '12', country: this.country })}`, r = await this.fetch(u, { signal }); return r.ok ? (await r.json()).results || [] : []; };
    for (const [term, entity] of [[`${firstArtist(track.artist)} ${plain(track.album || track.title)}`, 'album'], [`${firstArtist(track.artist)} ${plain(track.title)}`, 'song']]) {
      for (const r of await ask(term, entity)) {
        const u = r.artworkUrl100; if (!u || !/^https:\/\/[\w.-]+\.mzstatic\.com\//.test(u) || seen.has(u) || seen.size > 10) continue; seen.add(u);
        if (!want ? !named(r) : difference(this.tiny(await this.bytes(u, signal)), want) > 16) continue;
        const big = await this.bytes(u.replace(/100x100(bb)?/, '1200x1200$1'), signal); if (!this.tiny(big).length) continue;
        fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(file, big); return file;
      }
    }
    return null;
  }
}
module.exports = { Covers, difference };
