'use strict';
// Places a window between the wallpaper and the desktop icons.
// Windows has two layouts for this: older ones keep the icons in a separate window, newer ones keep everything inside "Progman".
const GWL_STYLE = -16, GWL_EXSTYLE = -20, WS_CHILD = 0x40000000, WS_POPUP = 0x80000000, WS_EX_LAYERED = 0x80000;
function connect(koffi) {
  const u = koffi.load('user32.dll'); koffi.struct('LW_RECT', { left: 'int32_t', top: 'int32_t', right: 'int32_t', bottom: 'int32_t' });
  const f = {
    find: u.func('intptr_t __stdcall FindWindowExW(intptr_t p, intptr_t after, str16 cls, str16 t)'), ask: u.func('intptr_t __stdcall SendMessageTimeoutW(intptr_t h, uint32_t m, uintptr_t w, intptr_t l, uint32_t f, uint32_t ms, _Out_ uintptr_t *r)'),
    setParent: u.func('intptr_t __stdcall SetParent(intptr_t c, intptr_t p)'), parent: u.func('intptr_t __stdcall GetAncestor(intptr_t h, uint32_t f)'), get: u.func('int32_t __stdcall GetWindowLongW(intptr_t h, int i)'), set: u.func('int32_t __stdcall SetWindowLongW(intptr_t h, int i, int32_t v)'),
    place: u.func('int __stdcall SetWindowPos(intptr_t h, intptr_t after, int x, int y, int w, int ht, uint32_t f)'), rect: u.func('int __stdcall GetWindowRect(intptr_t h, _Out_ LW_RECT *r)'), alpha: u.func('int __stdcall SetLayeredWindowAttributes(intptr_t h, uint32_t k, uint8_t a, uint32_t f)'), refresh: u.func('int __stdcall SystemParametersInfoW(uint32_t a, uint32_t b, void *p, uint32_t f)'),
  };
  return {
    find: (p, a, c) => Number(f.find(p, a, c, null)), split: (h) => f.ask(h, 0x052c, 0xd, 1, 0, 1000, [0]), setParent: (c, p) => Number(f.setParent(c, p)), parentOf: (h) => Number(f.parent(h, 1)),
    style: (h, i, on, off) => f.set(h, i, ((f.get(h, i) & ~off) | on) | 0), rect: (h) => { const r = {}; return f.rect(h, r) ? r : { left: 0, top: 0 }; }, opaque: (h) => f.alpha(h, 0, 255, 2), place: (h, after, x, y, w, ht) => f.place(h, after, x, y, w, ht, 0x0010 | 0x0040), refresh: () => f.refresh(20, 0, null, 0),
  };
}
/** Find where a wallpaper window has to live. → { parent, below } or null */
function home(api) {
  const progman = api.find(0, 0, 'Progman'); if (!progman) return null;
  api.split(progman);
  const inside = api.find(progman, 0, 'SHELLDLL_DefView');
  if (inside) { const layer = api.find(progman, 0, 'WorkerW'); if (layer) return { parent: progman, below: inside, modern: true }; const w = api.find(0, 0, 'WorkerW'); if (w) return { parent: w, below: 0 }; return { parent: progman, below: inside, modern: true }; }
  for (let w = api.find(0, 0, 'WorkerW'), n = 0; w && n < 200; w = api.find(0, w, 'WorkerW'), n++) if (api.find(w, 0, 'SHELLDLL_DefView')) { const target = api.find(0, w, 'WorkerW'); return target ? { parent: target, below: 0 } : null; }
  return null;
}
/** Put window h there, covering rect r (real pixels). Returns whether it worked. */
function attach(api, h, r) {
  const at = home(api); if (!at) return false;
  api.style(h, GWL_STYLE, WS_CHILD, WS_POPUP); if (at.modern) { api.style(h, GWL_EXSTYLE, WS_EX_LAYERED, 0); api.opaque(h); }
  api.setParent(h, at.parent); if (api.parentOf(h) !== at.parent) { api.style(h, GWL_STYLE, WS_POPUP, WS_CHILD); return false; }
  const o = api.rect(at.parent); api.place(h, at.below, r.x - o.left, r.y - o.top, r.width, r.height); return true;
}
module.exports = { connect, home, attach };
