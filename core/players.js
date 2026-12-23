'use strict';
// Which music players Limelight follows, and which one it shows when several are open.
const NAMES = { spotify: 'Spotify', apple: 'Apple Music', youtube: 'YouTube Music', browser: 'Browser' };

/** Windows names every player by an app id. "cinhimbnkk" starts the id of the installed YouTube Music web app. */
function kind(id) {
  id = String(id || '').toLowerCase();
  if (/spotify/.test(id)) return 'spotify';
  if (/apple\s?music/.test(id)) return 'apple';
  if (/cinhimbnkk|youtube[\s._-]?music|ytmdesktop|ytm-desktop|pear[\s._-]?desktop/.test(id)) return 'youtube';
  if (/chrom|msedge|microsoftedge|brave|opera|vivaldi|firefox|librewolf|waterfox|floorp|\barc\b|\bzen\b|\bcomet\b|duckduckgo|yandex|thorium/.test(id) || /^[0-9a-f]{15,16}$/.test(id)) return 'browser';   // Firefox can use a bare number
  return null;
}
const SITES = [[/youtube music/i, 'YouTube Music'], [/\bspotify\b/i, 'Spotify'], [/apple\s?music/i, 'Apple Music'], [/amazon music/i, 'Amazon Music'], [/soundcloud/i, 'SoundCloud'], [/jiosaavn/i, 'JioSaavn'], [/\bgaana\b/i, 'Gaana'], [/\bwynk\b/i, 'Wynk'], [/hungama/i, 'Hungama'], [/\bdeezer\b/i, 'Deezer'], [/\btidal\b/i, 'TIDAL'], [/bandcamp/i, 'Bandcamp'], [/qobuz/i, 'Qobuz']];
const VIDEO = /[-–—|]\s*youtube\b(?! music)|netflix|prime video|hotstar|twitch|vimeo|disney\+|coursera|udemy|dailymotion|instagram|facebook|\/ x\b/i;
const low = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const bare = (s) => String(s).replace(/\s+and \d+ more pages?(?=\s-)/i, '').replace(/\s+[-–—]\s+(?!youtube|spotify|soundcloud|apple|amazon|netflix)[^-–—|]{1,40}\s+[-–—]\s+microsoft\W*edge\W*$/i, '').replace(/\s+[-–—]\s+(google chrome|chromium|brave|microsoft\W*edge|mozilla firefox|firefox|opera|vivaldi|zen browser|comet|arc)(\s+[-–—]\s+[^-–—|]{1,40})?\W*$/i, '');

/** Width divided by height of a PNG or JPEG, or 0. */
function shape(b) {
  if (!b || b.length < 24) return 0; b = Buffer.from(b.buffer, b.byteOffset, b.length);
  if (b.readUInt32BE(0) === 0x89504e47) return b.readUInt32BE(16) / b.readUInt32BE(20) || 0;
  if (b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return b.readUInt16BE(i + 7) / b.readUInt16BE(i + 5) || 0; if (m === 0xff) { i++; continue; } i += 2 + (m >= 0xd0 && m <= 0xd8 ? 0 : b.readUInt16BE(i + 2)); }
  return 0;
}
/** Decides whether a browser is playing music or an ordinary video. Browsers often leave out the album, and sometimes more. */
class Judge {
  constructor() { this.known = new Map(); this.first = new Map(); }
  /** → { ok, site, artist, why } */
  look(s, titles, now = Date.now()) {
    const m = s.media || {}, t = low(m.title), key = t + '|' + low(m.artist); if (!t) return { ok: false, why: 'no song title' };
    if (!this.first.has(key)) { if (this.first.size > 60) this.first.clear(); this.first.set(key, now); }
    const keep = (v) => { if (this.known.size > 60) this.known.clear(); this.known.set(key, v); return v; };
    const pages = titles.map(bare), page = pages.find((p) => low(p).includes(t.slice(0, 40)));
    if (page) {
      const rest = page.slice(low(page).indexOf(t.slice(0, 40)) + m.title.trim().length), site = SITES.find(([re]) => re.test(rest) || re.test(page.replace(m.title, '')));
      const artist = m.artist || (rest.match(/^\s*[•·|–—-]\s*([^•·|]+?)(?:\s*[•·|–—-]\s*(?:youtube music|spotify|apple music|soundcloud).*)?$/i) || [])[1] || '';
      if (site) return keep({ ok: true, site: site[1], artist: SITES.some(([re]) => re.test(artist)) ? '' : artist });
      if (VIDEO.test(rest) || VIDEO.test(page)) return keep({ ok: false, why: 'ordinary video', video: true });
      if (/^\s*[•·]\s*\S/.test(rest)) return keep({ ok: true, site: 'Spotify', artist });                       // "Song • Artist"
    }
    if (this.known.has(key)) return this.known.get(key);                                                       // the tab was in front earlier
    if (m.albumTitle && m.artist) return keep({ ok: true, site: '' });
    if (pages.some((p) => /youtube music/i.test(p))) return keep({ ok: true, site: 'YouTube Music' });
    const r = shape(m.thumbnail); if (r) return keep(Math.abs(r - 1) < 0.04 ? { ok: true, site: '' } : { ok: false, why: 'ordinary video', video: true });
    if (now - this.first.get(key) < 2500) return { ok: false, why: 'waiting for details' };
    return m.artist ? { ok: true, site: '' } : { ok: false, why: 'no artist named' };
  }
}
const NOISE = /\s*[([][^()[\]]*\b(official|lyrics?|lyrical|audio|video|visuali[sz]er|m\/?v|hd|hq|4k|full song|remastered)\b[^()[\]]*[)\]]/gi;
/** Apple Music puts "Artist — Album" in the artist field and leaves the album empty. Browser titles carry extra words. */
function tidy(k, m = {}, hint = {}) {
  let title = m.title || '', artist = m.artist || m.albumArtist || hint.artist || '', album = m.albumTitle || '';
  if (k === 'apple') {
    let parts = artist.split(/\s+[—–]\s+/).filter(Boolean);
    if (parts.length > 2 && /^by\s/i.test(parts[0])) parts = parts.slice(1);      // "By Composer — Performer — Album"
    if (parts.length > 1) { artist = parts[0]; if (!album) album = parts.slice(1).join(' — '); }
  }
  if (k === 'youtube' || k === 'browser') {
    artist = artist.replace(/\s+-\s+Topic$/i, '').replace(/VEVO$/, '').trim(); const short = title.replace(NOISE, '').trim(); if (short) title = short;
    const cut = title.match(/^(.+?)\s+[-–—]\s+(.+)$/), flat = (s) => low(s).replace(/[^\p{L}\p{N}]/gu, '');
    if (cut && (!artist || flat(cut[1]).includes(flat(artist)) || flat(artist).includes(flat(cut[1])))) { if (!artist) artist = cut[1]; title = cut[2]; }
  }
  return { title, artist, album };
}

class Chooser {
  constructor() { this.since = new Map(); this.now = ''; this.n = 0; this.judge = new Judge(); }
  /** The player that started most recently wins. When all are paused, the last one stays. */
  pick(sessions, on, { titles = [], videos = false, now } = {}) {
    this.seen = []; const list = [], id = (x) => x.s.sourceAppId, plays = (x) => x.s.playback?.playbackStatus === 4;
    for (const s of sessions) {
      const k = kind(s.sourceAppId); let v = { ok: !!s.media?.title, why: 'no song title' };
      if (!k) v = { ok: false, why: 'not a music player' }; else if (!on.includes(k)) v = { ok: false, why: 'switched off' };
      else if (k === 'browser') { v = this.judge.look(s, titles, now); if (v.video && videos) v = { ok: true, site: 'YouTube' }; }
      this.seen.push({ id: s.sourceAppId, kind: k, ok: v.ok, why: v.ok ? v.site || '' : v.why }); if (v.ok) list.push({ s, k, v });
    }
    const live = new Set(list.filter(plays).map(id));
    for (const i of this.since.keys()) if (!live.has(i)) this.since.delete(i);
    for (const i of live) if (!this.since.has(i)) this.since.set(i, ++this.n);
    const best = list.filter(plays).sort((a, b) => this.since.get(id(b)) - this.since.get(id(a)))[0] || list.find((x) => id(x) === this.now) || list[0] || null;
    this.now = best ? id(best) : ''; return best && { session: best.s, kind: best.k, hint: best.v, name: best.v.site || NAMES[best.k] };
  }
}
module.exports = { NAMES, kind, tidy, shape, Judge, Chooser };
