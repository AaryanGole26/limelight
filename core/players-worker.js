'use strict';
// Runs in its own thread: the Windows media calls block, and would freeze the app.
const { parentPort, workerData } = require('worker_threads');
const { SMTCMonitor } = require('@coooookies/windows-smtc-monitor');
const { kind, tidy, Chooser } = require('./players');

let sent = '', told = '', on = workerData?.players || ['spotify'], videos = !!workerData?.videos, windows = null; const chooser = new Chooser();
function titles() { try { windows ??= require('./tabs').connect(require('koffi')); return windows(); } catch (e) { windows = () => []; parentPort.postMessage({ type: 'note', message: 'tab names: ' + String(e && e.message || e) }); return []; } }
function look() {
  let all, hit;
  try { all = SMTCMonitor.getMediaSessions(); hit = chooser.pick(all, on, { videos, titles: all.some((s) => kind(s.sourceAppId) === 'browser') ? titles() : [] }); }
  catch (e) { parentPort.postMessage({ type: 'error', message: String(e && e.message || e) }); return; }
  const seen = JSON.stringify(chooser.seen); if (seen !== told) { told = seen; parentPort.postMessage({ type: 'seen', list: chooser.seen }); }
  if (!hit) { if (sent !== 'none') { sent = 'none'; parentPort.postMessage({ type: 'gone' }); } return; }
  const s = hit.session, m = s.media || {}, t = tidy(hit.kind, m, hit.hint), key = [s.sourceAppId, t.title, t.artist, t.album].join('\u0001');
  const thumb = m.thumbnail && m.thumbnail.length ? m.thumbnail : null;
  const mark = key + '\u0001' + (thumb ? thumb.length : 0);     // the cover often arrives after the title
  const msg = {
    type: 'state', key, ...t, player: hit.kind, name: hit.name, raw: m.title || '', appId: s.sourceAppId, alone: all.length === 1,
    duration: s.timeline?.duration || 0, position: s.timeline?.position ?? NaN,
    updatedAt: s.lastUpdatedTime, playing: s.playback?.playbackStatus === 4,
  };
  if (mark !== sent) { sent = mark; msg.cover = thumb; msg.coverSent = true; }
  parentPort.postMessage(msg);
}

let soon = null;
const nudge = () => { if (!soon) soon = setTimeout(() => { soon = null; look(); }, 30); };
parentPort.on('message', (m) => { if (Array.isArray(m.players)) { on = m.players; videos = !!m.videos; look(); } });
try {
  const monitor = new SMTCMonitor();
  for (const ev of ['session-media-changed', 'session-timeline-changed', 'session-playback-changed', 'session-added', 'session-removed']) {
    monitor.on(ev, (id) => { if (kind(id)) nudge(); });
  }
} catch (e) { parentPort.postMessage({ type: 'error', message: 'events: ' + String(e && e.message || e) }); }
look();
setInterval(look, 1000);
