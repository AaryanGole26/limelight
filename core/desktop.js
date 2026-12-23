'use strict';
// Keeps the overlay on the desktop, behind every app, using the Windows window list.
const SHELL = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'NotifyIconOverflowWindow', 'TopLevelWindowForOverflowXamlIsland', 'XamlExplorerHostIslandWindow', 'Windows.UI.Core.CoreWindow']);
const EX_TOOL = 0x80, EX_SEE_THROUGH = 0x20, EX_NO_ACTIVATE = 0x08000000;

function connect(koffi) {
  const u = koffi.load('user32.dll'), d = koffi.load('dwmapi.dll');
  koffi.struct('LM_RECT', { left: 'int32_t', top: 'int32_t', right: 'int32_t', bottom: 'int32_t' });
  const f = {
    top: u.func('intptr_t __stdcall GetTopWindow(intptr_t h)'), next: u.func('intptr_t __stdcall GetWindow(intptr_t h, uint32_t cmd)'),
    visible: u.func('int __stdcall IsWindowVisible(intptr_t h)'), iconic: u.func('int __stdcall IsIconic(intptr_t h)'), titled: u.func('int __stdcall GetWindowTextLengthW(intptr_t h)'),
    ex: u.func('int32_t __stdcall GetWindowLongW(intptr_t h, int i)'), cls: u.func('int __stdcall GetClassNameW(intptr_t h, _Out_ uint8_t *buf, int n)'), rect: u.func('int __stdcall GetWindowRect(intptr_t h, _Out_ LM_RECT *r)'),
    child: u.func('intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, str16 cls, str16 title)'), place: u.func('int __stdcall SetWindowPos(intptr_t h, intptr_t after, int x, int y, int w, int ht, uint32_t flags)'),
    dwm: d.func('int32_t __stdcall DwmGetWindowAttribute(intptr_t h, uint32_t a, _Out_ uint32_t *v, uint32_t n)'),
  };
  const buf = Buffer.alloc(512);
  return {
    first: () => Number(f.top(0)), next: (h) => Number(f.next(h, 2)),
    visible: (h) => !!f.visible(h) && !f.iconic(h), titled: (h) => f.titled(h) > 0, ex: (h) => f.ex(h, -20) >>> 0,
    cls: (h) => buf.toString('utf16le', 0, f.cls(h, buf, 256) * 2),
    cloaked: (h) => { const v = [0]; return f.dwm(h, 14, v, 4) === 0 && v[0] !== 0; },
    rect: (h) => { const r = {}; return f.rect(h, r) ? r : null; },
    hasIcons: (h) => !!Number(f.child(h, 0, 'SHELLDLL_DefView', null)),
    bottom: (h) => f.place(h, 1, 0, 0, 0, 0, 0x213), after: (h, above) => f.place(h, above, 0, 0, 0, 0, 0x213), topmost: (h) => f.place(h, -1, 0, 0, 0, 0, 0x213), normal: (h) => f.place(h, -2, 0, 0, 0, 0, 0x213),
  };
}

/**
 * Walk the windows from front to back until the desktop is reached.
 * bare:    no app is in front of the desktop (all minimised, or Win + D)
 * high:    overlays that have ended up in front of an app
 * covered: displays completely hidden by one app window
 * hidden:  overlays that have ended up behind the desktop itself, where nobody can see them
 * last:    the app or widget lying closest to the desktop; the overlays belong right under it
 */
function survey(api, overlays, displays) {
  const mine = new Set(overlays), seen = [], high = new Set(), covered = new Set(); let bare = true, last = 0, found = false;
  for (let h = api.first(), n = 0; h && n < 3000; h = api.next(h), n++) {
    if (mine.has(h)) { seen.push(h); continue; }
    if (!api.visible(h)) continue;
    const cls = api.cls(h);
    if ((cls === 'Progman' || cls === 'WorkerW') && api.hasIcons(h)) { found = true; break; }
    if (SHELL.has(cls) || !api.titled(h) || api.ex(h) & (EX_TOOL | EX_SEE_THROUGH | EX_NO_ACTIVATE) || api.cloaked(h)) continue;
    const r = api.rect(h); if (!r || r.right - r.left < 60 || r.bottom - r.top < 60) continue;
    bare = false; last = h; for (const o of seen) high.add(o);
    for (const d of displays) if (r.left <= d.x + 2 && r.top <= d.y + 2 && r.right >= d.x + d.width - 2 && r.bottom >= d.y + d.height - 2) covered.add(d.id);
  }
  return { bare, high: [...high], covered: [...covered], hidden: found ? overlays.filter((o) => !seen.includes(o)) : [], last };
}
/**
 * Keep one overlay on the desktop: above the wallpaper and icons, below every app and widget.
 * Being sent to the very back is not enough. A widget on the desktop, or Win + D, can lift the desktop in front of it.
 * was: what this returned last time. under: the window to lie beneath, if not the last app.
 */
function settle(api, h, found, was, under = found.last) {
  const want = found.bare ? 'bare' : 'under', wrong = found.hidden.includes(h) || (want === 'under' && found.high.includes(h));
  if (was === want && !wrong) return want;
  if (want === 'bare') api.topmost(h); else api.after(h, under || found.last);
  return want;
}
module.exports = { connect, survey, settle };
