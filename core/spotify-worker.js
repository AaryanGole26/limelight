'use strict';
// Runs in its own thread: the Windows media calls block, and would freeze the app.
const { parentPort } = require('worker_threads');
const { SMTCMonitor } = require('@coooookies/windows-smtc-monitor');

const isSpotify = (id) => /spotify/i.test(id || '');
let sent = '';

function look() {
  let s = null;
  try { s = SMTCMonitor.getMediaSessions().find((x) => isSpotify(x.sourceAppId)) || null; }
  catch (e) { parentPort.postMessage({ type: 'error', message: String(e && e.message || e) }); return; }
  if (!s) { if (sent !== 'none') { sent = 'none'; parentPort.postMessage({ type: 'gone' }); } return; }
  const m = s.media || {};
  const key = [m.title, m.artist, m.albumTitle].join('\u0001');
  const thumb = m.thumbnail && m.thumbnail.length ? m.thumbnail : null;
  const mark = key + '\u0001' + (thumb ? thumb.length : 0);     // the cover often arrives after the title
  const msg = {
    type: 'state', key, title: m.title || '', artist: m.artist || m.albumArtist || '', album: m.albumTitle || '',
    duration: s.timeline?.duration || 0, position: s.timeline?.position ?? NaN,
    updatedAt: s.lastUpdatedTime, playing: s.playback?.playbackStatus === 4,
  };
  if (mark !== sent) { sent = mark; msg.cover = thumb; msg.coverSent = true; }
  parentPort.postMessage(msg);
}

let soon = null;
const nudge = () => { if (!soon) soon = setTimeout(() => { soon = null; look(); }, 30); };
try {
  const monitor = new SMTCMonitor();
  for (const ev of ['session-media-changed', 'session-timeline-changed', 'session-playback-changed', 'session-added', 'session-removed']) {
    monitor.on(ev, (id) => { if (isSpotify(id)) nudge(); });
  }
} catch (e) { parentPort.postMessage({ type: 'error', message: 'events: ' + String(e && e.message || e) }); }
look();
setInterval(look, 1000);
