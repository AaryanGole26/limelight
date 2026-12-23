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

let settings, lyrics, tray, panel, listener, worker, blocker = null, quitting = false;
const overlays = new Map();
const head = new Playhead();
const song = { key: '', title: '', artist: '', album: '', duration: 0, cover: '', palette: null, playing: false, source: 'none' };
let words = { status: 'idle', lines: [], wordLevel: false };
let sound = { ok: false, note: 'Not started' };
let link = { ok: true, note: '' };
let lookup = null, demoTimer = null;

let logFile;
function log(...a) {
  const line = `${new Date().toISOString()} ${a.join(' ')}\n`;
  try { if (fs.existsSync(logFile) && fs.statSync(logFile).size > 5e5) fs.renameSync(logFile, logFile + '.old'); fs.appendFileSync(logFile, line); } catch { /* no disk */ }
  if (process.env.LIMELIGHT_VERBOSE) process.stdout.write(line);
}
process.on('uncaughtException', (e) => log('error', e && e.stack || e));
process.on('unhandledRejection', (e) => log('rejection', e && e.stack || e));

const everyone = () => [...overlays.values(), panel, listener].filter((w) => w && !w.isDestroyed());
const send = (w, ch, data) => { if (w && !w.isDestroyed() && !w.webContents.isDestroyed()) w.webContents.send(ch, data); };
const cast = (ch, data) => everyone().forEach((w) => send(w, ch, data));
const clock = () => ({ pos: head.pos, at: head.at, playing: head.playing });
const displays = () => { const main = screen.getPrimaryDisplay().id; return screen.getAllDisplays().map((d, i) => ({ id: String(d.id), name: d.label || `Display ${i + 1}`, main: d.id === main, w: Math.round(d.size.width * d.scaleFactor), h: Math.round(d.size.height * d.scaleFactor) })); };
const everything = () => ({ settings: settings.data, song, clock: clock(), words, sound, link, displays: displays(), version: app.getVersion(), windows: WIN, demo: song.source === 'demo' });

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
    width: 1080, height: 720, minWidth: 900, minHeight: 620, show: false, title: 'Limelight', backgroundColor: '#17151d', icon: path.join(__dirname, 'assets', 'icon.png'),
    titleBarStyle: 'hidden', titleBarOverlay: WIN ? { color: '#00000000', symbolColor: '#cfcad8', height: 40 } : false, webPreferences,
  });
  panel.removeMenu(); lock(panel); panel.loadURL(page('panel'));
  panel.once('ready-to-show', () => panel.show());
  panel.on('closed', () => { panel = null; });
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
  for (const [id, w] of overlays) if (!now.has(id) || w.isDestroyed()) { if (!w.isDestroyed()) w.destroy(); overlays.delete(id); }
  for (const [id, d] of now) {
    const off = settings.data.displaysOff.includes(id), w = overlays.get(id);
    if (off) { if (w) { w.destroy(); overlays.delete(id); } } else if (!w) overlays.set(id, openOverlay(d)); else { w.bounds = d.bounds; w.setBounds(d.bounds); }
  }
  cast('displays', displays());
}
/* Where the overlay sits: behind every app, in front of every app, or only while you are away. */
const saver = new Saver();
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
  const want = song.source !== 'none' && (lyricsOn || glowOn) && (!away || saver.on);
  let found = { bare: false, high: [], covered: [] };
  const live = [...overlays.values()].filter((w) => !w.isDestroyed());
  if (want && place === 'desktop' && windowsApi()) {
    try { found = desktop.survey(api, live.map((w) => w.hwnd), live.map(pixels)); }
    catch (e) { if (!grumbled) log('desktop mode', e.stack || e); grumbled = true; }   // still goes to the back below
  }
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
function watchPlace() {
  if (settings.data.place === 'saver') saver.step({ now: Date.now(), idle: powerMonitor.getSystemIdleTime(), wait: settings.data.saverWait * 60, playing: head.playing && song.source !== 'none' });
  else saver.stop();
  showOverlays();
}
function openListener() {
  listener = new BrowserWindow({ width: 200, height: 100, show: false, skipTaskbar: true, webPreferences });
  lock(listener); listener.loadURL(page('audio'));
  listener.webContents.on('did-finish-load', updateListening);
}
/** The sound listener only runs while something needs the beat. */
function updateListening() {
  if (!listener || listener.isDestroyed()) return;
  const want = head.playing && song.source !== 'none' && (WIN || DEMO) && (settings.data.glowMotion === 'beat' || settings.data.lyricsOn);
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
}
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
let wordTimer = null;
function fromSpotify(m) {
  if (m.type === 'error') { log('spotify', m.message); link = { ok: false, note: m.message }; cast('link', link); return; }
  if (!link.ok) { link = { ok: true, note: '' }; cast('link', link); }
  if (song.source === 'demo') return;
  if (m.type === 'gone') { if (song.source !== 'none') { Object.assign(song, { key: '', title: '', artist: '', album: '', duration: 0, cover: '', palette: null, playing: false, source: 'none' }); head.setPlaying(false); lookup?.abort(); lookup = null; clearTimeout(wordTimer); words = { status: 'idle', lines: [], wordLevel: false }; cast('words', words); castSong(); } return; }
  let changed = false, fresh = m.key !== song.key || song.source === 'none';
  if (fresh) { const first = song.source === 'none'; Object.assign(song, { key: m.key, title: m.title, artist: m.artist, album: m.album, duration: m.duration, source: 'spotify' }); if (!first) head.newTrack(); if (m.coverSent && !m.cover) setCover(null); changed = true; }
  if (m.coverSent && m.cover) { setCover(m.cover); changed = true; }
  if (m.duration && Math.abs(m.duration - song.duration) > 0.5) { song.duration = m.duration; changed = true; if (!fresh) fresh = words.status !== 'ok'; }
  if (head.setPlaying(m.playing)) { song.playing = m.playing; changed = true; } song.playing = m.playing;
  const moved = head.sample(m.position, m.updatedAt);
  if (changed) castSong(); else if (moved) cast('clock', clock());
  // Title, artist and length can arrive one by one, so wait a moment before searching.
  if (fresh) { clearTimeout(wordTimer); words = { status: 'searching', lines: [], wordLevel: false }; cast('words', words); wordTimer = setTimeout(findWords, 350); }
}
function startSpotify() {
  if (!WIN) { link = { ok: false, note: 'Spotify tracking needs Windows.' }; return; }
  worker = new Worker(path.join(__dirname, 'core', 'spotify-worker.js'));
  worker.on('message', fromSpotify);
  worker.on('error', (e) => { log('spotify thread', e.stack || e); link = { ok: false, note: String(e.message || e) }; cast('link', link); });
  worker.on('exit', (c) => { if (!quitting) { log('spotify thread stopped', c); setTimeout(startSpotify, 4000); } });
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
function transport(name) {
  if (song.source === 'demo') { if (name === 'toggle') { head.setPlaying(!head.playing); song.playing = head.playing; } else { head.newTrack(); } castSong(); return; }
  try { require('./core/mediakeys').send(name); } catch (e) { log('media key', e.stack || e); }
}
function awake() { const want = settings.data.keepAwake && head.playing; if (want && blocker == null) blocker = powerSaveBlocker.start('prevent-display-sleep'); else if (!want && blocker != null) { powerSaveBlocker.stop(blocker); blocker = null; } }

/* ---------- settings, tray, shortcuts ---------- */
function change(patch) {
  const ok = settings.set(patch); if (!Object.keys(ok).length) return;
  cast('settings', settings.data);
  if ('displaysOff' in ok) syncDisplays();
  if ('openAtLogin' in ok && app.isPackaged) app.setLoginItemSettings({ openAtLogin: ok.openAtLogin, args: ['--hidden'] });
  showOverlays(); updateListening(); awake(); menu();
}
function menu() {
  if (!tray) return; const s = settings.data;
  const names = ['sweep', 'stack', 'punch', 'focus', 'chat', 'terminal', 'reel', 'wall', 'stars', 'dust', 'cascade', 'lens', 'branch', 'web', 'poster', 'glide', 'satin', 'vinyl', 'rose'];
  tray.setToolTip(song.title ? `Limelight: ${song.title}`.slice(0, 120) : 'Limelight');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: song.title ? `${song.title} · ${song.artist}`.slice(0, 60) : 'Nothing playing in Spotify', enabled: false }, { type: 'separator' },
    { label: 'Show lyrics', type: 'checkbox', checked: s.lyricsOn, click: () => change({ lyricsOn: !s.lyricsOn }) },
    { label: 'Show edge glow', type: 'checkbox', checked: s.glowOn, click: () => change({ glowOn: !s.glowOn }) },
    { label: 'Show on', submenu: [['desktop', 'Desktop only'], ['saver', 'Screensaver'], ['top', 'Over all apps']].map(([id, label]) => ({ label, type: 'radio', checked: s.place === id, click: () => change({ place: id }) })) },
    { label: 'Lyric style', submenu: names.map((id) => ({ label: id[0].toUpperCase() + id.slice(1), type: 'radio', checked: s.style === id, click: () => change({ style: id }) })) }, { type: 'separator' },
    { label: 'Lyrics 0.1 s earlier', click: () => change({ syncOffset: Math.round((settings.data.syncOffset + 0.1) * 10) / 10 }) }, { label: 'Lyrics 0.1 s later', click: () => change({ syncOffset: Math.round((settings.data.syncOffset - 0.1) * 10) / 10 }) }, { type: 'separator' },
    { label: 'Open Limelight', click: openPanel }, { label: 'Quit Limelight', click: () => app.quit() },
  ]));
}
ipcMain.handle('everything', () => everything());
ipcMain.on('change', (_e, p) => change(p));
ipcMain.on('transport', (_e, n) => { if (['toggle', 'next', 'previous'].includes(n)) transport(n); });
ipcMain.on('demo', (_e, on) => setDemo(!!on));
ipcMain.on('ready', (e) => { for (const w of overlays.values()) if (!w.isDestroyed() && w.webContents === e.sender) w.told = ''; showOverlays(); });
ipcMain.on('saver', () => { if (settings.data.place === 'saver' && head.playing) { saver.start(Date.now()); showOverlays(); } });
ipcMain.on('again', () => findWords());
ipcMain.on('open-log', () => shell.showItemInFolder(logFile));
ipcMain.on('beat', (_e, b) => { for (const w of overlays.values()) send(w, 'beat', b); send(panel, 'beat', b); });
ipcMain.on('sound', (_e, s) => { if (s.ok !== sound.ok || s.note !== sound.note) { sound = s; log('sound', s.ok, s.note); cast('sound', sound); } });

app.on('second-instance', openPanel);
app.on('window-all-closed', () => { /* stays in the tray */ });
app.on('before-quit', () => { quitting = true; settings?.save(); });
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

app.whenReady().then(() => {
  const dir = app.getPath('userData'); fs.mkdirSync(dir, { recursive: true }); logFile = path.join(dir, 'limelight.log');
  log('start', app.getVersion(), process.platform, require('os').release());
  settings = new Settings(dir);
  lyrics = new Lyrics({ dir: path.join(dir, 'lyrics'), userAgent: `Limelight/${app.getVersion()} (personal desktop app)`, fetch: (u, o) => net.fetch(u, o) });
  const root = path.resolve(__dirname);
  protocol.handle('app', (req) => {
    const file = path.normalize(path.join(root, decodeURIComponent(new URL(req.url).pathname)));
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
  startSpotify(); if (DEMO) setDemo(true); if (!HIDDEN) openPanel();
});
