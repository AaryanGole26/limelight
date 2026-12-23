'use strict';
const { app, BrowserWindow, Tray, Menu, nativeImage, screen, ipcMain, net, session, shell, globalShortcut, powerSaveBlocker, powerMonitor, protocol } = require('electron');
const path = require('path');
const fs = require('fs');
const { Worker } = require('worker_threads');
const { Settings } = require('./core/settings');
const { Lyrics, parseLRC } = require('./core/lyrics');
const { palette } = require('./core/palette');
const { Playhead } = require('./core/clock');
const { Saver } = require('./core/saver');
const desktop = require('./core/desktop');
const wallpaper = require('./core/wallpaper');
const { Covers } = require('./core/cover');
const { NAMES } = require('./core/players');
const { Remote } = require('./core/remote');
const demo = require('./core/demo');

const DEMO = process.argv.includes('--demo');
const HIDDEN = process.argv.includes('--hidden');
const WIN = process.platform === 'win32';
if (process.env.LIMELIGHT_DATA) app.setPath('userData', process.env.LIMELIGHT_DATA);
// Windows may treat a window that is never focused as covered, and stop drawing it.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-component-update');           // no background downloads
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();

let settings, lyrics, covers, tray, player, panel, listener, worker, blocker = null, quitting = false;
const overlays = new Map();
const head = new Playhead();
const song = { key: '', title: '', artist: '', album: '', duration: 0, cover: '', palette: null, playing: false, source: 'none' };
let words = { status: 'idle', lines: [], wordLevel: false };
let sound = { ok: false, note: 'Not started' };
let link = { ok: true, note: '' };
let lookup = null, demoTimer = null, coverLookup = null;
let wall = { ok: true, note: '' };
const arts = new Map();                                          // display id → window with the moving cover

let logFile;
function log(...a) {
  const line = `${new Date().toISOString()} ${a.join(' ')}\n`;
  try { if (fs.existsSync(logFile) && fs.statSync(logFile).size > 5e5) fs.renameSync(logFile, logFile + '.old'); fs.appendFileSync(logFile, line); } catch { /* no disk */ }
  if (process.env.LIMELIGHT_VERBOSE) process.stdout.write(line);
}
process.on('uncaughtException', (e) => log('error', e && e.stack || e));
process.on('unhandledRejection', (e) => log('rejection', e && e.stack || e));

const everyone = () => [...overlays.values(), ...arts.values(), player, panel, listener].filter((w) => w && !w.isDestroyed());
const send = (w, ch, data) => { if (w && !w.isDestroyed() && !w.webContents.isDestroyed()) w.webContents.send(ch, data); };
const cast = (ch, data) => everyone().forEach((w) => send(w, ch, data));
const clock = () => ({ pos: head.pos, at: head.at, playing: head.playing });
const displays = () => { const main = screen.getPrimaryDisplay().id; return screen.getAllDisplays().map((d, i) => ({ id: String(d.id), name: d.label || `Display ${i + 1}`, main: d.id === main, w: Math.round(d.size.width * d.scaleFactor), h: Math.round(d.size.height * d.scaleFactor) })); };
const everything = () => ({ settings: settings.data, song, clock: clock(), words, sound, link, wall, displays: displays(), version: app.getVersion(), windows: WIN, demo: song.source === 'demo' });

/* ---------- windows ---------- */
const webPreferences = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false };
const page = (name) => `app://limelight/ui/${name}/index.html`;
function lock(win) {
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('render-process-gone', (_e, d) => { log('window stopped', d.reason); if (!quitting && !win.isDestroyed() && d.reason !== 'clean-exit') setTimeout(() => !win.isDestroyed() && win.reload(), 1000); });
  win.webContents.on('console-message', (e) => { if (e.level === 'error') log('page', e.message); });
}
function openPanel() {
  if (panel && !panel.isDestroyed()) { if (panel.isMinimized()) panel.restore(); panel.show(); panel.focus(); return; }
  panel = new BrowserWindow({
    width: 1220, height: 780, minWidth: 980, minHeight: 640, show: false, title: 'Limelight', backgroundColor: '#0e0c13', icon: path.join(__dirname, 'assets', 'icon.png'),
    titleBarStyle: 'hidden', titleBarOverlay: WIN ? { color: '#00000000', symbolColor: '#ffffff', height: 52 } : false, webPreferences,
  });
  panel.removeMenu(); lock(panel); panel.loadURL(page('panel'));
  panel.once('ready-to-show', () => panel.show());
  panel.on('closed', () => { panel = null; });
  if (WIN) remote.start();                                       // ready for the first jump
}
const remote = new Remote({ log });
/** The full-screen player. */
function openPlayer() {
  if (player && !player.isDestroyed()) { player.focus(); return; }
  const at = panel && !panel.isDestroyed() ? panel.getBounds() : screen.getPrimaryDisplay().bounds, b = screen.getDisplayMatching(at).bounds;
  player = new BrowserWindow({ ...b, fullscreen: true, frame: false, show: false, title: 'Limelight player', backgroundColor: '#0b0a0f', icon: path.join(__dirname, 'assets', 'icon.png'), webPreferences });
  player.removeMenu(); lock(player); player.loadURL(page('player')); player.once('ready-to-show', () => player.show()); player.on('closed', () => { player = null; });
}
function openOverlay(d) {
  const win = new BrowserWindow({
    ...d.bounds, transparent: true, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false, focusable: false, skipTaskbar: true, hasShadow: false, show: false,
    fullscreenable: false, thickFrame: false, enableLargerThanScreen: true, title: 'Limelight overlay', webPreferences,
  });
  win.setIgnoreMouseEvents(true);                               // clicks go to whatever is underneath
  win.removeMenu(); lock(win); win.loadURL(page('overlay'));
  win.displayId = String(d.id); win.bounds = d.bounds; const id = win.getNativeWindowHandle(); win.hwnd = id.length >= 8 ? Number(id.readBigUInt64LE()) : id.readUInt32LE(); win.level = '';
  win.once('ready-to-show', () => { win.setBounds(d.bounds); showOverlays(); });
  return win;
}
function syncDisplays() {
  const now = new Map(screen.getAllDisplays().map((d) => [String(d.id), d]));
  for (const w of arts.values()) if (!w.isDestroyed()) w.destroy();
  arts.clear();                                                  // sizes may have changed: rebuilt by the next check
  for (const [id, w] of overlays) if (!now.has(id) || w.isDestroyed()) { if (!w.isDestroyed()) w.destroy(); overlays.delete(id); }
  for (const [id, d] of now) {
    const off = settings.data.displaysOff.includes(id), w = overlays.get(id);
    if (off) { if (w) { w.destroy(); overlays.delete(id); } } else if (!w) overlays.set(id, openOverlay(d)); else { w.bounds = d.bounds; w.setBounds(d.bounds); }
  }
  cast('displays', displays());
}
/* Where the overlay sits: behind every app, in front of every app, or only while you are away. */
const saver = new Saver(); let winSaver = null, saverSince = 0;
let api = null, apiFailed = false;
function windowsApi() {
  if (!api && !apiFailed && WIN) { try { api = desktop.connect(require('koffi')); } catch (e) { apiFailed = true; log('desktop mode', e.stack || e); } }
  return api;
}
/** A display's usable area in real pixels, which is what the Windows calls use. */
function pixels(w) {
  const d = screen.getDisplayMatching(w.bounds), a = d.workArea, k = d.scaleFactor;
  return { id: w.displayId, ...(screen.dipToScreenRect ? screen.dipToScreenRect(null, a) : { x: a.x * k, y: a.y * k, width: a.width * k, height: a.height * k }) };
}
let grumbled = false;
function level(w, want) {
  if (w.level === want) return; w.level = want;
  if (want === 'top') { w.setAlwaysOnTop(true, 'screen-saver'); return; }
  w.setAlwaysOnTop(false);
  if (want === 'bare') windowsApi()?.topmost(w.hwnd); else windowsApi()?.bottom(w.hwnd);
}
function tell(w, state) { const k = JSON.stringify(state); if (w.told !== k) { w.told = k; send(w, 'place', state); } }
function showOverlays() {
  const { place, lyricsOn, glowOn } = settings.data, away = place === 'saver';
  const open = song.source !== 'none', want = away ? saver.on && (settings.data.saverAny || (open && (lyricsOn || glowOn || settings.data.artOn))) : open && (lyricsOn || glowOn);
  let found = { bare: false, high: [], covered: [] };
  const live = [...overlays.values()].filter((w) => !w.isDestroyed());
  if (song.source !== 'none' && place === 'desktop' && (want || arts.size) && windowsApi()) {
    try { found = desktop.survey(api, live.map((w) => w.hwnd), live.map(pixels)); }
    catch (e) { if (!grumbled) log('desktop mode', e.stack || e); grumbled = true; }   // still goes to the back below
  }
  for (const w of arts.values()) if (!w.isDestroyed()) tell(w, { saver: false, covered: found.covered.includes(w.displayId) || !!player?.isVisible() });
  for (const w of live) {
    const show = () => { if (!w.isVisible()) { w.showInactive(); w.level = ''; } };
    clearTimeout(want ? w.closing : undefined);
    if (!want) {
      // The screensaver fades out first; everything else just goes.
      if (w.isVisible() && !w.leaving) { w.leaving = true; tell(w, { saver: false, covered: false }); w.setIgnoreMouseEvents(true); w.closing = setTimeout(() => { w.leaving = false; if (!w.isDestroyed()) { w.hide(); tell(w, { saver: false, covered: true }); } }, away ? 280 : 0); }
      continue;
    }
    w.leaving = false; show();
    if (w.saving !== away) { w.saving = away; w.setIgnoreMouseEvents(!away); }
    if (place !== 'desktop') level(w, 'top');
    else { if (w.level === 'bottom' && found.high.includes(w.hwnd)) w.level = ''; level(w, found.bare ? 'bare' : 'bottom'); }
    tell(w, { saver: away, covered: found.covered.includes(w.displayId) });
  }
}
let wallApi = null, wallRetry = 0;
function dropArts() { let had = false; for (const [id, w] of arts) { arts.delete(id); had = true; if (!w.isDestroyed()) w.destroy(); } if (had && wallApi) try { wallApi.refresh(); } catch (e) { log('wallpaper', e.message); } }
function setWall(ok, note) { if (wall.ok !== ok || wall.note !== note) { wall = { ok, note }; if (!ok) log('wallpaper', note); cast('wall', wall); } }
/** One window per display, between the wallpaper and the icons, while a song is open. */
function showArts() {
  const { place, artOn, displaysOff } = settings.data, want = WIN && place === 'desktop' && artOn && song.source !== 'none' && !!song.cover;
  if (!want) { if (arts.size) dropArts(); return; }
  if (Date.now() < wallRetry) return;
  const now = new Map(screen.getAllDisplays().map((d) => [String(d.id), d]));
  for (const [id, w] of arts) if (!now.has(id) || displaysOff.includes(id) || w.isDestroyed()) { arts.delete(id); if (!w.isDestroyed()) w.destroy(); }
  for (const [id, d] of now) {
    if (displaysOff.includes(id) || arts.has(id)) continue;
    const w = new BrowserWindow({ x: -20000, y: 0, width: d.bounds.width, height: d.bounds.height, frame: false, focusable: false, skipTaskbar: true, resizable: false, thickFrame: false, hasShadow: false, show: false, enableLargerThanScreen: true, title: 'Limelight wallpaper', backgroundColor: '#0b0a0f', webPreferences });
    w.displayId = id; w.told = ''; arts.set(id, w); w.removeMenu(); lock(w); w.loadURL(page('wall'));
    w.on('closed', () => { if (arts.get(id) === w) { arts.delete(id); wallRetry = Date.now() + 3000; } });   // Explorer restarted: try again shortly
    w.once('ready-to-show', () => {
      let ok = false, note = '';
      try { wallApi ??= wallpaper.connect(require('koffi')); w.showInactive(); const h = w.getNativeWindowHandle(); ok = wallpaper.attach(wallApi, h.length >= 8 ? Number(h.readBigUInt64LE()) : h.readUInt32LE(), realBounds(d)); if (!ok) note = 'Windows didn’t allow a window behind the desktop icons.'; } catch (e) { note = String(e.message || e); }
      if (!ok) { wallRetry = Date.now() + 60000; dropArts(); }
      setWall(ok, note);
    });
  }
}
function realBounds(d) { const a = d.bounds, k = d.scaleFactor; return screen.dipToScreenRect ? screen.dipToScreenRect(null, a) : { x: a.x * k, y: a.y * k, width: a.width * k, height: a.height * k }; }
function watchPlace() {
  if (settings.data.place === 'saver') saver.step({ now: Date.now(), idle: powerMonitor.getSystemIdleTime(), wait: settings.data.saverWait * 60, playing: !player?.isVisible() && (settings.data.saverAny || (head.playing && song.source !== 'none')) });
  else saver.stop();
  if (!saver.on) saverSince = 0; else saverSince ||= Date.now(); awake();
  showOverlays(); showArts();
}
function openListener() {
  listener = new BrowserWindow({ width: 200, height: 100, show: false, skipTaskbar: true, webPreferences });
  lock(listener); listener.loadURL(page('audio'));
  listener.webContents.on('did-finish-load', updateListening);
}
/** The sound listener only runs while something needs the beat. */
function updateListening() {
  if (!listener || listener.isDestroyed()) return;
  const want = head.playing && song.source !== 'none' && (WIN || DEMO) && (settings.data.glowMotion === 'beat' || settings.data.lyricsOn || settings.data.artOn);
  const mode = song.source === 'demo' ? 'pretend' : 'pc';
  listener.webContents.executeJavaScript(`window.listen && window.listen(${want}, ${JSON.stringify(mode)})`, true).catch(() => {});
}

/* ---------- the song ---------- */
function castSong() { cast('song', song); cast('clock', clock()); showOverlays(); updateListening(); awake(); menu(); }
function setCover(buf) {
  song.cover = ''; song.palette = null;
  if (!buf || !buf.length) return;
  const img = nativeImage.createFromBuffer(Buffer.from(buf));
  if (img.isEmpty()) return;
  song.palette = palette(img.resize({ width: 48, height: 48, quality: 'good' }).toBitmap());
  const s = img.getSize(); const k = Math.min(1, 640 / Math.max(s.width, s.height));
  song.cover = (k < 1 ? img.resize({ width: Math.round(s.width * k), quality: 'best' }) : img).toDataURL();
  if (song.source !== 'demo') sharpen(Buffer.from(buf));
}
/** Swap in a larger copy of the same cover once one is found. */
async function sharpen(small) {
  coverLookup?.abort(); const me = (coverLookup = new AbortController()), key = song.key, stop = setTimeout(() => me.abort(), 20000);
  try { const file = await covers.find({ ...song }, small, me.signal); if (file && song.key === key && coverLookup === me) { song.cover = `app://limelight/cache/${path.basename(file)}`; if (!small) song.palette = palette(nativeImage.createFromPath(file).resize({ width: 48, height: 48, quality: 'good' }).toBitmap()); cast('song', song); } else if (!file) log('cover', 'no sharper copy'); }
  catch (e) { if (!me.signal.aborted) log('cover', e.message || e); } finally { clearTimeout(stop); }
}
const tiny = (buf) => { const i = nativeImage.createFromBuffer(buf); return i.isEmpty() ? Buffer.alloc(0) : i.resize({ width: 16, height: 16, quality: 'best' }).toBitmap(); };
async function findWords() {
  lookup?.abort(); const me = (lookup = new AbortController());
  if (!settings.data.keepOffset && settings.data.syncOffset) { settings.set({ syncOffset: 0 }); cast('settings', settings.data); }
  words = { status: 'searching', lines: [], wordLevel: false }; cast('words', words);
  if (!song.title || /^(advertisement|spotify)$/i.test(song.title)) { words = { status: 'ad', lines: [], wordLevel: false }; cast('words', words); return; }
  const stop = setTimeout(() => me.abort(), 20000);
  try {
    const got = await lyrics.find({ ...song }, me.signal);
    if (lookup !== me) return;
    words = got; log('lyrics', got.status, got.lines.length, got.error || '');
  } catch { if (lookup !== me) return; words = { status: 'offline', lines: [], wordLevel: false }; } finally { clearTimeout(stop); }
  cast('words', words);
  if (words.status === 'offline') setTimeout(() => { if (lookup === me) findWords(); }, 15000);
}
let wordTimer = null, coverTimer = null;
function fromPlayer(m) {
  if (m.type === 'error') { log('players', m.message); link = { ...link, ok: false, note: m.message }; cast('link', link); return; }
  if (m.type === 'note') { log('players', m.message); return; }
  if (m.type === 'seen') { for (const x of m.list) log('player', x.id, x.kind || '-', x.ok ? 'used ' + x.why : 'skipped: ' + x.why); link = { ...link, skipped: m.list.filter((x) => !x.ok && x.kind).map((x) => `${NAMES[x.kind]} (${x.why})`).join(', ') }; cast('link', link); return; }   // no titles in the log
  if (!link.ok) { link = { ...link, ok: true, note: '' }; cast('link', link); }
  if (song.source === 'demo') return;
  if (m.type === 'gone') { if (song.source !== 'none') { Object.assign(song, { key: '', title: '', artist: '', album: '', duration: 0, cover: '', palette: null, playing: false, source: 'none', app: '', appId: '' }); coverLookup?.abort(); clearTimeout(coverTimer); head.setPlaying(false); lookup?.abort(); lookup = null; clearTimeout(wordTimer); words = { status: 'idle', lines: [], wordLevel: false }; cast('words', words); castSong(); } return; }
  song.alone = m.alone; let changed = false, fresh = m.key !== song.key || song.source === 'none';
  if (fresh) { const first = song.source === 'none'; Object.assign(song, { key: m.key, title: m.title, artist: m.artist, album: m.album, duration: m.duration, source: m.player, app: m.name, appId: m.appId, loose: m.player === 'browser' || m.player === 'youtube' }); if (!first) head.newTrack(); if (m.coverSent && !m.cover) setCover(null); changed = true; clearTimeout(coverTimer); coverTimer = setTimeout(() => { if (song.key === m.key && !song.cover) sharpen(null); }, 2500); }
  if (song.app !== m.name) { song.app = m.name; changed = true; }
  if (m.coverSent && m.cover) { setCover(m.cover); changed = true; }
  if (m.duration && Math.abs(m.duration - song.duration) > 0.5) { song.duration = m.duration; changed = true; if (!fresh) fresh = words.status !== 'ok'; }
  if (head.setPlaying(m.playing)) { song.playing = m.playing; changed = true; } song.playing = m.playing;
  const moved = head.sample(m.position, m.updatedAt);
  if (changed) castSong(); else if (moved) cast('clock', clock());
  // Title, artist and length can arrive one by one, so wait a moment before searching.
  if (fresh) { clearTimeout(wordTimer); words = { status: 'searching', lines: [], wordLevel: false }; cast('words', words); wordTimer = setTimeout(findWords, 350); }
}
function startPlayers() {
  if (!WIN) { link = { ok: false, note: 'Following a player needs Windows.' }; return; }
  worker = new Worker(path.join(__dirname, 'core', 'players-worker.js'), { workerData: { players: settings.data.players, videos: settings.data.videos } });
  worker.on('message', fromPlayer);
  worker.on('error', (e) => { log('players thread', e.stack || e); link = { ok: false, note: String(e.message || e) }; cast('link', link); });
  worker.on('exit', (c) => { if (!quitting) { log('players thread stopped', c); setTimeout(startPlayers, 4000); } });
}
function setDemo(on) {
  clearInterval(demoTimer); demoTimer = null;
  if (on) {
    lookup?.abort(); lookup = null; clearTimeout(wordTimer);
    Object.assign(song, { key: 'demo', ...demo.TRACK, source: 'demo', playing: true });
    try { setCover(fs.readFileSync(path.join(__dirname, 'assets', 'demo-cover.png'))); } catch { setCover(null); }
    head.newTrack(); head.setPlaying(true); words = { status: 'ok', ...parseLRC(demo.LRC) }; cast('words', words);
    demoTimer = setInterval(() => { if (head.current() > demo.TRACK.duration) { head.newTrack(); cast('clock', clock()); } }, 200);
  } else { Object.assign(song, { key: '', title: '', artist: '', album: '', duration: 0, cover: '', palette: null, playing: false, source: 'none' }); head.setPlaying(false); words = { status: 'idle', lines: [], wordLevel: false }; cast('words', words); worker?.terminate(); }
  castSong();
}
async function transport(name) {
  const jump = /^(back|forward)$/.test(name) ? head.current() + (name === 'back' ? -15 : 15) : name.startsWith('seek ') ? Number(name.slice(5)) : null;
  if (jump != null) {
    if (song.source === 'none' || !Number.isFinite(jump)) return;
    const to = Math.max(0, Math.min((song.duration || jump) - 1, jump)), was = head.current(), at = Date.now();
    head.pos = to; head.at = at; head.lastRaw = null; cast('clock', clock());
    if (song.source !== 'demo' && WIN && !(await remote.send(`seek\t${Math.round(to * 1e7)}\t${song.appId}`))) { head.pos = was + (head.playing ? (Date.now() - at) / 1000 : 0); head.at = Date.now(); cast('clock', clock()); cast('notice', `${song.app || 'The player'} didn’t accept the jump`); }
    return;
  }
  if (song.source === 'demo') { if (name === 'toggle') { head.setPlaying(!head.playing); song.playing = head.playing; } else { head.newTrack(); } castSong(); return; }
  // Media keys go to whichever player Windows prefers, so with several open the right one is asked by name.
  if (WIN && song.appId && !song.alone) { if (!(await remote.send(`${name}\t0\t${song.appId}`))) cast('notice', `${song.app} didn’t respond`); return; }
  try { require('./core/mediakeys').send(name); } catch (e) { log('media key', e.stack || e); }
}
/** Keeps the screen on, and in screensaver mode keeps Windows' own screensaver out of the way. */
function awake() {
  const { place, saverOwn, saverAny, keepAwake } = settings.data, music = head.playing && song.source !== 'none', ours = place === 'saver' && saverOwn;
  if (WIN && !winSaver && ours) { try { const w = require('./core/winsaver'); winSaver = new w.WinSaver({ api: w.connect(require('koffi')), marker: path.join(app.getPath('userData'), 'windows-saver-was-on'), log }); } catch (e) { log('windows screensaver', e.message || e); winSaver = { hold() {} }; } }
  winSaver?.hold(ours && (music || saverAny));
  const rested = saverSince && Date.now() - saverSince > 30 * 60000, want = (music && (keepAwake || ours)) || (ours && saverAny && !rested);   // without music the screen may sleep after half an hour
  if (want && blocker == null) blocker = powerSaveBlocker.start('prevent-display-sleep'); else if (!want && blocker != null) { powerSaveBlocker.stop(blocker); blocker = null; } }

/* ---------- settings, tray, shortcuts ---------- */
function change(patch) {
  const ok = settings.set(patch); if (!Object.keys(ok).length) return; if (ok.players || 'videos' in ok) worker?.postMessage({ players: settings.data.players, videos: settings.data.videos });
  cast('settings', settings.data);
  if ('displaysOff' in ok) syncDisplays();
  if ('openAtLogin' in ok && app.isPackaged) app.setLoginItemSettings({ openAtLogin: ok.openAtLogin, args: ['--hidden'] });
  showOverlays(); updateListening(); awake(); menu();
}
function menu() {
  if (!tray) return; const s = settings.data;
  const names = ['sweep', 'stack', 'punch', 'focus', 'reel', 'wall', 'cascade', 'lens', 'poster', 'glide', 'satin', 'terminal', 'stars', 'branch', 'web', 'chat', 'alerts', 'payments', 'route', 'dust', 'vinyl', 'rose'];
  const item = (id) => ({ label: id[0].toUpperCase() + id.slice(1), type: 'radio', checked: s.style === id, click: () => change({ style: id }) }), pins = names.filter((n) => s.pins.includes(n));
  tray.setToolTip(song.title ? `Limelight: ${song.title}`.slice(0, 120) : 'Limelight');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: song.title ? `${song.title} · ${song.artist}`.slice(0, 60) : 'Nothing playing', enabled: false }, { type: 'separator' },
    { label: 'Show lyrics', type: 'checkbox', checked: s.lyricsOn, click: () => change({ lyricsOn: !s.lyricsOn }) },
    { label: 'Show moving cover', type: 'checkbox', checked: s.artOn, click: () => change({ artOn: !s.artOn }) },
    { label: 'Show edge glow', type: 'checkbox', checked: s.glowOn, click: () => change({ glowOn: !s.glowOn }) },
    { label: 'Show on', submenu: [['desktop', 'Desktop only'], ['saver', 'Screensaver'], ['top', 'Over all apps']].map(([id, label]) => ({ label, type: 'radio', checked: s.place === id, click: () => change({ place: id }) })) },
    { label: 'Lyric style', submenu: names.map(item) },
    { label: 'Text size', submenu: [[0.75, 'Small'], [1, 'Normal'], [1.25, 'Large'], [1.6, 'Huge']].map(([v, label]) => ({ label, type: 'radio', checked: Math.abs(s.size - v) < 0.06, click: () => change({ size: v }) })) },
    { label: 'Keep the screen on', type: 'checkbox', checked: s.keepAwake, click: () => change({ keepAwake: !s.keepAwake }) }, { type: 'separator' },
    ...(pins.length ? [{ label: 'Pinned styles', enabled: false }, ...pins.map(item), { type: 'separator' }] : []),

    { label: 'Lyrics 0.1 s earlier', click: () => change({ syncOffset: Math.round((settings.data.syncOffset + 0.1) * 10) / 10 }) }, { label: 'Lyrics 0.1 s later', click: () => change({ syncOffset: Math.round((settings.data.syncOffset - 0.1) * 10) / 10 }) }, { type: 'separator' },
    { label: 'Full-screen player', click: openPlayer }, { label: 'Open Limelight', click: openPanel }, { label: 'Quit Limelight', click: () => app.quit() },
  ]));
}
ipcMain.handle('everything', () => everything());
ipcMain.on('change', (_e, p) => change(p));
ipcMain.on('transport', (_e, n) => { if (typeof n === 'string' && /^(toggle|next|previous|back|forward|seek \d+(\.\d+)?)$/.test(n)) transport(n); });
ipcMain.on('demo', (_e, on) => setDemo(!!on));
ipcMain.on('player', (_e, on) => { if (on) openPlayer(); else player?.close(); });
ipcMain.on('ready', (e) => { for (const w of [...overlays.values(), ...arts.values()]) if (!w.isDestroyed() && w.webContents === e.sender) w.told = ''; showOverlays(); });
ipcMain.on('saver', () => { if (settings.data.place === 'saver' && (head.playing || settings.data.saverAny)) { saver.start(Date.now()); showOverlays(); } });
ipcMain.on('again', () => findWords());
ipcMain.on('open-log', () => shell.showItemInFolder(logFile));
ipcMain.on('beat', (_e, b) => { for (const w of overlays.values()) send(w, 'beat', b); for (const w of [...arts.values(), player, panel]) send(w, 'beat', b); });
ipcMain.on('sound', (_e, s) => { if (s.ok !== sound.ok || s.note !== sound.note) { sound = s; log('sound', s.ok, s.note); cast('sound', sound); } });

app.on('second-instance', openPanel);
app.on('window-all-closed', () => { /* stays in the tray */ });
app.on('before-quit', () => { quitting = true; dropArts(); try { winSaver?.hold(false); } catch { /* closing anyway */ } remote.stop(); settings?.save(); });
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

app.whenReady().then(() => {
  const dir = app.getPath('userData'); fs.mkdirSync(dir, { recursive: true }); logFile = path.join(dir, 'limelight.log');
  log('start', app.getVersion(), process.platform, require('os').release());
  settings = new Settings(dir);
  covers = new Covers({ dir: path.join(dir, 'covers'), fetch: (u, o) => net.fetch(u, o), tiny, country: app.getLocaleCountryCode() || 'US' });
  lyrics = new Lyrics({ dir: path.join(dir, 'lyrics'), userAgent: `Limelight/${app.getVersion()} (personal desktop app)`, fetch: (u, o) => net.fetch(u, o) });
  const tiles = new (require('./core/tiles').Tiles)({ dir: path.join(dir, 'maps'), userAgent: `Limelight/${app.getVersion()} (personal desktop app)`, fetch: (u, o) => net.fetch(u, o), log });
  const root = path.resolve(__dirname);
  protocol.handle('app', (req) => {
    const name = decodeURIComponent(new URL(req.url).pathname), saved = name.match(/^\/cache\/([0-9a-f]{40}\.jpg)$/);
    if (saved) return net.fetch(require('url').pathToFileURL(path.join(dir, 'covers', saved[1])).toString());
    const tile = name.match(/^\/tiles\/(\d{1,2})\/(\d{1,5})\/(\d{1,5})\.pbf$/); if (tile) return tiles.get(+tile[1], +tile[2], +tile[3]);
    const file = path.normalize(path.join(root, name));
    if (!['ui', 'assets'].some((d) => file.startsWith(path.join(root, d) + path.sep))) return new Response('', { status: 404 });
    return net.fetch(require('url').pathToFileURL(file).toString());
  });
  session.defaultSession.setPermissionRequestHandler((wc, perm, ok) => ok(!!listener && wc === listener.webContents && (perm === 'media' || perm === 'display-capture')));
  // Only the PC's sound is wanted. The request needs a picture too, so it is given its own blank page, never the screen.
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => { if (listener && !listener.isDestroyed() && req.frame && req.frame === listener.webContents.mainFrame) cb({ video: req.frame, audio: 'loopback' }); else cb(null); });
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', WIN ? 'icon.ico' : 'tray.png'))); tray.on('click', openPanel); menu();
  openListener(); syncDisplays();
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, () => { clearTimeout(syncDisplays.t); syncDisplays.t = setTimeout(syncDisplays, 400); });
  if (!globalShortcut.register('Control+Alt+L', () => { const on = settings.data.lyricsOn || settings.data.glowOn; change({ lyricsOn: !on, glowOn: !on }); })) log('shortcut taken');
  setInterval(() => { // pointer position, only for the style that reacts to it
    if (!['dust', 'vinyl', 'rose'].includes(settings.data.style) || !settings.data.lyricsOn || !head.playing) return;
    const p = screen.getCursorScreenPoint(); for (const w of overlays.values()) if (!w.isDestroyed()) send(w, 'pointer', { x: p.x - w.bounds.x, y: p.y - w.bounds.y });
  }, 33);
  setInterval(watchPlace, 250);
  startPlayers(); if (DEMO) setDemo(true); if (!HIDDEN) openPanel();
});
