'use strict';
// Which music players Limelight follows, and which one it shows when several are open.
const NAMES = { spotify: 'Spotify', apple: 'Apple Music', youtube: 'YouTube Music', browser: 'Browser' };

/** Windows names every player by an app id. "cinhimbnkk" starts the id of the installed YouTube Music web app. */
function kind(id) {
  id = String(id || '').toLowerCase();
  if (/spotify/.test(id)) return 'spotify';
  if (/apple\s?music/.test(id)) return 'apple';
  if (/cinhimbnkk|youtube[\s._-]?music|ytmdesktop|ytm-desktop|pear[\s._-]?desktop/.test(id)) return 'youtube';
  if (/chrome|msedge|microsoftedge|brave|opera|vivaldi|firefox|308046b0af4a39cb|chromium|\barc\b|\bzen\b/.test(id)) return 'browser';
  return null;
}
/** Apple Music puts "Artist — Album" in the artist field and leaves the album empty. */
function tidy(k, m = {}) {
  let artist = m.artist || m.albumArtist || '', album = m.albumTitle || '';
  if (k === 'apple') {
    let parts = artist.split(/\s+[—–]\s+/).filter(Boolean);
    if (parts.length > 2 && /^by\s/i.test(parts[0])) parts = parts.slice(1);      // "By Composer — Performer — Album"
    if (parts.length > 1) { artist = parts[0]; if (!album) album = parts.slice(1).join(' — '); }
  }
  if (k === 'youtube' || k === 'browser') artist = artist.replace(/\s+-\s+Topic$/i, '');
  return { title: m.title || '', artist, album };
}
/** A browser tab counts only when it names an album, which music sites do and ordinary videos don't. */
const usable = (s, k) => k && !!s.media?.title && (k !== 'browser' || !!(s.media.albumTitle && s.media.artist));

class Chooser {
  constructor() { this.since = new Map(); this.now = ''; this.n = 0; }
  /** The player that started most recently wins. When all are paused, the last one stays. */
  pick(sessions, on) {
    const list = sessions.map((s) => ({ s, k: kind(s.sourceAppId) })).filter(({ s, k }) => on.includes(k) && usable(s, k)), id = (x) => x.s.sourceAppId, plays = (x) => x.s.playback?.playbackStatus === 4;
    const live = new Set(list.filter(plays).map(id));
    for (const i of this.since.keys()) if (!live.has(i)) this.since.delete(i);
    for (const i of live) if (!this.since.has(i)) this.since.set(i, ++this.n);
    const best = list.filter(plays).sort((a, b) => this.since.get(id(b)) - this.since.get(id(a)))[0] || list.find((x) => id(x) === this.now) || list[0] || null;
    this.now = best ? id(best) : ''; return best && { session: best.s, kind: best.k };
  }
}
module.exports = { NAMES, kind, tidy, Chooser };
