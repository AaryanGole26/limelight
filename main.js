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
const { Output } = require('./core/output');
const demo = require('./core/demo');
const STYLE_LIST = require('./core/styles');
const store = require('./core/store');

const DEMO = process.argv.includes('--demo');
const HIDDEN = process.argv.includes('--hidden');
const WIN = process.platform === 'win32';
if (process.env.LIMELIGHT_DATA) app.setPath('userData', process.env.LIMELIGHT_DATA);
// Windows may treat a window that is never focused as covered, and stop drawing it.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion,UseEcoQoSForBackgroundProcess');
app.commandLine.appendSwitch('disable-renderer-backgrounding');      // the desktop is always on show, also without an open window
app.commandLine.appendSwitch('disable-component-update');           // no background downloads
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock() || process.argv.includes('--quit')) app.exit();   // --quit: Setup asks the running copy to close

let settings, lyrics, covers, tray, player, floating, dock, side, projector, panel, listener, worker, blocker = null, quitting = false;
const overlays = new Map();
const head = new Playhead();
const song = { key: '', title: '', artist: '', album: '', duration: 0, cover: '', palette: null, playing: false, source: 'none' };
let words = { status: 'idle', lines: [], wordLevel: false };
let sound = { ok: false, note: 'Not started' };
let link = { ok: true, note: '' };
let lookup = null, demoTimer = null, coverLookup = null, smallCover = null;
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

const everyone = () => [...overlays.values(), ...arts.values(), player, floating, dock, side, projector, panel, listener].filter((w) => w && !w.isDestroyed());
const send = (w, ch, data) => { if (w && !w.isDestroyed() && !w.webContents.isDestroyed()) w.webContents.send(ch, data); };
const cast = (ch, data) => everyone().forEach((w) => send(w, ch, data));
const clock = () => ({ pos: head.pos, at: head.at, playing: head.playing });
const displays = () => { const main = screen.getPrimaryDisplay().id; return screen.getAllDisplays().map((d, i) => ({ id: String(d.id), name: d.label || `Display ${i + 1}`, main: d.id === main, w: Math.round(d.size.width * d.scaleFactor), h: Math.round(d.size.height * d.scaleFactor) })); };
const everything = () => ({ settings: settings.data, song, clock: clock(), words, sound, link, wall, output: output.state, displays: displays(), cast: castId, version: app.getVersion(), windows: WIN, demo: song.source === 'demo' });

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
  panel.on('closed', () => { panel = null; log('window', 'closed, still running'); });
  if (WIN) remote.start();                                       // ready for the first jump
}
const remote = new Remote({ log });
const output = new Output({ log, demo: !WIN, remote: new Remote({ log, script: 'output.ps1', first: 20000 }), tell: (o) => cast('output', o) });   // the volume and where the sound goes
/** The full-screen player. */
function openPlayer() {
  if (player && !player.isDestroyed()) { player.focus(); return; }
  const at = panel && !panel.isDestroyed() ? panel.getBounds() : screen.getPrimaryDisplay().bounds, b = screen.getDisplayMatching(at).bounds;
  player = new BrowserWindow({ ...b, fullscreen: true, frame: false, show: false, title: 'Limelight player', backgroundColor: '#0b0a0f', icon: path.join(__dirname, 'assets', 'icon.png'), webPreferences });
  player.removeMenu(); lock(player); player.loadURL(page('player')); player.once('ready-to-show', () => player.show()); player.on('closed', () => { player = null; });
}
/** The floating player: the moving cover and its buttons in a small window that stays on top. */
function showFloat() {
  const s = settings.data, want = s.places.includes('top') && s.floatOn && s.artOn && song.source !== 'none' && !saver.on && !player?.isVisible();
  if (!want) { if (floating && !floating.isDestroyed() && floating.isVisible()) floating.hide(); return; }
  if (floating && !floating.isDestroyed()) { if (floating.ready && !floating.isVisible()) floating.showInactive(); return; }
  const area = screen.getPrimaryDisplay().workArea, [x, y, width, height] = s.floatAt ? s.floatAt.split(',').map(Number) : [area.x + area.width - 560 - 24, area.y + area.height - 350 - 24, 560, 350], seen = screen.getAllDisplays().some(({ workArea: a }) => x + width > a.x + 60 && x < a.x + a.width - 60 && y >= a.y - 10 && y < a.y + a.height - 60);
  floating = new BrowserWindow({ x: seen ? x : area.x + area.width - width - 24, y: seen ? y : area.y + area.height - height - 24, width, height, minWidth: 440, minHeight: 280, frame: false, show: false, alwaysOnTop: true, skipTaskbar: true, maximizable: false, minimizable: false, fullscreenable: false, title: 'Limelight floating player', backgroundColor: '#0b0a0f', webPreferences });
  floating.on('page-title-updated', (e) => e.preventDefault()); floating.setAlwaysOnTop(true, 'floating'); floating.removeMenu(); lock(floating); floating.loadURL(page('player') + '?float'); const w = floating;
  w.once('ready-to-show', () => { w.ready = true; showFloat(); }); w.on('closed', () => { if (floating === w) floating = null; });
  const keep = () => { clearTimeout(w.keep); w.keep = setTimeout(() => { if (w.isDestroyed()) return; const b = w.getBounds(); settings.set({ floatAt: [b.x, b.y, b.width, b.height].join(',') }); }, 500); }; w.on('moved', keep); w.on('resized', keep); w.on('move', keep); w.on('resize', keep);
}
/** Real buttons for the desktop view. The overlay lets clicks through, so they need a small window of their own. */
function showDock(found) {
  const s = settings.data, main = screen.getPrimaryDisplay(), want = s.places.includes('desktop') && s.deskButtons && song.source !== 'none' && !saver.on && !off(String(main.id));
  if (!want) { if (dock && !dock.isDestroyed() && dock.isVisible()) dock.hide(); return; }
  const a = main.workArea, box = { x: Math.round(a.x + (a.width - 520) / 2), y: a.y + a.height - 226, width: 520, height: 222 };
  if (!dock || dock.isDestroyed()) {
    dock = new BrowserWindow({ ...box, transparent: true, frame: false, resizable: false, movable: false, focusable: false, skipTaskbar: true, hasShadow: false, show: false, thickFrame: false, title: 'Limelight buttons', webPreferences });
    dock.removeMenu(); lock(dock); dock.loadURL(page('dock')); dock.hwnd = handle(dock); dock.level = ''; const w = dock; w.once('ready-to-show', () => { w.ready = true; showOverlays(); }); return;
  }
  if (!dock.ready) return; const at = JSON.stringify(box); if (dock.at !== at) { dock.at = at; dock.setBounds(box); }   // compared with what was asked for: scaled screens report rounded numbers
  if (!dock.isVisible()) { dock.showInactive(); dock.level = ''; }
  level(dock, 'desktop', found, side && !side.isDestroyed() && side.isVisible() && side.level === 'under' ? side.hwnd : undefined); tell(dock, { saver: false, covered: found.covered.includes(String(main.id)) });
}
/** The side controls of the desktop: a second small window. It grows while its list of outputs is open. */
let sideOpen = false; const SIDE = { width: 156, height: 372, open: 446 };
function showSide(found) {
  const s = settings.data, main = screen.getPrimaryDisplay(), want = s.places.includes('desktop') && s.sideDock !== 'off' && song.source !== 'none' && !saver.on && !off(String(main.id)), covered = found.covered.includes(String(main.id));
  output.need((want && !covered) || !!player?.isVisible() || !!projector || (saver.on && s.saverButtons));
  if (!want) { sideOpen = false; if (side && !side.isDestroyed() && side.isVisible()) side.hide(); return; }
  const a = main.workArea, width = sideOpen ? SIDE.open : SIDE.width, box = { x: s.sideDock === 'left' ? a.x + 14 : a.x + a.width - 14 - width, y: Math.round(a.y + (a.height - SIDE.height) / 2), width, height: SIDE.height };
  if (!side || side.isDestroyed()) {
    side = new BrowserWindow({ ...box, transparent: true, frame: false, resizable: false, movable: false, focusable: false, skipTaskbar: true, hasShadow: false, show: false, thickFrame: false, title: 'Limelight side controls', webPreferences });
    side.removeMenu(); lock(side); side.loadURL(page('dock') + '?side'); side.hwnd = handle(side); side.level = ''; const w = side; w.once('ready-to-show', () => { w.ready = true; showOverlays(); }); return;
  }
  if (!side.ready) return; const at = JSON.stringify(box); if (side.at !== at) { side.at = at; side.setBounds(box); }
  if (!side.isVisible()) { side.showInactive(); side.level = ''; }
  level(side, 'desktop', found); tell(side, { saver: false, covered });
}
/** Makes sure a press on the desktop buttons gets through, whatever Windows does with it. */
let press = null, sidePress = null;
function watchPresses() {
  if (!WIN) return; let api; try { api = require('./core/press').connect(require('koffi')); } catch (e) { log('desktop press', e.message || e); return; }
  const ready = (w) => w && !w.isDestroyed() && w.ready && w.isVisible() && !saver.on; const { Press } = require('./core/press');
  press = new Press({ api, log, cursor: () => screen.getCursorScreenPoint(), box: () => (ready(dock) ? dock.getBounds() : null), mine: (h) => { const w = [dock, side, ...overlays.values(), ...arts.values()].find((x) => x && !x.isDestroyed() && (x.hwnd ||= handle(x)) === h); if (!w) return ''; if (w !== dock && w !== side) { w.setIgnoreMouseEvents(false); w.setIgnoreMouseEvents(true); } return w.getTitle(); },   // the lyrics must let clicks through: say so again if they caught one
    deliver: (x, y) => send(dock, 'press', { x, y }) });
  sidePress = new Press({ api, log, cursor: () => screen.getCursorScreenPoint(), box: () => (ready(side) ? side.getBounds() : null), mine: press.mine, deliver: (x, y) => send(side, 'press', { x, y }) });
  // The small cover on the desktop opens with a click. It lies behind the icons, so the click is noticed here.
  const cover = new Press({ api, log: () => {}, cursor: () => screen.getCursorScreenPoint(), box: () => smallCoverBox(), mine: press.mine, deliver: () => change({ deskCover: 'open' }) });
  try { log('desktop press', 'kept awake', require('./core/press').stayAwake(require('koffi'))); } catch (e) { log('desktop press', 'not kept awake: ' + (e.message || e)); }
  const watch = (p) => { let grumble = ''; const go = () => { let wait = 1000; try { wait = p.look(); } catch (e) { const m = String(e.message || e); if (m !== grumble) log('desktop press', (grumble = m)); } setTimeout(go, wait); }; go(); }; watch(press); watch(sidePress); watch(cover);   // one bad moment must not end it
}
/** Where the small cover is on the screen under the mouse. The numbers match ui/shared/poster.css. */
function smallCoverBox() {
  const s = settings.data; if (s.deskCover !== 'poster' || !s.artOn || !s.places.includes('desktop') || !song.cover || saver.on) return null; const b = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds, size = Math.round(b.height * 0.34), aside = s.lyricsOn && words.lines.length > 0;
  return { x: Math.round(b.x + b.width * (aside ? 0.27 : 0.5) - size / 2), y: Math.round(b.y + b.height * 0.44 - size / 2), width: size, height: size };
}
ipcMain.on('touch', (e) => (e.sender === side?.webContents ? sidePress : press)?.hear());
/* Projecting: the full-screen player on another screen, whether it is connected by cable or wirelessly. */
let castId = '';
const off = (id) => settings.data.displaysOff.includes(id) || id === castId;       // a screen we project to shows nothing else
function project(id) {
  const d = id && screen.getAllDisplays().find((x) => String(x.id) === String(id)); const was = projector; projector = null; castId = ''; if (was && !was.isDestroyed()) was.destroy();
  if (d) {
    castId = String(d.id); const w = (projector = new BrowserWindow({ ...d.bounds, frame: false, show: false, skipTaskbar: false, title: 'Limelight on ' + (d.label || 'another screen'), backgroundColor: '#0b0a0f', icon: path.join(__dirname, 'assets', 'icon.png'), webPreferences }));
    w.on('page-title-updated', (e) => e.preventDefault()); w.removeMenu(); lock(w); w.loadURL(page('player') + '?cast'); w.once('ready-to-show', () => { if (w.isDestroyed()) return; w.setBounds(d.bounds); w.showInactive(); w.setFullScreen(true); }); w.on('closed', () => { if (projector === w) { projector = null; castId = ''; syncDisplays(); cast('cast', castId); updateListening(); } }); log('projecting', `${d.size.width} × ${d.size.height}`);
  }
  syncDisplays(); cast('cast', castId); updateListening(); awake();
}
/** Join or copy the desktop onto a connected screen, the same as Windows' own Win + P. */
function joinScreens(mode) {
  try { const set = require('koffi').load('user32.dll').func('int32_t __stdcall SetDisplayConfig(uint32_t a, void *b, uint32_t c, void *d, uint32_t e)'), r = set(0, null, 0, null, 0x80 | (mode === 'copy' ? 2 : 4)); if (r) throw new Error('Windows answered ' + r); } catch (e) { log('screens', e.message || e); cast('notice', 'Windows found no second screen to use'); }
}
const handle = (w) => { const h = w.getNativeWindowHandle(); return h.length >= 8 ? Number(h.readBigUInt64LE()) : h.readUInt32LE(); };
function openOverlay(d) {
  const win = new BrowserWindow({
    ...d.bounds, transparent: true, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false, focusable: false, skipTaskbar: true, hasShadow: false, show: false,
    fullscreenable: false, thickFrame: false, enableLargerThanScreen: true, title: 'Limelight overlay', webPreferences,
  });
  win.setIgnoreMouseEvents(true);                               // clicks go to whatever is underneath
  win.removeMenu(); lock(win); win.loadURL(page('overlay'));
  win.displayId = String(d.id); win.bounds = d.bounds; win.hwnd = handle(win); win.level = '';
  win.once('ready-to-show', () => { win.setBounds(d.bounds); showOverlays(); });
  return win;
}
function syncDisplays() {
  const now = new Map(screen.getAllDisplays().map((d) => [String(d.id), d]));
  for (const w of arts.values()) if (!w.isDestroyed()) w.destroy();
  arts.clear();                                                  // sizes may have changed: rebuilt by the next check
  for (const [id, w] of overlays) if (!now.has(id) || w.isDestroyed()) { if (!w.isDestroyed()) w.destroy(); overlays.delete(id); }
  for (const [id, d] of now) {
    const w = overlays.get(id);
    if (off(id)) { if (w) { w.destroy(); overlays.delete(id); } } else if (!w) overlays.set(id, openOverlay(d)); else { w.bounds = d.bounds; w.setBounds(d.bounds); }
  }
  cast('displays', displays());
}
/* Where the overlay sits: behind every app, in front of every app, or only while you are away. */
const saver = new Saver(); let winSaver = null, saverSince = 0, saverBusy = 0;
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
function level(w, want, found, under) {
  if (want === 'top') { if (w.level !== 'top') { w.level = 'top'; w.setAlwaysOnTop(true, 'screen-saver'); } return; }
  if (w.level !== 'bare' && w.level !== 'under') w.setAlwaysOnTop(false); const a = windowsApi(); if (!a) { w.level = 'under'; return; }
  if (w.level && found.hidden.includes(w.hwnd) && !w.lostOnce) { w.lostOnce = true; log('desktop mode', w.getTitle(), 'was behind the desktop, brought back'); }
  w.level = desktop.settle(a, w.hwnd, found, w.level, under);
}
function tell(w, state) { const k = JSON.stringify(state); if (w.told !== k) { w.told = k; send(w, 'place', state); } }
function showOverlays() {
  // The screensaver comes first. Otherwise "over apps" also covers the desktop, so it decides the height.
  const { places, lyricsOn, glowOn } = settings.data, away = places.includes('saver') && saver.on, base = places.includes('top') ? 'top' : places.includes('desktop') ? 'desktop' : '';
  const open = song.source !== 'none', want = away ? saver.on && (settings.data.saverAny || (open && (lyricsOn || glowOn || settings.data.artOn))) : !!base && open && (lyricsOn || glowOn);
  let found = { bare: false, high: [], covered: [], hidden: [], last: 0 };
  const live = [...overlays.values()].filter((w) => !w.isDestroyed());
  if (open && !away && places.includes('desktop') && windowsApi()) {
    try { found = desktop.survey(api, [...live, dock, side, floating].filter((w) => w && !w.isDestroyed()).map((w) => w.hwnd ||= handle(w)), live.map(pixels)); }
    catch (e) { if (!grumbled) log('desktop mode', e.stack || e); grumbled = true; }   // still goes to the back below
  }
  for (const w of arts.values()) if (!w.isDestroyed()) tell(w, { saver: false, covered: away || found.covered.includes(w.displayId) || !!player?.isVisible() });
  showDock(found); showSide(found); showFloat();
  const scr = screen.getPrimaryDisplay(), up = dock && !dock.isDestroyed() && dock.isVisible(), foot = up ? Math.max(0, scr.bounds.y + scr.bounds.height - (scr.workArea.y + scr.workArea.height - 226) - 22) : 0;   // how much of the screen the buttons and the taskbar take
  for (const w of live) {
    const show = () => { if (!w.isVisible()) { w.showInactive(); w.level = ''; } };
    clearTimeout(want ? w.closing : undefined);
    if (!want) {
      // The screensaver fades out first; everything else just goes.
      if (w.isVisible() && !w.leaving) { w.leaving = true; tell(w, { saver: false, covered: false }); w.setIgnoreMouseEvents(true); w.closing = setTimeout(() => { w.leaving = false; if (!w.isDestroyed()) { w.hide(); tell(w, { saver: false, covered: true }); } }, w.saving ? 280 : 0); }
      continue;
    }
    w.leaving = false; show();
    if (w.saving !== away) { w.saving = away; w.setIgnoreMouseEvents(!away); }
    if (away || base === 'top') level(w, 'top');
    else level(w, 'desktop', found, [dock, side].find((b) => b && !b.isDestroyed() && b.isVisible() && b.level === 'under')?.hwnd);   // the buttons stay in front of the lyrics
    tell(w, { saver: away, foot: !away && String(w.displayId) === String(scr.id) ? foot : 0, covered: !away && base === 'desktop' && found.covered.includes(w.displayId) });
  }
}
let wallApi = null, wallRetry = 0;
function dropArts() { let had = false; for (const [id, w] of arts) { arts.delete(id); had = true; if (!w.isDestroyed()) w.destroy(); } if (had && wallApi) try { wallApi.refresh(); } catch (e) { log('wallpaper', e.message); } }
function setWall(ok, note) { if (wall.ok !== ok || wall.note !== note) { wall = { ok, note }; if (!ok) log('wallpaper', note); cast('wall', wall); } }
/** One window per display, between the wallpaper and the icons, while a song is open. */
function showArts() {
  const { places, artOn } = settings.data, want = WIN && places.includes('desktop') && artOn && song.source !== 'none' && !!song.cover;
  if (!want) { if (arts.size) dropArts(); return; }
  if (Date.now() < wallRetry) return;
  const now = new Map(screen.getAllDisplays().map((d) => [String(d.id), d]));
  for (const [id, w] of arts) if (!now.has(id) || off(id) || w.isDestroyed()) { arts.delete(id); if (!w.isDestroyed()) w.destroy(); }
  for (const [id, d] of now) {
    if (off(id) || arts.has(id)) continue;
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
  if (settings.data.places.includes('saver')) saver.step({ now: Date.now(), idle: powerMonitor.getSystemIdleTime(), wait: settings.data.saverWait * 60, mouse: screen.getCursorScreenPoint(), buttons: settings.data.saverButtons, busy: Date.now() - saverBusy < 1500, playing: !player?.isVisible() && (settings.data.saverAny || (song.source !== 'none' && (head.playing || (saver.on && Date.now() - saverBusy < 60000)))) });   // paused with its own button: it waits a minute for you to go on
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
  const want = head.playing && song.source !== 'none' && (WIN || DEMO) && ((settings.data.glowOn && !['still', 'rush', 'breathe'].includes(settings.data.glowMotion)) || settings.data.lyricsOn || settings.data.artOn || !!player || !!projector);
  const mode = song.source === 'demo' ? 'pretend' : 'pc';
  listener.webContents.executeJavaScript(`window.listen && window.listen(${want}, ${JSON.stringify(mode)})`, true).catch(() => {});
}

/* ---------- the song ---------- */
function castSong() { cast('song', song); cast('clock', clock()); showOverlays(); updateListening(); awake(); menu(); }
const colours = (img) => palette(img.resize({ width: 48, height: 48, quality: 'good' }).toBitmap());
/** Show the small cover from Windows. It is only a stand-in: once a large one is up, it is ignored. */
function setCover(buf) {
  smallCover = null; if (song.sharp) return; song.cover = ''; song.palette = null;
  if (!buf || !buf.length) return;
  smallCover = Buffer.from(buf); const img = nativeImage.createFromBuffer(smallCover);
  if (img.isEmpty()) { smallCover = null; return; }
  song.palette = colours(img);
  const s = img.getSize(), k = Math.min(1, 640 / Math.max(s.width, s.height));
  song.cover = (k < 1 ? img.resize({ width: Math.round(s.width * k), quality: 'best' }) : img).toDataURL();
}
/** Use a large cover from disk. Every window fades from the small one to this. */
function useCover(file, from) {
  const img = nativeImage.createFromPath(file); if (img.isEmpty()) { fs.rmSync(file, { force: true }); return false; }
  const s = img.getSize(); song.sharp = true; song.coverInfo = `${s.width} × ${s.height}`; song.cover = `app://limelight/cache/${path.basename(file)}`; song.palette = colours(img); log('cover', from, song.coverInfo); return true;
}
/** Look for a large cover for the song that just started. */
async function sharpen() {
  coverLookup?.abort(); const me = (coverLookup = new AbortController()), key = song.key, stop = setTimeout(() => me.abort(), 20000), here = () => song.key === key && coverLookup === me;
  try { const got = await covers.find({ ...song }, () => smallCover, me.signal); if (!here()) return; if (got && useCover(got.file, got.from)) cast('song', song); else { song.coverInfo = 'none'; log('cover', 'no match, using the small one'); cast('song', song); } }
  catch (e) { if (here()) { log('cover', me.signal.aborted ? 'timed out' : e.message || e); song.coverInfo = 'offline'; cast('song', song); coverTimer = setTimeout(() => { if (song.key === key) sharpen(); }, 20000); } } finally { clearTimeout(stop); }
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
  if (m.type === 'gone') { if (song.source !== 'none') { Object.assign(song, { key: '', title: '', artist: '', album: '', duration: 0, cover: '', palette: null, playing: false, source: 'none', app: '', appId: '', sharp: false, coverInfo: '' }); coverLookup?.abort(); clearTimeout(coverTimer); head.setPlaying(false); lookup?.abort(); lookup = null; clearTimeout(wordTimer); words = { status: 'idle', lines: [], wordLevel: false }; cast('words', words); castSong(); } return; }
  song.alone = m.alone; if (song.source === 'none') remote.warm(); let changed = false, fresh = m.key !== song.key || song.source === 'none';
  if (fresh) { const first = song.source === 'none'; Object.assign(song, { key: m.key, title: m.title, artist: m.artist, album: m.album, duration: m.duration, source: m.player, app: m.name, appId: m.appId, loose: m.player === 'browser' || m.player === 'youtube', raw: m.raw, sharp: false, coverInfo: '' }); coverLookup?.abort(); if (!first) head.newTrack(); changed = true; const had = covers.kept(song); clearTimeout(coverTimer); if (had && useCover(had, 'kept')) ; else { if (m.coverSent && !m.cover) setCover(null); coverTimer = setTimeout(() => { if (song.key === m.key) sharpen(); }, 200); } }
  if (song.app !== m.name) { song.app = m.name; changed = true; }
  if (m.coverSent && m.cover) { setCover(m.cover); changed = true; }
  if (m.duration && Math.abs(m.duration - song.duration) > 0.5) { song.duration = m.duration; changed = true; if (!fresh) fresh = words.status !== 'ok'; }
  song.really = m.playing; if (hope && (m.playing === hope.playing || fresh || Date.now() > hope.until)) hope = null; const playing = hope ? hope.playing : m.playing;
  if (head.setPlaying(playing)) changed = true; song.playing = playing;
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
    coverLookup?.abort(); clearTimeout(coverTimer); Object.assign(song, { key: 'demo', ...demo.TRACK, source: 'demo', playing: true, sharp: false, coverInfo: '' });
    song.cover = 'app://limelight/assets/demo-cover.png'; song.palette = colours(nativeImage.createFromPath(path.join(__dirname, 'assets', 'demo-cover.png')));
    head.newTrack(); head.setPlaying(true); words = { status: 'ok', ...parseLRC(demo.LRC) }; cast('words', words);
    demoTimer = setInterval(() => { if (head.current() > demo.TRACK.duration) { head.newTrack(); cast('clock', clock()); } }, 200);
  } else { Object.assign(song, { key: '', title: '', artist: '', album: '', duration: 0, cover: '', palette: null, playing: false, source: 'none', sharp: false, coverInfo: '' }); head.setPlaying(false); words = { status: 'idle', lines: [], wordLevel: false }; cast('words', words); worker?.terminate(); }
  castSong();
}
async function transport(name, from = 'other') {
  const jump = /^(back|forward)$/.test(name) ? head.current() + (name === 'back' ? -15 : 15) : name.startsWith('seek ') ? Number(name.slice(5)) : null;
  if (jump != null) {
    if (song.source === 'none' || !Number.isFinite(jump)) return;
    const to = Math.max(0, Math.min((song.duration || jump) - 1, jump)), was = head.current(), at = Date.now();
    head.pos = to; head.at = at; head.lastRaw = null; cast('clock', clock());
    if (song.source !== 'demo' && WIN && !(await remote.send(`seek\t${Math.round(to * 1e7)}\t${song.appId}`))) { head.pos = was + (head.playing ? (Date.now() - at) / 1000 : 0); head.at = Date.now(); cast('clock', clock()); cast('notice', `${song.app || 'The player'} didn’t accept the jump`); }
    return;
  }
  if (song.source === 'demo') { if (name === 'toggle') { head.setPlaying(!head.playing); song.playing = head.playing; } else { head.newTrack(); } castSong(); return; }
  if (song.source === 'none') return;
  const key = song.key, want = name === 'toggle' ? !head.playing : null, app = song.app || 'The player';
  if (want != null) { hope = { playing: want, until: Date.now() + 1800 }; head.setPlaying(want); song.playing = want; castSong(); }   // show it at once
  if (!WIN) return;
  // Ask the player itself. A media key is the second try, and only with one player open: with more, Windows may hand it to the wrong one.
  const direct = !!song.appId && await remote.send(`${want == null ? name : want ? 'play' : 'pause'}\t0\t${song.appId}`); let tried = direct;
  if (!direct && song.alone) tried = mediaKey(name); log('button', from, name, direct ? 'direct' : tried ? 'media key' : 'failed');
  if (!tried) { hope = null; cast('notice', `${app} didn’t respond`); return; }
  setTimeout(() => {
    if (want == null ? song.key !== key || head.current() < 4 : song.key !== key || song.really === want || head.playing !== want) return;
    if (want != null && direct && song.alone && mediaKey(name)) { log('button', from, name, 'no change, sent the media key too'); hope = { playing: want, until: Date.now() + 1500 }; return; }
    log('button', from, name, 'no change'); cast('notice', `${app} didn’t respond`);
  }, want == null ? 3500 : 1500);
}
let hope = null;     // what a press should lead to, until the player reports it
function mediaKey(name) { try { return require('./core/mediakeys').send(name); } catch (e) { log('media key', e.stack || e); return false; } }
/** Keeps the screen on, and in screensaver mode keeps Windows' own screensaver out of the way. */
function awake() {
  const { places, saverOwn, saverAny, keepAwake } = settings.data, music = head.playing && song.source !== 'none', ours = places.includes('saver') && saverOwn;
  if (WIN && !winSaver && ours) { try { const w = require('./core/winsaver'); winSaver = new w.WinSaver({ api: w.connect(require('koffi')), marker: path.join(app.getPath('userData'), 'windows-saver-was-on'), log }); } catch (e) { log('windows screensaver', e.message || e); winSaver = { hold() {} }; } }
  winSaver?.hold(ours && (music || saverAny));
  const rested = saverSince && Date.now() - saverSince > 30 * 60000, want = (music && (keepAwake || ours)) || (ours && saverAny && !rested);   // without music the screen may sleep after half an hour
  if (want && blocker == null) blocker = powerSaveBlocker.start('prevent-display-sleep'); else if (!want && blocker != null) { powerSaveBlocker.stop(blocker); blocker = null; } }

/* ---------- settings, tray, shortcuts ---------- */
/** on: true or false to change it. Left out at the start, to follow what Windows says. */
async function startWithWindows(on) {
  if (!app.isPackaged) return;
  if (!process.windowsStore) { if (on ?? settings.data.openAtLogin) app.setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] }); else if (on === false) app.setLoginItemSettings({ openAtLogin: false, args: ['--hidden'] }); return; }   // at the start: the folder may have changed
  const state = await store.startup(on == null ? 'get' : on ? 'on' : 'off', { log }); if (on != null && settings.data.openAtLogin !== on) return;   // changed again meanwhile
  const now = store.isOn(state); if (!state && on == null) return; if (now !== settings.data.openAtLogin) { settings.set({ openAtLogin: now }); cast('settings', settings.data); }
  if (on && !now) { cast('notice', 'Windows has this switched off. Turn Limelight on in the list that just opened.'); shell.openExternal('ms-settings:startupapps').catch((e) => log('start with windows', e.message)); }
}
function change(patch) {
  const ok = settings.set(patch); if (!Object.keys(ok).length) return; if (ok.players || 'videos' in ok) worker?.postMessage({ players: settings.data.players, videos: settings.data.videos });
  cast('settings', settings.data);
  if ('displaysOff' in ok) syncDisplays();
  if ('openAtLogin' in ok) startWithWindows(ok.openAtLogin);
  showOverlays(); updateListening(); awake(); menu();
}
function menu() {
  if (!tray) return; const s = settings.data;
  const names = Object.keys(STYLE_LIST);
  const item = (id) => ({ label: STYLE_LIST[id], type: 'radio', checked: s.style === id, click: () => change({ style: id }) }), pins = names.filter((n) => s.pins.includes(n));
  tray.setToolTip(song.title ? `Limelight: ${song.title}`.slice(0, 120) : 'Limelight');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: song.title ? `${song.title} · ${song.artist}`.slice(0, 60) : 'Nothing playing', enabled: false }, { type: 'separator' },
    { label: 'Show lyrics', type: 'checkbox', checked: s.lyricsOn, click: () => change({ lyricsOn: !s.lyricsOn }) },
    { label: 'Show moving cover', type: 'checkbox', checked: s.artOn, click: () => change({ artOn: !s.artOn }) },
    { label: 'Show edge glow', type: 'checkbox', checked: s.glowOn, click: () => change({ glowOn: !s.glowOn }) },
    { label: 'Show on', submenu: [['desktop', 'Desktop'], ['saver', 'Screensaver'], ['top', 'Over apps']].map(([id, label]) => ({ label, type: 'checkbox', checked: s.places.includes(id), click: () => { const p = settings.data.places; change({ places: p.includes(id) ? p.filter((x) => x !== id) : [...p, id] }); } })) },
    { label: 'Lyric style', submenu: names.map(item) },
    { label: 'Text size', submenu: [[0.75, 'Small'], [1, 'Normal'], [1.25, 'Large'], [1.6, 'Huge']].map(([v, label]) => ({ label, type: 'radio', checked: Math.abs(s.size - v) < 0.06, click: () => change({ size: v }) })) },
    { label: 'Keep the screen on', type: 'checkbox', checked: s.keepAwake, click: () => change({ keepAwake: !s.keepAwake }) }, { type: 'separator' },
    ...(pins.length ? [{ label: 'Pinned styles', enabled: false }, ...pins.map(item), { type: 'separator' }] : []),

    { label: 'Lyrics 0.1 s earlier', click: () => change({ syncOffset: Math.round((settings.data.syncOffset + 0.1) * 10) / 10 }) }, { label: 'Lyrics 0.1 s later', click: () => change({ syncOffset: Math.round((settings.data.syncOffset - 0.1) * 10) / 10 }) }, { type: 'separator' },
    { label: 'Project to', submenu: [...screen.getAllDisplays().map((d) => ({ label: d.label || `Display ${d.size.width} × ${d.size.height}`, type: 'checkbox', checked: String(d.id) === castId, click: () => project(String(d.id) === castId ? '' : String(d.id)) })), { type: 'separator' }, { label: 'Find a wireless screen…', click: () => shell.openExternal('ms-settings-connectabledevices:devicediscovery').catch(() => {}) }] },
    { label: 'Full-screen player', click: openPlayer }, { label: 'Open Limelight', click: openPanel }, { label: 'Quit Limelight', click: () => app.quit() },
  ]));
}
ipcMain.handle('everything', () => everything());
ipcMain.on('change', (e, p) => { if (dock && e.sender === dock.webContents) log('button', 'desktop', Object.keys(p || {}).join(' ')); change(p); });
ipcMain.on('transport', (e, n) => { if (typeof n === 'string' && /^(toggle|next|previous|back|forward|seek \d+(\.\d+)?)$/.test(n)) transport(n, e.sender === dock?.webContents || e.sender === side?.webContents ? 'desktop' : e.sender === panel?.webContents ? 'window' : e.sender === player?.webContents ? 'player' : e.sender === floating?.webContents ? 'floating' : 'screen'); });
ipcMain.on('demo', (_e, on) => setDemo(!!on));
ipcMain.on('player', (_e, on) => { if (on) openPlayer(); else player?.close(); });
ipcMain.on('ready', (e) => { for (const w of [...overlays.values(), ...arts.values(), dock, side]) if (w && !w.isDestroyed() && w.webContents === e.sender) w.told = ''; showOverlays(); });
ipcMain.on('cast', (_e, id) => project(typeof id === 'string' ? id : ''));
ipcMain.on('cast-mode', (_e, m) => joinScreens(m)); ipcMain.on('cast-find', () => { if (WIN) shell.openExternal('ms-settings-connectabledevices:devicediscovery').catch((e) => { log('screens', e.message); cast('notice', 'Press Windows + K to find wireless screens'); }); });
ipcMain.on('panel', () => { saver.stop(); player?.close(); openPanel(); showOverlays(); });
ipcMain.on('saver-off', () => { if (saver.on) { saver.stop(); showOverlays(); } });
ipcMain.on('saver-busy', () => { saverBusy = Date.now(); });
ipcMain.on('volume', (_e, v) => output.volume(v)); ipcMain.on('mute', (_e, on) => output.mute(!!on));
ipcMain.on('output', async (_e, id) => { if (typeof id === 'string' && !(await output.use(id))) { log('output', 'could not switch'); cast('notice', 'Windows didn’t switch the sound. Its own page is open instead.'); if (WIN) shell.openExternal('ms-settings:sound').catch(() => {}); } });
ipcMain.on('bluetooth', () => { log('button', 'bluetooth settings'); if (WIN) shell.openExternal('ms-settings:bluetooth').catch((e) => log('bluetooth', e.message)); });
ipcMain.on('side', (e, open) => { if (e.sender !== side?.webContents) return; sideOpen = !!open; showOverlays(); });
ipcMain.on('float-close', () => change({ floatOn: false }));
let floatFrom = null; ipcMain.on('float-move', (_e, m) => { if (!floating || floating.isDestroyed() || _e.sender !== floating.webContents) return; if (!m) { floatFrom = { b: floating.getBounds(), c: screen.getCursorScreenPoint() }; return; } if (!floatFrom) return; const c = screen.getCursorScreenPoint(); floating.setBounds({ ...floatFrom.b, x: floatFrom.b.x + c.x - floatFrom.c.x, y: floatFrom.b.y + c.y - floatFrom.c.y }); });
ipcMain.on('saver', () => { if (settings.data.places.includes('saver') && (head.playing || settings.data.saverAny)) { saver.start(Date.now()); showOverlays(); } });
ipcMain.on('again', () => findWords());
ipcMain.on('open-log', () => { let file = logFile; if (process.windowsStore) try { file = store.real(logFile, store.family(require('koffi'))); } catch (e) { log('store', e.message); } shell.showItemInFolder(file); });
ipcMain.on('beat', (_e, b) => { for (const w of overlays.values()) send(w, 'beat', b); for (const w of [...arts.values(), player, floating, projector, panel]) send(w, 'beat', b); });
ipcMain.on('sound', (_e, s) => { if (s.ok !== sound.ok || s.note !== sound.note) { sound = s; log('sound', s.ok, s.note); cast('sound', sound); } });

app.on('second-instance', (_e, argv) => { if (argv.includes('--quit')) app.quit(); else openPanel(); });
app.on('window-all-closed', () => { /* stays in the tray */ });
app.on('before-quit', () => { quitting = true; dropArts(); try { winSaver?.hold(false); } catch { /* closing anyway */ } remote.stop(); output.remote.stop(); settings?.save(); });
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

app.whenReady().then(() => {
  const dir = app.getPath('userData'); fs.mkdirSync(dir, { recursive: true }); logFile = path.join(dir, 'limelight.log');
  log('start', app.getVersion(), process.platform, require('os').release(), process.windowsStore ? 'store' : '');
  settings = new Settings(dir); startWithWindows();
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
  screen.on('display-added', (_e, d) => { if (settings.data.castAuto && !projector) setTimeout(() => { if (!projector && screen.getAllDisplays().some((x) => x.id === d.id) && d.id !== screen.getPrimaryDisplay().id) project(String(d.id)); }, 1500); });
  screen.on('display-removed', (_e, d) => { if (String(d.id) === castId) project(''); });
  screen.on('display-metrics-changed', (_e, d) => { if (String(d.id) === castId && projector && !projector.isDestroyed()) projector.setBounds(d.bounds); });
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, () => { clearTimeout(syncDisplays.t); syncDisplays.t = setTimeout(syncDisplays, 400); });
  if (!globalShortcut.register('Control+Alt+L', () => { const on = settings.data.lyricsOn || settings.data.glowOn; change({ lyricsOn: !on, glowOn: !on }); })) log('shortcut taken');
  setInterval(() => { // pointer position, only for the style that reacts to it
    if (!['dust', 'vinyl', 'rose'].includes(settings.data.style) || !settings.data.lyricsOn || !head.playing) return;
    const p = screen.getCursorScreenPoint(); for (const w of overlays.values()) if (!w.isDestroyed()) send(w, 'pointer', { x: p.x - w.bounds.x, y: p.y - w.bounds.y });
  }, 33);
  setInterval(watchPlace, 250); watchPresses();
  startPlayers(); if (DEMO) setDemo(true); if (!HIDDEN) openPanel();
});
